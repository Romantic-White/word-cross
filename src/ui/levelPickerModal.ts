import type { LevelRating, SaveData } from '../types.ts';
import { isMilestoneLevel, RATING_META } from '../sim/progression.ts';
import { ICONS } from './icons.ts';

const LEVELS_PER_PAGE = 30;

interface PackPickerSnapshot {
  completedSet: Set<number>;
  ratings: Record<number, LevelRating>;
  unlockedLevel: number;
  clearedCount: number;
  miaoCount: number;
}

export class LevelPickerModal {
  private backdrop: HTMLDivElement;
  private getSave: () => SaveData;
  private onSelectLevel: (packId: string, level: number) => void;

  private packId = 'idioms';
  private packName = '';
  private currentLevel = 1;
  private currentPage = 0;

  constructor(
    root: HTMLElement,
    getSave: () => SaveData,
    onSelectLevel: (packId: string, level: number) => void
  ) {
    this.getSave = getSave;
    this.onSelectLevel = onSelectLevel;

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.setAttribute('aria-label', '选关画卷');
    this.backdrop.innerHTML = `
      <div class="modal-card lp-modal-card">
        <div class="modal-header">
          <div class="modal-title-group">
            <h2 class="modal-title">
              <span class="modal-seal-mark" aria-hidden="true">卷</span>
              <span>选关画卷</span>
            </h2>
            <span class="modal-subtitle" data-role="lp-pack-name"></span>
          </div>
          <button
            type="button"
            class="modal-close-btn"
            data-lp-action="close"
            data-tip="关闭选关画卷"
            aria-label="关闭选关画卷"
          >${ICONS.close}</button>
        </div>

        <div class="modal-body lp-modal-body" data-role="lp-body">
          <div class="lp-summary-bar" data-role="lp-summary"></div>
          <div class="lp-pager" data-role="lp-pager"></div>
          <div class="lp-scroll-sheet" data-role="lp-sheet">
            <div class="lp-grid" data-role="lp-grid" role="list" aria-label="已解锁关卡画卷"></div>
          </div>
        </div>

        <div class="modal-footer lp-footer" data-role="lp-footer"></div>
      </div>
    `;

    root.appendChild(this.backdrop);
    this.bindEvents();
  }

