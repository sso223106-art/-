export type FilterId =
  | 'none'
  | 'grayscale(1)'
  | 'sepia(0.7)'
  | 'saturate(1.55) contrast(1.12)'
  | 'brightness(1.12) sepia(0.22)'
  | 'hue-rotate(14deg) saturate(1.15) brightness(1.04)'
  | 'blur(3px)';

export type TransitionId = 'none' | 'fade' | 'slide' | 'zoom';

export type CaptionAnimId =
  | 'hi'
  | 'pop'
  | 'one'
  | 'typewriter'
  | 'neon'
  | 'karaoke'
  | 'box'
  | 'none';

export type AspectRatioId = '1080x1920' | '1920x1080' | '1080x1080' | '1080x1350';

export type FitMode = 'contain' | 'cover';

export type DialectId =
  | 'auto'
  | 'msa'
  | 'egyptian'
  | 'palestinian'
  | 'jordanian'
  | 'lebanese'
  | 'syrian'
  | 'iraqi'
  | 'gulf'
  | 'saudi'
  | 'yemeni'
  | 'sudanese'
  | 'libyan'
  | 'tunisian'
  | 'algerian'
  | 'moroccan'
  | 'english';

export type TranslateTargetId = 'none' | 'en' | 'ar';

export type InspectorTabId =
  | 'ai'
  | 'captions'
  | 'text'
  | 'layers'
  | 'transform'
  | 'camera'
  | 'musicFx'
  | 'visualizer'
  | 'bgReplace'
  | 'fx'
  | 'audio';

export type BackgroundReplaceMode =
  | 'none'
  | 'black'
  | 'color'
  | 'gradient'
  | 'image'
  | 'video'
  | 'blur';

export interface BackgroundReplaceConfig {
  mode: BackgroundReplaceMode;
  color: string;
  color2: string;
  /** 0 .. 1 edge smoothing feather */
  edgeFeather: number;
  /** 0 .. 1 blur intensity for 'blur' mode */
  blurAmount: number;
  /** Convert background ONLY to black & white while keeping person in color */
  bgGrayscale: boolean;
  /** Optional custom background image */
  imageUrl?: string;
  imageEl?: HTMLImageElement;
  imageFile?: Blob;
  /** Optional custom background video */
  videoUrl?: string;
  videoEl?: HTMLVideoElement;
  videoFile?: Blob;
}

export const DEFAULT_BG_REPLACE: BackgroundReplaceConfig = {
  mode: 'none',
  color: '#1b1420',
  color2: '#ffbf47',
  edgeFeather: 0.45,
  blurAmount: 0.7,
  bgGrayscale: false,
};

export interface CaptionTranslation {
  text: string;
  s: number;
  e: number;
}

export interface CaptionFontOption {
  id: string;
  label: string;
  lang: 'ar' | 'en';
  sample: string;
}

export const CAPTION_AR_FONTS: CaptionFontOption[] = [
  { id: 'Cairo', label: 'Cairo', lang: 'ar', sample: 'غزال' },
  { id: 'Tajawal', label: 'Tajawal', lang: 'ar', sample: 'غزال' },
  { id: 'Amiri', label: 'Amiri', lang: 'ar', sample: 'غزال' },
  { id: 'Reem Kufi', label: 'Reem Kufi', lang: 'ar', sample: 'غزال' },
  { id: 'Aref Ruqaa', label: 'Aref Ruqaa', lang: 'ar', sample: 'غزال' },
  { id: 'Lalezar', label: 'Lalezar', lang: 'ar', sample: 'غزال' },
  { id: 'Marhey', label: 'Marhey', lang: 'ar', sample: 'غزال' },
];

