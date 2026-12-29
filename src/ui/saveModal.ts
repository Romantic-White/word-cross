import type { SaveData } from '../types.ts';
import {
  applyImportedSave,
  buildSaveSummary,
  exportSaveCode,
  exportSaveJson,
  formatExportTime,
  parseSaveImport,
  type ParsedSaveImport,
  type SaveSummary,
} from '../storage/saveTransfer.ts';
import { ICONS } from './icons.ts';

export class SaveManagerModal {
  private backdrop: HTMLDivElement;
  private getSave: () => SaveData;
  private onImported: (nextSave: SaveData) => void;
  private onToast: (msg: string) => void;
  private pendingImport: ParsedSaveImport | null = null;
  private currentCode = '';
  private exportPromise: Promise<string> | null = null;
  private renderToken = 0;
  private verifyToken = 0;

  constructor(
    root: HTMLElement,
    getSave: () => SaveData,
    onImported: (nextSave: SaveData) => void,
    onToast: (msg: string) => void
  ) {
    this.getSave = getSave;
    this.onImported = onImported;
    this.onToast = onToast;

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.setAttribute('aria-label', '墨匣存卷');
    this.backdrop.innerHTML = `
      <div class="modal-card save-modal-card">
        <div class="modal-header">
          <div class="modal-title-group">
            <h2 class="modal-title">
              <span class="modal-seal-mark" aria-hidden="true">匣</span>
              <span>墨匣存卷</span>
            </h2>
            <span class="modal-subtitle">换设备不丢进度</span>
          </div>
          <button
            type="button"
            class="modal-close-btn"
            data-save-action="close"
            data-tip="关闭墨匣存卷"
            aria-label="关闭墨匣存卷"
          >${ICONS.close}</button>
        </div>

        <div class="modal-body save-modal-body">
          <section class="save-ledger-section" aria-label="当前进度藏书签">
            <div class="save-overview-grid" data-role="save-overview"></div>
          </section>

          <section class="save-section">
            <div class="save-section-head">
              <h3 class="save-section-title">
                <span class="save-section-icon" aria-hidden="true">${ICONS.save}</span>
                <span>备份当前进度</span>
              </h3>
            </div>
            <p class="save-section-note">
              可将进度口令发至微信或存进备忘录，也可保存备份文件到本机；换手机或清理记录后随时找回。
            </p>
            <div class="save-btn-row">
              <button type="button" class="primary-cta-btn save-action-btn" data-save-action="copy-code">
                <span class="save-btn-icon" aria-hidden="true">${ICONS.scroll}</span>
                <span>复制进度口令</span>
              </button>
              <button type="button" class="secondary-cta-btn save-action-btn" data-save-action="download-json">
                <span class="save-btn-icon" aria-hidden="true">${ICONS.save}</span>
                <span>保存备份文件</span>
              </button>
            </div>

            <details class="save-code-drawer" data-role="save-code-drawer">
              <summary class="save-code-summary">
                <span class="save-code-summary-label">查看进度口令</span>
                <span class="save-code-length tnum" data-role="save-code-meta">正在整理…</span>
              </summary>
              <div class="save-code-drawer-body">
                <div class="save-code-drawer-bar">
                  <span class="save-code-hint">若不便一键复制，可展开后全选并手动复制</span>
                  <button
                    type="button"
                    class="save-mini-btn"
                    data-save-action="select-code"
                    data-tip="全选下方进度口令，方便手动复制"
                  >全选口令</button>
                </div>
                <textarea
                  class="save-code-box"
                  data-role="save-export-code"
                  readonly
                  rows="3"
                  aria-label="当前进度口令"
                  spellcheck="false"
                ></textarea>
              </div>
            </details>

            <div class="save-inline-msg" data-role="export-msg" hidden></div>
          </section>

          <section class="save-section">
            <div class="save-section-head">
              <h3 class="save-section-title">
                <span class="save-section-icon" aria-hidden="true">${ICONS.book}</span>
                <span>从他处恢复进度</span>
              </h3>
            </div>
            <p class="save-section-note">
              兼容新旧版本进度口令与备份文件；系统会先核对并展示明细，经您确认后才会替换本机记录。
            </p>

            <label class="save-file-dropzone" data-tip="选取此前保存的备份文件，支持 .json 与 .txt">
              <input
                type="file"
                class="save-file-input"
                data-role="save-file-input"
                accept=".json,.txt,application/json,text/plain"
              />
              <span class="save-file-icon" aria-hidden="true">${ICONS.book}</span>
              <span class="save-file-copy">
                <span class="save-file-label">选取备份文件</span>
                <span class="save-file-hint">支持此前保存的备份文件（.json / .txt）</span>
              </span>
            </label>

            <textarea
              class="save-import-input"
              data-role="save-import-input"
              rows="3"
              placeholder="也可在此粘贴此前复制的进度口令，或备份文件内容…"
              aria-label="粘贴进度口令或备份文件内容"
              spellcheck="false"
            ></textarea>

            <div class="save-btn-row">
              <button type="button" class="secondary-cta-btn save-action-btn" data-save-action="paste-clipboard">
                <span class="save-btn-icon" aria-hidden="true">${ICONS.scroll}</span>
                <span>读取剪贴板</span>
              </button>
              <button type="button" class="secondary-cta-btn save-action-btn is-accent" data-save-action="verify-import">
                <span class="save-btn-icon" aria-hidden="true">${ICONS.check}</span>
                <span>核对进度</span>
              </button>
            </div>

            <div class="save-inline-msg" data-role="import-msg" hidden></div>

            <div class="save-preview-card" data-role="import-preview" hidden>
              <div class="save-preview-head">
                <span class="save-preview-seal">核对无误</span>
                <span class="save-preview-time tnum" data-role="preview-time"></span>
              </div>
              <div class="save-overview-grid is-preview" data-role="preview-grid"></div>
              <p class="save-preview-warn" data-role="preview-warn"></p>
              <div class="save-btn-row">
                <button type="button" class="secondary-cta-btn save-action-btn" data-save-action="cancel-preview">暂不替换</button>
                <button type="button" class="primary-cta-btn save-action-btn" data-save-action="confirm-import">
                  <span class="save-btn-icon" aria-hidden="true">${ICONS.check}</span>
                  <span>确认恢复这份进度</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    `;

    root.appendChild(this.backdrop);
    this.bindEvents();
  }

