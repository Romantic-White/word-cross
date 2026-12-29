import type {
  CandidateTile,
  Direction,
  GeneratedPuzzle,
  PlacedWord,
  PuzzleCell,
  WordEntry,
  WordPack,
} from '../types.ts';
import { hashString, SeededRandom } from './prng.ts';
import { cellKey, validatePuzzle } from './validator.ts';

interface CharOccurrence {
  entry: WordEntry;
  entryIdx: number;
  pos: number;
}

interface PackIndex {
  entries: readonly WordEntry[];
  charMap: Map<string, CharOccurrence[]>;
  hubSortedIndices: number[];
  avgWordLen: number;
  hasMultiSources: boolean;
}

interface TempCell {
  char: string;
  dirs: Set<Direction>;
}

interface TempWord {
  entry: WordEntry;
  row: number;
  col: number;
  dir: Direction;
}

interface PlacementCandidate {
  entry: WordEntry;
  row: number;
  col: number;
  dir: Direction;
  intersections: number;
  score: number;
}

const packIndexCache = new WeakMap<readonly WordEntry[], PackIndex>();

function getPackIndex(pack: WordPack): PackIndex {
  const cached = packIndexCache.get(pack.entries);
  if (cached) return cached;

  const charMap = new Map<string, CharOccurrence[]>();
  const charFreq = new Map<string, number>();

  pack.entries.forEach((entry, entryIdx) => {
    for (let pos = 0; pos < entry.text.length; pos++) {
      const ch = entry.text[pos];
      let list = charMap.get(ch);
      if (!list) {
        list = [];
        charMap.set(ch, list);
      }
      list.push({ entry, entryIdx, pos });
      charFreq.set(ch, (charFreq.get(ch) ?? 0) + 1);
    }
  });

  // Sort entry indices by connectivity score (sum of distinct char frequencies)
  const scored = pack.entries.map((entry, idx) => {
    const uniq = new Set(entry.text.split(''));
    let conn = 0;
    for (const ch of uniq) {
      conn += (charFreq.get(ch) ?? 1) - 1;
    }
    return { idx, conn };
  });
  scored.sort((a, b) => b.conn - a.conn);

  const sourceSet = new Set<string>();
  let totalLen = 0;
  pack.entries.forEach((entry) => {
    totalLen += entry.text.length;
    if (entry.sourcePackId) sourceSet.add(entry.sourcePackId);
  });

  const built: PackIndex = {
    entries: pack.entries,
    charMap,
    hubSortedIndices: scored.map((s) => s.idx),
    avgWordLen: pack.entries.length > 0 ? totalLen / pack.entries.length : 4,
    hasMultiSources: sourceSet.size >= 2,
  };
  packIndexCache.set(pack.entries, built);
  return built;
}

