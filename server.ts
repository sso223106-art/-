import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const DIALECT_INSTRUCTIONS: Record<string, string> = {
  auto:
    'Detect the spoken language or Arabic dialect automatically. Transcribe faithfully in the speaker’s EXACT spoken dialect/language as pronounced. NEVER convert colloquial Arabic dialects into Modern Standard Arabic (الفصحى).',
  msa:
    'The speaker is using Modern Standard Arabic (العربية الفصحى). Transcribe accurately in natural Modern Standard Arabic.',
  egyptian:
    'The speaker is using Egyptian Colloquial Arabic (العامية المصرية). Transcribe verbatim as pronounced (e.g., عايز، إزاي، كده، عشان، دلوقتي، مش، بتاع، أهو، إيه، فين). NEVER convert to Modern Standard Arabic.',
  palestinian:
    'The speaker is using Palestinian Colloquial Arabic (اللهجة الفلسطينية). Transcribe verbatim as pronounced (e.g., بدي، كيف، هيك، عشان، هلقيت، هسا، مش، تبع، شو، وين، يلا). NEVER convert to Modern Standard Arabic.',
  jordanian:
    'The speaker is using Jordanian Colloquial Arabic (اللهجة الأردنية). Transcribe verbatim as pronounced (e.g., بدي، كيف، هيك، هسا، شو، وين، زلمة، كتيير). NEVER convert to Modern Standard Arabic.',
  lebanese:
    'The speaker is using Lebanese Colloquial Arabic (اللهجة اللبنانية). Transcribe verbatim as pronounced (e.g., بدي، كيفك، هيك، هلأ، شو، مش، كتير، منيح). NEVER convert to Modern Standard Arabic.',
  syrian:
    'The speaker is using Syrian Colloquial Arabic (اللهجة السورية). Transcribe verbatim as pronounced (e.g., بدي، شلونك، هيك، هلق، شو، مو، كتير، منيح). NEVER convert to Modern Standard Arabic.',
  iraqi:
    'The speaker is using Iraqi Colloquial Arabic (اللهجة العراقية). Transcribe verbatim as pronounced (e.g., أريد، شلونك، هيج، هسة، شكو ماكو، مو، كلش، آني، چا). NEVER convert to Modern Standard Arabic.',
  gulf:
    'The speaker is using Gulf Colloquial Arabic (اللهجة الخليجية). Transcribe verbatim as pronounced (e.g., أبي، شلونك، چذي، الحين، وايد، شنو، مب، زين). NEVER convert to Modern Standard Arabic.',
  saudi:
    'The speaker is using Saudi Colloquial Arabic (اللهجة السعودية). Transcribe verbatim as pronounced (e.g., أبغى، أبي، كيفك، كذا، الحين، مرّة، وش، مو، تمام، زين). NEVER convert to Modern Standard Arabic.',
  yemeni:
    'The speaker is using Yemeni Colloquial Arabic (اللهجة اليمنية). Transcribe verbatim as pronounced (e.g., أشتي، كيف حالك، هكذا، دحين، قوي، مو، ما). NEVER convert to Modern Standard Arabic.',
  sudanese:
    'The speaker is using Sudanese Colloquial Arabic (اللهجة السودانية). Transcribe verbatim as pronounced (e.g., داير، كيف، كده، هسي، شنو، ما، شديد، زول). NEVER convert to Modern Standard Arabic.',
  libyan:
    'The speaker is using Libyan Colloquial Arabic (اللهجة الليبية). Transcribe verbatim as pronounced (e.g., نبي، شنو، هكي، توا، مش، واجد، باهي). NEVER convert to Modern Standard Arabic.',
  tunisian:
    'The speaker is using Tunisian Colloquial Arabic (اللهجة التونسية). Transcribe verbatim as pronounced (e.g., نحب، شنوة، هكا، توا، برشا، باهي، موش). NEVER convert to Modern Standard Arabic.',
  algerian:
    'The speaker is using Algerian Colloquial Arabic (الدارجة الجزائرية). Transcribe verbatim as pronounced (e.g., حبيت، واش، هكذا، درك، بزاف، ماشي، مليح). NEVER convert to Modern Standard Arabic.',
  moroccan:
    'The speaker is using Moroccan Colloquial Arabic (الدارجة المغربية). Transcribe verbatim as pronounced (e.g., بغيت، شنو، هاكا، دابا، بزاف، ماشي، مزيان، كيداير). NEVER convert to Modern Standard Arabic.',
  english:
    'The speaker is speaking English. Transcribe verbatim in natural spoken English (preserve contractions like gonna, wanna, don’t, it’s if spoken).',
};

