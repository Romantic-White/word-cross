import type { MasteredRecord, SaveData, WordPack } from '../types.ts';
import { findEntryInPacks, getBaseWordPacks, getPackMeta } from '../data/registry.ts';
import { getRankInfo, getTotalClearedCount } from '../sim/progression.ts';
import { persistSaveData, toggleFavoriteWord } from '../storage/save.ts';
import { CORNER_ORNAMENT_SVG, ICONS, STUDY_BANNER_SVG } from './icons.ts';

export interface WordbookModalCallbacks {
  onSaveChanged?: () => void;
  onStartReview?: (priorityTexts: string[]) => void;
  onShareWord?: (record: MasteredRecord) => void;
}

type WordbookFilter = 'all' | 'favorites' | 'mistakes' | string;

interface ResolvedRecord {
  record: MasteredRecord;
  packId: string;
}

interface CatalogSnapshot {
  basePacks: readonly WordPack[];
  allRecords: ResolvedRecord[];
  favRecords: ResolvedRecord[];
  mistakeRecords: ResolvedRecord[];
  favSet: Set<string>;
  mistakeCounts: Map<string, number>;
  recordsByText: Map<string, ResolvedRecord>;
  countsByPack: Map<string, number>;
  grandTotal: number;
  reviewPriorityTexts: string[];
}

const STYLE_ELEMENT_ID = 'wc-wordbook-modal-styles';
const WORDBOOK_BANNER_SVG = STUDY_BANNER_SVG.replace(/wc-study-banner-/g, 'wc-wb-banner-');
const DISABLED_REVIEW_TIP = '先在盘面填完词条收录入簿，即可随时温故组卷';
const MAX_REVIEW_MISTAKES = 24;
const MAX_REVIEW_FAVORITES = 16;
const MAX_REVIEW_PRIORITY_TOTAL = 36;

export class WordbookModal {
  private backdrop: HTMLDivElement;
  private filterPack: WordbookFilter = 'all';
  private searchQuery = '';
  private getSave: () => SaveData;
  private callbacks: WordbookModalCallbacks;

  constructor(
    root: HTMLElement,
    getSave: () => SaveData,
    callbacks?: (() => void) | WordbookModalCallbacks
  ) {
    this.getSave = getSave;
    this.callbacks =
      typeof callbacks === 'function' ? { onSaveChanged: callbacks } : (callbacks ?? {});

    ensureWordbookModalStyles();

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.setAttribute('aria-label', '墨香词簿');
    this.backdrop.innerHTML = `
      <div class="modal-card wordbook-modal-card wb-modal-card">
        <header class="modal-header wb-modal-header">
          <div class="modal-title-group wb-title-group">
            <h2 class="modal-title wb-modal-title">
              <span class="modal-seal-mark" aria-hidden="true">簿</span>
              <span>墨香词簿</span>
            </h2>
            <span class="wb-rank-stamp" data-role="wb-rank" data-tone="ink"></span>
          </div>
          <button
            type="button"
            class="modal-close-btn wb-close-btn"
            data-wb-action="close"
            data-tip="关闭墨香词簿"
            aria-label="关闭墨香词簿"
          >${ICONS.close}</button>
        </header>

        <div class="modal-body wb-modal-body" data-role="wb-body">
          <section class="wb-ledger" data-role="wb-summary" aria-label="藏书总目"></section>

          <div class="wb-toolbar">
            <div
              class="wb-filter-tabs"
              role="tablist"
              aria-label="墨香词簿分类"
              data-role="wb-filters"
            ></div>
            <div class="wb-search-wrap">
              <span class="wb-search-icon" aria-hidden="true">${ICONS.search}</span>
              <input
                type="search"
                class="wb-search-input"
                data-role="wb-search"
                placeholder="搜索词句、释义、出处或题签…"
                aria-label="搜索已收录词条"
              />
              <button
                type="button"
                class="wb-search-clear"
                data-wb-action="clear-search"
                data-tip="清空搜索"
                aria-label="清空搜索"
                hidden
              >${ICONS.close}</button>
            </div>
          </div>

          <div class="wb-content" data-role="wb-content"></div>
        </div>
      </div>
    `;

    root.appendChild(this.backdrop);
    this.bindEvents();
  }