function getLevelParams(
  pack: WordPack,
  index: PackIndex,
  level: number
): {
  targetWords: number;
  maxDim: number;
  blankRatio: number;
} {
  const lv = Math.max(1, Math.floor(level));
  const isMilestone = lv >= 10 && lv % 10 === 0;

  // Composite / multi-source packs (mixed, themed scrolls, feihua, review)
  if (
    pack.isComposite ||
    pack.id === 'mixed' ||
    pack.id.startsWith('scroll:') ||
    pack.id.startsWith('feihua:') ||
    pack.id === 'review'
  ) {
    let targetWords = 3;
    if (lv === 1) targetWords = 3;
    else if (lv <= 3) targetWords = 4;
    else if (lv <= 7) targetWords = 5;
    else if (lv <= 15) targetWords = 6;
    else if (lv <= 30) targetWords = 7;
    else targetWords = isMilestone ? 9 : lv % 4 === 0 ? 8 : 7;

    targetWords = Math.max(pack.minWords, Math.min(pack.maxWords + (isMilestone ? 1 : 0), targetWords));
    const maxDim = lv <= 3 ? 11 : lv <= 10 ? 12 : isMilestone ? 14 : 13;
    const blankRatio = Math.min(0.62, 0.4 + Math.min(lv - 1, 24) * 0.009);
    return { targetWords, maxDim, blankRatio };
  }

  // Long-form packs (average length > 4.4: poetry, proverbs, folklore, history, culture)
  if (index.avgWordLen > 4.4 || pack.maxWords <= 7) {
    let targetWords = 3;
    if (lv === 1) targetWords = 3;
    else if (lv <= 3) targetWords = 4;
    else if (lv <= 8) targetWords = 5;
    else if (lv <= 20) targetWords = 6;
    else targetWords = isMilestone ? 8 : lv % 5 === 0 ? 7 : 6;

    targetWords = Math.max(pack.minWords, Math.min(pack.maxWords + (isMilestone ? 1 : 0), targetWords));
    const maxDim = lv <= 2 ? 12 : lv <= 8 ? 13 : 14;
    const blankRatio = Math.min(0.58, 0.36 + Math.min(lv - 1, 22) * 0.01);
    return { targetWords, maxDim, blankRatio };
  }

  // Dense 4-char packs (idioms)
  let targetWords = 3;
  if (lv === 1) targetWords = 3;
  else if (lv <= 3) targetWords = 4;
  else if (lv <= 5) targetWords = 5;
  else if (lv <= 8) targetWords = 6;
  else if (lv <= 14) targetWords = 7;
  else if (lv <= 24) targetWords = 8;
  else if (lv <= 40) targetWords = 9;
  else targetWords = isMilestone ? 11 : lv % 3 === 0 ? 10 : 9;

  targetWords = Math.max(pack.minWords, Math.min(pack.maxWords + 1, targetWords));
  const maxDim = lv <= 3 ? 9 : lv <= 8 ? 10 : lv <= 20 ? 11 : 12;
  const blankRatio = Math.min(0.64, 0.42 + Math.min(lv - 1, 24) * 0.009);
  return { targetWords, maxDim, blankRatio };
}

function canPlaceWord(
  grid: Map<string, TempCell>,
  entry: WordEntry,
  row: number,
  col: number,
  dir: Direction,
  bounds: { minR: number; maxR: number; minC: number; maxC: number },
  maxDim: number
): { ok: boolean; intersections: number; newMinR: number; newMaxR: number; newMinC: number; newMaxC: number } {
  const text = entry.text;
  const len = text.length;
  const dr = dir === 'H' ? 0 : 1;
  const dc = dir === 'H' ? 1 : 0;

  const endR = row + dr * (len - 1);
  const endC = col + dc * (len - 1);

  const newMinR = Math.min(bounds.minR, row);
  const newMaxR = Math.max(bounds.maxR, endR);
  const newMinC = Math.min(bounds.minC, col);
  const newMaxC = Math.max(bounds.maxC, endC);

  if (newMaxR - newMinR + 1 > maxDim || newMaxC - newMinC + 1 > maxDim) {
    return { ok: false, intersections: 0, newMinR, newMaxR, newMinC, newMaxC };
  }

  // 1. Head and tail must be empty
  if (grid.has(cellKey(row - dr, col - dc))) {
    return { ok: false, intersections: 0, newMinR, newMaxR, newMinC, newMaxC };
  }
  if (grid.has(cellKey(row + dr * len, col + dc * len))) {
    return { ok: false, intersections: 0, newMinR, newMaxR, newMinC, newMaxC };
  }

  // 2. Check each cell along the word
  let intersections = 0;
  for (let i = 0; i < len; i++) {
    const r = row + dr * i;
    const c = col + dc * i;
    const key = cellKey(r, c);
    const existing = grid.get(key);

    if (existing) {
      if (existing.char !== text[i]) {
        return { ok: false, intersections: 0, newMinR, newMaxR, newMinC, newMaxC };
      }
      if (existing.dirs.has(dir)) {
        // Collinear overlap is forbidden
        return { ok: false, intersections: 0, newMinR, newMaxR, newMinC, newMaxC };
      }
      intersections++;
    } else {
      // Empty cell: BOTH perpendicular neighbors must be empty to guarantee ZERO illegal adjacent runs
      const p1 = dir === 'H' ? cellKey(r - 1, c) : cellKey(r, c - 1);
      const p2 = dir === 'H' ? cellKey(r + 1, c) : cellKey(r, c + 1);
      if (grid.has(p1) || grid.has(p2)) {
        return { ok: false, intersections: 0, newMinR, newMaxR, newMinC, newMaxC };
      }
    }
  }

  if (intersections === 0) {
    return { ok: false, intersections: 0, newMinR, newMaxR, newMinC, newMaxC };
  }

  return { ok: true, intersections, newMinR, newMaxR, newMinC, newMaxC };
}

