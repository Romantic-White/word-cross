export type Direction = 'H' | 'V';

export type FontSizeMode = 'normal' | 'large' | 'xlarge';

export interface WordEntry {
  /** Pure Chinese characters (no punctuation or spaces) */
  text: string;
  /** Concise, accurate explanation */
  meaning: string;
  /** Optional origin, dynasty/author + poem title */
  origin?: string;
  /** Optional thematic tag */
  tag?: string;
  /** Source pack ID populated when aggregated into mixed/daily packs */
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
}

export interface DailyState {
  completedDates: string[];
  streak: number;
  activeDate: string;
  placements: Record<string, string>;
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
}