export const CAPTION_EN_FONTS: CaptionFontOption[] = [
  { id: 'Poppins', label: 'Poppins', lang: 'en', sample: 'Ghazal' },
  { id: 'Bebas Neue', label: 'Bebas Neue', lang: 'en', sample: 'GHAZAL' },
  { id: 'Playfair Display', label: 'Playfair Display', lang: 'en', sample: 'Ghazal' },
  { id: 'Pacifico', label: 'Pacifico', lang: 'en', sample: 'Ghazal' },
  { id: 'Anton', label: 'Anton', lang: 'en', sample: 'GHAZAL' },
  { id: 'Caveat', label: 'Caveat', lang: 'en', sample: 'Ghazal' },
];

export interface CaptionStyleConfig {
  fontFamily: string;
  sizeScale: number;       // 0.6 .. 1.8
  textColor: string;
  strokeColor: string;
  strokeWidth: number;     // 0 .. 12
  shadowBlur: number;      // 0 .. 24
  bgColor: string;
  bgOpacity: number;       // 0 .. 1
  positionY: number;       // 0.14 .. 0.88
  translateTo: TranslateTargetId;
  showBothLanguages: boolean;
}

export const DEFAULT_CAPTION_STYLE: CaptionStyleConfig = {
  fontFamily: 'Cairo',
  sizeScale: 1,
  textColor: '#ffffff',
  strokeColor: '#000000',
  strokeWidth: 7,
  shadowBlur: 10,
  bgColor: '#120d18',
  bgOpacity: 0.78,
  positionY: 0.78,
  translateTo: 'none',
  showBothLanguages: false,
};

export type VisualizerStyleId =
  | 'golden-rays'
  | 'fire-ring'
  | 'water-waves'
  | 'color-smoke'
  | 'rain-city'
  | 'galaxy-stars'
  | 'glass-bars'
  | 'neon-threads'
  | 'rose-petals'
  | 'particle-heart';

export type VisualizerBgPresetId =
  | 'custom-blur'
  | 'fire'
  | 'rain'
  | 'smoke'
  | 'stars'
  | 'sunset-sea';

export interface VisualizerConfig {
  enabled: boolean;
  style: VisualizerStyleId;
  bgPreset: VisualizerBgPresetId;
  /** 0 .. 1 background blur amount when using custom image */
  bgBlur: number;
  /** 0.2 .. 1.5 glow & cinematic light intensity */
  glowIntensity: number;
  /** 0 .. 1.5 depth sparks & embers intensity */
  sparksIntensity: number;
  color: string;
  color2: string;
  useGradient: boolean;
  /** 0.35 .. 1.6 */
  scale: number;
  /** Normalized center position 0..1 */
  x: number;
  /** Normalized center position 0..1 */
  y: number;
  /** 0.1 .. 1.0 */
  opacity: number;
  /** Zoom factor inside the center circle (1.0 .. 3.0) */
  coverScale: number;
  /** Horizontal pan inside the center circle (-1 .. 1) */
  coverOffsetX: number;
  /** Vertical pan inside the center circle (-1 .. 1) */
  coverOffsetY: number;
  /** Song & artist metadata displayed elegantly on the canvas */
  songTitle: string;
  artistName: string;
  showMeta: boolean;
  /** Cover art image inside center circle */
  coverUrl?: string;
  coverEl?: HTMLImageElement;
  coverFile?: Blob;
  /** Standalone or blended background image (also enables image+song mode without video) */
  bgUrl?: string;
  bgEl?: HTMLImageElement;
  bgFile?: Blob;
}

export const VISUALIZER_BG_PRESETS: Array<{ id: VisualizerBgPresetId; label: string }> = [
  { id: 'smoke', label: 'دخان مضيء' },
  { id: 'fire', label: 'نار وشرر' },
  { id: 'rain', label: 'مطر على زجاج' },
  { id: 'stars', label: 'نجوم وسديم' },
  { id: 'sunset-sea', label: 'بحر الغروب' },
  { id: 'custom-blur', label: 'صورتي ضبابية' },
];

