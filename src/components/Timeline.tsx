import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Mic,
  Music2,
  Plus,
  Scissors,
  Sparkles,
  Trash2,
  Type,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CAMERA_MOTION_OPTIONS,
  clipLength,
  FILTER_OPTIONS,
  formatTime,
  TRANSITION_OPTIONS,
  type ExtraAudioTrack,
  type MusicEffectsConfig,
  type MusicTrack,
  type OverlayLayer,
  type TextOverlay,
  type VideoClip,
} from '../types/editor';

interface TimelineProps {
  clips: VideoClip[];
  texts: TextOverlay[];
  layers: OverlayLayer[];
  extraAudio: ExtraAudioTrack[];
  selectedIndex: number;
  currentTime: number;
  totalDuration: number;
  music: MusicTrack | null;
  musicVolume: number;
  musicFx: MusicEffectsConfig;
  isBusy: boolean;
  onSelectClip: (index: number) => void;
  onSeek: (time: number) => void;
  onSplit: () => void;
  onDeleteClip: () => void;
  onMoveClip: (delta: -1 | 1) => void;
  onTriggerImportVideo: () => void;
  onTriggerImportAudio: () => void;
  onRemoveMusic: () => void;
  onRemoveExtraAudio: (id: string) => void;
}

export function Timeline({
  clips,
  texts,
  layers,
  extraAudio,
  selectedIndex,
  currentTime,
  totalDuration,
  music,
  musicVolume,
  musicFx,
  isBusy,
  onSelectClip,
  onSeek,
  onSplit,
  onDeleteClip,
  onMoveClip,
  onTriggerImportVideo,
  onTriggerImportAudio,
  onRemoveMusic,
  onRemoveExtraAudio,
}: TimelineProps) {
  const [pxPerSec, setPxPerSec] = React.useState(32);
  const pinchStartRef = React.useRef<{ dist: number; scale: number } | null>(null);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  const hasSelected = Boolean(clips[selectedIndex]);
  const safeTotal = Math.max(totalDuration, 6);
  const timelineWidthPx = Math.max(320, Math.round(safeTotal * pxPerSec));
  const playheadPx = Math.min(timelineWidthPx, Math.max(0, currentTime * pxPerSec));

  const adjustZoom = (delta: number) => {
    setPxPerSec((prev) => Math.max(14, Math.min(120, Math.round(prev + delta))));
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartRef.current = { dist: Math.hypot(dx, dy), scale: pxPerSec };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / Math.max(1, pinchStartRef.current.dist);
      setPxPerSec(Math.max(14, Math.min(120, Math.round(pinchStartRef.current.scale * ratio))));
    }
  };

  const handleTouchEnd = () => {
    pinchStartRef.current = null;
  };

  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!totalDuration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(timelineWidthPx, e.clientX - rect.left));
    onSeek(Math.min(totalDuration, x / pxPerSec));
  };

  // Build clip start offsets for effects track positioning
  const clipRanges = React.useMemo(() => {
    let acc = 0;
    return clips.map((clip, i) => {
      const len = clipLength(clip);
      const start = acc;
      acc += len;
      return { clip, index: i, start, len };
    });
  }, [clips]);

  // Ruler tick spacing based on zoom
  const tickStepSec = pxPerSec >= 70 ? 1 : pxPerSec >= 35 ? 2 : 5;
  const ticks: number[] = [];
  for (let s = 0; s <= Math.ceil(safeTotal); s += tickStepSec) {
    ticks.push(s);
  }

  return (
    <section className="shrink-0 max-h-[34dvh] overflow-y-auto lg:max-h-none lg:overflow-visible border-t border-[#3b2d47] bg-[#1b1420] px-2.5 sm:px-4 py-2 space-y-2">
      {/* Timeline Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={onSplit}
            disabled={!clips.length || isBusy}
            className="min-h-[38px] px-2.5 rounded-lg bg-[#251c2d] hover:bg-[#2f2439] border border-[#3b2d47] text-[#f6eef7] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Scissors className="w-3.5 h-3.5 text-[#ffbf47]" />
            <span>قص</span>
          </button>

          <button
            type="button"
            onClick={onDeleteClip}
            disabled={!hasSelected || isBusy}
            className="min-h-[38px] px-2.5 rounded-lg bg-[#251c2d] hover:bg-[#3a212a] border border-[#3b2d47] hover:border-[#f06d78]/50 text-[#f6eef7] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5 text-[#f06d78]" />
            <span>حذف</span>
          </button>

          <button
            type="button"
            onClick={() => onMoveClip(-1)}
            disabled={!hasSelected || selectedIndex <= 0 || isBusy}
            title="تقديم المقطع"
            aria-label="تقديم المقطع"
            className="min-h-[38px] min-w-[38px] rounded-lg bg-[#251c2d] hover:bg-[#2f2439] border border-[#3b2d47] text-[#f6eef7] inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onMoveClip(1)}
            disabled={!hasSelected || selectedIndex >= clips.length - 1 || isBusy}
            title="تأخير المقطع"
            aria-label="تأخير المقطع"
            className="min-h-[38px] min-w-[38px] rounded-lg bg-[#251c2d] hover:bg-[#2f2439] border border-[#3b2d47] text-[#f6eef7] inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <div className="flex items-center gap-0.5 rounded-lg bg-[#251c2d] border border-[#3b2d47] px-1">
            <button
              type="button"
              onClick={() => adjustZoom(-10)}
              aria-label="تصغير التايم لاين"
              className="min-h-[34px] min-w-[30px] inline-flex items-center justify-center text-[#b8a8c2] hover:text-[#f6eef7] cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono tabular-nums text-[10px] text-[#b8a8c2] px-1 select-none" dir="ltr">
              {pxPerSec}px
            </span>
            <button
              type="button"
              onClick={() => adjustZoom(10)}
              aria-label="تكبير التايم لاين"
              className="min-h-[34px] min-w-[30px] inline-flex items-center justify-center text-[#b8a8c2] hover:text-[#f6eef7] cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onTriggerImportVideo}
            disabled={isBusy}
            className="min-h-[38px] px-2.5 rounded-lg bg-[#ffbf47] hover:bg-[#ffd070] text-[#140f19] text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>فيديو</span>
          </button>
          <button
            type="button"
            onClick={onTriggerImportAudio}
            disabled={isBusy}
            className="min-h-[38px] px-2.5 rounded-lg bg-[#251c2d] hover:bg-[#2f2439] border border-[#3b2d47] text-[#f6eef7] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Music2 className="w-3.5 h-3.5 text-[#ffbf47]" />
            <span className="hidden sm:inline">موسيقى</span>
          </button>
        </div>
      </div>

      {/* Multi-Track Scrollable Container */}
      <div className="flex border border-[#3b2d47] rounded-xl overflow-hidden bg-[#140f19]">
        {/* Fixed Arabic Track Labels */}
        <div className="w-12 sm:w-16 shrink-0 bg-[#1a1321] border-l border-[#3b2d47] flex flex-col text-[10px] font-semibold text-[#b8a8c2] select-none">
          <div className="h-5 border-b border-[#2f2439]" />
          <div className="h-[54px] flex items-center justify-center gap-1 border-b border-[#2f2439]">
            <Film className="w-3 h-3 text-[#ffbf47] shrink-0" />
            <span className="hidden sm:inline">فيديو</span>
          </div>
          <div className="h-7 flex items-center justify-center gap-1 border-b border-[#2f2439]">
            <Sparkles className="w-3 h-3 text-[#b58bff] shrink-0" />
            <span className="hidden sm:inline">مؤثرات</span>
          </div>
          <div className="h-7 flex items-center justify-center gap-1 border-b border-[#2f2439]">
            <Type className="w-3 h-3 text-[#63e6be] shrink-0" />
            <span className="hidden sm:inline">نص</span>
          </div>
          <div className="min-h-[30px] flex items-center justify-center gap-1">
            <Music2 className="w-3 h-3 text-[#ffbf47] shrink-0" />
            <span className="hidden sm:inline">صوت</span>
          </div>
        </div>

        {/* Scrollable Time Tracks (LTR chronological) */}
        <div
          ref={scrollRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="flex-1 overflow-x-auto touch-pan-x"
          dir="ltr"
        >
          <div className="relative" style={{ width: `${timelineWidthPx}px` }}>
            {/* Time Ruler */}
            <div
              onClick={handleRulerClick}
              className="relative h-5 border-b border-[#2f2439] bg-[#18121f] cursor-pointer select-none"
            >
              {ticks.map((sec) => (
                <div
                  key={sec}
                  className="absolute top-0 bottom-0 flex flex-col justify-between"
                  style={{ left: `${sec * pxPerSec}px` }}
                >
                  <span className="text-[9px] font-mono tabular-nums text-[#8b7a96] pl-1 leading-tight">
                    {sec}s
                  </span>
                  <span className="w-px h-1.5 bg-[#3b2d47]" />
                </div>
              ))}
            </div>

            {/* Track 1: Video Clips */}
            <div className="relative h-[54px] border-b border-[#2f2439] flex items-stretch gap-0.5 py-0.5 px-0.5">
              {clipRanges.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-[11px] text-[#8b7a96]" dir="rtl">
                  اضغطي «+ فيديو» لإضافة مقاطع
                </div>
              ) : (
                clipRanges.map(({ clip, index, len }) => {
                  const isSelected = index === selectedIndex;
                  const widthPx = Math.max(46, Math.round(len * pxPerSec) - 2);
                  const fxLabel = clip.fx !== 'none' ? FILTER_OPTIONS.find((f) => f.id === clip.fx)?.label : null;
                  const trLabel = clip.tr !== 'none' ? TRANSITION_OPTIONS.find((t) => t.id === clip.tr)?.label : null;
                  const spdLabel = Math.abs(clip.speed - 1) > 0.01 ? `${clip.speed}×` : null;

                  return (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() => onSelectClip(index)}
                      style={{ width: `${widthPx}px` }}
                      className={`relative h-full shrink-0 rounded-md overflow-hidden text-left border cursor-pointer bg-[#251c2d] ${
                        isSelected
                          ? 'border-[#ffbf47] ring-1 ring-[#ffbf47]/70'
                          : 'border-[#3b2d47] hover:border-[#534063]'
                      }`}
                    >
                      {clip.src.thumbnail ? (
                        <img
                          src={clip.src.thumbnail}
                          alt={clip.src.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover opacity-75"
                        />
                      ) : (
                        <div className="w-full h-full bg-[#2f2439]" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/40 p-1 flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-1 text-[9px] font-semibold text-white">
                          <span className="font-mono tabular-nums inline-flex items-center gap-0.5">
                            {index + 1}
                            {clip.muted && <VolumeX className="w-2.5 h-2.5 text-[#f06d78]" />}
                          </span>
                          <span className="font-mono tabular-nums">{spdLabel || `${len.toFixed(1)}s`}</span>
                        </div>
                        <div className="text-[9px] text-[#e6dceb] truncate" dir="rtl">
                          {[fxLabel, trLabel].filter(Boolean).join(' · ') || clip.src.name}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Track 2: Effects (Camera Motion + Music FX span) */}
            <div className="relative h-7 border-b border-[#2f2439] bg-[#16111c]/80">
              {clipRanges.map(({ clip, start }) => {
                if (!clip.motion || clip.motion.type === 'none') return null;
                const label = CAMERA_MOTION_OPTIONS.find((m) => m.id === clip.motion?.type)?.label || 'حركة';
                const left = (start + clip.motion.start) * pxPerSec;
                const width = Math.max(20, (clip.motion.end - clip.motion.start) * pxPerSec);
                return (
                  <div
                    key={`fx_${clip.id}`}
                    style={{ left: `${left}px`, width: `${width}px` }}
                    className="absolute top-1 bottom-1 rounded bg-[#69499c]/75 border border-[#a27ce0]/70 px-1.5 flex items-center text-[9px] text-white font-semibold truncate"
                    dir="rtl"
                  >
                    {label}
                  </div>
                );
              })}

              {music && musicFx.enabled && (
                <div
                  style={{
                    left: `${musicFx.start * pxPerSec}px`,
                    width: `${Math.max(24, ((musicFx.end ?? safeTotal) - musicFx.start) * pxPerSec)}px`,
                  }}
                  className="absolute top-1.5 bottom-1.5 rounded bg-[#ffbf47]/20 border border-[#ffbf47]/45 pointer-events-none"
                />
              )}
            </div>

            {/* Track 3: Text & Layers (Emoji, Images, PiP) */}
            <div className="relative h-7 border-b border-[#2f2439] bg-[#140f19]">
              {texts.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSeek(t.s)}
                  style={{ left: `${t.s * pxPerSec}px`, width: `${Math.max(28, t.d * pxPerSec)}px` }}
                  className="absolute top-1 bottom-1 rounded bg-[#1f5e4d]/80 border border-[#63e6be]/60 px-1.5 flex items-center text-[9px] text-white font-medium truncate cursor-pointer"
                  dir="rtl"
                >
                  {t.text}
                </button>
              ))}
              {layers.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onSeek(l.s)}
                  style={{ left: `${l.s * pxPerSec}px`, width: `${Math.max(26, l.d * pxPerSec)}px` }}
                  className="absolute top-1 bottom-1 rounded bg-[#73425e]/85 border border-[#f783ac]/65 px-1.5 flex items-center text-[9px] text-white font-medium truncate cursor-pointer"
                  dir="rtl"
                >
                  {l.emoji ? `${l.emoji} ` : ''}
                  {l.label}
                </button>
              ))}
            </div>

            {/* Track 4: Audio (Music + Detached + Voiceover) */}
            <div className="relative min-h-[30px] py-1 space-y-1 bg-[#16111c]">
              {music && (
                <div
                  style={{ width: `${Math.min(timelineWidthPx, Math.max(48, safeTotal * pxPerSec))}px` }}
                  className="h-5 rounded bg-[#ffbf47]/20 border border-[#ffbf47]/50 px-2 flex items-center justify-between gap-1 text-[9px] text-[#ffe19c]"
                >
                  <span className="truncate font-medium">
                    {music.name}
                    {music.analysis?.bpm ? ` · ${music.analysis.bpm} BPM` : ''} · {Math.round(musicVolume * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={onRemoveMusic}
                    aria-label="إزالة الموسيقى"
                    className="hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {extraAudio.map((trk) => (
                <div
                  key={trk.id}
                  style={{
                    marginLeft: `${trk.s * pxPerSec}px`,
                    width: `${Math.max(42, trk.duration * pxPerSec)}px`,
                  }}
                  className={`h-5 rounded px-1.5 flex items-center justify-between gap-1 text-[9px] border ${
                    trk.kind === 'voiceover'
                      ? 'bg-[#284b63]/80 border-[#74c0fc]/60 text-[#d8f1ff]'
                      : 'bg-[#4f3a2e]/85 border-[#ffaa6e]/60 text-[#ffe6d5]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 truncate">
                    {trk.kind === 'voiceover' && <Mic className="w-2.5 h-2.5 shrink-0" />}
                    {trk.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveExtraAudio(trk.id)}
                    aria-label="حذف المسار الصوتي"
                    className="hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}

              {!music && extraAudio.length === 0 && (
                <div className="px-2 text-[9px] text-[#8b7a96]" dir="rtl">
                  {formatTime(0)} — أضيفي موسيقى أو تسجيل صوت أو افصلي صوت المقطع
                </div>
              )}
            </div>

            {/* Playhead Needle */}
            {totalDuration > 0 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#ffbf47] z-20"
                style={{ left: `${playheadPx}px` }}
              >
                <div className="w-2.5 h-2.5 -ml-[4px] -mt-[1px] rounded-full bg-[#ffbf47] shadow" />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
