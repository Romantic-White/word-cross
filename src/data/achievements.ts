import type { SaveData } from '../types.ts';
import { getTotalClearedCount } from '../sim/progression.ts';

export type AchievementCategory =
  | 'progress'
  | 'mastery'
  | 'collection'
  | 'scrolls'
  | 'challenge';

export interface AchievementCategoryMeta {
  readonly id: AchievementCategory;
  readonly label: string;
  readonly subtitle: string;
}

export interface AchievementDef {
  readonly id: string;
  readonly name: string;
  readonly sealText: string;
  readonly category: AchievementCategory;
  readonly description: string;
  readonly target: number;
  readonly rewardCoins: number;
  readonly rewardHints: number;
  readonly getCurrent: (save: SaveData) => number;
}

export interface AchievementEvaluation {
  readonly def: AchievementDef;
  readonly current: number;
  readonly target: number;
  readonly progress: number;
  readonly reached: boolean;
  readonly unlocked: boolean;
  readonly claimed: boolean;
  readonly claimable: boolean;
}

export const ACHIEVEMENT_CATEGORIES: readonly AchievementCategoryMeta[] = [
  { id: 'progress', label: '科举通关', subtitle: '登科晋阶与累计解词' },
  { id: 'mastery', label: '妙手无瑕', subtitle: '连击韵律与零错雅评' },
  { id: 'collection', label: '词林深耕', subtitle: '词韵簿收藏与多库遍历' },
  { id: 'scrolls', label: '雅卷签录', subtitle: '主题雅卷与每日一卷' },
  { id: 'challenge', label: '飞花书斋', subtitle: '飞花雅试与书案清供' },
];

const SCROLL_COMPLETE_CHAPTERS = 5;

function countClearedPacks(save: SaveData, minCleared: number): number {
  let count = 0;
  for (const state of Object.values(save.packs)) {
    if (state.completedLevels.length >= minCleared) {
      count++;
    }
  }
  return count;
}

function countScrollChaptersCleared(save: SaveData): number {
  let count = 0;
  for (const state of Object.values(save.scrolls)) {
    count += state.completedChapters.length;
  }
  return count;
}

