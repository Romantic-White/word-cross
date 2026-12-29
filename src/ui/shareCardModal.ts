import type { LevelRating, SaveData, ThemeId } from '../types.ts';
import { THEMES, getThemeDef } from '../data/themes.ts';
import {
  RATING_META,
  getRankInfo,
  getTodayDateKey,
  getTotalClearedCount,
} from '../sim/progression.ts';
import { ICONS } from './icons.ts';

export interface ShareCardPayload {
  kind: 'level' | 'word' | 'daily' | 'fortune';
  headline: string;
  quoteText: string;
  meaning: string;
  origin?: string;
  rating?: LevelRating;
  subtitle?: string;
  dateKey?: string;
  extraWords?: string[];
}

type PaperChoice = 'auto' | ThemeId;

interface PaperPalette {
  id: ThemeId;
  name: string;
  shortName: string;
  isDark: boolean;
  bgTop: string;
  bgMid: string;
  bgBot: string;
  vignette: string;
  innerWash: string;
  frameOuter: string;
  frameInner: string;
  cornerMotif: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  sealRed: string;
  sealRedDeep: string;
  sealText: string;
  gold: string;
  goldSoft: string;
  jade: string;
  jadeSoft: string;
  cellFill: string;
  cellBorder: string;
  gridLine: string;
  gridDiag: string;
  mountainFar: string;
  mountainMid: string;
  mountainNear: string;
  mountainRidge: string;
  mistColor: string;
  branchInk: string;
  branchHighlight: string;
  plumPetal: string;
  plumGlow: string;
  plumStamen: string;
  fiberDark: string;
  fiberLight: string;
  chipBg: string;
  chipBorder: string;
  cardShadow: string;
  goldFlake: string | null;
  bambooTint: string | null;
}

const CARD_W = 720;
const CARD_H = 1120;
const STYLE_ID = 'wc-share-card-modal-styles';

const FONT_KAI =
  "'STKaiti', 'KaiTi', 'Kaiti SC', 'BiauKai', 'Songti SC', 'Noto Serif SC', 'Source Han Serif SC', 'FangSong', 'SimSun', serif";
const FONT_SONG =
  "'Songti SC', 'STSong', 'Noto Serif SC', 'Source Han Serif SC', 'SimSun', 'STKaiti', serif";
const FONT_SANS =
  "'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', -apple-system, sans-serif";

const KIND_META: Record<
  ShareCardPayload['kind'],
  { kicker: string; ribbonFallback: string; defaultSeal: string; sealLabel: string }
> = {
  level: {
    kicker: '过关雅录',
    ribbonFallback: '展卷完篇 · 墨韵留痕',
    defaultSeal: '雅',
    sealLabel: '完卷',
  },
  word: {
    kicker: '词簿摘芳',
    ribbonFallback: '词簿摘芳 · 案头珍藏',
    defaultSeal: '藏',
    sealLabel: '雅藏',
  },
  daily: {
    kicker: '每日一卷',
    ribbonFallback: '日课精进 · 岁时记诵',
    defaultSeal: '卷',
    sealLabel: '日签',
  },
  fortune: {
    kicker: '今日灵签',
    ribbonFallback: '晨起展签 · 清风入怀',
    defaultSeal: '吉',
    sealLabel: '灵签',
  },
};

const PAPER_PALETTES: Record<ThemeId, PaperPalette> = {
  xuan: {
    id: 'xuan',
    name: '素宣晨露',
    shortName: '素宣',
    isDark: false,
    bgTop: '#F7F1E2',
    bgMid: '#F1E8D4',
    bgBot: '#E9DEC5',
    vignette: 'rgba(136, 108, 72, 0.14)',
    innerWash: 'rgba(253, 249, 240, 0.56)',
    frameOuter: '#B8A07E',
    frameInner: '#CEBA9B',
    cornerMotif: '#A58B67',
    inkPrimary: '#221B15',
    inkSecondary: '#4D4033',
    inkMuted: '#786857',
    sealRed: '#B23324',
    sealRedDeep: '#8E2317',
    sealText: '#FAF4E7',
    gold: '#93661E',
    goldSoft: 'rgba(166, 120, 40, 0.2)',
    jade: '#25694E',
    jadeSoft: 'rgba(37, 105, 78, 0.12)',
    cellFill: 'rgba(254, 250, 242, 0.86)',
    cellBorder: 'rgba(182, 158, 124, 0.68)',
    gridLine: 'rgba(166, 140, 104, 0.34)',
    gridDiag: 'rgba(176, 152, 118, 0.22)',
    mountainFar: 'rgba(48, 60, 54, 0.06)',
    mountainMid: 'rgba(42, 62, 54, 0.1)',
    mountainNear: 'rgba(34, 44, 38, 0.075)',
    mountainRidge: 'rgba(54, 62, 54, 0.16)',
    mistColor: 'rgba(245, 238, 222, 0.72)',
    branchInk: 'rgba(50, 38, 29, 0.54)',
    branchHighlight: 'rgba(247, 240, 226, 0.38)',
    plumPetal: 'rgba(182, 56, 44, 0.72)',
    plumGlow: 'rgba(182, 56, 44, 0.13)',
    plumStamen: '#C9963A',
    fiberDark: 'rgba(92, 72, 46, 0.052)',
    fiberLight: 'rgba(255, 252, 244, 0.42)',
    chipBg: 'rgba(253, 249, 241, 0.82)',
    chipBorder: 'rgba(184, 160, 126, 0.65)',
    cardShadow: 'rgba(58, 42, 22, 0.08)',
    goldFlake: null,
    bambooTint: null,
  },
  celadon: {
    id: 'celadon',
    name: '青瓷竹影',
    shortName: '青瓷',
    isDark: false,
    bgTop: '#EEF5F1',
    bgMid: '#E4EEE8',
    bgBot: '#D8E6DE',
    vignette: 'rgba(54, 92, 78, 0.13)',
    innerWash: 'rgba(247, 252, 249, 0.56)',
    frameOuter: '#8EAEA0',
    frameInner: '#ABC4B9',
    cornerMotif: '#74998A',
    inkPrimary: '#1A2B24',
    inkSecondary: '#385147',
    inkMuted: '#587267',
    sealRed: '#B33F2E',
    sealRedDeep: '#8F2D20',
    sealText: '#F8FCF9',
    gold: '#8D6620',
    goldSoft: 'rgba(154, 114, 38, 0.2)',
    jade: '#1E6B55',
    jadeSoft: 'rgba(30, 107, 85, 0.12)',
    cellFill: 'rgba(248, 253, 250, 0.86)',
    cellBorder: 'rgba(142, 174, 160, 0.68)',
    gridLine: 'rgba(104, 138, 124, 0.32)',
    gridDiag: 'rgba(116, 148, 134, 0.22)',
    mountainFar: 'rgba(28, 72, 60, 0.065)',
    mountainMid: 'rgba(26, 86, 68, 0.105)',
    mountainNear: 'rgba(24, 54, 46, 0.08)',
    mountainRidge: 'rgba(28, 72, 58, 0.17)',
    mistColor: 'rgba(236, 245, 240, 0.74)',
    branchInk: 'rgba(30, 52, 44, 0.52)',
    branchHighlight: 'rgba(238, 246, 242, 0.42)',
    plumPetal: 'rgba(184, 66, 52, 0.72)',
    plumGlow: 'rgba(184, 66, 52, 0.13)',
    plumStamen: '#CA9A3C',
    fiberDark: 'rgba(42, 74, 62, 0.048)',
    fiberLight: 'rgba(252, 255, 253, 0.46)',
    chipBg: 'rgba(248, 253, 250, 0.84)',
    chipBorder: 'rgba(142, 174, 160, 0.65)',
    cardShadow: 'rgba(24, 58, 46, 0.08)',
    goldFlake: null,
    bambooTint: 'rgba(30, 107, 85, 0.16)',
  },
  autumn: {
    id: 'autumn',
    name: '秋山金笺',
    shortName: '金笺',
    isDark: false,
    bgTop: '#F6EAD3',
    bgMid: '#EEDEC0',
    bgBot: '#E4CEAA',
    vignette: 'rgba(142, 92, 34, 0.16)',
    innerWash: 'rgba(252, 244, 228, 0.5)',
    frameOuter: '#B28C57',
    frameInner: '#C9A878',
    cornerMotif: '#9B743F',
    inkPrimary: '#2A1C12',
    inkSecondary: '#543C29',
    inkMuted: '#7B5C41',
    sealRed: '#B23A1E',
    sealRedDeep: '#8D2812',
    sealText: '#FCF4E4',
    gold: '#955E12',
    goldSoft: 'rgba(184, 128, 32, 0.24)',
    jade: '#296949',
    jadeSoft: 'rgba(41, 105, 73, 0.12)',
    cellFill: 'rgba(253, 246, 232, 0.84)',
    cellBorder: 'rgba(178, 140, 87, 0.68)',
    gridLine: 'rgba(160, 122, 68, 0.34)',
    gridDiag: 'rgba(174, 138, 84, 0.22)',
    mountainFar: 'rgba(96, 64, 32, 0.065)',
    mountainMid: 'rgba(116, 74, 34, 0.105)',
    mountainNear: 'rgba(74, 48, 24, 0.08)',
    mountainRidge: 'rgba(104, 68, 30, 0.17)',
    mistColor: 'rgba(243, 229, 202, 0.72)',
    branchInk: 'rgba(58, 36, 20, 0.54)',
    branchHighlight: 'rgba(248, 236, 212, 0.35)',
    plumPetal: 'rgba(186, 62, 34, 0.75)',
    plumGlow: 'rgba(186, 62, 34, 0.14)',
    plumStamen: '#D8A236',
    fiberDark: 'rgba(104, 70, 32, 0.056)',
    fiberLight: 'rgba(255, 248, 232, 0.36)',
    chipBg: 'rgba(253, 246, 232, 0.8)',
    chipBorder: 'rgba(178, 140, 87, 0.66)',
    cardShadow: 'rgba(84, 52, 18, 0.09)',
    goldFlake: 'rgba(198, 148, 52, 0.36)',
    bambooTint: null,
  },
  night: {
    id: 'night',
    name: '松烟夜读',
    shortName: '夜读',
    isDark: true,
    bgTop: '#241E18',
    bgMid: '#1C1713',
    bgBot: '#15110E',
    vignette: 'rgba(0, 0, 0, 0.34)',
    innerWash: 'rgba(42, 34, 27, 0.58)',
    frameOuter: '#776147',
    frameInner: '#564533',
    cornerMotif: '#A98650',
    inkPrimary: '#F2E8D6',
    inkSecondary: '#D2C2A8',
    inkMuted: '#9E8D74',
    sealRed: '#D45440',
    sealRedDeep: '#A83928',
    sealText: '#FDF6E8',
    gold: '#E0AC52',
    goldSoft: 'rgba(224, 172, 82, 0.22)',
    jade: '#66BD93',
    jadeSoft: 'rgba(102, 189, 147, 0.15)',
    cellFill: 'rgba(44, 36, 28, 0.84)',
    cellBorder: 'rgba(142, 114, 78, 0.54)',
    gridLine: 'rgba(196, 162, 108, 0.24)',
    gridDiag: 'rgba(196, 162, 108, 0.15)',
    mountainFar: 'rgba(218, 188, 138, 0.052)',
    mountainMid: 'rgba(178, 148, 102, 0.082)',
    mountainNear: 'rgba(130, 112, 88, 0.068)',
    mountainRidge: 'rgba(210, 176, 122, 0.15)',
    mistColor: 'rgba(30, 24, 19, 0.74)',
    branchInk: 'rgba(198, 170, 130, 0.45)',
    branchHighlight: 'rgba(236, 212, 172, 0.22)',
    plumPetal: 'rgba(222, 96, 78, 0.78)',
    plumGlow: 'rgba(222, 96, 78, 0.18)',
    plumStamen: '#F1C86D',
    fiberDark: 'rgba(0, 0, 0, 0.18)',
    fiberLight: 'rgba(232, 206, 164, 0.055)',
    chipBg: 'rgba(44, 36, 28, 0.86)',
    chipBorder: 'rgba(136, 110, 76, 0.54)',
    cardShadow: 'rgba(0, 0, 0, 0.32)',
    goldFlake: 'rgba(226, 182, 96, 0.26)',
    bambooTint: null,
  },
};

