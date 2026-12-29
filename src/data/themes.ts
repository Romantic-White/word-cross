import type { ThemeId } from '../types.ts';

export interface ThemeDef {
  readonly id: ThemeId;
  readonly name: string;
  readonly subtitle: string;
  readonly description: string;
  readonly isDark: boolean;
  readonly costCoins: number;
  readonly freeAtCleared?: number;
  readonly unlockHint: string;
  /** 主题预览四色：[纸面底色, 墨字主色, 朱印主色, 辅助雅色] */
  readonly previewColors: readonly [string, string, string, string];
}

export const THEMES: readonly ThemeDef[] = [
  {
    id: 'xuan',
    name: '素宣晨露',
    subtitle: '经典日间书案',
    description: '生宣温润米白铺案，松烟墨落字沉静，配以朱砂印泥与石青点缀，久读不刺眼。',
    isDark: false,
    costCoins: 0,
    freeAtCleared: 0,
    unlockHint: '默认开放',
    previewColors: ['#f3ebd9', '#251e18', '#b03526', '#2e6f56'],
  },
  {
    id: 'night',
    name: '松烟夜读',
    subtitle: '护眼夜间书案',
    description: '沉香乌木深纸面配象牙柔白墨字，暗金米字格映暖烛朱印，深夜伏案舒目静气。',
    isDark: true,
    costCoins: 0,
    freeAtCleared: 0,
    unlockHint: '默认开放',
    previewColors: ['#1e1a16', '#ede4d3', '#d4624c', '#c99b4a'],
  },
  {
    id: 'celadon',
    name: '青瓷竹影',
    subtitle: '清冽天青书案',
    description: '汝窑天青宣面映苍竹深青，远山黛色隐隐相衬，清雅护眼，长夏品词尤宜。',
    isDark: false,
    costCoins: 60,
    freeAtCleared: 3,
    unlockHint: '累计通关 3 关免费解锁，或用 60 墨韵币雅兑',
    previewColors: ['#e8f0ec', '#1d2d28', '#2a7562', '#b34c3a'],
  },
  {
    id: 'autumn',
    name: '秋山金笺',
    subtitle: '仿古泥金书案',
    description: '仿古泥金洒金宣纸衬赭石沉墨，点染枫叶朱砂，古雅端庄，如展名家手卷。',
    isDark: false,
    costCoins: 100,
    freeAtCleared: 10,
    unlockHint: '累计通关 10 关免费解锁，或用 100 墨韵币雅兑',
    previewColors: ['#f2e4cc', '#2c1e14', '#b44324', '#a8721d'],
  },
];

const THEME_MAP = new Map<ThemeId, ThemeDef>(THEMES.map((t) => [t.id, t]));

export function getThemeDef(id: ThemeId): ThemeDef {
  return THEME_MAP.get(id) ?? THEMES[0];
}

export function isThemeFreeUnlocked(theme: ThemeDef, totalCleared: number): boolean {
  if (theme.costCoins === 0) return true;
  return typeof theme.freeAtCleared === 'number' && totalCleared >= theme.freeAtCleared;
}
