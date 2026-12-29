import type { LevelRating, SaveData, ScrollProgressState } from '../types.ts';
import { THEMED_SCROLLS, type ThemedScrollDef } from '../data/scrolls.ts';
import { getStudyItem } from '../data/studyItems.ts';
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

export type ScrollsTab = 'scrolls' | 'daily' | 'rush';

export interface ScrollsModalCallbacks {
  onStartScrollChapter: (scrollId: string, chapter: number) => void;
  onStartDailyDate: (dateKey: string) => void;
  onStartRush: () => void;
}

const CHAPTER_NUMERALS = ['一', '二', '三', '四', '五'] as const;
const CHAPTER_FORMAL_LABELS = ['第壹回', '第贰回', '第叁回', '第肆回', '第伍回'] as const;
const WEEKDAY_HEADERS = ['日', '一', '二', '三', '四', '五', '六'] as const;
const MIN_CALENDAR_YEAR = 2020;
const STYLE_ELEMENT_ID = 'wc-scrolls-modal-styles';

const RUSH_BANNER_SVG = STUDY_BANNER_SVG.replace(/wc-study-banner-/g, 'wc-rush-banner-');

const TAB_DEFS: readonly {
  readonly id: ScrollsTab;
  readonly label: string;
  readonly icon: string;
}[] = [
  { id: 'scrolls', label: '主题雅卷', icon: ICONS.scroll },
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
          <span>${tab.label}</span>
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
            <span class="scrolls-header-sub">主题书卷 · 每日签录 · 限时雅试</span>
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
      }
    });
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
    this.render();
  }

  private render(): void {
    const tabBtns = this.backdrop.querySelectorAll<HTMLButtonElement>('[data-scrolls-tab]');
    tabBtns.forEach((btn) => {
      const active = btn.dataset.scrollsTab === this.activeTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    const body = this.backdrop.querySelector<HTMLDivElement>('[data-role="scrolls-body"]');
    if (!body) return;

    const save = this.getSave();
    switch (this.activeTab) {
      case 'scrolls':
        body.innerHTML = this.renderScrollsTab(save);
        break;
      case 'daily':
        body.innerHTML = this.renderDailyTab(save);
        break;
      case 'rush':
        body.innerHTML = this.renderRushTab(save);
        break;
    }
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

      <div class="scrolls-folio-list" aria-label="十八主题雅卷目录">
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

  private renderDailyTab(save: SaveData): string {
    const now = new Date();
    const todayKey = getTodayDateKey(now);
    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1;

    this.clampCalendarToToday();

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
/* ==================== 雅卷游历大厅（宋韵书阁质感） ==================== */
.scrolls-modal-card {
  --tone-bamboo: #386b4f;
  --tone-indigo: #2e4f70;
  --tone-plum: #793d54;
  max-width: 780px;
  max-height: 86dvh;
}

html[data-theme='night'] .scrolls-modal-card {
  --tone-bamboo: #5f9d79;
  --tone-indigo: #6c96bd;
  --tone-plum: #b47089;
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
  color: #faf4e8;
  font-family: var(--font-serif);
  font-weight: 700;
  box-shadow: inset 0 0 0 2px rgba(250, 244, 232, 0.45), 0 2px 6px rgba(184, 59, 42, 0.25);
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
  letter-spacing: 0.06em;
}

.scrolls-close-btn svg {
  width: 18px;
  height: 18px;
  display: block;
}

.scrolls-tabs-bar {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  background: var(--paper-bg-warm);
  border-bottom: 1px solid var(--paper-border);
  padding: 0 18px;
  gap: 6px;
  flex-shrink: 0;
}

.scrolls-tab-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 46px;
  padding: 8px 10px;
  border: none;
  border-bottom: 2.5px solid transparent;
  background: transparent;
  color: var(--ink-secondary);
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 1px);
  font-weight: 700;
  letter-spacing: 0.08em;
  transition: color 0.16s ease, border-color 0.16s ease, background-color 0.16s ease;
}

.scrolls-tab-btn:hover {
  color: var(--ink-primary);
  background: rgba(169, 116, 31, 0.06);
}

.scrolls-tab-btn.is-active {
  color: var(--seal-red);
  border-bottom-color: var(--seal-red);
  background: var(--paper-surface);
}

.scrolls-tab-btn:focus-visible,
.scroll-chap-btn:focus-visible,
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
  gap: 14px;
  padding: 16px 20px 22px;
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
  color: #faf4e8;
  background: var(--seal-red);
  box-shadow:
    inset 0 0 0 2px rgba(250, 244, 232, 0.44),
    0 2px 6px rgba(34, 25, 16, 0.14);
  user-select: none;
}

.scroll-seal-stamp[data-tone='bamboo'] {
  background: var(--tone-bamboo);
}

.scroll-seal-stamp[data-tone='indigo'] {
  background: var(--tone-indigo);
}

.scroll-seal-stamp[data-tone='seal'] {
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
  box-shadow: 0 2px 6px rgba(184, 59, 42, 0.1);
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
  color: #faf4e8;
  box-shadow: inset 0 0 0 1px rgba(250, 244, 232, 0.45);
}

.scroll-rating-seal.is-jing {
  background: var(--jade);
  color: #faf4e8;
  box-shadow: inset 0 0 0 1px rgba(250, 244, 232, 0.4);
}

.scroll-rating-seal.is-ya {
  background: var(--jade-soft);
  color: var(--jade);
  border: 1px solid var(--jade-border);
}

/* ---------- 2. 每日签录 ---------- */
.daily-today-card {
  background: var(--paper-card);
  border: 1.5px solid var(--gold-border);
  border-radius: 12px;
  padding: 16px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  box-shadow: inset 0 0 0 1px rgba(255, 253, 248, 0.45);
}

.daily-today-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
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
  width: 20px;
  height: 20px;
}

