import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';
import type { BackgroundReplaceConfig } from '../types/editor';

/**
 * On-device MediaPipe Image Segmenter for green-screen-free background replacement.
 * Lazy-loaded ONLY when the user activates the Background Replace tool.
 * Runs in IMAGE mode with a compact working canvas so scrubbing/seeking/exporting
 * never fails with timestamp monotonicity errors and runs smoothly on mobile.
 */

const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

export type SegmenterStatus = 'idle' | 'loading' | 'ready' | 'error';

let segmenter: ImageSegmenter | null = null;
let initPromise: Promise<ImageSegmenter> | null = null;
let currentStatus: SegmenterStatus = 'idle';
let lastErrorMsg: string | null = null;
const statusListeners = new Set<(s: SegmenterStatus, err: string | null) => void>();

function setStatus(s: SegmenterStatus, err: string | null = null) {
  currentStatus = s;
  lastErrorMsg = err;
  for (const fn of statusListeners) fn(s, err);
}

export function subscribeSegmenterStatus(fn: (s: SegmenterStatus, err: string | null) => void): () => void {
  statusListeners.add(fn);
  fn(currentStatus, lastErrorMsg);
  return () => {
    statusListeners.delete(fn);
  };
}

export function getSegmenterStatus(): { status: SegmenterStatus; error: string | null } {
  return { status: currentStatus, error: lastErrorMsg };
}

export async function ensureSegmenterLoaded(): Promise<ImageSegmenter | null> {
  if (segmenter) return segmenter;
  if (initPromise) return initPromise;

  setStatus('loading', null);
  initPromise = (async () => {
    try {
      const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
      const createOpts = (delegate: 'GPU' | 'CPU') => ({
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate,
        },
        runningMode: 'IMAGE' as const,
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      });

      let instance: ImageSegmenter;
      try {
        instance = await ImageSegmenter.createFromOptions(vision, createOpts('GPU'));
      } catch {
        // Fallback cleanly to CPU WASM on older mobile GPUs
        instance = await ImageSegmenter.createFromOptions(vision, createOpts('CPU'));
      }
      segmenter = instance;
      setStatus('ready', null);
      return instance;
    } catch (err) {
      initPromise = null;
      const msg =
        err instanceof Error && err.message
          ? `تعذر تحميل أداة عزل الخلفية على الجهاز (تأكدي من الإنترنت أول مرة): ${err.message}`
          : 'تعذر تحميل أداة عزل الخلفية على الجهاز. تأكدي من الاتصال بالإنترنت في أول تشغيل.';
      setStatus('error', msg);
      throw new Error(msg);
    }
  })();

  try {
    return await initPromise;
  } catch {
    return null;
  }
}

// Reusable offscreen canvases to avoid GC churn during playback/export
let workCanvas: HTMLCanvasElement | null = null;
let maskCanvas: HTMLCanvasElement | null = null;
let fgCanvas: HTMLCanvasElement | null = null;
let lastMaskKey = '';
let lastMaskW = 0;
let lastMaskH = 0;
let cachedMaskReady = false;

function getOffscreen(w: number, h: number) {
  if (!workCanvas) workCanvas = document.createElement('canvas');
  if (!maskCanvas) maskCanvas = document.createElement('canvas');
  if (!fgCanvas) fgCanvas = document.createElement('canvas');

  if (workCanvas.width !== w || workCanvas.height !== h) {
    workCanvas.width = w;
    workCanvas.height = h;
  }
  if (fgCanvas.width !== w || fgCanvas.height !== h) {
    fgCanvas.width = w;
    fgCanvas.height = h;
  }
  return { workCanvas, maskCanvas, fgCanvas };
}

function drawReplacementBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  config: BackgroundReplaceConfig,
  origVideo: HTMLVideoElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number
) {
  ctx.save();
  const grayFilter = config.bgGrayscale ? 'grayscale(1)' : '';

  switch (config.mode) {
    case 'black': {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'color': {
      ctx.fillStyle = config.color || '#1b1420';
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'gradient': {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, config.color || '#1b1420');
      grad.addColorStop(1, config.color2 || '#ffbf47');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'image': {
      const img = config.imageEl;
      if (img && img.complete && img.naturalWidth > 0) {
        if (grayFilter) ctx.filter = grayFilter;
        const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      } else {
        ctx.fillStyle = '#120c18';
        ctx.fillRect(0, 0, w, h);
      }
      break;
    }
    case 'video': {
      const bgVid = config.videoEl;
      if (bgVid && bgVid.readyState >= 2) {
        if (grayFilter) ctx.filter = grayFilter;
        const vRatio = (bgVid.videoWidth || 16) / (bgVid.videoHeight || 9);
        const dw = vRatio >= w / h ? h * vRatio : w;
        const dh = vRatio >= w / h ? h : w / vRatio;
        ctx.drawImage(bgVid, (w - dw) / 2, (h - dh) / 2, dw, dh);
      } else {
        ctx.fillStyle = '#120c18';
        ctx.fillRect(0, 0, w, h);
      }
      break;
    }
    case 'blur':
    default: {
      const blurPx = Math.round(4 + Math.max(0, Math.min(1, config.blurAmount)) * 22);
      const filters: string[] = [`blur(${blurPx}px)`];
      if (grayFilter) filters.push(grayFilter);
      ctx.filter = filters.join(' ');
      // Draw slightly scaled so blurred edges never show dark borders
      const pad = 1.08;
      const dw = w * pad;
      const dh = h * pad;
      ctx.drawImage(origVideo, sx, sy, sw, sh, (w - dw) / 2, (h - dh) / 2, dw, dh);
      break;
    }
  }

  // If user chose grayscale bg on solid color/gradient too, apply subtle desaturate overlay
  if (config.bgGrayscale && (config.mode === 'color' || config.mode === 'gradient')) {
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

/**
 * Draws the segmented video frame (person in foreground over replaced background)
 * onto the given target context in local clip coordinates centered at (0,0) with size (drawW, drawH).
 * Returns true if segmentation rendered cleanly; false if fallback original video should be drawn.
 */
export function drawSegmentedClipFrame(params: {
  ctx: CanvasRenderingContext2D;
  video: HTMLVideoElement;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  drawW: number;
  drawH: number;
  config: BackgroundReplaceConfig;
  sourceId: string;
}): boolean {
  const { ctx, video, sx, sy, sw, sh, drawW, drawH, config, sourceId } = params;
  if (!config || config.mode === 'none') return false;
  if (video.readyState < 2) return false;

  // Trigger lazy initialization in the background if not started yet
  if (!segmenter) {
    if (!initPromise) {
      ensureSegmenterLoaded().catch(() => {});
    }
    return false;
  }

  // Compact working resolution for silky mobile performance & fast compositing
  const maxDim = 480;
  const scale = Math.min(1, maxDim / Math.max(1, drawW, drawH));
  const ww = Math.max(64, Math.round(drawW * scale));
  const wh = Math.max(64, Math.round(drawH * scale));
  const { workCanvas: wc, maskCanvas: mc, fgCanvas: fc } = getOffscreen(ww, wh);

  const wctx = wc.getContext('2d');
  const mctx = mc.getContext('2d');
  const fctx = fc.getContext('2d');
  if (!wctx || !mctx || !fctx) return false;

  // Draw current cropped video frame into working canvas
  wctx.clearRect(0, 0, ww, wh);
  wctx.drawImage(video, sx, sy, sw, sh, 0, 0, ww, wh);

  // Quantize time to ~18fps cache bucket so paused sliders & rapid renders are instantaneous
  const timeBucket = Math.floor(video.currentTime * 18);
  const key = `${sourceId}|${timeBucket}|${ww}x${wh}`;

  if (!cachedMaskReady || key !== lastMaskKey) {
    try {
      const result = segmenter.segment(wc);
      const masks = result.confidenceMasks;
      if (masks && masks.length > 0) {
        // MediaPipe selfie_segmenter returns 1 confidence mask (person probability 0..1)
        // or 2 masks [background, person] depending on model variant.
        const personMask = masks.length >= 2 ? masks[1] : masks[0];
        const mw = personMask.width;
        const mh = personMask.height;
        const data = personMask.getAsFloat32Array();

        if (mc.width !== mw || mc.height !== mh) {
          mc.width = mw;
          mc.height = mh;
        }
        const imgData = mctx.createImageData(mw, mh);
        const px = imgData.data;
        const total = mw * mh;
        for (let i = 0; i < total; i++) {
          // Soft S-curve threshold for clean person edges with minimal background halo
          const raw = data[i];
          const alpha = Math.max(0, Math.min(1, (raw - 0.34) / 0.36));
          const off = i * 4;
          px[off] = 255;
          px[off + 1] = 255;
          px[off + 2] = 255;
          px[off + 3] = Math.round(alpha * 255);
        }
        mctx.putImageData(imgData, 0, 0);
        lastMaskKey = key;
        lastMaskW = mw;
        lastMaskH = mh;
        cachedMaskReady = true;
      }
      result.close();
    } catch {
      return false;
    }
  }

  if (!cachedMaskReady || lastMaskW <= 0 || lastMaskH <= 0) return false;

  // Build foreground person canvas masked with feathered alpha edge
  fctx.clearRect(0, 0, ww, wh);
  fctx.save();
  const featherPx = Math.round(config.edgeFeather * 10);
  fctx.filter = featherPx > 0 ? `blur(${featherPx}px)` : 'none';
  fctx.drawImage(mc, 0, 0, lastMaskW, lastMaskH, 0, 0, ww, wh);
  fctx.filter = 'none';
  fctx.globalCompositeOperation = 'source-in';
  fctx.drawImage(wc, 0, 0, ww, wh);
  fctx.restore();

  // Draw replacement background centered at (0,0) inside the caller's transformed coords
  ctx.save();
  ctx.translate(-drawW / 2, -drawH / 2);
  drawReplacementBackground(ctx, drawW, drawH, config, video, sx, sy, sw, sh);
  // Composite crisp foreground person cleanly on top
  ctx.drawImage(fc, 0, 0, ww, wh, 0, 0, drawW, drawH);
  ctx.restore();
  return true;
}