function commitWord(
  grid: Map<string, TempCell>,
  word: TempWord,
  bounds: { minR: number; maxR: number; minC: number; maxC: number }
): void {
  const dr = word.dir === 'H' ? 0 : 1;
  const dc = word.dir === 'H' ? 1 : 0;
  for (let i = 0; i < word.entry.text.length; i++) {
    const r = word.row + dr * i;
    const c = word.col + dc * i;
    const key = cellKey(r, c);
    const existing = grid.get(key);
    if (existing) {
      existing.dirs.add(word.dir);
    } else {
      grid.set(key, { char: word.entry.text[i], dirs: new Set([word.dir]) });
    }
    if (r < bounds.minR) bounds.minR = r;
    if (r > bounds.maxR) bounds.maxR = r;
    if (c < bounds.minC) bounds.minC = c;
    if (c > bounds.maxC) bounds.maxC = c;
  }
}

function buildLayoutAttempt(
  pack: WordPack,
  index: PackIndex,
  level: number,
  targetWords: number,
  maxDim: number,
  rng: SeededRandom,
  attemptIdx: number
): { words: TempWord[]; totalIntersections: number; rows: number; cols: number } {
  const grid = new Map<string, TempCell>();
  const usedTexts = new Set<string>();
  const placed: TempWord[] = [];

  // Choose a varied starting word from the well-connected top 75% of the pack
  const poolLen = Math.max(1, Math.floor(index.hubSortedIndices.length * 0.75));
  // Spread across the pool deterministically by level so consecutive levels start fresh
  const stride = Math.max(1, Math.floor(poolLen * 0.6180339887));
  const baseStartIdx = ((level - 1) * stride + attemptIdx * 17 + rng.int(Math.min(19, poolLen))) % poolLen;
  const startEntry = index.entries[index.hubSortedIndices[baseStartIdx]];

  const firstDir: Direction = rng.next() < 0.65 ? 'H' : 'V';
  const firstWord: TempWord = { entry: startEntry, row: 0, col: 0, dir: firstDir };
  const bounds = {
    minR: 0,
    maxR: firstDir === 'V' ? startEntry.text.length - 1 : 0,
    minC: 0,
    maxC: firstDir === 'H' ? startEntry.text.length - 1 : 0,
  };
  commitWord(grid, firstWord, bounds);
  placed.push(firstWord);
  usedTexts.add(startEntry.text);

  let totalIntersections = 0;

  // Track mix of source packs & lengths for balanced composite puzzles
  const sourceCounts = new Map<string, number>();
  const recordSource = (entry: WordEntry) => {
    const src = entry.sourcePackId ?? pack.id;
    sourceCounts.set(src, (sourceCounts.get(src) ?? 0) + 1);
  };
  recordSource(startEntry);
  const countByLong = () => placed.filter((w) => w.entry.text.length >= 5).length;

  while (placed.length < targetWords) {
    const candidates: PlacementCandidate[] = [];
    const seenPlacement = new Set<string>();

    // Collect open anchor cells (cells belonging to only one direction so far)
    const anchors: Array<{ r: number; c: number; char: string; freeDir: Direction }> = [];
    for (const [key, cell] of grid.entries()) {
      if (cell.dirs.size === 1) {
        const [rs, cs] = key.split(',');
        const r = Number(rs);
        const c = Number(cs);
        const freeDir: Direction = cell.dirs.has('H') ? 'V' : 'H';
        anchors.push({ r, c, char: cell.char, freeDir });
      }
    }

    rng.shuffle(anchors);

    const longCount = countByLong();
    const shortCount = placed.length - longCount;
    const isComposite = index.hasMultiSources;
    const preferLong = isComposite && longCount < Math.ceil(targetWords * 0.45);
    const preferShort = isComposite && shortCount < Math.ceil(targetWords * 0.4);

    for (const anchor of anchors) {
      const occs = index.charMap.get(anchor.char);
      if (!occs || occs.length === 0) continue;

      // Sample up to 36 occurrences per anchor for speed + rich diversity
      const sampleCount = Math.min(occs.length, 36);
      const offset = rng.int(occs.length);

      for (let s = 0; s < sampleCount; s++) {
        const occ = occs[(offset + s) % occs.length];
        if (usedTexts.has(occ.entry.text)) continue;

        const startR = anchor.freeDir === 'H' ? anchor.r : anchor.r - occ.pos;
        const startC = anchor.freeDir === 'H' ? anchor.c - occ.pos : anchor.c;
        const pKey = `${occ.entry.text}:${startR}:${startC}:${anchor.freeDir}`;
        if (seenPlacement.has(pKey)) continue;
        seenPlacement.add(pKey);

        const check = canPlaceWord(grid, occ.entry, startR, startC, anchor.freeDir, bounds, maxDim);
        if (!check.ok) continue;

        const newRows = check.newMaxR - check.newMinR + 1;
        const newCols = check.newMaxC - check.newMinC + 1;
        const curRows = bounds.maxR - bounds.minR + 1;
        const curCols = bounds.maxC - bounds.minC + 1;
        const growth = (newRows - curRows) + (newCols - curCols);
        const aspectPenalty = Math.abs(newRows - newCols) * 0.85;

        let score =
          check.intersections * 18 -
          growth * 2.4 -
          aspectPenalty -
          Math.max(newRows, newCols) * 0.6 +
          rng.next() * 4.5;

        if (preferLong && occ.entry.text.length >= 5) score += 8;
        if (preferShort && occ.entry.text.length === 4) score += 5;

        // Encourage category diversity inside mixed / daily / scroll packs
        if (isComposite) {
          const src = occ.entry.sourcePackId ?? pack.id;
          const usedOfSrc = sourceCounts.get(src) ?? 0;
          if (usedOfSrc === 0) score += 11;
          else if (usedOfSrc === 1) score += 4;
          else score -= usedOfSrc * 3.5;
        }

        // Deterministic anti-repetition bias across consecutive levels
        const phaseHash = hashString(`${pack.id}:${occ.entry.text}`) % 7;
        if (phaseHash === level % 7) score += 3.2;

        candidates.push({
          entry: occ.entry,
          row: startR,
          col: startC,
          dir: anchor.freeDir,
          intersections: check.intersections,
          score,
        });
      }
    }

    if (candidates.length === 0) break;

    candidates.sort((a, b) => b.score - a.score);
    const topK = Math.min(candidates.length, 5);
    const chosen = candidates[rng.int(topK)];

    commitWord(
      grid,
      { entry: chosen.entry, row: chosen.row, col: chosen.col, dir: chosen.dir },
      bounds
    );
    placed.push({ entry: chosen.entry, row: chosen.row, col: chosen.col, dir: chosen.dir });
    usedTexts.add(chosen.entry.text);
    recordSource(chosen.entry);
    totalIntersections += chosen.intersections;
  }

  return {
    words: placed,
    totalIntersections,
    rows: bounds.maxR - bounds.minR + 1,
    cols: bounds.maxC - bounds.minC + 1,
  };
}

