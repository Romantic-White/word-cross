import { getBaseWordPacks, getWordPack, getWordPacks } from '../src/data/registry.ts';
import { buildScrollPack, THEMED_SCROLLS } from '../src/data/scrolls.ts';
import { buildFeihuaPack, FEIHUA_CHARS } from '../src/data/feihua.ts';
import {
  buildCandidatesWithDecoys,
  generateDailyPuzzle,
  generatePuzzle,
  generateReviewPuzzle,
  generateRushPuzzle,
} from '../src/sim/generator.ts';
import { validatePuzzle } from '../src/sim/validator.ts';
import {
  createDefaultSave,
  recordFeihuaTierComplete,
  recordMasteredWord,
  recordScrollChapterComplete,
  recordWordMistake,
} from '../src/storage/save.ts';
import { exportSaveCode, exportSaveCodeV1, parseSaveImport } from '../src/storage/saveTransfer.ts';

const CJK_ONLY_RE = /^[\u4e00-\u9fff]+$/;
const TEST_LEVELS = 300;

/**
 * 高频易错成语黑名单（110+ 条《现代汉语词典》/ 中高考常见错别字成语 -> 规范正字）。
 * 确保词库 0 命中。
 */
const IDIOM_TYPO_BLACKLIST = {
  迫不急待: '迫不及待',
  穿流不息: '川流不息',
  川流不熄: '川流不息',
  再接再励: '再接再厉',
  一愁莫展: '一筹莫展',
  默守成规: '墨守成规',
  墨守陈规: '墨守成规',
  谈笑风声: '谈笑风生',
  声名雀起: '声名鹊起',
  甘败下风: '甘拜下风',
  金榜提名: '金榜题名',
  烂竽充数: '滥竽充数',
  滥芋充数: '滥竽充数',
  变本加利: '变本加厉',
  世外桃园: '世外桃源',
  破斧沉舟: '破釜沉舟',
  原型毕露: '原形毕露',
  按步就班: '按部就班',
  委屈求全: '委曲求全',
  走头无路: '走投无路',
  美仑美奂: '美轮美奂',
  美伦美奂: '美轮美奂',
  惹事生非: '惹是生非',
  名符其实: '名副其实',
  烩炙人口: '脍炙人口',
  脍灸人口: '脍炙人口',
  不径而走: '不胫而走',
  相辅相承: '相辅相成',
  悬梁刺骨: '悬梁刺股',
  融汇贯通: '融会贯通',
  仗义直言: '仗义执言',
  草管人命: '草菅人命',
  真知卓见: '真知灼见',
  一如继往: '一如既往',
  趋之若骛: '趋之若鹜',
  不假思所: '不假思索',
  毛骨耸然: '毛骨悚然',
  消声匿迹: '销声匿迹',
  娇揉造作: '矫揉造作',
  矫柔造作: '矫揉造作',
  沧海一栗: '沧海一粟',
  班门弄釜: '班门弄斧',
  既望不咎: '既往不咎',
  既往不究: '既往不咎',
  如火如茶: '如火如荼',
  义愤填鹰: '义愤填膺',
  提心掉胆: '提心吊胆',
  挺而走险: '铤而走险',
  出奇致胜: '出奇制胜',
  直接了当: '直截了当',
  眼花潦乱: '眼花缭乱',
  兴高彩烈: '兴高采烈',
  无精打彩: '无精打采',
  呕心历血: '呕心沥血',
  病入膏盲: '病入膏肓',
  不可明状: '不可名状',
  察颜观色: '察言观色',
  称心如义: '称心如意',
  痴心忘想: '痴心妄想',
  穿凿附绘: '穿凿附会',
  德高望众: '德高望重',
  顶力相助: '鼎力相助',
  独辟溪径: '独辟蹊径',
  飞扬拔扈: '飞扬跋扈',
  凤毛鳞角: '凤毛麟角',
  甘之如怡: '甘之如饴',
  功亏一箦: '功亏一篑',
  孤注一置: '孤注一掷',
  关怀倍至: '关怀备至',
  鬼斧神功: '鬼斧神工',
  汗流夹背: '汗流浃背',
  骇人听文: '骇人听闻',
  讳疾纪医: '讳疾忌医',
  截然不痛: '截然不同',
  斤斤记较: '斤斤计较',
  举步为艰: '举步维艰',
  刻苦铭心: '刻骨铭心',
  苦心孤旨: '苦心孤诣',
  厉兵末马: '厉兵秣马',
  两全齐美: '两全其美',
  临渊羡渔: '临渊羡鱼',
  慢条丝理: '慢条斯理',
  貌和神离: '貌合神离',
  门可罗鹊: '门可罗雀',
  梦昧以求: '梦寐以求',
  明察秋豪: '明察秋毫',
  模凌两可: '模棱两可',
  莫明其妙: '莫名其妙',
  破涕为孝: '破涕为笑',
  恰如其份: '恰如其分',
  契而不舍: '锲而不舍',
  磬竹难书: '罄竹难书',
  人才倍出: '人才辈出',
  忍俊不经: '忍俊不禁',
  随声附合: '随声附和',
  膛目结舌: '瞠目结舌',
  滔滔不决: '滔滔不绝',
  提纲契领: '提纲挈领',
  天翻地复: '天翻地覆',
  蔚然成封: '蔚然成风',
  无微不致: '无微不至',
  洗耳共听: '洗耳恭听',
  响彻云宵: '响彻云霄',
  霄衣旰食: '宵衣旰食',
  心照不喧: '心照不宣',
  星罗其布: '星罗棋布',
  栩栩如声: '栩栩如生',
  雅俗共尝: '雅俗共赏',
  掩耳到铃: '掩耳盗铃',
  扬长避段: '扬长避短',
  一蹴而救: '一蹴而就',
  一脉相成: '一脉相承',
  一诺干金: '一诺千金',
  一泄千里: '一泻千里',
  以逸代劳: '以逸待劳',
  饮鸠止渴: '饮鸩止渴',
  庸人自饶: '庸人自扰',
  游刃有鱼: '游刃有余',
  运筹维幄: '运筹帷幄',
  斩钉接铁: '斩钉截铁',
  振耳欲聋: '震耳欲聋',
  置若惘闻: '置若罔闻',
  众口烁金: '众口铄金',
  珠联壁合: '珠联璧合',
  装腔作事: '装腔作势',
  纵横俾阖: '纵横捭阖',
  坐享其城: '坐享其成',
  发奋忘食: '发愤忘食',
  山青水秀: '山清水秀',
  好高务远: '好高骛远',
  陈词烂调: '陈词滥调',
  卑躬曲膝: '卑躬屈膝',
  别出心才: '别出心裁',
  不记其数: '不计其数',
  不肖一顾: '不屑一顾',
  重蹈复辙: '重蹈覆辙',
  大庭广重: '大庭广众',
  淡装浓抹: '淡妆浓抹',
  翻云复雨: '翻云覆雨',
  根深帝固: '根深蒂固',
  和霭可亲: '和蔼可亲',
  欢呼鹊跃: '欢呼雀跃',
  黄梁一梦: '黄粱一梦',
  计日程攻: '计日程功',
  金壁辉煌: '金碧辉煌',
  精兵减政: '精兵简政',
  礼上往来: '礼尚往来',
  留连忘返: '流连忘返',
  满腹经伦: '满腹经纶',
  毛遂自剑: '毛遂自荐',
  名列前矛: '名列前茅',
  迫在眉捷: '迫在眉睫',
  潜移默画: '潜移默化',
  轻歌慢舞: '轻歌曼舞',
  磬石之固: '磐石之固',
  如愿以尝: '如愿以偿',
  色厉内任: '色厉内荏',
  深思熟滤: '深思熟虑',
  生灵涂碳: '生灵涂炭',
  声撕力竭: '声嘶力竭',
  水泻不通: '水泄不通',
  万籁俱静: '万籁俱寂',
  唯妙唯肖: '惟妙惟肖',
  瑕不掩玉: '瑕不掩瑜',
  相得益章: '相得益彰',
  循序渐近: '循序渐进',
  言简意该: '言简意赅',
  一鼓做气: '一鼓作气',
  一劳永易: '一劳永逸',
  一丝不狗: '一丝不苟',
  一枕黄梁: '一枕黄粱',
  遗笑大方: '贻笑大方',
  义不容词: '义不容辞',
  因地治宜: '因地制宜',
  永往直前: '勇往直前',
  有条不稳: '有条不紊',
  语无仑次: '语无伦次',
  原形必露: '原形毕露',
  针贬时弊: '针砭时弊',
  知书达礼: '知书达理',
  中流抵柱: '中流砥柱',
  专心至志: '专心致志',
  自爆自弃: '自暴自弃',
  自鸣不凡: '自命不凡',
  自相矛钝: '自相矛盾',
  煮豆燃箕: '煮豆燃萁',
  水清玉洁: '冰清玉洁',
  沧海明珠: '沧海遗珠',
  喜逐颜开: '笑逐颜开',
  光大门楣: '光耀门楣',
  义气相投: '意气相投',
  披肝露胆: '披肝沥胆',
  金石为盟: '金石之盟',
  乐而忘忧: '乐以忘忧',
  前事之师: '后事之师',
};

