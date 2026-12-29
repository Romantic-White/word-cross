import type { DailyQuestsState, SaveData, WordEntry } from '../types.ts';
import { hashString, SeededRandom } from '../sim/prng.ts';
import { convertCoinsToHints, getTodayDateKey } from '../sim/progression.ts';

// ============================================================================
// 一、案头日课（Daily Quests —— 每日三雅帖）
// ============================================================================

export type QuestEventType =
  | 'words_solved'
  | 'levels_cleared'
  | 'flawless_clear'
  | 'combo_hit'
  | 'special_clear'
  | 'favorite_word';

export interface DailyQuestDef {
  id: string;
  title: string;
  desc: string;
  event: QuestEventType;
  target: number;
  rewardCoins: number;
  rewardHints: number;
}

export interface DailyQuestClaimResult {
  ok: boolean;
  coins: number;
  hints: number;
  convertedHints: number;
}

export const DAILY_QUEST_ALL_CLEAR_COINS = 25;
export const DAILY_QUEST_ALL_CLEAR_HINTS = 1;

/** 简单档（4 条）：5 分钟内轻松上手，开笔即得回馈 */
const EASY_QUEST_TIER: readonly DailyQuestDef[] = [
  {
    id: 'easy_words_6',
    title: '初研清墨',
    desc: '今日累计填成 6 条词句',
    event: 'words_solved',
    target: 6,
    rewardCoins: 10,
    rewardHints: 0,
  },
  {
    id: 'easy_words_8',
    title: '笔底生香',
    desc: '今日累计填成 8 条词句',
    event: 'words_solved',
    target: 8,
    rewardCoins: 12,
    rewardHints: 0,
  },
  {
    id: 'easy_clear_1',
    title: '开卷有益',
    desc: '顺利通关任意 1 卷关卡',
    event: 'levels_cleared',
    target: 1,
    rewardCoins: 12,
    rewardHints: 0,
  },
  {
    id: 'easy_combo_3',
    title: '笔下生花',
    desc: '单局达成 3 连击落字',
    event: 'combo_hit',
    target: 3,
    rewardCoins: 10,
    rewardHints: 0,
  },
];

/** 中等档（4 条）：稳步推进，感受填词连贯韵律 */
const MEDIUM_QUEST_TIER: readonly DailyQuestDef[] = [
  {
    id: 'med_words_10',
    title: '字字珠玑',
    desc: '今日累计填成 10 条词句',
    event: 'words_solved',
    target: 10,
    rewardCoins: 15,
    rewardHints: 0,
  },
  {
    id: 'med_words_12',
    title: '文思泉涌',
    desc: '今日累计填成 12 条词句',
    event: 'words_solved',
    target: 12,
    rewardCoins: 16,
    rewardHints: 0,
  },
  {
    id: 'med_clear_2',
    title: '双卷连捷',
    desc: '顺利通关任意 2 卷关卡',
    event: 'levels_cleared',
    target: 2,
    rewardCoins: 16,
    rewardHints: 0,
  },
  {
    id: 'med_combo_5',
    title: '妙语连珠',
    desc: '单局达成 5 连击落字',
    event: 'combo_hit',
    target: 5,
    rewardCoins: 15,
    rewardHints: 0,
  },
];

/** 探索档（4 条）：品味无瑕通关、特色雅卷与词句珍藏 */
const EXPLORE_QUEST_TIER: readonly DailyQuestDef[] = [
  {
    id: 'exp_flawless_1',
    title: '一气呵成',
    desc: '零失误完成任意 1 卷关卡',
    event: 'flawless_clear',
    target: 1,
    rewardCoins: 15,
    rewardHints: 1,
  },
  {
    id: 'exp_special_1',
    title: '雅游佳卷',
    desc: '完成 1 卷山河游历、飞花令或每日一卷',
    event: 'special_clear',
    target: 1,
    rewardCoins: 16,
    rewardHints: 0,
  },
  {
    id: 'exp_special_2',
    title: '曲水流觞',
    desc: '完成 2 卷山河游历、飞花令或每日一卷',
    event: 'special_clear',
    target: 2,
    rewardCoins: 18,
    rewardHints: 1,
  },
  {
    id: 'exp_fav_1',
    title: '摘句存芳',
    desc: '收藏 1 条心头好词句',
    event: 'favorite_word',
    target: 1,
    rewardCoins: 12,
    rewardHints: 0,
  },
];