function finalizePuzzle(
  pack: WordPack,
  level: number,
  seed: number,
  rawWords: TempWord[],
  blankRatio: number,
  rng: SeededRandom
): GeneratedPuzzle {
  let minR = Infinity;
  let maxR = -Infinity;
  let minC = Infinity;
  let maxC = -Infinity;

  for (const w of rawWords) {
    const endR = w.dir === 'V' ? w.row + w.entry.text.length - 1 : w.row;
    const endC = w.dir === 'H' ? w.col + w.entry.text.length - 1 : w.col;
    if (w.row < minR) minR = w.row;
    if (endR > maxR) maxR = endR;
    if (w.col < minC) minC = w.col;
    if (endC > maxC) maxC = endC;
  }

  const rows = maxR - minR + 1;
  const cols = maxC - minC + 1;

  // Sort words top-to-bottom, left-to-right, H before V for clean reading order
  const normalized: PlacedWord[] = rawWords
    .map((w) => ({
      id: '',
      entry: w.entry,
      packId:
        w.entry.sourcePackId ??
        (pack.id === 'mixed' ||
        pack.id === 'daily' ||
        pack.id.startsWith('scroll:') ||
        pack.id.startsWith('feihua:') ||
        pack.id === 'rush' ||
        pack.id === 'review'
          ? 'idioms'
          : pack.id),
      row: w.row - minR,
      col: w.col - minC,
      dir: w.dir,
      length: w.entry.text.length,
    }))
    .sort((a, b) => a.row - b.row || a.col - b.col || (a.dir === 'H' ? -1 : 1));

  normalized.forEach((w, idx) => {
    w.id = `w${idx}`;
  });

  const cells: Record<string, PuzzleCell> = {};
  const wordCellKeys = new Map<string, string[]>();

  for (const w of normalized) {
    const keys: string[] = [];
    for (let i = 0; i < w.length; i++) {
      const r = w.dir === 'H' ? w.row : w.row + i;
      const c = w.dir === 'H' ? w.col + i : w.col;
      const k = cellKey(r, c);
      keys.push(k);
      if (!cells[k]) {
        cells[k] = {
          row: r,
          col: c,
          solution: w.entry.text[i],
          prefilled: true,
          wordIds: [w.id],
        };
      } else if (!cells[k].wordIds.includes(w.id)) {
        cells[k].wordIds.push(w.id);
      }
    }
    wordCellKeys.set(w.id, keys);
  }

  // Smart blank selection:
  // Every word retains at least minPrefilledForWord(w, level) anchors and gets at least 1 blank.
  const minPrefilledForWord = (w: PlacedWord): number => {
    if (w.length >= 7) return level <= 2 ? 3 : 2;
    if (w.length >= 5) return level <= 2 ? 2 : 2;
    return level <= 1 ? 2 : 1;
  };

  const prefilledCount = new Map<string, number>();
  const blankCount = new Map<string, number>();
  for (const w of normalized) {
    prefilledCount.set(w.id, w.length);
    blankCount.set(w.id, 0);
  }

  const allKeys = Object.keys(cells);
  const targetBlanks = Math.max(normalized.length, Math.round(allKeys.length * blankRatio));

  // Priority scoring for blanking cells:
  // Prioritize intersection cells on L3+ so players enjoy deducing crossing characters,
  // while keeping healthy distribution across words.
  const scoredKeys = allKeys.map((k) => {
    const cell = cells[k];
    const isIntersection = cell.wordIds.length > 1;
    const interBoost = isIntersection ? (level <= 2 ? 1.2 : 3.2) : 0;
    return {
      key: k,
      score: interBoost + rng.next() * 2.8,
    };
  });
  scoredKeys.sort((a, b) => b.score - a.score);

  const canBlankCell = (k: string, strictMin: boolean): boolean => {
    const cell = cells[k];
    if (!cell.prefilled) return false;
    for (const wid of cell.wordIds) {
      const w = normalized.find((item) => item.id === wid)!;
      const minKeep = strictMin ? minPrefilledForWord(w) : 1;
      if ((prefilledCount.get(wid) ?? 0) - 1 < minKeep) {
        return false;
      }
    }
    return true;
  };

  const applyBlank = (k: string): void => {
    const cell = cells[k];
    cell.prefilled = false;
    for (const wid of cell.wordIds) {
      prefilledCount.set(wid, (prefilledCount.get(wid) ?? 1) - 1);
      blankCount.set(wid, (blankCount.get(wid) ?? 0) + 1);
    }
  };

  let totalBlanks = 0;

  // Pass 1: Guarantee at least 1 blank in every word first
  const wordsShuffled = [...normalized];
  rng.shuffle(wordsShuffled);
  for (const w of wordsShuffled) {
    if ((blankCount.get(w.id) ?? 0) > 0) continue;
    const keys = [...(wordCellKeys.get(w.id) ?? [])];
    rng.shuffle(keys);
    // Prefer non-intersection or any eligible cell
    let chosen = keys.find((k) => canBlankCell(k, true));
    if (!chosen) chosen = keys.find((k) => canBlankCell(k, false));
    if (chosen) {
      applyBlank(chosen);
      totalBlanks++;
    }
  }

  // Pass 2: Fill up to targetBlanks respecting smooth difficulty ratio
  for (const item of scoredKeys) {
    if (totalBlanks >= targetBlanks) break;
    if (canBlankCell(item.key, true)) {
      applyBlank(item.key);
      totalBlanks++;
    }
  }

  // Pass 3: If still significantly short on higher levels, allow strictMin=false (still >= 1 anchor per word!)
  if (totalBlanks < Math.floor(targetBlanks * 0.85)) {
    for (const item of scoredKeys) {
      if (totalBlanks >= targetBlanks) break;
      if (canBlankCell(item.key, false)) {
        applyBlank(item.key);
        totalBlanks++;
      }
    }
  }

  // Order blankKeys in clean reading order (row, col)
  const blankKeys = allKeys
    .filter((k) => !cells[k].prefilled)
    .sort((a, b) => cells[a].row - cells[b].row || cells[a].col - cells[b].col);

  const candidates: CandidateTile[] = blankKeys.map((k, idx) => ({
    tileId: `t${idx}`,
    char: cells[k].solution,
  }));
  rng.shuffle(candidates);

  return {
    packId: pack.id,
    level,
    seed,
    rows,
    cols,
    words: normalized,
    cells,
    blankKeys,
    candidates,
  };
}

