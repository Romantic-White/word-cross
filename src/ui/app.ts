import type {
  ClueMode,
  Direction,
  FontSizeMode,
  GameMode,
  GeneratedPuzzle,
  LevelRating,
  PlacedWord,
  SaveData,
  ThemeId,
} from '../types.ts';
import { getPackMeta, getWordPack, getWordPacks } from '../data/registry.ts';
import { buildScrollPack, getThemedScroll, type ThemedScrollDef } from '../data/scrolls.ts';
import { getStudyItem } from '../data/studyItems.ts';
import { getThemeDef, isThemeFreeUnlocked, THEMES } from '../data/themes.ts';
import {
  getNewlyUnlockableAchievements,
  getUnclaimedAchievementCount,
} from '../data/achievements.ts';
import { generateDailyPuzzle, generatePuzzle, generateRushPuzzle } from '../sim/generator.ts';
import {
  buildMaskedMeaning,
  COINS_PER_DAILY,
  COINS_PER_HINT,
  COINS_PER_LEVEL,
  COINS_PER_MILESTONE_BONUS,
  COINS_PER_SCROLL_CHAPTER,
  computeDailyStreak,
  computeLevelRating,
  convertCoinsToHints,
  DAILY_BONUS_HINTS,
  formatShortDate,
  getComboTitle,
  getRankInfo,
  getTodayDateKey,
  getTotalClearedCount,
  HINT_CHAR_COST,
  isMilestoneLevel,
  PASSIVE_REFILL_CAP,
  PASSIVE_REFILL_MS,
  pickBetterRating,
  RANK_UP_BONUS_HINTS,
  RATING_META,
  REVEAL_WORD_COST,
  RUSH_INITIAL_SECONDS,
  RUSH_LEVEL_BONUS_SECONDS,
  RUSH_MISTAKE_PENALTY_SECONDS,
  RUSH_WORD_BONUS_SECONDS,
} from '../sim/progression.ts';
import { cellKey } from '../sim/validator.ts';
import {
  getPackProgress,
  loadSaveData,
  persistSaveData,
  recordMasteredWord,
  recordScrollChapterComplete,
  toggleFavoriteWord,
  unlockStudyItemInSave,
} from '../storage/save.ts';
import { sound } from '../audio/sound.ts';
import { CORNER_ORNAMENT_SVG, ICONS, INK_SCROLL_BG_SVG } from './icons.ts';
import { InkEffectsLayer } from './inkCanvas.ts';
import { WordbookModal } from './wordbook.ts';
import { SaveManagerModal } from './saveModal.ts';
import { RankModal } from './rankModal.ts';
import { LevelPickerModal } from './levelPickerModal.ts';
import { ScrollsModal, type ScrollsTab } from './scrollsModal.ts';
import { StudyModal, type StudyTab } from './studyModal.ts';
import {
  FULLSCREEN_ENTER_SVG,
  FULLSCREEN_EXIT_SVG,
  isFullscreenActive,
  isFullscreenSupported,
  subscribeFullscreenChange,
  toggleFullscreen,
} from './fullscreen.ts';

export const APP_VERSION = 'v0.1.3';
const DRAG_THRESHOLD_PX = 8;
const CN_CHAPTER_NUMS = ['', '壹', '贰', '叁', '肆', '伍'];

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
  mode: GameMode;
  dateKey: string;
  scroll: ThemedScrollDef | null;
  scrollChapter: number;
  scrollJustFinished: boolean;
  rewardStudyItemName: string | null;
  firstClear: boolean;
  isMilestone: boolean;
  rating: LevelRating;
  mistakes: number;
  hintsUsed: number;
  elapsedSec: number;
  coinsEarned: number;
  coinConvertedHints: number;
  bonusHints: number;
  promotedFrom: string | null;
  promotedTo: string | null;
  rankBonusHints: number;
  streak: number;
  newAchievementsCount: number;
}

interface RushSession {
  seed: number;
  round: number;
  score: number;
  boardsCleared: number;
  wordsCleared: number;
  timeLeft: number;
  bestComboInRun: number;
  active: boolean;
}

export class WordCrossApp {
  private root: HTMLElement;
  private save: SaveData;
  private puzzle!: GeneratedPuzzle;
  private mode: GameMode = 'pack';
  private dailyDateKey = getTodayDateKey();
  private activeScrollId: string | null = null;
  private activeScrollChapter = 1;
  private rush: RushSession | null = null;
  private rushTickTimer: number | null = null;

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

  /** Per-level feel & evaluation telemetry */
  private levelStartedAt = Date.now();
  private levelMistakes = 0;
  private levelHintsUsed = 0;
  private currentCombo = 0;
  private peekClueWordId: string | null = null;
  private lastComboBanner: { title: string; combo: number } | null = null;
  private comboBannerTimer: number | null = null;

  private inkLayer: InkEffectsLayer;
  private wordbookModal!: WordbookModal;
  private saveModal!: SaveManagerModal;
  private rankModal!: RankModal;
  private levelPickerModal!: LevelPickerModal;
  private scrollsModal!: ScrollsModal;
  private studyModal!: StudyModal;

  private winModalBackdrop!: HTMLDivElement;
  private resetModalBackdrop!: HTMLDivElement;
  private rushResultBackdrop!: HTMLDivElement;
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
  private cleanupFns: Array<() => void> = [];

  constructor(root: HTMLElement) {
    this.root = root;
    this.save = loadSaveData();
    this.inkLayer = new InkEffectsLayer();

    sound.setMuted(this.save.muted);
    sound.setAmbient(this.save.ambientMusic);
    this.inkLayer.setReducedMotion(this.save.reducedMotion);
    this.applyFontScale(this.save.fontSize);
    this.applyTheme(this.save.theme);

    this.buildShell();
    this.loadCurrentLevel();
    this.bindGlobalEvents();
    this.startPassiveSupplyTicker();
  }

  destroy(): void {
    if (this.refillTimer !== null) window.clearInterval(this.refillTimer);
    if (this.rushTickTimer !== null) window.clearInterval(this.rushTickTimer);
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    if (this.winModalTimer !== null) window.clearTimeout(this.winModalTimer);
    if (this.comboBannerTimer !== null) window.clearTimeout(this.comboBannerTimer);
    for (const fn of this.cleanupFns) fn();
    this.cleanupFns = [];
    this.inkLayer.destroy();
  }