  open(): void {
    this.renderAll();
    this.backdrop.classList.add('is-open');
    const bodyEl = this.backdrop.querySelector<HTMLDivElement>('[data-role="wb-body"]');
    if (bodyEl) bodyEl.scrollTop = 0;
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

      const target = e.target as HTMLElement | null;
      if (!target) return;

      const shareBtn = target.closest<HTMLButtonElement>('[data-wb-action="share-word"]');
      if (shareBtn) {
        this.handleShareWord(shareBtn);
        return;
      }

      const favBtn = target.closest<HTMLButtonElement>('[data-wb-action="toggle-favorite"]');
      if (favBtn) {
        this.handleToggleFavorite(favBtn);
        return;
      }

      const actionEl = target.closest<HTMLElement>('[data-wb-action]');
      if (actionEl && actionEl.dataset.wbAction) {
        if (actionEl instanceof HTMLButtonElement && actionEl.disabled) return;
        this.handleAction(actionEl.dataset.wbAction);
        return;
      }

      const filterEl = target.closest<HTMLButtonElement>('[data-wb-filter]');
      if (filterEl && filterEl.dataset.wbFilter) {
        this.setFilter(filterEl.dataset.wbFilter, false);
      }
    });

    this.backdrop.addEventListener('keydown', (e) => {
      const target = e.target as HTMLElement | null;
      const tabBtn = target?.closest<HTMLButtonElement>('[role="tab"][data-wb-filter]');
      if (!tabBtn) return;

      const tabs = Array.from(
        this.backdrop.querySelectorAll<HTMLButtonElement>('[role="tab"][data-wb-filter]')
      );
      const idx = tabs.indexOf(tabBtn);
      if (idx < 0 || tabs.length === 0) return;

      let nextIdx = -1;
      if (e.key === 'ArrowRight') {
        nextIdx = (idx + 1) % tabs.length;
      } else if (e.key === 'ArrowLeft') {
        nextIdx = (idx - 1 + tabs.length) % tabs.length;
      } else if (e.key === 'Home') {
        nextIdx = 0;
      } else if (e.key === 'End') {
        nextIdx = tabs.length - 1;
      }

      if (nextIdx >= 0) {
        e.preventDefault();
        const nextFilter = tabs[nextIdx].dataset.wbFilter;
        if (nextFilter) {
          this.setFilter(nextFilter, true);
        }
      }
    });

    const input = this.backdrop.querySelector<HTMLInputElement>('[data-role="wb-search"]');
    if (input) {
      input.addEventListener('input', () => {
        this.searchQuery = input.value.trim();
        this.syncSearchClearButton();
        this.renderContentOnly();
      });
    }
  }

  private handleAction(action: string): void {
    switch (action) {
      case 'close':
        this.close();
        break;
      case 'clear-search': {
        this.searchQuery = '';
        const input = this.backdrop.querySelector<HTMLInputElement>('[data-role="wb-search"]');
        if (input) {
          input.value = '';
          input.focus();
        }
        this.syncSearchClearButton();
        this.renderContentOnly();
        break;
      }
      case 'start-review': {
        this.handleStartReview();
        break;
      }
      case 'browse-mistakes': {
        this.filterPack = 'mistakes';
        this.syncActiveFilters();
        this.renderContentOnly();
        break;
      }
      case 'browse-all': {
        this.filterPack = 'all';
        this.syncActiveFilters();
        this.renderContentOnly();
        break;
      }
      case 'browse-all-clear': {
        this.filterPack = 'all';
        this.searchQuery = '';
        const input = this.backdrop.querySelector<HTMLInputElement>('[data-role="wb-search"]');
        if (input) input.value = '';
        this.syncSearchClearButton();
        this.syncActiveFilters();
        this.renderContentOnly();
        break;
      }
    }
  }

  private setFilter(nextFilter: WordbookFilter, focusTab: boolean): void {
    if (this.filterPack === nextFilter) {
      if (focusTab) {
        this.focusFilterTab(nextFilter);
      }
      return;
    }

    this.filterPack = nextFilter;
    this.syncActiveFilters();
    this.renderContentOnly();

    const bodyEl = this.backdrop.querySelector<HTMLDivElement>('[data-role="wb-body"]');
    if (bodyEl && bodyEl.scrollTop > 140) {
      bodyEl.scrollTop = 0;
    }

    if (focusTab) {
      this.focusFilterTab(nextFilter);
    }
  }

  private focusFilterTab(filterId: WordbookFilter): void {
    const tabs = this.backdrop.querySelectorAll<HTMLButtonElement>('[role="tab"][data-wb-filter]');
    tabs.forEach((btn) => {
      if (btn.dataset.wbFilter === filterId) {
        btn.focus();
      }
    });
  }

  private handleStartReview(): void {
    const save = this.getSave();
    const snapshot = buildCatalogSnapshot(save);
    if (snapshot.reviewPriorityTexts.length === 0) return;

    this.close();
    this.callbacks.onStartReview?.(snapshot.reviewPriorityTexts);
  }

  private handleShareWord(btn: HTMLButtonElement): void {
    const wordText = btn.dataset.wordText;
    if (!wordText) return;

    const save = this.getSave();
    const snapshot = buildCatalogSnapshot(save);
    const resolved = snapshot.recordsByText.get(wordText);
    if (!resolved) return;

    this.callbacks.onShareWord?.(resolved.record);
  }

  private handleToggleFavorite(btn: HTMLButtonElement): void {
    const wordText = btn.dataset.wordText;
    if (!wordText) return;

    const save = this.getSave();
    const isNowFav = toggleFavoriteWord(save, wordText);
    persistSaveData(save);
    this.callbacks.onSaveChanged?.();

    const bodyEl = this.backdrop.querySelector<HTMLDivElement>('[data-role="wb-body"]');
    const prevScrollTop = bodyEl ? bodyEl.scrollTop : 0;

    // 同步计算词簿及生疏词中已藏心头好总数
    const snapshot = buildCatalogSnapshot(save);
    const favCount = snapshot.favRecords.length;

    const summaryFavEl = this.backdrop.querySelector<HTMLElement>(
      '[data-role="wb-summary-fav-count"]'
    );
    if (summaryFavEl) summaryFavEl.textContent = String(favCount);

    const tabFavEl = this.backdrop.querySelector<HTMLElement>('[data-role="wb-fav-tab-count"]');
    if (tabFavEl) tabFavEl.textContent = String(favCount);

    const favTabBtn = this.backdrop.querySelector<HTMLButtonElement>(
      '[role="tab"][data-wb-filter="favorites"]'
    );
    if (favTabBtn) {
      favTabBtn.classList.toggle('has-items', favCount > 0);
    }

    // 若当前停留在「心头好」筛选下取消收藏，原地移除该典籍卡，保持滚动位置不跳动
    if (this.filterPack === 'favorites' && !isNowFav) {
      const card = btn.closest<HTMLElement>('.wb-folio-card');
      const grid = card?.parentElement;
      card?.remove();

      const shelfCountEl = this.backdrop.querySelector<HTMLElement>(
        '[data-role="wb-shelf-live-count"]'
      );
      if (shelfCountEl && grid) {
        shelfCountEl.textContent = this.searchQuery
          ? `匹配 ${grid.children.length} / ${favCount} 条`
          : `已藏 ${grid.children.length} 条`;
      }

      if (!grid || grid.children.length === 0) {
        this.renderContentOnly();
      }

      if (bodyEl) {
        const maxScroll = Math.max(0, bodyEl.scrollHeight - bodyEl.clientHeight);
        bodyEl.scrollTop = Math.min(prevScrollTop, maxScroll);
      }
      return;
    }

    // 原地切换星标按钮与卡片收藏状态，不触发整页重绘与滚动条跳动
    btn.classList.toggle('is-favorited', isNowFav);
    btn.setAttribute('aria-pressed', isNowFav ? 'true' : 'false');
    btn.setAttribute(
      'aria-label',
      isNowFav ? `将「${wordText}」移出心头好` : `将「${wordText}」收入心头好`
    );
    btn.setAttribute('data-tip', isNowFav ? '移出心头好' : '收入心头好');
    btn.innerHTML = isNowFav ? ICONS.starFilled : ICONS.star;

    if (isNowFav) {
      btn.classList.remove('is-pop');
      void btn.offsetWidth;
      btn.classList.add('is-pop');
    }

    const card = btn.closest<HTMLElement>('.wb-folio-card');
    if (card) {
      card.classList.toggle('is-favorited', isNowFav);
    }

    if (bodyEl) {
      bodyEl.scrollTop = prevScrollTop;
    }
  }

  private renderAll(): void {
    const save = this.getSave();
    const snapshot = buildCatalogSnapshot(save);

    const validPackIds = new Set(snapshot.basePacks.map((p) => p.id));
    if (
      this.filterPack !== 'all' &&
      this.filterPack !== 'favorites' &&
      this.filterPack !== 'mistakes' &&
      !validPackIds.has(this.filterPack)
    ) {
      this.filterPack = 'all';
    }

    const input = this.backdrop.querySelector<HTMLInputElement>('[data-role="wb-search"]');
    if (input && input.value.trim() !== this.searchQuery) {
      input.value = this.searchQuery;
    }
    this.syncSearchClearButton();

    this.renderHeaderRank(save);
    this.renderSummary(snapshot);
    this.renderFilterTabs(snapshot);
    this.renderContent(snapshot);
  }

  private renderContentOnly(): void {
    const snapshot = buildCatalogSnapshot(this.getSave());
    this.renderContent(snapshot);
  }

  private renderHeaderRank(save: SaveData): void {
    const rank = getRankInfo(getTotalClearedCount(save));
    const rankEl = this.backdrop.querySelector<HTMLElement>('[data-role="wb-rank"]');
    if (!rankEl) return;
    rankEl.textContent = `文阶 · ${rank.current.name}`;
    rankEl.dataset.tone = rank.current.tone;
  }

  private renderSummary(snapshot: CatalogSnapshot): void {
    const summaryEl = this.backdrop.querySelector<HTMLElement>('[data-role="wb-summary"]');
    if (!summaryEl) return;

    const totalCollected = snapshot.allRecords.length;
    const grandTotal = snapshot.grandTotal;
    const favCount = snapshot.favRecords.length;
    const mistakeCount = snapshot.mistakeRecords.length;
    const canReview =
      totalCollected + mistakeCount > 0 && snapshot.reviewPriorityTexts.length > 0;
    const rawPct = grandTotal > 0 ? Math.min(100, (totalCollected / grandTotal) * 100) : 0;
    const pctLabel =
      totalCollected === 0
        ? '0%'
        : rawPct < 0.1
          ? '<0.1%'
          : `${rawPct.toFixed(1)}%`;

    const reviewTip = !canReview
      ? DISABLED_REVIEW_TIP
      : mistakeCount > 0
        ? `优先抽取 ${mistakeCount} 则生疏错词与心头好，现场组一盘温故复习卷`
        : favCount > 0
          ? '优先抽取心头好与近期收录词条，现场组一盘温故复习卷'
          : '按近期收录词条，现场组一盘温故复习卷';

    const mistakeLedgerHtml =
      mistakeCount > 0
        ? `
          <span class="wb-ledger-sep" aria-hidden="true">·</span>
          <span class="wb-ledger-mistakes">
            <span>生疏 <strong class="tnum">${mistakeCount}</strong></span>
          </span>
        `
        : '';

    const packCellsHtml = snapshot.basePacks
      .map((pack) => {
        const meta = getPackMeta(pack.id);
        const count = snapshot.countsByPack.get(pack.id) ?? 0;
        const active = this.filterPack === pack.id;
        return `
          <button
            type="button"
            class="wb-ledger-pack ${active ? 'is-active' : ''}"
            data-wb-filter="${escapeHtml(pack.id)}"
            data-tone="${meta.tone}"
            data-tip="查看「${escapeHtml(pack.name)}」已藏 ${count} / ${pack.entries.length.toLocaleString()} 条"
          >
            <span class="wb-pack-swatch" aria-hidden="true"></span>
            <span class="wb-pack-name">${escapeHtml(pack.shortName)}</span>
            <span class="wb-pack-ratio tnum">${count}/${pack.entries.length}</span>
          </button>
        `;
      })
      .join('');

    summaryEl.innerHTML = `
      <div class="wb-ledger-top">
        <div class="wb-ledger-main">
          <span class="wb-ledger-icon" aria-hidden="true">${ICONS.book}</span>
          <span>藏书 <strong class="tnum">${totalCollected.toLocaleString()}</strong> / <span class="tnum">${grandTotal.toLocaleString()}</span> 条</span>
          <span class="wb-ledger-sep" aria-hidden="true">·</span>
          <span class="wb-ledger-fav">
            <span class="wb-ledger-star" aria-hidden="true">${ICONS.starFilled}</span>
            <span>心头好 <strong class="tnum" data-role="wb-summary-fav-count">${favCount}</strong></span>
          </span>
          ${mistakeLedgerHtml}
        </div>
        <div class="wb-ledger-actions">
          <span class="wb-ledger-pct tnum">收揽 ${pctLabel}</span>
          <span
            class="wb-review-btn-wrap ${canReview ? '' : 'is-disabled'}"
            ${canReview ? '' : `data-tip="${escapeHtml(DISABLED_REVIEW_TIP)}"`}
          >
            <button
              type="button"
              class="wb-review-btn ${canReview ? '' : 'is-disabled'}"
              data-wb-action="start-review"
              data-tip="${escapeHtml(reviewTip)}"
              aria-label="${escapeHtml(canReview ? '温故组卷' : DISABLED_REVIEW_TIP)}"
              ${canReview ? '' : 'disabled'}
            >
              <span class="wb-review-btn-icon" aria-hidden="true">${ICONS.brush}</span>
              <span>温故组卷</span>
            </button>
          </span>
        </div>
      </div>
      <div class="wb-ledger-track" aria-hidden="true">
        <div class="wb-ledger-fill" style="width:${rawPct.toFixed(2)}%"></div>
      </div>
      <div class="wb-ledger-packs" aria-label="各卷词库收录统计">
        ${packCellsHtml}
      </div>
    `;
  }

  private renderFilterTabs(snapshot: CatalogSnapshot): void {
    const container = this.backdrop.querySelector<HTMLDivElement>('[data-role="wb-filters"]');
    if (!container) return;

    const allActive = this.filterPack === 'all';
    const favActive = this.filterPack === 'favorites';
    const mistakesActive = this.filterPack === 'mistakes';
    const favCount = snapshot.favRecords.length;
    const mistakeCount = snapshot.mistakeRecords.length;

    const packTabsHtml = snapshot.basePacks
      .map((pack) => {
        const meta = getPackMeta(pack.id);
        const count = snapshot.countsByPack.get(pack.id) ?? 0;
        const active = this.filterPack === pack.id;
        return `
          <button
            type="button"
            role="tab"
            class="wb-filter-tab ${active ? 'is-active' : ''}"
            aria-selected="${active ? 'true' : 'false'}"
            tabindex="${active ? '0' : '-1'}"
            data-wb-filter="${escapeHtml(pack.id)}"
            data-tone="${meta.tone}"
            data-tip="${escapeHtml(`${pack.name} · 已收录 ${count} / ${pack.entries.length.toLocaleString()} 条`)}"
          >
            <span class="wb-filter-dot" aria-hidden="true"></span>
            <span class="wb-filter-label">
              <span class="wb-tab-full">${escapeHtml(pack.name)}</span>
              <span class="wb-tab-short">${escapeHtml(pack.shortName)}</span>
            </span>
            <span class="wb-filter-count tnum">${count}</span>
          </button>
        `;
      })
      .join('');

    container.innerHTML = `
      <button
        type="button"
        role="tab"
        class="wb-filter-tab is-all ${allActive ? 'is-active' : ''}"
        aria-selected="${allActive ? 'true' : 'false'}"
        tabindex="${allActive ? '0' : '-1'}"
        data-wb-filter="all"
      >
        <span class="wb-filter-label">全部</span>
        <span class="wb-filter-count tnum">${snapshot.allRecords.length}</span>
      </button>
      <button
        type="button"
        role="tab"
        class="wb-filter-tab is-fav ${favActive ? 'is-active' : ''} ${favCount > 0 ? 'has-items' : ''}"
        aria-selected="${favActive ? 'true' : 'false'}"
        tabindex="${favActive ? '0' : '-1'}"
        data-wb-filter="favorites"
        data-tip="收藏偏爱的佳词名句，随时品读"
      >
        <span class="wb-filter-icon" aria-hidden="true">${ICONS.starFilled}</span>
        <span class="wb-filter-label">心头好</span>
        <span class="wb-filter-count tnum" data-role="wb-fav-tab-count">${favCount}</span>
      </button>
      <button
        type="button"
        role="tab"
        class="wb-filter-tab is-mistakes ${mistakesActive ? 'is-active' : ''} ${mistakeCount > 0 ? 'has-items' : ''}"
        aria-selected="${mistakesActive ? 'true' : 'false'}"
        tabindex="${mistakesActive ? '0' : '-1'}"
        data-wb-filter="mistakes"
        data-tip="汇总曾答错或请教过的生疏词句，便于重点巩固"
      >
        <span class="wb-filter-icon" aria-hidden="true">${ICONS.seal}</span>
        <span class="wb-filter-label">生疏错词</span>
        <span class="wb-filter-count tnum" data-role="wb-mistakes-tab-count">${mistakeCount}</span>
      </button>
      ${packTabsHtml}
    `;
  }

  private syncActiveFilters(): void {
    const tabs = this.backdrop.querySelectorAll<HTMLButtonElement>('[role="tab"][data-wb-filter]');
    tabs.forEach((btn) => {
      const active = btn.dataset.wbFilter === this.filterPack;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.tabIndex = active ? 0 : -1;
    });

    const ledgerBtns = this.backdrop.querySelectorAll<HTMLButtonElement>(
      '.wb-ledger-pack[data-wb-filter]'
    );
    ledgerBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.wbFilter === this.filterPack);
    });
  }

  private syncSearchClearButton(): void {
    const clearBtn = this.backdrop.querySelector<HTMLButtonElement>(
      '[data-wb-action="clear-search"]'
    );
    if (clearBtn) {
      clearBtn.hidden = this.searchQuery.length === 0;
    }
  }

  private renderContent(snapshot: CatalogSnapshot): void {
    const contentEl = this.backdrop.querySelector<HTMLDivElement>('[data-role="wb-content"]');
    if (!contentEl) return;

    const q = this.searchQuery.toLowerCase();
    const matchQuery = (item: ResolvedRecord): boolean => {
      if (!q) return true;
      const { record, packId } = item;
      const meta = getPackMeta(packId);
      return (
        record.text.toLowerCase().includes(q) ||
        record.meaning.toLowerCase().includes(q) ||
        (record.origin ? record.origin.toLowerCase().includes(q) : false) ||
        (record.tag ? record.tag.toLowerCase().includes(q) : false) ||
        meta.label.toLowerCase().includes(q) ||
        meta.shortName.toLowerCase().includes(q)
      );
    };

    if (this.filterPack === 'mistakes') {
      const matchedMistakes = snapshot.mistakeRecords.filter(matchQuery);
      if (snapshot.mistakeRecords.length === 0) {
        contentEl.innerHTML = renderEmptyFolio({
          title: '暂无生疏错词，落笔皆稳',
          body: '答题时若偶有错落或请教提示，对应词句会自动记入此册，便于日后温故巩固。',
          actionsHtml:
            snapshot.allRecords.length > 0
              ? `
                <button type="button" class="wb-empty-btn" data-wb-action="browse-all-clear">
                  浏览全部藏书
                </button>
              `
              : undefined,
        });
        return;
      }

      if (matchedMistakes.length === 0) {
        contentEl.innerHTML = renderEmptyFolio({
          title: `生疏错词中未寻得「${escapeHtml(this.searchQuery)}」`,
          body: '可清空检索查看全部生疏词句，或前往全部藏书中翻检。',
          actionsHtml: `
            <button type="button" class="wb-empty-btn" data-wb-action="clear-search">清空检索</button>
            <button type="button" class="wb-empty-btn is-subtle" data-wb-action="browse-all">在全部藏书中找</button>
          `,
        });
        return;
      }

      contentEl.innerHTML = `
        <div class="wb-shelf-intro is-mistakes">
          <span class="wb-shelf-intro-main">
            <span class="wb-shelf-intro-icon" aria-hidden="true">${ICONS.seal}</span>
            <strong>生疏错词</strong>
            <span class="wb-shelf-intro-desc">朱笔记痕，温故知新</span>
          </span>
          <span class="wb-shelf-intro-count tnum">${
            q
              ? `匹配 ${matchedMistakes.length} / ${snapshot.mistakeRecords.length} 条`
              : `待巩固 ${matchedMistakes.length} 条`
          }</span>
        </div>
        <div class="wb-folio-grid">
          ${matchedMistakes
            .map((item) =>
              renderEntryCard(
                item.record,
                item.packId,
                snapshot.favSet.has(item.record.text),
                snapshot.mistakeCounts.get(item.record.text) ?? 0
              )
            )
            .join('')}
        </div>
      `;
      return;
    }

    if (this.filterPack === 'favorites') {
      const matchedFavs = snapshot.favRecords.filter(matchQuery);
      if (snapshot.favRecords.length === 0) {
        contentEl.innerHTML = renderEmptyFolio({
          title: '暂未点藏心头好',
          body: '阅簿之时轻点词卡右上星标，便可将偏爱的佳词名句收归此处，案头常伴细品。',
          actionsHtml:
            snapshot.allRecords.length > 0
              ? `
                <button type="button" class="wb-empty-btn" data-wb-action="browse-all-clear">
                  浏览全部藏书
                </button>
              `
              : undefined,
        });
        return;
      }

      if (matchedFavs.length === 0) {
        contentEl.innerHTML = renderEmptyFolio({
          title: `心头好中未寻得「${escapeHtml(this.searchQuery)}」`,
          body: '可清空检索查看全部心头好，或前往全部藏书中翻检。',
          actionsHtml: `
            <button type="button" class="wb-empty-btn" data-wb-action="clear-search">清空检索</button>
            <button type="button" class="wb-empty-btn is-subtle" data-wb-action="browse-all">在全部藏书中找</button>
          `,
        });
        return;
      }

      contentEl.innerHTML = `
        <div class="wb-shelf-intro is-fav">
          <span class="wb-shelf-intro-main">
            <span class="wb-shelf-intro-icon" aria-hidden="true">${ICONS.starFilled}</span>
            <strong>心头好</strong>
            <span class="wb-shelf-intro-desc">偏爱佳句，一案常伴</span>
          </span>
          <span class="wb-shelf-intro-count tnum" data-role="wb-shelf-live-count">${
            q
              ? `匹配 ${matchedFavs.length} / ${snapshot.favRecords.length} 条`
              : `已藏 ${matchedFavs.length} 条`
          }</span>
        </div>
        <div class="wb-folio-grid">
          ${matchedFavs
            .map((item) =>
              renderEntryCard(
                item.record,
                item.packId,
                true,
                snapshot.mistakeCounts.get(item.record.text) ?? 0
              )
            )
            .join('')}
        </div>
      `;
      return;
    }

    if (snapshot.allRecords.length === 0) {
      contentEl.innerHTML = renderEmptyFolio({
        title: '书架虚席，静候墨香',
        body: '在盘面中填成任意一则词句，皆会自动收入此簿，随时展卷温故。',
        actionsHtml:
          snapshot.mistakeRecords.length > 0
            ? `
              <button type="button" class="wb-empty-btn" data-wb-action="browse-mistakes">
                查看生疏错词（${snapshot.mistakeRecords.length}）
              </button>
            `
            : undefined,
      });
      return;
    }

    if (this.filterPack === 'all') {
      const groupsHtml = snapshot.basePacks
        .map((pack) => {
          const meta = getPackMeta(pack.id);
          const packAll = snapshot.allRecords.filter((item) => item.packId === pack.id);
          const packMatched = packAll.filter(matchQuery);
          if (q && packMatched.length === 0) return '';

          const bodyHtml =
            packMatched.length === 0
              ? `<div class="wb-shelf-empty">尚待收录${escapeHtml(pack.name)}，游历该词库通关即可自动入簿。</div>`
              : `<div class="wb-folio-grid">${packMatched
                  .map((item) =>
                    renderEntryCard(
                      item.record,
                      item.packId,
                      snapshot.favSet.has(item.record.text),
                      snapshot.mistakeCounts.get(item.record.text) ?? 0
                    )
                  )
                  .join('')}</div>`;

          return `
            <details class="wb-shelf-group" data-tone="${meta.tone}" ${packMatched.length > 0 ? 'open' : ''}>
              <summary class="wb-shelf-summary">
                <span class="wb-shelf-title-wrap">
                  <span class="wb-shelf-chevron" aria-hidden="true">${ICONS.chevronRight}</span>
                  <span class="wb-shelf-bar" aria-hidden="true"></span>
                  <span class="wb-shelf-title">${escapeHtml(pack.name)}</span>
                </span>
                <span class="wb-shelf-count tnum">已收录 ${packAll.length} / ${pack.entries.length.toLocaleString()}${
                  q ? ` · 匹配 ${packMatched.length}` : ''
                }</span>
              </summary>
              <div class="wb-shelf-body">${bodyHtml}</div>
            </details>
          `;
        })
        .filter(Boolean)
        .join('');

      if (!groupsHtml) {
        contentEl.innerHTML = renderEmptyFolio({
          title: `未寻得「${escapeHtml(this.searchQuery)}」相关词条`,
          body: '请更换关键字词、释义或典籍出处再试，亦可清空检索回到全卷书目。',
          actionsHtml: `
            <button type="button" class="wb-empty-btn" data-wb-action="clear-search">清空检索</button>
          `,
        });
        return;
      }

      contentEl.innerHTML = groupsHtml;
      return;
    }

    // 单一基础词库筛选视图
    const currentPack = snapshot.basePacks.find((p) => p.id === this.filterPack);
    const meta = getPackMeta(this.filterPack);
    const packAll = snapshot.allRecords.filter((item) => item.packId === this.filterPack);
    const packMatched = packAll.filter(matchQuery);

    if (packAll.length === 0) {
      contentEl.innerHTML = renderEmptyFolio({
        title: `「${escapeHtml(meta.label)}」尚待开卷`,
        body: currentPack
          ? `${escapeHtml(currentPack.description)} 游历此词库成词后，将自动留存此册。`
          : `当前尚未收录${escapeHtml(meta.label)}词条，游历对应词库即可自动收藏。`,
        actionsHtml: `
          <button type="button" class="wb-empty-btn" data-wb-action="browse-all-clear">
            查看全部藏书
          </button>
        `,
      });
      return;
    }

    if (packMatched.length === 0) {
      contentEl.innerHTML = renderEmptyFolio({
        title: `「${escapeHtml(meta.label)}」中未寻得「${escapeHtml(this.searchQuery)}」`,
        body: '可清空检索阅览本册全部已藏词条，或切回「全部」跨卷翻检。',
        actionsHtml: `
          <button type="button" class="wb-empty-btn" data-wb-action="clear-search">清空检索</button>
          <button type="button" class="wb-empty-btn is-subtle" data-wb-action="browse-all">在全部藏书中找</button>
        `,
      });
      return;
    }

    const totalInPack = currentPack ? currentPack.entries.length : packAll.length;

    contentEl.innerHTML = `
      <div class="wb-shelf-intro" data-tone="${meta.tone}">
        <span class="wb-shelf-intro-main">
          <span class="wb-shelf-bar" aria-hidden="true"></span>
          <strong>${escapeHtml(meta.label)}</strong>
          ${
            currentPack
              ? `<span class="wb-shelf-intro-desc">${escapeHtml(currentPack.description)}</span>`
              : ''
          }
        </span>
        <span class="wb-shelf-intro-count tnum">${
          q
            ? `匹配 ${packMatched.length} / 已收录 ${packAll.length}`
            : `已收录 ${packAll.length} / ${totalInPack.toLocaleString()}`
        }</span>
      </div>
      <div class="wb-folio-grid">
        ${packMatched
          .map((item) =>
            renderEntryCard(
              item.record,
              item.packId,
              snapshot.favSet.has(item.record.text),
              snapshot.mistakeCounts.get(item.record.text) ?? 0
            )
          )
          .join('')}
      </div>
    `;
  }
}

