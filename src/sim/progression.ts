import type { LevelRating, SaveData } from '../types.ts';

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
export const COINS_PER_MILESTONE_BONUS = 10;
export const COINS_PER_DAILY = 25;
export const COINS_PER_SCROLL_CHAPTER = 18;
export const COINS_PER_FEIHUA_TIER = 18;
export const COINS_PER_REVIEW = 12;
export const EXAM_COIN_MULTIPLIER = 1.5;
export const COINS_PER_HINT = 30;
export const DAILY_BONUS_HINTS = 2;
export const RANK_UP_BONUS_HINTS = 1;
export const HINT_CHAR_COST = 1;
export const REVEAL_WORD_COST = 2;
export const PASSIVE_REFILL_MS = 90_000;
export const PASSIVE_REFILL_CAP = 2;

/** 飞花雅试（限时连击挑战）参数 */
export const RUSH_INITIAL_SECONDS = 90;
export const RUSH_WORD_BONUS_SECONDS = 8;
export const RUSH_LEVEL_BONUS_SECONDS = 24;
export const RUSH_MISTAKE_PENALTY_SECONDS = 3;

export const RATING_META: Record<
  LevelRating,
  { label: string; seal: string; desc: string; rank: number }
> = {
  miao: { label: '妙品', seal: '妙', desc: '零失误、零提示，一气呵成', rank: 3 },
  jing: { label: '精品', seal: '精', desc: '运笔娴熟，偶有斟酌', rank: 2 },
  ya: { label: '雅品', seal: '雅', desc: '温润通达，圆满完卷', rank: 1 },
};

export function computeLevelRating(mistakes: number, hintsUsed: number): LevelRating {
  if (mistakes === 0 && hintsUsed === 0) return 'miao';
  if (mistakes <= 2 && hintsUsed <= 1) return 'jing';
  return 'ya';
}

export function pickBetterRating(a: LevelRating | undefined, b: LevelRating): LevelRating {
  if (!a) return b;
  return RATING_META[b].rank > RATING_META[a].rank ? b : a;
}

export function getComboTitle(combo: number): string | null {
  if (combo >= 16) return '鬼斧神工';
  if (combo >= 12) return '锦心绣口';
  if (combo >= 8) return '笔走龙蛇';
  if (combo >= 5) return '妙语连珠';
  if (combo >= 3) return '笔下生花';
  return null;
}

export function isMilestoneLevel(level: number): boolean {
  return level >= 10 && level % 10 === 0;
}

/**
 * 为解题态生成「读义猜词」脱敏谜面：
 * 将释义中恰好直接暴露的未填入谜底汉字掩码为「□」，保留语境与已揭示汉字，
 * 既让玩家凭义理推理，又避免直接泄题。
 */
export function buildMaskedMeaning(
  entryText: string,
  meaning: string,
  revealedChars: ReadonlySet<string>
): string {
  const hiddenChars = new Set<string>();
  for (const ch of entryText) {
    if (!revealedChars.has(ch)) {
      hiddenChars.add(ch);
    }
  }
  if (hiddenChars.size === 0) return meaning;

  let out = '';
  for (const ch of meaning) {
    out += hiddenChars.has(ch) ? '□' : ch;
  }
  return out;
}

export function getTotalClearedCount(save: SaveData): number {
  let count = 0;
  for (const packState of Object.values(save.packs)) {
    count += packState.completedLevels.length;
  }
  count += save.daily.completedDates.length;
  if (save.scrolls) {
    for (const scrollState of Object.values(save.scrolls)) {
      count += scrollState.completedChapters.length;
    }
  }
  if (save.feihua) {
    for (const fhState of Object.values(save.feihua)) {
      count += fhState.completedTiers.length;
    }
  }
  return count;
}

export function getTotalScrollChaptersCleared(save: SaveData): number {
  if (!save.scrolls) return 0;
  let count = 0;
  for (const st of Object.values(save.scrolls)) {
    count += st.completedChapters.length;
  }
  return count;
}

export function getCompletedScrollsCount(save: SaveData, chaptersPerScroll = 5): number {
  if (!save.scrolls) return 0;
  let count = 0;
  for (const st of Object.values(save.scrolls)) {
    if (st.completedChapters.length >= chaptersPerScroll) count++;
  }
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

export function getPrevDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) - 1);
  return getTodayDateKey(dt);
}

/** 获取指定年月（1-12）日历格子列表，用于每日一卷月历签录 */
export function getMonthCalendarCells(
  year: number,
  month1Based: number
): Array<{ dateKey: string | null; day: number | null }> {
  const firstDay = new Date(year, month1Based - 1, 1);
  const startWeekday = firstDay.getDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(year, month1Based, 0).getDate();
  const cells: Array<{ dateKey: string | null; day: number | null }> = [];
  for (let i = 0; i < startWeekday; i++) {
    cells.push({ dateKey: null, day: null });
  }
  const mm = String(month1Based).padStart(2, '0');
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      dateKey: `${year}-${mm}-${String(d).padStart(2, '0')}`,
      day: d,
    });
  }
  return cells;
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
