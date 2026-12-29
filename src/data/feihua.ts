import type { PackTone, SaveData, WordEntry, WordPack } from '../types.ts';

export interface FeihuaCharDef {
  readonly char: string;
  readonly title: string;
  readonly subtitle: string;
  readonly epigraph: string;
  readonly tone: PackTone;
  readonly tiers: 5;
  readonly rewardCoins: number;
  readonly rewardHints: number;
}

export const FEIHUA_CHARS: readonly FeihuaCharDef[] = [
  {
    char: '花',
    title: '飞花寻芳',
    subtitle: '百花竞放，字字生香',
    epigraph: '春城无处不飞花。——韩翃',
    tone: 'plum',
    tiers: 5,
    rewardCoins: 40,
    rewardHints: 1,
  },
  {
    char: '月',
    title: '明月清辉',
    subtitle: '玉轮悬夜，映照千秋',
    epigraph: '海上生明月，天涯共此时。——张九龄',
    tone: 'indigo',
    tiers: 5,
    rewardCoins: 40,
    rewardHints: 1,
  },
  {
    char: '春',
    title: '春风化雨',
    subtitle: '芳菲满目，万象生新',
    epigraph: '等闲识得东风面，万紫千红总是春。——朱熹',
    tone: 'bamboo',
    tiers: 5,
    rewardCoins: 40,
    rewardHints: 1,
  },
  {
    char: '风',
    title: '长风万里',
    subtitle: '清飙拂袖，意气扶摇',
    epigraph: '长风破浪会有时，直挂云帆济沧海。——李白',
    tone: 'jade',
    tiers: 5,
    rewardCoins: 40,
    rewardHints: 1,
  },
  {
    char: '人',
    title: '人间清欢',
    subtitle: '烟火情长，风物皆亲',
    epigraph: '但愿人长久，千里共婵娟。——苏轼',
    tone: 'plum',
    tiers: 5,
    rewardCoins: 40,
    rewardHints: 1,
  },
  {
    char: '山',
    title: '青山叠翠',
    subtitle: '层峦入画，秀色横空',
    epigraph: '两岸青山相对出，孤帆一片日边来。——李白',
    tone: 'jade',
    tiers: 5,
    rewardCoins: 45,
    rewardHints: 1,
  },
  {
    char: '水',
    title: '碧水长流',
    subtitle: '清溪漱玉，江海奔腾',
    epigraph: '山重水复疑无路，柳暗花明又一村。——陆游',
    tone: 'indigo',
    tiers: 5,
    rewardCoins: 45,
    rewardHints: 1,
  },
  {
    char: '云',
    title: '行云流水',
    subtitle: '舒卷自在，气象万千',
    epigraph: '行到水穷处，坐看云起时。——王维',
    tone: 'bamboo',
    tiers: 5,
    rewardCoins: 45,
    rewardHints: 1,
  },
  {
    char: '雨',
    title: '杏花微雨',
    subtitle: '细丝润物，烟雨苍茫',
    epigraph: '好雨知时节，当春乃发生。——杜甫',
    tone: 'jade',
    tiers: 5,
    rewardCoins: 45,
    rewardHints: 1,
  },
  {
    char: '秋',
    title: '金秋送爽',
    subtitle: '天高云淡，霜色苍劲',
    epigraph: '秋风萧瑟，洪波涌起。——曹操',
    tone: 'gold',
    tiers: 5,
    rewardCoins: 45,
    rewardHints: 1,
  },
  {
    char: '心',
    title: '澄怀观心',
    subtitle: '赤诚见性，冰玉在怀',
    epigraph: '洛阳亲友如相问，一片冰心在玉壶。——王昌龄',
    tone: 'seal',
    tiers: 5,
    rewardCoins: 45,
    rewardHints: 1,
  },
  {
    char: '天',
    title: '海阔天空',
    subtitle: '苍穹寥廓，万里骋怀',
    epigraph: '落霞与孤鹜齐飞，秋水共长天一色。——王勃',
    tone: 'indigo',
    tiers: 5,
    rewardCoins: 45,
    rewardHints: 1,
  },
  {
    char: '明',
    title: '朗润清明',
    subtitle: '光风霁月，澄澈照人',
    epigraph: '沧海月明珠有泪，蓝田日暖玉生烟。——李商隐',
    tone: 'gold',
    tiers: 5,
    rewardCoins: 45,
    rewardHints: 1,
  },
  {
    char: '日',
    title: '旭日东升',
    subtitle: '朝晖暮霭，光景常新',
    epigraph: '白日依山尽，黄河入海流。——王之涣',
    tone: 'seal',
    tiers: 5,
    rewardCoins: 45,
    rewardHints: 1,
  },
  {
    char: '千',
    title: '千树春风',
    subtitle: '登高极目，万象归心',
    epigraph: '忽如一夜春风来，千树万树梨花开。——岑参',
    tone: 'plum',
    tiers: 5,
    rewardCoins: 50,
    rewardHints: 2,
  },
  {
    char: '白',
    title: '白云出岫',
    subtitle: '素色清雅，逸气横生',
    epigraph: '远上寒山石径斜，白云生处有人家。——杜牧',
    tone: 'bamboo',
    tiers: 5,
    rewardCoins: 50,
    rewardHints: 2,
  },
  {
    char: '长',
    title: '长河远韵',
    subtitle: '江天浩渺，文脉绵延',
    epigraph: '无边落木萧萧下，不尽长江滚滚来。——杜甫',
    tone: 'seal',
    tiers: 5,
    rewardCoins: 50,
    rewardHints: 2,
  },
  {
    char: '金',
    title: '金声玉振',
    subtitle: '披沙拣金，雅韵铿锵',
    epigraph: '千淘万漉虽辛苦，吹尽狂沙始到金。——刘禹锡',
    tone: 'gold',
    tiers: 5,
    rewardCoins: 55,
    rewardHints: 2,
  },
  {
    char: '清',
    title: '清风雅韵',
    subtitle: '竹影生凉，素心致远',
    epigraph: '不要人夸好颜色，只留清气满乾坤。——王冕',
    tone: 'bamboo',
    tiers: 5,
    rewardCoins: 55,
    rewardHints: 2,
  },
  {
    char: '雪',
    title: '瑞雪映梅',
    subtitle: '琼花漫舞，素裹银装',
    epigraph: '孤舟蓑笠翁，独钓寒江雪。——柳宗元',
    tone: 'indigo',
    tiers: 5,
    rewardCoins: 55,
    rewardHints: 2,
  },
];

