import type {
  AspectRatioId,
  AudioFadeConfig,
  CameraMotionEffect,
  CaptionAnimId,
  CaptionStyleConfig,
  CaptionTranslation,
  CaptionWord,
  ClipCrop,
  ColorAdjustments,
  FilterId,
  FitMode,
  MusicEffectsConfig,
  TextOverlay,
  TransitionId,
  VisualizerBgPresetId,
  VisualizerStyleId,
} from '../types/editor';

export interface StoredSource {
  id: string;
  name: string;
  duration: number;
  width: number;
  height: number;
  thumbnail: string;
  file: Blob;
  words: CaptionWord[];
  translations?: CaptionTranslation[];
}

export interface StoredClip {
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
}

export interface StoredLayer {
  id: string;
  type: 'emoji' | 'image' | 'pip';
  label: string;
  s: number;
  d: number;
  x: number;
  y: number;
  scale: number;
  opacity: number;
  emoji?: string;
  imageFile?: Blob;
  videoFile?: Blob;
  volume?: number;
}

export interface StoredExtraAudio {
  id: string;
  kind: 'detached' | 'voiceover';
  name: string;
  blob: Blob;
  s: number;
  duration: number;
  volume: number;
  fadeIn: number;
  fadeOut: number;
}

export interface StoredVisualizer {
  enabled: boolean;
  style: VisualizerStyleId;
  bgPreset?: VisualizerBgPresetId;
  bgBlur?: number;
  glowIntensity?: number;
  sparksIntensity?: number;
  color: string;
  color2: string;
  useGradient: boolean;
  scale: number;
  x: number;
  y: number;
  opacity: number;
  coverScale?: number;
  coverOffsetX?: number;
  coverOffsetY?: number;
  songTitle: string;
  artistName: string;
  showMeta: boolean;
  coverFile?: Blob;
  bgFile?: Blob;
}

export interface StoredProject {
  id: string;
  name: string;
  savedAt: number;
  aspect: AspectRatioId;
  fitMode: FitMode;
  videoVolume: number;
  musicVolume: number;
  audioFades: AudioFadeConfig;
  captionAnim: CaptionAnimId;
  captionColor: string;
  captionStyle?: CaptionStyleConfig;
  musicFx: MusicEffectsConfig;
  visualizer?: StoredVisualizer;
  sources: StoredSource[];
  clips: StoredClip[];
  texts: TextOverlay[];
  layers: StoredLayer[];
  extraAudio: StoredExtraAudio[];
  music?: {
    name: string;
    file: Blob;
    duration: number;
  } | null;
}

export interface SavedProjectSummary {
  id: string;
  name: string;
  savedAt: number;
  clipCount: number;
}

const DB_NAME = 'ghazal_montage_db';
const DB_VERSION = 1;
const STORE_NAME = 'projects';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('المتصفح الحالي لا يدعم الحفظ المحلي IndexedDB.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('تعذر فتح قاعدة الحفظ المحلي.'));
  });
}

export async function saveProjectToDB(project: StoredProject): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(project);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('فشل حفظ المشروع محلياً.'));
    };
  });
}

export async function listProjectsFromDB(): Promise<SavedProjectSummary[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      db.close();
      const items = (req.result as StoredProject[]) || [];
      items.sort((a, b) => b.savedAt - a.savedAt);
      resolve(
        items.map((p) => ({
          id: p.id,
          name: p.name,
          savedAt: p.savedAt,
          clipCount: p.clips.length,
        }))
      );
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('تعذرت قراءة المشاريع المحفوظة.'));
    };
  });
}

export async function loadProjectFromDB(id: string): Promise<StoredProject | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as StoredProject) || null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('تعذر تحميل المشروع.'));
    };
  });
}

export async function deleteProjectFromDB(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('تعذر حذف المشروع.'));
    };
  });
}
