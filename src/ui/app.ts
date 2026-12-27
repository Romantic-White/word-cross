import type {
  Direction,
  FontSizeMode,
  GeneratedPuzzle,
  PlacedWord,
  SaveData,
} from '../types.ts';
import { getWordPack, getWordPacks } from '../data/registry.ts';
import { generateDailyPuzzle, generatePuzzle } from '../sim/generator.ts';
import {
  COINS_PER_DAILY,
  COINS_PER_HINT,
  COINS_PER_LEVEL,
  computeDailyStreak,
  convertCoinsToHints,
  DAILY_BONUS_HINTS,
  formatShortDate,
  getRankInfo,
  getTodayDateKey,
  getTotalClearedCount,
  HINT_CHAR_COST,
  PASSIVE_REFILL_CAP,
  PASSIVE_REFILL_MS,
  RANK_UP_BONUS_HINTS,
  REVEAL_WORD_COST,
} from '../sim/progression.ts';
import { cellKey } from '../sim/validator.ts';
import {
  getPackProgress,
  loadSaveData,
  persistSaveData,
  recordMasteredWord,
} from '../storage/save.ts';
import { sound } from '../audio/sound.ts';
import { WordbookModal } from './wordbook.ts';
import { SaveManagerModal } from './saveModal.ts';
import { RankModal } from './rankModal.ts';
import {
  FULLSCREEN_ENTER_SVG,
  FULLSCREEN_EXIT_SVG,
  isFullscreenActive,
  isFullscreenSupported,
  subscribeFullscreenChange,
  toggleFullscreen,
} from './fullscreen.ts';

const APP_VERSION = 'v0.1.2';
const DRAG_THRESHOLD_PX = 8;

interface CachedCellRect {
  key: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface ActiveDragState {
  source: 'tray' | 'board';
  tileId: string;
  char: string;
  fromKey: string | null;
  pointerId: number;
  startX: number;
  startY: number;
  isTouch: boolean;
  dragging: boolean;
  sourceEl: HTMLElement;
  ghostEl: HTMLDivElement | null;
  hoveredKey: string | null;
  editableRects: CachedCellRect[];
}

interface CompletionSummary {
  isDaily: boolean;
  dateKey: string;
  firstClear: boolean;
  coinsEarned: number;
  coinConvertedHints: number;
  dailyHints: number;
  promotedFrom: string | null;
  promotedTo: string | null;
  rankBonusHints: number;
  streak: number;
}

export class WordCrossApp {
  private root: HTMLElement;
  private save: SaveData;
  private puzzle!: GeneratedPuzzle;
  private isDailyMode = false;
  private dailyDateKey = getTodayDateKey();
  /** cellKey -> tileId currently placed by the player */
  private placements: Record<string, string> = {};
  /** Currently selected blank cell key */
  private selectedKey: string | null = null;
  /** Preferred direction when selecting intersection cells */
  private activeDir: Direction = 'H';
  /** Word IDs already completed in this session */
  private completedWordIds = new Set<string>();
  /** Transient animation flags */
  private justPlacedKey: string | null = null;
  private justHintedKey: string | null = null;
  private justWrongKeys = new Set<string>();
  /** key -> shimmer delay ms for directional gold-ink flow */
  private justCompletedCellDelays = new Map<string, number>();

  private wordbookModal!: WordbookModal;
  private saveModal!: SaveManagerModal;
  private rankModal!: RankModal;
  private winModalBackdrop!: HTMLDivElement;
  private resetModalBackdrop!: HTMLDivElement;
  private toastEl!: HTMLDivElement;
  private toastTimer: number | null = null;
  private winModalTimer: number | null = null;
  private refillTimer: number | null = null;
  private lastRefillAnchor = Date.now();
  private placeStepCount = 0;
  private lastCompletion: CompletionSummary | null = null;
  private inspectedSolvedWordId: string | null = null;
  private placementHistory: string[] = [];

  private dragState: ActiveDragState | null = null;
  private suppressClickUntil = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    this.save = loadSaveData();
    sound.setMuted(this.save.muted);
    this.applyFontScale(this.save.fontSize);

    this.buildShell();
    this.loadCurrentLevel();
    this.bindGlobalEvents();
    this.startPassiveSupplyTicker();
  }