const FEIHUA_CHAR_MAP = new Map<string, FeihuaCharDef>(
  FEIHUA_CHARS.map((def) => [def.char, def])
);

const SOURCE_ORDER: readonly string[] = [
  'poetry',
  'idioms',
  'proverbs',
  'folklore',
  'history',
  'culture',
];

const MAX_FEIHUA_POOL = 180;

const feihuaPackCache = new WeakMap<readonly WordEntry[], Map<string, WordPack>>();

export function getFeihuaCharDef(char: string): FeihuaCharDef | undefined {
  return FEIHUA_CHAR_MAP.get(char);
}

function countValidClearedTiers(completedTiers: readonly number[] | undefined, maxTiers: number): number {
  if (!completedTiers || completedTiers.length === 0) return 0;
  const unique = new Set<number>();
  for (const tier of completedTiers) {
    const n = Math.floor(tier);
    if (Number.isFinite(n) && n >= 1 && n <= maxTiers) {
      unique.add(n);
    }
  }
  return unique.size;
}

export function getFeihuaMasteredCount(save: SaveData): number {
  let mastered = 0;
  for (const def of FEIHUA_CHARS) {
    const state = save.feihua?.[def.char];
    if (countValidClearedTiers(state?.completedTiers, def.tiers) >= def.tiers) {
      mastered++;
    }
  }
  return mastered;
}

export function getFeihuaTotalTiersCleared(save: SaveData): number {
  let total = 0;
  for (const def of FEIHUA_CHARS) {
    const state = save.feihua?.[def.char];
    total += countValidClearedTiers(state?.completedTiers, def.tiers);
  }
  return total;
}

interface ScoredFeihuaEntry {
  readonly entry: WordEntry;
  readonly sourceKey: string;
  readonly score: number;
}

