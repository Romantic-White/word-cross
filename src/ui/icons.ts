/**
 * 博物馆级宋韵工笔 SVG 图标与水墨画卷视觉素材库。
 *
 * 所有颜色均基于 currentColor 或主题 CSS 变量（--ink-primary / --seal-red /
 * --jade / --gold / --paper-bg），自动融入素宣晨露、青瓷竹影、松烟夜读、秋山金笺四套主题。
 */

const ICON_ATTRS =
  'viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

function icon(body: string): string {
  return `<svg ${ICON_ATTRS}>${body}</svg>`;
}

/**
 * 标准 24×24 宋韵线描 UI 图标集。
 */
export const ICONS = {
  /** 毛笔 / 提示 */
  brush: icon(
    '<path d="M18.6 3.7a1.2 1.2 0 0 1 1.7 1.7l-7.5 7.9-2.1-2.1 7.9-7.5z"/>' +
      '<path d="M15.4 6.9l2.1 2.1"/>' +
      '<path d="M10.7 11.2c-2 .5-3.4 1.8-4 3.9-.3 1.1-.9 2.3-2.3 3.2 1.9.4 4-.2 5.4-1.5 1.4-1.2 2.3-2.3 3-3.5"/>' +
      '<path d="M4.2 20.4h5.3"/>',
  ),

  /** 展卷 / 雅卷游历 / 整词 */
  scroll: icon(
    '<path d="M5 5.5a1.5 1.5 0 0 0-1.5 1.5v10a1.5 1.5 0 0 0 3 0V7A1.5 1.5 0 0 0 5 5.5z"/>' +
      '<path d="M19 5.5a1.5 1.5 0 0 0-1.5 1.5v10a1.5 1.5 0 0 0 3 0V7A1.5 1.5 0 0 0 19 5.5z"/>' +
      '<path d="M5 3.4v2.1M5 18.5v2.1M19 3.4v2.1M19 18.5v2.1"/>' +
      '<path d="M6.5 7.2h11M6.5 16.8h11"/>' +
      '<path d="M14 9.6v4.8M10 9.6v3.6"/>',
  ),

  /** 回撤 / 退笔 */
  undo: icon(
    '<path d="M8.5 5.5L4.5 9.5l4 4"/>' +
      '<path d="M4.5 9.5h9.5a5 5 0 0 1 0 10H10"/>',
  ),

  /** 重摹 / 重置 */
  reset: icon(
    '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 8.9"/>' +
      '<path d="M4.5 4.6v4.3h4.3"/>',
  ),

  /** 线装词簿 */
  book: icon(
    '<path d="M5.5 3.5h12.5a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H5.5a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z"/>' +
      '<path d="M8.2 3.5v17"/>' +
      '<path d="M4.5 7.3h3.7M4.5 12h3.7M4.5 16.7h3.7"/>' +
      '<path d="M13 6.5h3.5v6.8H13z"/>',
  ),

  /** 每日一卷 / 日历卷 */
  calendar: icon(
    '<rect x="4.2" y="5" width="15.6" height="15.2" rx="2"/>' +
      '<path d="M8.4 3v3.6M15.6 3v3.6M4.2 9.8h15.6"/>' +
      '<circle cx="12" cy="14.9" r="2.2"/>',
  ),

  /** 篆刻印章 / 文阶 */
  seal: icon(
    '<path d="M12 3.4a2.4 2.4 0 0 0-2.1 3.5l.7 1.4c.3.7.1 1.4-.6 1.8-2.2 1-4.1 2.2-4.6 3.9-.2.6.2 1.2.9 1.2h11.4c.7 0 1.1-.6.9-1.2-.5-1.7-2.4-2.9-4.6-3.9-.7-.4-.9-1.1-.6-1.8l.7-1.4A2.4 2.4 0 0 0 12 3.4z"/>' +
      '<path d="M5 18h14"/>' +
      '<path d="M7.2 20.6h9.6"/>',
  ),

  /** 书斋 / 文房 */
  study: icon(
    '<path d="M2.6 10.6C6.1 9.5 9.4 7.2 12 4.2c2.6 3 5.9 5.3 9.4 6.4"/>' +
      '<path d="M5.5 10.2v9.4M18.5 10.2v9.4"/>' +
      '<path d="M3.6 19.6h16.8"/>' +
      '<path d="M9 19.6v-4.3a3 3 0 0 1 6 0v4.3"/>' +
      '<path d="M12 7.4v1.7"/>',
  ),

  /** 飞花雅试 / 莲灯火焰 */
  flame: icon(
    '<path d="M12 3.1c2.4 2.8 5.5 5.6 5.5 9.5a5.5 5.5 0 0 1-11 0c0-2.2 1-4.1 2.2-5.6.1 1.4.9 2.2 1.8 2.5C10.1 7.3 10.7 4.8 12 3.1z"/>' +
      '<path d="M12 11.4c1.2 1.2 1.9 2.3 1.9 3.5a1.9 1.9 0 1 1-3.8 0c0-1.2.7-2.3 1.9-3.5z"/>' +
      '<path d="M7.5 20.6h9"/>',
  ),

  /** 囊匣 / 存档 */
  save: icon(
    '<rect x="4" y="6.8" width="16" height="13.2" rx="2"/>' +
      '<path d="M4 10.8h16"/>' +
      '<path d="M9.6 10.8v2.1a2.4 2.4 0 0 0 4.8 0v-2.1"/>' +
      '<path d="M8.5 6.8V5.2a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v1.6"/>',
  ),

  /** 古琴 / 宫商有声 */
  soundOn: icon(
    '<path d="M4.5 9.5h3.1l4.7-4v13l-4.7-4H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z"/>' +
      '<path d="M15.7 8.9a4.4 4.4 0 0 1 0 6.2"/>' +
      '<path d="M18.3 6.3a8.1 8.1 0 0 1 0 11.4"/>',
  ),

  /** 静音 */
  soundOff: icon(
    '<path d="M4.5 9.5h3.1l4.7-4v13l-4.7-4H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z"/>' +
      '<path d="M16 9.6l4.4 4.8M20.4 9.6L16 14.4"/>',
  ),

  /** 书房听琴氛围开启 */
  ambientOn: icon(
    '<path d="M9 17.4V6.8l10-2.3v10.6"/>' +
      '<path d="M9 10.2l10-2.3"/>' +
      '<circle cx="6.8" cy="17.4" r="2.2"/>' +
      '<circle cx="16.8" cy="15.1" r="2.2"/>',
  ),

  /** 书房听琴氛围关闭 */
  ambientOff: icon(
    '<path d="M9 17.4v-6.6M11.6 6.2L19 4.5v10.6"/>' +
      '<circle cx="6.8" cy="17.4" r="2.2"/>' +
      '<circle cx="16.8" cy="15.1" r="2.2"/>' +
      '<path d="M3.8 4.2l16.4 16.4"/>',
  ),

  /** 显谜助思 */
  eye: icon(
    '<path d="M2.5 12s3.6-6 9.5-6 9.5 6 9.5 6-3.6 6-9.5 6-9.5-6-9.5-6z"/>' +
      '<circle cx="12" cy="12" r="2.8"/>',
  ),

  /** 隐谜自考 */
  eyeOff: icon(
    '<path d="M10.4 6.2A9.5 9.5 0 0 1 12 6c5.9 0 9.5 6 9.5 6a16.8 16.8 0 0 1-3.1 3.7"/>' +
      '<path d="M6.4 7.7A16.5 16.5 0 0 0 2.5 12s3.6 6 9.5 6c1.5 0 2.9-.3 4.2-.9"/>' +
      '<path d="M9.9 9.9a2.8 2.8 0 0 0 4.2 4.2"/>' +
      '<path d="M3.6 3.6l16.8 16.8"/>',
  ),

  /** 词簿心头好（未收藏） */
  star: icon(
    '<path d="M12 3.3l2.6 5.3 5.9.8-4.3 4.1 1 5.9L12 16.6l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8L12 3.3z"/>',
  ),

  /** 词簿心头好（已收藏） */
  starFilled: icon(
    '<path fill="currentColor" d="M12 3.3l2.6 5.3 5.9.8-4.3 4.1 1 5.9L12 16.6l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8L12 3.3z"/>',
  ),

  /** 检索 */
  search: icon(
    '<circle cx="10.8" cy="10.8" r="6.5"/>' +
      '<path d="M15.6 15.6L20.4 20.4"/>' +
      '<path d="M8.1 8.4a3.5 3.5 0 0 1 3.5-1.1"/>',
  ),

  /** 雅境切换（调色砚碟） */
  palette: icon(
    '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2.4-.9 2.4-2.1 0-.6-.2-1.1-.5-1.5-.3-.4-.5-.8-.5-1.3 0-.9.7-1.6 1.6-1.6h1.8a3.7 3.7 0 0 0 3.7-3.7c0-3.8-3.8-6.8-8.5-6.8z"/>' +
      '<circle cx="7.9" cy="10.6" r="1.05" fill="currentColor" stroke="none"/>' +
      '<circle cx="10.5" cy="7.3" r="1.05" fill="currentColor" stroke="none"/>' +
      '<circle cx="14.5" cy="7.6" r="1.05" fill="currentColor" stroke="none"/>' +
      '<circle cx="16.7" cy="10.6" r="1.05" fill="currentColor" stroke="none"/>',
  ),

  /** 墨林印谱 / 成就（佩玉绶带） */
  medal: icon(
    '<path d="M7.2 3.5l3.1 6M16.8 3.5l-3.1 6M9.5 3.5l2.5 4.8 2.5-4.8"/>' +
      '<circle cx="12" cy="15" r="5.5"/>' +
      '<path d="M12 12.8l2.2 2.2-2.2 2.2-2.2-2.2z"/>',
  ),

  /** 选关画卷（四格花窗） */
  grid: icon(
    '<rect x="3.8" y="3.8" width="6.8" height="6.8" rx="1.5"/>' +
      '<rect x="13.4" y="3.8" width="6.8" height="6.8" rx="1.5"/>' +
      '<rect x="3.8" y="13.4" width="6.8" height="6.8" rx="1.5"/>' +
      '<rect x="13.4" y="13.4" width="6.8" height="6.8" rx="1.5"/>',
  ),

  /** 左折角 */
  chevronLeft: icon('<path d="M14.8 5.5L8.3 12l6.5 6.5"/>'),

  /** 右折角 */
  chevronRight: icon('<path d="M9.2 5.5L15.7 12l-6.5 6.5"/>'),

  /** 关闭 */
  close: icon('<path d="M6 6l12 12M18 6L6 18"/>'),

  /** 确认 */
  check: icon('<path d="M4.8 12.6l4.7 4.7L19.5 7.2"/>'),

  /** 未解锁 */
  lock: icon(
    '<rect x="5" y="10.5" width="14" height="10" rx="2"/>' +
      '<path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>' +
      '<path d="M12 14.2v2.4"/>',
  ),

  /** 灵光星芒 */
  sparkle: icon(
    '<path d="M11.2 3.2c.6 4.4 2 5.8 6.4 6.4-4.4.6-5.8 2-6.4 6.4-.6-4.4-2-5.8-6.4-6.4 4.4-.6 5.8-2 6.4-6.4z"/>' +
      '<path d="M18 15c.25 1.8.8 2.35 2.6 2.6-1.8.25-2.35.8-2.6 2.6-.25-1.8-.8-2.35-2.6-2.6 1.8-.25 2.35-.8 2.6-2.6z"/>',
  ),

  /** 字号切换 */
  fontSize: icon(
    '<path d="M3.5 18.5L8.5 5.5l5 13M5.3 14.3h6.4"/>' +
      '<path d="M15 18.5l2.8-7.2 2.7 7.2M16 16h3.5"/>',
  ),

  /** 计时 */
  clock: icon(
    '<circle cx="12" cy="12" r="8.5"/>' +
      '<path d="M12 7.5v4.8l3.2 2"/>',
  ),

  /** 荣誉 / 雅誉 */
  award: icon(
    '<circle cx="12" cy="9.2" r="5.5"/>' +
      '<path d="M12 7.2v4M10 9.2h4"/>' +
      '<path d="M8.6 13.7L7 20.8l5-2.6 5 2.6-1.6-7.1"/>',
  ),
} as const;