/**
 * Generates a deterministic, strictly validated crossword puzzle for any pack and any level (1..∞).
 */
export function generatePuzzle(pack: WordPack, level: number): GeneratedPuzzle {
  const safeLevel = Math.max(1, Math.floor(level));
  const index = getPackIndex(pack);
  const { targetWords, maxDim, blankRatio } = getLevelParams(pack, index, safeLevel);

  // Try deterministic seed sequence until a strictly valid puzzle is produced
  for (let salt = 0; salt < 24; salt++) {
    const seed = hashString(`word-cross:v1:${pack.id}:lv${safeLevel}:s${salt}`);
    const rng = new SeededRandom(seed);

    let best: { words: TempWord[]; totalIntersections: number; rows: number; cols: number; score: number } | null =
      null;

    const attempts = salt === 0 ? 14 : 8;
    const activeMaxDim = salt < 8 ? maxDim : maxDim + 2;

    for (let a = 0; a < attempts; a++) {
      const attempt = buildLayoutAttempt(pack, index, safeLevel, targetWords, activeMaxDim, rng, a);
      const countScore = attempt.words.length * 40;
      const densityScore = attempt.totalIntersections * 14;
      const compactnessPenalty = Math.max(attempt.rows, attempt.cols) * 2.5 + Math.abs(attempt.rows - attempt.cols) * 2;
      const totalScore = countScore + densityScore - compactnessPenalty;

      if (!best || totalScore > best.score) {
        best = { ...attempt, score: totalScore };
      }

      if (attempt.words.length >= targetWords && attempt.totalIntersections >= targetWords) {
        break;
      }
    }

    if (!best || best.words.length < Math.min(2, pack.entries.length)) {
      continue;
    }

    const puzzle = finalizePuzzle(pack, safeLevel, seed, best.words, blankRatio, rng);
    const check = validatePuzzle(puzzle);
    if (check.valid) {
      return puzzle;
    }
  }

  throw new Error(`Failed to generate valid crossword puzzle for pack=${pack.id}, level=${safeLevel}`);
}

