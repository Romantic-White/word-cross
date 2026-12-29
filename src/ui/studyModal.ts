import type { ClueMode, FontSizeMode, JudgeMode, SaveData, ThemeId } from '../types.ts';
import { isThemeFreeUnlocked, THEMES, type ThemeDef } from '../data/themes.ts';
import { getStudyItem, STUDY_ITEMS, type StudyItemDef } from '../data/studyItems.ts';
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENTS,
  evaluateAchievement,
  getAchievementDef,
  getNewlyUnlockableAchievements,
  getUnclaimedAchievementCount,
  type AchievementCategory,
  type AchievementEvaluation,
} from '../data/achievements.ts';
import { convertCoinsToHints, getRankInfo, getTotalClearedCount } from '../sim/progression.ts';
import {
  persistSaveData,
  toggleEquipStudyItem,
  unlockStudyItemInSave,
} from '../storage/save.ts';
import { ICONS, STUDY_ITEM_SVGS } from './icons.ts';
import {
  bindStudySceneInteractions,
  renderInteractiveStudyScene,
  type StudySceneInteractInfo,
} from './studyScene.ts';

export type StudyTab = 'studio' | 'artifacts' | 'seals';

export interface StudyModalCallbacks {
  onApplyTheme: (theme: ThemeId) => void;
  onFontScaleChange: (mode: FontSizeMode) => void;
  onClueModeChange: (mode: ClueMode) => void;
  onJudgeModeChange?: (mode: JudgeMode) => void;
  onToggleExamDecoys?: (enabled: boolean) => void;
  onToggleAmbient: (enabled: boolean) => void;
  onToggleReducedMotion: (enabled: boolean) => void;
  onSceneInteract?: (info: StudySceneInteractInfo) => void;
  onSaveChanged: () => void;
  onToast: (msg: string) => void;
  onPlaySealSound?: () => void;
  onPlayAchievementSound?: () => void;
}

type SealFilter = 'all' | AchievementCategory;

const DIORAMA_STYLE_ID = 'wc-study-diorama-styles';
const TAB_ORDER: readonly StudyTab[] = ['studio', 'artifacts', 'seals'];

const FONT_OPTIONS: readonly { mode: FontSizeMode; label: string }[] = [
  { mode: 'normal', label: '标准' },
  { mode: 'large', label: '大字' },
  { mode: 'xlarge', label: '特大字' },
];

const CLUE_OPTIONS: readonly { mode: ClueMode; label: string }[] = [
  { mode: 'meaning', label: '读义猜词（默认）' },
  { mode: 'hidden', label: '隐谜自考' },
];

const JUDGE_OPTIONS: readonly { mode: JudgeMode; label: string }[] = [
  { mode: 'immediate', label: '落字即判（温和）' },
  { mode: 'exam', label: '殿试盲考（+50%币）' },
];

const SCHOLAR_EPITHETS: Readonly<Record<number, string>> = {
  0: '初砚斋主',
  1: '竹窗书客',
  2: '青衿墨友',
  3: '清风词客',
  4: '兰亭墨客',
  5: '杏林雅士',
  6: '琼林才俊',
  7: '锦卷名士',
  8: '金榜魁首',
  9: '玉堂清客',
  10: '蓬莱学士',
  11: '墨林宗师',
};

export class StudyModal {
  private backdrop: HTMLDivElement;
  private getSave: () => SaveData;
  private callbacks: StudyModalCallbacks;
  private activeTab: StudyTab = 'studio';
  private sealFilter: SealFilter = 'all';

  constructor(
    root: HTMLElement,
    getSave: () => SaveData,
    callbacks: StudyModalCallbacks
  ) {
    this.getSave = getSave;
    this.callbacks = callbacks;

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.setAttribute('aria-label', '兰亭书斋');
    this.backdrop.innerHTML = `
      <div class="modal-card study-modal-card">
        <header class="modal-header study-modal-header">
          <h2 class="modal-title study-modal-title">
            <span class="modal-seal-mark" aria-hidden="true">斋</span>
            <span>兰亭书斋</span>
          </h2>
          <div class="study-header-right">
            <div class="study-balance-strip" aria-label="书斋余额">
              <span class="study-balance-item is-coins" data-tip="墨韵币 · 通关与印谱领赏所得，可雅兑雅境与文房雅器">
                <span class="study-balance-label">墨韵币</span>
                <strong class="study-balance-num tnum" data-role="study-coins">0</strong>
              </span>
              <span class="study-balance-item is-hints" data-tip="提示锦囊 · 解题时可提示一字或揭示整词">
                <span class="study-balance-label">锦囊</span>
                <strong class="study-balance-num tnum" data-role="study-hints">0</strong>
              </span>
            </div>
            <button
              type="button"
              class="modal-close-btn"
              data-study-action="close"
              data-tip="关闭兰亭书斋"
              aria-label="关闭兰亭书斋"
            >${ICONS.close}</button>
          </div>
        </header>

        <nav class="study-bookmark-bar" role="tablist" aria-label="兰亭书斋分卷">
          <button
            type="button"
            class="study-bookmark-tab is-active"
            role="tab"
            aria-selected="true"
            data-study-tab="studio"
          >
            <span class="study-tab-icon">${ICONS.palette}</span>
            <span class="study-tab-label">雅境与设</span>
          </button>
          <button
            type="button"
            class="study-bookmark-tab"
            role="tab"
            aria-selected="false"
            data-study-tab="artifacts"
          >
            <span class="study-tab-icon">${ICONS.study}</span>
            <span class="study-tab-label">文房雅器</span>
            <span class="study-tab-meta tnum" data-role="tab-artifacts-count">已藏 1/12</span>
          </button>
          <button
            type="button"
            class="study-bookmark-tab"
            role="tab"
            aria-selected="false"
            data-study-tab="seals"
          >
            <span class="study-tab-icon">${ICONS.seal}</span>
            <span class="study-tab-label">墨林印谱</span>
            <span class="study-tab-badge tnum" data-role="tab-seals-badge" hidden>0</span>
          </button>
        </nav>

        <div class="modal-body study-modal-body" data-role="study-body"></div>
      </div>
    `;

    ensureStudyDioramaStyles();
    root.appendChild(this.backdrop);
    this.bindEvents();
    bindStudySceneInteractions(this.backdrop, (info) => {
      this.callbacks.onSceneInteract?.(info);
    });
  }