  private buildShell(): void {
    const packs = getWordPacks();
    const packTabsHtml = packs
      .map(
        (p) =>
          `<button type="button" class="pack-tab" data-pack="${p.id}" role="tab"><span class="pack-label-full">${p.name}</span><span class="pack-label-short">${p.shortName}</span></button>`
      )
      .join('');

    const landscapePackTabsHtml = packs
      .map(
        (p) =>
          `<button type="button" class="ls-pack-tab" data-pack="${p.id}" role="tab">${p.shortName}</button>`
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
                <span class="version-badge tnum">${APP_VERSION}</span>
                <button type="button" class="rank-seal-chip" data-action="open-rank" data-role="rank-chip" data-tone="ink" data-tip="文阶雅录：点击查看晋升进度">白衣</button>
              </div>
            </div>
            <nav class="pack-tabs" role="tablist" aria-label="选择题材词库">
              ${packTabsHtml}
            </nav>
          </div>

          <div class="controls-group">
            <div class="level-nav" data-role="level-nav" aria-label="关卡切换">
              <button type="button" class="level-step-btn" data-action="prev-level" data-tip="上一关" aria-label="上一关">‹</button>
              <span class="level-pill tnum" data-role="level-label">第 1 关</span>
              <span class="level-step-wrap" data-role="next-level-wrap" data-tip="通关当前关卡解锁下一关">
                <button type="button" class="level-step-btn" data-action="next-level" data-tip="通关当前关卡解锁下一关" aria-label="通关当前关卡解锁下一关">›</button>
              </span>
            </div>

            <div class="daily-nav" data-role="daily-nav" hidden>
              <span class="daily-pill tnum" data-role="daily-pill">每日一卷</span>
              <button type="button" class="daily-back-btn" data-action="exit-daily" data-tip="返回常规词库关卡">返回</button>
            </div>

            <div class="header-tools-group">
              <button type="button" class="header-action-btn daily-btn" data-action="open-daily" data-tip="每日一卷：今日专属佳题">
                <span class="daily-btn-full">每日一卷</span>
                <span class="daily-btn-short">每日</span>
                <span class="daily-stamp" data-role="daily-stamp" hidden>已阅</span>
              </button>

              <div class="font-switcher" role="group" aria-label="字号调节">
                <button type="button" class="font-btn" data-font="normal">标准</button>
                <button type="button" class="font-btn" data-font="large">大字</button>
                <button type="button" class="font-btn" data-font="xlarge">特大<span class="font-btn-extra">字</span></button>
              </div>

              <button type="button" class="header-action-btn font-cycle-btn" data-action="cycle-font" data-tip="一键切换护眼大字" aria-label="切换字号">
                <span data-role="font-cycle-label">大字</span>
              </button>

              <button type="button" class="header-action-btn wordbook-btn" data-action="open-wordbook" data-tip="墨香词簿：查阅已收录成语、诗词与格言">
                <span>词簿</span>
                <span class="wordbook-count tnum" data-role="wordbook-count">0</span>
              </button>

              <button type="button" class="header-action-btn save-btn" data-action="open-save" data-tip="存档管理：复制存档码或导入导出本地进度">
                <span>存档</span>
              </button>

              <button type="button" class="header-action-btn mute-btn" data-action="toggle-mute" data-tip="开启或关闭古筝音效" aria-label="切换音效">
                <span class="mute-icon" data-role="mute-icon" aria-hidden="true">♪</span>
                <span class="mute-text" data-role="mute-label">音效</span>
              </button>

              <button type="button" class="header-action-btn fullscreen-btn" data-action="toggle-fullscreen" data-role="fullscreen-btn" aria-pressed="false" data-tip="进入全屏沉浸填词" aria-label="全屏" hidden>
                <span class="fs-icon" data-role="fs-icon" aria-hidden="true"></span>
                <span class="fs-text" data-role="fs-label">全屏</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main class="workspace">
        <section class="stage-column" aria-label="交叉填词盘面">
          <div class="landscape-status-bar" data-role="landscape-status-bar" aria-label="横屏快捷状态栏">
            <div class="ls-left-group">
              <span class="ls-seal" aria-hidden="true">墨</span>
              <div class="ls-pack-tabs" role="tablist" aria-label="横屏词库切换">
                ${landscapePackTabsHtml}
              </div>
            </div>
            <div class="ls-right-group">
              <div class="ls-level-nav" data-role="ls-level-nav">
                <button type="button" class="ls-step-btn" data-action="prev-level" aria-label="上一关">‹</button>
                <span class="ls-level-pill tnum" data-role="ls-level-label">第1关</span>
                <button type="button" class="ls-step-btn" data-action="next-level" aria-label="下一关">›</button>
              </div>
              <div class="ls-daily-nav" data-role="ls-daily-nav" hidden>
                <span class="ls-daily-pill tnum" data-role="ls-daily-pill">每日</span>
                <button type="button" class="ls-mini-btn" data-action="exit-daily">返回</button>
              </div>
              <span class="ls-progress-pill tnum" data-role="ls-progress-pill">0/0</span>
              <button type="button" class="ls-mini-btn" data-action="open-daily" data-role="ls-daily-btn">每日</button>
              <button type="button" class="ls-mini-btn" data-action="reset-level" data-role="ls-reset-btn" aria-label="重置本关">重玩</button>
              <button type="button" class="ls-mini-btn" data-action="open-save" aria-label="存档">档</button>
              <button type="button" class="ls-mini-btn" data-action="toggle-mute" data-role="ls-mute-btn" aria-label="音效">♪</button>
              <button type="button" class="ls-mini-btn ls-fs-btn" data-action="toggle-fullscreen" data-role="ls-fullscreen-btn" aria-pressed="false" aria-label="全屏" hidden></button>
            </div>
          </div>

          <div class="board-frame" data-role="board-frame">
            <div class="crossword-grid" data-role="board-grid"></div>
          </div>
        </section>

        <aside class="panel-column" aria-label="词条线索、候选字与工具">
          <section class="panel-card clue-card" data-role="clue-card" aria-live="polite"></section>

          <section class="panel-card candidate-card">
            <div class="candidate-grid" data-role="candidate-grid"></div>
          </section>

          <section class="panel-card tools-card">
            <div class="tools-grid">
              <button type="button" class="tool-btn is-primary" data-action="hint-char" data-tip="消耗 1 枚提示锦囊，精准填入当前焦点格">
                <span class="tool-icon" aria-hidden="true">✦</span>
                <span>提示</span>
                <span class="hint-badge tnum" data-role="hint-count">5</span>
              </button>
              <button type="button" class="tool-btn is-primary is-standard-only" data-action="reveal-word" data-tip="消耗 2 枚提示锦囊，揭示当前完整词条">
                <span class="tool-icon" aria-hidden="true">❖</span>
                <span class="tool-label-full">揭示整词</span>
                <span class="tool-label-short">整词</span>
              </button>
              <button type="button" class="tool-btn is-warn" data-action="clear-wrong" data-tip="退回错字；若无错字则撤回最近填入的一字">
                <span class="tool-icon" aria-hidden="true">⌫</span>
                <span class="tool-label-full">清除错字</span>
                <span class="tool-label-short">撤回</span>
              </button>
              <button type="button" class="tool-btn is-standard-only" data-action="reset-level" data-tip="清空本关已填汉字重新作答">
                <span class="tool-icon" aria-hidden="true">↺</span>
                <span class="tool-label-full">重置本关</span>
                <span class="tool-label-short">重玩</span>
              </button>
              <button type="button" class="tool-btn is-landscape-only" data-action="open-wordbook" data-tip="查阅墨香词簿">
                <span class="tool-icon" aria-hidden="true">典</span>
                <span>词簿</span>
                <span class="wordbook-count tnum" data-role="ls-wordbook-count">0</span>
              </button>
              <button type="button" class="tool-btn is-landscape-only is-rank-btn" data-action="open-rank" data-tip="查看文阶雅录">
                <span class="tool-icon" aria-hidden="true">阶</span>
                <span data-role="ls-rank-label">文阶</span>
              </button>
            </div>
          </section>
        </aside>
      </main>
    `;

    // Modals & Toast
    this.wordbookModal = new WordbookModal(this.root, () => this.save);
    this.rankModal = new RankModal(this.root, () => this.save);
    this.saveModal = new SaveManagerModal(
      this.root,
      () => this.save,
      (nextSave) => this.handleSaveImported(nextSave),
      (msg) => this.showToast(msg)
    );

    this.winModalBackdrop = document.createElement('div');
    this.winModalBackdrop.className = 'modal-backdrop';
    this.winModalBackdrop.setAttribute('role', 'dialog');
    this.winModalBackdrop.setAttribute('aria-modal', 'true');
    this.winModalBackdrop.setAttribute('aria-label', '过关贺喜');
    this.winModalBackdrop.innerHTML = `
      <div class="modal-card win-modal-card">
        <div class="modal-header">
          <h2 class="modal-title" data-role="win-title">本关圆满</h2>
          <button type="button" class="modal-close-btn" data-action="close-win" data-tip="关闭" aria-label="关闭">×</button>
        </div>
        <div class="modal-body" data-role="win-body"></div>
        <div class="modal-footer">
          <button type="button" class="secondary-cta-btn" data-action="win-wordbook">查看墨香词簿</button>
          <button type="button" class="primary-cta-btn" data-action="win-next">进入下一关 →</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.winModalBackdrop);

    this.resetModalBackdrop = document.createElement('div');
    this.resetModalBackdrop.className = 'modal-backdrop';
    this.resetModalBackdrop.setAttribute('role', 'dialog');
    this.resetModalBackdrop.setAttribute('aria-modal', 'true');
    this.resetModalBackdrop.setAttribute('aria-label', '确认重置本关');
    this.resetModalBackdrop.innerHTML = `
      <div class="modal-card confirm-modal-card">
        <div class="modal-header">
          <h2 class="modal-title">
            <span class="seal-emblem" style="width:28px;height:28px;font-size:16px;">重</span>
            重置本关
          </h2>
          <button type="button" class="modal-close-btn" data-action="cancel-reset" data-tip="取消" aria-label="关闭">×</button>
        </div>
        <div class="modal-body confirm-modal-body">
          <p class="confirm-lead">重置本关已填汉字？</p>
          <p class="confirm-sub">当前盘面已填入与已锁定的汉字都将退回候选区，从头作答。</p>
        </div>
        <div class="modal-footer">
          <button type="button" class="secondary-cta-btn" data-action="cancel-reset">继续作答</button>
          <button type="button" class="primary-cta-btn" data-action="confirm-reset">确认重置</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.resetModalBackdrop);

    this.toastEl = document.createElement('div');
    this.toastEl.className = 'toast';
    this.toastEl.setAttribute('role', 'status');
    this.toastEl.setAttribute('aria-live', 'polite');
    this.root.appendChild(this.toastEl);
  }

  private startPassiveSupplyTicker(): void {
    if (this.refillTimer !== null) window.clearInterval(this.refillTimer);
    this.lastRefillAnchor = Date.now();
    this.refillTimer = window.setInterval(() => {
      if (document.hidden) return;
      if (this.save.hints >= PASSIVE_REFILL_CAP) {
        this.lastRefillAnchor = Date.now();
        return;
      }
      if (Date.now() - this.lastRefillAnchor >= PASSIVE_REFILL_MS) {
        this.save.hints += 1;
        this.lastRefillAnchor = Date.now();
        persistSaveData(this.save);
        this.renderToolsState();
        this.showToast('墨韵补给：获赠 1 枚提示锦囊');
      }
    }, 5000);
  }

  private bindGlobalEvents(): void {
    // Unified Pointer Down for Click + Drag-and-Drop on candidate tiles and editable placed board tiles
    this.root.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (this.dragState) return;
      const target = e.target as HTMLElement;

      const candBtn = target.closest<HTMLButtonElement>('[data-tile-id]');
      if (candBtn && candBtn.dataset.tileId && !candBtn.disabled) {
        const tileId = candBtn.dataset.tileId;
        const tile = this.puzzle.candidates.find((t) => t.tileId === tileId);
        if (!tile) return;
        const usedIds = new Set(Object.values(this.placements));
        if (usedIds.has(tileId)) return;

        e.preventDefault();
        this.startPointerGesture('tray', tileId, tile.char, null, candBtn, e);
        return;
      }

      const cellBtn = target.closest<HTMLButtonElement>('[data-cell-key]');
      if (cellBtn && cellBtn.dataset.cellKey) {
        const key = cellBtn.dataset.cellKey;
        const placedTid = this.placements[key];
        if (placedTid && !this.isCellLocked(key)) {
          const ch = this.getPlacedChar(key);
          if (ch) {
            e.preventDefault();
            this.startPointerGesture('board', placedTid, ch, key, cellBtn, e);
          }
        }
      }
    });

    window.addEventListener('pointermove', (e) => {
      this.handlePointerMove(e);
    });

    window.addEventListener('pointerup', (e) => {
      this.handlePointerEnd(e, false);
    });

    window.addEventListener('pointercancel', (e) => {
      this.handlePointerEnd(e, true);
    });

    // Standard click handling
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
        if (performance.now() < this.suppressClickUntil) return;
        this.handleCellClick(cellBtn.dataset.cellKey);
        return;
      }

      const candBtn = target.closest<HTMLButtonElement>('[data-tile-id]');
      if (candBtn && candBtn.dataset.tileId) {
        if (performance.now() < this.suppressClickUntil) return;
        this.handleCandidateClick(candBtn.dataset.tileId);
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

    this.resetModalBackdrop.addEventListener('click', (e) => {
      if (e.target === this.resetModalBackdrop) {
        this.closeResetModal();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (this.saveModal.isOpen()) this.saveModal.close();
        if (this.rankModal.isOpen()) this.rankModal.close();
        if (this.resetModalBackdrop.classList.contains('is-open')) this.closeResetModal();
        if (this.wordbookModal.isOpen()) this.wordbookModal.close();
        if (this.winModalBackdrop.classList.contains('is-open')) this.closeWinModal();
        return;
      }
      if (
        this.saveModal.isOpen() ||
        this.rankModal.isOpen() ||
        this.wordbookModal.isOpen() ||
        this.winModalBackdrop.classList.contains('is-open') ||
        this.resetModalBackdrop.classList.contains('is-open')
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

    let resizeRaf: number | null = null;
    const scheduleBoardResize = () => {
      if (resizeRaf !== null) return;
      resizeRaf = window.requestAnimationFrame(() => {
        resizeRaf = null;
        this.updateBoardCellSize();
      });
    };

    const boardFrame = this.root.querySelector<HTMLDivElement>('[data-role="board-frame"]');
    if (boardFrame && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(scheduleBoardResize);
      ro.observe(boardFrame);
    }

    window.addEventListener('resize', scheduleBoardResize);
    window.addEventListener('orientationchange', () => {
      window.setTimeout(scheduleBoardResize, 80);
    });
    subscribeFullscreenChange(() => {
      this.renderFullscreenState();
      window.setTimeout(scheduleBoardResize, 60);
    });
  }

  /* ==================== 拖拽与点选统一手势 ==================== */

  private startPointerGesture(
    source: 'tray' | 'board',
    tileId: string,
    char: string,
    fromKey: string | null,
    sourceEl: HTMLElement,
    e: PointerEvent
  ): void {
    const editableRects: CachedCellRect[] = [];
    this.root.querySelectorAll<HTMLButtonElement>('[data-cell-key]').forEach((btn) => {
      const key = btn.dataset.cellKey;
      if (!key || this.isCellLocked(key)) return;
      const rect = btn.getBoundingClientRect();
      editableRects.push({
        key,
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
      });
    });

    this.dragState = {
      source,
      tileId,
      char,
      fromKey,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      isTouch: e.pointerType === 'touch',
      dragging: false,
      sourceEl,
      ghostEl: null,
      hoveredKey: null,
      editableRects,
    };
  }

  private getGhostCoords(state: ActiveDragState, clientX: number, clientY: number): { x: number; y: number } {
    const liftY = state.isTouch ? 48 : 8;
    return { x: clientX, y: clientY - liftY };
  }

  private hitTestEditableCell(state: ActiveDragState, x: number, y: number): string | null {
    const pad = state.isTouch ? 8 : 5;
    let bestKey: string | null = null;
    let bestDistSq = Infinity;

    for (const r of state.editableRects) {
      if (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) {
        const cx = (r.left + r.right) * 0.5;
        const cy = (r.top + r.bottom) * 0.5;
        const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestKey = r.key;
        }
      }
    }
    return bestKey;
  }

  private setDropHoverHighlight(nextKey: string | null): void {
    const prevKey = this.dragState?.hoveredKey ?? null;
    if (prevKey === nextKey) return;

    if (prevKey) {
      const prevEl = this.root.querySelector<HTMLElement>(`[data-cell-key="${prevKey}"]`);
      prevEl?.classList.remove('is-drop-target');
    }
    if (nextKey) {
      const nextEl = this.root.querySelector<HTMLElement>(`[data-cell-key="${nextKey}"]`);
      nextEl?.classList.add('is-drop-target');
    }
    if (this.dragState) {
      this.dragState.hoveredKey = nextKey;
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    const state = this.dragState;
    if (!state || e.pointerId !== state.pointerId) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;

    if (!state.dragging) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;

      state.dragging = true;
      state.sourceEl.classList.add('is-dragging-source');

      const ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      ghost.textContent = state.char;
      document.body.appendChild(ghost);
      state.ghostEl = ghost;
    }

    const pos = this.getGhostCoords(state, e.clientX, e.clientY);
    if (state.ghostEl) {
      state.ghostEl.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%) scale(1.08)`;
    }

