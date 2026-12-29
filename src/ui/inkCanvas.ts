/**
 * High-framerate fullscreen Chinese ink-wash particle & ripple overlay.
 * Renders restrained xuan-paper ink rings, plum blossom petals, cinnabar dust,
 * and gold-leaf flecks dynamically tinted from active CSS theme tokens.
 * Runs requestAnimationFrame strictly on demand (0% CPU when idle).
 */

export interface InkPoint {
  x: number;
  y: number;
}

export type CelebrationIntensity = 'level' | 'rank' | 'achievement';

export interface InkThemePalette {
  sealRed: string;
  gold: string;
  jade: string;
  inkPrimary: string;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

interface ParsedPalette {
  sealRed: RgbColor;
  gold: RgbColor;
  goldLight: RgbColor;
  jade: RgbColor;
  inkPrimary: RgbColor;
  petalBlush: RgbColor;
}

type ParticleKind = 'ink-drop' | 'gold-fleck' | 'glow-mote' | 'petal';

interface InkRipple {
  x: number;
  y: number;
  startRadius: number;
  endRadius: number;
  age: number;
  life: number;
  delay: number;
  color: RgbColor;
  maxAlpha: number;
  lineWidth: number;
  softWashAlpha: number;
}

interface InkParticle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  size: number;
  aspect: number;
  rotation: number;
  vr: number;
  flutterPhase: number;
  flutterSpeed: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  age: number;
  life: number;
  delay: number;
  color: RgbColor;
  secondaryColor: RgbColor;
  maxAlpha: number;
}

const DEFAULT_FALLBACK_HEX: InkThemePalette = {
  sealRed: '#b83b2a',
  gold: '#a9741f',
  jade: '#2a7858',
  inkPrimary: '#221d18',
};

const DEFAULT_RGB: Record<keyof InkThemePalette, RgbColor> = {
  sealRed: { r: 184, g: 59, b: 42 },
  gold: { r: 169, g: 116, b: 31 },
  jade: { r: 42, g: 120, b: 88 },
  inkPrimary: { r: 34, g: 29, b: 24 },
};

const WARM_IVORY: RgbColor = { r: 248, g: 234, b: 204 };

const MAX_PARTICLES = 150;
const MAX_RIPPLES = 36;
const MAX_DPR = 2;

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function mixColor(a: RgbColor, b: RgbColor, t: number): RgbColor {
  const k = clamp(t, 0, 1);
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k),
  };
}

function rgba(color: RgbColor, alpha: number): string {
  const a = clamp(alpha, 0, 1);
  return `rgba(${color.r}, ${color.g}, ${color.b}, ${a.toFixed(3)})`;
}

function parseCssColor(raw: string, fallback: RgbColor): RgbColor {
  const value = raw.trim();
  if (!value) return fallback;

  if (value.startsWith('#')) {
    const hex = value.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return { r, g, b };
      }
    } else if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return { r, g, b };
      }
    }
    return fallback;
  }

  const rgbMatch = value.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (rgbMatch) {
    const r = Math.round(clamp(Number(rgbMatch[1]), 0, 255));
    const g = Math.round(clamp(Number(rgbMatch[2]), 0, 255));
    const b = Math.round(clamp(Number(rgbMatch[3]), 0, 255));
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  }

  return fallback;
}

function readThemePalette(): ParsedPalette {
  let sealRedStr = DEFAULT_FALLBACK_HEX.sealRed;
  let goldStr = DEFAULT_FALLBACK_HEX.gold;
  let jadeStr = DEFAULT_FALLBACK_HEX.jade;
  let inkStr = DEFAULT_FALLBACK_HEX.inkPrimary;

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const styles = window.getComputedStyle(document.documentElement);
    sealRedStr = styles.getPropertyValue('--seal-red') || sealRedStr;
    goldStr = styles.getPropertyValue('--gold') || goldStr;
    jadeStr = styles.getPropertyValue('--jade') || jadeStr;
    inkStr = styles.getPropertyValue('--ink-primary') || inkStr;
  }

  const sealRed = parseCssColor(sealRedStr, DEFAULT_RGB.sealRed);
  const gold = parseCssColor(goldStr, DEFAULT_RGB.gold);
  const jade = parseCssColor(jadeStr, DEFAULT_RGB.jade);
  const inkPrimary = parseCssColor(inkStr, DEFAULT_RGB.inkPrimary);

  return {
    sealRed,
    gold,
    goldLight: mixColor(gold, WARM_IVORY, 0.38),
    jade,
    inkPrimary,
    petalBlush: mixColor(sealRed, WARM_IVORY, 0.28),
  };
}

