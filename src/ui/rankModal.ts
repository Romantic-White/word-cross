import type { SaveData } from '../types.ts';
import {
  COINS_PER_DAILY,
  COINS_PER_HINT,
  COINS_PER_LEVEL,
  DAILY_BONUS_HINTS,
  getRankInfo,
  getTotalClearedCount,
  RANK_TIERS,
  RANK_UP_BONUS_HINTS,
} from '../sim/progression.ts';

const RANK_FLAVOR: Record<number, string> = {
  0: '初研墨砚，开启雅词之旅',
  1: '略通文墨，渐识辞章脉络',
  2: '词采初绽，笔下生春',
  3: '锦心绣口，纵横交错自如',
  4: '博闻强识，诗书气自华',
  5: '登科及第，妙语连珠成章',
  6: '才华横溢，满纸烟云锦绣',
  7: '学富五车，融贯古今名句',
  8: '独占鳌头，字字珠玑成韵',
  9: '翰苑清风，词林典范',
  10: '一代学士，博古通今',
  11: '文坛宗师，墨韵流芳千载',
};

export class RankModal {
  private backdrop: HTMLDivElement;
  private getSave: () => SaveData;

  constructor(root: HTMLElement, getSave: () => SaveData) {
    this.getSave = getSave;
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.setAttribute('aria-label', '文阶雅录');
    this.backdrop.innerHTML = `
      <div class="modal-card rank-modal-card">
        <div class="modal-header">
          <h2 class="modal-title">
            <span class="seal-emblem" style="width:30px;height:30px;font-size:17px;">阶</span>
            文阶雅录
          </h2>
          <button type="button" class="modal-close-btn" data-rank-action="close" data-tip="关闭文阶雅录" aria-label="关闭文阶雅录">×</button>
        </div>
        <div class="modal-body rank-modal-body" data-role="rank-body"></div>
      </div>
    `;
    root.appendChild(this.backdrop);

    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) {
        this.close();
        return;
      }
      const target = e.target as HTMLElement;
      if (target.closest('[data-rank-action="close"]')) {
        this.close();
      }
    });
  }

  open(): void {
    this.render();
    this.backdrop.classList.add('is-open');
  }

  close(): void {
    this.backdrop.classList.remove('is-open');
  }

  isOpen(): boolean {
    return this.backdrop.classList.contains('is-open');
  }

  private render(): void {
    const save = this.getSave();
    const totalCleared = getTotalClearedCount(save);
    const rank = getRankInfo(totalCleared);
    const body = this.backdrop.querySelector<HTMLDivElement>('[data-role="rank-body"]');
    if (!body) return;

    const prevMin = rank.current.minCleared;
    const nextMin = rank.next ? rank.next.minCleared : prevMin;
    const pct = rank.next
      ? Math.min(100, Math.max(0, ((totalCleared - prevMin) / Math.max(1, nextMin - prevMin)) * 100))
      : 100;

    const tiersHtml = RANK_TIERS.map((tier) => {
      const unlocked = totalCleared >= tier.minCleared;
      const isCurrent = tier.index === rank.current.index;
      const statusHtml = isCurrent
        ? `<span class="rank-status-pill is-current">当前</span>`
        : unlocked
          ? `<span class="rank-status-pill is-done">已达</span>`
          : `<span class="rank-status-pill is-locked">需 ${tier.minCleared} 关</span>`;

      return `
        <div class="rank-tier-row ${isCurrent ? 'is-current' : unlocked ? 'is-unlocked' : 'is-locked'}">
          <div class="rank-tier-left">
            <span class="rank-seal-chip" data-tone="${tier.tone}">${tier.name}</span>
            <span class="rank-tier-desc">${RANK_FLAVOR[tier.index] ?? ''}</span>
          </div>
          <div class="rank-tier-right">
            <span class="rank-tier-req tnum">${tier.minCleared} 关</span>
            ${statusHtml}
          </div>
        </div>
      `;
    }).join('');

    body.innerHTML = `
      <section class="rank-hero-card">
        <div class="rank-hero-top">
          <div class="rank-hero-identity">
            <span class="rank-seal-chip is-lg" data-tone="${rank.current.tone}">${rank.current.name}</span>
            <div>
              <div class="rank-hero-title">累计通关 <strong class="tnum">${totalCleared}</strong> 关</div>
              <div class="rank-hero-sub">${RANK_FLAVOR[rank.current.index] ?? ''}</div>
            </div>
          </div>
          <div class="rank-hero-stats">
            <span class="rank-metric-pill">锦囊 <strong class="tnum">${save.hints}</strong></span>
            <span class="rank-metric-pill">墨韵币 <strong class="tnum">${save.coins}/${COINS_PER_HINT}</strong></span>
          </div>
        </div>
        <div class="rank-progress-row">
          <span>${rank.next ? `距晋升「${rank.next.name}」还差` : '已登最高文阶'}</span>
          <strong class="tnum">${rank.next ? `${rank.remainingToNext} 关` : '圆满达成'}</strong>
        </div>
        <div class="wb-progress-track" aria-hidden="true">
          <div class="wb-progress-fill" style="width:${pct.toFixed(1)}%"></div>
        </div>
      </section>

      <section class="rank-rules-card">
        <div class="structured-row">
          <span class="row-label-pill is-gold">常规通关</span>
          <span class="row-text">首次过关得 <strong class="num-accent tnum">+${COINS_PER_LEVEL}</strong> 墨韵币（满 <strong class="num-accent tnum">${COINS_PER_HINT}</strong> 自动兑 <strong class="num-accent tnum">+1</strong> 锦囊）</span>
        </div>
        <div class="structured-row">
          <span class="row-label-pill is-seal">每日一卷</span>
          <span class="row-text">首通赠 <strong class="num-accent tnum">+${COINS_PER_DAILY}</strong> 墨韵币与 <strong class="num-accent tnum">+${DAILY_BONUS_HINTS}</strong> 枚提示锦囊</span>
        </div>
        <div class="structured-row">
          <span class="row-label-pill is-jade">文阶晋升</span>
          <span class="row-text">每次升阶额外获赠 <strong class="num-accent tnum">+${RANK_UP_BONUS_HINTS}</strong> 枚提示锦囊</span>
        </div>
      </section>

      <section class="rank-tiers-list" aria-label="十二级文阶体系">
        ${tiersHtml}
      </section>
    `;
  }
}