export const VISUALIZER_STYLES: Array<{ id: VisualizerStyleId; label: string; hint: string }> = [
  { id: 'golden-rays', label: 'دائرة أشعة ذهبية', hint: 'حول صورتي' },
  { id: 'fire-ring', label: 'حلقة نار وشرر', hint: 'لهب واقعي' },
  { id: 'water-waves', label: 'موجات ماء', hint: 'تتموج مع الإيقاع' },
  { id: 'color-smoke', label: 'دخان ملون', hint: 'يتفاعل مع الصوت' },
  { id: 'rain-city', label: 'مطر على زجاج', hint: 'أضواء مدينة' },
  { id: 'galaxy-stars', label: 'مجرة ونجوم', hint: 'تنبض بالعمق' },
  { id: 'glass-bars', label: 'أعمدة زجاجية', hint: 'بانعكاس الأرض' },
  { id: 'neon-threads', label: 'خيوط نيون', hint: 'حرير مضيء' },
  { id: 'rose-petals', label: 'بتلات ورد', hint: 'تتطاير مع النغم' },
  { id: 'particle-heart', label: 'قلب جزيئات', hint: 'ضوء ثلاثي الأبعاد' },
];

export const VALID_VISUALIZER_STYLE_SET = new Set<VisualizerStyleId>(
  VISUALIZER_STYLES.map((s) => s.id)
);

export function normalizeVisualizerStyle(raw: string | undefined): VisualizerStyleId {
  if (raw && VALID_VISUALIZER_STYLE_SET.has(raw as VisualizerStyleId)) {
    return raw as VisualizerStyleId;
  }
  return 'golden-rays';
}

export const VISUALIZER_PALETTES: Array<{ label: string; color: string; color2: string }> = [
  { label: 'ذهبي غزال', color: '#e5bd73', color2: '#d86d84' },
  { label: 'غروب ناري', color: '#ff6b35', color2: '#ffd43b' },
  { label: 'نيون بحري', color: '#38d9a9', color2: '#4dabf7' },
  { label: 'وردي لؤلؤي', color: '#f3a6b8', color2: '#e8c47a' },
  { label: 'أبيض ماسي', color: '#ffffff', color2: '#c8dce0' },
  { label: 'ياقوتي', color: '#ff4d6d', color2: '#ffb703' },
];

export const DEFAULT_VISUALIZER_CONFIG: VisualizerConfig = {
  enabled: false,
  style: 'golden-rays',
  bgPreset: 'smoke',
  bgBlur: 0.65,
  glowIntensity: 1.0,
  sparksIntensity: 1.0,
  color: '#e5bd73',
  color2: '#d86d84',
  useGradient: true,
  scale: 1,
  x: 0.5,
  y: 0.45,
  opacity: 0.98,
  coverScale: 1,
  coverOffsetX: 0,
  coverOffsetY: 0,
  songTitle: '',
  artistName: 'غزال',
  showMeta: true,
};

export interface ColorAdjustments {
  /** 0.2 .. 2.0, default 1 */
  brightness: number;
  /** 0.2 .. 2.0, default 1 */
  contrast: number;
  /** 0.0 .. 2.5, default 1 */
  saturation: number;
}

