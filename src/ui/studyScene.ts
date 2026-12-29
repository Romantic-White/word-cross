/**
 * 互动实景兰亭书斋画卷（宋韵全息 SVG 渲染与交互赏玩模块）。
 *
 * 画面随玩家文阶晋升在四重雅境（竹篱茅舍 → 江南水阁 → 翰林书院 → 蓬莱芸阁）间真实生长，
 * 12 件文房雅器按各自案头/壁架精准坐标逐件入画：已陈设器物以鎏金柔光醒目置前，
 * 其余已藏雅器温润落位，未藏器物不现，令书斋由初研清简渐至满室生辉。
 *
 * 所有 SVG 色彩均走主题 CSS 变量与透明度，严禁硬编码色值，自动适配四时雅境（含松烟夜读深色主题）。
 * 全部 `<defs>` ID 统一使用 `wc-diorama-` 前缀，避免与页面其他 SVG 冲突。
 */

import type { SaveData } from '../types.ts';
import { getStudyItem, STUDY_ITEMS, type StudyItemId } from '../data/studyItems.ts';
import { getRankInfo, getTotalClearedCount } from '../sim/progression.ts';
import { ICONS } from './icons.ts';

export type StudySceneTier = 0 | 1 | 2 | 3;
export type StudySceneSoundKind = 'guqin' | 'ink' | 'seal' | 'chime';

export interface StudySceneStage {
  tier: StudySceneTier;
  name: string;
  subtitle: string;
  minRankIndex: number;
}

export interface StudyItemInteraction {
  quote: string;
  soundKind: StudySceneSoundKind;
}

export interface StudySceneInteractInfo extends StudyItemInteraction {
  itemId: string;
}

/** 四重书斋雅境：随 12 级文阶晋升实时演进 */
export const STUDY_SCENE_STAGES: readonly StudySceneStage[] = [
  {
    tier: 0,
    name: '竹篱茅舍',
    subtitle: '疏竹清风，初研文墨',
    minRankIndex: 0,
  },
  {
    tier: 1,
    name: '江南水阁',
    subtitle: '烟雨画桥，临水展卷',
    minRankIndex: 3,
  },
  {
    tier: 2,
    name: '翰林书院',
    subtitle: '丹枫松鹤，金榜题名',
    minRankIndex: 6,
  },
  {
    tier: 3,
    name: '蓬莱芸阁',
    subtitle: '云海仙山，千秋墨韵',
    minRankIndex: 9,
  },
];

const DEFAULT_CAPTION_HINT = '轻点案头器物或窗外景致，可听音赏玩';
const PLUCK_ANIMATION_MS = 640;

interface InteractionEntry {
  readonly soundKind: StudySceneSoundKind;
  readonly quotes: readonly string[];
}

const ITEM_INTERACTIONS: Readonly<Record<StudyItemId | 'window', InteractionEntry>> = {
  duan_inkstone: {
    soundKind: 'ink',
    quotes: [
      '端溪紫云发细墨，一池春水待君题。',
      '斧柯山下石温润，呵气成露不损毫。',
      '轻研玄墨三两圈，满案松风入砚池。',
    ],
  },
  xuan_paper: {
    soundKind: 'ink',
    quotes: [
      '轻似蝉翼寿千年，素笺展开待云烟。',
      '青檀稻草百工成，一笔落纸分五色。',
      '玉版微凉铺满案，好将清词寄尺素。',
    ],
  },
  huzhou_brush: {
    soundKind: 'ink',
    quotes: [
      '尖齐圆健四德备，落纸云烟自在生。',
      '善琏紫毫蘸清墨，一撇一捺见风骨。',
      '斑竹修管盈手暖，挥毫自有春风来。',
    ],
  },
  hui_inkstick: {
    soundKind: 'ink',
    quotes: [
      '黄山古松凝玄烟，一点如漆透幽香。',
      '廷珪遗法杵百遍，淡墨深浓皆成章。',
      '松烟入水匀且润，留得清芳在素卷。',
    ],
  },
  bamboo_holder: {
    soundKind: 'seal',
    quotes: [
      '竹表留青刀下韵，岁久摩挲琥珀光。',
      '插得双毫斜映窗，一筒清节伴书香。',
      '嘉定名工刻烟霞，寸竹之中藏丘壑。',
    ],
  },
  sandalwood_rest: {
    soundKind: 'seal',
    quotes: [
      '案头小岳连五峰，搁笔回看意自闲。',
      '紫檀微润生静气，卧游丘壑寸尺间。',
      '暂歇紫毫依黛岭，满室清风不染尘。',
    ],
  },
  jade_paperweight: {
    soundKind: 'chime',
    quotes: [
      '君子比德温如玉，轻压素卷定心神。',
      '青玉微凉镇尺素，风过轩窗卷不翻。',
      '脂润素条卧案头，静看云水落宣纸。',
    ],
  },
  ge_washer: {
    soundKind: 'chime',
    quotes: [
      '金丝铁线冰裂韵，半盏清泉涤紫毫。',
      '宋窑开片自天成，盈水微澜映墨影。',
      '轻涮残墨散青云，葵口青瓷照清心。',
    ],
  },
  jun_waterdropper: {
    soundKind: 'chime',
    quotes: [
      '入窑一色出万彩，天蓝釉底泛紫霞。',
      '玉勺轻舀一滴露，添入端池润宿墨。',
      '禹州钧瓷圆似月，滴水清圆醒笔端。',
    ],
  },
  shoushan_seal: {
    soundKind: 'seal',
    quotes: [
      '田黄温润如凝脂，钤向卷尾一点红。',
      '方寸朱泥藏金石，落印犹闻书卷香。',
      '瑞云雕钮伴丝穗，压角闲章趣无穷。',
    ],
  },
  folding_fan: {
    soundKind: 'ink',
    quotes: [
      '怀袖雅物湘妃骨，轻摇洒金生微风。',
      '尺幅丹青藏山水，开合之间尽风流。',
      '苏工细竹糊宣面，一扇清凉解暑烦。',
    ],
  },
  guqin: {
    soundKind: 'guqin',
    quotes: [
      '高山流水遇知音，七弦拂去尘心倦。',
      '十三金徽映桐木，散音一拨松风起。',
      '独坐幽篁抚清商，微韵淡远入云霄。',
    ],
  },
  window: {
    soundKind: 'chime',
    quotes: [
      '风穿疏棂竹影动，一窗清景入书斋。',
      '半窗风月闲相伴，一卷诗书静自芳。',
      '抬眼远山凝淡墨，回眸满案起清芬。',
    ],
  },
};

const WINDOW_STAGE_QUOTES: Readonly<Record<StudySceneTier, readonly string[]>> = {
  0: [
    '风过竹篱声淅沥，半窗翠影伴研墨。',
    '深林人不知，明月来相照。',
    '茅檐日暖清风至，疏竹摇影入素笺。',
  ],
  1: [
    '烟柳画桥风帘翠，扁舟一叶渡清溪。',
    '春水碧于天，画船听雨眠。',
    '水阁临风展素卷，远山烟雨入砚池。',
  ],
  2: [
    '晴空一鹤排云上，便引诗情到碧霄。',
    '霜叶红于二月花，松间清风拂芸窗。',
    '飞檐丹枫映书院，金榜清声满玉堂。',
  ],
  3: [
    '云海浮仙岳，皓月照芸台，千秋一卷墨生香。',
    '星汉垂檐瑞霭生，蓬莱松风入七弦。',
    '举头明月照仙山，伏案词林万古青。',
  ],
};

/** 12 件文房雅器由远及近的自然透视绘制顺序，保证物理遮挡合理且点击热区清晰 */
const ITEM_RENDER_ORDER: readonly StudyItemId[] = [
  'guqin',
  'bamboo_holder',
  'hui_inkstick',
  'sandalwood_rest',
  'xuan_paper',
  'folding_fan',
  'jade_paperweight',
  'jun_waterdropper',
  'duan_inkstone',
  'huzhou_brush',
  'shoushan_seal',
  'ge_washer',
];

const quoteCursorMap = new Map<string, number>();

interface BoundContainerState {
  onInteract: (info: StudySceneInteractInfo) => void;
}

const boundContainers = new WeakMap<HTMLElement, BoundContainerState>();
const pluckTimers = new WeakMap<Element, number>();

/** 根据文阶序号返回当前书斋所处的建筑与窗景阶段 */
export function getStudySceneStage(rankIndex: number): StudySceneStage {
  let matched = STUDY_SCENE_STAGES[0];
  for (const stage of STUDY_SCENE_STAGES) {
    if (rankIndex >= stage.minRankIndex) {
      matched = stage;
    } else {
      break;
    }
  }
  return matched;
}

/** 获取指定雅器或窗外景致的交互赏玩短句与拟音类型（连续点按自动轮换诗句） */
export function getStudyItemInteraction(
  itemId: string,
  stageTier?: StudySceneTier
): StudyItemInteraction {
  if (itemId === 'window') {
    const quotes =
      stageTier !== undefined ? WINDOW_STAGE_QUOTES[stageTier] : ITEM_INTERACTIONS.window.quotes;
    const cursorKey = stageTier !== undefined ? `window:${stageTier}` : 'window';
    const quote = pickCyclingQuote(cursorKey, quotes);
    return { quote, soundKind: ITEM_INTERACTIONS.window.soundKind };
  }

  const entry = isStudyItemId(itemId) ? ITEM_INTERACTIONS[itemId] : ITEM_INTERACTIONS.window;
  const quote = pickCyclingQuote(itemId, entry.quotes);
  return { quote, soundKind: entry.soundKind };
}

/** 渲染会随文阶与收藏实时生长的宋韵互动书斋全息画卷 */
export function renderInteractiveStudyScene(save: SaveData): string {
  const totalCleared = getTotalClearedCount(save);
  const rank = getRankInfo(totalCleared);
  const stage = getStudySceneStage(rank.current.index);

  const ownedSet = new Set<string>(save.studyItems);
  const equippedSet = new Set<string>(save.equippedStudyItems);

  const visibleIds = ITEM_RENDER_ORDER.filter(
    (id) => ownedSet.has(id) || equippedSet.has(id)
  );
  const placedCount = visibleIds.length;

  const itemsSvg = visibleIds
    .map((id) => renderStudyItemLayer(id, equippedSet.has(id)))
    .join('');

  return `
    <div class="study-diorama" data-stage="${stage.tier}">
      <div class="diorama-stage-canvas">
        <svg
          class="diorama-svg"
          viewBox="0 0 760 230"
          width="100%"
          preserveAspectRatio="xMidYMid meet"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="group"
          aria-label="兰亭书斋实景：${escapeHtml(stage.name)}，已摆 ${placedCount} 件文房雅器"
        >
          ${renderDioramaDefs(stage.tier)}
          ${renderStudioWall(stage.tier)}
          ${renderWindowInteractiveLayer(stage)}
          ${renderSongDesk(stage.tier)}
          <g class="diorama-items-layer">${itemsSvg}</g>
        </svg>
      </div>
      <div class="diorama-caption-bar">
        <div class="diorama-caption-meta">
          <span class="diorama-stage-badge" data-stage="${stage.tier}">${escapeHtml(stage.name)}</span>
          <span class="diorama-stage-subtitle">${escapeHtml(stage.subtitle)}</span>
          <span class="diorama-item-count tnum">已摆 ${placedCount} / ${STUDY_ITEMS.length} 件雅器</span>
        </div>
        <div class="diorama-caption-quote" aria-live="polite" aria-atomic="true">
          <span class="diorama-caption-icon" aria-hidden="true">${ICONS.sparkle}</span>
          <strong class="diorama-caption-source" hidden></strong>
          <span class="diorama-caption-text">${DEFAULT_CAPTION_HINT}</span>
        </div>
      </div>
    </div>
  `;
}

/** 通过事件委托为画卷绑定点击与键盘（回车/空格）赏玩交互 */
export function bindStudySceneInteractions(
  container: HTMLElement,
  onInteract: (info: StudySceneInteractInfo) => void
): void {
  const existing = boundContainers.get(container);
  if (existing) {
    existing.onInteract = onInteract;
    return;
  }

  const state: BoundContainerState = { onInteract };
  boundContainers.set(container, state);

  container.addEventListener('click', (event) => {
    const itemEl = findInteractiveElement(event.target, container);
    if (!itemEl) return;
    activateSceneTarget(itemEl, state.onInteract);
  });

  container.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
    const itemEl = findInteractiveElement(event.target, container);
    if (!itemEl) return;
    event.preventDefault();
    activateSceneTarget(itemEl, state.onInteract);
  });
}