const QUEST_TIERS: readonly (readonly DailyQuestDef[])[] = [
  EASY_QUEST_TIER,
  MEDIUM_QUEST_TIER,
  EXPLORE_QUEST_TIER,
];

/** 全部 12 条候选日课题池 */
export const DAILY_QUEST_POOL: readonly DailyQuestDef[] = [
  ...EASY_QUEST_TIER,
  ...MEDIUM_QUEST_TIER,
  ...EXPLORE_QUEST_TIER,
];

const QUEST_DEF_MAP = new Map<string, DailyQuestDef>(DAILY_QUEST_POOL.map((q) => [q.id, q]));

export function getDailyQuestDef(questId: string): DailyQuestDef | undefined {
  return QUEST_DEF_MAP.get(questId);
}

/**
 * 按日期确定性抽取今日 3 条雅帖：简单、中等、探索各 1 条，且事件类型互不重复。
 */
export function getTodayQuests(dateKey: string): readonly DailyQuestDef[] {
  const key = dateKey || getTodayDateKey();
  const rng = new SeededRandom(hashString(`word-cross:quests:${key}`));
  const usedEvents = new Set<QuestEventType>();
  const picked: DailyQuestDef[] = [];

  for (const tier of QUEST_TIERS) {
    const eligible = tier.filter((q) => !usedEvents.has(q.event));
    const chosen = rng.pick(eligible.length > 0 ? eligible : tier);
    picked.push(chosen);
    usedEvents.add(chosen.event);
  }

  return picked;
}

/**
 * 确保存档中的案头日课与指定日期同步；跨日自动刷新为当日 3 条雅帖。
 */
export function ensureDailyQuestsState(save: SaveData, todayKey?: string): DailyQuestsState {
  const dateKey = todayKey || getTodayDateKey();
  const quests = getTodayQuests(dateKey);

  if (!save.dailyQuests || save.dailyQuests.dateKey !== dateKey) {
    save.dailyQuests = {
      dateKey,
      items: quests.map((q) => ({
        id: q.id,
        progress: 0,
        claimed: false,
      })),
      bonusClaimed: false,
    };
    return save.dailyQuests;
  }

  const isAligned =
    save.dailyQuests.items.length === quests.length &&
    quests.every((q, idx) => save.dailyQuests.items[idx]?.id === q.id);

  if (!isAligned) {
    const existingById = new Map(save.dailyQuests.items.map((it) => [it.id, it]));
    save.dailyQuests.items = quests.map((q) => {
      const prev = existingById.get(q.id);
      if (!prev) {
        return { id: q.id, progress: 0, claimed: false };
      }
      return {
        id: q.id,
        progress: Math.max(0, Math.min(q.target, Math.floor(prev.progress))),
        claimed: Boolean(prev.claimed),
      };
    });
  }

  return save.dailyQuests;
}

/**
 * 推进匹配的未领取日课进度，返回本次新达标可领取的条数。
 * - `combo_hit` 按当日最高连击数取大更新（调用方传入当前连击值 `currentCombo`）。
 * - 其余事件按增量累加（默认 `amount = 1`）。
 */
