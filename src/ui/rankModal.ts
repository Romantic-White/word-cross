import type { SaveData } from '../types.ts';
import {
  COINS_PER_DAILY,
  COINS_PER_HINT,
  COINS_PER_LEVEL,
  COINS_PER_SCROLL_CHAPTER,
  DAILY_BONUS_HINTS,
  getRankInfo,
  getTotalClearedCount,
  getTotalScrollChaptersCleared,
  RANK_TIERS,
  RANK_UP_BONUS_HINTS,
} from '../sim/progression.ts';
import { ICONS } from './icons.ts';

const RANK_FLAVOR: Record<number, string> = {
  0: '初研墨砚，启卷寻幽',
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

const TIER_ORDINALS = [
  '一',
  '二',
  '三',
  '四',
  '五',
  '六',
  '七',
  '八',
  '九',
  '十',
  '十一',
  '十二',
] as const;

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
          <div class="modal-title-group">
            <h2 class="modal-title">
              <span class="modal-seal-mark" aria-hidden="true">阶</span>
              <span>文阶雅录</span>
            </h2>
            <span class="modal-subtitle">科举十二阶登科录</span>
          </div>
          <button
            type="button"
            class="modal-close-btn"
            data-rank-action="close"
            data-tip="关闭文阶雅录"
            aria-label="关闭文阶雅录"
          >${ICONS.close}</button>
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

    let packCleared = 0;
    for (const packState of Object.values(save.packs)) {
      packCleared += packState.completedLevels.length;
    }
    const dailyCleared = save.daily.completedDates.length;
    const scrollCleared = getTotalScrollChaptersCleared(save);

    const prevMin = rank.current.minCleared;
    const nextMin = rank.next ? rank.next.minCleared : Math.max(prevMin, totalCleared);
    const pct = rank.next
      ? Math.min(100, Math.max(0, ((totalCleared - prevMin) / Math.max(1, nextMin - prevMin)) * 100))
      : 100;

    const currentOrdinal = TIER_ORDINALS[rank.current.index] ?? String(rank.current.index + 1);
    const currentFlavor = RANK_FLAVOR[rank.current.index] ?? '';

    const stepsHtml = RANK_TIERS.map((tier) => {
      const isCurrent = tier.index === rank.current.index;
      const isReached = totalCleared >= tier.minCleared;
      const stateClass = isCurrent ? 'is-current' : isReached ? 'is-reached' : 'is-upcoming';
      const ordinal = TIER_ORDINALS[tier.index] ?? String(tier.index + 1);

      const nodeHtml = isCurrent
        ? `<span class="rank-step-node is-current" aria-hidden="true">${ICONS.seal}</span>`
        : isReached
          ? `<span class="rank-step-node is-reached" aria-hidden="true">${ICONS.check}</span>`
          : `<span class="rank-step-node is-upcoming" aria-hidden="true">${ordinal}</span>`;

      const statusHtml = isCurrent
        ? `<span class="rank-step-stamp is-current">今阶</span>`
        : isReached
          ? `<span class="rank-step-stamp is-reached">已达</span>`
          : `<span class="rank-step-remain tnum">尚差 ${tier.minCleared - totalCleared} 关</span>`;

      const reqText = tier.minCleared === 0 ? '启卷即得' : `满 ${tier.minCleared} 关`;

      return `
        <li class="rank-step ${stateClass}" data-tone="${tier.tone}" ${isCurrent ? 'aria-current="step"' : ''}>
          <div class="rank-step-axis">
            ${nodeHtml}
          </div>
          <div class="rank-step-card">
            <div class="rank-step-main">
              <span class="rank-step-title" data-tone="${tier.tone}">${tier.name}</span>
              <span class="rank-step-flavor">${RANK_FLAVOR[tier.index] ?? ''}</span>
            </div>
            <div class="rank-step-aside">
              <span class="rank-step-req tnum">${reqText}</span>
              ${statusHtml}
            </div>
          </div>
        </li>
      `;
    }).join('');

    const rulerGoalHtml = rank.next
      ? `距「<strong>${rank.next.name}</strong>」尚差 <strong class="tnum">${rank.remainingToNext}</strong> 关`
      : `已臻最高文阶 · <strong>功成圆满</strong>`;

    const rulerEndTick = rank.next ? `${nextMin} 关 · ${rank.next.name}` : `${totalCleared} 关 · ${rank.current.name}`;

    body.innerHTML = `
      <section class="rank-diploma" aria-label="当前科举文牒">
        <div class="rank-diploma-main">
          <div class="rank-diploma-crest">
            <div class="rank-crest-seal" data-tone="${rank.current.tone}" aria-hidden="true">
              <span>${rank.current.name}</span>
            </div>
            <div class="rank-diploma-identity">
              <div class="rank-diploma-kicker">当今文阶 · 第${currentOrdinal}阶</div>
              <div class="rank-diploma-name">${rank.current.name}</div>
              <p class="rank-diploma-flavor">${currentFlavor}</p>
            </div>
          </div>

          <div class="rank-diploma-ledger">
            <div class="rank-ledger-cell is-primary">
              <span class="rank-ledger-label">累计通关</span>
              <strong class="rank-ledger-value tnum">${totalCleared} 关</strong>
              <span class="rank-ledger-sub tnum">词库 ${packCleared} · 每日 ${dailyCleared} · 雅卷 ${scrollCleared}</span>
            </div>
            <div class="rank-ledger-cell">
              <span class="rank-ledger-label">提示锦囊</span>
              <strong class="rank-ledger-value tnum">${save.hints} 枚</strong>
              <span class="rank-ledger-sub">解题助思</span>
            </div>
            <div class="rank-ledger-cell">
              <span class="rank-ledger-label">墨韵币</span>
              <strong class="rank-ledger-value tnum">${save.coins} / ${COINS_PER_HINT}</strong>
              <span class="rank-ledger-sub">满额自动兑锦囊</span>
            </div>
          </div>
        </div>

        <div class="rank-ruler">
          <div class="rank-ruler-head">
            <span class="rank-ruler-current">进阶标尺 · ${rank.current.name}</span>
            <span class="rank-ruler-goal">${rulerGoalHtml}</span>
          </div>
          <div
            class="rank-ruler-track"
            role="progressbar"
            aria-label="文阶晋升进度"
            aria-valuemin="${prevMin}"
            aria-valuemax="${nextMin}"
            aria-valuenow="${totalCleared}"
          >
            <div class="rank-ruler-fill" style="width:${pct.toFixed(1)}%"></div>
          </div>
          <div class="rank-ruler-ticks tnum">
            <span>${prevMin} 关 · ${rank.current.name}</span>
            <span>${rulerEndTick}</span>
          </div>
        </div>
      </section>

      <p class="rank-footnote">
        <span class="rank-footnote-icon" aria-hidden="true">${ICONS.award}</span>
        <span>
          常规首通赠 <strong class="tnum">+${COINS_PER_LEVEL}</strong> 墨韵币（满 <strong class="tnum">${COINS_PER_HINT}</strong> 兑 <strong class="tnum">+1</strong> 锦囊），雅卷首通赠 <strong class="tnum">+${COINS_PER_SCROLL_CHAPTER}</strong> 币，每日一卷赠 <strong class="tnum">+${COINS_PER_DAILY}</strong> 币与 <strong class="tnum">+${DAILY_BONUS_HINTS}</strong> 锦囊，每次升阶加赠 <strong class="tnum">+${RANK_UP_BONUS_HINTS}</strong> 锦囊。
        </span>
      </p>

      <section class="rank-ladder-section" aria-label="登科阶梯">
        <div class="rank-ladder-head">
          <h3 class="rank-ladder-title">
            <span class="rank-ladder-icon" aria-hidden="true">${ICONS.seal}</span>
            <span>登科阶梯</span>
          </h3>
          <span class="rank-ladder-progress tnum">已登 ${rank.current.index + 1} / ${RANK_TIERS.length} 阶</span>
        </div>
        <ol class="rank-ladder">
          ${stepsHtml}
        </ol>
      </section>
    `;
  }
}
