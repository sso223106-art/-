import {
  buildCaptionGroups,
  DEFAULT_CAPTION_STYLE,
  type BeatAnalysis,
  type CaptionAnimId,
  type CaptionStyleConfig,
  type FitMode,
  type MusicEffectsConfig,
  type OverlayLayer,
  type TextOverlay,
  type VideoClip,
  type VisualizerConfig,
} from '../types/editor';
import { getBeatPulse } from './beatAnalyzer';
import { drawSegmentedClipFrame } from './backgroundSegmenter';
import { drawVisualizerOverlay } from './visualizerRenderer';
import { drawWebGLVisualizerBackground } from './webglVisualizer';

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  timelineTime: number;
  activeClip: VideoClip | null;
  fitMode: FitMode;
  texts: TextOverlay[];
  layers: OverlayLayer[];
  captionAnim: CaptionAnimId;
  captionColor: string;
  captionStyle?: CaptionStyleConfig;
  /** True when user holds/toggles Before/After on background replacement */
  compareBgOriginal?: boolean;
  musicAnalysis: BeatAnalysis | null;
  musicFx: MusicEffectsConfig;
  /** Optional real-time FFT spectrum (0..255) from Web Audio AnalyserNode */
  liveSpectrum?: Uint8Array | null;
  /** Optional dedicated audio-reactive visualizer overlay / standalone mode */
  visualizer?: VisualizerConfig;
}

function drawOutlinedTextLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  maxWidth: number
) {
  ctx.font = `800 ${size}px "Cairo", system-ui, Tahoma, sans-serif`;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = Math.max(4, size / 6);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.92)';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  ctx.strokeText(text, x, y, maxWidth);
  ctx.fillText(text, x, y, maxWidth);
}

