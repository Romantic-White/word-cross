import type {
  FeihuaProgressState,
  LevelRating,
  SaveData,
  ScrollProgressState,
} from '../types.ts';
import { THEMED_SCROLLS, type ThemedScrollDef } from '../data/scrolls.ts';
import {
  FEIHUA_CHARS,
  getFeihuaMasteredCount,
  getFeihuaTotalTiersCleared,
  type FeihuaCharDef,
} from '../data/feihua.ts';
import {
  canClaimDailyQuestsBonus,
  claimDailyQuest,
  claimDailyQuestsBonus,
  DAILY_QUEST_ALL_CLEAR_COINS,
  DAILY_QUEST_ALL_CLEAR_HINTS,
  drawDailyFortune,
  ensureDailyQuestsState,
  getClaimableDailyQuestsCount,
  getTodayQuests,
  hasDrawnTodayFortune,
  type FortuneGrade,
  type FortuneSlipResult,
} from '../data/dailyQuests.ts';
import { getWordPack } from '../data/registry.ts';
import { getStudyItem } from '../data/studyItems.ts';
import { persistSaveData } from '../storage/save.ts';
import {
  COINS_PER_DAILY,
  computeDailyStreak,
  DAILY_BONUS_HINTS,
  formatShortDate,
  getCompletedScrollsCount,
  getMonthCalendarCells,
  getTodayDateKey,
  getTotalScrollChaptersCleared,
  RATING_META,
  RUSH_INITIAL_SECONDS,
  RUSH_LEVEL_BONUS_SECONDS,
  RUSH_MISTAKE_PENALTY_SECONDS,
  RUSH_WORD_BONUS_SECONDS,
} from '../sim/progression.ts';
import { CORNER_ORNAMENT_SVG, ICONS, STUDY_BANNER_SVG } from './icons.ts';

export type ScrollsTab = 'scrolls' | 'feihua' | 'daily' | 'rush';

export interface ScrollsModalCallbacks {
  onStartScrollChapter: (scrollId: string, chapter: number) => void;
  onStartDailyDate: (dateKey: string) => void;
  onStartRush: () => void;
  onStartFeihuaTier?: (lingChar: string, tier: number) => void;
  onShareFortune?: (result: FortuneSlipResult) => void;
  onSaveChanged?: () => void;
  onToast?: (msg: string) => void;
  onPlaySealSound?: () => void;
  onPlayAchievementSound?: () => void;
}

const CHAPTER_NUMERALS = ['一', '二', '三', '四', '五'] as const;
const CHAPTER_FORMAL_LABELS = ['第壹回', '第贰回', '第叁回', '第肆回', '第伍回'] as const;
const TIER_FORMAL_LABELS = ['第壹阶', '第贰阶', '第叁阶', '第肆阶', '第伍阶'] as const;
const WEEKDAY_HEADERS = ['日', '一', '二', '三', '四', '五', '六'] as const;
const MIN_CALENDAR_YEAR = 2020;
const STYLE_ELEMENT_ID = 'wc-scrolls-modal-styles';

const RUSH_BANNER_SVG = STUDY_BANNER_SVG.replace(/wc-study-banner-/g, 'wc-rush-banner-');

/** 飞花雅令书签图标：工笔五瓣疏梅 */
const FEIHUA_TAB_ICON_SVG = `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="2.1"/><path d="M12 9.9c-2.2-1.8-2.2-5.4 0-6.2 2.2.8 2.2 4.4 0 6.2z"/><path d="M14 11.3c1-2.6 4.4-3.7 5.8-1.9-.1 2.3-3.5 3.4-5.8 1.9z"/><path d="M13.2 13.7c2.7.2 4.8 3 3.5 5-2.2.6-4.3-2.2-3.5-5z"/><path d="M10.8 13.7c.8 2.8-1.3 5.6-3.5 5-1.3-2 .8-4.8 3.5-5z"/><path d="M10 11.3c-2.3 1.5-5.7.4-5.8-1.9 1.4-1.8 4.8-.7 5.8 1.9z"/></svg>`;

/** 礼匣图标：宋式漆盒 */
const GIFT_BOX_ICON_SVG = `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.8" y="9.2" width="16.4" height="11" rx="1.8"/><path d="M3 6.2h18v3H3z"/><path d="M12 6.2v14"/><path d="M12 6.2c-.8-1.8-2.6-2.7-4-2.1-1.1.5-1.2 1.8.2 2.1H12z"/><path d="M12 6.2c.8-1.8 2.6-2.7 4-2.1 1.1.5 1.2 1.8-.2 2.1H12z"/></svg>`;

/** 书签留念图标：宣纸雅笺配流苏 */
const BOOKMARK_SHARE_ICON_SVG = `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3.8h10a1.4 1.4 0 0 1 1.4 1.4v15.4l-6.4-3.4-6.4 3.4V5.2A1.4 1.4 0 0 1 7 3.8z"/><path d="M10 8.2h4M10 11.6h4"/></svg>`;

/** 墨香竹筒工笔插画（48×48，基于 CSS 变量适配四时主题） */
const FORTUNE_TUBE_SVG = `<svg viewBox="0 0 48 48" width="48" height="48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <ellipse cx="24" cy="43.2" rx="13" ry="2.6" fill="var(--ink-primary)" fill-opacity="0.1"/>
  <path d="M18.6 18.8l-3.4-10.6c-.3-.9.2-1.9 1.1-2.2.9-.3 1.9.2 2.2 1.1l3.4 10.8" fill="var(--paper-card)" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.35" stroke-linejoin="round"/>
  <path d="M15.8 10.6l2.4-.8" stroke="var(--seal-red)" stroke-opacity="0.85" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M22.2 17.8V6.2c0-1 .8-1.8 1.8-1.8s1.8.8 1.8 1.8v11.6" fill="var(--paper-card)" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.35" stroke-linejoin="round"/>
  <path d="M22.6 8.2h2.8" stroke="var(--seal-red)" stroke-opacity="0.9" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M26.2 17.8l3.6-9.8c.3-.9 1.3-1.4 2.2-1 .9.3 1.3 1.3 1 2.2l-3.4 9.6" fill="var(--paper-card)" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.35" stroke-linejoin="round"/>
  <path d="M29.4 10.4l2.4.9" stroke="var(--gold)" stroke-opacity="0.9" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M13.5 18.4h21v21.4c0 1.8-4.7 3.2-10.5 3.2s-10.5-1.4-10.5-3.2V18.4z" fill="var(--paper-surface)"/>
  <path d="M13.5 18.4h21v21.4c0 1.8-4.7 3.2-10.5 3.2s-10.5-1.4-10.5-3.2V18.4z" fill="var(--gold)" fill-opacity="0.2" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.45" stroke-linejoin="round"/>
  <ellipse cx="24" cy="18.4" rx="10.5" ry="3.1" fill="var(--paper-card)" stroke="var(--ink-primary)" stroke-opacity="0.84" stroke-width="1.4"/>
  <ellipse cx="24" cy="18.5" rx="7.6" ry="1.8" fill="var(--ink-primary)" fill-opacity="0.16"/>
  <path d="M13.6 29.4c3.4 1.5 17.4 1.5 20.8 0" stroke="var(--ink-primary)" stroke-opacity="0.56" stroke-width="1.2"/>
  <rect x="20.4" y="23.4" width="7.2" height="12.6" rx="1.2" fill="var(--seal-red)" fill-opacity="0.86"/>
  <path d="M22.8 26.8h2.4M24 25.6v7.6M22.5 31.4h3" stroke="var(--paper-card)" stroke-opacity="0.92" stroke-width="1.05" stroke-linecap="round"/>
</svg>`;

const TAB_DEFS: readonly {
  readonly id: ScrollsTab;
  readonly label: string;
  readonly icon: string;
}[] = [
  { id: 'scrolls', label: '主题雅卷', icon: ICONS.scroll },
  { id: 'feihua', label: '飞花雅令', icon: FEIHUA_TAB_ICON_SVG },
  { id: 'daily', label: '每日签录', icon: ICONS.calendar },
  { id: 'rush', label: '飞花雅试', icon: ICONS.flame },
];

export class ScrollsModal {
  private backdrop: HTMLDivElement;
  private getSave: () => SaveData;
  private callbacks: ScrollsModalCallbacks;
  private activeTab: ScrollsTab = 'scrolls';
  private viewYear: number;
  private viewMonth: number;
  private justDrewFortune = false;

  constructor(
    root: HTMLElement,
    getSave: () => SaveData,
    callbacks: ScrollsModalCallbacks
  ) {
    this.getSave = getSave;
    this.callbacks = callbacks;

    const now = new Date();
    this.viewYear = now.getFullYear();
    this.viewMonth = now.getMonth() + 1;

    ensureScrollsModalStyles();

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.setAttribute('aria-label', '雅卷游历');

    const tabsHtml = TAB_DEFS.map(
      (tab) => `
        <button
          type="button"
          class="scrolls-tab-btn"
          role="tab"
          aria-selected="false"
          data-scrolls-tab="${tab.id}"
        >
          <span class="scrolls-tab-icon" aria-hidden="true">${tab.icon}</span>
          <span class="scrolls-tab-label">${tab.label}</span>
          ${
            tab.id === 'daily'
              ? '<span class="scrolls-tab-dot" data-role="daily-tab-dot" aria-hidden="true" hidden></span>'
              : ''
          }
        </button>
      `
    ).join('');

    this.backdrop.innerHTML = `
      <div class="modal-card scrolls-modal-card">
        <div class="modal-header scrolls-modal-header">
          <div class="scrolls-header-title-wrap">
            <h2 class="modal-title">
              <span class="scrolls-seal-emblem scrolls-header-seal" aria-hidden="true">卷</span>
              <span>雅卷游历</span>
            </h2>
            <span class="scrolls-header-sub">主题雅卷 · 飞花雅令 · 每日签录 · 飞花雅试</span>
          </div>
          <button
            type="button"
            class="modal-close-btn scrolls-close-btn"
            data-scrolls-action="close"
            data-tip="关闭雅卷游历"
            aria-label="关闭雅卷游历"
          >${ICONS.close}</button>
        </div>

        <nav class="scrolls-tabs-bar" role="tablist" aria-label="雅卷游历分类">
          ${tabsHtml}
        </nav>

        <div class="modal-body scrolls-modal-body" role="tabpanel" data-role="scrolls-body"></div>
      </div>
    `;

    root.appendChild(this.backdrop);
    this.bindEvents();
  }

  open(initialTab?: ScrollsTab): void {
    if (initialTab) {
      this.activeTab = initialTab;
    }
    this.justDrewFortune = false;
    const now = new Date();
    this.viewYear = now.getFullYear();
    this.viewMonth = now.getMonth() + 1;

    this.render();
    this.backdrop.classList.add('is-open');

    const body = this.backdrop.querySelector<HTMLDivElement>('[data-role="scrolls-body"]');
    if (body) body.scrollTop = 0;
  }

  close(): void {
    this.backdrop.classList.remove('is-open');
  }

  isOpen(): boolean {
    return this.backdrop.classList.contains('is-open');
  }

  private bindEvents(): void {
    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) {
        this.close();
        return;
      }

      const target = e.target as HTMLElement;

      if (target.closest('[data-scrolls-action="close"]')) {
        this.close();
        return;
      }

      const tabBtn = target.closest<HTMLButtonElement>('[data-scrolls-tab]');
      if (tabBtn && tabBtn.dataset.scrollsTab) {
        const nextTab = tabBtn.dataset.scrollsTab as ScrollsTab;
        if (nextTab !== this.activeTab) {
          this.activeTab = nextTab;
          this.justDrewFortune = false;
          if (nextTab === 'daily') {
            this.clampCalendarToToday();
          }
          this.render();
          const body = this.backdrop.querySelector<HTMLDivElement>('[data-role="scrolls-body"]');
          if (body) body.scrollTop = 0;
        }
        return;
      }

