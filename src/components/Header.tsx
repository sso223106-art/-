import { Download, FolderOpen, Home, Redo2, Undo2 } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  canUndo: boolean;
  canRedo: boolean;
  canExport: boolean;
  isBusy: boolean;
  onGoHome: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenProjects: () => void;
  onOpenExport: () => void;
}

export function Header({
  canUndo,
  canRedo,
  canExport,
  isBusy,
  onGoHome,
  onUndo,
  onRedo,
  onOpenProjects,
  onOpenExport,
}: HeaderProps) {
  return (
    <header className="shrink-0 h-14 pt-[env(safe-area-inset-top)] border-b border-[#e5bd73]/25 bg-[#181011]/82 px-2 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-3 overflow-x-hidden">
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onGoHome}
          disabled={isBusy}
          title="الرئيسية ومشاريعي"
          aria-label="العودة للشاشة الرئيسية"
          className="min-h-[38px] min-w-[38px] sm:min-h-[40px] sm:min-w-[40px] rounded-xl bg-[#2a1c1e]/85 hover:bg-[#382628] border border-[#6b4f41]/60 text-[#faf2ec] inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
        >
          <Home className="w-4 h-4 shrink-0" />
        </button>

        <div className="flex items-center gap-1.5 min-w-0">
          <img
            src="/icon-192.png"
            alt="شعار مونتاج غزال"
            referrerPolicy="no-referrer"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-cover shrink-0 border border-[#e5bd73]/35"
          />
          <span className="hidden sm:inline text-sm sm:text-base font-extrabold tracking-tight text-[#faf2ec] whitespace-nowrap truncate">
            مونتاج غزال
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <PWAInstallButton />

        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo || isBusy}
          title="تراجع"
          aria-label="تراجع"
          className="min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] rounded-xl bg-[#2a1c1e]/85 hover:bg-[#382628] border border-[#6b4f41]/60 text-[#faf2ec] inline-flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed shrink-0 cursor-pointer"
        >
          <Undo2 className="w-4 h-4 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo || isBusy}
          title="إعادة"
          aria-label="إعادة"
          className="min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] rounded-xl bg-[#2a1c1e]/85 hover:bg-[#382628] border border-[#6b4f41]/60 text-[#faf2ec] inline-flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed shrink-0 cursor-pointer"
        >
          <Redo2 className="w-4 h-4 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onOpenProjects}
          disabled={isBusy}
          title="حفظ ومشاريعي"
          aria-label="حفظ ومشاريعي"
          className="min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:px-2.5 rounded-xl bg-[#2a1c1e]/85 hover:bg-[#382628] border border-[#6b4f41]/60 text-[#faf2ec] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FolderOpen className="w-4 h-4 text-[#e5bd73] shrink-0" />
          <span className="hidden lg:inline">حفظ</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          disabled={!canExport || isBusy}
          className="min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-4 rounded-xl bg-[#e5bd73] hover:bg-[#f3d28f] active:scale-[0.97] text-[#170f0f] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-all disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer shadow-[0_2px_12px_rgba(229,189,115,0.3)]"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>تصدير</span>
        </button>
      </div>
    </header>
  );
}