  open(initialTab?: StudyTab): void {
    if (initialTab && isStudyTab(initialTab)) {
      this.activeTab = initialTab;
    }
    const save = this.getSave();
    if (syncReachedAchievements(save)) {
      persistSaveData(save);
      this.callbacks.onSaveChanged();
    }
    this.render(true);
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
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const tabBtn = target.closest<HTMLButtonElement>('[data-study-tab]');
      if (tabBtn && tabBtn.dataset.studyTab && isStudyTab(tabBtn.dataset.studyTab)) {
        this.setTab(tabBtn.dataset.studyTab, false);
        return;
      }

      const filterBtn = target.closest<HTMLButtonElement>('[data-seal-cat]');
      if (filterBtn && filterBtn.dataset.sealCat && isSealFilter(filterBtn.dataset.sealCat)) {
        if (this.sealFilter !== filterBtn.dataset.sealCat) {
          this.sealFilter = filterBtn.dataset.sealCat;
          this.render(true);
        }
        return;
      }

      const actionEl = target.closest<HTMLElement>('[data-study-action]');
      if (!actionEl || !actionEl.dataset.studyAction) return;
      this.handleAction(actionEl);
    });

    this.backdrop.addEventListener('keydown', (e) => {
      const target = e.target as HTMLElement | null;
      const tabBtn = target?.closest<HTMLButtonElement>('[data-study-tab]');
      if (!tabBtn || !tabBtn.dataset.studyTab || !isStudyTab(tabBtn.dataset.studyTab)) return;

      const idx = TAB_ORDER.indexOf(tabBtn.dataset.studyTab);
      if (idx < 0) return;

      let nextIdx = -1;
      if (e.key === 'ArrowRight') {
        nextIdx = (idx + 1) % TAB_ORDER.length;
      } else if (e.key === 'ArrowLeft') {
        nextIdx = (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
      } else if (e.key === 'Home') {
        nextIdx = 0;
      } else if (e.key === 'End') {
        nextIdx = TAB_ORDER.length - 1;
      }

      if (nextIdx >= 0) {
        e.preventDefault();
        this.setTab(TAB_ORDER[nextIdx], true);
      }
    });
  }

  private setTab(tab: StudyTab, focusTab: boolean): void {
    if (this.activeTab === tab) return;
    this.activeTab = tab;
    this.render(true);
    if (focusTab) {
      const btn = this.backdrop.querySelector<HTMLButtonElement>(`[data-study-tab="${tab}"]`);
      btn?.focus();
    }
  }

  private handleAction(el: HTMLElement): void {
    const action = el.dataset.studyAction;
    if (!action) return;

    switch (action) {
      case 'close':
        this.close();
        break;
      case 'goto-artifacts':
        this.setTab('artifacts', false);
        break;
      case 'apply-theme':
        this.handleApplyTheme(el.dataset.themeId);
        break;
      case 'claim-theme-free':
        this.handleClaimThemeFree(el.dataset.themeId);
        break;
      case 'buy-theme':
        this.handleBuyTheme(el.dataset.themeId);
        break;
      case 'set-font':
        this.handleSetFont(el.dataset.fontMode);
        break;
      case 'set-clue-mode':
        this.handleSetClueMode(el.dataset.clueMode);
        break;
      case 'set-judge-mode':
        this.handleSetJudgeMode(el.dataset.judgeMode);
        break;
      case 'toggle-exam-decoys':
        this.handleToggleExamDecoys();
        break;
      case 'toggle-ambient':
        this.handleToggleAmbient();
        break;
      case 'toggle-reduced-motion':
        this.handleToggleReducedMotion();
        break;
      case 'toggle-equip-item':
        this.handleToggleEquipItem(el.dataset.itemId);
        break;
      case 'claim-item-free':
        this.handleClaimItemFree(el.dataset.itemId);
        break;
      case 'buy-item':
        this.handleBuyItem(el.dataset.itemId);
        break;
      case 'claim-seal':
        this.handleClaimSeal(el.dataset.sealId);
        break;
      case 'claim-all-seals':
        this.handleClaimAllSeals();
        break;
    }
  }

  private handleApplyTheme(rawId: string | undefined): void {
    const theme = findThemeDef(rawId);
    if (!theme) return;
    const save = this.getSave();
    if (!save.unlockedThemes.includes(theme.id)) return;
    if (save.theme === theme.id) return;

    save.theme = theme.id;
    persistSaveData(save);
    this.callbacks.onApplyTheme(theme.id);
    this.callbacks.onSaveChanged();
    this.callbacks.onToast(`已换用「${theme.name}」书案`);
    this.render(false);
  }

  private handleClaimThemeFree(rawId: string | undefined): void {
    const theme = findThemeDef(rawId);
    if (!theme) return;
    const save = this.getSave();
    const totalCleared = getTotalClearedCount(save);
    if (!isThemeFreeUnlocked(theme, totalCleared)) return;

    if (!save.unlockedThemes.includes(theme.id)) {
      save.unlockedThemes.push(theme.id);
    }
    save.theme = theme.id;
    syncReachedAchievements(save);
    persistSaveData(save);
    this.callbacks.onPlaySealSound?.();
    this.callbacks.onApplyTheme(theme.id);
    this.callbacks.onSaveChanged();
    this.callbacks.onToast(`已免费领用并启用「${theme.name}」雅境`);
    this.render(false);
  }

  private handleBuyTheme(rawId: string | undefined): void {
    const theme = findThemeDef(rawId);
    if (!theme) return;
    const save = this.getSave();
    if (save.unlockedThemes.includes(theme.id)) {
      this.handleApplyTheme(theme.id);
      return;
    }
    if (save.coins < theme.costCoins) {
      this.callbacks.onToast(`墨韵币尚差 ${theme.costCoins - save.coins} 枚`);
      return;
    }

    save.coins -= theme.costCoins;
    save.unlockedThemes.push(theme.id);
    save.theme = theme.id;
    syncReachedAchievements(save);
    persistSaveData(save);
    this.callbacks.onPlaySealSound?.();
    this.callbacks.onApplyTheme(theme.id);
    this.callbacks.onSaveChanged();
    this.callbacks.onToast(`雅兑成功，已换用「${theme.name}」雅境`);
    this.render(false);
  }

  private handleSetFont(rawMode: string | undefined): void {
    if (!isFontSizeMode(rawMode)) return;
    const save = this.getSave();
    if (save.fontSize === rawMode) return;

    save.fontSize = rawMode;
    persistSaveData(save);
    this.callbacks.onFontScaleChange(rawMode);
    this.callbacks.onSaveChanged();
    const label = FONT_OPTIONS.find((opt) => opt.mode === rawMode)?.label ?? rawMode;
    this.callbacks.onToast(`护眼字号已切为「${label}」`);
    this.render(false);
  }

  private handleSetClueMode(rawMode: string | undefined): void {
    if (!isClueMode(rawMode)) return;
    const save = this.getSave();
    if (save.clueMode === rawMode) return;

    save.clueMode = rawMode;
    persistSaveData(save);
    this.callbacks.onClueModeChange(rawMode);
    this.callbacks.onSaveChanged();
    this.callbacks.onToast(
      rawMode === 'meaning' ? '已切为「读义猜词」模式' : '已切为「隐谜自考」盲填模式'
    );
    this.render(false);
  }

  private handleSetJudgeMode(rawMode: string | undefined): void {
    if (!isJudgeMode(rawMode)) return;
    const save = this.getSave();
    if (save.judgeMode === rawMode) return;

    save.judgeMode = rawMode;
    persistSaveData(save);
    this.callbacks.onJudgeModeChange?.(rawMode);
    this.callbacks.onSaveChanged();
    this.callbacks.onToast(
      rawMode === 'exam'
        ? '已切为「殿试盲考」，通关墨韵币增益 50%'
        : '已切为「落字即判」温和判法'
    );
    this.render(false);
  }

  private handleToggleExamDecoys(): void {
    const save = this.getSave();
    const next = !save.examDecoys;
    save.examDecoys = next;
    persistSaveData(save);
    this.callbacks.onToggleExamDecoys?.(next);
    this.callbacks.onSaveChanged();
    this.callbacks.onToast(
      next
        ? save.judgeMode === 'exam'
          ? '已开启殿试干扰字，字盘将增设 2 枚混淆活字'
          : '已开启殿试干扰字（切至殿试盲考后生效）'
        : '已关闭殿试干扰字'
    );
    this.render(false);
  }

  private handleToggleAmbient(): void {
    const save = this.getSave();
    const next = !save.ambientMusic;
    save.ambientMusic = next;
    persistSaveData(save);
    this.callbacks.onToggleAmbient(next);
    this.callbacks.onSaveChanged();
    this.callbacks.onToast(next ? '书房静琴已轻启' : '书房静琴已暂歇');
    this.render(false);
  }

  private handleToggleReducedMotion(): void {
    const save = this.getSave();
    const next = !save.reducedMotion;
    save.reducedMotion = next;
    persistSaveData(save);
    this.callbacks.onToggleReducedMotion(next);
    this.callbacks.onSaveChanged();
    this.callbacks.onToast(next ? '已开启减弱动效，书案更静谧' : '已恢复水墨轻韵动效');
    this.render(false);
  }

  private handleToggleEquipItem(rawId: string | undefined): void {
    if (!rawId) return;
    const item = getStudyItem(rawId);
    if (!item) return;
    const save = this.getSave();
    if (!save.studyItems.includes(item.id)) return;

    const wasFull =
      save.equippedStudyItems.length >= 3 && !save.equippedStudyItems.includes(item.id);
    const nowEquipped = toggleEquipStudyItem(save, item.id);
    persistSaveData(save);
    this.callbacks.onSaveChanged();
    if (nowEquipped) {
      this.callbacks.onToast(
        wasFull
          ? `已将「${item.name}」陈设案头，并撤下最早一件`
          : `已将「${item.name}」陈设于书斋案头`
      );
    } else {
      this.callbacks.onToast(`已将「${item.name}」暂撤收匣`);
    }
    this.render(false);
  }

  private handleClaimItemFree(rawId: string | undefined): void {
    if (!rawId) return;
    const item = getStudyItem(rawId);
    if (!item) return;
    const save = this.getSave();
    if (save.studyItems.includes(item.id)) return;
    if (!item.checkFreeUnlock(save)) return;

    const added = unlockStudyItemInSave(save, item.id);
    if (!added) return;
    syncReachedAchievements(save);
    persistSaveData(save);
    this.callbacks.onPlaySealSound?.();
    this.callbacks.onSaveChanged();
    this.callbacks.onToast(`已免费领藏「${item.name}」入斋`);
    this.render(false);
  }

  private handleBuyItem(rawId: string | undefined): void {
    if (!rawId) return;
    const item = getStudyItem(rawId);
    if (!item || item.costCoins <= 0) return;
    const save = this.getSave();
    if (save.studyItems.includes(item.id)) return;
    if (save.coins < item.costCoins) {
      this.callbacks.onToast(`墨韵币尚差 ${item.costCoins - save.coins} 枚`);
      return;
    }

    save.coins -= item.costCoins;
    unlockStudyItemInSave(save, item.id);
    syncReachedAchievements(save);
    persistSaveData(save);
    this.callbacks.onPlaySealSound?.();
    this.callbacks.onSaveChanged();
    this.callbacks.onToast(`雅兑收藏「${item.name}」成功`);
    this.render(false);
  }

  private handleClaimSeal(rawId: string | undefined): void {
    if (!rawId) return;
    const def = getAchievementDef(rawId);
    if (!def) return;
    const save = this.getSave();
    const ev = evaluateAchievement(def, save);
    if (!ev.claimable) return;

    const prev = save.achievements[def.id];
    save.achievements[def.id] = {
      unlockedAt: prev?.unlockedAt ?? Date.now(),
      claimed: true,
    };
    save.coins += def.rewardCoins;
    save.hints += def.rewardHints;
    const convertedHints = convertCoinsToHints(save);
    syncReachedAchievements(save);
    persistSaveData(save);
    this.callbacks.onPlayAchievementSound?.();
    this.callbacks.onSaveChanged();
    this.callbacks.onToast(
      formatClaimToast(`已钤「${def.name}」印`, def.rewardCoins, def.rewardHints, convertedHints)
    );
    this.render(false);
  }

  private handleClaimAllSeals(): void {
    const save = this.getSave();
    const claimables = ACHIEVEMENTS.filter((def) => evaluateAchievement(def, save).claimable);
    if (claimables.length === 0) return;

    const now = Date.now();
    let totalCoins = 0;
    let totalHints = 0;

    for (const def of claimables) {
      const prev = save.achievements[def.id];
      save.achievements[def.id] = {
        unlockedAt: prev?.unlockedAt ?? now,
        claimed: true,
      };
      totalCoins += def.rewardCoins;
      totalHints += def.rewardHints;
    }

    save.coins += totalCoins;
    save.hints += totalHints;
    const convertedHints = convertCoinsToHints(save);
    syncReachedAchievements(save);
    persistSaveData(save);
    this.callbacks.onPlayAchievementSound?.();
    this.callbacks.onSaveChanged();
    this.callbacks.onToast(
      formatClaimToast(
        `一键领赏 ${claimables.length} 枚印章`,
        totalCoins,
        totalHints,
        convertedHints
      )
    );
    this.render(false);
  }

  private render(resetScroll: boolean): void {
    const save = this.getSave();
    const body = this.backdrop.querySelector<HTMLDivElement>('[data-role="study-body"]');
    if (!body) return;

    const prevScrollTop = body.scrollTop;

    this.renderHeaderAndTabs(save);

    switch (this.activeTab) {
      case 'studio':
        body.innerHTML = this.renderStudioTab(save);
        break;
      case 'artifacts':
        body.innerHTML = this.renderArtifactsTab(save);
        break;
      case 'seals':
        body.innerHTML = this.renderSealsTab(save);
        break;
    }

    body.scrollTop = resetScroll ? 0 : prevScrollTop;
  }

  private renderHeaderAndTabs(save: SaveData): void {
    const coinsEl = this.backdrop.querySelector<HTMLElement>('[data-role="study-coins"]');
    if (coinsEl) coinsEl.textContent = save.coins.toLocaleString();

    const hintsEl = this.backdrop.querySelector<HTMLElement>('[data-role="study-hints"]');
    if (hintsEl) hintsEl.textContent = save.hints.toLocaleString();

    const ownedItems = countOwnedStudyItems(save);
    const artifactsMeta = this.backdrop.querySelector<HTMLElement>(
      '[data-role="tab-artifacts-count"]'
    );
    if (artifactsMeta) {
      artifactsMeta.textContent = `已藏 ${ownedItems}/${STUDY_ITEMS.length}`;
    }

    const claimableCount = getUnclaimedAchievementCount(save);
    const sealsBadge = this.backdrop.querySelector<HTMLElement>('[data-role="tab-seals-badge"]');
    if (sealsBadge) {
      sealsBadge.hidden = claimableCount <= 0;
      sealsBadge.textContent = String(claimableCount);
      sealsBadge.setAttribute('aria-label', `${claimableCount} 枚成就待领赏`);
    }

    const tabBtns = this.backdrop.querySelectorAll<HTMLButtonElement>('[data-study-tab]');
    tabBtns.forEach((btn) => {
      const active = btn.dataset.studyTab === this.activeTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
      btn.tabIndex = active ? 0 : -1;
    });
  }

  private renderStudioTab(save: SaveData): string {
    const totalCleared = getTotalClearedCount(save);
    const rank = getRankInfo(totalCleared);
    const epithet = SCHOLAR_EPITHETS[rank.current.index] ?? '兰亭墨客';
    const equippedItems = save.equippedStudyItems
      .map((id) => getStudyItem(id))
      .filter((item): item is StudyItemDef => Boolean(item));

    const deskChipsHtml =
      equippedItems.length > 0
        ? equippedItems
            .map(
              (item) => `
              <button
                type="button"
                class="study-desk-chip"
                data-study-action="goto-artifacts"
                data-tip="案头陈设：${escapeHtml(item.name)}（点击前往调整）"
              >
                <span class="study-desk-chip-cat">${escapeHtml(item.category)}</span>
                <span>${escapeHtml(item.name)}</span>
              </button>
            `
            )
            .join('')
        : `
          <button
            type="button"
            class="study-desk-chip is-empty"
            data-study-action="goto-artifacts"
          >案头暂空 · 前往陈设雅器</button>
        `;

    const ownedThemesCount = THEMES.filter((t) => save.unlockedThemes.includes(t.id)).length;
    const themesHtml = THEMES.map((theme) =>
      renderThemeCard(theme, save, totalCleared)
    ).join('');

    const fontBtnsHtml = FONT_OPTIONS.map((opt) => {
      const active = save.fontSize === opt.mode;
      return `
        <button
          type="button"
          class="study-seg-btn ${active ? 'is-active' : ''}"
          role="radio"
          aria-checked="${active}"
          data-study-action="set-font"
          data-font-mode="${opt.mode}"
        >${opt.label}</button>
      `;
    }).join('');

    const clueBtnsHtml = CLUE_OPTIONS.map((opt) => {
      const active = save.clueMode === opt.mode;
      return `
        <button
          type="button"
          class="study-seg-btn ${active ? 'is-active' : ''}"
          role="radio"
          aria-checked="${active}"
          data-study-action="set-clue-mode"
          data-clue-mode="${opt.mode}"
        >${opt.label}</button>
      `;
    }).join('');

    const currentJudgeMode: JudgeMode = save.judgeMode === 'exam' ? 'exam' : 'immediate';
    const judgeBtnsHtml = JUDGE_OPTIONS.map((opt) => {
      const active = currentJudgeMode === opt.mode;
      return `
        <button
          type="button"
          class="study-seg-btn ${active ? 'is-active' : ''}"
          role="radio"
          aria-checked="${active}"
          data-study-action="set-judge-mode"
          data-judge-mode="${opt.mode}"
        >${opt.label}</button>
      `;
    }).join('');
    const examDecoysOn = Boolean(save.examDecoys);

    return `
      <div class="study-panel study-panel-studio" role="tabpanel" aria-label="雅境与设">
        <section class="study-hero" aria-label="书斋案头风貌">
          ${renderInteractiveStudyScene(save)}
          <div class="study-hero-bar">
            <div class="study-hero-identity">
              <span class="study-hero-rank-seal" data-tone="${rank.current.tone}">${escapeHtml(rank.current.name)}</span>
              <div class="study-hero-title-group">
                <div class="study-hero-epithet">${escapeHtml(epithet)}</div>
                <div class="study-hero-sub tnum">文阶 · ${escapeHtml(rank.current.name)} · 累计通关 ${totalCleared} 关</div>
              </div>
            </div>
            <div class="study-hero-desk">
              <span class="study-hero-desk-label">案头陈设</span>
              <div class="study-desk-chips">${deskChipsHtml}</div>
            </div>
          </div>
        </section>

        <section class="study-section study-themes-section" aria-label="四时雅境">
          <div class="study-section-head">
            <h3 class="study-section-title">四时雅境</h3>
            <span class="study-section-meta tnum">已藏 ${ownedThemesCount} / ${THEMES.length} 境</span>
          </div>
          <div class="study-themes-grid">${themesHtml}</div>
        </section>

        <section class="study-section study-prefs-section" aria-label="书案偏好">
          <div class="study-section-head">
            <h3 class="study-section-title">书案偏好</h3>
            <span class="study-section-meta">阅卷字号、判法谜面与声画静气</span>
          </div>
          <div class="study-prefs-list">
            <div class="study-pref-row">
              <div class="study-pref-info">
                <div class="study-pref-title">护眼字号</div>
                <div class="study-pref-desc">缩放米字格与词解字号，久看从容不累目</div>
              </div>
              <div class="study-pref-control">
                <div class="study-segmented" role="radiogroup" aria-label="护眼字号">
                  ${fontBtnsHtml}
                </div>
              </div>
            </div>

            <div class="study-pref-row">
              <div class="study-pref-info">
                <div class="study-pref-title">线索谜面</div>
                <div class="study-pref-desc">读义猜词展示脱敏释义线索，隐谜自考仅留盘面盲填</div>
              </div>
              <div class="study-pref-control">
                <div class="study-segmented" role="radiogroup" aria-label="线索谜面">
                  ${clueBtnsHtml}
                </div>
              </div>
            </div>

            <div class="study-pref-row">
              <div class="study-pref-info">
                <div class="study-pref-title">阅卷判法</div>
                <div class="study-pref-desc">殿试模式不提前揭示单字正误，成词或点击『朱批阅卷』统一批红，通关墨韵币增益 50%</div>
              </div>
              <div class="study-pref-control">
                <div class="study-segmented" role="radiogroup" aria-label="阅卷判法">
                  ${judgeBtnsHtml}
                </div>
              </div>
            </div>

            <div class="study-pref-row">
              <div class="study-pref-info">
                <div class="study-pref-title">殿试干扰字</div>
                <div class="study-pref-desc">仅殿试盲考常规/雅卷生效，字盘增设 2 枚混淆活字增添推敲乐趣</div>
              </div>
              <div class="study-pref-control">
                <button
                  type="button"
                  class="study-switch ${examDecoysOn ? 'is-on' : ''}"
                  role="switch"
                  aria-checked="${examDecoysOn}"
                  aria-label="殿试干扰字"
                  data-study-action="toggle-exam-decoys"
                >
                  <span class="study-switch-track" aria-hidden="true">
                    <span class="study-switch-thumb"></span>
                  </span>
                  <span class="study-switch-state">${examDecoysOn ? '已开启' : '已关闭'}</span>
                </button>
              </div>
            </div>

            <div class="study-pref-row">
              <div class="study-pref-info">
                <div class="study-pref-title">书房静琴</div>
                <div class="study-pref-desc">轻柔五声古琴氛围余韵，静气伴读</div>
              </div>
              <div class="study-pref-control">
                <button
                  type="button"
                  class="study-switch ${save.ambientMusic ? 'is-on' : ''}"
                  role="switch"
                  aria-checked="${save.ambientMusic}"
                  aria-label="书房静琴"
                  data-study-action="toggle-ambient"
                >
                  <span class="study-switch-track" aria-hidden="true">
                    <span class="study-switch-thumb"></span>
                  </span>
                  <span class="study-switch-state">${save.ambientMusic ? '已开启' : '已关闭'}</span>
                </button>
              </div>
            </div>

            <div class="study-pref-row">
              <div class="study-pref-info">
                <div class="study-pref-title">减弱动效</div>
                <div class="study-pref-desc">关闭水墨飘粒与震动，静谧护眼</div>
              </div>
              <div class="study-pref-control">
                <button
                  type="button"
                  class="study-switch ${save.reducedMotion ? 'is-on' : ''}"
                  role="switch"
                  aria-checked="${save.reducedMotion}"
                  aria-label="减弱动效"
                  data-study-action="toggle-reduced-motion"
                >
                  <span class="study-switch-track" aria-hidden="true">
                    <span class="study-switch-thumb"></span>
                  </span>
                  <span class="study-switch-state">${save.reducedMotion ? '已开启' : '已关闭'}</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  private renderArtifactsTab(save: SaveData): string {
    const ownedCount = countOwnedStudyItems(save);
    const equippedCount = save.equippedStudyItems.filter((id) => Boolean(getStudyItem(id))).length;
    const cardsHtml = STUDY_ITEMS.map((item) => renderArtifactCard(item, save)).join('');

    return `
      <div class="study-panel study-panel-artifacts" role="tabpanel" aria-label="文房雅器">
        <div class="study-summary-bar">
          <div class="study-summary-text">
            已藏 <strong class="tnum">${ownedCount}</strong> / <span class="tnum">${STUDY_ITEMS.length}</span> 件 · 案头已陈设 <strong class="tnum">${equippedCount}</strong> / <span class="tnum">3</span> 件（陈设器物将展示于书斋案头与卷首）
          </div>
        </div>
        <div class="study-artifacts-grid">${cardsHtml}</div>
      </div>
    `;
  }

  private renderSealsTab(save: SaveData): string {
    const allEvaluations = ACHIEVEMENTS.map((def, index) => ({
      ev: evaluateAchievement(def, save),
      index,
    }));

    let claimedCount = 0;
    let claimableCount = 0;
    const claimableByCat: Record<AchievementCategory, number> = {
      progress: 0,
      mastery: 0,
      collection: 0,
      scrolls: 0,
      challenge: 0,
    };

    for (const { ev } of allEvaluations) {
      if (ev.claimed) claimedCount++;
      if (ev.claimable) {
        claimableCount++;
        claimableByCat[ev.def.category]++;
      }
    }

    const pct = ACHIEVEMENTS.length > 0 ? (claimedCount / ACHIEVEMENTS.length) * 100 : 0;

    const claimAllHtml =
      claimableCount > 0
        ? `
          <button
            type="button"
            class="study-btn is-seal study-claim-all-btn"
            data-study-action="claim-all-seals"
          >
            <span class="study-btn-icon">${ICONS.sparkle}</span>
            <span>一键领赏（${claimableCount} 枚）</span>
          </button>
        `
        : '';

    const filtersHtml = [
      `
        <button
          type="button"
          class="study-filter-pill ${this.sealFilter === 'all' ? 'is-active' : ''}"
          data-seal-cat="all"
        >
          <span>全部</span>
          ${claimableCount > 0 ? '<span class="study-filter-dot" aria-hidden="true"></span>' : ''}
        </button>
      `,
      ...ACHIEVEMENT_CATEGORIES.map((cat) => {
        const active = this.sealFilter === cat.id;
        const hasClaimable = claimableByCat[cat.id] > 0;
        return `
          <button
            type="button"
            class="study-filter-pill ${active ? 'is-active' : ''}"
            data-seal-cat="${cat.id}"
            data-tip="${escapeHtml(cat.subtitle)}"
          >
            <span>${escapeHtml(cat.label)}</span>
            ${hasClaimable ? '<span class="study-filter-dot" aria-hidden="true"></span>' : ''}
          </button>
        `;
      }),
    ].join('');

    const visible = allEvaluations
      .filter(({ ev }) => this.sealFilter === 'all' || ev.def.category === this.sealFilter)
      .sort((a, b) => {
        const rankA = sealSortBucket(a.ev);
        const rankB = sealSortBucket(b.ev);
        if (rankA !== rankB) return rankA - rankB;
        if (rankA === 1 && b.ev.progress !== a.ev.progress) {
          return b.ev.progress - a.ev.progress;
        }
        return a.index - b.index;
      });

    const cardsHtml = visible.map(({ ev }) => renderSealCard(ev)).join('');

    return `
      <div class="study-panel study-panel-seals" role="tabpanel" aria-label="墨林印谱">
        <div class="study-seals-top">
          <div class="study-seals-summary">
            <div class="study-seals-count">
              已钤印 <strong class="tnum">${claimedCount}</strong> / <span class="tnum">${ACHIEVEMENTS.length}</span> 枚${claimableCount > 0 ? ` · <span class="study-seals-pending tnum">待领 ${claimableCount} 枚</span>` : ''}
            </div>
            <div class="study-seals-progress" aria-hidden="true">
              <div class="study-seals-progress-fill" style="width:${pct.toFixed(1)}%"></div>
            </div>
          </div>
          ${claimAllHtml}
        </div>

        <div class="study-seal-filters" role="group" aria-label="印谱分类筛选">
          ${filtersHtml}
        </div>

        <div class="study-seals-grid">${cardsHtml}</div>
      </div>
    `;
  }
}

function renderThemeCard(theme: ThemeDef, save: SaveData, totalCleared: number): string {
  const owned = save.unlockedThemes.includes(theme.id);
  const freeUnlocked = isThemeFreeUnlocked(theme, totalCleared);
  const isActive = save.theme === theme.id;
  const canFreeClaim = !owned && freeUnlocked;
  const canAfford = save.coins >= theme.costCoins;

  const stateClasses = [
    'study-theme-card',
    isActive ? 'is-active' : '',
    owned ? 'is-owned' : canFreeClaim ? 'is-free-ready' : 'is-locked',
  ]
    .filter(Boolean)
    .join(' ');

  const swatchesHtml = theme.previewColors
    .map(
      (hex, idx) =>
        `<span class="study-theme-swatch is-swatch-${idx}" style="background-color:${hex}"></span>`
    )
    .join('');

  let footerHtml: string;
  if (owned) {
    footerHtml = isActive
      ? `<span class="study-theme-current"><span class="study-btn-icon">${ICONS.check}</span>当前使用</span>`
      : `
        <span class="study-theme-hint">已收藏此雅境</span>
        <button
          type="button"
          class="study-btn is-secondary"
          data-study-action="apply-theme"
          data-theme-id="${theme.id}"
        >换此雅境</button>
      `;
  } else if (canFreeClaim) {
    footerHtml = `
      <span class="study-theme-hint is-ready">已达免费通关条件</span>
      <button
        type="button"
        class="study-btn is-seal"
        data-study-action="claim-theme-free"
        data-theme-id="${theme.id}"
      >免费领用</button>
    `;
  } else {
    const lack = Math.max(0, theme.costCoins - save.coins);
    footerHtml = `
      <span class="study-theme-hint">${escapeHtml(theme.unlockHint)}</span>
      <button
        type="button"
        class="study-btn is-gold ${canAfford ? '' : 'is-insufficient'}"
        aria-disabled="${!canAfford}"
        data-study-action="buy-theme"
        data-theme-id="${theme.id}"
        data-tip="${canAfford ? `消耗 ${theme.costCoins} 墨韵币雅兑并换用此书案` : `墨韵币尚差 ${lack} 枚`}"
      >${theme.costCoins} 墨韵币雅兑</button>
    `;
  }

  return `
    <article class="${stateClasses}">
      <div class="study-theme-swatches" aria-hidden="true">${swatchesHtml}</div>
      <div class="study-theme-head">
        <h4 class="study-theme-name">${escapeHtml(theme.name)}</h4>
        <span class="study-theme-sub">${escapeHtml(theme.subtitle)}</span>
      </div>
      <p class="study-theme-desc">${escapeHtml(theme.description)}</p>
      <div class="study-theme-foot">${footerHtml}</div>
    </article>
  `;
}

function renderArtifactCard(item: StudyItemDef, save: SaveData): string {
  const owned = save.studyItems.includes(item.id);
  const equipped = owned && save.equippedStudyItems.includes(item.id);
  const freeReady = !owned && item.checkFreeUnlock(save);
  const canAfford = save.coins >= item.costCoins;

  const stateClasses = [
    'study-artifact-card',
    owned ? 'is-owned' : freeReady ? 'is-free-ready' : 'is-locked',
    equipped ? 'is-equipped' : '',
  ]
    .filter(Boolean)
    .join(' ');

  let footHtml: string;
  if (owned) {
    if (equipped) {
      footHtml = `
        <span class="study-artifact-cond is-equipped">当前陈设于案头</span>
        <button
          type="button"
          class="study-btn is-equipped"
          data-study-action="toggle-equip-item"
          data-item-id="${item.id}"
          data-tip="点击将此器从案头撤下"
        >
          <span class="study-btn-icon">${ICONS.check}</span>
          <span>已陈设（点击撤下）</span>
        </button>
      `;
    } else {
      const replaceTip =
        save.equippedStudyItems.length >= 3
          ? '案头已陈设 3 件，陈设此器将自动替换最早一件'
          : '将此器陈设于书斋案头与卷首';
      footHtml = `
        <span class="study-artifact-cond is-owned">已珍藏于斋匣</span>
        <button
          type="button"
          class="study-btn is-secondary"
          data-study-action="toggle-equip-item"
          data-item-id="${item.id}"
          data-tip="${replaceTip}"
        >案头陈设</button>
      `;
    }
  } else if (freeReady) {
    footHtml = `
      <span class="study-artifact-cond is-ready">已达条件，可免费领藏</span>
      <button
        type="button"
        class="study-btn is-seal"
        data-study-action="claim-item-free"
        data-item-id="${item.id}"
      >免费领藏</button>
    `;
  } else {
    const lack = Math.max(0, item.costCoins - save.coins);
    const buyBtn =
      item.costCoins > 0
        ? `
          <button
            type="button"
            class="study-btn is-gold ${canAfford ? '' : 'is-insufficient'}"
            aria-disabled="${!canAfford}"
            data-study-action="buy-item"
            data-item-id="${item.id}"
            data-tip="${canAfford ? `消耗 ${item.costCoins} 墨韵币雅兑收藏` : `墨韵币尚差 ${lack} 枚`}"
          >${item.costCoins} 墨韵币雅兑</button>
        `
        : '';

    footHtml = `
      <span class="study-artifact-cond">${escapeHtml(item.freeConditionDesc)}</span>
      ${buyBtn}
    `;
  }

  return `
    <article class="${stateClasses}">
      <div class="study-artifact-art" aria-hidden="true">
        ${STUDY_ITEM_SVGS[item.id] ?? ''}
      </div>
      <div class="study-artifact-body">
        <div class="study-artifact-head">
          <h3 class="study-artifact-name">${escapeHtml(item.name)}</h3>
          <div class="study-artifact-meta">
            <span class="study-artifact-cat">${escapeHtml(item.category)}</span>
            <span class="study-artifact-dynasty">${escapeHtml(item.dynasty)}</span>
          </div>
        </div>
        <p class="study-artifact-tagline">${escapeHtml(item.tagline)}</p>
        <p class="study-artifact-story">${escapeHtml(item.story)}</p>
        <div class="study-artifact-foot">${footHtml}</div>
      </div>
    </article>
  `;
}

function renderSealCard(ev: AchievementEvaluation): string {
  const { def } = ev;
  const stateClass = ev.claimable ? 'is-claimable' : ev.claimed ? 'is-claimed' : 'is-locked';
  const displayCurrent = Math.min(ev.current, ev.target);
  const pct = Math.floor(ev.progress * 100);

  const rewardsParts: string[] = [];
  if (def.rewardCoins > 0) {
    rewardsParts.push(`<span class="study-reward-tag is-coins tnum">+${def.rewardCoins} 币</span>`);
  }
  if (def.rewardHints > 0) {
    rewardsParts.push(`<span class="study-reward-tag is-hints tnum">+${def.rewardHints} 锦囊</span>`);
  }

  let actionHtml: string;
  if (ev.claimable) {
    actionHtml = `
      <button
        type="button"
        class="study-btn is-seal study-seal-claim-btn"
        data-study-action="claim-seal"
        data-seal-id="${def.id}"
      >领赏</button>
    `;
  } else if (ev.claimed) {
    actionHtml = `<span class="study-seal-done-mark" aria-label="已领赏">已钤</span>`;
  } else {
    actionHtml = `<span class="study-seal-pct tnum">${pct}%</span>`;
  }

  const sealCharsHtml = Array.from(def.sealText)
    .map((ch) => `<span class="study-seal-char">${escapeHtml(ch)}</span>`)
    .join('');

  return `
    <article class="study-seal-card ${stateClass}">
      <div class="study-seal-stamp ${stateClass}" aria-hidden="true">${sealCharsHtml}</div>
      <div class="study-seal-body">
        <div class="study-seal-head">
          <h3 class="study-seal-name">${escapeHtml(def.name)}</h3>
          <div class="study-seal-rewards">${rewardsParts.join('')}</div>
        </div>
        <p class="study-seal-desc">${escapeHtml(def.description)}</p>
        <div class="study-seal-progress-row">
          <div class="study-seal-bar" aria-hidden="true">
            <div class="study-seal-bar-fill" style="width:${(ev.progress * 100).toFixed(1)}%"></div>
          </div>
          <span class="study-seal-ratio tnum">${displayCurrent} / ${ev.target}</span>
        </div>
      </div>
      <div class="study-seal-action">${actionHtml}</div>
    </article>
  `;
}

function sealSortBucket(ev: AchievementEvaluation): number {
  if (ev.claimable) return 0;
  if (!ev.claimed) return 1;
  return 2;
}

function syncReachedAchievements(save: SaveData): boolean {
  const newlyUnlocked = getNewlyUnlockableAchievements(save);
  if (newlyUnlocked.length === 0) return false;
  const now = Date.now();
  for (const def of newlyUnlocked) {
    save.achievements[def.id] = {
      unlockedAt: now,
      claimed: false,
    };
  }
  return true;
}

function countOwnedStudyItems(save: SaveData): number {
  let count = 0;
  for (const item of STUDY_ITEMS) {
    if (save.studyItems.includes(item.id)) count++;
  }
  return count;
}

function formatClaimToast(
  prefix: string,
  coins: number,
  hints: number,
  convertedHints: number
): string {
  const parts: string[] = [];
  if (coins > 0) parts.push(`+${coins} 墨韵币`);
  if (hints > 0) parts.push(`+${hints} 锦囊`);
  const base = parts.length > 0 ? `${prefix}：${parts.join('、')}` : prefix;
  if (convertedHints > 0) {
    return `${base}（满额自动兑得 +${convertedHints} 锦囊）`;
  }
  return base;
}

function findThemeDef(id: string | undefined): ThemeDef | undefined {
  if (!id) return undefined;
  return THEMES.find((t) => t.id === id);
}

function isStudyTab(val: string): val is StudyTab {
  return val === 'studio' || val === 'artifacts' || val === 'seals';
}

function isFontSizeMode(val: string | undefined): val is FontSizeMode {
  return val === 'normal' || val === 'large' || val === 'xlarge';
}

function isClueMode(val: string | undefined): val is ClueMode {
  return val === 'meaning' || val === 'hidden';
}

function isJudgeMode(val: string | undefined): val is JudgeMode {
  return val === 'immediate' || val === 'exam';
}

function isSealFilter(val: string): val is SealFilter {
  if (val === 'all') return true;
  return ACHIEVEMENT_CATEGORIES.some((cat) => cat.id === val);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ensureStudyDioramaStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(DIORAMA_STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = DIORAMA_STYLE_ID;
  style.textContent = STUDY_DIORAMA_STYLES;
  document.head.appendChild(style);
}

const STUDY_DIORAMA_STYLES = `
/* ==================== 互动实景兰亭书斋画卷（宋韵全息 SVG · 纯主题变量） ==================== */
.study-diorama {
  position: relative;
  display: flex;
  flex-direction: column;
  border-bottom: 1px solid var(--paper-border);
  background: var(--paper-card);
}

.diorama-stage-canvas {
  position: relative;
  width: 100%;
  aspect-ratio: 760 / 230;
  overflow: hidden;
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--paper-bg-warm) 84%, var(--paper-card)) 0%,
    var(--paper-card) 100%
  );
}