      const chapBtn = target.closest<HTMLButtonElement>('[data-scroll-id][data-scroll-chapter]');
      if (chapBtn && !chapBtn.disabled) {
        const scrollId = chapBtn.dataset.scrollId ?? '';
        const chapter = Number(chapBtn.dataset.scrollChapter);
        if (scrollId && Number.isInteger(chapter) && chapter >= 1) {
          this.close();
          this.callbacks.onStartScrollChapter(scrollId, chapter);
        }
        return;
      }

      const feihuaBtn = target.closest<HTMLButtonElement>('[data-feihua-char][data-feihua-tier]');
      if (feihuaBtn && !feihuaBtn.disabled) {
        const lingChar = feihuaBtn.dataset.feihuaChar ?? '';
        const tier = Number(feihuaBtn.dataset.feihuaTier);
        if (lingChar && Number.isInteger(tier) && tier >= 1) {
          this.close();
          this.callbacks.onStartFeihuaTier?.(lingChar, tier);
        }
        return;
      }

      const questClaimBtn = target.closest<HTMLButtonElement>('[data-quest-claim]');
      if (questClaimBtn && !questClaimBtn.disabled) {
        const questId = questClaimBtn.dataset.questClaim ?? '';
        if (questId) {
          this.handleClaimDailyQuest(questId);
        }
        return;
      }