const PAPER_SWATCH_ORDER: readonly ThemeId[] = ['xuan', 'celadon', 'autumn', 'night'];

const NO_LINE_START_PUNCT = new Set([
  '，',
  '。',
  '、',
  '；',
  '：',
  '！',
  '？',
  '）',
  '》',
  '」',
  '』',
  '】',
  '”',
  '’',
  ',',
  '.',
  ';',
  ':',
  '!',
  '?',
  ')',
]);

const SPLIT_PUNCT = /[，。；！？、\n]/;

const LOCAL_ICONS = {
  download:
    '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 4.2v10.6"/>' +
    '<path d="M8.2 11.4L12 15.2l3.8-3.8"/>' +
    '<path d="M4.5 16.5v2a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-2"/>' +
    '</svg>',
  copy:
    '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="8.5" y="8.5" width="11" height="11.5" rx="1.8"/>' +
    '<path d="M15.5 8.5V5.8A1.8 1.8 0 0 0 13.7 4H6.3A1.8 1.8 0 0 0 4.5 5.8v7.9a1.8 1.8 0 0 0 1.8 1.8h2.2"/>' +
    '</svg>',
  share:
    '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="17.5" cy="5.8" r="2.3"/>' +
    '<circle cx="6.5" cy="12" r="2.3"/>' +
    '<circle cx="17.5" cy="18.2" r="2.3"/>' +
    '<path d="M8.6 10.9l6.8-3.9M8.6 13.1l6.8 3.9"/>' +
    '</svg>',
  bookmark:
    '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M6.5 4h11a1 1 0 0 1 1 1v15.2l-6.5-3.9-6.5 3.9V5a1 1 0 0 1 1-1z"/>' +
    '<path d="M10 8.5h4M10 11.5h4"/>' +
    '</svg>',
} as const;

export class ShareCardModal {
  private backdrop: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private getSave: () => SaveData;
  private onToast: (msg: string) => void;
  private currentPayload: ShareCardPayload | null = null;
  private paperChoice: PaperChoice = 'auto';
  private activeTextReport = '';
  private boundKeyDown: (e: KeyboardEvent) => void;