.diorama-stage-canvas::after {
  content: '';
  position: absolute;
  inset: 0;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--paper-border-strong) 32%, transparent);
  pointer-events: none;
}

.diorama-stage-canvas .diorama-svg {
  display: block;
  width: 100%;
  height: 100%;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

/* 可赏玩雅器与花窗交互态 */
.study-diorama .diorama-item.is-clickable {
  cursor: pointer;
  outline: none;
  transition:
    opacity 0.22s ease,
    filter 0.22s ease,
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.study-diorama .diorama-item.is-clickable:hover {
  filter: brightness(1.06) drop-shadow(0 0 6px color-mix(in srgb, var(--gold) 44%, transparent));
}

.study-diorama .diorama-item.is-clickable:not(.diorama-window):hover {
  transform: translateY(-2px);
}

.study-diorama .diorama-item.is-clickable:focus-visible {
  filter: brightness(1.08) drop-shadow(0 0 7px color-mix(in srgb, var(--seal-red) 56%, transparent));
}

.study-diorama .diorama-item.is-clickable:not(.diorama-window):focus-visible {
  transform: translateY(-2px);
}

/* 已藏未陈设器物：静置温润浅透，悬停或把玩时恢复满色 */
.study-diorama .diorama-item.is-collected {
  opacity: 0.78;
}

.study-diorama .diorama-item.is-collected:hover,
.study-diorama .diorama-item.is-collected:focus-visible,
.study-diorama .diorama-item.is-collected.is-plucked {
  opacity: 1;
}

/* 已陈设案头器物柔光微息 */
.study-diorama .diorama-equip-aura {
  animation: wc-diorama-aura 4.2s ease-in-out infinite;
}

@keyframes wc-diorama-aura {
  0%,
  100% {
    opacity: 0.72;
  }
  50% {
    opacity: 1;
  }
}

/* 轻点把玩：清雅轻跃微光动效 */
.study-diorama .diorama-item.is-plucked {
  animation: wc-diorama-pluck 0.62s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.study-diorama .diorama-item.diorama-window.is-plucked {
  animation: wc-diorama-window-glow 0.62s ease-out both;
}

@keyframes wc-diorama-pluck {
  0% {
    transform: translateY(0) scale(1);
    filter: brightness(1);
  }
  28% {
    transform: translateY(-5px) scale(1.045);
    filter: brightness(1.14) drop-shadow(0 0 10px color-mix(in srgb, var(--gold) 68%, transparent));
  }
  62% {
    transform: translateY(-1.5px) scale(1.015);
    filter: brightness(1.07) drop-shadow(0 0 6px color-mix(in srgb, var(--jade) 42%, transparent));
  }
  100% {
    transform: translateY(0) scale(1);
    filter: brightness(1);
  }
}

@keyframes wc-diorama-window-glow {
  0% {
    filter: brightness(1);
  }
  35% {
    filter: brightness(1.1) drop-shadow(0 0 10px color-mix(in srgb, var(--gold) 52%, transparent));
  }
  100% {
    filter: brightness(1);
  }
}

/* 画卷下方雅境题跋与赏玩短句栏 */
.diorama-caption-bar {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px 16px 11px;
  border-top: 1px solid var(--paper-border);
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--paper-bg-warm) 62%, var(--paper-surface)) 0%,
    var(--paper-surface) 100%
  );
}