/**
 * Generates an offline deterministic daily challenge crossword puzzle seeded by YYYY-MM-DD.
 */
export function generateDailyPuzzle(mixedPack: WordPack, dateKey: string): GeneratedPuzzle {
  const index = getPackIndex(mixedPack);
  const targetWords = 6;
  const maxDim = 12;
  const blankRatio = 0.5;
  const virtualLevel = (hashString(`daily-lv:${dateKey}`) % 997) + 5;

  for (let salt = 0; salt < 24; salt++) {
    const seed = hashString(`word-cross:daily:v1:${dateKey}:s${salt}`);
    const rng = new SeededRandom(seed);

    let best: { words: TempWord[]; totalIntersections: number; rows: number; cols: number; score: number } | null =
      null;

    const attempts = salt === 0 ? 16 : 8;
    const activeMaxDim = salt < 8 ? maxDim : maxDim + 2;

    for (let a = 0; a < attempts; a++) {
      const attempt = buildLayoutAttempt(mixedPack, index, virtualLevel, targetWords, activeMaxDim, rng, a);
      const countScore = attempt.words.length * 40;
      const densityScore = attempt.totalIntersections * 15;
      const compactnessPenalty =
        Math.max(attempt.rows, attempt.cols) * 2.5 + Math.abs(attempt.rows - attempt.cols) * 2;
      const totalScore = countScore + densityScore - compactnessPenalty;

      if (!best || totalScore > best.score) {
        best = { ...attempt, score: totalScore };
      }

      if (attempt.words.length >= targetWords && attempt.totalIntersections >= targetWords) {
        break;
      }
    }

    if (!best || best.words.length < 3) continue;

    const puzzle = finalizePuzzle(
      { ...mixedPack, id: 'daily' },
      1,
      seed,
      best.words,
      blankRatio,
      rng
    );
    const check = validatePuzzle(puzzle);
    if (check.valid) {
      return puzzle;
    }
  }

  throw new Error(`Failed to generate valid daily puzzle for date=${dateKey}`);
}