    const hitY = state.isTouch ? pos.y : e.clientY;
    const hovered = this.hitTestEditableCell(state, pos.x, hitY);
    this.setDropHoverHighlight(hovered);
  }

  private handlePointerEnd(e: PointerEvent, cancelled: boolean): void {
    const state = this.dragState;
    if (!state || e.pointerId !== state.pointerId) return;

    this.suppressClickUntil = performance.now() + 320;

    if (state.ghostEl) {
      state.ghostEl.remove();
      state.ghostEl = null;
    }
    state.sourceEl.classList.remove('is-dragging-source');
    this.setDropHoverHighlight(null);

    this.dragState = null;

    if (cancelled) return;

    if (!state.dragging) {
      if (state.source === 'tray') {
        this.handleCandidateClick(state.tileId);
      } else if (state.fromKey) {
        this.handleCellClick(state.fromKey);
      }
      return;
    }

    const pos = this.getGhostCoords(state, e.clientX, e.clientY);
    const hitY = state.isTouch ? pos.y : e.clientY;
    const dropKey = this.hitTestEditableCell(state, pos.x, hitY);

    if (dropKey) {
      this.handleTileDropOnCell(state, dropKey);
    } else if (state.source === 'board' && state.fromKey) {
      delete this.placements[state.fromKey];
      this.selectedKey = state.fromKey;
      sound.playClear();
      this.saveCurrentPlacements();
      this.renderAll();
    }
  }

  private handleTileDropOnCell(state: ActiveDragState, dropKey: string): void {
    if (this.isCellLocked(dropKey)) return;

    if (state.source === 'board' && state.fromKey) {
      if (dropKey === state.fromKey) return;
      const existingAtDrop = this.placements[dropKey];
      delete this.placements[state.fromKey];
      if (existingAtDrop) {
        this.placements[state.fromKey] = existingAtDrop;
      }
      this.placements[dropKey] = state.tileId;
    } else {
      this.placements[dropKey] = state.tileId;
    }

    this.selectedKey = dropKey;
    const cell = this.puzzle.cells[dropKey];
    if (cell && cell.wordIds.length === 1) {
      const w = this.puzzle.words.find((item) => item.id === cell.wordIds[0]);
      if (w) this.activeDir = w.dir;
    }

    this.finalizePlacementAt(dropKey, this.getActiveWord());
  }

  private handleAction(action: string): void {
    switch (action) {
      case 'prev-level':
        if (!this.isDailyMode) this.goToLevel(this.puzzle.level - 1);
        break;
      case 'next-level':
        if (!this.isDailyMode) this.goToLevel(this.puzzle.level + 1);
        break;
      case 'open-daily':
        this.enterDailyMode();
        break;
      case 'exit-daily':
        this.exitDailyMode();
        break;
      case 'cycle-font':
        this.cycleFontScale();
        break;
      case 'open-wordbook':
        this.wordbookModal.open();
        break;
      case 'open-rank':
        this.rankModal.open();
        break;
      case 'open-save':
        this.saveModal.open();
        break;
      case 'toggle-mute':
        this.save.muted = !this.save.muted;
        sound.setMuted(this.save.muted);
        persistSaveData(this.save);
        this.renderHeader();
        this.showToast(this.save.muted ? '已静音' : '已开启古筝音效');
        break;
      case 'toggle-fullscreen':
        void toggleFullscreen().then(() => this.renderFullscreenState());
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
        this.openResetModal();
        break;
      case 'cancel-reset':
        this.closeResetModal();
        break;
      case 'confirm-reset':
        this.closeResetModal();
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
        if (this.isDailyMode) {
          this.exitDailyMode();
        } else {
          this.goToLevel(this.puzzle.level + 1);
        }
        break;
    }
  }

  private handleSaveImported(nextSave: SaveData): void {
    this.save = nextSave;
    sound.setMuted(this.save.muted);
    this.applyFontScale(this.save.fontSize);
    this.isDailyMode = false;
    this.lastRefillAnchor = Date.now();
    this.closeWinModal();
    this.closeResetModal();
    if (this.wordbookModal.isOpen()) {
      this.wordbookModal.close();
    }
    if (this.rankModal.isOpen()) {
      this.rankModal.close();
    }
    this.loadCurrentLevel();
    this.showToast('存档已导入并立即生效');
  }

  private switchPack(packId: string): void {
    if (!this.isDailyMode && this.save.activePackId === packId) return;
    this.isDailyMode = false;
    this.save.activePackId = packId;
    persistSaveData(this.save);
    this.closeWinModal();
    this.closeResetModal();
    this.loadCurrentLevel();
  }

  private enterDailyMode(): void {
    this.dailyDateKey = getTodayDateKey();
    if (this.isDailyMode) return;
    this.isDailyMode = true;
    this.closeWinModal();
    this.closeResetModal();
    this.loadCurrentLevel();
  }

  private exitDailyMode(): void {
    if (!this.isDailyMode) return;
    this.isDailyMode = false;
    this.closeWinModal();
    this.closeResetModal();
    this.loadCurrentLevel();
  }

  private goToLevel(targetLevel: number): void {
    const progress = getPackProgress(this.save, this.save.activePackId);
    if (targetLevel < 1 || targetLevel > progress.unlockedLevel) {
      if (targetLevel > progress.unlockedLevel) {
        this.showToast('通关当前关卡解锁下一关');
      }
      return;
    }
    progress.currentLevel = targetLevel;
    persistSaveData(this.save);
    this.closeWinModal();
    this.closeResetModal();
    this.loadCurrentLevel();
  }

  private cycleFontScale(): void {
    const order: FontSizeMode[] = ['normal', 'large', 'xlarge'];
    const idx = order.indexOf(this.save.fontSize);
    const next = order[(idx + 1) % order.length];
    this.setFontScale(next);
    const label = next === 'normal' ? '标准字号' : next === 'large' ? '护眼大字' : '特大字号';
    this.showToast(`已切换为${label}`);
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

    this.placements = {};

    if (this.isDailyMode) {
      this.dailyDateKey = getTodayDateKey();
      const mixedPack = getWordPack('mixed');
      this.puzzle = generateDailyPuzzle(mixedPack, this.dailyDateKey);

      const validTileIds = new Set(this.puzzle.candidates.map((t) => t.tileId));
      const blankSet = new Set(this.puzzle.blankKeys);
      if (this.save.daily.activeDate === this.dailyDateKey && this.save.daily.placements) {
        const used = new Set<string>();
        for (const [k, tid] of Object.entries(this.save.daily.placements)) {
          if (blankSet.has(k) && validTileIds.has(tid) && !used.has(tid)) {
            this.placements[k] = tid;
            used.add(tid);
          }
        }
      }
    } else {
      const pack = getWordPack(this.save.activePackId);
      const progress = getPackProgress(this.save, pack.id);
      const level = Math.max(1, Math.min(progress.currentLevel, progress.unlockedLevel));
      if (progress.currentLevel !== level) {
        progress.currentLevel = level;
        persistSaveData(this.save);
      }
      this.puzzle = generatePuzzle(pack, level);

      const validTileIds = new Set(this.puzzle.candidates.map((t) => t.tileId));
      const blankSet = new Set(this.puzzle.blankKeys);
      if (progress.activeLevel === level && progress.placements) {
        const used = new Set<string>();
        for (const [k, tid] of Object.entries(progress.placements)) {
          if (blankSet.has(k) && validTileIds.has(tid) && !used.has(tid)) {
            this.placements[k] = tid;
            used.add(tid);
          }
        }
      }
    }

    this.completedWordIds = new Set<string>();
    this.justPlacedKey = null;
    this.justHintedKey = null;
    this.justWrongKeys.clear();
    this.justCompletedCellDelays.clear();
    this.lastCompletion = null;
    this.inspectedSolvedWordId = null;
    this.placementHistory = Object.keys(this.placements);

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
    requestAnimationFrame(() => this.updateBoardCellSize());
  }

  private saveCurrentPlacements(): void {
    if (this.isDailyMode) {
      this.save.daily.activeDate = this.dailyDateKey;
      this.save.daily.placements = { ...this.placements };
    } else {
      const progress = getPackProgress(this.save, this.puzzle.packId);
      progress.activeLevel = this.puzzle.level;
      progress.placements = { ...this.placements };
    }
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

  private isWordFilled(word: PlacedWord): boolean {
    for (let i = 0; i < word.length; i++) {
      const r = word.dir === 'H' ? word.row : word.row + i;
      const c = word.dir === 'H' ? word.col + i : word.col;
      if (this.getPlacedChar(cellKey(r, c)) === null) return false;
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

    const byDir = wordsHere.find((w) => w.dir === this.activeDir);
    if (byDir && !this.completedWordIds.has(byDir.id)) return byDir;
    const unsolved = wordsHere.find((w) => !this.completedWordIds.has(w.id));
    return unsolved ?? byDir ?? wordsHere[0];
  }

  private findFirstEditableBlank(): string | null {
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
    if (currentWord && !this.completedWordIds.has(currentWord.id)) {
      const keys = this.getWordCellKeys(currentWord);
      const startIdx = Math.max(0, keys.indexOf(fromKey));

      // Scan forward along reading direction first, then wrap within current word
      for (let step = 1; step <= keys.length; step++) {
        const k = keys[(startIdx + step) % keys.length];
        const cell = this.puzzle.cells[k];
        if (cell.prefilled || this.isCellLocked(k)) continue;
        if (!this.placements[k]) {
          this.selectedKey = k;
          this.activeDir = currentWord.dir;
          return;
        }
      }
      for (let step = 1; step <= keys.length; step++) {
        const k = keys[(startIdx + step) % keys.length];
        const cell = this.puzzle.cells[k];
        if (cell.prefilled || this.isCellLocked(k)) continue;
        if (this.getPlacedChar(k) !== cell.solution) {
          this.selectedKey = k;
          this.activeDir = currentWord.dir;
          return;
        }
      }
    }

    // Current word is full/solved -> jump cleanly to first empty blank of next unfinished word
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
    this.justHintedKey = null;
    this.justWrongKeys.clear();
    this.justCompletedCellDelays.clear();

    if (cell.prefilled || this.isCellLocked(key)) {
      const solvedWord = cell.wordIds
        .map((wid) => this.puzzle.words.find((w) => w.id === wid)!)
        .find((w) => w && this.completedWordIds.has(w.id));
      const unsolvedWord = cell.wordIds
        .map((wid) => this.puzzle.words.find((w) => w.id === wid)!)
        .find((w) => w && !this.completedWordIds.has(w.id));
      if (solvedWord && (!unsolvedWord || this.isCellInCompletedWord(key))) {
        this.inspectedSolvedWordId = solvedWord.id;
        sound.playSelect();
        this.renderClueCard();
        if (!unsolvedWord) return;
      }
      if (unsolvedWord) {
        const nextBlank = this.getWordCellKeys(unsolvedWord).find(
          (k) => !this.puzzle.cells[k].prefilled && !this.placements[k]
        );
        if (nextBlank) {
          this.selectedKey = nextBlank;
          this.activeDir = unsolvedWord.dir;
          if (!solvedWord) this.inspectedSolvedWordId = null;
          sound.playSelect();
          this.renderAll();
        }
      }
      return;
    }

    this.inspectedSolvedWordId = null;

    // Clicking a filled wrong cell clears it back to candidate tray & selects it
    const placedTid = this.placements[key];
    if (placedTid) {
      const placedChar = this.getPlacedChar(key);
      if (placedChar !== cell.solution) {
        delete this.placements[key];
        this.selectedKey = key;
        sound.playClear();
        this.saveCurrentPlacements();
        this.renderAll();
        return;
      }
      if (this.selectedKey === key) {
        delete this.placements[key];
        sound.playClear();
        this.saveCurrentPlacements();
        this.renderAll();
        return;
      }
    }

    if (this.selectedKey === key && cell.wordIds.length > 1) {
      this.activeDir = this.activeDir === 'H' ? 'V' : 'H';
      sound.playSelect();
      this.renderAll();
      return;
    }

    this.selectedKey = key;
    if (cell.wordIds.length === 1) {
      const w = this.puzzle.words.find((item) => item.id === cell.wordIds[0]);
      if (w) this.activeDir = w.dir;
    }
    sound.playSelect();
    this.renderAll();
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

    if (this.placements[targetKey]) {
      if (this.getPlacedChar(targetKey) === this.puzzle.cells[targetKey].solution) {
        const open = this.puzzle.blankKeys.find((k) => !this.placements[k]);
        if (!open) return;
        targetKey = open;
        this.selectedKey = targetKey;
      }
    }

    const activeWordBefore = this.getActiveWord();
    this.placements[targetKey] = tileId;
    this.finalizePlacementAt(targetKey, activeWordBefore);
  }

  private recordShimmerDelays(newlyCompleted: PlacedWord[]): void {
    for (const w of newlyCompleted) {
      const keys = this.getWordCellKeys(w);
      keys.forEach((k, idx) => {
        const delay = idx * 55;
        const prev = this.justCompletedCellDelays.get(k);
        if (prev === undefined || delay < prev) {
          this.justCompletedCellDelays.set(k, delay);
        }
      });
    }
  }

  private finalizePlacementAt(targetKey: string, activeWordBefore: PlacedWord | null): void {
    this.justPlacedKey = null;
    this.justHintedKey = null;
    this.justWrongKeys.clear();
    this.justCompletedCellDelays.clear();

    this.placementHistory = this.placementHistory.filter((k) => k !== targetKey);
    this.placementHistory.push(targetKey);

    const placedChar = this.getPlacedChar(targetKey);
    const isCorrect = placedChar === this.puzzle.cells[targetKey].solution;

    const newlyCompleted = this.checkNewWordCompletions();

    if (newlyCompleted.length > 0) {
      this.inspectedSolvedWordId = newlyCompleted[0].id;
      this.recordShimmerDelays(newlyCompleted);
      if (this.isPuzzleComplete()) {
        this.onLevelCompleted();
      } else {
        const maxLen = Math.max(...newlyCompleted.map((w) => w.length));
        sound.playWordComplete(maxLen);
      }
    } else if (isCorrect) {
      this.justPlacedKey = targetKey;
      sound.playPlace(this.placeStepCount++);
    } else {
      this.justWrongKeys.add(targetKey);
      // If any word touching this cell is now completely filled with mistakes, gently nudge all its wrong cells
      const cell = this.puzzle.cells[targetKey];
      for (const wid of cell.wordIds) {
        const w = this.puzzle.words.find((item) => item.id === wid);
        if (w && this.isWordFilled(w) && !this.isWordSolved(w)) {
          for (const k of this.getWordCellKeys(w)) {
            if (!this.puzzle.cells[k].prefilled && this.getPlacedChar(k) !== this.puzzle.cells[k].solution) {
              this.justWrongKeys.add(k);
            }
          }
        }
      }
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
    const rankBefore = getRankInfo(getTotalClearedCount(this.save));

    let firstClear = false;
    let coinsEarned = 0;
    let dailyHints = 0;

    if (this.isDailyMode) {
      if (!this.save.daily.completedDates.includes(this.dailyDateKey)) {
        firstClear = true;
        this.save.daily.completedDates.push(this.dailyDateKey);
        this.save.daily.completedDates.sort();
        this.save.daily.streak = computeDailyStreak(this.save.daily.completedDates, this.dailyDateKey);
        coinsEarned = COINS_PER_DAILY;
        dailyHints = DAILY_BONUS_HINTS;
        this.save.coins += coinsEarned;
        this.save.hints += dailyHints;
      }
    } else {
      const progress = getPackProgress(this.save, this.puzzle.packId);
      if (!progress.completedLevels.includes(this.puzzle.level)) {
        firstClear = true;
        progress.completedLevels.push(this.puzzle.level);
        coinsEarned = COINS_PER_LEVEL;
        this.save.coins += coinsEarned;
      }
      if (this.puzzle.level >= progress.unlockedLevel) {
        progress.unlockedLevel = this.puzzle.level + 1;
      }
    }

    const coinConvertedHints = convertCoinsToHints(this.save);
    const rankAfter = getRankInfo(getTotalClearedCount(this.save));
    const promoted = rankAfter.current.index > rankBefore.current.index;
    const rankBonusHints = promoted
      ? (rankAfter.current.index - rankBefore.current.index) * RANK_UP_BONUS_HINTS
      : 0;
    if (rankBonusHints > 0) {
      this.save.hints += rankBonusHints;
    }

    this.lastCompletion = {
      isDaily: this.isDailyMode,
      dateKey: this.dailyDateKey,
      firstClear,
      coinsEarned,
      coinConvertedHints,
      dailyHints,
      promotedFrom: promoted ? rankBefore.current.name : null,
      promotedTo: promoted ? rankAfter.current.name : null,
      rankBonusHints,
      streak: this.save.daily.streak,
    };

    persistSaveData(this.save);

    if (promoted) {
      sound.playRankUp();
    } else {
      sound.playLevelComplete();
    }

    if (this.winModalTimer !== null) window.clearTimeout(this.winModalTimer);
    this.winModalTimer = window.setTimeout(() => {
      this.openWinModal();
    }, 560);
  }

  private acquireTileForChar(char: string, excludeKey: string): string | null {
    const usedBy = new Map<string, string>();
    for (const [k, tid] of Object.entries(this.placements)) {
      usedBy.set(tid, k);
    }

    for (const tile of this.puzzle.candidates) {
      if (tile.char === char && !usedBy.has(tile.tileId)) {
        return tile.tileId;
      }
    }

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

  private describeHintShortage(need: number): string {
    if (this.save.hints < PASSIVE_REFILL_CAP) {
      const remSec = Math.max(
        5,
        Math.ceil((PASSIVE_REFILL_MS - (Date.now() - this.lastRefillAnchor)) / 1000)
      );
      return `提示锦囊不足（需 ${need} 枚）· 约 ${remSec} 秒后自动补给或通关赚取`;
    }
    return `提示锦囊不足（需 ${need} 枚），通关或完成每日一卷可获赠`;
  }

  private useHintChar(): void {
    if (this.isPuzzleComplete()) return;
    if (this.save.hints < HINT_CHAR_COST) {
      this.showToast(this.describeHintShortage(HINT_CHAR_COST));
      return;
    }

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

    if (this.placements[targetKey]) {
      delete this.placements[targetKey];
    }

    const tid = this.acquireTileForChar(solution, targetKey);
    if (!tid) return;

    this.save.hints -= HINT_CHAR_COST;
    if (this.save.hints < PASSIVE_REFILL_CAP) {
      this.lastRefillAnchor = Date.now();
    }

    this.placements[targetKey] = tid;
    this.placementHistory = this.placementHistory.filter((k) => k !== targetKey);
    this.placementHistory.push(targetKey);
    this.justPlacedKey = targetKey;
    this.justHintedKey = targetKey;
    this.justWrongKeys.clear();
    this.justCompletedCellDelays.clear();

    const newly = this.checkNewWordCompletions();
    if (newly.length > 0) {
      this.inspectedSolvedWordId = newly[0].id;
      this.recordShimmerDelays(newly);
      if (this.isPuzzleComplete()) {
        this.onLevelCompleted();
      } else {
        const maxLen = Math.max(...newly.map((w) => w.length));
        sound.playWordComplete(maxLen);
      }
    } else {
      sound.playPlace(this.placeStepCount++);
    }

    this.advanceSelection(targetKey, activeWordBefore);
    this.saveCurrentPlacements();
    this.renderAll();
    this.showToast(`已填入提示字「${solution}」（余 ${this.save.hints} 锦囊）`);
  }

  private useRevealWord(): void {
    if (this.isPuzzleComplete()) return;
    if (this.save.hints < REVEAL_WORD_COST) {
      this.showToast(this.describeHintShortage(REVEAL_WORD_COST));
      return;
    }

    let word = this.getActiveWord();
    if (!word || this.completedWordIds.has(word.id)) {
      word = this.puzzle.words.find((w) => !this.completedWordIds.has(w.id)) ?? null;
    }
    if (!word) return;

    this.save.hints -= REVEAL_WORD_COST;
    if (this.save.hints < PASSIVE_REFILL_CAP) {
      this.lastRefillAnchor = Date.now();
    }

    const keys = this.getWordCellKeys(word);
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
    this.justHintedKey = null;
    this.justWrongKeys.clear();
    this.justCompletedCellDelays.clear();

    const newly = this.checkNewWordCompletions();
    if (newly.length > 0) {
      this.inspectedSolvedWordId = newly[0].id;
    }
    this.recordShimmerDelays(newly);

    if (this.isPuzzleComplete()) {
      this.onLevelCompleted();
    } else {
      sound.playWordComplete(word.length);
    }

    this.advanceSelection(keys[keys.length - 1], word);
    this.saveCurrentPlacements();
    this.renderAll();
    this.showToast(`已揭示「${word.entry.text}」（余 ${this.save.hints} 锦囊）`);
  }

  private useClearWrong(): void {
    let cleared = 0;
    let firstCleared: string | null = null;
    for (const k of this.puzzle.blankKeys) {
      if (this.placements[k] && !this.isCellLocked(k)) {
        if (this.getPlacedChar(k) !== this.puzzle.cells[k].solution) {
          delete this.placements[k];
          this.placementHistory = this.placementHistory.filter((item) => item !== k);
          if (!firstCleared) firstCleared = k;
          cleared++;
        }
      }
    }

    if (cleared > 0) {
      if (firstCleared) this.selectedKey = firstCleared;
      this.justWrongKeys.clear();
      this.inspectedSolvedWordId = null;
      sound.playClear();
      this.saveCurrentPlacements();
      this.renderAll();
      this.showToast(`已退回 ${cleared} 个错字`);
      return;
    }

    // No wrong tiles -> undo the most recently placed unlocked tile
    for (let i = this.placementHistory.length - 1; i >= 0; i--) {
      const k = this.placementHistory[i];
      if (this.placements[k] && !this.isCellLocked(k)) {
        delete this.placements[k];
        this.placementHistory.splice(i, 1);
        this.selectedKey = k;
        this.inspectedSolvedWordId = null;
        sound.playClear();
        this.saveCurrentPlacements();
        this.renderAll();
        this.showToast('已撤回最近填入的一字');
        return;
      }
    }

    this.showToast('当前盘面没有可撤回的字');
  }

  private openResetModal(): void {
    if (Object.keys(this.placements).length === 0) return;
    this.resetModalBackdrop.classList.add('is-open');
  }

  private closeResetModal(): void {
    this.resetModalBackdrop.classList.remove('is-open');
  }

  private useResetLevel(): void {
    this.placements = {};
    this.placementHistory = [];
    this.inspectedSolvedWordId = null;
    this.completedWordIds.clear();
    this.justPlacedKey = null;
    this.justHintedKey = null;
    this.justWrongKeys.clear();
    this.justCompletedCellDelays.clear();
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
    const summary = this.lastCompletion;
    const isDaily = this.isDailyMode;
    const pack = getWordPack(this.save.activePackId);
    const titleEl = this.winModalBackdrop.querySelector<HTMLElement>('[data-role="win-title"]')!;
    titleEl.textContent = isDaily ? '每日一卷 · 已阅' : '本关圆满';

    const body = this.winModalBackdrop.querySelector<HTMLDivElement>('[data-role="win-body"]')!;
    const wordsHtml = this.puzzle.words
      .map((w) => {
        const catInfo = getCategoryBadgeInfo(w.packId);
        const originRow = w.entry.origin
          ? `<div class="structured-row">
              <span class="row-label-pill is-gold">出处</span>
              <span class="row-text is-origin">${escapeHtml(w.entry.origin)}</span>
            </div>`
          : '';
        return `
          <div class="level-word-item is-solved">
            <div class="level-word-top">
              <span class="level-word-text">${escapeHtml(w.entry.text)}</span>
              <div class="level-word-badges">
                <span class="wordbook-entry-tag is-${catInfo.tone}">${catInfo.label}</span>
                <span class="level-word-meta">${w.dir === 'H' ? '横向' : '纵向'}</span>
              </div>
            </div>
            <div class="structured-rows">
              <div class="structured-row">
                <span class="row-label-pill is-jade">释义</span>
                <span class="row-text">${escapeHtml(w.entry.meaning)}</span>
              </div>
              ${originRow}
            </div>
          </div>
        `;
      })
      .join('');

    const rewardBadges: string[] = [];
    if (summary && summary.coinsEarned > 0) {
      rewardBadges.push(`<span class="win-reward-chip tnum">墨韵币 +${summary.coinsEarned}（${this.save.coins}/${COINS_PER_HINT}）</span>`);
    }
    if (summary && summary.dailyHints > 0) {
      rewardBadges.push(`<span class="win-reward-chip is-gold tnum">每日锦囊 +${summary.dailyHints}</span>`);
    }
    if (summary && summary.coinConvertedHints > 0) {
      rewardBadges.push(`<span class="win-reward-chip is-gold tnum">满币兑换锦囊 +${summary.coinConvertedHints}</span>`);
    }
    if (isDaily) {
      rewardBadges.push(`<span class="win-reward-chip is-seal tnum">已阅 · 连签 ${this.save.daily.streak} 天</span>`);
    }

    const rankUpHtml =
      summary && summary.promotedFrom && summary.promotedTo
        ? `
          <div class="rank-up-banner">
            <div class="rank-up-seal">晋</div>
            <div class="rank-up-text">
              <div class="rank-up-title">文阶晋升 · ${escapeHtml(summary.promotedFrom)} → ${escapeHtml(summary.promotedTo)}</div>
              <div class="rank-up-sub">喜获佳阶，额外获赠提示锦囊 +${summary.rankBonusHints}</div>
            </div>
          </div>
        `
        : '';

    const headingText = isDaily
      ? `每日一卷 · ${formatShortDate(this.dailyDateKey)} 圆满`
      : `${pack.name} · 第 ${this.puzzle.level} 关完成`;
    const subText = isDaily
      ? `今日 ${this.puzzle.words.length} 条佳句已收录入「墨香词簿」`
      : `本关 ${this.puzzle.words.length} 条${pack.unitLabel}已收入「墨香词簿」`;

    body.innerHTML = `
      <div class="win-banner">
        <div class="win-seal">${isDaily ? '阅' : '雅'}</div>
        <h3 class="win-heading">${headingText}</h3>
        <p class="win-sub">${subText}</p>
        ${rewardBadges.length > 0 ? `<div class="win-rewards-row">${rewardBadges.join('')}</div>` : ''}
      </div>
      ${rankUpHtml}
      <div class="win-words-list">${wordsHtml}</div>
    `;

    const nextBtn = this.winModalBackdrop.querySelector<HTMLButtonElement>('[data-action="win-next"]')!;
    nextBtn.textContent = isDaily ? '返回词库关卡 →' : `进入第 ${this.puzzle.level + 1} 关 →`;
    this.winModalBackdrop.classList.add('is-open');
  }

  private closeWinModal(): void {
    this.winModalBackdrop.classList.remove('is-open');
  }

  /* ==================== 渲染方法 ==================== */

  private renderAll(): void {
    this.renderHeader();
    this.renderClueCard();
    this.renderBoard();
    this.renderCandidates();
    this.renderToolsState();
  }

  private renderHeader(): void {
    const rank = getRankInfo(getTotalClearedCount(this.save));
    const rankChip = this.root.querySelector<HTMLElement>('[data-role="rank-chip"]');
    if (rankChip) {
      rankChip.textContent = rank.current.name;
      rankChip.dataset.tone = rank.current.tone;
      rankChip.dataset.tip = rank.next
        ? `当前文阶 · ${rank.current.name}（累计 ${rank.totalCleared} 关）\n再通 ${rank.remainingToNext} 关晋升「${rank.next.name}」并赠锦囊 +1\n点击查看文阶雅录`
        : `最高文阶 · ${rank.current.name}（累计 ${rank.totalCleared} 关）\n点击查看文阶雅录`;
    }

    const lsRankLabel = this.root.querySelector<HTMLElement>('[data-role="ls-rank-label"]');
    if (lsRankLabel) {
      lsRankLabel.textContent = rank.current.name;
    }

    this.root.querySelectorAll<HTMLButtonElement>('[data-pack]').forEach((btn) => {
      const active = !this.isDailyMode && btn.dataset.pack === this.save.activePackId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const todayKey = getTodayDateKey();
    const dailyDone = this.save.daily.completedDates.includes(todayKey);
    const dailyStreak = computeDailyStreak(this.save.daily.completedDates, todayKey);
    const dailyBtn = this.root.querySelector<HTMLButtonElement>('[data-action="open-daily"]');
    const dailyStamp = this.root.querySelector<HTMLElement>('[data-role="daily-stamp"]');
    if (dailyBtn) {
      dailyBtn.classList.toggle('is-active', this.isDailyMode);
      dailyBtn.classList.toggle('is-done', dailyDone);
      dailyBtn.dataset.tip = dailyDone
        ? `每日一卷（${formatShortDate(todayKey)}）已阅 · 连续签到 ${dailyStreak} 天`
        : `每日一卷（${formatShortDate(todayKey)}）：完成即获锦囊+${DAILY_BONUS_HINTS}与墨韵币+${COINS_PER_DAILY}`;
    }
    if (dailyStamp) {
      dailyStamp.hidden = !dailyDone;
    }

    const levelNav = this.root.querySelector<HTMLElement>('[data-role="level-nav"]');
    const dailyNav = this.root.querySelector<HTMLElement>('[data-role="daily-nav"]');
    if (levelNav) levelNav.hidden = this.isDailyMode;
    if (dailyNav) dailyNav.hidden = !this.isDailyMode;

    if (this.isDailyMode) {
      const dailyPill = this.root.querySelector<HTMLElement>('[data-role="daily-pill"]');
      if (dailyPill) {
        dailyPill.textContent = dailyDone
          ? `${formatShortDate(this.dailyDateKey)} · 已阅`
          : `每日一卷 · ${formatShortDate(this.dailyDateKey)}`;
      }
    } else {
      const progress = getPackProgress(this.save, this.puzzle.packId);
      const lvLabel = this.root.querySelector<HTMLElement>('[data-role="level-label"]')!;
      lvLabel.textContent = `第 ${this.puzzle.level} 关`;
      const prevBtn = this.root.querySelector<HTMLButtonElement>('[data-action="prev-level"]')!;
      prevBtn.disabled = this.puzzle.level <= 1;

      const nextBtn = this.root.querySelector<HTMLButtonElement>('[data-action="next-level"]')!;
      const nextWrap = this.root.querySelector<HTMLElement>('[data-role="next-level-wrap"]');
      const nextLocked = this.puzzle.level >= progress.unlockedLevel;
      const nextTip = nextLocked ? '通关当前关卡解锁下一关' : '下一关';
      nextBtn.disabled = nextLocked;
      nextBtn.dataset.tip = nextTip;
      nextBtn.setAttribute('aria-label', nextTip);
      if (nextWrap) {
        nextWrap.dataset.tip = nextTip;
        nextWrap.classList.toggle('is-disabled', nextLocked);
      }
    }

    this.root.querySelectorAll<HTMLButtonElement>('[data-font]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.font === this.save.fontSize);
    });

    const fontCycleLabel = this.root.querySelector<HTMLElement>('[data-role="font-cycle-label"]');
    const fontCycleBtn = this.root.querySelector<HTMLButtonElement>('[data-action="cycle-font"]');
    if (fontCycleLabel) {
      fontCycleLabel.textContent =
        this.save.fontSize === 'normal' ? '标准' : this.save.fontSize === 'large' ? '大字' : '特大';
    }
    if (fontCycleBtn) {
      fontCycleBtn.classList.toggle('is-active', this.save.fontSize !== 'normal');
    }

    const wbCount = this.root.querySelector<HTMLElement>('[data-role="wordbook-count"]')!;
    const wbTotalStr = String(Object.keys(this.save.wordbook).length);
    wbCount.textContent = wbTotalStr;
    const lsWbCount = this.root.querySelector<HTMLElement>('[data-role="ls-wordbook-count"]');
    if (lsWbCount) lsWbCount.textContent = wbTotalStr;

    const muteBtn = this.root.querySelector<HTMLButtonElement>('[data-action="toggle-mute"]')!;
    const muteLabel = this.root.querySelector<HTMLElement>('[data-role="mute-label"]')!;
    const muteIcon = this.root.querySelector<HTMLElement>('[data-role="mute-icon"]');
    muteBtn.classList.toggle('is-muted', this.save.muted);
    muteLabel.textContent = this.save.muted ? '静音' : '音效';
    if (muteIcon) muteIcon.textContent = this.save.muted ? '✕' : '♪';

    // Sync compact landscape status bar
    const lsLevelNav = this.root.querySelector<HTMLElement>('[data-role="ls-level-nav"]');
    const lsDailyNav = this.root.querySelector<HTMLElement>('[data-role="ls-daily-nav"]');
    const lsDailyBtn = this.root.querySelector<HTMLButtonElement>('[data-role="ls-daily-btn"]');
    const lsProgress = this.root.querySelector<HTMLElement>('[data-role="ls-progress-pill"]');
    const lsMuteBtn = this.root.querySelector<HTMLButtonElement>('[data-role="ls-mute-btn"]');
    if (lsLevelNav) lsLevelNav.hidden = this.isDailyMode;
    if (lsDailyNav) lsDailyNav.hidden = !this.isDailyMode;
    if (lsDailyBtn) {
      lsDailyBtn.classList.toggle('is-active', this.isDailyMode);
      lsDailyBtn.classList.toggle('is-done', dailyDone);
      lsDailyBtn.textContent = dailyDone ? '已阅' : '每日';
    }
    if (lsProgress) {
      lsProgress.textContent = `${this.completedWordIds.size}/${this.puzzle.words.length}词`;
    }
    if (lsMuteBtn) {
      lsMuteBtn.textContent = this.save.muted ? '✕' : '♪';
      lsMuteBtn.classList.toggle('is-muted', this.save.muted);
    }
    if (this.isDailyMode) {
      const lsDailyPill = this.root.querySelector<HTMLElement>('[data-role="ls-daily-pill"]');
      if (lsDailyPill) lsDailyPill.textContent = formatShortDate(this.dailyDateKey);
    } else {
      const progress = getPackProgress(this.save, this.puzzle.packId);
      const lsLvLabel = this.root.querySelector<HTMLElement>('[data-role="ls-level-label"]');
      if (lsLvLabel) lsLvLabel.textContent = `第${this.puzzle.level}关`;
      const lsPrev = lsLevelNav?.querySelector<HTMLButtonElement>('[data-action="prev-level"]');
      const lsNext = lsLevelNav?.querySelector<HTMLButtonElement>('[data-action="next-level"]');
      if (lsPrev) lsPrev.disabled = this.puzzle.level <= 1;
      if (lsNext) lsNext.disabled = this.puzzle.level >= progress.unlockedLevel;
    }

    this.renderFullscreenState();
  }

  private renderFullscreenState(): void {
    const supported = isFullscreenSupported();
    const active = isFullscreenActive();
    const label = active ? '退出全屏' : '全屏';
    const iconSvg = active ? FULLSCREEN_EXIT_SVG : FULLSCREEN_ENTER_SVG;

    const fsBtn = this.root.querySelector<HTMLButtonElement>('[data-role="fullscreen-btn"]');
    if (fsBtn) {
      fsBtn.hidden = !supported;
      if (supported) {
        fsBtn.classList.toggle('is-active', active);
        fsBtn.setAttribute('aria-pressed', String(active));
        fsBtn.setAttribute('aria-label', label);
        fsBtn.dataset.tip = active ? '退出全屏模式' : '进入全屏沉浸填词';
        const iconEl = fsBtn.querySelector<HTMLElement>('[data-role="fs-icon"]');
        const labelEl = fsBtn.querySelector<HTMLElement>('[data-role="fs-label"]');
        if (iconEl) iconEl.innerHTML = iconSvg;
        if (labelEl) labelEl.textContent = label;
      }
    }

    const lsFsBtn = this.root.querySelector<HTMLButtonElement>('[data-role="ls-fullscreen-btn"]');
    if (lsFsBtn) {
      lsFsBtn.hidden = !supported;
      if (supported) {
        lsFsBtn.classList.toggle('is-active', active);
        lsFsBtn.setAttribute('aria-pressed', String(active));
        lsFsBtn.setAttribute('aria-label', label);
        lsFsBtn.innerHTML = iconSvg;
      }
    }
  }

  private renderClueCard(): void {
    const card = this.root.querySelector<HTMLElement>('[data-role="clue-card"]');
    if (!card || !this.puzzle) return;

    const solvedCount = this.completedWordIds.size;
    const totalWords = this.puzzle.words.length;

    const inspectedWord = this.inspectedSolvedWordId
      ? this.puzzle.words.find((w) => w.id === this.inspectedSolvedWordId && this.completedWordIds.has(w.id))
      : null;

    if (inspectedWord) {
      const cat = getCategoryBadgeInfo(inspectedWord.packId);
      const originRow = inspectedWord.entry.origin
        ? `<div class="structured-row is-compact">
            <span class="row-label-pill is-gold">出处</span>
            <span class="row-text is-origin">${escapeHtml(inspectedWord.entry.origin)}</span>
          </div>`
        : inspectedWord.entry.tag
          ? `<div class="structured-row is-compact">
              <span class="row-label-pill is-gold">主题</span>
              <span class="row-text">${escapeHtml(inspectedWord.entry.tag)}</span>
            </div>`
          : '';
      card.classList.add('is-solved-view');
      card.innerHTML = `
        <div class="clue-head">
          <div class="clue-title-wrap">
            <span class="clue-word-title">${escapeHtml(inspectedWord.entry.text)}</span>
            <span class="wordbook-entry-tag is-${cat.tone}">${cat.label}</span>
          </div>
          <span class="clue-progress-pill tnum">${solvedCount}/${totalWords} 词</span>
        </div>
        <div class="structured-rows is-compact">
          <div class="structured-row is-compact">
            <span class="row-label-pill is-jade">释义</span>
            <span class="row-text">${escapeHtml(inspectedWord.entry.meaning)}</span>
          </div>
          ${originRow}
        </div>
      `;
      return;
    }

    card.classList.remove('is-solved-view');
    const activeWord = this.getActiveWord();
    if (!activeWord) {
      card.innerHTML = `
        <div class="clue-head">
          <div class="clue-title-wrap">
            <span class="row-label-pill is-jade">通关</span>
            <span class="clue-summary-text">本关全部词条已圆满完成</span>
          </div>
          <span class="clue-progress-pill tnum">${solvedCount}/${totalWords} 词</span>
        </div>
      `;
      return;
    }

    const cat = getCategoryBadgeInfo(activeWord.packId);
    const keys = this.getWordCellKeys(activeWord);
    let filledCount = 0;
    const slotChips = keys
      .map((k) => {
        const ch = this.getPlacedChar(k);
        const cell = this.puzzle.cells[k];
        if (ch) filledCount++;
        const isSel = k === this.selectedKey;
        const isWrong = !cell.prefilled && ch !== null && ch !== cell.solution;
        const cls = [
          'clue-slot',
          cell.prefilled ? 'is-fixed' : ch ? (isWrong ? 'is-wrong' : 'is-filled') : 'is-empty',
          isSel ? 'is-selected' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return `<span class="${cls}">${ch ? escapeHtml(ch) : '·'}</span>`;
      })
      .join('');

    const dirText = activeWord.dir === 'H' ? '横向' : '纵向';
    const doneAll = this.isPuzzleComplete();

    card.innerHTML = `
      <div class="clue-head">
        <div class="clue-title-wrap">
          <span class="row-label-pill is-seal">${dirText} · <span class="tnum">${activeWord.length}</span>字</span>
          <span class="wordbook-entry-tag is-${cat.tone}">${cat.label}</span>
          ${activeWord.entry.tag ? `<span class="wordbook-theme-pill">${escapeHtml(activeWord.entry.tag)}</span>` : ''}
        </div>
        <div class="clue-head-right">
          <button type="button" class="clue-reveal-mini" data-action="reveal-word" ${doneAll ? 'disabled' : ''} data-tip="消耗 2 枚提示锦囊揭示本词">整词</button>
          <span class="clue-progress-pill tnum">${solvedCount}/${totalWords}</span>
        </div>
      </div>
      <div class="clue-pattern-row">
        <div class="clue-slots" aria-label="当前词条填空进度">${slotChips}</div>
        <span class="clue-fill-stat tnum">已填 ${filledCount}/${activeWord.length}</span>
      </div>
    `;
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
            if (!inCompleted) classes.push('is-filled-correct', 'is-draggable-cell');
          } else {
            isWrong = true;
            classes.push('is-filled-wrong', 'is-draggable-cell');
          }
        }

        if (isSelected) classes.push('is-selected');
        if (this.justPlacedKey === key) classes.push('is-just-placed');
        if (this.justHintedKey === key) classes.push('is-just-hinted');
        if (this.justWrongKeys.has(key)) classes.push('is-just-wrong');

        let styleAttr = '';
        if (this.justCompletedCellDelays.has(key)) {
          classes.push('is-just-completed');
          const delay = this.justCompletedCellDelays.get(key) ?? 0;
          styleAttr = ` style="--shimmer-delay:${delay}ms"`;
        }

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
          `<button type="button" class="${classes.join(' ')}" data-cell-key="${key}"${styleAttr} aria-label="${ariaLabel}">${placedChar ? escapeHtml(placedChar) : ''}${dirBadge}${wrongDot}</button>`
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
        ? 5
        : 7;

    const maxByW = Math.floor((availW - gap * (this.puzzle.cols - 1)) / this.puzzle.cols);
    const maxByH = Math.floor((availH - gap * (this.puzzle.rows - 1)) / this.puzzle.rows);

    const scaleCap = isCompactViewport
      ? this.save.fontSize === 'xlarge'
        ? 78
        : this.save.fontSize === 'large'
          ? 72
          : 64
      : this.save.fontSize === 'xlarge'
        ? 94
        : this.save.fontSize === 'large'
          ? 86
          : 76;

    const cellSize = Math.max(24, Math.min(scaleCap, maxByW, maxByH));

    gridEl.style.setProperty('--cell-size', `${cellSize}px`);
    gridEl.style.setProperty('--cell-gap', `${gap}px`);
  }

  private renderCandidates(): void {
    const gridEl = this.root.querySelector<HTMLDivElement>('[data-role="candidate-grid"]')!;
    const usedIds = new Set(Object.values(this.placements));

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
    const hasEditablePlaced = this.puzzle.blankKeys.some(
      (k) => Boolean(this.placements[k]) && !this.isCellLocked(k)
    );
    const hasAnyPlaced = Object.keys(this.placements).length > 0;

    const hintBtn = this.root.querySelector<HTMLButtonElement>('[data-action="hint-char"]')!;
    const revealBtn = this.root.querySelector<HTMLButtonElement>('[data-action="reveal-word"]')!;
    const clearBtn = this.root.querySelector<HTMLButtonElement>('[data-action="clear-wrong"]')!;
    const resetBtn = this.root.querySelector<HTMLButtonElement>('[data-action="reset-level"]')!;
    const lsResetBtn = this.root.querySelector<HTMLButtonElement>('[data-role="ls-reset-btn"]');
    const hintCountEl = this.root.querySelector<HTMLElement>('[data-role="hint-count"]');

    if (hintCountEl) {
      hintCountEl.textContent = String(this.save.hints);
      hintCountEl.classList.toggle('is-empty', this.save.hints === 0);
    }

    hintBtn.disabled = done;
    revealBtn.disabled = done;
    clearBtn.disabled = !hasWrong && !hasEditablePlaced;
    resetBtn.disabled = !hasAnyPlaced;
    if (lsResetBtn) lsResetBtn.disabled = !hasAnyPlaced;

    hintBtn.dataset.tip = `消耗 ${HINT_CHAR_COST} 枚提示锦囊填入焦点格\n余 ${this.save.hints} 枚 · 墨韵币 ${this.save.coins}/${COINS_PER_HINT}`;
    revealBtn.dataset.tip = `消耗 ${REVEAL_WORD_COST} 枚提示锦囊揭示当前整词\n余 ${this.save.hints} 枚提示锦囊`;
  }
}

function getCategoryBadgeInfo(packId: string): { label: string; tone: 'jade' | 'seal' | 'gold' } {
  if (packId === 'poetry') return { label: '诗词名句', tone: 'seal' };
  if (packId === 'proverbs') return { label: '圣贤格言', tone: 'gold' };
  return { label: '经典成语', tone: 'jade' };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
