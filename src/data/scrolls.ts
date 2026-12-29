import type { PackTone, WordEntry, WordPack } from '../types.ts';

export interface ThemedScrollDef {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly sealChar: string;
  readonly epigraph: string;
  readonly tone: PackTone;
  readonly chapters: 5;
  readonly keywords: readonly string[];
  readonly preferTags: readonly string[];
  readonly preferPackIds?: readonly string[];
  readonly rewardCoins: number;
  readonly rewardHints: number;
  readonly rewardStudyItemId?: string;
}

export const THEMED_SCROLLS: readonly ThemedScrollDef[] = [
  {
    id: 'spring_jiangnan',
    title: '江南春色',
    subtitle: '杏花春雨，水乡芳菲',
    sealChar: '春',
    epigraph: '春风又绿江南岸，明月何时照我还。——王安石',
    tone: 'bamboo',
    chapters: 5,
    keywords: ['春', '花', '柳', '燕', '桃', '杏', '绿', '莺', '芳', '暖', '晴', '春风', '江南', '细雨', '蝶', '溪', '红'],
    preferTags: ['春景', '唐诗', '宋诗', '宋词', '诗意', '景象'],
    preferPackIds: ['poetry', 'idioms'],
    rewardCoins: 35,
    rewardHints: 1,
  },
  {
    id: 'moon_breeze',
    title: '明月清风',
    subtitle: '松间清辉，江上微澜',
    sealChar: '月',
    epigraph: '明月松间照，清泉石上流。——王维',
    tone: 'indigo',
    chapters: 5,
    keywords: ['月', '明月', '清风', '风月', '星', '夜', '云', '影', '光', '露', '霜', '宵', '婵娟', '银河', '照', '松间'],
    preferTags: ['唐诗', '宋词', '心境', '诗意', '气象', '雅致'],
    preferPackIds: ['poetry', 'idioms'],
    rewardCoins: 40,
    rewardHints: 1,
  },
  {
    id: 'frontier_hero',
    title: '边塞烽烟',
    subtitle: '大漠孤烟，铁马金戈',
    sealChar: '塞',
    epigraph: '大漠孤烟直，长河落日圆。——王维',
    tone: 'seal',
    chapters: 5,
    keywords: ['塞', '漠', '沙', '军', '马', '剑', '戈', '烽', '兵', '战', '将', '关', '征', '胡', '铁', '弓', '箭', '雄', '勇', '旗', '鼓', '边', '阵'],
    preferTags: ['军旅', '气势', '唐诗', '乐府', '家国', '声势'],
    preferPackIds: ['idioms', 'poetry'],
    rewardCoins: 45,
    rewardHints: 1,
  },
  {
    id: 'four_gentlemen',
    title: '梅兰竹菊',
    subtitle: '四君高格，清芬傲骨',
    sealChar: '竹',
    epigraph: '千磨万击还坚劲，任尔东西南北风。——郑燮',
    tone: 'jade',
    chapters: 5,
    keywords: ['梅', '兰', '竹', '菊', '松', '柏', '莲', '荷', '桂', '香', '幽', '傲', '翠', '君子', '岁寒', '凌寒', '暗香', '高洁', '清芬'],
    preferTags: ['雅致', '诗意', '品德', '唐诗', '宋诗', '清诗'],
    preferPackIds: ['poetry', 'idioms'],
    rewardCoins: 45,
    rewardHints: 1,
    rewardStudyItemId: 'bamboo_holder',
  },
  {
    id: 'scholar_study',
    title: '劝学明志',
    subtitle: '博学笃志，温故知新',
    sealChar: '学',
    epigraph: '问渠那得清如许，为有源头活水来。——朱熹',
    tone: 'indigo',
    chapters: 5,
    keywords: ['学', '书', '读', '思', '问', '师', '志', '勤', '笔', '墨', '文', '才', '习', '卷', '儒', '经', '博', '知新'],
    preferTags: ['治学', '论语', '励志', '蒙学', '荀子', '教育', '才华', '心志'],
    preferPackIds: ['proverbs', 'idioms'],
    rewardCoins: 40,
    rewardHints: 1,
    rewardStudyItemId: 'huzhou_brush',
  },
  {
    id: 'friendship_wine',
    title: '知己清欢',
    subtitle: '把酒言欢，天涯比邻',
    sealChar: '友',
    epigraph: '海内存知己，天涯若比邻。——王勃',
    tone: 'plum',
    chapters: 5,
    keywords: ['友', '朋', '知己', '知音', '故人', '酒', '杯', '醉', '欢', '别', '送', '逢', '情', '义', '交', '伴', '樽', '酌', '把酒'],
    preferTags: ['情谊', '唐诗', '宋词', '默契', '喜悦', '团结'],
    preferPackIds: ['poetry', 'idioms', 'proverbs'],
    rewardCoins: 40,
    rewardHints: 1,
  },
  {
    id: 'mountains_rivers',
    title: '锦绣山河',
    subtitle: '峰峦叠翠，江海奔流',
    sealChar: '山',
    epigraph: '会当凌绝顶，一览众山小。——杜甫',
    tone: 'jade',
    chapters: 5,
    keywords: ['山', '水', '江', '河', '海', '峰', '岭', '湖', '溪', '泉', '川', '岳', '林', '石', '波', '浪', '峡', '洲'],
    preferTags: ['山水', '地理', '唐诗', '宋诗', '景象', '气象'],
    preferPackIds: ['poetry', 'idioms'],
    rewardCoins: 45,
    rewardHints: 1,
    rewardStudyItemId: 'sandalwood_rest',
  },
  {
    id: 'seasons_time',
    title: '岁时物候',
    subtitle: '四时流转，惜阴如金',
    sealChar: '时',
    epigraph: '盛年不重来，一日难再晨。——陶渊明',
    tone: 'gold',
    chapters: 5,
    keywords: ['时', '岁', '年', '春', '夏', '秋', '冬', '朝', '暮', '夕', '晨', '光阴', '节', '候', '昼', '季', '晓', '辰', '四时'],
    preferTags: ['时光', '岁时', '惜时', '变迁', '农谚', '春景', '秋景', '冬景', '夏景'],
    preferPackIds: ['idioms', 'poetry', 'proverbs'],
    rewardCoins: 45,
    rewardHints: 1,
  },
  {
    id: 'three_kingdoms',
    title: '风云史话',
    subtitle: '青史留名，群雄逐鹿',
    sealChar: '史',
    epigraph: '滚滚长江东逝水，浪花淘尽英雄。——杨慎',
    tone: 'seal',
    chapters: 5,
    keywords: ['史', '汉', '唐', '秦', '楚', '魏', '吴', '蜀', '赵', '齐', '晋', '宋', '周', '王', '帝', '侯', '霸', '雄', '国', '英雄', '青史', '汗青', '春秋'],
    preferTags: ['典故', '史传', '历史', '家国', '人物', '成败'],
    preferPackIds: ['idioms', 'proverbs'],
    rewardCoins: 50,
    rewardHints: 2,
  },
  {
    id: 'tea_arts',
    title: '琴茶雅集',
    subtitle: '清茶书画，丝竹雅韵',
    sealChar: '雅',
    epigraph: '独坐幽篁里，弹琴复长啸。——王维',
    tone: 'bamboo',
    chapters: 5,
    keywords: ['琴', '棋', '书', '画', '茶', '诗', '词', '歌', '舞', '音', '弦', '墨', '纸', '笔', '砚', '雅', '韵', '曲', '笛', '箫', '茗', '丝竹', '宫商'],
    preferTags: ['书画', '艺术', '音乐', '雅致', '文化', '文风', '诗意'],
    preferPackIds: ['idioms', 'poetry'],
    rewardCoins: 50,
    rewardHints: 2,
    rewardStudyItemId: 'guqin',
  },
  {
    id: 'autumn_nostalgia',
    title: '秋思寄远',
    subtitle: '霜叶丹枫，鸿雁传书',
    sealChar: '秋',
    epigraph: '停车坐爱枫林晚，霜叶红于二月花。——杜牧',
    tone: 'gold',
    chapters: 5,
    keywords: ['秋', '霜', '枫', '菊', '雁', '归', '乡', '思', '愁', '孤', '凉', '落叶', '落木', '黄花', '家书', '西风', '萧萧', '暮', '篱'],
    preferTags: ['秋景', '行旅', '唐诗', '宋词', '情感', '回忆'],
    preferPackIds: ['poetry', 'idioms'],
    rewardCoins: 45,
    rewardHints: 1,
  },
  {
    id: 'winter_plum',
    title: '寒江傲雪',
    subtitle: '瑞雪映梅，岁寒松柏',
    sealChar: '雪',
    epigraph: '墙角数枝梅，凌寒独自开。——王安石',
    tone: 'indigo',
    chapters: 5,
    keywords: ['雪', '寒', '冰', '冬', '霜', '梅', '冷', '冻', '松', '柏', '银', '凛', '冽', '腊', '玉', '素', '皑', '寒江', '白雪'],
    preferTags: ['冬景', '唐诗', '宋诗', '品德', '坚持', '心志'],
    preferPackIds: ['poetry', 'idioms', 'proverbs'],
    rewardCoins: 50,
    rewardHints: 1,
  },
  {
    id: 'family_virtue',
    title: '齐家修身',
    subtitle: '厚德载物，家风绵长',
    sealChar: '德',
    epigraph: '德不孤，必有邻。——《论语·里仁》',
    tone: 'jade',
    chapters: 5,
    keywords: ['德', '仁', '义', '礼', '信', '孝', '善', '诚', '谦', '敬', '廉', '和', '亲', '慈', '母', '修身', '君子', '贤', '忠', '厚德'],
    preferTags: ['品德', '修身', '家训', '家庭', '论语', '孟子', '礼仪', '诚信', '大学', '中庸'],
    preferPackIds: ['proverbs', 'idioms'],
    rewardCoins: 45,
    rewardHints: 1,
  },
  {
    id: 'folk_wisdom',
    title: '人间烟火',
    subtitle: '市井常情，世事洞明',
    sealChar: '俗',
    epigraph: '莫笑农家腊酒浑，丰年留客足鸡豚。——陆游',
    tone: 'gold',
    chapters: 5,
    keywords: ['农', '耕', '渔', '樵', '村', '田', '桑', '麻', '鸡', '犬', '炊', '烟', '市', '井', '桥', '舟', '邻', '茶', '酒', '米', '衣', '食', '灶', '舍'],
    preferTags: ['谚语', '生活', '民俗', '世态', '处世', '农谚', '勤劳', '饮食', '田园'],
    preferPackIds: ['proverbs', 'idioms'],
    rewardCoins: 45,
    rewardHints: 1,
  },
  {
    id: 'craft_skill',
    title: '匠心妙手',
    subtitle: '切磋琢磨，炉火纯青',
    sealChar: '匠',
    epigraph: '工欲善其事，必先利其器。——《论语·卫灵公》',
    tone: 'plum',
    chapters: 5,
    keywords: ['工', '匠', '巧', '妙', '精', '技', '艺', '器', '雕', '琢', '铸', '造', '炼', '织', '绣', '绘', '构', '裁', '磨', '神工', '妙手', '绝技'],
    preferTags: ['技艺', '才干', '创新', '赞美', '建筑', '书画', '治事', '勤劳'],
    preferPackIds: ['idioms', 'proverbs'],
    rewardCoins: 50,
    rewardHints: 2,
    rewardStudyItemId: 'ge_washer',
  },
  {
    id: 'strategy_mind',
    title: '运筹帷幄',
    subtitle: '审时度势，决胜千里',
    sealChar: '谋',
    epigraph: '知彼知己，百战不殆。——《孙子兵法》',
    tone: 'seal',
    chapters: 5,
    keywords: ['谋', '计', '策', '智', '慧', '筹', '局', '势', '机', '兵法', '胜', '败', '断', '虑', '奇', '攻', '守', '略', '算', '权', '韬'],
    preferTags: ['策略', '智慧', '兵法', '局势', '成败', '决断', '治事', '警示', '老子'],
    preferPackIds: ['idioms', 'proverbs'],
    rewardCoins: 55,
    rewardHints: 2,
  },
  {
    id: 'nature_creatures',
    title: '草木生灵',
    subtitle: '鸢飞鱼跃，万物欣荣',
    sealChar: '生',
    epigraph: '两个黄鹂鸣翠柳，一行白鹭上青天。——杜甫',
    tone: 'bamboo',
    chapters: 5,
    keywords: ['鸟', '鱼', '龙', '凤', '马', '虎', '鹤', '燕', '雁', '蝉', '蝶', '莺', '鹭', '鸥', '猿', '鹿', '草', '木', '林', '树', '禽', '兽', '虫', '蛙', '蜂'],
    preferTags: ['状物', '景物', '自然', '比喻', '春景', '夏景'],
    preferPackIds: ['idioms', 'poetry'],
    rewardCoins: 50,
    rewardHints: 1,
  },
  {
    id: 'grand_anthology',
    title: '千秋绝唱',
    subtitle: '珠玉满篇，百代流芳',
    sealChar: '绝',
    epigraph: '文章千古事，得失寸心知。——杜甫',
    tone: 'plum',
    chapters: 5,
    keywords: ['千秋', '万古', '江山', '明月', '春风', '沧海', '青山', '白云', '天地', '九州', '乾坤', '浩然', '风流', '长河', '银河', '星河', '锦绣', '无双', '万里', '千年'],
    preferTags: ['唐诗', '宋词', '宋诗', '诗经', '楚辞', '论语', '典故', '赞美'],
    preferPackIds: ['poetry', 'proverbs', 'idioms'],
    rewardCoins: 60,
    rewardHints: 2,
  },
];

