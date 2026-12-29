import React from 'react';
import {
  ArrowRight,
  AudioLines,
  Captions,
  Check,
  Crop,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  Layers,
  Mic,
  Music2,
  RefreshCw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Type,
  Video,
  Volume2,
  VolumeX,
  Wand2,
  Waves,
} from 'lucide-react';
import {
  ASPECT_OPTIONS,
  buildCaptionGroups,
  CAMERA_MOTION_OPTIONS,
  CAPTION_ANIM_OPTIONS,
  CAPTION_AR_FONTS,
  CAPTION_EN_FONTS,
  clipLength,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_BG_REPLACE,
  DEFAULT_CROP,
  DIALECT_OPTIONS,
  FILTER_OPTIONS,
  formatTime,
  SPEED_PRESETS,
  STICKER_EMOJIS,
  TRANSITION_OPTIONS,
  type AspectRatioId,
  type AudioFadeConfig,
  type BackgroundReplaceConfig,
  type CameraMotionEffect,
  type CameraMotionType,
  type CaptionAnimId,
  type CaptionStyleConfig,
  type ClipCrop,
  type ColorAdjustments,
  type DialectId,
  type ExtraAudioTrack,
  type FilterId,
  type FitMode,
  type InspectorTabId,
  type MusicEffectsConfig,
  type MusicTrack,
  type OverlayLayer,
  type SourceMedia,
  type TextOverlay,
  type TransitionId,
  type TranslateTargetId,
  type VideoClip,
  type VisualizerConfig,
} from '../types/editor';
import { BackgroundReplacePanel } from './BackgroundReplacePanel';
import { VisualizerPanel } from './VisualizerPanel';

interface InspectorPanelProps {
  activeTab: InspectorTabId;
  onTabChange: (tab: InspectorTabId) => void;
  /** Optional bottom-sheet metadata for focused mobile tool drawers */
  sheetTitle?: string;
  subTabs?: Array<{ id: InspectorTabId; label: string }>;
  onCloseSheet?: () => void;
  onConfirmDone?: () => void;
  hasClips: boolean;
  isBusy: boolean;
  selectedClip: VideoClip | null;
  totalDuration: number;
  uniqueSources: SourceMedia[];
  // Auto Montage
  onOpenAutoMontage?: () => void;
  // AI
  silenceThreshold: number;
  onSilenceThresholdChange: (val: number) => void;
  onRemoveSilence: () => void;
  dialect: DialectId;
  onDialectChange: (d: DialectId) => void;
  onGenerateCaptions: () => void;
  fillerList: string;
  onFillerListChange: (val: string) => void;
  onRemoveFillers: () => void;
  totalWordCount: number;
  // Captions
  captionAnim: CaptionAnimId;
  onCaptionAnimChange: (a: CaptionAnimId) => void;
  captionColor: string;
  onCaptionColorChange: (color: string) => void;
  captionStyle: CaptionStyleConfig;
  onCaptionStyleChange: (patch: Partial<CaptionStyleConfig>) => void;
  onEditCaptionGroup: (srcId: string, startWordId: string, endWordId: string, newText: string) => void;
  onDeleteCaptionGroup: (srcId: string, startWordId: string, endWordId: string) => void;
  onSeekToMediaTime: (srcId: string, mediaTime: number) => void;
  // Background Replace
  compareBgOriginal: boolean;
  onCompareBgOriginalChange: (v: boolean) => void;
  onUpdateClipBgReplace: (patch: Partial<BackgroundReplaceConfig>) => void;
  onApplyBgReplaceAll: () => void;
  onTriggerImportBgReplaceImage: () => void;
  onTriggerImportBgReplaceVideo: () => void;
  // Texts
  texts: TextOverlay[];
  onAddTextOverlay: (text: string, y: number, duration: number, color: string, sizeScale: number) => void;
  onDeleteTextOverlay: (id: string) => void;
  onJumpToTime: (time: number) => void;
  // Layers (emoji, image, PiP)
  layers: OverlayLayer[];
  onAddEmojiLayer: (emoji: string) => void;
  onTriggerImportImageLayer: () => void;
  onTriggerImportPipLayer: () => void;
  onUpdateLayer: (id: string, patch: Partial<OverlayLayer>) => void;
  onDeleteLayer: (id: string) => void;
  // Transform / Speed / Color / Detach
  onUpdateClipSpeed: (speed: number) => void;
  onRotateClip: () => void;
  onFlipClip: (axis: 'h' | 'v') => void;
  onUpdateClipCrop: (crop: ClipCrop) => void;
  onUpdateClipAdjustments: (adj: ColorAdjustments, applyAll?: boolean) => void;
  onToggleClipMute: () => void;
  onDetachClipAudio: () => void;
  // Camera Motion
  onUpdateClipMotion: (motion: CameraMotionEffect | null) => void;
  // Music Beat Effects
  musicFx: MusicEffectsConfig;
  onMusicFxChange: (next: MusicEffectsConfig) => void;
  analyzingBeats: boolean;
  onReanalyzeBeats: () => void;
  // Audio Visualizer
  visualizer: VisualizerConfig;
  visualizerDragMode: boolean;
  visualizerCoverDragMode: boolean;
  onVisualizerDragModeChange: (active: boolean) => void;
  onVisualizerCoverDragModeChange: (active: boolean) => void;
  onVisualizerChange: (patch: Partial<VisualizerConfig>) => void;
  onTriggerImportVisualizerCover: () => void;
  onClearVisualizerCover: () => void;
  onTriggerImportVisualizerBg: () => void;
  onClearVisualizerBg: () => void;
  // FX
  onSetClipFilter: (fx: FilterId, applyAll?: boolean) => void;
  onSetClipTransition: (tr: TransitionId) => void;
  // Audio, Fades, Voiceover & Format
  music: MusicTrack | null;
  extraAudio: ExtraAudioTrack[];
  onUpdateExtraAudio: (id: string, patch: Partial<ExtraAudioTrack>) => void;
  onRemoveExtraAudio: (id: string) => void;
  videoVolume: number;
  onVideoVolumeChange: (v: number) => void;
  musicVolume: number;
  onMusicVolumeChange: (v: number) => void;
  audioFades: AudioFadeConfig;
  onAudioFadesChange: (next: AudioFadeConfig) => void;
  isRecordingVoice: boolean;
  voiceRecordSec: number;
  onToggleVoiceRecord: () => void;
  onTriggerImportAudio: () => void;
  onRemoveMusic: () => void;
  aspect: AspectRatioId;
  onAspectChange: (a: AspectRatioId) => void;
  fitMode: FitMode;
  onFitModeChange: (m: FitMode) => void;
}

const TABS: Array<{ id: InspectorTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'ai', label: 'الذكاء', icon: Sparkles },
  { id: 'captions', label: 'الكابشن', icon: Captions },
  { id: 'text', label: 'النصوص', icon: Type },
  { id: 'layers', label: 'طبقات', icon: Layers },
  { id: 'transform', label: 'تعديل', icon: Crop },
  { id: 'camera', label: 'الكاميرا', icon: Video },
  { id: 'musicFx', label: 'الإيقاع', icon: AudioLines },
  { id: 'visualizer', label: 'المرئيات', icon: Waves },
  { id: 'fx', label: 'المؤثرات', icon: SlidersHorizontal },
  { id: 'audio', label: 'الصوت', icon: Music2 },
];

const COLOR_SWATCHES = ['#ffbf47', '#ffffff', '#63e6be', '#ff8787', '#74c0fc', '#f783ac'];

const MUSIC_FX_ROWS: Array<{
  key: 'beatZoom' | 'flash' | 'shake' | 'colorShift' | 'particles' | 'visualizer';
  label: string;
  hint: string;
}> = [
  { key: 'beatZoom', label: 'نبضة زوم مع الضربة', hint: 'بدون حواف سوداء' },
  { key: 'flash', label: 'فلاش ضوئي ناعم', hint: 'مريح وغير مزعج' },
  { key: 'shake', label: 'اهتزاز خفيف', hint: 'متزامن مع الإيقاع' },
  { key: 'colorShift', label: 'تغيير ألوان', hint: 'نبض لوني دافئ/بارد' },
  { key: 'particles', label: 'جزيئات ونوتات موسيقية', hint: 'تتحرك للأعلى مع النغم' },
  { key: 'visualizer', label: 'موجات صوتية', hint: 'تتفاعل مع طيف الأغنية' },
];