  private bindEvents(): void {
    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) {
        this.close();
        return;
      }
      const target = e.target as HTMLElement;
      const btn = target.closest<HTMLElement>('[data-save-action]');
      if (!btn || !btn.dataset.saveAction) return;

      switch (btn.dataset.saveAction) {
        case 'close':
          this.close();
          break;
        case 'select-code':
          this.selectExportCode();
          break;
        case 'copy-code':
          void this.handleCopyCode();
          break;
        case 'download-json':
          this.handleDownloadJson();
          break;
        case 'paste-clipboard':
          void this.handleReadClipboard();
          break;
        case 'verify-import':
          void this.handleVerifyInput();
          break;
        case 'cancel-preview':
          this.clearPendingPreview();
          break;
        case 'confirm-import':
          this.handleConfirmImport();
          break;
      }
    });

    const fileInput = this.backdrop.querySelector<HTMLInputElement>('[data-role="save-file-input"]')!;
    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const importInput = this.backdrop.querySelector<HTMLTextAreaElement>('[data-role="save-import-input"]')!;
        importInput.value = text;
        void this.handleVerifyInput();
        fileInput.value = '';
      };
      reader.onerror = () => {
        this.showImportMessage('读取备份文件失败，请重新选取或改为粘贴进度口令。', 'error');
        fileInput.value = '';
      };
      reader.readAsText(file, 'utf-8');
    });

    const importInput = this.backdrop.querySelector<HTMLTextAreaElement>('[data-role="save-import-input"]')!;
    importInput.addEventListener('input', () => {
      this.verifyToken++;
      if (this.pendingImport) {
        this.clearPendingPreview();
      }
      this.hideImportMessage();
    });
  }

  open(): void {
    this.pendingImport = null;
    this.renderCurrentState();
    this.backdrop.classList.add('is-open');
  }

  close(): void {
    this.backdrop.classList.remove('is-open');
  }

  isOpen(): boolean {
    return this.backdrop.classList.contains('is-open');
  }

  private renderCurrentState(): void {
    const save = this.getSave();
    const summary = buildSaveSummary(save);
    const token = ++this.renderToken;

    const overviewEl = this.backdrop.querySelector<HTMLDivElement>('[data-role="save-overview"]')!;
    overviewEl.innerHTML = renderSummaryGridHtml(summary);

    const drawer = this.backdrop.querySelector<HTMLDetailsElement>('[data-role="save-code-drawer"]');
    if (drawer) {
      drawer.open = false;
    }

    const exportBox = this.backdrop.querySelector<HTMLTextAreaElement>('[data-role="save-export-code"]')!;
    const metaEl = this.backdrop.querySelector<HTMLElement>('[data-role="save-code-meta"]');
    this.currentCode = '';
    exportBox.value = '正在整理进度口令…';
    if (metaEl) metaEl.textContent = '整理中…';

    this.exportPromise = exportSaveCode(save).then(({ code }) => {
      if (token !== this.renderToken) return code;
      this.currentCode = code;
      exportBox.value = code;
      if (metaEl) {
        metaEl.textContent = `共 ${code.length} 字`;
      }
      return code;
    });

    const importInput = this.backdrop.querySelector<HTMLTextAreaElement>('[data-role="save-import-input"]')!;
    importInput.value = '';

    this.hideExportMessage();
    this.hideImportMessage();
    this.clearPendingPreview();
  }

  private openCodeDrawer(): void {
    const drawer = this.backdrop.querySelector<HTMLDetailsElement>('[data-role="save-code-drawer"]');
    if (drawer && !drawer.open) {
      drawer.open = true;
    }
  }

  private selectExportCode(): void {
    this.openCodeDrawer();
    const exportBox = this.backdrop.querySelector<HTMLTextAreaElement>('[data-role="save-export-code"]')!;
    exportBox.focus();
    exportBox.select();
    exportBox.setSelectionRange(0, exportBox.value.length);
    this.showExportMessage('已全选进度口令，可直接复制留存。', 'ok');
  }

  private async handleCopyCode(): Promise<void> {
    const code = this.currentCode || (this.exportPromise ? await this.exportPromise : '');
    if (!code) return;
    const exportBox = this.backdrop.querySelector<HTMLTextAreaElement>('[data-role="save-export-code"]')!;
    let copied = false;

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(code);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied) {
      try {
        this.openCodeDrawer();
        exportBox.focus();
        exportBox.select();
        exportBox.setSelectionRange(0, exportBox.value.length);
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
    }

    if (copied) {
      this.showExportMessage(
        `已复制进度口令（共 ${code.length} 字），粘贴至微信或备忘录即可留存备用。`,
        'ok'
      );
      this.onToast('已复制进度口令');
    } else {
      this.openCodeDrawer();
      exportBox.focus();
      exportBox.select();
      this.showExportMessage(
        '未能自动复制，已为您展开并全选口令；请长按手动复制，或改点「保存备份文件」。',
        'error'
      );
    }
  }

  private handleDownloadJson(): void {
    const { json, filename } = exportSaveJson(this.getSave());
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    this.showExportMessage(`已保存备份文件：${filename}`, 'ok');
    this.onToast('已保存备份文件');
  }

  private async handleReadClipboard(): Promise<void> {
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      this.showImportMessage('当前环境暂不支持自动读取剪贴板，请直接长按上方输入框粘贴。', 'error');
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        this.showImportMessage('剪贴板中暂无内容，请先复制进度口令，或直接粘贴到上方输入框。', 'error');
        return;
      }
      const importInput = this.backdrop.querySelector<HTMLTextAreaElement>('[data-role="save-import-input"]')!;
      importInput.value = text;
      await this.handleVerifyInput();
    } catch {
      this.showImportMessage('未能自动读取剪贴板，请直接长按上方输入框粘贴。', 'error');
    }
  }

  private async handleVerifyInput(): Promise<void> {
    const token = ++this.verifyToken;
    const importInput = this.backdrop.querySelector<HTMLTextAreaElement>('[data-role="save-import-input"]')!;
    const raw = importInput.value.trim();
    if (!raw) {
      this.clearPendingPreview();
      this.showImportMessage('请先粘贴进度口令，或选取一份备份文件。', 'error');
      return;
    }

    const result = await parseSaveImport(raw);
    if (token !== this.verifyToken) return;
    if (!result.ok) {
      this.clearPendingPreview();
      this.showImportMessage(friendlyImportError(result.error), 'error');
      return;
    }

    this.hideImportMessage();
    this.pendingImport = result.parsed;

    const currentSummary = buildSaveSummary(this.getSave());
    const previewEl = this.backdrop.querySelector<HTMLDivElement>('[data-role="import-preview"]')!;
    const timeEl = this.backdrop.querySelector<HTMLElement>('[data-role="preview-time"]')!;
    const gridEl = this.backdrop.querySelector<HTMLDivElement>('[data-role="preview-grid"]')!;
    const warnEl = this.backdrop.querySelector<HTMLElement>('[data-role="preview-warn"]')!;

    timeEl.textContent = result.parsed.exportedAt
      ? `备份于 ${formatExportTime(result.parsed.exportedAt)}`
      : '历史备份记录';
    gridEl.innerHTML = renderSummaryGridHtml(result.parsed.summary);
    warnEl.textContent = `确认后将以这份进度替换本机现有记录（本机当前为「${currentSummary.rankName} · 累计 ${currentSummary.totalCleared} 关」），并立即生效。`;
    previewEl.hidden = false;
    previewEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  private handleConfirmImport(): void {
    if (!this.pendingImport) return;
    const freshSave = applyImportedSave(this.pendingImport.data);
    this.pendingImport = null;
    this.close();
    this.onImported(freshSave);
  }

  private clearPendingPreview(): void {
    this.pendingImport = null;
    const previewEl = this.backdrop.querySelector<HTMLDivElement>('[data-role="import-preview"]');
    if (previewEl) previewEl.hidden = true;
  }

  private showExportMessage(msg: string, tone: 'ok' | 'error'): void {
    const el = this.backdrop.querySelector<HTMLDivElement>('[data-role="export-msg"]')!;
    el.textContent = msg;
    el.className = `save-inline-msg is-${tone}`;
    el.hidden = false;
  }

  private hideExportMessage(): void {
    const el = this.backdrop.querySelector<HTMLDivElement>('[data-role="export-msg"]');
    if (el) el.hidden = true;
  }

  private showImportMessage(msg: string, tone: 'ok' | 'error'): void {
    const el = this.backdrop.querySelector<HTMLDivElement>('[data-role="import-msg"]')!;
    el.textContent = msg;
    el.className = `save-inline-msg is-${tone}`;
    el.hidden = false;
  }

  private hideImportMessage(): void {
    const el = this.backdrop.querySelector<HTMLDivElement>('[data-role="import-msg"]');
    if (el) el.hidden = true;
  }
}

