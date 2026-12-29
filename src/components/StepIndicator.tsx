import { CheckCircle2, Download, PlusCircle, SlidersHorizontal } from 'lucide-react';

interface StepIndicatorProps {
  hasMedia: boolean;
  isExportReady: boolean;
  activeStep: 1 | 2 | 3;
  onStep1: () => void;
  onStep2: () => void;
  onStep3: () => void;
}

export function StepIndicator({
  hasMedia,
  isExportReady,
  activeStep,
  onStep1,
  onStep2,
  onStep3,
}: StepIndicatorProps) {
  const steps = [
    {
      num: 1 as const,
      label: '١ ضيفي الفيديو',
      done: hasMedia,
      icon: PlusCircle,
      onClick: onStep1,
      disabled: false,
    },
    {
      num: 2 as const,
      label: '٢ عدّلي',
      done: false,
      icon: SlidersHorizontal,
      onClick: onStep2,
      disabled: false,
    },
    {
      num: 3 as const,
      label: '٣ صدّري',
      done: false,
      icon: Download,
      onClick: onStep3,
      disabled: !isExportReady,
    },
  ];

  return (
    <div
      className="shrink-0 w-full bg-[#1a1213]/78 border-b border-[#e5bd73]/22 px-2 sm:px-4 py-1.5"
      dir="rtl"
      aria-label="خطوات المونتاج"
    >
      <div className="max-w-3xl mx-auto grid grid-cols-3 gap-1.5">
        {steps.map((s) => {
          const isActive = activeStep === s.num;
          const Icon = s.done && !isActive ? CheckCircle2 : s.icon;
          return (
            <button
              key={s.num}
              type="button"
              onClick={s.onClick}
              disabled={s.disabled}
              className={`min-h-[38px] px-2 rounded-xl text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap ${
                isActive
                  ? 'bg-[#e5bd73] text-[#170f0f]'
                  : s.done
                  ? 'bg-[#2a1c1e]/85 text-[#75e0ab] border border-[#6b4f41]/60'
                  : 'bg-[#24181a]/82 text-[#e8d5cc] border border-[#543e3a]/70 hover:border-[#e5bd73]/55'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{s.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