  open(packId: string, packName: string, currentLevel: number): void {
    this.packId = packId;
    this.packName = packName;
    this.currentLevel = Math.max(1, Math.floor(currentLevel) || 1);

    const snap = this.buildSnapshot();
    const totalDisplayed = snap.unlockedLevel + 1;
    const totalPages = Math.max(1, Math.ceil(totalDisplayed / LEVELS_PER_PAGE));
    const targetPage = Math.floor((this.currentLevel - 1) / LEVELS_PER_PAGE);
    this.currentPage = Math.min(totalPages - 1, Math.max(0, targetPage));

    this.render(snap);
    this.backdrop.classList.add('is-open');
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

      const actionBtn = target.closest<HTMLElement>('[data-lp-action]');
      if (actionBtn && actionBtn.dataset.lpAction) {
        this.handleAction(actionBtn.dataset.lpAction);
        return;
      }

      const cellBtn = target.closest<HTMLButtonElement>('[data-lp-level]');
      if (cellBtn && !cellBtn.disabled) {
        const level = Number(cellBtn.dataset.lpLevel);
        if (Number.isFinite(level) && level >= 1) {
          this.selectLevel(level);
        }
      }
    });
  }

  private handleAction(action: string): void {
    switch (action) {
      case 'close':
        this.close();
        break;
      case 'prev-page': {
        if (this.currentPage > 0) {
          this.currentPage -= 1;
          this.render(this.buildSnapshot());
          this.scrollSheetToTop();
        }
        break;
      }
      case 'next-page': {
        const snap = this.buildSnapshot();
        const totalPages = Math.max(1, Math.ceil((snap.unlockedLevel + 1) / LEVELS_PER_PAGE));
        if (this.currentPage < totalPages - 1) {
          this.currentPage += 1;
          this.render(snap);
          this.scrollSheetToTop();
        }
        break;
      }
      case 'jump-latest': {
        const snap = this.buildSnapshot();
        this.selectLevel(snap.unlockedLevel);
        break;
      }
    }
  }

  private selectLevel(level: number): void {
    const targetPackId = this.packId;
    this.close();
    this.onSelectLevel(targetPackId, level);
  }

  private scrollSheetToTop(): void {
    const sheet = this.backdrop.querySelector<HTMLElement>('[data-role="lp-sheet"]');
    if (sheet) {
      sheet.scrollTop = 0;
    }
  }

  private buildSnapshot(): PackPickerSnapshot {
    const save = this.getSave();
    const packState = save.packs[this.packId];
    const completedList = packState?.completedLevels ?? [];
    const completedSet = new Set<number>(completedList);
    const ratings: Record<number, LevelRating> = packState?.ratings ?? {};

    let maxCleared = 0;
    for (const lv of completedSet) {
      if (lv > maxCleared) maxCleared = lv;
    }

    const unlockedLevel = Math.max(
      1,
      packState?.unlockedLevel ?? 1,
      maxCleared + 1,
      this.currentLevel
    );

    let miaoCount = 0;
    for (const lv of completedSet) {
      if (ratings[lv] === 'miao') {
        miaoCount += 1;
      }
    }

    return {
      completedSet,
      ratings,
      unlockedLevel,
      clearedCount: completedSet.size,
      miaoCount,
    };
  }

  private render(snap: PackPickerSnapshot): void {
    const packNameEl = this.backdrop.querySelector<HTMLElement>('[data-role="lp-pack-name"]');
    if (packNameEl) {
      packNameEl.textContent = this.packName;
    }

    const totalDisplayed = snap.unlockedLevel + 1;
    const totalPages = Math.max(1, Math.ceil(totalDisplayed / LEVELS_PER_PAGE));
    this.currentPage = Math.min(totalPages - 1, Math.max(0, this.currentPage));

    const startLv = this.currentPage * LEVELS_PER_PAGE + 1;
    const endLv = Math.min(totalDisplayed, startLv + LEVELS_PER_PAGE - 1);

    const summaryEl = this.backdrop.querySelector<HTMLElement>('[data-role="lp-summary"]');
    if (summaryEl) {
      summaryEl.innerHTML = `
        <div class="lp-summary-stats">
          <span class="lp-stat-item">已通 <strong class="tnum">${snap.clearedCount}</strong> 关</span>
          <span class="lp-stat-sep" aria-hidden="true">·</span>
          <span class="lp-stat-item is-miao">妙品 <strong class="tnum">${snap.miaoCount}</strong> 关</span>
          <span class="lp-stat-sep" aria-hidden="true">·</span>
          <span class="lp-stat-item">最高解锁第 <strong class="tnum">${snap.unlockedLevel}</strong> 关</span>
        </div>
        <div class="lp-legend" aria-hidden="true">
          <span class="lp-legend-item"><span class="lp-seal-dot is-miao">妙</span>零误零提示</span>
          <span class="lp-legend-item"><span class="lp-milestone-dot">鸿篇</span>每十关大卷</span>
        </div>
      `;
    }

    const pagerEl = this.backdrop.querySelector<HTMLElement>('[data-role="lp-pager"]');
    if (pagerEl) {
      const hasPrev = this.currentPage > 0;
      const hasNext = this.currentPage < totalPages - 1;
      pagerEl.innerHTML = `
        <button
          type="button"
          class="lp-page-btn"
          data-lp-action="prev-page"
          ${hasPrev ? '' : 'disabled'}
          aria-label="上一卷"
        >
          <span class="lp-btn-icon" aria-hidden="true">${ICONS.chevronLeft}</span>
          <span>上一卷</span>
        </button>
        <div class="lp-page-indicator tnum">
          <span class="lp-page-range">第 ${startLv}–${endLv} 关</span>
          <span class="lp-page-index">卷 ${this.currentPage + 1} / ${totalPages}</span>
        </div>
        <button
          type="button"
          class="lp-page-btn"
          data-lp-action="next-page"
          ${hasNext ? '' : 'disabled'}
          aria-label="下一卷"
        >
          <span>下一卷</span>
          <span class="lp-btn-icon" aria-hidden="true">${ICONS.chevronRight}</span>
        </button>
      `;
    }

    const gridEl = this.backdrop.querySelector<HTMLElement>('[data-role="lp-grid"]');
    if (gridEl) {
      const cells: string[] = [];
      for (let lv = startLv; lv <= endLv; lv++) {
        cells.push(this.renderCell(lv, snap));
      }
      gridEl.innerHTML = cells.join('');
    }

    const footerEl = this.backdrop.querySelector<HTMLElement>('[data-role="lp-footer"]');
    if (footerEl) {
      const atLatest = this.currentLevel === snap.unlockedLevel;
      footerEl.innerHTML = `
        <span class="lp-footer-note tnum">当前停驻 · 第 ${this.currentLevel} 关</span>
        <button
          type="button"
          class="primary-cta-btn lp-latest-btn"
          data-lp-action="jump-latest"
          data-tip="直接前往本词库当前最新解锁的第 ${snap.unlockedLevel} 关"
        >
          <span class="lp-btn-icon" aria-hidden="true">${ICONS.scroll}</span>
          <span>${atLatest ? `续答最新一关（第 ${snap.unlockedLevel} 关）` : `最新一关（第 ${snap.unlockedLevel} 关）`}</span>
        </button>
      `;
    }
  }

  private renderCell(lv: number, snap: PackPickerSnapshot): string {
    const isLocked = lv > snap.unlockedLevel;
    const isCleared = snap.completedSet.has(lv);
    const isCurrent = lv === this.currentLevel;
    const milestone = isMilestoneLevel(lv);

    const rating = isCleared ? snap.ratings[lv] : undefined;
    const sealInfo = isCleared ? getRatingSealInfo(rating) : null;

    const classes = ['lp-cell'];
    if (isCurrent) classes.push('is-current');
    if (isCleared) classes.push('is-cleared');
    if (isLocked) classes.push('is-locked');
    if (!isLocked && !isCleared && !isCurrent) classes.push('is-unlocked');
    if (milestone) classes.push('is-milestone');

    const milestoneHtml = milestone
      ? `<span class="lp-milestone-tag">鸿篇</span>`
      : '';

    let cornerHtml = '';
    if (sealInfo) {
      cornerHtml = `<span class="lp-seal ${sealInfo.cls}" aria-hidden="true">${sealInfo.char}</span>`;
    } else if (isLocked) {
      cornerHtml = `<span class="lp-lock-icon" aria-hidden="true">${ICONS.lock}</span>`;
    }

    let subLabel = '';
    if (isCurrent) {
      subLabel = '当前';
    } else if (isLocked) {
      subLabel = '待启';
    } else if (!isCleared) {
      subLabel = '待闯';
    } else if (sealInfo) {
      subLabel = sealInfo.label;
    }

    const milestoneTip = milestone ? '鸿篇大卷 · ' : '';
    let tipText: string;
    let ariaLabel: string;
    if (isLocked) {
      tipText = `第 ${lv} 关 · 尚未启封\n通关第 ${snap.unlockedLevel} 关后解锁`;
      ariaLabel = `第 ${lv} 关${milestone ? '，鸿篇' : ''}，尚未解锁`;
    } else if (isCurrent) {
      tipText = `第 ${lv} 关 · 当前所在\n${milestoneTip}点击回到本关`;
      ariaLabel = `第 ${lv} 关${milestone ? '，鸿篇' : ''}，当前关卡`;
    } else if (isCleared && sealInfo) {
      tipText = `第 ${lv} 关 · ${sealInfo.label}\n${milestoneTip}${sealInfo.desc}，点击重温`;
      ariaLabel = `第 ${lv} 关${milestone ? '，鸿篇' : ''}，已通关，${sealInfo.label}`;
    } else {
      tipText = `第 ${lv} 关 · 已解锁\n${milestoneTip}点击启卷作答`;
      ariaLabel = `第 ${lv} 关${milestone ? '，鸿篇' : ''}，已解锁待作答`;
    }

    return `
      <button
        type="button"
        role="listitem"
        class="${classes.join(' ')}"
        data-lp-level="${lv}"
        ${isLocked ? 'disabled' : ''}
        ${isCurrent ? 'aria-current="true"' : ''}
        data-tip="${escapeAttr(tipText)}"
        aria-label="${escapeAttr(ariaLabel)}"
      >
        ${milestoneHtml}
        ${cornerHtml}
        <span class="lp-level-num tnum">第 ${lv} 关</span>
        <span class="lp-cell-sub">${subLabel}</span>
      </button>
    `;
  }
}

function getRatingSealInfo(
  rating: LevelRating | undefined
): { char: string; label: string; desc: string; cls: string } {
  if (rating && RATING_META[rating]) {
    const meta = RATING_META[rating];
    return {
      char: meta.seal,
      label: meta.label,
      desc: meta.desc,
      cls: `is-${rating}`,
    };
  }
  return {
    char: '阅',
    label: '已阅',
    desc: '历史已通关卡',
    cls: 'is-legacy',
  };
}

function escapeAttr(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
