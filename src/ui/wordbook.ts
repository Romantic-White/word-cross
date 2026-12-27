import type { MasteredRecord, SaveData } from '../types.ts';
import { getWordPack } from '../data/registry.ts';
import { getRankInfo, getTotalClearedCount } from '../sim/progression.ts';

type FilterPack = 'all' | 'idioms' | 'poetry' | 'proverbs';

const CATEGORY_ORDER: readonly { id: 'idioms' | 'poetry' | 'proverbs'; label: string }[] = [
  { id: 'idioms', label: '经典成语' },
  { id: 'poetry', label: '诗词名句' },
  { id: 'proverbs', label: '圣贤格言' },
];

export class WordbookModal {
  private backdrop: HTMLDivElement;
  private filterPack: FilterPack = 'all';
  private searchQuery = '';
  private getSave: () => SaveData;

  constructor(root: HTMLElement, getSave: () => SaveData) {
    this.getSave = getSave;
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.setAttribute('aria-label', '墨香词簿');
    this.backdrop.innerHTML = `
      <div class="modal-card wordbook-modal-card">
        <div class="modal-header">
          <h2 class="modal-title">
            <span class="seal-emblem" style="width:30px;height:30px;font-size:17px;">簿</span>
            墨香词簿
            <span class="wordbook-rank-pill" data-role="wb-rank"></span>
          </h2>
          <button type="button" class="modal-close-btn" data-action="close" data-tip="关闭墨香词簿" aria-label="关闭墨香词簿">×</button>
        </div>
        <div class="modal-body">
          <div class="wordbook-summary" data-role="wb-summary"></div>
          <div class="wordbook-toolbar">
            <div class="pack-tabs" role="tablist" aria-label="墨香词簿分类">
              <button type="button" class="pack-tab is-active" data-filter="all">全部</button>
              <button type="button" class="pack-tab" data-filter="idioms">经典成语</button>
              <button type="button" class="pack-tab" data-filter="poetry">诗词名句</button>
              <button type="button" class="pack-tab" data-filter="proverbs">圣贤格言</button>
            </div>
            <input
              type="search"
              class="wordbook-search"
              placeholder="搜索字词、释义或出处…"
              aria-label="搜索已收录词条"
            />
          </div>
          <div class="wordbook-content" data-role="wb-content"></div>
        </div>
      </div>
    `;

    root.appendChild(this.backdrop);

    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) {
        this.close();
        return;
      }
      const target = e.target as HTMLElement;
      if (target.closest('[data-action="close"]')) {
        this.close();
        return;
      }
      const filterBtn = target.closest<HTMLButtonElement>('[data-filter]');
      if (filterBtn && filterBtn.dataset.filter) {
        this.filterPack = filterBtn.dataset.filter as FilterPack;
        this.renderList();
      }
    });

    const input = this.backdrop.querySelector<HTMLInputElement>('.wordbook-search')!;
    input.addEventListener('input', () => {
      this.searchQuery = input.value.trim();
      this.renderList();
    });
  }

  open(): void {
    this.backdrop.classList.add('is-open');
    this.renderList();
  }

  close(): void {
    this.backdrop.classList.remove('is-open');
  }

  isOpen(): boolean {
    return this.backdrop.classList.contains('is-open');
  }

  private renderList(): void {
    const save = this.getSave();
    const allRecords: MasteredRecord[] = Object.values(save.wordbook).sort(
      (a, b) => b.masteredAt - a.masteredAt
    );

    const rank = getRankInfo(getTotalClearedCount(save));
    const rankEl = this.backdrop.querySelector<HTMLElement>('[data-role="wb-rank"]');
    if (rankEl) {
      rankEl.textContent = `文阶 · ${rank.current.name}`;
    }

    const filterBtns = this.backdrop.querySelectorAll<HTMLButtonElement>('[data-filter]');
    filterBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.filter === this.filterPack);
    });

    const totals = {
      idioms: getWordPack('idioms').entries.length,
      poetry: getWordPack('poetry').entries.length,
      proverbs: getWordPack('proverbs').entries.length,
    };
    const grandTotal = totals.idioms + totals.poetry + totals.proverbs;
    const pct = grandTotal > 0 ? Math.min(100, (allRecords.length / grandTotal) * 100) : 0;

    const counts = {
      idioms: allRecords.filter((r) => r.packId === 'idioms').length,
      poetry: allRecords.filter((r) => r.packId === 'poetry').length,
      proverbs: allRecords.filter((r) => r.packId === 'proverbs').length,
    };

    const summaryEl = this.backdrop.querySelector<HTMLDivElement>('[data-role="wb-summary"]')!;
    summaryEl.innerHTML = `
      <div class="wb-summary-top">
        <span class="wb-summary-main">已收录 <strong class="tnum">${allRecords.length.toLocaleString()}</strong> / <span class="tnum">${grandTotal.toLocaleString()}</span> 条</span>
        <span class="wb-summary-sub tnum">成语 ${counts.idioms}/${totals.idioms} · 诗词 ${counts.poetry}/${totals.poetry} · 格言 ${counts.proverbs}/${totals.proverbs}</span>
      </div>
      <div class="wb-progress-track" aria-hidden="true">
        <div class="wb-progress-fill" style="width:${pct.toFixed(2)}%"></div>
      </div>
    `;

    const q = this.searchQuery.toLowerCase();
    const matchQuery = (rec: MasteredRecord): boolean => {
      if (!q) return true;
      return (
        rec.text.toLowerCase().includes(q) ||
        rec.meaning.toLowerCase().includes(q) ||
        (rec.origin ? rec.origin.toLowerCase().includes(q) : false) ||
        (rec.tag ? rec.tag.toLowerCase().includes(q) : false)
      );
    };

    const contentEl = this.backdrop.querySelector<HTMLDivElement>('[data-role="wb-content"]')!;

    if (allRecords.length === 0) {
      contentEl.innerHTML = `
        <div class="wordbook-empty">
          尚无收录词条，在盘面中填完任意一条成语、诗词名句或圣贤格言，便会自动永久收入「墨香词簿」。
        </div>
      `;
      return;
    }

    if (this.filterPack === 'all') {
      const groupsHtml = CATEGORY_ORDER.map((cat) => {
        const catAll = allRecords.filter((r) => normalizePackId(r.packId) === cat.id);
        const catMatched = catAll.filter(matchQuery);
        if (q && catMatched.length === 0) return '';

        const bodyHtml =
          catMatched.length === 0
            ? `<div class="wb-group-empty">暂未收录${cat.label}，通关对应词库即可收藏典故。</div>`
            : `<div class="wordbook-grid">${catMatched.map(renderEntryCard).join('')}</div>`;

        return `
          <details class="wb-group" ${catMatched.length > 0 ? 'open' : ''}>
            <summary class="wb-group-summary">
              <span class="wb-group-title">${cat.label}</span>
              <span class="wb-group-count">已收录 ${catAll.length} / ${totals[cat.id].toLocaleString()}${q ? `（匹配 ${catMatched.length}）` : ''}</span>
            </summary>
            <div class="wb-group-body">${bodyHtml}</div>
          </details>
        `;
      })
        .filter(Boolean)
        .join('');

      contentEl.innerHTML =
        groupsHtml || `<div class="wordbook-empty">未找到匹配的词条，请更换关键词再试。</div>`;
      return;
    }

    const filtered = allRecords.filter(
      (rec) => normalizePackId(rec.packId) === this.filterPack && matchQuery(rec)
    );
    if (filtered.length === 0) {
      contentEl.innerHTML = `
        <div class="wordbook-empty">
          ${q ? '未找到匹配的词条，请更换关键词再试。' : '该分类尚无收录词条，通关后即可自动收入词簿。'}
        </div>
      `;
      return;
    }

    contentEl.innerHTML = `<div class="wordbook-grid">${filtered.map(renderEntryCard).join('')}</div>`;
  }
}