export function recordDailyQuestEvent(
  save: SaveData,
  event: QuestEventType,
  amount = 1,
  todayKey?: string
): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const delta = Math.floor(amount);
  if (delta <= 0) return 0;

  const dateKey = todayKey || getTodayDateKey();
  const state = ensureDailyQuestsState(save, dateKey);
  const defs = getTodayQuests(dateKey);

  let newlyReached = 0;
  for (let i = 0; i < defs.length; i++) {
    const def = defs[i];
    if (def.event !== event) continue;

    const item = state.items[i];
    if (!item || item.claimed) continue;

    const wasDone = item.progress >= def.target;
    if (event === 'combo_hit') {
      item.progress = Math.min(def.target, Math.max(item.progress, delta));
    } else {
      item.progress = Math.min(def.target, item.progress + delta);
    }
    const isDone = item.progress >= def.target;

    if (!wasDone && isDone) {
      newlyReached += 1;
    }
  }

  return newlyReached;
}

/**
 * 领取单条已达标日课的墨韵币与锦囊奖励，并自动按规则将满额墨韵币兑换为锦囊。
 */
export function claimDailyQuest(
  save: SaveData,
  questId: string,
  todayKey?: string
): DailyQuestClaimResult {
  const dateKey = todayKey || getTodayDateKey();
  const state = ensureDailyQuestsState(save, dateKey);
  const defs = getTodayQuests(dateKey);

  const idx = defs.findIndex((q) => q.id === questId);
  if (idx < 0) {
    return { ok: false, coins: 0, hints: 0, convertedHints: 0 };
  }

  const def = defs[idx];
  const item = state.items[idx];
  if (!item || item.claimed || item.progress < def.target) {
    return { ok: false, coins: 0, hints: 0, convertedHints: 0 };
  }

  item.claimed = true;
  save.coins += def.rewardCoins;
  save.hints += def.rewardHints;
  const convertedHints = convertCoinsToHints(save);

  return {
    ok: true,
    coins: def.rewardCoins,
    hints: def.rewardHints,
    convertedHints,
  };
}

/**
 * 判断今日「日课圆满礼匣」是否可开启（三雅帖全达标且均已领取，且礼匣尚未领取）。
 */
export function canClaimDailyQuestsBonus(save: SaveData, todayKey?: string): boolean {
  const dateKey = todayKey || getTodayDateKey();
  if (!save.dailyQuests || save.dailyQuests.dateKey !== dateKey) return false;
  if (save.dailyQuests.bonusClaimed) return false;

  const defs = getTodayQuests(dateKey);
  if (defs.length === 0) return false;

  const itemsById = new Map(save.dailyQuests.items.map((it) => [it.id, it]));
  return defs.every((def) => {
    const it = itemsById.get(def.id);
    return Boolean(it && it.claimed && it.progress >= def.target);
  });
}

/**
 * 启开「日课圆满礼匣」：三雅帖全达标且领取后，额外获赠 25 墨韵币 + 1 锦囊。
 */
export function claimDailyQuestsBonus(save: SaveData, todayKey?: string): DailyQuestClaimResult {
  const dateKey = todayKey || getTodayDateKey();
  const state = ensureDailyQuestsState(save, dateKey);

  if (!canClaimDailyQuestsBonus(save, dateKey)) {
    return { ok: false, coins: 0, hints: 0, convertedHints: 0 };
  }

  state.bonusClaimed = true;
  save.coins += DAILY_QUEST_ALL_CLEAR_COINS;
  save.hints += DAILY_QUEST_ALL_CLEAR_HINTS;
  const convertedHints = convertCoinsToHints(save);

  return {
    ok: true,
    coins: DAILY_QUEST_ALL_CLEAR_COINS,
    hints: DAILY_QUEST_ALL_CLEAR_HINTS,
    convertedHints,
  };
}

/**
 * 统计当前可领取的日课条数（若「日课圆满礼匣」已可开启则再 +1），供入口红点提示使用。
 */
export function getClaimableDailyQuestsCount(save: SaveData, todayKey?: string): number {
  const dateKey = todayKey || getTodayDateKey();
  if (!save.dailyQuests || save.dailyQuests.dateKey !== dateKey) return 0;

  const defs = getTodayQuests(dateKey);
  const itemsById = new Map(save.dailyQuests.items.map((it) => [it.id, it]));

  let count = 0;
  let allClaimedAndDone = defs.length > 0;

  for (const def of defs) {
    const it = itemsById.get(def.id);
    const done = Boolean(it && it.progress >= def.target);
    const claimed = Boolean(it && it.claimed);
    if (done && !claimed) {
      count += 1;
    }
    if (!done || !claimed) {
      allClaimedAndDone = false;
    }
  }

  if (allClaimedAndDone && !save.dailyQuests.bonusClaimed) {
    count += 1;
  }

  return count;
}

