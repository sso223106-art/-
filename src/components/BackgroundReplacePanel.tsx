import React from 'react';
import {
  Contrast,
  Eye,
  ImagePlus,
  Layers,
  Loader2,
  Trash2,
  Video,
} from 'lucide-react';
import type { BackgroundReplaceConfig, BackgroundReplaceMode } from '../types/editor';
import {
  ensureSegmenterLoaded,
  subscribeSegmenterStatus,
  type SegmenterStatus,
} from '../utils/backgroundSegmenter';

interface BackgroundReplacePanelProps {
  hasClip: boolean;
  config: BackgroundReplaceConfig;
  compareOriginal: boolean;
  onCompareOriginalChange: (val: boolean) => void;
  onChange: (patch: Partial<BackgroundReplaceConfig>) => void;
  onApplyAll: () => void;
  onTriggerImportImage: () => void;
  onTriggerImportVideo: () => void;
}

const MODES: Array<{ id: BackgroundReplaceMode; label: string; desc: string }> = [
  { id: 'none', label: 'الأصلي', desc: 'بدون تغيير' },
  { id: 'black', label: 'أسود', desc: 'خلفية سودا' },
  { id: 'color', label: 'لون ثابت', desc: 'أي لون تختاريه' },
  { id: 'gradient', label: 'تدرج لوني', desc: 'لونين متداخلين' },
  { id: 'blur', label: 'تمويه', desc: 'عزل ضبابي' },
  { id: 'image', label: 'صورة', desc: 'من جهازك' },
  { id: 'video', label: 'فيديو', desc: 'خلفية متحركة' },
];