export interface ClipCrop {
  /** Percentage 0 .. 0.35 trimmed from each side */
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export const DEFAULT_ADJUSTMENTS: ColorAdjustments = {
  brightness: 1,
  contrast: 1,
  saturation: 1,
};

export const DEFAULT_CROP: ClipCrop = {
  top: 0,
  bottom: 0,
  left: 0,
  right: 0,
};

export type OverlayLayerType = 'emoji' | 'image' | 'pip';

export interface OverlayLayer {
  id: string;
  type: OverlayLayerType;
  label: string;
  /** Timeline start (seconds) */
  s: number;
  /** Duration on timeline (seconds) */
  d: number;
  /** Normalized center position 0..1 */
  x: number;
  y: number;
  /** Size scale relative to canvas min dimension (0.1 .. 1.2) */
  scale: number;
  /** Opacity 0.1 .. 1.0 */
  opacity: number;
  /** For emoji/sticker */
  emoji?: string;
  /** For image overlay */
  imageUrl?: string;
  imageEl?: HTMLImageElement;
  imageFile?: Blob;
  /** For PiP video overlay */
  videoUrl?: string;
  videoEl?: HTMLVideoElement;
  videoFile?: Blob;
  volume?: number;
}

export interface ExtraAudioTrack {
  id: string;
  kind: 'detached' | 'voiceover';
  name: string;
  blob: Blob;
  url: string;
  audio: HTMLAudioElement;
  /** Timeline start time (seconds) */
  s: number;
  /** Duration (seconds) */
  duration: number;
  volume: number;
  fadeIn: number;
  fadeOut: number;
}

export interface AudioFadeConfig {
  videoFadeIn: number;
  videoFadeOut: number;
  musicFadeIn: number;
  musicFadeOut: number;
}

export const DEFAULT_AUDIO_FADES: AudioFadeConfig = {
  videoFadeIn: 0,
  videoFadeOut: 0,
  musicFadeIn: 0,
  musicFadeOut: 0,
};

export const STICKER_EMOJIS = [
  '🔥', '✨', '❤️', '😂', '😍', '👏', '⭐', '🎵',
  '🎬', '💯', '👇', '👉', '📌', '🎉', '🌙', '☀️',
  '💡', '⚡', '👑', '🚀',
];

export const SPEED_PRESETS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3];

export type CameraMotionType =
  | 'none'
  | 'zoom-in'
  | 'zoom-out'
  | 'punch-zoom'
  | 'shake'
  | 'pan-right'
  | 'pan-left'
  | 'pan-up'
  | 'pan-down'
  | 'beat-zoom';

export interface CameraMotionEffect {
  type: CameraMotionType;
  /** Start offset in seconds from clip start (0 .. clipDuration) */
  start: number;
  /** End offset in seconds from clip start (0 .. clipDuration) */
  end: number;
  /** Strength 0.1 .. 1.0 */
  intensity: number;
  /** Speed multiplier 0.25 .. 3.0 */
  speed: number;
}

export interface BeatAnalysis {
  duration: number;
  bpm: number;
  beats: number[];
  /** Filtered beat times spaced at least 0.6s apart so flashes are never harsh or rapid */
  gentleBeats: number[];
  /** Normalized RMS envelope sampled at hopSec */
  envelope: Float32Array;
  hopSec: number;
}

export interface SpeechEnvelope {
  values: Float32Array;
  hopSec: number;
  threshold: number;
}

export interface MusicEffectToggle {
  enabled: boolean;
  /** Strength 0.1 .. 1.0 */
  intensity: number;
}

export interface MusicEffectsConfig {
  enabled: boolean;
  /** Global timeline start (seconds) */
  start: number;
  /** Global timeline end (seconds), null means full timeline */
  end: number | null;
  autoDuck: boolean;
  beatZoom: MusicEffectToggle;
  flash: MusicEffectToggle;
  shake: MusicEffectToggle;
  colorShift: MusicEffectToggle;
  particles: MusicEffectToggle;
  visualizer: MusicEffectToggle;
}

export const CAMERA_MOTION_OPTIONS: Array<{ id: CameraMotionType; label: string }> = [
  { id: 'zoom-in', label: 'زوم إن تدريجي' },
  { id: 'zoom-out', label: 'زوم أوت تدريجي' },
  { id: 'punch-zoom', label: 'زوم سريع (Punch)' },
  { id: 'shake', label: 'اهتزاز الشاشة' },
  { id: 'pan-right', label: 'تحريك يمين' },
  { id: 'pan-left', label: 'تحريك يسار' },
  { id: 'pan-up', label: 'تحريك فوق' },
  { id: 'pan-down', label: 'تحريك تحت' },
  { id: 'beat-zoom', label: 'نبضة زوم مع الإيقاع' },
];