// ============================================================================
// 二、墨香竹筒 · 每日一签（Daily Fortune Slip）
// ============================================================================

export type FortuneGrade = '上上签' | '上吉签' | '雅韵签' | '清欢签';

export interface FortuneSlipResult {
  dateKey: string;
  grade: FortuneGrade;
  poem: WordEntry;
  commentary: string;
  rewardCoins: number;
  rewardHints: number;
  alreadyDrawn: boolean;
  convertedHints?: number;
}

const VALID_FORTUNE_GRADES = new Set<FortuneGrade>(['上上签', '上吉签', '雅韵签', '清欢签']);

function isFortuneGrade(value: string): value is FortuneGrade {
  return VALID_FORTUNE_GRADES.has(value as FortuneGrade);
}

/** 16 条温润雅致、贴合读书填词意趣的古风签语解说（每条 24~27 字，零迷信） */
const FORTUNE_COMMENTARIES_BY_GRADE: Readonly<Record<FortuneGrade, readonly string[]>> = {
  上上签: [
    '墨香入怀，今日宜慢品一卷清词，静水流深自有回甘。',
    '春风拂案，笔下灵思恰如泉涌，落字成章满室生香。',
    '晴窗展卷，今日词心清朗通透，纵横落墨俱见佳句。',
    '锦笺初启，字里行间皆逢妙趣，一笔呵成胜意盈怀。',
  ],
  上吉签: [
    '清茶一盏伴书声，不急不躁落一字，佳句自来相逢。',
    '案头墨润纸微温，今日读书解词皆顺心，处处见清欢。',
    '晨光入卷好研墨，细品古人字句意，怡情养心最相宜。',
    '微风过竹韵悠长，今日宜择一雅卷细读，妙趣藏于转折处。',
  ],
  雅韵签: [
    '书卷有味需慢读，于一横一竖间品词韵，心安即是好时节。',
    '疏影横窗映素笺，今日宜温故知新，旧句重逢别有雅意。',
    '青瓷试茗墨初浓，落笔自有章法在，沉心静气乐其中。',
    '词林漫步莫匆匆，细辨文辞与义理，一字得当满盘生辉。',
  ],
  清欢签: [
    '偷得浮生半日闲，沏茶展卷填数词，清心明目最惬意。',
    '淡墨轻毫写自在，不求疾速但求精，一卷终了余韵悠长。',
    '竹影摇窗尘念静，安坐书案寻佳句，字字温润慰平生。',
    '兰亭清供伴朝暮，每日填词三五句，养性怡情岁月长。',
  ],
};

export const FORTUNE_COMMENTARIES: readonly string[] = [
  ...FORTUNE_COMMENTARIES_BY_GRADE['上上签'],
  ...FORTUNE_COMMENTARIES_BY_GRADE['上吉签'],
  ...FORTUNE_COMMENTARIES_BY_GRADE['雅韵签'],
  ...FORTUNE_COMMENTARIES_BY_GRADE['清欢签'],
];

const FALLBACK_FORTUNE_ENTRY: WordEntry = {
  text: '春风得意马蹄疾',
  meaning: '春风和煦，心情舒畅轻快，诸事顺心如意。',
  origin: '孟郊《登科后》',
  tag: '唐诗',
};

const AUSPICIOUS_TAGS = new Set<string>([
  '祝愿',
  '品德',
  '奋进',
  '才华',
  '情谊',
  '山水',
  '治学',
  '智慧',
  '心志',
  '诚信',
  '坚持',
  '传承',
  '风雅',
  '琴韵',
  '书画',
  '唐诗',
  '宋词',
  '诗词',
  '论语',
  '修身',
  '励志',
  '茶道',
  '雅趣',
  '节令',
  '吉庆',
  '祥瑞',
]);