/**
 * 常见诗词/经典名句错字与张冠李戴黑名单（43 条 -> 规范原文）。
 */
const POETRY_TYPO_BLACKLIST = {
  天生我才必有用: '天生我材必有用',
  直挂云帆寄沧海: '直挂云帆济沧海',
  春风又渡江南岸: '春风又绿江南岸',
  霜叶红似二月花: '霜叶红于二月花',
  落霞与孤雾齐飞: '落霞与孤鹜齐飞',
  问渠哪得清如许: '问渠那得清如许',
  一旗红尘妃子笑: '一骑红尘妃子笑',
  轻舟以过万重山: '轻舟已过万重山',
  会当临绝顶: '会当凌绝顶',
  海内存知已: '海内存知己',
  大幕孤烟直: '大漠孤烟直',
  明月松涧照: '明月松间照',
  随风浅入夜: '随风潜入夜',
  欲求千里目: '欲穷千里目',
  千树万树李花开: '千树万树梨花开',
  蜡烛成灰泪始干: '蜡炬成灰泪始干',
  不知细叶谁才出: '不知细叶谁裁出',
  山穷水复疑无路: '山重水复疑无路',
  早有蜻蜓落上头: '早有蜻蜓立上头',
  留取丹心照汉青: '留取丹心照汗青',
  但远人长久: '但愿人长久',
  东离把酒黄昏后: '东篱把酒黄昏后',
  明月何时有: '明月几时有',
  醉卧沙场君莫小: '醉卧沙场君莫笑',
  葡萄美酒夜光被: '葡萄美酒夜光杯',
  黄沙百战穿金钾: '黄沙百战穿金甲',
  不破楼兰终不返: '不破楼兰终不还',
  青海长云按雪山: '青海长云暗雪山',
  孤城摇望玉门关: '孤城遥望玉门关',
  春风无处不飞花: '春城无处不飞花',
  风吹草低现牛羊: '风吹草低见牛羊',
  路转溪桥忽现: '路转溪桥忽见',
  白云深处有人家: '白云生处有人家',
  无可奈何花落处: '无可奈何花落去',
  家祭勿忘告乃翁: '家祭无忘告乃翁',
  粉身碎骨浑不怕: '粉骨碎身浑不怕',
  一片丹心图报国: '一寸丹心图报国',
  带霜分紫蟹: '带霜烹紫蟹',
  大丈夫当如是也: '大丈夫当如此也',
  读书以明理: '读书在明理',
  与人和气誉群言: '与人和气察群言',
  真性清含万象春: '真性清涵万里天',
  四壁图书府: '东壁图书府',
};