export const DEFAULT_MUSIC_FX_CONFIG: MusicEffectsConfig = {
  enabled: true,
  start: 0,
  end: null,
  autoDuck: false,
  beatZoom: { enabled: true, intensity: 0.45 },
  flash: { enabled: false, intensity: 0.35 },
  shake: { enabled: false, intensity: 0.3 },
  colorShift: { enabled: false, intensity: 0.35 },
  particles: { enabled: true, intensity: 0.6 },
  visualizer: { enabled: true, intensity: 0.7 },
};

export interface CaptionWord {
  id: string;
  w: string;
  s: number;
  e: number;
}

export interface SourceMedia {
  id: string;
  file: File;
  url: string;
  name: string;
  duration: number;
  width: number;
  height: number;
  thumbnail: string;
  video: HTMLVideoElement;
  words: CaptionWord[];
  translations?: CaptionTranslation[];
  speechEnvelope?: SpeechEnvelope;
}

export interface VideoClip {
  id: string;
  srcId: string;
  src: SourceMedia;
  a: number;
  b: number;
  speed: number;
  rotation: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
  crop: ClipCrop;
  adjustments: ColorAdjustments;
  muted: boolean;
  fx: FilterId;
  tr: TransitionId;
  motion: CameraMotionEffect | null;
  bgReplace?: BackgroundReplaceConfig | null;
}

export interface TextOverlay {
  id: string;
  text: string;
  s: number;
  d: number;
  y: number;
  color: string;
  sizeScale: number;
}

export interface MusicTrack {
  file: File;
  name: string;
  url: string;
  duration: number;
  audio: HTMLAudioElement;
  analysis: BeatAnalysis | null;
}

export interface EditorSnapshot {
  clips: Array<{
    id: string;
    srcId: string;
    a: number;
    b: number;
    speed: number;
    rotation: 0 | 90 | 180 | 270;
    flipH: boolean;
    flipV: boolean;
    crop: ClipCrop;
    adjustments: ColorAdjustments;
    muted: boolean;
    fx: FilterId;
    tr: TransitionId;
    motion: CameraMotionEffect | null;
  }>;
  texts: TextOverlay[];
  layers: Array<Omit<OverlayLayer, never>>;
  wordsBySrc: Record<string, CaptionWord[]>;
}

export interface CaptionGroup {
  srcId: string;
  words: CaptionWord[];
  start: number;
  end: number;
}

export const FILTER_OPTIONS: Array<{ id: FilterId; label: string }> = [
  { id: 'none', label: 'بدون مؤثر' },
  { id: 'grayscale(1)', label: 'أبيض وأسود' },
  { id: 'sepia(0.7)', label: 'سيبيا' },
  { id: 'saturate(1.55) contrast(1.12)', label: 'ألوان قوية' },
  { id: 'brightness(1.12) sepia(0.22)', label: 'دافي' },
  { id: 'hue-rotate(14deg) saturate(1.15) brightness(1.04)', label: 'بارد' },
  { id: 'blur(3px)', label: 'ضبابي' },
];

export const TRANSITION_OPTIONS: Array<{ id: TransitionId; label: string }> = [
  { id: 'none', label: 'بدون انتقال' },
  { id: 'fade', label: 'تلاشي' },
  { id: 'slide', label: 'انزلاق' },
  { id: 'zoom', label: 'زووم' },
];

export const CAPTION_ANIM_OPTIONS: Array<{ id: CaptionAnimId; label: string }> = [
  { id: 'hi', label: 'إضاءة الكلمة' },
  { id: 'pop', label: 'نطّة' },
  { id: 'one', label: 'كلمة كلمة' },
  { id: 'typewriter', label: 'آلة كاتبة' },
  { id: 'neon', label: 'نيون' },
  { id: 'karaoke', label: 'كاريوكي' },
  { id: 'box', label: 'شريط خلفي' },
  { id: 'none', label: 'بدون كابشن' },
];