const SCROLL_MAP = new Map<string, ThemedScrollDef>(THEMED_SCROLLS.map((s) => [s.id, s]));

export function getThemedScroll(id: string): ThemedScrollDef | undefined {
  return SCROLL_MAP.get(id);
}

interface ScoredEntry {
  readonly entry: WordEntry;
  readonly themeScore: number;
  readonly packPreferred: boolean;
}

const MIN_PRIMARY_THRESHOLD = 90;
const TARGET_FALLBACK_POOL = 120;
const MAX_PRIMARY_POOL = 220;
const MIN_CONNECTED_BRIDGES = 45;

const scrollPackCache = new WeakMap<readonly WordEntry[], Map<string, WordPack>>();

function addEntryChars(charFreq: Map<string, number>, text: string): void {
  const seen = new Set<string>();
  for (const ch of text) {
    if (seen.has(ch)) continue;
    seen.add(ch);
    charFreq.set(ch, (charFreq.get(ch) ?? 0) + 1);
  }
}

function measureConnectivity(charFreq: Map<string, number>, text: string): number {
  const seen = new Set<string>();
  let score = 0;
  for (const ch of text) {
    if (seen.has(ch)) continue;
    seen.add(ch);
    const freq = charFreq.get(ch) ?? 0;
    if (freq > 0) {
      score += Math.min(freq, 12);
    }
  }
  return score;
}

