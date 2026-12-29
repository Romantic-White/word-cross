export type Direction = 'H' | 'V';

export type FontSizeMode = 'normal' | 'large' | 'xlarge';

export type ThemeId = 'xuan' | 'celadon' | 'night' | 'autumn';

export type ClueMode = 'meaning' | 'hidden';

/** 传统画论三品评级：妙品(零错零提示) / 精品(极少失误) / 雅品(顺利通关) */
export type LevelRating = 'miao' | 'jing' | 'ya';

export type GameMode = 'pack' | 'daily' | 'scroll' | 'rush' | 'feihua' | 'review';

/** 判错节奏：immediate（落字即判，适老温和） / exam（殿试盲考，成词或阅卷后统一朱批） */
export type JudgeMode = 'immediate' | 'exam';

export type PackTone = 'jade' | 'seal' | 'gold' | 'indigo' | 'plum' | 'bamboo' | 'cinnabar';

export interface WordEntry {
  /** Pure Chinese characters (no punctuation or spaces) */
  text: string;
  /** Concise, accurate explanation */
  meaning: string;
  /** Optional origin, dynasty/author + poem title */
  origin?: string;
  /** Optional thematic tag */
  tag?: string;
  /** Source pack ID populated when aggregated into mixed/daily/scroll packs */
  sourcePackId?: string;
}

export interface WordPack {
  id: string;
  name: string;
  shortName: string;
  description: string;
  unitLabel: string;
  entries: readonly WordEntry[];
  /** Target word counts by difficulty progression */
  minWords: number;
  maxWords: number;
  /** Visual accent tone for seals & bookmarks */
  tone?: PackTone;
  /** Whether this pack aggregates other base packs (e.g. mixed) */
  isComposite?: boolean;
}

export interface PlacedWord {
  id: string;
  entry: WordEntry;
  packId: string;
  row: number;
  col: number;
  dir: Direction;
  length: number;
}

export interface PuzzleCell {
  row: number;
  col: number;
  solution: string;
  prefilled: boolean;
  wordIds: string[];
}

export interface CandidateTile {
  tileId: string;
  char: string;
  /** Optional decoy tile added in Exam ("殿试盲考") mode */
  isDecoy?: boolean;
}

export interface GeneratedPuzzle {
  packId: string;
  level: number;
  seed: number;
  rows: number;
  cols: number;
  words: PlacedWord[];
  /** Dense lookup keyed by `${row},${col}` */
  cells: Record<string, PuzzleCell>;
  /** Ordered list of all blank cell keys `${row},${col}` */
  blankKeys: string[];
  /** Exact shuffled multiset of candidate tiles for all blanks */
  candidates: CandidateTile[];
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface MasteredRecord {
  text: string;
  meaning: string;
  origin?: string;
  tag?: string;
  packId: string;
  masteredAt: number;
  count: number;
}

export interface PackProgressState {
  currentLevel: number;
  unlockedLevel: number;
  completedLevels: number[];
  /** Active level placements: cellKey -> tileId */
  activeLevel: number;
  placements: Record<string, string>;
  /** Seed of the puzzle matching active placements (prevents stale tile mismatch if generator changes) */
  puzzleSeed?: number;
  /** Best rating per completed level */
  ratings?: Record<number, LevelRating>;
}

export interface ScrollProgressState {
  unlockedChapter: number;
  completedChapters: number[];
  ratings: Record<number, LevelRating>;
}

export interface FeihuaProgressState {
  unlockedTier: number;
  completedTiers: number[];
  ratings: Record<number, LevelRating>;
}

export interface DailyQuestItemState {
  id: string;
  progress: number;
  claimed: boolean;
}

export interface DailyQuestsState {
  dateKey: string;
  items: DailyQuestItemState[];
  bonusClaimed: boolean;
}

export interface DailyFortuneState {
  dateKey: string;
  drawn: boolean;
  entryText: string;
  grade: string;
  rewardCoins: number;
}

export interface AchievementProgressState {
  unlockedAt: number;
  claimed: boolean;
}

export interface PlayerStats {
  totalWordsSolved: number;
  totalMistakes: number;
  flawlessLevels: number;
  maxCombo: number;
  rushBestScore: number;
  rushBestStreak: number;
  rushGamesPlayed: number;
  totalHintsUsed: number;
  dualIntersections: number;
  examLevelsCleared: number;
  feihuaCleared: number;
  reviewCleared: number;
}

export interface DailyState {
  completedDates: string[];
  streak: number;
  activeDate: string;
  placements: Record<string, string>;
  puzzleSeed?: number;
}

export interface SaveData {
  version: number;
  activePackId: string;
  fontSize: FontSizeMode;
  muted: boolean;
  hints: number;
  coins: number;
  daily: DailyState;
  packs: Record<string, PackProgressState>;
  wordbook: Record<string, MasteredRecord>;
  /* --- Extended mature game progression fields (backward-compatible defaults in normalizeSaveData) --- */
  theme: ThemeId;
  clueMode: ClueMode;
  judgeMode: JudgeMode;
  examDecoys: boolean;
  reducedMotion: boolean;
  ambientMusic: boolean;
  onboardingDone: boolean;
  unlockedThemes: ThemeId[];
  studyItems: string[];
  equippedStudyItems: string[];
  scrolls: Record<string, ScrollProgressState>;
  feihua: Record<string, FeihuaProgressState>;
  dailyQuests: DailyQuestsState;
  dailyFortune: DailyFortuneState;
  achievements: Record<string, AchievementProgressState>;
  favorites: string[];
  /** Word texts where player made mistakes or used hints (powers "温故组卷" review mode) */
  mistakeWords: Record<string, number>;
  stats: PlayerStats;
}
