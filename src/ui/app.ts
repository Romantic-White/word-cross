import type {
  Direction,
  FontSizeMode,
  GeneratedPuzzle,
  PlacedWord,
  SaveData,
} from '../types.ts';
import { getWordPack, getWordPacks } from '../data/registry.ts';
import { generatePuzzle } from '../sim/generator.ts';
import { cellKey } from '../sim/validator.ts';
import {
  getPackProgress,
  loadSaveData,
  persistSaveData,
  recordMasteredWord,
} from '../storage/save.ts';
import { sound } from '../audio/sound.ts';
import { WordbookModal } from './wordbook.ts';

const APP_VERSION = 'v0.1.1';

export class WordCrossApp {
  private root: HTMLElement;
  private save: SaveData;
  private puzzle!: GeneratedPuzzle;
  /** cellKey -> tileId currently placed by the player */
  private placements: Record<string, string> = {};
  /** Currently selected blank cell key */
  private selectedKey: string | null = null;
  /** Preferred direction when selecting intersection cells */
  private activeDir: Direction = 'H';
  /** Word IDs already completed in this session (for chime & animation delta) */
  private completedWordIds = new Set<string>();
  /** Word currently displayed in the top meaning ribbon */
  private featuredWord: PlacedWord | null = null;
  /** Transient animation flags */
  private justPlacedKey: string | null = null;
  private justWrongKey: string | null = null;
  private justCompletedCellKeys = new Set<string>();

  private wordbookModal!: WordbookModal;
  private winModalBackdrop!: HTMLDivElement;
  private levelWordsSheetBackdrop!: HTMLDivElement;
  private toastEl!: HTMLDivElement;
  private toastTimer: number | null = null;
  private winModalTimer: number | null = null;
  private placeStepCount = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    this.save = loadSaveData();
    sound.setMuted(this.save.muted);
    this.applyFontScale(this.save.fontSize);