function countCompletedScrolls(save: SaveData): number {
  let count = 0;
  for (const state of Object.values(save.scrolls)) {
    if (state.completedChapters.length >= SCROLL_COMPLETE_CHAPTERS) {
      count++;
    }
  }
  return count;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  // ==================== 科举通关 (8) ====================
  {
    id: 'first_clear',
    name: '初试啼声',
    sealText: '初墨',
    category: 'progress',
    description: '累计通关 1 关，正式开启墨韵书卷之旅',
    target: 1,
    rewardCoins: 15,
    rewardHints: 1,
    getCurrent: (save) => getTotalClearedCount(save),
  },
  {
    id: 'clear_3',
    name: '青衿秀才',
    sealText: '秀才',
    category: 'progress',
    description: '累计通关 3 关，晋阶秀才并初窥词林气象',
    target: 3,
    rewardCoins: 20,
    rewardHints: 1,
    getCurrent: (save) => getTotalClearedCount(save),
  },
  {
    id: 'clear_10',
    name: '十卷功成',
    sealText: '十卷',
    category: 'progress',
    description: '累计通关 10 关，笔下渐生行云流水之势',
    target: 10,
    rewardCoins: 25,
    rewardHints: 1,
    getCurrent: (save) => getTotalClearedCount(save),
  },
  {
    id: 'clear_25',
    name: '探花及第',
    sealText: '探花',
    category: 'progress',
    description: '累计通关 25 关，墨香盈袖，文名渐起',
    target: 25,
    rewardCoins: 35,
    rewardHints: 1,
    getCurrent: (save) => getTotalClearedCount(save),
  },
  {
    id: 'clear_50',
    name: '金榜状元',
    sealText: '状元',
    category: 'progress',
    description: '累计通关 50 关，独占鳌头，登科状元',
    target: 50,
    rewardCoins: 45,
    rewardHints: 2,
    getCurrent: (save) => getTotalClearedCount(save),
  },
  {
    id: 'clear_100',
    name: '翰苑学士',
    sealText: '学士',
    category: 'progress',
    description: '累计通关 100 关，百卷通明，出入翰林',
    target: 100,
    rewardCoins: 60,
    rewardHints: 3,
    getCurrent: (save) => getTotalClearedCount(save),
  },
  {
    id: 'words_100',
    name: '百词成章',
    sealText: '百章',
    category: 'progress',
    description: '累计填成 100 条词句，字字落格有声',
    target: 100,
    rewardCoins: 20,
    rewardHints: 1,
    getCurrent: (save) => save.stats.totalWordsSolved,
  },
  {
    id: 'words_500',
    name: '妙笔生花',
    sealText: '生花',
    category: 'progress',
    description: '累计填成 500 条词句，挥毫成锦，意趣无穷',
    target: 500,
    rewardCoins: 45,
    rewardHints: 2,
    getCurrent: (save) => save.stats.totalWordsSolved,
  },

  // ==================== 妙手连击与无瑕 (8) ====================
  {
    id: 'flawless_1',
    name: '白璧无瑕',
    sealText: '无瑕',
    category: 'mastery',
    description: '零错零提示通关 1 次，荣膺「妙品」雅评',
    target: 1,
    rewardCoins: 15,
    rewardHints: 1,
    getCurrent: (save) => save.stats.flawlessLevels,
  },
  {
    id: 'flawless_5',
    name: '心手相应',
    sealText: '妙手',
    category: 'mastery',
    description: '累计零错零提示通关 5 次，胸有成竹',
    target: 5,
    rewardCoins: 30,
    rewardHints: 1,
    getCurrent: (save) => save.stats.flawlessLevels,
  },
  {
    id: 'flawless_15',
    name: '炉火纯青',
    sealText: '纯青',
    category: 'mastery',
    description: '累计零错零提示通关 15 次，落字精准沉稳',
    target: 15,
    rewardCoins: 45,
    rewardHints: 2,
    getCurrent: (save) => save.stats.flawlessLevels,
  },
  {
    id: 'flawless_30',
    name: '出神入化',
    sealText: '入化',
    category: 'mastery',
    description: '累计零错零提示通关 30 次，臻于大雅之境',
    target: 30,
    rewardCoins: 60,
    rewardHints: 3,
    getCurrent: (save) => save.stats.flawlessLevels,
  },
  {
    id: 'combo_5',
    name: '一气呵成',
    sealText: '连珠',
    category: 'mastery',
    description: '单局连续无错填格达到 5 连击',
    target: 5,
    rewardCoins: 15,
    rewardHints: 0,
    getCurrent: (save) => save.stats.maxCombo,
  },
  {
    id: 'combo_12',
    name: '行云流水',
    sealText: '云水',
    category: 'mastery',
    description: '单局连续无错填格达到 12 连击',
    target: 12,
    rewardCoins: 30,
    rewardHints: 1,
    getCurrent: (save) => save.stats.maxCombo,
  },
  {
    id: 'combo_20',
    name: '势如破竹',
    sealText: '破竹',
    category: 'mastery',
    description: '单局连续无错填格达到 20 连击，气韵贯通',
    target: 20,
    rewardCoins: 45,
    rewardHints: 2,
    getCurrent: (save) => save.stats.maxCombo,
  },
  {
    id: 'dual_20',
    name: '纵横合璧',
    sealText: '合璧',
    category: 'mastery',
    description: '累计借一字同时解开横竖双词 20 次',
    target: 20,
    rewardCoins: 30,
    rewardHints: 1,
    getCurrent: (save) => save.stats.dualIntersections,
  },

  // ==================== 词簿收藏与六库深耕 (7) ====================
  {
    id: 'wordbook_30',
    name: '积沙成塔',
    sealText: '积墨',
    category: 'collection',
    description: '词韵簿累计收录 30 条不同词句',
    target: 30,
    rewardCoins: 15,
    rewardHints: 1,
    getCurrent: (save) => Object.keys(save.wordbook).length,
  },
  {
    id: 'wordbook_100',
    name: '博闻强识',
    sealText: '博闻',
    category: 'collection',
    description: '词韵簿累计收录 100 条不同词句',
    target: 100,
    rewardCoins: 25,
    rewardHints: 1,
    getCurrent: (save) => Object.keys(save.wordbook).length,
  },
  {
    id: 'wordbook_300',
    name: '满腹经纶',
    sealText: '经纶',
    category: 'collection',
    description: '词韵簿累计收录 300 条不同词句',
    target: 300,
    rewardCoins: 40,
    rewardHints: 2,
    getCurrent: (save) => Object.keys(save.wordbook).length,
  },
  {
    id: 'wordbook_600',
    name: '汗牛充栋',
    sealText: '充栋',
    category: 'collection',
    description: '词韵簿累计收录 600 条不同词句，藏书满架',
    target: 600,
    rewardCoins: 60,
    rewardHints: 3,
    getCurrent: (save) => Object.keys(save.wordbook).length,
  },
  {
    id: 'favorites_10',
    name: '锦囊珍藏',
    sealText: '珍藏',
    category: 'collection',
    description: '在词韵簿中星标收藏 10 条心仪词句',
    target: 10,
    rewardCoins: 20,
    rewardHints: 1,
    getCurrent: (save) => save.favorites.length,
  },
  {
    id: 'packs_3',
    name: '涉猎群书',
    sealText: '群书',
    category: 'collection',
    description: '在 3 个不同词库中各有通关记录',
    target: 3,
    rewardCoins: 25,
    rewardHints: 1,
    getCurrent: (save) => countClearedPacks(save, 1),
  },
  {
    id: 'packs_6',
    name: '六艺贯通',
    sealText: '博雅',
    category: 'collection',
    description: '在 6 个不同词库中各有通关记录，兼收并蓄',
    target: 6,
    rewardCoins: 50,
    rewardHints: 2,
    getCurrent: (save) => countClearedPacks(save, 1),
  },

  // ==================== 雅卷游历与每日签录 (7) ====================
  {
    id: 'scroll_ch_5',
    name: '初展画卷',
    sealText: '展卷',
    category: 'scrolls',
    description: '在主题雅卷中累计通关 5 关',
    target: 5,
    rewardCoins: 20,
    rewardHints: 1,
    getCurrent: (save) => countScrollChaptersCleared(save),
  },
  {
    id: 'scroll_complete_1',
    name: '一卷收官',
    sealText: '完卷',
    category: 'scrolls',
    description: '完整通关任意 1 卷主题雅卷（全 5 关）',
    target: 1,
    rewardCoins: 30,
    rewardHints: 1,
    getCurrent: (save) => countCompletedScrolls(save),
  },
  {
    id: 'scroll_complete_5',
    name: '五卷生香',
    sealText: '书香',
    category: 'scrolls',
    description: '完整通关 5 卷不同主题雅卷',
    target: 5,
    rewardCoins: 45,
    rewardHints: 2,
    getCurrent: (save) => countCompletedScrolls(save),
  },
  {
    id: 'scroll_complete_12',
    name: '万卷行游',
    sealText: '行游',
    category: 'scrolls',
    description: '完整通关 12 卷不同主题雅卷，遍历风雅',
    target: 12,
    rewardCoins: 60,
    rewardHints: 3,
    getCurrent: (save) => countCompletedScrolls(save),
  },
  {
    id: 'daily_1',
    name: '日省吾身',
    sealText: '日省',
    category: 'scrolls',
    description: '完成 1 次每日一卷签录',
    target: 1,
    rewardCoins: 15,
    rewardHints: 1,
    getCurrent: (save) => save.daily.completedDates.length,
  },
  {
    id: 'daily_streak_7',
    name: '七日勤卷',
    sealText: '勤卷',
    category: 'scrolls',
    description: '连续 7 天完成每日一卷，持之以恒',
    target: 7,
    rewardCoins: 40,
    rewardHints: 2,
    getCurrent: (save) => save.daily.streak,
  },
  {
    id: 'daily_total_30',
    name: '满月笺录',
    sealText: '笺录',
    category: 'scrolls',
    description: '累计完成 30 天每日一卷签录',
    target: 30,
    rewardCoins: 55,
    rewardHints: 2,
    getCurrent: (save) => save.daily.completedDates.length,
  },

  // ==================== 飞花雅试与书斋风雅 (6) ====================
  {
    id: 'rush_play_1',
    name: '飞花初试',
    sealText: '飞花',
    category: 'challenge',
    description: '完成 1 局飞花雅试，初尝限时对词之趣',
    target: 1,
    rewardCoins: 15,
    rewardHints: 1,
    getCurrent: (save) => save.stats.rushGamesPlayed,
  },
  {
    id: 'rush_score_10',
    name: '飞花逐月',
    sealText: '逐月',
    category: 'challenge',
    description: '飞花雅试单局答对达到 10 题',
    target: 10,
    rewardCoins: 30,
    rewardHints: 1,
    getCurrent: (save) => save.stats.rushBestScore,
  },
  {
    id: 'rush_streak_8',
    name: '出口成章',
    sealText: '成章',
    category: 'challenge',
    description: '飞花雅试连续答对达到 8 题',
    target: 8,
    rewardCoins: 35,
    rewardHints: 1,
    getCurrent: (save) => save.stats.rushBestStreak,
  },
  {
    id: 'study_items_4',
    name: '文房初备',
    sealText: '清供',
    category: 'challenge',
    description: '兰亭书斋累计收藏 4 件文房雅器',
    target: 4,
    rewardCoins: 25,
    rewardHints: 1,
    getCurrent: (save) => save.studyItems.length,
  },
  {
    id: 'study_items_12',
    name: '兰亭雅集',
    sealText: '雅集',
    category: 'challenge',
    description: '集齐兰亭书斋全部 12 件文房雅器',
    target: 12,
    rewardCoins: 60,
    rewardHints: 3,
    getCurrent: (save) => save.studyItems.length,
  },
  {
    id: 'themes_all',
    name: '四时皆景',
    sealText: '四时',
    category: 'challenge',
    description: '解锁全部 4 款四时雅境书案主题',
    target: 4,
    rewardCoins: 35,
    rewardHints: 1,
    getCurrent: (save) => save.unlockedThemes.length,
  },
  {
    id: 'feihua_first',
    name: '飞花初令',
    sealText: '飞令',
    category: 'scrolls',
    description: '首次完成任意 1 阶「飞花雅令」单字令盘',
    target: 1,
    rewardCoins: 20,
    rewardHints: 1,
    getCurrent: (save) => save.stats.feihuaCleared,
  },
  {
    id: 'feihua_master_15',
    name: '令字生香',
    sealText: '令香',
    category: 'scrolls',
    description: '累计完成 15 阶「飞花雅令」挑战',
    target: 15,
    rewardCoins: 45,
    rewardHints: 2,
    getCurrent: (save) => save.stats.feihuaCleared,
  },
  {
    id: 'exam_clear_3',
    name: '金殿夺魁',
    sealText: '殿试',
    category: 'mastery',
    description: '在「殿试盲考」模式下累计通关 3 关',
    target: 3,
    rewardCoins: 35,
    rewardHints: 1,
    getCurrent: (save) => save.stats.examLevelsCleared,
  },
  {
    id: 'review_clear_3',
    name: '温故知新',
    sealText: '温故',
    category: 'collection',
    description: '通过「墨香词簿」发起并完成 3 卷温故复习',
    target: 3,
    rewardCoins: 30,
    rewardHints: 1,
    getCurrent: (save) => save.stats.reviewCleared,
  },
];

