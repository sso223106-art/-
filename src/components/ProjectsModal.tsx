import React from 'react';
import { FolderOpen, Save, Trash2, X } from 'lucide-react';
import type { SavedProjectSummary } from '../utils/projectStorage';

interface ProjectsModalProps {
  open: boolean;
  hasClips: boolean;
  projects: SavedProjectSummary[];
  saving: boolean;
  loadingId: string | null;
  onSaveProject: (name: string) => void;
  onLoadProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onClose: () => void;
}

export function ProjectsModal({
  open,
  hasClips,
  projects,
  saving,
  loadingId,
  onSaveProject,
  onLoadProject,
  onDeleteProject,
  onClose,
}: ProjectsModalProps) {
  const [name, setName] = React.useState('مشروع جديد');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="projects-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#1f1727] border border-[#3b2d47] p-5 space-y-5 shadow-2xl max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between gap-2 shrink-0">
          <h2 id="projects-title" className="text-lg font-bold text-[#f6eef7]">
            حفظ المشاريع
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-lg text-[#b8a8c2] hover:text-[#f6eef7] hover:bg-[#2d2236] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Save current */}
        <div className="space-y-2.5 pb-4 border-b border-[#3b2d47] shrink-0">
          <label className="block text-xs font-semibold text-[#e6dceb]">حفظ المشروع الحالي على الجهاز</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="اسم المشروع..."
              className="flex-1 min-h-[42px] rounded-xl bg-[#251c2d] border border-[#3b2d47] focus:border-[#ffbf47] focus:outline-none px-3 text-sm text-[#f6eef7]"
            />
            <button
              type="button"
              onClick={() => onSaveProject(name.trim() || 'مشروع بدون اسم')}
              disabled={!hasClips || saving}
              className="min-h-[42px] px-4 rounded-xl bg-[#ffbf47] hover:bg-[#ffd070] text-[#140f19] text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جارٍ الحفظ' : 'حفظ'}</span>
            </button>
          </div>
          {!hasClips && (
            <p className="text-[11px] text-[#8b7a96]">أضيفي فيديو واحد على الأقل لحفظ المشروع.</p>
          )}
        </div>

        {/* Saved list */}
        <div className="flex-1 overflow-y-auto space-y-2.5 min-h-[120px]">
          <h3 className="text-xs font-bold text-[#b8a8c2]">المشاريع المحفوظة ({projects.length})</h3>
          {projects.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#251c2d] border border-[#3b2d47] text-center text-xs text-[#8b7a96]">
              لا توجد مشاريع محفوظة بعد.
            </div>
          ) : (
            projects.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#251c2d] border border-[#3b2d47]"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[#f6eef7] truncate">{p.name}</div>
                  <div className="text-[11px] text-[#8b7a96] tabular-nums">
                    {p.clipCount} مقطع · {new Date(p.savedAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLoadProject(p.id)}
                    disabled={loadingId !== null}
                    className="min-h-[36px] px-3 rounded-lg bg-[#2d2236] hover:bg-[#ffbf47] text-[#f6eef7] hover:text-[#140f19] text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>{loadingId === p.id ? 'تحميل…' : 'فتح'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(p.id)}
                    aria-label="حذف المشروع"
                    className="min-h-[36px] min-w-[36px] rounded-lg text-[#b8a8c2] hover:text-[#f06d78] hover:bg-[#3a212a] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <p className="text-[11px] text-[#8b7a96] leading-relaxed shrink-0">
          تُحفظ المشاريع محلياً داخل متصفح الجهاز (IndexedDB) مع ملفات الوسائط للرجوع إليها لاحقاً.
        </p>
      </div>
    </div>
  );
}