.diorama-caption-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.diorama-stage-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 9px;
  border-radius: 4px;
  font-family: var(--font-serif);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  line-height: 1.4;
  border: 1px solid var(--paper-border-strong);
  background: var(--paper-anchor);
  color: var(--ink-primary);
}

.diorama-stage-badge[data-stage='0'] {
  border-color: var(--jade-border);
  background: var(--bamboo-soft);
  color: var(--bamboo);
}

.diorama-stage-badge[data-stage='1'] {
  border-color: var(--jade-border);
  background: var(--jade-soft);
  color: var(--jade);
}

.diorama-stage-badge[data-stage='2'] {
  border-color: var(--gold-border);
  background: var(--gold-soft);
  color: var(--gold);
}

.diorama-stage-badge[data-stage='3'] {
  border-color: var(--seal-red-deep);
  background: linear-gradient(155deg, var(--modal-seal-bg-top) 0%, var(--modal-seal-bg-bot) 100%);
  color: var(--modal-seal-ink);
  box-shadow: 0 1px 5px var(--seal-red-soft);
}

.diorama-stage-subtitle {
  font-family: var(--font-serif);
  font-size: 13px;
  color: var(--ink-secondary);
  letter-spacing: 0.04em;
}

.diorama-item-count {
  margin-left: auto;
  padding: 1px 8px;
  border-radius: 999px;
  border: 1px solid var(--paper-border);
  background: var(--paper-card);
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-muted);
  white-space: nowrap;
}

