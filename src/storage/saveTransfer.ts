import type {
  AchievementProgressState,
  DailyFortuneState,
  DailyQuestsState,
  FeihuaProgressState,
  JudgeMode,
  LevelRating,
  MasteredRecord,
  PackProgressState,
  PlayerStats,
  SaveData,
  ScrollProgressState,
  ThemeId,
} from '../types.ts';
import { findEntryInPacks } from '../data/registry.ts';
import {
  computeDailyStreak,
  getRankInfo,
  getTodayDateKey,
  getTotalClearedCount,
  INITIAL_HINTS,
} from '../sim/progression.ts';
import { normalizeSaveData, persistSaveData } from './save.ts';

export const SAVE_APP_ID = 'word-cross' as const;
export const SAVE_SCHEMA_VERSION = 1 as const;
export const SAVE_CODE_PREFIX_V1 = 'WORDC1:';
export const SAVE_CODE_PREFIX_V2 = 'WORDC2:';
export const SAVE_CODE_PREFIX = SAVE_CODE_PREFIX_V2;

export interface SaveSummary {
  rankName: string;
  totalCleared: number;
  wordbookCount: number;
  dailyCount: number;
  dailyStreak: number;
  hints: number;
  coins: number;
  activePackId: string;
}

export interface SaveEnvelope {
  app: typeof SAVE_APP_ID;
  schemaVersion: typeof SAVE_SCHEMA_VERSION;
  exportedAt: string;
  checksum: string;
  summary: SaveSummary;
  data: SaveData;
}

export interface ParsedSaveImport {
  envelope: SaveEnvelope;
  data: SaveData;
  summary: SaveSummary;
  exportedAt: string;
}

export type ParseSaveResult =
  | { ok: true; parsed: ParsedSaveImport }
  | { ok: false; error: string };

type LevelRangeItem = number | [number, number];

interface SlimPackV2 {
  c?: number;
  d?: LevelRangeItem[];
  p?: Record<string, string>;
  s?: number;
  r?: Record<number, LevelRating>;
}

interface SlimDailyV2 {
  d?: string[];
  a?: string;
  p?: Record<string, string>;
  s?: number;
}

interface SlimScrollV2 {
  u?: number;
  d?: number[];
  r?: Record<number, LevelRating>;
}

interface SlimFeihuaV2 {
  u?: number;
  d?: number[];
  r?: Record<number, LevelRating>;
}

/**
 * Slim wordbook tuple:
 * - Dictionary-matched entry: [text, masteredAt] or [text, masteredAt, count] or [text, masteredAt, count, packId]
 * - Custom / non-catalog entry: [text, masteredAt, count, packId, meaning, origin, tag, key?]
 */
type SlimWordEntryV2 =
  | [string, number]
  | [string, number, number]
  | [string, number, number, string]
  | [string, number, number, string, string, string, string]
  | [string, number, number, string, string, string, string, string];

