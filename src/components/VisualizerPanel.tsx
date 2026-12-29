import React from 'react';
import {
  Crosshair,
  Hand,
  ImagePlus,
  Move,
  Music2,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  VISUALIZER_BG_PRESETS,
  VISUALIZER_PALETTES,
  VISUALIZER_STYLES,
  type VisualizerBgPresetId,
  type VisualizerConfig,
  type VisualizerStyleId,
} from '../types/editor';
import { renderThreeThumbnailToCanvas } from '../utils/threeVisualizerEngine';
import { getBgPresetThumbnailUrl } from '../utils/webglVisualizer';

interface VisualizerPanelProps {
  config: VisualizerConfig;
  hasMusic: boolean;
  musicName?: string | null;
  dragMode: boolean;
  coverDragMode: boolean;
  onDragModeChange: (active: boolean) => void;
  onCoverDragModeChange: (active: boolean) => void;
  onChange: (patch: Partial<VisualizerConfig>) => void;
  onTriggerImportCover: () => void;
  onClearCover: () => void;
  onTriggerImportBg: () => void;
  onClearBg: () => void;
  onTriggerImportAudio: () => void;
}

const BG_FALLBACK_GRADIENTS: Record<VisualizerBgPresetId, string> = {
  smoke: 'radial-gradient(circle at 50% 50%, #5c3e39 0%, #1a1011 75%)',
  fire: 'linear-gradient(180deg, #1b0608 0%, #8e2408 55%, #ffab2e 100%)',
  rain: 'linear-gradient(180deg, #0b132b 0%, #1c2541 60%, #3a506b 100%)',
  stars: 'radial-gradient(circle at 40% 35%, #4a3140 0%, #09060d 80%)',
  'sunset-sea': 'linear-gradient(180deg, #2d1b28 0%, #b53f52 44%, #ff9b42 54%, #100c14 100%)',
  'custom-blur': 'radial-gradient(circle at 50% 50%, #523836 0%, #181011 80%)',
};