.diorama-caption-quote {
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  column-gap: 5px;
  row-gap: 2px;
  padding: 7px 11px;
  border-radius: 7px;
  border: 1px dashed var(--paper-border);
  background: color-mix(in srgb, var(--paper-card) 84%, transparent);
  font-size: var(--ui-text-sm);
  color: var(--ink-muted);
  line-height: 1.5;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    color 0.2s ease;
}

.diorama-caption-quote.is-active {
  border-style: solid;
  border-color: var(--gold-border);
  background: color-mix(in srgb, var(--gold-soft) 36%, var(--paper-card));
  color: var(--ink-primary);
}

.diorama-caption-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  line-height: 1;
  color: var(--gold);
  margin-top: 3px;
  flex-shrink: 0;
}

.diorama-caption-icon svg {
  display: block;
  width: 1em;
  height: 1em;
}

.diorama-caption-source {
  font-family: var(--font-serif);
  font-weight: 700;
  color: var(--seal-red);
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.diorama-caption-source[hidden] {
  display: none;
}

.diorama-caption-text {
  font-family: var(--font-serif);
  letter-spacing: 0.03em;
  flex: 1 1 200px;
  min-width: 0;
}

.diorama-caption-text.is-entering {
  animation: wc-diorama-caption-in 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes wc-diorama-caption-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 720px) {
  .diorama-caption-bar {
    padding: 9px 13px 10px;
    gap: 6px;
  }

  .diorama-caption-quote {
    padding: 6px 10px;
  }
}

@media (max-width: 480px) {
  .diorama-caption-bar {
    padding: 8px 11px 9px;
  }

  .diorama-item-count {
    margin-left: 0;
  }
}

/* 减弱动效护眼兼容（系统偏好 + 书案偏好开关） */
@media (prefers-reduced-motion: reduce) {
  .study-diorama .diorama-item.is-clickable,
  .study-diorama .diorama-caption-quote {
    transition: none !important;
  }

  .study-diorama .diorama-item.is-clickable:not(.diorama-window):hover,
  .study-diorama .diorama-item.is-clickable:not(.diorama-window):focus-visible {
    transform: none !important;
  }

  .study-diorama .diorama-item.is-plucked,
  .study-diorama .diorama-item.diorama-window.is-plucked,
  .study-diorama .diorama-equip-aura,
  .study-diorama .diorama-caption-text.is-entering {
    animation: none !important;
  }
}

html[data-reduced-motion]:not([data-reduced-motion='false']) .study-diorama .diorama-item.is-clickable,
html[data-reduced-motion]:not([data-reduced-motion='false']) .study-diorama .diorama-caption-quote,
html.reduced-motion .study-diorama .diorama-item.is-clickable,
html.reduced-motion .study-diorama .diorama-caption-quote {
  transition: none !important;
}

html[data-reduced-motion]:not([data-reduced-motion='false']) .study-diorama .diorama-item.is-clickable:not(.diorama-window):hover,
html[data-reduced-motion]:not([data-reduced-motion='false']) .study-diorama .diorama-item.is-clickable:not(.diorama-window):focus-visible,
html.reduced-motion .study-diorama .diorama-item.is-clickable:not(.diorama-window):hover,
html.reduced-motion .study-diorama .diorama-item.is-clickable:not(.diorama-window):focus-visible {
  transform: none !important;
}

html[data-reduced-motion]:not([data-reduced-motion='false']) .study-diorama .diorama-item.is-plucked,
html[data-reduced-motion]:not([data-reduced-motion='false']) .study-diorama .diorama-item.diorama-window.is-plucked,
html[data-reduced-motion]:not([data-reduced-motion='false']) .study-diorama .diorama-equip-aura,
html[data-reduced-motion]:not([data-reduced-motion='false']) .study-diorama .diorama-caption-text.is-entering,
html.reduced-motion .study-diorama .diorama-item.is-plucked,
html.reduced-motion .study-diorama .diorama-item.diorama-window.is-plucked,
html.reduced-motion .study-diorama .diorama-equip-aura,
html.reduced-motion .study-diorama .diorama-caption-text.is-entering {
  animation: none !important;
}
`;