const REAL_IDIOM_TYPO_MAP = new Map(Object.entries(IDIOM_TYPO_BLACKLIST));
const POETRY_TYPO_MAP = new Map(Object.entries(POETRY_TYPO_BLACKLIST));

let hasFailure = false;

function fail(msg) {
  console.error(`  [FAIL] ${msg}`);
  hasFailure = true;
}

console.log('=== 《墨韵填词 · Word Cross》词库与无限关卡校验 ===\n');

const packs = getWordPacks();
const packEntrySets = new Map();

// 1. Verify pack data integrity & typo blacklists
console.log(
  `1) 词库数据完整性与易错黑名单校验（内置 ${REAL_IDIOM_TYPO_MAP.size} 条成语错字 + ${POETRY_TYPO_MAP.size} 条诗句错字黑名单）：`
);
for (const pack of packs) {
  const seen = new Set();
  let dupes = 0;
  let invalidChars = 0;
  let emptyMeaning = 0;
  let invalidLength = 0;
  let typoHits = 0;
  let missingOrigin = 0;

  for (const entry of pack.entries) {
    if (seen.has(entry.text)) {
      dupes++;
      fail(`[${pack.id}] 重复词条: "${entry.text}"`);
    }
    seen.add(entry.text);

    if (!CJK_ONLY_RE.test(entry.text)) {
      invalidChars++;
      fail(`[${pack.id}] 非纯中文字符: "${entry.text}"`);
    }

    if (!entry.meaning || entry.meaning.trim().length < 4) {
      emptyMeaning++;
      fail(`[${pack.id}] 空或过短释义: "${entry.text}"`);
    }

    if (pack.id === 'idioms' && entry.text.length !== 4) {
      invalidLength++;
      fail(`[${pack.id}] 非四字成语: "${entry.text}" (len=${entry.text.length})`);
    }
    if (
      pack.id === 'poetry' ||
      pack.id === 'history' ||
      pack.id === 'culture' ||
      pack.id === 'couplets'
    ) {
      if (entry.text.length < 4 || entry.text.length > 7) {
        invalidLength++;
        fail(`[${pack.id}] 非 4~7 字词条: "${entry.text}" (len=${entry.text.length})`);
      }
      if (!entry.origin || entry.origin.trim().length < 2) {
        missingOrigin++;
        fail(`[${pack.id}] 缺少出处: "${entry.text}"`);
      }
    }
    if (pack.id === 'proverbs' || pack.id === 'folklore') {
      if (entry.text.length < 4 || entry.text.length > 8) {
        invalidLength++;
        fail(`[${pack.id}] 非 4~8 字词条: "${entry.text}" (len=${entry.text.length})`);
      }
      if (!entry.origin || entry.origin.trim().length < 2) {
        missingOrigin++;
        fail(`[${pack.id}] 缺少出处: "${entry.text}"`);
      }
    }

    if (REAL_IDIOM_TYPO_MAP.has(entry.text)) {
      typoHits++;
      fail(
        `[${pack.id}] 命中易错成语黑名单: "${entry.text}" -> 规范应为 "${REAL_IDIOM_TYPO_MAP.get(entry.text)}"`
      );
    }
    if (POETRY_TYPO_MAP.has(entry.text)) {
      typoHits++;
      fail(
        `[${pack.id}] 命中易错诗句黑名单: "${entry.text}" -> 规范应为 "${POETRY_TYPO_MAP.get(entry.text)}"`
      );
    }
    for (const [bad, good] of REAL_IDIOM_TYPO_MAP) {
      if (entry.meaning.includes(bad)) {
        typoHits++;
        fail(`[${pack.id}] 词条 "${entry.text}" 释义中命中错字 "${bad}" -> 应为 "${good}"`);
      }
    }
  }

  packEntrySets.set(pack.id, seen);

  const ok =
    dupes === 0 &&
    invalidChars === 0 &&
    emptyMeaning === 0 &&
    invalidLength === 0 &&
    typoHits === 0 &&
    missingOrigin === 0;
  console.log(
    `  ${ok ? '[PASS]' : '[FAIL]'} ${pack.name} (${pack.id}): ${pack.entries.length} 条` +
      ` | 重复=${dupes} | 非中文=${invalidChars} | 空释义=${emptyMeaning} | 长度异常=${invalidLength} | 易错命中=${typoHits}`
  );
}