export type IconName = keyof typeof ICONS;

/**
 * 12 件文房雅器工笔淡彩 SVG 器物插画（64×64）。
 * 每件器物使用独立 `<defs>` ID 前缀，避免同屏渲染时渐变冲突。
 */
export const STUDY_ITEM_SVGS: Record<string, string> = {
  /** 端溪古砚：抄手椭砚、深墨砚池、水波映光与鸲鹆青玉石眼 */
  duan_inkstone: `<svg viewBox="0 0 64 64" width="64" height="64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="wc-duan-body" x1="12" y1="14" x2="52" y2="52" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--ink-primary)" stop-opacity="0.22"/>
        <stop offset="60%" stop-color="var(--ink-primary)" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0.46"/>
      </linearGradient>
      <radialGradient id="wc-duan-pool" cx="30" cy="24" r="14" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--ink-primary)" stop-opacity="0.86"/>
        <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0.52"/>
      </radialGradient>
    </defs>
    <ellipse cx="32" cy="53" rx="22" ry="4.2" fill="var(--ink-primary)" fill-opacity="0.09"/>
    <path d="M11 26c0-9.2 9.4-15.5 21-15.5S53 16.8 53 26v12.5C53 46.8 43.6 52 32 52S11 46.8 11 38.5V26z" fill="var(--paper-bg)"/>
    <path d="M11 31v7.5C11 46.8 20.4 52 32 52s21-5.2 21-13.5V31c0 8.3-9.4 13.5-21 13.5S11 39.3 11 31z" fill="var(--ink-primary)" fill-opacity="0.28"/>
    <ellipse cx="32" cy="29.5" rx="21" ry="15" fill="url(#wc-duan-body)"/>
    <ellipse cx="32" cy="29.5" rx="17" ry="11.4" fill="var(--paper-bg)" fill-opacity="0.32" stroke="var(--ink-primary)" stroke-opacity="0.45" stroke-width="1"/>
    <path d="M18.5 25.2c1.8-4.4 7.2-7.4 13.5-7.4s11.7 3 13.5 7.4c-3.5 2.4-8.3 3.6-13.5 3.6s-10-1.2-13.5-3.6z" fill="url(#wc-duan-pool)"/>
    <path d="M23.5 22.8c2.6-1.6 6.2-2.2 9.6-1.7" stroke="var(--paper-bg)" stroke-opacity="0.72" stroke-width="1.35" stroke-linecap="round"/>
    <path d="M25.5 25.5c2.2-.6 4.7-.7 7.1-.3" stroke="var(--paper-bg)" stroke-opacity="0.42" stroke-width="1" stroke-linecap="round"/>
    <circle cx="43.5" cy="31.8" r="2.4" fill="var(--jade)" fill-opacity="0.34" stroke="var(--jade)" stroke-opacity="0.78" stroke-width="0.9"/>
    <circle cx="43.5" cy="31.8" r="0.9" fill="var(--gold)" fill-opacity="0.85"/>
    <circle cx="38.2" cy="34.8" r="1.4" fill="var(--jade)" fill-opacity="0.32" stroke="var(--jade)" stroke-opacity="0.65" stroke-width="0.8"/>
    <path d="M11 29.5C11 21.2 20.4 14.5 32 14.5S53 21.2 53 29.5v9C53 46.8 43.6 52 32 52S11 46.8 11 38.5v-9z" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M11 30.2c0 8.1 9.4 14.3 21 14.3s21-6.2 21-14.3" stroke="var(--ink-primary)" stroke-opacity="0.65" stroke-width="1.2"/>
    <rect x="46.2" y="42.2" width="4.4" height="4.4" rx="0.8" fill="var(--seal-red)" fill-opacity="0.78"/>
  </svg>`,

  /** 湖州紫毫：修长斑竹管、青玉笔斗、饱满紫毫锋与落纸墨韵 */
  huzhou_brush: `<svg viewBox="0 0 64 64" width="64" height="64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="wc-huzhou-shaft" x1="26" y1="34" x2="54" y2="10" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.38"/>
        <stop offset="55%" stop-color="var(--gold)" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="var(--gold)" stop-opacity="0.45"/>
      </linearGradient>
      <linearGradient id="wc-huzhou-tip" x1="11" y1="53" x2="27" y2="37" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--ink-primary)" stop-opacity="0.88"/>
        <stop offset="55%" stop-color="var(--ink-primary)" stop-opacity="0.44"/>
        <stop offset="100%" stop-color="var(--paper-bg)" stop-opacity="0.85"/>
      </linearGradient>
    </defs>
    <path d="M9 53.5c6.5-1.4 15.5-1.2 23.5.4" stroke="var(--ink-primary)" stroke-opacity="0.14" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M12.5 52.8c5.2-1 11.4-.9 17.2.2" stroke="var(--ink-primary)" stroke-opacity="0.26" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M51.8 9.2c1.4-1.4 3.4-1.4 4.4-.4 1 1 1 3-.4 4.4" stroke="var(--seal-red)" stroke-opacity="0.7" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M26.2 33.4l23.4-23.4a2.4 2.4 0 0 1 3.4 3.4L29.6 36.8l-3.4-3.4z" fill="var(--paper-bg)"/>
    <path d="M26.2 33.4l23.4-23.4a2.4 2.4 0 0 1 3.4 3.4L29.6 36.8l-3.4-3.4z" fill="url(#wc-huzhou-shaft)" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.45" stroke-linejoin="round"/>
    <path d="M23.5 36.1l3.6-3.6 3.4 3.4-3.6 3.6-3.4-3.4z" fill="var(--jade)" fill-opacity="0.34" stroke="var(--ink-primary)" stroke-opacity="0.84" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M41.5 18.1l3.4 3.4M34.2 25.4l3.4 3.4" stroke="var(--ink-primary)" stroke-opacity="0.52" stroke-width="1.15" stroke-linecap="round"/>
    <path d="M40.8 18.8l3.4 3.4" stroke="var(--paper-bg)" stroke-opacity="0.7" stroke-width="0.7"/>
    <path d="M23.6 36.2c-4.2 1.2-7.5 4.2-9 8.7-.8 2.4-2.1 4.8-4.8 6.8 4.4.8 8.9-.6 12.1-3.4 3.1-2.8 4.9-5.5 5.6-8.6l-3.9-3.5z" fill="var(--paper-bg)"/>
    <path d="M23.6 36.2c-4.2 1.2-7.5 4.2-9 8.7-.8 2.4-2.1 4.8-4.8 6.8 4.4.8 8.9-.6 12.1-3.4 3.1-2.8 4.9-5.5 5.6-8.6l-3.9-3.5z" fill="url(#wc-huzhou-tip)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.45" stroke-linejoin="round"/>
    <path d="M22.2 39.2c-2.6 1.5-4.8 4.1-6.2 7" stroke="var(--paper-bg)" stroke-opacity="0.65" stroke-width="1" stroke-linecap="round"/>
    <circle cx="16.5" cy="55.2" r="1.4" fill="var(--ink-primary)" fill-opacity="0.48"/>
  </svg>`,

  /** 徽州松烟墨：古笏方墨锭、起边宽框与模印描金迎客松 */
  hui_inkstick: `<svg viewBox="0 0 64 64" width="64" height="64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="wc-hui-face" x1="18" y1="10" x2="46" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--ink-primary)" stop-opacity="0.42"/>
        <stop offset="55%" stop-color="var(--ink-primary)" stop-opacity="0.62"/>
        <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0.78"/>
      </linearGradient>
    </defs>
    <ellipse cx="33" cy="55" rx="18" ry="3.8" fill="var(--ink-primary)" fill-opacity="0.1"/>
    <g transform="rotate(-11 32 32)">
      <path d="M21 10.5h20a2.5 2.5 0 0 1 2.5 2.5v39a2.5 2.5 0 0 1-2.5 2.5H21A2.5 2.5 0 0 1 18.5 52V13a2.5 2.5 0 0 1 2.5-2.5z" fill="var(--paper-bg)"/>
      <path d="M43.5 12.8l4 2.4v38a2.2 2.2 0 0 1-2.2 2.2l-3.8-1.4V12.8z" fill="var(--ink-primary)" fill-opacity="0.34" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.35" stroke-linejoin="round"/>
      <rect x="18.5" y="10.5" width="25" height="44" rx="2.5" fill="url(#wc-hui-face)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.5"/>
      <rect x="21.8" y="13.8" width="18.4" height="37.4" rx="1.2" stroke="var(--gold)" stroke-opacity="0.78" stroke-width="1.05"/>
      <rect x="28.3" y="16.4" width="5.4" height="10.2" rx="0.6" stroke="var(--gold)" stroke-opacity="0.82" stroke-width="0.9"/>
      <path d="M31 18.4v6.2" stroke="var(--gold)" stroke-opacity="0.86" stroke-width="1" stroke-linecap="round"/>
      <circle cx="35.6" cy="31.2" r="1.9" stroke="var(--gold)" stroke-opacity="0.76" stroke-width="0.9"/>
      <path d="M28.8 47.6c.4-4.5 1.8-7.4 3.4-10.2M31.6 38.6c-2.6-.5-5-.1-6.8 1M32 36.2c2.2-.9 4.5-.8 6.4.2M26.2 35.8c2-.8 4.4-.7 6.2.3M25 46.8c3.6-1.4 8.2-1.4 12.2.2" stroke="var(--gold)" stroke-opacity="0.88" stroke-width="1.15" stroke-linecap="round"/>
      <path d="M23.5 32.5c2-.7 3.8-.5 5.2.4" stroke="var(--paper-bg)" stroke-opacity="0.45" stroke-width="0.9" stroke-linecap="round"/>
    </g>
  </svg>`,

  /** 澄心堂宣纸：左卷多层螺旋卷筒、右展竹帘纹宣纸与朱砂小闲章 */
  xuan_paper: `<svg viewBox="0 0 64 64" width="64" height="64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="wc-xuan-sheet" x1="16" y1="18" x2="56" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.16"/>
        <stop offset="100%" stop-color="var(--gold)" stop-opacity="0.04"/>
      </linearGradient>
    </defs>
    <ellipse cx="33" cy="53" rx="23" ry="3.8" fill="var(--ink-primary)" fill-opacity="0.09"/>
    <path d="M18 17h33.5c2 0 3.5 1.4 3.5 3.4v24.4c0 1.8-1.4 3.2-3.2 3.2H18V17z" fill="var(--paper-bg)"/>
    <path d="M18 17h33.5c2 0 3.5 1.4 3.5 3.4v24.4c0 1.8-1.4 3.2-3.2 3.2H18V17z" fill="url(#wc-xuan-sheet)" stroke="var(--ink-primary)" stroke-opacity="0.84" stroke-width="1.45" stroke-linejoin="round"/>
    <path d="M27.5 21.5v22M34.5 21.5v22M41.5 21.5v22M48.5 21.5v22" stroke="var(--ink-primary)" stroke-opacity="0.16" stroke-width="0.9"/>
    <path d="M24 21.5h27.5M24 43.5h27.5" stroke="var(--ink-primary)" stroke-opacity="0.22" stroke-width="0.9"/>
    <rect x="44.8" y="36.2" width="5.2" height="5.2" rx="0.8" fill="var(--seal-red)" fill-opacity="0.84"/>
    <path d="M46.2 37.8h2.4M47.4 37.8v2.4" stroke="var(--paper-bg)" stroke-opacity="0.9" stroke-width="0.8" stroke-linecap="round"/>
    <path d="M10 19.5c0-3.2 2.4-5.5 5.4-5.5s5.4 2.3 5.4 5.5v25c0 3.2-2.4 5.5-5.4 5.5S10 47.7 10 44.5v-25z" fill="var(--paper-bg)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.5"/>
    <path d="M10 19.5c0-3.2 2.4-5.5 5.4-5.5s5.4 2.3 5.4 5.5v25c0 3.2-2.4 5.5-5.4 5.5S10 47.7 10 44.5v-25z" fill="var(--gold)" fill-opacity="0.14"/>
    <ellipse cx="15.4" cy="44.5" rx="5.4" ry="4.4" fill="var(--paper-bg)" stroke="var(--ink-primary)" stroke-opacity="0.72" stroke-width="1.2"/>
    <path d="M15.4 42.2c1.6 0 2.7 1 2.7 2.2 0 1.4-1.3 2.4-3 2.4-1.8 0-3-1.2-3-2.6 0-1.6 1.5-2.9 3.5-2.9" stroke="var(--ink-primary)" stroke-opacity="0.65" stroke-width="1.05" stroke-linecap="round"/>
    <path d="M10 31.5c1.8 1.2 8.8 1.2 10.8 0" stroke="var(--seal-red)" stroke-opacity="0.78" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`,

  /** 青玉镇纸：温润长条青玉尺与浅浮雕云首螭纹 */
  jade_paperweight: `<svg viewBox="0 0 64 64" width="64" height="64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="wc-jade-top" x1="10" y1="36" x2="54" y2="20" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--jade)" stop-opacity="0.24"/>
        <stop offset="50%" stop-color="var(--jade)" stop-opacity="0.44"/>
        <stop offset="100%" stop-color="var(--jade)" stop-opacity="0.28"/>
      </linearGradient>
    </defs>
    <ellipse cx="32" cy="48.5" rx="22" ry="4" fill="var(--ink-primary)" fill-opacity="0.09"/>
    <path d="M10 38.2L44.5 18.8c1.5-.8 3.4-.5 4.6.7l4.2 4.2c1.1 1.1 1.3 2.8.5 4.2L53 29.4 18.5 48.6c-1.5.8-3.4.5-4.6-.7l-4.2-4.2c-1.1-1.1-1.1-4.6.3-5.5z" fill="var(--paper-bg)"/>
    <path d="M9.6 41.2l4.4 4.4c1.2 1.2 3.1 1.5 4.6.7l34.6-19.3v4.4L18.6 50.6c-1.5.8-3.4.5-4.6-.7l-4.4-4.4v-4.3z" fill="var(--jade)" fill-opacity="0.48" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M10.4 37.4L44.4 18.4c1.4-.8 3.2-.5 4.3.6l4.1 4.1c1 1 .8 2.7-.5 3.4L18.3 45.5c-1.4.8-3.2.5-4.3-.6l-4.1-4.1c-1-1-.8-2.7.5-3.4z" fill="url(#wc-jade-top)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M22.2 35.8c3.2-1.8 6.4-3.7 9.6-5.5 2.4-1.4 4.2-.8 5.2.3M25 38.6c2.6-1.5 5.4-3 8.1-4.6" stroke="var(--ink-primary)" stroke-opacity="0.48" stroke-width="1.15" stroke-linecap="round"/>
    <path d="M35.4 27.6c1.6-1.8 4.4-2 5.9-.5 1 1 1 2.7-.2 3.7-1.1.9-2.8.6-3.3-.6" stroke="var(--ink-primary)" stroke-opacity="0.62" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M15.8 39.2l7-3.9M40.5 22.8l4.5-2.5" stroke="var(--paper-bg)" stroke-opacity="0.72" stroke-width="1.3" stroke-linecap="round"/>
  </svg>`,

  /** 湘妃竹笔筒：古节竹筒、泪斑纹理、双毫斜倚与微露小卷 */
  bamboo_holder: `<svg viewBox="0 0 64 64" width="64" height="64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="wc-bamboo-cyl" x1="18" y1="24" x2="46" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.32"/>
        <stop offset="50%" stop-color="var(--jade)" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="var(--gold)" stop-opacity="0.42"/>
      </linearGradient>
    </defs>
    <ellipse cx="32" cy="55.5" rx="17" ry="3.5" fill="var(--ink-primary)" fill-opacity="0.1"/>
    <path d="M25.5 25L20 11.8c-.4-1.1.1-2.3 1.2-2.7 1.1-.4 2.2.1 2.6 1.2L29.5 24" fill="var(--paper-bg)" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M20.4 11.4c-.8-1.9-.6-3.8.5-5.2 1.6.9 2.8 2.4 3.2 4.3" fill="var(--ink-primary)" fill-opacity="0.65"/>
    <path d="M35.5 24l6-12.6c.5-1.1 1.7-1.5 2.7-1 1 .5 1.4 1.7.9 2.7L39.6 25" fill="var(--gold)" fill-opacity="0.26" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M30.5 24.5V12.5a1.8 1.8 0 0 1 3.6 0v12" fill="var(--paper-bg)" stroke="var(--ink-primary)" stroke-opacity="0.72" stroke-width="1.25"/>
    <path d="M18.5 24.5h27v27.2c0 2.1-6 3.8-13.5 3.8s-13.5-1.7-13.5-3.8V24.5z" fill="var(--paper-bg)"/>
    <path d="M18.5 24.5h27v27.2c0 2.1-6 3.8-13.5 3.8s-13.5-1.7-13.5-3.8V24.5z" fill="url(#wc-bamboo-cyl)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.5"/>
    <ellipse cx="32" cy="24.5" rx="13.5" ry="3.8" fill="var(--paper-bg)" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.45"/>
    <ellipse cx="32" cy="24.5" rx="10.2" ry="2.2" fill="var(--ink-primary)" fill-opacity="0.18"/>
    <path d="M18.6 38.2c4 1.8 22.8 1.8 26.8 0" stroke="var(--ink-primary)" stroke-opacity="0.64" stroke-width="1.25"/>
    <path d="M19.8 39.8c4 1.4 20.4 1.4 24.4 0" stroke="var(--paper-bg)" stroke-opacity="0.55" stroke-width="0.9"/>
    <circle cx="24.5" cy="32.2" r="2.1" fill="var(--gold)" fill-opacity="0.45" stroke="var(--ink-primary)" stroke-opacity="0.35" stroke-width="0.8"/>
    <circle cx="37.8" cy="33.8" r="1.7" fill="var(--ink-primary)" fill-opacity="0.22"/>
    <circle cx="29.5" cy="45.6" r="2.3" fill="var(--gold)" fill-opacity="0.42" stroke="var(--ink-primary)" stroke-opacity="0.34" stroke-width="0.8"/>
    <circle cx="39.2" cy="47.2" r="1.5" fill="var(--ink-primary)" fill-opacity="0.24"/>
    <circle cx="23.2" cy="48.5" r="1.2" fill="var(--seal-red)" fill-opacity="0.28"/>
  </svg>`,

  /** 哥窑冰裂笔洗：宋代葵口青瓷、清波涟漪与金丝铁线开片纹 */
  ge_washer: `<svg viewBox="0 0 64 64" width="64" height="64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="wc-ge-glaze" x1="12" y1="24" x2="52" y2="52" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--jade)" stop-opacity="0.18"/>
        <stop offset="55%" stop-color="var(--gold)" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="var(--jade)" stop-opacity="0.32"/>
      </linearGradient>
    </defs>
    <ellipse cx="32" cy="53.5" rx="18" ry="3.6" fill="var(--ink-primary)" fill-opacity="0.1"/>
    <path d="M21 48.2h22l-1.4 3.6c-.4 1-4.2 1.7-9.6 1.7s-9.2-.7-9.6-1.7L21 48.2z" fill="var(--ink-primary)" fill-opacity="0.24" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M10.5 26.5c0 12.2 6.8 22.8 21.5 22.8s21.5-10.6 21.5-22.8H10.5z" fill="var(--paper-bg)"/>
    <path d="M10.5 26.5c0 12.2 6.8 22.8 21.5 22.8s21.5-10.6 21.5-22.8H10.5z" fill="url(#wc-ge-glaze)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.5" stroke-linejoin="round"/>
    <ellipse cx="32" cy="26.5" rx="21.5" ry="7.2" fill="var(--paper-bg)" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.45"/>
    <ellipse cx="32" cy="26.8" rx="17.2" ry="4.8" fill="var(--jade)" fill-opacity="0.28" stroke="var(--jade)" stroke-opacity="0.55" stroke-width="1"/>
    <path d="M23.5 26.5c2.6-1.2 6-1.6 9.5-1.1M27.8 28.6c2.2.4 5 .3 7.4-.4" stroke="var(--paper-bg)" stroke-opacity="0.78" stroke-width="1.15" stroke-linecap="round"/>
    <path d="M18.5 34.2l5.2 4.6-2.4 5.8M23.7 38.8l8.6-1.8 4.4 5.6-3.2 5.2M36.7 42.6l8.2-3.4" stroke="var(--ink-primary)" stroke-opacity="0.58" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M29.2 33.4l3.1 3.6M41.5 33.8l-4.8 8.8M21.3 44.6l6.4-2.4 5.8 5.6" stroke="var(--gold)" stroke-opacity="0.86" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  /** 寿山石闲章：温润田黄印身、瑞云雕钮、朱砂流苏与落纸方印 */
  shoushan_seal: `<svg viewBox="0 0 64 64" width="64" height="64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="wc-shoushan-stone" x1="16" y1="22" x2="40" y2="52" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.42"/>
        <stop offset="65%" stop-color="var(--gold)" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="var(--seal-red)" stop-opacity="0.24"/>
      </linearGradient>
    </defs>
    <ellipse cx="28" cy="54.2" rx="14.5" ry="3.2" fill="var(--ink-primary)" fill-opacity="0.1"/>
    <path d="M35.5 23.8c5.5.4 9.5 3.6 10.6 9.8" stroke="var(--seal-red)" stroke-opacity="0.82" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M46.1 33.6l-1.8 6.8M46.1 33.6l.6 7.4M46.1 33.6l2.8 6.4" stroke="var(--seal-red)" stroke-opacity="0.72" stroke-width="1.15" stroke-linecap="round"/>
    <circle cx="46" cy="33.4" r="1.7" fill="var(--gold)" fill-opacity="0.72" stroke="var(--seal-red)" stroke-opacity="0.85" stroke-width="0.9"/>
    <path d="M18.5 24.5h19v25.2a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2V24.5z" fill="var(--paper-bg)"/>
    <path d="M37.5 24.5l4.4-2.6v24.6l-4.4 3.2V24.5z" fill="var(--gold)" fill-opacity="0.46" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M18.5 24.5l4.4-2.6h19l-4.4 2.6h-19z" fill="var(--gold)" fill-opacity="0.26" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M18.5 24.5h19v25.2a1.8 1.8 0 0 1-1.8 1.8H20.3a1.8 1.8 0 0 1-1.8-1.8V24.5z" fill="url(#wc-shoushan-stone)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M23.5 22.8c0-3.2 2.2-5.4 5-5.6 1.5-2.6 5.2-2.6 6.4.4.8 1.8 0 4-1.2 5.2H23.5z" fill="var(--paper-bg)"/>
    <path d="M23.5 22.8c0-3.2 2.2-5.4 5-5.6 1.5-2.6 5.2-2.6 6.4.4.8 1.8 0 4-1.2 5.2H23.5z" fill="var(--gold)" fill-opacity="0.38" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M21.8 31.8c3.4-1.4 8.2-1.8 12.6-.5M22.2 38.2c3.8 1.2 8.2.8 11.8-.9" stroke="var(--paper-bg)" stroke-opacity="0.58" stroke-width="1" stroke-linecap="round"/>
    <path d="M18.5 46.8h19v3a1.8 1.8 0 0 1-1.8 1.8H20.3a1.8 1.8 0 0 1-1.8-1.8v-3z" fill="var(--seal-red)" fill-opacity="0.38"/>
    <rect x="44.5" y="45.5" width="9.5" height="9.5" rx="1.4" fill="var(--seal-red)" fill-opacity="0.86"/>
    <path d="M47 48h4.5M49.25 48v4.8M47 52.4h4.5" stroke="var(--paper-bg)" stroke-opacity="0.92" stroke-width="1.05" stroke-linecap="round"/>
  </svg>`,

  /** 钧窑青釉水丞：扁腹圆润天青釉、肩腹窑变玫瑰霞韵与青玉小勺 */
  jun_waterdropper: `<svg viewBox="0 0 64 64" width="64" height="64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <radialGradient id="wc-jun-glaze" cx="27" cy="31" r="22" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--jade)" stop-opacity="0.2"/>
        <stop offset="65%" stop-color="var(--jade)" stop-opacity="0.46"/>
        <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0.28"/>
      </radialGradient>
      <radialGradient id="wc-jun-blush" cx="42" cy="34" r="12" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--seal-red)" stop-opacity="0.46"/>
        <stop offset="100%" stop-color="var(--seal-red)" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="32" cy="53.5" rx="18" ry="3.8" fill="var(--ink-primary)" fill-opacity="0.1"/>
    <path d="M35.8 24.2L47 11.4c.8-.9 2.1-1 2.9-.2.8.8.8 2-.1 2.9L39 25.5" fill="var(--paper-bg)" stroke="var(--ink-primary)" stroke-opacity="0.8" stroke-width="1.35" stroke-linecap="round"/>
    <path d="M22.5 48.2h19l-1.2 3.4c-.5 1-3.8 1.6-8.3 1.6s-7.8-.6-8.3-1.6l-1.2-3.4z" fill="var(--ink-primary)" fill-opacity="0.24" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.35"/>
    <path d="M22.5 23.6c-6.8 2.4-11.2 8.2-11.2 14.4 0 7.6 7.5 12.2 20.7 12.2s20.7-4.6 20.7-12.2c0-6.2-4.4-12-11.2-14.4H22.5z" fill="var(--paper-bg)"/>
    <path d="M22.5 23.6c-6.8 2.4-11.2 8.2-11.2 14.4 0 7.6 7.5 12.2 20.7 12.2s20.7-4.6 20.7-12.2c0-6.2-4.4-12-11.2-14.4H22.5z" fill="url(#wc-jun-glaze)"/>
    <path d="M22.5 23.6c-6.8 2.4-11.2 8.2-11.2 14.4 0 7.6 7.5 12.2 20.7 12.2s20.7-4.6 20.7-12.2c0-6.2-4.4-12-11.2-14.4H22.5z" fill="url(#wc-jun-blush)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.5" stroke-linejoin="round"/>
    <ellipse cx="32" cy="23.6" rx="9.5" ry="3.2" fill="var(--paper-bg)" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.45"/>
    <ellipse cx="32" cy="23.8" rx="6.2" ry="1.7" fill="var(--jade)" fill-opacity="0.45"/>
    <path d="M18.2 33.8c.9-3.6 3.2-6.2 6.4-7.4" stroke="var(--paper-bg)" stroke-opacity="0.78" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="17.6" cy="38.2" r="1.2" fill="var(--paper-bg)" fill-opacity="0.65"/>
  </svg>`,

  /** 紫檀山峰笔搁：宋代五峰笔山与横卧小楷毫笔 */
  sandalwood_rest: `<svg viewBox="0 0 64 64" width="64" height="64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="wc-rest-wood" x1="12" y1="20" x2="52" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--seal-red)" stop-opacity="0.34"/>
        <stop offset="50%" stop-color="var(--ink-primary)" stop-opacity="0.48"/>
        <stop offset="100%" stop-color="var(--gold)" stop-opacity="0.32"/>
      </linearGradient>
    </defs>
    <ellipse cx="32" cy="52" rx="24" ry="3.6" fill="var(--ink-primary)" fill-opacity="0.1"/>
    <path d="M13 33.8l38.5-7.2c1-.2 1.9.4 2.1 1.4.2 1-.4 1.9-1.4 2.1l-38.5 7.2-4.8-.9 4.1-2.6z" fill="var(--paper-bg)"/>
    <path d="M13 33.8l38.5-7.2c1-.2 1.9.4 2.1 1.4.2 1-.4 1.9-1.4 2.1l-38.5 7.2" fill="var(--gold)" fill-opacity="0.34" stroke="var(--ink-primary)" stroke-opacity="0.8" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M13.2 33.8c-2.6.6-4.5 1.8-5.5 3.1 2.2.6 4.4.4 6.2-.5l-.7-2.6z" fill="var(--ink-primary)" fill-opacity="0.72"/>
    <path d="M9.5 47.5c1.8-6.4 3.5-10.6 5.6-10.6 2 0 3.2 3.8 4.8 3.8 2 0 3.6-11.2 5.8-11.2 1.8 0 2.8 4.4 4.1 4.4 1.4 0 2.6-15.4 5-15.4 2.2 0 3.4 14.8 5 14.8 1.5 0 2.5-8.8 4.8-8.8 2 0 3.4 9.6 5.2 9.6 1.5 0 2.6-3.8 4.2-3.8 1.5 0 2.5 8 3.5 17.2H9.5z" fill="var(--paper-bg)"/>
    <path d="M9.5 47.5c1.8-6.4 3.5-10.6 5.6-10.6 2 0 3.2 3.8 4.8 3.8 2 0 3.6-11.2 5.8-11.2 1.8 0 2.8 4.4 4.1 4.4 1.4 0 2.6-15.4 5-15.4 2.2 0 3.4 14.8 5 14.8 1.5 0 2.5-8.8 4.8-8.8 2 0 3.4 9.6 5.2 9.6 1.5 0 2.6-3.8 4.2-3.8 1.5 0 2.5 8 3.5 17.2H9.5z" fill="url(#wc-rest-wood)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M34.8 22.4v24.4M25.6 32.8v14M44.5 28.4v18.4" stroke="var(--paper-bg)" stroke-opacity="0.34" stroke-width="0.95" stroke-linecap="round"/>
    <rect x="8.2" y="47.5" width="49.6" height="3.6" rx="1.4" fill="var(--ink-primary)" fill-opacity="0.32" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.4"/>
  </svg>`,

  /** 洒金折扇：苏工雅扇、放射细竹骨、淡金碎箔与水墨远山疏梅 */
  folding_fan: `<svg viewBox="0 0 64 64" width="64" height="64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <radialGradient id="wc-fan-paper" cx="32" cy="48" r="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.1"/>
        <stop offset="65%" stop-color="var(--gold)" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="var(--gold)" stop-opacity="0.36"/>
      </radialGradient>
    </defs>
    <ellipse cx="32" cy="55.5" rx="14" ry="2.8" fill="var(--ink-primary)" fill-opacity="0.09"/>
    <path d="M8.2 26.8A34 34 0 0 1 55.8 26.8L44.2 41.2a16 16 0 0 0-24.4 0L8.2 26.8z" fill="var(--paper-bg)"/>
    <path d="M8.2 26.8A34 34 0 0 1 55.8 26.8L44.2 41.2a16 16 0 0 0-24.4 0L8.2 26.8z" fill="url(#wc-fan-paper)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M32 51.2L8.2 26.8M32 51.2L55.8 26.8" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M32 51.2L15.6 22M32 51.2L23.5 18.8M32 51.2V17.4M32 51.2l8.5-32.4M32 51.2L48.4 22" stroke="var(--ink-primary)" stroke-opacity="0.32" stroke-width="0.95" stroke-linecap="round"/>
    <path d="M16.2 31.8c4.6-4.2 9.4-4.8 14.6-2 3.2 1.7 6.8 1.5 10.2-.4" stroke="var(--ink-primary)" stroke-opacity="0.42" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M36.5 23.8c3.6-.8 7 .4 9.6 2.8M41.5 24.2l2.4-2.2" stroke="var(--ink-primary)" stroke-opacity="0.62" stroke-width="1.05" stroke-linecap="round"/>
    <circle cx="43.8" cy="22" r="1.3" fill="var(--seal-red)" fill-opacity="0.82"/>
    <circle cx="46.2" cy="26.4" r="1.1" fill="var(--seal-red)" fill-opacity="0.72"/>
    <rect x="21.5" y="22.4" width="2.2" height="1.8" transform="rotate(18 21.5 22.4)" fill="var(--gold)" fill-opacity="0.72"/>
    <rect x="29.8" y="21.4" width="2.4" height="1.6" transform="rotate(-14 29.8 21.4)" fill="var(--gold)" fill-opacity="0.78"/>
    <rect x="34.2" y="28.2" width="1.9" height="1.9" transform="rotate(25 34.2 28.2)" fill="var(--gold)" fill-opacity="0.68"/>
    <rect x="44.8" y="31.2" width="3.2" height="3.2" rx="0.5" fill="var(--seal-red)" fill-opacity="0.82"/>
    <circle cx="32" cy="51.2" r="2.6" fill="var(--gold)" fill-opacity="0.65" stroke="var(--ink-primary)" stroke-opacity="0.86" stroke-width="1.35"/>
  </svg>`,

  /** 仲尼式七弦古琴：典型内收腰颈、漆面高光、七根丝弦与十三徽螺钿 */
  guqin: `<svg viewBox="0 0 64 64" width="64" height="64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="wc-guqin-lacquer" x1="12" y1="48" x2="54" y2="12" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="var(--ink-primary)" stop-opacity="0.56"/>
        <stop offset="50%" stop-color="var(--seal-red)" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0.64"/>
      </linearGradient>
    </defs>
    <ellipse cx="33" cy="54" rx="22" ry="3.2" fill="var(--ink-primary)" fill-opacity="0.09"/>
    <g transform="rotate(-33 32 32)">
      <path d="M5.5 27.6c3.2-.6 6.2-.5 9 .4 1.6-2 4.6-2.4 8.5-2.4h11.6c1.5 0 2.4 1.4 3.4 1.4s1.9-1.1 3.6-1.1h11.2c2 0 4 .7 5.5 1.8v8.6c-1.5 1.1-3.5 1.8-5.5 1.8H41.6c-1.7 0-2.6-1.1-3.6-1.1s-1.9 1.4-3.4 1.4H23c-3.9 0-6.9-.4-8.5-2.4-2.8.9-5.8 1-9 .4v-8.8z" fill="var(--paper-bg)"/>
      <path d="M5.5 27.6c3.2-.6 6.2-.5 9 .4 1.6-2 4.6-2.4 8.5-2.4h11.6c1.5 0 2.4 1.4 3.4 1.4s1.9-1.1 3.6-1.1h11.2c2 0 4 .7 5.5 1.8v8.6c-1.5 1.1-3.5 1.8-5.5 1.8H41.6c-1.7 0-2.6-1.1-3.6-1.1s-1.9 1.4-3.4 1.4H23c-3.9 0-6.9-.4-8.5-2.4-2.8.9-5.8 1-9 .4v-8.8z" fill="url(#wc-guqin-lacquer)" stroke="var(--ink-primary)" stroke-opacity="0.88" stroke-width="1.45" stroke-linejoin="round"/>
      <path d="M12.2 28.2v7.6M52.8 28.4v7.2" stroke="var(--gold)" stroke-opacity="0.86" stroke-width="1.35" stroke-linecap="round"/>
      <path d="M12.4 29.6h40.2M12.4 30.8h40.2M12.4 32h40.2M12.4 33.2h40.2M12.4 34.4h40.2" stroke="var(--paper-bg)" stroke-opacity="0.72" stroke-width="0.62"/>
      <circle cx="17.2" cy="27.4" r="0.75" fill="var(--gold)"/>
      <circle cx="21.4" cy="27.4" r="0.75" fill="var(--gold)"/>
      <circle cx="26.2" cy="27.4" r="0.85" fill="var(--gold)"/>
      <circle cx="32.2" cy="27.4" r="1" fill="var(--gold)"/>
      <circle cx="38.2" cy="27.4" r="0.85" fill="var(--gold)"/>
      <circle cx="43.2" cy="27.4" r="0.75" fill="var(--gold)"/>
      <circle cx="47.4" cy="27.4" r="0.75" fill="var(--gold)"/>
      <path d="M55.6 31.2c1.2.4 1.8 1.2 1.6 2.6" stroke="var(--seal-red)" stroke-opacity="0.82" stroke-width="1.2" stroke-linecap="round"/>
    </g>
  </svg>`,
};

/**
 * 宋代“马远·夏圭边角山水”极简淡墨背景画卷（1200×720）。
 *
 * 中央约 72% 区域完全留白，仅在左下、右下与右上边缘点染极轻远山、云岚与疏竹寒梅，
 * 配色全部使用主题 CSS 变量，可透明叠放于任意主题宣纸背景之上。
 */
export const INK_SCROLL_BG_SVG: string = `<svg viewBox="0 0 1200 720" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="wc-scroll-bg-left-far" x1="0" y1="450" x2="290" y2="720" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="var(--ink-primary)" stop-opacity="0.14"/>
      <stop offset="68%" stop-color="var(--ink-primary)" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="wc-scroll-bg-left-near" x1="0" y1="540" x2="250" y2="720" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="var(--ink-primary)" stop-opacity="0.2"/>
      <stop offset="70%" stop-color="var(--jade)" stop-opacity="0.09"/>
      <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="wc-scroll-bg-right-far" x1="1200" y1="440" x2="860" y2="720" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="var(--ink-primary)" stop-opacity="0.15"/>
      <stop offset="65%" stop-color="var(--jade)" stop-opacity="0.07"/>
      <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="wc-scroll-bg-mist" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="var(--paper-bg)" stop-opacity="0"/>
      <stop offset="50%" stop-color="var(--paper-bg)" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="var(--paper-bg)" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="wc-scroll-bg-corner-glow" cx="1110" cy="70" r="220" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.1"/>
      <stop offset="100%" stop-color="var(--gold)" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <!-- 左上极淡轻云（仅作呼吸呼应，绝不侵入中央） -->
  <path d="M-10 74c52-18 106-14 156 4 28 10 56 10 82 2-32 18-78 24-126 14-40-8-76-2-112 10V74z" fill="var(--ink-primary)" fill-opacity="0.045"/>

  <!-- 右上淡光与边角寒梅疏枝 -->
  <circle cx="1110" cy="70" r="220" fill="url(#wc-scroll-bg-corner-glow)"/>
  <path d="M1215 158c-54-16-108-12-158 10-34 14-66 16-94 6 36 22 86 24 140 8 42-12 78-10 112 2v-26z" fill="var(--ink-primary)" fill-opacity="0.05"/>

  <g stroke-linecap="round" stroke-linejoin="round">
    <path d="M1212 36c-46 14-88 38-128 70-36 28-78 52-126 66" stroke="var(--ink-primary)" stroke-opacity="0.24" stroke-width="3.4"/>
    <path d="M1118 79c-22-18-48-28-80-29" stroke="var(--ink-primary)" stroke-opacity="0.2" stroke-width="2.1"/>
    <path d="M1076 112c-12 24-28 45-50 62" stroke="var(--ink-primary)" stroke-opacity="0.18" stroke-width="1.8"/>
    <path d="M1038 50c-16-14-34-21-54-20" stroke="var(--ink-primary)" stroke-opacity="0.16" stroke-width="1.4"/>
    <path d="M1018 148c-24-4-48 2-70 15" stroke="var(--ink-primary)" stroke-opacity="0.15" stroke-width="1.35"/>

    <!-- 工笔疏梅花朵与花蕾 -->
    <g fill="var(--seal-red)" fill-opacity="0.22" stroke="var(--seal-red)" stroke-opacity="0.28" stroke-width="0.9">
      <circle cx="1032" cy="51" r="6.5"/>
      <circle cx="998" cy="31" r="4.8"/>
      <circle cx="1062" cy="118" r="7.2"/>
      <circle cx="1028" cy="168" r="5.4"/>
      <circle cx="964" cy="162" r="5.8"/>
      <circle cx="1142" cy="64" r="5.2"/>
      <circle cx="948" cy="138" r="3.2"/>
      <circle cx="1096" cy="48" r="3.4"/>
    </g>
    <g fill="var(--gold)" fill-opacity="0.34">
      <circle cx="1032" cy="51" r="2"/>
      <circle cx="1062" cy="118" r="2.2"/>
      <circle cx="964" cy="162" r="1.8"/>
      <circle cx="1142" cy="64" r="1.7"/>
    </g>
    <!-- 零星轻落花瓣 -->
    <ellipse cx="928" cy="196" rx="4.2" ry="2.2" transform="rotate(-24 928 196)" fill="var(--seal-red)" fill-opacity="0.18"/>
    <ellipse cx="1008" cy="212" rx="3.4" ry="1.8" transform="rotate(18 1008 212)" fill="var(--seal-red)" fill-opacity="0.15"/>
  </g>

  <!-- 左下角：马远一角远岫云雾与平湖岸石 -->
  <path d="M-20 492c46-24 92-12 134 24 38 32 76 58 122 86 44 26 84 62 124 128H-20V492z" fill="url(#wc-scroll-bg-left-far)"/>
  <path d="M-20 562c38-20 76-8 112 22 34 28 68 48 112 72 32 18 58 40 78 74H-20V562z" fill="url(#wc-scroll-bg-left-near)"/>
  <path d="M-10 562c38-18 76-6 112 24 28 24 58 42 94 60" stroke="var(--ink-primary)" stroke-opacity="0.16" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M22 618c54-14 114-12 174 8 44 14 86 14 124 2" stroke="url(#wc-scroll-bg-mist)" stroke-width="26" stroke-linecap="round"/>
  <path d="M16 686c56-6 118-5 178 4M48 702c46-4 94-3 142 3" stroke="var(--ink-primary)" stroke-opacity="0.11" stroke-width="1.2" stroke-linecap="round"/>

  <!-- 右下角：夏圭半边淡山与清瘦疏竹 -->
  <path d="M1220 478c-58-22-116-6-168 38-46 38-94 74-148 106-38 22-72 52-104 108h420V478z" fill="url(#wc-scroll-bg-right-far)"/>
  <path d="M1220 566c-46-14-92 0-136 30-42 28-84 54-136 80-24 12-46 28-64 54h336V566z" fill="var(--ink-primary)" fill-opacity="0.1"/>
  <path d="M1196 564c-46-12-90 2-132 30-34 24-68 44-106 64" stroke="var(--ink-primary)" stroke-opacity="0.14" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M900 644c68-14 136-16 204-2 36 8 72 8 106-2" stroke="url(#wc-scroll-bg-mist)" stroke-width="24" stroke-linecap="round"/>

  <!-- 右下疏竹两竿 -->
  <g stroke-linecap="round">
    <path d="M1148 730c-14-88-22-176-10-266" stroke="var(--jade)" stroke-opacity="0.22" stroke-width="2.6"/>
    <path d="M1136 650h12M1131 584h11M1133 520h10" stroke="var(--ink-primary)" stroke-opacity="0.2" stroke-width="1.4"/>
    <path d="M1104 730c-16-68-30-136-46-202" stroke="var(--jade)" stroke-opacity="0.18" stroke-width="2"/>
    <path d="M1082 642l10-3M1066 578l9-3" stroke="var(--ink-primary)" stroke-opacity="0.18" stroke-width="1.2"/>
    <!-- 个字形与介字形淡竹叶 -->
    <g fill="var(--jade)" fill-opacity="0.18">
      <path d="M1135 524c-26 6-46 18-62 34 22-8 44-14 66-26l-4-8z"/>
      <path d="M1136 522c-16-14-36-22-58-24 20 10 38 20 54 32l4-8z"/>
      <path d="M1141 516c18-16 38-24 58-24-18 10-36 22-52 34l-6-10z"/>
      <path d="M1064 582c-28 4-50 14-68 28 24-6 46-12 70-20l-2-8z"/>
      <path d="M1068 576c-18-12-38-18-58-18 18 8 36 18 54 26l4-8z"/>
      <path d="M1084 644c-24 8-42 20-56 36 20-8 38-16 58-28l-2-8z"/>
    </g>
  </g>
</svg>`;

/**
 * 宽幅宋代文人书案工笔淡彩卷首画（680×180）。
 *
 * 画面涵盖：疏梅一枝、淡月远山、宋式条案、天青水丞、端溪古砚、湖州竹笔、
 * 中央舒展书卷配青玉镇纸与朱砂闲章、右侧哥窑清盏与袅袅茶烟。
 */
export const STUDY_BANNER_SVG: string = `<svg viewBox="0 0 680 180" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <radialGradient id="wc-study-banner-moon" cx="516" cy="46" r="56" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.28"/>
      <stop offset="55%" stop-color="var(--gold)" stop-opacity="0.1"/>
      <stop offset="100%" stop-color="var(--gold)" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="wc-study-banner-hill" x1="340" y1="62" x2="660" y2="128" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="var(--ink-primary)" stop-opacity="0.06"/>
      <stop offset="55%" stop-color="var(--jade)" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0.16"/>
    </linearGradient>
    <linearGradient id="wc-study-banner-desk" x1="40" y1="126" x2="640" y2="176" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.18"/>
      <stop offset="50%" stop-color="var(--gold)" stop-opacity="0.1"/>
      <stop offset="100%" stop-color="var(--ink-primary)" stop-opacity="0.12"/>
    </linearGradient>
    <linearGradient id="wc-study-banner-scroll" x1="252" y1="96" x2="462" y2="152" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="var(--gold)" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="var(--paper-bg)" stop-opacity="0.92"/>
    </linearGradient>
  </defs>

  <!-- 远景：一轮淡月、轻岚与远山 -->
  <circle cx="516" cy="46" r="56" fill="url(#wc-study-banner-moon)"/>
  <circle cx="516" cy="46" r="19" fill="var(--paper-bg)" fill-opacity="0.72" stroke="var(--gold)" stroke-opacity="0.46" stroke-width="1"/>
  <path d="M352 124c38-28 76-40 116-24 28 11 54 6 82-18 32-27 68-30 118-4v46H352z" fill="url(#wc-study-banner-hill)"/>
  <path d="M402 124c34-18 68-22 104-10 30 10 62 4 96-16 24-14 48-16 70-4v30H402z" fill="var(--ink-primary)" fill-opacity="0.08"/>
  <path d="M388 86c36-8 74-6 112 2M546 74c34-6 66-5 98 3" stroke="var(--paper-bg)" stroke-opacity="0.62" stroke-width="5" stroke-linecap="round"/>

  <!-- 左上角：疏梅一枝斜拂案上 -->
  <g stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 18c44 10 86 28 124 54 22 15 44 26 68 32" stroke="var(--ink-primary)" stroke-opacity="0.54" stroke-width="2.2"/>
    <path d="M72 41c24-12 48-16 74-12" stroke="var(--ink-primary)" stroke-opacity="0.42" stroke-width="1.45"/>
    <path d="M114 64c12 14 24 26 40 34" stroke="var(--ink-primary)" stroke-opacity="0.38" stroke-width="1.25"/>
    <path d="M42 29c14-12 30-18 48-18" stroke="var(--ink-primary)" stroke-opacity="0.35" stroke-width="1.2"/>
    <!-- 梅花与花蕾 -->
    <g fill="var(--seal-red)" fill-opacity="0.34" stroke="var(--seal-red)" stroke-opacity="0.6" stroke-width="0.9">
      <circle cx="144" cy="29" r="4.6"/>
      <circle cx="116" cy="30" r="3.4"/>
      <circle cx="174" cy="96" r="5"/>
      <circle cx="146" cy="94" r="3.6"/>
      <circle cx="88" cy="12" r="3.2"/>
      <circle cx="196" cy="103" r="2.6"/>
    </g>
    <g fill="var(--gold)" fill-opacity="0.72">
      <circle cx="144" cy="29" r="1.4"/>
      <circle cx="174" cy="96" r="1.5"/>
    </g>
  </g>

  <!-- 宋式文人书案 -->
  <path d="M36 124h608l18 34H18l18-34z" fill="var(--paper-bg)" fill-opacity="0.88"/>
  <path d="M36 124h608l18 34H18l18-34z" fill="url(#wc-study-banner-desk)" stroke="var(--ink-primary)" stroke-opacity="0.52" stroke-width="1.35" stroke-linejoin="round"/>
  <path d="M22 158h636v10H22v-10z" fill="var(--ink-primary)" fill-opacity="0.14" stroke="var(--ink-primary)" stroke-opacity="0.55" stroke-width="1.25"/>
  <path d="M54 168v10M626 168v10M82 168c12 5 24 6 36 0M562 168c12 5 24 6 36 0" stroke="var(--ink-primary)" stroke-opacity="0.44" stroke-width="1.25" stroke-linecap="round"/>

  <!-- 案头左侧：青瓷水丞 -->
  <g>
    <ellipse cx="86" cy="144.5" rx="18" ry="3.2" fill="var(--ink-primary)" fill-opacity="0.1"/>
    <path d="M77 121c-6.2 2.4-9.8 7.4-9.8 12.6 0 6.4 6.8 10 18.8 10s18.8-3.6 18.8-10c0-5.2-3.6-10.2-9.8-12.6H77z" fill="var(--paper-bg)"/>
    <path d="M77 121c-6.2 2.4-9.8 7.4-9.8 12.6 0 6.4 6.8 10 18.8 10s18.8-3.6 18.8-10c0-5.2-3.6-10.2-9.8-12.6H77z" fill="var(--jade)" fill-opacity="0.34" stroke="var(--ink-primary)" stroke-opacity="0.78" stroke-width="1.3"/>
    <ellipse cx="86" cy="121" rx="9" ry="2.7" fill="var(--paper-bg)" stroke="var(--ink-primary)" stroke-opacity="0.76" stroke-width="1.2"/>
    <ellipse cx="86" cy="121.2" rx="5.5" ry="1.4" fill="var(--jade)" fill-opacity="0.48"/>
    <path d="M73.5 130.5c1-2.8 2.8-4.8 5.2-5.8" stroke="var(--paper-bg)" stroke-opacity="0.75" stroke-width="1.5" stroke-linecap="round"/>
  </g>

  <!-- 案头左中：端溪古砚与竹笔、小笔搁 -->
  <g>
    <ellipse cx="160" cy="147" rx="34" ry="6.2" fill="var(--ink-primary)" fill-opacity="0.1"/>
    <path d="M126 135c0-6.2 15.2-11.2 34-11.2s34 5 34 11.2v4.8c0 6.2-15.2 10.6-34 10.6s-34-4.4-34-10.6V135z" fill="var(--paper-bg)"/>
    <path d="M126 135c0-6.2 15.2-11.2 34-11.2s34 5 34 11.2v4.8c0 6.2-15.2 10.6-34 10.6s-34-4.4-34-10.6V135z" fill="var(--ink-primary)" fill-opacity="0.28" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.35"/>
    <ellipse cx="160" cy="135.2" rx="28" ry="8" fill="var(--paper-bg)" fill-opacity="0.3" stroke="var(--ink-primary)" stroke-opacity="0.45" stroke-width="0.95"/>
    <path d="M138 133.2c4.4-3.2 12.6-4.8 22-4.8s17.6 1.6 22 4.8c-6.2 1.8-13.8 2.6-22 2.6s-15.8-.8-22-2.6z" fill="var(--ink-primary)" fill-opacity="0.72"/>
    <path d="M148 131.2c4.2-1.1 9.6-1.4 14.6-.8" stroke="var(--paper-bg)" stroke-opacity="0.65" stroke-width="1.05" stroke-linecap="round"/>

    <!-- 三峰小笔搁 -->
    <path d="M196 142.5c2.2-5 4.2-7.5 6.4-7.5 1.8 0 3 2.4 4.2 2.4 1.4 0 2.6-8.4 4.8-8.4 2.2 0 3.4 8.2 4.8 8.2 1.4 0 2.6-4.8 4.4-4.8 1.8 0 3.4 5 4.6 10.1H196z" fill="var(--gold)" fill-opacity="0.34" stroke="var(--ink-primary)" stroke-opacity="0.75" stroke-width="1.2" stroke-linejoin="round"/>
    <!-- 斜卧湖州竹笔 -->
    <path d="M168 138.8l66-12.4a1.9 1.9 0 0 1 .7 3.7l-66 12.4-.7-3.7z" fill="var(--paper-bg)"/>
    <path d="M168 138.8l66-12.4a1.9 1.9 0 0 1 .7 3.7l-66 12.4" fill="var(--gold)" fill-opacity="0.36" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.25" stroke-linecap="round"/>
    <path d="M168.4 138.8c-4 .9-7 2.4-8.8 4.2 3.2.8 6.8.3 9.4-1l-.6-3.2z" fill="var(--ink-primary)" fill-opacity="0.78"/>
    <path d="M196 133.6l.7 3.6M215 130l.7 3.6" stroke="var(--ink-primary)" stroke-opacity="0.45" stroke-width="0.95"/>
  </g>

  <!-- 案头中央：舒展宋式书卷、青玉镇纸与朱砂小印 -->
  <g>
    <ellipse cx="364" cy="150.5" rx="116" ry="5.2" fill="var(--ink-primary)" fill-opacity="0.09"/>
    <!-- 展开卷面 -->
    <path d="M262 114h206l12 34H250l12-34z" fill="var(--paper-bg)"/>
    <path d="M262 114h206l12 34H250l12-34z" fill="url(#wc-study-banner-scroll)" stroke="var(--ink-primary)" stroke-opacity="0.8" stroke-width="1.35" stroke-linejoin="round"/>
    <!-- 左侧卷轴筒 -->
    <path d="M258 112c-4.5 0-7.6 2-8.8 5.2l-10 27.6c-1.1 3 1.4 5.4 5.2 5.4h7.2l12-38.2H258z" fill="var(--gold)" fill-opacity="0.28" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M259 108.5l-1.4 3.8M244.5 150.2l-1.4 3.8" stroke="var(--ink-primary)" stroke-opacity="0.78" stroke-width="2" stroke-linecap="round"/>
    <!-- 右侧卷轴筒 -->
    <path d="M470 112c4.5 0 7.6 2 8.8 5.2l10 27.6c1.1 3-1.4 5.4-5.2 5.4h-7.2l-12-38.2h5.6z" fill="var(--gold)" fill-opacity="0.28" stroke="var(--ink-primary)" stroke-opacity="0.82" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M469 108.5l1.4 3.8M483.5 150.2l1.4 3.8" stroke="var(--ink-primary)" stroke-opacity="0.78" stroke-width="2" stroke-linecap="round"/>
    <!-- 乌丝栏竖格与意象书迹 -->
    <path d="M286 119l-8 24M314 119l-6 24M342 119l-4 24M370 119l-2 24M398 119l0 24M426 119l2 24M450 119l4 24" stroke="var(--ink-primary)" stroke-opacity="0.16" stroke-width="0.9"/>
    <path d="M276 119h178M268 143h192" stroke="var(--ink-primary)" stroke-opacity="0.24" stroke-width="0.9"/>
    <path d="M437 123.5c-.4 3.6.8 6.8.2 10.6M412 124c.6 4.8-.6 9.6.4 14.2M384 124.2c-.5 4.2.5 8.4-.3 12.2M356 125c.4 3.4-.5 6.8.2 9.8" stroke="var(--ink-primary)" stroke-opacity="0.46" stroke-width="1.35" stroke-linecap="round"/>
    <!-- 卷上朱砂方印 -->
    <rect x="304" y="131.5" width="7.8" height="7.8" rx="1" fill="var(--seal-red)" fill-opacity="0.84"/>
    <path d="M306 134h3.8M307.9 134v3.2" stroke="var(--paper-bg)" stroke-opacity="0.9" stroke-width="0.85" stroke-linecap="round"/>
    <!-- 左角轻压青玉镇纸 -->
    <path d="M272 126.5h42l-2.2 5.4H270l2-5.4z" fill="var(--jade)" fill-opacity="0.42" stroke="var(--ink-primary)" stroke-opacity="0.72" stroke-width="1.15" stroke-linejoin="round"/>
    <path d="M277 128.8h18" stroke="var(--paper-bg)" stroke-opacity="0.7" stroke-width="1" stroke-linecap="round"/>
  </g>

  <!-- 案头右侧：哥窑清茗茶盏与袅袅清烟 -->
  <g>
    <ellipse cx="568" cy="145.5" rx="22" ry="3.8" fill="var(--ink-primary)" fill-opacity="0.1"/>
    <path d="M551 124c0 9.6 5.2 18.8 17 18.8s17-9.2 17-18.8h-34z" fill="var(--paper-bg)"/>
    <path d="M551 124c0 9.6 5.2 18.8 17 18.8s17-9.2 17-18.8h-34z" fill="var(--jade)" fill-opacity="0.24" stroke="var(--ink-primary)" stroke-opacity="0.78" stroke-width="1.3"/>
    <ellipse cx="568" cy="124" rx="17" ry="4.4" fill="var(--paper-bg)" stroke="var(--ink-primary)" stroke-opacity="0.76" stroke-width="1.25"/>
    <ellipse cx="568" cy="124.4" rx="13" ry="2.6" fill="var(--gold)" fill-opacity="0.34"/>
    <path d="M559 132l4.5 3.6-2 4.8M563.5 135.6l7.5-1.6 3.5 4.4" stroke="var(--gold)" stroke-opacity="0.72" stroke-width="0.85" stroke-linecap="round"/>
    <path d="M557 142.8h22l-1.2 2.4c-.6.8-4.4 1.3-9.8 1.3s-9.2-.5-9.8-1.3l-1.2-2.4z" fill="var(--ink-primary)" fill-opacity="0.24" stroke="var(--ink-primary)" stroke-opacity="0.72" stroke-width="1.15"/>
    <!-- 袅袅茶烟 -->
    <path d="M564 116c-3-7 4-13 1-21-2-6 3-11 6-16" stroke="var(--ink-primary)" stroke-opacity="0.24" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M573 114c2-6-3-11 0-18 2-5 6-8 5-14" stroke="var(--ink-primary)" stroke-opacity="0.18" stroke-width="1" stroke-linecap="round"/>
  </g>

  <!-- 案头飘落梅瓣 -->
  <ellipse cx="514" cy="144" rx="3.4" ry="1.8" transform="rotate(-18 514 144)" fill="var(--seal-red)" fill-opacity="0.46"/>
  <ellipse cx="614" cy="147" rx="2.8" ry="1.5" transform="rotate(24 614 147)" fill="var(--seal-red)" fill-opacity="0.36"/>
</svg>`;

/**
 * 中式古典卷轴 / 册页回纹角饰（28×28，默认左上角方向，其余三角可通过 CSS 翻转复用）。
 */
export const CORNER_ORNAMENT_SVG: string = `<svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M2.5 25.5V2.5h23" stroke-width="1.5"/>
  <path d="M6 22V6h16" stroke-width="1.1" stroke-opacity="0.65"/>
  <path d="M2.5 11.5h9v-9M6 15h9V6" stroke-width="1.15" stroke-opacity="0.82"/>
  <path d="M11.5 11.5h-3v-3" stroke-width="1.1" stroke-opacity="0.72"/>
  <path d="M18.5 6l2 2-2 2-2-2 2-2zM6 18.5l2 2-2 2-2-2 2-2z" fill="currentColor" fill-opacity="0.55" stroke="none"/>
</svg>`;