interface RawWord {
  w?: unknown;
  s?: unknown;
  e?: unknown;
}

interface RawTranslation {
  text?: unknown;
  s?: unknown;
  e?: unknown;
}

interface TranscribeRequestBody {
  audioBase64?: string;
  mimeType?: string;
  dialect?: string;
  translateTo?: string;
  durationSec?: number;
  chunkOffsetSec?: number;
}

async function runTranscription(body: TranscribeRequestBody) {
  if (!process.env.GEMINI_API_KEY) {
    const err = new Error('مفتاح الخدمة غير مضبوط على الخادم. يرجى إضافته في إعدادات الأسرار.');
    (err as Error & { status?: number }).status = 500;
    throw err;
  }

  const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
  const mimeType = typeof body.mimeType === 'string' ? body.mimeType : 'audio/wav';
  const dialectKey = typeof body.dialect === 'string' && DIALECT_INSTRUCTIONS[body.dialect] ? body.dialect : 'auto';
  const translateTo = body.translateTo === 'en' || body.translateTo === 'ar' ? body.translateTo : 'none';
  const durationSec = Number.isFinite(body.durationSec) && Number(body.durationSec) > 0 ? Number(body.durationSec) : 30;
  const chunkOffsetSec = Number.isFinite(body.chunkOffsetSec) ? Math.max(0, Number(body.chunkOffsetSec)) : 0;

  if (!audioBase64 || audioBase64.length < 100) {
    const err = new Error('المقطع الصوتي فارغ أو غير صالح.');
    (err as Error & { status?: number }).status = 400;
    throw err;
  }

  const allowedMime = ['audio/wav', 'audio/mp3', 'audio/mpeg', 'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/m4a'];
  const safeMime = allowedMime.includes(mimeType) ? mimeType : 'audio/wav';

  const translateInstruction =
    translateTo === 'en'
      ? 'Also return a "translations" array containing natural English subtitle phrases synchronized to each spoken sentence/segment (2 to 5 seconds each), with start "s" and end "e" timestamps in seconds.'
      : translateTo === 'ar'
      ? 'Also return a "translations" array containing natural Arabic subtitle phrases (clear accessible Arabic) synchronized to each spoken sentence/segment (2 to 5 seconds each), with start "s" and end "e" timestamps in seconds.'
      : 'Return an empty array [] for "translations".';

  const systemInstruction = [
    'You are an expert multilingual speech-to-text transcriber specialized in all Arabic dialects (MSA, Egyptian, Palestinian, Jordanian, Lebanese, Syrian, Iraqi, Gulf, Saudi, Yemeni, Sudanese, Libyan, Tunisian, Algerian, Moroccan) and English, with precise word-level timestamps.',
    DIALECT_INSTRUCTIONS[dialectKey],
    'Keep spoken filler words verbatim (such as اه، آه، اها، امم، إمم، ممم، يعني، إيه، طب، uh، um) so the editor can remove them later.',
    translateInstruction,
    'Return ONLY valid JSON matching the schema.',
    'Each item in "words" must have:',
    '- "w": exactly one spoken word (no surrounding punctuation unless essential).',
    '- "s": start time in seconds relative to the start of THIS audio clip (0 <= s < duration).',
    '- "e": end time in seconds relative to the start of THIS audio clip (e > s).',
    'Ensure timestamps are strictly chronological and accurately aligned to the speech cadence. If there is no speech, return {"words": [], "translations": []}.',
  ].join('\n');

  const userPrompt = `Transcribe all spoken words in this ${durationSec.toFixed(2)}-second audio clip with accurate word-level start (s) and end (e) timestamps in seconds between 0 and ${durationSec.toFixed(2)}${translateTo !== 'none' ? ` and provide synchronized ${translateTo === 'en' ? 'English' : 'Arabic'} subtitle translations` : ''}.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: [
      {
        type: 'audio',
        mime_type: safeMime,
        data: audioBase64,
      },
      {
        type: 'text',
        text: userPrompt,
      },
    ],
    system_instruction: systemInstruction,
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          words: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                w: { type: 'string', description: 'Single spoken word in exact original dialect/language' },
                s: { type: 'number', description: 'Start timestamp in seconds relative to clip start' },
                e: { type: 'number', description: 'End timestamp in seconds relative to clip start' },
              },
              required: ['w', 's', 'e'],
            },
          },
          translations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                text: { type: 'string', description: 'Natural translated subtitle phrase' },
                s: { type: 'number', description: 'Start timestamp in seconds' },
                e: { type: 'number', description: 'End timestamp in seconds' },
              },
              required: ['text', 's', 'e'],
            },
          },
        },
        required: ['words'],
      },
    },
  });

  const rawText = (interaction.output_text || '').trim();
  if (!rawText) {
    return { words: [], translations: [] };
  }

  let parsed: { words?: RawWord[]; translations?: RawTranslation[] };
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const startIdx = rawText.indexOf('{');
    const endIdx = rawText.lastIndexOf('}');
    if (startIdx >= 0 && endIdx > startIdx) {
      parsed = JSON.parse(rawText.slice(startIdx, endIdx + 1));
    } else {
      throw new Error('تعذر قراءة نتيجة التفريغ الصوتي.');
    }
  }

  const list = Array.isArray(parsed.words) ? parsed.words : [];
  const words = list
    .map((item) => {
      const w = typeof item.w === 'string' ? item.w.trim() : '';
      const rawS = Number(item.s);
      const rawE = Number(item.e);
      if (!w || !Number.isFinite(rawS)) return null;
      const clampedS = Math.max(0, Math.min(durationSec, rawS));
      const clampedE = Number.isFinite(rawE) ? Math.max(clampedS + 0.08, Math.min(durationSec + 0.25, rawE)) : clampedS + 0.35;
      return {
        w,
        s: Number((chunkOffsetSec + clampedS).toFixed(3)),
        e: Number((chunkOffsetSec + clampedE).toFixed(3)),
      };
    })
    .filter((x): x is { w: string; s: number; e: number } => x !== null)
    .sort((a, b) => a.s - b.s);

  const rawTrList = Array.isArray(parsed.translations) ? parsed.translations : [];
  const translations = rawTrList
    .map((item) => {
      const text = typeof item.text === 'string' ? item.text.trim() : '';
      const rawS = Number(item.s);
      const rawE = Number(item.e);
      if (!text || !Number.isFinite(rawS)) return null;
      const clampedS = Math.max(0, Math.min(durationSec, rawS));
      const clampedE = Number.isFinite(rawE) ? Math.max(clampedS + 0.3, Math.min(durationSec + 0.4, rawE)) : clampedS + 2.5;
      return {
        text,
        s: Number((chunkOffsetSec + clampedS).toFixed(3)),
        e: Number((chunkOffsetSec + clampedE).toFixed(3)),
      };
    })
    .filter((x): x is { text: string; s: number; e: number } => x !== null)
    .sort((a, b) => a.s - b.s);

  return { words, translations };
}

const ALLOWED_FILTERS = [
  'none',
  'grayscale(1)',
  'sepia(0.7)',
  'saturate(1.55) contrast(1.12)',
  'brightness(1.12) sepia(0.22)',
  'hue-rotate(14deg) saturate(1.15) brightness(1.04)',
  'blur(3px)',
];
const ALLOWED_TRANSITIONS = ['none', 'fade', 'slide', 'zoom'];
const ALLOWED_MOTIONS = [
  'none',
  'zoom-in',
  'zoom-out',
  'punch-zoom',
  'shake',
  'pan-right',
  'pan-left',
  'pan-up',
  'pan-down',
  'beat-zoom',
];
const ALLOWED_CAPTION_ANIMS = ['hi', 'pop', 'one', 'box', 'none'];
const ALLOWED_ASPECTS = ['1080x1920', '1080x1350', '1920x1080', '1080x1080'];
const ALLOWED_VIZ_STYLES = [
  'golden-rays',
  'fire-ring',
  'water-waves',
  'color-smoke',
  'rain-city',
  'galaxy-stars',
  'glass-bars',
  'neon-threads',
  'rose-petals',
  'particle-heart',
];

const STYLE_LABELS: Record<string, string> = {
  'sad-song': 'أغنية حزينة (إيقاع هادئ، تلاشي ناعم، ألوان دافئة أو سينمائية هادئة، rain-city أو color-smoke أو water-waves، لا تحذف الصمت أبداً)',
  hype: 'حماسي وسريع (قص متزامن مع إيقاع الأغنية، Punch Zoom أو Beat Zoom، ألوان قوية، انتقالات زوم/انزلاق، fire-ring أو glass-bars أو neon-threads، لا تحذف الصمت من الأغاني)',
  romantic: 'رومانسي حالم (إضاءة دافئة، تلاشي ناعم، حركة زوم إن بطيئة، particle-heart أو rose-petals أو golden-rays حول الصورة، لا تحذف الصمت من الأغاني)',
  'social-talk': 'فيديو كلام للسوشيال (مقاس ريلز 9:16، حذف الصمت والكلمات الزائدة، تفعيل الكابشن التلقائي المتفاعل، خفض الموسيقى تلقائياً أثناء الكلام autoDuck=true)',
  custom: 'مخصص حسب طلب المستخدم بالعربي',
};

interface AutoMontageRequestBody {
  style?: string;
  prompt?: string;
  media?: Array<{
    id?: string;
    kind?: string;
    name?: string;
    duration?: number;
    width?: number;
    height?: number;
    thumbBase64?: string;
  }>;
  hasMusic?: boolean;
  musicName?: string;
  musicDuration?: number;
  bpm?: number;
  beatCount?: number;
  dialect?: string;
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safeHex(val: unknown, fallback: string): string {
  const s = typeof val === 'string' ? val.trim() : '';
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
}

function parseJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const startIdx = trimmed.indexOf('{');
    const endIdx = trimmed.lastIndexOf('}');
    if (startIdx >= 0 && endIdx > startIdx) {
      return JSON.parse(trimmed.slice(startIdx, endIdx + 1)) as Record<string, unknown>;
    }
    throw new Error('تعذر قراءة خطة المونتاج من الذكاء الاصطناعي.');
  }
}

async function runAutoMontagePlan(body: AutoMontageRequestBody) {
  if (!process.env.GEMINI_API_KEY) {
    const err = new Error('مفتاح الخدمة غير مضبوط على الخادم. يرجى إضافته في إعدادات الأسرار.');
    (err as Error & { status?: number }).status = 500;
    throw err;
  }

  const style = typeof body.style === 'string' && STYLE_LABELS[body.style] ? body.style : 'custom';
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 800) : '';
  const mediaList = Array.isArray(body.media) ? body.media.slice(0, 12) : [];
  const hasMusic = Boolean(body.hasMusic);
  const musicName = typeof body.musicName === 'string' ? body.musicName.slice(0, 120) : '';
  const musicDuration = clampNum(body.musicDuration, 0, 3600, 0);
  const bpm = clampNum(body.bpm, 0, 260, 0);
  const beatCount = clampNum(body.beatCount, 0, 2000, 0);

  if (mediaList.length === 0 && !hasMusic) {
    const err = new Error('أضيفي فيديو أو صورة أو أغنية أولاً قبل بدء المونتاج التلقائي.');
    (err as Error & { status?: number }).status = 400;
    throw err;
  }

  const mediaSummary = mediaList.map((m, idx) => ({
    index: idx,
    kind: m.kind === 'image' ? 'image' : 'video',
    name: String(m.name || `item_${idx + 1}`).slice(0, 80),
    durationSec: Number(clampNum(m.duration, 0, 3600, 0).toFixed(2)),
    size: `${clampNum(m.width, 0, 8000, 0)}x${clampNum(m.height, 0, 8000, 0)}`,
  }));

  const systemInstruction = [
    'You are an expert Arabic short-form video director for the app "مونتاج غزال".',
    'Create a REAL, executable editing plan strictly using the app tools described in the JSON schema.',
    'CRITICAL RULES:',
    '1. If the style is sad-song, hype, or romantic (OR the user is making a music/song video), set contentKind="song", removeSilence=false, removeFillers=false, NEVER remove silence or filler words from songs/singing!',
    '2. Only set contentKind="speech" and removeSilence=true, removeFillers=true, showCaptions=true, autoDuck=true when making a spoken social video (e.g., social-talk or user clearly requests speech/talking video).',
    '3. Keep artistName as "غزال" unless the user explicitly asked for another artist name.',
    '4. openingTitle must be a short, tasteful Arabic title (2 to 5 words) matching the mood/prompt/media.',
    '5. summaryArabic and stepsArabic must be clear, friendly Arabic sentences summarizing the real edits performed.',
    '6. Choose harmonious colors (hex #RRGGBB) matching the mood.',
    '7. clipOrder: select the best media indices (0-based within the provided media array). If mediaList is empty (music only), return clipOrder: []. For videos, keep startSec >= 0 and endSec <= durationSec with endSec - startSec >= 1.5.',
    '8. Return ONLY valid JSON matching the schema.',
  ].join('\n');

  const userLines = [
    `Selected style: ${style} — ${STYLE_LABELS[style]}`,
    prompt ? `User Arabic request: ${prompt}` : 'User Arabic request: (none, follow the selected style)',
    `Music attached: ${hasMusic ? `YES (${musicName || 'audio'}, duration ${musicDuration.toFixed(1)}s, BPM ${bpm}, beats ${beatCount})` : 'NO'}`,
    `Media items (${mediaSummary.length}): ${JSON.stringify(mediaSummary)}`,
    'Inspect any attached thumbnails to choose the best visual order and matching color palette/title.',
  ];

  const inputBlocks: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; mime_type: string; data: string }
  > = [];

  // Attach up to 6 compact thumbnails so Gemini actually sees the footage
  let thumbCount = 0;
  for (let i = 0; i < mediaList.length && thumbCount < 6; i++) {
    const rawThumb = mediaList[i]?.thumbBase64;
    if (typeof rawThumb === 'string' && rawThumb.length > 80 && rawThumb.length < 350_000) {
      inputBlocks.push({
        type: 'text',
        text: `Thumbnail for media index ${i} (${mediaSummary[i].kind}: ${mediaSummary[i].name})`,
      });
      inputBlocks.push({
        type: 'image',
        mime_type: 'image/jpeg',
        data: rawThumb,
      });
      thumbCount++;
    }
  }
  inputBlocks.push({ type: 'text', text: userLines.join('\n') });

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: inputBlocks,
    system_instruction: systemInstruction,
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          contentKind: { type: 'string', enum: ['song', 'speech', 'mixed'] },
          summaryArabic: { type: 'string' },
          stepsArabic: { type: 'array', items: { type: 'string' } },
          openingTitle: { type: 'string' },
          artistName: { type: 'string' },
          showCaptions: { type: 'boolean' },
          captionAnim: { type: 'string', enum: ALLOWED_CAPTION_ANIMS },
          removeSilence: { type: 'boolean' },
          removeFillers: { type: 'boolean' },
          cutToBeats: { type: 'boolean' },
          aspect: { type: 'string', enum: ALLOWED_ASPECTS },
          filter: { type: 'string', enum: ALLOWED_FILTERS },
          transition: { type: 'string', enum: ALLOWED_TRANSITIONS },
          cameraMotion: { type: 'string', enum: ALLOWED_MOTIONS },
          motionIntensity: { type: 'number' },
          motionSpeed: { type: 'number' },
          musicFxEnabled: { type: 'boolean' },
          beatZoom: { type: 'boolean' },
          flash: { type: 'boolean' },
          shake: { type: 'boolean' },
          colorShift: { type: 'boolean' },
          particles: { type: 'boolean' },
          autoDuck: { type: 'boolean' },
          videoVolume: { type: 'number' },
          musicVolume: { type: 'number' },
          visualizer: {
            type: 'object',
            properties: {
              enabled: { type: 'boolean' },
              style: { type: 'string', enum: ALLOWED_VIZ_STYLES },
              color: { type: 'string' },
              color2: { type: 'string' },
              useGradient: { type: 'boolean' },
              scale: { type: 'number' },
              y: { type: 'number' },
              opacity: { type: 'number' },
            },
            required: ['enabled', 'style', 'color', 'color2', 'useGradient', 'scale', 'y', 'opacity'],
          },
          clipOrder: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                mediaIndex: { type: 'integer' },
                startSec: { type: 'number' },
                endSec: { type: 'number' },
                speed: { type: 'number' },
                reason: { type: 'string' },
              },
              required: ['mediaIndex', 'startSec', 'endSec', 'speed', 'reason'],
            },
          },
        },
        required: [
          'contentKind',
          'summaryArabic',
          'stepsArabic',
          'openingTitle',
          'artistName',
          'showCaptions',
          'captionAnim',
          'removeSilence',
          'removeFillers',
          'cutToBeats',
          'aspect',
          'filter',
          'transition',
          'cameraMotion',
          'motionIntensity',
          'motionSpeed',
          'musicFxEnabled',
          'beatZoom',
          'flash',
          'shake',
          'colorShift',
          'particles',
          'autoDuck',
          'videoVolume',
          'musicVolume',
          'visualizer',
          'clipOrder',
        ],
      },
    },
  });

  const rawText = (interaction.output_text || '').trim();
  if (!rawText) {
    throw new Error('لم يُرجع الذكاء الاصطناعي خطة مونتاج.');
  }

  const parsed = parseJsonObject(rawText);
  const rawViz = (parsed.visualizer && typeof parsed.visualizer === 'object'
    ? parsed.visualizer
    : {}) as Record<string, unknown>;

  const rawKind = String(parsed.contentKind || '');
  const contentKind =
    rawKind === 'speech' || rawKind === 'mixed' || rawKind === 'song'
      ? rawKind
      : style === 'social-talk'
      ? 'speech'
      : 'song';

  // Hard safety rule: NEVER remove silence/fillers on song styles/contentKind
  const isSongStyle = style === 'sad-song' || style === 'hype' || style === 'romantic' || contentKind === 'song';
  const safeRemoveSilence = isSongStyle ? false : Boolean(parsed.removeSilence);
  const safeRemoveFillers = isSongStyle ? false : Boolean(parsed.removeFillers);

  const rawOrder = Array.isArray(parsed.clipOrder) ? parsed.clipOrder : [];
  const clipOrder = rawOrder
    .map((item) => {
      const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const mediaIndex = Math.floor(Number(rec.mediaIndex));
      if (!Number.isFinite(mediaIndex) || mediaIndex < 0 || mediaIndex >= mediaList.length) return null;
      const meta = mediaSummary[mediaIndex];
      const maxDur = meta.kind === 'video' ? Math.max(0.5, meta.durationSec) : 30;
      const s = clampNum(rec.startSec, 0, Math.max(0, maxDur - 0.5), 0);
      const e = clampNum(rec.endSec, s + 0.5, maxDur, maxDur);
      return {
        mediaIndex,
        startSec: Number(s.toFixed(2)),
        endSec: Number(e.toFixed(2)),
        speed: Number(clampNum(rec.speed, 0.5, 2.0, 1).toFixed(2)),
        reason: typeof rec.reason === 'string' ? rec.reason.slice(0, 140) : '',
      };
    })
    .filter((x): x is { mediaIndex: number; startSec: number; endSec: number; speed: number; reason: string } => x !== null);

  return {
    contentKind,
    summaryArabic:
      typeof parsed.summaryArabic === 'string' && parsed.summaryArabic.trim()
        ? parsed.summaryArabic.trim()
        : 'تم إعداد خطة مونتاج متكاملة وتنفيذها على التايم لاين.',
    stepsArabic: Array.isArray(parsed.stepsArabic)
      ? parsed.stepsArabic.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 8)
      : [],
    openingTitle:
      typeof parsed.openingTitle === 'string' ? parsed.openingTitle.trim().slice(0, 60) : '',
    artistName:
      typeof parsed.artistName === 'string' && parsed.artistName.trim()
        ? parsed.artistName.trim().slice(0, 40)
        : 'غزال',
    showCaptions: Boolean(parsed.showCaptions),
    captionAnim: ALLOWED_CAPTION_ANIMS.includes(String(parsed.captionAnim)) ? parsed.captionAnim : 'hi',
    removeSilence: safeRemoveSilence,
    removeFillers: safeRemoveFillers,
    cutToBeats: Boolean(parsed.cutToBeats),
    aspect: ALLOWED_ASPECTS.includes(String(parsed.aspect)) ? parsed.aspect : '1080x1920',
    filter: ALLOWED_FILTERS.includes(String(parsed.filter)) ? parsed.filter : 'none',
    transition: ALLOWED_TRANSITIONS.includes(String(parsed.transition)) ? parsed.transition : 'fade',
    cameraMotion: ALLOWED_MOTIONS.includes(String(parsed.cameraMotion)) ? parsed.cameraMotion : 'zoom-in',
    motionIntensity: clampNum(parsed.motionIntensity, 0.1, 1, 0.45),
    motionSpeed: clampNum(parsed.motionSpeed, 0.4, 2, 1),
    musicFxEnabled: Boolean(parsed.musicFxEnabled),
    beatZoom: Boolean(parsed.beatZoom),
    flash: Boolean(parsed.flash),
    shake: Boolean(parsed.shake),
    colorShift: Boolean(parsed.colorShift),
    particles: Boolean(parsed.particles),
    autoDuck: Boolean(parsed.autoDuck),
    videoVolume: clampNum(parsed.videoVolume, 0, 1, isSongStyle ? 0.35 : 1),
    musicVolume: clampNum(parsed.musicVolume, 0, 1, isSongStyle ? 0.9 : 0.3),
    visualizer: {
      enabled: Boolean(rawViz.enabled),
      style: ALLOWED_VIZ_STYLES.includes(String(rawViz.style)) ? rawViz.style : 'golden-rays',
      color: safeHex(rawViz.color, '#e5bd73'),
      color2: safeHex(rawViz.color2, '#d86d84'),
      useGradient: rawViz.useGradient !== false,
      scale: clampNum(rawViz.scale, 0.4, 1.5, 0.95),
      y: clampNum(rawViz.y, 0.15, 0.88, 0.52),
      opacity: clampNum(rawViz.opacity, 0.2, 1, 0.92),
    },
    clipOrder,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/transcribe', async (req, res) => {
    try {
      const result = await runTranscription(req.body || {});
      res.json(result);
    } catch (error) {
      const err = error as Error & { status?: number; code?: number };
      const status = typeof err.status === 'number' ? err.status : typeof err.code === 'number' ? err.code : 500;
      const msg = err.message || '';
      if (status === 403 || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        res.status(status === 403 ? 403 : 400).json({
          error: 'تعذر التحقق من مفتاح الخدمة. يرجى مراجعة إعدادات الأسرار في اللوحة.',
        });
        return;
      }
      if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'تم تجاوز حد الاستخدام الحالي لخدمة التفريغ الصوتي. حاولي بعد قليل.',
        });
        return;
      }
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: msg || 'حدث خطأ أثناء إنشاء الكابشن التلقائي.',
      });
    }
  });

  app.post('/api/auto-montage', async (req, res) => {
    try {
      const plan = await runAutoMontagePlan(req.body || {});
      res.json({ plan });
    } catch (error) {
      const err = error as Error & { status?: number; code?: number };
      const status = typeof err.status === 'number' ? err.status : typeof err.code === 'number' ? err.code : 500;
      const msg = err.message || '';
      if (status === 403 || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        res.status(status === 403 ? 403 : 400).json({
          error: 'تعذر التحقق من مفتاح الخدمة. يرجى مراجعة إعدادات الأسرار في اللوحة.',
        });
        return;
      }
      if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'تم تجاوز حد الاستخدام الحالي للذكاء الاصطناعي. حاولي بعد قليل.',
        });
        return;
      }
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: msg || 'حدث خطأ أثناء إعداد خطة المونتاج التلقائي.',
      });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (base === 'sw.js') {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Service-Worker-Allowed', '/');
          } else if (base === 'manifest.json') {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
          } else if (base === 'index.html') {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ghazal Montage server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