function hexToRgbaStr(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num) || full.length !== 6) return `rgba(18, 13, 24, ${alpha.toFixed(2)})`;
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${Math.max(0, Math.min(1, alpha)).toFixed(2)})`;
}

function containsArabic(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);
}

function drawCaptionOverlay(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  mediaTime: number,
  clip: VideoClip,
  unit: number,
  mode: CaptionAnimId,
  highlightColor: string,
  styleCfg?: CaptionStyleConfig
) {
  if (mode === 'none' || !clip.src.words.length) return;

  const st = styleCfg || DEFAULT_CAPTION_STYLE;
  const groups = buildCaptionGroups(clip.src.id, clip.src.words);
  const group = groups.find((g) => mediaTime >= g.start - 0.05 && mediaTime <= g.end + 0.28);
  if (!group) return;

  let activeWordIdx = 0;
  for (let i = 0; i < group.words.length; i++) {
    if (mediaTime >= group.words[i].s) activeWordIdx = i;
  }
  const activeWord = group.words[activeWordIdx];

  const y = canvasHeight * Math.max(0.14, Math.min(0.88, st.positionY));
  let size = unit * 0.068 * Math.max(0.6, Math.min(1.8, st.sizeScale));
  const fontFamily = `"${st.fontFamily}", "Cairo", system-ui, Tahoma, sans-serif`;

  const fullText = group.words.map((w) => w.w).join(' ');
  const isRtl = containsArabic(fullText);

  if (mode === 'one') {
    const wordElapsed = Math.max(0, mediaTime - activeWord.s);
    const bounce = wordElapsed < 0.16 ? 1 + 0.22 * (1 - wordElapsed / 0.16) : 1;
    ctx.save();
    ctx.font = `800 ${Math.round(size * 1.4 * bounce)}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = containsArabic(activeWord.w) ? 'rtl' : 'ltr';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(0, st.strokeWidth);
    ctx.strokeStyle = st.strokeColor;
    ctx.shadowColor = st.shadowBlur > 0 ? 'rgba(0,0,0,0.85)' : 'transparent';
    ctx.shadowBlur = st.shadowBlur;
    if (st.strokeWidth > 0) ctx.strokeText(activeWord.w, canvasWidth / 2, y, canvasWidth * 0.9);
    ctx.fillStyle = highlightColor;
    ctx.fillText(activeWord.w, canvasWidth / 2, y, canvasWidth * 0.9);
    ctx.restore();
    return;
  }

  if (mode === 'pop') {
    const groupElapsed = Math.max(0, mediaTime - group.start);
    const scaleBounce = 1 + 0.22 * Math.max(0, 1 - groupElapsed / 0.22);
    size *= scaleBounce;
  }

  // Typewriter reveals words progressively up to active word
  const visibleWords =
    mode === 'typewriter' ? group.words.slice(0, activeWordIdx + 1) : group.words;

  ctx.save();
  ctx.font = `800 ${Math.round(size)}px ${fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = isRtl ? 'right' : 'left';

  const spacing = size * 0.32;
  const wordWidths = visibleWords.map((w) => ctx.measureText(w.w).width);
  const totalWidth =
    wordWidths.reduce((acc, val) => acc + val, 0) + spacing * Math.max(0, visibleWords.length - 1);
  const fitScale = Math.min(1, (canvasWidth * 0.88) / Math.max(1, totalWidth));

  ctx.translate(canvasWidth / 2, y);
  ctx.scale(fitScale, fitScale);

  // Optional background plate (always for 'box', or when user enables bgOpacity > 0.05)
  const drawBox = mode === 'box' || st.bgOpacity > 0.05;
  if (drawBox) {
    const padX = size * 0.55;
    const padY = size * 0.38;
    const boxW = totalWidth + padX * 2;
    const boxH = size * 1.32 + padY;
    const radius = Math.min(24, boxH * 0.32);
    ctx.fillStyle = hexToRgbaStr(st.bgColor, mode === 'box' ? Math.max(0.75, st.bgOpacity) : st.bgOpacity);
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, radius);
    ctx.fill();
  }

  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = Math.max(0, st.strokeWidth);
  ctx.strokeStyle = st.strokeColor;

  let cursorX = isRtl ? totalWidth / 2 : -totalWidth / 2;

  for (let i = 0; i < visibleWords.length; i++) {
    const w = visibleWords[i];
    const isActive = w.id === activeWord.id;
    const isPast = mediaTime >= w.e;
    const wordW = wordWidths[i];

    // Neon glow template
    if (mode === 'neon') {
      ctx.shadowColor = isActive ? highlightColor : st.textColor;
      ctx.shadowBlur = isActive ? Math.max(18, size * 0.45) : Math.max(8, size * 0.18);
    } else {
      ctx.shadowColor = st.shadowBlur > 0 ? 'rgba(0, 0, 0, 0.85)' : 'transparent';
      ctx.shadowBlur = st.shadowBlur;
    }

    if (st.strokeWidth > 0 && mode !== 'box') {
      ctx.strokeText(w.w, cursorX, 0);
    }

    if (mode === 'karaoke') {
      // Base unfilled text
      ctx.fillStyle = st.textColor;
      ctx.fillText(w.w, cursorX, 0);

      // Progressive sweep fill based on exact word timestamp!
      const prog = isPast ? 1 : isActive ? Math.max(0, Math.min(1, (mediaTime - w.s) / Math.max(0.08, w.e - w.s))) : 0;
      if (prog > 0) {
        ctx.save();
        ctx.beginPath();
        if (isRtl) {
          ctx.rect(cursorX - wordW * prog, -size, wordW * prog + 2, size * 2);
        } else {
          ctx.rect(cursorX - 2, -size, wordW * prog + 2, size * 2);
        }
        ctx.clip();
        ctx.fillStyle = highlightColor;
        ctx.fillText(w.w, cursorX, 0);
        ctx.restore();
      }
    } else {
      if (mode === 'box' && isActive) {
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.fillStyle = hexToRgbaStr(highlightColor, 0.22);
        const rx = isRtl ? cursorX - wordW - size * 0.14 : cursorX - size * 0.14;
        ctx.beginPath();
        ctx.roundRect(rx, -size * 0.62, wordW + size * 0.28, size * 1.24, 12);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = isActive ? highlightColor : st.textColor;
      ctx.fillText(w.w, cursorX, 0);
    }

    cursorX = isRtl ? cursorX - (wordW + spacing) : cursorX + (wordW + spacing);
  }
  ctx.restore();

  // Dual-language translation line rendered stacked cleanly right beneath the original!
  if (st.showBothLanguages && clip.src.translations && clip.src.translations.length > 0) {
    const tr = clip.src.translations.find((t) => mediaTime >= t.s - 0.1 && mediaTime <= t.e + 0.35);
    if (tr && tr.text.trim()) {
      const trSize = Math.round(size * 0.56);
      const trY = Math.min(canvasHeight * 0.94, y + size * 1.15);
      const trRtl = containsArabic(tr.text);
      ctx.save();
      ctx.font = `700 ${trSize}px ${trRtl ? '"Cairo", system-ui, sans-serif' : '"Poppins", system-ui, sans-serif'}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = trRtl ? 'rtl' : 'ltr';
      const tw = ctx.measureText(tr.text).width;
      const boxW = Math.min(canvasWidth * 0.9, tw + trSize * 0.9);
      ctx.fillStyle = 'rgba(12, 8, 18, 0.72)';
      ctx.beginPath();
      ctx.roundRect(canvasWidth / 2 - boxW / 2, trY - trSize * 0.78, boxW, trSize * 1.56, 10);
      ctx.fill();
      ctx.fillStyle = '#f6eef7';
      ctx.fillText(tr.text, canvasWidth / 2, trY, canvasWidth * 0.86);
      ctx.restore();
    }
  }
}

