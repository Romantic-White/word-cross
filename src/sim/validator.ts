import type { GeneratedPuzzle, ValidationResult } from '../types.ts';

export function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

/**
 * Strictly validates a generated crossword puzzle against every invariant:
 * 1. Non-empty grid & valid dimensions matching actual cell extents.
 * 2. Every placed word's characters match the grid cells cleanly with no duplicates.
 * 3. ZERO illegal adjacent letter-collisions:
 *    - Every maximal horizontal contiguous run of >= 2 non-empty cells MUST match an exact placed H word.
 *    - Every maximal vertical contiguous run of >= 2 non-empty cells MUST match an exact placed V word.
 * 4. Single connected component across all non-empty cells (4-neighbor BFS).
 * 5. 100% solvability:
 *    - Every blank cell has a corresponding character in `candidates` (exact multiset equality).
 *    - Every placed word has at least 1 blank cell and at least 1 prefilled cell.
 */
export function validatePuzzle(puzzle: GeneratedPuzzle): ValidationResult {
  const errors: string[] = [];

  if (puzzle.words.length === 0) {
    errors.push('Puzzle has no placed words.');
    return { valid: false, errors };
  }

  const allCellKeys = Object.keys(puzzle.cells);
  if (allCellKeys.length === 0) {
    errors.push('Puzzle has no cells.');
    return { valid: false, errors };
  }

  // 1. Check duplicate word texts & word cell consistency
  const seenTexts = new Set<string>();
  const hWordMap = new Map<string, string>(); // "r,c,len" -> text
  const vWordMap = new Map<string, string>(); // "r,c,len" -> text
  const coveredCells = new Set<string>();

  for (const w of puzzle.words) {
    if (seenTexts.has(w.entry.text)) {
      errors.push(`Duplicate word in puzzle: ${w.entry.text}`);
    }
    seenTexts.add(w.entry.text);

    if (w.length !== w.entry.text.length) {
      errors.push(`Length mismatch for word ${w.entry.text}`);
    }

    const sig = `${w.row},${w.col},${w.length}`;
    if (w.dir === 'H') {
      if (hWordMap.has(sig)) errors.push(`Duplicate H placement at ${sig}`);
      hWordMap.set(sig, w.entry.text);
    } else {
      if (vWordMap.has(sig)) errors.push(`Duplicate V placement at ${sig}`);
      vWordMap.set(sig, w.entry.text);
    }

    let blanksInWord = 0;
    let prefilledInWord = 0;

    for (let i = 0; i < w.length; i++) {
      const r = w.dir === 'H' ? w.row : w.row + i;
      const c = w.dir === 'H' ? w.col + i : w.col;
      if (r < 0 || r >= puzzle.rows || c < 0 || c >= puzzle.cols) {
        errors.push(`Word ${w.entry.text} out of bounds at (${r},${c})`);
        continue;
      }
      const key = cellKey(r, c);
      coveredCells.add(key);
      const cell = puzzle.cells[key];
      if (!cell) {
        errors.push(`Missing cell at (${r},${c}) for word ${w.entry.text}`);
        continue;
      }
      if (cell.solution !== w.entry.text[i]) {
        errors.push(
          `Character conflict at (${r},${c}): grid='${cell.solution}' vs word '${w.entry.text}'[${i}]='${w.entry.text[i]}'`
        );
      }
      if (!cell.wordIds.includes(w.id)) {
        errors.push(`Cell (${r},${c}) missing wordId ${w.id}`);
      }
      if (cell.prefilled) prefilledInWord++;
      else blanksInWord++;
    }

    if (blanksInWord === 0) {
      errors.push(`Word ${w.entry.text} has 0 blanks (not playable)`);
    }
    if (prefilledInWord === 0) {
      errors.push(`Word ${w.entry.text} has 0 prefilled anchor cells`);
    }
  }

  if (coveredCells.size !== allCellKeys.length) {
    errors.push(
      `Orphan cells detected: cells=${allCellKeys.length}, coveredByWords=${coveredCells.size}`
    );
  }

  // 2. Scan every maximal horizontal run of >= 2 cells
  const foundHRuns = new Set<string>();
  for (let r = 0; r < puzzle.rows; r++) {
    let c = 0;
    while (c < puzzle.cols) {
      if (!puzzle.cells[cellKey(r, c)]) {
        c++;
        continue;
      }
      const startC = c;
      let runText = '';
      while (c < puzzle.cols && puzzle.cells[cellKey(r, c)]) {
        runText += puzzle.cells[cellKey(r, c)].solution;
        c++;
      }
      const len = c - startC;
      if (len >= 2) {
        const sig = `${r},${startC},${len}`;
        const expected = hWordMap.get(sig);
        if (!expected) {
          errors.push(`Illegal horizontal run "${runText}" at (${r},${startC}) len=${len}`);
        } else if (expected !== runText) {
          errors.push(`Horizontal run mismatch at ${sig}: "${runText}" vs "${expected}"`);
        } else {
          foundHRuns.add(sig);
        }
      }
    }
  }
  if (foundHRuns.size !== hWordMap.size) {
    errors.push(`Placed H words (${hWordMap.size}) != matched H runs (${foundHRuns.size})`);
  }

  // 3. Scan every maximal vertical run of >= 2 cells
  const foundVRuns = new Set<string>();
  for (let c = 0; c < puzzle.cols; c++) {
    let r = 0;
    while (r < puzzle.rows) {
      if (!puzzle.cells[cellKey(r, c)]) {
        r++;
        continue;
      }
      const startR = r;
      let runText = '';
      while (r < puzzle.rows && puzzle.cells[cellKey(r, c)]) {
        runText += puzzle.cells[cellKey(r, c)].solution;
        r++;
      }
      const len = r - startR;
      if (len >= 2) {
        const sig = `${startR},${c},${len}`;
        const expected = vWordMap.get(sig);
        if (!expected) {
          errors.push(`Illegal vertical run "${runText}" at (${startR},${c}) len=${len}`);
        } else if (expected !== runText) {
          errors.push(`Vertical run mismatch at ${sig}: "${runText}" vs "${expected}"`);
        } else {
          foundVRuns.add(sig);
        }
      }
    }
  }
  if (foundVRuns.size !== vWordMap.size) {
    errors.push(`Placed V words (${vWordMap.size}) != matched V runs (${foundVRuns.size})`);
  }

  // 4. Single connected component via BFS
  const startKey = allCellKeys[0];
  const visited = new Set<string>([startKey]);
  const queue: string[] = [startKey];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const cell = puzzle.cells[cur];
    const neighbors = [
      cellKey(cell.row - 1, cell.col),
      cellKey(cell.row + 1, cell.col),
      cellKey(cell.row, cell.col - 1),
      cellKey(cell.row, cell.col + 1),
    ];
    for (const nk of neighbors) {
      if (puzzle.cells[nk] && !visited.has(nk)) {
        visited.add(nk);
        queue.push(nk);
      }
    }
  }
  if (visited.size !== allCellKeys.length) {
    errors.push(
      `Disconnected puzzle graph: reachable=${visited.size}, totalCells=${allCellKeys.length}`
    );
  }

  // 5. Solvability & candidate multiset equality
  const actualBlankKeys = allCellKeys.filter((k) => !puzzle.cells[k].prefilled);
  if (actualBlankKeys.length !== puzzle.blankKeys.length) {
    errors.push(
      `blankKeys count (${puzzle.blankKeys.length}) != actual non-prefilled cells (${actualBlankKeys.length})`
    );
  }
  const expectedChars = actualBlankKeys
    .map((k) => puzzle.cells[k].solution)
    .sort()
    .join('');
  const candidateChars = puzzle.candidates
    .map((t) => t.char)
    .sort()
    .join('');
  if (expectedChars !== candidateChars) {
    errors.push(
      `Candidate pool mismatch: expected "${expectedChars}", got "${candidateChars}"`
    );
  }

  const tileIds = new Set(puzzle.candidates.map((t) => t.tileId));
  if (tileIds.size !== puzzle.candidates.length) {
    errors.push('Duplicate tileId in candidates');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