function findInteractiveElement(target: EventTarget | null, container: HTMLElement): Element | null {
  if (!(target instanceof Element)) return null;
  const matched = target.closest(
    '.diorama-item[data-scene-item], .diorama-item[data-scene-ambience]'
  );
  if (!matched || !container.contains(matched)) return null;
  return matched;
}

function activateSceneTarget(
  itemEl: Element,
  onInteract: (info: StudySceneInteractInfo) => void
): void {
  const sceneItem = itemEl.getAttribute('data-scene-item');
  const sceneAmbience = itemEl.getAttribute('data-scene-ambience');
  const itemId = sceneItem || sceneAmbience;
  if (!itemId) return;

  const dioramaEl = itemEl.closest<HTMLElement>('.study-diorama');
  const stageTier = parseStageTier(dioramaEl?.getAttribute('data-stage') ?? null);
  const interaction = getStudyItemInteraction(itemId, stageTier);

  triggerPluckAnimation(itemEl);
  updateCaptionDisplay(dioramaEl, itemId, stageTier, interaction.quote);

  onInteract({
    itemId,
    quote: interaction.quote,
    soundKind: interaction.soundKind,
  });
}

function triggerPluckAnimation(itemEl: Element): void {
  const prevTimer = pluckTimers.get(itemEl);
  if (prevTimer !== undefined) {
    window.clearTimeout(prevTimer);
  }
  itemEl.classList.remove('is-plucked');
  // 强制重排以重新触发轻跃微光动效
  void itemEl.getBoundingClientRect();
  itemEl.classList.add('is-plucked');

  const timerId = window.setTimeout(() => {
    itemEl.classList.remove('is-plucked');
    pluckTimers.delete(itemEl);
  }, PLUCK_ANIMATION_MS);
  pluckTimers.set(itemEl, timerId);
}