interface SlimWordCrossV2 {
  a: typeof SAVE_APP_ID;
  t: number;
  ap?: string;
  fs?: SaveData['fontSize'];
  m?: 1;
  h?: number;
  cn?: number;
  dl?: SlimDailyV2;
  pk?: Record<string, SlimPackV2>;
  wb?: SlimWordEntryV2[];
  th?: ThemeId;
  cm?: SaveData['clueMode'];
  jm?: JudgeMode;
  ed?: 1;
  ob?: 1;
  rm?: 1;
  am?: 1;
  ut?: ThemeId[];
  si?: string[];
  es?: string[];
  sc?: Record<string, SlimScrollV2>;
  fh?: Record<string, SlimFeihuaV2>;
  dq?: DailyQuestsState;
  df?: DailyFortuneState;
  mw?: Record<string, number>;
  ac?: Record<string, [number, 0 | 1]>;
  fv?: string[];
  st?: Partial<PlayerStats>;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

/**
 * Deterministic FNV-1a 32-bit checksum (8 lowercase hex chars) over UTF-8 bytes of the string.
 */
export function computeFnv1a32Hex(input: string): string {
  const bytes = textEncoder.encode(input);
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function buildSaveSummary(save: SaveData): SaveSummary {
  const totalCleared = getTotalClearedCount(save);
  const rank = getRankInfo(totalCleared);
  const todayKey = getTodayDateKey();
  return {
    rankName: rank.current.name,
    totalCleared,
    wordbookCount: Object.keys(save.wordbook).length,
    dailyCount: save.daily.completedDates.length,
    dailyStreak: computeDailyStreak(save.daily.completedDates, todayKey),
    hints: save.hints,
    coins: save.coins,
    activePackId: save.activePackId,
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(encoded: string): Uint8Array | null {
  const cleaned = encoded.replace(/\s+/g, '');
  if (!cleaned || !/^[A-Za-z0-9\-_]+$/.test(cleaned)) return null;
  const normalized = cleaned.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function isDeflateRawSupported(): boolean {
  return typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
}

async function transformDeflateRaw(
  bytes: Uint8Array,
  mode: 'compress' | 'decompress',
): Promise<Uint8Array> {
  const input = new Uint8Array(bytes.byteLength);
  input.set(bytes);
  const stream =
    mode === 'compress'
      ? new CompressionStream('deflate-raw')
      : new DecompressionStream('deflate-raw');
  const transformed = new Blob([input])
    .stream()
    .pipeThrough(stream as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  const buf = await new Response(transformed).arrayBuffer();
  return new Uint8Array(buf);
}

function compressLevelList(levels: number[]): LevelRangeItem[] {
  if (levels.length === 0) return [];
  const sorted = Array.from(new Set(levels)).sort((a, b) => a - b);
  const out: LevelRangeItem[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i];
    if (cur === prev + 1) {
      prev = cur;
    } else {
      out.push(start === prev ? start : [start, prev]);
      start = cur;
      prev = cur;
    }
  }
  out.push(start === prev ? start : [start, prev]);
  return out;
}

function expandLevelList(items: unknown): number[] {
  if (!Array.isArray(items)) return [];
  const out: number[] = [];
  for (const item of items) {
    if (typeof item === 'number' && Number.isFinite(item) && item >= 1) {
      out.push(Math.floor(item));
    } else if (Array.isArray(item) && item.length === 2) {
      const a = Math.floor(Number(item[0]));
      const b = Math.floor(Number(item[1]));
      if (Number.isFinite(a) && Number.isFinite(b) && a >= 1 && b >= a && b - a <= 100_000) {
        for (let lv = a; lv <= b; lv++) out.push(lv);
      }
    }
  }
  return out;
}

function slimWordCrossData(save: SaveData, exportedAtMs: number): SlimWordCrossV2 {
  const normalized = normalizeSaveData(save);
  const slim: SlimWordCrossV2 = {
    a: SAVE_APP_ID,
    t: Math.floor(exportedAtMs),
  };
  if (normalized.activePackId !== 'idioms') slim.ap = normalized.activePackId;
  if (normalized.fontSize !== 'large') slim.fs = normalized.fontSize;
  if (normalized.muted) slim.m = 1;
  if (normalized.hints !== INITIAL_HINTS) slim.h = normalized.hints;
  if (normalized.coins !== 0) slim.cn = normalized.coins;

  // Daily (streak is derived from completedDates in normalizeSaveData)
  const dailyOut: SlimDailyV2 = {};
  if (normalized.daily.completedDates.length > 0) {
    dailyOut.d = normalized.daily.completedDates;
  }
  if (normalized.daily.activeDate) {
    dailyOut.a = normalized.daily.activeDate;
  }
  if (Object.keys(normalized.daily.placements).length > 0) {
    dailyOut.p = normalized.daily.placements;
  }
  if (normalized.daily.puzzleSeed !== undefined) {
    dailyOut.s = normalized.daily.puzzleSeed;
  }
  if (Object.keys(dailyOut).length > 0) {
    slim.dl = dailyOut;
  }

  // Packs (omit packs at default state; unlockedLevel & activeLevel are derived)
  const packsOut: Record<string, SlimPackV2> = {};
  let hasNonDefaultPack = false;
  for (const [packId, pk] of Object.entries(normalized.packs)) {
    const pSlim: SlimPackV2 = {};
    if (pk.currentLevel !== 1) pSlim.c = pk.currentLevel;
    if (pk.completedLevels.length > 0) pSlim.d = compressLevelList(pk.completedLevels);
    if (Object.keys(pk.placements).length > 0) pSlim.p = pk.placements;
    if (pk.puzzleSeed !== undefined && Object.keys(pk.placements).length > 0) pSlim.s = pk.puzzleSeed;
    if (pk.ratings && Object.keys(pk.ratings).length > 0) pSlim.r = pk.ratings;
    if (Object.keys(pSlim).length > 0) {
      packsOut[packId] = pSlim;
      hasNonDefaultPack = true;
    }
  }
  if (hasNonDefaultPack) {
    slim.pk = packsOut;
  }

  // Extended mature progression fields (omit defaults to keep save code tiny)
  if (normalized.theme !== 'xuan') slim.th = normalized.theme;
  if (normalized.clueMode !== 'meaning') slim.cm = normalized.clueMode;
  if (normalized.judgeMode !== 'immediate') slim.jm = normalized.judgeMode;
  if (normalized.examDecoys) slim.ed = 1;
  if (normalized.onboardingDone) slim.ob = 1;
  if (normalized.reducedMotion) slim.rm = 1;
  if (normalized.ambientMusic) slim.am = 1;
  if (normalized.unlockedThemes.length > 2) slim.ut = normalized.unlockedThemes;
  if (normalized.studyItems.length > 1) slim.si = normalized.studyItems;
  if (
    normalized.equippedStudyItems.length !== 1 ||
    normalized.equippedStudyItems[0] !== 'duan_inkstone'
  ) {
    slim.es = normalized.equippedStudyItems;
  }

  const scEntries = Object.entries(normalized.scrolls);
  if (scEntries.length > 0) {
    const scOut: Record<string, SlimScrollV2> = {};
    for (const [sid, sv] of scEntries) {
      if (sv.completedChapters.length === 0 && sv.unlockedChapter <= 1) continue;
      const item: SlimScrollV2 = {};
      if (sv.unlockedChapter > 1) item.u = sv.unlockedChapter;
      if (sv.completedChapters.length > 0) item.d = sv.completedChapters;
      if (Object.keys(sv.ratings).length > 0) item.r = sv.ratings;
      scOut[sid] = item;
    }
    if (Object.keys(scOut).length > 0) slim.sc = scOut;
  }

  const fhEntries = Object.entries(normalized.feihua);
  if (fhEntries.length > 0) {
    const fhOut: Record<string, SlimFeihuaV2> = {};
    for (const [ch, fv] of fhEntries) {
      if (fv.completedTiers.length === 0 && fv.unlockedTier <= 1) continue;
      const item: SlimFeihuaV2 = {};
      if (fv.unlockedTier > 1) item.u = fv.unlockedTier;
      if (fv.completedTiers.length > 0) item.d = fv.completedTiers;
      if (Object.keys(fv.ratings).length > 0) item.r = fv.ratings;
      fhOut[ch] = item;
    }
    if (Object.keys(fhOut).length > 0) slim.fh = fhOut;
  }

  if (normalized.dailyQuests.dateKey && normalized.dailyQuests.items.length > 0) {
    slim.dq = normalized.dailyQuests;
  }
  if (normalized.dailyFortune.drawn && normalized.dailyFortune.dateKey) {
    slim.df = normalized.dailyFortune;
  }
  if (Object.keys(normalized.mistakeWords).length > 0) {
    slim.mw = normalized.mistakeWords;
  }

  const acEntries = Object.entries(normalized.achievements);
  if (acEntries.length > 0) {
    const acOut: Record<string, [number, 0 | 1]> = {};
    for (const [aid, av] of acEntries) {
      acOut[aid] = [av.unlockedAt, av.claimed ? 1 : 0];
    }
    slim.ac = acOut;
  }

  if (normalized.favorites.length > 0) {
    slim.fv = normalized.favorites;
  }

  const st = normalized.stats;
  const stSlim: Partial<PlayerStats> = {};
  if (st.totalWordsSolved > 0) stSlim.totalWordsSolved = st.totalWordsSolved;
  if (st.totalMistakes > 0) stSlim.totalMistakes = st.totalMistakes;
  if (st.flawlessLevels > 0) stSlim.flawlessLevels = st.flawlessLevels;
  if (st.maxCombo > 0) stSlim.maxCombo = st.maxCombo;
  if (st.rushBestScore > 0) stSlim.rushBestScore = st.rushBestScore;
  if (st.rushBestStreak > 0) stSlim.rushBestStreak = st.rushBestStreak;
  if (st.rushGamesPlayed > 0) stSlim.rushGamesPlayed = st.rushGamesPlayed;
  if (st.totalHintsUsed > 0) stSlim.totalHintsUsed = st.totalHintsUsed;
  if (st.dualIntersections > 0) stSlim.dualIntersections = st.dualIntersections;
  if (st.examLevelsCleared > 0) stSlim.examLevelsCleared = st.examLevelsCleared;
  if (st.feihuaCleared > 0) stSlim.feihuaCleared = st.feihuaCleared;
  if (st.reviewCleared > 0) stSlim.reviewCleared = st.reviewCleared;
  if (Object.keys(stSlim).length > 0) {
    slim.st = stSlim;
  }

  // Wordbook: reference built-in pack catalog whenever entry matches verbatim (huge size reduction!)
  const wbEntries = Object.entries(normalized.wordbook);
  if (wbEntries.length > 0) {
    const wbOut: SlimWordEntryV2[] = [];
    for (const [key, rec] of wbEntries) {
      const catalog = findEntryInPacks(rec.text);
      const matchesCatalog =
        catalog !== null &&
        key === rec.text &&
        catalog.entry.meaning === rec.meaning &&
        (catalog.entry.origin ?? '') === (rec.origin ?? '') &&
        (catalog.entry.tag ?? '') === (rec.tag ?? '');

      if (matchesCatalog) {
        if (rec.packId !== catalog.packId) {
          wbOut.push([rec.text, rec.masteredAt, rec.count, rec.packId]);
        } else if (rec.count !== 1) {
          wbOut.push([rec.text, rec.masteredAt, rec.count]);
        } else {
          wbOut.push([rec.text, rec.masteredAt]);
        }
      } else if (key !== rec.text) {
        wbOut.push([
          rec.text,
          rec.masteredAt,
          rec.count,
          rec.packId,
          rec.meaning,
          rec.origin ?? '',
          rec.tag ?? '',
          key,
        ]);
      } else {
        wbOut.push([
          rec.text,
          rec.masteredAt,
          rec.count,
          rec.packId,
          rec.meaning,
          rec.origin ?? '',
          rec.tag ?? '',
        ]);
      }
    }
    slim.wb = wbOut;
  }

  return slim;
}

function expandWordCrossV2(raw: Record<string, unknown>): {
  data: SaveData;
  exportedAt: string;
} | null {
  if (raw.a !== SAVE_APP_ID) return null;

  const packs: Record<string, PackProgressState> = {};
  if (raw.pk && typeof raw.pk === 'object' && !Array.isArray(raw.pk)) {
    for (const [packId, pRaw] of Object.entries(raw.pk as Record<string, unknown>)) {
      if (!pRaw || typeof pRaw !== 'object' || Array.isArray(pRaw)) continue;
      const po = pRaw as Record<string, unknown>;
      const completedLevels = expandLevelList(po.d);
      const currentLevel = po.c === undefined ? 1 : Math.max(1, Math.floor(Number(po.c) || 1));
      const maxCleared = completedLevels.length > 0 ? completedLevels[completedLevels.length - 1] : 0;
      packs[packId] = {
        currentLevel,
        unlockedLevel: Math.max(1, maxCleared + 1),
        completedLevels,
        activeLevel: currentLevel,
        placements:
          po.p && typeof po.p === 'object' && !Array.isArray(po.p)
            ? (po.p as Record<string, string>)
            : {},
        puzzleSeed: typeof po.s === 'number' ? po.s : undefined,
        ratings:
          po.r && typeof po.r === 'object' && !Array.isArray(po.r)
            ? (po.r as Record<number, LevelRating>)
            : {},
      };
    }
  }

  const dl =
    raw.dl && typeof raw.dl === 'object' && !Array.isArray(raw.dl)
      ? (raw.dl as Record<string, unknown>)
      : null;

  const wordbook: Record<string, MasteredRecord> = {};
  if (Array.isArray(raw.wb)) {
    for (const item of raw.wb) {
      if (!Array.isArray(item) || item.length < 2) continue;
      const text = typeof item[0] === 'string' ? item[0] : '';
      const masteredAt = Number(item[1]);
      if (!text || !Number.isFinite(masteredAt)) continue;
      const count = item.length >= 3 ? Math.max(1, Math.floor(Number(item[2]) || 1)) : 1;

      if (item.length >= 7) {
        const packId = typeof item[3] === 'string' ? item[3] : 'idioms';
        const meaning = typeof item[4] === 'string' ? item[4] : '';
        const origin = typeof item[5] === 'string' && item[5] ? item[5] : undefined;
        const tag = typeof item[6] === 'string' && item[6] ? item[6] : undefined;
        const key = typeof item[7] === 'string' && item[7] ? item[7] : text;
        const rec: MasteredRecord = { text, meaning, packId, masteredAt, count };
        if (origin) rec.origin = origin;
        if (tag) rec.tag = tag;
        wordbook[key] = rec;
      } else {
        const catalog = findEntryInPacks(text);
        if (!catalog) continue;
        const packId =
          item.length >= 4 && typeof item[3] === 'string' ? item[3] : catalog.packId;
        const rec: MasteredRecord = {
          text: catalog.entry.text,
          meaning: catalog.entry.meaning,
          packId,
          masteredAt,
          count,
        };
        if (catalog.entry.origin) rec.origin = catalog.entry.origin;
        if (catalog.entry.tag) rec.tag = catalog.entry.tag;
        wordbook[text] = rec;
      }
    }
  }

  const scrolls: Record<string, ScrollProgressState> = {};
  if (raw.sc && typeof raw.sc === 'object' && !Array.isArray(raw.sc)) {
    for (const [sid, sRaw] of Object.entries(raw.sc as Record<string, unknown>)) {
      if (!sRaw || typeof sRaw !== 'object' || Array.isArray(sRaw)) continue;
      const so = sRaw as Record<string, unknown>;
      scrolls[sid] = {
        unlockedChapter: typeof so.u === 'number' ? so.u : 1,
        completedChapters: Array.isArray(so.d) ? (so.d as number[]) : [],
        ratings:
          so.r && typeof so.r === 'object' && !Array.isArray(so.r)
            ? (so.r as Record<number, LevelRating>)
            : {},
      };
    }
  }

  const feihua: Record<string, FeihuaProgressState> = {};
  if (raw.fh && typeof raw.fh === 'object' && !Array.isArray(raw.fh)) {
    for (const [ch, fRaw] of Object.entries(raw.fh as Record<string, unknown>)) {
      if (!fRaw || typeof fRaw !== 'object' || Array.isArray(fRaw)) continue;
      const fo = fRaw as Record<string, unknown>;
      feihua[ch] = {
        unlockedTier: typeof fo.u === 'number' ? fo.u : 1,
        completedTiers: Array.isArray(fo.d) ? (fo.d as number[]) : [],
        ratings:
          fo.r && typeof fo.r === 'object' && !Array.isArray(fo.r)
            ? (fo.r as Record<number, LevelRating>)
            : {},
      };
    }
  }

  const achievements: Record<string, AchievementProgressState> = {};
  if (raw.ac && typeof raw.ac === 'object' && !Array.isArray(raw.ac)) {
    for (const [aid, aRaw] of Object.entries(raw.ac as Record<string, unknown>)) {
      if (Array.isArray(aRaw) && aRaw.length >= 2) {
        achievements[aid] = {
          unlockedAt: Number(aRaw[0]) || Date.now(),
          claimed: Boolean(aRaw[1]),
        };
      }
    }
  }

  const data = normalizeSaveData({
    version: 1,
    activePackId: typeof raw.ap === 'string' ? raw.ap : 'idioms',
    fontSize: (raw.fs as SaveData['fontSize'] | undefined) ?? 'large',
    muted: Boolean(raw.m),
    hints: raw.h === undefined ? INITIAL_HINTS : Number(raw.h),
    coins: raw.cn === undefined ? 0 : Number(raw.cn),
    daily: {
      completedDates: Array.isArray(dl?.d) ? (dl.d as string[]) : [],
      streak: 0,
      activeDate: typeof dl?.a === 'string' ? dl.a : '',
      placements:
        dl?.p && typeof dl.p === 'object' && !Array.isArray(dl.p)
          ? (dl.p as Record<string, string>)
          : {},
      puzzleSeed: typeof dl?.s === 'number' ? dl.s : undefined,
    },
    packs,
    wordbook,
    theme: typeof raw.th === 'string' ? (raw.th as ThemeId) : 'xuan',
    clueMode: raw.cm === 'hidden' ? 'hidden' : 'meaning',
    judgeMode: raw.jm === 'exam' ? 'exam' : 'immediate',
    examDecoys: Boolean(raw.ed),
    onboardingDone: Boolean(raw.ob),
    reducedMotion: Boolean(raw.rm),
    ambientMusic: Boolean(raw.am),
    unlockedThemes: Array.isArray(raw.ut) ? (raw.ut as ThemeId[]) : undefined,
    studyItems: Array.isArray(raw.si) ? (raw.si as string[]) : undefined,
    equippedStudyItems: Array.isArray(raw.es) ? (raw.es as string[]) : undefined,
    scrolls,
    feihua,
    dailyQuests:
      raw.dq && typeof raw.dq === 'object' && !Array.isArray(raw.dq)
        ? (raw.dq as DailyQuestsState)
        : undefined,
    dailyFortune:
      raw.df && typeof raw.df === 'object' && !Array.isArray(raw.df)
        ? (raw.df as DailyFortuneState)
        : undefined,
    mistakeWords:
      raw.mw && typeof raw.mw === 'object' && !Array.isArray(raw.mw)
        ? (raw.mw as Record<string, number>)
        : {},
    achievements,
    favorites: Array.isArray(raw.fv) ? (raw.fv as string[]) : [],
    stats:
      raw.st && typeof raw.st === 'object' && !Array.isArray(raw.st)
        ? (raw.st as PlayerStats)
        : undefined,
  });

  const tNum = Number(raw.t);
  const exportedAt =
    Number.isFinite(tNum) && tNum > 0 ? new Date(tNum).toISOString() : '';

  return { data, exportedAt };
}

export function createSaveEnvelope(save: SaveData, exportedAt = new Date().toISOString()): SaveEnvelope {
  const normalized = normalizeSaveData(save);
  const checksum = computeFnv1a32Hex(JSON.stringify(normalized));
  return {
    app: SAVE_APP_ID,
    schemaVersion: SAVE_SCHEMA_VERSION,
    exportedAt,
    checksum,
    summary: buildSaveSummary(normalized),
    data: normalized,
  };
}

/** Legacy synchronous v1 encoder (also used as fallback if CompressionStream is unavailable) */
export function exportSaveCodeV1(save: SaveData): { code: string; envelope: SaveEnvelope } {
  const envelope = createSaveEnvelope(save);
  const json = JSON.stringify(envelope);
  const code = SAVE_CODE_PREFIX_V1 + bytesToBase64Url(textEncoder.encode(json));
  return { code, envelope };
}

/**
 * Exports a compact `WORDC2:<fnv1a8>:<b64url>` save code using structure slimming + deflate-raw.
 * Gracefully falls back to `WORDC1:` if CompressionStream('deflate-raw') is unavailable.
 */
export async function exportSaveCode(save: SaveData): Promise<{ code: string; envelope: SaveEnvelope }> {
  const now = Date.now();
  const envelope = createSaveEnvelope(save, new Date(now).toISOString());
  if (isDeflateRawSupported()) {
    try {
      const slim = slimWordCrossData(envelope.data, now);
      const slimJson = JSON.stringify(slim);
      const checksum = computeFnv1a32Hex(slimJson);
      const compressed = await transformDeflateRaw(textEncoder.encode(slimJson), 'compress');
      return {
        code: `${SAVE_CODE_PREFIX_V2}${checksum}:${bytesToBase64Url(compressed)}`,
        envelope,
      };
    } catch {
      // Fall back to v1 uncompressed save code
    }
  }
  const code = SAVE_CODE_PREFIX_V1 + bytesToBase64Url(textEncoder.encode(JSON.stringify(envelope)));
  return { code, envelope };
}

export function exportSaveJson(save: SaveData): {
  json: string;
  filename: string;
  envelope: SaveEnvelope;
} {
  const now = new Date();
  const envelope = createSaveEnvelope(save, now.toISOString());
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return {
    json: JSON.stringify(envelope, null, 2),
    filename: `word-cross-save-${y}${m}${d}-${hh}${mm}.json`,
    envelope,
  };
}

async function parseV2SaveCode(compact: string): Promise<ParseSaveResult> {
  const body = compact.slice(SAVE_CODE_PREFIX_V2.length);
  const sep = body.indexOf(':');
  if (sep <= 0) {
    return { ok: false, error: '存档码格式有误或校验段缺失，请重新复制完整的 WORDC2: 存档码。' };
  }
  const checksumHex = body.slice(0, sep);
  const b64Payload = body.slice(sep + 1);
  if (!/^[0-9a-f]{8}$/i.test(checksumHex) || !b64Payload) {
    return { ok: false, error: '存档码校验格式无效或内容不完整，请重新完整复制。' };
  }
  if (!isDeflateRawSupported()) {
    return {
      ok: false,
      error: '当前浏览器不支持解压新版 WORDC2 存档码，请改用 .json 文件导入或升级浏览器。',
    };
  }
  const compressed = base64UrlToBytes(b64Payload);
  if (!compressed) {
    return { ok: false, error: '存档码解码失败，请确认已完整复制且未被截断。' };
  }

  let jsonText: string;
  try {
    const inflated = await transformDeflateRaw(compressed, 'decompress');
    jsonText = textDecoder.decode(inflated);
  } catch {
    return { ok: false, error: '存档码解压失败：内容可能已损坏或被篡改，为保护现有进度已拒绝导入。' };
  }

  const expectedChecksum = computeFnv1a32Hex(jsonText);
  if (expectedChecksum !== checksumHex.toLowerCase()) {
    return {
      ok: false,
      error: '存档校验失败：内容可能已损坏或被篡改，为保护现有进度已拒绝导入。',
    };
  }

  let rawObj: unknown;
  try {
    rawObj = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: '存档结构解析失败，为保护现有进度已拒绝导入。' };
  }

  if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) {
    return { ok: false, error: '存档结构无效，为保护现有进度已拒绝导入。' };
  }

  const obj = rawObj as Record<string, unknown>;
  if (typeof obj.a === 'string' && obj.a !== SAVE_APP_ID) {
    return {
      ok: false,
      error: `该存档属于其他游戏（${obj.a}），无法导入到《墨韵填词》。`,
    };
  }

  const expanded = expandWordCrossV2(obj);
  if (!expanded) {
    return { ok: false, error: '未识别到《墨韵填词》有效存档数据，无法导入。' };
  }

  const summary = buildSaveSummary(expanded.data);
  const envelope: SaveEnvelope = {
    app: SAVE_APP_ID,
    schemaVersion: SAVE_SCHEMA_VERSION,
    exportedAt: expanded.exportedAt,
    checksum: computeFnv1a32Hex(JSON.stringify(expanded.data)),
    summary,
    data: expanded.data,
  };

  return {
    ok: true,
    parsed: {
      envelope,
      data: expanded.data,
      summary,
      exportedAt: expanded.exportedAt,
    },
  };
}

export async function parseSaveImport(rawInput: string): Promise<ParseSaveResult> {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: '请先粘贴存档码或选择存档文件。' };
  }

  // Handle single-line save code (tolerate accidental line breaks / spaces inserted by messaging apps)
  const compact = trimmed.replace(/\s+/g, '');

  if (compact.startsWith(SAVE_CODE_PREFIX_V2)) {
    return parseV2SaveCode(compact);
  }

  let jsonText = trimmed;

  if (compact.startsWith(SAVE_CODE_PREFIX_V1)) {
    const payload = compact.slice(SAVE_CODE_PREFIX_V1.length);
    if (!payload) {
      return { ok: false, error: '存档码内容为空，请重新复制完整的 WORDC1: 存档码。' };
    }
    const bytes = base64UrlToBytes(payload);
    if (!bytes) {
      return { ok: false, error: '存档码解码失败，请确认已完整复制且未被截断。' };
    }
    try {
      jsonText = textDecoder.decode(bytes);
    } catch {
      return { ok: false, error: '存档码解码失败，请确认已完整复制且未被截断。' };
    }
  } else {
    const otherPrefix = compact.match(/^([A-Z][A-Z0-9_-]{2,15}):/);
    if (otherPrefix && !trimmed.startsWith('{')) {
      return {
        ok: false,
        error: `识别到其他游戏的存档码（${otherPrefix[1]}），无法导入到《墨韵填词》。`,
      };
    }
  }

  let rawObj: unknown;
  try {
    rawObj = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      error: '存档格式无法解析：请粘贴完整的 WORDC2: / WORDC1: 存档码或导出的 .json 文件内容。',
    };
  }

