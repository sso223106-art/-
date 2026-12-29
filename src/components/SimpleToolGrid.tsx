import React from 'react';
import {
  ArrowLeftRight,
  Captions,
  Eraser,
  Gauge,
  ImagePlus,
  Layers,
  MicOff,
  Music2,
  Palette,
  Scissors,
  Sparkles,
  Trash2,
  Type,
  Video,
  Volume2,
  Waves,
} from 'lucide-react';

export type SimpleToolId =
  | 'split'
  | 'merge'
  | 'delete'
  | 'speed'
  | 'music'
  | 'audio'
  | 'silence'
  | 'text'
  | 'captions'
  | 'filters'
  | 'transitions'
  | 'motion'
  | 'visualizer'
  | 'circlePhoto'
  | 'bgReplace'
  | 'autoMontage';

interface ToolCardDef {
  id: SimpleToolId;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: 'gold' | 'danger';
}

interface ToolSection {
  title: string;
  items: ToolCardDef[];
}

const TOOL_SECTIONS: ToolSection[] = [
  {
    title: 'الأساسيات',
    items: [
      { id: 'split', label: 'قص', desc: 'اقسمي المقطع مكان المؤشر', icon: Scissors },
      { id: 'merge', label: 'دمج', desc: 'ضيفي فيديو وادمجيه معاه', icon: Layers },
      { id: 'delete', label: 'حذف', desc: 'شيلي المقطع اللي مختاراه', icon: Trash2, accent: 'danger' },
      { id: 'speed', label: 'سرعة', desc: 'سرّعي أو بطّئي الفيديو', icon: Gauge },
    ],
  },
  {
    title: 'الصوت',
    items: [
      { id: 'music', label: 'أغنية', desc: 'ضيفي موسيقى وإيقاع', icon: Music2 },
      { id: 'audio', label: 'صوت', desc: 'ظبطي الصوت وسجّلي بمايك', icon: Volume2 },
      { id: 'silence', label: 'حذف الصمت', desc: 'شيلي السكوت تلقائي لوحده', icon: MicOff },
    ],
  },
  {
    title: 'الكتابة',
    items: [
      { id: 'text', label: 'نص', desc: 'اكتبي عنوان أو ضيفي إيموجي', icon: Type },
      { id: 'captions', label: 'كابشن', desc: 'كلام تلقائي وترجمة وخطوط', icon: Captions, accent: 'gold' },
    ],
  },
  {
    title: 'الشكل',
    items: [
      { id: 'filters', label: 'فلاتر', desc: 'ألوان وإضاءة وأبيض وأسود', icon: Palette },
      { id: 'transitions', label: 'انتقالات', desc: 'دخول ناعم بين المقاطع', icon: ArrowLeftRight },
      { id: 'motion', label: 'حركة', desc: 'زوم واهتزاز للكاميرا', icon: Video },
      { id: 'visualizer', label: 'مؤثرات مرئية', desc: 'أشعة بتتحرك مع الأغنية', icon: Waves },
      { id: 'circlePhoto', label: 'صورة الدائرة', desc: 'اختاري صورة وكبّريها جواها', icon: ImagePlus },
      { id: 'bgReplace', label: 'تغيير الخلفية', desc: 'غيّري الخلفية بدون كروما', icon: Eraser, accent: 'gold' },
    ],
  },
  {
    title: 'الذكاء الاصطناعي',
    items: [
      { id: 'autoMontage', label: 'مونتاج تلقائي', desc: 'يركب الفيديو والأغنية لوحده', icon: Sparkles, accent: 'gold' },
    ],
  },
];

interface SimpleToolGridProps {
  hasClips: boolean;
  onSelectTool: (id: SimpleToolId) => void;
}

export function SimpleToolGrid({ hasClips, onSelectTool }: SimpleToolGridProps) {
  return (
    <div className="flex-1 overflow-y-auto overscroll-contain px-3 sm:px-4 py-3 pb-6 space-y-4 bg-[#181011]/72" dir="rtl">
      {TOOL_SECTIONS.map((section) => (
        <section key={section.title} className="space-y-2">
          <h2 className="text-sm font-extrabold text-[#e5bd73] px-1">
            {section.title}
          </h2>
          <div
            className={`grid gap-2.5 ${
              section.items.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
            }`}
          >
            {section.items.map((tool) => {
              const Icon = tool.icon;
              const needsClip =
                tool.id === 'split' ||
                tool.id === 'delete' ||
                tool.id === 'speed' ||
                tool.id === 'silence' ||
                tool.id === 'filters' ||
                tool.id === 'transitions' ||
                tool.id === 'motion' ||
                tool.id === 'bgReplace';
              const disabled = needsClip && !hasClips;
              const isGold = tool.accent === 'gold' && !disabled;
              const isDanger = tool.accent === 'danger' && !disabled;

              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onSelectTool(tool.id)}
                  disabled={disabled}
                  className={`min-h-[82px] p-3 rounded-2xl border text-right flex items-center gap-3 transition-all cursor-pointer active:scale-[0.98] disabled:opacity-38 disabled:cursor-not-allowed ${
                    isGold
                      ? 'bg-[#2f1e22]/86 border-[#e5bd73]/68 hover:border-[#e5bd73] hover:bg-[#3c262a]/92'
                      : isDanger
                      ? 'bg-[#2b171c]/84 border-[#d86d84]/48 hover:bg-[#3b1e25]/90'
                      : 'bg-[#24181a]/82 border-[#6b4f41]/55 hover:border-[#e5bd73]/60 hover:bg-[#302022]/88'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                      isGold
                        ? 'bg-[#e5bd73]/22 text-[#e5bd73]'
                        : isDanger
                        ? 'bg-[#d86d84]/18 text-[#f28da1]'
                        : 'bg-[#362426] text-[#e5bd73]'
                    }`}
                  >
                    <Icon className="w-6 h-6 shrink-0" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className="block text-sm font-extrabold text-[#faf2ec] leading-snug truncate">
                      {tool.label}
                    </span>
                    <span className="block text-[11px] text-[#dcc7bd] leading-snug">
                      {tool.desc}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