function normalizePackId(packId: string): 'idioms' | 'poetry' | 'proverbs' {
  if (packId === 'poetry') return 'poetry';
  if (packId === 'proverbs') return 'proverbs';
  return 'idioms';
}

function packLabelFor(packId: string): string {
  if (packId === 'poetry') return '诗词名句';
  if (packId === 'proverbs') return '圣贤格言';
  return '经典成语';
}

function packToneFor(packId: string): 'jade' | 'seal' | 'gold' {
  if (packId === 'poetry') return 'seal';
  if (packId === 'proverbs') return 'gold';
  return 'jade';
}

function renderEntryCard(rec: MasteredRecord): string {
  const catTone = packToneFor(rec.packId);
  const tagPill = rec.tag
    ? `<span class="wordbook-theme-pill">${escapeHtml(rec.tag)}</span>`
    : '';
  const originRow = rec.origin
    ? `<div class="structured-row">
        <span class="row-label-pill is-gold">出处</span>
        <span class="row-text is-origin">${escapeHtml(rec.origin)}</span>
      </div>`
    : '';
  const countPill =
    rec.count > 1
      ? `<span class="wordbook-count-pill tnum">温故 ×${rec.count}</span>`
      : '';

  return `
    <article class="wordbook-entry">
      <div class="wordbook-entry-head">
        <span class="wordbook-entry-text">${escapeHtml(rec.text)}</span>
        <div class="wordbook-entry-badges">
          <span class="wordbook-entry-tag is-${catTone}">${packLabelFor(rec.packId)}</span>
          ${tagPill}
          ${countPill}
        </div>
      </div>
      <div class="structured-rows">
        <div class="structured-row">
          <span class="row-label-pill is-jade">释义</span>
          <span class="row-text">${escapeHtml(rec.meaning)}</span>
        </div>
        ${originRow}
      </div>
    </article>
  `;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
