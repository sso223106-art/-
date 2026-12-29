import React from 'react';
import {
  CheckCircle2,
  Download,
  ImagePlus,
  Loader2,
  Music2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  AUTO_MONTAGE_STYLES,
  type AutoMontageResultSummary,
  type AutoMontageStyleId,
} from '../types/autoMontage';
import { DIALECT_OPTIONS, type DialectId } from '../types/editor';

interface AutoMontageModalProps {
  open: boolean;
  existingClipCount: number;
  existingImageCount: number;
  existingMusicName: string | null;
  defaultDialect: DialectId;
  running: boolean;
  progressText: string;
  error: string | null;
  summary: AutoMontageResultSummary | null;
  canRollback: boolean;
  onImportVideos: (files: FileList | null) => void;
  onImportImages: (files: FileList | null) => void;
  onImportAudio: (files: FileList | null) => void;
  onRunAutoMontage: (style: AutoMontageStyleId, prompt: string, dialect: DialectId) => void;
  onRollbackAll: () => void;
  onApproveExport: () => void;
  onReviewManually: () => void;
  onClearSummary: () => void;
  onClose: () => void;
}

export function AutoMontageModal({
  open,
  existingClipCount,
  existingImageCount,
  existingMusicName,
  defaultDialect,
  running,
  progressText,
  error,
  summary,
  canRollback,
  onImportVideos,
  onImportImages,
  onImportAudio,
  onRunAutoMontage,
  onRollbackAll,
  onApproveExport,
  onReviewManually,
  onClearSummary,
  onClose,
}: AutoMontageModalProps) {
  const [style, setStyle] = React.useState<AutoMontageStyleId>('sad-song');
  const [prompt, setPrompt] = React.useState('');
  const [dialect, setDialect] = React.useState<DialectId>(defaultDialect);

  const vidRef = React.useRef<HTMLInputElement | null>(null);
  const imgRef = React.useRef<HTMLInputElement | null>(null);
  const audRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    setDialect(defaultDialect);
  }, [defaultDialect]);

  if (!open) return null;

  const hasAnyMedia = existingClipCount > 0 || existingImageCount > 0 || Boolean(existingMusicName);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auto-montage-title"
      dir="rtl"
      onClick={(e) => {
        if (!running && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#1f1727] border border-[#3b2d47] p-5 space-y-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#ffbf47]/15 border border-[#ffbf47]/45 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-[#ffbf47]" />
            </div>
            <div>
              <h2 id="auto-montage-title" className="text-base sm:text-lg font-bold text-[#f6eef7]">
                مونتاج تلقائي بالذكاء الاصطناعي
              </h2>
              <p className="text-[11px] text-[#b8a8c2]">
                يُنفّذ الخطة بأدوات التطبيق الفعلية ويعرض لك الملخص قبل التصدير
              </p>
            </div>
          </div>
          {!running && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 rounded-lg text-[#b8a8c2] hover:text-[#f6eef7] hover:bg-[#2d2236] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Hidden file inputs */}
        <input
          ref={vidRef}
          type="file"
          accept="video/*"
          multiple
          className="hidden"
          onChange={(e) => {
            onImportVideos(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={imgRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            onImportImages(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={audRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            onImportAudio(e.target.files);
            e.target.value = '';
          }}
        />

        {/* RUNNING STATE */}
        {running && (
          <div className="py-10 flex flex-col items-center text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#ffbf47]/15 border border-[#ffbf47]/40 flex items-center justify-center">
              <Loader2 className="w-7 h-7 text-[#ffbf47] animate-spin" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#f6eef7]">جارٍ تنفيذ المونتاج التلقائي…</p>
              <p className="text-xs text-[#b8a8c2]">{progressText || 'تحليل اللقطات وإعداد الخطة…'}</p>
            </div>
            <p className="text-[11px] text-[#8b7a96]">
              لن يتم تصدير الفيديو تلقائياً — ستراجع النتيجة أولاً.
            </p>
          </div>
        )}

        {/* SUMMARY STATE */}
        {!running && summary && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#1a2e26] border border-[#5bd19a]/40 space-y-1.5">
              <div className="flex items-center gap-2 text-[#5bd19a] text-sm font-bold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>تم تنفيذ خطة المونتاج بنجاح</span>
              </div>
              <p className="text-xs text-[#d6f5e5] leading-relaxed">{summary.plan.summaryArabic}</p>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold text-[#e6dceb]">ملخص ما تم تنفيذه على التايم لاين</h3>
              <ul className="space-y-1.5 text-xs text-[#d9cce0]">
                {summary.executedSteps.map((step, idx) => (
                  <li
                    key={idx}
                    className="p-2.5 rounded-lg bg-[#251c2d] border border-[#3b2d47] flex items-start gap-2"
                  >
                    <span className="text-[#ffbf47] font-bold shrink-0">{idx + 1}.</span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-3 rounded-xl bg-[#251c2d] border border-[#3b2d47] text-[11px] text-[#b8a8c2]">
              لم يتم تصدير الفيديو بعد. يمكنك تعديل أي خطوة يدويًا في المحرر، أو التراجع عن كل شيء، أو الموافقة للتصدير.
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={onApproveExport}
                className="w-full min-h-[44px] px-4 rounded-xl bg-[#ffbf47] hover:bg-[#ffd070] text-[#140f19] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>موافق — فتح التصدير (1080p)</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onReviewManually}
                  className="min-h-[42px] px-3 rounded-xl bg-[#251c2d] hover:bg-[#2d2236] border border-[#3b2d47] text-[#f6eef7] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#ffbf47]" />
                  <span>تعديل يدوي</span>
                </button>
                <button
                  type="button"
                  disabled={!canRollback}
                  onClick={onRollbackAll}
                  className="min-h-[42px] px-3 rounded-xl bg-[#3a212a] hover:bg-[#492733] border border-[#f06d78]/40 text-[#ffd0d4] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>تراجع عن الكل</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onClearSummary}
                className="w-full min-h-[34px] text-[11px] text-[#b8a8c2] hover:text-[#f6eef7] cursor-pointer"
              >
                إعداد مونتاج تلقائي جديد
              </button>
            </div>
          </div>
        )}

        {/* SETUP STATE */}
        {!running && !summary && (
          <div className="space-y-4">
            {/* Step 1: Upload media */}
            <section className="space-y-2">
              <h3 className="text-xs font-bold text-[#e6dceb]">1. الفيديوهات أو الصور والأغنية</h3>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => vidRef.current?.click()}
                  className="min-h-[64px] p-2 rounded-xl bg-[#251c2d] hover:bg-[#2d2236] border border-[#3b2d47] text-xs flex flex-col items-center justify-center gap-1 cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#ffbf47]" />
                  <span className="font-semibold text-[#f6eef7]">فيديوهات</span>
                  <span className="text-[10px] text-[#b8a8c2]">{existingClipCount} مقطع</span>
                </button>
                <button
                  type="button"
                  onClick={() => imgRef.current?.click()}
                  className="min-h-[64px] p-2 rounded-xl bg-[#251c2d] hover:bg-[#2d2236] border border-[#3b2d47] text-xs flex flex-col items-center justify-center gap-1 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4 text-[#ffbf47]" />
                  <span className="font-semibold text-[#f6eef7]">صور</span>
                  <span className="text-[10px] text-[#b8a8c2]">{existingImageCount} صورة</span>
                </button>
                <button
                  type="button"
                  onClick={() => audRef.current?.click()}
                  className="min-h-[64px] p-2 rounded-xl bg-[#251c2d] hover:bg-[#2d2236] border border-[#3b2d47] text-xs flex flex-col items-center justify-center gap-1 cursor-pointer"
                >
                  <Music2 className="w-4 h-4 text-[#ffbf47]" />
                  <span className="font-semibold text-[#f6eef7]">أغنية</span>
                  <span className="text-[10px] text-[#b8a8c2] truncate max-w-full">
                    {existingMusicName ? 'تمت الإضافة' : 'اختياري'}
                  </span>
                </button>
              </div>
              {existingMusicName && (
                <p className="text-[11px] text-[#5bd19a] truncate">الأغنية: {existingMusicName}</p>
              )}
            </section>

            {/* Step 2: Style selection */}
            <section className="space-y-2">
              <h3 className="text-xs font-bold text-[#e6dceb]">2. اختر الستايل</h3>
              <div className="grid grid-cols-2 gap-2">
                {AUTO_MONTAGE_STYLES.map((opt) => {
                  const active = style === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStyle(opt.id)}
                      className={`p-3 rounded-xl border text-right space-y-1 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#ffbf47]/15 border-[#ffbf47]'
                          : 'bg-[#251c2d] border-[#3b2d47] hover:border-[#534063]'
                      }`}
                    >
                      <span
                        className={`block text-xs font-bold ${
                          active ? 'text-[#ffbf47]' : 'text-[#f6eef7]'
                        }`}
                      >
                        {opt.label}
                      </span>
                      <span className="block text-[10.5px] text-[#b8a8c2] leading-snug">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Step 3: Free-form Arabic prompt */}
            <section className="space-y-1.5">
              <label className="block text-xs font-bold text-[#e6dceb]">
                3. أو اكتب طلبك بالعربي (اختياري)
              </label>
              <textarea
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="مثال: خليه مقاس ريلز بألوان دافئة، قص على الإيقاع، مع عنوان في البداية واسم غزال…"
                className="w-full rounded-xl bg-[#251c2d] border border-[#3b2d47] focus:border-[#ffbf47] focus:outline-none p-2.5 text-xs text-[#f6eef7] placeholder:text-[#7c6b87] resize-none"
              />
            </section>

            {/* Dialect picker for speech videos */}
            {style === 'social-talk' && (
              <section className="space-y-1.5">
                <span className="block text-xs font-bold text-[#e6dceb]">لهجة الكابشن</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {DIALECT_OPTIONS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDialect(d.id)}
                      className={`min-h-[36px] rounded-lg border text-xs font-semibold cursor-pointer ${
                        dialect === d.id
                          ? 'bg-[#ffbf47] text-[#140f19] border-[#ffbf47]'
                          : 'bg-[#251c2d] text-[#e6dceb] border-[#3b2d47]'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-[#3a212a] border border-[#f06d78]/50 text-xs text-[#ffd0d4]">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={!hasAnyMedia}
              onClick={() => onRunAutoMontage(style, prompt, dialect)}
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#ffbf47] hover:bg-[#ffd070] text-[#140f19] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Sparkles className="w-4 h-4" />
              <span>ابدأ المونتاج التلقائي</span>
            </button>

            <p className="text-[11px] text-[#8b7a96] text-center leading-relaxed">
              لن يتم حذف الصمت أو الكلمات الزائدة من الأغاني أبدًا — فقط من فيديوهات الكلام عند اختيارها.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
