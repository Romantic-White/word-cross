import type { FontSizeMode, MasteredRecord, PackProgressState, SaveData, WordEntry } from '../types.ts';

const STORAGE_KEY = 'word-cross:save:v1';

function createDefaultPackState(): PackProgressState {
  return {
    currentLevel: 1,
    highestUnlockedLevel: 1,
    completedLevels: [],
    activeLevel: 1,
    placements: {},
  };
}

function createDefaultSave(): SaveData {
  return {
    version: 1,
    activePackId: 'idioms',
    fontSize: 'large',
    muted: false,
    packs: {
      idioms: createDefaultPackState(),
      poetry: createDefaultPackState(),
      mixed: createDefaultPackState(),
    },
    wordbook: {},
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const defaults = createDefaultSave();

    const validFont: FontSizeMode =
      parsed.fontSize === 'normal' || parsed.fontSize === 'large' || parsed.fontSize === 'xlarge'
        ? parsed.fontSize
        : defaults.fontSize;

    const packs: Record<string, PackProgressState> = { ...defaults.packs };
    if (parsed.packs && typeof parsed.packs === 'object') {
      for (const [k, v] of Object.entries(parsed.packs)) {
        if (!v || typeof v !== 'object') continue;
        packs[k] = {
          currentLevel: Math.max(1, Number(v.currentLevel) || 1),
          highestUnlockedLevel: Math.max(1, Number(v.highestUnlockedLevel) || 1),
          completedLevels: Array.isArray(v.completedLevels)
            ? v.completedLevels.filter((n) => typeof n === 'number' && n >= 1)
            : [],
          activeLevel: Math.max(1, Number(v.activeLevel) || 1),
          placements: v.placements && typeof v.placements === 'object' ? { ...v.placements } : {},
        };
      }
    }

    const wordbook: Record<string, MasteredRecord> = {};
    if (parsed.wordbook && typeof parsed.wordbook === 'object') {
      for (const [k, rec] of Object.entries(parsed.wordbook)) {
        if (rec && typeof rec.text === 'string' && typeof rec.meaning === 'string') {
          wordbook[k] = {
            text: rec.text,
            meaning: rec.meaning,
            origin: rec.origin,
            tag: rec.tag,
            packId: typeof rec.packId === 'string' ? rec.packId : 'idioms',
            masteredAt: Number(rec.masteredAt) || Date.now(),
            count: Math.max(1, Number(rec.count) || 1),
          };
        }
      }
    }

    return {
      version: 1,
      activePackId: typeof parsed.activePackId === 'string' ? parsed.activePackId : defaults.activePackId,
      fontSize: validFont,
      muted: Boolean(parsed.muted),
      packs,
      wordbook,
    };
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

export function recordMasteredWord(save: SaveData, entry: WordEntry, packId: string): boolean {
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