  constructor(root: HTMLElement, getSave: () => SaveData, onToast: (msg: string) => void) {
    ensureScopedStyles();
    this.getSave = getSave;
    this.onToast = onToast;

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop sc-modal-backdrop';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.setAttribute('aria-label', '墨韵书签分享');
    this.backdrop.innerHTML = `
      <div class="modal-card sc-modal-card">
        <div class="modal-header">
          <div class="modal-title-group">
            <h2 class="modal-title">
              <span class="modal-seal-mark" aria-hidden="true">笺</span>
              <span>墨韵书签</span>
            </h2>
            <span class="modal-subtitle" data-role="sc-header-sub">高清宣纸雅笺 · 一键留存分享</span>
          </div>
          <button
            type="button"
            class="modal-close-btn"
            data-sc-action="close"
            data-tip="关闭墨韵书签"
            aria-label="关闭墨韵书签"
          >${ICONS.close}</button>
        </div>

        <div class="modal-body sc-modal-body">
          <div class="sc-stage-pane">
            <div class="sc-canvas-frame">
              <canvas
                class="sc-preview-canvas"
                data-role="sc-canvas"
                width="${CARD_W}"
                height="${CARD_H}"
                aria-label="宣纸古风书签高清预览"
              ></canvas>
            </div>
            <div class="sc-canvas-caption">
              <span class="sc-caption-icon" aria-hidden="true">${LOCAL_ICONS.bookmark}</span>
              <span>720 × 1120 高清宣纸竖签 · 离线精绘</span>
            </div>
          </div>

          <aside class="sc-control-pane" aria-label="书签纸色与分享操作">
            <section class="sc-panel-block">
              <div class="sc-block-head">
                <span class="sc-block-title">
                  <span class="sc-block-icon" aria-hidden="true">${ICONS.palette}</span>
                  <span>切换宣纸笺色</span>
                </span>
                <span class="sc-paper-active-name" data-role="sc-paper-name">随当前雅境</span>
              </div>
              <div class="sc-swatch-row" role="radiogroup" aria-label="选择书签纸色" data-role="sc-swatch-row">
                ${renderSwatchButtonsHtml()}
              </div>
            </section>

            <section class="sc-panel-block sc-report-block">
              <div class="sc-block-head">
                <span class="sc-block-title">
                  <span class="sc-block-icon" aria-hidden="true">${ICONS.scroll}</span>
                  <span>雅致文字战报</span>
                </span>
                <span class="sc-block-hint">可直接粘贴微信群</span>
              </div>
              <pre class="sc-report-preview" data-role="sc-report-preview"></pre>
            </section>

            <div class="sc-actions-group">
              <button
                type="button"
                class="primary-cta-btn sc-action-btn"
                data-sc-action="download-png"
                data-tip="保存 720×1120 高清宣纸书签图到本地相册或文件夹"
              >
                <span class="sc-btn-icon" aria-hidden="true">${LOCAL_ICONS.download}</span>
                <span>保存宣纸书签图（PNG）</span>
              </button>

              <button
                type="button"
                class="secondary-cta-btn sc-action-btn"
                data-sc-action="copy-text"
                data-tip="复制优雅排版的纯文本战报，发家庭群或朋友圈"
              >
                <span class="sc-btn-icon" aria-hidden="true">${LOCAL_ICONS.copy}</span>
                <span>复制雅致文字战报</span>
              </button>

              <button
                type="button"
                class="secondary-cta-btn sc-action-btn sc-share-native-btn"
                data-sc-action="native-share"
                data-role="sc-native-share"
                data-tip="调用系统分享面板直接转发书签图片"
                hidden
              >
                <span class="sc-btn-icon" aria-hidden="true">${LOCAL_ICONS.share}</span>
                <span>直接转发图片</span>
              </button>
            </div>

            <p class="sc-elder-note">
              点击上方按钮即可保存高清书签图，或复制文字发给亲友共赏佳句。
            </p>
          </aside>
        </div>
      </div>
    `;

    this.canvas = this.backdrop.querySelector<HTMLCanvasElement>('[data-role="sc-canvas"]')!;
    root.appendChild(this.backdrop);

    this.boundKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.isOpen()) {
        e.stopPropagation();
        this.close();
      }
    };

    this.bindEvents();
  }

  open(payload: ShareCardPayload): void {
    this.currentPayload = payload;
    this.paperChoice = 'auto';
    this.refreshView();
    this.backdrop.classList.add('is-open');
    window.addEventListener('keydown', this.boundKeyDown, true);
  }

  close(): void {
    if (!this.isOpen()) return;
    this.backdrop.classList.remove('is-open');
    window.removeEventListener('keydown', this.boundKeyDown, true);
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

      const swatchBtn = target.closest<HTMLButtonElement>('[data-sc-paper]');
      if (swatchBtn && swatchBtn.dataset.scPaper) {
        const next = swatchBtn.dataset.scPaper as PaperChoice;
        if (next !== this.paperChoice) {
          this.paperChoice = next;
          this.refreshView();
        }
        return;
      }

      const actionBtn = target.closest<HTMLElement>('[data-sc-action]');
      if (!actionBtn || !actionBtn.dataset.scAction) return;

      switch (actionBtn.dataset.scAction) {
        case 'close':
          this.close();
          break;
        case 'download-png':
          void this.handleDownloadPng();
          break;
        case 'copy-text':
          void this.handleCopyText();
          break;
        case 'native-share':
          void this.handleNativeShare();
          break;
      }
    });
  }

  private resolveThemeId(save: SaveData): ThemeId {
    if (this.paperChoice === 'auto') {
      return PAPER_PALETTES[save.theme] ? save.theme : 'xuan';
    }
    return this.paperChoice;
  }

  private refreshView(): void {
    if (!this.currentPayload) return;
    const save = this.getSave();
    const themeId = this.resolveThemeId(save);
    const palette = PAPER_PALETTES[themeId];
    const kindMeta = KIND_META[this.currentPayload.kind];

    const headerSub = this.backdrop.querySelector<HTMLElement>('[data-role="sc-header-sub"]');
    if (headerSub) {
      headerSub.textContent = `${kindMeta.kicker} · 高清宣纸雅笺`;
    }

    const paperNameEl = this.backdrop.querySelector<HTMLElement>('[data-role="sc-paper-name"]');
    if (paperNameEl) {
      paperNameEl.textContent =
        this.paperChoice === 'auto' ? `随当前雅境（${palette.name}）` : palette.name;
    }

    const swatchBtns = this.backdrop.querySelectorAll<HTMLButtonElement>('[data-sc-paper]');
    swatchBtns.forEach((btn) => {
      const active = btn.dataset.scPaper === this.paperChoice;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });

    this.activeTextReport = buildPlainTextReport(this.currentPayload, save);
    const previewEl = this.backdrop.querySelector<HTMLElement>('[data-role="sc-report-preview"]');
    if (previewEl) {
      previewEl.textContent = this.activeTextReport;
    }

    const nativeShareBtn = this.backdrop.querySelector<HTMLButtonElement>(
      '[data-role="sc-native-share"]'
    );
    if (nativeShareBtn) {
      nativeShareBtn.hidden = !supportsWebShareFiles();
    }

    renderBookmarkCanvas(this.canvas, this.currentPayload, save, palette);
  }

  private getExportFilename(): string {
    const rawDate = this.currentPayload?.dateKey || getTodayDateKey();
    const compact = rawDate.replace(/[^0-9]/g, '').slice(0, 8);
    const stamp = compact.length === 8 ? compact : getTodayDateKey().replace(/-/g, '');
    return `moyun-card-${stamp}.png`;
  }

  private triggerPngDownload(filename: string): boolean {
    try {
      const dataUrl = this.canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = filename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
      return true;
    } catch {
      return false;
    }
  }

  private async handleDownloadPng(): Promise<void> {
    if (!this.currentPayload) return;
    const filename = this.getExportFilename();

    const downloaded = this.triggerPngDownload(filename);
    if (downloaded) {
      this.onToast(`已保存宣纸书签图（${filename}）`);
      return;
    }

    // 若特殊移动端浏览器阻断直接下载，则尝试 Web Share File API 回退
    const shared = await this.tryWebShareFile(filename);
    if (shared === 'shared') {
      this.onToast('已唤起系统分享，可存入相册或转发好友');
    } else if (shared !== 'cancelled') {
      this.onToast('保存图片失败，可尝试长按书签预览图或复制文字战报');
    }
  }

  private async handleNativeShare(): Promise<void> {
    if (!this.currentPayload) return;
    const filename = this.getExportFilename();
    const outcome = await this.tryWebShareFile(filename);
    if (outcome === 'shared') {
      this.onToast('已分享墨韵宣纸书签');
    } else if (outcome === 'unsupported' || outcome === 'failed') {
      if (this.triggerPngDownload(filename)) {
        this.onToast(`当前环境已为您直接保存图片（${filename}）`);
      } else {
        this.onToast('当前浏览器暂不支持直接转发，请先保存书签图');
      }
    }
  }

  private async tryWebShareFile(
    filename: string
  ): Promise<'shared' | 'cancelled' | 'unsupported' | 'failed'> {
    if (!supportsWebShareFiles()) return 'unsupported';
    const blob = await canvasToPngBlob(this.canvas);
    if (!blob) return 'failed';

    const file = new File([blob], filename, { type: 'image/png' });
    const shareData: ShareData = {
      files: [file],
      title: '墨韵填词 · 宣纸书签',
      text: this.currentPayload?.quoteText ?? '展卷寻字 · 墨韵生香',
    };

    try {
      if (!navigator.canShare || !navigator.canShare(shareData)) {
        return 'unsupported';
      }
      await navigator.share(shareData);
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
      return 'failed';
    }
  }

  private async handleCopyText(): Promise<void> {
    if (!this.activeTextReport) return;
    const ok = await copyTextToClipboard(this.activeTextReport);
    if (ok) {
      this.onToast('已复制雅致文字战报，可直接粘贴分享');
    } else {
      this.onToast('未能自动复制，请长按右侧战报框手动复制');
    }
  }
}

/* ============================================================================
   Canvas 博物馆级宣纸古风书签渲染管线（720 × 1120 px，纯离线零外部依赖）
   ============================================================================ */

function renderBookmarkCanvas(
  canvas: HTMLCanvasElement,
  payload: ShareCardPayload,
  save: SaveData,
  palette: PaperPalette
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (canvas.width !== CARD_W || canvas.height !== CARD_H) {
    canvas.width = CARD_W;
    canvas.height = CARD_H;
  }

  const seed = hashSeed(`${palette.id}|${payload.kind}|${payload.headline}|${payload.quoteText}`);
  const rand = createPrng(seed);

  ctx.save();
  ctx.clearRect(0, 0, CARD_W, CARD_H);

  // 1. 宣纸底色、纤维肌理与洒金箔
  drawPaperBase(ctx, palette, rand);

  // 2. 边角淡墨远山、轻岚与（青瓷）隐竹
  drawCornerMountains(ctx, palette);

  // 3. 右上斜出疏梅与朱砂梅点
  drawPlumBranch(ctx, palette);

  // 4. 双丝栏装裱框与四角回纹角饰
  drawMountingFrame(ctx, palette);

  // 5. 顶栏：左朱砂方印「墨」+ 标题，右日期与当前文阶小印
  const totalCleared = getTotalClearedCount(save);
  const rank = getRankInfo(totalCleared);
  const dateKey = payload.dateKey || getTodayDateKey();
  drawHeader(ctx, payload, palette, rank.current.name, dateKey);

  // 6. 篇目雅题饰带
  const ribbonBottomY = drawHeadlineRibbon(ctx, payload, palette, 168);

  // 7. 视觉重心：大楷佳句（<=8字配米字格虚影，长句配古籍雅框）
  const quoteBottomY = drawHeroQuote(ctx, payload.quoteText, palette, ribbonBottomY + 26);

  // 8. 柔和分隔细线
  const dividerY = quoteBottomY + 28;
  drawSoftDivider(ctx, palette, dividerY);

  // 9. 底部落款区固定上界（为中间赏析与词签精确分配呼吸留白）
  const footerTopY = 894;
  const middleTopY = dividerY + 24;
  const middleBottomY = footerTopY - 22;

  const extraWords = normalizeExtraWords(payload.extraWords);
  drawMiddleContent(ctx, payload, extraWords, palette, middleTopY, middleBottomY);

  // 10. 底部落款区（左战绩与标语，右醒目朱砂三品方印）
  drawFooter(ctx, payload, palette, footerTopY, rand);

  ctx.restore();
}