function scoreFeihuaEntry(
  entry: WordEntry,
  lingChar: string,
  charFreq: Map<string, number>
): number {
  const seen = new Set<string>();
  let secondaryConnectivity = 0;
  let lingOccurrences = 0;

  for (const ch of entry.text) {
    if (ch === lingChar) {
      lingOccurrences++;
      continue;
    }
    if (seen.has(ch)) continue;
    seen.add(ch);
    const freq = charFreq.get(ch) ?? 0;
    if (freq >= 2) {
      secondaryConnectivity += Math.min(freq - 1, 12);
    }
  }

  const len = entry.text.length;
  const compactBonus = len <= 4 ? 10 : len === 5 ? 8 : len <= 7 ? 3 : 0;
  const multiLingBonus = lingOccurrences >= 2 ? 4 : 0;
  return secondaryConnectivity * 2 + compactBonus + multiLingBonus;
}

/**
 * 为指定飞花令字从全量词库中构建严格 100% 含该令字的专属 WordPack。
 * 兼顾跨词库多样性（诗词/成语/格言/俗语/史典/风物）与除令字外的高共享字连通性，
 * 并通过 WeakMap 按词库引用缓存，保证零重复计算且高连通可解。
 */
export function buildFeihuaPack(
  lingChar: string,
  allEntries: readonly WordEntry[]
): WordPack {
  let byChar = feihuaPackCache.get(allEntries);
  if (!byChar) {
    byChar = new Map<string, WordPack>();
    feihuaPackCache.set(allEntries, byChar);
  }
  const cached = byChar.get(lingChar);
  if (cached) return cached;

  const matched: WordEntry[] = [];
  const seenText = new Set<string>();
  const charFreq = new Map<string, number>();

  for (const entry of allEntries) {
    if (!entry.text.includes(lingChar)) continue;
    if (seenText.has(entry.text)) continue;
    seenText.add(entry.text);
    matched.push(entry);

    const uniqChars = new Set<string>();
    for (const ch of entry.text) {
      if (uniqChars.has(ch)) continue;
      uniqChars.add(ch);
      charFreq.set(ch, (charFreq.get(ch) ?? 0) + 1);
    }
  }

  const buckets = new Map<string, ScoredFeihuaEntry[]>();
  for (const entry of matched) {
    const sourceKey = entry.sourcePackId ?? 'other';
    const scoredItem: ScoredFeihuaEntry = {
      entry,
      sourceKey,
      score: scoreFeihuaEntry(entry, lingChar, charFreq),
    };
    let list = buckets.get(sourceKey);
    if (!list) {
      list = [];
      buckets.set(sourceKey, list);
    }
    list.push(scoredItem);
  }

  for (const list of buckets.values()) {
    list.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.entry.text.localeCompare(b.entry.text, 'zh-CN');
    });
  }

  // 按跨库轮转择优抽取，确保六大词库均有代表性且高连通词居前
  const orderedKeys: string[] = [];
  for (const key of SOURCE_ORDER) {
    if (buckets.has(key)) orderedKeys.push(key);
  }
  for (const key of buckets.keys()) {
    if (!orderedKeys.includes(key)) orderedKeys.push(key);
  }

  const cursors = new Map<string, number>(orderedKeys.map((k) => [k, 0]));
  const selected: WordEntry[] = [];
  const cap = Math.min(matched.length, MAX_FEIHUA_POOL);

  while (selected.length < cap) {
    let progressed = false;
    for (const key of orderedKeys) {
      if (selected.length >= cap) break;
      const list = buckets.get(key);
      const idx = cursors.get(key) ?? 0;
      if (list && idx < list.length) {
        selected.push(list[idx].entry);
        cursors.set(key, idx + 1);
        progressed = true;
      }
    }
    if (!progressed) break;
  }

  const def = getFeihuaCharDef(lingChar);
  const pack: WordPack = {
    id: `feihua:${lingChar}`,
    name: def ? def.title : `飞花「${lingChar}」令`,
    shortName: lingChar,
    description: def
      ? `${def.subtitle}——${def.epigraph}`
      : `全盘词句皆含「${lingChar}」字，纵横飞花相扣。`,
    unitLabel: '词句',
    entries: selected,
    minWords: 3,
    maxWords: 7,
    tone: def?.tone ?? 'seal',
    isComposite: true,
  };

  byChar.set(lingChar, pack);
  return pack;
}
