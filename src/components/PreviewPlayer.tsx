import React from 'react';
import { Maximize2, Minimize2, Pause, Play, Sparkles, Upload } from 'lucide-react';
import { ASPECT_OPTIONS, formatTime, type AspectRatioId, type FitMode } from '../types/editor';

interface PreviewPlayerProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  hasClips: boolean;
  playing: boolean;
  currentTime: number;
  totalDuration: number;
  aspect: AspectRatioId;
  fitMode: FitMode;
  isBusy: boolean;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onAspectChange: (aspect: AspectRatioId) => void;
  onFitModeToggle: () => void;
  onTriggerImportVideo: () => void;
  onDropVideos: (files: FileList) => void;
  visualizerDragMode?: boolean;
  visualizerCoverDragMode?: boolean;
  onVisualizerDragPosition?: (x: number, y: number) => void;
  onVisualizerCoverPan?: (dx: number, dy: number) => void;
  onVisualizerCoverZoom?: (delta: number) => void;
  onOpenVisualizerTab?: () => void;
  onOpenAutoMontage?: () => void;
}

export function PreviewPlayer({
  canvasRef,
  hasClips,
  playing,
  currentTime,
  totalDuration,
  aspect,
  fitMode,
  isBusy,
  onTogglePlay,
  onSeek,
  onAspectChange,
  onFitModeToggle,
  onTriggerImportVideo,
  onDropVideos,
  visualizerDragMode = false,
  visualizerCoverDragMode = false,
  onVisualizerDragPosition,
  onVisualizerCoverPan,
  onVisualizerCoverZoom,
  onOpenVisualizerTab,
  onOpenAutoMontage,
}: PreviewPlayerProps) {
  const [dragging, setDragging] = React.useState(false);
  const pointerDraggingRef = React.useRef(false);
  const lastPointerRef = React.useRef<{ x: number; y: number } | null>(null);

  const anyDragMode = visualizerDragMode || visualizerCoverDragMode;

  const updatePointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!onVisualizerDragPosition) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.08, Math.min(0.92, (e.clientY - rect.top) / rect.height));
    onVisualizerDragPosition(nx, ny);
  };

  const aspectClass =
    aspect === '1080x1920'
      ? 'aspect-[9/16]'
      : aspect === '1080x1350'
      ? 'aspect-[4/5]'
      : aspect === '1920x1080'
      ? 'aspect-video'
      : 'aspect-square';

  return (
    <div
      className="flex flex-col flex-1 min-h-0 bg-[#150e0f]/58"
      onDragOver={(e) => {
        e.preventDefault();
        if (!dragging) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files?.length) {
          onDropVideos(e.dataTransfer.files);
        }
      }}
    >
      {/* Monitor Stage */}
      <div className="relative flex-1 min-h-[160px] lg:min-h-[260px] flex items-center justify-center p-2 sm:p-3.5 overflow-hidden">
        <div
          className={`relative h-full max-h-full max-w-full ${aspectClass} flex items-center justify-center rounded-xl overflow-hidden bg-[#09070d] border shadow-[0_12px_32px_rgba(0,0,0,0.45)] ${
            dragging ? 'border-[#e5bd73]' : 'border-[#e5bd73]/30'
          }`}
        >
          <canvas
            ref={canvasRef}
            className={`w-full h-full object-contain block ${
              anyDragMode ? 'cursor-move touch-none' : ''
            }`}
            onPointerDown={(e) => {
              if (!anyDragMode) return;
              pointerDraggingRef.current = true;
              lastPointerRef.current = { x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture(e.pointerId);
              if (visualizerDragMode && !visualizerCoverDragMode) {
                updatePointerPos(e);
              }
            }}
            onPointerMove={(e) => {
              if (!pointerDraggingRef.current || !anyDragMode) return;
              if (visualizerCoverDragMode && onVisualizerCoverPan && lastPointerRef.current) {
                const rect = e.currentTarget.getBoundingClientRect();
                const refDim = Math.max(80, Math.min(rect.width, rect.height) * 0.35);
                const dx = (e.clientX - lastPointerRef.current.x) / refDim;
                const dy = (e.clientY - lastPointerRef.current.y) / refDim;
                lastPointerRef.current = { x: e.clientX, y: e.clientY };
                onVisualizerCoverPan(dx, dy);
              } else if (visualizerDragMode) {
                updatePointerPos(e);
              }
            }}
            onPointerUp={(e) => {
              if (pointerDraggingRef.current) {
                pointerDraggingRef.current = false;
                lastPointerRef.current = null;
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // Ignore if already released
                }
              }
            }}
            onPointerCancel={() => {
              pointerDraggingRef.current = false;
              lastPointerRef.current = null;
            }}
            onWheel={(e) => {
              if (!visualizerCoverDragMode || !onVisualizerCoverZoom) return;
              e.preventDefault();
              onVisualizerCoverZoom(e.deltaY < 0 ? 0.1 : -0.1);
            }}
            onClick={() => {
              if (anyDragMode) return;
              if (hasClips) onTogglePlay();
            }}
          />

          {anyDragMode && hasClips && (
            <div className="pointer-events-none absolute top-2.5 inset-x-2.5 flex justify-center">
              <span className="px-2.5 py-1 rounded-lg bg-[#140f19]/88 border border-[#ffbf47]/70 text-[11px] font-bold text-[#ffbf47]">
                {visualizerCoverDragMode
                  ? 'اسحبي لتحريك الصورة داخل الدائرة (ومرّري للتكبير)'
                  : 'اسحب بيدك لتحريك مكان المؤثر'}
              </span>
            </div>
          )}
        </div>

        {!hasClips && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center bg-[#18121f]/95 overflow-y-auto">
            <img
              src="/icon-192.png"
              alt="مونتاج غزال"
              referrerPolicy="no-referrer"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover shadow-lg shrink-0"
            />
            <div className="space-y-1 max-w-xs">
              <h2 className="text-base sm:text-lg font-extrabold text-[#f6eef7]" style={{ textWrap: 'balance' }}>
                ابدئي مونتاج الفيديو الآن
              </h2>
              <p className="text-xs sm:text-sm text-[#b8a8c2] leading-relaxed">
                أضيفي مقاطع الفيديو للقص والدمج وإزالة الصمت والكابشن التلقائي بالمصري والفلسطيني.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 max-w-sm">
              <button
                type="button"
                onClick={onTriggerImportVideo}
                disabled={isBusy}
                className="min-h-[44px] px-4 rounded-xl bg-[#ffbf47] hover:bg-[#ffd070] text-[#140f19] text-sm font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>استيراد فيديوهات</span>
              </button>
              {onOpenAutoMontage && (
                <button
                  type="button"
                  onClick={onOpenAutoMontage}
                  disabled={isBusy}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#271c33] hover:bg-[#322442] border border-[#ffbf47]/55 text-[#ffbf47] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>مونتاج تلقائي</span>
                </button>
              )}
              {onOpenVisualizerTab && (
                <button
                  type="button"
                  onClick={onOpenVisualizerTab}
                  disabled={isBusy}
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#251c2d] hover:bg-[#2f2439] border border-[#4a3a55] text-[#f6eef7] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span>صورة + أغنية (Visualizer)</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Seek & Transport Controls */}
      <div className="shrink-0 border-t border-[#3b2d47] bg-[#1a1321] px-3 sm:px-5 py-2.5 space-y-2">
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={Math.max(0, totalDuration)}
            step={0.02}
            value={Math.min(currentTime, totalDuration)}
            disabled={!hasClips}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="مؤشر التشغيل"
            className="studio-slider flex-1 disabled:opacity-40"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTogglePlay}
              disabled={!hasClips}
              aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'}
              className="min-h-[40px] min-w-[40px] px-3 rounded-lg bg-[#ffbf47] hover:bg-[#ffd070] text-[#140f19] font-bold text-sm inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
            >
              {playing ? <Pause className="w-4 h-4 shrink-0" /> : <Play className="w-4 h-4 shrink-0" />}
              <span>{playing ? 'إيقاف' : 'تشغيل'}</span>
            </button>

            <span className="font-mono tabular-nums text-xs sm:text-sm text-[#e6dceb] px-2 select-none" dir="ltr">
              {formatTime(currentTime)} <span className="text-[#8b7a96]">/</span> {formatTime(totalDuration)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#241b2c] border border-[#3b2d47]" role="group" aria-label="نسبة العرض">
              {ASPECT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onAspectChange(opt.id)}
                  className={`min-h-[34px] px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    aspect === opt.id
                      ? 'bg-[#ffbf47] text-[#140f19]'
                      : 'text-[#b8a8c2] hover:text-[#f6eef7]'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onFitModeToggle}
              title={fitMode === 'contain' ? 'تغيير إلى ملء الإطار' : 'تغيير إلى احتواء كامل'}
              aria-label={fitMode === 'contain' ? 'ملء الإطار' : 'احتواء كامل'}
              className="min-h-[36px] min-w-[36px] px-2.5 rounded-lg bg-[#241b2c] hover:bg-[#2d2236] border border-[#3b2d47] text-[#e6dceb] inline-flex items-center justify-center gap-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {fitMode === 'contain' ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{fitMode === 'contain' ? 'احتواء' : 'ملء'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