function drawPaperBase(
  ctx: CanvasRenderingContext2D,
  palette: PaperPalette,
  rand: () => number
): void {
  // 温润宣纸底色渐变
  const bgGrad = ctx.createLinearGradient(0, 0, CARD_W * 0.28, CARD_H);
  bgGrad.addColorStop(0, palette.bgTop);
  bgGrad.addColorStop(0.54, palette.bgMid);
  bgGrad.addColorStop(1, palette.bgBot);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // 中央柔光呼吸晕染
  const centerGlow = ctx.createRadialGradient(
    CARD_W * 0.48,
    CARD_H * 0.34,
    24,
    CARD_W * 0.5,
    CARD_H * 0.45,
    CARD_W * 0.78
  );
  centerGlow.addColorStop(
    0,
    palette.isDark ? 'rgba(235, 200, 146, 0.055)' : 'rgba(255, 253, 247, 0.42)'
  );
  centerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // 极轻边缘装裱暗韵
  const vig = ctx.createRadialGradient(
    CARD_W * 0.5,
    CARD_H * 0.5,
    CARD_W * 0.36,
    CARD_W * 0.5,
    CARD_H * 0.5,
    CARD_H * 0.66
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, palette.vignette);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // 宣纸细密植物纤维丝纹（轻雅不脏画面）
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 680; i++) {
    const x = rand() * CARD_W;
    const y = rand() * CARD_H;
    const len = 6 + rand() * 18;
    const angle = (rand() - 0.5) * Math.PI * 0.85;
    const cx = x + Math.cos(angle) * len * 0.5 + (rand() - 0.5) * 4;
    const cy = y + Math.sin(angle) * len * 0.5 + (rand() - 0.5) * 4;
    const ex = x + Math.cos(angle) * len;
    const ey = y + Math.sin(angle) * len;

    ctx.strokeStyle = i % 3 === 0 ? palette.fiberLight : palette.fiberDark;
    ctx.lineWidth = 0.55 + rand() * 0.65;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();
  }

  // 宣纸微小麻点肌理
  for (let i = 0; i < 420; i++) {
    const x = rand() * CARD_W;
    const y = rand() * CARD_H;
    const r = 0.45 + rand() * 0.9;
    ctx.fillStyle = i % 2 === 0 ? palette.fiberDark : palette.fiberLight;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 仿古洒金笺 / 乌金笺碎箔点缀（主要点染四周留白边带）
  if (palette.goldFlake) {
    ctx.fillStyle = palette.goldFlake;
    for (let i = 0; i < 48; i++) {
      const x = 36 + rand() * (CARD_W - 72);
      const y = 36 + rand() * (CARD_H - 72);
      // 尽量避开中央正文字心区，令纸面更清润
      const inTextCore = x > 140 && x < CARD_W - 140 && y > 220 && y < 860;
      if (inTextCore && rand() < 0.78) continue;

      const w = 2 + rand() * 5.2;
      const h = 1.6 + rand() * 4.4;
      const rot = rand() * Math.PI;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = 0.42 + rand() * 0.55;
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawCornerMountains(ctx: CanvasRenderingContext2D, palette: PaperPalette): void {
  ctx.save();
  ctx.globalAlpha = 0.56;
  // 裁剪在装裱内框之内，防止山水溢出边框
  ctx.beginPath();
  ctx.rect(38, 38, CARD_W - 76, CARD_H - 76);
  ctx.clip();

  // 左下远岫
  const leftFar = ctx.createLinearGradient(40, 885, 220, 1082);
  leftFar.addColorStop(0, palette.mountainFar);
  leftFar.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = leftFar;
  ctx.beginPath();
  ctx.moveTo(32, 1084);
  ctx.lineTo(32, 938);
  ctx.bezierCurveTo(96, 892, 162, 898, 228, 948);
  ctx.bezierCurveTo(286, 990, 356, 1018, 434, 1084);
  ctx.closePath();
  ctx.fill();

  // 左下近峰与极轻勾勒山脊
  const leftNear = ctx.createLinearGradient(40, 955, 190, 1082);
  leftNear.addColorStop(0, palette.mountainMid);
  leftNear.addColorStop(0.85, palette.mountainNear);
  leftNear.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = leftNear;
  ctx.beginPath();
  ctx.moveTo(32, 1084);
  ctx.lineTo(32, 984);
  ctx.bezierCurveTo(84, 952, 146, 962, 204, 1002);
  ctx.bezierCurveTo(254, 1036, 304, 1054, 356, 1084);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = palette.mountainRidge;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(38, 982);
  ctx.bezierCurveTo(88, 954, 144, 964, 200, 1001);
  ctx.stroke();

  // 右下半边淡山
  const rightFar = ctx.createLinearGradient(682, 900, 480, 1082);
  rightFar.addColorStop(0, palette.mountainMid);
  rightFar.addColorStop(0.75, palette.mountainFar);
  rightFar.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = rightFar;
  ctx.beginPath();
  ctx.moveTo(688, 1084);
  ctx.lineTo(688, 922);
  ctx.bezierCurveTo(622, 898, 558, 920, 496, 968);
  ctx.bezierCurveTo(444, 1008, 392, 1044, 344, 1084);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = palette.mountainRidge;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(682, 924);
  ctx.bezierCurveTo(622, 902, 562, 922, 504, 965);
  ctx.stroke();

  // 轻薄山脚云岚，令底部文字与山影自然分离
  const mistGrad = ctx.createLinearGradient(80, 1015, 640, 1015);
  mistGrad.addColorStop(0, 'rgba(0,0,0,0)');
  mistGrad.addColorStop(0.28, palette.mistColor);
  mistGrad.addColorStop(0.72, palette.mistColor);
  mistGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.strokeStyle = mistGrad;
  ctx.lineWidth = 28;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(76, 1022);
  ctx.bezierCurveTo(220, 998, 420, 1034, 628, 1006);
  ctx.stroke();

  // 青瓷主题特有：左下边角一枝清雅淡墨疏竹
  if (palette.bambooTint) {
    ctx.strokeStyle = palette.bambooTint;
    ctx.fillStyle = palette.bambooTint;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(74, 1082);
    ctx.quadraticCurveTo(64, 982, 78, 886);
    ctx.stroke();

    // 竹节与个字形淡竹叶
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(65, 996);
    ctx.lineTo(75, 995);
    ctx.moveTo(67, 940);
    ctx.lineTo(77, 940);
    ctx.stroke();

    drawBambooLeaf(ctx, 76, 940, -0.45, 34);
    drawBambooLeaf(ctx, 76, 940, 0.25, 28);
    drawBambooLeaf(ctx, 77, 892, -0.75, 30);
    drawBambooLeaf(ctx, 77, 892, -0.1, 36);
  }

  ctx.restore();
}

function drawBambooLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.45, -4.5, length, 0);
  ctx.quadraticCurveTo(length * 0.45, 4.5, 0, 0);
  ctx.fill();
  ctx.restore();
}

function drawPlumBranch(ctx: CanvasRenderingContext2D, palette: PaperPalette): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(38, 145, CARD_W - 76, CARD_H - 183);
  ctx.clip();

  // 右上侧极轻梅影柔晕（位于顶栏细线之下，与日期文阶互不遮挡）
  const glow = ctx.createRadialGradient(622, 188, 12, 622, 188, 148);
  glow.addColorStop(0, palette.plumGlow);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(460, 145, 224, 195);

  // 主干斜枝：自右上内框优雅探入留白处（分段变细模拟毛笔枯润顿挫）
  ctx.globalAlpha = 0.76;
  drawTaperedCurve(
    ctx,
    [
      { x: 688, y: 152 },
      { x: 644, y: 170 },
      { x: 594, y: 196 },
      { x: 542, y: 218 },
    ],
    5.4,
    1.5,
    palette.branchInk
  );

  // 枯笔亮边
  ctx.strokeStyle = palette.branchHighlight;
  ctx.lineWidth = 0.85;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(680, 154);
  ctx.quadraticCurveTo(626, 178, 566, 207);
  ctx.stroke();

  // 上扬细枝
  drawTaperedCurve(
    ctx,
    [
      { x: 632, y: 176 },
      { x: 604, y: 162 },
      { x: 576, y: 156 },
      { x: 548, y: 160 },
    ],
    2.6,
    0.9,
    palette.branchInk
  );

  // 右侧垂枝（沿留白边缘轻垂，不干扰中央主字）
  drawTaperedCurve(
    ctx,
    [
      { x: 646, y: 172 },
      { x: 654, y: 204 },
      { x: 646, y: 236 },
      { x: 626, y: 266 },
    ],
    2.5,
    0.85,
    palette.branchInk
  );

  // 梢端岔枝
  drawTaperedCurve(
    ctx,
    [
      { x: 586, y: 200 },
      { x: 564, y: 190 },
      { x: 544, y: 186 },
      { x: 524, y: 190 },
    ],
    1.9,
    0.75,
    palette.branchInk
  );

  // 盛放五瓣朱砂梅花
  ctx.globalAlpha = 0.86;
  drawPlumBlossom(ctx, 654, 166, 11.5, 0.2, palette);
  drawPlumBlossom(ctx, 594, 160, 10, -0.3, palette);
  drawPlumBlossom(ctx, 614, 194, 12.8, 0.55, palette);
  drawPlumBlossom(ctx, 558, 210, 10.5, -0.15, palette);
  drawPlumBlossom(ctx, 646, 232, 9.8, 0.4, palette);
  drawPlumBlossom(ctx, 534, 189, 8.6, 0.1, palette);

  // 含苞梅蕾
  const buds: ReadonlyArray<[number, number, number]> = [
    [560, 158, 3.8],
    [540, 218, 3.5],
    [626, 264, 3.6],
    [668, 186, 3.7],
    [580, 188, 3.1],
  ];
  for (const [bx, by, br] of buds) {
    ctx.fillStyle = palette.plumPetal;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.branchInk;
    ctx.beginPath();
    ctx.arc(bx + br * 0.45, by + br * 0.45, br * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  // 零星飘落梅瓣两片
  drawDriftingPetal(ctx, 506, 224, -0.55, 4.8, 2.5, palette.plumPetal);
  drawDriftingPetal(ctx, 604, 276, 0.42, 4.2, 2.1, palette.plumPetal);

  ctx.restore();
}

function drawTaperedCurve(
  ctx: CanvasRenderingContext2D,
  pts: readonly [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }],
  startWidth: number,
  endWidth: number,
  color: string
): void {
  const steps = 24;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  let prev = evalCubic(pts, 0);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const curr = evalCubic(pts, t);
    ctx.lineWidth = startWidth + (endWidth - startWidth) * t;
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();
    prev = curr;
  }
}

function evalCubic(
  pts: readonly [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }],
  t: number
): { x: number; y: number } {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * pts[0].x + 3 * uu * t * pts[1].x + 3 * u * tt * pts[2].x + ttt * pts[3].x,
    y: uuu * pts[0].y + 3 * uu * t * pts[1].y + 3 * u * tt * pts[2].y + ttt * pts[3].y,
  };
}