const ACHIEVEMENT_MAP = new Map<string, AchievementDef>(ACHIEVEMENTS.map((a) => [a.id, a]));

export function getAchievementDef(id: string): AchievementDef | undefined {
  return ACHIEVEMENT_MAP.get(id);
}

export function evaluateAchievement(def: AchievementDef, save: SaveData): AchievementEvaluation {
  const record = save.achievements[def.id];
  const current = Math.max(0, Math.floor(def.getCurrent(save)));
  const reached = current >= def.target;
  const unlocked = Boolean(record) || reached;
  const claimed = Boolean(record?.claimed);
  const claimable = unlocked && !claimed;
  const progress = def.target > 0 ? Math.min(1, current / def.target) : 1;

  return {
    def,
    current,
    target: def.target,
    progress,
    reached,
    unlocked,
    claimed,
    claimable,
  };
}

export function getNewlyUnlockableAchievements(save: SaveData): AchievementDef[] {
  return ACHIEVEMENTS.filter(
    (def) => !save.achievements[def.id] && Math.floor(def.getCurrent(save)) >= def.target
  );
}

export function getUnclaimedAchievementCount(save: SaveData): number {
  let count = 0;
  for (const def of ACHIEVEMENTS) {
    if (evaluateAchievement(def, save).claimable) {
      count++;
    }
  }
  return count;
}