export function InspectorPanel(props: InspectorPanelProps) {
  const {
    activeTab,
    onTabChange,
    sheetTitle,
    subTabs,
    onCloseSheet,
    onConfirmDone,
    hasClips,
    isBusy,
    selectedClip,
    totalDuration,
    uniqueSources,
    onOpenAutoMontage,
    silenceThreshold,
    onSilenceThresholdChange,
    onRemoveSilence,
    dialect,
    onDialectChange,
    onGenerateCaptions,
    fillerList,
    onFillerListChange,
    onRemoveFillers,
    totalWordCount,
    captionAnim,
    onCaptionAnimChange,
    captionColor,
    onCaptionColorChange,
    captionStyle,
    onCaptionStyleChange,
    onEditCaptionGroup,
    onDeleteCaptionGroup,
    onSeekToMediaTime,
    compareBgOriginal,
    onCompareBgOriginalChange,
    onUpdateClipBgReplace,
    onApplyBgReplaceAll,
    onTriggerImportBgReplaceImage,
    onTriggerImportBgReplaceVideo,
    texts,
    onAddTextOverlay,
    onDeleteTextOverlay,
    onJumpToTime,
    layers,
    onAddEmojiLayer,
    onTriggerImportImageLayer,
    onTriggerImportPipLayer,
    onUpdateLayer,
    onDeleteLayer,
    onUpdateClipSpeed,
    onRotateClip,
    onFlipClip,
    onUpdateClipCrop,
    onUpdateClipAdjustments,
    onToggleClipMute,
    onDetachClipAudio,
    onUpdateClipMotion,
    musicFx,
    onMusicFxChange,
    analyzingBeats,
    onReanalyzeBeats,
    visualizer,
    visualizerDragMode,
    visualizerCoverDragMode,
    onVisualizerDragModeChange,
    onVisualizerCoverDragModeChange,
    onVisualizerChange,
    onTriggerImportVisualizerCover,
    onClearVisualizerCover,
    onTriggerImportVisualizerBg,
    onClearVisualizerBg,
    onSetClipFilter,
    onSetClipTransition,
    music,
    extraAudio,
    onUpdateExtraAudio,
    onRemoveExtraAudio,
    videoVolume,
    onVideoVolumeChange,
    musicVolume,
    onMusicVolumeChange,
    audioFades,
    onAudioFadesChange,
    isRecordingVoice,
    voiceRecordSec,
    onToggleVoiceRecord,
    onTriggerImportAudio,
    onRemoveMusic,
    aspect,
    onAspectChange,
    fitMode,
    onFitModeChange,
  } = props;

  const [newText, setNewText] = React.useState('');
  const [newTextPos, setNewTextPos] = React.useState(0.14);
  const [newTextDur, setNewTextDur] = React.useState(4);
  const [newTextColor, setNewTextColor] = React.useState('#ffffff');
  const [newTextSize, setNewTextSize] = React.useState(1);

  const captionGroups = React.useMemo(() => {
    return uniqueSources.flatMap((src) => buildCaptionGroups(src.id, src.words));
  }, [uniqueSources]);

  const handleAddText = () => {
    const trimmed = newText.trim();
    if (!trimmed) return;
    onAddTextOverlay(trimmed, newTextPos, newTextDur, newTextColor, newTextSize);
    setNewText('');
  };

  const selectedClipDur = selectedClip ? Math.max(0.1, Number(clipLength(selectedClip).toFixed(2))) : 0;
  const activeMotion = selectedClip?.motion ?? null;

  const selectMotionType = (type: CameraMotionType) => {
    if (!selectedClip) return;
    const base: CameraMotionEffect = activeMotion
      ? { ...activeMotion, type }
      : {
          type,
          start: 0,
          end: selectedClipDur,
          intensity: type === 'shake' ? 0.45 : 0.6,
          speed: 1,
        };
    onUpdateClipMotion(base);
  };

  const patchMotion = (patch: Partial<CameraMotionEffect>) => {
    if (!selectedClip || !activeMotion) return;
    const nextStart = Math.max(0, Math.min(selectedClipDur - 0.1, patch.start ?? activeMotion.start));
    const nextEnd = Math.max(nextStart + 0.1, Math.min(selectedClipDur, patch.end ?? activeMotion.end));
    onUpdateClipMotion({
      ...activeMotion,
      ...patch,
      start: Number(nextStart.toFixed(2)),
      end: Number(nextEnd.toFixed(2)),
    });
  };

  const toggleMusicFxKey = (
    key: 'beatZoom' | 'flash' | 'shake' | 'colorShift' | 'particles' | 'visualizer',
    enabled: boolean
  ) => {
    onMusicFxChange({
      ...musicFx,
      [key]: { ...musicFx[key], enabled },
    });
  };

  const setMusicFxIntensity = (
    key: 'beatZoom' | 'flash' | 'shake' | 'colorShift' | 'particles' | 'visualizer',
    intensity: number
  ) => {
    onMusicFxChange({
      ...musicFx,
      [key]: { ...musicFx[key], intensity },
    });
  };

  return (
    <aside
      aria-label={sheetTitle || 'أدوات المونتاج'}
      className={`w-full lg:w-[400px] shrink-0 border-t lg:border-t-0 lg:border-r border-[#e5bd73]/25 bg-[#1b1214]/84 flex flex-col min-h-0 ${
        onCloseSheet
          ? 'flex-1 lg:flex-none shadow-[0_-10px_30px_rgba(0,0,0,0.45)] lg:shadow-none rounded-t-2xl lg:rounded-none'
          : ''
      }`}
    >
      {/* Focused Tool Header with prominent رجوع & تم buttons */}
      {onCloseSheet ? (
        <div className="shrink-0 border-b border-[#e5bd73]/22 bg-[#160f10]/88 px-3 py-2.5 space-y-2 rounded-t-2xl lg:rounded-none">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onCloseSheet}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#2a1c1e] hover:bg-[#382628] border border-[#6b4f41]/70 text-[#faf2ec] text-sm font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <ArrowRight className="w-4 h-4 shrink-0" />
              <span>رجوع</span>
            </button>

            {sheetTitle && (
              <h2 className="text-base font-extrabold text-[#faf2ec] truncate text-center flex-1">
                {sheetTitle}
              </h2>
            )}

            <button
              type="button"
              onClick={onConfirmDone ?? onCloseSheet}
              className="min-h-[42px] px-4 rounded-xl bg-[#e5bd73] hover:bg-[#f3d28f] text-[#170f0f] text-sm font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>تم</span>
            </button>
          </div>

          {subTabs && subTabs.length > 1 && (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#24181a] border border-[#543e3a]/70">
              {subTabs.map((st) => {
                const active = activeTab === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onTabChange(st.id)}
                    className={`min-h-[38px] px-3 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#e5bd73] text-[#170f0f]'
                        : 'text-[#dcc7bd] hover:text-[#faf2ec]'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <nav
          aria-label="أدوات المونتاج"
          className="flex overflow-x-auto border-b border-[#3b2d47] bg-[#16111c] shrink-0"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`min-h-[54px] min-w-[60px] px-2.5 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer border-b-2 whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[#ffbf47] border-[#ffbf47] bg-[#1f1727]'
                    : 'text-[#b8a8c2] border-transparent hover:text-[#f6eef7]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Scrollable Active Panel */}
      <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-4 space-y-5">
        {activeTab === 'ai' && (
          <>
            {onOpenAutoMontage && (
              <section className="p-3.5 rounded-xl bg-[#271c33] border border-[#ffbf47]/45 space-y-2.5">
                <div className="space-y-0.5">
                  <h2 className="text-sm font-bold text-[#f6eef7]">مونتاج تلقائي بالذكاء الاصطناعي</h2>
                  <p className="text-[11px] text-[#c7b8d1] leading-relaxed">
                    اختاري ستايل أو اكتبي طلبك بالعربي، وينفّذ التطبيق الخطة بالكامل ويعرض الملخص قبل التصدير.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenAutoMontage}
                  disabled={isBusy}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#ffbf47] hover:bg-[#ffd070] text-[#140f19] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>مونتاج تلقائي بالذكاء الاصطناعي</span>
                </button>
              </section>
            )}

            <section className="space-y-3 pb-5 border-b border-[#3b2d47]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#f6eef7]">حذف الصمت تلقائياً</h2>
                <span className="text-xs text-[#8b7a96]">تحليل موجي محلي</span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: 'هادية', value: 0.012 },
                  { label: 'متوسطة', value: 0.025 },
                  { label: 'قوية', value: 0.05 },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onSilenceThresholdChange(opt.value)}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      Math.abs(silenceThreshold - opt.value) < 0.001
                        ? 'bg-[#ffbf47] text-[#140f19] border-[#ffbf47]'
                        : 'bg-[#251c2d] text-[#e6dceb] border-[#3b2d47] hover:border-[#534063]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onRemoveSilence}
                disabled={!hasClips || isBusy}
                className="w-full min-h-[44px] px-4 rounded-xl bg-[#2d2236] hover:bg-[#3a2c46] border border-[#4a3a55] text-[#f6eef7] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer"
              >
                <VolumeX className="w-4 h-4 text-[#ffbf47]" />
                <span>فحص وحذف الصمت</span>
              </button>
            </section>

            <section className="space-y-3 pb-5 border-b border-[#3b2d47]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#f6eef7]">كابشن عربي تلقائي</h2>
                <span className="text-xs text-[#8b7a96]">مع توقيت كل كلمة</span>
              </div>

              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="اختر اللهجة">
                {DIALECT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onDialectChange(opt.id)}
                    className={`min-h-[44px] px-2 py-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                      dialect === opt.id
                        ? 'bg-[#ffbf47]/15 border-[#ffbf47] text-[#ffbf47]'
                        : 'bg-[#251c2d] border-[#3b2d47] text-[#e6dceb] hover:border-[#534063]'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                  </button>
                ))}
              </div>
              <p className="text-xs text-[#b8a8c2]">
                {DIALECT_OPTIONS.find((d) => d.id === dialect)?.hint}
              </p>

              <button
                type="button"
                onClick={onGenerateCaptions}
                disabled={!hasClips || isBusy}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#ffbf47] hover:bg-[#ffd070] text-[#140f19] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Wand2 className="w-4 h-4 shrink-0" />
                <span>توليد الكابشن باللهجة المختارة</span>
              </button>
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#f6eef7]">حذف الكلمات الزائدة</h2>
                <span className="text-xs text-[#8b7a96] tabular-nums">
                  {totalWordCount > 0 ? `${totalWordCount} كلمة` : 'بعد الكابشن'}
                </span>
              </div>

              <textarea
                rows={2}
                value={fillerList}
                onChange={(e) => onFillerListChange(e.target.value)}
                aria-label="قائمة الكلمات الزائدة"
                className="w-full rounded-xl bg-[#251c2d] border border-[#3b2d47] focus:border-[#ffbf47] focus:outline-none p-3 text-sm text-[#f6eef7] leading-relaxed"
              />

              <button
                type="button"
                onClick={onRemoveFillers}
                disabled={!hasClips || totalWordCount === 0 || isBusy}
                className="w-full min-h-[44px] px-4 rounded-xl bg-[#2d2236] hover:bg-[#3a2c46] border border-[#4a3a55] text-[#f6eef7] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Eraser className="w-4 h-4 text-[#ffbf47]" />
                <span>حذف الكلمات الزائدة من الفيديو</span>
              </button>
            </section>
          </>
        )}

        {activeTab === 'captions' && (
          <div className="space-y-5">
            {/* 1. Dialect / Language + Translation + Generate */}
            <section className="space-y-3 pb-5 border-b border-[#3b2d47]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-[#f6eef7]">اللغة أو اللهجة المحكية</h2>
                <span className="text-[11px] text-[#ffbf47] font-semibold">تُكتب كما تُقال</span>
              </div>

              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="اختر اللهجة أو اللغة">
                {DIALECT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onDialectChange(opt.id)}
                    className={`min-h-[42px] px-2 py-1.5 rounded-xl border text-center transition-colors cursor-pointer ${
                      dialect === opt.id
                        ? 'bg-[#ffbf47]/20 border-[#ffbf47] text-[#ffbf47] font-extrabold'
                        : 'bg-[#251c2d] border-[#3b2d47] text-[#f0e7f5] font-semibold hover:border-[#5b476e]'
                    }`}
                  >
                    <span className="text-xs leading-tight block">{opt.label}</span>
                  </button>
                ))}
              </div>
              <p className="text-xs text-[#cbbcd6]">
                {DIALECT_OPTIONS.find((d) => d.id === dialect)?.hint}
              </p>

              {/* Translation options */}
              <div className="space-y-2 pt-2">
                <label className="block text-sm font-bold text-[#f6eef7]">ترجمة إضافية تحت الكلام</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'none', label: 'بدون ترجمة' },
                      { id: 'en', label: 'لإنجليزي' },
                      { id: 'ar', label: 'لعربي' },
                    ] as Array<{ id: TranslateTargetId; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onCaptionStyleChange({
                          translateTo: opt.id,
                          ...(opt.id !== 'none' ? { showBothLanguages: true } : {}),
                        })
                      }
                      className={`min-h-[40px] px-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        captionStyle.translateTo === opt.id
                          ? 'bg-[#ffbf47] text-[#140f19] border-[#ffbf47]'
                          : 'bg-[#251c2d] text-[#e6dceb] border-[#3b2d47]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {captionStyle.translateTo !== 'none' && (
                  <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#251c2d] border border-[#3b2d47] cursor-pointer">
                    <span className="text-xs font-bold text-[#f6eef7]">عرض اللغتين معًا (سطر فوق سطر)</span>
                    <input
                      type="checkbox"
                      checked={captionStyle.showBothLanguages}
                      onChange={(e) => onCaptionStyleChange({ showBothLanguages: e.target.checked })}
                      className="w-5 h-5 accent-[#ffbf47] cursor-pointer"
                    />
                  </label>
                )}
              </div>

              <button
                type="button"
                onClick={onGenerateCaptions}
                disabled={!hasClips || isBusy}
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#ffbf47] hover:bg-[#ffd070] text-[#140f19] text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Wand2 className="w-4 h-4 shrink-0" />
                <span>اعملي الكابشن تلقائي</span>
              </button>
            </section>

            {/* 2. Animated Templates */}
            <section className="space-y-3 pb-5 border-b border-[#3b2d47]">
              <h2 className="text-base font-extrabold text-[#f6eef7]">قالب الحركة</h2>
              <div className="grid grid-cols-2 gap-2">
                {CAPTION_ANIM_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onCaptionAnimChange(opt.id)}
                    className={`min-h-[44px] px-3 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                      captionAnim === opt.id
                        ? 'bg-[#ffbf47] text-[#140f19] border-[#ffbf47]'
                        : 'bg-[#251c2d] text-[#f0e7f5] border-[#3b2d47] hover:border-[#5b476e]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </section>

            {/* 3. Fonts with live font previews */}
            <section className="space-y-3 pb-5 border-b border-[#3b2d47]">
              <h2 className="text-base font-extrabold text-[#f6eef7]">اختاري الخط</h2>

              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#cbbcd6]">خطوط عربية</p>
                <div className="grid grid-cols-2 gap-2">
                  {CAPTION_AR_FONTS.map((f) => {
                    const active = captionStyle.fontFamily === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onCaptionStyleChange({ fontFamily: f.id })}
                        style={{ fontFamily: `"${f.id}", sans-serif` }}
                        className={`min-h-[54px] px-3 py-2 rounded-xl border text-center transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#ffbf47]/20 border-[#ffbf47] text-[#ffbf47]'
                            : 'bg-[#251c2d] border-[#3b2d47] text-[#f6eef7] hover:border-[#5b476e]'
                        }`}
                      >
                        <span className="block text-base leading-tight">{f.sample}</span>
                        <span className="block text-[10px] opacity-75 font-sans mt-0.5">{f.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5 pt-2">
                <p className="text-xs font-bold text-[#cbbcd6]">خطوط إنجليزية</p>
                <div className="grid grid-cols-2 gap-2">
                  {CAPTION_EN_FONTS.map((f) => {
                    const active = captionStyle.fontFamily === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onCaptionStyleChange({ fontFamily: f.id })}
                        style={{ fontFamily: `"${f.id}", sans-serif` }}
                        dir="ltr"
                        className={`min-h-[54px] px-3 py-2 rounded-xl border text-center transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#ffbf47]/20 border-[#ffbf47] text-[#ffbf47]'
                            : 'bg-[#251c2d] border-[#3b2d47] text-[#f6eef7] hover:border-[#5b476e]'
                        }`}
                      >
                        <span className="block text-base leading-tight">{f.sample}</span>
                        <span className="block text-[10px] opacity-75 font-sans mt-0.5">{f.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 4. Size, Colors, Stroke, Shadow, Background Plate & Position */}
            <section className="space-y-4 pb-5 border-b border-[#3b2d47]">
              <h2 className="text-base font-extrabold text-[#f6eef7]">تظبيط شكل الكابشن</h2>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#e6dceb]">حجم الخط</span>
                  <span className="font-mono tabular-nums text-[#ffbf47]">{Math.round(captionStyle.sizeScale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.8}
                  step={0.05}
                  value={captionStyle.sizeScale}
                  onChange={(e) => onCaptionStyleChange({ sizeScale: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#e6dceb]">مكان الكابشن (فوق / تحت)</span>
                  <span className="font-mono tabular-nums text-[#ffbf47]">{Math.round(captionStyle.positionY * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.12}
                  max={0.92}
                  step={0.02}
                  value={captionStyle.positionY}
                  onChange={(e) => onCaptionStyleChange({ positionY: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#e6dceb]">لون إضاءة الكلمة</label>
                <div className="flex items-center gap-2 flex-wrap">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={`hi_${swatch}`}
                      type="button"
                      onClick={() => onCaptionColorChange(swatch)}
                      aria-label={`لون الإضاءة ${swatch}`}
                      style={{ backgroundColor: swatch }}
                      className={`w-9 h-9 rounded-full cursor-pointer border-2 transition-transform ${
                        captionColor.toLowerCase() === swatch.toLowerCase()
                          ? 'border-white scale-110'
                          : 'border-transparent hover:scale-105'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={captionColor}
                    onChange={(e) => onCaptionColorChange(e.target.value)}
                    aria-label="اختيار لون إضاءة مخصص"
                    className="w-9 h-9 rounded-full bg-transparent border border-[#3b2d47] cursor-pointer overflow-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="p-2.5 rounded-xl bg-[#251c2d] border border-[#3b2d47] flex flex-col items-center gap-1.5 cursor-pointer">
                  <span className="text-[11px] font-bold text-[#e6dceb]">لون الكلام</span>
                  <input
                    type="color"
                    value={captionStyle.textColor}
                    onChange={(e) => onCaptionStyleChange({ textColor: e.target.value })}
                    className="w-9 h-8 rounded cursor-pointer bg-transparent"
                  />
                </label>
                <label className="p-2.5 rounded-xl bg-[#251c2d] border border-[#3b2d47] flex flex-col items-center gap-1.5 cursor-pointer">
                  <span className="text-[11px] font-bold text-[#e6dceb]">لون الحد</span>
                  <input
                    type="color"
                    value={captionStyle.strokeColor}
                    onChange={(e) => onCaptionStyleChange({ strokeColor: e.target.value })}
                    className="w-9 h-8 rounded cursor-pointer bg-transparent"
                  />
                </label>
                <label className="p-2.5 rounded-xl bg-[#251c2d] border border-[#3b2d47] flex flex-col items-center gap-1.5 cursor-pointer">
                  <span className="text-[11px] font-bold text-[#e6dceb]">لون الخلفية</span>
                  <input
                    type="color"
                    value={captionStyle.bgColor}
                    onChange={(e) => onCaptionStyleChange({ bgColor: e.target.value })}
                    className="w-9 h-8 rounded cursor-pointer bg-transparent"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-[11px]">
                <label className="space-y-1">
                  <span className="text-[#cbbcd6] font-bold block">سُمك الحد ({captionStyle.strokeWidth})</span>
                  <input
                    type="range"
                    min={0}
                    max={14}
                    step={1}
                    value={captionStyle.strokeWidth}
                    onChange={(e) => onCaptionStyleChange({ strokeWidth: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#cbbcd6] font-bold block">الظل ({captionStyle.shadowBlur})</span>
                  <input
                    type="range"
                    min={0}
                    max={30}
                    step={1}
                    value={captionStyle.shadowBlur}
                    onChange={(e) => onCaptionStyleChange({ shadowBlur: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#cbbcd6] font-bold block">خلفية ({Math.round(captionStyle.bgOpacity * 100)}%)</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={captionStyle.bgOpacity}
                    onChange={(e) => onCaptionStyleChange({ bgOpacity: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </label>
              </div>
            </section>

            {/* 5. Edit Generated Caption Lines */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-[#f6eef7]">تعديل الجمل</h2>
                <span className="text-xs text-[#b8a8c2] tabular-nums">{captionGroups.length} جمل</span>
              </div>

              {captionGroups.length === 0 ? (
                <div className="rounded-xl bg-[#251c2d] border border-[#3b2d47] p-4 text-center">
                  <p className="text-xs text-[#cbbcd6] leading-relaxed">
                    مفيش كابشن لسه. اختاري اللهجة فوق واضغطي «اعملي الكابشن تلقائي».
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {captionGroups.map((group) => {
                    const startId = group.words[0].id;
                    const endId = group.words[group.words.length - 1].id;
                    return (
                      <CaptionLineEditor
                        key={`${group.srcId}_${startId}`}
                        text={group.words.map((w) => w.w).join(' ')}
                        timeLabel={formatTime(group.start)}
                        onJump={() => onSeekToMediaTime(group.srcId, group.start)}
                        onSave={(val) => onEditCaptionGroup(group.srcId, startId, endId, val)}
                        onDelete={() => onDeleteCaptionGroup(group.srcId, startId, endId)}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'bgReplace' && (
          <BackgroundReplacePanel
            hasClip={Boolean(selectedClip)}
            config={selectedClip?.bgReplace ?? DEFAULT_BG_REPLACE}
            compareOriginal={compareBgOriginal}
            onCompareOriginalChange={onCompareBgOriginalChange}
            onChange={onUpdateClipBgReplace}
            onApplyAll={onApplyBgReplaceAll}
            onTriggerImportImage={onTriggerImportBgReplaceImage}
            onTriggerImportVideo={onTriggerImportBgReplaceVideo}
          />
        )}

        {activeTab === 'text' && (
          <div className="space-y-5">
            <section className="space-y-3 pb-5 border-b border-[#3b2d47]">
              <h2 className="text-sm font-bold text-[#f6eef7]">إضافة نص عند المؤشر</h2>

              <textarea
                rows={2}
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder="اكتبي العنوان أو النص هنا..."
                className="w-full rounded-xl bg-[#251c2d] border border-[#3b2d47] focus:border-[#ffbf47] focus:outline-none p-3 text-sm text-[#f6eef7]"
              />

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: 'فوق', y: 0.14 },
                  { label: 'المنتصف', y: 0.5 },
                  { label: 'تحت', y: 0.86 },
                ].map((pos) => (
                  <button
                    key={pos.y}
                    type="button"
                    onClick={() => setNewTextPos(pos.y)}
                    className={`min-h-[38px] rounded-lg text-xs font-semibold border cursor-pointer ${
                      Math.abs(newTextPos - pos.y) < 0.02
                        ? 'bg-[#ffbf47] text-[#140f19] border-[#ffbf47]'
                        : 'bg-[#251c2d] text-[#e6dceb] border-[#3b2d47]'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs text-[#b8a8c2]">المدة (ثواني)</span>
                  <input
                    type="number"
                    min={0.5}
                    max={120}
                    step={0.5}
                    value={newTextDur}
                    onChange={(e) => setNewTextDur(Math.max(0.5, Number(e.target.value) || 1))}
                    className="w-full min-h-[40px] rounded-lg bg-[#251c2d] border border-[#3b2d47] px-3 text-sm text-[#f6eef7] tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-[#b8a8c2]">الحجم</span>
                  <select
                    value={newTextSize}
                    onChange={(e) => setNewTextSize(Number(e.target.value))}
                    className="w-full min-h-[40px] rounded-lg bg-[#251c2d] border border-[#3b2d47] px-2 text-sm text-[#f6eef7]"
                  >
                    <option value={0.8}>صغير</option>
                    <option value={1}>متوسط</option>
                    <option value={1.3}>كبير</option>
                    <option value={1.6}>ضخم</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-[#b8a8c2]">اللون</span>
                {COLOR_SWATCHES.slice(0, 5).map((sw) => (
                  <button
                    key={sw}
                    type="button"
                    onClick={() => setNewTextColor(sw)}
                    style={{ backgroundColor: sw }}
                    aria-label={`لون النص ${sw}`}
                    className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                      newTextColor === sw ? 'border-white scale-110' : 'border-transparent'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={handleAddText}
                disabled={!newText.trim() || !hasClips}
                className="w-full min-h-[44px] rounded-xl bg-[#ffbf47] hover:bg-[#ffd070] text-[#140f19] text-sm font-bold disabled:opacity-40 cursor-pointer"
              >
                إضافة النص على الفيديو
              </button>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-sm font-bold text-[#f6eef7]">النصوص المضافة</h2>
              {texts.length === 0 ? (
                <p className="text-xs text-[#8b7a96]">لا توجد نصوص مضافة حالياً.</p>
              ) : (
                texts.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#251c2d] border border-[#3b2d47]"
                  >
                    <button
                      type="button"
                      onClick={() => onJumpToTime(item.s)}
                      className="text-right min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="text-sm text-[#f6eef7] truncate font-medium">{item.text}</div>
                      <div className="text-[11px] text-[#8b7a96] font-mono tabular-nums" dir="ltr">
                        {formatTime(item.s)} → {formatTime(item.s + item.d)}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTextOverlay(item.id)}
                      aria-label="حذف النص"
                      className="p-2 rounded-lg text-[#b8a8c2] hover:text-[#f06d78] hover:bg-[#3a212a] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {activeTab === 'layers' && (
          <div className="space-y-5">
            <section className="space-y-3 pb-4 border-b border-[#3b2d47]">
              <h2 className="text-sm font-bold text-[#f6eef7]">إضافة صور وفيديو فوق فيديو (PiP)</h2>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onTriggerImportImageLayer}
                  disabled={!hasClips || isBusy}
                  className="min-h-[44px] px-3 rounded-xl bg-[#2d2236] hover:bg-[#3a2c46] border border-[#4a3a55] text-[#f6eef7] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4 text-[#ffbf47]" />
                  <span>صورة / شعار</span>
                </button>
                <button
                  type="button"
                  onClick={onTriggerImportPipLayer}
                  disabled={!hasClips || isBusy}
                  className="min-h-[44px] px-3 rounded-xl bg-[#2d2236] hover:bg-[#3a2c46] border border-[#4a3a55] text-[#f6eef7] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                >
                  <Video className="w-4 h-4 text-[#ffbf47]" />
                  <span>فيديو فوق فيديو</span>
                </button>
              </div>
            </section>

            <section className="space-y-2.5 pb-4 border-b border-[#3b2d47]">
              <h2 className="text-sm font-bold text-[#f6eef7]">ملصقات وإيموجي عند المؤشر</h2>
              <div className="grid grid-cols-5 gap-1.5">
                {STICKER_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onAddEmojiLayer(emoji)}
                    disabled={!hasClips}
                    className="min-h-[44px] rounded-lg bg-[#251c2d] hover:bg-[#2f2439] border border-[#3b2d47] text-xl flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="text-sm font-bold text-[#f6eef7]">الطبقات المضافة ({layers.length})</h2>
              {layers.length === 0 ? (
                <p className="text-xs text-[#8b7a96]">لم تتم إضافة صور أو ملصقات أو فيديو PiP بعد.</p>
              ) : (
                layers.map((layer) => (
                  <div
                    key={layer.id}
                    className="p-3 rounded-xl bg-[#251c2d] border border-[#3b2d47] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onJumpToTime(layer.s)}
                        className="text-xs font-bold text-[#f6eef7] truncate cursor-pointer text-right flex-1"
                      >
                        {layer.emoji ? `${layer.emoji} ` : ''}
                        {layer.label}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteLayer(layer.id)}
                        aria-label="حذف الطبقة"
                        className="p-1.5 rounded text-[#b8a8c2] hover:text-[#f06d78] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-[#b8a8c2]">البداية (ث)</span>
                        <input
                          type="number"
                          min={0}
                          step={0.1}
                          value={Number(layer.s.toFixed(1))}
                          onChange={(e) => onUpdateLayer(layer.id, { s: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full min-h-[34px] rounded bg-[#1b1420] border border-[#3b2d47] px-2 text-xs text-[#f6eef7] tabular-nums"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-[#b8a8c2]">المدة (ث)</span>
                        <input
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={Number(layer.d.toFixed(1))}
                          onChange={(e) => onUpdateLayer(layer.id, { d: Math.max(0.5, Number(e.target.value) || 1) })}
                          className="w-full min-h-[34px] rounded bg-[#1b1420] border border-[#3b2d47] px-2 text-xs text-[#f6eef7] tabular-nums"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[10px] text-[#b8a8c2]">
                      <label className="space-y-1">
                        <span>الموضع الأفقي ({Math.round(layer.x * 100)}%)</span>
                        <input
                          type="range"
                          min={0.1}
                          max={0.9}
                          step={0.02}
                          value={layer.x}
                          onChange={(e) => onUpdateLayer(layer.id, { x: Number(e.target.value) })}
                          className="studio-slider w-full"
                        />
                      </label>
                      <label className="space-y-1">
                        <span>الموضع الرأسي ({Math.round(layer.y * 100)}%)</span>
                        <input
                          type="range"
                          min={0.1}
                          max={0.9}
                          step={0.02}
                          value={layer.y}
                          onChange={(e) => onUpdateLayer(layer.id, { y: Number(e.target.value) })}
                          className="studio-slider w-full"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[10px] text-[#b8a8c2]">
                      <label className="space-y-1">
                        <span>الحجم ({Math.round(layer.scale * 100)}%)</span>
                        <input
                          type="range"
                          min={0.25}
                          max={1.4}
                          step={0.05}
                          value={layer.scale}
                          onChange={(e) => onUpdateLayer(layer.id, { scale: Number(e.target.value) })}
                          className="studio-slider w-full"
                        />
                      </label>
                      <label className="space-y-1">
                        <span>الشفافية ({Math.round(layer.opacity * 100)}%)</span>
                        <input
                          type="range"
                          min={0.2}
                          max={1}
                          step={0.05}
                          value={layer.opacity}
                          onChange={(e) => onUpdateLayer(layer.id, { opacity: Number(e.target.value) })}
                          className="studio-slider w-full"
                        />
                      </label>
                    </div>
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {activeTab === 'transform' && (
          <div className="space-y-5">
            {!selectedClip ? (
              <p className="text-xs text-[#b8a8c2] bg-[#251c2d] border border-[#3b2d47] rounded-xl p-4">
                اختاري مقطعاً من الشريط الزمني لتغيير السرعة أو التدوير أو الاقتصاص أو الألوان.
              </p>
            ) : (
              <>
                {/* Speed */}
                <section className="space-y-2.5 pb-4 border-b border-[#3b2d47]">
                  <div className="flex items-center justify-between text-xs">
                    <h2 className="text-sm font-bold text-[#f6eef7]">سرعة المقطع</h2>
                    <span className="font-mono tabular-nums text-[#ffbf47] font-bold" dir="ltr">
                      {selectedClip.speed}×
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={3}
                    step={0.05}
                    value={selectedClip.speed}
                    onChange={(e) => onUpdateClipSpeed(Number(e.target.value))}
                    className="studio-slider w-full"
                  />
                  <div className="grid grid-cols-4 gap-1.5">
                    {SPEED_PRESETS.map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => onUpdateClipSpeed(spd)}
                        className={`min-h-[34px] rounded-lg text-xs font-mono font-semibold border cursor-pointer ${
                          Math.abs(selectedClip.speed - spd) < 0.01
                            ? 'bg-[#ffbf47] text-[#140f19] border-[#ffbf47]'
                            : 'bg-[#251c2d] text-[#e6dceb] border-[#3b2d47]'
                        }`}
                        dir="ltr"
                      >
                        {spd}×
                      </button>
                    ))}
                  </div>
                </section>

                {/* Rotate & Flip */}
                <section className="space-y-2.5 pb-4 border-b border-[#3b2d47]">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#f6eef7]">تدوير وقلب</h2>
                    <span className="text-xs font-mono tabular-nums text-[#8b7a96]" dir="ltr">
                      {selectedClip.rotation}°
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={onRotateClip}
                      className="min-h-[42px] px-2 rounded-lg bg-[#251c2d] hover:bg-[#2f2439] border border-[#3b2d47] text-[#f6eef7] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5 text-[#ffbf47]" />
                      <span>تدوير 90°</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onFlipClip('h')}
                      className={`min-h-[42px] px-2 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${
                        selectedClip.flipH
                          ? 'bg-[#ffbf47] text-[#140f19] border-[#ffbf47]'
                          : 'bg-[#251c2d] text-[#f6eef7] border-[#3b2d47]'
                      }`}
                    >
                      <FlipHorizontal2 className="w-3.5 h-3.5" />
                      <span>أفقي</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onFlipClip('v')}
                      className={`min-h-[42px] px-2 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${
                        selectedClip.flipV
                          ? 'bg-[#ffbf47] text-[#140f19] border-[#ffbf47]'
                          : 'bg-[#251c2d] text-[#f6eef7] border-[#3b2d47]'
                      }`}
                    >
                      <FlipVertical2 className="w-3.5 h-3.5" />
                      <span>رأسي</span>
                    </button>
                  </div>
                </section>

                {/* Crop */}
                <section className="space-y-2.5 pb-4 border-b border-[#3b2d47]">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#f6eef7]">اقتصاص الفيديو</h2>
                    <button
                      type="button"
                      onClick={() => onUpdateClipCrop({ ...DEFAULT_CROP })}
                      className="text-xs font-semibold text-[#ffbf47] hover:underline cursor-pointer"
                    >
                      إلغاء الاقتصاص
                    </button>
                  </div>
                  {(
                    [
                      { key: 'top', label: 'أعلى' },
                      { key: 'bottom', label: 'أسفل' },
                      { key: 'left', label: 'يسار' },
                      { key: 'right', label: 'يمين' },
                    ] as const
                  ).map((side) => (
                    <div key={side.key} className="flex items-center gap-2 text-xs">
                      <span className="w-11 text-[#b8a8c2]">{side.label}</span>
                      <input
                        type="range"
                        min={0}
                        max={0.35}
                        step={0.01}
                        value={selectedClip.crop[side.key]}
                        onChange={(e) =>
                          onUpdateClipCrop({
                            ...selectedClip.crop,
                            [side.key]: Number(e.target.value),
                          })
                        }
                        className="studio-slider flex-1"
                      />
                      <span className="w-9 text-left font-mono tabular-nums text-[#b8a8c2]">
                        {Math.round(selectedClip.crop[side.key] * 100)}%
                      </span>
                    </div>
                  ))}
                </section>

                {/* Color Adjustments */}
                <section className="space-y-3 pb-4 border-b border-[#3b2d47]">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#f6eef7]">السطوع والتباين والتشبع</h2>
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onUpdateClipAdjustments(selectedClip.adjustments, true)}
                        className="text-[#ffbf47] font-semibold hover:underline cursor-pointer"
                      >
                        للكل
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateClipAdjustments({ ...DEFAULT_ADJUSTMENTS }, false)}
                        className="text-[#b8a8c2] hover:text-[#f6eef7] cursor-pointer"
                      >
                        إعادة
                      </button>
                    </div>
                  </div>
                  {(
                    [
                      { key: 'brightness', label: 'السطوع', max: 2 },
                      { key: 'contrast', label: 'التباين', max: 2 },
                      { key: 'saturation', label: 'التشبع', max: 2.2 },
                    ] as const
                  ).map((item) => (
                    <div key={item.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#e6dceb]">{item.label}</span>
                        <span className="font-mono tabular-nums text-[#b8a8c2]">
                          {Math.round(selectedClip.adjustments[item.key] * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={item.max}
                        step={0.05}
                        value={selectedClip.adjustments[item.key]}
                        onChange={(e) =>
                          onUpdateClipAdjustments(
                            {
                              ...selectedClip.adjustments,
                              [item.key]: Number(e.target.value),
                            },
                            false
                          )
                        }
                        className="studio-slider w-full"
                      />
                    </div>
                  ))}
                </section>

                {/* Clip Audio Mute & Detach */}
                <section className="space-y-2">
                  <h2 className="text-sm font-bold text-[#f6eef7]">صوت المقطع</h2>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={onToggleClipMute}
                      className={`min-h-[42px] px-2 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        selectedClip.muted
                          ? 'bg-[#3a212a] border-[#f06d78]/60 text-[#ffd0d4]'
                          : 'bg-[#251c2d] border-[#3b2d47] text-[#f6eef7]'
                      }`}
                    >
                      {selectedClip.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#ffbf47]" />}
                      <span>{selectedClip.muted ? 'مكتوم' : 'كتم الصوت'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onDetachClipAudio}
                      disabled={isBusy}
                      className="min-h-[42px] px-2 rounded-lg bg-[#2d2236] hover:bg-[#3a2c46] border border-[#4a3a55] text-[#f6eef7] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                    >
                      <Music2 className="w-4 h-4 text-[#ffbf47]" />
                      <span>فصل الصوت</span>
                    </button>
                  </div>
                </section>
              </>
            )}
          </div>
        )}

        {activeTab === 'camera' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#f6eef7]">حركة الكاميرا</h2>
              {selectedClip && (
                <span className="text-xs text-[#8b7a96] tabular-nums">
                  مدة المقطع {selectedClipDur.toFixed(1)} ث
                </span>
              )}
            </div>

            {!selectedClip ? (
              <p className="text-xs text-[#b8a8c2] bg-[#251c2d] border border-[#3b2d47] rounded-xl p-4">
                اختاري مقطعاً من الشريط الزمني لتطبيق حركة الكاميرا عليه.
              </p>
            ) : (
              <>
                <section className="grid grid-cols-2 gap-1.5">
                  {CAMERA_MOTION_OPTIONS.map((opt) => {
                    const isActive = activeMotion?.type === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => selectMotionType(opt.id)}
                        className={`min-h-[42px] px-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#ffbf47] text-[#140f19] border-[#ffbf47]'
                            : 'bg-[#251c2d] text-[#e6dceb] border-[#3b2d47] hover:border-[#534063]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </section>

                {activeMotion && activeMotion.type !== 'none' && (
                  <section className="space-y-4 pt-3 border-t border-[#3b2d47]">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#f6eef7] font-semibold">نطاق التطبيق داخل المقطع</span>
                        <button
                          type="button"
                          onClick={() => patchMotion({ start: 0, end: selectedClipDur })}
                          className="text-[#ffbf47] font-semibold hover:underline cursor-pointer"
                        >
                          كامل المقطع
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <label className="space-y-1">
                          <span className="text-[11px] text-[#b8a8c2]">البداية (ثانية)</span>
                          <input
                            type="number"
                            min={0}
                            max={Math.max(0, selectedClipDur - 0.1)}
                            step={0.1}
                            value={activeMotion.start}
                            onChange={(e) => patchMotion({ start: Number(e.target.value) })}
                            className="w-full min-h-[38px] rounded-lg bg-[#251c2d] border border-[#3b2d47] px-2.5 text-sm text-[#f6eef7] tabular-nums"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-[#b8a8c2]">النهاية (ثانية)</span>
                          <input
                            type="number"
                            min={0.1}
                            max={selectedClipDur}
                            step={0.1}
                            value={activeMotion.end}
                            onChange={(e) => patchMotion({ end: Number(e.target.value) })}
                            className="w-full min-h-[38px] rounded-lg bg-[#251c2d] border border-[#3b2d47] px-2.5 text-sm text-[#f6eef7] tabular-nums"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#e6dceb] font-medium">قوة الحركة</span>
                        <span className="font-mono tabular-nums text-[#b8a8c2]">
                          {Math.round(activeMotion.intensity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={activeMotion.intensity}
                        onChange={(e) => patchMotion({ intensity: Number(e.target.value) })}
                        className="studio-slider w-full"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#e6dceb] font-medium">سرعة الحركة</span>
                        <span className="font-mono tabular-nums text-[#b8a8c2]" dir="ltr">
                          {activeMotion.speed.toFixed(1)}×
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.25}
                        max={3}
                        step={0.05}
                        value={activeMotion.speed}
                        onChange={(e) => patchMotion({ speed: Number(e.target.value) })}
                        className="studio-slider w-full"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => onUpdateClipMotion(null)}
                      className="w-full min-h-[42px] rounded-xl bg-[#2d2236] hover:bg-[#3a212a] border border-[#4a3a55] hover:border-[#f06d78]/60 text-[#f6eef7] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-[#f06d78]" />
                      <span>إلغاء مؤثر حركة الكاميرا</span>
                    </button>
                  </section>
                )}
              </>
            )}
          </div>
        )}

        {activeTab === 'musicFx' && (
          <div className="space-y-5">
            <section className="space-y-3 pb-4 border-b border-[#3b2d47]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#f6eef7]">مؤثرات مع الموسيقى</h2>
                <button
                  type="button"
                  onClick={() => onMusicFxChange({ ...musicFx, enabled: !musicFx.enabled })}
                  className={`min-h-[32px] px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                    musicFx.enabled
                      ? 'bg-[#ffbf47] text-[#140f19] border-[#ffbf47]'
                      : 'bg-[#251c2d] text-[#b8a8c2] border-[#3b2d47]'
                  }`}
                >
                  {musicFx.enabled ? 'مفعّل' : 'متوقف'}
                </button>
              </div>

              {!music ? (
                <div className="space-y-3 p-3.5 rounded-xl bg-[#251c2d] border border-[#3b2d47]">
                  <p className="text-xs text-[#b8a8c2] leading-relaxed">
                    أضيفي أغنية أو موسيقى خلفية ليتم تحليل الإيقاع (Beats) تلقائياً وتشغيل المؤثرات متزامنة معه.
                  </p>
                  <button
                    type="button"
                    onClick={onTriggerImportAudio}
                    className="w-full min-h-[42px] rounded-lg bg-[#ffbf47] hover:bg-[#ffd070] text-[#140f19] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Music2 className="w-4 h-4" />
                    <span>إضافة موسيقى الآن</span>
                  </button>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[#251c2d] border border-[#3b2d47] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#f6eef7] truncate">{music.name}</span>
                    <button
                      type="button"
                      onClick={onReanalyzeBeats}
                      disabled={analyzingBeats}
                      title="إعادة تحليل الإيقاع"
                      className="text-xs text-[#ffbf47] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${analyzingBeats ? 'animate-spin' : ''}`} />
                      <span>إعادة التحليل</span>
                    </button>
                  </div>
                  <div className="text-[11px] text-[#b8a8c2] tabular-nums">
                    {analyzingBeats
                      ? 'جارٍ تحليل إيقاع الأغنية…'
                      : music.analysis
                      ? `${music.analysis.bpm > 0 ? `${music.analysis.bpm} BPM · ` : ''}${music.analysis.beats.length} ضربة مكتشفة`
                      : 'جاهز للتحليل'}
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#f6eef7] font-semibold">وقت التشغيل على الفيديو</span>
                  <button
                    type="button"
                    onClick={() => onMusicFxChange({ ...musicFx, start: 0, end: null })}
                    className="text-[#ffbf47] font-semibold hover:underline cursor-pointer"
                  >
                    كامل الفيديو
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b8a8c2]">يبدأ عند (ثانية)</span>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, totalDuration)}
                      step={0.1}
                      value={musicFx.start}
                      onChange={(e) =>
                        onMusicFxChange({ ...musicFx, start: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-full min-h-[38px] rounded-lg bg-[#251c2d] border border-[#3b2d47] px-2.5 text-sm text-[#f6eef7] tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b8a8c2]">ينتهي عند (ثانية)</span>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(1, totalDuration || 600)}
                      step={0.1}
                      value={musicFx.end ?? Number(totalDuration.toFixed(1))}
                      onChange={(e) =>
                        onMusicFxChange({
                          ...musicFx,
                          end: Math.max(musicFx.start + 0.1, Number(e.target.value) || 0.1),
                        })
                      }
                      className="w-full min-h-[38px] rounded-lg bg-[#251c2d] border border-[#3b2d47] px-2.5 text-sm text-[#f6eef7] tabular-nums"
                    />
                  </label>
                </div>
              </div>
            </section>

            <section className="space-y-2.5 pb-4 border-b border-[#3b2d47]">
              <h3 className="text-xs font-bold text-[#f6eef7]">المؤثرات المتزامنة مع الإيقاع</h3>
              {MUSIC_FX_ROWS.map((row) => {
                const cfg = musicFx[row.key];
                return (
                  <div
                    key={row.key}
                    className="p-2.5 rounded-xl bg-[#251c2d] border border-[#3b2d47] space-y-2"
                  >
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#f6eef7]">{row.label}</div>
                        <div className="text-[11px] text-[#8b7a96]">{row.hint}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={cfg.enabled}
                        onChange={(e) => toggleMusicFxKey(row.key, e.target.checked)}
                        className="w-4 h-4 accent-[#ffbf47] cursor-pointer shrink-0"
                      />
                    </label>
                    {cfg.enabled && (
                      <div className="flex items-center gap-2.5 pt-0.5">
                        <span className="text-[11px] text-[#b8a8c2] shrink-0">القوة</span>
                        <input
                          type="range"
                          min={0.1}
                          max={1}
                          step={0.05}
                          value={cfg.intensity}
                          onChange={(e) => setMusicFxIntensity(row.key, Number(e.target.value))}
                          className="studio-slider flex-1"
                        />
                        <span className="text-[11px] font-mono tabular-nums text-[#b8a8c2] w-9 text-left">
                          {Math.round(cfg.intensity * 100)}%
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>

            <section className="space-y-3.5">
              <h3 className="text-xs font-bold text-[#f6eef7]">توازن الصوت وخفض الموسيقى أثناء الكلام</h3>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#e6dceb]">صوت الفيديو الأصلي</span>
                  <span className="font-mono tabular-nums text-[#b8a8c2]">{Math.round(videoVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={videoVolume}
                  onChange={(e) => onVideoVolumeChange(Number(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#e6dceb]">صوت الموسيقى</span>
                  <span className="font-mono tabular-nums text-[#b8a8c2]">{Math.round(musicVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={musicVolume}
                  onChange={(e) => onMusicVolumeChange(Number(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>

              <button
                type="button"
                onClick={() => onMusicFxChange({ ...musicFx, autoDuck: !musicFx.autoDuck })}
                className={`w-full min-h-[44px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  musicFx.autoDuck
                    ? 'bg-[#ffbf47]/15 border-[#ffbf47] text-[#ffbf47]'
                    : 'bg-[#251c2d] border-[#3b2d47] text-[#e6dceb] hover:border-[#534063]'
                }`}
              >
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>
                  {musicFx.autoDuck
                    ? 'خفض الموسيقى أثناء الكلام: مفعّل'
                    : 'خفض الموسيقى تلقائياً أثناء الكلام'}
                </span>
              </button>
            </section>
          </div>
        )}

        {activeTab === 'visualizer' && (
          <VisualizerPanel
            config={visualizer}
            hasMusic={Boolean(music)}
            musicName={music?.name ?? null}
            dragMode={visualizerDragMode}
            coverDragMode={visualizerCoverDragMode}
            onDragModeChange={onVisualizerDragModeChange}
            onCoverDragModeChange={onVisualizerCoverDragModeChange}
            onChange={onVisualizerChange}
            onTriggerImportCover={onTriggerImportVisualizerCover}
            onClearCover={onClearVisualizerCover}
            onTriggerImportBg={onTriggerImportVisualizerBg}
            onClearBg={onClearVisualizerBg}
            onTriggerImportAudio={onTriggerImportAudio}
          />
        )}

        {activeTab === 'fx' && (
          <div className="space-y-5">
            {!selectedClip ? (
              <p className="text-xs text-[#b8a8c2] bg-[#251c2d] border border-[#3b2d47] rounded-xl p-4">
                اختاري مقطعاً من الشريط الزمني لتطبيق الفلتر والانتقال عليه.
              </p>
            ) : (
              <>
                <section className="space-y-3 pb-5 border-b border-[#3b2d47]">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#f6eef7]">الفلاتر اللونية</h2>
                    <button
                      type="button"
                      onClick={() => onSetClipFilter(selectedClip.fx, true)}
                      className="text-xs font-semibold text-[#ffbf47] hover:underline cursor-pointer"
                    >
                      تطبيق على الكل
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSetClipFilter(opt.id, false)}
                        className={`min-h-[42px] px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          selectedClip.fx === opt.id
                            ? 'bg-[#ffbf47] text-[#140f19] border-[#ffbf47]'
                            : 'bg-[#251c2d] text-[#e6dceb] border-[#3b2d47] hover:border-[#534063]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-3">
                  <h2 className="text-sm font-bold text-[#f6eef7]">الانتقال عند بداية المقطع</h2>
                  <div className="grid grid-cols-2 gap-2">
                    {TRANSITION_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSetClipTransition(opt.id)}
                        className={`min-h-[42px] px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          selectedClip.tr === opt.id
                            ? 'bg-[#ffbf47] text-[#140f19] border-[#ffbf47]'
                            : 'bg-[#251c2d] text-[#e6dceb] border-[#3b2d47] hover:border-[#534063]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        )}

        {activeTab === 'audio' && (
          <div className="space-y-5">
            {/* Voiceover Recording */}
            <section className="space-y-3 pb-4 border-b border-[#3b2d47]">
              <h2 className="text-sm font-bold text-[#f6eef7]">تسجيل صوت بالمايك (Voiceover)</h2>
              <button
                type="button"
                onClick={onToggleVoiceRecord}
                className={`w-full min-h-[46px] px-4 rounded-xl border text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  isRecordingVoice
                    ? 'bg-[#f06d78] hover:bg-[#ff7f8a] text-[#140f19] border-[#f06d78]'
                    : 'bg-[#2d2236] hover:bg-[#3a2c46] text-[#f6eef7] border-[#4a3a55]'
                }`}
              >
                {isRecordingVoice ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    <span className="tabular-nums">إيقاف التسجيل ({formatTime(voiceRecordSec)})</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4 text-[#ffbf47]" />
                    <span>بدء التسجيل عند المؤشر</span>
                  </>
                )}
              </button>
            </section>

            {/* Volumes & Fade In / Fade Out */}
            <section className="space-y-4 pb-4 border-b border-[#3b2d47]">
              <h2 className="text-sm font-bold text-[#f6eef7]">التحكم في الصوت والتلاشي التدريجي</h2>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#e6dceb] inline-flex items-center gap-1.5 font-medium">
                    <Volume2 className="w-3.5 h-3.5 text-[#ffbf47]" />
                    صوت الفيديو الأصلي
                  </span>
                  <span className="font-mono tabular-nums text-[#b8a8c2]">{Math.round(videoVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={videoVolume}
                  onChange={(e) => onVideoVolumeChange(Number(e.target.value))}
                  className="studio-slider w-full"
                />
                <div className="grid grid-cols-2 gap-2 text-[10px] text-[#b8a8c2]">
                  <label className="space-y-1">
                    <span>ظهور تدريجي ({audioFades.videoFadeIn.toFixed(1)}ث)</span>
                    <input
                      type="range"
                      min={0}
                      max={5}
                      step={0.2}
                      value={audioFades.videoFadeIn}
                      onChange={(e) => onAudioFadesChange({ ...audioFades, videoFadeIn: Number(e.target.value) })}
                      className="studio-slider w-full"
                    />
                  </label>
                  <label className="space-y-1">
                    <span>اختفاء تدريجي ({audioFades.videoFadeOut.toFixed(1)}ث)</span>
                    <input
                      type="range"
                      min={0}
                      max={5}
                      step={0.2}
                      value={audioFades.videoFadeOut}
                      onChange={(e) => onAudioFadesChange({ ...audioFades, videoFadeOut: Number(e.target.value) })}
                      className="studio-slider w-full"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#e6dceb] inline-flex items-center gap-1.5 font-medium">
                    <Music2 className="w-3.5 h-3.5 text-[#ffbf47]" />
                    صوت الموسيقى الخلفية
                  </span>
                  <span className="font-mono tabular-nums text-[#b8a8c2]">{Math.round(musicVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={musicVolume}
                  onChange={(e) => onMusicVolumeChange(Number(e.target.value))}
                  className="studio-slider w-full"
                />
                <div className="grid grid-cols-2 gap-2 text-[10px] text-[#b8a8c2]">
                  <label className="space-y-1">
                    <span>ظهور تدريجي ({audioFades.musicFadeIn.toFixed(1)}ث)</span>
                    <input
                      type="range"
                      min={0}
                      max={5}
                      step={0.2}
                      value={audioFades.musicFadeIn}
                      onChange={(e) => onAudioFadesChange({ ...audioFades, musicFadeIn: Number(e.target.value) })}
                      className="studio-slider w-full"
                    />
                  </label>
                  <label className="space-y-1">
                    <span>اختفاء تدريجي ({audioFades.musicFadeOut.toFixed(1)}ث)</span>
                    <input
                      type="range"
                      min={0}
                      max={5}
                      step={0.2}
                      value={audioFades.musicFadeOut}
                      onChange={(e) => onAudioFadesChange({ ...audioFades, musicFadeOut: Number(e.target.value) })}
                      className="studio-slider w-full"
                    />
                  </label>
                </div>
              </div>

              {music ? (
                <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#251c2d] border border-[#3b2d47]">
                  <span className="text-xs text-[#f6eef7] truncate">{music.name}</span>
                  <button
                    type="button"
                    onClick={onRemoveMusic}
                    className="text-xs font-semibold text-[#f06d78] hover:underline shrink-0 cursor-pointer"
                  >
                    حذف
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onTriggerImportAudio}
                  className="w-full min-h-[44px] rounded-xl bg-[#2d2236] hover:bg-[#3a2c46] border border-[#4a3a55] text-[#f6eef7] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Music2 className="w-4 h-4 text-[#ffbf47]" />
                  <span>إضافة موسيقى خلفية</span>
                </button>
              )}
            </section>

            {/* Detached & Voiceover Audio Tracks */}
            {extraAudio.length > 0 && (
              <section className="space-y-2.5 pb-4 border-b border-[#3b2d47]">
                <h3 className="text-xs font-bold text-[#f6eef7]">التسجيلات والصوت المفصول</h3>
                {extraAudio.map((trk) => (
                  <div
                    key={trk.id}
                    className="p-2.5 rounded-xl bg-[#251c2d] border border-[#3b2d47] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-[#f6eef7]">{trk.name}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveExtraAudio(trk.id)}
                        className="text-[#f06d78] hover:underline shrink-0 cursor-pointer"
                      >
                        حذف
                      </button>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-[#b8a8c2]">
                      <span>الصوت</span>
                      <input
                        type="range"
                        min={0}
                        max={1.2}
                        step={0.05}
                        value={trk.volume}
                        onChange={(e) => onUpdateExtraAudio(trk.id, { volume: Number(e.target.value) })}
                        className="studio-slider flex-1"
                      />
                      <span className="font-mono tabular-nums">{Math.round(trk.volume * 100)}%</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[10px] text-[#b8a8c2]">
                      <label className="space-y-0.5">
                        <span>البداية (ث)</span>
                        <input
                          type="number"
                          min={0}
                          step={0.1}
                          value={Number(trk.s.toFixed(1))}
                          onChange={(e) => onUpdateExtraAudio(trk.id, { s: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full min-h-[32px] rounded bg-[#1b1420] border border-[#3b2d47] px-2 text-xs text-[#f6eef7] tabular-nums"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span>اختفاء (ث)</span>
                        <input
                          type="number"
                          min={0}
                          max={5}
                          step={0.2}
                          value={trk.fadeOut}
                          onChange={(e) => onUpdateExtraAudio(trk.id, { fadeOut: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full min-h-[32px] rounded bg-[#1b1420] border border-[#3b2d47] px-2 text-xs text-[#f6eef7] tabular-nums"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </section>
            )}

            <section className="space-y-3">
              <h2 className="text-sm font-bold text-[#f6eef7]">مقاس الفيديو للتصدير (1080p)</h2>
              <div className="space-y-2">
                {ASPECT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onAspectChange(opt.id)}
                    className={`w-full min-h-[44px] px-3.5 rounded-xl border flex items-center justify-between text-xs font-semibold transition-colors cursor-pointer ${
                      aspect === opt.id
                        ? 'bg-[#ffbf47]/15 border-[#ffbf47] text-[#ffbf47]'
                        : 'bg-[#251c2d] border-[#3b2d47] text-[#e6dceb] hover:border-[#534063]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span className="font-mono tabular-nums opacity-80">{opt.width}×{opt.height}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onFitModeChange('contain')}
                  className={`min-h-[40px] rounded-lg border text-xs font-semibold cursor-pointer ${
                    fitMode === 'contain'
                      ? 'bg-[#ffbf47] text-[#140f19] border-[#ffbf47]'
                      : 'bg-[#251c2d] text-[#e6dceb] border-[#3b2d47]'
                  }`}
                >
                  احتواء كامل
                </button>
                <button
                  type="button"
                  onClick={() => onFitModeChange('cover')}
                  className={`min-h-[40px] rounded-lg border text-xs font-semibold cursor-pointer ${
                    fitMode === 'cover'
                      ? 'bg-[#ffbf47] text-[#140f19] border-[#ffbf47]'
                      : 'bg-[#251c2d] text-[#e6dceb] border-[#3b2d47]'
                  }`}
                >
                  ملء الإطار
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
    </aside>
  );
}

interface CaptionLineEditorProps {
  text: string;
  timeLabel: string;
  onJump: () => void;
  onSave: (val: string) => void;
  onDelete: () => void;
}

function CaptionLineEditor({ text, timeLabel, onJump, onSave, onDelete }: CaptionLineEditorProps) {
  const [draft, setDraft] = React.useState(text);

  React.useEffect(() => {
    setDraft(text);
  }, [text]);

  return (
    <div className="p-2.5 rounded-xl bg-[#251c2d] border border-[#3b2d47] space-y-1.5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onJump}
          className="text-[11px] font-mono tabular-nums text-[#ffbf47] hover:underline cursor-pointer"
          dir="ltr"
        >
          {timeLabel}
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label="حذف جملة الكابشن"
          className="p-1 rounded text-[#b8a8c2] hover:text-[#f06d78] cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      <input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft.trim() !== text.trim()) {
            onSave(draft.trim());
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            (e.target as HTMLInputElement).blur();
          }
        }}
        className="w-full min-h-[38px] rounded-lg bg-[#1b1420] border border-[#3b2d47] focus:border-[#ffbf47] focus:outline-none px-2.5 text-sm text-[#f6eef7]"
      />
    </div>
  );
}