const NEGATIVE_TEXT_RE =
  /[死亡杀灭败穷贫苦悲哀泣泪怨恨怒凶恶奸贼盗伪丑蠢傻笨瞎哑病痛灾祸惨破绝丧废孤凄愁忧叹耻辱罪刑斩叛贪欺骗诈逃危妒弃残堕腐朽懒惰狂妄慌怯卑鄙狡猾毒鬼妖魔血尸墓坟葬哭骂打抢偷输困断离别寒独冷落]/;

const NEGATIVE_MEANING_RE =
  /讽刺|贬义|批判|嘲讽|讥讽|批评|一无所获|一败涂地|毫无办法|自不量力|不自量力|没安好心|白费|一场空|假慈悲|恩怨|悲痛|悲怆|悲伤|惨重|惨烈|灭亡|覆灭|战乱|暴君|小人|奸诈|伪善|贪婪|懒惰|傲慢|急躁|敷衍|潦草|荒废|空虚|孤单|凄凉|忧愁|怨恨|愤怒|后悔|遗憾|羞耻|耻辱|罪恶|祸患|灾难|危难|危险|困境|痛苦|苦楚|委屈|尴尬|愚蠢|糊涂|盲目|轻率|鲁莽|短浅|狭隘|自私|虚伪|浮躁|炫耀|吹嘘|卖弄|挑剔|刁难|陷害|欺骗|背叛|决裂|断绝|失落|衰落|没落|消沉|绝望|无望|惨淡|凄惨|悲凉|失败|贫困/;

const POSITIVE_MEANING_RE =
  /温暖|美好|顺利|顺遂|吉祥|祥瑞|喜悦|欢愉|愉悦|欣喜|从容|豁达|平和|安宁|清幽|清雅|典雅|雅致|高洁|纯洁|生机|勃勃|光明|明媚|灿烂|绚烂|锦绣|秀丽|壮美|壮阔|清丽|明丽|知己|知音|情谊|融洽|和睦|和蔼|真诚|守信|诚恳|专心|认真|坚持|坚毅|进取|奋进|向上|豪情|才华|智慧|通达|领悟|修养|美德|奉献|润物|滋润|惬意|悠然|洒脱|超然|团圆|丰收|圆满|祝愿|赞美|赞叹|传颂|佳境|清辉|春风|明月|书香|茶香|花香/;

function isCleanFortuneEntry(entry: WordEntry): boolean {
  return !NEGATIVE_TEXT_RE.test(entry.text) && !NEGATIVE_MEANING_RE.test(entry.meaning);
}

function isAuspiciousFortuneEntry(entry: WordEntry): boolean {
  if (entry.text.length < 4 || entry.text.length > 8) return false;
  if (entry.tag === '歇后语') return false;
  if (entry.sourcePackId === 'folklore' || entry.sourcePackId === 'history') return false;
  if (!isCleanFortuneEntry(entry)) return false;

  const hasAuspiciousTag = Boolean(entry.tag && AUSPICIOUS_TAGS.has(entry.tag));
  return hasAuspiciousTag || POSITIVE_MEANING_RE.test(entry.meaning);
}

function selectAuspiciousPool(pool: readonly WordEntry[]): readonly WordEntry[] {
  if (pool.length === 0) return [FALLBACK_FORTUNE_ENTRY];

  const tierA = pool.filter(isAuspiciousFortuneEntry);
  if (tierA.length > 0) return tierA;

  const tierB = pool.filter((e) => e.tag !== '歇后语' && isCleanFortuneEntry(e));
  if (tierB.length > 0) return tierB;

  const tierC = pool.filter(isCleanFortuneEntry);
  if (tierC.length > 0) return tierC;

  return pool;
}