function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function drawParticlesAndNotes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  beatPulse: number,
  intensity: number
) {
  const count = Math.round(14 + intensity * 18);
  const unit = Math.min(width, height);
  const noteGlyphs = ['♪', '♫'];

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < count; i++) {
    const speed = 0.08 + hash01(i * 3.1) * 0.12;
    const phase = (hash01(i * 7.3) + time * speed) % 1;
    const baseX = hash01(i * 11.7) * width;
    const sway = Math.sin(time * (1.2 + hash01(i * 2.9)) + i) * (unit * 0.025);
    const px = baseX + sway;
    const py = height * (1.05 - phase * 1.12);

    const fade = Math.sin(phase * Math.PI);
    const alpha = Math.max(0, fade * (0.28 + 0.42 * intensity + 0.25 * beatPulse));
    const isNote = i % 3 === 0;

    if (isNote) {
      const fontSize = Math.round((unit * 0.032 + hash01(i * 5.2) * unit * 0.022) * (1 + beatPulse * 0.25));
      ctx.font = `700 ${fontSize}px system-ui, "Segoe UI Symbol", sans-serif`;
      ctx.fillStyle =
        i % 2 === 0
          ? `rgba(255, 191, 71, ${alpha.toFixed(3)})`
          : `rgba(246, 238, 247, ${(alpha * 0.9).toFixed(3)})`;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.sin(time * 2 + i) * 0.22);
      ctx.fillText(noteGlyphs[i % 2], 0, 0);
      ctx.restore();
    } else {
      const radius = (unit * 0.0045 + hash01(i * 9.1) * unit * 0.007) * (1 + beatPulse * 0.35);
      ctx.fillStyle =
        i % 4 === 1
          ? `rgba(255, 208, 112, ${alpha.toFixed(3)})`
          : `rgba(235, 198, 255, ${(alpha * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawAudioVisualizer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  envelopeVal: number,
  beatPulse: number,
  intensity: number,
  liveSpectrum?: Uint8Array | null
) {
  const barCount = 28;
  const sideMargin = width * 0.08;
  const drawWidth = width - sideMargin * 2;
  const gap = Math.max(4, drawWidth * 0.014);
  const barW = (drawWidth - gap * (barCount - 1)) / barCount;
  const maxBarH = Math.min(height, width) * (0.14 + intensity * 0.09);
  const baseY = height * 0.93;

  ctx.save();
  for (let i = 0; i < barCount; i++) {
    const distCenter = Math.abs(i - (barCount - 1) / 2) / ((barCount - 1) / 2);
    let level = 0;

    if (liveSpectrum && liveSpectrum.length >= 32) {
      const binIdx = Math.min(liveSpectrum.length - 1, Math.floor(distCenter * (liveSpectrum.length * 0.55)));
      level = (liveSpectrum[binIdx] / 255) * 0.85 + beatPulse * 0.22 * (1 - distCenter * 0.5);
    } else {
      const wave = 0.55 + 0.45 * Math.sin(time * (6 + i * 0.35) + i * 0.7);
      level = envelopeVal * wave * (1 - distCenter * 0.38) + beatPulse * 0.35 * (1 - distCenter * 0.65);
    }

    level = Math.max(0.06, Math.min(1, level * (0.65 + intensity * 0.6)));
    const h = Math.max(6, level * maxBarH);
    const x = sideMargin + i * (barW + gap);
    const y = baseY - h;

    const grad = ctx.createLinearGradient(0, baseY, 0, y);
    grad.addColorStop(0, `rgba(255, 191, 71, ${(0.55 + intensity * 0.35).toFixed(3)})`);
    grad.addColorStop(1, `rgba(246, 238, 247, ${(0.65 + intensity * 0.3).toFixed(3)})`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, barW, h, Math.min(barW / 2, 10));
    ctx.fill();
  }
  ctx.restore();
}

function drawOverlayLayers(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timelineTime: number,
  layers: OverlayLayer[]
) {
  const unit = Math.min(width, height);
  for (const layer of layers) {
    if (timelineTime < layer.s || timelineTime >= layer.s + layer.d) continue;

    const cx = layer.x * width;
    const cy = layer.y * height;

    ctx.save();
    ctx.globalAlpha = Math.max(0.1, Math.min(1, layer.opacity));

    if (layer.type === 'emoji' && layer.emoji) {
      const fontSize = Math.round(unit * 0.22 * layer.scale);
      ctx.font = `${fontSize}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(layer.emoji, cx, cy);
    } else if (layer.type === 'image' && layer.imageEl && layer.imageEl.complete && layer.imageEl.naturalWidth > 0) {
      const maxDim = unit * 0.55 * layer.scale;
      const ratio = layer.imageEl.naturalWidth / layer.imageEl.naturalHeight;
      const w = ratio >= 1 ? maxDim : maxDim * ratio;
      const h = ratio >= 1 ? maxDim / ratio : maxDim;
      ctx.drawImage(layer.imageEl, cx - w / 2, cy - h / 2, w, h);
    } else if (layer.type === 'pip' && layer.videoEl && layer.videoEl.readyState >= 2) {
      const maxDim = unit * 0.52 * layer.scale;
      const vw = layer.videoEl.videoWidth || 16;
      const vh = layer.videoEl.videoHeight || 9;
      const ratio = vw / vh;
      const w = ratio >= 1 ? maxDim : maxDim * ratio;
      const h = ratio >= 1 ? maxDim / ratio : maxDim;
      const x = cx - w / 2;
      const y = cy - h / 2;
      const radius = Math.min(20, Math.min(w, h) * 0.08);

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.clip();
      ctx.drawImage(layer.videoEl, x, y, w, h);
      ctx.restore();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = Math.max(2, unit * 0.004);
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function renderEditorFrame(params: RenderFrameParams): void {
  const {
    ctx,
    canvas,
    width,
    height,
    timelineTime,
    activeClip,
    fitMode,
    texts,
    layers,
    captionAnim,
    captionColor,
    captionStyle,
    compareBgOriginal = false,
    musicAnalysis,
    musicFx,
    liveSpectrum,
    visualizer,
  } = params;

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  ctx.fillStyle = '#09070d';
  ctx.fillRect(0, 0, width, height);

  // Beat analysis lookup (computed even when there are no video clips so image+song mode reacts to beats!)
  const musicTime =
    musicAnalysis && musicAnalysis.duration > 0 ? timelineTime % musicAnalysis.duration : timelineTime;
  const beatInfo = musicAnalysis
    ? getBeatPulse(musicAnalysis.beats, musicTime, 0.28)
    : { pulse: 0, beatIndex: -1, elapsed: 999 };
  const gentleFlashInfo = musicAnalysis
    ? getBeatPulse(musicAnalysis.gentleBeats, musicTime, 0.42)
    : { pulse: 0, beatIndex: -1, elapsed: 999 };

  let envelopeVal = 0;
  if (musicAnalysis && musicAnalysis.envelope.length > 0) {
    const envIdx = Math.min(
      musicAnalysis.envelope.length - 1,
      Math.max(0, Math.floor(musicTime / musicAnalysis.hopSec))
    );
    envelopeVal = musicAnalysis.envelope[envIdx];
  }

  const drawStandaloneBackdrop = (pulse: number) => {
    if (visualizer?.enabled) {
      const usedWebGL = drawWebGLVisualizerBackground({
        ctx,
        width,
        height,
        time: timelineTime,
        config: visualizer,
        beatPulse: pulse,
        envelopeVal,
        liveSpectrum,
      });
      if (usedWebGL) return;
    }

    const bgImg = visualizer?.bgEl;
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const baseScale = Math.max(width / bgImg.naturalWidth, height / bgImg.naturalHeight);
      const breathe = 1.01 + pulse * 0.035;
      const dw = bgImg.naturalWidth * baseScale * breathe;
      const dh = bgImg.naturalHeight * baseScale * breathe;
      ctx.save();
      ctx.drawImage(bgImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
      const vig = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.15,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.75
      );
      vig.addColorStop(0, 'rgba(9, 7, 13, 0.24)');
      vig.addColorStop(1, 'rgba(9, 7, 13, 0.68)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    } else if (visualizer?.enabled) {
      const bg = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.08,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.8
      );
      bg.addColorStop(0, '#271a33');
      bg.addColorStop(0.58, '#140e1c');
      bg.addColorStop(1, '#09070d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);
    }
  };

  if (!activeClip) {
    if (visualizer?.enabled) {
      drawStandaloneBackdrop(beatInfo.pulse);

      drawVisualizerOverlay({
        ctx,
        width,
        height,
        time: timelineTime,
        config: visualizer,
        beatPulse: beatInfo.pulse,
        envelopeVal,
        liveSpectrum,
      });

      drawOverlayLayers(ctx, width, height, timelineTime, layers);

      const unitStandalone = Math.min(width, height);
      for (const overlay of texts) {
        if (timelineTime >= overlay.s && timelineTime < overlay.s + overlay.d) {
          const lines = overlay.text.split('\n');
          const fontSize = unitStandalone * 0.068 * overlay.sizeScale;
          const lineHeight = fontSize * 1.32;
          const totalBlockH = (lines.length - 1) * lineHeight;
          const centerY = height * overlay.y - totalBlockH / 2;

          lines.forEach((line, idx) => {
            drawOutlinedTextLine(ctx, line, width / 2, centerY + idx * lineHeight, fontSize, overlay.color || '#ffffff', width * 0.9);
          });
        }
      }
    }
    return;
  }

  // Optional custom/cinematic background behind letterboxed contain-mode video
  if (visualizer?.enabled && fitMode === 'contain' && (visualizer.bgEl || visualizer.bgPreset !== 'custom-blur')) {
    drawStandaloneBackdrop(beatInfo.pulse);
  }

  const video = activeClip.src.video;
  const rawVw = video.videoWidth || activeClip.src.width || width;
  const rawVh = video.videoHeight || activeClip.src.height || height;

  // Source crop rect
  const crop = activeClip.crop || { top: 0, bottom: 0, left: 0, right: 0 };
  const cLeft = Math.max(0, Math.min(0.4, crop.left));
  const cRight = Math.max(0, Math.min(0.4, crop.right));
  const cTop = Math.max(0, Math.min(0.4, crop.top));
  const cBottom = Math.max(0, Math.min(0.4, crop.bottom));
  const sx = rawVw * cLeft;
  const sy = rawVh * cTop;
  const sw = Math.max(10, rawVw * (1 - cLeft - cRight));
  const sh = Math.max(10, rawVh * (1 - cTop - cBottom));

  const rot = activeClip.rotation || 0;
  const isRotatedSideways = rot === 90 || rot === 270;
  // Effective bounding box dimensions on screen before scaling
  const effW = isRotatedSideways ? sh : sw;
  const effH = isRotatedSideways ? sw : sh;

  const scaleContain = Math.min(width / effW, height / effH);
  const scaleCover = Math.max(width / effW, height / effH);

  const localMediaElapsed = Math.max(0, video.currentTime - activeClip.a);
  const clipSpeed = activeClip.speed && activeClip.speed > 0 ? activeClip.speed : 1;
  const localElapsed = localMediaElapsed / clipSpeed;
  const clipDur = Math.max(0.1, (activeClip.b - activeClip.a) / clipSpeed);

  // Beat range active flag
  const musicActiveInRange =
    musicFx.enabled &&
    musicAnalysis !== null &&
    timelineTime >= musicFx.start &&
    (musicFx.end === null || timelineTime <= musicFx.end);

  // ---- Camera Motion Calculation ----
  let camScale = 1;
  let camTx = 0;
  let camTy = 0;
  let requiredMinScale = 1;
  let hasMotionActive = false;

  const motion = activeClip.motion;
  if (motion && motion.type !== 'none') {
    const mStart = Math.max(0, Math.min(clipDur, motion.start));
    const mEnd = Math.max(mStart + 0.05, Math.min(clipDur, motion.end));
    if (localElapsed >= mStart && localElapsed <= mEnd) {
      hasMotionActive = true;
      const mDur = Math.max(0.05, mEnd - mStart);
      const rawProgress = (localElapsed - mStart) / mDur;
      const spedProgress = Math.min(1, rawProgress * Math.max(0.25, motion.speed));
      const smooth = 0.5 - 0.5 * Math.cos(spedProgress * Math.PI);
      const amt = Math.max(0.05, Math.min(1, motion.intensity));

      switch (motion.type) {
        case 'zoom-in': {
          camScale = 1 + amt * 0.35 * smooth;
          break;
        }
        case 'zoom-out': {
          const startZ = 1 + amt * 0.35;
          camScale = startZ - (startZ - 1) * smooth;
          requiredMinScale = Math.max(requiredMinScale, 1.0);
          break;
        }
        case 'punch-zoom': {
          const snapDur = Math.min(mDur, 0.24 / Math.max(0.35, motion.speed));
          const tSnap = (localElapsed - mStart) / Math.max(0.05, snapDur);
          const punchCurve =
            tSnap < 1
              ? 1 - Math.pow(1 - tSnap, 3)
              : Math.max(0, 1 - (localElapsed - mStart - snapDur) / Math.max(0.25, mDur * 0.7));
          camScale = 1 + amt * 0.38 * punchCurve;
          break;
        }
        case 'shake': {
          const freq = 18 * Math.max(0.4, motion.speed);
          const ampPxX = width * (0.012 + amt * 0.026);
          const ampPxY = height * (0.01 + amt * 0.02);
          camTx =
            Math.sin(localElapsed * freq * 1.13) * ampPxX * 0.65 +
            Math.sin(localElapsed * freq * 2.41 + 1.1) * ampPxX * 0.35;
          camTy =
            Math.cos(localElapsed * freq * 1.37 + 0.5) * ampPxY * 0.65 +
            Math.sin(localElapsed * freq * 2.89 + 2.3) * ampPxY * 0.35;
          const baseW = effW * scaleCover;
          const baseH = effH * scaleCover;
          requiredMinScale = Math.max(
            requiredMinScale,
            1 + (2 * ampPxX) / Math.max(1, baseW) + 0.03,
            1 + (2 * ampPxY) / Math.max(1, baseH) + 0.03
          );
          break;
        }
        case 'pan-right':
        case 'pan-left':
        case 'pan-up':
        case 'pan-down': {
          const maxShift =
            (motion.type === 'pan-right' || motion.type === 'pan-left' ? width : height) * (0.04 + amt * 0.09);
          const p = (smooth - 0.5) * 2;
          if (motion.type === 'pan-right') camTx = p * maxShift;
          if (motion.type === 'pan-left') camTx = -p * maxShift;
          if (motion.type === 'pan-down') camTy = p * maxShift;
          if (motion.type === 'pan-up') camTy = -p * maxShift;

          const baseW = effW * scaleCover;
          const baseH = effH * scaleCover;
          requiredMinScale = Math.max(
            requiredMinScale,
            1 + (2 * Math.abs(motion.type === 'pan-right' || motion.type === 'pan-left' ? maxShift : 0)) / Math.max(1, baseW) + 0.025,
            1 + (2 * Math.abs(motion.type === 'pan-up' || motion.type === 'pan-down' ? maxShift : 0)) / Math.max(1, baseH) + 0.025
          );
          break;
        }
        case 'beat-zoom': {
          if (musicAnalysis) {
            camScale = 1 + beatInfo.pulse * amt * 0.16;
          } else {
            const osc = Math.pow(Math.max(0, Math.sin(localElapsed * Math.PI * 2 * motion.speed)), 2);
            camScale = 1 + osc * amt * 0.1;
          }
          break;
        }
      }
    }
  }

  // ---- Music Beat Motion Effects ----
  let musicScale = 1;
  let musicTx = 0;
  let musicTy = 0;

  if (musicActiveInRange) {
    if (musicFx.beatZoom.enabled && beatInfo.pulse > 0) {
      musicScale += beatInfo.pulse * musicFx.beatZoom.intensity * 0.14;
      hasMotionActive = true;
    }
    if (musicFx.shake.enabled && beatInfo.pulse > 0) {
      const ampX = width * 0.01 * musicFx.shake.intensity * beatInfo.pulse;
      const ampY = height * 0.008 * musicFx.shake.intensity * beatInfo.pulse;
      musicTx = Math.sin(timelineTime * 42) * ampX;
      musicTy = Math.cos(timelineTime * 47 + 0.8) * ampY;
      const baseW = effW * scaleCover;
      const baseH = effH * scaleCover;
      const maxX = width * 0.012 * musicFx.shake.intensity;
      const maxY = height * 0.01 * musicFx.shake.intensity;
      requiredMinScale = Math.max(
        requiredMinScale,
        1 + (2 * maxX) / Math.max(1, baseW) + 0.02,
        1 + (2 * maxY) / Math.max(1, baseH) + 0.02
      );
      hasMotionActive = true;
    }
  }

  const useCover = fitMode === 'cover' || hasMotionActive || activeClip.tr === 'zoom';
  const baseScale = useCover ? scaleCover : scaleContain;

  const transitionProgress = Math.min(1, localElapsed / 0.45);
  const eased = 1 - Math.pow(1 - transitionProgress, 3);
  let transitionScale = 1;
  let transitionDx = 0;
  if (activeClip.tr === 'zoom') {
    transitionScale = 1.24 - 0.24 * eased;
  } else if (activeClip.tr === 'slide') {
    transitionDx = (1 - eased) * width;
  }

  const finalScale = Math.max(requiredMinScale, camScale * musicScale * transitionScale);
  const effDrawW = effW * baseScale * finalScale;
  const effDrawH = effH * baseScale * finalScale;

  // Clamp translation strictly inside overscan margin -> zero black edges
  const maxAllowedX = hasMotionActive ? Math.max(0, (effDrawW - width) / 2) : Infinity;
  const maxAllowedY = hasMotionActive ? Math.max(0, (effDrawH - height) / 2) : Infinity;
  const clampedTx = Math.max(-maxAllowedX, Math.min(maxAllowedX, camTx + musicTx));
  const clampedTy = Math.max(-maxAllowedY, Math.min(maxAllowedY, camTy + musicTy));

  // Build combined filter string: clip fx + brightness/contrast/saturation + optional beat color shift
  const filters: string[] = [];
  const adj = activeClip.adjustments || { brightness: 1, contrast: 1, saturation: 1 };
  if (Math.abs(adj.brightness - 1) > 0.01) filters.push(`brightness(${adj.brightness.toFixed(2)})`);
  if (Math.abs(adj.contrast - 1) > 0.01) filters.push(`contrast(${adj.contrast.toFixed(2)})`);
  if (Math.abs(adj.saturation - 1) > 0.01) filters.push(`saturate(${adj.saturation.toFixed(2)})`);
  if (activeClip.fx !== 'none') filters.push(activeClip.fx);
  if (musicActiveInRange && musicFx.colorShift.enabled && beatInfo.pulse > 0) {
    const shift = musicFx.colorShift.intensity * beatInfo.pulse;
    const hue = (beatInfo.beatIndex % 2 === 0 ? 1 : -1) * shift * 22;
    const sat = 1 + shift * 0.4;
    const con = 1 + shift * 0.1;
    filters.push(`hue-rotate(${hue.toFixed(1)}deg) saturate(${sat.toFixed(2)}) contrast(${con.toFixed(2)})`);
  }

  ctx.save();
  ctx.filter = filters.length ? filters.join(' ') : 'none';
  if (activeClip.tr === 'fade') {
    ctx.globalAlpha = Math.max(0, eased);
  }

  if (video.readyState >= 2) {
    const innerW = sw * baseScale * finalScale;
    const innerH = sh * baseScale * finalScale;
    ctx.translate(width / 2 + clampedTx + transitionDx, height / 2 + clampedTy);
    if (rot !== 0) {
      ctx.rotate((rot * Math.PI) / 180);
    }
    ctx.scale(activeClip.flipH ? -1 : 1, activeClip.flipV ? -1 : 1);

    const usedSeg =
      !compareBgOriginal &&
      activeClip.bgReplace &&
      activeClip.bgReplace.mode !== 'none' &&
      drawSegmentedClipFrame({
        ctx,
        video,
        sx,
        sy,
        sw,
        sh,
        drawW: innerW,
        drawH: innerH,
        config: activeClip.bgReplace,
        sourceId: activeClip.srcId,
      });

    if (!usedSeg) {
      ctx.drawImage(video, sx, sy, sw, sh, -innerW / 2, -innerH / 2, innerW, innerH);
    }
  }
  ctx.restore();

  // ---- Beat-synced Visual Overlays ----
  if (musicActiveInRange) {
    if (musicFx.flash.enabled && gentleFlashInfo.pulse > 0) {
      const opacity = Math.min(0.28, gentleFlashInfo.pulse * musicFx.flash.intensity * 0.28);
      if (opacity > 0.01) {
        const grad = ctx.createRadialGradient(
          width / 2,
          height / 2,
          width * 0.1,
          width / 2,
          height / 2,
          Math.max(width, height) * 0.72
        );
        grad.addColorStop(0, `rgba(255, 240, 200, ${(opacity * 0.85).toFixed(3)})`);
        grad.addColorStop(1, `rgba(255, 191, 71, ${(opacity * 0.45).toFixed(3)})`);
        ctx.save();
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    }

    if (musicFx.colorShift.enabled && beatInfo.pulse > 0) {
      const tintAlpha = Math.min(0.22, beatInfo.pulse * musicFx.colorShift.intensity * 0.2);
      const isWarm = beatInfo.beatIndex % 2 === 0;
      ctx.save();
      ctx.fillStyle = isWarm
        ? `rgba(255, 168, 72, ${tintAlpha.toFixed(3)})`
        : `rgba(148, 108, 255, ${tintAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    if (musicFx.particles.enabled) {
      drawParticlesAndNotes(ctx, width, height, timelineTime, beatInfo.pulse, musicFx.particles.intensity);
    }

    if (musicFx.visualizer.enabled) {
      drawAudioVisualizer(
        ctx,
        width,
        height,
        timelineTime,
        envelopeVal,
        beatInfo.pulse,
        musicFx.visualizer.intensity,
        liveSpectrum
      );
    }
  }

  // ---- Dedicated 9-Style Audio Visualizer ----
  if (visualizer?.enabled) {
    drawVisualizerOverlay({
      ctx,
      width,
      height,
      time: timelineTime,
      config: visualizer,
      beatPulse: beatInfo.pulse,
      envelopeVal,
      liveSpectrum,
    });
  }

  // ---- Image, Emoji/Sticker & PiP Video Overlays ----
  drawOverlayLayers(ctx, width, height, timelineTime, layers);

  const unit = Math.min(width, height);

  // Render text overlays
  for (const overlay of texts) {
    if (timelineTime >= overlay.s && timelineTime < overlay.s + overlay.d) {
      const lines = overlay.text.split('\n');
      const fontSize = unit * 0.068 * overlay.sizeScale;
      const lineHeight = fontSize * 1.32;
      const totalBlockH = (lines.length - 1) * lineHeight;
      const centerY = height * overlay.y - totalBlockH / 2;

      lines.forEach((line, idx) => {
        drawOutlinedTextLine(ctx, line, width / 2, centerY + idx * lineHeight, fontSize, overlay.color || '#ffffff', width * 0.9);
      });
    }
  }

  // Render animated Arabic/English captions with full font/style/translation support
  drawCaptionOverlay(
    ctx,
    width,
    height,
    video.currentTime,
    activeClip,
    unit,
    captionAnim,
    captionColor,
    captionStyle
  );
}