function drawPlumBlossom(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotation: number,
  palette: PaperPalette
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);

  // 五瓣柔和点染
  ctx.fillStyle = palette.plumPetal;
  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5;
    const px = Math.cos(ang) * radius * 0.56;
    const py = Math.sin(ang) * radius * 0.56;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.44, radius * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 蕊心与泥金花蕊
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = palette.plumStamen;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = palette.plumStamen;
  ctx.lineWidth = 0.85;
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI * 2) / 6 + 0.3;
    const sx = Math.cos(ang) * radius * 0.44;
    const sy = Math.sin(ang) * radius * 0.44;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(sx, sy);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(sx, sy, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawDriftingPetal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rot: number,
  rx: number,
  ry: number,
  color: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = 0.52;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMountingFrame(ctx: CanvasRenderingContext2D, palette: PaperPalette): void {
  ctx.save();

  // 双丝栏外框
  ctx.strokeStyle = palette.frameOuter;
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, CARD_W - 52, CARD_H - 52);

  ctx.strokeStyle = palette.frameInner;
  ctx.lineWidth = 1;
  ctx.strokeRect(36, 36, CARD_W - 72, CARD_H - 72);

  // 四角古典回纹角饰
  const corners: ReadonlyArray<[number, number, number, number]> = [
    [36, 36, 1, 1],
    [CARD_W - 36, 36, -1, 1],
    [CARD_W - 36, CARD_H - 36, -1, -1],
    [36, CARD_H - 36, 1, -1],
  ];

  ctx.strokeStyle = palette.cornerMotif;
  ctx.lineWidth = 1.65;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';

  for (const [cx, cy, sx, sy] of corners) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);

    // 经典方折回纹（自角尖内旋收束）
    ctx.beginPath();
    ctx.moveTo(0, 32);
    ctx.lineTo(14, 32);
    ctx.lineTo(14, 14);
    ctx.lineTo(32, 14);
    ctx.lineTo(32, 0);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(6, 24);
    ctx.lineTo(6, 6);
    ctx.lineTo(24, 6);
    ctx.lineTo(24, 22);
    ctx.lineTo(19, 22);
    ctx.stroke();

    // 细角点睛
    ctx.fillStyle = palette.cornerMotif;
    ctx.fillRect(10, 10, 3, 3);

    ctx.restore();
  }

  ctx.restore();
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  payload: ShareCardPayload,
  palette: PaperPalette,
  rankName: string,
  dateKey: string
): void {
  const leftX = 72;
  const topY = 74;

  // 左上朱砂小方印「墨」
  drawMiniSeal(ctx, leftX, topY, 44, '墨', palette);

  // 品牌名与雅笺类型
  ctx.save();
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  ctx.fillStyle = palette.inkPrimary;
  ctx.font = `700 22px ${FONT_SONG}`;
  ctx.fillText('墨韵填词 · 雅笺', leftX + 56, topY + 2);

  ctx.fillStyle = palette.inkMuted;
  ctx.font = `500 14.5px ${FONT_SANS}`;
  ctx.fillText(KIND_META[payload.kind].kicker, leftX + 57, topY + 29);

  // 右上日期与文阶小印
  const rightX = CARD_W - 72;
  ctx.textAlign = 'right';
  ctx.fillStyle = palette.inkSecondary;
  ctx.font = `500 16px ${FONT_SONG}`;
  ctx.fillText(formatChineseDate(dateKey), rightX, topY + 3);

  // 文阶雅印签（精致圆角宣纸框 + 朱砂点）
  const rankBadgeText = `文阶 · ${rankName}`;
  ctx.font = `600 14.5px ${FONT_KAI}`;
  const badgeTextW = ctx.measureText(rankBadgeText).width;
  const badgeW = badgeTextW + 24;
  const badgeH = 24;
  const badgeX = rightX - badgeW;
  const badgeY = topY + 26;

  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 4);
  ctx.fillStyle = palette.chipBg;
  ctx.fill();
  ctx.strokeStyle = palette.gold;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = palette.gold;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rankBadgeText, badgeX + badgeW / 2, badgeY + badgeH / 2 + 0.5);

  // 顶栏细丝横线
  const lineY = 144;
  ctx.strokeStyle = palette.frameInner;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(72, lineY);
  ctx.lineTo(CARD_W - 72, lineY);
  ctx.stroke();

  ctx.restore();
}

function drawMiniSeal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  char: string,
  palette: PaperPalette
): void {
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x, y + size);
  grad.addColorStop(0, palette.sealRed);
  grad.addColorStop(1, palette.sealRedDeep);

  drawRoundedRect(ctx, x, y, size, size, 5);
  ctx.fillStyle = grad;
  ctx.fill();

  drawRoundedRect(ctx, x + 3.5, y + 3.5, size - 7, size - 7, 3);
  ctx.strokeStyle = palette.sealText;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.fillStyle = palette.sealText;
  ctx.font = `700 ${Math.round(size * 0.58)}px ${FONT_KAI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char, x + size / 2, y + size / 2 + 1.5);
  ctx.restore();
}

function drawHeadlineRibbon(
  ctx: CanvasRenderingContext2D,
  payload: ShareCardPayload,
  palette: PaperPalette,
  topY: number
): number {
  const cleanHeadline = payload.headline.trim();
  const cleanQuote = payload.quoteText.trim();
  const displayHeadline =
    cleanHeadline && cleanHeadline !== cleanQuote
      ? cleanHeadline
      : KIND_META[payload.kind].ribbonFallback;

  ctx.save();
  ctx.font = `600 20px ${FONT_SONG}`;
  const label = `〔 ${displayHeadline} 〕`;
  const textW = Math.min(ctx.measureText(label).width, 460);
  const centerX = CARD_W / 2;
  const midY = topY + 14;

  // 两侧渐隐细线
  const lineSpan = Math.max(24, (CARD_W - 160 - textW) * 0.5);
  const leftStart = centerX - textW * 0.5 - 14 - lineSpan;
  const leftEnd = centerX - textW * 0.5 - 14;
  const rightStart = centerX + textW * 0.5 + 14;
  const rightEnd = rightStart + lineSpan;

  const gradL = ctx.createLinearGradient(leftStart, midY, leftEnd, midY);
  gradL.addColorStop(0, 'rgba(0,0,0,0)');
  gradL.addColorStop(1, palette.frameOuter);
  ctx.strokeStyle = gradL;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(leftStart, midY);
  ctx.lineTo(leftEnd, midY);
  ctx.stroke();

  const gradR = ctx.createLinearGradient(rightStart, midY, rightEnd, midY);
  gradR.addColorStop(0, palette.frameOuter);
  gradR.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.strokeStyle = gradR;
  ctx.beginPath();
  ctx.moveTo(rightStart, midY);
  ctx.lineTo(rightEnd, midY);
  ctx.stroke();

  ctx.fillStyle = palette.gold;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, centerX, midY, 470);
  ctx.restore();

  return topY + 30;
}

function drawHeroQuote(
  ctx: CanvasRenderingContext2D,
  rawQuote: string,
  palette: PaperPalette,
  startY: number
): number {
  const quote = rawQuote.trim() || '墨韵生香';
  const chars = Array.from(quote);

  // 短句 / 成语 / 五言七言（<= 8 字）：装裱大楷米字格横批
  if (chars.length <= 8) {
    const rows = splitShortQuoteRows(chars);
    const maxCols = Math.max(...rows.map((r) => r.length));

    let cellSize = 112;
    let gap = 16;
    if (maxCols <= 3) {
      cellSize = 122;
      gap = 18;
    } else if (maxCols === 4) {
      cellSize = rows.length > 1 ? 98 : 112;
      gap = rows.length > 1 ? 14 : 16;
    } else if (maxCols === 5) {
      cellSize = 94;
      gap = 12;
    } else if (maxCols === 6) {
      cellSize = 82;
      gap = 10;
    } else {
      cellSize = 73;
      gap = 8;
    }

    const rowGap = 14;
    const fontSize = Math.round(cellSize * 0.65);

    let y = startY;
    for (const rowChars of rows) {
      const totalW = rowChars.length * cellSize + (rowChars.length - 1) * gap;
      let x = (CARD_W - totalW) / 2;

      for (const ch of rowChars) {
        drawMiZiGeCell(ctx, x, y, cellSize, ch, fontSize, palette);
        x += cellSize + gap;
      }
      y += cellSize + rowGap;
    }

    return y - rowGap;
  }

  // 较长诗句 / 名言（> 8 字）：装裱雅框大楷居中分行排布
  const maxTextWidth = 532;
  const fontSize = chars.length <= 16 ? 44 : chars.length <= 24 ? 38 : 32;
  ctx.save();
  ctx.font = `700 ${fontSize}px ${FONT_KAI}`;
  const lines = splitLongQuoteLines(ctx, quote, maxTextWidth, 3);
  const lineHeight = Math.round(fontSize * 1.48);
  const padY = 24;
  const boxH = lines.length * lineHeight + padY * 2 - (lineHeight - fontSize) * 0.35;
  const boxX = 78;
  const boxW = CARD_W - 156;

  // 淡宣卡片底纹与四角括弧饰线
  drawRoundedRect(ctx, boxX, startY, boxW, boxH, 8);
  ctx.fillStyle = palette.innerWash;
  ctx.fill();
  ctx.strokeStyle = palette.cellBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  drawCornerBrackets(ctx, boxX + 8, startY + 8, boxW - 16, boxH - 16, 14, palette.gold);

  ctx.fillStyle = palette.inkPrimary;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const firstCenterY = startY + boxH / 2 - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, CARD_W / 2, firstCenterY + idx * lineHeight + 1, maxTextWidth);
  });

  ctx.restore();
  return startY + boxH;
}

function splitShortQuoteRows(chars: readonly string[]): string[][] {
  if (chars.length <= 7) {
    return [Array.from(chars)];
  }
  // 8 字：若含标点优先按标点分两行，否则均衡分为 4 + 4 两行，长辈阅读最清晰
  const punctIdx = chars.findIndex((c) => SPLIT_PUNCT.test(c));
  if (punctIdx >= 2 && punctIdx <= 5) {
    const first = chars.slice(0, punctIdx);
    const second = chars.slice(punctIdx + 1).filter((c) => !SPLIT_PUNCT.test(c));
    if (first.length > 0 && second.length > 0) {
      return [first, second];
    }
  }
  return [chars.slice(0, 4), chars.slice(4)];
}

function splitLongQuoteLines(
  ctx: CanvasRenderingContext2D,
  quote: string,
  maxWidth: number,
  maxLines: number
): string[] {
  // 先按自然标点断句（例如上下句诗词「举头望明月，低头思故乡」）
  const clauses: string[] = [];
  let buf = '';
  for (const ch of quote) {
    if (ch === '\n') {
      if (buf.trim()) clauses.push(buf.trim());
      buf = '';
      continue;
    }
    buf += ch;
    if (/[，。；！？]/.test(ch)) {
      clauses.push(buf.trim());
      buf = '';
    }
  }
  if (buf.trim()) clauses.push(buf.trim());

  const lines: string[] = [];
  if (clauses.length >= 2 && clauses.length <= maxLines) {
    const allFit = clauses.every((c) => ctx.measureText(c).width <= maxWidth);
    if (allFit) {
      return clauses;
    }
  }

  for (const clause of clauses) {
    const wrapped = wrapChineseLines(ctx, clause, maxWidth);
    lines.push(...wrapped);
  }

  return clampLines(ctx, lines, maxLines, maxWidth);
}

function drawMiZiGeCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  char: string,
  fontSize: number,
  palette: PaperPalette
): void {
  ctx.save();

  // 柔和宣纸浮雕阴影
  ctx.shadowColor = palette.cardShadow;
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 3;

  drawRoundedRect(ctx, x, y, size, size, 8);
  ctx.fillStyle = palette.cellFill;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = palette.cellBorder;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 米字格虚影（中轴十字 + 淡斜线）
  const pad = Math.max(6, Math.round(size * 0.08));
  const midX = x + size / 2;
  const midY = y + size / 2;

  ctx.strokeStyle = palette.gridDiag;
  ctx.lineWidth = 0.9;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x + pad, y + pad);
  ctx.lineTo(x + size - pad, y + size - pad);
  ctx.moveTo(x + size - pad, y + pad);
  ctx.lineTo(x + pad, y + size - pad);
  ctx.stroke();

  ctx.strokeStyle = palette.gridLine;
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(midX, y + pad);
  ctx.lineTo(midX, y + size - pad);
  ctx.moveTo(x + pad, midY);
  ctx.lineTo(x + size - pad, midY);
  ctx.stroke();
  ctx.setLineDash([]);

  // 大楷墨字
  ctx.fillStyle = palette.inkPrimary;
  ctx.font = `700 ${fontSize}px ${FONT_KAI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char, midX, midY + 2);

  ctx.restore();
}

