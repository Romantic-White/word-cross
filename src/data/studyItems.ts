import type { SaveData } from '../types.ts';
import { getTotalClearedCount } from '../sim/progression.ts';

export type StudyItemId =
  | 'duan_inkstone'
  | 'huzhou_brush'
  | 'hui_inkstick'
  | 'xuan_paper'
  | 'jade_paperweight'
  | 'bamboo_holder'
  | 'ge_washer'
  | 'shoushan_seal'
  | 'jun_waterdropper'
  | 'sandalwood_rest'
  | 'folding_fan'
  | 'guqin';

export interface StudyItemDef {
  readonly id: StudyItemId;
  readonly name: string;
  readonly category: string;
  readonly dynasty: string;
  readonly tagline: string;
  readonly story: string;
  readonly costCoins: number;
  readonly freeConditionDesc: string;
  readonly checkFreeUnlock: (save: SaveData) => boolean;
}

const SCROLL_COMPLETE_CHAPTERS = 5;

function isScrollCompleted(save: SaveData, scrollId: string): boolean {
  const progress = save.scrolls[scrollId];
  return Boolean(progress && progress.completedChapters.length >= SCROLL_COMPLETE_CHAPTERS);
}

export const STUDY_ITEMS: readonly StudyItemDef[] = [
  {
    id: 'duan_inkstone',
    name: '端溪石砚',
    category: '砚',
    dynasty: '唐宋·端州',
    tagline: '润泽发墨，群砚之首',
    story: '端砚产自广东肇庆古端州斧柯山一带，始采于唐代而盛于宋。石质致密温润，呵气成露，发墨细腻而不损笔毫，自古位列中国四大名砚之首。',
    costCoins: 0,
    freeConditionDesc: '初入书斋默认获赠',
    checkFreeUnlock: () => true,
  },
  {
    id: 'xuan_paper',
    name: '泾县玉版宣',
    category: '纸',
    dynasty: '唐宋·宣州',
    tagline: '轻似蝉翼，寿逾千年',
    story: '宣纸产于安徽泾县，因古属宣州得名。以青檀树皮与沙田稻草为原料，经浸泡、蒸煮、日晒百余道工序制成，润墨层次分明，素有纸寿千年之誉。',
    costCoins: 30,
    freeConditionDesc: '累计通关 2 关免费获赠，或 30 墨韵币雅兑',
    checkFreeUnlock: (save) => getTotalClearedCount(save) >= 2,
  },
  {
    id: 'huzhou_brush',
    name: '湖州善琏笔',
    category: '笔',
    dynasty: '元明·湖州',
    tagline: '尖齐圆健，落纸生风',
    story: '湖笔出自浙江湖州善琏镇，元代起渐代宣笔成为制笔翘楚。精选山羊毛或野兔脊毛，择毫、水盆、择笔技艺严谨，兼具尖、齐、圆、健四德。',
    costCoins: 50,
    freeConditionDesc: '通关雅卷《劝学明志》或累计通关 5 关免费获赠',
    checkFreeUnlock: (save) =>
      isScrollCompleted(save, 'scholar_study') || getTotalClearedCount(save) >= 5,
  },
  {
    id: 'hui_inkstick',
    name: '徽州松烟墨',
    category: '墨',
    dynasty: '南唐·徽州',
    tagline: '一点如漆，松香入卷',
    story: '徽墨肇始于南唐奚超、李廷珪父子南迁歙州之后，以黄山古松烧烟，和以阿胶与冰片麝香杵捣成锭。墨色乌润沉厚，历久不褪，世称一点如漆。',
    costCoins: 65,
    freeConditionDesc: '累计通关 8 关免费获赠，或 65 墨韵币雅兑',
    checkFreeUnlock: (save) => getTotalClearedCount(save) >= 8,
  },
  {
    id: 'bamboo_holder',
    name: '嘉定留青笔筒',
    category: '器',
    dynasty: '明清·嘉定',
    tagline: '竹表留青，刀下生韵',
    story: '明代正德嘉靖年间，朱鹤父子在江苏嘉定开竹刻一派。留青法保留竹面青皮作图纹，铲去余地显露竹肌，经岁久摩挲，青皮渐呈琥珀深红。',
    costCoins: 80,
    freeConditionDesc: '通关雅卷《梅兰竹菊》免费获赠，或 80 墨韵币雅兑',
    checkFreeUnlock: (save) => isScrollCompleted(save, 'four_gentlemen'),
  },
  {
    id: 'sandalwood_rest',
    name: '紫檀五峰笔山',
    category: '架',
    dynasty: '明清·江南',
    tagline: '案头小岳，搁笔生静',
    story: '笔山又称笔搁，用于书写间隙承放润墨毛笔，免污书卷。常仿远山绵延雕成三峰或五峰之势，置诸砚侧，令文人伏案之时亦见卧游丘壑之趣。',
    costCoins: 90,
    freeConditionDesc: '通关雅卷《锦绣山河》免费获赠，或 90 墨韵币雅兑',
    checkFreeUnlock: (save) => isScrollCompleted(save, 'mountains_rivers'),
  },
  {
    id: 'jade_paperweight',
    name: '和田青玉镇纸',
    category: '镇',
    dynasty: '明清·玉作',
    tagline: '温润如脂，压卷定心',
    story: '镇纸古称书镇，用以压平宣纸长卷，便于运笔挥毫。明清文人尤尚玉镇，多取和田青玉或白玉琢成素条，手感沉实微凉，寓君子比德于玉之意。',
    costCoins: 105,
    freeConditionDesc: '文阶达「进士」（16 关）免费获赠，或 105 墨韵币雅兑',
    checkFreeUnlock: (save) => getTotalClearedCount(save) >= 16,
  },
  {
    id: 'ge_washer',
    name: '哥窑金丝笔洗',
    category: '器',
    dynasty: '宋·哥窑',
    tagline: '金丝铁线，盈水清心',
    story: '哥窑名列宋代五大名窑，以胎釉膨胀系数差异形成的开片著称。大裂纹色黑如铁线，小裂纹染褐似金丝，作案头笔洗，清雅古朴而韵致独具。',
    costCoins: 120,
    freeConditionDesc: '通关雅卷《匠心妙手》免费获赠，或 120 墨韵币雅兑',
    checkFreeUnlock: (save) => isScrollCompleted(save, 'craft_skill'),
  },
  {
    id: 'jun_waterdropper',
    name: '钧窑天蓝水丞',
    category: '器',
    dynasty: '宋元·禹州',
    tagline: '入窑一色，出窑万彩',
    story: '水丞为案头盛水之小器，专供研墨添水之用。钧窑产自河南禹州，以铜红釉窑变闻名，天蓝乳浊釉面常现玫瑰紫斑，素有入窑一色出窑万彩之誉。',
    costCoins: 135,
    freeConditionDesc: '词韵簿收录满 80 条免费获赠，或 135 墨韵币雅兑',
    checkFreeUnlock: (save) => Object.keys(save.wordbook).length >= 80,
  },
  {
    id: 'shoushan_seal',
    name: '寿山田黄闲章',
    category: '印',
    dynasty: '明清·福州',
    tagline: '石帝温润，朱泥留芳',
    story: '寿山石产于福建福州北郊，其中田黄独产于寿山溪旁水田砂层，肌理细密可见萝卜丝纹。明清篆刻家奉为印石之冠，钤印于卷尾，画龙点睛。',
    costCoins: 150,
    freeConditionDesc: '解锁 15 枚墨林印谱成就免费获赠，或 150 墨韵币雅兑',
    checkFreeUnlock: (save) => Object.keys(save.achievements).length >= 15,
  },
  {
    id: 'folding_fan',
    name: '姑苏湘妃折扇',
    category: '扇',
    dynasty: '明清·苏州',
    tagline: '怀袖雅物，书画随风',
    story: '明代永乐以后折扇风行江南，尤以苏州制扇最精。以带天然紫斑的湘妃竹削骨，糊以洒金宣面，题诗作画于咫尺之间，文人雅称怀袖雅物。',
    costCoins: 165,
    freeConditionDesc: '通关雅卷《江南春色》与《秋思寄远》免费获赠，或 165 墨韵币雅兑',
    checkFreeUnlock: (save) =>
      isScrollCompleted(save, 'spring_jiangnan') && isScrollCompleted(save, 'autumn_nostalgia'),
  },
  {
    id: 'guqin',
    name: '仲尼式古琴',
    category: '琴',
    dynasty: '唐宋·雅乐',
    tagline: '七弦清越，松风入怀',
    story: '古琴位居琴棋书画四艺之首，全器长三尺六寸五分，设七弦十三徽，以桐木为面、梓木为底。仲尼式线条简净端庄，抚之清微淡远，最合书斋养心。',
    costCoins: 180,
    freeConditionDesc: '通关雅卷《琴茶雅集》或文阶达「状元」（50 关）免费获赠',
    checkFreeUnlock: (save) =>
      isScrollCompleted(save, 'tea_arts') || getTotalClearedCount(save) >= 50,
  },
];

const STUDY_ITEM_MAP = new Map<string, StudyItemDef>(STUDY_ITEMS.map((item) => [item.id, item]));

export function getStudyItem(id: string): StudyItemDef | undefined {
  return STUDY_ITEM_MAP.get(id);
}