function buildCatalogSnapshot(save: SaveData): CatalogSnapshot {
  const basePacks = getBaseWordPacks();
  const basePackIds = new Set(basePacks.map((p) => p.id));
  const fallbackPackId = basePacks[0]?.id ?? 'idioms';

  const countsByPack = new Map<string, number>();
  let grandTotal = 0;
  for (const pack of basePacks) {
    countsByPack.set(pack.id, 0);
    grandTotal += pack.entries.length;
  }

  const recordsByText = new Map<string, ResolvedRecord>();
  const allRecords: ResolvedRecord[] = Object.values(save.wordbook)
    .filter((rec): rec is MasteredRecord => Boolean(rec && rec.text))
    .sort((a, b) => b.masteredAt - a.masteredAt)
    .map((record) => {
      const packId = resolveRecordPackId(record, basePackIds, fallbackPackId);
      countsByPack.set(packId, (countsByPack.get(packId) ?? 0) + 1);
      const resolved: ResolvedRecord = { record, packId };
      recordsByText.set(record.text, resolved);
      return resolved;
    });

  const mistakeCounts = new Map<string, number>();
  const mistakeRecords: ResolvedRecord[] = [];
  const rawMistakes = save.mistakeWords ?? {};
  for (const [text, rawCount] of Object.entries(rawMistakes)) {
    const count = Math.floor(Number(rawCount));
    if (!text || !Number.isFinite(count) || count <= 0) continue;

    let resolved = recordsByText.get(text);
    if (!resolved) {
      const found = findEntryInPacks(text);
      if (!found) continue;
      const packId = basePackIds.has(found.packId) ? found.packId : fallbackPackId;
      const record: MasteredRecord = {
        text: found.entry.text,
        meaning: found.entry.meaning,
        packId,
        masteredAt: 0,
        count: 0,
      };
      if (found.entry.origin) record.origin = found.entry.origin;
      if (found.entry.tag) record.tag = found.entry.tag;
      resolved = { record, packId };
      recordsByText.set(text, resolved);
    }

    mistakeCounts.set(text, count);
    mistakeRecords.push(resolved);
  }

  mistakeRecords.sort((a, b) => {
    const cntDiff =
      (mistakeCounts.get(b.record.text) ?? 0) - (mistakeCounts.get(a.record.text) ?? 0);
    if (cntDiff !== 0) return cntDiff;
    const timeDiff = b.record.masteredAt - a.record.masteredAt;
    if (timeDiff !== 0) return timeDiff;
    return a.record.text.localeCompare(b.record.text, 'zh-Hans-CN');
  });

  const favSet = new Set<string>(Array.isArray(save.favorites) ? save.favorites : []);
  const favRecords: ResolvedRecord[] = [];
  const favAdded = new Set<string>();
  for (const item of allRecords) {
    if (favSet.has(item.record.text) && !favAdded.has(item.record.text)) {
      favAdded.add(item.record.text);
      favRecords.push(item);
    }
  }
  for (const item of mistakeRecords) {
    if (favSet.has(item.record.text) && !favAdded.has(item.record.text)) {
      favAdded.add(item.record.text);
      favRecords.push(item);
    }
  }

  const reviewPriorityTexts = collectReviewPriorityTexts(
    mistakeRecords,
    favRecords,
    allRecords
  );

  return {
    basePacks,
    allRecords,
    favRecords,
    mistakeRecords,
    favSet,
    mistakeCounts,
    recordsByText,
    countsByPack,
    grandTotal,
    reviewPriorityTexts,
  };
}

