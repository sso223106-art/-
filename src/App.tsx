import React from 'react';
import { Loader2 } from 'lucide-react';
import { Header } from './components/Header';
import { PreviewPlayer } from './components/PreviewPlayer';
import { Timeline } from './components/Timeline';
import { InspectorPanel } from './components/InspectorPanel';
import { ExportModal, type ExportResult } from './components/ExportModal';
import { ProjectsModal } from './components/ProjectsModal';
import { OfflineBanner } from './components/OfflineBanner';
import { AutoMontageModal } from './components/AutoMontageModal';
import { HomeScreen } from './components/HomeScreen';
import { StepIndicator } from './components/StepIndicator';
import { SimpleToolGrid, type SimpleToolId } from './components/SimpleToolGrid';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type {
  AutoMontageMediaItem,
  AutoMontagePlan,
  AutoMontageResultSummary,
  AutoMontageStyleId,
} from './types/autoMontage';
import {
  ASPECT_OPTIONS,
  clipLength,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_AUDIO_FADES,
  DEFAULT_BG_REPLACE,
  DEFAULT_CAPTION_STYLE,
  DEFAULT_CROP,
  DEFAULT_FILLERS,
  DEFAULT_MUSIC_FX_CONFIG,
  DEFAULT_VISUALIZER_CONFIG,
  makeId,
  normalizeVisualizerStyle,
  totalTimelineDuration,
  type AspectRatioId,
  type AudioFadeConfig,
  type BackgroundReplaceConfig,
  type CameraMotionEffect,
  type CaptionAnimId,
  type CaptionStyleConfig,
  type CaptionTranslation,
  type CaptionWord,
  type ClipCrop,
  type ColorAdjustments,
  type DialectId,
  type EditorSnapshot,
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
  type VideoClip,
  type VisualizerConfig,
} from './types/editor';
import {
  chunkPcmSamples,
  decodeToMono16k,
  detectSilenceRanges,
  encodeWavBase64,
  encodeWavBlob,
  normalizeArabicWord,
} from './utils/audio';
import { analyzeAudioBeats, buildSpeechEnvelope } from './utils/beatAnalyzer';
import { renderEditorFrame } from './utils/canvasRenderer';
import {
  deleteProjectFromDB,
  listProjectsFromDB,
  loadProjectFromDB,
  saveProjectToDB,
  type SavedProjectSummary,
  type StoredExtraAudio,
  type StoredLayer,
  type StoredProject,
  type StoredSource,
  type StoredVisualizer,
} from './utils/projectStorage';
import { captureVideoThumbnail } from './utils/thumbnail';

interface LocateResult {
  index: number;
  clip: VideoClip;
  start: number;
  localTime: number;
}

function locateAtTime(clips: VideoClip[], time: number): LocateResult | null {
  if (!clips.length) return null;
  let acc = 0;
  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const len = clipLength(clip);
    const spd = clip.speed && clip.speed > 0 ? clip.speed : 1;
    if (time < acc + len || i === clips.length - 1) {
      const timelineOffset = Math.max(0, Math.min(len, time - acc));
      return {
        index: i,
        clip,
        start: acc,
        localTime: Math.min(clip.b, clip.a + timelineOffset * spd),
      };
    }
    acc += len;
  }
  return null;
}

function cutRangesFromClips(clips: VideoClip[], srcId: string, ranges: Array<[number, number]>): VideoClip[] {
  if (!ranges.length) return clips;
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const next: VideoClip[] = [];

  for (const clip of clips) {
    if (clip.srcId !== srcId) {
      next.push(clip);
      continue;
    }
    let cursor = clip.a;
    for (const [rs, re] of sorted) {
      if (re <= cursor || rs >= clip.b) continue;
      if (rs - cursor > 0.14) {
        next.push({
          ...clip,
          id: makeId('clip'),
          a: cursor,
          b: rs,
        });
      }
      cursor = Math.max(cursor, re);
    }
    if (clip.b - cursor > 0.14) {
      next.push({
        ...clip,
        id: makeId('clip'),
        a: cursor,
      });
    }
  }
  return next;
}

