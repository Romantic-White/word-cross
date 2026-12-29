import type {
  AchievementProgressState,
  ClueMode,
  DailyState,
  FontSizeMode,
  LevelRating,
  MasteredRecord,
  PackProgressState,
  PlayerStats,
  SaveData,
  ScrollProgressState,
  ThemeId,
  WordEntry,
} from '../types.ts';
import {
  computeDailyStreak,
  getTodayDateKey,
  INITIAL_HINTS,
  pickBetterRating,
} from '../sim/progression.ts';

export const STORAGE_KEY = 'word-cross:save:v1';

const KNOWN_PACK_IDS = [
  'idioms',
  'poetry',
  'proverbs',
  'folklore',
  'history',
  'culture',
  'mixed',
] as const;

const VALID_PACK_ID_SET = new Set<string>(KNOWN_PACK_IDS);
const VALID_THEMES = new Set<ThemeId>(['xuan', 'celadon', 'night', 'autumn']);
const VALID_RATINGS = new Set<LevelRating>(['miao', 'jing', 'ya']);
const DEFAULT_UNLOCKED_THEMES: ThemeId[] = ['xuan', 'night'];
const DEFAULT_STUDY_ITEMS: string[] = ['duan_inkstone'];

function createDefaultPackState(): PackProgressState {
  return {
    currentLevel: 1,
    unlockedLevel: 1,
    completedLevels: [],
    activeLevel: 1,
    placements: {},
    ratings: {},
  };
}

function createDefaultDailyState(): DailyState {
  return {
    completedDates: [],
    streak: 0,
    activeDate: '',
    placements: {},
  };
}

export function createDefaultStats(): PlayerStats {
  return {
    totalWordsSolved: 0,
    totalMistakes: 0,
    flawlessLevels: 0,
    maxCombo: 0,
    rushBestScore: 0,
    rushBestStreak: 0,
    rushGamesPlayed: 0,
    totalHintsUsed: 0,
    dualIntersections: 0,
  };
}

export function createDefaultSave(): SaveData {
  const packs: Record<string, PackProgressState> = {};
  for (const id of KNOWN_PACK_IDS) {
    packs[id] = createDefaultPackState();
  }
  return {
    version: 1,
    activePackId: 'idioms',
    fontSize: 'large',
    muted: false,
    hints: INITIAL_HINTS,
    coins: 0,
    daily: createDefaultDailyState(),
    packs,
    wordbook: {},
    theme: 'xuan',
    clueMode: 'meaning',
    reducedMotion: false,
    ambientMusic: false,
    unlockedThemes: [...DEFAULT_UNLOCKED_THEMES],
    studyItems: [...DEFAULT_STUDY_ITEMS],
    equippedStudyItems: [...DEFAULT_STUDY_ITEMS],
    scrolls: {},
    achievements: {},
    favorites: [],
    stats: createDefaultStats(),
  };
}

function sanitizePlacements(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (typeof k === 'string' && typeof v === 'string' && k.length > 0 && v.length > 0) {
      out[k] = v;
    }
  }
  return out;
}

function sanitizeRatings(raw: unknown): Record<number, LevelRating> {
  const out: Record<number, LevelRating> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    const lv = Math.floor(Number(k));
    if (Number.isFinite(lv) && lv >= 1 && typeof v === 'string' && VALID_RATINGS.has(v as LevelRating)) {
      out[lv] = v as LevelRating;
    }
  }
  return out;
}