export function BackgroundReplacePanel({
  hasClip,
  config,
  compareOriginal,
  onCompareOriginalChange,
  onChange,
  onApplyAll,
  onTriggerImportImage,
  onTriggerImportVideo,
}: BackgroundReplacePanelProps) {
  const [segStatus, setSegStatus] = React.useState<SegmenterStatus>('idle');
  const [segError, setSegError] = React.useState<string | null>(null);

  React.useEffect(() => {
    return subscribeSegmenterStatus((s, err) => {
      setSegStatus(s);
      setSegError(err);
    });
  }, []);

  const handleSelectMode = (mode: BackgroundReplaceMode) => {
    if (mode !== 'none') {
      ensureSegmenterLoaded().catch(() => {});
    }
    onChange({ mode });
  };

  if (!hasClip) {
    return (
      <div className="p-4 rounded-2xl bg-[#241b2e] border border-[#3b2d47] text-center space-y-2">
        <p className="text-sm font-bold text-[#f6eef7]">ضيفي فيديو الأول</p>
        <p className="text-xs text-[#c2b2cd]">
          عشان تغيّري الخلفية بدون شاشة خضرا، اختاري مقطع فيديو من الخطوة ١.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-[#f6eef7]">تغيير الخلفية بدون كروما</h3>
          <p className="text-xs text-[#c2b2cd] mt-0.5">
            الذكاء الاصطناعي بيسيب الشخص ظاهر ويغيّر اللي وراه على جهازك.
          </p>
        </div>

        {config.mode !== 'none' && (
          <button
            type="button"
            onClick={() => onCompareOriginalChange(!compareOriginal)}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border shrink-0 cursor-pointer ${
              compareOriginal
                ? 'bg-[#ffbf47] text-[#140f19] border-[#ffbf47]'
                : 'bg-[#241b2e] text-[#f6eef7] border-[#433352]'
            }`}
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>{compareOriginal ? 'الأصلي' : 'قبل/بعد'}</span>
          </button>
        )}
      </div>

      {/* MediaPipe status banner */}
      {segStatus === 'loading' && (
        <div className="p-3 rounded-xl bg-[#271c33] border border-[#ffbf47]/45 text-xs text-[#ffbf47] flex items-center gap-2 font-semibold">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>بنجهّز عزل الخلفية على جهازك… لحظات في أول استخدام بس.</span>
        </div>
      )}
      {segStatus === 'error' && segError && (
        <div className="p-3 rounded-xl bg-[#3a212a] border border-[#f06d78]/50 text-xs text-[#ffd0d4] leading-relaxed">
          {segError}
        </div>
      )}

      {/* Mode Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {MODES.map((m) => {
          const active = config.mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => handleSelectMode(m.id)}
              className={`min-h-[58px] p-2.5 rounded-xl border text-right flex flex-col justify-center gap-0.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#ffbf47]/15 border-[#ffbf47] text-[#ffbf47]'
                  : 'bg-[#241b2e] border-[#3b2d47] text-[#f6eef7] hover:border-[#5a456e]'
              }`}
            >
              <span className="text-xs font-extrabold">{m.label}</span>
              <span className="text-[10.5px] text-[#b8a8c2]">{m.desc}</span>
            </button>
          );
        })}
      </div>

      {/* Color pickers */}
      {config.mode === 'color' && (
        <label className="flex items-center justify-between gap-2 px-3.5 min-h-[46px] rounded-xl bg-[#241b2e] border border-[#3b2d47] text-xs font-bold text-[#f6eef7] cursor-pointer">
          <span>اختاري لون الخلفية</span>
          <input
            type="color"
            value={config.color}
            onChange={(e) => onChange({ color: e.target.value })}
            className="w-9 h-8 rounded cursor-pointer bg-transparent border-0"
          />
        </label>
      )}

      {config.mode === 'gradient' && (
        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex items-center justify-between gap-2 px-3 min-h-[44px] rounded-xl bg-[#241b2e] border border-[#3b2d47] text-xs font-bold text-[#f6eef7] cursor-pointer">
            <span>اللون الأول</span>
            <input
              type="color"
              value={config.color}
              onChange={(e) => onChange({ color: e.target.value })}
              className="w-8 h-7 rounded cursor-pointer bg-transparent border-0"
            />
          </label>
          <label className="flex items-center justify-between gap-2 px-3 min-h-[44px] rounded-xl bg-[#241b2e] border border-[#3b2d47] text-xs font-bold text-[#f6eef7] cursor-pointer">
            <span>اللون الثاني</span>
            <input
              type="color"
              value={config.color2}
              onChange={(e) => onChange({ color2: e.target.value })}
              className="w-8 h-7 rounded cursor-pointer bg-transparent border-0"
            />
          </label>
        </div>
      )}

      {config.mode === 'image' && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTriggerImportImage}
            className="flex-1 min-h-[46px] px-3 rounded-xl bg-[#241b2e] hover:bg-[#2f233b] border border-dashed border-[#ffbf47]/60 text-xs font-bold text-[#f6eef7] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <ImagePlus className="w-4 h-4 text-[#ffbf47]" />
            <span>{config.imageUrl ? 'تغيير صورة الخلفية' : 'اختاري صورة للخلفية'}</span>
          </button>
          {config.imageUrl && (
            <button
              type="button"
              onClick={() => onChange({ imageUrl: undefined, imageEl: undefined, imageFile: undefined })}
              aria-label="حذف صورة الخلفية"
              className="min-h-[46px] min-w-[46px] rounded-xl bg-[#241b2e] border border-[#3b2d47] text-[#b8a8c2] hover:text-[#f06d78] inline-flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {config.mode === 'video' && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTriggerImportVideo}
            className="flex-1 min-h-[46px] px-3 rounded-xl bg-[#241b2e] hover:bg-[#2f233b] border border-dashed border-[#ffbf47]/60 text-xs font-bold text-[#f6eef7] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Video className="w-4 h-4 text-[#ffbf47]" />
            <span>{config.videoUrl ? 'تغيير فيديو الخلفية' : 'اختاري فيديو للخلفية'}</span>
          </button>
          {config.videoUrl && (
            <button
              type="button"
              onClick={() => onChange({ videoUrl: undefined, videoEl: undefined, videoFile: undefined })}
              aria-label="حذف فيديو الخلفية"
              className="min-h-[46px] min-w-[46px] rounded-xl bg-[#241b2e] border border-[#3b2d47] text-[#b8a8c2] hover:text-[#f06d78] inline-flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {config.mode === 'blur' && (
        <label className="block space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#c2b2cd]">
            <span>درجة التمويه</span>
            <span className="font-mono tabular-nums text-[#ffbf47] font-bold">
              {Math.round(config.blurAmount * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.15}
            max={1}
            step={0.05}
            value={config.blurAmount}
            onChange={(e) => onChange({ blurAmount: Number(e.target.value) })}
            className="studio-slider w-full"
          />
        </label>
      )}

      {config.mode !== 'none' && (
        <div className="space-y-3 pt-2 border-t border-[#3b2d47]">
          {/* B&W background only */}
          <button
            type="button"
            onClick={() => onChange({ bgGrayscale: !config.bgGrayscale })}
            className={`w-full min-h-[46px] px-3.5 rounded-xl border flex items-center justify-between text-xs font-bold cursor-pointer ${
              config.bgGrayscale
                ? 'bg-[#ffbf47]/15 border-[#ffbf47] text-[#ffbf47]'
                : 'bg-[#241b2e] border-[#3b2d47] text-[#f6eef7]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Contrast className="w-4 h-4 shrink-0" />
              <span>أبيض وأسود للخلفية فقط (الشخص بالألوان)</span>
            </span>
            <span>{config.bgGrayscale ? 'شغّال' : 'مقفل'}</span>
          </button>

          {/* Edge Feathering */}
          <label className="block space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#c2b2cd]">
              <span>تنعيم الحواف</span>
              <span className="font-mono tabular-nums text-[#ffbf47] font-bold">
                {Math.round(config.edgeFeather * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={config.edgeFeather}
              onChange={(e) => onChange({ edgeFeather: Number(e.target.value) })}
              className="studio-slider w-full"
            />
          </label>

          {/* Apply to whole video */}
          <button
            type="button"
            onClick={onApplyAll}
            className="w-full min-h-[44px] px-3 rounded-xl bg-[#271c33] hover:bg-[#322442] border border-[#ffbf47]/50 text-[#ffbf47] text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span>تطبيق الخلفية دي على الفيديو كله</span>
          </button>
        </div>
      )}
    </div>
  );
}
