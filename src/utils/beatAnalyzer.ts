import type { BeatAnalysis, SpeechEnvelope } from '../types/editor';

/**
 * Decodes a music file and detects beat timestamps, gentle flash beats, BPM,
 * and a normalized RMS energy envelope for deterministic preview & export visuals.
 */
export async function analyzeAudioBeats(file: File): Promise<BeatAnalysis> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();

  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const sampleRate = decoded.sampleRate;
    const duration = decoded.duration;
    const length = decoded.length;
    const channels = decoded.numberOfChannels;

    // Mix down to mono
    const mono = new Float32Array(length);
    for (let ch = 0; ch < channels; ch++) {
      const data = decoded.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        mono[i] += data[i] / channels;
      }
    }

    // Extract low-band emphasized energy (1-pole low-pass ~180Hz) to catch kick/bass beats
    const rc = 1 / (2 * Math.PI * 180);
    const dt = 1 / sampleRate;
    const alpha = dt / (rc + dt);

    const hopSec = 0.02; // 50 Hz analysis frames
    const hopSize = Math.max(1, Math.floor(sampleRate * hopSec));
    const frameCount = Math.max(1, Math.ceil(length / hopSize));

    const bassEnergy = new Float32Array(frameCount);
    const rawRms = new Float32Array(frameCount);

    let lp = 0;
    let maxRms = 0.0001;
    for (let f = 0; f < frameCount; f++) {
      const start = f * hopSize;
      const end = Math.min(length, start + hopSize);
      let sumBass = 0;
      let sumAll = 0;
      const count = Math.max(1, end - start);

      for (let i = start; i < end; i++) {
        const s = mono[i];
        lp += alpha * (s - lp);
        sumBass += lp * lp;
        sumAll += s * s;
      }

      const bRms = Math.sqrt(sumBass / count);
      const aRms = Math.sqrt(sumAll / count);
      bassEnergy[f] = bRms;
      rawRms[f] = aRms;
      if (aRms > maxRms) maxRms = aRms;
    }

    // Normalize overall RMS envelope [0..1]
    const envelope = new Float32Array(frameCount);
    for (let f = 0; f < frameCount; f++) {
      envelope[f] = Math.min(1, rawRms[f] / maxRms);
    }

    // Compute positive spectral-flux-like onset curve on bass energy
    const onset = new Float32Array(frameCount);
    for (let f = 1; f < frameCount; f++) {
      const diff = bassEnergy[f] - bassEnergy[f - 1];
      onset[f] = diff > 0 ? diff : 0;
    }

    // Adaptive local threshold peak picking
    const winFrames = Math.round(0.45 / hopSec); // +-0.45s context
    const minGapFrames = Math.round(0.28 / hopSec); // >=0.28s (~214 BPM max)
    const beats: number[] = [];
    let lastBeatFrame = -minGapFrames;

    // Global baseline so silence never triggers fake beats
    let sumOnset = 0;
    for (let f = 0; f < frameCount; f++) sumOnset += onset[f];
    const globalFloor = (sumOnset / frameCount) * 1.45;

    for (let f = 2; f < frameCount - 2; f++) {
      if (f - lastBeatFrame < minGapFrames) continue;

      const cur = onset[f];
      if (cur <= globalFloor || envelope[f] < 0.14) continue;

      // Must be local peak
      if (cur < onset[f - 1] || cur < onset[f + 1]) continue;

      const wStart = Math.max(0, f - winFrames);
      const wEnd = Math.min(frameCount - 1, f + winFrames);
      let sum = 0;
      let cnt = 0;
      for (let k = wStart; k <= wEnd; k++) {
        sum += bassEnergy[k];
        cnt++;
      }
      const localMean = sum / Math.max(1, cnt);

      if (bassEnergy[f] > localMean * 1.24) {
        beats.push(Number((f * hopSec).toFixed(3)));
        lastBeatFrame = f;
      }
    }

    // Fallback: if a track is very soft/ambient and yields too few peaks, pick peaks from full RMS
    if (beats.length < 2 && duration >= 1.5) {
      let lastFallback = -minGapFrames;
      for (let f = 2; f < frameCount - 2; f++) {
        if (f - lastFallback < Math.round(0.45 / hopSec)) continue;
        if (envelope[f] > 0.35 && envelope[f] >= envelope[f - 1] && envelope[f] >= envelope[f + 1]) {
          beats.push(Number((f * hopSec).toFixed(3)));
          lastFallback = f;
        }
      }
    }

    // Build gentle beats spaced >= 0.65s apart specifically for comfortable non-strobing flash
    const gentleBeats: number[] = [];
    for (const bt of beats) {
      if (gentleBeats.length === 0 || bt - gentleBeats[gentleBeats.length - 1] >= 0.65) {
        gentleBeats.push(bt);
      }
    }

    // Estimate median BPM from inter-beat intervals
    let bpm = 0;
    if (beats.length >= 2) {
      const intervals: number[] = [];
      for (let i = 1; i < beats.length; i++) {
        const d = beats[i] - beats[i - 1];
        if (d >= 0.3 && d <= 1.25) intervals.push(d);
      }
      if (intervals.length) {
        intervals.sort((a, b) => a - b);
        const median = intervals[Math.floor(intervals.length / 2)];
        bpm = Math.round(60 / median);
      }
    }

    return {
      duration,
      bpm,
      beats,
      gentleBeats,
      envelope,
      hopSec,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

/**
 * Builds a compact 20Hz RMS speech envelope from decoded 16kHz PCM samples
 * so auto-ducking works accurately even before running automatic captions.
 */
export function buildSpeechEnvelope(samples: Float32Array, sampleRate = 16000, hopSec = 0.05): SpeechEnvelope {
  const hopSize = Math.max(1, Math.floor(sampleRate * hopSec));
  const frameCount = Math.max(1, Math.ceil(samples.length / hopSize));
  const values = new Float32Array(frameCount);

  for (let f = 0; f < frameCount; f++) {
    const start = f * hopSize;
    const end = Math.min(samples.length, start + hopSize);
    let sumSq = 0;
    const count = Math.max(1, end - start);
    for (let i = start; i < end; i++) {
      sumSq += samples[i] * samples[i];
    }
    values[f] = Math.sqrt(sumSq / count);
  }

  return {
    values,
    hopSec,
    threshold: 0.028,
  };
}

/**
 * Finds the most recent beat <= time using binary search and returns an exponential decay pulse [0..1].
 */
export function getBeatPulse(
  beats: number[],
  time: number,
  decaySec = 0.28
): { pulse: number; beatIndex: number; elapsed: number } {
  if (!beats.length || time < beats[0]) {
    return { pulse: 0, beatIndex: -1, elapsed: 999 };
  }

  let lo = 0;
  let hi = beats.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (beats[mid] <= time) lo = mid + 1;
    else hi = mid - 1;
  }

  const idx = Math.max(0, hi);
  const elapsed = time - beats[idx];
  if (elapsed < 0 || elapsed > decaySec * 2.5) {
    return { pulse: 0, beatIndex: idx, elapsed };
  }

  const pulse = Math.exp(-elapsed / Math.max(0.04, decaySec * 0.45));
  return { pulse: pulse > 0.01 ? pulse : 0, beatIndex: idx, elapsed };
}
