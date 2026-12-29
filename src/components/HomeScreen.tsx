import { FolderOpen, Play, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { SavedProjectSummary } from '../utils/projectStorage';
import { PWAInstallButton } from './PWAInstallButton';

interface HomeScreenProps {
  projects: SavedProjectSummary[];
  loadingId: string | null;
  onNewProject: () => void;
  onOpenAutoMontage: () => void;
  onOpenProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
}

function formatArabicDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export function HomeScreen({
  projects,
  loadingId,
  onNewProject,
  onOpenAutoMontage,
  onOpenProject,
  onDeleteProject,
}: HomeScreenProps) {
  return (
    <div
      className="min-h-[100dvh] w-full flex flex-col ghazal-app-bg text-[#faf2ec] overflow-x-hidden"
      dir="rtl"
    >
      {/* Top minimal bar */}
      <header className="shrink-0 h-14 px-4 sm:px-6 flex items-center justify-between gap-3 pt-[env(safe-area-inset-top)] bg-[#170f10]/55 border-b border-[#e5bd73]/18">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/icon-192.png"
            alt="شعار مونتاج غزال"
            className="w-8 h-8 rounded-xl object-cover shrink-0 shadow-md border border-[#e5bd73]/40"
          />
          <span className="text-base font-extrabold text-[#faf2ec] truncate">مونتاج غزال</span>
        </div>
        <PWAInstallButton alwaysShowLabel />
      </header>

      {/* Main centered workspace */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 pb-10 pt-5 sm:pt-9 flex flex-col gap-7">
        {/* Hero Brand & Primary Actions */}
        <section className="flex flex-col items-center text-center gap-5 p-6 rounded-3xl bg-[#1a1112]/62 border border-[#e5bd73]/28 shadow-[0_18px_48px_rgba(0,0,0,0.45)]">
          <div className="w-20 h-20 rounded-3xl p-1 bg-[#2a1c1e]/85 border border-[#e5bd73]/55 shadow-[0_12px_36px_rgba(229,189,115,0.2)]">
            <img
              src="/icon-192.png"
              alt="مونتاج غزال"
              className="w-full h-full rounded-[20px] object-cover"
            />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#faf2ec]">
              مونتاج غزال
            </h1>
            <p className="text-sm text-[#e4d2c9] max-w-sm mx-auto leading-relaxed">
              محرر فيديو عربي احترافي — قص، كابشن ذكي، حركة كاميرا، ومؤثرات HD بدون علامة مائية.
            </p>
          </div>

          <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onNewProject}
              className="min-h-[58px] px-5 rounded-2xl bg-[#e5bd73] hover:bg-[#f3d28f] active:scale-[0.98] text-[#170f0f] text-base font-extrabold inline-flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-[0_6px_22px_rgba(229,189,115,0.28)]"
            >
              <Plus className="w-5 h-5 stroke-[2.5] shrink-0" />
              <span>مشروع جديد</span>
            </button>

            <button
              type="button"
              onClick={onOpenAutoMontage}
              className="min-h-[58px] px-5 rounded-2xl bg-[#341f25]/88 hover:bg-[#442830] active:scale-[0.98] border border-[#d86d84]/65 text-[#f9dfe5] text-base font-bold inline-flex items-center justify-center gap-2.5 transition-all cursor-pointer"
            >
              <Sparkles className="w-5 h-5 text-[#e5bd73] shrink-0" />
              <span>مونتاج تلقائي</span>
            </button>
          </div>
        </section>

        {/* Previous Saved Projects */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-[#e5bd73] shrink-0" />
              <h2 className="text-sm font-bold text-[#faf2ec]">مشاريعي السابقة</h2>
            </div>
            <span className="text-xs text-[#dcc7bd] tabular-nums">
              {projects.length} {projects.length === 1 ? 'مشروع' : 'مشاريع'}
            </span>
          </div>

          {projects.length === 0 ? (
            <div className="rounded-2xl bg-[#1c1314]/76 border border-[#e5bd73]/22 p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-[#faf2ec]">لا توجد مشاريع محفوظة بعد</p>
              <p className="text-xs text-[#dcc7bd] leading-relaxed">
                اضغطي «مشروع جديد» لبدء التعديل، ثم احفظي عملك في أي وقت لتعودي إليه من هنا.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {projects.map((proj) => {
                const isLoading = loadingId === proj.id;
                return (
                  <div
                    key={proj.id}
                    className="p-3.5 rounded-2xl bg-[#1e1416]/82 border border-[#6b4f41]/60 hover:border-[#e5bd73]/70 transition-colors flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj.id)}
                      disabled={Boolean(loadingId)}
                      className="flex-1 min-w-0 text-right flex items-center gap-3 cursor-pointer disabled:opacity-50"
                    >
                      <div className="w-11 h-11 rounded-xl bg-[#2e2022] border border-[#e5bd73]/30 flex items-center justify-center shrink-0">
                        <Play className="w-4 h-4 text-[#e5bd73]" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-bold text-[#faf2ec] truncate">
                          {isLoading ? 'جارٍ الفتح…' : proj.name}
                        </p>
                        <p className="text-[11px] text-[#dcc7bd] truncate">
                          {proj.clipCount} مقطع · {formatArabicDate(proj.savedAt)}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(proj.id)}
                      disabled={Boolean(loadingId)}
                      aria-label={`حذف مشروع ${proj.name}`}
                      className="min-h-[38px] min-w-[38px] rounded-xl text-[#dcc7bd] hover:text-[#f07382] hover:bg-[#3a1f25] inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