    this.buildShell();
    this.loadCurrentLevel();
    this.bindGlobalEvents();
  }

  private buildShell(): void {
    const packs = getWordPacks();
    const packTabsHtml = packs
      .map(
        (p) =>
          `<button type="button" class="pack-tab" data-pack="${p.id}" role="tab">${p.name}</button>`
      )
      .join('');

    this.root.innerHTML = `
      <header class="topbar">
        <div class="topbar-inner">
          <div class="brand-group">
            <div class="brand-lockup">
              <div class="seal-emblem" aria-hidden="true">墨</div>
              <div class="brand-titles">
                <h1 class="brand-name">墨韵填词</h1>
                <span class="version-badge">${APP_VERSION}</span>
              </div>
            </div>
            <nav class="pack-tabs" role="tablist" aria-label="选择题材词库">
              ${packTabsHtml}
            </nav>
          </div>

          <div class="controls-group">
            <div class="level-nav" aria-label="关卡切换">
              <button type="button" class="level-step-btn" data-action="prev-level" title="上一关" aria-label="上一关">‹</button>
              <span class="level-pill" data-role="level-label">第 1 关</span>
              <button type="button" class="level-step-btn" data-action="next-level" title="下一关" aria-label="下一关">›</button>
            </div>

            <div class="header-tools-group">
              <div class="font-switcher" role="group" aria-label="字号调节">
                <button type="button" class="font-btn" data-font="normal">标准</button>
                <button type="button" class="font-btn" data-font="large">大字</button>
                <button type="button" class="font-btn" data-font="xlarge">特大<span class="font-btn-extra">字</span></button>
              </div>

              <button type="button" class="header-action-btn wordbook-btn" data-action="open-wordbook">
                <span>词韵簿</span>
                <span class="wordbook-count" data-role="wordbook-count">0</span>
              </button>

              <button type="button" class="header-action-btn mute-btn" data-action="toggle-mute" aria-label="切换音效">
                <span class="mute-icon" data-role="mute-icon" aria-hidden="true">♪</span>
                <span class="mute-text" data-role="mute-label">音效</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main class="workspace">
        <section class="stage-column" aria-label="交叉填词盘面">
          <div class="meaning-ribbon" data-role="meaning-ribbon"></div>
          <div class="board-frame" data-role="board-frame">
            <div class="crossword-grid" data-role="board-grid"></div>
          </div>
        </section>

        <aside class="panel-column" aria-label="题字与助学工具">
          <section class="panel-card candidate-card">
            <div class="panel-card-head">
              <h2 class="panel-card-title">候选题字</h2>
              <span class="panel-card-meta" data-role="remaining-meta">余 0 字</span>
            </div>
            <div class="candidate-grid" data-role="candidate-grid"></div>
          </section>

          <section class="panel-card tools-card">
            <div class="panel-card-head desktop-only-head">
              <h2 class="panel-card-title">助学工具</h2>
              <span class="panel-card-meta">全程免费</span>
            </div>
            <div class="tools-grid">
              <button type="button" class="tool-btn is-primary" data-action="hint-char">
                <span class="tool-icon" aria-hidden="true">✦</span>
                <span>提示一字</span>
              </button>
              <button type="button" class="tool-btn is-primary" data-action="reveal-word">
                <span class="tool-icon" aria-hidden="true">❖</span>
                <span>揭示整词</span>
              </button>
              <button type="button" class="tool-btn is-warn" data-action="clear-wrong">
                <span class="tool-icon" aria-hidden="true">⌫</span>
                <span class="tool-label-full">清除错字</span>
                <span class="tool-label-short">清错字</span>
              </button>
              <button type="button" class="tool-btn mobile-sheet-trigger" data-action="open-level-words">
                <span class="tool-icon" aria-hidden="true">▤</span>
                <span>本关词解</span>
                <span class="mobile-words-badge" data-role="mobile-words-badge">0/0</span>
              </button>
              <button type="button" class="tool-btn" data-action="reset-level">
                <span class="tool-icon" aria-hidden="true">↺</span>
                <span class="tool-label-full">重置本关</span>
                <span class="tool-label-short">重玩</span>
              </button>
            </div>
          </section>

          <section class="panel-card level-words-card">
            <div class="panel-card-head">
              <h2 class="panel-card-title">本关词解</h2>
              <span class="panel-card-meta" data-role="solved-words-meta">0 / 0</span>
            </div>
            <div class="level-words-list" data-role="level-words-list"></div>
          </section>
        </aside>
      </main>
    `;

    // Modals & Toast
    this.wordbookModal = new WordbookModal(this.root, () => this.save);

    this.levelWordsSheetBackdrop = document.createElement('div');
    this.levelWordsSheetBackdrop.className = 'modal-backdrop sheet-backdrop';
    this.levelWordsSheetBackdrop.setAttribute('role', 'dialog');
    this.levelWordsSheetBackdrop.setAttribute('aria-modal', 'true');
    this.levelWordsSheetBackdrop.setAttribute('aria-label', '本关词解');
    this.levelWordsSheetBackdrop.innerHTML = `
      <div class="modal-card sheet-card">
        <div class="modal-header">
          <h2 class="modal-title">
            <span class="seal-emblem" style="width:28px;height:28px;font-size:15px;">解</span>
            本关词解
            <span class="sheet-progress-pill" data-role="sheet-solved-meta">0 / 0</span>
          </h2>
          <button type="button" class="modal-close-btn" data-action="close-level-words" aria-label="关闭本关词解">×</button>
        </div>
        <div class="modal-body">
          <div class="level-words-list" data-role="sheet-level-words-list"></div>
        </div>
      </div>
    `;
    this.root.appendChild(this.levelWordsSheetBackdrop);

    this.winModalBackdrop = document.createElement('div');
    this.winModalBackdrop.className = 'modal-backdrop';
    this.winModalBackdrop.setAttribute('role', 'dialog');
    this.winModalBackdrop.setAttribute('aria-modal', 'true');
    this.winModalBackdrop.setAttribute('aria-label', '过关贺喜');
    this.winModalBackdrop.innerHTML = `
      <div class="modal-card win-modal-card">
        <div class="modal-header">
          <h2 class="modal-title">本关圆满</h2>
          <button type="button" class="modal-close-btn" data-action="close-win" aria-label="关闭">×</button>
        </div>
        <div class="modal-body" data-role="win-body"></div>
        <div class="modal-footer">
          <button type="button" class="secondary-cta-btn" data-action="win-wordbook">查看词韵簿</button>
          <button type="button" class="primary-cta-btn" data-action="win-next">进入下一关 →</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.winModalBackdrop);

    this.toastEl = document.createElement('div');
    this.toastEl.className = 'toast';
    this.toastEl.setAttribute('role', 'status');
    this.toastEl.setAttribute('aria-live', 'polite');
    this.root.appendChild(this.toastEl);
  }

  private bindGlobalEvents(): void {
    this.root.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;

      const packBtn = target.closest<HTMLButtonElement>('[data-pack]');
      if (packBtn && packBtn.dataset.pack) {
        this.switchPack(packBtn.dataset.pack);
        return;
      }

      const fontBtn = target.closest<HTMLButtonElement>('[data-font]');
      if (fontBtn && fontBtn.dataset.font) {
        this.setFontScale(fontBtn.dataset.font as FontSizeMode);
        return;
      }

      const cellBtn = target.closest<HTMLButtonElement>('[data-cell-key]');
      if (cellBtn && cellBtn.dataset.cellKey) {
        this.handleCellClick(cellBtn.dataset.cellKey);
        return;
      }

      const candBtn = target.closest<HTMLButtonElement>('[data-tile-id]');
      if (candBtn && candBtn.dataset.tileId) {
        this.handleCandidateClick(candBtn.dataset.tileId);
        return;
      }

      const wordRow = target.closest<HTMLButtonElement>('[data-word-id]');
      if (wordRow && wordRow.dataset.wordId) {
        this.handleWordListClick(wordRow.dataset.wordId);
        return;
      }

      const actionBtn = target.closest<HTMLElement>('[data-action]');
      if (actionBtn && actionBtn.dataset.action) {
        this.handleAction(actionBtn.dataset.action);
      }
    });

    this.winModalBackdrop.addEventListener('click', (e) => {
      if (e.target === this.winModalBackdrop) {
        this.closeWinModal();
      }
    });

    this.levelWordsSheetBackdrop.addEventListener('click', (e) => {
      if (e.target === this.levelWordsSheetBackdrop) {
        this.closeLevelWordsSheet();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (this.wordbookModal.isOpen()) this.wordbookModal.close();
        if (this.winModalBackdrop.classList.contains('is-open')) this.closeWinModal();
        if (this.levelWordsSheetBackdrop.classList.contains('is-open')) this.closeLevelWordsSheet();
        return;
      }
      if (
        this.wordbookModal.isOpen() ||
        this.winModalBackdrop.classList.contains('is-open') ||
        this.levelWordsSheetBackdrop.classList.contains('is-open')
      ) {
        return;
      }
      if (e.key === 'Backspace' && this.selectedKey) {
        const placed = this.placements[this.selectedKey];
        if (placed && !this.isCellLocked(this.selectedKey)) {
          delete this.placements[this.selectedKey];
          sound.playClear();
          this.saveCurrentPlacements();
          this.renderAll();
        }
      }
    });

    const boardFrame = this.root.querySelector<HTMLDivElement>('[data-role="board-frame"]');
    if (boardFrame && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        this.updateBoardCellSize();
      });
      ro.observe(boardFrame);
    }

    window.addEventListener('resize', () => {
      this.updateBoardCellSize();
    });
  }

  private handleAction(action: string): void {
    switch (action) {
      case 'prev-level':
        this.goToLevel(this.puzzle.level - 1);
        break;
      case 'next-level':
        this.goToLevel(this.puzzle.level + 1);
        break;
      case 'open-wordbook':
        this.closeLevelWordsSheet();
        this.wordbookModal.open();
        break;
      case 'open-level-words':
        this.openLevelWordsSheet();
        break;
      case 'close-level-words':
        this.closeLevelWordsSheet();
        break;
      case 'toggle-mute':
        this.save.muted = !this.save.muted;
        sound.setMuted(this.save.muted);
        persistSaveData(this.save);
        this.renderHeader();
        this.showToast(this.save.muted ? '已静音' : '已开启古筝音效');
        break;
      case 'hint-char':
        this.useHintChar();
        break;
      case 'reveal-word':
        this.useRevealWord();
        break;
      case 'clear-wrong':
        this.useClearWrong();
        break;
      case 'reset-level':
        this.useResetLevel();
        break;
      case 'close-win':
        this.closeWinModal();
        break;
      case 'win-wordbook':
        this.closeWinModal();
        this.wordbookModal.open();
        break;
      case 'win-next':
        this.closeWinModal();
        this.goToLevel(this.puzzle.level + 1);
        break;
    }
  }

  private switchPack(packId: string): void {
    if (this.save.activePackId === packId) return;
    this.save.activePackId = packId;
    persistSaveData(this.save);
    this.closeWinModal();
    this.loadCurrentLevel();
  }

  private goToLevel(targetLevel: number): void {
    if (targetLevel < 1) return;
    const progress = getPackProgress(this.save, this.save.activePackId);
    // Allow advancing freely into infinite levels (or replaying any earlier level)
    progress.currentLevel = targetLevel;
    if (targetLevel > progress.highestUnlockedLevel) {
      progress.highestUnlockedLevel = targetLevel;
    }
    persistSaveData(this.save);
    this.closeWinModal();
    this.loadCurrentLevel();
  }

  private setFontScale(mode: FontSizeMode): void {
    this.save.fontSize = mode;
    this.applyFontScale(mode);
    persistSaveData(this.save);
    this.renderHeader();
    this.updateBoardCellSize();
  }

  private applyFontScale(mode: FontSizeMode): void {
    document.documentElement.setAttribute('data-font-scale', mode);
  }

  private loadCurrentLevel(): void {
    if (this.winModalTimer !== null) {
      window.clearTimeout(this.winModalTimer);
      this.winModalTimer = null;
    }

    const pack = getWordPack(this.save.activePackId);
    const progress = getPackProgress(this.save, pack.id);
    const level = Math.max(1, progress.currentLevel);
    this.puzzle = generatePuzzle(pack, level);

    // Restore placements only if saved for this exact activeLevel and valid tileIds
    const validTileIds = new Set(this.puzzle.candidates.map((t) => t.tileId));
    const blankSet = new Set(this.puzzle.blankKeys);
    this.placements = {};
    if (progress.activeLevel === level && progress.placements) {
      const used = new Set<string>();
      for (const [k, tid] of Object.entries(progress.placements)) {
        if (blankSet.has(k) && validTileIds.has(tid) && !used.has(tid)) {
          this.placements[k] = tid;
          used.add(tid);
        }
      }
    }

    this.completedWordIds = new Set<string>();
    this.featuredWord = null;
    this.justPlacedKey = null;
    this.justWrongKey = null;
    this.justCompletedCellKeys.clear();

    // Sync already completed words
    for (const w of this.puzzle.words) {
      if (this.isWordSolved(w)) {
        this.completedWordIds.add(w.id);
      }
    }

    this.selectedKey = this.findFirstEditableBlank();
    if (this.selectedKey) {
      const cell = this.puzzle.cells[this.selectedKey];
      const firstWord = this.puzzle.words.find((w) => w.id === cell.wordIds[0]);
      if (firstWord) this.activeDir = firstWord.dir;
    }

    this.renderAll();
    // Compute board cell size on next frame after DOM settles
    requestAnimationFrame(() => this.updateBoardCellSize());
  }

  private saveCurrentPlacements(): void {
    const progress = getPackProgress(this.save, this.puzzle.packId);
    progress.activeLevel = this.puzzle.level;
    progress.placements = { ...this.placements };
    persistSaveData(this.save);
  }

  private getPlacedChar(key: string): string | null {
    const cell = this.puzzle.cells[key];
    if (!cell) return null;
    if (cell.prefilled) return cell.solution;
    const tid = this.placements[key];
    if (!tid) return null;
    const tile = this.puzzle.candidates.find((t) => t.tileId === tid);
    return tile ? tile.char : null;
  }

  private isWordSolved(word: PlacedWord): boolean {
    for (let i = 0; i < word.length; i++) {
      const r = word.dir === 'H' ? word.row : word.row + i;
      const c = word.dir === 'H' ? word.col + i : word.col;
      const ch = this.getPlacedChar(cellKey(r, c));
      if (ch !== word.entry.text[i]) return false;
    }
    return true;
  }

  private isCellInCompletedWord(key: string): boolean {
    const cell = this.puzzle.cells[key];
    if (!cell) return false;
    return cell.wordIds.some((wid) => this.completedWordIds.has(wid));
  }

  private isCellLocked(key: string): boolean {
    const cell = this.puzzle.cells[key];
    if (!cell) return true;
    if (cell.prefilled) return true;
    return this.isCellInCompletedWord(key);
  }

  private getWordCellKeys(word: PlacedWord): string[] {
    const keys: string[] = [];
    for (let i = 0; i < word.length; i++) {
      const r = word.dir === 'H' ? word.row : word.row + i;
      const c = word.dir === 'H' ? word.col + i : word.col;
      keys.push(cellKey(r, c));
    }
    return keys;
  }

  private getActiveWord(): PlacedWord | null {
    if (!this.selectedKey) return null;
    const cell = this.puzzle.cells[this.selectedKey];
    if (!cell) return null;
    const wordsHere = cell.wordIds
      .map((wid) => this.puzzle.words.find((w) => w.id === wid)!)
      .filter(Boolean);
    if (wordsHere.length === 0) return null;
    if (wordsHere.length === 1) return wordsHere[0];

    // Prefer activeDir if that word isn't already solved; otherwise prefer unsolved word
    const byDir = wordsHere.find((w) => w.dir === this.activeDir);
    if (byDir && !this.completedWordIds.has(byDir.id)) return byDir;
    const unsolved = wordsHere.find((w) => !this.completedWordIds.has(w.id));
    return unsolved ?? byDir ?? wordsHere[0];
  }

  private findFirstEditableBlank(): string | null {
    // Prefer empty blank first, then wrong cell
    for (const k of this.puzzle.blankKeys) {
      if (!this.placements[k]) return k;
    }
    for (const k of this.puzzle.blankKeys) {
      const ch = this.getPlacedChar(k);
      if (ch !== this.puzzle.cells[k].solution) return k;
    }
    return null;
  }

  private advanceSelection(fromKey: string, currentWord: PlacedWord | null): void {
    // 1. Next empty (or wrong) blank inside currentWord, scanning forward then wrapping
    if (currentWord) {
      const keys = this.getWordCellKeys(currentWord);
      const startIdx = Math.max(0, keys.indexOf(fromKey));

      for (let step = 1; step <= keys.length; step++) {
        const k = keys[(startIdx + step) % keys.length];
        const cell = this.puzzle.cells[k];
        if (cell.prefilled) continue;
        if (!this.placements[k]) {
          this.selectedKey = k;
          this.activeDir = currentWord.dir;
          return;
        }
      }
      // If no empty cells left in currentWord, check wrong cells in currentWord
      for (let step = 1; step <= keys.length; step++) {
        const k = keys[(startIdx + step) % keys.length];
        const cell = this.puzzle.cells[k];
        if (cell.prefilled) continue;
        if (this.getPlacedChar(k) !== cell.solution) {
          this.selectedKey = k;
          this.activeDir = currentWord.dir;
          return;
        }
      }
    }

    // 2. Otherwise jump to next unsolved word's first empty blank
    for (const w of this.puzzle.words) {
      if (this.completedWordIds.has(w.id)) continue;
      for (const k of this.getWordCellKeys(w)) {
        if (!this.puzzle.cells[k].prefilled && !this.placements[k]) {
          this.selectedKey = k;
          this.activeDir = w.dir;
          return;
        }
      }
    }

    // 3. Fallback to any remaining editable/wrong blank
    const fallback = this.findFirstEditableBlank();
    this.selectedKey = fallback;
    if (fallback) {
      const cell = this.puzzle.cells[fallback];
      const w = this.puzzle.words.find((item) => item.id === cell.wordIds[0]);
      if (w) this.activeDir = w.dir;
    }
  }

  private handleCellClick(key: string): void {
    const cell = this.puzzle.cells[key];
    if (!cell) return;

    this.justPlacedKey = null;
    this.justWrongKey = null;
    this.justCompletedCellKeys.clear();

    // Clicking a prefilled or completed-word cell shows its meaning if solved, or selects an unsolved blank in that word
    if (cell.prefilled || this.isCellLocked(key)) {
      const solvedHere = cell.wordIds
        .map((wid) => this.puzzle.words.find((w) => w.id === wid)!)
        .find((w) => w && this.completedWordIds.has(w.id));
      if (solvedHere) {
        this.featuredWord = solvedHere;
        sound.playSelect();
        this.renderAll();
        return;
      }
      // If prefilled cell belongs to an unsolved word, gently jump selection to that word's first blank
      const unsolvedWord = cell.wordIds
        .map((wid) => this.puzzle.words.find((w) => w.id === wid)!)
        .find((w) => w && !this.completedWordIds.has(w.id));
      if (unsolvedWord) {
        const nextBlank = this.getWordCellKeys(unsolvedWord).find(
          (k) => !this.puzzle.cells[k].prefilled && !this.placements[k]
        );
        if (nextBlank) {
          this.selectedKey = nextBlank;
          this.activeDir = unsolvedWord.dir;
          this.featuredWord = null;
          sound.playSelect();
          this.renderAll();
        }
      }
      return;
    }

    // Clicking a filled wrong cell clears it immediately back to candidate tray & selects it
    const placedTid = this.placements[key];
    if (placedTid) {
      const placedChar = this.getPlacedChar(key);
      if (placedChar !== cell.solution) {
        delete this.placements[key];
        this.selectedKey = key;
        this.featuredWord = null;
        sound.playClear();
        this.saveCurrentPlacements();
        this.renderAll();
        return;
      }
      // Clicking an already-right (unlocked) placed cell lets user toggle direction or remove if clicked again
      if (this.selectedKey === key) {
        delete this.placements[key];
        sound.playClear();
        this.saveCurrentPlacements();
        this.renderAll();
        return;
      }
    }

    // Clicking the currently selected intersection cell toggles H <-> V direction
    if (this.selectedKey === key && cell.wordIds.length > 1) {
      this.activeDir = this.activeDir === 'H' ? 'V' : 'H';
      this.featuredWord = null;
      sound.playSelect();
      this.renderAll();
      return;
    }

    this.selectedKey = key;
    this.featuredWord = null;
    if (cell.wordIds.length === 1) {
      const w = this.puzzle.words.find((item) => item.id === cell.wordIds[0]);
      if (w) this.activeDir = w.dir;
    }
    sound.playSelect();
    this.renderAll();
  }

  private handleWordListClick(wordId: string): void {
    const word = this.puzzle.words.find((w) => w.id === wordId);
    if (!word) return;

    const wasSheetOpen = this.levelWordsSheetBackdrop.classList.contains('is-open');

    if (this.completedWordIds.has(word.id)) {
      this.featuredWord = word;
      sound.playSelect();
      if (wasSheetOpen) this.closeLevelWordsSheet();
      this.renderAll();
      return;
    }

    const blank = this.getWordCellKeys(word).find(
      (k) => !this.puzzle.cells[k].prefilled && (!this.placements[k] || this.getPlacedChar(k) !== this.puzzle.cells[k].solution)
    );
    if (blank) {
      this.selectedKey = blank;
      this.activeDir = word.dir;
      this.featuredWord = null;
      sound.playSelect();
      if (wasSheetOpen) this.closeLevelWordsSheet();
      this.renderAll();
    }
  }

  private handleCandidateClick(tileId: string): void {
    const usedTileIds = new Set(Object.values(this.placements));
    if (usedTileIds.has(tileId)) return;

    let targetKey = this.selectedKey;
    if (!targetKey || this.isCellLocked(targetKey)) {
      targetKey = this.findFirstEditableBlank();
      this.selectedKey = targetKey;
    }
    if (!targetKey) return;

    // If the selected cell currently holds a wrong tile, swap it back to tray
    if (this.placements[targetKey]) {
      if (this.getPlacedChar(targetKey) === this.puzzle.cells[targetKey].solution) {
        // Don't overwrite a right char; advance to next open blank
        const open = this.puzzle.blankKeys.find((k) => !this.placements[k]);
        if (!open) return;
        targetKey = open;
        this.selectedKey = targetKey;
      }
    }

    const activeWordBefore = this.getActiveWord();
    this.placements[targetKey] = tileId;
    this.justPlacedKey = null;
    this.justWrongKey = null;
    this.justCompletedCellKeys.clear();

    const placedChar = this.getPlacedChar(targetKey);
    const isCorrect = placedChar === this.puzzle.cells[targetKey].solution;

    const newlyCompleted = this.checkNewWordCompletions();

    if (newlyCompleted.length > 0) {
      this.featuredWord = newlyCompleted[newlyCompleted.length - 1];
      for (const w of newlyCompleted) {
        for (const k of this.getWordCellKeys(w)) {
          this.justCompletedCellKeys.add(k);
        }
      }
      if (this.isPuzzleComplete()) {
        sound.playLevelComplete();
        this.onLevelCompleted();
      } else {
        sound.playWordComplete();
      }
    } else if (isCorrect) {
      this.justPlacedKey = targetKey;
      sound.playPlace(this.placeStepCount++);
    } else {
      this.justWrongKey = targetKey;
      sound.playWrong();
    }

    this.advanceSelection(targetKey, activeWordBefore);
    this.saveCurrentPlacements();
    this.renderAll();
  }

  private checkNewWordCompletions(): PlacedWord[] {
    const newly: PlacedWord[] = [];
    for (const w of this.puzzle.words) {
      if (!this.completedWordIds.has(w.id) && this.isWordSolved(w)) {
        this.completedWordIds.add(w.id);
        newly.push(w);
        recordMasteredWord(this.save, w.entry, w.packId);
      }
    }
    if (newly.length > 0) {
      persistSaveData(this.save);
    }
    return newly;
  }

  private isPuzzleComplete(): boolean {
    return this.completedWordIds.size === this.puzzle.words.length;
  }

  private onLevelCompleted(): void {
    const progress = getPackProgress(this.save, this.puzzle.packId);
    if (!progress.completedLevels.includes(this.puzzle.level)) {
      progress.completedLevels.push(this.puzzle.level);
    }
    if (this.puzzle.level + 1 > progress.highestUnlockedLevel) {
      progress.highestUnlockedLevel = this.puzzle.level + 1;
    }
    persistSaveData(this.save);

    if (this.winModalTimer !== null) window.clearTimeout(this.winModalTimer);
    this.winModalTimer = window.setTimeout(() => {
      this.openWinModal();
    }, 520);
  }

  /** Find an available (or misplaced-elsewhere) candidate tile matching char */
  private acquireTileForChar(char: string, excludeKey: string): string | null {
    const usedBy = new Map<string, string>();
    for (const [k, tid] of Object.entries(this.placements)) {
      usedBy.set(tid, k);
    }

    // 1. Prefer unused tile in tray
    for (const tile of this.puzzle.candidates) {
      if (tile.char === char && !usedBy.has(tile.tileId)) {
        return tile.tileId;
      }
    }

    // 2. Otherwise reclaim a tile currently sitting in a wrong cell elsewhere
    for (const tile of this.puzzle.candidates) {
      if (tile.char === char) {
        const holder = usedBy.get(tile.tileId);
        if (
          holder &&
          holder !== excludeKey &&
          !this.isCellLocked(holder) &&
          this.getPlacedChar(holder) !== this.puzzle.cells[holder].solution
        ) {
          delete this.placements[holder];
          return tile.tileId;
        }
      }
    }
    return null;
  }

  private useHintChar(): void {
    if (this.isPuzzleComplete()) return;

    let targetKey = this.selectedKey;
    if (
      !targetKey ||
      this.isCellLocked(targetKey) ||
      this.getPlacedChar(targetKey) === this.puzzle.cells[targetKey].solution
    ) {
      targetKey = this.findFirstEditableBlank();
    }
    if (!targetKey) return;

    const solution = this.puzzle.cells[targetKey].solution;
    const activeWordBefore = this.getActiveWord();

    // Clear existing wrong tile in targetKey first so it returns to tray
    if (this.placements[targetKey]) {
      delete this.placements[targetKey];
    }

    const tid = this.acquireTileForChar(solution, targetKey);
    if (!tid) return;

    this.placements[targetKey] = tid;
    this.justPlacedKey = targetKey;
    this.justWrongKey = null;
    this.justCompletedCellKeys.clear();

    const newly = this.checkNewWordCompletions();
    if (newly.length > 0) {
      this.featuredWord = newly[newly.length - 1];
      for (const w of newly) {
        for (const k of this.getWordCellKeys(w)) this.justCompletedCellKeys.add(k);
      }
      if (this.isPuzzleComplete()) {
        sound.playLevelComplete();
        this.onLevelCompleted();
      } else {
        sound.playWordComplete();
      }
    } else {
      sound.playPlace(this.placeStepCount++);
    }

    this.advanceSelection(targetKey, activeWordBefore);
    this.saveCurrentPlacements();
    this.renderAll();
    this.showToast(`已填入提示字「${solution}」`);
  }

  private useRevealWord(): void {
    if (this.isPuzzleComplete()) return;

    let word = this.getActiveWord();
    if (!word || this.completedWordIds.has(word.id)) {
      word = this.puzzle.words.find((w) => !this.completedWordIds.has(w.id)) ?? null;
    }
    if (!word) return;

    const keys = this.getWordCellKeys(word);
    // Clear any wrong tiles inside this word first
    for (const k of keys) {
      const cell = this.puzzle.cells[k];
      if (!cell.prefilled && this.placements[k] && this.getPlacedChar(k) !== cell.solution) {
        delete this.placements[k];
      }
    }

    for (const k of keys) {
      const cell = this.puzzle.cells[k];
      if (cell.prefilled) continue;
      if (this.getPlacedChar(k) === cell.solution) continue;
      const tid = this.acquireTileForChar(cell.solution, k);
      if (tid) {
        this.placements[k] = tid;
      }
    }

    this.justPlacedKey = null;
    this.justWrongKey = null;
    this.justCompletedCellKeys.clear();

    const newly = this.checkNewWordCompletions();
    for (const w of newly) {
      for (const k of this.getWordCellKeys(w)) this.justCompletedCellKeys.add(k);
    }
    this.featuredWord = word;

    if (this.isPuzzleComplete()) {
      sound.playLevelComplete();
      this.onLevelCompleted();
    } else {
      sound.playWordComplete();
    }

    this.advanceSelection(keys[keys.length - 1], word);
    this.saveCurrentPlacements();
    this.renderAll();
  }

  private useClearWrong(): void {
    let cleared = 0;
    let firstCleared: string | null = null;
    for (const k of this.puzzle.blankKeys) {
      if (this.placements[k] && !this.isCellLocked(k)) {
        if (this.getPlacedChar(k) !== this.puzzle.cells[k].solution) {
          delete this.placements[k];
          if (!firstCleared) firstCleared = k;
          cleared++;
        }
      }
    }

    if (cleared === 0) {
      this.showToast('当前盘面没有错字');
      return;
    }

    if (firstCleared) this.selectedKey = firstCleared;
    this.justWrongKey = null;
    sound.playClear();
    this.saveCurrentPlacements();
    this.renderAll();
    this.showToast(`已清除 ${cleared} 个错字`);
  }

  private useResetLevel(): void {
    this.placements = {};
    this.completedWordIds.clear();
    this.featuredWord = null;
    this.justPlacedKey = null;
    this.justWrongKey = null;
    this.justCompletedCellKeys.clear();
    this.selectedKey = this.findFirstEditableBlank();
    if (this.selectedKey) {
      const w = this.puzzle.words.find((item) => item.id === this.puzzle.cells[this.selectedKey!].wordIds[0]);
      if (w) this.activeDir = w.dir;
    }
    sound.playClear();
    this.saveCurrentPlacements();
    this.renderAll();
    this.showToast('已重置本关盘面');
  }

  private showToast(message: string): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('is-visible');
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('is-visible');
    }, 2000);
  }

  private openWinModal(): void {
    const pack = getWordPack(this.puzzle.packId);
    const body = this.winModalBackdrop.querySelector<HTMLDivElement>('[data-role="win-body"]')!;
    const wordsHtml = this.puzzle.words
      .map((w) => {
        const origin = w.entry.origin
          ? `<span class="meaning-origin"> · ${escapeHtml(w.entry.origin)}</span>`
          : '';
        return `
          <div class="level-word-item is-solved">
            <div class="level-word-top">
              <span class="level-word-text">${escapeHtml(w.entry.text)}${origin}</span>
              <span class="level-word-meta">${w.dir === 'H' ? '横' : '纵'}</span>
            </div>
            <p class="level-word-meaning">${escapeHtml(w.entry.meaning)}</p>
          </div>
        `;
      })
      .join('');

    body.innerHTML = `
      <div class="win-banner">
        <div class="win-seal">雅</div>
        <h3 class="win-heading">${pack.name} · 第 ${this.puzzle.level} 关完成</h3>
        <p class="win-sub">本关 ${this.puzzle.words.length} 条${pack.unitLabel}已全部收入「词韵簿」</p>
      </div>
      <div class="win-words-list">${wordsHtml}</div>
    `;

    const nextBtn = this.winModalBackdrop.querySelector<HTMLButtonElement>('[data-action="win-next"]')!;
    nextBtn.textContent = `进入第 ${this.puzzle.level + 1} 关 →`;
    this.winModalBackdrop.classList.add('is-open');
  }

  private closeWinModal(): void {
    this.winModalBackdrop.classList.remove('is-open');
  }

  private openLevelWordsSheet(): void {
    this.renderLevelWordsList();
    this.levelWordsSheetBackdrop.classList.add('is-open');
  }

  private closeLevelWordsSheet(): void {
    this.levelWordsSheetBackdrop.classList.remove('is-open');
  }

  /* ==================== 渲染方法 ==================== */

  private renderAll(): void {
    this.renderHeader();
    this.renderMeaningRibbon();
    this.renderBoard();
    this.renderCandidates();
    this.renderToolsState();
    this.renderLevelWordsList();
  }

  private renderHeader(): void {
    // Pack tabs
    this.root.querySelectorAll<HTMLButtonElement>('[data-pack]').forEach((btn) => {
      const active = btn.dataset.pack === this.puzzle.packId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    // Level indicator
    const lvLabel = this.root.querySelector<HTMLElement>('[data-role="level-label"]')!;
    lvLabel.textContent = `第 ${this.puzzle.level} 关`;
    const prevBtn = this.root.querySelector<HTMLButtonElement>('[data-action="prev-level"]')!;
    prevBtn.disabled = this.puzzle.level <= 1;

    // Font buttons
    this.root.querySelectorAll<HTMLButtonElement>('[data-font]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.font === this.save.fontSize);
    });

    // Wordbook count
    const wbCount = this.root.querySelector<HTMLElement>('[data-role="wordbook-count"]')!;
    wbCount.textContent = String(Object.keys(this.save.wordbook).length);

    // Mute toggle
    const muteBtn = this.root.querySelector<HTMLButtonElement>('[data-action="toggle-mute"]')!;
    const muteLabel = this.root.querySelector<HTMLElement>('[data-role="mute-label"]')!;
    const muteIcon = this.root.querySelector<HTMLElement>('[data-role="mute-icon"]');
    muteBtn.classList.toggle('is-muted', this.save.muted);
    muteLabel.textContent = this.save.muted ? '静音' : '音效';
    if (muteIcon) muteIcon.textContent = this.save.muted ? '✕' : '♪';
  }

  private renderMeaningRibbon(): void {
    const ribbon = this.root.querySelector<HTMLDivElement>('[data-role="meaning-ribbon"]')!;
    const solvedCount = this.completedWordIds.size;
    const totalWords = this.puzzle.words.length;
    const progressHtml = `
      <div class="progress-chip">
        <div class="progress-chip-num">${solvedCount} / ${totalWords}</div>
        <div class="progress-chip-label">已解词条</div>
      </div>
    `;

    if (this.featuredWord && this.completedWordIds.has(this.featuredWord.id)) {
      ribbon.classList.add('is-meaning');
      const originHtml = this.featuredWord.entry.origin
        ? `<span class="meaning-origin">${escapeHtml(this.featuredWord.entry.origin)}</span>`
        : '';
      ribbon.innerHTML = `
        <div class="meaning-ribbon-main">
          <div class="meaning-head">
            <span class="meaning-word">${escapeHtml(this.featuredWord.entry.text)}</span>
            <span class="meaning-badge">已解 · 收入词韵簿</span>
            ${originHtml}
          </div>
          <p class="meaning-desc">${escapeHtml(this.featuredWord.entry.meaning)}</p>
        </div>
        ${progressHtml}
      `;
      return;
    }

    ribbon.classList.remove('is-meaning');
    const activeWord = this.getActiveWord();
    if (activeWord) {
      const dirLabel = activeWord.dir === 'H' ? '横向' : '纵向';
      const unit = activeWord.packId === 'poetry' ? '诗词名句' : '成语';
      const keys = this.getWordCellKeys(activeWord);
      const remaining = keys.filter(
        (k) => !this.puzzle.cells[k].prefilled && this.getPlacedChar(k) !== this.puzzle.cells[k].solution
      ).length;
      const isIntersection =
        this.selectedKey !== null && this.puzzle.cells[this.selectedKey].wordIds.length > 1;
      const isMobileLayout = window.innerWidth <= 860 || (window.innerWidth <= 1024 && window.innerHeight > window.innerWidth);
      const tip = isMobileLayout
        ? isIntersection
          ? '交汇格再点可换方向 · 点下方题字自动跳下一格'
          : '点选下方「候选题字」填入 · 错字轻点即可退回'
        : isIntersection
          ? '当前为交汇格，再次点击此格可切换横/纵方向；点击右侧「候选题字」即可填入并自动跳下一格。'
          : '点击右侧「候选题字」填入当前选中格，填后自动跳至下一空格；错字轻点即可退回。';

      ribbon.innerHTML = `
        <div class="meaning-ribbon-main">
          <div class="prompt-title">
            <span class="prompt-pill">${dirLabel} · ${activeWord.length}字${unit}</span>
            <span>本条尚余 ${remaining} 个待填字</span>
          </div>
          <p class="prompt-sub">${tip}</p>
        </div>
        ${progressHtml}
      `;
    } else {
      const pack = getWordPack(this.puzzle.packId);
      ribbon.innerHTML = `
        <div class="meaning-ribbon-main">
          <div class="prompt-title">
            <span class="prompt-pill">${pack.name} · 第 ${this.puzzle.level} 关</span>
            <span>本关已全部解出，点击任意已解词格可温习释义</span>
          </div>
          <p class="prompt-sub">${escapeHtml(pack.description)}</p>
        </div>
        ${progressHtml}
      `;
    }
  }

  private renderBoard(): void {
    const gridEl = this.root.querySelector<HTMLDivElement>('[data-role="board-grid"]')!;
    gridEl.style.gridTemplateColumns = `repeat(${this.puzzle.cols}, var(--cell-size))`;

    const activeWord = this.getActiveWord();
    const activeWordKeys = new Set(activeWord ? this.getWordCellKeys(activeWord) : []);

    const parts: string[] = [];
    for (let r = 0; r < this.puzzle.rows; r++) {
      for (let c = 0; c < this.puzzle.cols; c++) {
        const key = cellKey(r, c);
        const cell = this.puzzle.cells[key];
        if (!cell) {
          parts.push('<div class="grid-void" aria-hidden="true"></div>');
          continue;
        }

        const classes = ['grid-cell'];
        const placedChar = this.getPlacedChar(key);
        const inCompleted = this.isCellInCompletedWord(key);
        const isSelected = this.selectedKey === key;

        if (cell.prefilled) classes.push('is-prefilled');
        if (activeWordKeys.has(key) && !inCompleted) classes.push('is-in-active-word');
        if (inCompleted) classes.push('is-completed-word');

        let isWrong = false;
        if (!cell.prefilled && placedChar !== null) {
          if (placedChar === cell.solution) {
            if (!inCompleted) classes.push('is-filled-correct');
          } else {
            isWrong = true;
            classes.push('is-filled-wrong');
          }
        }

        if (isSelected) classes.push('is-selected');
        if (this.justPlacedKey === key) classes.push('is-just-placed');
        if (this.justWrongKey === key) classes.push('is-just-wrong');
        if (this.justCompletedCellKeys.has(key)) classes.push('is-just-completed');

        const dirBadge =
          isSelected && activeWord
            ? `<span class="cell-dir-badge" aria-hidden="true">${activeWord.dir === 'H' ? '→' : '↓'}</span>`
            : '';
        const wrongDot = isWrong ? '<span class="cell-wrong-dot" aria-hidden="true"></span>' : '';

        const ariaLabel = cell.prefilled
          ? `第${r + 1}行第${c + 1}列，固定字${cell.solution}`
          : placedChar
            ? `第${r + 1}行第${c + 1}列，已填${placedChar}${isWrong ? '（有误，点击可清除）' : ''}`
            : `第${r + 1}行第${c + 1}列，空格`;

        parts.push(
          `<button type="button" class="${classes.join(' ')}" data-cell-key="${key}" aria-label="${ariaLabel}">${placedChar ? escapeHtml(placedChar) : ''}${dirBadge}${wrongDot}</button>`
        );
      }
    }

    gridEl.innerHTML = parts.join('');
    this.updateBoardCellSize();
  }

  private updateBoardCellSize(): void {
    const frame = this.root.querySelector<HTMLDivElement>('[data-role="board-frame"]');
    const gridEl = this.root.querySelector<HTMLDivElement>('[data-role="board-grid"]');
    if (!frame || !gridEl || !this.puzzle) return;

    const styles = window.getComputedStyle(frame);
    const padX = (parseFloat(styles.paddingLeft) || 12) + (parseFloat(styles.paddingRight) || 12);
    const padY = (parseFloat(styles.paddingTop) || 12) + (parseFloat(styles.paddingBottom) || 12);

    const availW = Math.max(180, frame.clientWidth - padX - 4);
    const availH = Math.max(160, frame.clientHeight - padY - 4);

    const isCompactViewport = window.innerWidth <= 860 || window.innerHeight <= 700;
    const maxDim = Math.max(this.puzzle.cols, this.puzzle.rows);
    const gap = isCompactViewport
      ? maxDim >= 8
        ? 3
        : 4
      : maxDim >= 9
        ? 4
        : 6;

    const maxByW = Math.floor((availW - gap * (this.puzzle.cols - 1)) / this.puzzle.cols);
    const maxByH = Math.floor((availH - gap * (this.puzzle.rows - 1)) / this.puzzle.rows);

    const scaleCap = isCompactViewport
      ? this.save.fontSize === 'xlarge'
        ? 72
        : this.save.fontSize === 'large'
          ? 66
          : 60
      : this.save.fontSize === 'xlarge'
        ? 84
        : this.save.fontSize === 'large'
          ? 76
          : 68;

    const cellSize = Math.max(24, Math.min(scaleCap, maxByW, maxByH));

    gridEl.style.setProperty('--cell-size', `${cellSize}px`);
    gridEl.style.setProperty('--cell-gap', `${gap}px`);
  }

  private renderCandidates(): void {
    const gridEl = this.root.querySelector<HTMLDivElement>('[data-role="candidate-grid"]')!;
    const metaEl = this.root.querySelector<HTMLElement>('[data-role="remaining-meta"]')!;
    const usedIds = new Set(Object.values(this.placements));
    const remaining = this.puzzle.candidates.length - usedIds.size;

    metaEl.textContent = remaining === 0 ? '已全部填入' : `余 ${remaining} 字`;

    gridEl.innerHTML = this.puzzle.candidates
      .map((tile) => {
        const used = usedIds.has(tile.tileId);
        return `<button type="button" class="candidate-tile ${used ? 'is-used' : ''}" data-tile-id="${tile.tileId}" ${used ? 'disabled' : ''} aria-label="候选字 ${escapeHtml(tile.char)}">${escapeHtml(tile.char)}</button>`;
      })
      .join('');
  }

  private renderToolsState(): void {
    const done = this.isPuzzleComplete();
    const hasWrong = this.puzzle.blankKeys.some(
      (k) => this.placements[k] && !this.isCellLocked(k) && this.getPlacedChar(k) !== this.puzzle.cells[k].solution
    );
    const hasAnyPlaced = Object.keys(this.placements).length > 0;

    const hintBtn = this.root.querySelector<HTMLButtonElement>('[data-action="hint-char"]')!;
    const revealBtn = this.root.querySelector<HTMLButtonElement>('[data-action="reveal-word"]')!;
    const clearBtn = this.root.querySelector<HTMLButtonElement>('[data-action="clear-wrong"]')!;
    const resetBtn = this.root.querySelector<HTMLButtonElement>('[data-action="reset-level"]')!;

    hintBtn.disabled = done;
    revealBtn.disabled = done;
    clearBtn.disabled = !hasWrong;
    resetBtn.disabled = !hasAnyPlaced;
  }

  private renderLevelWordsList(): void {
    const listEl = this.root.querySelector<HTMLDivElement>('[data-role="level-words-list"]')!;
    const sheetListEl = this.levelWordsSheetBackdrop.querySelector<HTMLDivElement>('[data-role="sheet-level-words-list"]')!;
    const metaEl = this.root.querySelector<HTMLElement>('[data-role="solved-words-meta"]')!;
    const sheetMetaEl = this.levelWordsSheetBackdrop.querySelector<HTMLElement>('[data-role="sheet-solved-meta"]')!;
    const mobileBadgeEl = this.root.querySelector<HTMLElement>('[data-role="mobile-words-badge"]');

    const summary = `${this.completedWordIds.size} / ${this.puzzle.words.length}`;
    metaEl.textContent = summary;
    sheetMetaEl.textContent = summary;
    if (mobileBadgeEl) {
      mobileBadgeEl.textContent = `${this.completedWordIds.size}/${this.puzzle.words.length}`;
    }

    const activeWord = this.getActiveWord();

    // Show solved words first, then remaining unsolved words
    const sorted = [...this.puzzle.words].sort((a, b) => {
      const sa = this.completedWordIds.has(a.id) ? 0 : 1;
      const sb = this.completedWordIds.has(b.id) ? 0 : 1;
      return sa - sb;
    });

    const html = sorted
      .map((w) => {
        const solved = this.completedWordIds.has(w.id);
        const isActive = activeWord?.id === w.id;
        const dirTag = w.dir === 'H' ? '横' : '纵';

        if (solved) {
          const origin = w.entry.origin ? ` · ${escapeHtml(w.entry.origin)}` : '';
          return `
            <button type="button" class="level-word-item is-solved" data-word-id="${w.id}">
              <div class="level-word-top">
                <span class="level-word-text">${escapeHtml(w.entry.text)}</span>
                <span class="level-word-meta">${dirTag}${origin}</span>
              </div>
              <p class="level-word-meaning">${escapeHtml(w.entry.meaning)}</p>
            </button>
          `;
        }

        // Build partially revealed pattern for unsolved word (prefilled + correctly placed chars)
        const pattern = this.getWordCellKeys(w)
          .map((k) => {
            const cell = this.puzzle.cells[k];
            if (cell.prefilled) return cell.solution;
            const ch = this.getPlacedChar(k);
            return ch && ch === cell.solution ? ch : '□';
          })
          .join('');

        const metaText = w.entry.origin ? `${dirTag} · ${escapeHtml(w.entry.origin)}` : `${dirTag} · ${w.length}字`;
        return `
          <button type="button" class="level-word-item ${isActive ? 'is-active' : ''}" data-word-id="${w.id}">
            <div class="level-word-top">
              <span class="level-word-masked">${escapeHtml(pattern)}</span>
              <span class="level-word-meta">${metaText}</span>
            </div>
          </button>
        `;
      })
      .join('');

    listEl.innerHTML = html;
    sheetListEl.innerHTML = html;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