function scoreThemeRelevance(
  entry: WordEntry,
  keywords: readonly string[],
  tagSet: Set<string>,
  packSet: Set<string> | null
): ScoredEntry {
  let themeScore = 0;
  let textScore = 0;
  let metaHits = 0;

  for (const kw of keywords) {
    if (entry.text.includes(kw)) {
      textScore += kw.length >= 2 ? 22 : 14;
    } else if (entry.meaning.includes(kw) || (entry.origin && entry.origin.includes(kw))) {
      metaHits++;
    }
  }

  themeScore += Math.min(textScore, 44);
  themeScore += Math.min(metaHits, 3) * 4;

  if (entry.tag && tagSet.has(entry.tag)) {
    themeScore += 10;
  }

  const packPreferred = Boolean(
    packSet && entry.sourcePackId && packSet.has(entry.sourcePackId)
  );

  if (themeScore > 0 && packPreferred) {
    themeScore += 3;
  }

  return { entry, themeScore, packPreferred };
}

/**
 * 为指定主题雅卷从全量词库中构建高贴合、高连通的专属 WordPack。
 * 优先收录精准匹配主题关键词与标签的词条；不足时按共享字连通性择优补足，
 * 确保任意主题卷的 5 关均能被 generatePuzzle 稳定生成且紧扣意境。
 */