  private buildShell(): void {
    const packs = getWordPacks();
    const packTabsHtml = packs
      .map(
        (p) =>
          `<button type="button" class="pack-tab" data-pack="${p.id}" role="tab" data-tip="${escapeHtml(p.name)}（${p.entries.length.toLocaleString()} 条）"><span class="pack-label-short">${escapeHtml(p.shortName)}</span></button>`
      )
      .join('');

    const landscapePackTabsHtml = packs
      .map(
        (p) =>
          `<button type="button" class="ls-pack-tab" data-pack="${p.id}" role="tab">${escapeHtml(p.shortName)}</button>`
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
                <span class="brand-ver tnum">${APP_VERSION}</span>
                <button type="button" class="rank-seal-chip" data-action="open-rank" data-role="rank-chip" data-tone="ink" data-tip="文阶雅录：点击查看晋升进度">白衣</button>
              </div>
            </div>
            <nav class="pack-tabs" role="tablist" aria-label="选择题材词库">
              ${packTabsHtml}
            </nav>
          </div>

          <div class="controls-group">
            <div class="level-nav" data-role="level-nav" aria-label="关卡切换">
              <button type="button" class="level-step-btn" data-action="prev-level" data-tip="上一关" aria-label="上一关">${ICONS.chevronLeft}</button>
              <button type="button" class="level-pill tnum" data-action="open-level-picker" data-role="level-label" data-tip="展开选关画卷，自由切换已解锁关卡">
                <span data-role="level-label-text">第 1 关</span>
                <span class="level-pill-caret" aria-hidden="true">${ICONS.grid}</span>
              </button>
              <span class="level-step-wrap" data-role="next-level-wrap" data-tip="通关当前关卡解锁下一关">
                <button type="button" class="level-step-btn" data-action="next-level" data-tip="通关当前关卡解锁下一关" aria-label="下一关">${ICONS.chevronRight}</button>
              </span>
            </div>

            <div class="mode-nav" data-role="mode-nav" hidden>
              <span class="mode-pill tnum" data-role="mode-pill">每日一卷</span>
              <button type="button" class="mode-back-btn" data-action="exit-special-mode" data-tip="返回常规词库关卡">归案</button>
            </div>

            <div class="header-tools-group">
              <button type="button" class="header-action-btn is-scrolls-btn" data-action="open-scrolls" data-role="scrolls-btn" aria-label="雅集游历" data-tip="雅集游历：十八卷主题雅卷、每日月历签录与飞花雅试">
                <span class="btn-svg-icon">${ICONS.scroll}</span>
                <span class="btn-label-full">游历</span>
                <span class="header-dot" data-role="daily-dot" hidden></span>
              </button>

              <button type="button" class="header-action-btn wordbook-btn" data-action="open-wordbook" aria-label="墨香词簿" data-tip="墨香词簿：鉴赏已收录词句与心头好">
                <span class="btn-svg-icon">${ICONS.book}</span>
                <span class="btn-label-full">词簿</span>
                <span class="wordbook-count tnum" data-role="wordbook-count">0</span>
              </button>

              <button type="button" class="header-action-btn is-study-btn" data-action="open-study" data-role="study-btn" aria-label="兰亭书斋" data-tip="兰亭书斋：四时雅境、文房陈设、墨林印谱与字号设置">
                <span class="btn-svg-icon">${ICONS.study}</span>
                <span class="btn-label-full">书斋</span>
                <span class="header-badge-dot tnum" data-role="study-badge" hidden>0</span>
              </button>

              <button type="button" class="header-action-btn save-btn" data-action="open-save" aria-label="墨匣存卷" data-tip="墨匣存卷：进度口令与文件备份恢复">
                <span class="btn-svg-icon">${ICONS.save}</span>
                <span class="btn-label-desktop">存卷</span>
              </button>

              <button type="button" class="header-action-btn mute-btn" data-action="toggle-mute" data-tip="开启或关闭古筝音效" aria-label="切换音效">
                <span class="btn-svg-icon" data-role="mute-icon">${ICONS.soundOn}</span>
                <span class="btn-label-desktop" data-role="mute-label">琴音</span>
              </button>

              <button type="button" class="header-action-btn fullscreen-btn" data-action="toggle-fullscreen" data-role="fullscreen-btn" aria-pressed="false" data-tip="进入全屏沉浸填词" aria-label="全屏" hidden>
                <span class="fs-icon" data-role="fs-icon" aria-hidden="true"></span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main class="workspace">
        <section class="stage-column" aria-label="交叉填词宣纸手卷">
          <div class="landscape-status-bar" data-role="landscape-status-bar" aria-label="横屏快捷状态栏">
            <div class="ls-left-group">
              <span class="ls-seal" aria-hidden="true">墨</span>
              <div class="ls-pack-tabs" role="tablist" aria-label="横屏词库切换">
                ${landscapePackTabsHtml}
              </div>
            </div>
            <div class="ls-right-group">
              <div class="ls-level-nav" data-role="ls-level-nav">
                <button type="button" class="ls-step-btn" data-action="prev-level" aria-label="上一关">${ICONS.chevronLeft}</button>
                <button type="button" class="ls-level-pill tnum" data-action="open-level-picker" data-role="ls-level-label">第1关</button>
                <button type="button" class="ls-step-btn" data-action="next-level" aria-label="下一关">${ICONS.chevronRight}</button>
              </div>
              <div class="ls-daily-nav" data-role="ls-mode-nav" hidden>
                <span class="ls-daily-pill tnum" data-role="ls-mode-pill">游历</span>
                <button type="button" class="ls-mini-btn" data-action="exit-special-mode">归案</button>
              </div>
              <span class="ls-progress-pill tnum" data-role="ls-progress-pill">0/0</span>
              <button type="button" class="ls-mini-btn" data-action="open-scrolls" data-role="ls-scrolls-btn">游历</button>
              <button type="button" class="ls-mini-btn" data-action="open-study" data-role="ls-study-btn">书斋</button>
              <button type="button" class="ls-mini-btn" data-action="reset-level" data-role="ls-reset-btn" aria-label="重置本关">重摹</button>
              <button type="button" class="ls-mini-btn" data-action="toggle-mute" data-role="ls-mute-btn" aria-label="音效">${ICONS.soundOn}</button>
              <button type="button" class="ls-mini-btn ls-fs-btn" data-action="toggle-fullscreen" data-role="ls-fullscreen-btn" aria-pressed="false" aria-label="全屏" hidden></button>
            </div>
          </div>

          <div class="board-frame" data-role="board-frame">
            <div class="board-ink-backdrop" aria-hidden="true">${INK_SCROLL_BG_SVG}</div>
            <span class="scroll-corner is-tl" aria-hidden="true">${CORNER_ORNAMENT_SVG}</span>
            <span class="scroll-corner is-tr" aria-hidden="true">${CORNER_ORNAMENT_SVG}</span>
            <span class="scroll-corner is-bl" aria-hidden="true">${CORNER_ORNAMENT_SVG}</span>
            <span class="scroll-corner is-br" aria-hidden="true">${CORNER_ORNAMENT_SVG}</span>

            <div class="board-scroll-header" data-role="board-scroll-header">
              <div class="scroll-title-block">
                <span class="scroll-pack-seal" data-role="board-pack-seal">成</span>
                <span class="scroll-stage-title" data-role="board-stage-title">经典成语 · 第 1 关</span>
                <span class="scroll-milestone-tag" data-role="board-milestone-tag" hidden>鸿篇大卷</span>
              </div>
              <div class="scroll-meta-block">
                <span class="combo-ribbon" data-role="combo-ribbon" hidden></span>
                <div class="rush-hud" data-role="rush-hud" hidden>
                  <span class="rush-timer tnum" data-role="rush-timer">${ICONS.clock} 01:30</span>
                  <span class="rush-score tnum" data-role="rush-score">${ICONS.flame} 0</span>
                  <button type="button" class="rush-finish-btn" data-action="finish-rush">结算</button>
                </div>
                <span class="scroll-word-counter tnum" data-role="board-word-counter">0 / 3 词</span>
              </div>
            </div>

            <div class="crossword-grid" data-role="board-grid"></div>
          </div>
        </section>

        <aside class="panel-column" aria-label="词条谜面、活字盘与助学工具">
          <div class="desk-ledger-bar" data-role="desk-ledger-bar">
            <button type="button" class="desk-artifacts-brief" data-action="open-study-artifacts" data-role="desk-artifacts-brief" data-tip="兰亭书斋案头雅器：点击调整陈设">
              <span class="desk-brief-icon">${ICONS.study}</span>
              <span data-role="desk-artifacts-text">端溪古砚</span>
            </button>
            <div class="desk-economy-brief">
              <button type="button" class="desk-metric-chip" data-action="open-study-studio" data-role="desk-coins-chip" data-tip="墨韵币：满 30 自动兑换 1 枚提示锦囊，亦可在兰亭书斋雅兑雅境与文房雅器">
                <span class="metric-dot is-gold" aria-hidden="true"></span>
                <span class="tnum" data-role="desk-coins-text">0 币</span>
              </button>
              <button type="button" class="desk-metric-chip" data-action="open-rank" data-role="desk-hints-chip" data-tip="提示锦囊余额（含通关与每日签录获赠）">
                <span class="metric-dot is-seal" aria-hidden="true"></span>
                <span class="tnum" data-role="desk-hints-text">5 锦囊</span>
              </button>
            </div>
          </div>

          <section class="panel-card clue-card" data-role="clue-card" aria-live="polite"></section>

          <section class="panel-card candidate-card">
            <div class="candidate-grid" data-role="candidate-grid"></div>
          </section>

          <section class="panel-card tools-card">
            <div class="tools-grid">
              <button type="button" class="tool-btn is-primary" data-action="hint-char" data-tip="消耗 1 枚提示锦囊，精准填入当前焦点格（快捷键 H）">
                <span class="tool-icon" aria-hidden="true">${ICONS.brush}</span>
                <span class="tool-label-full">点墨提示</span>
                <span class="tool-label-short">提示</span>
                <span class="hint-badge tnum" data-role="hint-count">5</span>
              </button>
              <button type="button" class="tool-btn is-primary is-standard-only" data-action="reveal-word" data-tip="消耗 2 枚提示锦囊，揭示当前完整词条">
                <span class="tool-icon" aria-hidden="true">${ICONS.scroll}</span>
                <span class="tool-label-full">展卷整词</span>
                <span class="tool-label-short">整词</span>
              </button>
              <button type="button" class="tool-btn is-warn" data-action="clear-wrong" data-tip="退回错字；若无错字则撤回最近填入的一字（快捷键 Z）">
                <span class="tool-icon" aria-hidden="true">${ICONS.undo}</span>
                <span class="tool-label-full">退笔清误</span>
                <span class="tool-label-short">退笔</span>
              </button>
              <button type="button" class="tool-btn is-standard-only" data-action="reset-level" data-tip="清空本关已填汉字重新作答">
                <span class="tool-icon" aria-hidden="true">${ICONS.reset}</span>
                <span class="tool-label-full">重摹本卷</span>
                <span class="tool-label-short">重摹</span>
              </button>
              <button type="button" class="tool-btn is-landscape-only" data-action="open-wordbook" data-tip="查阅墨香词簿">
                <span class="tool-icon" aria-hidden="true">${ICONS.book}</span>
                <span>词簿</span>
                <span class="wordbook-count tnum" data-role="ls-wordbook-count">0</span>
              </button>
              <button type="button" class="tool-btn is-landscape-only is-rank-btn" data-action="open-rank" data-tip="查看文阶雅录">
                <span class="tool-icon" aria-hidden="true">${ICONS.seal}</span>
                <span data-role="ls-rank-label">文阶</span>
              </button>
            </div>
          </section>
        </aside>
      </main>
    `;

    // Modals & Floating Toast
    this.wordbookModal = new WordbookModal(this.root, () => this.save, () => {
      this.syncAchievementsSilently();
      this.renderHeader();
    });

    this.rankModal = new RankModal(this.root, () => this.save);

    this.levelPickerModal = new LevelPickerModal(
      this.root,
      () => this.save,
      (packId, level) => {
        this.mode = 'pack';
        this.stopRushTimer();
        this.rush = null;
        this.save.activePackId = packId;
        const progress = getPackProgress(this.save, packId);
        progress.currentLevel = Math.max(1, Math.min(level, progress.unlockedLevel));
        persistSaveData(this.save);
        this.loadCurrentLevel();
      }
    );

    this.scrollsModal = new ScrollsModal(this.root, () => this.save, {
      onStartScrollChapter: (scrollId, chapter) => this.enterScrollChapter(scrollId, chapter),
      onStartDailyDate: (dateKey) => this.enterDailyDate(dateKey),
      onStartRush: () => this.startRushRun(),
    });

    this.studyModal = new StudyModal(this.root, () => this.save, {
      onApplyTheme: (theme) => {
        this.applyTheme(theme);
        this.renderAll();
      },
      onFontScaleChange: (mode) => this.setFontScale(mode),
      onClueModeChange: (mode) => this.setClueMode(mode),
      onToggleAmbient: (enabled) => {
        this.save.ambientMusic = enabled;
        sound.setAmbient(enabled);
        persistSaveData(this.save);
        this.showToast(enabled ? '已启书房静琴' : '已止书房静琴');
      },
      onToggleReducedMotion: (enabled) => {
        this.save.reducedMotion = enabled;
        this.inkLayer.setReducedMotion(enabled);
        document.documentElement.toggleAttribute('data-reduced-motion', enabled);
        persistSaveData(this.save);
        this.showToast(enabled ? '已开启护眼减弱动效' : '已恢复水墨动效');
      },
      onSaveChanged: () => {
        this.renderHeader();
        this.renderDeskLedger();
        this.renderToolsState();
      },
      onToast: (msg) => this.showToast(msg),
      onPlaySealSound: () => sound.playSealStamp(),
      onPlayAchievementSound: () => {
        sound.playAchievement();
        this.inkLayer.burstCelebration('achievement');
      },
    });

    this.saveModal = new SaveManagerModal(
      this.root,
      () => this.save,
      (nextSave) => this.handleSaveImported(nextSave),
      (msg) => this.showToast(msg)
    );

    // Win Modal
    this.winModalBackdrop = document.createElement('div');
    this.winModalBackdrop.className = 'modal-backdrop';
    this.winModalBackdrop.setAttribute('role', 'dialog');
    this.winModalBackdrop.setAttribute('aria-modal', 'true');
    this.winModalBackdrop.setAttribute('aria-label', '完卷雅评');
    this.winModalBackdrop.innerHTML = `
      <div class="modal-card win-modal-card">
        <div class="modal-header">
          <div class="modal-title-group">
            <span class="modal-seal-mark" data-role="win-header-seal">雅</span>
            <div>
              <h2 class="modal-title" data-role="win-title">本卷圆满</h2>
            </div>
          </div>
          <button type="button" class="modal-close-btn" data-action="close-win" data-tip="关闭" aria-label="关闭">${ICONS.close}</button>
        </div>
        <div class="modal-body" data-role="win-body"></div>
        <div class="modal-footer">
          <button type="button" class="secondary-cta-btn" data-action="win-wordbook">展阅墨香词簿</button>
          <button type="button" class="primary-cta-btn" data-action="win-next">续展下卷</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.winModalBackdrop);

    // Reset Confirm Modal
    this.resetModalBackdrop = document.createElement('div');
    this.resetModalBackdrop.className = 'modal-backdrop';
    this.resetModalBackdrop.setAttribute('role', 'dialog');
    this.resetModalBackdrop.setAttribute('aria-modal', 'true');
    this.resetModalBackdrop.setAttribute('aria-label', '确认重摹本卷');
    this.resetModalBackdrop.innerHTML = `
      <div class="modal-card confirm-modal-card">
        <div class="modal-header">
          <div class="modal-title-group">
            <span class="modal-seal-mark">重</span>
            <h2 class="modal-title">重摹本卷</h2>
          </div>
          <button type="button" class="modal-close-btn" data-action="cancel-reset" data-tip="取消" aria-label="关闭">${ICONS.close}</button>
        </div>
        <div class="modal-body confirm-modal-body">
          <p class="confirm-lead">清空盘面已填汉字，从头再试？</p>
          <p class="confirm-sub">当前盘面中已填入与已锁定的活字都会归还字盘，不影响已收录的词簿进度。</p>
        </div>
        <div class="modal-footer">
          <button type="button" class="secondary-cta-btn" data-action="cancel-reset">继续作答</button>
          <button type="button" class="primary-cta-btn" data-action="confirm-reset">确认重摹</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.resetModalBackdrop);

    // Rush Result Modal
    this.rushResultBackdrop = document.createElement('div');
    this.rushResultBackdrop.className = 'modal-backdrop';
    this.rushResultBackdrop.setAttribute('role', 'dialog');
    this.rushResultBackdrop.setAttribute('aria-modal', 'true');
    this.rushResultBackdrop.setAttribute('aria-label', '飞花雅试结算');
    this.rushResultBackdrop.innerHTML = `
      <div class="modal-card win-modal-card">
        <div class="modal-header">
          <div class="modal-title-group">
            <span class="modal-seal-mark">试</span>
            <h2 class="modal-title">飞花雅试 · 榜文</h2>
          </div>
          <button type="button" class="modal-close-btn" data-action="rush-exit" aria-label="返回常规关卡">${ICONS.close}</button>
        </div>
        <div class="modal-body" data-role="rush-result-body"></div>
        <div class="modal-footer">
          <button type="button" class="secondary-cta-btn" data-action="rush-exit">归返书案</button>
          <button type="button" class="primary-cta-btn" data-action="rush-retry">再试一局</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.rushResultBackdrop);