function updateCaptionDisplay(
  dioramaEl: HTMLElement | null,
  itemId: string,
  stageTier: StudySceneTier | undefined,
  quote: string
): void {
  if (!dioramaEl) return;
  const quoteWrap = dioramaEl.querySelector<HTMLElement>('.diorama-caption-quote');
  const sourceEl = dioramaEl.querySelector<HTMLElement>('.diorama-caption-source');
  const textEl = dioramaEl.querySelector<HTMLElement>('.diorama-caption-text');

  if (sourceEl) {
    const label = resolveInteractionLabel(itemId, stageTier);
    sourceEl.textContent = `${label} · `;
    sourceEl.hidden = false;
  }

  if (quoteWrap) {
    quoteWrap.classList.add('is-active');
  }

  if (textEl) {
    textEl.textContent = quote;
    textEl.classList.remove('is-entering');
    void textEl.offsetWidth;
    textEl.classList.add('is-entering');

    const reducedMotion =
      document.documentElement.dataset.reducedMotion === 'true' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (
      !reducedMotion &&
      typeof textEl.animate === 'function' &&
      window.getComputedStyle(textEl).animationName === 'none'
    ) {
      textEl.animate(
        [
          { opacity: 0, transform: 'translateY(3px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 240, easing: 'ease-out' }
      );
    }
  }
}

function resolveInteractionLabel(itemId: string, stageTier: StudySceneTier | undefined): string {
  if (itemId === 'window') {
    const stage = stageTier !== undefined ? STUDY_SCENE_STAGES[stageTier] : undefined;
    return stage ? `窗景·${stage.name}` : '窗外雅景';
  }
  return getStudyItem(itemId)?.name ?? '案头雅器';
}

function parseStageTier(raw: string | null): StudySceneTier | undefined {
  if (raw === '0') return 0;
  if (raw === '1') return 1;
  if (raw === '2') return 2;
  if (raw === '3') return 3;
  return undefined;
}

function pickCyclingQuote(key: string, quotes: readonly string[]): string {
  if (quotes.length === 0) return DEFAULT_CAPTION_HINT;
  const idx = quoteCursorMap.get(key) ?? 0;
  quoteCursorMap.set(key, (idx + 1) % quotes.length);
  return quotes[idx];
}

function isStudyItemId(id: string): id is StudyItemId {
  return id in ITEM_INTERACTIONS && id !== 'window';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ============================================================================
   SVG 渐变、裁剪路径与四重雅境绘制
   ============================================================================ */

function renderDioramaDefs(tier: StudySceneTier): string {
  const skyTopColor =
    tier === 3
      ? 'var(--indigo)'
      : tier === 2
        ? 'var(--gold)'
        : tier === 1
          ? 'var(--jade)'
          : 'var(--gold)';
  const skyTopOpacity = tier === 3 ? '0.24' : tier === 2 ? '0.2' : tier === 1 ? '0.16' : '0.14';
  const skyMidColor = tier === 2 ? 'var(--seal-red)' : tier === 3 ? 'var(--gold)' : 'var(--jade)';
  const skyMidOpacity = tier === 2 ? '0.09' : tier === 3 ? '0.12' : '0.08';

  return `
    <defs>
      <linearGradient id="wc-diorama-wall" x1="0" y1="0" x2="0" y2="148" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--paper-bg-warm)" stop-opacity="0.96"/>
        <stop offset="100%" stop-color="var(--paper-bg)" stop-opacity="0.96"/>
      </linearGradient>

      <linearGradient id="wc-diorama-sky" x1="380" y1="14" x2="380" y2="138" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="${skyTopColor}" stop-opacity="${skyTopOpacity}"/>
        <stop offset="56%" stop-color="${skyMidColor}" stop-opacity="${skyMidOpacity}"/>
        <stop offset="100%" stop-color="var(--paper-card)" stop-opacity="0.9"/>
      </linearGradient>

      <radialGradient id="wc-diorama-moon-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.38"/>
        <stop offset="52%" stop-color="var(--gold)" stop-opacity="0.14"/>
        <stop offset="100%" stop-color="var(--gold)" stop-opacity="0"/>
      </radialGradient>

      <linearGradient id="wc-diorama-hill-far" x1="380" y1="54" x2="380" y2="138" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--indigo)" stop-opacity="0.22"/>
        <stop offset="68%" stop-color="var(--jade)" stop-opacity="0.14"/>
        <stop offset="100%" stop-color="var(--paper-card)" stop-opacity="0.06"/>
      </linearGradient>

      <linearGradient id="wc-diorama-hill-near" x1="380" y1="74" x2="380" y2="138" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--jade)" stop-opacity="0.28"/>
        <stop offset="65%" stop-color="var(--ink-primary)" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0.08"/>
      </linearGradient>

      <linearGradient id="wc-diorama-water" x1="380" y1="96" x2="380" y2="138" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--jade)" stop-opacity="0.18"/>
        <stop offset="60%" stop-color="var(--indigo)" stop-opacity="0.15"/>
        <stop offset="100%" stop-color="var(--paper-card)" stop-opacity="0.24"/>
      </linearGradient>

      <linearGradient id="wc-diorama-mist" x1="184" y1="0" x2="576" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--paper-card)" stop-opacity="0"/>
        <stop offset="28%" stop-color="var(--paper-card)" stop-opacity="0.72"/>
        <stop offset="72%" stop-color="var(--paper-card)" stop-opacity="0.68"/>
        <stop offset="100%" stop-color="var(--paper-card)" stop-opacity="0"/>
      </linearGradient>

      <linearGradient id="wc-diorama-desk-top" x1="20" y1="140" x2="740" y2="208" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--seal-red-deep)" stop-opacity="0.15"/>
        <stop offset="35%" stop-color="var(--gold)" stop-opacity="0.2"/>
        <stop offset="70%" stop-color="var(--seal-red-deep)" stop-opacity="0.14"/>
        <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0.18"/>
      </linearGradient>

      <linearGradient id="wc-diorama-desk-apron" x1="0" y1="206" x2="0" y2="230" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--seal-red-deep)" stop-opacity="0.26"/>
        <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0.28"/>
      </linearGradient>

      <radialGradient id="wc-diorama-equip-glow" cx="50%" cy="55%" r="50%">
        <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.34"/>
        <stop offset="62%" stop-color="var(--gold)" stop-opacity="0.11"/>
        <stop offset="100%" stop-color="var(--gold)" stop-opacity="0"/>
      </radialGradient>

      <linearGradient id="wc-diorama-item-guqin" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="var(--ink-primary)" stop-opacity="0.62"/>
        <stop offset="50%" stop-color="var(--seal-red-deep)" stop-opacity="0.44"/>
        <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0.66"/>
      </linearGradient>

      <linearGradient id="wc-diorama-item-bamboo" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.36"/>
        <stop offset="48%" stop-color="var(--jade)" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="var(--gold)" stop-opacity="0.46"/>
      </linearGradient>

      <radialGradient id="wc-diorama-item-jun-glaze" cx="35%" cy="34%" r="68%">
        <stop offset="0%" stop-color="var(--jade)" stop-opacity="0.24"/>
        <stop offset="62%" stop-color="var(--jade)" stop-opacity="0.5"/>
        <stop offset="100%" stop-color="var(--indigo)" stop-opacity="0.38"/>
      </radialGradient>

      <radialGradient id="wc-diorama-item-jun-blush" cx="72%" cy="44%" r="48%">
        <stop offset="0%" stop-color="var(--seal-red)" stop-opacity="0.48"/>
        <stop offset="100%" stop-color="var(--seal-red)" stop-opacity="0"/>
      </radialGradient>

      <linearGradient id="wc-diorama-item-hui" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="var(--ink-primary)" stop-opacity="0.58"/>
        <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0.82"/>
      </linearGradient>

      <linearGradient id="wc-diorama-item-duan-body" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="var(--ink-primary)" stop-opacity="0.24"/>
        <stop offset="58%" stop-color="var(--ink-primary)" stop-opacity="0.36"/>
        <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0.5"/>
      </linearGradient>

      <radialGradient id="wc-diorama-item-duan-pool" cx="44%" cy="42%" r="58%">
        <stop offset="0%" stop-color="var(--ink-primary)" stop-opacity="0.88"/>
        <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0.52"/>
      </radialGradient>

      <linearGradient id="wc-diorama-item-rest" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="var(--seal-red-deep)" stop-opacity="0.44"/>
        <stop offset="55%" stop-color="var(--ink-primary)" stop-opacity="0.56"/>
        <stop offset="100%" stop-color="var(--gold)" stop-opacity="0.36"/>
      </linearGradient>

      <linearGradient id="wc-diorama-item-xuan" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.16"/>
        <stop offset="55%" stop-color="var(--paper-card)" stop-opacity="0.96"/>
        <stop offset="100%" stop-color="var(--gold)" stop-opacity="0.1"/>
      </linearGradient>

      <linearGradient id="wc-diorama-item-jade" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="var(--jade)" stop-opacity="0.32"/>
        <stop offset="52%" stop-color="var(--jade)" stop-opacity="0.52"/>
        <stop offset="100%" stop-color="var(--jade)" stop-opacity="0.34"/>
      </linearGradient>

      <linearGradient id="wc-diorama-item-brush-shaft" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.42"/>
        <stop offset="55%" stop-color="var(--gold)" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="var(--gold)" stop-opacity="0.48"/>
      </linearGradient>

      <linearGradient id="wc-diorama-item-brush-tip" x1="0%" y1="50%" x2="100%" y2="50%">
        <stop offset="0%" stop-color="var(--ink-primary)" stop-opacity="0.92"/>
        <stop offset="65%" stop-color="var(--ink-primary)" stop-opacity="0.48"/>
        <stop offset="100%" stop-color="var(--paper-card)" stop-opacity="0.88"/>
      </linearGradient>

      <linearGradient id="wc-diorama-item-seal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.48"/>
        <stop offset="68%" stop-color="var(--gold)" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="var(--seal-red)" stop-opacity="0.26"/>
      </linearGradient>

      <linearGradient id="wc-diorama-item-ge" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="var(--jade)" stop-opacity="0.22"/>
        <stop offset="52%" stop-color="var(--gold)" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="var(--jade)" stop-opacity="0.36"/>
      </linearGradient>

      <radialGradient id="wc-diorama-item-fan" cx="50%" cy="88%" r="76%">
        <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.12"/>
        <stop offset="60%" stop-color="var(--gold)" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="var(--gold)" stop-opacity="0.38"/>
      </radialGradient>

      <clipPath id="wc-diorama-win-clip">
        ${renderWindowClipShape(tier)}
      </clipPath>
    </defs>
  `;
}

function renderWindowClipShape(tier: StudySceneTier): string {
  switch (tier) {
    case 0:
      return '<rect x="194" y="16" width="372" height="122" rx="6"/>';
    case 1:
      return '<path d="M214 16H546L570 40V114L546 138H214L190 114V40Z"/>';
    case 2:
      return '<path d="M208 16H552V28H568V124H552V138H208V124H192V28H208Z"/>';
    case 3:
      return '<path d="M190 138V54Q190 16 232 16H528Q570 16 570 54V138Z"/>';
  }
}

function renderStudioWall(tier: StudySceneTier): string {
  const pillarTone = tier >= 2 ? 'var(--seal-red-deep)' : 'var(--ink-primary)';
  const pillarOpacity = tier >= 2 ? '0.16' : '0.1';

  return `
    <g class="diorama-wall-layer">
      <rect x="0" y="0" width="760" height="148" fill="url(#wc-diorama-wall)"/>

      <!-- 素壁竖向木构壁柱与顶梁 -->
      <rect x="0" y="0" width="760" height="10" fill="${pillarTone}" fill-opacity="${pillarOpacity}"/>
      <line x1="0" y1="10" x2="760" y2="10" stroke="var(--ink-primary)" stroke-opacity="0.24" stroke-width="1"/>
      <rect x="174" y="10" width="9" height="134" fill="${pillarTone}" fill-opacity="${pillarOpacity}"/>
      <rect x="577" y="10" width="9" height="134" fill="${pillarTone}" fill-opacity="${pillarOpacity}"/>
      <line x1="174" y1="10" x2="174" y2="144" stroke="var(--ink-primary)" stroke-opacity="0.22" stroke-width="1"/>
      <line x1="183" y1="10" x2="183" y2="144" stroke="var(--ink-primary)" stroke-opacity="0.28" stroke-width="1"/>
      <line x1="577" y1="10" x2="577" y2="144" stroke="var(--ink-primary)" stroke-opacity="0.28" stroke-width="1"/>
      <line x1="586" y1="10" x2="586" y2="144" stroke="var(--ink-primary)" stroke-opacity="0.22" stroke-width="1"/>

      <!-- 左壁极淡竹纸裱纹 -->
      <line x1="92" y1="10" x2="92" y2="142" stroke="var(--ink-primary)" stroke-opacity="0.05" stroke-width="1"/>
      <line x1="668" y1="10" x2="668" y2="142" stroke="var(--ink-primary)" stroke-opacity="0.05" stroke-width="1"/>

      ${renderRightWallAccent(tier)}
    </g>
  `;
}

/** 右上墙面随文阶进阶的典雅装饰（避开下方折扇区 y:112..188） */
function renderRightWallAccent(tier: StudySceneTier): string {
  switch (tier) {
    case 0:
      // 竹篱茅舍：一束素雅悬垂短竹帘影与轻风疏叶
      return `
        <g opacity="0.68">
          <line x1="612" y1="16" x2="728" y2="16" stroke="var(--ink-primary)" stroke-opacity="0.46" stroke-width="2" stroke-linecap="round"/>
          <path d="M620 16v28M638 16v32M656 16v26M674 16v30M692 16v28M710 16v24M722 16v20" stroke="var(--gold)" stroke-opacity="0.34" stroke-width="1"/>
          <path d="M614 28h112M616 38h104" stroke="var(--ink-primary)" stroke-opacity="0.18" stroke-width="0.9"/>
          <path d="M636 62c14-6 26-4 38 4M654 58c10-10 22-14 34-12" stroke="var(--jade)" stroke-opacity="0.2" stroke-width="1.2" stroke-linecap="round"/>
        </g>
      `;
    case 1:
      // 江南水阁：一幅淡墨远山小挂轴
      return `
        <g>
          <line x1="642" y1="18" x2="704" y2="18" stroke="var(--ink-primary)" stroke-opacity="0.58" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="640" cy="18" r="2.2" fill="var(--jade)" fill-opacity="0.65"/>
          <circle cx="706" cy="18" r="2.2" fill="var(--jade)" fill-opacity="0.65"/>
          <rect x="648" y="20" width="50" height="72" rx="1.5" fill="var(--paper-card)" stroke="var(--ink-primary)" stroke-opacity="0.34" stroke-width="1"/>
          <rect x="653" y="26" width="40" height="58" fill="var(--gold)" fill-opacity="0.08" stroke="var(--ink-primary)" stroke-opacity="0.18" stroke-width="0.7"/>
          <path d="M655 70c8-12 16-14 23-6 5 5 9 2 14-8v26h-37z" fill="var(--jade)" fill-opacity="0.2"/>
          <path d="M658 52c6-4 12-5 19-2" stroke="var(--ink-primary)" stroke-opacity="0.36" stroke-width="1" stroke-linecap="round"/>
          <rect x="684" y="32" width="4" height="4" rx="0.5" fill="var(--seal-red)" fill-opacity="0.7"/>
          <line x1="642" y1="92" x2="704" y2="92" stroke="var(--ink-primary)" stroke-opacity="0.58" stroke-width="2.6" stroke-linecap="round"/>
        </g>
      `;
    case 2:
      // 翰林书院：紫檀多宝小壁架与朱砂小匾
      return `
        <g>
          <rect x="614" y="22" width="108" height="24" rx="3" fill="var(--seal-red-deep)" fill-opacity="0.16" stroke="var(--gold)" stroke-opacity="0.58" stroke-width="1.2"/>
          <rect x="618" y="26" width="100" height="16" rx="1.5" stroke="var(--gold)" stroke-opacity="0.36" stroke-width="0.8"/>
          <circle cx="634" cy="34" r="3" fill="var(--seal-red)" fill-opacity="0.68"/>
          <path d="M648 34h46M656 30h30M656 38h30" stroke="var(--ink-primary)" stroke-opacity="0.38" stroke-width="1.05" stroke-linecap="round"/>
          <path d="M622 58h92v34h-92z" stroke="var(--ink-primary)" stroke-opacity="0.28" stroke-width="1.1"/>
          <path d="M668 58v34M622 75h46" stroke="var(--ink-primary)" stroke-opacity="0.22" stroke-width="0.95"/>
          <!-- 小梅瓶剪影 -->
          <path d="M642 74c-4-4-5-9-2-12h10c3 3 2 8-2 12h-6z" fill="var(--jade)" fill-opacity="0.32" stroke="var(--ink-primary)" stroke-opacity="0.45" stroke-width="0.9"/>
          <!-- 线装典籍叠放 -->
          <rect x="676" y="83" width="30" height="5" rx="1" fill="var(--indigo)" fill-opacity="0.3" stroke="var(--ink-primary)" stroke-opacity="0.4" stroke-width="0.8"/>
          <rect x="679" y="77" width="26" height="5" rx="1" fill="var(--gold)" fill-opacity="0.28" stroke="var(--ink-primary)" stroke-opacity="0.4" stroke-width="0.8"/>
        </g>
      `;
    case 3:
      // 蓬莱芸阁：祥云鎏金宫灯与流苏
      return `
        <g>
          <path d="M604 10c14 10 34 14 60 12 28-2 52-4 80-12" stroke="var(--gold)" stroke-opacity="0.44" stroke-width="1.3" stroke-linecap="round"/>
          <line x1="674" y1="12" x2="674" y2="28" stroke="var(--gold)" stroke-opacity="0.72" stroke-width="1.4"/>
          <circle cx="674" cy="54" r="30" fill="url(#wc-diorama-moon-glow)"/>
          <!-- 六角仙宫纱灯 -->
          <path d="M658 32h32l8 16-8 20h-32l-8-20 8-16z" fill="var(--paper-card)" fill-opacity="0.85"/>
          <path d="M658 32h32l8 16-8 20h-32l-8-20 8-16z" fill="var(--gold)" fill-opacity="0.24" stroke="var(--gold)" stroke-opacity="0.78" stroke-width="1.3" stroke-linejoin="round"/>
          <path d="M666 32v36M682 32v36M654 48h40" stroke="var(--gold)" stroke-opacity="0.48" stroke-width="0.9"/>
          <circle cx="674" cy="48" r="5" fill="var(--seal-red)" fill-opacity="0.42"/>
          <path d="M656 28h36l-4 4h-28l-4-4zM660 68h28l-4 4h-20l-4-4z" fill="var(--seal-red-deep)" fill-opacity="0.52"/>
          <path d="M674 72v18M670 78l4 14 4-14" stroke="var(--seal-red)" stroke-opacity="0.68" stroke-width="1.15" stroke-linecap="round"/>
        </g>
      `;
  }
}

function renderWindowInteractiveLayer(stage: StudySceneStage): string {
  const vista = renderWindowVista(stage.tier);
  const frame = renderWindowFrame(stage.tier);

  return `
    <g
      class="diorama-item diorama-window is-clickable"
      data-scene-ambience="window"
      role="button"
      tabindex="0"
      aria-label="赏玩窗外景致：${escapeHtml(stage.name)}"
      style="transform-box: fill-box; transform-origin: 50% 50%;"
    >
      <title>${escapeHtml(stage.name)} · ${escapeHtml(stage.subtitle)}（点击赏玩窗外景致）</title>
      <g clip-path="url(#wc-diorama-win-clip)">
        <rect x="186" y="14" width="388" height="128" fill="var(--paper-card)"/>
        <rect x="186" y="14" width="388" height="128" fill="url(#wc-diorama-sky)"/>
        ${vista}
      </g>
      ${frame}
      <!-- 透明点击热区，确保窗内云月山水皆可顺手轻触 -->
      <rect x="190" y="16" width="380" height="122" fill="var(--paper-bg)" fill-opacity="0.001"/>
    </g>
  `;
}

function renderWindowVista(tier: StudySceneTier): string {
  switch (tier) {
    case 0:
      return renderVistaBambooCottage();
    case 1:
      return renderVistaJiangnanPavilion();
    case 2:
      return renderVistaHanlinAcademy();
    case 3:
      return renderVistaPenglaiPavilion();
  }
}

/** 阶景 0：竹篱茅舍 — 疏竹清风、茅檐篱影与清月淡岚 */
function renderVistaBambooCottage(): string {
  return `
    <g>
      <!-- 淡日清月与轻岚 -->
      <circle cx="436" cy="52" r="34" fill="url(#wc-diorama-moon-glow)"/>
      <circle cx="436" cy="52" r="13.5" fill="var(--paper-card)" fill-opacity="0.82" stroke="var(--gold)" stroke-opacity="0.46" stroke-width="1"/>
      <path d="M210 108c46-24 94-28 144-12 44 14 88 8 136-18 28-15 56-16 84-2v62H210z" fill="url(#wc-diorama-hill-far)"/>
      <path d="M250 116c56-10 116-12 178-2 40 6 82 5 122-6" stroke="url(#wc-diorama-mist)" stroke-width="14" stroke-linecap="round"/>

      <!-- 窗底低矮编竹篱笆 -->
      <g stroke="var(--gold)" stroke-opacity="0.42" stroke-width="1.35" stroke-linecap="round">
        <line x1="196" y1="122" x2="564" y2="122"/>
        <line x1="196" y1="131" x2="564" y2="131"/>
        <path d="M214 114l14 24M244 114l14 24M274 114l14 24M304 114l14 24M456 114l-14 24M486 114l-14 24M516 114l-14 24M546 114l-14 24" stroke-opacity="0.32"/>
      </g>

      <!-- 左侧翠竹三竿（风拂微斜） -->
      <g stroke-linecap="round">
        <path d="M242 138c6-38 14-76 28-114" stroke="var(--jade)" stroke-opacity="0.62" stroke-width="2.6"/>
        <path d="M266 138c3-34 8-68 18-100" stroke="var(--bamboo)" stroke-opacity="0.52" stroke-width="2"/>
        <path d="M222 138c2-28 6-54 14-82" stroke="var(--jade)" stroke-opacity="0.4" stroke-width="1.6"/>
        <!-- 竹节 -->
        <path d="M249 98h7M256 68h7M264 42h6M271 102h6M277 72h6" stroke="var(--ink-primary)" stroke-opacity="0.42" stroke-width="1.15"/>
        <!-- 经典“个”“介”字形工笔竹叶 -->
        <g fill="var(--jade)" fill-opacity="0.46">
          <path d="M266 46c16-10 34-12 52-8-14 8-30 14-48 16l-4-8z"/>
          <path d="M264 48c-14-4-28 2-40 12 14-2 28-2 42-4l-2-8z"/>
          <path d="M258 70c18-6 36-4 52 4-16 2-32 4-50 4l-2-8z"/>
          <path d="M254 72c-16 4-30 14-40 26 14-6 28-12 42-18l-2-8z"/>
          <path d="M279 76c14-10 28-14 44-12-12 8-26 14-42 18l-2-6z"/>
          <path d="M274 102c18-2 34 2 48 10-16 0-32 0-48-4v-6z"/>
        </g>
      </g>

      <!-- 右侧疏竹两竿呼应 -->
      <g stroke-linecap="round">
        <path d="M518 138c-6-36-14-72-26-108" stroke="var(--jade)" stroke-opacity="0.54" stroke-width="2.3"/>
        <path d="M538 138c-3-28-8-58-16-86" stroke="var(--bamboo)" stroke-opacity="0.42" stroke-width="1.7"/>
        <path d="M506 94h7M498 64h6" stroke="var(--ink-primary)" stroke-opacity="0.38" stroke-width="1.1"/>
        <g fill="var(--bamboo)" fill-opacity="0.42">
          <path d="M498 62c-18-8-36-8-52-2 16 4 32 8 48 10l4-8z"/>
          <path d="M500 66c16-4 32 0 44 10-14-2-28-2-44-2v-8z"/>
          <path d="M508 92c-16 2-30 10-42 20 14-4 28-8 42-12v-8z"/>
        </g>
      </g>

      <!-- 左上角斜垂茅草屋檐 -->
      <path d="M188 14h118c-16 14-40 24-72 28-18 2-34 1-46-2V14z" fill="var(--gold)" fill-opacity="0.28" stroke="var(--ink-primary)" stroke-opacity="0.44" stroke-width="1.1"/>
      <path d="M204 16l-10 22M222 16l-12 24M242 16l-14 24M262 16l-14 22M280 16l-12 18" stroke="var(--ink-primary)" stroke-opacity="0.26" stroke-width="1" stroke-linecap="round"/>

      <!-- 清风两缕与零星飘叶 -->
      <path d="M332 62c22-6 44-5 66 2M352 78c18-4 36-3 52 2" stroke="var(--ink-primary)" stroke-opacity="0.16" stroke-width="1.1" stroke-linecap="round"/>
      <ellipse cx="378" cy="54" rx="4.5" ry="1.6" transform="rotate(-18 378 54)" fill="var(--jade)" fill-opacity="0.5"/>
    </g>
  `;
}

/** 阶景 1：江南水阁 — 烟雨远山、石拱画桥、细柳垂丝与乌篷扁舟 */
function renderVistaJiangnanPavilion(): string {
  return `
    <g>
      <!-- 烟雨远山层叠与淡月 -->
      <circle cx="486" cy="44" r="30" fill="url(#wc-diorama-moon-glow)"/>
      <circle cx="486" cy="44" r="11" fill="var(--paper-card)" fill-opacity="0.78" stroke="var(--gold)" stroke-opacity="0.42" stroke-width="0.9"/>
      <path d="M188 94c34-26 68-34 106-18 34 14 66 10 100-14 34-24 68-24 104-6 26 13 52 10 76-4v48H188z" fill="url(#wc-diorama-hill-far)"/>
      <path d="M226 100c36-18 72-20 112-6 34 12 68 8 104-12 36-20 74-18 112 0v22H226z" fill="url(#wc-diorama-hill-near)" opacity="0.65"/>

      <!-- 江南碧波水面 -->
      <rect x="188" y="98" width="384" height="42" fill="url(#wc-diorama-water)"/>
      <path d="M214 112h62M392 114h84M286 128h118M452 126h78" stroke="var(--paper-card)" stroke-opacity="0.55" stroke-width="1.1" stroke-linecap="round"/>
      <path d="M236 106c42-6 86-6 130 0M418 103c44-5 88-5 130 2" stroke="url(#wc-diorama-mist)" stroke-width="10" stroke-linecap="round"/>

      <!-- 石拱画桥与水中倒影 -->
      <g>
        <path d="M254 104c18-24 44-34 72-34s54 10 72 34h-22c-12-16-30-23-50-23s-38 7-50 23h-22z" fill="var(--paper-card)" fill-opacity="0.9" stroke="var(--ink-primary)" stroke-opacity="0.68" stroke-width="1.25" stroke-linejoin="round"/>
        <!-- 桥栏望柱 -->
        <path d="M266 92c16-18 38-26 60-26s44 8 60 26" stroke="var(--ink-primary)" stroke-opacity="0.55" stroke-width="1.1" stroke-linecap="round"/>
        <path d="M286 78v8M306 70v8M326 67v8M346 70v8M366 78v8" stroke="var(--ink-primary)" stroke-opacity="0.5" stroke-width="1.15" stroke-linecap="round"/>
        <!-- 拱洞水波倒影 -->
        <path d="M278 106c12 12 28 17 48 17s36-5 48-17" stroke="var(--ink-primary)" stroke-opacity="0.2" stroke-width="1.2" stroke-dasharray="6 4"/>
      </g>

      <!-- 右侧水面乌篷扁舟 -->
      <g>
        <path d="M430 116c16 8 44 8 64-1-6 9-18 13-34 13-16 0-26-4-30-12z" fill="var(--ink-primary)" fill-opacity="0.62" stroke="var(--ink-primary)" stroke-opacity="0.8" stroke-width="1.1" stroke-linejoin="round"/>
        <path d="M446 116c4-9 12-12 22-12 8 0 15 3 18 11" fill="var(--gold)" fill-opacity="0.34" stroke="var(--ink-primary)" stroke-opacity="0.72" stroke-width="1.15"/>
        <path d="M456 105v11M468 105v11" stroke="var(--ink-primary)" stroke-opacity="0.36" stroke-width="0.8"/>
        <line x1="422" y1="112" x2="438" y2="122" stroke="var(--ink-primary)" stroke-opacity="0.62" stroke-width="1.15" stroke-linecap="round"/>
        <path d="M434 131c16 2 34 2 52-1" stroke="var(--ink-primary)" stroke-opacity="0.22" stroke-width="1" stroke-linecap="round"/>
      </g>

      <!-- 岸边细柳垂丝（左垂与右拂） -->
      <g stroke="var(--jade)" stroke-linecap="round">
        <path d="M188 26c26 6 50 16 70 30" stroke-opacity="0.54" stroke-width="1.8"/>
        <path d="M214 35c-4 18-6 36-4 54M228 40c-2 20-2 38 2 56M242 46c0 18 2 34 6 48M256 54c2 14 5 26 10 38" stroke-opacity="0.46" stroke-width="1.1"/>
        <path d="M572 24c-24 6-46 16-64 28" stroke-opacity="0.46" stroke-width="1.6"/>
        <path d="M548 32c2 18 2 36-2 52M532 39c0 16-2 32-6 46M518 46c-2 14-4 26-8 36" stroke-opacity="0.4" stroke-width="1.05"/>
      </g>

      <!-- 江南细雨微斜银丝 -->
      <g stroke="var(--indigo)" stroke-opacity="0.16" stroke-width="0.9" stroke-linecap="round">
        <line x1="292" y1="24" x2="282" y2="48"/>
        <line x1="348" y1="20" x2="338" y2="44"/>
        <line x1="408" y1="26" x2="398" y2="52"/>
        <line x1="454" y1="22" x2="444" y2="46"/>
        <line x1="382" y1="54" x2="374" y2="74"/>
      </g>
    </g>
  `;
}

/** 阶景 2：翰林书院 — 书院飞檐、丹枫苍松与云间双鹤 */
function renderVistaHanlinAcademy(): string {
  return `
    <g>
      <!-- 金晖朗日与轻云 -->
      <circle cx="382" cy="54" r="38" fill="url(#wc-diorama-moon-glow)"/>
      <circle cx="382" cy="54" r="14" fill="var(--gold)" fill-opacity="0.22" stroke="var(--gold)" stroke-opacity="0.54" stroke-width="1"/>
      <path d="M188 106c42-28 84-38 128-22 36 13 70 8 106-18 38-28 76-28 118-6 12 6 22 10 34 10v68H188z" fill="url(#wc-diorama-hill-far)"/>
      <path d="M236 86c48-10 96-10 144 0M408 78c46-8 92-8 136 2" stroke="url(#wc-diorama-mist)" stroke-width="12" stroke-linecap="round"/>

      <!-- 远处书院重檐翘角飞檐 -->
      <g>
        <!-- 上层飞檐 -->
        <path d="M440 76c16-10 32-16 46-22 14 6 30 12 46 22-14-3-30-4-46-4s-32 1-46 4z" fill="var(--ink-primary)" fill-opacity="0.62" stroke="var(--ink-primary)" stroke-opacity="0.8" stroke-width="1.05" stroke-linejoin="round"/>
        <path d="M436 75c4-3 8-4 12-3M536 75c-4-3-8-4-12-3" stroke="var(--gold)" stroke-opacity="0.72" stroke-width="1.2" stroke-linecap="round"/>
        <!-- 阁楼轩窗与下层飞檐 -->
        <rect x="458" y="75" width="56" height="14" fill="var(--paper-card)" fill-opacity="0.88" stroke="var(--ink-primary)" stroke-opacity="0.58" stroke-width="1"/>
        <path d="M470 75v14M486 75v14M502 75v14" stroke="var(--seal-red-deep)" stroke-opacity="0.52" stroke-width="1"/>
        <path d="M430 94c18-6 36-8 56-8s38 2 56 8c-18-1-36-2-56-2s-38 1-56 2z" fill="var(--ink-primary)" fill-opacity="0.58" stroke="var(--ink-primary)" stroke-opacity="0.76" stroke-width="1"/>
        <rect x="448" y="94" width="76" height="30" fill="var(--paper-card)" fill-opacity="0.8" stroke="var(--ink-primary)" stroke-opacity="0.46" stroke-width="1"/>
        <path d="M466 94v30M506 94v30" stroke="var(--seal-red-deep)" stroke-opacity="0.48" stroke-width="1.3"/>
      </g>

      <!-- 左侧丹枫古树（朱红金叶层叠） -->
      <g>
        <path d="M214 138c4-24 12-44 26-62M230 96c16-10 34-14 54-12M224 106c-14-8-24-12-36-12" stroke="var(--ink-primary)" stroke-opacity="0.62" stroke-width="2.4" stroke-linecap="round"/>
        <g fill="var(--seal-red)">
          <ellipse cx="234" cy="68" rx="22" ry="12" fill-opacity="0.34"/>
          <ellipse cx="268" cy="76" rx="20" ry="10" fill-opacity="0.3"/>
          <ellipse cx="212" cy="82" rx="18" ry="10" fill-opacity="0.28"/>
          <ellipse cx="250" cy="58" rx="16" ry="9" fill-opacity="0.38"/>
        </g>
        <g fill="var(--gold)" fill-opacity="0.36">
          <ellipse cx="248" cy="70" rx="12" ry="6"/>
          <ellipse cx="278" cy="82" rx="10" ry="5"/>
        </g>
        <!-- 飘落红枫叶 -->
        <path d="M306 86l3-3 3 3-3 3zM322 104l2.5-2.5 2.5 2.5-2.5 2.5zM292 114l2.5-2.5 2.5 2.5-2.5 2.5z" fill="var(--seal-red)" fill-opacity="0.6"/>
      </g>

      <!-- 右上劲拔苍松一枝 -->
      <g>
        <path d="M570 36c-22 6-42 16-62 30-14 10-28 14-42 12" stroke="var(--ink-primary)" stroke-opacity="0.58" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M524 56c-12-10-26-14-40-12" stroke="var(--ink-primary)" stroke-opacity="0.48" stroke-width="1.4" stroke-linecap="round"/>
        <g fill="var(--jade)" fill-opacity="0.38" stroke="var(--jade)" stroke-opacity="0.56" stroke-width="0.9">
          <ellipse cx="482" cy="44" rx="16" ry="6"/>
          <ellipse cx="520" cy="50" rx="18" ry="6.5"/>
          <ellipse cx="468" cy="72" rx="14" ry="5"/>
          <ellipse cx="548" cy="40" rx="16" ry="6"/>
        </g>
      </g>

      <!-- 云间翩然双鹤（工笔墨羽与丹顶） -->
      <g>
        <!-- 前鹤（大） -->
        <path d="M342 64c10-12 22-16 32-8-10-2-20 2-32 8z" fill="var(--paper-card)" stroke="var(--ink-primary)" stroke-opacity="0.72" stroke-width="1.1" stroke-linejoin="round"/>
        <path d="M342 64c-12-10-24-12-34-4 12-1 22 1 34 4z" fill="var(--paper-card)" stroke="var(--ink-primary)" stroke-opacity="0.72" stroke-width="1.1" stroke-linejoin="round"/>
        <path d="M332 65c8 2 18 1 26-2" stroke="var(--ink-primary)" stroke-opacity="0.76" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M358 63l7-2" stroke="var(--gold)" stroke-opacity="0.88" stroke-width="1.15" stroke-linecap="round"/>
        <circle cx="357.5" cy="61.6" r="1.4" fill="var(--seal-red)" fill-opacity="0.88"/>
        <path d="M332 65l-12 4" stroke="var(--ink-primary)" stroke-opacity="0.65" stroke-width="1.1" stroke-linecap="round"/>

        <!-- 后鹤（远） -->
        <path d="M398 44c7-8 15-10 22-5-7-1-14 1-22 5z" fill="var(--paper-card)" stroke="var(--ink-primary)" stroke-opacity="0.62" stroke-width="0.95" stroke-linejoin="round"/>
        <path d="M398 44c-8-7-16-8-23-2 8-1 15 0 23 2z" fill="var(--paper-card)" stroke="var(--ink-primary)" stroke-opacity="0.62" stroke-width="0.95" stroke-linejoin="round"/>
        <circle cx="408" cy="42.5" r="1.1" fill="var(--seal-red)" fill-opacity="0.82"/>
      </g>
    </g>
  `;
}

/** 阶景 3：蓬莱芸阁 — 云海仙山层峦、瑞云皓月与金星淡霭 */
function renderVistaPenglaiPavilion(): string {
  return `
    <g>
      <!-- 璀璨金星淡霭 -->
      <g fill="var(--gold)">
        <path d="M242 36l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill-opacity="0.78"/>
        <path d="M312 28l1.2 3.2 3.2 1.2-3.2 1.2-1.2 3.2-1.2-3.2-3.2-1.2 3.2-1.2z" fill-opacity="0.68"/>
        <path d="M466 30l1.6 4.2 4.2 1.6-4.2 1.6-1.6 4.2-1.6-4.2-4.2-1.6 4.2-1.6z" fill-opacity="0.82"/>
        <path d="M524 44l1.2 3.2 3.2 1.2-3.2 1.2-1.2 3.2-1.2-3.2-3.2-1.2 3.2-1.2z" fill-opacity="0.66"/>
        <circle cx="274" cy="46" r="1.4" fill-opacity="0.58"/>
        <circle cx="342" cy="34" r="1.2" fill-opacity="0.52"/>
        <circle cx="430" cy="36" r="1.3" fill-opacity="0.58"/>
        <circle cx="504" cy="32" r="1.1" fill-opacity="0.5"/>
      </g>

      <!-- 朗润皓月与多重清辉 -->
      <circle cx="380" cy="48" r="46" fill="url(#wc-diorama-moon-glow)"/>
      <circle cx="380" cy="48" r="24" fill="var(--gold)" fill-opacity="0.1" stroke="var(--gold)" stroke-opacity="0.34" stroke-width="0.9" stroke-dasharray="3 3"/>
      <circle cx="380" cy="48" r="16" fill="var(--paper-card)" fill-opacity="0.92" stroke="var(--gold)" stroke-opacity="0.64" stroke-width="1.2"/>

      <!-- 远景蓬莱层峦仙山（青绿描金勾线） -->
      <path d="M190 124L244 64l34 26 42-38 38 34 32-18 44 26 48-44 38 28 32-16 20 26v46H190z" fill="url(#wc-diorama-hill-far)"/>
      <path d="M214 128L278 72l36 28 52-42 46 38 42-22 46 32 42-24 28 24v32H214z" fill="url(#wc-diorama-hill-near)" opacity="0.72"/>
      <!-- 山脊淡金勾线 -->
      <path d="M244 64l18 14M320 52l22 20M482 50l20 15M366 58l24 20" stroke="var(--gold)" stroke-opacity="0.48" stroke-width="1.15" stroke-linecap="round"/>

      <!-- 仙山绝顶微型蓬莱亭影 -->
      <g>
        <path d="M471 50c4-4 8-7 11-9 3 2 7 5 11 9h-22z" fill="var(--ink-primary)" fill-opacity="0.64"/>
        <path d="M475 50v7M489 50v7M473 57h18" stroke="var(--gold)" stroke-opacity="0.72" stroke-width="1"/>
      </g>

      <!-- 远天飞鹤剪影 -->
      <path d="M342 52c4-4 8-5 12-2 4-3 8-2 12 2" stroke="var(--ink-primary)" stroke-opacity="0.52" stroke-width="1.15" stroke-linecap="round"/>

      <!-- 缭绕瑞云与仙山云海 -->
      <path d="M188 106c26-10 52-8 76 2 22-12 50-12 74 0 26-14 58-14 86 0 26-12 54-10 78 2 22-10 46-10 68 0v28H188z" fill="var(--paper-card)" fill-opacity="0.72"/>
      <path d="M188 118c30-10 60-10 90 0 28-10 58-10 88 0 32-12 64-12 96 0 28-10 56-8 84 2 8-4 16-4 24-2v20H188z" fill="var(--paper-card)" fill-opacity="0.88"/>
      <!-- 瑞云如意卷尾金线 -->
      <path d="M224 114c18-5 36-5 54 0 8 2 14-1 14-5s-5-6-10-4M448 112c18-5 38-5 56 0 8 2 13-1 13-5s-5-6-10-4M326 126c34-6 70-6 106 0" stroke="var(--gold)" stroke-opacity="0.46" stroke-width="1.15" stroke-linecap="round"/>
    </g>
  `;
}

/** 四重书斋古典花窗边框（月亮窗 / 六角花窗 / 翰林步步锦 / 蓬莱仙窗） */
function renderWindowFrame(tier: StudySceneTier): string {
  switch (tier) {
    case 0:
      // 竹篱茅舍：素木月洞窗与左右疏竹竖棂
      return `
        <g pointer-events="none">
          <rect x="194" y="16" width="372" height="122" rx="6" stroke="var(--ink-primary)" stroke-opacity="0.56" stroke-width="2.4"/>
          <rect x="198" y="20" width="364" height="114" rx="4" stroke="var(--gold)" stroke-opacity="0.34" stroke-width="1"/>
          <!-- 中央素木月亮窗环 -->
          <circle cx="380" cy="77" r="56" stroke="var(--ink-primary)" stroke-opacity="0.58" stroke-width="2.6"/>
          <circle cx="380" cy="77" r="52.5" stroke="var(--gold)" stroke-opacity="0.36" stroke-width="1"/>
          <!-- 左右竹木竖棂与承接横档 -->
          <path d="M254 18v118M288 18v118M472 18v118M506 18v118" stroke="var(--ink-primary)" stroke-opacity="0.32" stroke-width="1.4"/>
          <path d="M196 58H327M433 58H564M196 98H328M432 98H564" stroke="var(--ink-primary)" stroke-opacity="0.26" stroke-width="1.15"/>
        </g>
      `;
    case 1:
      // 江南水阁：苏式六角/八角花窗与冰裂角棂
      return `
        <g pointer-events="none">
          <path d="M214 16H546L570 40V114L546 138H214L190 114V40Z" stroke="var(--ink-primary)" stroke-opacity="0.62" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M218 20H542L565 43V111L542 134H218L195 111V43Z" stroke="var(--gold)" stroke-opacity="0.44" stroke-width="1.1" stroke-linejoin="round"/>
          <!-- 左右六角棂格装饰（居中承接，中央留白赏桥舟） -->
          <path d="M254 20v114M506 20v114" stroke="var(--ink-primary)" stroke-opacity="0.44" stroke-width="1.6"/>
          <path d="M206 61l16-14h16l16 14v32l-16 14h-16l-16-14z" stroke="var(--ink-primary)" stroke-opacity="0.38" stroke-width="1.15" stroke-linejoin="round"/>
          <path d="M506 61l16-14h16l16 14v32l-16 14h-16l-16-14z" stroke="var(--ink-primary)" stroke-opacity="0.38" stroke-width="1.15" stroke-linejoin="round"/>
          <path d="M195 77h11M554 77h11M230 20v27M230 107v27M530 20v27M530 107v27" stroke="var(--ink-primary)" stroke-opacity="0.32" stroke-width="1.1"/>
        </g>
      `;
    case 2:
      // 翰林书院：委角亚字步步锦雕花窗
      return `
        <g pointer-events="none">
          <path d="M208 16H552V28H568V124H552V138H208V124H192V28H208Z" stroke="var(--seal-red-deep)" stroke-opacity="0.58" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M212 20H548V32H564V120H548V134H212V120H196V32H212Z" stroke="var(--gold)" stroke-opacity="0.56" stroke-width="1.15" stroke-linejoin="round"/>
          <!-- 四角步步锦回纹角饰 -->
          <path d="M212 44h24v-24M224 44v-12h12M548 44h-24v-24M536 44v-12h-12" stroke="var(--gold)" stroke-opacity="0.52" stroke-width="1.1"/>
          <path d="M212 108h24v24M224 108v12h12M548 108h-24v24M536 108v12h-12" stroke="var(--gold)" stroke-opacity="0.52" stroke-width="1.1"/>
          <path d="M248 20v114M512 20v114" stroke="var(--ink-primary)" stroke-opacity="0.34" stroke-width="1.4"/>
        </g>
      `;
    case 3:
      // 蓬莱芸阁：重檐月洞鎏金花窗与祥云挂落
      return `
        <g pointer-events="none">
          <path d="M190 138V54Q190 16 232 16H528Q570 16 570 54V138Z" stroke="var(--gold)" stroke-opacity="0.72" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M195 134V55Q195 21 233 21H527Q565 21 565 55V134Z" stroke="var(--ink-primary)" stroke-opacity="0.46" stroke-width="1.2"/>
          <!-- 中央仙月虚环 -->
          <circle cx="380" cy="79" r="57" stroke="var(--gold)" stroke-opacity="0.46" stroke-width="1.5"/>
          <!-- 左右檐角祥云镂空挂落 -->
          <path d="M200 44c14-12 32-16 54-12 10 2 16 8 12 14-4 5-14 4-16-2" stroke="var(--gold)" stroke-opacity="0.58" stroke-width="1.35" stroke-linecap="round"/>
          <path d="M560 44c-14-12-32-16-54-12-10 2-16 8-12 14 4 5 14 4 16-2" stroke="var(--gold)" stroke-opacity="0.58" stroke-width="1.35" stroke-linecap="round"/>
          <path d="M244 22v112M516 22v112" stroke="var(--gold)" stroke-opacity="0.32" stroke-width="1.2"/>
        </g>
      `;
  }
}

/** 前景宋式紫檀/花梨长书案（横贯画幅下半部，带攒边线脚、牙板与微投影） */
function renderSongDesk(tier: StudySceneTier): string {
  const accentStroke = tier >= 2 ? 'var(--gold)' : 'var(--ink-primary)';
  const accentOpacity = tier >= 2 ? '0.44' : '0.24';

  return `
    <g class="diorama-desk-layer">
      <!-- 窗台压条与案后微阴影 -->
      <rect x="0" y="138" width="760" height="5" fill="var(--ink-primary)" fill-opacity="0.1"/>
      <line x1="0" y1="142" x2="760" y2="142" stroke="var(--ink-primary)" stroke-opacity="0.26" stroke-width="1"/>

      <!-- 书案桌面主体（透视梯形） -->
      <path d="M26 142H734L756 206H4L26 142Z" fill="var(--paper-card)"/>
      <path d="M26 142H734L756 206H4L26 142Z" fill="url(#wc-diorama-desk-top)" stroke="var(--ink-primary)" stroke-opacity="0.62" stroke-width="1.5" stroke-linejoin="round"/>

      <!-- 宋式攒边打槽装板线脚 -->
      <path d="M40 148H720L736 199H24L40 148Z" stroke="${accentStroke}" stroke-opacity="${accentOpacity}" stroke-width="1" stroke-linejoin="round"/>

      <!-- 温润花梨木纹微线 -->
      <path d="M68 158c112-2 238 2 372-1 88-2 174 0 248 2" stroke="var(--ink-primary)" stroke-opacity="0.06" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M48 178c140 2 292-2 448 1 78 1 154 0 218-2" stroke="var(--gold)" stroke-opacity="0.1" stroke-width="1.1" stroke-linecap="round"/>
      <path d="M36 194c164-1 334 2 508 0 64-1 124 0 180 1" stroke="var(--ink-primary)" stroke-opacity="0.07" stroke-width="1" stroke-linecap="round"/>

      <!-- 书案冰盘沿与牙板 -->
      <rect x="4" y="206" width="752" height="9" rx="1.5" fill="var(--paper-card)"/>
      <rect x="4" y="206" width="752" height="9" rx="1.5" fill="url(#wc-diorama-desk-apron)" stroke="var(--ink-primary)" stroke-opacity="0.64" stroke-width="1.35"/>
      <line x1="10" y1="210.5" x2="750" y2="210.5" stroke="var(--gold)" stroke-opacity="0.34" stroke-width="0.9"/>

      <!-- 案下牙条与云纹角牙 -->
      <rect x="34" y="215" width="692" height="9" fill="var(--ink-primary)" fill-opacity="0.16" stroke="var(--ink-primary)" stroke-opacity="0.46" stroke-width="1.1"/>
      <path d="M34 215v15M58 215v15M702 215v15M726 215v15" stroke="var(--ink-primary)" stroke-opacity="0.56" stroke-width="1.6"/>
      <path d="M58 224c14 4 28 3 38-5M702 224c-14 4-28 3-38-5" stroke="var(--gold)" stroke-opacity="0.46" stroke-width="1.2" stroke-linecap="round"/>
    </g>
  `;
}

/* ============================================================================
   12 件文房雅器独立精准案头/壁架工笔淡彩图层
   ============================================================================ */

interface ItemVisualSpec {
  readonly auraCx: number;
  readonly auraCy: number;
  readonly auraRx: number;
  readonly auraRy: number;
  readonly hitX: number;
  readonly hitY: number;
  readonly hitW: number;
  readonly hitH: number;
  readonly origin: string;
  readonly artwork: string;
}

function renderStudyItemLayer(id: StudyItemId, isEquipped: boolean): string {
  const def = getStudyItem(id);
  const name = def?.name ?? id;
  const spec = getItemVisualSpec(id);
  const statusText = isEquipped ? '陈设中 · 点击把玩' : '已藏入斋 · 点击把玩';
  const stateClass = isEquipped ? 'is-equipped' : 'is-collected';
  const groupOpacityAttr = isEquipped ? '' : ' opacity="0.78"';

  const auraSvg = isEquipped
    ? `<ellipse class="diorama-equip-aura" cx="${spec.auraCx}" cy="${spec.auraCy}" rx="${spec.auraRx}" ry="${spec.auraRy}" fill="url(#wc-diorama-equip-glow)"/>`
    : '';

  return `
    <g
      class="diorama-item is-clickable ${stateClass}"
      data-scene-item="${id}"
      role="button"
      tabindex="0"
      aria-label="把玩${escapeHtml(name)}"${groupOpacityAttr}
      style="transform-box: fill-box; transform-origin: ${spec.origin};"
    >
      <title>${escapeHtml(name)}（${statusText}）</title>
      ${auraSvg}
      ${spec.artwork}
      <rect x="${spec.hitX}" y="${spec.hitY}" width="${spec.hitW}" height="${spec.hitH}" fill="var(--paper-bg)" fill-opacity="0.001"/>
    </g>
  `;
}

function getItemVisualSpec(id: StudyItemId): ItemVisualSpec {
  switch (id) {
    /** 1. 仲尼式古琴：左壁双木托横挂，七弦十三徽与朱红琴穗 */
    case 'guqin':
      return {
        auraCx: 94,
        auraCy: 68,
        auraRx: 78,
        auraRy: 24,
        hitX: 16,
        hitY: 42,
        hitW: 156,
        hitH: 54,
        origin: '50% 50%',
        artwork: `
          <g>
            <!-- 左壁双琴托木架与墙面投影 -->
            <ellipse cx="94" cy="79" rx="68" ry="5" fill="var(--ink-primary)" fill-opacity="0.09"/>
            <path d="M46 56v24c0 3 4 4 6 2M138 56v24c0 3-4 4-6 2" stroke="var(--ink-primary)" stroke-opacity="0.52" stroke-width="2" stroke-linecap="round"/>
            <!-- 仲尼式琴身（内收颈项与束腰） -->
            <path d="M22 61c8-1.5 16-1.2 22 1 4-4 11-5 20-5h28c4 0 6 3 9 3s5-2.5 9-2.5h28c6 0 11 1.6 15 4v14c-4 2.4-9 4-15 4h-28c-4 0-6-2.5-9-2.5s-5 3-9 3H64c-9 0-16-1-20-5-6 2.2-14 2.5-22 1V61z" fill="var(--paper-card)"/>
            <path d="M22 61c8-1.5 16-1.2 22 1 4-4 11-5 20-5h28c4 0 6 3 9 3s5-2.5 9-2.5h28c6 0 11 1.6 15 4v14c-4 2.4-9 4-15 4h-28c-4 0-6-2.5-9-2.5s-5 3-9 3H64c-9 0-16-1-20-5-6 2.2-14 2.5-22 1V61z" fill="url(#wc-diorama-item-guqin)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.4" stroke-linejoin="round"/>
            <!-- 岳山与龙龈 -->
            <line x1="36" y1="62" x2="36" y2="75" stroke="var(--gold)" stroke-opacity="0.88" stroke-width="1.6" stroke-linecap="round"/>
            <line x1="142" y1="62.5" x2="142" y2="74.5" stroke="var(--gold)" stroke-opacity="0.88" stroke-width="1.5" stroke-linecap="round"/>
            <!-- 七根丝弦 -->
            <path d="M36 63.6h106M36 65.1h106M36 66.6h106M36 68.1h106M36 69.6h106M36 71.1h106M36 72.6h106" stroke="var(--paper-card)" stroke-opacity="0.78" stroke-width="0.6"/>
            <!-- 十三金徽点缀（依古琴泛音疏密分布） -->
            <g fill="var(--gold)">
              <circle cx="44" cy="60.4" r="0.75"/>
              <circle cx="49" cy="60.4" r="0.8"/>
              <circle cx="55" cy="60.4" r="0.85"/>
              <circle cx="62" cy="60.4" r="0.95"/>
              <circle cx="70" cy="60.4" r="1"/>
              <circle cx="79" cy="60.4" r="1.05"/>
              <circle cx="89" cy="60.4" r="1.15"/>
              <circle cx="99" cy="60.4" r="1.05"/>
              <circle cx="108" cy="60.4" r="1"/>
              <circle cx="116" cy="60.4" r="0.95"/>
              <circle cx="123" cy="60.4" r="0.85"/>
              <circle cx="129" cy="60.4" r="0.8"/>
              <circle cx="134" cy="60.4" r="0.75"/>
            </g>
            <!-- 朱红琴穗垂落 -->
            <path d="M153 68c6 2 8 6 7 14" stroke="var(--seal-red)" stroke-opacity="0.82" stroke-width="1.35" stroke-linecap="round"/>
            <circle cx="160" cy="82" r="1.6" fill="var(--gold)" fill-opacity="0.82" stroke="var(--seal-red)" stroke-opacity="0.8" stroke-width="0.8"/>
            <path d="M160 83.5l-2 9M160 83.5l.5 9.5M160 83.5l2.5 8.5" stroke="var(--seal-red)" stroke-opacity="0.72" stroke-width="1" stroke-linecap="round"/>
          </g>
        `,
      };

    /** 2. 嘉定留青笔筒：左后书案，竹节留青与双毫斜倚 */
    case 'bamboo_holder':
      return {
        auraCx: 54,
        auraCy: 174,
        auraRx: 30,
        auraRy: 11,
        hitX: 26,
        hitY: 114,
        hitW: 56,
        hitH: 68,
        origin: '50% 88%',
        artwork: `
          <g>
            <ellipse cx="54" cy="176" rx="22" ry="4.6" fill="var(--ink-primary)" fill-opacity="0.12"/>
            <!-- 筒内双毫与小卷 -->
            <path d="M46 138l-6-17c-.5-1.4.2-2.8 1.5-3.2 1.3-.4 2.7.2 3.1 1.6l6.4 18.6" fill="var(--paper-card)" stroke="var(--ink-primary)" stroke-opacity="0.8" stroke-width="1.25" stroke-linejoin="round"/>
            <path d="M40.5 120.5c-1-2.3-.7-4.5.8-6 1.9 1.1 3.3 2.9 3.7 5.1" fill="var(--ink-primary)" fill-opacity="0.68"/>
            <path d="M58 138l7-16.5c.6-1.3 2-1.8 3.2-1.2 1.2.6 1.7 2 1.1 3.2L62.5 138" fill="var(--gold)" fill-opacity="0.3" stroke="var(--ink-primary)" stroke-opacity="0.8" stroke-width="1.25" stroke-linejoin="round"/>
            <path d="M52 138v-14.5a2.1 2.1 0 0 1 4.2 0V138" fill="var(--paper-card)" stroke="var(--ink-primary)" stroke-opacity="0.7" stroke-width="1.15"/>
            <!-- 笔筒主体 -->
            <path d="M36 138h36v34c0 2.8-8 5-18 5s-18-2.2-18-5v-34z" fill="var(--paper-card)"/>
            <path d="M36 138h36v34c0 2.8-8 5-18 5s-18-2.2-18-5v-34z" fill="url(#wc-diorama-item-bamboo)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.4"/>
            <ellipse cx="54" cy="138" rx="18" ry="4.5" fill="var(--paper-card)" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.35"/>
            <ellipse cx="54" cy="138" rx="13.5" ry="2.6" fill="var(--ink-primary)" fill-opacity="0.2"/>
            <!-- 竹节与留青竹叶刻纹 -->
            <path d="M36.5 156c5.5 2 29.5 2 35 0" stroke="var(--ink-primary)" stroke-opacity="0.54" stroke-width="1.15"/>
            <path d="M46 149c4-3 9-3 13 0M51 164c5-2 10-1 14 2" stroke="var(--jade)" stroke-opacity="0.58" stroke-width="1.1" stroke-linecap="round"/>
            <circle cx="44" cy="166" r="1.8" fill="var(--gold)" fill-opacity="0.46"/>
          </g>
        `,
      };

    /** 3. 钧窑天蓝水丞：左前书案，圆润天青釉、玫瑰窑变与玉勺 */
    case 'jun_waterdropper':
      return {
        auraCx: 110,
        auraCy: 192,
        auraRx: 28,
        auraRy: 10,
        hitX: 84,
        hitY: 156,
        hitW: 52,
        hitH: 44,
        origin: '50% 85%',
        artwork: `
          <g>
            <ellipse cx="110" cy="193" rx="20" ry="4.4" fill="var(--ink-primary)" fill-opacity="0.12"/>
            <!-- 青玉小勺 -->
            <path d="M115 168l10-11c.8-.8 2-.9 2.8-.1.8.8.7 2-.1 2.8l-9.8 10" fill="var(--paper-card)" stroke="var(--ink-primary)" stroke-opacity="0.8" stroke-width="1.25" stroke-linecap="round"/>
            <!-- 圈足与扁腹壶身 -->
            <path d="M99 188h22l-1.4 3.4c-.6.9-4.4 1.5-9.6 1.5s-9-.6-9.6-1.5L99 188z" fill="var(--ink-primary)" fill-opacity="0.24" stroke="var(--ink-primary)" stroke-opacity="0.8" stroke-width="1.2"/>
            <path d="M100 166c-7.5 2.6-12.2 8.4-12.2 14.2 0 7.2 8 11.4 22.2 11.4s22.2-4.2 22.2-11.4c0-5.8-4.7-11.6-12.2-14.2h-20z" fill="var(--paper-card)"/>
            <path d="M100 166c-7.5 2.6-12.2 8.4-12.2 14.2 0 7.2 8 11.4 22.2 11.4s22.2-4.2 22.2-11.4c0-5.8-4.7-11.6-12.2-14.2h-20z" fill="url(#wc-diorama-item-jun-glaze)"/>
            <path d="M100 166c-7.5 2.6-12.2 8.4-12.2 14.2 0 7.2 8 11.4 22.2 11.4s22.2-4.2 22.2-11.4c0-5.8-4.7-11.6-12.2-14.2h-20z" fill="url(#wc-diorama-item-jun-blush)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.35" stroke-linejoin="round"/>
            <ellipse cx="110" cy="166" rx="10" ry="3.1" fill="var(--paper-card)" stroke="var(--ink-primary)" stroke-opacity="0.84" stroke-width="1.3"/>
            <ellipse cx="110" cy="166.2" rx="6.4" ry="1.6" fill="var(--jade)" fill-opacity="0.5"/>
            <path d="M94.5 175.5c1-3.2 3.2-5.4 6.2-6.6" stroke="var(--paper-card)" stroke-opacity="0.78" stroke-width="1.6" stroke-linecap="round"/>
          </g>
        `,
      };

    /** 4. 徽州松烟墨：端砚后侧斜倚描金方墨锭 */
    case 'hui_inkstick':
      return {
        auraCx: 155,
        auraCy: 149,
        auraRx: 32,
        auraRy: 11,
        hitX: 122,
        hitY: 132,
        hitW: 66,
        hitH: 26,
        origin: '50% 78%',
        artwork: `
          <g>
            <ellipse cx="155" cy="152" rx="28" ry="4" fill="var(--ink-primary)" fill-opacity="0.12"/>
            <!-- 描金松烟墨锭横卧 -->
            <path d="M128 142l48-6c2.2-.3 4.2 1 4.6 3.1l1.2 6.8c.3 1.9-1 3.6-3 3.9l-48 6c-2.2.3-4.2-1-4.6-3.1l-1.2-6.8c-.3-1.9 1-3.6 3-3.9z" fill="var(--paper-card)"/>
            <path d="M126 149l48-6 4 4-48 6-4-4z" fill="var(--ink-primary)" fill-opacity="0.34"/>
            <path d="M128 140l48-6c2-.2 3.8 1 4.2 2.8l1 5.6c.3 1.8-.9 3.4-2.7 3.7l-48 6c-2 .2-3.8-1-4.2-2.8l-1-5.6c-.3-1.8.9-3.4 2.7-3.7z" fill="url(#wc-diorama-item-hui)" stroke="var(--ink-primary)" stroke-opacity="0.9" stroke-width="1.35" stroke-linejoin="round"/>
            <!-- 描金方框与迎客松小纹 -->
            <path d="M132 142.5l41-5.1M133.5 148.5l41-5.1" stroke="var(--gold)" stroke-opacity="0.78" stroke-width="0.95" stroke-linecap="round"/>
            <path d="M144 146.5c4-2 8-3 12-2.5M150 144c3-1.5 6-2 9-1.5" stroke="var(--gold)" stroke-opacity="0.86" stroke-width="1.1" stroke-linecap="round"/>
            <circle cx="168" cy="142.5" r="1.6" fill="var(--gold)" fill-opacity="0.82"/>
          </g>
        `,
      };

    /** 5. 端溪石砚：左中前案主角位置，深墨砚池与双青玉石眼 */
    case 'duan_inkstone':
      return {
        auraCx: 183,
        auraCy: 182,
        auraRx: 44,
        auraRy: 16,
        hitX: 140,
        hitY: 156,
        hitW: 86,
        hitH: 42,
        origin: '50% 78%',
        artwork: `
          <g>
            <ellipse cx="183" cy="191" rx="38" ry="7" fill="var(--ink-primary)" fill-opacity="0.13"/>
            <!-- 抄手椭砚身 -->
            <path d="M146 174c0-8.6 16.5-15 37-15s37 6.4 37 15v8.5c0 8.2-16.5 13.8-37 13.8s-37-5.6-37-13.8V174z" fill="var(--paper-card)"/>
            <path d="M146 178v4.5c0 8.2 16.5 13.8 37 13.8s37-5.6 37-13.8V178c0 8.2-16.5 13.8-37 13.8s-37-5.6-37-13.8z" fill="var(--ink-primary)" fill-opacity="0.3"/>
            <ellipse cx="183" cy="175" rx="37" ry="15" fill="url(#wc-diorama-item-duan-body)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.45"/>
            <ellipse cx="183" cy="175" rx="30.5" ry="11.2" fill="var(--paper-card)" fill-opacity="0.28" stroke="var(--ink-primary)" stroke-opacity="0.46" stroke-width="1"/>
            <!-- 深墨砚池与清波微光 -->
            <path d="M159 172.2c4.8-4.4 13.8-6.8 24-6.8s19.2 2.4 24 6.8c-6.4 2.6-14.8 3.8-24 3.8s-17.6-1.2-24-3.8z" fill="url(#wc-diorama-item-duan-pool)"/>
            <path d="M168 170c4.8-1.4 11-1.8 17-1.1" stroke="var(--paper-card)" stroke-opacity="0.72" stroke-width="1.2" stroke-linecap="round"/>
            <!-- 端砚鸲鹆双石眼 -->
            <circle cx="204" cy="178.5" r="2.6" fill="var(--jade)" fill-opacity="0.42" stroke="var(--jade)" stroke-opacity="0.82" stroke-width="0.9"/>
            <circle cx="204" cy="178.5" r="1" fill="var(--gold)" fill-opacity="0.9"/>
            <circle cx="196.5" cy="181.5" r="1.5" fill="var(--jade)" fill-opacity="0.36" stroke="var(--jade)" stroke-opacity="0.68" stroke-width="0.8"/>
            <path d="M146 175v7.5c0 8.2 16.5 13.8 37 13.8s37-5.6 37-13.8V175" stroke="var(--ink-primary)" stroke-opacity="0.84" stroke-width="1.4"/>
          </g>
        `,
      };

    /** 6. 紫檀五峰笔山：左中后案，五峰连绵案头小岳 */
    case 'sandalwood_rest':
      return {
        auraCx: 235,
        auraCy: 152,
        auraRx: 34,
        auraRy: 11,
        hitX: 202,
        hitY: 128,
        hitW: 66,
        hitH: 30,
        origin: '50% 85%',
        artwork: `
          <g>
            <ellipse cx="235" cy="155" rx="30" ry="4" fill="var(--ink-primary)" fill-opacity="0.12"/>
            <!-- 五峰笔山 -->
            <path d="M206 152c2.2-6 4.4-9.8 6.8-9.8 2.2 0 3.6 3.4 5.2 3.4 2.4 0 4.2-10.2 6.8-10.2 2 0 3.2 4 4.8 4 1.8 0 3.2-13.6 6-13.6 2.6 0 4 13.2 5.8 13.2 1.8 0 3-8.2 5.4-8.2 2.4 0 4 8.6 6 8.6 1.8 0 3-3.6 4.8-3.6 1.8 0 3 7.2 4.2 16.2H206z" fill="var(--paper-card)"/>
            <path d="M206 152c2.2-6 4.4-9.8 6.8-9.8 2.2 0 3.6 3.4 5.2 3.4 2.4 0 4.2-10.2 6.8-10.2 2 0 3.2 4 4.8 4 1.8 0 3.2-13.6 6-13.6 2.6 0 4 13.2 5.8 13.2 1.8 0 3-8.2 5.4-8.2 2.4 0 4 8.6 6 8.6 1.8 0 3-3.6 4.8-3.6 1.8 0 3 7.2 4.2 16.2H206z" fill="url(#wc-diorama-item-rest)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.35" stroke-linejoin="round"/>
            <path d="M235.5 130v21M224.8 139v12M246.5 136v15" stroke="var(--paper-card)" stroke-opacity="0.34" stroke-width="0.9" stroke-linecap="round"/>
            <rect x="204.5" y="152" width="59" height="3.6" rx="1.2" fill="var(--ink-primary)" fill-opacity="0.32" stroke="var(--ink-primary)" stroke-opacity="0.84" stroke-width="1.2"/>
          </g>
        `,
      };

    /** 7. 泾县玉版宣：中案铺展宋式书卷，乌丝栏竖格、清雅书迹与朱砂闲章 */
    case 'xuan_paper':
      return {
        auraCx: 380,
        auraCy: 170,
        auraRx: 112,
        auraRy: 22,
        hitX: 268,
        hitY: 146,
        hitW: 224,
        hitH: 45,
        origin: '50% 65%',
        artwork: `
          <g>
            <ellipse cx="380" cy="189" rx="108" ry="5.5" fill="var(--ink-primary)" fill-opacity="0.1"/>
            <!-- 展开玉版宣面 -->
            <path d="M286 150h188l10 35H276l10-35z" fill="var(--paper-card)"/>
            <path d="M286 150h188l10 35H276l10-35z" fill="url(#wc-diorama-item-xuan)" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.35" stroke-linejoin="round"/>
            <!-- 左侧卷轴 -->
            <path d="M282 148c-4.2 0-7.2 2-8.2 5.2l-9 28.4c-1 3 1.4 5.4 4.8 5.4h7l10.6-39h-5.2z" fill="var(--gold)" fill-opacity="0.3" stroke="var(--ink-primary)" stroke-opacity="0.84" stroke-width="1.35" stroke-linejoin="round"/>
            <path d="M283 144.5l-1.2 3.5M270 187l-1.2 3.5" stroke="var(--ink-primary)" stroke-opacity="0.78" stroke-width="2" stroke-linecap="round"/>
            <!-- 右侧卷轴 -->
            <path d="M478 148c4.2 0 7.2 2 8.2 5.2l9 28.4c1 3-1.4 5.4-4.8 5.4h-7l-10.6-39h5.2z" fill="var(--gold)" fill-opacity="0.3" stroke="var(--ink-primary)" stroke-opacity="0.84" stroke-width="1.35" stroke-linejoin="round"/>
            <path d="M477 144.5l1.2 3.5M490 187l1.2 3.5" stroke="var(--ink-primary)" stroke-opacity="0.78" stroke-width="2" stroke-linecap="round"/>
            <!-- 乌丝栏与行草书韵 -->
            <path d="M308 155l-6 25M336 155l-4 25M364 155l-2 25M392 155v25M420 155l2 25M448 155l4 25" stroke="var(--ink-primary)" stroke-opacity="0.16" stroke-width="0.85"/>
            <path d="M298 155h164M290 180h178" stroke="var(--ink-primary)" stroke-opacity="0.22" stroke-width="0.9"/>
            <path d="M435 160c-.5 4 .8 7 .2 11M408 160c.6 5-.6 10 .4 15M378 160.5c-.5 4.5.6 8.5-.3 13M350 162c.4 3.5-.4 7 .3 10.5" stroke="var(--ink-primary)" stroke-opacity="0.48" stroke-width="1.4" stroke-linecap="round"/>
            <!-- 卷尾朱砂小印 -->
            <rect x="314" y="168.5" width="7.4" height="7.4" rx="1" fill="var(--seal-red)" fill-opacity="0.86"/>
            <path d="M316 170.8h3.4M317.7 170.8v3" stroke="var(--paper-card)" stroke-opacity="0.92" stroke-width="0.85" stroke-linecap="round"/>
          </g>
        `,
      };

    /** 8. 和田青玉镇纸：轻压宣卷左上沿，温润青玉素条 */
    case 'jade_paperweight':
      return {
        auraCx: 312,
        auraCy: 159,
        auraRx: 36,
        auraRy: 11,
        hitX: 278,
        hitY: 149,
        hitW: 68,
        hitH: 20,
        origin: '50% 65%',
        artwork: `
          <g>
            <ellipse cx="312" cy="164" rx="30" ry="3.2" fill="var(--ink-primary)" fill-opacity="0.11"/>
            <!-- 玉镇侧面与顶面 -->
            <path d="M282 159h58l-2 4.5h-58l2-4.5z" fill="var(--jade)" fill-opacity="0.52" stroke="var(--ink-primary)" stroke-opacity="0.8" stroke-width="1.15" stroke-linejoin="round"/>
            <path d="M284 153.5h58l-2 5.5h-58l2-5.5z" fill="var(--paper-card)"/>
            <path d="M284 153.5h58l-2 5.5h-58l2-5.5z" fill="url(#wc-diorama-item-jade)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.3" stroke-linejoin="round"/>
            <!-- 浅浮雕云首与温润高光 -->
            <path d="M291 156.2h22M322 156.2c3-1.2 6-1.2 8.5 0" stroke="var(--paper-card)" stroke-opacity="0.76" stroke-width="1.15" stroke-linecap="round"/>
          </g>
        `,
      };

    /** 9. 湖州善琏笔：中前案斜卧，斑竹修管、青玉笔斗与润墨紫毫 */
    case 'huzhou_brush':
      return {
        auraCx: 304,
        auraCy: 196,
        auraRx: 62,
        auraRy: 10,
        hitX: 242,
        hitY: 187,
        hitW: 124,
        hitH: 19,
        origin: '50% 65%',
        artwork: `
          <g>
            <ellipse cx="305" cy="200.5" rx="54" ry="2.8" fill="var(--ink-primary)" fill-opacity="0.11"/>
            <!-- 斑竹笔管 -->
            <path d="M276 193.5l82-3.4a2.2 2.2 0 0 1 .2 4.4l-82 3.4-.2-4.4z" fill="var(--paper-card)"/>
            <path d="M276 193.5l82-3.4a2.2 2.2 0 0 1 .2 4.4l-82 3.4-.2-4.4z" fill="url(#wc-diorama-item-brush-shaft)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.25" stroke-linejoin="round"/>
            <!-- 竹节与红绳尾环 -->
            <path d="M304 192.4l.2 4.4M330 191.3l.2 4.4" stroke="var(--ink-primary)" stroke-opacity="0.52" stroke-width="1.05"/>
            <path d="M359 191.5c2.2-.8 4 .2 4 1.6s-1.8 2.4-4 1.6" stroke="var(--seal-red)" stroke-opacity="0.76" stroke-width="1.1" stroke-linecap="round"/>
            <!-- 青玉笔斗 -->
            <path d="M268 193.8l8.2-.3.2 4.4-8.2.3-.2-4.4z" fill="var(--jade)" fill-opacity="0.44" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.2"/>
            <!-- 润墨紫毫笔锋 -->
            <path d="M268 193.8c-6.8-.4-13.2.8-19.5 3.6 6.8 1.8 13.4 2 19.7.8l-.2-4.4z" fill="var(--paper-card)"/>
            <path d="M268 193.8c-6.8-.4-13.2.8-19.5 3.6 6.8 1.8 13.4 2 19.7.8l-.2-4.4z" fill="url(#wc-diorama-item-brush-tip)" stroke="var(--ink-primary)" stroke-opacity="0.9" stroke-width="1.25" stroke-linejoin="round"/>
          </g>
        `,
      };

    /** 10. 寿山田黄闲章：书卷右侧，田黄印石、瑞云钮与朱砂流苏 */
    case 'shoushan_seal':
      return {
        auraCx: 521,
        auraCy: 184,
        auraRx: 26,
        auraRy: 12,
        hitX: 496,
        hitY: 148,
        hitW: 50,
        hitH: 48,
        origin: '50% 85%',
        artwork: `
          <g>
            <ellipse cx="516" cy="191" rx="16" ry="3.8" fill="var(--ink-primary)" fill-opacity="0.12"/>
            <!-- 朱红丝绳与流苏 -->
            <path d="M522 162c5.5.4 9.5 3.6 10.6 9.8" stroke="var(--seal-red)" stroke-opacity="0.84" stroke-width="1.3" stroke-linecap="round"/>
            <circle cx="532.5" cy="172" r="1.7" fill="var(--gold)" fill-opacity="0.78" stroke="var(--seal-red)" stroke-opacity="0.86" stroke-width="0.85"/>
            <path d="M532.5 173.6l-1.8 7M532.5 173.6l.6 7.4M532.5 173.6l2.6 6.4" stroke="var(--seal-red)" stroke-opacity="0.74" stroke-width="1.1" stroke-linecap="round"/>
            <!-- 田黄方印柱体 -->
            <path d="M504 163h20v24.5a1.8 1.8 0 0 1-1.8 1.8h-16.4a1.8 1.8 0 0 1-1.8-1.8V163z" fill="var(--paper-card)"/>
            <path d="M524 163l4.2-2.6v24.4l-4.2 2.8V163z" fill="var(--gold)" fill-opacity="0.46" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.25" stroke-linejoin="round"/>
            <path d="M504 163l4.2-2.6h20l-4.2 2.6h-20z" fill="var(--gold)" fill-opacity="0.28" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.25" stroke-linejoin="round"/>
            <path d="M504 163h20v24.5a1.8 1.8 0 0 1-1.8 1.8h-16.4a1.8 1.8 0 0 1-1.8-1.8V163z" fill="url(#wc-diorama-item-seal)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.35" stroke-linejoin="round"/>
            <!-- 瑞云雕钮 -->
            <path d="M509.5 161.2c0-3 2.1-5 4.8-5.2 1.4-2.4 4.8-2.4 6 .4.7 1.6 0 3.6-1.2 4.8h-9.6z" fill="var(--gold)" fill-opacity="0.42" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.3" stroke-linejoin="round"/>
            <!-- 沾泥印底与案边小印痕 -->
            <path d="M504 185h20v2.5a1.8 1.8 0 0 1-1.8 1.8h-16.4a1.8 1.8 0 0 1-1.8-1.8V185z" fill="var(--seal-red)" fill-opacity="0.44"/>
            <rect x="532" y="185" width="9" height="9" rx="1.2" fill="var(--seal-red)" fill-opacity="0.86"/>
            <path d="M534.3 187.4h4.4M536.5 187.4v4.2M534.3 191.4h4.4" stroke="var(--paper-card)" stroke-opacity="0.92" stroke-width="0.95" stroke-linecap="round"/>
          </g>
        `,
      };

    /** 11. 哥窑金丝笔洗：右前书案，葵口青瓷与金丝铁线冰裂纹 */
    case 'ge_washer':
      return {
        auraCx: 591,
        auraCy: 189,
        auraRx: 36,
        auraRy: 12,
        hitX: 556,
        hitY: 158,
        hitW: 70,
        hitH: 40,
        origin: '50% 82%',
        artwork: `
          <g>
            <ellipse cx="591" cy="192.5" rx="26" ry="4.8" fill="var(--ink-primary)" fill-opacity="0.12"/>
            <!-- 圈足与釉碗 -->
            <path d="M578 187h26l-1.8 3.6c-.5 1-5 1.8-11.2 1.8s-10.7-.8-11.2-1.8L578 187z" fill="var(--ink-primary)" fill-opacity="0.24" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.25" stroke-linejoin="round"/>
            <path d="M563 168c0 11 8.5 20.5 28 20.5s28-9.5 28-20.5h-56z" fill="var(--paper-card)"/>
            <path d="M563 168c0 11 8.5 20.5 28 20.5s28-9.5 28-20.5h-56z" fill="url(#wc-diorama-item-ge)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.4" stroke-linejoin="round"/>
            <!-- 碗口与一泓清泉 -->
            <ellipse cx="591" cy="168" rx="28" ry="7.4" fill="var(--paper-card)" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.35"/>
            <ellipse cx="591" cy="168.4" rx="22" ry="4.8" fill="var(--jade)" fill-opacity="0.3" stroke="var(--jade)" stroke-opacity="0.58" stroke-width="0.95"/>
            <path d="M580 168c3.4-1.2 7.8-1.5 12-1M586 170.2c2.8.4 6.2.3 9.2-.4" stroke="var(--paper-card)" stroke-opacity="0.8" stroke-width="1.1" stroke-linecap="round"/>
            <!-- 金丝铁线开片纹 -->
            <path d="M573 175l6 4.4-2.8 5.2M579 179.4l10.5-1.8 5.2 5.2-3.4 4.6M594.7 182.8l10-3.2" stroke="var(--ink-primary)" stroke-opacity="0.58" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M586 174.5l3.5 3.1M601 174.8l-5.6 8M576.2 184.6l7.8-2.2 6.8 5" stroke="var(--gold)" stroke-opacity="0.88" stroke-width="0.9" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
        `,
      };

    /** 12. 姑苏湘妃折扇：右后案头扇架舒展，洒金山水疏梅 */
    case 'folding_fan':
      return {
        auraCx: 684,
        auraCy: 170,
        auraRx: 48,
        auraRy: 16,
        hitX: 632,
        hitY: 114,
        hitW: 104,
        hitH: 74,
        origin: '50% 85%',
        artwork: `
          <g>
            <ellipse cx="684" cy="183" rx="34" ry="4.8" fill="var(--ink-primary)" fill-opacity="0.12"/>
            <!-- 矮木扇座 -->
            <path d="M666 177h36l4 6h-44l4-6z" fill="var(--ink-primary)" fill-opacity="0.28" stroke="var(--ink-primary)" stroke-opacity="0.78" stroke-width="1.2" stroke-linejoin="round"/>
            <!-- 展开洒金扇面（以扇钉 684,178 为同心圆心，R外=58 / R内=28） -->
            <path d="M638 142A58 58 0 0 1 730 142L706 161A28 28 0 0 0 662 161Z" fill="var(--paper-card)"/>
            <path d="M638 142A58 58 0 0 1 730 142L706 161A28 28 0 0 0 662 161Z" fill="url(#wc-diorama-item-fan)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.4" stroke-linejoin="round"/>
            <!-- 湘妃竹扇骨（严格放射至同心外弧） -->
            <path d="M684 178L638 142M684 178L730 142" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.55" stroke-linecap="round"/>
            <path d="M684 178L652 130M684 178L667 123M684 178V120M684 178L701 123M684 178L716 130" stroke="var(--ink-primary)" stroke-opacity="0.3" stroke-width="0.9" stroke-linecap="round"/>
            <!-- 扇面水墨远山与一点寒梅 -->
            <path d="M656 146c9-6 18-7 28-3 6 2 12 2 18-1" stroke="var(--ink-primary)" stroke-opacity="0.44" stroke-width="1.1" stroke-linecap="round"/>
            <path d="M692 135c7-1.5 14 .5 19 5M702 135.5l4-3.5" stroke="var(--ink-primary)" stroke-opacity="0.62" stroke-width="1" stroke-linecap="round"/>
            <circle cx="706" cy="132" r="1.6" fill="var(--seal-red)" fill-opacity="0.86"/>
            <circle cx="711" cy="139" r="1.3" fill="var(--seal-red)" fill-opacity="0.76"/>
            <!-- 洒金碎箔与小章 -->
            <rect x="664" y="135" width="2.6" height="2" transform="rotate(18 664 135)" fill="var(--gold)" fill-opacity="0.76"/>
            <rect x="679" y="129" width="2.8" height="1.8" transform="rotate(-14 679 129)" fill="var(--gold)" fill-opacity="0.8"/>
            <rect x="706" y="144" width="3.8" height="3.8" rx="0.6" fill="var(--seal-red)" fill-opacity="0.84"/>
            <circle cx="684" cy="178" r="3" fill="var(--gold)" fill-opacity="0.72" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.3"/>
          </g>
        `,
      };
  }
}