function nonNegInt(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

/**
 * Normalizes any parsed/imported SaveData object into a strictly valid SaveData structure.
 * Shared by localStorage loader and cross-device save transfer import/export.
 */
export function normalizeSaveData(raw: unknown): SaveData {
  const defaults = createDefaultSave();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return defaults;
  }
  const parsed = raw as Partial<SaveData>;

  const validFont: FontSizeMode =
    parsed.fontSize === 'normal' || parsed.fontSize === 'large' || parsed.fontSize === 'xlarge'
      ? parsed.fontSize
      : defaults.fontSize;

  const packs: Record<string, PackProgressState> = { ...defaults.packs };
  if (parsed.packs && typeof parsed.packs === 'object' && !Array.isArray(parsed.packs)) {
    for (const [k, v] of Object.entries(parsed.packs)) {
      if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
      const completedLevels = Array.isArray(v.completedLevels)
        ? Array.from(
            new Set(
              v.completedLevels
                .map((n) => Math.floor(Number(n)))
                .filter((n) => Number.isFinite(n) && n >= 1)
            )
          ).sort((a, b) => a - b)
        : [];
      const maxClearedLevel =
        completedLevels.length > 0 ? completedLevels[completedLevels.length - 1] : 0;
      const unlockedLevel = Math.max(1, maxClearedLevel + 1);
      const rawCurrent = Math.max(1, Math.floor(Number(v.currentLevel) || 1));
      const currentLevel = Math.min(rawCurrent, unlockedLevel);
      const rawActive = Math.max(1, Math.floor(Number(v.activeLevel) || 1));
      const placements = rawActive === currentLevel ? sanitizePlacements(v.placements) : {};
      const ratings = sanitizeRatings(v.ratings);
      const seedVal =
        typeof v.puzzleSeed === 'number' && Number.isFinite(v.puzzleSeed) ? v.puzzleSeed : undefined;

      const state: PackProgressState = {
        currentLevel,
        unlockedLevel,
        completedLevels,
        activeLevel: currentLevel,
        placements,
        ratings,
      };
      if (seedVal !== undefined) state.puzzleSeed = seedVal;
      packs[k] = state;
    }
  }

  const todayKey = getTodayDateKey();
  const rawDaily =
    parsed.daily && typeof parsed.daily === 'object' && !Array.isArray(parsed.daily)
      ? parsed.daily
      : null;
  const completedDates =
    rawDaily && Array.isArray(rawDaily.completedDates)
      ? Array.from(
          new Set(
            rawDaily.completedDates.filter(
              (s): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
            )
          )
        ).sort()
      : [];
  const activeDate =
    rawDaily && typeof rawDaily.activeDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDaily.activeDate)
      ? rawDaily.activeDate
      : '';
  const dailyPlacements =
    activeDate && rawDaily ? sanitizePlacements(rawDaily.placements) : {};
  const dailySeed =
    rawDaily && typeof rawDaily.puzzleSeed === 'number' && Number.isFinite(rawDaily.puzzleSeed)
      ? rawDaily.puzzleSeed
      : undefined;

  const daily: DailyState = {
    completedDates,
    streak: computeDailyStreak(completedDates, todayKey),
    activeDate,
    placements: dailyPlacements,
  };
  if (dailySeed !== undefined) daily.puzzleSeed = dailySeed;

  const wordbook: Record<string, MasteredRecord> = {};
  if (parsed.wordbook && typeof parsed.wordbook === 'object' && !Array.isArray(parsed.wordbook)) {
    for (const [k, rec] of Object.entries(parsed.wordbook)) {
      if (rec && typeof rec.text === 'string' && typeof rec.meaning === 'string') {
        const entry: MasteredRecord = {
          text: rec.text,
          meaning: rec.meaning,
          packId: typeof rec.packId === 'string' ? rec.packId : 'idioms',
          masteredAt: Number(rec.masteredAt) || Date.now(),
          count: Math.max(1, Math.floor(Number(rec.count) || 1)),
        };
        if (typeof rec.origin === 'string' && rec.origin.length > 0) {
          entry.origin = rec.origin;
        }
        if (typeof rec.tag === 'string' && rec.tag.length > 0) {
          entry.tag = rec.tag;
        }
        wordbook[k] = entry;
      }
    }
  }

  const hints = nonNegInt(parsed.hints, INITIAL_HINTS);
  const coins = nonNegInt(parsed.coins, 0);

  const activePackId =
    typeof parsed.activePackId === 'string' && VALID_PACK_ID_SET.has(parsed.activePackId)
      ? parsed.activePackId
      : defaults.activePackId;

  const unlockedThemeSet = new Set<ThemeId>(DEFAULT_UNLOCKED_THEMES);
  if (Array.isArray(parsed.unlockedThemes)) {
    for (const t of parsed.unlockedThemes) {
      if (typeof t === 'string' && VALID_THEMES.has(t as ThemeId)) {
        unlockedThemeSet.add(t as ThemeId);
      }
    }
  }
  const unlockedThemes = Array.from(unlockedThemeSet);

  const rawTheme =
    typeof parsed.theme === 'string' && VALID_THEMES.has(parsed.theme as ThemeId)
      ? (parsed.theme as ThemeId)
      : 'xuan';
  const theme: ThemeId = unlockedThemeSet.has(rawTheme) ? rawTheme : 'xuan';

  const clueMode: ClueMode =
    parsed.clueMode === 'hidden' || parsed.clueMode === 'meaning' ? parsed.clueMode : 'meaning';

  const studyItemSet = new Set<string>(DEFAULT_STUDY_ITEMS);
  if (Array.isArray(parsed.studyItems)) {
    for (const id of parsed.studyItems) {
      if (typeof id === 'string' && id.trim().length > 0) {
        studyItemSet.add(id.trim());
      }
    }
  }
  const studyItems = Array.from(studyItemSet);

  const equippedRaw = Array.isArray(parsed.equippedStudyItems)
    ? parsed.equippedStudyItems.filter((id): id is string => typeof id === 'string' && studyItemSet.has(id))
    : [];
  const equippedStudyItems =
    equippedRaw.length > 0 ? Array.from(new Set(equippedRaw)).slice(0, 3) : [...DEFAULT_STUDY_ITEMS];

  const scrolls: Record<string, ScrollProgressState> = {};
  if (parsed.scrolls && typeof parsed.scrolls === 'object' && !Array.isArray(parsed.scrolls)) {
    for (const [sid, sv] of Object.entries(parsed.scrolls)) {
      if (!sv || typeof sv !== 'object' || Array.isArray(sv)) continue;
      const completedChapters = Array.isArray(sv.completedChapters)
        ? Array.from(
            new Set(
              sv.completedChapters
                .map((n) => Math.floor(Number(n)))
                .filter((n) => Number.isFinite(n) && n >= 1 && n <= 20)
            )
          ).sort((a, b) => a - b)
        : [];
      const maxChap = completedChapters.length > 0 ? completedChapters[completedChapters.length - 1] : 0;
      const unlockedChapter = Math.max(1, Math.min(5, Math.max(maxChap + 1, nonNegInt(sv.unlockedChapter, 1))));
      scrolls[sid] = {
        unlockedChapter,
        completedChapters,
        ratings: sanitizeRatings(sv.ratings),
      };
    }
  }

  const achievements: Record<string, AchievementProgressState> = {};
  if (parsed.achievements && typeof parsed.achievements === 'object' && !Array.isArray(parsed.achievements)) {
    for (const [aid, av] of Object.entries(parsed.achievements)) {
      if (!av || typeof av !== 'object' || Array.isArray(av)) continue;
      achievements[aid] = {
        unlockedAt: nonNegInt(av.unlockedAt, Date.now()),
        claimed: Boolean(av.claimed),
      };
    }
  }

  const favorites = Array.isArray(parsed.favorites)
    ? Array.from(new Set(parsed.favorites.filter((s): s is string => typeof s === 'string' && s.length > 0)))
    : [];

  const rawStats: Partial<PlayerStats> =
    parsed.stats && typeof parsed.stats === 'object' && !Array.isArray(parsed.stats)
      ? parsed.stats
      : {};
  const wbCount = Object.keys(wordbook).length;
  const stats: PlayerStats = {
    totalWordsSolved: Math.max(nonNegInt(rawStats.totalWordsSolved, 0), wbCount),
    totalMistakes: nonNegInt(rawStats.totalMistakes, 0),
    flawlessLevels: nonNegInt(rawStats.flawlessLevels, 0),
    maxCombo: nonNegInt(rawStats.maxCombo, 0),
    rushBestScore: nonNegInt(rawStats.rushBestScore, 0),
    rushBestStreak: nonNegInt(rawStats.rushBestStreak, 0),
    rushGamesPlayed: nonNegInt(rawStats.rushGamesPlayed, 0),
    totalHintsUsed: nonNegInt(rawStats.totalHintsUsed, 0),
    dualIntersections: nonNegInt(rawStats.dualIntersections, 0),
  };

  return {
    version: 1,
    activePackId,
    fontSize: validFont,
    muted: Boolean(parsed.muted),
    hints,
    coins,
    daily,
    packs,
    wordbook,
    theme,
    clueMode,
    reducedMotion: Boolean(parsed.reducedMotion),
    ambientMusic: Boolean(parsed.ambientMusic),
    unlockedThemes,
    studyItems,
    equippedStudyItems,
    scrolls,
    achievements,
    favorites,
    stats,
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    return normalizeSaveData(JSON.parse(raw));
  } catch {
    return createDefaultSave();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function getPackProgress(save: SaveData, packId: string): PackProgressState {
  if (!save.packs[packId]) {
    save.packs[packId] = createDefaultPackState();
  }
  return save.packs[packId];
}

export function getScrollProgress(save: SaveData, scrollId: string): ScrollProgressState {
  if (!save.scrolls[scrollId]) {
    save.scrolls[scrollId] = {
      unlockedChapter: 1,
      completedChapters: [],
      ratings: {},
    };
  }
  return save.scrolls[scrollId];
}

export function recordScrollChapterComplete(
  save: SaveData,
  scrollId: string,
  chapter: number,
  maxChapters: number,
  rating: LevelRating
): { firstClear: boolean; scrollJustFinished: boolean } {
  const st = getScrollProgress(save, scrollId);
  const wasFinished = st.completedChapters.length >= maxChapters;
  const firstClear = !st.completedChapters.includes(chapter);
  if (firstClear) {
    st.completedChapters.push(chapter);
    st.completedChapters.sort((a, b) => a - b);
  }
  st.unlockedChapter = Math.min(maxChapters, Math.max(st.unlockedChapter, chapter + 1));
  st.ratings[chapter] = pickBetterRating(st.ratings[chapter], rating);
  const scrollJustFinished = !wasFinished && st.completedChapters.length >= maxChapters;
  return { firstClear, scrollJustFinished };
}

export function recordMasteredWord(save: SaveData, entry: WordEntry, packId: string): boolean {
  save.stats.totalWordsSolved += 1;
  const existing = save.wordbook[entry.text];
  if (existing) {
    existing.count += 1;
    existing.masteredAt = Date.now();
    return false;
  }
  save.wordbook[entry.text] = {
    text: entry.text,
    meaning: entry.meaning,
    origin: entry.origin,
    tag: entry.tag,
    packId,
    masteredAt: Date.now(),
    count: 1,
  };
  return true;
}

export function toggleFavoriteWord(save: SaveData, text: string): boolean {
  const idx = save.favorites.indexOf(text);
  if (idx >= 0) {
    save.favorites.splice(idx, 1);
    return false;
  }
  save.favorites.push(text);
  return true;
}

export function unlockStudyItemInSave(save: SaveData, itemId: string): boolean {
  if (save.studyItems.includes(itemId)) return false;
  save.studyItems.push(itemId);
  if (save.equippedStudyItems.length < 3 && !save.equippedStudyItems.includes(itemId)) {
    save.equippedStudyItems.push(itemId);
  }
  return true;
}

export function toggleEquipStudyItem(save: SaveData, itemId: string): boolean {
  if (!save.studyItems.includes(itemId)) return false;
  const idx = save.equippedStudyItems.indexOf(itemId);
  if (idx >= 0) {
    save.equippedStudyItems.splice(idx, 1);
    return false;
  }
  if (save.equippedStudyItems.length >= 3) {
    save.equippedStudyItems.shift();
  }
  save.equippedStudyItems.push(itemId);
  return true;
}