function pickFortuneCommentary(dateKey: string, grade: FortuneGrade): string {
  const list = FORTUNE_COMMENTARIES_BY_GRADE[grade];
  const idx = hashString(`word-cross:fortune-note:${dateKey}:${grade}`) % list.length;
  return list[idx];
}

function computeDeterministicFortune(
  dateKey: string,
  pool: readonly WordEntry[]
): {
  grade: FortuneGrade;
  poem: WordEntry;
  commentary: string;
  rewardCoins: number;
  rewardHints: number;
} {
  const gradeRng = new SeededRandom(hashString(`word-cross:fortune:${dateKey}`));
  const roll = gradeRng.int(100);

  let grade: FortuneGrade;
  let rewardCoins: number;
  let rewardHints: number;

  if (roll < 20) {
    grade = '上上签';
    rewardCoins = 15 + gradeRng.int(4); // 15~18
    rewardHints = 1;
  } else if (roll < 50) {
    grade = '上吉签';
    rewardCoins = 12 + gradeRng.int(4); // 12~15
    rewardHints = 0;
  } else if (roll < 78) {
    grade = '雅韵签';
    rewardCoins = 10 + gradeRng.int(4); // 10~13
    rewardHints = 0;
  } else {
    grade = '清欢签';
    rewardCoins = 8 + gradeRng.int(4); // 8~11
    rewardHints = 0;
  }

  const candidates = selectAuspiciousPool(pool);
  const poemRng = new SeededRandom(hashString(`word-cross:fortune-poem:${dateKey}`));
  const poem = poemRng.pick(candidates);
  const commentary = pickFortuneCommentary(dateKey, grade);

  return { grade, poem, commentary, rewardCoins, rewardHints };
}

/**
 * 判断今日是否已摇取「墨香竹筒 · 每日一签」。
 */
export function hasDrawnTodayFortune(save: SaveData, todayKey?: string): boolean {
  const dateKey = todayKey || getTodayDateKey();
  return Boolean(
    save.dailyFortune && save.dailyFortune.drawn && save.dailyFortune.dateKey === dateKey
  );
}

/**
 * 抽取今日「墨香竹筒 · 每日一签」：
 * - 离线按日期确定性精选温暖雅致的词句与古风签语解说；
 * - 首次抽签发放 8~18 墨韵币（上上签额外 +1 锦囊）并自动执行满额换锦囊；
 * - 同日再次调用完全幂等，返回同一枚吉签且绝不重复发奖。
 */
export function drawDailyFortune(
  save: SaveData,
  pool: readonly WordEntry[],
  todayKey?: string
): FortuneSlipResult {
  const dateKey = todayKey || getTodayDateKey();
  const det = computeDeterministicFortune(dateKey, pool);

  if (hasDrawnTodayFortune(save, dateKey)) {
    const saved = save.dailyFortune;
    const grade: FortuneGrade = isFortuneGrade(saved.grade) ? saved.grade : det.grade;
    const matchedPoem = saved.entryText ? pool.find((e) => e.text === saved.entryText) : undefined;
    const poem = matchedPoem ?? det.poem;
    const rewardCoins = saved.rewardCoins > 0 ? saved.rewardCoins : det.rewardCoins;
    const rewardHints = grade === '上上签' ? 1 : 0;
    const commentary = pickFortuneCommentary(dateKey, grade);

    return {
      dateKey,
      grade,
      poem,
      commentary,
      rewardCoins,
      rewardHints,
      alreadyDrawn: true,
      convertedHints: 0,
    };
  }

  save.dailyFortune = {
    dateKey,
    drawn: true,
    entryText: det.poem.text,
    grade: det.grade,
    rewardCoins: det.rewardCoins,
  };
  save.coins += det.rewardCoins;
  save.hints += det.rewardHints;
  const convertedHints = convertCoinsToHints(save);

  return {
    dateKey,
    grade: det.grade,
    poem: det.poem,
    commentary: det.commentary,
    rewardCoins: det.rewardCoins,
    rewardHints: det.rewardHints,
    alreadyDrawn: false,
    convertedHints,
  };
}
