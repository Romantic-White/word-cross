import type { SaveData } from '../types.ts';

export interface RankTier {
  index: number;
  name: string;
  minCleared: number;
  tone: 'ink' | 'jade' | 'gold' | 'seal';
}

export interface RankInfo {
  current: RankTier;
  next: RankTier | null;
  totalCleared: number;
  remainingToNext: number;
}

/** 12 级温润雅致的科举文阶晋升体系 */
export const RANK_TIERS: readonly RankTier[] = [
  { index: 0, name: '白衣', minCleared: 0, tone: 'ink' },
  { index: 1, name: '童生', minCleared: 1, tone: 'ink' },
  { index: 2, name: '秀才', minCleared: 3, tone: 'jade' },
  { index: 3, name: '举人', minCleared: 6, tone: 'jade' },
  { index: 4, name: '贡士', minCleared: 10, tone: 'jade' },
  { index: 5, name: '进士', minCleared: 16, tone: 'gold' },
  { index: 6, name: '探花', minCleared: 24, tone: 'gold' },
  { index: 7, name: '榜眼', minCleared: 35, tone: 'gold' },
  { index: 8, name: '状元', minCleared: 50, tone: 'seal' },
  { index: 9, name: '翰林', minCleared: 70, tone: 'seal' },
  { index: 10, name: '学士', minCleared: 100, tone: 'seal' },
  { index: 11, name: '文宗', minCleared: 150, tone: 'seal' },
];

/** 良性提示锦囊与墨韵币经济参数 */
export const INITIAL_HINTS = 5;
export const COINS_PER_LEVEL = 15;
export const COINS_PER_DAILY = 20;
export const COINS_PER_HINT = 30;
export const DAILY_BONUS_HINTS = 2;
export const RANK_UP_BONUS_HINTS = 1;
export const HINT_CHAR_COST = 1;
export const REVEAL_WORD_COST = 2;
export const PASSIVE_REFILL_MS = 90_000;
export const PASSIVE_REFILL_CAP = 2;

export function getTotalClearedCount(save: SaveData): number {
  let count = 0;
  for (const packState of Object.values(save.packs)) {
    count += packState.completedLevels.length;
  }
  count += save.daily.completedDates.length;
  return count;
}

export function getRankInfo(totalCleared: number): RankInfo {
  let current = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (totalCleared >= tier.minCleared) {
      current = tier;
    } else {
      break;
    }
  }
  const next = RANK_TIERS[current.index + 1] ?? null;
  const remainingToNext = next ? Math.max(0, next.minCleared - totalCleared) : 0;
  return { current, next, totalCleared, remainingToNext };
}

export function getTodayDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDate(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${Number(parts[1])}月${Number(parts[2])}日`;
}

function getPrevDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) - 1);
  return getTodayDateKey(dt);
}

/** 计算截至今日（或昨日）的连续完成每日一卷天数 */
export function computeDailyStreak(completedDates: readonly string[], todayKey: string): number {
  const set = new Set(completedDates);
  let cursor = set.has(todayKey) ? todayKey : getPrevDateKey(todayKey);
  let streak = 0;
  while (set.has(cursor)) {
    streak++;
    cursor = getPrevDateKey(cursor);
  }
  return streak;
}

/** 将累计墨韵币自动兑换为提示锦囊，返回新增锦囊数 */
export function convertCoinsToHints(save: SaveData): number {
  if (save.coins < COINS_PER_HINT) return 0;
  const gained = Math.floor(save.coins / COINS_PER_HINT);
  save.coins -= gained * COINS_PER_HINT;
  save.hints += gained;
  return gained;
}