export const ASPECT_OPTIONS: Array<{ id: AspectRatioId; label: string; shortLabel: string; width: number; height: number }> = [
  { id: '1080x1920', label: 'طولي 9:16 (ريلز وتيك توك)', shortLabel: '9:16', width: 1080, height: 1920 },
  { id: '1080x1350', label: 'عمودي 4:5 (بوست إنستجرام)', shortLabel: '4:5', width: 1080, height: 1350 },
  { id: '1920x1080', label: 'عرضي 16:9 (يوتيوب)', shortLabel: '16:9', width: 1920, height: 1080 },
  { id: '1080x1080', label: 'مربع 1:1 (إنستجرام)', shortLabel: '1:1', width: 1080, height: 1080 },
];

export const DIALECT_OPTIONS: Array<{ id: DialectId; label: string; hint: string }> = [
  { id: 'auto', label: 'اكتشاف تلقائي', hint: 'يعرف اللهجة أو اللغة لوحده' },
  { id: 'msa', label: 'فصحى', hint: 'العربية الفصحى' },
  { id: 'egyptian', label: 'مصري', hint: 'عايز، إزاي، كده، دلوقتي' },
  { id: 'palestinian', label: 'فلسطيني', hint: 'بدي، كيف، هيك، هلقيت' },
  { id: 'jordanian', label: 'أردني', hint: 'بدي، هسا، شو، وين' },
  { id: 'lebanese', label: 'لبناني', hint: 'هلأ، كتير، منيح، شو' },
  { id: 'syrian', label: 'سوري', hint: 'شلونك، هلق، مو، كتير' },
  { id: 'iraqi', label: 'عراقي', hint: 'أريد، شلونك، هسة، كلش' },
  { id: 'gulf', label: 'خليجي', hint: 'أبي، الحين، وايد، شنو' },
  { id: 'saudi', label: 'سعودي', hint: 'أبغى، الحين، وش، مرّة' },
  { id: 'yemeni', label: 'يمني', hint: 'أشتي، دحين، قوي' },
  { id: 'sudanese', label: 'سوداني', hint: 'داير، هسي، شديد، زول' },
  { id: 'libyan', label: 'ليبي', hint: 'نبي، توا، واجد، باهي' },
  { id: 'tunisian', label: 'تونسي', hint: 'نحب، برشا، باهي، موش' },
  { id: 'algerian', label: 'جزائري', hint: 'حبيت، درك، بزاف، ماشي' },
  { id: 'moroccan', label: 'مغربي', hint: 'بغيت، دابا، بزاف، مزيان' },
  { id: 'english', label: 'إنجليزي (English)', hint: 'Spoken English verbatim' },
];

export const DEFAULT_FILLERS = 'اه آه اها امم إمم ممم يعني إيه ايه طب خلاص بص';

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function clipMediaLength(clip: Pick<VideoClip, 'a' | 'b'>): number {
  return Math.max(0, clip.b - clip.a);
}

export function clipLength(clip: Pick<VideoClip, 'a' | 'b'> & { speed?: number }): number {
  const spd = clip.speed && clip.speed > 0 ? clip.speed : 1;
  return Math.max(0, (clip.b - clip.a) / spd);
}

export function totalTimelineDuration(clips: VideoClip[]): number {
  return clips.reduce((sum, clip) => sum + clipLength(clip), 0);
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function buildCaptionGroups(srcId: string, words: CaptionWord[]): CaptionGroup[] {
  const groups: CaptionGroup[] = [];
  for (const w of words) {
    const last = groups[groups.length - 1];
    if (last && last.words.length < 4 && w.s - last.words[last.words.length - 1].e < 0.8) {
      last.words.push(w);
      last.end = w.e;
    } else {
      groups.push({
        srcId,
        words: [w],
        start: w.s,
        end: w.e,
      });
    }
  }
  return groups;
}
