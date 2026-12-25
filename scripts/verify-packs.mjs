import { getWordPacks } from '../src/data/registry.ts';
import { generatePuzzle } from '../src/sim/generator.ts';
import { validatePuzzle } from '../src/sim/validator.ts';

const CJK_ONLY_RE = /^[\u4e00-\u9fff]+$/;
const TEST_LEVELS = 100;

let hasFailure = false;

function fail(msg) {
  console.error(`  [FAIL] ${msg}`);
  hasFailure = true;
}

console.log('=== 《墨韵填词 · Word Cross》词库与无限关卡校验 ===\n');

const packs = getWordPacks();

// 1. Verify pack data integrity
console.log('1) 词库数据完整性校验：');
for (const pack of packs) {
  const seen = new Set();
  let dupes = 0;
  let invalidChars = 0;
  let emptyMeaning = 0;
  let invalidLength = 0;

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
    if (pack.id === 'poetry' && entry.text.length !== 5 && entry.text.length !== 7) {
      invalidLength++;
      fail(`[${pack.id}] 非五言/七言诗句: "${entry.text}" (len=${entry.text.length})`);
    }
  }

  const ok = dupes === 0 && invalidChars === 0 && emptyMeaning === 0 && invalidLength === 0;
  console.log(
    `  ${ok ? '[PASS]' : '[FAIL]'} ${pack.name} (${pack.id}): ${pack.entries.length} 条` +
      ` | 重复=${dupes} | 非中文=${invalidChars} | 空释义=${emptyMeaning} | 长度异常=${invalidLength}`
  );
}

// 2. Verify infinite crossword generator across Levels 1..100 for every pack
console.log(`\n2) 无限关卡生成器压力校验 (Levels 1..${TEST_LEVELS} × ${packs.length} 词库)：`);
const t0 = performance.now();

for (const pack of packs) {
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

      // Determinism check on sample levels
      if (lv === 1 || lv === 25 || lv === 100) {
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
console.log(`\n总耗时: ${elapsedMs} ms`);

if (hasFailure) {
  console.error('\n校验未通过，请修复以上问题。');
  process.exit(1);
}

console.log('\n全部词库与 100 关无限生成器校验 100% 通过！');
