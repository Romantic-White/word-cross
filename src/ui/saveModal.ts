import type { SaveData } from '../types.ts';
import {
  applyImportedSave,
  buildSaveSummary,
  exportSaveCode,
  exportSaveJson,
  formatExportTime,
  parseSaveImport,
  type ParsedSaveImport,
} from '../storage/saveTransfer.ts';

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
    this.backdrop.setAttribute('aria-label', '存档管理');
    this.backdrop.innerHTML = `
      <div class="modal-card save-modal-card">
        <div class="modal-header">
          <h2 class="modal-title">
            <span class="seal-emblem" style="width:30px;height:30px;font-size:17px;">档</span>
            存档管理
          </h2>
          <button type="button" class="modal-close-btn" data-save-action="close" data-tip="关闭存档管理" aria-label="关闭存档管理">×</button>
        </div>

        <div class="modal-body save-modal-body">
          <section class="save-section">
            <div class="save-section-head">
              <h3 class="save-section-title">当前浏览器存档概览</h3>
            </div>
            <div class="save-overview-grid" data-role="save-overview"></div>
          </section>

          <section class="save-section">
            <div class="save-section-head">
              <h3 class="save-section-title">备份与导出 <span class="version-badge tnum" data-role="save-code-meta">生成中…</span></h3>
              <button type="button" class="save-mini-btn" data-save-action="select-code" data-tip="全选下方存档码，方便手机手动复制">全选存档码</button>
            </div>
            <div class="save-btn-row">
              <button type="button" class="primary-cta-btn save-action-btn" data-save-action="copy-code">复制存档码</button>
              <button type="button" class="secondary-cta-btn save-action-btn" data-save-action="download-json">导出存档文件 (.json)</button>
            </div>
            <textarea
              class="save-code-box"
              data-role="save-export-code"
              readonly
              rows="3"
              aria-label="当前单行存档码"
              spellcheck="false"
            ></textarea>
            <div class="save-inline-msg" data-role="export-msg" hidden></div>
          </section>

          <section class="save-section">
            <div class="save-section-head">
              <h3 class="save-section-title">恢复与导入（兼容 WORDC2 / 旧版 WORDC1 / .json）</h3>
            </div>

            <label class="save-file-dropzone" data-tip="支持导入本游戏导出的 .json 或 .txt 存档文件">
              <input
                type="file"
                class="save-file-input"
                data-role="save-file-input"
                accept=".json,.txt,application/json,text/plain"
              />
              <span class="save-file-icon" aria-hidden="true">📄</span>
              <span class="save-file-label">选择存档文件导入（.json / .txt）</span>
            </label>

            <textarea
              class="save-import-input"
              data-role="save-import-input"
              rows="3"
              placeholder="在此粘贴 WORDC2: / 旧版 WORDC1: 存档码，或粘贴导出的 JSON 内容…"
              aria-label="粘贴存档码或 JSON"
              spellcheck="false"
            ></textarea>

            <div class="save-btn-row">
              <button type="button" class="secondary-cta-btn save-action-btn" data-save-action="paste-clipboard">读取剪贴板</button>
              <button type="button" class="secondary-cta-btn save-action-btn is-accent" data-save-action="verify-import">校验存档</button>
            </div>

            <div class="save-inline-msg" data-role="import-msg" hidden></div>

            <div class="save-preview-card" data-role="import-preview" hidden>
              <div class="save-preview-head">
                <span class="save-preview-badge">校验通过</span>
                <span class="save-preview-time" data-role="preview-time"></span>
              </div>
              <div class="save-overview-grid is-preview" data-role="preview-grid"></div>
              <p class="save-preview-warn">核对无误后点击下方按钮，将覆盖当前浏览器的本地存档并立即生效。</p>
              <div class="save-btn-row">
                <button type="button" class="secondary-cta-btn save-action-btn" data-save-action="cancel-preview">取消</button>
                <button type="button" class="primary-cta-btn save-action-btn" data-save-action="confirm-import">确认覆盖当前存档</button>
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
        this.showImportMessage('读取存档文件失败，请重试或改用存档码粘贴。', 'error');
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

    const exportBox = this.backdrop.querySelector<HTMLTextAreaElement>('[data-role="save-export-code"]')!;
    const metaEl = this.backdrop.querySelector<HTMLElement>('[data-role="save-code-meta"]');
    this.currentCode = '';
    exportBox.value = '正在压缩生成精简存档码…';
    if (metaEl) metaEl.textContent = '生成中…';

    this.exportPromise = exportSaveCode(save).then(({ code }) => {
      if (token !== this.renderToken) return code;
      this.currentCode = code;
      exportBox.value = code;
      if (metaEl) {
        const isV2 = code.startsWith('WORDC2:');
        metaEl.textContent = `${isV2 ? '精简压缩' : '标准码'} · ${code.length} 字符`;
      }
      return code;
    });

    const importInput = this.backdrop.querySelector<HTMLTextAreaElement>('[data-role="save-import-input"]')!;
    importInput.value = '';

    this.hideExportMessage();
    this.hideImportMessage();
    this.clearPendingPreview();
  }

  private selectExportCode(): void {
    const exportBox = this.backdrop.querySelector<HTMLTextAreaElement>('[data-role="save-export-code"]')!;
    exportBox.focus();
    exportBox.select();
    exportBox.setSelectionRange(0, exportBox.value.length);
    this.showExportMessage('已全选存档码，可直接复制保存。', 'ok');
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
        exportBox.focus();
        exportBox.select();
        exportBox.setSelectionRange(0, exportBox.value.length);
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
    }

    if (copied) {
      this.showExportMessage(`已复制存档码（${code.length} 字符），可粘贴到备忘录或微信发送给自己跨设备恢复。`, 'ok');
      this.onToast('已复制存档码');
    } else {
      exportBox.focus();
      exportBox.select();
      this.showExportMessage('未能自动写入剪贴板，已为您全选上方存档码，请长按手动复制或导出 .json 文件。', 'error');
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
    this.showExportMessage(`已导出存档文件：${filename}`, 'ok');
    this.onToast('已导出存档文件');
  }

  private async handleReadClipboard(): Promise<void> {
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      this.showImportMessage('当前浏览器不支持自动读取剪贴板，请直接长按上方输入框粘贴。', 'error');
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        this.showImportMessage('剪贴板为空，请先复制存档码或直接长按上方输入框粘贴。', 'error');
        return;
      }
      const importInput = this.backdrop.querySelector<HTMLTextAreaElement>('[data-role="save-import-input"]')!;
      importInput.value = text;
      await this.handleVerifyInput();
    } catch {
      this.showImportMessage('浏览器限制了自动读取剪贴板，请直接长按上方输入框粘贴。', 'error');
    }
  }

  private async handleVerifyInput(): Promise<void> {
    const token = ++this.verifyToken;
    const importInput = this.backdrop.querySelector<HTMLTextAreaElement>('[data-role="save-import-input"]')!;
    const result = await parseSaveImport(importInput.value);
    if (token !== this.verifyToken) return;
    if (!result.ok) {
      this.clearPendingPreview();
      this.showImportMessage(result.error, 'error');
      return;
    }

    this.hideImportMessage();
    this.pendingImport = result.parsed;

    const previewEl = this.backdrop.querySelector<HTMLDivElement>('[data-role="import-preview"]')!;
    const timeEl = this.backdrop.querySelector<HTMLElement>('[data-role="preview-time"]')!;
    const gridEl = this.backdrop.querySelector<HTMLDivElement>('[data-role="preview-grid"]')!;

    timeEl.textContent = `导出于 ${formatExportTime(result.parsed.exportedAt)}`;
    gridEl.innerHTML = renderSummaryGridHtml(result.parsed.summary);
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

function renderSummaryGridHtml(summary: {
  rankName: string;
  totalCleared: number;
  wordbookCount: number;
  dailyCount: number;
  dailyStreak: number;
}): string {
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
      <span class="save-stat-label">每日一卷</span>
      <strong class="save-stat-value tnum">${summary.dailyCount} 天${summary.dailyStreak > 0 ? ` · 连签${summary.dailyStreak}` : ''}</strong>
    </div>
  `;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