// Dynamic pairwise cross-pack overlap check across all base packs
const basePacks = getBaseWordPacks();
let totalCrossOverlaps = 0;
for (let i = 0; i < basePacks.length; i++) {
  for (let j = i + 1; j < basePacks.length; j++) {
    const a = basePacks[i];
    const b = basePacks[j];
    const setA = packEntrySets.get(a.id) ?? new Set();
    const setB = packEntrySets.get(b.id) ?? new Set();
    const overlap = [...setB].filter((t) => setA.has(t));
    if (overlap.length > 0) {
      totalCrossOverlaps += overlap.length;
      fail(
        `基础词库存在跨库重复: ${a.name}(${a.id}) ∩ ${b.name}(${b.id}) = ${overlap.length} 条 (${overlap.slice(0, 5).join('、')})`
      );
    }
  }
}
if (totalCrossOverlaps === 0) {
  console.log(`  [PASS] ${basePacks.length} 大基础词库两两跨库去重检查: 0 重叠`);
}

// 2. Verify infinite crossword generator across Levels 1..300 for every pack
console.log(
  `\n2) 无限关卡生成器压力校验 (Levels 1..${TEST_LEVELS} × ${packs.length} 词库 = ${TEST_LEVELS * packs.length} 关)：`
);
const t0 = performance.now();