export function buildScrollPack(
  scroll: ThemedScrollDef,
  allEntries: readonly WordEntry[]
): WordPack {
  let byScroll = scrollPackCache.get(allEntries);
  if (!byScroll) {
    byScroll = new Map<string, WordPack>();
    scrollPackCache.set(allEntries, byScroll);
  }
  const cached = byScroll.get(scroll.id);
  if (cached) return cached;

  const uniqueEntries: WordEntry[] = [];
  const seenText = new Set<string>();
  for (const entry of allEntries) {
    if (!seenText.has(entry.text)) {
      seenText.add(entry.text);
      uniqueEntries.push(entry);
    }
  }

  const tagSet = new Set<string>(scroll.preferTags);
  const packSet = scroll.preferPackIds ? new Set<string>(scroll.preferPackIds) : null;

  const scored = uniqueEntries.map((entry) =>
    scoreThemeRelevance(entry, scroll.keywords, tagSet, packSet)
  );

  // 第一阶段：收集高相关主题词条（至少命中字面关键词、标签或多项释义匹配）
  const primaryCandidates = scored.filter((item) => item.themeScore >= 10);

  // 计算主题候选内部字频，保证优先保留既紧扣主题又能彼此交叉的词条
  const primaryCharFreq = new Map<string, number>();
  for (const item of primaryCandidates) {
    addEntryChars(primaryCharFreq, item.entry.text);
  }

  primaryCandidates.sort((a, b) => {
    const lengthBonusA = a.entry.text.length <= 5 ? 4 : a.entry.text.length <= 7 ? 2 : 0;
    const lengthBonusB = b.entry.text.length <= 5 ? 4 : b.entry.text.length <= 7 ? 2 : 0;
    const connA = measureConnectivity(primaryCharFreq, a.entry.text);
    const connB = measureConnectivity(primaryCharFreq, b.entry.text);
    const totalA = a.themeScore * 3 + Math.min(connA, 28) + lengthBonusA;
    const totalB = b.themeScore * 3 + Math.min(connB, 28) + lengthBonusB;
    if (totalB !== totalA) return totalB - totalA;
    return a.entry.text.localeCompare(b.entry.text, 'zh-CN');
  });

  const selected: WordEntry[] = [];
  const selectedTexts = new Set<string>();
  const poolCharFreq = new Map<string, number>();

  const pushEntry = (entry: WordEntry): void => {
    if (selectedTexts.has(entry.text)) return;
    selectedTexts.add(entry.text);
    selected.push(entry);
    addEntryChars(poolCharFreq, entry.text);
  };

  for (const item of primaryCandidates) {
    if (selected.length >= MAX_PRIMARY_POOL) break;
    pushEntry(item.entry);
  }

  // 检查短中长度高连通桥接词数量，避免纯长句卷在低关卡小棋盘上难以交叉
  const countConnectedBridges = (): number => {
    let bridges = 0;
    for (const entry of selected) {
      if (entry.text.length > 5) continue;
      let sharedChars = 0;
      const seen = new Set<string>();
      for (const ch of entry.text) {
        if (seen.has(ch)) continue;
        seen.add(ch);
        if ((poolCharFreq.get(ch) ?? 0) >= 2) {
          sharedChars++;
        }
      }
      if (sharedChars >= 2) bridges++;
    }
    return bridges;
  };

  // 第二阶段：若精准词条不足 90 条或短中桥接词不足，按共享字连通性择优补足
  const needSizeFallback = selected.length < MIN_PRIMARY_THRESHOLD;
  const needBridgeFallback = countConnectedBridges() < MIN_CONNECTED_BRIDGES;

  if (needSizeFallback || needBridgeFallback) {
    const targetCount = needSizeFallback
      ? Math.max(TARGET_FALLBACK_POOL, selected.length)
      : Math.min(MAX_PRIMARY_POOL + 30, selected.length + 35);

    const remaining = scored.filter((item) => !selectedTexts.has(item.entry.text));
    remaining.sort((a, b) => {
      const connA = measureConnectivity(poolCharFreq, a.entry.text);
      const connB = measureConnectivity(poolCharFreq, b.entry.text);
      const compactA = a.entry.text.length <= 5 ? 8 : a.entry.text.length <= 7 ? 3 : 0;
      const compactB = b.entry.text.length <= 5 ? 8 : b.entry.text.length <= 7 ? 3 : 0;
      const packA = a.packPreferred ? 6 : 0;
      const packB = b.packPreferred ? 6 : 0;
      const scoreA = connA * 2 + a.themeScore * 2.5 + compactA + packA;
      const scoreB = connB * 2 + b.themeScore * 2.5 + compactB + packB;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.entry.text.localeCompare(b.entry.text, 'zh-CN');
    });

    for (const item of remaining) {
      if (selected.length >= targetCount && countConnectedBridges() >= MIN_CONNECTED_BRIDGES) {
        break;
      }
      if (selected.length >= targetCount + 25) break;
      pushEntry(item.entry);
    }
  }

  const pack: WordPack = {
    id: `scroll:${scroll.id}`,
    name: scroll.title,
    shortName: scroll.sealChar,
    description: `${scroll.subtitle}——${scroll.epigraph}`,
    unitLabel: '词句',
    entries: selected,
    minWords: 3,
    maxWords: 6,
    tone: scroll.tone,
    isComposite: true,
  };

  byScroll.set(scroll.id, pack);
  return pack;
}