function collectReviewPriorityTexts(
  mistakeRecords: readonly ResolvedRecord[],
  favRecords: readonly ResolvedRecord[],
  allRecords: readonly ResolvedRecord[]
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  const pushUnique = (text: string): boolean => {
    if (!text || seen.has(text)) return false;
    seen.add(text);
    result.push(text);
    return true;
  };

  // 1. 优先收录生疏错词（按错次降序）
  for (const item of mistakeRecords) {
    if (result.length >= MAX_REVIEW_MISTAKES) break;
    pushUnique(item.record.text);
  }

  // 2. 其次收录心头好词条
  let favAdded = 0;
  for (const item of favRecords) {
    if (favAdded >= MAX_REVIEW_FAVORITES || result.length >= MAX_REVIEW_PRIORITY_TOTAL) break;
    if (pushUnique(item.record.text)) favAdded++;
  }

  // 3. 补足最近收录的词条（已按 masteredAt 降序）
  for (const item of allRecords) {
    if (result.length >= MAX_REVIEW_PRIORITY_TOTAL) break;
    pushUnique(item.record.text);
  }

  return result;
}

function resolveRecordPackId(
  record: MasteredRecord,
  basePackIds: ReadonlySet<string>,
  fallbackPackId: string
): string {
  if (basePackIds.has(record.packId)) {
    return record.packId;
  }
  const found = findEntryInPacks(record.text);
  if (found && basePackIds.has(found.packId)) {
    return found.packId;
  }
  return fallbackPackId;
}