/**
 * Generates a brisk, fun crossword puzzle for the timed Rush ("飞花雅试") mode.
 */
export function generateRushPuzzle(
  mixedPack: WordPack,
  round: number,
  sessionSeed: number
): GeneratedPuzzle {
  const index = getPackIndex(mixedPack);
  const safeRound = Math.max(1, Math.floor(round));
  const targetWords = safeRound <= 2 ? 4 : safeRound <= 5 ? 5 : 6;
  const maxDim = safeRound <= 3 ? 11 : 12;
  const blankRatio = Math.min(0.54, 0.4 + Math.min(safeRound - 1, 8) * 0.016);
  const virtualLevel = ((sessionSeed + safeRound * 37) % 997) + 1;

  for (let salt = 0; salt < 24; salt++) {
    const seed = hashString(`word-cross:rush:v1:${sessionSeed}:r${safeRound}:s${salt}`);
    const rng = new SeededRandom(seed);

    let best: { words: TempWord[]; totalIntersections: number; rows: number; cols: number; score: number } | null =
      null;
    const attempts = salt === 0 ? 12 : 8;
    const activeMaxDim = salt < 8 ? maxDim : maxDim + 2;

    for (let a = 0; a < attempts; a++) {
      const attempt = buildLayoutAttempt(mixedPack, index, virtualLevel, targetWords, activeMaxDim, rng, a);
      const totalScore =
        attempt.words.length * 40 +
        attempt.totalIntersections * 15 -
        Math.max(attempt.rows, attempt.cols) * 2.5 -
        Math.abs(attempt.rows - attempt.cols) * 2;
      if (!best || totalScore > best.score) {
        best = { ...attempt, score: totalScore };
      }
      if (attempt.words.length >= targetWords && attempt.totalIntersections >= targetWords) {
        break;
      }
    }

    if (!best || best.words.length < 3) continue;

    const puzzle = finalizePuzzle(
      { ...mixedPack, id: 'rush', isComposite: true },
      safeRound,
      seed,
      best.words,
      blankRatio,
      rng
    );
    if (validatePuzzle(puzzle).valid) {
      return puzzle;
    }
  }

  throw new Error(`Failed to generate valid rush puzzle for round=${safeRound}`);
}

/**
 * Appends deterministic, plausible Chinese decoy tiles for Exam ("殿试盲考") mode.
 * Returns a fresh candidates array without mutating the base validated puzzle.
 */
export function buildCandidatesWithDecoys(
  puzzle: GeneratedPuzzle,
  sourceEntries: readonly WordEntry[],
  decoyCount = 2
): CandidateTile[] {
  const safeCount = Math.max(0, Math.min(4, Math.floor(decoyCount)));
  if (safeCount === 0) return puzzle.candidates;

  const blankChars = new Set(puzzle.blankKeys.map((k) => puzzle.cells[k].solution));
  const usedChars = new Set<string>(blankChars);
  for (const w of puzzle.words) {
    for (const ch of w.entry.text) usedChars.add(ch);
  }

  const rng = new SeededRandom(puzzle.seed ^ 0x5bd1e995);
  const decoyPool: string[] = [];
  const sampleLimit = Math.min(sourceEntries.length, 240);
  const stride = Math.max(1, Math.floor(sourceEntries.length / Math.max(1, sampleLimit)));

  for (let i = 0; i < sourceEntries.length && decoyPool.length < 40; i += stride) {
    const entry = sourceEntries[(i + rng.int(stride)) % sourceEntries.length];
    for (const ch of entry.text) {
      if (!usedChars.has(ch) && !decoyPool.includes(ch)) {
        decoyPool.push(ch);
        if (decoyPool.length >= 40) break;
      }
    }
  }

  const fallbackChars = ['风', '云', '花', '月', '山', '水', '心', '明', '春', '秋', '玉', '青'];
  for (const ch of fallbackChars) {
    if (!usedChars.has(ch) && !decoyPool.includes(ch)) decoyPool.push(ch);
  }

  rng.shuffle(decoyPool);
  const extras: CandidateTile[] = decoyPool.slice(0, safeCount).map((char, idx) => ({
    tileId: `d${idx}`,
    char,
    isDecoy: true,
  }));

  const combined = [...puzzle.candidates, ...extras];
  rng.shuffle(combined);
  return combined;
}

