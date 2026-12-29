import type { VisualizerConfig, VisualizerStyleId } from '../types/editor';
import { renderThreeVisualizer } from './threeVisualizerEngine';

export interface DrawVisualizerOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  time: number;
  config: VisualizerConfig;
  beatPulse: number;
  envelopeVal: number;
  liveSpectrum?: Uint8Array | null;
  isMini?: boolean;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num) || full.length !== 6) {
    return { r: 229, g: 189, b: 115 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function drawCoverCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  time: number,
  config: VisualizerConfig,
  beatPulse = 0
) {
  ctx.save();

  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = Math.max(12, radius * 0.24);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#120b0c';
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  const img = config.coverEl;
  if (img && img.complete && img.naturalWidth > 0) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const baseW = imgRatio >= 1 ? radius * 2 * imgRatio : radius * 2;
    const baseH = imgRatio >= 1 ? radius * 2 : (radius * 2) / imgRatio;
    const zoom = Math.max(1, Math.min(3, config.coverScale ?? 1));
    const drawW = baseW * zoom;
    const drawH = baseH * zoom;
    const maxShiftX = Math.max(0, (drawW - radius * 2) / 2);
    const maxShiftY = Math.max(0, (drawH - radius * 2) / 2);
    const ox = Math.max(-1, Math.min(1, config.coverOffsetX ?? 0)) * maxShiftX;
    const oy = Math.max(-1, Math.min(1, config.coverOffsetY ?? 0)) * maxShiftY;

    ctx.drawImage(img, cx - drawW / 2 + ox, cy - drawH / 2 + oy, drawW, drawH);

    if (beatPulse > 0.04) {
      ctx.fillStyle = rgba(config.color, beatPulse * 0.09);
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }
  } else {
    const bg = ctx.createRadialGradient(cx - radius * 0.28, cy - radius * 0.3, 0, cx, cy, radius);
    bg.addColorStop(0, '#443033');
    bg.addColorStop(0.55, '#1e1315');
    bg.addColorStop(1, '#0c0708');
    ctx.fillStyle = bg;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    ctx.strokeStyle = rgba(config.color, 0.18);
    ctx.lineWidth = Math.max(1, radius * 0.015);
    for (let k = 1; k <= 4; k++) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * (0.4 + k * 0.13), 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(time * 0.45) * 0.06);
    ctx.fillStyle = rgba(config.color, 0.94);
    ctx.font = `800 ${Math.round(radius * 0.56)}px "Cairo", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('غ', 0, radius * 0.03);
    ctx.restore();
  }

  // Recessed lens vignette
  const innerVig = ctx.createRadialGradient(cx, cy, radius * 0.62, cx, cy, radius);
  innerVig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  innerVig.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
  ctx.fillStyle = innerVig;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  // Subtle curved glass reflection
  const gloss = ctx.createLinearGradient(cx - radius * 0.7, cy - radius * 0.95, cx + radius * 0.2, cy + radius * 0.1);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
  gloss.addColorStop(0.45, 'rgba(255, 255, 255, 0.04)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gloss;
  ctx.beginPath();
  ctx.ellipse(cx - radius * 0.14, cy - radius * 0.42, radius * 0.72, radius * 0.44, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Metallic champagne-gold rim bezel
  ctx.save();
  const rimGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  rimGrad.addColorStop(0, '#ffffff');
  rimGrad.addColorStop(0.35, rgba(config.color, 0.98));
  rimGrad.addColorStop(0.75, rgba(config.useGradient ? config.color2 : config.color, 0.95));
  rimGrad.addColorStop(1, 'rgba(255, 255, 255, 0.75)');
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = Math.max(2, radius * 0.028);
  ctx.beginPath();
  ctx.arc(cx, cy, radius + Math.max(0.5, radius * 0.008), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function shouldShowCoverCircle(style: VisualizerStyleId, hasUploadedPhoto: boolean): boolean {
  if (style === 'golden-rays' || style === 'fire-ring') return true;
  if (!hasUploadedPhoto) return false;
  return style === 'galaxy-stars' || style === 'water-waves' || style === 'color-smoke';
}

export function drawVisualizerOverlay(opts: DrawVisualizerOptions): void {
  const { ctx, width, height, time, config, beatPulse, envelopeVal, liveSpectrum } = opts;
  if (!config.enabled) return;

  const unit = Math.min(width, height);
  const cx = config.x * width;
  const cy = config.y * height;
  const size = unit * 0.72 * Math.max(0.35, Math.min(1.6, config.scale));
  const hasPhoto = Boolean(config.coverEl && config.coverEl.complete && config.coverEl.naturalWidth > 0);
  const pulseScale = 1 + envelopeVal * 0.045 + beatPulse * 0.055;
  const innerR = size * (config.style === 'fire-ring' ? 0.22 : 0.235) * pulseScale;
  const circleRadiusNorm = innerR / Math.max(1, unit * Math.max(0.35, Math.min(1.6, config.scale)));

  ctx.save();
  ctx.globalAlpha = Math.max(0.1, Math.min(1, config.opacity));

  // Render the selected realistic HD Three.js / GLSL shader visualizer
  const rendered = renderThreeVisualizer({
    ctx,
    width,
    height,
    time,
    config,
    beatPulse,
    envelopeVal,
    circleRadiusNorm,
    liveSpectrum,
    isMini: Boolean(opts.isMini),
  });

  // Safety minimal halo fallback only if WebGL is completely unavailable
  if (!rendered) {
    const grad = ctx.createRadialGradient(cx, cy, innerR * 0.5, cx, cy, size * 0.55);
    grad.addColorStop(0, rgba(config.color, 0.45));
    grad.addColorStop(1, rgba(config.color2, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw the user's photo inside the pulsing circle for circular hero styles (or when uploaded)
  if (!opts.isMini && shouldShowCoverCircle(config.style, hasPhoto)) {
    const circleR =
      config.style === 'golden-rays' || config.style === 'fire-ring'
        ? innerR
        : innerR * 0.76;
    drawCoverCircle(ctx, cx, cy, circleR, time, config, beatPulse);
  }

  // Cinematic glowing Arabic song title + artist name ("غزال") directly under the visualizer
  const title = config.songTitle.trim();
  const artist = config.artistName.trim();
  if (!opts.isMini && config.showMeta && (title || artist)) {
    const offsetY =
      config.style === 'glass-bars'
        ? size * 0.34
        : config.style === 'golden-rays' || config.style === 'fire-ring'
        ? size * 0.56
        : size * 0.48;
    const textY = Math.max(height * 0.08, Math.min(height * 0.91, cy + offsetY));

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';

    if (title) {
      const titleSize = Math.round(unit * (0.056 + beatPulse * 0.002));
      ctx.font = `800 ${titleSize}px "Cairo", system-ui, Tahoma, sans-serif`;
      ctx.shadowColor = rgba(config.color, 0.55);
      ctx.shadowBlur = Math.max(8, unit * 0.022);
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = '#faf2ec';
      ctx.fillText(title, cx, artist ? textY - titleSize * 0.56 : textY, width * 0.88);
    }

    if (artist) {
      const artistSize = Math.round(unit * 0.04);
      ctx.font = `700 ${artistSize}px "Cairo", system-ui, Tahoma, sans-serif`;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = Math.max(6, unit * 0.014);
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = rgba(config.color, 0.98);
      ctx.fillText(artist, cx, title ? textY + artistSize * 0.85 : textY, width * 0.88);
    }

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }

  ctx.restore();
}