function findFocalPoint(points: readonly InkPoint[]): InkPoint {
  // If a dual completion passes cells from both words, the shared intersection often appears twice.
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const dx = points[i].x - points[j].x;
      const dy = points[i].y - points[j].y;
      if (dx * dx + dy * dy <= 4) {
        return points[i];
      }
    }
  }
  return points[Math.floor(points.length / 2)];
}

export class InkEffectsLayer {
  private readonly canvas: HTMLCanvasElement | null = null;
  private readonly ctx: CanvasRenderingContext2D | null = null;
  private readonly particles: InkParticle[] = [];
  private readonly ripples: InkRipple[] = [];

  private viewportWidth = 0;
  private viewportHeight = 0;
  private dpr = 1;
  private rafId: number | null = null;
  private lastFrameTime = 0;
  private reducedMotion = false;
  private destroyed = false;

  private readonly handleResize = (): void => {
    this.syncViewportSize();
  };

  private readonly tick = (now: number): void => {
    this.rafId = null;
    if (this.destroyed || this.reducedMotion || !this.ctx) {
      this.clearCanvas();
      return;
    }

    const rawDt = this.lastFrameTime > 0 ? (now - this.lastFrameTime) / 1000 : 1 / 60;
    const dt = clamp(rawDt, 0.001, 0.05);
    this.lastFrameTime = now;

    this.updateRipples(dt);
    this.updateParticles(dt);

    this.clearCanvas();
    this.renderRipples(this.ctx);
    this.renderParticles(this.ctx);

    if (this.ripples.length > 0 || this.particles.length > 0) {
      this.rafId = window.requestAnimationFrame(this.tick);
    } else {
      this.lastFrameTime = 0;
    }
  };

  constructor(container?: HTMLElement) {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    if (typeof window.matchMedia === 'function') {
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    const host = container ?? document.body;
    if (!host) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'ink-effects-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.position = 'fixed';
    canvas.style.inset = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '75';

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    host.appendChild(canvas);
    this.canvas = canvas;
    this.ctx = ctx;

    this.syncViewportSize();
    window.addEventListener('resize', this.handleResize, { passive: true });
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      this.clear();
    }
  }

  isReducedMotion(): boolean {
    return this.reducedMotion;
  }

  /** Clear all active particles immediately and stop the render loop */
  clear(): void {
    this.particles.length = 0;
    this.ripples.length = 0;
    this.stopLoop();
    this.clearCanvas();
  }