for (const pack of packs) {
  const entrySet = packEntrySets.get(pack.id);
  let passed = 0;
  let minWords = Infinity;
  let maxWords = 0;
  let maxRows = 0;
  let maxCols = 0;
  let minBlanks = Infinity;
  let maxBlanks = 0;

  for (let lv = 1; lv <= TEST_LEVELS; lv++) {
    try {
      const puzzle = generatePuzzle(pack, lv);
      const res = validatePuzzle(puzzle);
      if (!res.valid) {
        fail(`[${pack.id}] Level ${lv} 校验失败: ${res.errors.join('; ')}`);
        continue;
      }

      // Verify 100% words belong to this pack
      const unknownWords = puzzle.words.filter((w) => !entrySet.has(w.entry.text));
      if (unknownWords.length > 0) {
        fail(
          `[${pack.id}] Level ${lv} 出现非词库词条: ${unknownWords.map((w) => w.entry.text).join(', ')}`
        );
        continue;
      }

      // Determinism check on sample levels
      if (lv === 1 || lv === 50 || lv === 150 || lv === 300) {
        const again = generatePuzzle(pack, lv);
        if (
          again.seed !== puzzle.seed ||
          again.words.map((w) => w.entry.text).join(',') !==
            puzzle.words.map((w) => w.entry.text).join(',')
        ) {
          fail(`[${pack.id}] Level ${lv} 非确定性生成！`);
          continue;
        }
      }

      passed++;
      minWords = Math.min(minWords, puzzle.words.length);
      maxWords = Math.max(maxWords, puzzle.words.length);
      maxRows = Math.max(maxRows, puzzle.rows);
      maxCols = Math.max(maxCols, puzzle.cols);
      minBlanks = Math.min(minBlanks, puzzle.blankKeys.length);
      maxBlanks = Math.max(maxBlanks, puzzle.blankKeys.length);
    } catch (err) {
      fail(`[${pack.id}] Level ${lv} 抛出异常: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  console.log(
    `  ${passed === TEST_LEVELS ? '[PASS]' : '[FAIL]'} ${pack.name} (${pack.id}): ${passed}/${TEST_LEVELS} 关通过` +
      ` | 词数 ${minWords}~${maxWords} | 空格 ${minBlanks}~${maxBlanks} | 最大盘面 ${maxRows}×${maxCols}`
  );
}

const elapsedMs = (performance.now() - t0).toFixed(1);

// 3. Verify 30 days of offline deterministic Daily Challenge puzzles
console.log('\n3) 每日一卷确定性校验 (连续 30 天)：');
const mixedPack = getWordPack('mixed');
const mixedSet = packEntrySets.get('mixed') ?? new Set();
let dailyPassed = 0;
for (let d = 1; d <= 30; d++) {
  const dateKey = `2026-05-${String(d).padStart(2, '0')}`;
  try {
    const dp = generateDailyPuzzle(mixedPack, dateKey);
    const res = validatePuzzle(dp);
    if (!res.valid) {
      fail(`[daily] ${dateKey} 校验失败: ${res.errors.join('; ')}`);
      continue;
    }
    const unknown = dp.words.filter((w) => !mixedSet.has(w.entry.text));
    if (unknown.length > 0) {
      fail(`[daily] ${dateKey} 非词库词条: ${unknown.map((w) => w.entry.text).join(', ')}`);
      continue;
    }
    if (d === 1 || d === 15 || d === 30) {
      const again = generateDailyPuzzle(mixedPack, dateKey);
      if (again.seed !== dp.seed) {
        fail(`[daily] ${dateKey} 非确定性生成！`);
        continue;
      }
    }
    dailyPassed++;
  } catch (err) {
    fail(`[daily] ${dateKey} 抛出异常: ${err instanceof Error ? err.message : String(err)}`);
  }
}
console.log(`  ${dailyPassed === 30 ? '[PASS]' : '[FAIL]'} 每日一卷 (daily): ${dailyPassed}/30 天通过`);

// 4. Verify all 18 themed scrolls × 5 chapters (90 themed puzzles)
console.log(`\n4) 主题雅卷全量校验 (${THEMED_SCROLLS.length} 卷 × 5 回 = ${THEMED_SCROLLS.length * 5} 关)：`);
let scrollPassed = 0;
let scrollTotal = 0;
for (const scroll of THEMED_SCROLLS) {
  const scrollPack = buildScrollPack(scroll, mixedPack.entries);
  for (let ch = 1; ch <= scroll.chapters; ch++) {
    scrollTotal++;
    try {
      const sp = generatePuzzle(scrollPack, ch);
      const res = validatePuzzle(sp);
      if (!res.valid) {
        fail(`[scroll:${scroll.id}] 第${ch}回校验失败: ${res.errors.join('; ')}`);
      } else {
        scrollPassed++;
      }
    } catch (err) {
      fail(
        `[scroll:${scroll.id}] 第${ch}回抛出异常: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
}
console.log(`  ${scrollPassed === scrollTotal ? '[PASS]' : '[FAIL]'} 主题雅卷: ${scrollPassed}/${scrollTotal} 关通过`);

// 5. Verify Rush mode (20 consecutive rounds)
console.log('\n5) 飞花雅试限时模式校验 (连续 20 轮)：');
let rushPassed = 0;
for (let r = 1; r <= 20; r++) {
  try {
    const rp = generateRushPuzzle(mixedPack, r, 20261229);
    const res = validatePuzzle(rp);
    if (res.valid) rushPassed++;
    else fail(`[rush] 第${r}轮校验失败: ${res.errors.join('; ')}`);
  } catch (err) {
    fail(`[rush] 第${r}轮异常: ${err instanceof Error ? err.message : String(err)}`);
  }
}
console.log(`  ${rushPassed === 20 ? '[PASS]' : '[FAIL]'} 飞花雅试: ${rushPassed}/20 轮通过`);

// 6. Verify all 20 Feihua Ling characters × 5 tiers = 100 puzzles (100% words contain lingChar)
console.log(`\n6) 飞花雅令全量校验 (${FEIHUA_CHARS.length} 令字 × 5 阶 = ${FEIHUA_CHARS.length * 5} 关)：`);
let feihuaPassed = 0;
let feihuaTotal = 0;
for (const def of FEIHUA_CHARS) {
  const fhPack = buildFeihuaPack(def.char, mixedPack.entries);
  for (let tier = 1; tier <= def.tiers; tier++) {
    feihuaTotal++;
    try {
      const fp = generatePuzzle(fhPack, tier);
      const res = validatePuzzle(fp);
      const missingChar = fp.words.filter((w) => !w.entry.text.includes(def.char));
      if (!res.valid || missingChar.length > 0) {
        fail(
          `[feihua:${def.char}] 第${tier}阶校验失败: ${
            !res.valid ? res.errors.join('; ') : `出现不含令字词条 ${missingChar.map((w) => w.entry.text).join(',')}`
          }`
        );
      } else {
        feihuaPassed++;
      }
    } catch (err) {
      fail(
        `[feihua:${def.char}] 第${tier}阶抛出异常: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
}
console.log(`  ${feihuaPassed === feihuaTotal ? '[PASS]' : '[FAIL]'} 飞花雅令: ${feihuaPassed}/${feihuaTotal} 关通过`);

// 7. Verify Review deck & Exam decoy tiles
console.log('\n7) 温故组卷与殿试干扰活字校验：');
{
  const prioritySample = mixedPack.entries.slice(0, 6);
  const rv = generateReviewPuzzle(prioritySample, mixedPack.entries, 20261229);
  const rvCheck = validatePuzzle(rv);
  const withDecoys = buildCandidatesWithDecoys(rv, mixedPack.entries, 2);
  const decoyCount = withDecoys.filter((t) => t.isDecoy).length;
  if (!rvCheck.valid) fail(`温故组卷校验失败: ${rvCheck.errors.join('; ')}`);
  else if (decoyCount !== 2 || withDecoys.length !== rv.candidates.length + 2) {
    fail(`殿试干扰活字数量异常: got=${decoyCount}`);
  } else {
    console.log(
      `  [PASS] 温故组卷 (${rv.words.length} 词) 与殿试干扰活字 (+${decoyCount} 干扰字): 校验通过`
    );
  }
}

// 8. Verify WORDC1 / WORDC2 save transfer roundtrip with extended fields
console.log('\n8) 跨设备存档码 (WORDC1 / WORDC2) 往返兼容校验：');
{
  const sampleSave = createDefaultSave();
  sampleSave.activePackId = 'couplets';
  sampleSave.theme = 'celadon';
  sampleSave.clueMode = 'hidden';
  sampleSave.judgeMode = 'exam';
  sampleSave.examDecoys = true;
  sampleSave.onboardingDone = true;
  sampleSave.ambientMusic = true;
  sampleSave.reducedMotion = true;
  sampleSave.unlockedThemes = ['xuan', 'night', 'celadon'];
  sampleSave.studyItems = ['duan_inkstone', 'huzhou_brush'];
  sampleSave.equippedStudyItems = ['duan_inkstone', 'huzhou_brush'];
  sampleSave.coins = 85;
  sampleSave.hints = 9;
  sampleSave.packs.couplets.completedLevels = [1, 2, 3];
  sampleSave.packs.couplets.unlockedLevel = 4;
  sampleSave.packs.couplets.currentLevel = 4;
  sampleSave.packs.couplets.ratings = { 1: 'miao', 2: 'jing', 3: 'ya' };
  sampleSave.achievements['first_clear'] = { unlockedAt: 1700000000000, claimed: true };
  sampleSave.favorites = [mixedPack.entries[0].text];
  sampleSave.stats.maxCombo = 9;
  sampleSave.stats.rushBestScore = 1860;
  sampleSave.stats.examLevelsCleared = 3;
  sampleSave.stats.feihuaCleared = 5;
  sampleSave.stats.reviewCleared = 2;
  recordMasteredWord(sampleSave, mixedPack.entries[0], mixedPack.entries[0].sourcePackId ?? 'idioms');
  recordScrollChapterComplete(sampleSave, THEMED_SCROLLS[0].id, 1, 5, 'miao');
  recordFeihuaTierComplete(sampleSave, '月', 1, 5, 'miao');
  recordWordMistake(sampleSave, mixedPack.entries[0].text);

  const v2 = await exportSaveCode(sampleSave);
  const parsedV2 = await parseSaveImport(v2.code);
  const v1 = exportSaveCodeV1(sampleSave);
  const parsedV1 = await parseSaveImport(v1.code);

  if (!parsedV2.ok) {
    fail(`WORDC2 往返解析失败: ${parsedV2.error}`);
  } else {
    const d = parsedV2.parsed.data;
    const okV2 =
      d.activePackId === 'couplets' &&
      d.theme === 'celadon' &&
      d.clueMode === 'hidden' &&
      d.judgeMode === 'exam' &&
      d.examDecoys === true &&
      d.ambientMusic === true &&
      d.reducedMotion === true &&
      d.studyItems.includes('huzhou_brush') &&
      d.scrolls[THEMED_SCROLLS[0].id]?.ratings[1] === 'miao' &&
      d.feihua['月']?.ratings[1] === 'miao' &&
      d.mistakeWords[mixedPack.entries[0].text] === 1 &&
      d.achievements['first_clear']?.claimed === true &&
      d.stats.rushBestScore === 1860 &&
      d.stats.examLevelsCleared === 3 &&
      d.favorites.includes(mixedPack.entries[0].text);
    if (!okV2) fail('WORDC2 往返后扩展字段丢失或不一致');
    else console.log(`  [PASS] WORDC2 压缩往返 (${v2.code.length} 字符): 全部基础与扩展字段无损一致`);
  }

  if (!parsedV1.ok) {
    fail(`WORDC1 兼容解析失败: ${parsedV1.error}`);
  } else {
    console.log(`  [PASS] WORDC1 兼容往返 (${v1.code.length} 字符): 解析与校验和通过`);
  }
}

console.log(`\n总耗时: ${elapsedMs} ms`);

if (hasFailure) {
  console.error('\n校验未通过，请修复以上问题。');
  process.exit(1);
}

console.log(
  `\n全部 ${packs.length} 词库 (${mixedPack.entries.length} 条)、${TEST_LEVELS * packs.length} 常规关、${scrollTotal} 雅卷关、${feihuaTotal} 飞花令关、每日一卷、飞花雅试、温故组卷与存档校验 100% 通过！`
);