function drawCornerBrackets(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  len: number,
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  // 左上
  ctx.moveTo(x, y + len);
  ctx.lineTo(x, y);
  ctx.lineTo(x + len, y);
  // 右上
  ctx.moveTo(x + w - len, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + len);
  // 右下
  ctx.moveTo(x + w, y + h - len);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w - len, y + h);
  // 左下
  ctx.moveTo(x + len, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + h - len);
  ctx.stroke();
  ctx.restore();
}

function drawSoftDivider(ctx: CanvasRenderingContext2D, palette: PaperPalette, y: number): void {
  const cx = CARD_W / 2;
  ctx.save();

  const gradL = ctx.createLinearGradient(88, y, cx - 18, y);
  gradL.addColorStop(0, 'rgba(0,0,0,0)');
  gradL.addColorStop(1, palette.frameOuter);
  ctx.strokeStyle = gradL;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(88, y);
  ctx.lineTo(cx - 18, y);
  ctx.stroke();

  const gradR = ctx.createLinearGradient(cx + 18, y, CARD_W - 88, y);
  gradR.addColorStop(0, palette.frameOuter);
  gradR.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.strokeStyle = gradR;
  ctx.beginPath();
  ctx.moveTo(cx + 18, y);
  ctx.lineTo(CARD_W - 88, y);
  ctx.stroke();

  // 居中菱形雅点
  ctx.translate(cx, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = palette.sealRed;
  ctx.globalAlpha = 0.72;
  ctx.fillRect(-3.5, -3.5, 7, 7);

  ctx.restore();
}

function drawMiddleContent(
  ctx: CanvasRenderingContext2D,
  payload: ShareCardPayload,
  extraWords: readonly string[],
  palette: PaperPalette,
  topY: number,
  bottomY: number
): void {
  const totalAvailH = Math.max(180, bottomY - topY);
  const hasExtras = extraWords.length > 0;
  const contentX = 76;
  const contentW = CARD_W - 152;

  // 若有过关收录词条，预先测算词签区高度，确保释义区与词签区严丝合缝不重叠
  let chipsLayout: ChipRowsLayout | null = null;
  let extrasReserveH = 0;

  if (hasExtras) {
    const maxChipRows = totalAvailH < 360 ? 2 : 3;
    chipsLayout = layoutWordChips(ctx, extraWords, contentW, maxChipRows);
    extrasReserveH = 38 + chipsLayout.totalHeight + 18;
  }

  const meaningMaxH = Math.max(150, totalAvailH - extrasReserveH);
  const cleanMeaning = payload.meaning.trim() || '展卷品读，细味词章雅韵。';
  const cleanOrigin = cleanOriginText(payload.origin);

  // 自适应释义字号（默认 25px，过长时柔顺微调至 22px / 20px）
  const meaningPlan = planMeaningBlock(ctx, cleanMeaning, cleanOrigin, contentW - 56, meaningMaxH);

  const combinedH = meaningPlan.boxHeight + (hasExtras ? 22 + extrasReserveH - 18 : 0);
  const startY = topY + Math.max(0, Math.floor((totalAvailH - combinedH) * 0.42));

  // 绘制赏析卡片
  drawMeaningCard(ctx, contentX, startY, contentW, meaningPlan, cleanOrigin, palette);

  // 绘制本关收录佳词宣纸字签
  if (hasExtras && chipsLayout) {
    const chipsTopY = startY + meaningPlan.boxHeight + 24;
    drawExtraWordsSection(ctx, contentX, chipsTopY, contentW, extraWords.length, chipsLayout, palette);
  }
}

interface MeaningBlockPlan {
  fontSize: number;
  lineHeight: number;
  lines: string[];
  boxHeight: number;
  hasOrigin: boolean;
}

function planMeaningBlock(
  ctx: CanvasRenderingContext2D,
  meaning: string,
  origin: string,
  textWidth: number,
  maxBoxHeight: number
): MeaningBlockPlan {
  const hasOrigin = origin.length > 0;
  const headerAndPad = 68 + (hasOrigin ? 44 : 18);
  const candidates = [25, 23, 21, 19];

  for (const fontSize of candidates) {
    ctx.font = `400 ${fontSize}px ${FONT_SONG}`;
    const lineHeight = Math.round(fontSize * 1.66);
    const lines = wrapChineseLines(ctx, meaning, textWidth);
    const neededH = headerAndPad + lines.length * lineHeight;
    if (neededH <= maxBoxHeight) {
      return {
        fontSize,
        lineHeight,
        lines,
        boxHeight: Math.max(138, neededH),
        hasOrigin,
      };
    }
  }

  // 极端长释义兜底截断，严守装裱框安全边界
  const fontSize = 19;
  ctx.font = `400 ${fontSize}px ${FONT_SONG}`;
  const lineHeight = Math.round(fontSize * 1.6);
  const maxLines = Math.max(2, Math.floor((maxBoxHeight - headerAndPad) / lineHeight));
  const rawLines = wrapChineseLines(ctx, meaning, textWidth);
  const lines = clampLines(ctx, rawLines, maxLines, textWidth);
  return {
    fontSize,
    lineHeight,
    lines,
    boxHeight: Math.min(maxBoxHeight, Math.max(132, headerAndPad + lines.length * lineHeight)),
    hasOrigin,
  };
}

function drawMeaningCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  plan: MeaningBlockPlan,
  origin: string,
  palette: PaperPalette
): void {
  ctx.save();

  drawRoundedRect(ctx, x, y, w, plan.boxHeight, 10);
  ctx.fillStyle = palette.innerWash;
  ctx.fill();
  ctx.strokeStyle = palette.frameInner;
  ctx.lineWidth = 1;
  ctx.stroke();

  // 左侧竖向雅金细饰条
  drawRoundedRect(ctx, x + 16, y + 22, 3.5, 18, 2);
  ctx.fillStyle = palette.sealRed;
  ctx.globalAlpha = 0.78;
  ctx.fill();
  ctx.globalAlpha = 1;

  // 区块小题
  ctx.fillStyle = palette.inkMuted;
  ctx.font = `600 15.5px ${FONT_SONG}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('释义赏析', x + 28, y + 31);

  // 释义正文
  ctx.fillStyle = palette.inkPrimary;
  ctx.font = `400 ${plan.fontSize}px ${FONT_SONG}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const textX = x + 28;
  let cursorY = y + 54;
  for (const line of plan.lines) {
    ctx.fillText(line, textX, cursorY);
    cursorY += plan.lineHeight;
  }

  // 右对齐楷体出处落款
  if (plan.hasOrigin) {
    ctx.fillStyle = palette.inkSecondary;
    ctx.font = `600 20px ${FONT_KAI}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`—— ${origin}`, x + w - 28, y + plan.boxHeight - 18, w - 56);
  }

  ctx.restore();
}

interface ChipItem {
  text: string;
  width: number;
  isOverflowTag?: boolean;
}

interface ChipRowsLayout {
  rows: ChipItem[][];
  chipHeight: number;
  rowGap: number;
  colGap: number;
  totalHeight: number;
}

function layoutWordChips(
  ctx: CanvasRenderingContext2D,
  words: readonly string[],
  maxWidth: number,
  maxRows: number
): ChipRowsLayout {
  const chipHeight = 36;
  const colGap = 10;
  const rowGap = 10;
  const padX = 16;

  ctx.save();
  ctx.font = `600 18.5px ${FONT_KAI}`;

  const rows: ChipItem[][] = [[]];
  let rowWidth = 0;
  let placedCount = 0;

  for (let i = 0; i < words.length; i++) {
    const text = words[i];
    const measured = Math.min(ctx.measureText(text).width, maxWidth - 36);
    const chipW = Math.ceil(measured + padX * 2 + 8);
    const currentRow = rows[rows.length - 1];
    const needed = currentRow.length === 0 ? chipW : rowWidth + colGap + chipW;

    if (needed <= maxWidth) {
      currentRow.push({ text, width: chipW });
      rowWidth = needed;
      placedCount++;
    } else if (rows.length < maxRows) {
      rows.push([{ text, width: chipW }]);
      rowWidth = chipW;
      placedCount++;
    } else {
      // 超出行数时在末行末尾追加「等共 N 词」收束签
      const remaining = words.length - placedCount;
      const moreText = `等共 ${words.length} 词`;
      const moreW = Math.ceil(ctx.measureText(moreText).width + padX * 2);
      while (currentRow.length > 0) {
        const curW =
          currentRow.reduce((sum, item) => sum + item.width, 0) +
          (currentRow.length - 1) * colGap;
        if (curW + colGap + moreW <= maxWidth) {
          currentRow.push({ text: moreText, width: moreW, isOverflowTag: true });
          break;
        }
        currentRow.pop();
        if (currentRow.length === 0 && remaining > 0) {
          currentRow.push({ text: moreText, width: moreW, isOverflowTag: true });
          break;
        }
      }
      break;
    }
  }

  ctx.restore();

  const nonEmptyRows = rows.filter((r) => r.length > 0);
  const totalHeight =
    nonEmptyRows.length * chipHeight + Math.max(0, nonEmptyRows.length - 1) * rowGap;

  return {
    rows: nonEmptyRows,
    chipHeight,
    rowGap,
    colGap,
    totalHeight,
  };
}

function drawExtraWordsSection(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  totalCount: number,
  layout: ChipRowsLayout,
  palette: PaperPalette
): void {
  ctx.save();

  // 小节标题
  const titleText = `本关收录佳词 · 共 ${totalCount} 条`;
  ctx.font = `600 15.5px ${FONT_SONG}`;
  const titleW = ctx.measureText(titleText).width;
  const cx = x + w / 2;
  const headY = y + 10;

  ctx.strokeStyle = palette.frameInner;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 8, headY);
  ctx.lineTo(cx - titleW / 2 - 14, headY);
  ctx.moveTo(cx + titleW / 2 + 14, headY);
  ctx.lineTo(x + w - 8, headY);
  ctx.stroke();

  ctx.fillStyle = palette.inkMuted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(titleText, cx, headY);

  // 宣纸字签行
  let rowY = y + 32;
  ctx.font = `600 18.5px ${FONT_KAI}`;
  ctx.textBaseline = 'middle';

  for (const row of layout.rows) {
    const rowW =
      row.reduce((sum, item) => sum + item.width, 0) + (row.length - 1) * layout.colGap;
    let chipX = x + (w - rowW) / 2;

    for (const item of row) {
      drawRoundedRect(ctx, chipX, rowY, item.width, layout.chipHeight, 6);
      ctx.fillStyle = item.isOverflowTag ? palette.goldSoft : palette.chipBg;
      ctx.fill();
      ctx.strokeStyle = item.isOverflowTag ? palette.gold : palette.chipBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      if (!item.isOverflowTag) {
        // 左侧朱砂小圆点装饰
        ctx.fillStyle = palette.sealRed;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(chipX + 12, rowY + layout.chipHeight / 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.fillStyle = palette.inkPrimary;
        ctx.textAlign = 'center';
        ctx.fillText(
          item.text,
          chipX + item.width / 2 + 4,
          rowY + layout.chipHeight / 2 + 1,
          item.width - 24
        );
      } else {
        ctx.fillStyle = palette.gold;
        ctx.textAlign = 'center';
        ctx.fillText(
          item.text,
          chipX + item.width / 2,
          rowY + layout.chipHeight / 2 + 1,
          item.width - 16
        );
      }

      chipX += item.width + layout.colGap;
    }

    rowY += layout.chipHeight + layout.rowGap;
  }

  ctx.restore();
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  payload: ShareCardPayload,
  palette: PaperPalette,
  topY: number,
  rand: () => number
): void {
  ctx.save();

  // 落款分隔细线
  ctx.strokeStyle = palette.frameInner;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(72, topY);
  ctx.lineTo(CARD_W - 72, topY);
  ctx.stroke();

  const leftX = 76;
  const maxLeftW = 418;
  const cleanSub = payload.subtitle?.trim() ?? '';

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  if (cleanSub) {
    ctx.font = `500 19px ${FONT_SONG}`;
    const subLines = clampLines(ctx, wrapChineseLines(ctx, cleanSub, maxLeftW), 2, maxLeftW);

    let subY = topY + 24;
    ctx.fillStyle = palette.inkPrimary;
    for (const line of subLines) {
      ctx.fillText(line, leftX, subY, maxLeftW);
      subY += 29;
    }

    // 标语与落款
    ctx.fillStyle = palette.inkSecondary;
    ctx.font = `600 22px ${FONT_KAI}`;
    ctx.fillText('展卷寻字 · 墨韵生香', leftX, Math.max(subY + 12, topY + 86));

    ctx.fillStyle = palette.inkMuted;
    ctx.font = `400 14.5px ${FONT_SANS}`;
    ctx.fillText('《墨韵填词》 · 中文交叉填词雅戏', leftX, Math.max(subY + 46, topY + 119));
  } else {
    ctx.fillStyle = palette.inkPrimary;
    ctx.font = `600 25px ${FONT_KAI}`;
    ctx.fillText('展卷寻字 · 墨韵生香', leftX, topY + 38);

    ctx.fillStyle = palette.inkSecondary;
    ctx.font = `400 17px ${FONT_SONG}`;
    ctx.fillText('一字一格见文心，纸墨流芳长相伴', leftX, topY + 78);

    ctx.fillStyle = palette.inkMuted;
    ctx.font = `400 14.5px ${FONT_SANS}`;
    ctx.fillText('《墨韵填词》 · 宣纸藏笺', leftX, topY + 112);
  }

  // 右侧朱砂三品大印（妙 / 精 / 雅 或 藏 / 卷 / 吉）
  const sealChar = payload.rating
    ? RATING_META[payload.rating].seal
    : KIND_META[payload.kind].defaultSeal;
  const sealCaption = payload.rating
    ? RATING_META[payload.rating].label
    : KIND_META[payload.kind].sealLabel;

  // 印章左侧极轻竖排品级小楷（如「妙」「品」）
  const sealCenterX = CARD_W - 122;
  const sealCenterY = topY + 82;
  const captionX = sealCenterX - 66;

  ctx.fillStyle = palette.sealRed;
  ctx.globalAlpha = 0.78;
  ctx.font = `600 16px ${FONT_KAI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const capChars = Array.from(sealCaption);
  const capStartY = sealCenterY - ((capChars.length - 1) * 20) / 2;
  capChars.forEach((ch, idx) => {
    ctx.fillText(ch, captionX, capStartY + idx * 20);
  });
  ctx.globalAlpha = 1;

  drawCarvedSeal(ctx, sealCenterX, sealCenterY, 96, sealChar, palette, rand);

  ctx.restore();
}

function drawCarvedSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  char: string,
  palette: PaperPalette,
  rand: () => number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.045); // 微斜落印，更有手工钤印之韵

  const half = size / 2;
  const grad = ctx.createLinearGradient(0, -half, 0, half);
  grad.addColorStop(0, palette.sealRed);
  grad.addColorStop(1, palette.sealRedDeep);

  // 外印泥体
  ctx.shadowColor = palette.cardShadow;
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  drawRoundedRect(ctx, -half, -half, size, size, 8);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // 双层阳刻内边栏
  drawRoundedRect(ctx, -half + 6.5, -half + 6.5, size - 13, size - 13, 4);
  ctx.strokeStyle = palette.sealText;
  ctx.globalAlpha = 0.76;
  ctx.lineWidth = 2;
  ctx.stroke();

  drawRoundedRect(ctx, -half + 10.5, -half + 10.5, size - 21, size - 21, 2.5);
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // 居中大楷印文
  ctx.globalAlpha = 0.96;
  ctx.fillStyle = palette.sealText;
  ctx.font = `700 ${Math.round(size * 0.56)}px ${FONT_KAI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char, 0, 2.5);

  // 极轻微寿山石印泥飞白肌理（保持字迹清晰）
  ctx.fillStyle = palette.bgMid;
  for (let i = 0; i < 34; i++) {
    const px = (rand() - 0.5) * (size - 10);
    const py = (rand() - 0.5) * (size - 10);
    const r = 0.6 + rand() * 1.35;
    ctx.globalAlpha = 0.14 + rand() * 0.18;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/* ============================================================================
   纯文本雅致战报与通用辅助函数
   ============================================================================ */

function buildPlainTextReport(payload: ShareCardPayload, save: SaveData): string {
  const kindMeta = KIND_META[payload.kind];
  const rank = getRankInfo(getTotalClearedCount(save));
  const dateText = formatChineseDate(payload.dateKey || getTodayDateKey());
  const cleanHeadline = payload.headline.trim();
  const cleanQuote = payload.quoteText.trim();
  const cleanMeaning = payload.meaning.trim();
  const cleanOrigin = cleanOriginText(payload.origin);
  const extraWords = normalizeExtraWords(payload.extraWords);

  const lines: string[] = [];
  const titleBanner =
    payload.kind === 'level' ? '【墨韵填词 · 雅笺】' : `【墨韵填词 · ${kindMeta.kicker}】`;
  lines.push(titleBanner);

  const metaParts: string[] = [];
  if (cleanHeadline && cleanHeadline !== cleanQuote) {
    metaParts.push(cleanHeadline);
  }
  if (payload.rating) {
    metaParts.push(RATING_META[payload.rating].label);
  }
  if (metaParts.length > 0) {
    lines.push(metaParts.join('｜'));
  }

  lines.push('────────────────');
  if (cleanQuote) {
    lines.push(`「${cleanQuote}」`);
  }
  if (cleanMeaning) {
    lines.push(cleanMeaning);
  }
  if (cleanOrigin) {
    lines.push(`—— ${cleanOrigin}`);
  }

  const tailLines: string[] = [];
  if (extraWords.length > 0) {
    tailLines.push(`本关收录：${extraWords.join(' · ')}`);
  }
  if (payload.subtitle && payload.subtitle.trim()) {
    tailLines.push(`战绩：${payload.subtitle.trim()}`);
  }
  tailLines.push(`文阶：${rank.current.name}｜${dateText}`);
  tailLines.push('展卷寻字，墨韵生香。');

  lines.push('');
  lines.push(...tailLines);

  return lines.join('\n');
}

function renderSwatchButtonsHtml(): string {
  const autoSwatch = `
    <button
      type="button"
      class="sc-swatch-btn is-auto is-active"
      role="radio"
      aria-checked="true"
      data-sc-paper="auto"
      data-tip="跟随当前游戏所选雅境主题自动配色"
    >
      <span class="sc-swatch-dot is-auto-dot" aria-hidden="true"></span>
      <span class="sc-swatch-label">随雅境</span>
    </button>
  `;

  const themeSwatches = PAPER_SWATCH_ORDER.map((id) => {
    const def = getThemeDef(id);
    const palette = PAPER_PALETTES[id];
    const [paperColor, , sealColor, accentColor] = def.previewColors;
    const themeDef = THEMES.find((t) => t.id === id);
    const tipText = themeDef ? `${themeDef.name}：${themeDef.subtitle}` : palette.name;
    return `
      <button
        type="button"
        class="sc-swatch-btn"
        role="radio"
        aria-checked="false"
        data-sc-paper="${id}"
        data-tip="${escapeAttr(tipText)}"
      >
        <span
          class="sc-swatch-dot"
          style="background:${paperColor};border-color:${accentColor}"
          aria-hidden="true"
        >
          <span class="sc-swatch-core" style="background:${sealColor}"></span>
        </span>
        <span class="sc-swatch-label">${palette.shortName}</span>
      </button>
    `;
  }).join('');

  return autoSwatch + themeSwatches;
}

function wrapChineseLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const result: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;

    let current = '';
    for (const ch of trimmed) {
      const candidate = current + ch;
      if (ctx.measureText(candidate).width <= maxWidth || current.length === 0) {
        current = candidate;
      } else if (NO_LINE_START_PUNCT.has(ch) && ctx.measureText(candidate).width <= maxWidth + 14) {
        // 中文避头点：标点尽量留在行尾不落新行首
        result.push(candidate);
        current = '';
      } else {
        result.push(current);
        current = ch;
      }
    }
    if (current) {
      result.push(current);
    }
  }

  return result.length > 0 ? result : [''];
}

function clampLines(
  ctx: CanvasRenderingContext2D,
  lines: readonly string[],
  maxLines: number,
  maxWidth: number
): string[] {
  if (lines.length <= maxLines) {
    return Array.from(lines);
  }
  const clipped = lines.slice(0, maxLines);
  let last = clipped[maxLines - 1];
  const ellipsis = '……';
  while (last.length > 1 && ctx.measureText(last + ellipsis).width > maxWidth) {
    last = last.slice(0, -1);
  }
  clipped[maxLines - 1] = last.replace(/[，、；：]$/, '') + ellipsis;
  return clipped;
}

function normalizeExtraWords(words?: readonly string[]): string[] {
  if (!words || words.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of words) {
    const t = w.trim();
    if (!t || seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

function cleanOriginText(origin?: string): string {
  if (!origin) return '';
  return origin.trim().replace(/^[—\-–\s]+/, '').trim();
}

function formatChineseDate(dateKey: string): string {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dateKey.trim());
  if (!match) return dateKey;
  return `${match[1]}年${Number(match[2])}月${Number(match[3])}日`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

function createPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function supportsWebShareFiles(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  if (typeof File === 'undefined') return false;
  try {
    const probe = new File([''], 'moyun-card.png', { type: 'image/png' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(null);
      return;
    }
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 回退到传统选区复制
    }
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    ta.remove();
    return copied;
  } catch {
    return false;
  }
}

function escapeAttr(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/* ============================================================================
   幂等作用域样式注入（兼容桌面宽屏与窄屏手机，自动适配四套雅境主题）
   ============================================================================ */

function ensureScopedStyles(): void {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
.sc-modal-backdrop {
  z-index: 75;
}

.sc-modal-card {
  max-width: 840px;
  max-height: min(92dvh, 840px);
}

.sc-modal-body {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(276px, 0.95fr);
  gap: 20px;
  padding: 18px 22px 22px;
  align-items: start;
  overflow-y: auto;
}

.sc-stage-pane {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.sc-canvas-frame {
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--paper-border);
  background: var(--paper-recess);
  box-shadow: inset 0 2px 10px rgba(24, 16, 8, 0.08);
}

.sc-preview-canvas {
  display: block;
  width: auto;
  max-width: 100%;
  max-height: min(64dvh, 560px);
  aspect-ratio: 720 / 1120;
  height: auto;
  border-radius: 6px;
  box-shadow: 0 12px 28px rgba(24, 16, 8, 0.22), 0 2px 6px rgba(24, 16, 8, 0.12);
}

.sc-canvas-caption {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--ink-muted);
  letter-spacing: 0.03em;
}

.sc-caption-icon {
  display: inline-flex;
  color: var(--gold);
  font-size: 14px;
}

.sc-control-pane {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.sc-panel-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 14px;
  border-radius: 10px;
  border: 1px solid var(--paper-border);
  background: var(--paper-card);
  box-shadow: var(--shadow-sm);
}

.sc-block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.sc-block-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-serif);
  font-size: 15.5px;
  font-weight: 700;
  color: var(--ink-primary);
}

.sc-block-icon {
  display: inline-flex;
  color: var(--seal-red);
  font-size: 16px;
}

.sc-paper-active-name,
.sc-block-hint {
  font-size: 12.5px;
  color: var(--ink-muted);
}

.sc-swatch-row {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 7px;
}

.sc-swatch-btn {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 4px;
  border-radius: 8px;
  border: 1px solid var(--paper-border);
  background: var(--paper-surface);
  color: var(--ink-secondary);
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease, transform 0.12s ease, box-shadow 0.15s ease;
}

.sc-swatch-btn:hover {
  border-color: var(--seal-red);
  color: var(--ink-primary);
  transform: translateY(-1px);
}

.sc-swatch-btn.is-active {
  border-color: var(--seal-red);
  background: var(--seal-red-soft);
  color: var(--seal-red);
  box-shadow: 0 0 0 1px var(--seal-red-ring);
}

.sc-swatch-dot {
  width: 24px;
  height: 24px;
  border-radius: 999px;
  border: 2px solid var(--paper-border-strong);
  display: grid;
  place-items: center;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.08);
  flex-shrink: 0;
}

.sc-swatch-dot.is-auto-dot {
  background: conic-gradient(
    from 20deg,
    #f3ebd9 0deg 95deg,
    #e5efea 95deg 185deg,
    #efe0c2 185deg 275deg,
    #241d17 275deg 360deg
  );
  border-color: var(--gold);
}

.sc-swatch-core {
  width: 8px;
  height: 8px;
  border-radius: 999px;
}

.sc-swatch-label {
  font-family: var(--font-serif);
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1.1;
  white-space: nowrap;
}

.sc-report-preview {
  margin: 0;
  padding: 10px 12px;
  max-height: 168px;
  overflow-y: auto;
  border-radius: 7px;
  border: 1px dashed var(--paper-border-strong);
  background: var(--paper-surface);
  color: var(--ink-secondary);
  font-family: var(--font-serif);
  font-size: 13.5px;
  line-height: 1.62;
  white-space: pre-wrap;
  word-break: break-word;
  user-select: text;
  -webkit-user-select: text;
}

.sc-actions-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sc-action-btn {
  width: 100%;
  min-height: 46px;
  padding: 11px 16px;
  font-size: 15.5px;
}

.sc-btn-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.1em;
  line-height: 1;
  flex-shrink: 0;
}

.sc-share-native-btn {
  min-height: 42px;
  font-size: 14.5px;
}

.sc-elder-note {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: var(--ink-muted);
  text-align: center;
}

@media (max-width: 740px) {
  .sc-modal-card {
    max-width: 520px;
    max-height: 94dvh;
  }

  .sc-modal-body {
    grid-template-columns: 1fr;
    gap: 14px;
    padding: 14px 14px 18px;
  }

  .sc-canvas-frame {
    padding: 10px;
  }

  .sc-preview-canvas {
    max-height: min(44dvh, 390px);
  }

  .sc-report-preview {
    max-height: 120px;
    font-size: 13px;
  }

  .sc-swatch-row {
    gap: 5px;
  }

  .sc-swatch-btn {
    padding: 7px 2px;
  }
}
`;

  document.head.appendChild(style);
}