/**
 * Generates a personalized "温故组卷" review crossword prioritizing mistake/favorite words,
 * smoothly bridged with mastered or catalog entries so it is 100% connected & solvable.
 */
export function generateReviewPuzzle(
  priorityEntries: readonly WordEntry[],
  fallbackEntries: readonly WordEntry[],
  sessionSeed: number
): GeneratedPuzzle {
  const seen = new Set<string>();
  const combined: WordEntry[] = [];
  const prioritySet = new Set<string>();

  for (const e of priorityEntries) {
    if (!seen.has(e.text)) {
      seen.add(e.text);
      combined.push(e);
      prioritySet.add(e.text);
    }
  }

  // Add bridge entries that share characters with priority entries for effortless intersection
  const targetChars = new Set<string>();
  for (const e of combined) {
    for (const ch of e.text) targetChars.add(ch);
  }

  const bridges: Array<{ entry: WordEntry; overlap: number }> = [];
  for (const e of fallbackEntries) {
    if (seen.has(e.text)) continue;
    let overlap = 0;
    for (const ch of new Set(e.text.split(''))) {
      if (targetChars.has(ch)) overlap++;
    }
    if (overlap > 0 || combined.length < 30) {
      bridges.push({ entry: e, overlap });
    }
  }
  bridges.sort((a, b) => b.overlap - a.overlap);

  for (const b of bridges) {
    if (combined.length >= 110) break;
    seen.add(b.entry.text);
    combined.push(b.entry);
  }

  const reviewPack: WordPack = {
    id: 'review',
    name: '温故复习卷',
    shortName: '温故',
    description: '汇聚生疏错词与心头好佳句，以填温故，熟能生巧。',
    unitLabel: '词句',
    entries: combined,
    minWords: 3,
    maxWords: 6,
    isComposite: true,
  };

  const index = getPackIndex(reviewPack);
  const targetWords = Math.min(6, Math.max(4, Math.min(prioritySet.size + 2, 5)));
  const maxDim = 12;
  const blankRatio = 0.48;

  for (let salt = 0; salt < 24; salt++) {
    const seed = hashString(`word-cross:review:v1:${sessionSeed}:s${salt}`);
    const rng = new SeededRandom(seed);
    let best: { words: TempWord[]; totalIntersections: number; rows: number; cols: number; score: number } | null =
      null;

    for (let a = 0; a < 14; a++) {
      const attempt = buildLayoutAttempt(
        reviewPack,
        index,
        ((sessionSeed + a) % 500) + 1,
        targetWords,
        salt < 8 ? maxDim : maxDim + 2,
        rng,
        a
      );
      const priorityHits = attempt.words.filter((w) => prioritySet.has(w.entry.text)).length;
      const totalScore =
        priorityHits * 65 +
        attempt.words.length * 36 +
        attempt.totalIntersections * 14 -
        Math.max(attempt.rows, attempt.cols) * 2;
      if (!best || totalScore > best.score) {
        best = { ...attempt, score: totalScore };
      }
    }

    if (!best || best.words.length < 3) continue;
    const puzzle = finalizePuzzle(reviewPack, 1, seed, best.words, blankRatio, rng);
    if (validatePuzzle(puzzle).valid) {
      return puzzle;
    }
  }

  throw new Error('Failed to generate valid review puzzle');
}