  /** Soft pine-soot ink ripple & droplets on tile placement; adds subtle gold flecks at combo >= 3 */
  burstInkPlace(x: number, y: number, combo = 0): void {
    if (!this.canEmit() || !Number.isFinite(x) || !Number.isFinite(y)) return;

    const palette = readThemePalette();
    const safeCombo = Math.max(0, Math.floor(combo));

    // Delicate pine-soot ink diffusion ring
    this.pushRipple({
      x,
      y,
      startRadius: 9,
      endRadius: 31 + Math.min(8, safeCombo * 1.1),
      age: 0,
      life: 0.44,
      delay: 0,
      color: palette.inkPrimary,
      maxAlpha: 0.28,
      lineWidth: 1.6,
      softWashAlpha: 0.065,
    });

    // 3~5 fine ink stars scattering lightly around the cell
    const inkCount = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < inkCount; i++) {
      const angle = (Math.PI * 2 * i) / inkCount + randRange(-0.45, 0.45);
      const speed = randRange(26, 66);
      this.pushParticle({
        kind: 'ink-drop',
        x: x + Math.cos(angle) * randRange(2, 6),
        y: y + Math.sin(angle) * randRange(2, 6),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - randRange(4, 14),
        gravity: 22,
        drag: 0.9,
        size: randRange(1.5, 2.9),
        aspect: 1.2,
        rotation: angle,
        vr: 0,
        flutterPhase: 0,
        flutterSpeed: 0,
        swayAmp: 0,
        swayFreq: 0,
        swayPhase: 0,
        age: 0,
        life: randRange(0.38, 0.62),
        delay: 0,
        color: palette.inkPrimary,
        secondaryColor: palette.inkPrimary,
        maxAlpha: randRange(0.42, 0.58),
      });
    }

    // Subtle shimmering gold-leaf flecks on streak >= 3
    if (safeCombo >= 3) {
      const goldCount = safeCombo >= 6 ? 2 : 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < goldCount; i++) {
        const angle = randRange(-Math.PI * 0.85, -Math.PI * 0.15);
        const speed = randRange(22, 50);
        this.pushParticle({
          kind: 'gold-fleck',
          x: x + randRange(-8, 8),
          y: y + randRange(-6, 6),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 8,
          gravity: 16,
          drag: 0.94,
          size: randRange(2.3, 3.4),
          aspect: randRange(0.6, 0.9),
          rotation: randRange(0, Math.PI * 2),
          vr: randRange(-2.4, 2.4),
          flutterPhase: randRange(0, Math.PI * 2),
          flutterSpeed: randRange(4.5, 7.2),
          swayAmp: randRange(4, 10),
          swayFreq: randRange(2.2, 3.4),
          swayPhase: randRange(0, Math.PI * 2),
          age: 0,
          life: randRange(0.56, 0.86),
          delay: randRange(0, 0.04),
          color: palette.gold,
          secondaryColor: palette.goldLight,
          maxAlpha: 0.72,
        });
      }

