import React from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Share2,
  X,
} from 'lucide-react';
import { ASPECT_OPTIONS, type AspectRatioId } from '../types/editor';

export interface ExportResult {
  blob: Blob;
  url: string;
  filename: string;
  mimeType: string;
}

interface ExportModalProps {
  open: boolean;
  aspect: AspectRatioId;
  exporting: boolean;
  progress: number;
  result: ExportResult | null;
  error: string | null;
  defaultTitle?: string;
  onStartExport: () => void;
  onCancelExport: () => void;
  onClose: () => void;
}

const DEFAULT_PUBLISH_DESC = `كلمات غزال

تابعوني ع موقع السوشيال ده @gazelle_l99`;

const SOCIAL_PLATFORMS = [
  { id: 'tiktok', label: 'افتحي TikTok', url: 'https://www.tiktok.com/upload' },
  { id: 'youtube', label: 'افتحي YouTube', url: 'https://studio.youtube.com' },
  { id: 'instagram', label: 'افتحي Instagram', url: 'https://www.instagram.com/' },
];

export function ExportModal({
  open,
  aspect,
  exporting,
  progress,
  result,
  error,
  defaultTitle = '',
  onStartExport,
  onCancelExport,
  onClose,
}: ExportModalProps) {
  const [title, setTitle] = React.useState(defaultTitle || 'مونتاج غزال');
  const [description, setDescription] = React.useState(DEFAULT_PUBLISH_DESC);
  const [copiedField, setCopiedField] = React.useState<'title' | 'desc' | null>(null);
  const [shareNote, setShareNote] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (result) {
      setTitle(defaultTitle.trim() || 'مونتاج غزال');
      setDescription(DEFAULT_PUBLISH_DESC);
      setShareNote(null);
    }
  }, [result, defaultTitle]);

  if (!open) return null;

  const spec = ASPECT_OPTIONS.find((a) => a.id === aspect) || ASPECT_OPTIONS[0];
  const canShareFile =
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    result !== null &&
    (() => {
      try {
        const f = new File([result.blob], result.filename, { type: result.mimeType });
        return navigator.canShare({ files: [f] });
      } catch {
        return false;
      }
    })();

  const handleCopy = async (field: 'title' | 'desc', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      setShareNote('اضغطي مطولاً على النص لنسخه يدويًا.');
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const a = document.createElement('a');
    a.href = result.url;
    a.download = result.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleShare = async () => {
    if (!result) return;
    setShareNote(null);
    if (!canShareFile) {
      handleDownload();
      setShareNote('جهازك لا يدعم المشاركة المباشرة للملف؛ تم حفظ الفيديو وتقدري تفتحي المنصة من تحت.');
      return;
    }
    try {
      const file = new File([result.blob], result.filename, { type: result.mimeType });
      await navigator.share({
        files: [file],
        title: title.trim() || 'مونتاج غزال',
        text: description.trim(),
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      handleDownload();
      setShareNote('تعذرت المشاركة المباشرة؛ تم حفظ الفيديو، تقدري تفتحي المنصة وترفعيه منها.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-title"
      dir="rtl"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-[#1f1727] border border-[#3b2d47] p-5 space-y-4 shadow-2xl my-auto">
        <div className="flex items-center justify-between gap-2">
          <h2 id="export-title" className="text-lg font-extrabold text-[#f6eef7]">
            {result ? 'انشري الفيديو' : 'تصدير الفيديو'}
          </h2>
          {!exporting && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="min-h-[38px] min-w-[38px] rounded-xl text-[#b8a8c2] hover:text-[#f6eef7] hover:bg-[#2d2236] inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Before Export Summary */}
        {!result && (
          <div className="space-y-2 text-sm text-[#c2b2cd]">
            <div className="flex items-center justify-between py-2 border-b border-[#3b2d47]">
              <span>المقاس والدقة</span>
              <span className="font-mono tabular-nums text-[#f6eef7] font-bold">
                {spec.shortLabel} ({spec.width}×{spec.height})
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#3b2d47]">
              <span>العلامة المائية</span>
              <span className="text-[#5bd19a] font-bold">بدون علامة مائية</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span>الجودة</span>
              <span className="font-mono tabular-nums text-[#f6eef7]">1080p · 30fps</span>
            </div>
          </div>
        )}

        {/* Exporting Progress */}
        {exporting && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#ffbf47] font-bold">بنجهّز الفيديو… متقفليش الصفحة</span>
              <span className="font-mono tabular-nums text-[#f6eef7] font-bold">{Math.round(progress)}%</span>
            </div>
            <div className="w-full h-3 rounded-full bg-[#2d2236] overflow-hidden">
              <div
                className="h-full bg-[#ffbf47] transition-[width] duration-150"
                style={{ width: `${Math.min(100, Math.max(2, progress))}%` }}
              />
            </div>
            <button
              type="button"
              onClick={onCancelExport}
              className="w-full min-h-[46px] rounded-xl bg-[#2d2236] hover:bg-[#3a212a] border border-[#3b2d47] text-sm font-bold text-[#f6eef7] cursor-pointer"
            >
              إلغاء التصدير
            </button>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-[#3a212a] border border-[#f06d78]/50 text-sm text-[#ffd0d4]">
            {error}
          </div>
        )}

        {/* PUBLISH ("انشري") Screen */}
        {!exporting && result && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[#5bd19a] text-sm font-bold">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>الفيديو جاهز تمامًا للنشر</span>
            </div>

            <video
              src={result.url}
              controls
              playsInline
              className="w-full max-h-48 rounded-xl bg-black border border-[#3b2d47]"
            />

            {/* Primary Share / Download actions */}
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={handleShare}
                className="w-full min-h-[52px] px-4 rounded-2xl bg-[#ffbf47] hover:bg-[#ffd070] text-[#140f19] text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_4px_18px_rgba(255,191,71,0.25)]"
              >
                <Share2 className="w-5 h-5 shrink-0" />
                <span>مشاركة إلى TikTok / YouTube / Instagram</span>
              </button>

              <a
                href={result.url}
                download={result.filename}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#2a1f36] hover:bg-[#352744] border border-[#453457] text-[#f6eef7] text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4 text-[#ffbf47]" />
                <span>حفظ الفيديو على الجهاز</span>
              </a>
            </div>

            {shareNote && (
              <p className="text-xs text-[#ffbf47] bg-[#ffbf47]/10 border border-[#ffbf47]/35 rounded-xl px-3 py-2 leading-relaxed">
                {shareNote}
              </p>
            )}

            {/* Title Field + Copy */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="pub-title" className="text-xs font-extrabold text-[#f6eef7]">
                  العنوان
                </label>
                <button
                  type="button"
                  onClick={() => handleCopy('title', title)}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#2a1f36] hover:bg-[#382a47] border border-[#453457] text-[11px] font-bold text-[#ffbf47] inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedField === 'title' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedField === 'title' ? 'اتنسخ!' : 'نسخ'}</span>
                </button>
              </div>
              <input
                id="pub-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#16101f] border border-[#3b2d47] focus:border-[#ffbf47] focus:outline-none px-3 text-sm text-[#f6eef7]"
              />
            </div>

            {/* Description Field + Copy */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="pub-desc" className="text-xs font-extrabold text-[#f6eef7]">
                  الوصف
                </label>
                <button
                  type="button"
                  onClick={() => handleCopy('desc', description)}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#2a1f36] hover:bg-[#382a47] border border-[#453457] text-[11px] font-bold text-[#ffbf47] inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedField === 'desc' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedField === 'desc' ? 'اتنسخ!' : 'نسخ'}</span>
                </button>
              </div>
              <textarea
                id="pub-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl bg-[#16101f] border border-[#3b2d47] focus:border-[#ffbf47] focus:outline-none p-3 text-sm text-[#f6eef7] leading-relaxed"
              />
            </div>

            {/* Direct Platform Open Buttons */}
            <div className="space-y-2 pt-1 border-t border-[#3b2d47]">
              <p className="text-[11px] text-[#b8a8c2]">
                لو المشاركة المباشرة مش شغالة على جهازك، احفظي الفيديو وافتحي المنصة من هنا:
              </p>
              <div className="grid grid-cols-3 gap-2">
                {SOCIAL_PLATFORMS.map((p) => (
                  <a
                    key={p.id}
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-2 rounded-xl bg-[#2a1f36] hover:bg-[#382a47] border border-[#453457] text-[11px] font-bold text-[#f6eef7] inline-flex items-center justify-center gap-1 text-center"
                  >
                    <span className="truncate">{p.label.replace('افتحي ', '')}</span>
                    <ExternalLink className="w-3 h-3 text-[#ffbf47] shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}

        {!exporting && !result && (
          <button
            type="button"
            onClick={onStartExport}
            className="w-full min-h-[52px] px-4 rounded-2xl bg-[#ffbf47] hover:bg-[#ffd070] text-[#140f19] text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-5 h-5" />
            <span>ابدئي التصدير الآن</span>
          </button>
        )}
      </div>
    </div>
  );
}
