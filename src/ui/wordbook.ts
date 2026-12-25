import type { MasteredRecord, SaveData } from '../types.ts';
import { getWordPack } from '../data/registry.ts';

export class WordbookModal {
  private backdrop: HTMLDivElement;
  private filterPack: 'all' | 'idioms' | 'poetry' = 'all';
  private searchQuery = '';
  private getSave: () => SaveData;

  constructor(root: HTMLElement, getSave: () => SaveData) {
    this.getSave = getSave;
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.setAttribute('aria-label', '词韵簿');
    this.backdrop.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <h2 class="modal-title">
            <span class="seal-emblem" style="width:30px;height:30px;font-size:17px;">簿</span>
            词韵簿
          </h2>
          <button type="button" class="modal-close-btn" data-action="close" data-tip="关闭词韵簿" aria-label="关闭词韵簿">×</button>
        </div>
        <div class="modal-body">
          <div class="wordbook-toolbar">
            <div class="pack-tabs" role="tablist" aria-label="词韵簿分类">
              <button type="button" class="pack-tab is-active" data-filter="all">全部</button>
              <button type="button" class="pack-tab" data-filter="idioms">经典成语</button>
              <button type="button" class="pack-tab" data-filter="poetry">诗词名句</button>
            </div>
            <input
              type="search"
              class="wordbook-search"
              placeholder="搜索字词、释义或诗人…"
              aria-label="搜索已收录词条"
            />
          </div>
          <div class="wordbook-stats"></div>
          <div class="wordbook-grid"></div>
        </div>
      </div>
    `;

    root.appendChild(this.backdrop);

    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) {
        this.close();
      }
      const target = e.target as HTMLElement;
      if (target.closest('[data-action="close"]')) {
        this.close();
      }
      const filterBtn = target.closest<HTMLButtonElement>('[data-filter]');
      if (filterBtn) {
        const val = filterBtn.dataset.filter as 'all' | 'idioms' | 'poetry';
        this.filterPack = val;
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

    const filterBtns = this.backdrop.querySelectorAll<HTMLButtonElement>('[data-filter]');
    filterBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.filter === this.filterPack);
    });

    const q = this.searchQuery.toLowerCase();
    const filtered = allRecords.filter((rec) => {
      if (this.filterPack !== 'all' && rec.packId !== this.filterPack) return false;
      if (!q) return true;
      return (
        rec.text.toLowerCase().includes(q) ||
        rec.meaning.toLowerCase().includes(q) ||
        (rec.origin && rec.origin.toLowerCase().includes(q)) ||
        (rec.tag && rec.tag.toLowerCase().includes(q))
      );
    });

    const idiomsTotal = getWordPack('idioms').entries.length;
    const poetryTotal = getWordPack('poetry').entries.length;
    const idiomsCount = allRecords.filter((r) => r.packId === 'idioms').length;
    const poetryCount = allRecords.filter((r) => r.packId === 'poetry').length;

    const statsEl = this.backdrop.querySelector<HTMLDivElement>('.wordbook-stats')!;
    statsEl.textContent = `已收录 ${allRecords.length} 条（经典成语 ${idiomsCount}/${idiomsTotal} · 诗词名句 ${poetryCount}/${poetryTotal}），当前显示 ${filtered.length} 条`;

    const gridEl = this.backdrop.querySelector<HTMLDivElement>('.wordbook-grid')!;
    if (filtered.length === 0) {
      gridEl.innerHTML = `
        <div class="wordbook-empty" style="grid-column: 1 / -1;">
          ${
            allRecords.length === 0
              ? '尚无收录词条，在盘面中填完任意一条成语或诗词名句，便会自动收入词韵簿。'
              : '未找到匹配的词条，请更换关键词再试。'
          }
        </div>
      `;
      return;
    }

    gridEl.innerHTML = filtered
      .map((rec) => {
        const packLabel = rec.packId === 'poetry' ? '诗词名句' : '经典成语';
        const originHtml = rec.origin
          ? `<div class="wordbook-entry-origin">${escapeHtml(rec.origin)}</div>`
          : '';
        return `
          <article class="wordbook-entry">
            <div class="wordbook-entry-head">
              <span class="wordbook-entry-text">${escapeHtml(rec.text)}</span>
              <span class="wordbook-entry-tag">${packLabel}</span>
            </div>
            ${originHtml}
            <p class="wordbook-entry-meaning">${escapeHtml(rec.meaning)}</p>
          </article>
        `;
      })
      .join('');
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