    // Bottom Floating Toast (never blocks the top navigation bar!)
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
        this.renderDeskLedger();
        this.showToast('墨韵静补：获赠 1 枚提示锦囊');
      }
    }, 5000);
  }

  private isAnyModalOpen(): boolean {
    return (
      this.saveModal.isOpen() ||
      this.rankModal.isOpen() ||
      this.wordbookModal.isOpen() ||
      this.levelPickerModal.isOpen() ||
      this.scrollsModal.isOpen() ||
      this.studyModal.isOpen() ||
      this.winModalBackdrop.classList.contains('is-open') ||
      this.resetModalBackdrop.classList.contains('is-open') ||
      this.rushResultBackdrop.classList.contains('is-open')
    );
  }

  private closeAllModals(): void {
    if (this.saveModal.isOpen()) this.saveModal.close();
    if (this.rankModal.isOpen()) this.rankModal.close();
    if (this.wordbookModal.isOpen()) this.wordbookModal.close();
    if (this.levelPickerModal.isOpen()) this.levelPickerModal.close();
    if (this.scrollsModal.isOpen()) this.scrollsModal.close();
    if (this.studyModal.isOpen()) this.studyModal.close();
    this.closeWinModal();
    this.closeResetModal();
    this.closeRushResultModal();
  }

  private bindGlobalEvents(): void {
    // Unified Pointer Down for Click + Drag-and-Drop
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

    const onPointerMove = (e: PointerEvent) => this.handlePointerMove(e);
    const onPointerUp = (e: PointerEvent) => this.handlePointerEnd(e, false);
    const onPointerCancel = (e: PointerEvent) => this.handlePointerEnd(e, true);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    this.cleanupFns.push(() => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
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

      const favBtn = target.closest<HTMLButtonElement>('[data-fav-word]');
      if (favBtn && favBtn.dataset.favWord) {
        const text = favBtn.dataset.favWord;
        const added = toggleFavoriteWord(this.save, text);
        persistSaveData(this.save);
        sound.playSelect();
        this.renderClueCard();
        this.showToast(added ? `已将「${text}」纳入心头好` : `已从心头好移除「${text}」`);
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
      if (e.target === this.winModalBackdrop) this.closeWinModal();
    });
    this.resetModalBackdrop.addEventListener('click', (e) => {
      if (e.target === this.resetModalBackdrop) this.closeResetModal();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (this.isAnyModalOpen()) {
          this.closeAllModals();
        }
        return;
      }
      if (this.isAnyModalOpen()) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'Backspace' && this.selectedKey) {
        const placed = this.placements[this.selectedKey];
        if (placed && !this.isCellLocked(this.selectedKey)) {
          delete this.placements[this.selectedKey];
          this.placementHistory = this.placementHistory.filter((k) => k !== this.selectedKey);
          sound.playClear();
          this.saveCurrentPlacements();
          this.renderAll();
        }
        return;
      }

      if (e.key === 'Tab') {
        if (this.selectedKey) {
          const cell = this.puzzle.cells[this.selectedKey];
          if (cell && cell.wordIds.length > 1) {
            e.preventDefault();
            this.activeDir = this.activeDir === 'H' ? 'V' : 'H';
            sound.playSelect();
            this.renderAll();
          }
        }
        return;
      }

      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        this.moveSelectionByArrow(e.key);
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === 'h' || e.key === 'H') {
          this.useHintChar();
        } else if (e.key === 'z' || e.key === 'Z') {
          this.useClearWrong();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    this.cleanupFns.push(() => window.removeEventListener('keydown', onKeyDown));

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
      this.cleanupFns.push(() => ro.disconnect());
    }

    const onOrientation = () => window.setTimeout(scheduleBoardResize, 80);
    window.addEventListener('resize', scheduleBoardResize);
    window.addEventListener('orientationchange', onOrientation);
    this.cleanupFns.push(() => {
      window.removeEventListener('resize', scheduleBoardResize);
      window.removeEventListener('orientationchange', onOrientation);
    });

    const unsubFs = subscribeFullscreenChange(() => {
      this.renderFullscreenState();
      window.setTimeout(scheduleBoardResize, 60);
    });
    this.cleanupFns.push(unsubFs);
  }

  private moveSelectionByArrow(key: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'): void {
    const curKey = this.selectedKey ?? this.findFirstEditableBlank();
    if (!curKey || !this.puzzle.cells[curKey]) return;
    const cur = this.puzzle.cells[curKey];
    const dr = key === 'ArrowUp' ? -1 : key === 'ArrowDown' ? 1 : 0;
    const dc = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;

    // Scan step-by-step in arrow direction for nearest editable cell
    for (let step = 1; step <= Math.max(this.puzzle.rows, this.puzzle.cols); step++) {
      const nr = cur.row + dr * step;
      const nc = cur.col + dc * step;
      const nk = cellKey(nr, nc);
      const cell = this.puzzle.cells[nk];
      if (cell && !cell.prefilled && !this.isCellLocked(nk)) {
        this.selectedKey = nk;
        this.inspectedSolvedWordId = null;
        this.activeDir = dr !== 0 ? 'V' : 'H';
        sound.playSelect();
        this.renderAll();
        return;
      }
    }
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

  private getGhostCoords(
    state: ActiveDragState,
    clientX: number,
    clientY: number
  ): { x: number; y: number } {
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
      this.placementHistory = this.placementHistory.filter((k) => k !== state.fromKey);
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

  /* ==================== 顶层动作与模式切换 ==================== */

  private handleAction(action: string): void {
    switch (action) {
      case 'prev-level':
        if (this.mode === 'pack') this.goToLevel(this.puzzle.level - 1);
        break;
      case 'next-level':
        if (this.mode === 'pack') this.goToLevel(this.puzzle.level + 1);
        break;
      case 'open-level-picker':
        if (this.mode === 'pack') {
          const pack = getWordPack(this.save.activePackId);
          this.levelPickerModal.open(pack.id, pack.name, this.puzzle.level);
        }
        break;
      case 'open-scrolls':
        this.openScrollsHall('scrolls');
        break;
      case 'open-daily':
        this.openScrollsHall('daily');
        break;
      case 'exit-special-mode':
        this.exitSpecialMode();
        break;
      case 'open-wordbook':
        this.wordbookModal.open();
        break;
      case 'open-rank':
        this.rankModal.open();
        break;
      case 'open-study': {
        const hasClaimable = getUnclaimedAchievementCount(this.save) > 0;
        this.openStudyHall(hasClaimable ? 'seals' : 'studio');
        break;
      }
      case 'open-study-studio':
        this.openStudyHall('studio');
        break;
      case 'open-study-artifacts':
        this.openStudyHall('artifacts');
        break;
      case 'open-save':
        this.saveModal.open();
        break;
      case 'toggle-clue-mode':
        this.setClueMode(this.save.clueMode === 'meaning' ? 'hidden' : 'meaning');
        break;
      case 'peek-clue': {
        const aw = this.getActiveWord();
        if (aw) {
          this.peekClueWordId = this.peekClueWordId === aw.id ? null : aw.id;
          sound.playSelect();
          this.renderClueCard();
        }
        break;
      }
      case 'toggle-mute':
        this.save.muted = !this.save.muted;
        sound.setMuted(this.save.muted);
        persistSaveData(this.save);
        this.renderHeader();
        this.showToast(this.save.muted ? '已静音' : '已开启古筝琴音');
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
        this.handleWinNext();
        break;
      case 'finish-rush':
        this.finishRushRun('manual');
        break;
      case 'rush-retry':
        this.closeRushResultModal();
        this.startRushRun();
        break;
      case 'rush-exit':
        this.closeRushResultModal();
        this.exitSpecialMode();
        break;
    }
  }

  private openScrollsHall(tab: ScrollsTab): void {
    this.scrollsModal.open(tab);
  }

  private openStudyHall(tab: StudyTab): void {
    this.studyModal.open(tab);
  }

  private handleSaveImported(nextSave: SaveData): void {
    this.save = nextSave;
    sound.setMuted(this.save.muted);
    sound.setAmbient(this.save.ambientMusic);
    this.inkLayer.setReducedMotion(this.save.reducedMotion);
    document.documentElement.toggleAttribute('data-reduced-motion', this.save.reducedMotion);
    this.applyFontScale(this.save.fontSize);
    this.applyTheme(this.save.theme);
    this.stopRushTimer();
    this.rush = null;
    this.mode = 'pack';
    this.lastRefillAnchor = Date.now();
    this.closeAllModals();
    this.loadCurrentLevel();
    this.showToast('进度已恢复并立即生效');
  }

  private switchPack(packId: string): void {
    if (this.mode === 'pack' && this.save.activePackId === packId) return;
    this.stopRushTimer();
    this.rush = null;
    this.mode = 'pack';
    this.save.activePackId = packId;
    persistSaveData(this.save);
    this.closeWinModal();
    this.closeResetModal();
    this.loadCurrentLevel();
  }

  private enterDailyDate(dateKey: string): void {
    this.stopRushTimer();
    this.rush = null;
    this.dailyDateKey = dateKey;
    this.mode = 'daily';
    this.closeWinModal();
    this.closeResetModal();
    this.loadCurrentLevel();
  }

  private enterScrollChapter(scrollId: string, chapter: number): void {
    this.stopRushTimer();
    this.rush = null;
    this.activeScrollId = scrollId;
    this.activeScrollChapter = chapter;
    this.mode = 'scroll';
    this.closeWinModal();
    this.closeResetModal();
    this.loadCurrentLevel();
  }

  private exitSpecialMode(): void {
    this.stopRushTimer();
    this.rush = null;
    if (this.mode === 'pack') return;
    this.mode = 'pack';
    this.closeWinModal();
    this.closeResetModal();
    this.loadCurrentLevel();
  }

  private startRushRun(): void {
    this.stopRushTimer();
    this.closeWinModal();
    this.closeResetModal();
    this.closeRushResultModal();
    this.mode = 'rush';
    this.rush = {
      seed: Date.now() & 0x7fffffff,
      round: 1,
      score: 0,
      boardsCleared: 0,
      wordsCleared: 0,
      timeLeft: RUSH_INITIAL_SECONDS,
      bestComboInRun: 0,
      active: true,
    };
    this.loadCurrentLevel();
    this.startRushTimer();
    this.showToast('飞花雅试开启！成词加时，连击倍增');
  }

  private startRushTimer(): void {
    this.stopRushTimer();
    this.rushTickTimer = window.setInterval(() => {
      if (!this.rush || !this.rush.active || this.mode !== 'rush') {
        this.stopRushTimer();
        return;
      }
      if (this.isAnyModalOpen()) return;
      this.rush.timeLeft = Math.max(0, this.rush.timeLeft - 1);
      if (this.rush.timeLeft > 0 && this.rush.timeLeft <= 10) {
        sound.playRushTick(this.rush.timeLeft <= 5);
      }
      this.renderRushHud();
      if (this.rush.timeLeft <= 0) {
        this.finishRushRun('timeout');
      }
    }, 1000);
  }

  private stopRushTimer(): void {
    if (this.rushTickTimer !== null) {
      window.clearInterval(this.rushTickTimer);
      this.rushTickTimer = null;
    }
  }

  private finishRushRun(reason: 'timeout' | 'manual'): void {
    if (!this.rush || !this.rush.active) return;
    this.rush.active = false;
    this.stopRushTimer();

    const run = this.rush;
    this.save.stats.rushGamesPlayed += 1;
    const isNewBest = run.score > this.save.stats.rushBestScore;
    if (isNewBest) this.save.stats.rushBestScore = run.score;
    if (run.boardsCleared > this.save.stats.rushBestStreak) {
      this.save.stats.rushBestStreak = run.boardsCleared;
    }

    const coinsEarned = Math.min(80, Math.floor(run.score / 35) + run.boardsCleared * 6);
    this.save.coins += coinsEarned;
    const convertedHints = convertCoinsToHints(this.save);
    const newlyUnlocked = this.syncAchievementsSilently();
    persistSaveData(this.save);

    sound.playSealStamp();
    if (run.score >= 300) this.inkLayer.burstCelebration('level');

    const body = this.rushResultBackdrop.querySelector<HTMLDivElement>(
      '[data-role="rush-result-body"]'
    )!;
    body.innerHTML = `
      <div class="win-banner">
        <div class="win-seal">${isNewBest ? '魁' : '试'}</div>
        <h3 class="win-heading">${reason === 'timeout' ? '更漏已尽 · 飞花落卷' : '挥毫收笔 · 雅试榜文'}</h3>
        <p class="win-sub">${isNewBest ? '再创个人雅试新高！' : '温故流韵，妙手渐成'}</p>
        <div class="rush-result-grid">
          <div class="rush-result-cell">
            <span class="rush-result-label">本场雅分</span>
            <strong class="rush-result-val is-seal tnum">${run.score}</strong>
          </div>
          <div class="rush-result-cell">
            <span class="rush-result-label">连破盘面</span>
            <strong class="rush-result-val tnum">${run.boardsCleared} 卷</strong>
          </div>
          <div class="rush-result-cell">
            <span class="rush-result-label">成词总数</span>
            <strong class="rush-result-val tnum">${run.wordsCleared} 词</strong>
          </div>
          <div class="rush-result-cell">
            <span class="rush-result-label">最高连击</span>
            <strong class="rush-result-val tnum">${run.bestComboInRun} 连</strong>
          </div>
        </div>
        <div class="win-rewards-row">
          ${coinsEarned > 0 ? `<span class="win-reward-chip tnum">墨韵币 +${coinsEarned}</span>` : ''}
          ${convertedHints > 0 ? `<span class="win-reward-chip is-gold tnum">满币兑锦囊 +${convertedHints}</span>` : ''}
          ${newlyUnlocked > 0 ? `<span class="win-reward-chip is-seal tnum">新钤印谱 +${newlyUnlocked}</span>` : ''}
        </div>
      </div>
    `;
    this.rushResultBackdrop.classList.add('is-open');
    this.renderHeader();
    this.renderDeskLedger();
  }

  private closeRushResultModal(): void {
    this.rushResultBackdrop.classList.remove('is-open');
  }

  private handleWinNext(): void {
    this.closeWinModal();
    if (this.mode === 'daily') {
      this.exitSpecialMode();
      return;
    }
    if (this.mode === 'scroll' && this.activeScrollId) {
      const scroll = getThemedScroll(this.activeScrollId);
      if (scroll && this.activeScrollChapter < scroll.chapters) {
        this.enterScrollChapter(scroll.id, this.activeScrollChapter + 1);
      } else {
        this.exitSpecialMode();
        this.openScrollsHall('scrolls');
      }
      return;
    }
    this.goToLevel(this.puzzle.level + 1);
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

  private setFontScale(mode: FontSizeMode): void {
    this.save.fontSize = mode;
    this.applyFontScale(mode);
    persistSaveData(this.save);
    this.updateBoardCellSize();
  }

  private applyFontScale(mode: FontSizeMode): void {
    document.documentElement.setAttribute('data-font-scale', mode);
  }

  private applyTheme(theme: ThemeId): void {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (metaTheme) {
      const def = getThemeDef(theme);
      metaTheme.content = def.previewColors[0];
    }
  }

  private setClueMode(mode: ClueMode): void {
    this.save.clueMode = mode;
    this.peekClueWordId = null;
    persistSaveData(this.save);
    this.renderClueCard();
    this.showToast(mode === 'meaning' ? '已切为「读义猜词」模式' : '已切为「隐谜自考」模式');
  }

  /* ==================== 关卡装载与持久化 ==================== */

  private loadCurrentLevel(): void {
    if (this.winModalTimer !== null) {
      window.clearTimeout(this.winModalTimer);
      this.winModalTimer = null;
    }

    this.placements = {};
    this.levelStartedAt = Date.now();
    this.levelMistakes = 0;
    this.levelHintsUsed = 0;
    this.peekClueWordId = null;
    if (this.mode !== 'rush') {
      this.currentCombo = 0;
    }

    if (this.mode === 'rush' && this.rush) {
      const mixedPack = getWordPack('mixed');
      this.puzzle = generateRushPuzzle(mixedPack, this.rush.round, this.rush.seed);
    } else if (this.mode === 'daily') {
      const mixedPack = getWordPack('mixed');
      this.puzzle = generateDailyPuzzle(mixedPack, this.dailyDateKey);

      const validTileIds = new Set(this.puzzle.candidates.map((t) => t.tileId));
      const blankSet = new Set(this.puzzle.blankKeys);
      const seedMatches =
        this.save.daily.puzzleSeed === undefined ||
        this.save.daily.puzzleSeed === this.puzzle.seed;
      if (this.save.daily.activeDate === this.dailyDateKey && seedMatches && this.save.daily.placements) {
        const used = new Set<string>();
        for (const [k, tid] of Object.entries(this.save.daily.placements)) {
          if (blankSet.has(k) && validTileIds.has(tid) && !used.has(tid)) {
            this.placements[k] = tid;
            used.add(tid);
          }
        }
      }
    } else if (this.mode === 'scroll' && this.activeScrollId) {
      const scroll = getThemedScroll(this.activeScrollId);
      const mixedPack = getWordPack('mixed');
      if (scroll) {
        const scrollPack = buildScrollPack(scroll, mixedPack.entries);
        this.puzzle = generatePuzzle(scrollPack, this.activeScrollChapter);
      } else {
        this.mode = 'pack';
        this.puzzle = generatePuzzle(getWordPack(this.save.activePackId), 1);
      }
    } else {
      this.mode = 'pack';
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
      const seedMatches =
        progress.puzzleSeed === undefined || progress.puzzleSeed === this.puzzle.seed;
      if (progress.activeLevel === level && seedMatches && progress.placements) {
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
    if (this.mode === 'rush' || this.mode === 'scroll') return;
    if (this.mode === 'daily') {
      this.save.daily.activeDate = this.dailyDateKey;
      this.save.daily.placements = { ...this.placements };
      this.save.daily.puzzleSeed = this.puzzle.seed;
    } else {
      const progress = getPackProgress(this.save, this.puzzle.packId);
      progress.activeLevel = this.puzzle.level;
      progress.placements = { ...this.placements };
      progress.puzzleSeed = this.puzzle.seed;
    }
    persistSaveData(this.save);
  }

  /* ==================== 核心盘面逻辑与手感反馈 ==================== */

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
      if (this.getPlacedChar(cellKey(r, c)) !== word.entry.text[i]) return false;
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

  private getCellViewportCenter(key: string): { x: number; y: number } | null {
    const el = this.root.querySelector<HTMLElement>(`[data-cell-key="${key}"]`);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.5 };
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
      if (this.getPlacedChar(k) !== this.puzzle.cells[k].solution) return k;
    }
    return null;
  }

  private advanceSelection(fromKey: string, currentWord: PlacedWord | null): void {
    if (currentWord && !this.completedWordIds.has(currentWord.id)) {
      const keys = this.getWordCellKeys(currentWord);
      const startIdx = Math.max(0, keys.indexOf(fromKey));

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

    const placedTid = this.placements[key];
    if (placedTid) {
      const placedChar = this.getPlacedChar(key);
      if (placedChar !== cell.solution || this.selectedKey === key) {
        delete this.placements[key];
        this.placementHistory = this.placementHistory.filter((item) => item !== key);
        this.selectedKey = key;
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

  private triggerComboBanner(combo: number): void {
    const title = getComboTitle(combo);
    if (!title) return;
    this.lastComboBanner = { title, combo };
    if (this.comboBannerTimer !== null) window.clearTimeout(this.comboBannerTimer);
    this.comboBannerTimer = window.setTimeout(() => {
      this.lastComboBanner = null;
      this.renderComboRibbon();
    }, 2400);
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
    const center = this.getCellViewportCenter(targetKey);

    const newlyCompleted = this.checkNewWordCompletions();
    const isDual = newlyCompleted.length >= 2;

    if (isCorrect) {
      this.currentCombo += 1;
      if (this.currentCombo > this.save.stats.maxCombo) {
        this.save.stats.maxCombo = this.currentCombo;
      }
      if (this.rush && this.rush.active) {
        this.rush.bestComboInRun = Math.max(this.rush.bestComboInRun, this.currentCombo);
        this.rush.score += 10 + Math.min(20, this.currentCombo * 2);
      }
      this.triggerComboBanner(this.currentCombo);
      if (center) {
        this.inkLayer.burstInkPlace(center.x, center.y, this.currentCombo);
      }
    } else {
      this.currentCombo = 0;
      this.lastComboBanner = null;
      this.levelMistakes += 1;
      this.save.stats.totalMistakes += 1;
      if (this.rush && this.rush.active) {
        this.rush.timeLeft = Math.max(1, this.rush.timeLeft - RUSH_MISTAKE_PENALTY_SECONDS);
      }
    }

    if (newlyCompleted.length > 0) {
      this.inspectedSolvedWordId = newlyCompleted[0].id;
      this.recordShimmerDelays(newlyCompleted);

      if (isDual) {
        this.save.stats.dualIntersections += 1;
      }

      if (this.rush && this.rush.active) {
        this.rush.wordsCleared += newlyCompleted.length;
        const mult = 1 + Math.min(1.5, Math.floor(this.currentCombo / 3) * 0.25);
        this.rush.score += Math.round(newlyCompleted.length * 45 * mult) + (isDual ? 40 : 0);
        this.rush.timeLeft = Math.min(
          180,
          this.rush.timeLeft + newlyCompleted.length * RUSH_WORD_BONUS_SECONDS
        );
      }

      // Emit ink-gold particle flow along completed cells
      const pts: Array<{ x: number; y: number }> = [];
      for (const w of newlyCompleted) {
        for (const k of this.getWordCellKeys(w)) {
          const pt = this.getCellViewportCenter(k);
          if (pt) pts.push(pt);
        }
      }
      if (pts.length > 0) {
        this.inkLayer.burstWordFlow(pts, isDual);
      }

      if (this.isPuzzleComplete()) {
        this.onLevelCompleted();
      } else if (isDual) {
        sound.playDualComplete();
        this.showToast('一字双成！纵横贯通');
      } else {
        const maxLen = Math.max(...newlyCompleted.map((w) => w.length));
        sound.playWordComplete(maxLen);
      }
    } else if (isCorrect) {
      this.justPlacedKey = targetKey;
      sound.playPlace(this.placeStepCount++, this.currentCombo);
    } else {
      this.justWrongKeys.add(targetKey);
      const cell = this.puzzle.cells[targetKey];
      for (const wid of cell.wordIds) {
        const w = this.puzzle.words.find((item) => item.id === wid);
        if (w && this.isWordFilled(w) && !this.isWordSolved(w)) {
          for (const k of this.getWordCellKeys(w)) {
            if (
              !this.puzzle.cells[k].prefilled &&
              this.getPlacedChar(k) !== this.puzzle.cells[k].solution
            ) {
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

  private syncAchievementsSilently(): number {
    // Also auto-unlock free themes when cleared threshold is met
    const totalCleared = getTotalClearedCount(this.save);
    for (const t of THEMES) {
      if (isThemeFreeUnlocked(t, totalCleared) && !this.save.unlockedThemes.includes(t.id)) {
        this.save.unlockedThemes.push(t.id);
      }
    }

    const newly = getNewlyUnlockableAchievements(this.save);
    const now = Date.now();
    for (const def of newly) {
      this.save.achievements[def.id] = { unlockedAt: now, claimed: false };
    }
    return newly.length;
  }

  private onLevelCompleted(): void {
    // Special fast-flow handling for Rush mode ("飞花雅试")
    if (this.mode === 'rush' && this.rush && this.rush.active) {
      this.rush.boardsCleared += 1;
      this.rush.round += 1;
      this.rush.score += 120 + this.rush.boardsCleared * 25;
      this.rush.timeLeft = Math.min(180, this.rush.timeLeft + RUSH_LEVEL_BONUS_SECONDS);
      sound.playLevelComplete();
      this.inkLayer.burstCelebration('level');
      this.showToast(`连破第 ${this.rush.boardsCleared} 卷！+${RUSH_LEVEL_BONUS_SECONDS} 秒`);
      this.winModalTimer = window.setTimeout(() => {
        if (this.mode === 'rush' && this.rush && this.rush.active) {
          this.loadCurrentLevel();
        }
      }, 650);
      return;
    }

    const rankBefore = getRankInfo(getTotalClearedCount(this.save));
    const rating = computeLevelRating(this.levelMistakes, this.levelHintsUsed);
    const elapsedSec = Math.max(1, Math.round((Date.now() - this.levelStartedAt) / 1000));
    if (rating === 'miao') {
      this.save.stats.flawlessLevels += 1;
    }

    let firstClear = false;
    let coinsEarned = 0;
    let bonusHints = 0;
    let isMilestone = false;
    let scrollDef: ThemedScrollDef | null = null;
    let scrollJustFinished = false;
    let rewardStudyItemName: string | null = null;

    if (this.mode === 'daily') {
      if (!this.save.daily.completedDates.includes(this.dailyDateKey)) {
        firstClear = true;
        this.save.daily.completedDates.push(this.dailyDateKey);
        this.save.daily.completedDates.sort();
        this.save.daily.streak = computeDailyStreak(
          this.save.daily.completedDates,
          getTodayDateKey()
        );
        coinsEarned = COINS_PER_DAILY;
        bonusHints = DAILY_BONUS_HINTS;
        this.save.coins += coinsEarned;
        this.save.hints += bonusHints;
      }
    } else if (this.mode === 'scroll' && this.activeScrollId) {
      scrollDef = getThemedScroll(this.activeScrollId) ?? null;
      if (scrollDef) {
        const res = recordScrollChapterComplete(
          this.save,
          scrollDef.id,
          this.activeScrollChapter,
          scrollDef.chapters,
          rating
        );
        firstClear = res.firstClear;
        scrollJustFinished = res.scrollJustFinished;
        if (firstClear) {
          coinsEarned += COINS_PER_SCROLL_CHAPTER;
        }
        if (scrollJustFinished) {
          coinsEarned += scrollDef.rewardCoins;
          bonusHints += scrollDef.rewardHints;
          if (scrollDef.rewardStudyItemId) {
            const added = unlockStudyItemInSave(this.save, scrollDef.rewardStudyItemId);
            if (added) {
              const item = getStudyItem(scrollDef.rewardStudyItemId);
              rewardStudyItemName = item?.name ?? null;
            }
          }
        }
        this.save.coins += coinsEarned;
        this.save.hints += bonusHints;
      }
    } else {
      const progress = getPackProgress(this.save, this.puzzle.packId);
      isMilestone = isMilestoneLevel(this.puzzle.level);
      if (!progress.completedLevels.includes(this.puzzle.level)) {
        firstClear = true;
        progress.completedLevels.push(this.puzzle.level);
        coinsEarned = COINS_PER_LEVEL + (isMilestone ? COINS_PER_MILESTONE_BONUS : 0);
        this.save.coins += coinsEarned;
      }
      if (!progress.ratings) progress.ratings = {};
      progress.ratings[this.puzzle.level] = pickBetterRating(
        progress.ratings[this.puzzle.level],
        rating
      );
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

    const newAchievementsCount = this.syncAchievementsSilently();

    this.lastCompletion = {
      mode: this.mode,
      dateKey: this.dailyDateKey,
      scroll: scrollDef,
      scrollChapter: this.activeScrollChapter,
      scrollJustFinished,
      rewardStudyItemName,
      firstClear,
      isMilestone,
      rating,
      mistakes: this.levelMistakes,
      hintsUsed: this.levelHintsUsed,
      elapsedSec,
      coinsEarned,
      coinConvertedHints,
      bonusHints,
      promotedFrom: promoted ? rankBefore.current.name : null,
      promotedTo: promoted ? rankAfter.current.name : null,
      rankBonusHints,
      streak: this.save.daily.streak,
      newAchievementsCount,
    };

    persistSaveData(this.save);

    if (promoted) {
      sound.playRankUp();
      this.inkLayer.burstCelebration('rank');
    } else if (scrollJustFinished || newAchievementsCount > 0) {
      sound.playAchievement();
      this.inkLayer.burstCelebration('achievement');
    } else {
      sound.playLevelComplete();
      this.inkLayer.burstCelebration('level');
    }

    if (this.winModalTimer !== null) window.clearTimeout(this.winModalTimer);
    this.winModalTimer = window.setTimeout(() => {
      sound.playSealStamp();
      this.openWinModal();
    }, 560);
  }

  /* ==================== 助学工具 ==================== */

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
      return `提示锦囊不足（需 ${need} 枚）· 约 ${remSec} 秒后自动静补`;
    }
    return `提示锦囊不足（需 ${need} 枚），通关、签录或领印谱可获赠`;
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
    this.levelHintsUsed += 1;
    this.save.stats.totalHintsUsed += 1;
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

    const center = this.getCellViewportCenter(targetKey);
    if (center) this.inkLayer.burstInkPlace(center.x, center.y, 2);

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
      sound.playPlace(this.placeStepCount++, 1);
    }

    this.advanceSelection(targetKey, activeWordBefore);
    this.saveCurrentPlacements();
    this.renderAll();
    this.showToast(`点墨填入「${solution}」（余 ${this.save.hints} 锦囊）`);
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
    this.levelHintsUsed += 2;
    this.save.stats.totalHintsUsed += 2;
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
      if (tid) this.placements[k] = tid;
    }

    this.justPlacedKey = null;
    this.justHintedKey = null;
    this.justWrongKeys.clear();
    this.justCompletedCellDelays.clear();

    const newly = this.checkNewWordCompletions();
    if (newly.length > 0) this.inspectedSolvedWordId = newly[0].id;
    this.recordShimmerDelays(newly);

    if (this.isPuzzleComplete()) {
      this.onLevelCompleted();
    } else {
      sound.playWordComplete(word.length);
    }

    this.advanceSelection(keys[keys.length - 1], word);
    this.saveCurrentPlacements();
    this.renderAll();
    this.showToast(`已展卷揭示「${word.entry.text}」（余 ${this.save.hints} 锦囊）`);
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
      this.showToast(`已退回 ${cleared} 个误字`);
      return;
    }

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
        this.showToast('已退回最近填入的一字');
        return;
      }
    }

    this.showToast('当前盘面暂无可退之字');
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
    this.currentCombo = 0;
    this.selectedKey = this.findFirstEditableBlank();
    if (this.selectedKey) {
      const w = this.puzzle.words.find(
        (item) => item.id === this.puzzle.cells[this.selectedKey!].wordIds[0]
      );
      if (w) this.activeDir = w.dir;
    }
    sound.playClear();
    this.saveCurrentPlacements();
    this.renderAll();
    this.showToast('已清盘重摹');
  }

  private showToast(message: string): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('is-visible');
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('is-visible');
    }, 2200);
  }

  /* ==================== 完卷弹窗 ==================== */

  private openWinModal(): void {
    const summary = this.lastCompletion;
    const isDaily = this.mode === 'daily';
    const isScroll = this.mode === 'scroll';
    const pack = getWordPack(this.save.activePackId);

    const ratingMeta = RATING_META[summary?.rating ?? 'ya'];
    const headerSeal = this.winModalBackdrop.querySelector<HTMLElement>('[data-role="win-header-seal"]');
    if (headerSeal) headerSeal.textContent = isDaily ? '阅' : ratingMeta.seal;

    const titleEl = this.winModalBackdrop.querySelector<HTMLElement>('[data-role="win-title"]')!;
    titleEl.textContent = isDaily
      ? '每日一卷 · 已阅'
      : isScroll && summary?.scroll
        ? `《${summary.scroll.title}》· 完卷`
        : '本卷圆满';

    const body = this.winModalBackdrop.querySelector<HTMLDivElement>('[data-role="win-body"]')!;
    const wordsHtml = this.puzzle.words
      .map((w) => {
        const meta = getPackMeta(w.packId);
        const originHtml = w.entry.origin
          ? `<div class="win-word-origin">—— ${escapeHtml(w.entry.origin)}</div>`
          : '';
        return `
          <div class="level-word-item is-solved">
            <div class="level-word-top">
              <span class="level-word-text">${escapeHtml(w.entry.text)}</span>
              <div class="level-word-badges">
                <span class="cat-seal-tag is-${meta.tone}">${escapeHtml(meta.label)}</span>
                <span class="level-word-meta">${w.dir === 'H' ? '横向' : '纵向'}</span>
              </div>
            </div>
            <p class="win-word-meaning">${escapeHtml(w.entry.meaning)}</p>
            ${originHtml}
          </div>
        `;
      })
      .join('');

    const rewardBadges: string[] = [];
    if (summary && summary.coinsEarned > 0) {
      rewardBadges.push(
        `<span class="win-reward-chip tnum">墨韵币 +${summary.coinsEarned}</span>`
      );
    }
    if (summary && summary.bonusHints > 0) {
      rewardBadges.push(
        `<span class="win-reward-chip is-gold tnum">赠锦囊 +${summary.bonusHints}</span>`
      );
    }
    if (summary && summary.coinConvertedHints > 0) {
      rewardBadges.push(
        `<span class="win-reward-chip is-gold tnum">满币兑锦囊 +${summary.coinConvertedHints}</span>`
      );
    }
    if (summary?.rewardStudyItemName) {
      rewardBadges.push(
        `<span class="win-reward-chip is-seal">得雅器 · ${escapeHtml(summary.rewardStudyItemName)}</span>`
      );
    }
    if (summary && summary.newAchievementsCount > 0) {
      rewardBadges.push(
        `<span class="win-reward-chip is-seal tnum">新钤印谱 +${summary.newAchievementsCount}</span>`
      );
    }
    if (isDaily) {
      rewardBadges.push(
        `<span class="win-reward-chip is-seal tnum">已阅 · 连签 ${this.save.daily.streak} 天</span>`
      );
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
      ? `每日一卷 · ${formatShortDate(this.dailyDateKey)}`
      : isScroll && summary?.scroll
        ? `《${summary.scroll.title}》第${CN_CHAPTER_NUMS[summary.scrollChapter] ?? summary.scrollChapter}回${summary.scrollJustFinished ? ' · 全卷告成' : ''}`
        : `${pack.name} · 第 ${this.puzzle.level} 关${summary?.isMilestone ? '（鸿篇）' : ''}`;

    const elapsedStr = summary
      ? summary.elapsedSec >= 60
        ? `${Math.floor(summary.elapsedSec / 60)}分${summary.elapsedSec % 60}秒`
        : `${summary.elapsedSec}秒`
      : '';

    const ratingLine = summary
      ? `${ratingMeta.label} · ${ratingMeta.desc}（用时 ${elapsedStr}）`
      : `本卷 ${this.puzzle.words.length} 条佳句已收录入「墨香词簿」`;

    body.innerHTML = `
      <div class="win-banner">
        <div class="win-seal is-rating-${summary?.rating ?? 'ya'}">${isDaily ? '阅' : ratingMeta.seal}</div>
        <h3 class="win-heading">${escapeHtml(headingText)}</h3>
        <p class="win-sub">${escapeHtml(ratingLine)}</p>
        ${rewardBadges.length > 0 ? `<div class="win-rewards-row">${rewardBadges.join('')}</div>` : ''}
      </div>
      ${rankUpHtml}
      <div class="win-words-list">${wordsHtml}</div>
    `;

    const nextBtn = this.winModalBackdrop.querySelector<HTMLButtonElement>(
      '[data-action="win-next"]'
    )!;
    if (isDaily) {
      nextBtn.textContent = '归返词库书案';
    } else if (isScroll && summary?.scroll) {
      nextBtn.textContent =
        summary.scrollChapter < summary.scroll.chapters
          ? `续展第${CN_CHAPTER_NUMS[summary.scrollChapter + 1] ?? summary.scrollChapter + 1}回`
          : '返回雅卷书阁';
    } else {
      nextBtn.textContent = `续展第 ${this.puzzle.level + 1} 关`;
    }

    this.winModalBackdrop.classList.add('is-open');
  }

  private closeWinModal(): void {
    this.winModalBackdrop.classList.remove('is-open');
  }

  /* ==================== 渲染管线 ==================== */

  private renderAll(): void {
    this.renderHeader();
    this.renderBoardHeader();
    this.renderDeskLedger();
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
        ? `当前文阶 · ${rank.current.name}（累计 ${rank.totalCleared} 关）\n再通 ${rank.remainingToNext} 关晋升「${rank.next.name}」并赠锦囊 +1`
        : `最高文阶 · ${rank.current.name}（累计 ${rank.totalCleared} 关）`;
    }

    const lsRankLabel = this.root.querySelector<HTMLElement>('[data-role="ls-rank-label"]');
    if (lsRankLabel) lsRankLabel.textContent = rank.current.name;

    this.root.querySelectorAll<HTMLButtonElement>('[data-pack]').forEach((btn) => {
      const active = this.mode === 'pack' && btn.dataset.pack === this.save.activePackId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const todayKey = getTodayDateKey();
    const dailyDone = this.save.daily.completedDates.includes(todayKey);
    const dailyDot = this.root.querySelector<HTMLElement>('[data-role="daily-dot"]');
    const scrollsBtn = this.root.querySelector<HTMLButtonElement>('[data-role="scrolls-btn"]');
    if (dailyDot) dailyDot.hidden = dailyDone;
    if (scrollsBtn) scrollsBtn.classList.toggle('is-active', this.mode !== 'pack');

    const unclaimedSeals = getUnclaimedAchievementCount(this.save);
    const studyBadge = this.root.querySelector<HTMLElement>('[data-role="study-badge"]');
    if (studyBadge) {
      studyBadge.hidden = unclaimedSeals === 0;
      studyBadge.textContent = String(unclaimedSeals);
    }

    const isPackMode = this.mode === 'pack';
    const levelNav = this.root.querySelector<HTMLElement>('[data-role="level-nav"]');
    const modeNav = this.root.querySelector<HTMLElement>('[data-role="mode-nav"]');
    if (levelNav) levelNav.hidden = !isPackMode;
    if (modeNav) modeNav.hidden = isPackMode;

    if (isPackMode) {
      const progress = getPackProgress(this.save, this.puzzle.packId);
      const lvText = this.root.querySelector<HTMLElement>('[data-role="level-label-text"]');
      if (lvText) lvText.textContent = `第 ${this.puzzle.level} 关`;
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
    } else {
      const modePill = this.root.querySelector<HTMLElement>('[data-role="mode-pill"]');
      if (modePill) {
        if (this.mode === 'daily') {
          const done = this.save.daily.completedDates.includes(this.dailyDateKey);
          modePill.textContent = `每日 · ${formatShortDate(this.dailyDateKey)}${done ? ' · 已阅' : ''}`;
        } else if (this.mode === 'scroll' && this.activeScrollId) {
          const sc = getThemedScroll(this.activeScrollId);
          modePill.textContent = sc
            ? `《${sc.title}》第${CN_CHAPTER_NUMS[this.activeScrollChapter] ?? this.activeScrollChapter}回`
            : '主题雅卷';
        } else if (this.mode === 'rush' && this.rush) {
          modePill.textContent = `飞花雅试 · 第 ${this.rush.round} 卷`;
        }
      }
    }

    const wbCount = this.root.querySelector<HTMLElement>('[data-role="wordbook-count"]')!;
    const wbTotalStr = String(Object.keys(this.save.wordbook).length);
    wbCount.textContent = wbTotalStr;
    const lsWbCount = this.root.querySelector<HTMLElement>('[data-role="ls-wordbook-count"]');
    if (lsWbCount) lsWbCount.textContent = wbTotalStr;

    const muteBtn = this.root.querySelector<HTMLButtonElement>('[data-action="toggle-mute"]')!;
    const muteLabel = this.root.querySelector<HTMLElement>('[data-role="mute-label"]');
    const muteIcon = this.root.querySelector<HTMLElement>('[data-role="mute-icon"]');
    muteBtn.classList.toggle('is-muted', this.save.muted);
    if (muteLabel) muteLabel.textContent = this.save.muted ? '静音' : '琴音';
    if (muteIcon) muteIcon.innerHTML = this.save.muted ? ICONS.soundOff : ICONS.soundOn;

    // Compact landscape bar sync
    const lsLevelNav = this.root.querySelector<HTMLElement>('[data-role="ls-level-nav"]');
    const lsModeNav = this.root.querySelector<HTMLElement>('[data-role="ls-mode-nav"]');
    const lsProgress = this.root.querySelector<HTMLElement>('[data-role="ls-progress-pill"]');
    const lsMuteBtn = this.root.querySelector<HTMLButtonElement>('[data-role="ls-mute-btn"]');
    if (lsLevelNav) lsLevelNav.hidden = !isPackMode;
    if (lsModeNav) lsModeNav.hidden = isPackMode;
    if (lsProgress) {
      lsProgress.textContent = `${this.completedWordIds.size}/${this.puzzle.words.length}词`;
    }
    if (lsMuteBtn) {
      lsMuteBtn.innerHTML = this.save.muted ? ICONS.soundOff : ICONS.soundOn;
      lsMuteBtn.classList.toggle('is-muted', this.save.muted);
    }
    if (isPackMode) {
      const progress = getPackProgress(this.save, this.puzzle.packId);
      const lsLvLabel = this.root.querySelector<HTMLElement>('[data-role="ls-level-label"]');
      if (lsLvLabel) lsLvLabel.textContent = `第${this.puzzle.level}关`;
      const lsPrev = lsLevelNav?.querySelector<HTMLButtonElement>('[data-action="prev-level"]');
      const lsNext = lsLevelNav?.querySelector<HTMLButtonElement>('[data-action="next-level"]');
      if (lsPrev) lsPrev.disabled = this.puzzle.level <= 1;
      if (lsNext) lsNext.disabled = this.puzzle.level >= progress.unlockedLevel;
    } else {
      const lsModePill = this.root.querySelector<HTMLElement>('[data-role="ls-mode-pill"]');
      if (lsModePill) {
        lsModePill.textContent =
          this.mode === 'daily'
            ? formatShortDate(this.dailyDateKey)
            : this.mode === 'rush'
              ? `飞花·${this.rush?.round ?? 1}`
              : '雅卷';
      }
    }

    this.renderFullscreenState();
  }

  private renderBoardHeader(): void {
    const sealEl = this.root.querySelector<HTMLElement>('[data-role="board-pack-seal"]');
    const titleEl = this.root.querySelector<HTMLElement>('[data-role="board-stage-title"]');
    const milestoneEl = this.root.querySelector<HTMLElement>('[data-role="board-milestone-tag"]');
    const counterEl = this.root.querySelector<HTMLElement>('[data-role="board-word-counter"]');

    if (counterEl) {
      counterEl.textContent = `${this.completedWordIds.size} / ${this.puzzle.words.length} 词`;
    }

    if (this.mode === 'daily') {
      if (sealEl) {
        sealEl.textContent = '日';
        sealEl.dataset.tone = 'seal';
      }
      if (titleEl) titleEl.textContent = `每日一卷 · ${formatShortDate(this.dailyDateKey)}`;
      if (milestoneEl) milestoneEl.hidden = true;
    } else if (this.mode === 'scroll' && this.activeScrollId) {
      const sc = getThemedScroll(this.activeScrollId);
      if (sealEl) {
        sealEl.textContent = sc?.sealChar ?? '卷';
        sealEl.dataset.tone = sc?.tone ?? 'seal';
      }
      if (titleEl) {
        titleEl.textContent = sc
          ? `《${sc.title}》· 第${CN_CHAPTER_NUMS[this.activeScrollChapter] ?? this.activeScrollChapter}回`
          : '主题雅卷';
      }
      if (milestoneEl) milestoneEl.hidden = true;
    } else if (this.mode === 'rush' && this.rush) {
      if (sealEl) {
        sealEl.textContent = '试';
        sealEl.dataset.tone = 'seal';
      }
      if (titleEl) titleEl.textContent = `飞花雅试 · 第 ${this.rush.round} 卷`;
      if (milestoneEl) milestoneEl.hidden = true;
    } else {
      const pack = getWordPack(this.save.activePackId);
      if (sealEl) {
        sealEl.textContent = pack.shortName.slice(0, 1);
        sealEl.dataset.tone = pack.tone ?? 'jade';
      }
      if (titleEl) titleEl.textContent = `${pack.name} · 第 ${this.puzzle.level} 关`;
      if (milestoneEl) milestoneEl.hidden = !isMilestoneLevel(this.puzzle.level);
    }

    this.renderComboRibbon();
    this.renderRushHud();
  }

  private renderComboRibbon(): void {
    const el = this.root.querySelector<HTMLElement>('[data-role="combo-ribbon"]');
    if (!el) return;
    if (!this.lastComboBanner) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.textContent = `${this.lastComboBanner.title} · ${this.lastComboBanner.combo}连`;
  }

  private renderRushHud(): void {
    const hud = this.root.querySelector<HTMLElement>('[data-role="rush-hud"]');
    const counter = this.root.querySelector<HTMLElement>('[data-role="board-word-counter"]');
    if (!hud) return;
    const isRush = this.mode === 'rush' && this.rush !== null;
    hud.hidden = !isRush;
    if (counter) counter.hidden = isRush;
    if (!isRush || !this.rush) return;

    const timerEl = hud.querySelector<HTMLElement>('[data-role="rush-timer"]');
    const scoreEl = hud.querySelector<HTMLElement>('[data-role="rush-score"]');
    const mm = String(Math.floor(this.rush.timeLeft / 60)).padStart(2, '0');
    const ss = String(this.rush.timeLeft % 60).padStart(2, '0');
    if (timerEl) {
      timerEl.innerHTML = `${ICONS.clock} ${mm}:${ss}`;
      timerEl.classList.toggle('is-urgent', this.rush.timeLeft <= 12);
    }
    if (scoreEl) {
      scoreEl.innerHTML = `${ICONS.flame} ${this.rush.score}`;
    }
  }

  private renderDeskLedger(): void {
    const artText = this.root.querySelector<HTMLElement>('[data-role="desk-artifacts-text"]');
    const coinsText = this.root.querySelector<HTMLElement>('[data-role="desk-coins-text"]');
    const hintsText = this.root.querySelector<HTMLElement>('[data-role="desk-hints-text"]');

    if (artText) {
      const names = this.save.equippedStudyItems
        .map((id) => getStudyItem(id)?.name)
        .filter((n): n is string => Boolean(n));
      artText.textContent = names.length > 0 ? names.slice(0, 2).join(' · ') : '兰亭书斋';
    }
    if (coinsText) {
      coinsText.textContent = `${this.save.coins} 币`;
    }
    if (hintsText) {
      hintsText.textContent = `${this.save.hints} 锦囊`;
    }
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
        if (iconEl) iconEl.innerHTML = iconSvg;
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
      ? this.puzzle.words.find(
          (w) => w.id === this.inspectedSolvedWordId && this.completedWordIds.has(w.id)
        )
      : null;

    if (inspectedWord) {
      const meta = getPackMeta(inspectedWord.packId);
      const isFav = this.save.favorites.includes(inspectedWord.entry.text);
      const originLine = inspectedWord.entry.origin
        ? `<div class="clue-origin-footnote">—— ${escapeHtml(inspectedWord.entry.origin)}</div>`
        : inspectedWord.entry.tag
          ? `<div class="clue-origin-footnote">题类 · ${escapeHtml(inspectedWord.entry.tag)}</div>`
          : '';
      card.classList.add('is-solved-view');
      card.innerHTML = `
        <div class="clue-head">
          <div class="clue-title-wrap">
            <span class="clue-word-title">${escapeHtml(inspectedWord.entry.text)}</span>
            <span class="cat-seal-tag is-${meta.tone}">${escapeHtml(meta.label)}</span>
          </div>
          <div class="clue-head-right">
            <button type="button" class="clue-icon-btn ${isFav ? 'is-fav' : ''}" data-fav-word="${escapeHtml(inspectedWord.entry.text)}" data-tip="${isFav ? '取消心头好收藏' : '纳入词簿心头好'}" aria-label="收藏词条">
              ${isFav ? ICONS.starFilled : ICONS.star}
            </button>
            <span class="clue-progress-text tnum">${solvedCount}/${totalWords}</span>
          </div>
        </div>
        <p class="clue-meaning-prose">${escapeHtml(inspectedWord.entry.meaning)}</p>
        ${originLine}
      `;
      return;
    }

    card.classList.remove('is-solved-view');
    const activeWord = this.getActiveWord();
    if (!activeWord) {
      card.innerHTML = `
        <div class="clue-head">
          <div class="clue-title-wrap">
            <span class="cat-seal-tag is-jade">完卷</span>
            <span class="clue-summary-text">本卷全部词条已圆满落墨</span>
          </div>
          <span class="clue-progress-text tnum">${solvedCount}/${totalWords}</span>
        </div>
      `;
      return;
    }

    const meta = getPackMeta(activeWord.packId);
    const keys = this.getWordCellKeys(activeWord);
    let filledCount = 0;
    const revealedChars = new Set<string>();
    const slotChips = keys
      .map((k) => {
        const ch = this.getPlacedChar(k);
        const cell = this.puzzle.cells[k];
        if (ch) {
          filledCount++;
          if (cell.prefilled || ch === cell.solution) revealedChars.add(ch);
        }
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
    const showMeaning =
      this.save.clueMode === 'meaning' || this.peekClueWordId === activeWord.id;
    const maskedMeaning = buildMaskedMeaning(
      activeWord.entry.text,
      activeWord.entry.meaning,
      revealedChars
    );
    const originHint = activeWord.entry.origin
      ? `<span class="clue-riddle-origin">${escapeHtml(activeWord.entry.origin)}</span>`
      : activeWord.entry.tag
        ? `<span class="clue-riddle-origin">${escapeHtml(activeWord.entry.tag)}</span>`
        : '';

    const riddleBlockHtml = showMeaning
      ? `
        <div class="clue-riddle-box">
          <p class="clue-riddle-text">${escapeHtml(maskedMeaning)}</p>
          ${originHint}
        </div>
      `
      : `
        <div class="clue-riddle-box is-hidden-mode">
          <span class="clue-hidden-note">隐谜自考中 · 观字寻脉</span>
          <button type="button" class="clue-peek-btn" data-action="peek-clue">略观谜面</button>
        </div>
      `;

    card.innerHTML = `
      <div class="clue-head">
        <div class="clue-title-wrap">
          <span class="clue-dir-meta">${dirText} · <span class="tnum">${activeWord.length}</span>字</span>
          <span class="clue-sep" aria-hidden="true">·</span>
          <span class="cat-seal-tag is-${meta.tone}">${escapeHtml(meta.label)}</span>
        </div>
        <div class="clue-head-right">
          <button type="button" class="clue-mode-toggle" data-action="toggle-clue-mode" data-tip="${this.save.clueMode === 'meaning' ? '切至隐谜自考（纯盘面盲填）' : '切至读义猜词（展示脱敏释义谜面）'}">
            <span class="clue-mode-icon">${this.save.clueMode === 'meaning' ? ICONS.eye : ICONS.eyeOff}</span>
            <span>${this.save.clueMode === 'meaning' ? '显谜' : '隐谜'}</span>
          </button>
          <span class="clue-progress-text tnum">${solvedCount}/${totalWords}</span>
        </div>
      </div>
      <div class="clue-pattern-row">
        <div class="clue-slots" aria-label="当前词条填空进度">${slotChips}</div>
        <span class="clue-fill-stat tnum">已填 ${filledCount}/${activeWord.length}</span>
      </div>
      ${riddleBlockHtml}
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
            ? `<span class="cell-dir-badge" aria-hidden="true">${activeWord.dir === 'H' ? '横' : '纵'}</span>`
            : '';

        const ariaLabel = cell.prefilled
          ? `第${r + 1}行第${c + 1}列，固定字${cell.solution}`
          : placedChar
            ? `第${r + 1}行第${c + 1}列，已填${placedChar}${isWrong ? '（有误，点击可退回）' : ''}`
            : `第${r + 1}行第${c + 1}列，空格`;

        parts.push(
          `<button type="button" class="${classes.join(' ')}" data-cell-key="${key}"${styleAttr} aria-label="${ariaLabel}">${placedChar ? escapeHtml(placedChar) : ''}${dirBadge}</button>`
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
    const padX = (parseFloat(styles.paddingLeft) || 16) + (parseFloat(styles.paddingRight) || 16);
    const padY = (parseFloat(styles.paddingTop) || 16) + (parseFloat(styles.paddingBottom) || 16);
    const headerEl = frame.querySelector<HTMLElement>('[data-role="board-scroll-header"]');
    const headerH = headerEl ? headerEl.offsetHeight + 12 : 36;

    const availW = Math.max(180, frame.clientWidth - padX - 8);
    const availH = Math.max(160, frame.clientHeight - padY - headerH - 8);

    const isCompactViewport = window.innerWidth <= 860 || window.innerHeight <= 700;
    const maxDim = Math.max(this.puzzle.cols, this.puzzle.rows);
    const gap = isCompactViewport ? (maxDim >= 8 ? 3 : 4) : maxDim >= 9 ? 5 : 7;

    const maxByW = Math.floor((availW - gap * (this.puzzle.cols - 1)) / this.puzzle.cols);
    const maxByH = Math.floor((availH - gap * (this.puzzle.rows - 1)) / this.puzzle.rows);

    const scaleCap = isCompactViewport
      ? this.save.fontSize === 'xlarge'
        ? 78
        : this.save.fontSize === 'large'
          ? 72
          : 64
      : this.save.fontSize === 'xlarge'
        ? 96
        : this.save.fontSize === 'large'
          ? 88
          : 78;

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
        return `<button type="button" class="candidate-tile ${used ? 'is-used' : ''}" data-tile-id="${tile.tileId}" ${used ? 'disabled' : ''} aria-label="候选活字 ${escapeHtml(tile.char)}">${escapeHtml(tile.char)}</button>`;
      })
      .join('');
  }

  private renderToolsState(): void {
    const done = this.isPuzzleComplete();
    const hasWrong = this.puzzle.blankKeys.some(
      (k) =>
        this.placements[k] &&
        !this.isCellLocked(k) &&
        this.getPlacedChar(k) !== this.puzzle.cells[k].solution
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
    clearBtn.classList.toggle('has-wrong', hasWrong);
    resetBtn.disabled = !hasAnyPlaced;
    if (lsResetBtn) lsResetBtn.disabled = !hasAnyPlaced;

    hintBtn.dataset.tip = `消耗 ${HINT_CHAR_COST} 枚提示锦囊填入焦点格（快捷键 H）\n余 ${this.save.hints} 枚 · 墨韵币 ${this.save.coins}/${COINS_PER_HINT}`;
    revealBtn.dataset.tip = `消耗 ${REVEAL_WORD_COST} 枚提示锦囊揭示当前整词\n余 ${this.save.hints} 枚提示锦囊`;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