  if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) {
    return { ok: false, error: '存档结构无效：文件内容不是有效的存档对象。' };
  }

  const obj = rawObj as Record<string, unknown>;

  if (typeof obj.app === 'string' && obj.app !== SAVE_APP_ID) {
    return {
      ok: false,
      error: `该存档属于其他游戏（${obj.app}），无法导入到《墨韵填词》。`,
    };
  }
  if (obj.app !== SAVE_APP_ID) {
    return {
      ok: false,
      error: '未识别到《墨韵填词》存档标识，请确认选择了正确的存档文件。',
    };
  }

  if (obj.schemaVersion !== SAVE_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `不支持的存档版本（schemaVersion=${String(obj.schemaVersion)}）。`,
    };
  }

  if (typeof obj.checksum !== 'string' || !/^[0-9a-f]{8}$/i.test(obj.checksum)) {
    return { ok: false, error: '存档缺少有效校验和，无法验证数据完整性。' };
  }

  if (!obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) {
    return { ok: false, error: '存档缺少核心进度数据（data），无法导入。' };
  }

  const expectedChecksum = computeFnv1a32Hex(JSON.stringify(obj.data));
  if (expectedChecksum !== obj.checksum.toLowerCase()) {
    return {
      ok: false,
      error: '存档校验失败：内容可能已损坏或被篡改，为保护现有进度已拒绝导入。',
    };
  }

  const normalized = normalizeSaveData(obj.data);
  const summary = buildSaveSummary(normalized);
  const exportedAt =
    typeof obj.exportedAt === 'string' && !Number.isNaN(Date.parse(obj.exportedAt))
      ? obj.exportedAt
      : '';

  const envelope: SaveEnvelope = {
    app: SAVE_APP_ID,
    schemaVersion: SAVE_SCHEMA_VERSION,
    exportedAt,
    checksum: obj.checksum.toLowerCase(),
    summary,
    data: normalized,
  };

  return {
    ok: true,
    parsed: {
      envelope,
      data: normalized,
      summary,
      exportedAt,
    },
  };
}

export function applyImportedSave(data: SaveData): SaveData {
  const normalized = normalizeSaveData(data);
  persistSaveData(normalized);
  return normalized;
}

export function formatExportTime(iso: string): string {
  if (!iso) return '未知时间';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '未知时间';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  const ss = String(dt.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}