.daily-today-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-heading) - 1px);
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
  color: #faf4e8;
  box-shadow: inset 0 0 0 1px rgba(250, 244, 232, 0.42);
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
  gap: 16px;
  padding-top: 4px;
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
  font-size: calc(var(--ui-text) + 3px);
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
  height: 16px;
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
  min-height: 48px;
  padding: 10px 20px;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 1px);
  letter-spacing: 0.06em;
  white-space: nowrap;
}

.daily-calendar-card {
  background: var(--paper-card);
  border: 1px solid var(--paper-border);
  border-radius: 12px;
  padding: 15px 16px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.daily-cal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--paper-border);
}

.daily-cal-nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 40px;
  padding: 6px 12px;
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
  gap: 2px;
}

.daily-cal-month {
  margin: 0;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 3px);
  font-weight: 700;
  color: var(--ink-primary);
  letter-spacing: 0.06em;
}

.daily-cal-month-stat {
  font-size: 12.5px;
  color: var(--ink-muted);
}

.daily-cal-weekdays,
.daily-cal-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}

.daily-cal-weekday {
  text-align: center;
  font-family: var(--font-serif);
  font-size: var(--ui-text-sm);
  font-weight: 700;
  color: var(--ink-muted);
  padding: 2px 0 4px;
}

.daily-cal-cell {
  position: relative;
  min-height: 48px;
  padding: 5px 4px;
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
  width: 19px;
  height: 19px;
  border-radius: 4px;
  background: var(--seal-red);
  color: #faf4e8;
  font-family: var(--font-serif);
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  box-shadow: inset 0 0 0 1px rgba(250, 244, 232, 0.4);
}

.daily-cal-seal.is-sample {
  width: 18px;
  height: 18px;
  font-size: 10.5px;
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
  gap: 14px;
  padding-top: 8px;
  border-top: 1px dashed var(--paper-border);
  font-size: 12.5px;
  color: var(--ink-muted);
}

.daily-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.daily-legend-today-box {
  width: 15px;
  height: 15px;
  border-radius: 4px;
  border: 1.5px solid var(--seal-red);
  background: var(--paper-card);
  display: inline-block;
}

.daily-legend-hint {
  margin-left: auto;
  color: var(--ink-secondary);
}

/* ---------- 3. 飞花雅试 ---------- */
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
    padding: 0 10px;
    gap: 2px;
  }

  .scrolls-tab-btn {
    font-size: var(--ui-text-sm);
    letter-spacing: 0.04em;
    gap: 5px;
    padding: 8px 6px;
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

  .daily-today-card {
    flex-direction: column;
    align-items: stretch;
    padding: 13px 14px;
    gap: 12px;
  }

  .daily-today-cta {
    width: 100%;
  }

  .daily-calendar-card {
    padding: 12px 10px;
  }

  .daily-cal-weekdays,
  .daily-cal-grid {
    gap: 4px;
  }

  .daily-cal-cell {
    min-height: 42px;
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

@media (orientation: landscape) and (max-height: 560px) {
  .scrolls-modal-card {
    max-height: 92dvh;
  }

  .scrolls-modal-header {
    padding: 9px 16px;
  }

  .scrolls-tab-btn {
    min-height: 40px;
    padding: 6px 8px;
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
  .daily-cal-cell,
  .daily-cal-nav-btn {
    transition: none;
  }
}

html[data-reduced-motion='true'] .scrolls-tab-btn,
html[data-reduced-motion='true'] .scrolls-overview-fill,
html[data-reduced-motion='true'] .scroll-card,
html[data-reduced-motion='true'] .scroll-chap-btn,
html[data-reduced-motion='true'] .daily-cal-cell,
html[data-reduced-motion='true'] .daily-cal-nav-btn {
  transition: none;
}
`;
  document.head.appendChild(style);
}
