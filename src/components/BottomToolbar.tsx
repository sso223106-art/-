import React from 'react';
import {
  Captions,
  Music2,
  Scissors,
  Sparkles,
  Type,
  Video,
  Waves,
} from 'lucide-react';

export type ToolbarGroupId =
  | 'cut'
  | 'audio'
  | 'text'
  | 'captions'
  | 'effects'
  | 'motion'
  | 'visualizer';

export interface ToolbarGroupItem {
  id: ToolbarGroupId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const TOOLBAR_GROUPS: ToolbarGroupItem[] = [
  { id: 'cut', label: 'قص', icon: Scissors },
  { id: 'audio', label: 'صوت', icon: Music2 },
  { id: 'text', label: 'نص', icon: Type },
  { id: 'captions', label: 'كابشن', icon: Captions },
  { id: 'effects', label: 'مؤثرات', icon: Sparkles },
  { id: 'motion', label: 'حركة', icon: Video },
  { id: 'visualizer', label: 'Visualizer', icon: Waves },
];

interface BottomToolbarProps {
  activeGroup: ToolbarGroupId | null;
  onSelectGroup: (group: ToolbarGroupId) => void;
}

export function BottomToolbar({ activeGroup, onSelectGroup }: BottomToolbarProps) {
  return (
    <nav
      aria-label="شريط أدوات المونتاج"
      className="shrink-0 w-full border-t border-[#3b2d47] bg-[#16101f] pb-[env(safe-area-inset-bottom)] overflow-x-auto"
      dir="rtl"
    >
      <div className="min-w-[340px] grid grid-cols-7 gap-0.5 px-1 py-1.5 max-w-2xl mx-auto">
        {TOOLBAR_GROUPS.map((item) => {
          const Icon = item.icon;
          const active = activeGroup === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectGroup(item.id)}
              aria-pressed={active}
              className={`min-h-[54px] px-0.5 rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer select-none ${
                active
                  ? 'bg-[#ffbf47]/15 text-[#ffbf47]'
                  : 'text-[#c2b2cd] hover:text-[#f6eef7] hover:bg-[#23192e]'
              }`}
            >
              <Icon className="w-[19px] h-[19px] shrink-0" />
              <span
                className={`text-[10px] sm:text-[11px] font-bold leading-none whitespace-nowrap truncate max-w-full ${
                  item.id === 'visualizer' ? 'font-sans tracking-tight' : ''
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