export function VisualizerPanel({
  config,
  hasMusic,
  musicName,
  dragMode,
  coverDragMode,
  onDragModeChange,
  onCoverDragModeChange,
  onChange,
  onTriggerImportCover,
  onClearCover,
  onTriggerImportBg,
  onClearBg,
  onTriggerImportAudio,
}: VisualizerPanelProps) {
  const [bgThumbs, setBgThumbs] = React.useState<Record<string, string>>({});
  const thumbRefs = React.useRef<Partial<Record<VisualizerStyleId, HTMLCanvasElement | null>>>({});

  // Single staggered RAF loop animating ALL 10 live WebGL/Three.js shader thumbnails
  // without creating extra WebGL contexts (mobile-safe!)
  React.useEffect(() => {
    let rafId = 0;
    let cursor = 0;
    const start = performance.now();

    const step = (now: number) => {
      rafId = requestAnimationFrame(step);
      const t = (now - start) / 1000;

      // Render active style + 1 rotating style per frame for silky 60fps smoothness
      const activeCanvas = thumbRefs.current[config.style];
      if (activeCanvas) {
        renderThreeThumbnailToCanvas(
          activeCanvas,
          config.style,
          config.color,
          config.color2,
          config.useGradient,
          t
        );
      }

      const item = VISUALIZER_STYLES[cursor % VISUALIZER_STYLES.length];
      cursor++;
      if (item && item.id !== config.style) {
        const c = thumbRefs.current[item.id];
        if (c) {
          renderThreeThumbnailToCanvas(
            c,
            item.id,
            config.color,
            config.color2,
            config.useGradient,
            t + cursor * 0.13
          );
        }
      }
    };

    // Draw initial frame for all 10 cards right away
    for (let i = 0; i < VISUALIZER_STYLES.length; i++) {
      const st = VISUALIZER_STYLES[i];
      const c = thumbRefs.current[st.id];
      if (c) {
        renderThreeThumbnailToCanvas(
          c,
          st.id,
          config.color,
          config.color2,
          config.useGradient,
          0.6 + i * 0.45
        );
      }
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [config.style, config.color, config.color2, config.useGradient]);

  React.useEffect(() => {
    const next: Record<string, string> = {};
    for (const preset of VISUALIZER_BG_PRESETS) {
      if (preset.id === 'custom-blur') continue;
      const url = getBgPresetThumbnailUrl(preset.id, config.color, config.useGradient ? config.color2 : config.color);
      if (url) next[preset.id] = url;
    }
    setBgThumbs(next);
  }, [config.color, config.color2, config.useGradient]);

  return (
    <div className="space-y-5">
      {/* Enable toggle & quick audio link */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#faf2ec] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#e5bd73]" />
              <span>مؤثرات مرئية HD (Three.js + Shaders)</span>
            </h2>
            <p className="text-[11px] text-[#dcc7bd] mt-0.5">
              10 أشكال واقعية مختلفة تمامًا تتحرك حسب صوت الأغنية الحقيقي وتظهر في التصدير 1080p.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChange({ enabled: !config.enabled })}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              config.enabled
                ? 'bg-[#e5bd73] text-[#170f0f] border-[#e5bd73]'
                : 'bg-[#281b1d] text-[#faf2ec] border-[#543e3a] hover:border-[#785a4d]'
            }`}
          >
            {config.enabled ? 'مفعّل' : 'تفعيل'}
          </button>
        </div>

        <button
          type="button"
          onClick={onTriggerImportAudio}
          className="w-full min-h-[42px] px-3 rounded-xl bg-[#281b1d] hover:bg-[#342427] border border-[#543e3a] text-xs text-[#faf2ec] flex items-center justify-between gap-2 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <Music2 className="w-4 h-4 text-[#e5bd73] shrink-0" />
            <span className="truncate font-semibold">
              {hasMusic ? musicName || 'أغنية مضافة' : 'إضافة أغنية لربط التردد والإيقاع'}
            </span>
          </span>
          <span className="text-[11px] text-[#e5bd73] shrink-0 font-bold">
            {hasMusic ? 'تغيير' : 'اختيار'}
          </span>
        </button>
      </section>

      {/* 10 Realistic HD Shader Shapes with Live Animated Previews */}
      <section className="space-y-2.5 pt-2 border-t border-[#543e3a]/70">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-[#faf2ec]">اختاري الشكل (10 أشكال واقعية)</h3>
          <span className="text-[11px] text-[#e5bd73] font-bold">معاينة متحركة</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {VISUALIZER_STYLES.map((st, idx) => {
            const active = config.style === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onChange({ style: st.id, enabled: true })}
                className={`p-1.5 rounded-2xl border text-right space-y-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#362426] border-[#e5bd73] shadow-[0_0_14px_rgba(229,189,115,0.22)]'
                    : 'bg-[#231719] border-[#543e3a]/80 hover:border-[#785a4d]'
                }`}
              >
                <div className="relative rounded-xl overflow-hidden bg-[#120a0c] border border-[#3f2c2a]">
                  <canvas
                    ref={(el) => {
                      thumbRefs.current[st.id] = el;
                    }}
                    width={180}
                    height={108}
                    className="w-full h-[72px] block"
                    aria-hidden="true"
                  />
                  <span
                    className={`absolute top-1.5 right-1.5 min-w-[20px] h-[20px] px-1 rounded-full text-[10px] font-extrabold inline-flex items-center justify-center ${
                      active
                        ? 'bg-[#e5bd73] text-[#170f0f]'
                        : 'bg-[#170f0f]/80 text-[#e5bd73] border border-[#e5bd73]/40'
                    }`}
                  >
                    {idx + 1}
                  </span>
                </div>
                <div className="px-1 pb-0.5">
                  <span
                    className={`block text-xs font-extrabold truncate ${
                      active ? 'text-[#e5bd73]' : 'text-[#faf2ec]'
                    }`}
                  >
                    {st.label}
                  </span>
                  <span className="block text-[10px] text-[#cbb7ae] truncate">
                    {st.hint}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Prominent Circle Cover Image Picker + Zoom & Pan */}
      <section className="p-3 rounded-2xl bg-[#2a1c1f] border border-[#e5bd73]/45 space-y-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onTriggerImportCover}
            aria-label="اختاري صورتي"
            className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-[#e5bd73] bg-[#160f10] flex items-center justify-center shrink-0 cursor-pointer shadow-[0_0_20px_rgba(229,189,115,0.22)]"
          >
            {config.coverUrl ? (
              <img
                src={config.coverUrl}
                alt="صورتي داخل الدائرة"
                className="w-full h-full object-cover"
                style={{
                  transform: `translate(${(config.coverOffsetX ?? 0) * 18}%, ${(config.coverOffsetY ?? 0) * 18}%) scale(${config.coverScale ?? 1})`,
                }}
              />
            ) : (
              <ImagePlus className="w-6 h-6 text-[#e5bd73]" />
            )}
          </button>

          <div className="flex-1 min-w-0 space-y-1.5">
            <button
              type="button"
              onClick={onTriggerImportCover}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#e5bd73] hover:bg-[#f3d28f] text-[#170f0f] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 shrink-0" />
              <span>{config.coverUrl ? 'تغيير صورتي' : 'اختاري صورتي للدائرة'}</span>
            </button>
            {config.coverUrl && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const next = !coverDragMode;
                    onCoverDragModeChange(next);
                    if (next) onDragModeChange(false);
                  }}
                  className={`flex-1 min-h-[32px] px-2 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 border cursor-pointer ${
                    coverDragMode
                      ? 'bg-[#e5bd73]/20 border-[#e5bd73] text-[#e5bd73]'
                      : 'bg-[#1c1314] border-[#543e3a] text-[#faf2ec]'
                  }`}
                >
                  <Hand className="w-3.5 h-3.5 shrink-0" />
                  <span>{coverDragMode ? 'اسحبي جوه الدائرة' : 'تحريك باللمس'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ coverScale: 1, coverOffsetX: 0, coverOffsetY: 0 })}
                  title="إعادة ضبط الصورة"
                  aria-label="إعادة ضبط الصورة"
                  className="min-h-[32px] min-w-[32px] rounded-lg bg-[#1c1314] border border-[#543e3a] text-[#dcc7bd] hover:text-[#faf2ec] inline-flex items-center justify-center cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onClearCover}
                  aria-label="حذف الصورة"
                  className="min-h-[32px] min-w-[32px] rounded-lg bg-[#1c1314] border border-[#543e3a] text-[#dcc7bd] hover:text-[#f07382] inline-flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {config.coverUrl && (
          <div className="space-y-2 pt-2 border-t border-[#543e3a]/60">
            <label className="block space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#dcc7bd]">
                <span>تكبير الصورة داخل الدائرة</span>
                <span className="font-mono tabular-nums text-[#e5bd73]">
                  {Math.round((config.coverScale ?? 1) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={3}
                step={0.02}
                value={config.coverScale ?? 1}
                onChange={(e) => onChange({ coverScale: Number(e.target.value) })}
                className="studio-slider w-full"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[#dcc7bd]">
                  <span>تحريك أفقي</span>
                  <span className="font-mono tabular-nums text-[#faf2ec]">
                    {Math.round((config.coverOffsetX ?? 0) * 100)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.02}
                  value={config.coverOffsetX ?? 0}
                  onChange={(e) => onChange({ coverOffsetX: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[#dcc7bd]">
                  <span>تحريك رأسي</span>
                  <span className="font-mono tabular-nums text-[#faf2ec]">
                    {Math.round((config.coverOffsetY ?? 0) * 100)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.02}
                  value={config.coverOffsetY ?? 0}
                  onChange={(e) => onChange({ coverOffsetY: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </label>
            </div>
          </div>
        )}
      </section>

      {/* Color & gradient */}
      <section className="space-y-3 pt-2 border-t border-[#543e3a]/70">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-extrabold text-[#faf2ec]">ألواني والتدرج</h3>
          <button
            type="button"
            onClick={() => onChange({ useGradient: !config.useGradient })}
            className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
              config.useGradient
                ? 'bg-[#e5bd73]/20 border-[#e5bd73] text-[#e5bd73]'
                : 'bg-[#281b1d] border-[#543e3a] text-[#dcc7bd]'
            }`}
          >
            {config.useGradient ? 'تدرج مفعّل' : 'لون واحد'}
          </button>
        </div>

        <div className="grid grid-cols-6 gap-1.5">
          {VISUALIZER_PALETTES.map((p) => (
            <button
              key={p.label}
              type="button"
              title={p.label}
              onClick={() => onChange({ color: p.color, color2: p.color2, useGradient: true })}
              className="h-8 rounded-lg border border-[#785a4d] cursor-pointer"
              style={{
                background: `linear-gradient(135deg, ${p.color}, ${p.color2})`,
              }}
              aria-label={p.label}
            />
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex items-center justify-between gap-2 px-3 min-h-[40px] rounded-xl bg-[#281b1d] border border-[#543e3a] text-xs text-[#faf2ec] cursor-pointer">
            <span>اللون الأساسي</span>
            <input
              type="color"
              value={config.color}
              onChange={(e) => onChange({ color: e.target.value })}
              className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
            />
          </label>
          <label
            className={`flex items-center justify-between gap-2 px-3 min-h-[40px] rounded-xl bg-[#281b1d] border border-[#543e3a] text-xs text-[#faf2ec] cursor-pointer ${
              config.useGradient ? '' : 'opacity-45'
            }`}
          >
            <span>لون التدرج</span>
            <input
              type="color"
              value={config.color2}
              disabled={!config.useGradient}
              onChange={(e) => onChange({ color2: e.target.value })}
              className="w-7 h-7 rounded cursor-pointer bg-transparent border-0 disabled:cursor-not-allowed"
            />
          </label>
        </div>
      </section>

      {/* Realistic WebGL Background Scenes */}
      <section className="space-y-2.5 pt-2 border-t border-[#543e3a]/70">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-extrabold text-[#faf2ec]">خلفية الفيديو (اختياري)</h3>
          <span className="text-[10.5px] text-[#e5bd73] font-semibold">لا تُظهر خلفية التطبيق</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {VISUALIZER_BG_PRESETS.map((preset) => {
            const active = (config.bgPreset ?? 'smoke') === preset.id;
            const thumb = preset.id === 'custom-blur' ? config.bgUrl || config.coverUrl : bgThumbs[preset.id];
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange({ bgPreset: preset.id, enabled: true })}
                className={`p-1 rounded-xl border text-center space-y-1 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#e5bd73]/18 border-[#e5bd73]'
                    : 'bg-[#281b1d] border-[#543e3a]/80 hover:border-[#785a4d]'
                }`}
              >
                <div
                  className="w-full h-[46px] rounded-lg overflow-hidden bg-[#120a0c] relative"
                  style={{ backgroundImage: BG_FALLBACK_GRADIENTS[preset.id] }}
                >
                  {thumb && (
                    <img
                      src={thumb}
                      alt={preset.label}
                      className={`w-full h-full object-cover ${preset.id === 'custom-blur' ? 'blur-[2px] scale-110' : ''}`}
                    />
                  )}
                </div>
                <span
                  className={`block text-[10px] font-bold truncate ${
                    active ? 'text-[#e5bd73]' : 'text-[#faf2ec]'
                  }`}
                >
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>

        {(config.bgPreset === 'custom-blur' || config.bgUrl) && (
          <div className="p-2.5 rounded-xl bg-[#281b1d] border border-[#543e3a] space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onTriggerImportBg}
                className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#1c1314] hover:bg-[#342427] border border-dashed border-[#e5bd73]/50 text-[#faf2ec] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5 text-[#e5bd73]" />
                <span>{config.bgUrl ? 'تغيير صورة الخلفية' : 'اختيار صورة للخلفية'}</span>
              </button>
              {config.bgUrl && (
                <button
                  type="button"
                  onClick={onClearBg}
                  aria-label="حذف صورة الخلفية"
                  className="min-h-[38px] min-w-[38px] rounded-lg bg-[#1c1314] border border-[#543e3a] text-[#dcc7bd] hover:text-[#f07382] inline-flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <label className="block space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#dcc7bd]">
                <span>شدة ضبابية الخلفية</span>
                <span className="font-mono tabular-nums text-[#faf2ec]">
                  {Math.round((config.bgBlur ?? 0.65) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={config.bgBlur ?? 0.65}
                onChange={(e) => onChange({ bgBlur: Number(e.target.value) })}
                className="studio-slider w-full"
              />
            </label>
          </div>
        )}
      </section>

      {/* Glow & Sparks Controls */}
      <section className="space-y-2.5 pt-2 border-t border-[#543e3a]/70">
        <h3 className="text-xs font-bold text-[#faf2ec]">التوهج والشرر السينمائي</h3>
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[#dcc7bd]">
              <span>شدة التوهج</span>
              <span className="font-mono tabular-nums text-[#e5bd73]">
                {Math.round((config.glowIntensity ?? 1) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={1.5}
              step={0.05}
              value={config.glowIntensity ?? 1}
              onChange={(e) => onChange({ glowIntensity: Number(e.target.value) })}
              className="studio-slider w-full"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[#dcc7bd]">
              <span>الشرر والجزيئات</span>
              <span className="font-mono tabular-nums text-[#e5bd73]">
                {Math.round((config.sparksIntensity ?? 1) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.05}
              value={config.sparksIntensity ?? 1}
              onChange={(e) => onChange({ sparksIntensity: Number(e.target.value) })}
              className="studio-slider w-full"
            />
          </label>
        </div>
      </section>

      {/* Size, Opacity & Touch Positioning */}
      <section className="space-y-3 pt-2 border-t border-[#543e3a]/70">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-[#faf2ec]">الحجم والشفافية والمكان</h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const next = !dragMode;
                onDragModeChange(next);
                if (next) onCoverDragModeChange(false);
              }}
              className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border cursor-pointer ${
                dragMode
                  ? 'bg-[#e5bd73] text-[#170f0f] border-[#e5bd73]'
                  : 'bg-[#281b1d] text-[#faf2ec] border-[#543e3a]'
              }`}
            >
              <Move className="w-3.5 h-3.5" />
              <span>{dragMode ? 'اسحبي الشكل' : 'تحريك المكان'}</span>
            </button>
            <button
              type="button"
              onClick={() => onChange({ x: 0.5, y: 0.45 })}
              title="إرجاع للمنتصف"
              aria-label="إرجاع للمنتصف"
              className="min-h-[32px] min-w-[32px] rounded-lg bg-[#281b1d] border border-[#543e3a] text-[#dcc7bd] hover:text-[#faf2ec] inline-flex items-center justify-center cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <label className="block space-y-1">
          <div className="flex items-center justify-between text-xs text-[#dcc7bd]">
            <span>الحجم</span>
            <span className="font-mono tabular-nums text-[#faf2ec]">{Math.round(config.scale * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.35}
            max={1.6}
            step={0.02}
            value={config.scale}
            onChange={(e) => onChange({ scale: Number(e.target.value) })}
            className="studio-slider w-full"
          />
        </label>

        <label className="block space-y-1">
          <div className="flex items-center justify-between text-xs text-[#dcc7bd]">
            <span>الشفافية</span>
            <span className="font-mono tabular-nums text-[#faf2ec]">{Math.round(config.opacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.15}
            max={1}
            step={0.02}
            value={config.opacity}
            onChange={(e) => onChange({ opacity: Number(e.target.value) })}
            className="studio-slider w-full"
          />
        </label>
      </section>

      {/* Song title & artist name under the circle */}
      <section className="space-y-2.5 pt-2 border-t border-[#543e3a]/70">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-[#faf2ec]">اسم الأغنية والفنانة</h3>
          <button
            type="button"
            onClick={() => onChange({ showMeta: !config.showMeta })}
            className={`min-h-[28px] px-2.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
              config.showMeta
                ? 'bg-[#e5bd73]/20 border-[#e5bd73] text-[#e5bd73]'
                : 'bg-[#281b1d] border-[#543e3a] text-[#dcc7bd]'
            }`}
          >
            {config.showMeta ? 'ظاهر' : 'مخفي'}
          </button>
        </div>

        <label className="block space-y-1">
          <span className="text-[11px] text-[#dcc7bd]">اسم الأغنية</span>
          <input
            type="text"
            value={config.songTitle}
            placeholder="مثال: يا ليل العيون"
            onChange={(e) => onChange({ songTitle: e.target.value })}
            className="w-full min-h-[40px] rounded-xl bg-[#281b1d] border border-[#543e3a] focus:border-[#e5bd73] focus:outline-none px-3 text-sm text-[#faf2ec] placeholder:text-[#9c847c]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] text-[#dcc7bd]">اسم الفنانة</span>
          <input
            type="text"
            value={config.artistName}
            placeholder="غزال"
            onChange={(e) => onChange({ artistName: e.target.value })}
            className="w-full min-h-[40px] rounded-xl bg-[#281b1d] border border-[#543e3a] focus:border-[#e5bd73] focus:outline-none px-3 text-sm text-[#faf2ec] placeholder:text-[#9c847c]"
          />
        </label>
      </section>
    </div>
  );
}