function pickSupportedRecorderMime(): string {
  const candidates = [
    'video/mp4;codecs=avc1.640028,mp4a.40.2',
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  if (typeof MediaRecorder === 'undefined') return '';
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
}

function computeFadeMultiplier(t: number, total: number, fadeIn: number, fadeOut: number): number {
  let mult = 1;
  if (fadeIn > 0 && t < fadeIn) {
    mult = Math.min(mult, Math.max(0, t / fadeIn));
  }
  if (fadeOut > 0 && total > 0 && t > total - fadeOut) {
    mult = Math.min(mult, Math.max(0, (total - t) / fadeOut));
  }
  return mult;
}

function buildClipDefaults(src: SourceMedia): VideoClip {
  return {
    id: makeId('clip'),
    srcId: src.id,
    src,
    a: 0,
    b: src.duration || 0.1,
    speed: 1,
    rotation: 0,
    flipH: false,
    flipV: false,
    crop: { ...DEFAULT_CROP },
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    muted: false,
    fx: 'none',
    tr: 'none',
    motion: null,
  };
}

const SIMPLE_TOOL_META: Partial<
  Record<
    SimpleToolId,
    {
      title: string;
      defaultTab: InspectorTabId;
      subTabs?: Array<{ id: InspectorTabId; label: string }>;
    }
  >
> = {
  speed: {
    title: 'السرعة والتعديل',
    defaultTab: 'transform',
    subTabs: [{ id: 'transform', label: 'السرعة والتدوير والاقتصاص' }],
  },
  music: {
    title: 'الأغنية والإيقاع',
    defaultTab: 'musicFx',
    subTabs: [
      { id: 'musicFx', label: 'مؤثرات الإيقاع' },
      { id: 'audio', label: 'الصوت والأغنية' },
    ],
  },
  audio: {
    title: 'الصوت والتسجيل',
    defaultTab: 'audio',
    subTabs: [{ id: 'audio', label: 'مستوى الصوت والمايك' }],
  },
  silence: {
    title: 'حذف الصمت والزوائد',
    defaultTab: 'ai',
    subTabs: [{ id: 'ai', label: 'حذف الصمت والكلمات الزائدة' }],
  },
  text: {
    title: 'نص وصور وإيموجي',
    defaultTab: 'text',
    subTabs: [
      { id: 'text', label: 'نص' },
      { id: 'layers', label: 'صور وإيموجي' },
    ],
  },
  captions: {
    title: 'الكابشن والترجمة',
    defaultTab: 'captions',
    subTabs: [{ id: 'captions', label: 'الكابشن والترجمة والخطوط' }],
  },
  filters: {
    title: 'الفلاتر والألوان',
    defaultTab: 'fx',
    subTabs: [
      { id: 'fx', label: 'فلاتر' },
      { id: 'transform', label: 'إضاءة وألوان' },
    ],
  },
  transitions: {
    title: 'الانتقالات',
    defaultTab: 'fx',
    subTabs: [{ id: 'fx', label: 'الانتقالات بين المقاطع' }],
  },
  motion: {
    title: 'حركة الكاميرا',
    defaultTab: 'camera',
    subTabs: [{ id: 'camera', label: 'زوم واهتزاز' }],
  },
  visualizer: {
    title: 'مؤثرات الصوت المرئية',
    defaultTab: 'visualizer',
    subTabs: [{ id: 'visualizer', label: 'أشعة وخلفيات' }],
  },
  circlePhoto: {
    title: 'صورة الدائرة',
    defaultTab: 'visualizer',
    subTabs: [{ id: 'visualizer', label: 'صورة الدائرة' }],
  },
  bgReplace: {
    title: 'تغيير الخلفية',
    defaultTab: 'bgReplace',
    subTabs: [{ id: 'bgReplace', label: 'بدون كروما' }],
  },
};

function tabToSimpleTool(tab: InspectorTabId): SimpleToolId {
  switch (tab) {
    case 'transform':
      return 'speed';
    case 'audio':
      return 'audio';
    case 'musicFx':
      return 'music';
    case 'ai':
      return 'silence';
    case 'text':
    case 'layers':
      return 'text';
    case 'captions':
      return 'captions';
    case 'fx':
      return 'filters';
    case 'camera':
      return 'motion';
    case 'visualizer':
      return 'visualizer';
    case 'bgReplace':
      return 'bgReplace';
  }
}

export default function App() {
  const [clips, setClips] = React.useState<VideoClip[]>([]);
  const [texts, setTexts] = React.useState<TextOverlay[]>([]);
  const [layers, setLayers] = React.useState<OverlayLayer[]>([]);
  const [extraAudio, setExtraAudio] = React.useState<ExtraAudioTrack[]>([]);
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const [currentTime, setCurrentTime] = React.useState(0);
  const [playing, setPlaying] = React.useState(false);
  const [historyLen, setHistoryLen] = React.useState(0);
  const [redoLen, setRedoLen] = React.useState(0);

  const [music, setMusic] = React.useState<MusicTrack | null>(null);
  const [musicFx, setMusicFx] = React.useState<MusicEffectsConfig>(DEFAULT_MUSIC_FX_CONFIG);
  const [analyzingBeats, setAnalyzingBeats] = React.useState(false);
  const [videoVolume, setVideoVolume] = React.useState(1);
  const [musicVolume, setMusicVolume] = React.useState(0.45);
  const [audioFades, setAudioFades] = React.useState<AudioFadeConfig>(DEFAULT_AUDIO_FADES);

  const [screen, setScreen] = React.useState<'home' | 'editor'>('home');
  const [activeTool, setActiveTool] = React.useState<SimpleToolId | null>(null);
  const [showTimelineMobile, setShowTimelineMobile] = React.useState(false);
  const [aspect, setAspect] = React.useState<AspectRatioId>('1080x1920');
  const [fitMode, setFitMode] = React.useState<FitMode>('contain');
  const [activeTab, setActiveTab] = React.useState<InspectorTabId>('captions');

  const [silenceThreshold, setSilenceThreshold] = React.useState(0.025);
  const [dialect, setDialect] = React.useState<DialectId>('egyptian');
  const [fillerList, setFillerList] = React.useState(DEFAULT_FILLERS);
  const [captionAnim, setCaptionAnim] = React.useState<CaptionAnimId>('hi');
  const [captionColor, setCaptionColor] = React.useState('#ffbf47');
  const [captionStyle, setCaptionStyle] = React.useState<CaptionStyleConfig>(DEFAULT_CAPTION_STYLE);
  const [compareBgOriginal, setCompareBgOriginal] = React.useState(false);

  const [isRecordingVoice, setIsRecordingVoice] = React.useState(false);
  const [voiceRecordSec, setVoiceRecordSec] = React.useState(0);

  const [busyMessage, setBusyMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string>('ابدئي بإضافة مقاطع الفيديو.');
  const [statusKind, setStatusKind] = React.useState<'info' | 'error' | 'success'>('info');

  const [exportOpen, setExportOpen] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);
  const [exportProgress, setExportProgress] = React.useState(0);
  const [exportResult, setExportResult] = React.useState<ExportResult | null>(null);
  const [exportError, setExportError] = React.useState<string | null>(null);

  const [projectsOpen, setProjectsOpen] = React.useState(false);
  const [savedProjects, setSavedProjects] = React.useState<SavedProjectSummary[]>([]);
  const [savingProject, setSavingProject] = React.useState(false);
  const [loadingProjectId, setLoadingProjectId] = React.useState<string | null>(null);

  const [visualizer, setVisualizer] = React.useState<VisualizerConfig>(DEFAULT_VISUALIZER_CONFIG);
  const [visualizerDragMode, setVisualizerDragMode] = React.useState(false);
  const [visualizerCoverDragMode, setVisualizerCoverDragMode] = React.useState(false);

  const [autoModalOpen, setAutoModalOpen] = React.useState(false);
  const [autoRunning, setAutoRunning] = React.useState(false);
  const [autoProgress, setAutoProgress] = React.useState('');
  const [autoError, setAutoError] = React.useState<string | null>(null);
  const [autoSummary, setAutoSummary] = React.useState<AutoMontageResultSummary | null>(null);
  const [autoImages, setAutoImages] = React.useState<
    Array<{
      id: string;
      name: string;
      file: File;
      url: string;
      el: HTMLImageElement;
      width: number;
      height: number;
    }>
  >([]);
  const autoRollbackRef = React.useRef<{
    editor: EditorSnapshot;
    aspect: AspectRatioId;
    captionAnim: CaptionAnimId;
    videoVolume: number;
    musicVolume: number;
    audioFades: AudioFadeConfig;
    musicFx: MusicEffectsConfig;
    visualizer: VisualizerConfig;
  } | null>(null);

  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const videoInputRef = React.useRef<HTMLInputElement | null>(null);
  const audioInputRef = React.useRef<HTMLInputElement | null>(null);
  const imageLayerInputRef = React.useRef<HTMLInputElement | null>(null);
  const pipLayerInputRef = React.useRef<HTMLInputElement | null>(null);
  const vizCoverInputRef = React.useRef<HTMLInputElement | null>(null);
  const vizBgInputRef = React.useRef<HTMLInputElement | null>(null);
  const bgReplaceImageInputRef = React.useRef<HTMLInputElement | null>(null);
  const bgReplaceVideoInputRef = React.useRef<HTMLInputElement | null>(null);

  // Runtime refs for smooth animation & Web Audio
  const sourcesRef = React.useRef<Map<string, SourceMedia>>(new Map());
  const clipsRef = React.useRef<VideoClip[]>([]);
  const textsRef = React.useRef<TextOverlay[]>([]);
  const layersRef = React.useRef<OverlayLayer[]>([]);
  const extraAudioRef = React.useRef<ExtraAudioTrack[]>([]);
  const playingRef = React.useRef(false);
  const timeRef = React.useRef(0);
  const activeEntryRef = React.useRef<LocateResult | null>(null);
  const musicRef = React.useRef<MusicTrack | null>(null);
  const musicFxRef = React.useRef<MusicEffectsConfig>(musicFx);
  const visualizerRef = React.useRef<VisualizerConfig>(visualizer);
  const videoVolumeRef = React.useRef(videoVolume);
  const musicVolumeRef = React.useRef(musicVolume);
  const audioFadesRef = React.useRef<AudioFadeConfig>(audioFades);
  const historyRef = React.useRef<EditorSnapshot[]>([]);
  const redoRef = React.useRef<EditorSnapshot[]>([]);

  const aspectRef = React.useRef<AspectRatioId>(aspect);
  const fitModeRef = React.useRef<FitMode>(fitMode);
  const captionAnimRef = React.useRef<CaptionAnimId>(captionAnim);
  const captionColorRef = React.useRef<string>(captionColor);
  const captionStyleRef = React.useRef<CaptionStyleConfig>(captionStyle);
  const compareBgOriginalRef = React.useRef<boolean>(compareBgOriginal);
  const exportingRef = React.useRef(false);
  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const exportCancelledRef = React.useRef(false);
  const exportChunksRef = React.useRef<Blob[]>([]);

  const voiceRecorderRef = React.useRef<MediaRecorder | null>(null);
  const voiceChunksRef = React.useRef<Blob[]>([]);
  const voiceStartTimelineRef = React.useRef(0);
  const voiceTimerRef = React.useRef<number | null>(null);

  const audioCtxRef = React.useRef<AudioContext | null>(null);
  const destStreamRef = React.useRef<MediaStreamAudioDestinationNode | null>(null);
  const videoGainRef = React.useRef<GainNode | null>(null);
  const musicGainRef = React.useRef<GainNode | null>(null);
  const musicAnalyserRef = React.useRef<AnalyserNode | null>(null);
  const musicSpectrumRef = React.useRef<Uint8Array<ArrayBuffer> | null>(null);
  const extraGainsRef = React.useRef<Map<string, GainNode>>(new Map());
  const connectedMediaRef = React.useRef<WeakSet<HTMLMediaElement>>(new WeakSet());

  // Sync refs
  clipsRef.current = clips;
  textsRef.current = texts;
  layersRef.current = layers;
  extraAudioRef.current = extraAudio;
  playingRef.current = playing;
  musicRef.current = music;
  musicFxRef.current = musicFx;
  visualizerRef.current = visualizer;
  videoVolumeRef.current = videoVolume;
  musicVolumeRef.current = musicVolume;
  audioFadesRef.current = audioFades;
  aspectRef.current = aspect;
  fitModeRef.current = fitMode;
  captionAnimRef.current = captionAnim;
  captionColorRef.current = captionColor;
  captionStyleRef.current = captionStyle;
  compareBgOriginalRef.current = compareBgOriginal;
  exportingRef.current = exporting;

  const clipDurationTotal = React.useMemo(() => totalTimelineDuration(clips), [clips]);
  const hasStandaloneViz = clips.length === 0 && visualizer.enabled;
  const totalDuration = clipDurationTotal > 0 ? clipDurationTotal : visualizer.enabled && music ? music.duration : 0;
  const canPlayAny = clips.length > 0 || (visualizer.enabled && Boolean(music));
  const selectedClip = clips[selectedIndex] ?? null;

  const uniqueSources = React.useMemo(() => {
    const map = new Map<string, SourceMedia>();
    for (const c of clips) {
      if (!map.has(c.srcId)) map.set(c.srcId, c.src);
    }
    return [...map.values()];
  }, [clips]);

  const totalWordCount = React.useMemo(
    () => uniqueSources.reduce((sum, src) => sum + src.words.length, 0),
    [uniqueSources]
  );

  const notify = React.useCallback((message: string, kind: 'info' | 'error' | 'success' = 'info') => {
    setStatusMessage(message);
    setStatusKind(kind);
  }, []);

  const ensureAudioGraph = React.useCallback(() => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const dest = ctx.createMediaStreamDestination();
      const vGain = ctx.createGain();
      const mGain = ctx.createGain();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;
      vGain.gain.value = videoVolumeRef.current;
      mGain.gain.value = musicVolumeRef.current;
      vGain.connect(ctx.destination);
      vGain.connect(dest);
      analyser.connect(mGain);
      mGain.connect(ctx.destination);
      mGain.connect(dest);
      audioCtxRef.current = ctx;
      destStreamRef.current = dest;
      videoGainRef.current = vGain;
      musicGainRef.current = mGain;
      musicAnalyserRef.current = analyser;
      musicSpectrumRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return {
      ctx: audioCtxRef.current,
      dest: destStreamRef.current!,
      vGain: videoGainRef.current!,
      mGain: musicGainRef.current!,
      analyser: musicAnalyserRef.current!,
    };
  }, []);

  const connectMediaElement = React.useCallback(
    (el: HTMLMediaElement, target: 'video' | 'music' | { extraId: string }) => {
      const { ctx, vGain, analyser, dest } = ensureAudioGraph();
      if (connectedMediaRef.current.has(el)) return;
      try {
        const node = ctx.createMediaElementSource(el);
        if (target === 'video') {
          node.connect(vGain);
        } else if (target === 'music') {
          node.connect(analyser);
        } else {
          const g = ctx.createGain();
          g.gain.value = 1;
          node.connect(g);
          g.connect(ctx.destination);
          g.connect(dest);
          extraGainsRef.current.set(target.extraId, g);
        }
        connectedMediaRef.current.add(el);
      } catch {
        // Ignore duplicate attach
      }
    },
    [ensureAudioGraph]
  );

  const captureSnapshot = React.useCallback((): EditorSnapshot => {
    const wordsBySrc: Record<string, CaptionWord[]> = {};
    sourcesRef.current.forEach((src, id) => {
      wordsBySrc[id] = src.words.map((w) => ({ ...w }));
    });
    return {
      clips: clipsRef.current.map((c) => ({
        id: c.id,
        srcId: c.srcId,
        a: c.a,
        b: c.b,
        speed: c.speed,
        rotation: c.rotation,
        flipH: c.flipH,
        flipV: c.flipV,
        crop: { ...c.crop },
        adjustments: { ...c.adjustments },
        muted: c.muted,
        fx: c.fx,
        tr: c.tr,
        motion: c.motion ? { ...c.motion } : null,
      })),
      texts: textsRef.current.map((t) => ({ ...t })),
      layers: layersRef.current.map((l) => ({ ...l })),
      wordsBySrc,
    };
  }, []);

  const saveSnapshot = React.useCallback(() => {
    historyRef.current.push(captureSnapshot());
    if (historyRef.current.length > 40) {
      historyRef.current.shift();
    }
    redoRef.current = [];
    setHistoryLen(historyRef.current.length);
    setRedoLen(0);
  }, [captureSnapshot]);

  const applySnapshot = React.useCallback((snap: EditorSnapshot) => {
    Object.entries(snap.wordsBySrc).forEach(([srcId, words]) => {
      const src = sourcesRef.current.get(srcId);
      if (src) src.words = words.map((w) => ({ ...w }));
    });
    const restoredClips: VideoClip[] = [];
    for (const c of snap.clips) {
      const src = sourcesRef.current.get(c.srcId);
      if (!src) continue;
      restoredClips.push({
        ...c,
        crop: { ...c.crop },
        adjustments: { ...c.adjustments },
        motion: c.motion ? { ...c.motion } : null,
        src,
      });
    }
    setClips(restoredClips);
    clipsRef.current = restoredClips;
    setTexts(snap.texts.map((t) => ({ ...t })));
    setLayers(snap.layers.map((l) => ({ ...l })));
    setSelectedIndex(0);
  }, []);

  const syncActiveVideo = React.useCallback((nextTime?: number) => {
    const t = nextTime ?? timeRef.current;
    const list = clipsRef.current;
    if (!list.length) {
      if (activeEntryRef.current) {
        activeEntryRef.current.clip.src.video.pause();
        activeEntryRef.current = null;
      }
      return;
    }

    const entry = locateAtTime(list, t);
    if (!entry) return;

    const prev = activeEntryRef.current;
    const video = entry.clip.src.video;
    const spd = entry.clip.speed && entry.clip.speed > 0 ? entry.clip.speed : 1;

    video.muted = Boolean(entry.clip.muted);
    if (Math.abs(video.playbackRate - spd) > 0.01) {
      try {
        video.playbackRate = spd;
        if ('preservesPitch' in video) {
          (video as HTMLVideoElement & { preservesPitch: boolean }).preservesPitch = true;
        }
      } catch {
        // Ignore unsupported playbackRate
      }
    }

    if (!prev || prev.clip.id !== entry.clip.id) {
      if (prev && prev.clip.src.video !== video) {
        prev.clip.src.video.pause();
      }
      activeEntryRef.current = entry;
      if (Math.abs(video.currentTime - entry.localTime) > 0.04) {
        try {
          video.currentTime = entry.localTime;
        } catch {
          // Ignore seek before ready
        }
      }
    }

    if (playingRef.current) {
      if (video.paused && !video.seeking) {
        video.play().catch(() => {});
      }
    } else if (!video.paused) {
      video.pause();
    }
  }, []);

  const syncSecondaryMedia = React.useCallback((t: number, isPlaying: boolean) => {
    // Sync PiP videos
    for (const layer of layersRef.current) {
      if (layer.type !== 'pip' || !layer.videoEl) continue;
      const pv = layer.videoEl;
      const inRange = t >= layer.s && t < layer.s + layer.d;
      if (inRange) {
        const local = Math.max(0, t - layer.s);
        const dur = pv.duration || 0;
        const target = dur > 0 ? local % dur : local;
        if (Math.abs(pv.currentTime - target) > 0.28 || !isPlaying) {
          try {
            pv.currentTime = target;
          } catch {
            // Ignore
          }
        }
        if (isPlaying && pv.paused) pv.play().catch(() => {});
        if (!isPlaying && !pv.paused) pv.pause();
      } else if (!pv.paused) {
        pv.pause();
      }
    }

    // Sync background-replacement video loops for active clip
    const activeClip = activeEntryRef.current?.clip ?? null;
    const seenBgVids = new Set<HTMLVideoElement>();
    if (activeClip?.bgReplace?.mode === 'video' && activeClip.bgReplace.videoEl) {
      const bv = activeClip.bgReplace.videoEl;
      seenBgVids.add(bv);
      if (isPlaying && bv.paused) bv.play().catch(() => {});
      if (!isPlaying && !bv.paused) bv.pause();
    }
    for (const c of clipsRef.current) {
      const bv = c.bgReplace?.videoEl;
      if (bv && !seenBgVids.has(bv) && !bv.paused) {
        bv.pause();
      }
    }

    // Sync Extra Audio tracks (detached & voiceover) + per-track volume/fade
    const ctx = audioCtxRef.current;
    for (const trk of extraAudioRef.current) {
      const ae = trk.audio;
      const inRange = t >= trk.s && t < trk.s + trk.duration;
      const gainNode = extraGainsRef.current.get(trk.id);

      if (inRange) {
        const local = Math.max(0, t - trk.s);
        if (Math.abs(ae.currentTime - local) > 0.28 || !isPlaying) {
          try {
            ae.currentTime = local;
          } catch {
            // Ignore
          }
        }
        if (gainNode && ctx) {
          const fade = computeFadeMultiplier(local, trk.duration, trk.fadeIn, trk.fadeOut);
          gainNode.gain.setTargetAtTime(trk.volume * fade, ctx.currentTime, 0.04);
        }
        if (isPlaying && ae.paused) ae.play().catch(() => {});
        if (!isPlaying && !ae.paused) ae.pause();
      } else {
        if (!ae.paused) ae.pause();
        if (gainNode && ctx) gainNode.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
      }
    }
  }, []);

  const seekTo = React.useCallback(
    (time: number) => {
      const clipTotal = totalTimelineDuration(clipsRef.current);
      const total = clipTotal > 0 ? clipTotal : visualizerRef.current.enabled && musicRef.current ? musicRef.current.duration : 0;
      const clamped = Math.max(0, Math.min(total, time));
      timeRef.current = clamped;
      setCurrentTime(clamped);
      activeEntryRef.current = null;
      if (clipsRef.current.length > 0) {
        syncActiveVideo(clamped);
      }
      syncSecondaryMedia(clamped, false);
      const musicTrack = musicRef.current;
      if (musicTrack && musicTrack.duration > 0) {
        try {
          musicTrack.audio.currentTime = clamped % musicTrack.duration;
        } catch {
          // Ignore
        }
      }
    },
    [syncActiveVideo, syncSecondaryMedia]
  );

  const setPlayState = React.useCallback(
    (on: boolean) => {
      const isStandaloneMusic = !clipsRef.current.length && visualizerRef.current.enabled && Boolean(musicRef.current);
      if (on && !clipsRef.current.length && !isStandaloneMusic) return;
      ensureAudioGraph();
      const clipTotal = totalTimelineDuration(clipsRef.current);
      const total = clipTotal > 0 ? clipTotal : musicRef.current?.duration || 0;
      if (on && timeRef.current >= total - 0.05) {
        timeRef.current = 0;
        setCurrentTime(0);
      }
      playingRef.current = on;
      setPlaying(on);
      activeEntryRef.current = null;
      if (clipsRef.current.length > 0) {
        syncActiveVideo(timeRef.current);
      }
      syncSecondaryMedia(timeRef.current, on);

      const musicTrack = musicRef.current;
      if (musicTrack) {
        if (on) {
          musicTrack.audio.loop = !isStandaloneMusic;
          if (musicTrack.duration > 0) {
            try {
              musicTrack.audio.currentTime = isStandaloneMusic
                ? Math.min(musicTrack.duration - 0.02, timeRef.current)
                : timeRef.current % musicTrack.duration;
            } catch {
              // Ignore
            }
          }
          musicTrack.audio.play().catch(() => {});
        } else {
          musicTrack.audio.pause();
        }
      }
    },
    [ensureAudioGraph, syncActiveVideo, syncSecondaryMedia]
  );

  // Main render & audio automation loop
  React.useEffect(() => {
    let rafId = 0;
    let lastUiUpdate = 0;

    const frame = (now: number) => {
      const list = clipsRef.current;
      const clipTotal = totalTimelineDuration(list);
      const isStandaloneViz = list.length === 0 && visualizerRef.current.enabled;
      const total = clipTotal > 0 ? clipTotal : isStandaloneViz && musicRef.current ? musicRef.current.duration : 0;

      if (playingRef.current && activeEntryRef.current) {
        const active = activeEntryRef.current;
        const v = active.clip.src.video;
        const spd = active.clip.speed && active.clip.speed > 0 ? active.clip.speed : 1;

        if (!v.seeking) {
          const nextT = active.start + Math.max(0, (v.currentTime - active.clip.a) / spd);
          timeRef.current = Math.min(total, nextT);

          if (exportingRef.current && total > 0) {
            setExportProgress(Math.min(99, (timeRef.current / total) * 100));
          }

          if (v.currentTime >= active.clip.b - 0.035 || v.ended) {
            const nextIndex = active.index + 1;
            if (nextIndex >= list.length) {
              timeRef.current = total;
              setCurrentTime(total);
              playingRef.current = false;
              setPlaying(false);
              v.pause();
              musicRef.current?.audio.pause();
              syncSecondaryMedia(total, false);
              if (recorderRef.current && recorderRef.current.state === 'recording') {
                recorderRef.current.stop();
              }
            } else {
              const nextStart = active.start + clipLength(active.clip) + 0.002;
              timeRef.current = nextStart;
              v.pause();
              activeEntryRef.current = null;
              syncActiveVideo(nextStart);
            }
          }
        }
        syncSecondaryMedia(timeRef.current, playingRef.current);
      } else if (playingRef.current && isStandaloneViz && musicRef.current) {
        const ma = musicRef.current.audio;
        timeRef.current = Math.min(total, ma.currentTime || timeRef.current);
        if (exportingRef.current && total > 0) {
          setExportProgress(Math.min(99, (timeRef.current / total) * 100));
        }
        if (ma.ended || (total > 0 && ma.currentTime >= total - 0.05)) {
          timeRef.current = total;
          setCurrentTime(total);
          playingRef.current = false;
          setPlaying(false);
          ma.pause();
          syncSecondaryMedia(total, false);
          if (recorderRef.current && recorderRef.current.state === 'recording') {
            recorderRef.current.stop();
          }
        } else {
          syncSecondaryMedia(timeRef.current, true);
        }
      }

      if (now - lastUiUpdate > 50) {
        setCurrentTime(timeRef.current);
        lastUiUpdate = now;
      }

      // Apply live FFT spectrum + Master Audio Fades + Auto-Ducking
      let liveSpectrum: Uint8Array | null = null;
      if (playingRef.current && musicRef.current && musicAnalyserRef.current && musicSpectrumRef.current) {
        musicAnalyserRef.current.getByteFrequencyData(musicSpectrumRef.current);
        liveSpectrum = musicSpectrumRef.current;
      }

      if (audioCtxRef.current) {
        const ctxNow = audioCtxRef.current.currentTime;
        const fades = audioFadesRef.current;

        if (videoGainRef.current) {
          const vFade = computeFadeMultiplier(timeRef.current, total, fades.videoFadeIn, fades.videoFadeOut);
          videoGainRef.current.gain.setTargetAtTime(videoVolumeRef.current * vFade, ctxNow, 0.05);
        }

        if (musicGainRef.current) {
          const mFade = computeFadeMultiplier(timeRef.current, total, fades.musicFadeIn, fades.musicFadeOut);
          let targetVol = musicVolumeRef.current * mFade;
          let tc = 0.08;

          if (playingRef.current && musicFxRef.current.autoDuck && activeEntryRef.current) {
            const active = activeEntryRef.current;
            const mediaT = active.clip.src.video.currentTime;
            const src = active.clip.src;
            let isSpeaking = false;
            if (src.words.length > 0) {
              isSpeaking = src.words.some((w) => mediaT >= w.s - 0.14 && mediaT <= w.e + 0.24);
            } else if (src.speechEnvelope && src.speechEnvelope.values.length > 0) {
              const idx = Math.min(
                src.speechEnvelope.values.length - 1,
                Math.max(0, Math.floor(mediaT / src.speechEnvelope.hopSec))
              );
              isSpeaking = src.speechEnvelope.values[idx] > src.speechEnvelope.threshold;
            }
            if (isSpeaking) {
              targetVol *= 0.22;
              tc = 0.1;
            } else {
              tc = 0.36;
            }
          }
          musicGainRef.current.gain.setTargetAtTime(targetVol, ctxNow, tc);
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const spec = ASPECT_OPTIONS.find((a) => a.id === aspectRef.current) || ASPECT_OPTIONS[0];
          renderEditorFrame({
            ctx,
            canvas,
            width: spec.width,
            height: spec.height,
            timelineTime: timeRef.current,
            activeClip: activeEntryRef.current?.clip ?? null,
            fitMode: fitModeRef.current,
            texts: textsRef.current,
            layers: layersRef.current,
            captionAnim: captionAnimRef.current,
            captionColor: captionColorRef.current,
            captionStyle: captionStyleRef.current,
            compareBgOriginal: compareBgOriginalRef.current,
            musicAnalysis: musicRef.current?.analysis ?? null,
            musicFx: musicFxRef.current,
            liveSpectrum,
            visualizer: visualizerRef.current,
          });
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [syncActiveVideo, syncSecondaryMedia]);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      if (voiceTimerRef.current) window.clearInterval(voiceTimerRef.current);
      sourcesRef.current.forEach((src) => {
        src.video.pause();
        URL.revokeObjectURL(src.url);
      });
      if (musicRef.current) {
        musicRef.current.audio.pause();
        URL.revokeObjectURL(musicRef.current.url);
      }
      extraAudioRef.current.forEach((trk) => {
        trk.audio.pause();
        URL.revokeObjectURL(trk.url);
      });
    };
  }, []);

  const loadVideoFileAsSource = React.useCallback(
    async (file: Blob, name: string, existingId?: string): Promise<SourceMedia> => {
      const url = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.src = url;
      video.playsInline = true;
      video.preload = 'auto';

      await new Promise<void>((resolve, reject) => {
        const onReady = () => {
          cleanup();
          resolve();
        };
        const onError = () => {
          cleanup();
          reject(new Error('unsupported'));
        };
        const cleanup = () => {
          video.removeEventListener('loadeddata', onReady);
          video.removeEventListener('error', onError);
        };
        video.addEventListener('loadeddata', onReady);
        video.addEventListener('error', onError);
        video.load();
      });

      connectMediaElement(video, 'video');
      const thumbnail = await captureVideoThumbnail(video);
      const srcFile = file instanceof File ? file : new File([file], name, { type: file.type || 'video/mp4' });
      return {
        id: existingId || makeId('src'),
        file: srcFile,
        url,
        name,
        duration: video.duration || 0,
        width: video.videoWidth || 1080,
        height: video.videoHeight || 1920,
        thumbnail,
        video,
        words: [],
      };
    },
    [connectMediaElement]
  );

  const handleImportVideos = async (fileList: FileList | null) => {
    if (!fileList || !fileList.length) return;
    ensureAudioGraph();
    setPlayState(false);
    saveSnapshot();
    setBusyMessage('جارٍ إضافة مقاطع الفيديو…');

    const added: VideoClip[] = [];
    let failed = 0;

    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('video/')) {
        failed++;
        continue;
      }
      try {
        const src = await loadVideoFileAsSource(file, file.name.replace(/\.[^/.]+$/, ''));
        sourcesRef.current.set(src.id, src);
        added.push(buildClipDefaults(src));
      } catch {
        failed++;
      }
    }

    setBusyMessage(null);
    if (added.length) {
      setClips((prev) => {
        const next = [...prev, ...added];
        clipsRef.current = next;
        return next;
      });
      setTimeout(() => seekTo(timeRef.current), 25);
      notify(
        failed
          ? `تمت إضافة ${added.length} مقطع وتعذرت قراءة ${failed} ملف.`
          : `تمت إضافة ${added.length} مقطع بنجاح.`,
        failed ? 'info' : 'success'
      );
      added.forEach((clip) => {
        decodeToMono16k(clip.src.file)
          .then((samples) => {
            clip.src.speechEnvelope = buildSpeechEnvelope(samples, 16000);
          })
          .catch(() => {});
      });
    } else {
      notify('تعذرت قراءة صيغة الفيديو المختار.', 'error');
    }
  };

  const runBeatAnalysis = React.useCallback(
    async (file: File, trackUrl: string) => {
      setAnalyzingBeats(true);
      notify('جارٍ تحليل إيقاع الأغنية (Beats)…', 'info');
      try {
        const analysis = await analyzeAudioBeats(file);
        setMusic((prev) => (!prev || prev.url !== trackUrl ? prev : { ...prev, analysis }));
        notify(
          `تم تحليل الإيقاع: ${analysis.bpm > 0 ? `${analysis.bpm} BPM · ` : ''}${analysis.beats.length} ضربة مكتشفة.`,
          'success'
        );
      } catch {
        notify('تعذر تحليل إيقاع الأغنية تلقائياً.', 'error');
      } finally {
        setAnalyzingBeats(false);
      }
    },
    [notify]
  );

  const handleImportAudio = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    ensureAudioGraph();

    if (musicRef.current) {
      musicRef.current.audio.pause();
      URL.revokeObjectURL(musicRef.current.url);
    }

    const url = URL.createObjectURL(file);
    const audio = new Audio(url);
    audio.loop = true;
    audio.preload = 'auto';

    await new Promise<void>((resolve) => {
      audio.addEventListener('loadedmetadata', () => resolve(), { once: true });
      audio.addEventListener('error', () => resolve(), { once: true });
      audio.load();
    });

    connectMediaElement(audio, 'music');
    setMusic({ file, name: file.name, url, duration: audio.duration || 0, audio, analysis: null });
    runBeatAnalysis(file, url);
  };

  const handleRemoveMusic = () => {
    if (!musicRef.current) return;
    musicRef.current.audio.pause();
    URL.revokeObjectURL(musicRef.current.url);
    setMusic(null);
    notify('تمت إزالة الموسيقى الخلفية.', 'info');
  };

  const handleReanalyzeBeats = () => {
    const current = musicRef.current;
    if (!current || analyzingBeats) return;
    runBeatAnalysis(current.file, current.url);
  };

  const handleSelectClip = (index: number) => {
    const list = clipsRef.current;
    if (!list[index]) return;
    setPlayState(false);
    setSelectedIndex(index);
    const start = list.slice(0, index).reduce((s, c) => s + clipLength(c), 0);
    seekTo(start);
  };

  const handleSplit = () => {
    const list = clipsRef.current;
    if (!list.length) return;
    const entry = locateAtTime(list, timeRef.current);
    if (!entry) return;
    if (entry.localTime - entry.clip.a < 0.12 || entry.clip.b - entry.localTime < 0.12) {
      notify('حرّكي المؤشر إلى داخل المقطع قبل القص.', 'info');
      return;
    }
    setPlayState(false);
    saveSnapshot();
    const firstLen = (entry.localTime - entry.clip.a) / (entry.clip.speed || 1);
    const first: VideoClip = {
      ...entry.clip,
      b: entry.localTime,
      motion: entry.clip.motion
        ? {
            ...entry.clip.motion,
            start: Math.min(entry.clip.motion.start, Math.max(0, firstLen - 0.1)),
            end: Math.min(entry.clip.motion.end, firstLen),
          }
        : null,
    };
    const second: VideoClip = {
      ...entry.clip,
      id: makeId('clip'),
      a: entry.localTime,
      tr: 'none',
      motion: null,
    };
    const next = [...list];
    next.splice(entry.index, 1, first, second);
    setClips(next);
    clipsRef.current = next;
    setSelectedIndex(entry.index + 1);
    activeEntryRef.current = null;
    syncActiveVideo(timeRef.current);
    notify('تم قص المقطع إلى جزأين.', 'success');
  };

  const handleDeleteClip = () => {
    const list = clipsRef.current;
    if (!list[selectedIndex]) return;
    setPlayState(false);
    saveSnapshot();
    const next = list.filter((_, i) => i !== selectedIndex);
    setClips(next);
    clipsRef.current = next;
    setSelectedIndex(Math.max(0, Math.min(selectedIndex, next.length - 1)));
    seekTo(0);
    notify('تم حذف المقطع المحدد.', 'info');
  };

  const handleMoveClip = (delta: -1 | 1) => {
    const list = clipsRef.current;
    const target = selectedIndex + delta;
    if (!list[selectedIndex] || !list[target]) return;
    setPlayState(false);
    saveSnapshot();
    const next = [...list];
    [next[selectedIndex], next[target]] = [next[target], next[selectedIndex]];
    setClips(next);
    clipsRef.current = next;
    setSelectedIndex(target);
    activeEntryRef.current = null;
    const start = next.slice(0, target).reduce((s, c) => s + clipLength(c), 0);
    seekTo(start);
  };

  const handleUndo = () => {
    const snap = historyRef.current.pop();
    if (!snap) return;
    setPlayState(false);
    redoRef.current.push(captureSnapshot());
    setHistoryLen(historyRef.current.length);
    setRedoLen(redoRef.current.length);
    applySnapshot(snap);
    seekTo(0);
    notify('تم التراجع عن آخر خطوة.', 'info');
  };

  const handleRedo = () => {
    const snap = redoRef.current.pop();
    if (!snap) return;
    setPlayState(false);
    historyRef.current.push(captureSnapshot());
    setHistoryLen(historyRef.current.length);
    setRedoLen(redoRef.current.length);
    applySnapshot(snap);
    seekTo(0);
    notify('تمت إعادة الخطوة.', 'info');
  };

  // Clip transform / color / speed / audio handlers
  const updateSelectedClip = (updater: (c: VideoClip) => VideoClip, applyAll = false, recordUndo = true) => {
    if (!clipsRef.current[selectedIndex] && !applyAll) return;
    if (recordUndo) saveSnapshot();
    const next = clipsRef.current.map((c, idx) => (applyAll || idx === selectedIndex ? updater(c) : c));
    setClips(next);
    clipsRef.current = next;
    activeEntryRef.current = null;
    syncActiveVideo(timeRef.current);
  };

  const handleUpdateClipSpeed = (speed: number) => {
    updateSelectedClip((c) => ({ ...c, speed: Math.max(0.25, Math.min(3, speed)) }));
  };

  const handleRotateClip = () => {
    updateSelectedClip((c) => ({ ...c, rotation: (((c.rotation || 0) + 90) % 360) as 0 | 90 | 180 | 270 }));
  };

  const handleFlipClip = (axis: 'h' | 'v') => {
    updateSelectedClip((c) => ({
      ...c,
      flipH: axis === 'h' ? !c.flipH : c.flipH,
      flipV: axis === 'v' ? !c.flipV : c.flipV,
    }));
  };

  const handleUpdateClipCrop = (crop: ClipCrop) => {
    updateSelectedClip((c) => ({ ...c, crop }), false, false);
  };

  const handleUpdateClipAdjustments = (adj: ColorAdjustments, applyAll = false) => {
    updateSelectedClip((c) => ({ ...c, adjustments: { ...adj } }), applyAll, applyAll);
  };

  const handleToggleClipMute = () => {
    updateSelectedClip((c) => ({ ...c, muted: !c.muted }));
  };

  const handleDetachClipAudio = async () => {
    const clip = clipsRef.current[selectedIndex];
    if (!clip || busyMessage) return;
    setPlayState(false);
    setBusyMessage('جارٍ فصل الصوت عن المقطع…');
    try {
      const samples = await decodeToMono16k(clip.src.file);
      const startSample = Math.max(0, Math.floor(clip.a * 16000));
      const endSample = Math.min(samples.length, Math.floor(clip.b * 16000));
      if (endSample - startSample < 800) {
        throw new Error('المقطع قصير جداً لفصل الصوت.');
      }
      const slice = samples.subarray(startSample, endSample);
      const wavBlob = encodeWavBlob(slice, 16000);
      const url = URL.createObjectURL(wavBlob);
      const audio = new Audio(url);
      audio.preload = 'auto';
      const id = makeId('aud');
      connectMediaElement(audio, { extraId: id });
      const clipStart = clipsRef.current.slice(0, selectedIndex).reduce((s, c) => s + clipLength(c), 0);

      const track: ExtraAudioTrack = {
        id,
        kind: 'detached',
        name: `صوت ${clip.src.name}`,
        blob: wavBlob,
        url,
        audio,
        s: clipStart,
        duration: slice.length / 16000,
        volume: 1,
        fadeIn: 0,
        fadeOut: 0,
      };
      saveSnapshot();
      setExtraAudio((prev) => [...prev, track]);
      const nextClips = clipsRef.current.map((c, idx) => (idx === selectedIndex ? { ...c, muted: true } : c));
      setClips(nextClips);
      clipsRef.current = nextClips;
      notify('تم فصل الصوت كمسار مستقل وكتم صوت الفيديو الأصلي.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر فصل الصوت عن المقطع.', 'error');
    } finally {
      setBusyMessage(null);
    }
  };

  // Voiceover recording via microphone
  const handleToggleVoiceRecord = async () => {
    if (isRecordingVoice) {
      if (voiceRecorderRef.current && voiceRecorderRef.current.state !== 'inactive') {
        voiceRecorderRef.current.stop();
      }
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      notify('المتصفح الحالي لا يدعم تسجيل الصوت من الميكروفون.', 'error');
      return;
    }

    try {
      ensureAudioGraph();
      setPlayState(false);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      voiceChunksRef.current = [];
      voiceStartTimelineRef.current = timeRef.current;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) voiceChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (voiceTimerRef.current) {
          window.clearInterval(voiceTimerRef.current);
          voiceTimerRef.current = null;
        }
        setIsRecordingVoice(false);
        const recDuration = Math.max(0.4, (Date.now() - recStartedAt) / 1000);
        setVoiceRecordSec(0);

        const blob = new Blob(voiceChunksRef.current, { type: mime || 'audio/webm' });
        if (blob.size < 200) {
          notify('التسجيل فارغ أو قصير جداً.', 'info');
          return;
        }
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.preload = 'auto';
        const id = makeId('vo');
        connectMediaElement(audio, { extraId: id });
        const track: ExtraAudioTrack = {
          id,
          kind: 'voiceover',
          name: `تسجيل صوت (${recDuration.toFixed(1)}ث)`,
          blob,
          url,
          audio,
          s: voiceStartTimelineRef.current,
          duration: recDuration,
          volume: 1,
          fadeIn: 0,
          fadeOut: 0,
        };
        setExtraAudio((prev) => [...prev, track]);
        notify('تمت إضافة التسجيل الصوتي إلى مسار الصوت.', 'success');
      };

      const recStartedAt = Date.now();
      voiceRecorderRef.current = recorder;
      setIsRecordingVoice(true);
      setVoiceRecordSec(0);
      voiceTimerRef.current = window.setInterval(() => {
        setVoiceRecordSec((Date.now() - recStartedAt) / 1000);
      }, 150);

      recorder.start(250);
      notify('جارٍ التسجيل من الميكروفون… اضغطي إيقاف عند الانتهاء.', 'info');
    } catch {
      notify('تعذر الوصول إلى الميكروفون. يرجى السماح بالصلاحية من إعدادات المتصفح.', 'error');
    }
  };

  // Overlay Layers (Emoji, Image, PiP)
  const handleAddEmojiLayer = (emoji: string) => {
    saveSnapshot();
    const layer: OverlayLayer = {
      id: makeId('lay'),
      type: 'emoji',
      label: 'ملصق',
      emoji,
      s: timeRef.current,
      d: 3,
      x: 0.5,
      y: 0.45,
      scale: 0.9,
      opacity: 1,
    };
    setLayers((prev) => [...prev, layer]);
    notify('تمت إضافة الملصق عند المؤشر.', 'success');
  };

  const handleImportImageLayer = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    await new Promise<void>((resolve) => {
      img.onload = () => resolve();
      img.onerror = () => resolve();
    });
    saveSnapshot();
    const layer: OverlayLayer = {
      id: makeId('lay'),
      type: 'image',
      label: file.name.replace(/\.[^/.]+$/, ''),
      imageUrl: url,
      imageEl: img,
      imageFile: file,
      s: timeRef.current,
      d: 4,
      x: 0.5,
      y: 0.35,
      scale: 0.7,
      opacity: 1,
    };
    setLayers((prev) => [...prev, layer]);
    setActiveTab('layers');
    setActiveTool('text');
    notify('تمت إضافة الصورة فوق الفيديو.', 'success');
  };

  const handleImportPipLayer = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    ensureAudioGraph();
    const url = URL.createObjectURL(file);
    const vid = document.createElement('video');
    vid.src = url;
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.muted = true;
    try {
      await new Promise<void>((resolve, reject) => {
        vid.onloadeddata = () => resolve();
        vid.onerror = () => reject(new Error('bad'));
        vid.load();
      });
    } catch {
      URL.revokeObjectURL(url);
      notify('تعذرت قراءة فيديو PiP المختار.', 'error');
      return;
    }
    saveSnapshot();
    const layer: OverlayLayer = {
      id: makeId('lay'),
      type: 'pip',
      label: `PiP: ${file.name.replace(/\.[^/.]+$/, '')}`,
      videoUrl: url,
      videoEl: vid,
      videoFile: file,
      s: timeRef.current,
      d: Math.min(8, Math.max(1, vid.duration || 4)),
      x: 0.75,
      y: 0.28,
      scale: 0.65,
      opacity: 1,
      volume: 0,
    };
    setLayers((prev) => [...prev, layer]);
    setActiveTab('layers');
    setActiveTool('text');
    notify('تمت إضافة فيديو فوق فيديو (PiP).', 'success');
  };

  const handleUpdateLayer = (id: string, patch: Partial<OverlayLayer>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const handleDeleteLayer = (id: string) => {
    saveSnapshot();
    setLayers((prev) => prev.filter((l) => l.id !== id));
  };

  const handleUpdateExtraAudio = (id: string, patch: Partial<ExtraAudioTrack>) => {
    setExtraAudio((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const handleRemoveExtraAudio = (id: string) => {
    const trk = extraAudioRef.current.find((t) => t.id === id);
    if (trk) {
      trk.audio.pause();
      URL.revokeObjectURL(trk.url);
    }
    extraGainsRef.current.delete(id);
    setExtraAudio((prev) => prev.filter((t) => t.id !== id));
  };

  const handleSetClipFilter = (fx: FilterId, applyAll = false) => {
    updateSelectedClip((c) => ({ ...c, fx }), applyAll, true);
    notify(applyAll ? 'تم تطبيق الفلتر على جميع المقاطع.' : 'تم تطبيق الفلتر على المقطع المحدد.', 'success');
  };

  const handleSetClipTransition = (tr: TransitionId) => {
    updateSelectedClip((c) => ({ ...c, tr }));
  };

  const handleUpdateClipMotion = (motion: CameraMotionEffect | null) => {
    updateSelectedClip((c) => ({ ...c, motion }));
    if (motion === null) notify('تم إلغاء مؤثر حركة الكاميرا عن المقطع.', 'info');
  };

  const handleAddTextOverlay = (text: string, y: number, d: number, color: string, sizeScale: number) => {
    saveSnapshot();
    setTexts((prev) => [...prev, { id: makeId('txt'), text, s: timeRef.current, d, y, color, sizeScale }]);
    notify('تمت إضافة النص عند المؤشر الحالي.', 'success');
  };

  const handleDeleteTextOverlay = (id: string) => {
    saveSnapshot();
    setTexts((prev) => prev.filter((t) => t.id !== id));
  };

  // AI Silence Removal
  const handleRemoveSilence = async () => {
    if (!clipsRef.current.length || busyMessage) return;
    setPlayState(false);
    saveSnapshot();
    setBusyMessage('جارٍ تحليل الصوت وحذف الصمت…');

    try {
      const before = totalTimelineDuration(clipsRef.current);
      let nextClips = [...clipsRef.current];
      const unique = [...new Map(nextClips.map((c) => [c.srcId, c.src])).values()];

      for (const src of unique) {
        const samples = await decodeToMono16k(src.file);
        src.speechEnvelope = buildSpeechEnvelope(samples, 16000);
        const silenceRanges = detectSilenceRanges(samples, 16000, silenceThreshold, 0.55, 0.14);
        nextClips = cutRangesFromClips(nextClips, src.id, silenceRanges);
      }

      const after = totalTimelineDuration(nextClips);
      const removed = Math.max(0, before - after);
      setClips(nextClips);
      clipsRef.current = nextClips;
      setSelectedIndex(0);
      seekTo(0);

      notify(
        removed < 0.15
          ? 'لم يتم العثور على فترات صمت طويلة بهذه الحساسية.'
          : `تم حذف ${removed.toFixed(1)} ثانية من الصمت.`,
        removed < 0.15 ? 'info' : 'success'
      );
    } catch (err) {
      notify(`خطأ في حذف الصمت: ${err instanceof Error ? err.message : 'تعذر تحليل الصوت.'}`, 'error');
    } finally {
      setBusyMessage(null);
    }
  };

  // AI Automatic Arabic Captions (Egyptian & Palestinian)
  const handleGenerateCaptions = async () => {
    if (!clipsRef.current.length || busyMessage) return;
    setPlayState(false);
    saveSnapshot();
    setBusyMessage('جارٍ تجهيز الصوت وتوليد الكابشن…');

    try {
      const unique = [...new Map(clipsRef.current.map((c) => [c.srcId, c.src])).values()];
      let totalWords = 0;

      for (let sIdx = 0; sIdx < unique.length; sIdx++) {
        const src = unique[sIdx];
        setBusyMessage(`تحليل الصوت (${sIdx + 1}/${unique.length}): ${src.name}`);
        const samples = await decodeToMono16k(src.file);
        src.speechEnvelope = buildSpeechEnvelope(samples, 16000);
        const chunks = chunkPcmSamples(samples, 16000, 25);
        const collected: CaptionWord[] = [];
        const collectedTranslations: CaptionTranslation[] = [];

        for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
          const chunk = chunks[cIdx];
          setBusyMessage(`توليد الكابشن (${cIdx + 1}/${chunks.length}) — ${src.name}`);
          const wavBase64 = encodeWavBase64(chunk.samples, 16000);

          const res = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: wavBase64,
              mimeType: 'audio/wav',
              dialect,
              translateTo: captionStyleRef.current.translateTo,
              durationSec: chunk.durationSec,
              chunkOffsetSec: chunk.offsetSec,
            }),
          });

          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || 'تعذر الاتصال بخدمة الكابشن.');

          if (Array.isArray(data.words)) {
            for (const item of data.words) {
              if (item && typeof item.w === 'string' && item.w.trim()) {
                collected.push({
                  id: makeId('w'),
                  w: item.w.trim(),
                  s: Number(item.s) || 0,
                  e: Number(item.e) || Number(item.s) + 0.3,
                });
              }
            }
          }
          if (Array.isArray(data.translations)) {
            for (const tr of data.translations) {
              if (tr && typeof tr.text === 'string' && tr.text.trim()) {
                collectedTranslations.push({
                  text: tr.text.trim(),
                  s: Number(tr.s) || 0,
                  e: Number(tr.e) || Number(tr.s) + 2,
                });
              }
            }
          }
        }

        collected.sort((a, b) => a.s - b.s);
        collectedTranslations.sort((a, b) => a.s - b.s);
        src.words = collected;
        src.translations = collectedTranslations;
        totalWords += collected.length;
      }

      if (captionStyleRef.current.translateTo !== 'none') {
        setCaptionStyle((prev) => ({ ...prev, showBothLanguages: true }));
      }
      setClips((prev) => prev.map((c) => ({ ...c })));
      setActiveTab('captions');
      setActiveTool('captions');
      notify(
        totalWords > 0
          ? `تم توليد ${totalWords} كلمة باللهجة المختارة. تقدر تعدّلي الكابشن أو تحذفي الزوائد.`
          : 'لم يتم اكتشاف كلام واضح في المقاطع.',
        totalWords > 0 ? 'success' : 'info'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'حدث خطأ أثناء توليد الكابشن.', 'error');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleRemoveFillers = () => {
    if (!clipsRef.current.length || busyMessage) return;
    const unique = [...new Map(clipsRef.current.map((c) => [c.srcId, c.src])).values()];
    if (!unique.some((s) => s.words.length > 0)) {
      notify('ولّدي الكابشن أولاً قبل حذف الكلمات الزائدة.', 'info');
      return;
    }

    const badSet = new Set(fillerList.split(/\s+/).map(normalizeArabicWord).filter(Boolean));
    if (!badSet.size) return;

    setPlayState(false);
    saveSnapshot();

    let nextClips = [...clipsRef.current];
    let removedCount = 0;

    for (const src of unique) {
      const matched = src.words.filter((w) => badSet.has(normalizeArabicWord(w.w)));
      if (!matched.length) continue;
      removedCount += matched.length;
      nextClips = cutRangesFromClips(nextClips, src.id, matched.map((w) => [w.s, w.e]));
      const matchedIds = new Set(matched.map((w) => w.id));
      src.words = src.words.filter((w) => !matchedIds.has(w.id));
    }

    setClips(nextClips.map((c) => ({ ...c })));
    clipsRef.current = nextClips;
    setSelectedIndex(0);
    seekTo(0);
    notify(
      removedCount > 0
        ? `تم حذف ${removedCount} كلمة زائدة ومقاطعها من الفيديو.`
        : 'لم يتم العثور على كلمات زائدة مطابقة للقائمة.',
      removedCount > 0 ? 'success' : 'info'
    );
  };

  const handleEditCaptionGroup = (srcId: string, startWordId: string, endWordId: string, newText: string) => {
    const src = sourcesRef.current.get(srcId);
    if (!src) return;
    const startIdx = src.words.findIndex((w) => w.id === startWordId);
    const endIdx = src.words.findIndex((w) => w.id === endWordId);
    if (startIdx < 0 || endIdx < startIdx) return;

    saveSnapshot();
    const sTime = src.words[startIdx].s;
    const eTime = src.words[endIdx].e;
    const tokens = newText.trim().split(/\s+/).filter(Boolean);
    const step = (eTime - sTime) / Math.max(1, tokens.length);
    const replacement: CaptionWord[] = tokens.map((w, idx) => ({
      id: makeId('w'),
      w,
      s: sTime + idx * step,
      e: sTime + (idx + 1) * step,
    }));
    src.words.splice(startIdx, endIdx - startIdx + 1, ...replacement);
    setClips((prev) => prev.map((c) => ({ ...c })));
  };

  const handleDeleteCaptionGroup = (srcId: string, startWordId: string, endWordId: string) => {
    const src = sourcesRef.current.get(srcId);
    if (!src) return;
    const startIdx = src.words.findIndex((w) => w.id === startWordId);
    const endIdx = src.words.findIndex((w) => w.id === endWordId);
    if (startIdx < 0 || endIdx < startIdx) return;
    saveSnapshot();
    src.words.splice(startIdx, endIdx - startIdx + 1);
    setClips((prev) => prev.map((c) => ({ ...c })));
  };

  const handleSeekToMediaTime = (srcId: string, mediaTime: number) => {
    const list = clipsRef.current;
    let acc = 0;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.srcId === srcId && mediaTime >= c.a && mediaTime <= c.b) {
        setPlayState(false);
        setSelectedIndex(i);
        const spd = c.speed && c.speed > 0 ? c.speed : 1;
        seekTo(acc + (mediaTime - c.a) / spd);
        return;
      }
      acc += clipLength(c);
    }
  };

  // IndexedDB Save / Load / Delete Projects
  const refreshProjectsList = React.useCallback(async () => {
    try {
      const list = await listProjectsFromDB();
      setSavedProjects(list);
    } catch {
      setSavedProjects([]);
    }
  }, []);

  React.useEffect(() => {
    refreshProjectsList();
  }, [refreshProjectsList]);

  const handleSelectSimpleTool = React.useCallback(
    (id: SimpleToolId) => {
      if (id === 'merge') {
        videoInputRef.current?.click();
        return;
      }
      if (id === 'split') {
        handleSplit();
        return;
      }
      if (id === 'delete') {
        handleDeleteClip();
        return;
      }
      if (id === 'autoMontage') {
        setPlayState(false);
        setAutoError(null);
        setAutoModalOpen(true);
        return;
      }
      if (id === 'visualizer') {
        setVisualizer((prev) => ({ ...prev, enabled: true }));
      }
      if (id === 'circlePhoto') {
        setVisualizer((prev) => ({ ...prev, enabled: true, style: 'golden-rays' }));
        setActiveTab('visualizer');
        setActiveTool('circlePhoto');
        setVisualizerDragMode(false);
        vizCoverInputRef.current?.click();
        return;
      }
      const meta = SIMPLE_TOOL_META[id];
      if (!meta) return;
      setActiveTab(meta.defaultTab);
      setActiveTool(id);
      if (id !== 'visualizer') {
        setVisualizerDragMode(false);
        setVisualizerCoverDragMode(false);
      }
      if (id !== 'bgReplace') {
        setCompareBgOriginal(false);
      }
    },
    [handleSplit, handleDeleteClip, setPlayState]
  );

  const handleCaptionStyleChange = React.useCallback((patch: Partial<CaptionStyleConfig>) => {
    setCaptionStyle((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateClipBgReplace = React.useCallback((patch: Partial<BackgroundReplaceConfig>) => {
    setClips((prev) =>
      prev.map((c, idx) => {
        if (idx !== selectedIndex) return c;
        const base = c.bgReplace ?? DEFAULT_BG_REPLACE;
        return { ...c, bgReplace: { ...base, ...patch } };
      })
    );
  }, [selectedIndex]);

  const handleApplyBgReplaceAll = React.useCallback(() => {
    setClips((prev) => {
      const current = prev[selectedIndex]?.bgReplace;
      if (!current) return prev;
      return prev.map((c) => ({ ...c, bgReplace: { ...current } }));
    });
    notify('تم تطبيق الخلفية دي على الفيديو كله.', 'success');
  }, [selectedIndex, notify]);

  const handleImportBgReplaceImage = (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file || !clipsRef.current[selectedIndex]) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    handleUpdateClipBgReplace({
      mode: 'image',
      imageUrl: url,
      imageEl: img,
      imageFile: file,
    });
    notify('تم اختيار صورة الخلفية.', 'success');
  };

  const handleImportBgReplaceVideo = (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file || !clipsRef.current[selectedIndex]) return;
    const url = URL.createObjectURL(file);
    const vid = document.createElement('video');
    vid.src = url;
    vid.muted = true;
    vid.loop = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.play().catch(() => {});
    handleUpdateClipBgReplace({
      mode: 'video',
      videoUrl: url,
      videoEl: vid,
      videoFile: file,
    });
    notify('تم اختيار فيديو الخلفية.', 'success');
  };

  const handleVisualizerChange = React.useCallback((patch: Partial<VisualizerConfig>) => {
    setVisualizer((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleImportVisualizerImage = (kind: 'cover' | 'bg', fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    setVisualizer((prev) => {
      if (kind === 'cover') {
        if (prev.coverUrl) URL.revokeObjectURL(prev.coverUrl);
        return {
          ...prev,
          enabled: true,
          coverUrl: url,
          coverEl: img,
          coverFile: file,
          coverScale: 1,
          coverOffsetX: 0,
          coverOffsetY: 0,
        };
      } else {
        if (prev.bgUrl) URL.revokeObjectURL(prev.bgUrl);
        return {
          ...prev,
          enabled: true,
          bgPreset: 'custom-blur',
          bgUrl: url,
          bgEl: img,
          bgFile: file,
        };
      }
    });
    notify(kind === 'cover' ? 'تمت إضافة صورة الدائرة بنجاح.' : 'تمت إضافة صورة الخلفية الضبابية.', 'success');
  };

  const handleClearVisualizerImage = (kind: 'cover' | 'bg') => {
    setVisualizer((prev) => {
      if (kind === 'cover') {
        if (prev.coverUrl) URL.revokeObjectURL(prev.coverUrl);
        return { ...prev, coverUrl: undefined, coverEl: undefined, coverFile: undefined };
      } else {
        if (prev.bgUrl) URL.revokeObjectURL(prev.bgUrl);
        return { ...prev, bgUrl: undefined, bgEl: undefined, bgFile: undefined };
      }
    });
  };

  // Helper: resize dataURL/image into small JPEG base64 (without data: prefix) for Gemini visual planning
  const makeCompactThumbBase64 = (imgSrc: string): Promise<string | undefined> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxW = 320;
          const scale = Math.min(1, maxW / Math.max(1, img.naturalWidth || maxW));
          const w = Math.max(16, Math.round((img.naturalWidth || maxW) * scale));
          const h = Math.max(16, Math.round((img.naturalHeight || 180) * scale));
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const ctx = c.getContext('2d');
          if (!ctx) return resolve(undefined);
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = c.toDataURL('image/jpeg', 0.62);
          const comma = dataUrl.indexOf(',');
          resolve(comma >= 0 ? dataUrl.slice(comma + 1) : undefined);
        } catch {
          resolve(undefined);
        }
      };
      img.onerror = () => resolve(undefined);
      img.src = imgSrc;
    });
  };

  const handleImportAutoImages = async (fileList: FileList | null) => {
    if (!fileList || !fileList.length) return;
    const added: Array<{
      id: string;
      name: string;
      file: File;
      url: string;
      el: HTMLImageElement;
      width: number;
      height: number;
    }> = [];
    for (const file of Array.from(fileList)) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((res) => {
        img.onload = () => res();
        img.onerror = () => res();
        img.src = url;
      });
      if (img.naturalWidth > 0) {
        added.push({
          id: makeId('aimg'),
          name: file.name,
          file,
          url,
          el: img,
          width: img.naturalWidth,
          height: img.naturalHeight,
        });
      } else {
        URL.revokeObjectURL(url);
      }
    }
    if (added.length) {
      setAutoImages((prev) => [...prev, ...added]);
      notify(`تمت إضافة ${added.length} صورة للمونتاج التلقائي.`, 'success');
    }
  };

  const handleRollbackAutoMontage = () => {
    const rb = autoRollbackRef.current;
    if (!rb) return;
    setPlayState(false);
    applySnapshot(rb.editor);
    setAspect(rb.aspect);
    setCaptionAnim(rb.captionAnim);
    setVideoVolume(rb.videoVolume);
    setMusicVolume(rb.musicVolume);
    setAudioFades(rb.audioFades);
    setMusicFx(rb.musicFx);
    setVisualizer(rb.visualizer);
    autoRollbackRef.current = null;
    setAutoSummary(null);
    seekTo(0);
    notify('تم التراجع بالكامل عن المونتاج التلقائي واستعادة الحالة السابقة.', 'info');
  };

  const handleRunAutoMontage = async (
    chosenStyle: AutoMontageStyleId,
    userPrompt: string,
    chosenDialect: DialectId
  ) => {
    if (autoRunning) return;
    setPlayState(false);
    setAutoError(null);
    setAutoSummary(null);
    setAutoRunning(true);
    setAutoProgress('جارٍ تجهيز الملفات وتحليل إيقاع الأغنية…');

    try {
      // Save full pre-AI rollback state before applying any changes
      autoRollbackRef.current = {
        editor: captureSnapshot(),
        aspect: aspectRef.current,
        captionAnim: captionAnimRef.current,
        videoVolume: videoVolumeRef.current,
        musicVolume: musicVolumeRef.current,
        audioFades: { ...audioFadesRef.current },
        musicFx: JSON.parse(JSON.stringify(musicFxRef.current)) as MusicEffectsConfig,
        visualizer: { ...visualizerRef.current },
      };

      // Ensure song beat analysis is ready if music exists
      let activeMusic = musicRef.current;
      let beatData = activeMusic?.analysis ?? null;
      if (activeMusic && !beatData) {
        setAutoProgress('جارٍ تحليل إيقاع الأغنية (Beats)…');
        try {
          beatData = await analyzeAudioBeats(activeMusic.file);
          const updatedTrack: MusicTrack = { ...activeMusic, analysis: beatData };
          activeMusic = updatedTrack;
          setMusic((prev) => (!prev || prev.url !== updatedTrack.url ? prev : updatedTrack));
        } catch {
          beatData = null;
        }
      }

      // Build unified media metadata list (videos + uploaded images) with compact thumbnails
      const currentSources = [...new Map(clipsRef.current.map((c) => [c.srcId, c.src])).values()];
      const mediaPayload: AutoMontageMediaItem[] = [];

      for (const src of currentSources) {
        const thumbBase64 = src.thumbnail ? await makeCompactThumbBase64(src.thumbnail) : undefined;
        mediaPayload.push({
          id: src.id,
          kind: 'video',
          name: src.name,
          duration: src.duration,
          width: src.width,
          height: src.height,
          thumbBase64,
        });
      }
      for (const imgItem of autoImages) {
        const thumbBase64 = await makeCompactThumbBase64(imgItem.url);
        mediaPayload.push({
          id: imgItem.id,
          kind: 'image',
          name: imgItem.name,
          duration: 6,
          width: imgItem.width,
          height: imgItem.height,
          thumbBase64,
        });
      }

      setAutoProgress('الذكاء الاصطناعي يختار أفضل اللقطات ويضع خطة المونتاج…');
      const res = await fetch('/api/auto-montage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          style: chosenStyle,
          prompt: userPrompt,
          media: mediaPayload,
          hasMusic: Boolean(activeMusic),
          musicName: activeMusic?.name || '',
          musicDuration: activeMusic?.duration || 0,
          bpm: beatData?.bpm || 0,
          beatCount: beatData?.beats.length || 0,
          dialect: chosenDialect,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.plan) {
        throw new Error(data.error || 'تعذر الحصول على خطة المونتاج من الخادم.');
      }

      const plan = data.plan as AutoMontagePlan;
      const executedSteps: string[] = [];

      // Safety guard: never remove silence/fillers from songs
      const isSongMode =
        chosenStyle === 'sad-song' ||
        chosenStyle === 'hype' ||
        chosenStyle === 'romantic' ||
        plan.contentKind === 'song';
      const willRemoveSilence = !isSongMode && plan.removeSilence && currentSources.length > 0;
      const willRemoveFillers = !isSongMode && plan.removeFillers && currentSources.length > 0;

      // 1. Apply aspect ratio & audio mix
      setAspect(plan.aspect);
      setVideoVolume(plan.videoVolume);
      setMusicVolume(plan.musicVolume);
      setDialect(chosenDialect);

      // 2. Build/reorder/trim video clips from Gemini plan (and cut onto beats for music styles!)
      let nextClips: VideoClip[] = [];
      if (currentSources.length > 0) {
        setAutoProgress('جارٍ ترتيب المقاطع وقصها على الخطة…');
        const videoDecisions = plan.clipOrder.filter(
          (d) => d.mediaIndex >= 0 && d.mediaIndex < currentSources.length
        );

        const baseDecisions =
          videoDecisions.length > 0
            ? videoDecisions
            : currentSources.map((s, idx) => ({
                mediaIndex: idx,
                startSec: 0,
                endSec: s.duration,
                speed: 1,
                reason: '',
              }));

        for (const dec of baseDecisions) {
          const src = currentSources[dec.mediaIndex];
          const a = Math.max(0, Math.min(src.duration - 0.4, dec.startSec));
          const b = Math.max(a + 0.4, Math.min(src.duration, dec.endSec));
          const spd = Math.max(0.5, Math.min(2, dec.speed || 1));
          const dur = (b - a) / spd;
          nextClips.push({
            id: makeId('clip'),
            srcId: src.id,
            src,
            a,
            b,
            speed: spd,
            rotation: 0,
            flipH: false,
            flipV: false,
            crop: { ...DEFAULT_CROP },
            adjustments: { ...DEFAULT_ADJUSTMENTS },
            muted: false,
            fx: plan.filter,
            tr: plan.transition,
            motion:
              plan.cameraMotion !== 'none'
                ? {
                    type: plan.cameraMotion,
                    start: 0,
                    end: Number(Math.max(0.4, dur).toFixed(2)),
                    intensity: plan.motionIntensity,
                    speed: plan.motionSpeed,
                  }
                : null,
          });
        }

        // Beat-synced cutting directly onto real detected song beat timestamps
        if (plan.cutToBeats && beatData && beatData.beats.length >= 2 && isSongMode && nextClips.length > 0) {
          const stride = chosenStyle === 'hype' ? 2 : 4;
          const beatTimes = beatData.beats;
          const beatDurations: number[] = [];
          for (let i = 0; i + stride < beatTimes.length; i += stride) {
            const d = beatTimes[i + stride] - beatTimes[i];
            if (d >= 1.1 && d <= 6.0) beatDurations.push(d);
          }

          const avgBeat = beatData.bpm > 0 ? 60 / beatData.bpm : 0.6;
          const fallbackSeg = Math.max(1.4, Math.min(4.5, avgBeat * stride));
          const beatClips: VideoClip[] = [];
          let bIdx = 0;

          for (const clip of nextClips) {
            let cursor = clip.a;
            while (cursor < clip.b - 0.35 && beatClips.length < 24) {
              const targetTimelineDur =
                beatDurations.length > 0 ? beatDurations[bIdx % beatDurations.length] : fallbackSeg;
              bIdx++;
              const mediaSeg = targetTimelineDur * clip.speed;
              const segEnd = Math.min(clip.b, cursor + mediaSeg);
              if (segEnd - cursor < 0.7 && beatClips.length > 0) break;
              const segDur = (segEnd - cursor) / clip.speed;
              beatClips.push({
                ...clip,
                id: makeId('clip'),
                a: cursor,
                b: segEnd,
                motion: clip.motion
                  ? { ...clip.motion, start: 0, end: Number(Math.max(0.4, segDur).toFixed(2)) }
                  : null,
              });
              cursor = segEnd;
            }
          }
          if (beatClips.length > nextClips.length) {
            nextClips = beatClips;
            executedSteps.push(
              `تم قص وتقسيم اللقطات مباشرةً على ضربات الأغنية (${beatData.bpm > 0 ? `${beatData.bpm} BPM` : `${beatData.beats.length} ضربة`}) بإجمالي ${nextClips.length} لقطة.`
            );
          }
        } else {
          executedSteps.push(`تم اختيار وترتيب ${nextClips.length} مقطع حسب أسلوب «${chosenStyle === 'sad-song' ? 'أغنية حزينة' : chosenStyle === 'hype' ? 'حماسي' : chosenStyle === 'romantic' ? 'رومانسي' : 'كلام للسوشيال'}».`);
        }

        // 3. Speech-only silence removal
        if (willRemoveSilence) {
          setAutoProgress('فيديو كلام: جارٍ حذف فترات الصمت تلقائياً…');
          const beforeDur = totalTimelineDuration(nextClips);
          for (const src of currentSources) {
            const samples = await decodeToMono16k(src.file);
            src.speechEnvelope = buildSpeechEnvelope(samples, 16000);
            const ranges = detectSilenceRanges(samples, 16000, silenceThreshold, 0.5, 0.14);
            nextClips = cutRangesFromClips(nextClips, src.id, ranges);
          }
          const removedSec = Math.max(0, beforeDur - totalTimelineDuration(nextClips));
          executedSteps.push(
            removedSec >= 0.2
              ? `تم حذف ${removedSec.toFixed(1)} ثانية من الصمت في فيديو الكلام.`
              : 'تم فحص الصمت ولم توجد فترات صمت طويلة تحتاج حذف.'
          );
        } else if (isSongMode) {
          executedSteps.push('تم الإبقاء على كامل الأغنية دون حذف الصمت أو الكلمات الزائدة.');
        }

        // 4. Captions (speech videos or explicitly requested)
        const needCaptions = (plan.showCaptions && !isSongMode) || willRemoveFillers;
        if (needCaptions) {
          setAutoProgress('جارٍ توليد الكابشن العربي باللهجة المختارة…');
          let wordCount = 0;
          for (const src of currentSources) {
            const samples = await decodeToMono16k(src.file);
            src.speechEnvelope = buildSpeechEnvelope(samples, 16000);
            const chunks = chunkPcmSamples(samples, 16000, 25);
            const collected: CaptionWord[] = [];
            for (const chunk of chunks) {
              const wavBase64 = encodeWavBase64(chunk.samples, 16000);
              const tRes = await fetch('/api/transcribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  audioBase64: wavBase64,
                  mimeType: 'audio/wav',
                  dialect: chosenDialect,
                  durationSec: chunk.durationSec,
                  chunkOffsetSec: chunk.offsetSec,
                }),
              });
              const tData = await tRes.json().catch(() => ({}));
              if (!tRes.ok) throw new Error(tData.error || 'تعذر توليد الكابشن التلقائي.');
              if (Array.isArray(tData.words)) {
                for (const item of tData.words) {
                  if (item && typeof item.w === 'string' && item.w.trim()) {
                    collected.push({
                      id: makeId('w'),
                      w: item.w.trim(),
                      s: Number(item.s) || 0,
                      e: Number(item.e) || Number(item.s) + 0.3,
                    });
                  }
                }
              }
            }
            collected.sort((a, b) => a.s - b.s);
            src.words = collected;
            wordCount += collected.length;
          }
          setCaptionAnim(plan.captionAnim === 'none' ? 'hi' : plan.captionAnim);
          executedSteps.push(`تم توليد ${wordCount} كلمة كابشن تفاعلي.`);

          // 5. Speech-only filler removal
          if (willRemoveFillers && wordCount > 0) {
            const badSet = new Set(fillerList.split(/\s+/).map(normalizeArabicWord).filter(Boolean));
            let removedFillers = 0;
            for (const src of currentSources) {
              const matched = src.words.filter((w) => badSet.has(normalizeArabicWord(w.w)));
              if (!matched.length) continue;
              removedFillers += matched.length;
              const matchIds = new Set(matched.map((w) => w.id));
              src.words = src.words.filter((w) => !matchIds.has(w.id));
              nextClips = cutRangesFromClips(
                nextClips,
                src.id,
                matched.map((w) => [Math.max(0, w.s - 0.04), w.e + 0.05] as [number, number])
              );
            }
            if (removedFillers > 0) {
              executedSteps.push(`تم حذف ${removedFillers} كلمة زائدة من الفيديو.`);
            }
          }
        } else {
          setCaptionAnim('none');
        }

        setClips(nextClips);
        clipsRef.current = nextClips;
        setSelectedIndex(0);
        executedSteps.push(
          `تم تطبيق الفلتر والانتقال (${plan.transition}) وحركة الكاميرا (${plan.cameraMotion}).`
        );
      }

      // 6. Configure beat-synced music effects (with autoDuck for speech!)
      setMusicFx({
        enabled: plan.musicFxEnabled && Boolean(activeMusic),
        start: 0,
        end: null,
        autoDuck: !isSongMode && plan.autoDuck,
        beatZoom: { enabled: plan.beatZoom, intensity: isSongMode ? 0.45 : 0.25 },
        flash: { enabled: plan.flash, intensity: 0.32 },
        shake: { enabled: plan.shake, intensity: 0.28 },
        colorShift: { enabled: plan.colorShift, intensity: 0.32 },
        particles: { enabled: plan.particles, intensity: 0.58 },
        visualizer: { enabled: false, intensity: 0.5 }, // Dedicated Visualizer handles visuals cleanly!
      });
      if (!isSongMode && plan.autoDuck && activeMusic) {
        executedSteps.push('تم تفعيل خفض الموسيقى تلقائياً أثناء الكلام.');
      }

      // 7. Configure Visualizer (and use uploaded images for Image+Song mode!)
      const nextViz: VisualizerConfig = {
        ...visualizerRef.current,
        enabled: plan.visualizer.enabled || (currentSources.length === 0 && Boolean(activeMusic)),
        style: plan.visualizer.style,
        color: plan.visualizer.color,
        color2: plan.visualizer.color2,
        useGradient: plan.visualizer.useGradient,
        scale: plan.visualizer.scale,
        x: 0.5,
        y: plan.visualizer.y,
        opacity: plan.visualizer.opacity,
        songTitle: plan.openingTitle || visualizerRef.current.songTitle,
        artistName: plan.artistName || 'غزال',
        showMeta: true,
      };
      if (autoImages.length > 0) {
        const bgItem = autoImages[0];
        const coverItem = autoImages[1] || autoImages[0];
        nextViz.bgUrl = bgItem.url;
        nextViz.bgEl = bgItem.el;
        nextViz.bgFile = bgItem.file;
        nextViz.coverUrl = coverItem.url;
        nextViz.coverEl = coverItem.el;
        nextViz.coverFile = coverItem.file;
        if (autoImages.length >= 3 && currentSources.length === 0) {
          const totalSongDur = activeMusic?.duration || 30;
          const extras = autoImages.slice(2);
          const slotDur = Math.max(2.5, Math.min(6, totalSongDur / (extras.length + 1)));
          const addedLayers: OverlayLayer[] = extras.map((item, idx) => ({
            id: makeId('lyr'),
            type: 'image',
            label: item.name,
            s: Number(((idx + 0.5) * slotDur).toFixed(2)),
            d: Number(slotDur.toFixed(2)),
            x: 0.5,
            y: 0.34,
            scale: 0.72,
            opacity: 0.92,
            imageUrl: item.url,
            imageEl: item.el,
            imageFile: item.file,
          }));
          setLayers((prev) => [...prev, ...addedLayers]);
          executedSteps.push(`تم توزيع ${extras.length} صور إضافية على التايم لاين مع ضبط الخلفية والغلاف.`);
        } else {
          executedSteps.push(`تم ضبط الصور المرفوعة كخلفية وغلاف لمؤثر الصوت (${plan.visualizer.style}).`);
        }
      } else if (nextViz.enabled) {
        executedSteps.push(`تم تفعيل مؤثر الصوت المرئي المتفاعل مع الإيقاع (${plan.visualizer.style}).`);
      }
      setVisualizer(nextViz);

      // 8. Add Opening Title + Artist Name "غزال" text overlay
      const openingLines = [plan.openingTitle.trim(), plan.artistName.trim() || 'غزال']
        .filter(Boolean)
        .join('\n');
      if (openingLines) {
        const newText: TextOverlay = {
          id: makeId('txt'),
          text: openingLines,
          s: 0.2,
          d: 3.6,
          y: 0.17,
          color: plan.visualizer.color || '#ffbf47',
          sizeScale: 1.05,
        };
        setTexts((prev) => [newText, ...prev]);
        executedSteps.push(`تمت إضافة عنوان البداية «${plan.openingTitle || 'مونتاج'}» واسم «${plan.artistName || 'غزال'}».`);
      }

      // Soft audio fades for cinematic finish
      setAudioFades({
        videoFadeIn: 0.2,
        videoFadeOut: 0.4,
        musicFadeIn: 0.4,
        musicFadeOut: 1.0,
      });

      seekTo(0);
      setAutoSummary({
        plan,
        executedSteps: executedSteps.length > 0 ? executedSteps : plan.stepsArabic,
        dialectUsed: chosenDialect,
        createdAt: Date.now(),
      });
      notify('اكتمل المونتاج التلقائي — راجع الملخص قبل التصدير.', 'success');
    } catch (err) {
      setAutoError(err instanceof Error ? err.message : 'تعذر إكمال المونتاج التلقائي.');
    } finally {
      setAutoRunning(false);
      setAutoProgress('');
    }
  };

  const handleSaveProject = async (name: string) => {
    const canSaveStandalone = visualizerRef.current.enabled && Boolean(musicRef.current || visualizerRef.current.bgFile || visualizerRef.current.coverFile);
    if ((!clipsRef.current.length && !canSaveStandalone) || savingProject) return;
    setSavingProject(true);
    try {
      const usedIds = new Set(clipsRef.current.map((c) => c.srcId));
      const sources: StoredSource[] = [];
      for (const id of usedIds) {
        const src = sourcesRef.current.get(id);
        if (!src) continue;
        sources.push({
          id: src.id,
          name: src.name,
          duration: src.duration,
          width: src.width,
          height: src.height,
          thumbnail: src.thumbnail,
          file: src.file,
          words: src.words,
          translations: src.translations,
        });
      }

      const storedLayers: StoredLayer[] = layersRef.current.map((l) => ({
        id: l.id,
        type: l.type,
        label: l.label,
        s: l.s,
        d: l.d,
        x: l.x,
        y: l.y,
        scale: l.scale,
        opacity: l.opacity,
        emoji: l.emoji,
        imageFile: l.imageFile,
        videoFile: l.videoFile,
        volume: l.volume,
      }));

      const storedExtra: StoredExtraAudio[] = extraAudioRef.current.map((t) => ({
        id: t.id,
        kind: t.kind,
        name: t.name,
        blob: t.blob,
        s: t.s,
        duration: t.duration,
        volume: t.volume,
        fadeIn: t.fadeIn,
        fadeOut: t.fadeOut,
      }));

      const project: StoredProject = {
        id: makeId('proj'),
        name,
        savedAt: Date.now(),
        aspect,
        fitMode,
        videoVolume,
        musicVolume,
        audioFades,
        captionAnim,
        captionColor,
        captionStyle,
        musicFx,
        visualizer: {
          enabled: visualizerRef.current.enabled,
          style: visualizerRef.current.style,
          bgPreset: visualizerRef.current.bgPreset,
          bgBlur: visualizerRef.current.bgBlur,
          glowIntensity: visualizerRef.current.glowIntensity,
          sparksIntensity: visualizerRef.current.sparksIntensity,
          color: visualizerRef.current.color,
          color2: visualizerRef.current.color2,
          useGradient: visualizerRef.current.useGradient,
          scale: visualizerRef.current.scale,
          x: visualizerRef.current.x,
          y: visualizerRef.current.y,
          opacity: visualizerRef.current.opacity,
          coverScale: visualizerRef.current.coverScale,
          coverOffsetX: visualizerRef.current.coverOffsetX,
          coverOffsetY: visualizerRef.current.coverOffsetY,
          songTitle: visualizerRef.current.songTitle,
          artistName: visualizerRef.current.artistName,
          showMeta: visualizerRef.current.showMeta,
          coverFile: visualizerRef.current.coverFile,
          bgFile: visualizerRef.current.bgFile,
        } satisfies StoredVisualizer,
        sources,
        clips: clipsRef.current.map((c) => ({
          id: c.id,
          srcId: c.srcId,
          a: c.a,
          b: c.b,
          speed: c.speed,
          rotation: c.rotation,
          flipH: c.flipH,
          flipV: c.flipV,
          crop: { ...c.crop },
          adjustments: { ...c.adjustments },
          muted: c.muted,
          fx: c.fx,
          tr: c.tr,
          motion: c.motion ? { ...c.motion } : null,
        })),
        texts: textsRef.current,
        layers: storedLayers,
        extraAudio: storedExtra,
        music: musicRef.current
          ? { name: musicRef.current.name, file: musicRef.current.file, duration: musicRef.current.duration }
          : null,
      };

      await saveProjectToDB(project);
      await refreshProjectsList();
      notify(`تم حفظ المشروع «${name}» على جهازك.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر حفظ المشروع محلياً.', 'error');
    } finally {
      setSavingProject(false);
    }
  };

  const handleLoadProject = async (id: string) => {
    setLoadingProjectId(id);
    setPlayState(false);
    try {
      const project = await loadProjectFromDB(id);
      if (!project) throw new Error('لم يتم العثور على المشروع.');
      ensureAudioGraph();

      const newSources = new Map<string, SourceMedia>();
      for (const s of project.sources) {
        const loaded = await loadVideoFileAsSource(s.file, s.name, s.id);
        loaded.words = s.words || [];
        loaded.translations = s.translations || [];
        newSources.set(loaded.id, loaded);
        decodeToMono16k(loaded.file)
          .then((samples) => {
            loaded.speechEnvelope = buildSpeechEnvelope(samples, 16000);
          })
          .catch(() => {});
      }
      sourcesRef.current = newSources;

      const restoredClips: VideoClip[] = [];
      for (const c of project.clips) {
        const src = newSources.get(c.srcId);
        if (!src) continue;
        restoredClips.push({ ...c, src });
      }
      setClips(restoredClips);
      clipsRef.current = restoredClips;
      setTexts(project.texts || []);

      const restoredLayers: OverlayLayer[] = [];
      for (const l of project.layers || []) {
        const layer: OverlayLayer = {
          id: l.id,
          type: l.type,
          label: l.label,
          s: l.s,
          d: l.d,
          x: l.x,
          y: l.y,
          scale: l.scale,
          opacity: l.opacity,
          emoji: l.emoji,
          imageFile: l.imageFile,
          videoFile: l.videoFile,
          volume: l.volume,
        };
        if (l.type === 'image' && l.imageFile) {
          const url = URL.createObjectURL(l.imageFile);
          const img = new Image();
          img.src = url;
          layer.imageUrl = url;
          layer.imageEl = img;
        } else if (l.type === 'pip' && l.videoFile) {
          const url = URL.createObjectURL(l.videoFile);
          const vid = document.createElement('video');
          vid.src = url;
          vid.playsInline = true;
          vid.muted = true;
          vid.preload = 'auto';
          layer.videoUrl = url;
          layer.videoEl = vid;
        }
        restoredLayers.push(layer);
      }
      setLayers(restoredLayers);

      const restoredExtra: ExtraAudioTrack[] = [];
      for (const e of project.extraAudio || []) {
        const url = URL.createObjectURL(e.blob);
        const audio = new Audio(url);
        audio.preload = 'auto';
        connectMediaElement(audio, { extraId: e.id });
        restoredExtra.push({ ...e, url, audio });
      }
      setExtraAudio(restoredExtra);

      setAspect(project.aspect);
      setFitMode(project.fitMode);
      setVideoVolume(project.videoVolume);
      setMusicVolume(project.musicVolume);
      setAudioFades(project.audioFades || DEFAULT_AUDIO_FADES);
      setCaptionAnim(project.captionAnim);
      setCaptionColor(project.captionColor);
      setCaptionStyle(project.captionStyle ? { ...DEFAULT_CAPTION_STYLE, ...project.captionStyle } : DEFAULT_CAPTION_STYLE);
      setMusicFx(project.musicFx || DEFAULT_MUSIC_FX_CONFIG);

      if (project.visualizer) {
        const pv = project.visualizer;
        const nextViz: VisualizerConfig = {
          enabled: pv.enabled,
          style: normalizeVisualizerStyle(pv.style),
          bgPreset: pv.bgPreset ?? (pv.bgFile ? 'custom-blur' : DEFAULT_VISUALIZER_CONFIG.bgPreset),
          bgBlur: pv.bgBlur ?? DEFAULT_VISUALIZER_CONFIG.bgBlur,
          glowIntensity: pv.glowIntensity ?? DEFAULT_VISUALIZER_CONFIG.glowIntensity,
          sparksIntensity: pv.sparksIntensity ?? DEFAULT_VISUALIZER_CONFIG.sparksIntensity,
          color: pv.color,
          color2: pv.color2,
          useGradient: pv.useGradient,
          scale: pv.scale,
          x: pv.x,
          y: pv.y,
          opacity: pv.opacity,
          coverScale: pv.coverScale ?? 1,
          coverOffsetX: pv.coverOffsetX ?? 0,
          coverOffsetY: pv.coverOffsetY ?? 0,
          songTitle: pv.songTitle,
          artistName: pv.artistName,
          showMeta: pv.showMeta,
        };
        if (pv.coverFile) {
          const url = URL.createObjectURL(pv.coverFile);
          const img = new Image();
          img.src = url;
          nextViz.coverUrl = url;
          nextViz.coverEl = img;
          nextViz.coverFile = pv.coverFile;
        }
        if (pv.bgFile) {
          const url = URL.createObjectURL(pv.bgFile);
          const img = new Image();
          img.src = url;
          nextViz.bgUrl = url;
          nextViz.bgEl = img;
          nextViz.bgFile = pv.bgFile;
        }
        setVisualizer(nextViz);
      } else {
        setVisualizer(DEFAULT_VISUALIZER_CONFIG);
      }

      if (project.music) {
        const mFile =
          project.music.file instanceof File
            ? project.music.file
            : new File([project.music.file], project.music.name, { type: project.music.file.type || 'audio/mpeg' });
        const url = URL.createObjectURL(mFile);
        const audio = new Audio(url);
        audio.loop = true;
        audio.preload = 'auto';
        connectMediaElement(audio, 'music');
        setMusic({ file: mFile, name: project.music.name, url, duration: project.music.duration, audio, analysis: null });
        runBeatAnalysis(mFile, url);
      } else {
        setMusic(null);
      }

      historyRef.current = [];
      redoRef.current = [];
      setHistoryLen(0);
      setRedoLen(0);
      setSelectedIndex(0);
      seekTo(0);
      setProjectsOpen(false);
      setScreen('editor');
      setActiveTool(null);
      notify(`تم فتح المشروع «${project.name}».`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر فتح المشروع.', 'error');
    } finally {
      setLoadingProjectId(null);
    }
  };

  const handleDeleteProject = async (id: string) => {
    await deleteProjectFromDB(id).catch(() => {});
    refreshProjectsList();
  };

  // Export 1080p
  const handleStartExport = () => {
    const canvas = canvasRef.current;
    const canExportNow = clipsRef.current.length > 0 || (visualizerRef.current.enabled && Boolean(musicRef.current));
    if (!canvas || !canExportNow || exporting) return;

    const mimeType = pickSupportedRecorderMime();
    if (!mimeType) {
      setExportError('المتصفح الحالي لا يدعم تصدير الفيديو عبر MediaRecorder.');
      return;
    }

    if (exportResult) {
      URL.revokeObjectURL(exportResult.url);
      setExportResult(null);
    }
    setExportError(null);
    exportCancelledRef.current = false;
    exportChunksRef.current = [];

    const { dest } = ensureAudioGraph();
    setPlayState(false);
    seekTo(0);

    try {
      const canvasStream = canvas.captureStream(30);
      const mixedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks(),
      ]);

      const recorder = new MediaRecorder(mixedStream, {
        mimeType,
        videoBitsPerSecond: 12_000_000,
      });

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) exportChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        setExporting(false);
        exportingRef.current = false;
        recorderRef.current = null;
        if (exportCancelledRef.current) {
          exportChunksRef.current = [];
          return;
        }
        const blob = new Blob(exportChunksRef.current, { type: mimeType });
        const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
        const spec = ASPECT_OPTIONS.find((a) => a.id === aspectRef.current) || ASPECT_OPTIONS[0];
        const filename = `ghazal-${spec.shortLabel.replace(':', 'x')}-1080p.${ext}`;
        const url = URL.createObjectURL(blob);
        setExportProgress(100);
        setExportResult({ blob, url, filename, mimeType });
      };

      recorderRef.current = recorder;
      setExporting(true);
      exportingRef.current = true;
      setExportProgress(0);

      window.setTimeout(() => {
        if (exportCancelledRef.current) return;
        recorder.start(500);
        setPlayState(true);
      }, 280);
    } catch (err) {
      setExporting(false);
      exportingRef.current = false;
      setExportError(err instanceof Error ? err.message : 'تعذر بدء التصدير.');
    }
  };

  const handleCancelExport = () => {
    exportCancelledRef.current = true;
    setPlayState(false);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      setExporting(false);
      exportingRef.current = false;
    }
  };

  const isProcessingOrExporting = Boolean(busyMessage) || autoRunning || exporting;
  const clampedExportPct = Math.round(Math.max(0, Math.min(100, exportProgress)));
  const progressLabel = exporting
    ? `جارٍ تصدير الفيديو… ${clampedExportPct}%`
    : autoRunning
    ? autoProgress || 'جارٍ تنفيذ المونتاج التلقائي…'
    : busyMessage || '';
  const currentToolMeta = activeTool ? SIMPLE_TOOL_META[activeTool] ?? null : null;
  const currentStep: 1 | 2 | 3 = exportOpen ? 3 : !canPlayAny ? 1 : 2;

  const inspectorProps = {
    activeTab,
    onTabChange: (tab: InspectorTabId) => {
      setActiveTab(tab);
      if (activeTool !== null) {
        const currentSubs = currentToolMeta?.subTabs;
        if (!currentSubs || !currentSubs.some((s) => s.id === tab)) {
          setActiveTool(tabToSimpleTool(tab));
        }
      }
      if (tab !== 'visualizer') {
        setVisualizerDragMode(false);
        setVisualizerCoverDragMode(false);
      }
      if (tab !== 'bgReplace') {
        setCompareBgOriginal(false);
      }
    },
    hasClips: clips.length > 0,
    isBusy: Boolean(busyMessage) || exporting,
    selectedClip,
    totalDuration,
    uniqueSources,
    onOpenAutoMontage: () => {
      setPlayState(false);
      setAutoError(null);
      setAutoModalOpen(true);
    },
    silenceThreshold,
    onSilenceThresholdChange: setSilenceThreshold,
    onRemoveSilence: handleRemoveSilence,
    dialect,
    onDialectChange: setDialect,
    onGenerateCaptions: handleGenerateCaptions,
    fillerList,
    onFillerListChange: setFillerList,
    onRemoveFillers: handleRemoveFillers,
    totalWordCount,
    captionAnim,
    onCaptionAnimChange: setCaptionAnim,
    captionColor,
    onCaptionColorChange: setCaptionColor,
    captionStyle,
    onCaptionStyleChange: handleCaptionStyleChange,
    onEditCaptionGroup: handleEditCaptionGroup,
    onDeleteCaptionGroup: handleDeleteCaptionGroup,
    onSeekToMediaTime: handleSeekToMediaTime,
    compareBgOriginal,
    onCompareBgOriginalChange: setCompareBgOriginal,
    onUpdateClipBgReplace: handleUpdateClipBgReplace,
    onApplyBgReplaceAll: handleApplyBgReplaceAll,
    onTriggerImportBgReplaceImage: () => bgReplaceImageInputRef.current?.click(),
    onTriggerImportBgReplaceVideo: () => bgReplaceVideoInputRef.current?.click(),
    texts,
    onAddTextOverlay: handleAddTextOverlay,
    onDeleteTextOverlay: handleDeleteTextOverlay,
    onJumpToTime: (t: number) => {
      setPlayState(false);
      seekTo(t);
    },
    layers,
    onAddEmojiLayer: handleAddEmojiLayer,
    onTriggerImportImageLayer: () => imageLayerInputRef.current?.click(),
    onTriggerImportPipLayer: () => pipLayerInputRef.current?.click(),
    onUpdateLayer: handleUpdateLayer,
    onDeleteLayer: handleDeleteLayer,
    onUpdateClipSpeed: handleUpdateClipSpeed,
    onRotateClip: handleRotateClip,
    onFlipClip: handleFlipClip,
    onUpdateClipCrop: handleUpdateClipCrop,
    onUpdateClipAdjustments: handleUpdateClipAdjustments,
    onToggleClipMute: handleToggleClipMute,
    onDetachClipAudio: handleDetachClipAudio,
    onUpdateClipMotion: handleUpdateClipMotion,
    musicFx,
    onMusicFxChange: setMusicFx,
    analyzingBeats,
    onReanalyzeBeats: handleReanalyzeBeats,
    visualizer,
    visualizerDragMode,
    visualizerCoverDragMode,
    onVisualizerDragModeChange: setVisualizerDragMode,
    onVisualizerCoverDragModeChange: setVisualizerCoverDragMode,
    onVisualizerChange: handleVisualizerChange,
    onTriggerImportVisualizerCover: () => vizCoverInputRef.current?.click(),
    onClearVisualizerCover: () => handleClearVisualizerImage('cover'),
    onTriggerImportVisualizerBg: () => vizBgInputRef.current?.click(),
    onClearVisualizerBg: () => handleClearVisualizerImage('bg'),
    onSetClipFilter: handleSetClipFilter,
    onSetClipTransition: handleSetClipTransition,
    music,
    extraAudio,
    onUpdateExtraAudio: handleUpdateExtraAudio,
    onRemoveExtraAudio: handleRemoveExtraAudio,
    videoVolume,
    onVideoVolumeChange: setVideoVolume,
    musicVolume,
    onMusicVolumeChange: setMusicVolume,
    audioFades,
    onAudioFadesChange: setAudioFades,
    isRecordingVoice,
    voiceRecordSec,
    onToggleVoiceRecord: handleToggleVoiceRecord,
    onTriggerImportAudio: () => audioInputRef.current?.click(),
    onRemoveMusic: handleRemoveMusic,
    aspect,
    onAspectChange: setAspect,
    fitMode,
    onFitModeChange: setFitMode,
  };

  return (
    <div
      className={
        screen === 'home'
          ? 'min-h-[100dvh] w-full flex flex-col ghazal-app-bg text-[#faf2ec] overflow-x-hidden'
          : 'h-[100dvh] w-full flex flex-col ghazal-app-bg text-[#faf2ec] overflow-hidden'
      }
      dir="rtl"
    >
      {/* Hidden native inputs mounted across both Home & Editor */}
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          handleImportVideos(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          handleImportAudio(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={imageLayerInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleImportImageLayer(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={pipLayerInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          handleImportPipLayer(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={vizCoverInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleImportVisualizerImage('cover', e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={vizBgInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleImportVisualizerImage('bg', e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={bgReplaceImageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleImportBgReplaceImage(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={bgReplaceVideoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          handleImportBgReplaceVideo(e.target.files);
          e.target.value = '';
        }}
      />

      {screen === 'home' ? (
        <HomeScreen
          projects={savedProjects}
          loadingId={loadingProjectId}
          onNewProject={() => {
            setActiveTool(null);
            setScreen('editor');
          }}
          onOpenAutoMontage={() => {
            setPlayState(false);
            setAutoError(null);
            setScreen('editor');
            setAutoModalOpen(true);
          }}
          onOpenProject={handleLoadProject}
          onDeleteProject={handleDeleteProject}
        />
      ) : (
        <>
          <Header
            canUndo={historyLen > 0}
            canRedo={redoLen > 0}
            canExport={canPlayAny}
            isBusy={Boolean(busyMessage) || exporting}
            onGoHome={() => {
              setPlayState(false);
              setVisualizerDragMode(false);
              refreshProjectsList();
              setScreen('home');
            }}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onOpenProjects={() => {
              refreshProjectsList();
              setProjectsOpen(true);
            }}
            onOpenExport={() => {
              setPlayState(false);
              setExportError(null);
              setExportOpen(true);
            }}
          />

          <StepIndicator
            hasMedia={canPlayAny}
            isExportReady={canPlayAny}
            activeStep={currentStep}
            onStep1={() => videoInputRef.current?.click()}
            onStep2={() => setActiveTool(null)}
            onStep3={() => {
              if (!canPlayAny) return;
              setPlayState(false);
              setExportError(null);
              setExportOpen(true);
            }}
          />

          {/* Processing / Export Progress Bar */}
          {isProcessingOrExporting && (
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={exporting ? clampedExportPct : undefined}
              aria-label={progressLabel}
              className="shrink-0 bg-[#1a1112]/85 border-b border-[#e5bd73]/30 px-3 py-1.5 flex flex-col gap-1"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#ffbf47]">
                <span className="flex items-center gap-1.5 truncate">
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span className="truncate">{progressLabel}</span>
                </span>
                {exporting && (
                  <span className="tabular-nums shrink-0">{clampedExportPct}%</span>
                )}
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#2e213d] overflow-hidden">
                {exporting ? (
                  <div
                    className="h-full bg-[#ffbf47] rounded-full transition-all duration-150"
                    style={{ width: `${Math.max(4, clampedExportPct)}%` }}
                  />
                ) : (
                  <div className="h-full bg-[#ffbf47] rounded-full progress-indeterminate" />
                )}
              </div>
            </div>
          )}

          <OfflineBanner />

          <main className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
            {/* Fixed-top Preview Stage on Mobile, Main Stage on Desktop */}
            <div className="flex flex-col min-w-0 min-h-0 shrink-0 lg:shrink lg:flex-1">
              <div className="shrink-0 h-[35dvh] sm:h-[40dvh] lg:h-auto lg:flex-1 flex flex-col min-h-0">
                <PreviewPlayer
                  canvasRef={canvasRef}
                  hasClips={clips.length > 0 || hasStandaloneViz}
                  playing={playing}
                  currentTime={currentTime}
                  totalDuration={totalDuration}
                  aspect={aspect}
                  fitMode={fitMode}
                  isBusy={Boolean(busyMessage)}
                  onTogglePlay={() => setPlayState(!playing)}
                  onSeek={(t) => {
                    setPlayState(false);
                    seekTo(t);
                  }}
                  onAspectChange={setAspect}
                  onFitModeToggle={() => setFitMode((m) => (m === 'contain' ? 'cover' : 'contain'))}
                  onTriggerImportVideo={() => videoInputRef.current?.click()}
                  onDropVideos={handleImportVideos}
                  visualizerDragMode={visualizerDragMode && visualizer.enabled}
                  visualizerCoverDragMode={visualizerCoverDragMode && visualizer.enabled && Boolean(visualizer.coverUrl)}
                  onVisualizerDragPosition={(x, y) => handleVisualizerChange({ x, y })}
                  onVisualizerCoverPan={(dx, dy) =>
                    setVisualizer((prev) => ({
                      ...prev,
                      coverOffsetX: Math.max(-1, Math.min(1, (prev.coverOffsetX ?? 0) + dx)),
                      coverOffsetY: Math.max(-1, Math.min(1, (prev.coverOffsetY ?? 0) + dy)),
                    }))
                  }
                  onVisualizerCoverZoom={(delta) =>
                    setVisualizer((prev) => ({
                      ...prev,
                      coverScale: Math.max(1, Math.min(3, (prev.coverScale ?? 1) + delta)),
                    }))
                  }
                  onOpenVisualizerTab={() => {
                    setVisualizer((prev) => ({ ...prev, enabled: true }));
                    setActiveTab('visualizer');
                    setActiveTool('visualizer');
                  }}
                  onOpenAutoMontage={() => {
                    setPlayState(false);
                    setAutoError(null);
                    setAutoModalOpen(true);
                  }}
                />
              </div>

              {/* Compact Timeline Toggle on Mobile (keeps Preview + Tool Grid roomy) */}
              {clips.length > 0 && activeTool === null && (
                <button
                  type="button"
                  onClick={() => setShowTimelineMobile((v) => !v)}
                  className="lg:hidden shrink-0 w-full min-h-[38px] px-4 bg-[#1c1314]/86 border-t border-b border-[#e5bd73]/25 text-xs font-extrabold text-[#e5bd73] flex items-center justify-between cursor-pointer"
                >
                  <span>الشريط الزمني للمقاطع ({clips.length})</span>
                  {showTimelineMobile ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              )}

              {/* Timeline: Always visible on desktop; toggleable on mobile when browsing tools */}
              <div
                className={
                  showTimelineMobile && activeTool === null
                    ? 'block shrink-0 max-h-[28dvh] overflow-y-auto lg:max-h-none'
                    : 'hidden lg:block shrink-0'
                }
              >
                <Timeline
                  clips={clips}
                  texts={texts}
                  layers={layers}
                  extraAudio={extraAudio}
                  selectedIndex={selectedIndex}
                  currentTime={currentTime}
                  totalDuration={totalDuration}
                  music={music}
                  musicVolume={musicVolume}
                  musicFx={musicFx}
                  isBusy={Boolean(busyMessage) || exporting}
                  onSelectClip={handleSelectClip}
                  onSeek={(t) => {
                    setPlayState(false);
                    seekTo(t);
                  }}
                  onSplit={handleSplit}
                  onDeleteClip={handleDeleteClip}
                  onMoveClip={handleMoveClip}
                  onTriggerImportVideo={() => videoInputRef.current?.click()}
                  onTriggerImportAudio={() => audioInputRef.current?.click()}
                  onRemoveMusic={handleRemoveMusic}
                  onRemoveExtraAudio={handleRemoveExtraAudio}
                />
              </div>

              {/* Calm Status Feedback */}
              <div
                role="status"
                className={`shrink-0 px-3 sm:px-5 py-1 border-t border-[#e5bd73]/20 bg-[#170f10]/82 text-xs flex items-center gap-2 min-h-[28px] ${
                  statusKind === 'error'
                    ? 'text-[#ff9aa3]'
                    : statusKind === 'success'
                    ? 'text-[#73e0ab]'
                    : 'text-[#e5bd73]'
                }`}
              >
                {busyMessage && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                <span className="truncate">{busyMessage || statusMessage}</span>
              </div>
            </div>

            {/* Right-side / Bottom Tool Area: Either the ultra-simple grid OR the selected tool settings with رجوع & تم */}
            {activeTool !== null && currentToolMeta ? (
              <InspectorPanel
                {...inspectorProps}
                sheetTitle={currentToolMeta.title}
                subTabs={currentToolMeta.subTabs}
                onCloseSheet={() => {
                  setActiveTool(null);
                  setVisualizerDragMode(false);
                  setVisualizerCoverDragMode(false);
                  setCompareBgOriginal(false);
                }}
                onConfirmDone={() => {
                  setActiveTool(null);
                  setVisualizerDragMode(false);
                  setVisualizerCoverDragMode(false);
                  setCompareBgOriginal(false);
                }}
              />
            ) : (
              <div className="flex-1 lg:flex-none lg:w-[400px] min-h-0 flex flex-col border-t lg:border-t-0 lg:border-r border-[#e5bd73]/25 bg-[#170f10]/74">
                <SimpleToolGrid
                  hasClips={clips.length > 0}
                  onSelectTool={handleSelectSimpleTool}
                />
              </div>
            )}
          </main>
        </>
      )}

      <ProjectsModal
        open={projectsOpen}
        hasClips={clips.length > 0 || (visualizer.enabled && Boolean(music || visualizer.bgFile || visualizer.coverFile))}
        projects={savedProjects}
        saving={savingProject}
        loadingId={loadingProjectId}
        onSaveProject={handleSaveProject}
        onLoadProject={handleLoadProject}
        onDeleteProject={handleDeleteProject}
        onClose={() => setProjectsOpen(false)}
      />

      <AutoMontageModal
        open={autoModalOpen}
        existingClipCount={clips.length}
        existingImageCount={autoImages.length}
        existingMusicName={music?.name ?? null}
        defaultDialect={dialect}
        running={autoRunning}
        progressText={autoProgress}
        error={autoError}
        summary={autoSummary}
        canRollback={autoRollbackRef.current !== null}
        onImportVideos={handleImportVideos}
        onImportImages={handleImportAutoImages}
        onImportAudio={handleImportAudio}
        onRunAutoMontage={handleRunAutoMontage}
        onRollbackAll={handleRollbackAutoMontage}
        onApproveExport={() => {
          setAutoModalOpen(false);
          setExportError(null);
          setExportOpen(true);
        }}
        onReviewManually={() => {
          setAutoModalOpen(false);
        }}
        onClearSummary={() => {
          setAutoSummary(null);
          setAutoError(null);
        }}
        onClose={() => {
          if (autoRunning) return;
          setAutoModalOpen(false);
        }}
      />

      <ExportModal
        open={exportOpen}
        aspect={aspect}
        defaultTitle={visualizer.songTitle || ''}
        exporting={exporting}
        progress={exportProgress}
        result={exportResult}
        error={exportError}
        onStartExport={handleStartExport}
        onCancelExport={handleCancelExport}
        onClose={() => {
          if (exporting) return;
          setExportOpen(false);
        }}
      />
    </div>
  );
}
