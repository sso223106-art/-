import type {
  AspectRatioId,
  CameraMotionType,
  CaptionAnimId,
  DialectId,
  FilterId,
  TransitionId,
  VisualizerStyleId,
} from './editor';

export type AutoMontageStyleId = 'sad-song' | 'hype' | 'romantic' | 'social-talk' | 'custom';

export interface AutoMontageStyleOption {
  id: AutoMontageStyleId;
  label: string;
  desc: string;
}

export const AUTO_MONTAGE_STYLES: AutoMontageStyleOption[] = [
  { id: 'sad-song', label: 'أغنية حزينة', desc: 'إيقاع هادئ، ألوان دافئة، تلاشي ناعم وموجات شفافة' },
  { id: 'hype', label: 'حماسي', desc: 'قص سريع على الإيقاع، زوم قوي وألوان جريئة' },
  { id: 'romantic', label: 'رومانسي', desc: 'انتقالات ناعمة، إضاءة حالمة وقلب/حلقات نابضة' },
  { id: 'social-talk', label: 'كلام للسوشيال', desc: 'حذف الصمت والزوائد، كابشن متفاعل وخفض الموسيقى' },
];

export interface AutoMontageMediaItem {
  id: string;
  kind: 'video' | 'image';
  name: string;
  duration: number;
  width: number;
  height: number;
  /** Optional small JPEG base64 thumbnail (no data: prefix) for Gemini visual understanding */
  thumbBase64?: string;
}

export interface AutoMontageClipDecision {
  mediaIndex: number;
  startSec: number;
  endSec: number;
  speed: number;
  reason: string;
}

export interface AutoMontagePlan {
  contentKind: 'song' | 'speech' | 'mixed';
  summaryArabic: string;
  stepsArabic: string[];
  openingTitle: string;
  artistName: string;
  showCaptions: boolean;
  captionAnim: CaptionAnimId;
  removeSilence: boolean;
  removeFillers: boolean;
  cutToBeats: boolean;
  aspect: AspectRatioId;
  filter: FilterId;
  transition: TransitionId;
  cameraMotion: CameraMotionType;
  motionIntensity: number;
  motionSpeed: number;
  musicFxEnabled: boolean;
  beatZoom: boolean;
  flash: boolean;
  shake: boolean;
  colorShift: boolean;
  particles: boolean;
  autoDuck: boolean;
  videoVolume: number;
  musicVolume: number;
  visualizer: {
    enabled: boolean;
    style: VisualizerStyleId;
    color: string;
    color2: string;
    useGradient: boolean;
    scale: number;
    y: number;
    opacity: number;
  };
  clipOrder: AutoMontageClipDecision[];
}

export interface AutoMontageResultSummary {
  plan: AutoMontagePlan;
  executedSteps: string[];
  dialectUsed: DialectId;
  createdAt: number;
}