      const dailyBtn = target.closest<HTMLButtonElement>('[data-daily-date]');
      if (dailyBtn && !dailyBtn.disabled) {
        const dateKey = dailyBtn.dataset.dailyDate ?? '';
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
          this.close();
          this.callbacks.onStartDailyDate(dateKey);
        }
        return;
      }

      const actionBtn = target.closest<HTMLButtonElement>('[data-scrolls-action]');
      if (!actionBtn || actionBtn.disabled) return;

      switch (actionBtn.dataset.scrollsAction) {
        case 'prev-month':
          this.stepMonth(-1);
          break;
        case 'next-month':
          this.stepMonth(1);
          break;
        case 'start-rush':
          this.close();
          this.callbacks.onStartRush();
          break;
        case 'draw-fortune':
          this.handleDrawFortune();
          break;
        case 'share-fortune':
          this.handleShareFortune();
          break;
        case 'claim-quests-bonus':
          this.handleClaimQuestsBonus();
          break;
      }
    });
  }

  private handleDrawFortune(): void {
    const save = this.getSave();
    const todayKey = getTodayDateKey();
    const result = drawDailyFortune(save, getWordPack('mixed').entries, todayKey);
    persistSaveData(save);
    this.justDrewFortune = true;
    this.callbacks.onPlaySealSound?.();
    this.callbacks.onSaveChanged?.();

    if (!result.alreadyDrawn) {
      const rewardParts: string[] = [`+${result.rewardCoins} 墨韵币`];
      if (result.rewardHints > 0) {
        rewardParts.push(`+${result.rewardHints} 锦囊`);
      }
      if ((result.convertedHints ?? 0) > 0) {
        rewardParts.push(`满额换得 +${result.convertedHints} 锦囊`);
      }
      this.callbacks.onToast?.(`喜得「${result.grade}」，获赠 ${rewardParts.join('、')}`);
    }

    this.render(true);
  }

  private handleShareFortune(): void {
    const save = this.getSave();
    const todayKey = getTodayDateKey();
    if (!hasDrawnTodayFortune(save, todayKey)) return;
    const result = drawDailyFortune(save, getWordPack('mixed').entries, todayKey);
    this.callbacks.onShareFortune?.(result);
  }

  private handleClaimDailyQuest(questId: string): void {
    const save = this.getSave();
    const todayKey = getTodayDateKey();
    const res = claimDailyQuest(save, questId, todayKey);
    if (!res.ok) return;

    persistSaveData(save);
    this.callbacks.onPlaySealSound?.();
    this.callbacks.onSaveChanged?.();

    const parts: string[] = [];
    if (res.coins > 0) parts.push(`+${res.coins} 墨韵币`);
    if (res.hints > 0) parts.push(`+${res.hints} 锦囊`);
    if (res.convertedHints > 0) parts.push(`满额换得 +${res.convertedHints} 锦囊`);
    this.callbacks.onToast?.(`日课领赏：${parts.join('、')}`);

    this.render(true);
  }

  private handleClaimQuestsBonus(): void {
    const save = this.getSave();
    const todayKey = getTodayDateKey();
    const res = claimDailyQuestsBonus(save, todayKey);
    if (!res.ok) return;

    persistSaveData(save);
    this.callbacks.onPlayAchievementSound?.();
    this.callbacks.onSaveChanged?.();

    const parts: string[] = [];
    if (res.coins > 0) parts.push(`+${res.coins} 墨韵币`);
    if (res.hints > 0) parts.push(`+${res.hints} 锦囊`);
    if (res.convertedHints > 0) parts.push(`满额换得 +${res.convertedHints} 锦囊`);
    this.callbacks.onToast?.(`开启日课圆满礼匣：${parts.join('、')}`);

    this.render(true);
  }

  private clampCalendarToToday(): void {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1;
    if (this.viewYear > curYear || (this.viewYear === curYear && this.viewMonth > curMonth)) {
      this.viewYear = curYear;
      this.viewMonth = curMonth;
    }
  }

  private stepMonth(delta: -1 | 1): void {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1;

    let nextYear = this.viewYear;
    let nextMonth = this.viewMonth + delta;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }

    if (nextYear < MIN_CALENDAR_YEAR) return;
    if (nextYear > curYear || (nextYear === curYear && nextMonth > curMonth)) return;

    this.viewYear = nextYear;
    this.viewMonth = nextMonth;
    this.render(true);
  }

  private updateDailyTabBadge(save: SaveData): void {
    const todayKey = getTodayDateKey();
    const hasPendingFortune = !hasDrawnTodayFortune(save, todayKey);
    const claimableQuests = getClaimableDailyQuestsCount(save, todayKey);
    const showDot = hasPendingFortune || claimableQuests > 0;

    const dot = this.backdrop.querySelector<HTMLSpanElement>('[data-role="daily-tab-dot"]');
    if (dot) {
      dot.hidden = !showDot;
    }

    const dailyTabBtn = this.backdrop.querySelector<HTMLButtonElement>('[data-scrolls-tab="daily"]');
    if (dailyTabBtn) {
      dailyTabBtn.setAttribute(
        'aria-label',
        showDot ? '每日签录（今日有待摇吉签或可领日课）' : '每日签录'
      );
    }
  }

  private render(preserveScroll = false): void {
    const save = this.getSave();

    const tabBtns = this.backdrop.querySelectorAll<HTMLButtonElement>('[data-scrolls-tab]');
    tabBtns.forEach((btn) => {
      const active = btn.dataset.scrollsTab === this.activeTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    const body = this.backdrop.querySelector<HTMLDivElement>('[data-role="scrolls-body"]');
    if (!body) return;

    const prevScrollTop = preserveScroll ? body.scrollTop : 0;

    switch (this.activeTab) {
      case 'scrolls':
        body.innerHTML = this.renderScrollsTab(save);
        break;
      case 'feihua':
        body.innerHTML = this.renderFeihuaTab(save);
        break;
      case 'daily':
        body.innerHTML = this.renderDailyTab(save);
        break;
      case 'rush':
        body.innerHTML = this.renderRushTab(save);
        break;
    }

    this.updateDailyTabBadge(save);

    if (preserveScroll) {
      body.scrollTop = prevScrollTop;
    }
    this.justDrewFortune = false;
  }

  private renderScrollsTab(save: SaveData): string {
    const totalScrolls = THEMED_SCROLLS.length;
    const totalChapters = THEMED_SCROLLS.reduce((sum, s) => sum + s.chapters, 0);
    const completedScrolls = Math.min(totalScrolls, getCompletedScrollsCount(save));
    const clearedChapters = Math.min(totalChapters, getTotalScrollChaptersCleared(save));
    const pct = totalChapters > 0 ? Math.min(100, (clearedChapters / totalChapters) * 100) : 0;

    const cardsHtml = THEMED_SCROLLS.map((scroll) => this.renderScrollCard(scroll, save)).join('');

    return `
      <section class="scrolls-overview-bar" aria-label="雅卷总览">
        <div class="scrolls-overview-row">
          <div class="scrolls-overview-stats">
            <span>已完成 <strong class="tnum">${completedScrolls}</strong> / <span class="tnum">${totalScrolls}</span> 卷</span>
            <span class="scrolls-sep" aria-hidden="true">·</span>
            <span>累计通关 <strong class="tnum">${clearedChapters}</strong> / <span class="tnum">${totalChapters}</span> 关</span>
          </div>
          <span class="scrolls-overview-note">每卷五回 · 逐回展卷</span>
        </div>
        <div class="scrolls-overview-track" aria-hidden="true">
          <div class="scrolls-overview-fill" style="width:${pct.toFixed(1)}%"></div>
        </div>
      </section>

      <div class="scrolls-folio-list" aria-label="主题雅卷目录">
        ${cardsHtml}
      </div>
    `;
  }

  private renderScrollCard(scroll: ThemedScrollDef, save: SaveData): string {
    const progress = readScrollProgress(save, scroll.id);
    const completedSet = new Set<number>(progress.completedChapters);
    const maxCompleted =
      progress.completedChapters.length > 0 ? Math.max(...progress.completedChapters) : 0;
    const unlockedLimit = Math.min(
      scroll.chapters,
      Math.max(1, progress.unlockedChapter, maxCompleted + 1)
    );
    const isFinished = completedSet.size >= scroll.chapters;

    const studyItem = scroll.rewardStudyItemId ? getStudyItem(scroll.rewardStudyItemId) : undefined;
    const artifactHtml = studyItem
      ? `
          <span class="scrolls-sep" aria-hidden="true">·</span>
          <span class="scroll-reward-artifact">
            <span class="scroll-inline-icon" aria-hidden="true">${ICONS.sparkle}</span>
            <span>通卷赠雅器 · ${escapeHtml(studyItem.name)}</span>
          </span>
        `
      : '';

    const finishedStampHtml = isFinished
      ? `<div class="scroll-complete-stamp" aria-label="已完卷">完卷</div>`
      : '';

    const chaptersHtml = Array.from({ length: scroll.chapters }, (_, idx) => {
      const chapter = idx + 1;
      const numeral = CHAPTER_NUMERALS[idx] ?? String(chapter);
      const formal = CHAPTER_FORMAL_LABELS[idx] ?? `第${numeral}回`;
      const isCompleted = completedSet.has(chapter);
      const isUnlocked = isCompleted || chapter <= unlockedLimit;
      const isCurrent = !isCompleted && isUnlocked && chapter === unlockedLimit;

      if (isCompleted) {
        const rating: LevelRating = progress.ratings[chapter] ?? 'ya';
        const ratingInfo = RATING_META[rating];
        const tip = `《${scroll.title}》${formal} · ${ratingInfo.label}（点击重温）`;
        return `
          <button
            type="button"
            class="scroll-chap-btn is-completed"
            data-scroll-id="${escapeHtml(scroll.id)}"
            data-scroll-chapter="${chapter}"
            data-tip="${escapeHtml(tip)}"
            aria-label="${escapeHtml(tip)}"
          >
            <span class="scroll-chap-name">第<strong class="scroll-chap-num">${numeral}</strong>回</span>
            <span class="scroll-rating-seal is-${rating}" aria-hidden="true">${ratingInfo.seal}</span>
          </button>
        `;
      }

      if (isUnlocked) {
        const tip = `《${scroll.title}》${formal} · 点击展卷挑战`;
        return `
          <button
            type="button"
            class="scroll-chap-btn ${isCurrent ? 'is-current' : 'is-unlocked'}"
            data-scroll-id="${escapeHtml(scroll.id)}"
            data-scroll-chapter="${chapter}"
            data-tip="${escapeHtml(tip)}"
            aria-label="${escapeHtml(tip)}"
          >
            <span class="scroll-chap-name">第<strong class="scroll-chap-num">${numeral}</strong>回</span>
            <span class="scroll-chap-go" aria-hidden="true">展卷</span>
          </button>
        `;
      }

      const lockedLabel = `《${scroll.title}》${formal} · 通关前一回后解锁`;
      return `
        <button
          type="button"
          class="scroll-chap-btn is-locked"
          disabled
          aria-label="${escapeHtml(lockedLabel)}"
        >
          <span class="scroll-chap-name">第<strong class="scroll-chap-num">${numeral}</strong>回</span>
          <span class="scroll-chap-lock" aria-hidden="true">${ICONS.lock}</span>
        </button>
      `;
    }).join('');

    return `
      <article class="scroll-card ${isFinished ? 'is-finished' : ''}" data-tone="${escapeHtml(scroll.tone)}">
        ${finishedStampHtml}
        <div class="scroll-card-main">
          <div class="scroll-seal-stamp" data-tone="${escapeHtml(scroll.tone)}" aria-hidden="true">
            ${escapeHtml(scroll.sealChar)}
          </div>
          <div class="scroll-card-body">
            <div class="scroll-title-line">
              <h3 class="scroll-title">《${escapeHtml(scroll.title)}》</h3>
              <span class="scroll-subtitle">${escapeHtml(scroll.subtitle)}</span>
            </div>
            <p class="scroll-epigraph">${escapeHtml(scroll.epigraph)}</p>
            <div class="scroll-reward-line">
              <span class="scroll-inline-icon" aria-hidden="true">${ICONS.award}</span>
              <span class="scroll-reward-label">通卷赠</span>
              <span class="scroll-reward-val"><strong class="tnum">${scroll.rewardCoins}</strong> 墨韵币</span>
              <span class="scrolls-sep" aria-hidden="true">·</span>
              <span class="scroll-reward-val"><strong class="tnum">${scroll.rewardHints}</strong> 锦囊</span>
              ${artifactHtml}
            </div>
          </div>
        </div>
        <div class="scroll-chapters-row" role="group" aria-label="${escapeHtml(`《${scroll.title}》五回目录`)}">
          ${chaptersHtml}
        </div>
      </article>
    `;
  }

  private renderFeihuaTab(save: SaveData): string {
    const totalChars = FEIHUA_CHARS.length;
    const totalTiers = FEIHUA_CHARS.reduce((sum, d) => sum + d.tiers, 0);
    const masteredChars = Math.min(totalChars, getFeihuaMasteredCount(save));
    const clearedTiers = Math.min(totalTiers, getFeihuaTotalTiersCleared(save));
    const pct = totalTiers > 0 ? Math.min(100, (clearedTiers / totalTiers) * 100) : 0;

    const cardsHtml = FEIHUA_CHARS.map((def) => this.renderFeihuaCard(def, save)).join('');

    return `
      <section class="scrolls-overview-bar feihua-overview-bar" aria-label="飞花雅令总览">
        <div class="scrolls-overview-row">
          <div class="scrolls-overview-stats">
            <span>已通令字 <strong class="tnum">${masteredChars}</strong> / <span class="tnum">${totalChars}</span> 字</span>
            <span class="scrolls-sep" aria-hidden="true">·</span>
            <span>累计通关 <strong class="tnum">${clearedTiers}</strong> / <span class="tnum">${totalTiers}</span> 阶</span>
          </div>
          <span class="scrolls-overview-note feihua-motto">一字贯全盘，百句绽飞花</span>
        </div>
        <div class="scrolls-overview-track" aria-hidden="true">
          <div class="scrolls-overview-fill feihua-overview-fill" style="width:${pct.toFixed(1)}%"></div>
        </div>
      </section>

      <div class="feihua-grid" aria-label="二十飞花令字目录">
        ${cardsHtml}
      </div>
    `;
  }

  private renderFeihuaCard(def: FeihuaCharDef, save: SaveData): string {
    const progress = readFeihuaProgress(save, def.char);
    const completedSet = new Set<number>(progress.completedTiers);
    const maxCompleted =
      progress.completedTiers.length > 0 ? Math.max(...progress.completedTiers) : 0;
    const unlockedLimit = Math.min(
      def.tiers,
      Math.max(1, progress.unlockedTier, maxCompleted + 1)
    );
    const isMastered = completedSet.size >= def.tiers;

    const masteredStampHtml = isMastered
      ? `<div class="feihua-mastered-stamp" aria-label="已通令">通令</div>`
      : '';

    const tiersHtml = Array.from({ length: def.tiers }, (_, idx) => {
      const tier = idx + 1;
      const numeral = CHAPTER_NUMERALS[idx] ?? String(tier);
      const formal = TIER_FORMAL_LABELS[idx] ?? `第${numeral}阶`;
      const isCompleted = completedSet.has(tier);
      const isUnlocked = isCompleted || tier <= unlockedLimit;
      const isCurrent = !isCompleted && isUnlocked && tier === unlockedLimit;

      if (isCompleted) {
        const rating: LevelRating = progress.ratings[tier] ?? 'ya';
        const ratingInfo = RATING_META[rating];
        const tip = `飞花「${def.char}」令 · ${formal} · ${ratingInfo.label}（点击重温）`;
        return `
          <button
            type="button"
            class="feihua-tier-btn is-completed"
            data-feihua-char="${escapeHtml(def.char)}"
            data-feihua-tier="${tier}"
            data-tip="${escapeHtml(tip)}"
            aria-label="${escapeHtml(tip)}"
          >
            <span class="feihua-tier-num">${numeral}</span>
            <span class="scroll-rating-seal is-${rating} feihua-rating-seal" aria-hidden="true">${ratingInfo.seal}</span>
          </button>
        `;
      }

      if (isUnlocked) {
        const tip = `飞花「${def.char}」令 · ${formal} · 点击接令挑战`;
        return `
          <button
            type="button"
            class="feihua-tier-btn ${isCurrent ? 'is-current' : 'is-unlocked'}"
            data-feihua-char="${escapeHtml(def.char)}"
            data-feihua-tier="${tier}"
            data-tip="${escapeHtml(tip)}"
            aria-label="${escapeHtml(tip)}"
          >
            <span class="feihua-tier-num">${numeral}</span>
            <span class="feihua-tier-go" aria-hidden="true">接令</span>
          </button>
        `;
      }

      const lockedLabel = `飞花「${def.char}」令 · ${formal} · 通关前一阶后解锁`;
      return `
        <button
          type="button"
          class="feihua-tier-btn is-locked"
          disabled
          aria-label="${escapeHtml(lockedLabel)}"
        >
          <span class="feihua-tier-num">${numeral}</span>
          <span class="feihua-tier-lock" aria-hidden="true">${ICONS.lock}</span>
        </button>
      `;
    }).join('');

    return `
      <article class="feihua-card ${isMastered ? 'is-mastered' : ''}" data-tone="${escapeHtml(def.tone)}">
        ${masteredStampHtml}
        <div class="feihua-card-main">
          <div class="feihua-seal-stamp" data-tone="${escapeHtml(def.tone)}" aria-hidden="true">
            <span class="feihua-seal-char">${escapeHtml(def.char)}</span>
          </div>
          <div class="feihua-card-body">
            <div class="feihua-title-line">
              <h3 class="feihua-title">${escapeHtml(def.title)}</h3>
              <span class="feihua-subtitle">${escapeHtml(def.subtitle)}</span>
            </div>
            <p class="feihua-epigraph">${escapeHtml(def.epigraph)}</p>
            <div class="feihua-reward-line">
              <span class="scroll-inline-icon" aria-hidden="true">${ICONS.award}</span>
              <span class="feihua-reward-label">通令</span>
              <span class="feihua-reward-val">+<strong class="tnum">${def.rewardCoins}</strong> 币</span>
              <span class="scrolls-sep" aria-hidden="true">·</span>
              <span class="feihua-reward-val">+<strong class="tnum">${def.rewardHints}</strong> 锦囊</span>
            </div>
          </div>
        </div>
        <div class="feihua-tiers-row" role="group" aria-label="${escapeHtml(`飞花「${def.char}」令五阶目录`)}">
          ${tiersHtml}
        </div>
      </article>
    `;
  }

  private renderDailyTab(save: SaveData): string {
    const now = new Date();
    const todayKey = getTodayDateKey(now);
    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1;

    this.clampCalendarToToday();

    const fortuneHtml = this.renderDailyFortuneSection(save, todayKey);
    const questsHtml = this.renderDailyQuestsSection(save, todayKey);

    const completedDates = save.daily.completedDates;
    const completedSet = new Set<string>(completedDates);
    const todayCompleted = completedSet.has(todayKey);
    const streak = computeDailyStreak(completedDates, todayKey);
    const totalDays = completedDates.length;

    const monthPrefix = `${this.viewYear}-${String(this.viewMonth).padStart(2, '0')}-`;
    let monthCompletedCount = 0;
    for (const d of completedSet) {
      if (d.startsWith(monthPrefix)) monthCompletedCount++;
    }

    const isAtCurrentMonth =
      this.viewYear > curYear || (this.viewYear === curYear && this.viewMonth >= curMonth);
    const isAtMinMonth = this.viewYear <= MIN_CALENDAR_YEAR && this.viewMonth <= 1;

    const weekdayHtml = WEEKDAY_HEADERS.map(
      (label) => `<div class="daily-cal-weekday" aria-hidden="true">${label}</div>`
    ).join('');

    const cells = getMonthCalendarCells(this.viewYear, this.viewMonth);
    const cellsHtml = cells
      .map((cell) => {
        if (!cell.dateKey || cell.day === null) {
          return `<div class="daily-cal-cell is-empty" aria-hidden="true"></div>`;
        }

        const dateKey = cell.dateKey;
        const isFuture = dateKey > todayKey;
        const isToday = dateKey === todayKey;
        const isCompleted = completedSet.has(dateKey);

        if (isFuture) {
          return `
            <button
              type="button"
              class="daily-cal-cell is-future"
              disabled
              aria-label="${escapeHtml(`${formatShortDate(dateKey)} 尚未开启`)}"
            >
              <span class="daily-cal-day tnum">${cell.day}</span>
            </button>
          `;
        }

        const classes = ['daily-cal-cell'];
        if (isToday) classes.push('is-today');
        if (isCompleted) classes.push('is-completed');
        else if (!isToday) classes.push('is-past-open');

        const tip = isToday
          ? isCompleted
            ? `${formatShortDate(dateKey)}（今日已阅 · 点击重温）`
            : `${formatShortDate(dateKey)}（今日佳卷 · 点击展卷）`
          : isCompleted
            ? `${formatShortDate(dateKey)}（已阅 · 点击重温）`
            : `${formatShortDate(dateKey)}（往日遗卷 · 点击补作）`;

        const markHtml = isCompleted
          ? `<span class="daily-cal-seal" aria-hidden="true">阅</span>`
          : isToday
            ? `<span class="daily-cal-today-tag" aria-hidden="true">今</span>`
            : '';

        return `
          <button
            type="button"
            class="${classes.join(' ')}"
            data-daily-date="${escapeHtml(dateKey)}"
            data-tip="${escapeHtml(tip)}"
            aria-label="${escapeHtml(tip)}"
          >
            <span class="daily-cal-day tnum">${cell.day}</span>
            ${markHtml}
          </button>
        `;
      })
      .join('');

    return `
      ${fortuneHtml}

      ${questsHtml}

      <section class="daily-today-card" aria-label="今日佳卷">
        <div class="daily-today-main">
          <div class="daily-today-head">
            <span class="daily-today-icon" aria-hidden="true">${ICONS.calendar}</span>
            <h3 class="daily-today-title">今日佳卷 · <span class="tnum">${escapeHtml(formatShortDate(todayKey))}</span></h3>
            ${
              todayCompleted
                ? `<span class="daily-status-seal is-done"><span class="scroll-inline-icon" aria-hidden="true">${ICONS.check}</span><span>已阅</span></span>`
                : `<span class="daily-status-seal is-pending">待展卷</span>`
            }
          </div>
          <p class="daily-today-sub">
            每日精选一卷雅词，首通获赠 <strong class="tnum">${COINS_PER_DAILY}</strong> 墨韵币与 <strong class="tnum">${DAILY_BONUS_HINTS}</strong> 枚提示锦囊。
          </p>
          <div class="daily-ledger-stats">
            <div class="daily-ledger-item">
              <span class="daily-ledger-label">当前连签</span>
              <strong class="daily-ledger-val tnum">${streak}<span> 天</span></strong>
            </div>
            <div class="daily-ledger-divider" aria-hidden="true"></div>
            <div class="daily-ledger-item">
              <span class="daily-ledger-label">累计完成</span>
              <strong class="daily-ledger-val tnum">${totalDays}<span> 天</span></strong>
            </div>
          </div>
        </div>
        <div class="daily-today-action">
          <button
            type="button"
            class="primary-cta-btn daily-today-cta"
            data-daily-date="${escapeHtml(todayKey)}"
          >
            <span class="scroll-inline-icon" aria-hidden="true">${ICONS.scroll}</span>
            <span>${todayCompleted ? '重温今日佳卷' : '开启今日一卷'}</span>
          </button>
        </div>
      </section>

      <section class="daily-calendar-card" aria-label="宣纸月历签录簿">
        <div class="daily-cal-header">
          <button
            type="button"
            class="daily-cal-nav-btn"
            data-scrolls-action="prev-month"
            ${isAtMinMonth ? 'disabled' : ''}
            aria-label="查看上月签录"
          >
            <span class="scroll-inline-icon" aria-hidden="true">${ICONS.chevronLeft}</span>
            <span>上月</span>
          </button>
          <div class="daily-cal-title-wrap">
            <h3 class="daily-cal-month tnum">${this.viewYear} 年 ${this.viewMonth} 月</h3>
            <span class="daily-cal-month-stat tnum">本月已阅 ${monthCompletedCount} 天</span>
          </div>
          <button
            type="button"
            class="daily-cal-nav-btn"
            data-scrolls-action="next-month"
            ${isAtCurrentMonth ? 'disabled' : ''}
            aria-label="查看下月签录"
          >
            <span>下月</span>
            <span class="scroll-inline-icon" aria-hidden="true">${ICONS.chevronRight}</span>
          </button>
        </div>

        <div class="daily-cal-weekdays">${weekdayHtml}</div>
        <div class="daily-cal-grid">${cellsHtml}</div>

        <div class="daily-cal-legend">
          <span class="daily-legend-item">
            <span class="daily-cal-seal is-sample" aria-hidden="true">阅</span>
            <span>已完成</span>
          </span>
          <span class="daily-legend-item">
            <span class="daily-legend-today-box" aria-hidden="true"></span>
            <span>今日</span>
          </span>
          <span class="daily-legend-hint">点选往日日期可补作或重温</span>
        </div>
      </section>
    `;
  }

  private renderDailyFortuneSection(save: SaveData, todayKey: string): string {
    const drawn = hasDrawnTodayFortune(save, todayKey);
    if (!drawn) {
      return `
        <section class="daily-fortune-card is-undrawn" aria-label="墨香竹筒今日一签">
          <div class="daily-fortune-tube" aria-hidden="true">${FORTUNE_TUBE_SVG}</div>
          <div class="daily-fortune-intro">
            <div class="daily-fortune-kicker">
              <h3 class="daily-fortune-heading">墨香竹筒 · 今日一签</h3>
              <span class="daily-fortune-badge">每日免费</span>
            </div>
            <p class="daily-fortune-desc">摇签祈雅韵，赠墨韵币与千古吉句</p>
          </div>
          <div class="daily-fortune-cta-wrap">
            <button
              type="button"
              class="primary-cta-btn daily-fortune-draw-btn"
              data-scrolls-action="draw-fortune"
            >
              <span class="scroll-inline-icon" aria-hidden="true">${ICONS.sparkle}</span>
              <span>摇动签筒</span>
            </button>
          </div>
        </section>
      `;
    }

    const result: FortuneSlipResult = drawDailyFortune(
      save,
      getWordPack('mixed').entries,
      todayKey
    );
    const gradeClass = getFortuneGradeClass(result.grade);
    const originHtml = result.poem.origin
      ? `<span class="fortune-poem-origin">—— ${escapeHtml(result.poem.origin)}</span>`
      : '';
    const hintRewardHtml =
      result.rewardHints > 0
        ? `<span class="scrolls-sep" aria-hidden="true">·</span><span>+<strong class="tnum">${result.rewardHints}</strong> 锦囊</span>`
        : '';

    return `
      <section class="daily-fortune-card is-drawn ${this.justDrewFortune ? 'is-just-drawn' : ''}" aria-label="今日吉签">
        <div class="fortune-slip-layout">
          <div class="fortune-grade-seal ${gradeClass}" aria-label="${escapeHtml(result.grade)}">
            <span>${escapeHtml(result.grade)}</span>
          </div>

          <div class="fortune-slip-content">
            <div class="fortune-slip-meta">
              <span class="fortune-slip-tag">今日吉签 · <span class="tnum">${escapeHtml(formatShortDate(todayKey))}</span></span>
              <span class="fortune-slip-reward">
                <span>已赠 +<strong class="tnum">${result.rewardCoins}</strong> 币</span>
                ${hintRewardHtml}
              </span>
            </div>

            <div class="fortune-poem-quote">${escapeHtml(result.poem.text)}</div>

            <p class="fortune-poem-meaning">
              <span>${escapeHtml(result.poem.meaning)}</span>
              ${originHtml}
            </p>

            <p class="fortune-commentary">${escapeHtml(result.commentary)}</p>
          </div>

          <div class="fortune-slip-actions">
            <button
              type="button"
              class="fortune-share-btn"
              data-scrolls-action="share-fortune"
              data-tip="生成高清宣纸书签图"
              aria-label="制笺留念，生成高清宣纸书签图"
            >
              <span class="scroll-inline-icon" aria-hidden="true">${BOOKMARK_SHARE_ICON_SVG}</span>
              <span>制笺留念</span>
            </button>
          </div>
        </div>
      </section>
    `;
  }

  private renderDailyQuestsSection(save: SaveData, todayKey: string): string {
    const state = ensureDailyQuestsState(save, todayKey);
    const defs = getTodayQuests(todayKey);
    const itemMap = new Map(state.items.map((it) => [it.id, it]));

    let claimedCount = 0;
    const rowsHtml = defs
      .map((def) => {
        const st = itemMap.get(def.id) ?? { id: def.id, progress: 0, claimed: false };
        const progress = Math.min(def.target, Math.max(0, st.progress));
        const pct = def.target > 0 ? Math.min(100, (progress / def.target) * 100) : 0;
        const isDone = progress >= def.target;
        const isClaimed = st.claimed;
        if (isClaimed) claimedCount += 1;

        const stateClass = isClaimed ? 'is-claimed' : isDone ? 'is-claimable' : 'is-ongoing';
        const hintsPart =
          def.rewardHints > 0
            ? `<span class="scrolls-sep" aria-hidden="true">·</span><span>+<strong class="tnum">${def.rewardHints}</strong> 锦囊</span>`
            : '';

        let actionHtml: string;
        if (isClaimed) {
          actionHtml = `<span class="quest-done-seal" aria-label="已领赏">毕</span>`;
        } else if (isDone) {
          actionHtml = `
            <button
              type="button"
              class="primary-cta-btn quest-claim-btn"
              data-quest-claim="${escapeHtml(def.id)}"
              aria-label="${escapeHtml(`领取「${def.title}」赏赐`)}"
            >领赏</button>
          `;
        } else {
          actionHtml = `<span class="quest-pending-tag">研墨中</span>`;
        }

        return `
          <div class="daily-quest-row ${stateClass}">
            <div class="daily-quest-info">
              <div class="daily-quest-top">
                <h4 class="daily-quest-title">${escapeHtml(def.title)}</h4>
                <span class="daily-quest-reward">
                  <span>+<strong class="tnum">${def.rewardCoins}</strong> 币</span>
                  ${hintsPart}
                </span>
              </div>
              <p class="daily-quest-desc">${escapeHtml(def.desc)}</p>
              <div class="daily-quest-progress-line">
                <div class="daily-quest-track" aria-hidden="true">
                  <div class="daily-quest-fill" style="width:${pct.toFixed(1)}%"></div>
                </div>
                <span class="daily-quest-count tnum">${progress} / ${def.target}</span>
              </div>
            </div>
            <div class="daily-quest-action">
              ${actionHtml}
            </div>
          </div>
        `;
      })
      .join('');

    const bonusClaimed = state.bonusClaimed;
    const bonusReady = canClaimDailyQuestsBonus(save, todayKey);
    const remainingToBonus = Math.max(0, defs.length - claimedCount);

    let bonusActionHtml: string;
    if (bonusClaimed) {
      bonusActionHtml = `
        <span class="quest-bonus-done-seal" aria-label="已开启日课圆满礼匣">
          <span class="scroll-inline-icon" aria-hidden="true">${ICONS.check}</span>
          <span>已启匣</span>
        </span>
      `;
    } else if (bonusReady) {
      bonusActionHtml = `
        <button
          type="button"
          class="primary-cta-btn quest-bonus-btn"
          data-scrolls-action="claim-quests-bonus"
        >
          <span class="scroll-inline-icon" aria-hidden="true">${GIFT_BOX_ICON_SVG}</span>
          <span>开启礼匣（+${DAILY_QUEST_ALL_CLEAR_COINS} 币 +${DAILY_QUEST_ALL_CLEAR_HINTS} 锦囊）</span>
        </button>
      `;
    } else {
      bonusActionHtml = `
        <span class="quest-bonus-locked">
          <span class="scroll-inline-icon" aria-hidden="true">${ICONS.lock}</span>
          <span>尚余 <strong class="tnum">${remainingToBonus}</strong> 帖</span>
        </span>
      `;
    }

    return `
      <section class="daily-quests-card" aria-label="案头日课每日三雅帖">
        <div class="daily-quests-head">
          <div class="daily-quests-title-wrap">
            <span class="daily-quests-icon" aria-hidden="true">${ICONS.brush}</span>
            <h3 class="daily-quests-title">案头日课 · 每日三雅帖</h3>
          </div>
          <span class="daily-quests-summary tnum">已领 ${claimedCount} / ${defs.length} 帖</span>
        </div>

        <div class="daily-quests-list">
          ${rowsHtml}
        </div>

        <div class="daily-quest-bonus-bar ${bonusReady ? 'is-ready' : ''} ${bonusClaimed ? 'is-claimed' : ''}">
          <div class="quest-bonus-info">
            <span class="quest-bonus-icon" aria-hidden="true">${GIFT_BOX_ICON_SVG}</span>
            <div class="quest-bonus-text">
              <strong class="quest-bonus-title">日课圆满礼匣</strong>
              <span class="quest-bonus-sub">三帖全领赠 +${DAILY_QUEST_ALL_CLEAR_COINS} 币 · +${DAILY_QUEST_ALL_CLEAR_HINTS} 锦囊</span>
            </div>
          </div>
          <div class="quest-bonus-action">
            ${bonusActionHtml}
          </div>
        </div>
      </section>
    `;
  }

  private renderRushTab(save: SaveData): string {
    const bestScore = save.stats?.rushBestScore ?? 0;
    const bestStreak = save.stats?.rushBestStreak ?? 0;
    const gamesPlayed = save.stats?.rushGamesPlayed ?? 0;

    return `
      <section class="rush-hero" aria-label="飞花雅试卷首">
        <div class="rush-hero-art" aria-hidden="true">${RUSH_BANNER_SVG}</div>
        <span class="rush-corner is-tl" aria-hidden="true">${CORNER_ORNAMENT_SVG}</span>
        <span class="rush-corner is-tr" aria-hidden="true">${CORNER_ORNAMENT_SVG}</span>
        <div class="rush-hero-content">
          <div class="scrolls-seal-emblem rush-hero-seal" aria-hidden="true">试</div>
          <div class="rush-hero-titles">
            <h3 class="rush-hero-heading">飞花雅试 · 限时连韵</h3>
            <p class="rush-hero-sub">限定时辰内连贯成词，连韵愈盛，录绩愈高。</p>
          </div>
        </div>
      </section>

      <section class="rush-stats-strip" aria-label="雅试个人战绩">
        <div class="rush-stat-cell">
          <span class="rush-stat-label">
            <span class="scroll-inline-icon" aria-hidden="true">${ICONS.award}</span>
            <span>历史最高分</span>
          </span>
          <strong class="rush-stat-val is-accent tnum">${bestScore.toLocaleString()}<span class="rush-stat-unit"> 分</span></strong>
        </div>
        <div class="rush-stat-divider" aria-hidden="true"></div>
        <div class="rush-stat-cell">
          <span class="rush-stat-label">
            <span class="scroll-inline-icon" aria-hidden="true">${ICONS.flame}</span>
            <span>最高连过卷数</span>
          </span>
          <strong class="rush-stat-val tnum">${bestStreak}<span class="rush-stat-unit"> 卷</span></strong>
        </div>
        <div class="rush-stat-divider" aria-hidden="true"></div>
        <div class="rush-stat-cell">
          <span class="rush-stat-label">
            <span class="scroll-inline-icon" aria-hidden="true">${ICONS.scroll}</span>
            <span>累计雅试</span>
          </span>
          <strong class="rush-stat-val tnum">${gamesPlayed}<span class="rush-stat-unit"> 场</span></strong>
        </div>
      </section>

      <section class="rush-rules-card" aria-label="雅试规程">
        <div class="rush-rules-head">
          <h4 class="rush-rules-title">雅试规程</h4>
          <span class="rush-rules-rule" aria-hidden="true"></span>
        </div>
        <ul class="rush-rules-list">
          <li class="rush-rule-item">
            <span class="rush-rule-icon" aria-hidden="true">${ICONS.clock}</span>
            <div class="rush-rule-text">
              <strong>初授时限：</strong>开卷初授 <strong class="num-accent tnum">${RUSH_INITIAL_SECONDS}</strong> 秒，静心落子、逐盘连试。
            </div>
          </li>
          <li class="rush-rule-item">
            <span class="rush-rule-icon" aria-hidden="true">${ICONS.sparkle}</span>
            <div class="rush-rule-text">
              <strong>成词续时：</strong>每成一词增 <strong class="num-accent tnum">+${RUSH_WORD_BONUS_SECONDS}</strong> 秒，每通一盘增 <strong class="num-accent tnum">+${RUSH_LEVEL_BONUS_SECONDS}</strong> 秒。
            </div>
          </li>
          <li class="rush-rule-item">
            <span class="rush-rule-icon" aria-hidden="true">${ICONS.flame}</span>
            <div class="rush-rule-text">
              <strong>连韵倍计：</strong>连击迭升加倍计分，落字失误微扣 <strong class="num-accent tnum">-${RUSH_MISTAKE_PENALTY_SECONDS}</strong> 秒。
            </div>
          </li>
          <li class="rush-rule-item">
            <span class="rush-rule-icon" aria-hidden="true">${ICONS.award}</span>
            <div class="rush-rule-text">
              <strong>试毕录绩：</strong>结束后按本场得分获赠墨韵币，并计入雅试录绩。
            </div>
          </li>
        </ul>
      </section>

      <div class="rush-cta-wrap">
        <button
          type="button"
          class="primary-cta-btn rush-start-btn"
          data-scrolls-action="start-rush"
        >
          <span class="scroll-inline-icon" aria-hidden="true">${ICONS.brush}</span>
          <span>展卷赴试</span>
        </button>
      </div>
    `;
  }
}

function readScrollProgress(save: SaveData, scrollId: string): ScrollProgressState {
  const st = save.scrolls?.[scrollId];
  if (!st) {
    return {
      unlockedChapter: 1,
      completedChapters: [],
      ratings: {},
    };
  }
  return st;
}

function readFeihuaProgress(save: SaveData, lingChar: string): FeihuaProgressState {
  const st = save.feihua?.[lingChar];
  if (!st) {
    return {
      unlockedTier: 1,
      completedTiers: [],
      ratings: {},
    };
  }
  return st;
}

function getFortuneGradeClass(grade: FortuneGrade): string {
  switch (grade) {
    case '上上签':
      return 'is-top';
    case '上吉签':
      return 'is-high';
    case '雅韵签':
      return 'is-elegant';
    case '清欢签':
      return 'is-calm';
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function ensureScrollsModalStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ELEMENT_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = `
/* ==================== 雅卷游历大厅（宋韵书阁质感 · 零硬编码色值） ==================== */
.scrolls-modal-card {
  --scrolls-seal-ink: var(--paper-card);
  --tone-bamboo: var(--bamboo);
  --tone-indigo: var(--indigo);
  --tone-plum: var(--plum);
  max-width: 820px;
  max-height: 86dvh;
}

html[data-theme='night'] .scrolls-modal-card {
  --scrolls-seal-ink: var(--ink-primary);
}

.scrolls-modal-header {
  padding: 14px 20px;
}

.scrolls-header-title-wrap {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  min-width: 0;
}

.scrolls-seal-emblem {
  display: grid;
  place-items: center;
  background: var(--seal-red);
  color: var(--scrolls-seal-ink);
  font-family: var(--font-serif);
  font-weight: 700;
  box-shadow:
    inset 0 0 0 2px color-mix(in srgb, var(--scrolls-seal-ink) 45%, transparent),
    0 2px 6px color-mix(in srgb, var(--seal-red) 28%, transparent);
  flex-shrink: 0;
  user-select: none;
}

.scrolls-header-seal {
  width: 30px;
  height: 30px;
  font-size: 17px;
  border-radius: 6px;
}

.scrolls-header-sub {
  font-size: var(--ui-text-sm);
  color: var(--ink-muted);
  letter-spacing: 0.05em;
}

.scrolls-close-btn svg {
  width: 18px;
  height: 18px;
  display: block;
}

.scrolls-tabs-bar {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  background: var(--paper-bg-warm);
  border-bottom: 1px solid var(--paper-border);
  padding: 0 16px;
  gap: 6px;
  flex-shrink: 0;
}

.scrolls-tab-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 46px;
  padding: 8px 8px;
  border: none;
  border-bottom: 2.5px solid transparent;
  background: transparent;
  color: var(--ink-secondary);
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 1px);
  font-weight: 700;
  letter-spacing: 0.06em;
  white-space: nowrap;
  transition: color 0.16s ease, border-color 0.16s ease, background-color 0.16s ease;
}

.scrolls-tab-btn:hover {
  color: var(--ink-primary);
  background: color-mix(in srgb, var(--gold) 8%, transparent);
}

.scrolls-tab-btn.is-active {
  color: var(--seal-red);
  border-bottom-color: var(--seal-red);
  background: var(--paper-surface);
}

.scrolls-tab-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--seal-red);
  box-shadow: 0 0 0 2px var(--paper-bg-warm);
  flex-shrink: 0;
  margin-left: -1px;
  align-self: center;
}

.scrolls-tab-btn.is-active .scrolls-tab-dot {
  box-shadow: 0 0 0 2px var(--paper-surface);
}

.scrolls-tab-btn:focus-visible,
.scroll-chap-btn:focus-visible,
.feihua-tier-btn:focus-visible,
.daily-fortune-draw-btn:focus-visible,
.fortune-share-btn:focus-visible,
.quest-claim-btn:focus-visible,
.quest-bonus-btn:focus-visible,
.daily-cal-cell:focus-visible,
.daily-cal-nav-btn:focus-visible,
.daily-today-cta:focus-visible,
.rush-start-btn:focus-visible {
  outline: 2px solid var(--seal-red);
  outline-offset: 2px;
}

.scrolls-tab-icon,
.scroll-inline-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  line-height: 1;
}

.scrolls-tab-icon svg {
  width: 17px;
  height: 17px;
}

.scroll-inline-icon svg {
  width: 15px;
  height: 15px;
}

.scrolls-modal-body {
  display: flex;
  flex-direction: column;
  gap: 13px;
  padding: 15px 20px 20px;
}

.scrolls-sep {
  color: var(--ink-muted);
  margin: 0 2px;
}

/* ---------- 1. 主题雅卷 ---------- */
.scrolls-overview-bar {
  background: var(--paper-bg-warm);
  border: 1px solid var(--paper-border);
  border-radius: 10px;
  padding: 11px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.scrolls-overview-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.scrolls-overview-stats {
  font-size: var(--ui-text);
  color: var(--ink-primary);
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
}

.scrolls-overview-stats strong {
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 2px);
  color: var(--seal-red);
}

.scrolls-overview-note {
  font-size: var(--ui-text-sm);
  color: var(--ink-muted);
  letter-spacing: 0.04em;
}

.scrolls-overview-track {
  height: 5px;
  border-radius: 999px;
  background: var(--paper-border);
  overflow: hidden;
}

.scrolls-overview-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--jade) 0%, var(--gold) 100%);
  transition: width 0.28s ease;
}

.scrolls-folio-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.scroll-card {
  position: relative;
  background: var(--paper-card);
  border: 1px solid var(--paper-border);
  border-radius: 11px;
  padding: 14px 16px 13px 24px;
  display: flex;
  flex-direction: column;
  gap: 11px;
  overflow: hidden;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

/* 古典线装书脊装帧线 */
.scroll-card::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 11px;
  background: var(--paper-bg-warm);
  border-right: 1px solid var(--paper-border);
  pointer-events: none;
}

.scroll-card::after {
  content: '';
  position: absolute;
  top: 16px;
  bottom: 16px;
  left: 5px;
  width: 0;
  border-left: 1.5px dashed var(--paper-border-strong);
  opacity: 0.72;
  pointer-events: none;
}

.scroll-card:hover {
  border-color: var(--paper-border-strong);
  box-shadow: var(--shadow-sm);
}

.scroll-card.is-finished {
  border-color: var(--jade-border);
}

.scroll-complete-stamp {
  position: absolute;
  top: 12px;
  right: 14px;
  transform: rotate(-7deg);
  padding: 2px 9px;
  border-radius: 5px;
  border: 1.8px solid var(--seal-red);
  background: var(--seal-red-soft);
  color: var(--seal-red);
  font-family: var(--font-serif);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.16em;
  line-height: 1.45;
  box-shadow: inset 0 0 0 1.5px var(--paper-card);
  pointer-events: none;
  user-select: none;
}

.scroll-card-main {
  display: flex;
  align-items: flex-start;
  gap: 13px;
}

.scroll-seal-stamp {
  width: 46px;
  height: 46px;
  border-radius: 7px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  font-family: var(--font-serif);
  font-size: 24px;
  font-weight: 700;
  color: var(--scrolls-seal-ink);
  background: var(--seal-red);
  box-shadow:
    inset 0 0 0 2px color-mix(in srgb, var(--scrolls-seal-ink) 44%, transparent),
    0 2px 6px color-mix(in srgb, var(--ink-primary) 16%, transparent);
  user-select: none;
}

.scroll-seal-stamp[data-tone='bamboo'] {
  background: var(--tone-bamboo);
}

.scroll-seal-stamp[data-tone='indigo'] {
  background: var(--tone-indigo);
}

.scroll-seal-stamp[data-tone='seal'],
.scroll-seal-stamp[data-tone='cinnabar'] {
  background: var(--seal-red);
}

.scroll-seal-stamp[data-tone='jade'] {
  background: var(--jade);
}

.scroll-seal-stamp[data-tone='plum'] {
  background: var(--tone-plum);
}

.scroll-seal-stamp[data-tone='gold'] {
  background: var(--gold);
}

.scroll-card-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.scroll-card.is-finished .scroll-card-body {
  padding-right: 58px;
}

.scroll-title-line {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.scroll-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 3px);
  font-weight: 700;
  color: var(--ink-primary);
  letter-spacing: 0.04em;
  line-height: 1.25;
}

.scroll-subtitle {
  font-size: var(--ui-text-sm);
  color: var(--ink-secondary);
}

.scroll-epigraph {
  margin: 0;
  padding-left: 8px;
  border-left: 2px solid var(--paper-border-strong);
  font-family: var(--font-serif);
  font-size: var(--ui-text-sm);
  color: var(--ink-secondary);
  line-height: 1.45;
}

.scroll-reward-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  font-size: var(--ui-text-sm);
  color: var(--ink-muted);
  line-height: 1.4;
}

.scroll-reward-line > .scroll-inline-icon {
  color: var(--gold);
}

.scroll-reward-label {
  color: var(--ink-secondary);
  font-weight: 600;
}

.scroll-reward-val strong {
  color: var(--ink-primary);
}

.scroll-reward-artifact {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--gold);
  font-weight: 600;
}

.scroll-chapters-row {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
  padding-top: 10px;
  border-top: 1px dashed var(--paper-border);
}

.scroll-chap-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px solid var(--paper-border);
  background: var(--paper-bg-warm);
  color: var(--ink-primary);
  font-size: var(--ui-text-sm);
  font-weight: 600;
  transition: border-color 0.14s ease, background-color 0.14s ease, transform 0.1s ease;
}

.scroll-chap-btn:hover:not(:disabled) {
  border-color: var(--seal-red);
  transform: translateY(-1px);
}

.scroll-chap-btn:active:not(:disabled) {
  transform: translateY(0);
}

.scroll-chap-name {
  display: inline-flex;
  align-items: baseline;
  gap: 1px;
  white-space: nowrap;
}

.scroll-chap-num {
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 1px);
  font-weight: 700;
}

.scroll-chap-btn.is-current,
.scroll-chap-btn.is-unlocked {
  background: var(--active-word-bg);
  border: 1.5px solid var(--seal-red);
  color: var(--seal-red);
  box-shadow: 0 2px 6px color-mix(in srgb, var(--seal-red) 12%, transparent);
}

.scroll-chap-go {
  font-family: var(--font-serif);
  font-size: 12px;
  font-weight: 700;
  color: var(--seal-red);
  letter-spacing: 0.04em;
}

.scroll-chap-btn.is-completed {
  background: var(--paper-surface);
  border-color: var(--jade-border);
  color: var(--ink-primary);
}

.scroll-chap-btn.is-locked {
  background: var(--paper-bg);
  border-color: var(--paper-border);
  color: var(--ink-muted);
  opacity: 0.58;
  cursor: not-allowed;
}

.scroll-chap-lock {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ink-muted);
}

.scroll-chap-lock svg {
  width: 14px;
  height: 14px;
}

.scroll-rating-seal {
  display: inline-grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 5px;
  font-family: var(--font-serif);
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1;
  flex-shrink: 0;
}

.scroll-rating-seal.is-miao {
  background: var(--seal-red);
  color: var(--scrolls-seal-ink);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--scrolls-seal-ink) 45%, transparent);
}

.scroll-rating-seal.is-jing {
  background: var(--jade);
  color: var(--scrolls-seal-ink);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--scrolls-seal-ink) 40%, transparent);
}

.scroll-rating-seal.is-ya {
  background: var(--jade-soft);
  color: var(--jade);
  border: 1px solid var(--jade-border);
}

/* ---------- 2. 飞花雅令（泥金篆印双列书签布局） ---------- */
.feihua-overview-bar {
  border-color: var(--gold-border);
}

.feihua-motto {
  font-family: var(--font-serif);
  color: var(--gold);
  font-weight: 600;
  letter-spacing: 0.08em;
}

.feihua-overview-fill {
  background: linear-gradient(90deg, var(--seal-red) 0%, var(--gold) 100%);
}

.feihua-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 11px;
}

.feihua-card {
  position: relative;
  background: var(--paper-card);
  border: 1px solid var(--paper-border);
  border-radius: 11px;
  padding: 12px 12px 11px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow: hidden;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.feihua-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: linear-gradient(
    90deg,
    var(--gold) 0%,
    color-mix(in srgb, var(--gold) 28%, transparent) 100%
  );
  opacity: 0.55;
  pointer-events: none;
}

.feihua-card:hover {
  border-color: var(--paper-border-strong);
  box-shadow: var(--shadow-sm);
}

.feihua-card.is-mastered {
  border-color: var(--gold-border);
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--gold-soft) 55%, var(--paper-card)) 0%,
    var(--paper-card) 48%
  );
}

.feihua-mastered-stamp {
  position: absolute;
  top: 10px;
  right: 10px;
  transform: rotate(-8deg);
  padding: 1px 7px;
  border-radius: 4px;
  border: 1.6px solid var(--seal-red);
  background: var(--seal-red-soft);
  color: var(--seal-red);
  font-family: var(--font-serif);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.14em;
  line-height: 1.4;
  box-shadow: inset 0 0 0 1px var(--paper-card);
  pointer-events: none;
  user-select: none;
  z-index: 1;
}

.feihua-card-main {
  display: flex;
  align-items: flex-start;
  gap: 11px;
}

/* 48×48 泥金飞花篆印 */
.feihua-seal-stamp {
  position: relative;
  width: 48px;
  height: 48px;
  border-radius: 8px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  background: var(--seal-red);
  color: var(--scrolls-seal-ink);
  border: 1.5px solid color-mix(in srgb, var(--gold) 72%, var(--scrolls-seal-ink));
  box-shadow:
    inset 0 0 0 2px color-mix(in srgb, var(--gold) 44%, var(--scrolls-seal-ink)),
    0 3px 8px color-mix(in srgb, var(--ink-primary) 18%, transparent);
  overflow: hidden;
  user-select: none;
}

.feihua-seal-stamp::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--scrolls-seal-ink) 20%, transparent) 0%,
    transparent 52%,
    color-mix(in srgb, var(--gold) 22%, transparent) 100%
  );
  pointer-events: none;
}

.feihua-seal-char {
  position: relative;
  z-index: 1;
  font-family: var(--font-serif);
  font-size: 26px;
  font-weight: 700;
  line-height: 1;
  text-shadow: 0 1px 1px color-mix(in srgb, var(--ink-primary) 26%, transparent);
}

.feihua-seal-stamp[data-tone='bamboo'] {
  background: var(--tone-bamboo);
}

.feihua-seal-stamp[data-tone='indigo'] {
  background: var(--tone-indigo);
}

.feihua-seal-stamp[data-tone='plum'] {
  background: var(--tone-plum);
}

.feihua-seal-stamp[data-tone='jade'] {
  background: var(--jade);
}

.feihua-seal-stamp[data-tone='gold'] {
  background: var(--gold);
}

.feihua-seal-stamp[data-tone='seal'],
.feihua-seal-stamp[data-tone='cinnabar'] {
  background: var(--seal-red);
}

.feihua-card-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.feihua-card.is-mastered .feihua-card-body {
  padding-right: 44px;
}

.feihua-title-line {
  display: flex;
  align-items: baseline;
  gap: 6px;
  flex-wrap: wrap;
}

.feihua-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 2px);
  font-weight: 700;
  color: var(--ink-primary);
  letter-spacing: 0.04em;
  line-height: 1.25;
}

.feihua-subtitle {
  font-size: 12.5px;
  color: var(--ink-secondary);
}

.feihua-epigraph {
  margin: 0;
  padding-left: 7px;
  border-left: 2px solid var(--paper-border-strong);
  font-family: var(--font-serif);
  font-size: 12.5px;
  color: var(--ink-muted);
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.feihua-reward-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 3px;
  font-size: 12.5px;
  color: var(--ink-muted);
  margin-top: 1px;
}

.feihua-reward-line > .scroll-inline-icon {
  color: var(--gold);
}

.feihua-reward-label {
  color: var(--ink-secondary);
  font-weight: 600;
}

.feihua-reward-val strong {
  color: var(--ink-primary);
}

.feihua-tiers-row {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
  padding-top: 9px;
  border-top: 1px dashed var(--paper-border);
}

.feihua-tier-btn {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 44px;
  padding: 4px 2px;
  border-radius: 7px;
  border: 1px solid var(--paper-border);
  background: var(--paper-bg-warm);
  color: var(--ink-primary);
  transition: border-color 0.14s ease, background-color 0.14s ease, transform 0.1s ease;
}

.feihua-tier-btn:hover:not(:disabled) {
  border-color: var(--seal-red);
  transform: translateY(-1px);
}

.feihua-tier-btn:active:not(:disabled) {
  transform: translateY(0);
}

.feihua-tier-num {
  font-family: var(--font-serif);
  font-size: var(--ui-text-sm);
  font-weight: 700;
  line-height: 1.15;
}

.feihua-tier-btn.is-current,
.feihua-tier-btn.is-unlocked {
  background: var(--active-word-bg);
  border: 1.5px solid var(--seal-red);
  color: var(--seal-red);
  box-shadow: 0 2px 6px color-mix(in srgb, var(--seal-red) 12%, transparent);
}

.feihua-tier-go {
  font-family: var(--font-serif);
  font-size: 11px;
  font-weight: 700;
  color: var(--seal-red);
  line-height: 1.1;
}

.feihua-tier-btn.is-completed {
  background: var(--paper-surface);
  border-color: var(--jade-border);
}

.feihua-rating-seal {
  width: 19px;
  height: 19px;
  font-size: 11px;
  border-radius: 4px;
}

.feihua-tier-btn.is-locked {
  background: var(--paper-bg);
  border-color: var(--paper-border);
  color: var(--ink-muted);
  opacity: 0.56;
  cursor: not-allowed;
}

.feihua-tier-lock {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ink-muted);
}

.feihua-tier-lock svg {
  width: 13px;
  height: 13px;
}

/* ---------- 3. 每日签录（墨香竹筒 · 案头日课 · 今日佳卷 · 月历） ---------- */
.daily-fortune-card {
  position: relative;
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--gold-soft) 65%, var(--paper-card)) 0%,
    var(--paper-card) 58%,
    color-mix(in srgb, var(--seal-red-soft) 45%, var(--paper-card)) 100%
  );
  border: 1.5px solid var(--gold-border);
  border-radius: 12px;
  padding: 13px 16px;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--paper-surface) 60%, transparent);
}

.daily-fortune-card.is-undrawn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.daily-fortune-tube {
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
}

.daily-fortune-intro {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.daily-fortune-kicker {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.daily-fortune-heading {
  margin: 0;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 3px);
  font-weight: 700;
  color: var(--ink-primary);
  letter-spacing: 0.06em;
}

.daily-fortune-badge {
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--seal-red-soft);
  border: 1px solid var(--seal-red-ring);
  color: var(--seal-red);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.daily-fortune-desc {
  margin: 0;
  font-size: var(--ui-text-sm);
  color: var(--ink-secondary);
}

.daily-fortune-cta-wrap {
  flex-shrink: 0;
}

.daily-fortune-draw-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 44px;
  padding: 9px 18px;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 1px);
  letter-spacing: 0.08em;
  white-space: nowrap;
}

@keyframes wcFortuneUnfurl {
  from {
    opacity: 0;
    transform: translateY(-4px) scale(0.99);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.daily-fortune-card.is-just-drawn {
  animation: wcFortuneUnfurl 0.28s ease-out both;
}

.fortune-slip-layout {
  display: flex;
  align-items: stretch;
  gap: 14px;
}

.fortune-grade-seal {
  width: 38px;
  flex-shrink: 0;
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px 4px;
  writing-mode: vertical-rl;
  text-orientation: upright;
  font-family: var(--font-serif);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.18em;
  line-height: 1;
  background: var(--seal-red);
  color: var(--scrolls-seal-ink);
  box-shadow:
    inset 0 0 0 1.5px color-mix(in srgb, var(--scrolls-seal-ink) 45%, transparent),
    0 2px 6px color-mix(in srgb, var(--seal-red) 24%, transparent);
  user-select: none;
}

.fortune-grade-seal.is-top {
  background: linear-gradient(180deg, var(--seal-red) 0%, var(--seal-red-deep) 100%);
  border: 1px solid var(--gold);
  box-shadow:
    inset 0 0 0 1.5px color-mix(in srgb, var(--gold) 65%, var(--scrolls-seal-ink)),
    0 3px 8px color-mix(in srgb, var(--seal-red) 28%, transparent);
}

.fortune-grade-seal.is-high {
  background: var(--seal-red);
}

.fortune-grade-seal.is-elegant {
  background: var(--gold);
}

.fortune-grade-seal.is-calm {
  background: var(--jade);
}

.fortune-slip-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.fortune-slip-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12.5px;
}

.fortune-slip-tag {
  font-family: var(--font-serif);
  font-weight: 700;
  color: var(--gold);
  letter-spacing: 0.06em;
}

.fortune-slip-reward {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--ink-muted);
}

.fortune-slip-reward strong {
  color: var(--seal-red);
}

.fortune-poem-quote {
  font-family: var(--font-serif);
  font-size: calc(var(--ui-heading) + 2px);
  font-weight: 700;
  color: var(--ink-primary);
  letter-spacing: 0.1em;
  line-height: 1.3;
}

.fortune-poem-meaning {
  margin: 0;
  font-size: var(--ui-text-sm);
  color: var(--ink-secondary);
  line-height: 1.5;
}

.fortune-poem-origin {
  margin-left: 6px;
  font-family: var(--font-serif);
  color: var(--ink-muted);
}

.fortune-commentary {
  margin: 2px 0 0;
  padding-left: 9px;
  border-left: 2px solid var(--seal-red-ring);
  font-family: var(--font-serif);
  font-size: var(--ui-text-sm);
  color: var(--ink-primary);
  line-height: 1.48;
}

.fortune-slip-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.fortune-share-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 42px;
  padding: 8px 14px;
  border-radius: 9px;
  border: 1.5px solid var(--seal-red);
  background: var(--paper-surface);
  color: var(--seal-red);
  font-family: var(--font-serif);
  font-size: var(--ui-text-sm);
  font-weight: 700;
  letter-spacing: 0.06em;
  white-space: nowrap;
  transition: background-color 0.14s ease, color 0.14s ease, transform 0.1s ease;
}

.fortune-share-btn:hover {
  background: var(--seal-red);
  color: var(--scrolls-seal-ink);
  transform: translateY(-1px);
}

.fortune-share-btn:active {
  transform: translateY(0);
}

/* 板块 2：案头日课 · 每日三雅帖 */
.daily-quests-card {
  background: var(--paper-card);
  border: 1px solid var(--paper-border);
  border-radius: 12px;
  padding: 13px 15px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.daily-quests-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--paper-border);
}

.daily-quests-title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.daily-quests-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--seal-red);
}

.daily-quests-icon svg {
  width: 18px;
  height: 18px;
}

.daily-quests-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 2px);
  font-weight: 700;
  color: var(--ink-primary);
  letter-spacing: 0.05em;
}

.daily-quests-summary {
  font-size: 12.5px;
  color: var(--ink-muted);
  font-weight: 600;
}

.daily-quests-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.daily-quest-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 11px;
  border-radius: 9px;
  border: 1px solid var(--paper-border);
  background: var(--paper-surface);
  transition: border-color 0.14s ease, background-color 0.14s ease;
}

.daily-quest-row.is-claimable {
  border-color: var(--seal-red);
  background: var(--active-word-bg);
}

.daily-quest-row.is-claimed {
  background: var(--paper-bg-warm);
  border-color: var(--jade-border);
}

.daily-quest-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.daily-quest-top {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.daily-quest-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 0.5px);
  font-weight: 700;
  color: var(--ink-primary);
  letter-spacing: 0.04em;
}

.daily-quest-reward {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  color: var(--gold);
  font-weight: 600;
}

.daily-quest-desc {
  margin: 0;
  font-size: var(--ui-text-sm);
  color: var(--ink-secondary);
  line-height: 1.35;
}

.daily-quest-progress-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
}

.daily-quest-track {
  flex: 1;
  height: 5px;
  border-radius: 999px;
  background: var(--paper-border);
  overflow: hidden;
}

.daily-quest-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--jade) 0%, var(--gold) 100%);
  transition: width 0.24s ease;
}

.daily-quest-row.is-claimable .daily-quest-fill {
  background: var(--seal-red);
}

.daily-quest-count {
  font-size: 12px;
  color: var(--ink-muted);
  min-width: 36px;
  text-align: right;
  font-weight: 600;
}

.daily-quest-action {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  min-width: 68px;
}

.quest-claim-btn {
  min-height: 38px;
  min-width: 68px;
  padding: 6px 14px;
  font-family: var(--font-serif);
  font-size: var(--ui-text-sm);
  letter-spacing: 0.08em;
}

.quest-done-seal {
  display: inline-grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 6px;
  border: 1.6px solid var(--seal-red);
  background: var(--seal-red-soft);
  color: var(--seal-red);
  font-family: var(--font-serif);
  font-size: 15px;
  font-weight: 700;
  transform: rotate(-6deg);
  box-shadow: inset 0 0 0 1px var(--paper-bg-warm);
  user-select: none;
}

.quest-pending-tag {
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--paper-bg-warm);
  border: 1px solid var(--paper-border);
  font-family: var(--font-serif);
  font-size: 12px;
  color: var(--ink-muted);
  letter-spacing: 0.06em;
  white-space: nowrap;
}

.daily-quest-bonus-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 12px;
  border-radius: 9px;
  border: 1px dashed var(--gold-border);
  background: var(--paper-bg-warm);
}

.daily-quest-bonus-bar.is-ready {
  border-style: solid;
  border-color: var(--seal-red);
  background: linear-gradient(
    90deg,
    color-mix(in srgb, var(--gold-soft) 70%, var(--paper-card)) 0%,
    var(--active-word-bg) 100%
  );
}

.daily-quest-bonus-bar.is-claimed {
  border-style: solid;
  border-color: var(--jade-border);
}

.quest-bonus-info {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.quest-bonus-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: inline-grid;
  place-items: center;
  background: var(--gold-soft);
  color: var(--gold);
  border: 1px solid var(--gold-border);
  flex-shrink: 0;
}

.daily-quest-bonus-bar.is-ready .quest-bonus-icon {
  background: var(--seal-red-soft);
  color: var(--seal-red);
  border-color: var(--seal-red-ring);
}

.quest-bonus-icon svg {
  width: 18px;
  height: 18px;
}

.quest-bonus-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.quest-bonus-title {
  font-family: var(--font-serif);
  font-size: var(--ui-text);
  color: var(--ink-primary);
  letter-spacing: 0.04em;
}

.quest-bonus-sub {
  font-size: 12px;
  color: var(--ink-secondary);
}

.quest-bonus-action {
  flex-shrink: 0;
}

.quest-bonus-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 40px;
  padding: 7px 14px;
  font-family: var(--font-serif);
  font-size: var(--ui-text-sm);
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.quest-bonus-locked {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 7px;
  background: var(--paper-surface);
  border: 1px solid var(--paper-border);
  font-size: 12.5px;
  color: var(--ink-muted);
}

.quest-bonus-done-seal {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 6px;
  background: var(--jade-soft);
  border: 1px solid var(--jade-border);
  color: var(--jade);
  font-family: var(--font-serif);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.06em;
}

/* 板块 3：今日佳卷与宣纸月历（收紧间距更利落） */
.daily-today-card {
  background: var(--paper-card);
  border: 1.5px solid var(--gold-border);
  border-radius: 12px;
  padding: 13px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--paper-surface) 55%, transparent);
}

.daily-today-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.daily-today-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.daily-today-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--seal-red);
}

.daily-today-icon svg {
  width: 19px;
  height: 19px;
}

.daily-today-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-heading) - 2px);
  font-weight: 700;
  color: var(--ink-primary);
  letter-spacing: 0.04em;
}

.daily-status-seal {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 8px;
  border-radius: 5px;
  font-family: var(--font-serif);
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.daily-status-seal.is-done {
  background: var(--seal-red);
  color: var(--scrolls-seal-ink);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--scrolls-seal-ink) 42%, transparent);
}

.daily-status-seal.is-pending {
  background: var(--gold-soft);
  color: var(--gold);
  border: 1px solid var(--gold-border);
}

.daily-today-sub {
  margin: 0;
  font-size: var(--ui-text-sm);
  color: var(--ink-secondary);
}

.daily-today-sub strong {
  color: var(--seal-red);
}

.daily-ledger-stats {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  padding-top: 2px;
}

.daily-ledger-item {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.daily-ledger-label {
  font-size: var(--ui-text-sm);
  color: var(--ink-muted);
}

.daily-ledger-val {
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 2px);
  font-weight: 700;
  color: var(--ink-primary);
}

.daily-ledger-val span {
  font-family: var(--font-sans);
  font-size: var(--ui-text-sm);
  font-weight: 600;
  color: var(--ink-secondary);
}

.daily-ledger-divider {
  width: 1px;
  height: 15px;
  background: var(--paper-border-strong);
}

.daily-today-action {
  flex-shrink: 0;
}

.daily-today-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 46px;
  padding: 9px 18px;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 1px);
  letter-spacing: 0.06em;
  white-space: nowrap;
}

.daily-calendar-card {
  background: var(--paper-card);
  border: 1px solid var(--paper-border);
  border-radius: 12px;
  padding: 13px 15px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.daily-cal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--paper-border);
}

.daily-cal-nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 38px;
  padding: 5px 11px;
  border-radius: 8px;
  border: 1px solid var(--paper-border-strong);
  background: var(--paper-bg-warm);
  color: var(--ink-primary);
  font-size: var(--ui-text-sm);
  font-weight: 600;
  transition: border-color 0.14s ease, color 0.14s ease;
}

.daily-cal-nav-btn:hover:not(:disabled) {
  border-color: var(--seal-red);
  color: var(--seal-red);
}

.daily-cal-nav-btn:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

.daily-cal-title-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
}

.daily-cal-month {
  margin: 0;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 2px);
  font-weight: 700;
  color: var(--ink-primary);
  letter-spacing: 0.06em;
}

.daily-cal-month-stat {
  font-size: 12px;
  color: var(--ink-muted);
}

.daily-cal-weekdays,
.daily-cal-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 5px;
}

.daily-cal-weekday {
  text-align: center;
  font-family: var(--font-serif);
  font-size: var(--ui-text-sm);
  font-weight: 700;
  color: var(--ink-muted);
  padding: 1px 0 3px;
}

.daily-cal-cell {
  position: relative;
  min-height: 44px;
  padding: 4px 3px;
  border-radius: 8px;
  border: 1px solid var(--paper-border);
  background: var(--paper-surface);
  color: var(--ink-primary);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  transition: border-color 0.14s ease, background-color 0.14s ease, transform 0.1s ease;
}

.daily-cal-cell.is-empty {
  border-color: transparent;
  background: transparent;
  pointer-events: none;
}

.daily-cal-cell:hover:not(:disabled):not(.is-empty) {
  border-color: var(--seal-red);
  background: var(--active-word-bg);
  transform: translateY(-1px);
}

.daily-cal-cell.is-today {
  border: 1.5px solid var(--seal-red);
  box-shadow: inset 0 0 0 1px var(--seal-red-ring);
  background: var(--paper-card);
}

.daily-cal-cell.is-completed {
  background: var(--paper-bg-warm);
  border-color: var(--paper-border-strong);
}

.daily-cal-cell.is-today.is-completed {
  border-color: var(--seal-red);
}

.daily-cal-cell.is-future {
  background: var(--paper-bg);
  border-color: transparent;
  color: var(--ink-muted);
  opacity: 0.42;
  cursor: not-allowed;
}

.daily-cal-day {
  font-size: var(--ui-text-sm);
  font-weight: 700;
  line-height: 1.15;
}

.daily-cal-seal {
  display: inline-grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 4px;
  background: var(--seal-red);
  color: var(--scrolls-seal-ink);
  font-family: var(--font-serif);
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--scrolls-seal-ink) 40%, transparent);
}

.daily-cal-seal.is-sample {
  width: 17px;
  height: 17px;
  font-size: 10px;
}

.daily-cal-today-tag {
  font-family: var(--font-serif);
  font-size: 11px;
  font-weight: 700;
  color: var(--seal-red);
  line-height: 1;
}

.daily-cal-legend {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding-top: 7px;
  border-top: 1px dashed var(--paper-border);
  font-size: 12px;
  color: var(--ink-muted);
}

.daily-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.daily-legend-today-box {
  width: 14px;
  height: 14px;
  border-radius: 4px;
  border: 1.5px solid var(--seal-red);
  background: var(--paper-card);
  display: inline-block;
}

.daily-legend-hint {
  margin-left: auto;
  color: var(--ink-secondary);
}

/* ---------- 4. 飞花雅试 ---------- */
.rush-hero {
  position: relative;
  border: 1px solid var(--paper-border-strong);
  border-radius: 13px;
  background: var(--paper-bg-warm);
  min-height: 136px;
  padding: 22px 24px;
  display: flex;
  align-items: center;
  overflow: hidden;
}

.rush-hero-art {
  position: absolute;
  inset: 0;
  opacity: 0.36;
  pointer-events: none;
  display: flex;
  align-items: flex-end;
  justify-content: flex-end;
}

.rush-hero-art svg {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.rush-hero::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, var(--paper-bg-warm) 0%, transparent 72%);
  opacity: 0.72;
  pointer-events: none;
}

.rush-corner {
  position: absolute;
  top: 8px;
  width: 24px;
  height: 24px;
  color: var(--paper-border-strong);
  opacity: 0.65;
  pointer-events: none;
  z-index: 1;
}

.rush-corner svg {
  width: 100%;
  height: 100%;
  display: block;
}

.rush-corner.is-tl {
  left: 8px;
}

.rush-corner.is-tr {
  right: 8px;
  transform: scaleX(-1);
}

.rush-hero-content {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 16px;
}

.rush-hero-seal {
  width: 50px;
  height: 50px;
  font-size: 27px;
  border-radius: 9px;
}

.rush-hero-heading {
  margin: 0;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-heading) + 2px);
  font-weight: 700;
  color: var(--ink-primary);
  letter-spacing: 0.08em;
  line-height: 1.2;
}

.rush-hero-sub {
  margin: 5px 0 0;
  font-size: var(--ui-text-sm);
  color: var(--ink-secondary);
}

.rush-stats-strip {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 1px minmax(0, 1fr) 1px minmax(0, 1fr);
  align-items: center;
  background: var(--paper-card);
  border: 1px solid var(--paper-border);
  border-radius: 12px;
  padding: 14px 8px;
}

.rush-stat-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  text-align: center;
}

.rush-stat-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: var(--ui-text-sm);
  color: var(--ink-muted);
}

.rush-stat-label .scroll-inline-icon {
  color: var(--gold);
}

.rush-stat-val {
  font-family: var(--font-serif);
  font-size: calc(var(--ui-heading) + 3px);
  font-weight: 700;
  color: var(--ink-primary);
  line-height: 1.15;
}

.rush-stat-val.is-accent {
  color: var(--seal-red);
}

.rush-stat-unit {
  font-family: var(--font-sans);
  font-size: var(--ui-text-sm);
  font-weight: 600;
  color: var(--ink-secondary);
}

.rush-stat-divider {
  width: 1px;
  height: 36px;
  background: var(--paper-border);
}

.rush-rules-card {
  background: var(--paper-card);
  border: 1px solid var(--paper-border);
  border-radius: 12px;
  padding: 15px 18px;
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.rush-rules-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.rush-rules-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 1px);
  font-weight: 700;
  color: var(--ink-primary);
  letter-spacing: 0.08em;
  white-space: nowrap;
}

.rush-rules-rule {
  flex: 1;
  height: 1px;
  background: var(--paper-border);
}

.rush-rules-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.rush-rule-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: var(--ui-text-sm);
  color: var(--ink-secondary);
  line-height: 1.55;
}

.rush-rule-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: var(--paper-bg-warm);
  border: 1px solid var(--paper-border);
  color: var(--seal-red);
  flex-shrink: 0;
  margin-top: 1px;
}

.rush-rule-icon svg {
  width: 14px;
  height: 14px;
}

.rush-rule-text strong {
  color: var(--ink-primary);
}

.rush-rule-text strong.num-accent {
  color: var(--seal-red);
}

.rush-cta-wrap {
  display: flex;
  justify-content: center;
  padding-top: 4px;
}

.rush-start-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-width: 230px;
  min-height: 50px;
  padding: 11px 28px;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 3px);
  letter-spacing: 0.14em;
}

.rush-start-btn .scroll-inline-icon svg {
  width: 18px;
  height: 18px;
}

/* ---------- 响应式与减动效适配 ---------- */
@media (max-width: 680px) {
  .scrolls-modal-header {
    padding: 12px 14px;
  }

  .scrolls-header-sub {
    display: none;
  }

  .scrolls-tabs-bar {
    padding: 0 6px;
    gap: 2px;
  }

  .scrolls-tab-btn {
    font-size: 13px;
    letter-spacing: 0.02em;
    gap: 4px;
    padding: 8px 4px;
  }

  .scrolls-tab-icon svg {
    width: 14px;
    height: 14px;
  }

  .scrolls-modal-body {
    padding: 12px 12px 16px;
    gap: 11px;
  }

  .scroll-card {
    padding: 12px 12px 11px 19px;
  }

  .scroll-seal-stamp {
    width: 40px;
    height: 40px;
    font-size: 20px;
  }

  .scroll-complete-stamp {
    top: 10px;
    right: 10px;
    font-size: 11.5px;
    padding: 1px 7px;
  }

  .scroll-card.is-finished .scroll-card-body {
    padding-right: 48px;
  }

  .scroll-chapters-row {
    gap: 5px;
  }

  .scroll-chap-btn {
    flex-direction: column;
    gap: 3px;
    padding: 5px 3px;
    min-height: 48px;
    font-size: 12px;
  }

  .scroll-chap-go {
    font-size: 11px;
  }

  .feihua-grid {
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .feihua-epigraph {
    white-space: normal;
  }

  .daily-fortune-card {
    padding: 12px 13px;
  }

  .daily-fortune-card.is-undrawn {
    flex-wrap: wrap;
    gap: 10px;
  }

  .daily-fortune-cta-wrap {
    width: 100%;
  }

  .daily-fortune-draw-btn {
    width: 100%;
  }

  .fortune-slip-layout {
    flex-wrap: wrap;
    gap: 11px;
  }

  .fortune-grade-seal {
    width: 34px;
    font-size: 14px;
  }

  .fortune-slip-actions {
    width: 100%;
  }

  .fortune-share-btn {
    width: 100%;
  }

  .daily-quests-card {
    padding: 12px;
  }

  .daily-quest-row {
    padding: 9px;
    gap: 9px;
  }

  .daily-quest-bonus-bar {
    flex-direction: column;
    align-items: stretch;
    gap: 9px;
  }

  .quest-bonus-action {
    width: 100%;
    display: flex;
  }

  .quest-bonus-btn,
  .quest-bonus-locked,
  .quest-bonus-done-seal {
    width: 100%;
    justify-content: center;
  }

  .daily-today-card {
    flex-direction: column;
    align-items: stretch;
    padding: 12px 13px;
    gap: 10px;
  }

  .daily-today-cta {
    width: 100%;
  }

  .daily-calendar-card {
    padding: 11px 10px;
  }

  .daily-cal-weekdays,
  .daily-cal-grid {
    gap: 4px;
  }

  .daily-cal-cell {
    min-height: 40px;
    padding: 3px 2px;
  }

  .daily-legend-hint {
    margin-left: 0;
    width: 100%;
  }

  .rush-hero {
    padding: 16px;
    min-height: 112px;
  }

  .rush-hero-seal {
    width: 42px;
    height: 42px;
    font-size: 22px;
  }

  .rush-stats-strip {
    padding: 11px 4px;
  }

  .rush-stat-label {
    font-size: 12px;
  }

  .rush-start-btn {
    width: 100%;
  }
}

@media (max-width: 400px) {
  .scrolls-tab-icon {
    display: none;
  }

  .scrolls-tab-btn {
    font-size: 12.5px;
    padding: 8px 2px;
  }
}

@media (orientation: landscape) and (max-height: 560px) {
  .scrolls-modal-card {
    max-height: 92dvh;
  }

  .scrolls-modal-header {
    padding: 9px 16px;
  }

  .scrolls-tab-btn {
    min-height: 40px;
    padding: 6px 6px;
  }

  .rush-hero {
    min-height: 98px;
    padding: 14px 18px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .scrolls-tab-btn,
  .scrolls-overview-fill,
  .scroll-card,
  .scroll-chap-btn,
  .feihua-card,
  .feihua-tier-btn,
  .fortune-share-btn,
  .daily-quest-row,
  .daily-quest-fill,
  .daily-cal-cell,
  .daily-cal-nav-btn {
    transition: none;
  }

  .daily-fortune-card.is-just-drawn {
    animation: none;
  }
}

html[data-reduced-motion='true'] .scrolls-tab-btn,
html[data-reduced-motion='true'] .scrolls-overview-fill,
html[data-reduced-motion='true'] .scroll-card,
html[data-reduced-motion='true'] .scroll-chap-btn,
html[data-reduced-motion='true'] .feihua-card,
html[data-reduced-motion='true'] .feihua-tier-btn,
html[data-reduced-motion='true'] .fortune-share-btn,
html[data-reduced-motion='true'] .daily-quest-row,
html[data-reduced-motion='true'] .daily-quest-fill,
html[data-reduced-motion='true'] .daily-cal-cell,
html[data-reduced-motion='true'] .daily-cal-nav-btn {
  transition: none;
}

html[data-reduced-motion='true'] .daily-fortune-card.is-just-drawn {
  animation: none;
}
`;
  document.head.appendChild(style);
}