function renderEntryCard(
  rec: MasteredRecord,
  resolvedPackId: string,
  isFavorited: boolean,
  mistakeCount = 0
): string {
  const meta = getPackMeta(resolvedPackId);
  const mistakeTagHtml =
    mistakeCount > 0
      ? `<span class="wb-mistake-tag tnum" aria-label="${escapeHtml(`曾误 ${mistakeCount} 次`)}">曾误 ×${mistakeCount}</span>`
      : '';
  const tagText = rec.tag?.trim();
  const tagNoteHtml =
    tagText && tagText !== meta.shortName
      ? `<span class="wb-meta-note">${escapeHtml(tagText)}</span>`
      : '';
  const revisitHtml =
    rec.count > 1
      ? `<span class="wb-meta-note is-revisit tnum">温故 ${rec.count} 次</span>`
      : '';

  const rawOrigin = rec.origin?.trim() ?? '';
  const cleanOrigin = rawOrigin.replace(/^——\s*/, '');
  const originFooterHtml = cleanOrigin
    ? `<footer class="wb-card-origin">—— ${escapeHtml(cleanOrigin)}</footer>`
    : '';

  const favLabel = isFavorited
    ? `将「${rec.text}」移出心头好`
    : `将「${rec.text}」收入心头好`;

  return `
    <article
      class="wb-folio-card ${isFavorited ? 'is-favorited' : ''} ${mistakeCount > 0 ? 'has-mistake' : ''}"
      data-tone="${meta.tone}"
    >
      <div class="wb-card-head">
        <div class="wb-card-title-block">
          <h3 class="wb-card-word">${escapeHtml(rec.text)}</h3>
          <div class="wb-card-meta">
            <span
              class="wb-cat-seal"
              data-tone="${meta.tone}"
              aria-label="${escapeHtml(`分类：${meta.label}`)}"
            >${escapeHtml(meta.shortName)}</span>
            ${mistakeTagHtml}
            ${tagNoteHtml}
            ${revisitHtml}
          </div>
        </div>
        <div class="wb-card-actions">
          <button
            type="button"
            class="wb-share-btn"
            data-wb-action="share-word"
            data-word-text="${escapeHtml(rec.text)}"
            data-tip="为本句制宣纸书签图留念"
            aria-label="制笺留念"
          >${ICONS.scroll}</button>
          <button
            type="button"
            class="wb-fav-btn ${isFavorited ? 'is-favorited' : ''}"
            data-wb-action="toggle-favorite"
            data-word-text="${escapeHtml(rec.text)}"
            aria-pressed="${isFavorited ? 'true' : 'false'}"
            aria-label="${escapeHtml(favLabel)}"
            data-tip="${isFavorited ? '移出心头好' : '收入心头好'}"
          >${isFavorited ? ICONS.starFilled : ICONS.star}</button>
        </div>
      </div>
      <p class="wb-card-meaning">${escapeHtml(rec.meaning)}</p>
      ${originFooterHtml}
    </article>
  `;
}