function renderSummaryGridHtml(summary: Pick<
  SaveSummary,
  'rankName' | 'totalCleared' | 'wordbookCount' | 'dailyCount' | 'dailyStreak'
>): string {
  const streakNote =
    summary.dailyStreak > 0 ? `<span class="save-stat-sub tnum">连签 ${summary.dailyStreak} 天</span>` : '';

  return `
    <div class="save-stat-cell">
      <span class="save-stat-label">当前文阶</span>
      <strong class="save-stat-value is-seal">${escapeHtml(summary.rankName)}</strong>
    </div>
    <div class="save-stat-cell">
      <span class="save-stat-label">累计通关</span>
      <strong class="save-stat-value tnum">${summary.totalCleared} 关</strong>
    </div>
    <div class="save-stat-cell">
      <span class="save-stat-label">墨香词簿</span>
      <strong class="save-stat-value tnum">${summary.wordbookCount} 条</strong>
    </div>
    <div class="save-stat-cell">
      <span class="save-stat-label">每日签录</span>
      <strong class="save-stat-value tnum">${summary.dailyCount} 天</strong>
      ${streakNote}
    </div>
  `;
}

function friendlyImportError(rawError: string): string {
  if (rawError.includes('其他游戏')) {
    return rawError;
  }
  if (rawError.includes('不支持解压')) {
    return '当前设备暂不支持解析新版进度口令，请改用「选取备份文件」恢复，或更新浏览器后再试。';
  }
  if (rawError.includes('schemaVersion')) {
    return '这份备份的版本暂不受支持，请确认选取了正确的备份文件。';
  }
  if (rawError.includes('校验失败') || rawError.includes('损坏') || rawError.includes('篡改') || rawError.includes('校验')) {
    return '这份进度内容不完整或已受损，为保护您现有的书卷记录，已停止恢复。';
  }
  if (rawError.includes('无法解析') || rawError.includes('解码失败') || rawError.includes('WORDC')) {
    return '未能识别这份内容，请确认已完整复制进度口令，或选取正确的备份文件。';
  }
  return rawError;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
