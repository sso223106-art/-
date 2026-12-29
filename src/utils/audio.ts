const TARGET_SAMPLE_RATE = 16000;

/**
 * Decodes a video or audio file into a mono 16kHz Float32Array PCM buffer.
 * Uses linear resampling if the browser's AudioContext ignores the requested sample rate.
 */
export async function decodeToMono16k(file: File): Promise<Float32Array> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const numChannels = decoded.numberOfChannels;
    const mono = new Float32Array(decoded.length);
    for (let ch = 0; ch < numChannels; ch++) {
      const channelData = decoded.getChannelData(ch);
      for (let i = 0; i < decoded.length; i++) {
        mono[i] += channelData[i] / numChannels;
      }
    }

    if (decoded.sampleRate === TARGET_SAMPLE_RATE) {
      return mono;
    }

    const ratio = decoded.sampleRate / TARGET_SAMPLE_RATE;
    const outLength = Math.max(1, Math.floor(mono.length / ratio));
    const resampled = new Float32Array(outLength);
    for (let i = 0; i < outLength; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = mono[idx] ?? 0;
      const s1 = mono[Math.min(idx + 1, mono.length - 1)] ?? s0;
      resampled[i] = s0 + (s1 - s0) * frac;
    }
    return resampled;
  } finally {
    await ctx.close().catch(() => {});
  }
}

/**
 * Detects silent segments using RMS energy over 20ms windows.
 * Keeps small safety padding around speech so words aren't clipped.
 */
export function detectSilenceRanges(
  samples: Float32Array,
  sampleRate = TARGET_SAMPLE_RATE,
  threshold = 0.025,
  minSilenceSec = 0.55,
  padSec = 0.14
): Array<[number, number]> {
  const winSize = Math.max(1, Math.floor(sampleRate * 0.02));
  const ranges: Array<[number, number]> = [];
  let silenceStart: number | null = null;

  for (let i = 0; i <= samples.length; i += winSize) {
    let sumSq = 0;
    let count = 0;
    for (let j = i; j < i + winSize && j < samples.length; j++) {
      const v = samples[j];
      sumSq += v * v;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    const time = i / sampleRate;
    const isQuiet = i < samples.length && rms < threshold;

    if (isQuiet && silenceStart === null) {
      silenceStart = time;
    } else if (!isQuiet && silenceStart !== null) {
      const duration = time - silenceStart;
      if (duration >= minSilenceSec) {
        const cutStart = silenceStart + padSec;
        const cutEnd = time - padSec;
        if (cutEnd - cutStart > 0.12) {
          ranges.push([cutStart, cutEnd]);
        }
      }
      silenceStart = null;
    }
  }

  return ranges;
}

export interface AudioChunk {
  samples: Float32Array;
  offsetSec: number;
  durationSec: number;
}

/**
 * Splits PCM samples into manageable chunks so API payloads stay compact and timestamps remain accurate.
 */
export function chunkPcmSamples(
  samples: Float32Array,
  sampleRate = TARGET_SAMPLE_RATE,
  chunkDurationSec = 25
): AudioChunk[] {
  const chunkLen = chunkDurationSec * sampleRate;
  if (samples.length <= chunkLen) {
    return [
      {
        samples,
        offsetSec: 0,
        durationSec: samples.length / sampleRate,
      },
    ];
  }

  const chunks: AudioChunk[] = [];
  for (let start = 0; start < samples.length; start += chunkLen) {
    const end = Math.min(samples.length, start + chunkLen);
    // Avoid trailing sub-0.4s noise fragments
    if (end - start < sampleRate * 0.4 && chunks.length > 0) break;
    chunks.push({
      samples: samples.subarray(start, end),
      offsetSec: start / sampleRate,
      durationSec: (end - start) / sampleRate,
    });
  }
  return chunks;
}

/**
 * Encodes a mono Float32Array buffer into a 16-bit PCM WAV base64 string.
 */
export function encodeWavBase64(samples: Float32Array, sampleRate = TARGET_SAMPLE_RATE): string {
  const byteLength = 44 + samples.length * 2;
  const buffer = new ArrayBuffer(byteLength);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeString(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Encodes a mono Float32Array buffer into a downloadable/playable audio/wav Blob.
 */
export function encodeWavBlob(samples: Float32Array, sampleRate = TARGET_SAMPLE_RATE): Blob {
  const byteLength = 44 + samples.length * 2;
  const buffer = new ArrayBuffer(byteLength);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Normalizes Arabic words for reliable filler matching across dialects.
 */
export function normalizeArabicWord(word: string): string {
  return word
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640]/g, '') // remove diacritics & tatweel
    .replace(/[^\u0621-\u064Aa-zA-Z0-9]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
}