function renderEmptyFolio(opts: {
  title: string;
  body: string;
  actionsHtml?: string;
}): string {
  const actionsBlock = opts.actionsHtml
    ? `<div class="wb-empty-actions">${opts.actionsHtml}</div>`
    : '';

  return `
    <div class="wb-empty-folio">
      <div class="wb-empty-art-frame" aria-hidden="true">
        <span class="wb-empty-corner is-tl">${CORNER_ORNAMENT_SVG}</span>
        <span class="wb-empty-corner is-tr">${CORNER_ORNAMENT_SVG}</span>
        <div class="wb-empty-art">${WORDBOOK_BANNER_SVG}</div>
      </div>
      <h3 class="wb-empty-title">${opts.title}</h3>
      <p class="wb-empty-desc">${opts.body}</p>
      ${actionsBlock}
    </div>
  `;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function ensureWordbookModalStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ELEMENT_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = `
/* ==================== 墨香词簿（线装典籍册页美学） ==================== */
.wb-modal-card {
  --wb-tone-jade: var(--jade);
  --wb-tone-jade-bg: rgba(42, 120, 88, 0.08);
  --wb-tone-jade-bd: rgba(42, 120, 88, 0.38);

  --wb-tone-seal: var(--seal-red);
  --wb-tone-seal-bg: rgba(184, 59, 42, 0.08);
  --wb-tone-seal-bd: rgba(184, 59, 42, 0.38);

  --wb-tone-gold: var(--gold);
  --wb-tone-gold-bg: rgba(169, 116, 31, 0.09);
  --wb-tone-gold-bd: rgba(169, 116, 31, 0.4);

  --wb-tone-plum: #7d3e55;
  --wb-tone-plum-bg: rgba(125, 62, 85, 0.08);
  --wb-tone-plum-bd: rgba(125, 62, 85, 0.38);

  --wb-tone-indigo: #2f5174;
  --wb-tone-indigo-bg: rgba(47, 81, 116, 0.08);
  --wb-tone-indigo-bd: rgba(47, 81, 116, 0.38);

  --wb-tone-bamboo: #376a4d;
  --wb-tone-bamboo-bg: rgba(55, 106, 77, 0.08);
  --wb-tone-bamboo-bd: rgba(55, 106, 77, 0.38);

  max-width: 790px;
  max-height: 86dvh;
}

html[data-theme='night'] .wb-modal-card {
  --wb-tone-jade: #66b892;
  --wb-tone-jade-bg: rgba(102, 184, 146, 0.14);
  --wb-tone-jade-bd: rgba(102, 184, 146, 0.42);

  --wb-tone-seal: #e27863;
  --wb-tone-seal-bg: rgba(226, 120, 99, 0.14);
  --wb-tone-seal-bd: rgba(226, 120, 99, 0.44);

  --wb-tone-gold: #d6a856;
  --wb-tone-gold-bg: rgba(214, 168, 86, 0.14);
  --wb-tone-gold-bd: rgba(214, 168, 86, 0.44);

  --wb-tone-plum: #cc869f;
  --wb-tone-plum-bg: rgba(204, 134, 159, 0.14);
  --wb-tone-plum-bd: rgba(204, 134, 159, 0.42);

  --wb-tone-indigo: #7ea9d4;
  --wb-tone-indigo-bg: rgba(126, 169, 212, 0.14);
  --wb-tone-indigo-bd: rgba(126, 169, 212, 0.42);

  --wb-tone-bamboo: #6cb389;
  --wb-tone-bamboo-bg: rgba(108, 179, 137, 0.14);
  --wb-tone-bamboo-bd: rgba(108, 179, 137, 0.42);
}

.wb-modal-card [data-tone='jade'] {
  --wb-tone: var(--wb-tone-jade);
  --wb-tone-bg: var(--wb-tone-jade-bg);
  --wb-tone-bd: var(--wb-tone-jade-bd);
}

.wb-modal-card [data-tone='seal'],
.wb-modal-card [data-tone='cinnabar'] {
  --wb-tone: var(--wb-tone-seal);
  --wb-tone-bg: var(--wb-tone-seal-bg);
  --wb-tone-bd: var(--wb-tone-seal-bd);
}

.wb-modal-card [data-tone='gold'] {
  --wb-tone: var(--wb-tone-gold);
  --wb-tone-bg: var(--wb-tone-gold-bg);
  --wb-tone-bd: var(--wb-tone-gold-bd);
}

.wb-modal-card [data-tone='plum'] {
  --wb-tone: var(--wb-tone-plum);
  --wb-tone-bg: var(--wb-tone-plum-bg);
  --wb-tone-bd: var(--wb-tone-plum-bd);
}

.wb-modal-card [data-tone='indigo'] {
  --wb-tone: var(--wb-tone-indigo);
  --wb-tone-bg: var(--wb-tone-indigo-bg);
  --wb-tone-bd: var(--wb-tone-indigo-bd);
}

.wb-modal-card [data-tone='bamboo'] {
  --wb-tone: var(--wb-tone-bamboo);
  --wb-tone-bg: var(--wb-tone-bamboo-bg);
  --wb-tone-bd: var(--wb-tone-bamboo-bd);
}

/* ---------- 头部：朱印 + 标题 + 典雅文阶印签 ---------- */
.wb-modal-header {
  padding: 14px 20px;
}

.wb-title-group {
  display: flex;
  align-items: center;
  gap: 11px;
  flex-wrap: wrap;
  min-width: 0;
}

.wb-modal-title {
  gap: 9px;
}

.wb-modal-card .modal-seal-mark {
  width: 30px;
  height: 30px;
  border-radius: 6px;
  background: var(--seal-red);
  color: #faf4e8;
  font-family: var(--font-serif);
  font-size: 17px;
  font-weight: 700;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  user-select: none;
  box-shadow:
    inset 0 0 0 1.5px rgba(250, 244, 232, 0.45),
    0 2px 6px rgba(184, 59, 42, 0.22);
}

.wb-rank-stamp {
  display: inline-flex;
  align-items: center;
  font-family: var(--font-serif);
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  line-height: 1.4;
  padding: 2px 9px;
  border-radius: 4px;
  border: 1px solid var(--paper-border-strong);
  color: var(--ink-secondary);
  background: var(--paper-bg);
  box-shadow: inset 0 0 0 1px rgba(255, 253, 248, 0.45);
  white-space: nowrap;
}

.wb-rank-stamp[data-tone='jade'],
.wb-rank-stamp[data-tone='gold'],
.wb-rank-stamp[data-tone='seal'] {
  color: var(--wb-tone);
  border-color: var(--wb-tone-bd);
  background: var(--wb-tone-bg);
}

html[data-theme='night'] .wb-rank-stamp {
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
}

.wb-close-btn svg {
  width: 18px;
  height: 18px;
  display: block;
}

/* ---------- 主体与藏书总目 ---------- */
.wb-modal-body {
  display: flex;
  flex-direction: column;
  gap: 13px;
  padding: 15px 20px 22px;
}

.wb-ledger {
  background: var(--paper-bg-warm);
  border: 1px solid var(--paper-border);
  border-radius: 10px;
  padding: 12px 14px 11px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.wb-ledger-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.wb-ledger-main {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: var(--ui-text);
  color: var(--ink-primary);
}

.wb-ledger-main strong {
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 2px);
  color: var(--seal-red);
}

.wb-ledger-icon,
.wb-ledger-star {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.wb-ledger-icon {
  color: var(--ink-secondary);
}

.wb-ledger-icon svg {
  width: 17px;
  height: 17px;
}

.wb-ledger-sep {
  color: var(--ink-muted);
  margin: 0 1px;
}

.wb-ledger-fav {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--ui-text-sm);
  color: var(--ink-secondary);
}

.wb-ledger-fav strong {
  font-size: var(--ui-text);
  color: var(--gold);
}

.wb-ledger-star {
  color: var(--gold);
}

.wb-ledger-star svg {
  width: 14px;
  height: 14px;
}

.wb-ledger-mistakes {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--ui-text-sm);
  color: var(--ink-secondary);
}

.wb-ledger-mistakes strong {
  font-size: var(--ui-text);
  color: var(--seal-red);
}

.wb-ledger-actions {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-left: auto;
}

.wb-ledger-pct {
  font-family: var(--font-serif);
  font-size: var(--ui-text-sm);
  color: var(--ink-muted);
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.wb-review-btn-wrap {
  display: inline-flex;
  align-items: center;
}

.wb-review-btn-wrap.is-disabled {
  cursor: not-allowed;
}

.wb-review-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 34px;
  padding: 5px 12px;
  border-radius: 7px;
  border: 1px solid var(--seal-red-deep);
  background: linear-gradient(
    155deg,
    var(--modal-seal-bg-top, var(--seal-red)) 0%,
    var(--modal-seal-bg-bot, var(--seal-red-deep)) 100%
  );
  color: var(--modal-seal-ink, var(--paper-card));
  font-family: var(--font-serif);
  font-size: var(--ui-text-sm);
  font-weight: 700;
  letter-spacing: 0.06em;
  line-height: 1.2;
  white-space: nowrap;
  box-shadow:
    inset 0 0 0 1px var(--gold-border),
    0 2px 8px var(--seal-red-soft);
  transition: filter 0.14s ease, box-shadow 0.14s ease, transform 0.12s ease;
}

.wb-review-btn-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.wb-review-btn-icon svg {
  width: 15px;
  height: 15px;
  display: block;
}

.wb-review-btn:hover:not(:disabled) {
  filter: brightness(1.06);
  box-shadow:
    inset 0 0 0 1px var(--gold),
    0 4px 12px var(--seal-red-ring);
  transform: translateY(-1px);
}

.wb-review-btn:active:not(:disabled) {
  transform: translateY(0);
}

.wb-review-btn:disabled {
  background: var(--paper-bg);
  color: var(--ink-muted);
  border-color: var(--paper-border-strong);
  box-shadow: none;
  opacity: 0.72;
  pointer-events: none;
  cursor: not-allowed;
}

.wb-ledger-track {
  height: 4px;
  border-radius: 999px;
  background: var(--paper-border);
  overflow: hidden;
}

.wb-ledger-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--jade) 0%, var(--gold) 100%);
  transition: width 0.25s ease;
}

.wb-ledger-packs {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px;
}

.wb-ledger-pack {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 5px 6px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: rgba(255, 253, 248, 0.56);
  color: var(--ink-secondary);
  font-size: 12px;
  line-height: 1.2;
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease;
}

html[data-theme='night'] .wb-ledger-pack {
  background: rgba(255, 255, 255, 0.04);
}

.wb-ledger-pack:hover {
  border-color: var(--wb-tone-bd);
  color: var(--ink-primary);
}

.wb-ledger-pack.is-active {
  border-color: var(--wb-tone-bd);
  background: var(--wb-tone-bg);
  color: var(--wb-tone);
  font-weight: 700;
}

.wb-pack-swatch {
  width: 6px;
  height: 6px;
  border-radius: 1.5px;
  background: var(--wb-tone);
  flex-shrink: 0;
  opacity: 0.82;
}

.wb-pack-name {
  font-family: var(--font-serif);
  font-weight: 700;
  white-space: nowrap;
}

.wb-pack-ratio {
  font-size: 11px;
  color: var(--ink-muted);
  white-space: nowrap;
}

.wb-ledger-pack.is-active .wb-pack-ratio {
  color: var(--wb-tone);
}

/* ---------- 书签筛选条 + 检索框 ---------- */
.wb-toolbar {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.wb-filter-tabs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  padding-bottom: 9px;
  border-bottom: 1px solid var(--paper-border);
}

.wb-filter-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 35px;
  padding: 5px 10px;
  border-radius: 6px;
  border: 1px solid var(--paper-border);
  background: var(--paper-card);
  color: var(--ink-secondary);
  font-family: var(--font-serif);
  font-size: var(--ui-text-sm);
  font-weight: 700;
  letter-spacing: 0.03em;
  white-space: nowrap;
  transition: color 0.14s ease, border-color 0.14s ease, background-color 0.14s ease, box-shadow 0.14s ease;
}

.wb-filter-tab:hover {
  color: var(--ink-primary);
  border-color: var(--paper-border-strong);
  background: var(--paper-bg-warm);
}

.wb-filter-tab.is-all.is-active {
  color: var(--seal-red);
  border-color: var(--wb-tone-seal-bd);
  background: var(--wb-tone-seal-bg);
  box-shadow: inset 0 -2px 0 var(--seal-red);
}

.wb-filter-tab.is-fav .wb-filter-icon {
  display: inline-flex;
  align-items: center;
  color: var(--ink-muted);
  transition: color 0.14s ease;
}

.wb-filter-tab.is-fav .wb-filter-icon svg {
  width: 14px;
  height: 14px;
}

.wb-filter-tab.is-fav.has-items .wb-filter-icon,
.wb-filter-tab.is-fav.is-active .wb-filter-icon {
  color: var(--gold);
}

.wb-filter-tab.is-fav.is-active {
  color: var(--wb-tone-gold);
  border-color: var(--wb-tone-gold-bd);
  background: var(--wb-tone-gold-bg);
  box-shadow: inset 0 -2px 0 var(--wb-tone-gold);
}

.wb-filter-tab.is-mistakes .wb-filter-icon {
  display: inline-flex;
  align-items: center;
  color: var(--ink-muted);
  transition: color 0.14s ease;
}

.wb-filter-tab.is-mistakes .wb-filter-icon svg {
  width: 14px;
  height: 14px;
}

.wb-filter-tab.is-mistakes.has-items .wb-filter-icon,
.wb-filter-tab.is-mistakes.is-active .wb-filter-icon {
  color: var(--seal-red);
}

.wb-filter-tab.is-mistakes.is-active {
  color: var(--wb-tone-seal);
  border-color: var(--wb-tone-seal-bd);
  background: var(--wb-tone-seal-bg);
  box-shadow: inset 0 -2px 0 var(--wb-tone-seal);
}

.wb-filter-tab[data-tone].is-active {
  color: var(--wb-tone);
  border-color: var(--wb-tone-bd);
  background: var(--wb-tone-bg);
  box-shadow: inset 0 -2px 0 var(--wb-tone);
}

.wb-filter-dot {
  width: 5px;
  height: 5px;
  border-radius: 1px;
  background: var(--wb-tone);
  opacity: 0.72;
  flex-shrink: 0;
}

.wb-filter-tab.is-active .wb-filter-dot {
  opacity: 1;
}

.wb-filter-count {
  font-family: var(--font-sans);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-muted);
}

.wb-filter-tab.is-active .wb-filter-count {
  color: currentColor;
  opacity: 0.85;
}

.wb-tab-short {
  display: none;
}

.wb-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.wb-search-icon {
  position: absolute;
  left: 12px;
  display: inline-flex;
  align-items: center;
  color: var(--ink-muted);
  pointer-events: none;
}

.wb-search-icon svg {
  width: 16px;
  height: 16px;
}

.wb-search-input {
  width: 100%;
  min-height: 40px;
  padding: 8px 38px 8px 36px;
  border-radius: 8px;
  border: 1px solid var(--paper-border-strong);
  background: var(--paper-card);
  color: var(--ink-primary);
  font-size: var(--ui-text-sm);
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.wb-search-input::placeholder {
  color: var(--ink-muted);
}

.wb-search-input:focus {
  border-color: var(--seal-red);
  box-shadow: 0 0 0 3px var(--seal-red-ring);
}

.wb-search-input::-webkit-search-cancel-button {
  -webkit-appearance: none;
  appearance: none;
}

.wb-search-clear {
  position: absolute;
  right: 6px;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-muted);
  display: grid;
  place-items: center;
}

.wb-search-clear[hidden] {
  display: none;
}

.wb-search-clear:hover {
  background: var(--paper-bg);
  color: var(--seal-red);
}

.wb-search-clear svg {
  width: 14px;
  height: 14px;
}

/* ---------- 内容区、书架分组与单卷题头 ---------- */
.wb-content {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.wb-shelf-intro {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--paper-border);
  background: var(--paper-bg-warm);
}

.wb-shelf-intro-main {
  display: inline-flex;
  align-items: baseline;
  gap: 7px;
  flex-wrap: wrap;
  min-width: 0;
}

.wb-shelf-intro-main strong {
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 1px);
  color: var(--ink-primary);
  letter-spacing: 0.04em;
}

.wb-shelf-intro-icon {
  display: inline-flex;
  align-items: center;
  color: var(--gold);
  transform: translateY(2px);
}

.wb-shelf-intro.is-mistakes .wb-shelf-intro-icon {
  color: var(--seal-red);
}

.wb-shelf-intro-icon svg {
  width: 15px;
  height: 15px;
}

.wb-shelf-intro-desc {
  font-size: var(--ui-text-sm);
  color: var(--ink-muted);
}

.wb-shelf-intro-count {
  font-size: var(--ui-text-sm);
  font-weight: 600;
  color: var(--ink-secondary);
  white-space: nowrap;
}

.wb-shelf-group {
  border: 1px solid var(--paper-border);
  border-radius: 10px;
  background: var(--paper-surface);
  overflow: hidden;
}

.wb-shelf-summary {
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  background: var(--paper-bg-warm);
  cursor: pointer;
  user-select: none;
  transition: background-color 0.14s ease;
}

.wb-shelf-summary::-webkit-details-marker {
  display: none;
}

.wb-shelf-summary:hover {
  background: var(--paper-bg);
}

.wb-shelf-title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.wb-shelf-chevron {
  display: inline-flex;
  align-items: center;
  color: var(--ink-muted);
  transition: transform 0.16s ease;
}

.wb-shelf-chevron svg {
  width: 15px;
  height: 15px;
}

.wb-shelf-group[open] .wb-shelf-chevron {
  transform: rotate(90deg);
  color: var(--wb-tone);
}

.wb-shelf-bar {
  display: inline-block;
  width: 3px;
  height: 14px;
  border-radius: 1.5px;
  background: var(--wb-tone, var(--seal-red));
  flex-shrink: 0;
  align-self: center;
}

.wb-shelf-title {
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 1px);
  font-weight: 700;
  color: var(--ink-primary);
  letter-spacing: 0.05em;
}

.wb-shelf-count {
  font-size: var(--ui-text-sm);
  color: var(--ink-secondary);
  font-weight: 600;
  white-space: nowrap;
}

.wb-shelf-body {
  padding: 11px 12px 13px;
  border-top: 1px solid var(--paper-border);
}

.wb-shelf-empty {
  text-align: center;
  padding: 16px 10px;
  font-size: var(--ui-text-sm);
  color: var(--ink-muted);
}

/* ---------- 线装典籍词条卡（去胶囊化书页排版） ---------- */
.wb-folio-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 10px;
}

.wb-folio-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: var(--paper-card);
  border: 1px solid var(--paper-border);
  border-left: 3px solid var(--wb-tone-bd);
  border-radius: 8px;
  padding: 13px 14px 12px 15px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.wb-folio-card:hover {
  border-color: var(--paper-border-strong);
  border-left-color: var(--wb-tone);
  box-shadow: var(--shadow-sm);
}

.wb-folio-card.is-favorited {
  border-top-color: var(--wb-tone-gold-bd);
}

.wb-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.wb-card-title-block {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 5px 9px;
}

.wb-card-word {
  margin: 0;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 5px);
  font-weight: 700;
  color: var(--ink-primary);
  letter-spacing: 0.08em;
  line-height: 1.28;
  word-break: keep-all;
}

.wb-card-meta {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 6px;
}

/* 细雅单色类目印签（书签方印，非胶囊） */
.wb-cat-seal {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-serif);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  line-height: 1.35;
  padding: 1px 6px;
  border-radius: 3px;
  color: var(--wb-tone);
  border: 1px solid var(--wb-tone-bd);
  background: var(--wb-tone-bg);
  white-space: nowrap;
}

/* 淡朱砂生疏错词小签 */
.wb-mistake-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-serif);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1.35;
  padding: 1px 6px;
  border-radius: 3px;
  color: var(--seal-red);
  border: 1px solid var(--wb-tone-seal-bd);
  background: var(--seal-red-soft);
  white-space: nowrap;
}

.wb-meta-note {
  font-size: 12px;
  color: var(--ink-muted);
  line-height: 1.3;
  white-space: nowrap;
}

.wb-meta-note::before {
  content: '·';
  margin-right: 5px;
  opacity: 0.7;
}

.wb-meta-note.is-revisit {
  color: var(--ink-secondary);
}

/* 右上动作区：制笺留念细线按钮 + 心头好星标按钮 */
.wb-card-actions {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin: -4px -5px 0 0;
}

.wb-share-btn {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border: 1px solid var(--paper-border);
  border-radius: 7px;
  background: var(--paper-bg-warm);
  color: var(--ink-secondary);
  display: grid;
  place-items: center;
  transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease, transform 0.12s ease;
}

.wb-share-btn svg {
  width: 16px;
  height: 16px;
  display: block;
}

.wb-share-btn:hover {
  color: var(--seal-red);
  background: var(--seal-red-soft);
  border-color: var(--wb-tone-seal-bd);
}

.wb-share-btn:active {
  transform: scale(0.95);
}

.wb-fav-btn {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--ink-muted);
  display: grid;
  place-items: center;
  transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease, transform 0.12s ease;
}

.wb-fav-btn svg {
  width: 18px;
  height: 18px;
  display: block;
}

.wb-fav-btn:hover {
  color: var(--gold);
  background: var(--wb-tone-gold-bg);
  border-color: var(--wb-tone-gold-bd);
}

.wb-fav-btn.is-favorited {
  color: var(--gold);
}

.wb-fav-btn.is-pop {
  animation: wb-star-pop 0.28s ease-out;
}

@keyframes wb-star-pop {
  0% { transform: scale(0.84); }
  55% { transform: scale(1.18); }
  100% { transform: scale(1); }
}

/* 宣纸正文释义（无标签药丸） */
.wb-card-meaning {
  margin: 0;
  font-size: var(--ui-text-sm);
  color: var(--ink-secondary);
  line-height: 1.66;
}

/* 古籍题注式出处落款 */
.wb-card-origin {
  margin-top: auto;
  padding-top: 6px;
  border-top: 1px dashed var(--paper-border);
  text-align: right;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text-sm) - 0.5px);
  color: var(--ink-muted);
  letter-spacing: 0.04em;
  line-height: 1.45;
}

/* ---------- 卷首水墨空状态扉页 ---------- */
.wb-empty-folio {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 20px 18px 26px;
  border-radius: 10px;
  border: 1px solid var(--paper-border);
  background: var(--paper-card);
}

.wb-empty-art-frame {
  position: relative;
  width: 100%;
  max-width: 460px;
  padding: 8px 10px 4px;
  margin-bottom: 12px;
  border-radius: 8px;
  background: var(--paper-bg-warm);
  border: 1px solid var(--paper-border);
  overflow: hidden;
}

.wb-empty-art {
  width: 100%;
  aspect-ratio: 680 / 180;
  display: block;
}

.wb-empty-art svg {
  width: 100%;
  height: 100%;
  display: block;
}

.wb-empty-corner {
  position: absolute;
  top: 5px;
  width: 20px;
  height: 20px;
  color: var(--paper-border-strong);
  opacity: 0.72;
  pointer-events: none;
}

.wb-empty-corner svg {
  width: 100%;
  height: 100%;
  display: block;
}

.wb-empty-corner.is-tl {
  left: 5px;
}

.wb-empty-corner.is-tr {
  right: 5px;
  transform: scaleX(-1);
}

.wb-empty-title {
  margin: 0 0 6px;
  font-family: var(--font-serif);
  font-size: calc(var(--ui-text) + 3px);
  font-weight: 700;
  color: var(--ink-primary);
  letter-spacing: 0.06em;
}

.wb-empty-desc {
  margin: 0;
  max-width: 420px;
  font-size: var(--ui-text-sm);
  color: var(--ink-secondary);
  line-height: 1.65;
}

.wb-empty-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}

.wb-empty-btn {
  min-height: 38px;
  padding: 7px 16px;
  border-radius: 7px;
  border: 1px solid var(--wb-tone-seal-bd);
  background: var(--wb-tone-seal-bg);
  color: var(--seal-red);
  font-family: var(--font-serif);
  font-size: var(--ui-text-sm);
  font-weight: 700;
  letter-spacing: 0.05em;
  transition: background-color 0.14s ease, border-color 0.14s ease;
}

.wb-empty-btn:hover {
  border-color: var(--seal-red);
  background: var(--seal-red-soft);
}

.wb-empty-btn.is-subtle {
  border-color: var(--paper-border-strong);
  background: var(--paper-bg-warm);
  color: var(--ink-secondary);
}

.wb-empty-btn.is-subtle:hover {
  border-color: var(--ink-secondary);
  color: var(--ink-primary);
}

/* ---------- 键盘焦点与减弱动效 ---------- */
.wb-filter-tab:focus-visible,
.wb-ledger-pack:focus-visible,
.wb-review-btn:focus-visible,
.wb-share-btn:focus-visible,
.wb-fav-btn:focus-visible,
.wb-search-clear:focus-visible,
.wb-shelf-summary:focus-visible,
.wb-empty-btn:focus-visible {
  outline: 2px solid var(--seal-red);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .wb-fav-btn.is-pop {
    animation: none;
  }

  .wb-ledger-fill,
  .wb-shelf-chevron,
  .wb-review-btn,
  .wb-share-btn {
    transition: none;
  }

  .wb-review-btn:hover:not(:disabled),
  .wb-share-btn:active {
    transform: none;
  }
}

html.reduced-motion .wb-fav-btn.is-pop,
html[data-reduced-motion='true'] .wb-fav-btn.is-pop {
  animation: none;
}

html.reduced-motion .wb-review-btn,
html[data-reduced-motion='true'] .wb-review-btn,
html.reduced-motion .wb-share-btn,
html[data-reduced-motion='true'] .wb-share-btn {
  transition: none;
  transform: none;
}

/* ---------- 移动端竖屏与横屏适配 ---------- */
@media (max-width: 860px) {
  .wb-modal-header {
    padding: 12px 14px;
  }

  .wb-modal-body {
    padding: 12px 14px 18px;
    gap: 10px;
  }

  .wb-ledger {
    padding: 10px 11px;
    gap: 7px;
  }

  .wb-ledger-actions {
    width: 100%;
    margin-left: 0;
    justify-content: space-between;
  }

  .wb-review-btn {
    min-height: 36px;
    padding: 6px 13px;
  }

  .wb-ledger-packs {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 5px;
  }

  .wb-filter-tabs {
    gap: 4px;
    padding-bottom: 8px;
  }

  .wb-filter-tab {
    min-height: 36px;
    padding: 4px 8px;
    font-size: 13px;
  }

  .wb-tab-full {
    display: none;
  }

  .wb-tab-short {
    display: inline;
  }

  .wb-folio-grid {
    grid-template-columns: 1fr;
    gap: 9px;
  }

  .wb-folio-card {
    padding: 12px 13px 11px 14px;
  }

  .wb-card-actions {
    gap: 4px;
  }

  .wb-share-btn {
    width: 36px;
    height: 36px;
  }

  .wb-fav-btn {
    width: 38px;
    height: 38px;
  }
}

@media (orientation: landscape) and (max-height: 560px) {
  .wb-modal-card {
    max-height: 92dvh;
  }

  .wb-modal-header {
    padding: 9px 14px;
  }

  .wb-modal-body {
    padding: 10px 14px 14px;
    gap: 8px;
  }

  .wb-ledger-actions {
    width: auto;
    margin-left: auto;
    justify-content: flex-end;
  }

  .wb-ledger-packs {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }

  .wb-folio-grid {
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  }
}
`;
  document.head.appendChild(style);
}