      if (safeCombo >= 5) {
        this.pushRipple({
          x,
          y,
          startRadius: 11,
          endRadius: 39,
          age: 0,
          life: 0.5,
          delay: 0.045,
          color: palette.gold,
          maxAlpha: 0.22,
          lineWidth: 1.2,
          softWashAlpha: 0.04,
        });
      }
    }

    this.ensureRunning();
  }

  /**
   * Cascading gold/ink motes & jade-gold light along each cell of a completed word.
   * When isDual is true ("一字双成"), blooms pale cinnabar plum petals at the focal intersection.
   */
  burstWordFlow(points: readonly InkPoint[], isDual = false): void {
    if (!this.canEmit() || points.length === 0) return;

    const validPoints = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    if (validPoints.length === 0) return;

    const palette = readThemePalette();
    const stepDelay = Math.min(0.056, 0.38 / Math.max(1, validPoints.length));

    validPoints.forEach((pt, idx) => {
      const delay = idx * stepDelay;
      const accent = idx % 2 === 0 ? palette.jade : palette.gold;

      // Soft jade/gold halo ring per cell
      this.pushRipple({
        x: pt.x,
        y: pt.y,
        startRadius: 8,
        endRadius: 28,
        age: 0,
        life: 0.52,
        delay,
        color: accent,
        maxAlpha: 0.23,
        lineWidth: 1.35,
        softWashAlpha: 0.05,
      });

      // Warm celadon / gold feathered glow mote drifting gently upward
      this.pushParticle({
        kind: 'glow-mote',
        x: pt.x + randRange(-4, 4),
        y: pt.y + randRange(-3, 3),
        vx: randRange(-6, 6),
        vy: randRange(-26, -15),
        gravity: -4,
        drag: 0.97,
        size: randRange(15, 21),
        aspect: 1,
        rotation: 0,
        vr: 0,
        flutterPhase: 0,
        flutterSpeed: 0,
        swayAmp: randRange(5, 11),
        swayFreq: randRange(1.8, 2.8),
        swayPhase: randRange(0, Math.PI * 2),
        age: 0,
        life: randRange(0.68, 0.92),
        delay,
        color: accent,
        secondaryColor: palette.goldLight,
        maxAlpha: 0.24,
      });

      // 2 rising gold-leaf motes per cell
      for (let g = 0; g < 2; g++) {
        this.pushParticle({
          kind: 'gold-fleck',
          x: pt.x + randRange(-10, 10),
          y: pt.y + randRange(-8, 8),
          vx: randRange(-16, 16),
          vy: randRange(-50, -24),
          gravity: 10,
          drag: 0.95,
          size: randRange(2.1, 3.3),
          aspect: randRange(0.55, 0.88),
          rotation: randRange(0, Math.PI * 2),
          vr: randRange(-2.2, 2.2),
          flutterPhase: randRange(0, Math.PI * 2),
          flutterSpeed: randRange(4.0, 6.8),
          swayAmp: randRange(6, 14),
          swayFreq: randRange(2.0, 3.2),
          swayPhase: randRange(0, Math.PI * 2),
          age: 0,
          life: randRange(0.74, 1.08),
          delay: delay + g * 0.03,
          color: palette.gold,
          secondaryColor: palette.goldLight,
          maxAlpha: 0.78,
        });
      }

      // 1 subtle ink mist bead tying the flow back to calligraphy ink
      this.pushParticle({
        kind: 'ink-drop',
        x: pt.x + randRange(-8, 8),
        y: pt.y + randRange(-6, 6),
        vx: randRange(-14, 14),
        vy: randRange(-34, -16),
        gravity: 8,
        drag: 0.94,
        size: randRange(1.5, 2.4),
        aspect: 1.15,
        rotation: -Math.PI * 0.5,
        vr: 0,
        flutterPhase: 0,
        flutterSpeed: 0,
        swayAmp: randRange(3, 7),
        swayFreq: 2.2,
        swayPhase: randRange(0, Math.PI * 2),
        age: 0,
        life: randRange(0.54, 0.78),
        delay: delay + 0.02,
        color: palette.inkPrimary,
        secondaryColor: palette.inkPrimary,
        maxAlpha: 0.4,
      });
    });

    // Dual intersection bloom: pale cinnabar ink-wash plum petals + twin rings
    if (isDual) {
      const focal = findFocalPoint(validPoints);

      this.pushRipple({
        x: focal.x,
        y: focal.y,
        startRadius: 12,
        endRadius: 52,
        age: 0,
        life: 0.66,
        delay: 0.02,
        color: palette.sealRed,
        maxAlpha: 0.34,
        lineWidth: 1.9,
        softWashAlpha: 0.075,
      });

      this.pushRipple({
        x: focal.x,
        y: focal.y,
        startRadius: 14,
        endRadius: 64,
        age: 0,
        life: 0.76,
        delay: 0.09,
        color: palette.gold,
        maxAlpha: 0.24,
        lineWidth: 1.3,
        softWashAlpha: 0.04,
      });

      const petalCount = 7;
      for (let i = 0; i < petalCount; i++) {
        const angle = (Math.PI * 2 * i) / petalCount + randRange(-0.28, 0.28);
        const speed = randRange(32, 68);
        const tinted = i % 3 === 0 ? palette.sealRed : palette.petalBlush;
        this.pushParticle({
          kind: 'petal',
          x: focal.x + Math.cos(angle) * randRange(4, 10),
          y: focal.y + Math.sin(angle) * randRange(4, 10),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - randRange(12, 24),
          gravity: 22,
          drag: 0.94,
          size: randRange(5.6, 8.6),
          aspect: randRange(0.68, 0.85),
          rotation: angle + randRange(-0.5, 0.5),
          vr: randRange(-1.8, 1.8),
          flutterPhase: randRange(0, Math.PI * 2),
          flutterSpeed: randRange(2.8, 4.6),
          swayAmp: randRange(10, 20),
          swayFreq: randRange(1.4, 2.4),
          swayPhase: randRange(0, Math.PI * 2),
          age: 0,
          life: randRange(1.25, 1.85),
          delay: 0.03 + i * 0.024,
          color: tinted,
          secondaryColor: palette.sealRed,
          maxAlpha: 0.76,
        });
      }
    }

    this.ensureRunning();
  }

  /** Cinnabar fine powder puff + concentric xuan-paper ripple rings on seal stamp */
  burstSealStamp(x: number, y: number): void {
    if (!this.canEmit() || !Number.isFinite(x) || !Number.isFinite(y)) return;

    const palette = readThemePalette();
    const mutedOuter = mixColor(palette.sealRed, palette.inkPrimary, 0.42);

    this.pushRipple({
      x,
      y,
      startRadius: 14,
      endRadius: 58,
      age: 0,
      life: 0.58,
      delay: 0,
      color: palette.sealRed,
      maxAlpha: 0.42,
      lineWidth: 2.1,
      softWashAlpha: 0.085,
    });

    this.pushRipple({
      x,
      y,
      startRadius: 18,
      endRadius: 74,
      age: 0,
      life: 0.76,
      delay: 0.07,
      color: mutedOuter,
      maxAlpha: 0.21,
      lineWidth: 1.2,
      softWashAlpha: 0.03,
    });

    // Fine vermilion powder grains settling quickly on paper
    const dustCount = 12;
    for (let i = 0; i < dustCount; i++) {
      const angle = (Math.PI * 2 * i) / dustCount + randRange(-0.3, 0.3);
      const speed = randRange(42, 112);
      const grainColor = i % 4 === 0 ? palette.petalBlush : palette.sealRed;
      this.pushParticle({
        kind: 'ink-drop',
        x: x + Math.cos(angle) * randRange(6, 14),
        y: y + Math.sin(angle) * randRange(6, 14),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 16,
        drag: 0.87,
        size: randRange(1.2, 2.7),
        aspect: 1.15,
        rotation: angle,
        vr: 0,
        flutterPhase: 0,
        flutterSpeed: 0,
        swayAmp: 0,
        swayFreq: 0,
        swayPhase: 0,
        age: 0,
        life: randRange(0.46, 0.84),
        delay: randRange(0, 0.025),
        color: grainColor,
        secondaryColor: palette.sealRed,
        maxAlpha: randRange(0.54, 0.76),
      });
    }

    // 3 tiny antique gold flecks for quiet ceremony
    for (let i = 0; i < 3; i++) {
      const angle = randRange(0, Math.PI * 2);
      const speed = randRange(24, 58);
      this.pushParticle({
        kind: 'gold-fleck',
        x: x + Math.cos(angle) * randRange(8, 16),
        y: y + Math.sin(angle) * randRange(8, 16),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 12,
        gravity: 14,
        drag: 0.93,
        size: randRange(2.0, 3.1),
        aspect: randRange(0.6, 0.85),
        rotation: randRange(0, Math.PI * 2),
        vr: randRange(-2.2, 2.2),
        flutterPhase: randRange(0, Math.PI * 2),
        flutterSpeed: randRange(4.2, 6.4),
        swayAmp: randRange(4, 9),
        swayFreq: 2.2,
        swayPhase: randRange(0, Math.PI * 2),
        age: 0,
        life: randRange(0.62, 0.94),
        delay: 0.03 + i * 0.02,
        color: palette.gold,
        secondaryColor: palette.goldLight,
        maxAlpha: 0.68,
      });
    }

    this.ensureRunning();
  }

  /**
   * Restrained upper-viewport celebration snowfall of ink-wash plum petals & gold-leaf flecks.
   * Strictly bounded to 22~45 particles with gentle breeze sway and smooth opacity curves.
   */
  burstCelebration(intensity: CelebrationIntensity = 'level'): void {
    if (!this.canEmit()) return;

    const palette = readThemePalette();
    const totalCount = intensity === 'rank' ? 42 : intensity === 'achievement' ? 32 : 24;
    const petalCount = Math.round(totalCount * 0.58);
    const goldCount = totalCount - petalCount;

    const vw = this.viewportWidth || window.innerWidth || 1024;
    const vh = this.viewportHeight || window.innerHeight || 768;
    const bandLeft = vw * 0.12;
    const bandWidth = vw * 0.76;

    // Gentle ink-wash & cinnabar plum blossom petals
    for (let i = 0; i < petalCount; i++) {
      // Stratified horizontal distribution keeps spread balanced and graceful
      const slotX = bandLeft + ((i + randRange(0.15, 0.85)) / petalCount) * bandWidth;
      const startY = randRange(-14, vh * 0.22);

      let petalColor = palette.petalBlush;
      let petalAccent = palette.sealRed;
      if (i % 5 === 0) {
        petalColor = mixColor(palette.inkPrimary, WARM_IVORY, 0.45);
        petalAccent = palette.inkPrimary;
      } else if (intensity !== 'level' && i % 6 === 1) {
        petalColor = mixColor(palette.jade, WARM_IVORY, 0.42);
        petalAccent = palette.jade;
      }

      this.pushParticle({
        kind: 'petal',
        x: slotX,
        y: startY,
        vx: randRange(-10, 14),
        vy: randRange(28, 56),
        gravity: randRange(6, 13),
        drag: 0.992,
        size: randRange(6.2, 9.8),
        aspect: randRange(0.65, 0.84),
        rotation: randRange(0, Math.PI * 2),
        vr: randRange(-1.35, 1.35),
        flutterPhase: randRange(0, Math.PI * 2),
        flutterSpeed: randRange(1.8, 3.2),
        swayAmp: randRange(16, 34),
        swayFreq: randRange(1.05, 1.95),
        swayPhase: randRange(0, Math.PI * 2),
        age: 0,
        life: randRange(2.35, 3.45),
        delay: randRange(0, 0.65),
        color: petalColor,
        secondaryColor: petalAccent,
        maxAlpha: randRange(0.58, 0.76),
      });
    }

    // Delicate tumbling gold-leaf flecks
    for (let i = 0; i < goldCount; i++) {
      const slotX = bandLeft + ((i + randRange(0.1, 0.9)) / Math.max(1, goldCount)) * bandWidth;
      const startY = randRange(-10, vh * 0.24);

      this.pushParticle({
        kind: 'gold-fleck',
        x: slotX,
        y: startY,
        vx: randRange(-12, 12),
        vy: randRange(26, 58),
        gravity: randRange(7, 14),
        drag: 0.99,
        size: randRange(2.4, 4.0),
        aspect: randRange(0.55, 0.92),
        rotation: randRange(0, Math.PI * 2),
        vr: randRange(-1.9, 1.9),
        flutterPhase: randRange(0, Math.PI * 2),
        flutterSpeed: randRange(2.6, 4.6),
        swayAmp: randRange(12, 26),
        swayFreq: randRange(1.2, 2.2),
        swayPhase: randRange(0, Math.PI * 2),
        age: 0,
        life: randRange(2.1, 3.2),
        delay: randRange(0, 0.68),
        color: palette.gold,
        secondaryColor: palette.goldLight,
        maxAlpha: randRange(0.6, 0.78),
      });
    }

    this.ensureRunning();
  }

  /** Remove canvas, listeners, and stop all animation frames cleanly */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stopLoop();
    this.particles.length = 0;
    this.ripples.length = 0;

    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.handleResize);
    }
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
  }

  /* ==================== Internal Simulation & Rendering ==================== */

  private canEmit(): boolean {
    if (this.destroyed || this.reducedMotion || !this.ctx) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    return true;
  }

  private syncViewportSize(): void {
    if (!this.canvas || !this.ctx || typeof window === 'undefined') return;
    this.viewportWidth = Math.max(1, window.innerWidth);
    this.viewportHeight = Math.max(1, window.innerHeight);
    this.dpr = clamp(window.devicePixelRatio || 1, 1, MAX_DPR);

    this.canvas.width = Math.round(this.viewportWidth * this.dpr);
    this.canvas.height = Math.round(this.viewportHeight * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private pushRipple(ripple: InkRipple): void {
    if (this.ripples.length >= MAX_RIPPLES) {
      this.ripples.shift();
    }
    this.ripples.push(ripple);
  }

  private pushParticle(particle: InkParticle): void {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles.shift();
    }
    this.particles.push(particle);
  }

  private ensureRunning(): void {
    if (this.destroyed || this.reducedMotion || !this.ctx) return;
    if (this.rafId !== null) return;
    if (this.ripples.length === 0 && this.particles.length === 0) return;

    this.lastFrameTime = performance.now();
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.lastFrameTime = 0;
  }

  private clearCanvas(): void {
    if (!this.ctx) return;
    this.ctx.clearRect(0, 0, this.viewportWidth, this.viewportHeight);
  }

  private updateRipples(dt: number): void {
    let writeIdx = 0;
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      if (r.delay > 0) {
        r.delay -= dt;
        this.ripples[writeIdx++] = r;
        continue;
      }
      r.age += dt;
      if (r.age < r.life) {
        this.ripples[writeIdx++] = r;
      }
    }
    this.ripples.length = writeIdx;
  }

  private updateParticles(dt: number): void {
    let writeIdx = 0;
    const frameScale = dt * 60;
    const maxOffscreenY = this.viewportHeight + 48;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.delay > 0) {
        p.delay -= dt;
        this.particles[writeIdx++] = p;
        continue;
      }

      p.age += dt;
      if (p.age >= p.life) continue;

      const damping = Math.pow(p.drag, frameScale);
      p.vx *= damping;
      p.vy = p.vy * damping + p.gravity * dt;

      const swayOffset =
        p.swayAmp > 0
          ? Math.cos(p.age * p.swayFreq + p.swayPhase) * p.swayAmp * p.swayFreq * dt
          : 0;

      p.x += p.vx * dt + swayOffset;
      p.y += p.vy * dt;
      p.rotation += p.vr * dt;
      p.flutterPhase += p.flutterSpeed * dt;

      if (p.y > maxOffscreenY) continue;
      this.particles[writeIdx++] = p;
    }
    this.particles.length = writeIdx;
  }

  private renderRipples(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      if (r.delay > 0) continue;

      const t = clamp(r.age / r.life, 0, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const radius = r.startRadius + (r.endRadius - r.startRadius) * eased;

      // Soft attack then smooth organic fade
      const fadeIn = t < 0.14 ? t / 0.14 : 1;
      const fadeOut = Math.pow(1 - t, 1.55);
      const alpha = r.maxAlpha * fadeIn * fadeOut;
      if (alpha <= 0.002) continue;

      if (r.softWashAlpha > 0) {
        const washAlpha = r.softWashAlpha * fadeIn * (1 - t);
        const grad = ctx.createRadialGradient(r.x, r.y, radius * 0.12, r.x, r.y, radius);
        grad.addColorStop(0, rgba(r.color, washAlpha * 0.35));
        grad.addColorStop(0.72, rgba(r.color, washAlpha));
        grad.addColorStop(1, rgba(r.color, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer ink-bleed feather ring
      ctx.strokeStyle = rgba(r.color, alpha * 0.32);
      ctx.lineWidth = Math.max(0.8, r.lineWidth * (1.8 - t * 0.7));
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius + 1.2, 0, Math.PI * 2);
      ctx.stroke();

      // Primary crisp-to-soft water ring
      ctx.strokeStyle = rgba(r.color, alpha);
      ctx.lineWidth = Math.max(0.55, r.lineWidth * (1 - t * 0.62));
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.delay > 0) continue;

      const t = clamp(p.age / p.life, 0, 1);
      const fadeIn = t < 0.12 ? t / 0.12 : 1;
      const fadeOut = t > 0.62 ? Math.pow(1 - (t - 0.62) / 0.38, 1.45) : 1;
      const alpha = p.maxAlpha * fadeIn * fadeOut;
      if (alpha <= 0.003) continue;

      switch (p.kind) {
        case 'ink-drop':
          this.drawInkDrop(ctx, p, alpha);
          break;
        case 'gold-fleck':
          this.drawGoldFleck(ctx, p, alpha);
          break;
        case 'glow-mote':
          this.drawGlowMote(ctx, p, alpha);
          break;
        case 'petal':
          this.drawPetal(ctx, p, alpha);
          break;
      }
    }
  }

  private drawInkDrop(ctx: CanvasRenderingContext2D, p: InkParticle, alpha: number): void {
    const speed = Math.hypot(p.vx, p.vy);
    const stretch = 1 + Math.min(0.45, speed / 140);
    const angle = speed > 6 ? Math.atan2(p.vy, p.vx) : p.rotation;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);

    // Subtle soaked ink halo
    ctx.fillStyle = rgba(p.color, alpha * 0.28);
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size * 1.45 * stretch, p.size * 1.35, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ink droplet core
    ctx.fillStyle = rgba(p.color, alpha);
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size * stretch, p.size * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawGoldFleck(ctx: CanvasRenderingContext2D, p: InkParticle, alpha: number): void {
    const tilt = Math.cos(p.flutterPhase);
    const scaleX = 0.36 + 0.64 * Math.abs(tilt);
    // Gentle warm foil sheen without harsh strobing
    const sheen = Math.max(0, Math.sin(p.flutterPhase)) * 0.42;
    const fillCol = mixColor(p.color, p.secondaryColor, sheen);
    const s = p.size;
    const w = s * p.aspect;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.scale(scaleX, 1);

    ctx.fillStyle = rgba(fillCol, alpha);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(w * 0.95, -s * 0.12);
    ctx.lineTo(w * 0.25, s);
    ctx.lineTo(-w * 0.9, s * 0.2);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawGlowMote(ctx: CanvasRenderingContext2D, p: InkParticle, alpha: number): void {
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
    grad.addColorStop(0, rgba(p.secondaryColor, alpha * 0.95));
    grad.addColorStop(0.42, rgba(p.color, alpha * 0.48));
    grad.addColorStop(1, rgba(p.color, 0));

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawPetal(ctx: CanvasRenderingContext2D, p: InkParticle, alpha: number): void {
    const flutter = 0.62 + 0.38 * Math.cos(p.flutterPhase);
    const len = p.size;
    const halfW = len * p.aspect * 0.62;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.scale(1, flutter);

    // Organic plum-blossom petal curve with soft notched tip
    ctx.beginPath();
    ctx.moveTo(0, len * 0.55);
    ctx.bezierCurveTo(-halfW * 1.25, len * 0.1, -halfW * 1.15, -len * 0.62, -halfW * 0.18, -len * 0.72);
    ctx.quadraticCurveTo(0, -len * 0.54, halfW * 0.18, -len * 0.72);
    ctx.bezierCurveTo(halfW * 1.15, -len * 0.62, halfW * 1.25, len * 0.1, 0, len * 0.55);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, -len * 0.72, 0, len * 0.55);
    grad.addColorStop(0, rgba(p.color, alpha * 0.78));
    grad.addColorStop(1, rgba(p.secondaryColor, alpha * 0.94));
    ctx.fillStyle = grad;
    ctx.fill();

    // Delicate inner ink-wash vein tint
    ctx.strokeStyle = rgba(p.secondaryColor, alpha * 0.24);
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(0, len * 0.42);
    ctx.lineTo(0, -len * 0.25);
    ctx.stroke();

    ctx.restore();
  }
}
