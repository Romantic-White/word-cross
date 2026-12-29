/**
 * Chinese pentatonic acoustic synthesizer using Web Audio API.
 * Simulates guzheng/guqin silk-string plucks, pearwood movable-type taps,
 * cinnabar seal stamps, bronze chimes, water-clock ticks, and an optional
 * late-night study ambient guqin soundscape. Zero external audio assets.
 */

type AudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

interface PluckOptions {
  freq: number;
  startOffset?: number;
  duration?: number;
  gainPeak?: number;
  brightness?: number;
  harmonicMode?: boolean;
  transientGain?: number;
  targetBus?: 'sfx' | 'ambient';
}

interface WoodTapOptions {
  baseFreq?: number;
  startOffset?: number;
  gainPeak?: number;
  crispness?: number;
}

/** C5 D5 E5 G5 A5 C6 D6 E6 — warm Chinese pentatonic scale */
const PENTATONIC_LADDER = [
  523.25, // C5 (宫)
  587.33, // D5 (商)
  659.25, // E5 (角)
  783.99, // G5 (徵)
  880.0, // A5 (羽)
  1046.5, // C6 (高宫)
  1174.66, // D6 (高商)
  1318.51, // E6 (高角)
] as const;

/** Sparse guqin open & harmonic tones across low-mid and upper pentatonic registers */
const AMBIENT_NOTES = [
  { freq: 196.0, harmonic: false }, // G3
  { freq: 220.0, harmonic: false }, // A3
  { freq: 261.63, harmonic: false }, // C4
  { freq: 293.66, harmonic: false }, // D4
  { freq: 329.63, harmonic: false }, // E4
  { freq: 392.0, harmonic: false }, // G4
  { freq: 440.0, harmonic: false }, // A4
  { freq: 523.25, harmonic: true }, // C5 泛音
  { freq: 587.33, harmonic: true }, // D5 泛音
  { freq: 659.25, harmonic: true }, // E5 泛音
  { freq: 783.99, harmonic: true }, // G5 泛音
  { freq: 880.0, harmonic: true }, // A5 泛音
] as const;

const AMBIENT_MIN_MS = 2600;
const AMBIENT_MAX_MS = 4800;

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private ambientEnabled = false;
  private ambientTimer: number | null = null;
  private lastAmbientIdx = -1;
  private visibilityBound = false;
  private unlockBound = false;

  private readonly handleVisibilityChange = (): void => {
    if (this.isPageHidden()) {
      this.stopAmbientTimer();
      this.fadeBus(this.ambientGain, 0.0001, 0.08);
      return;
    }
    if (this.ambientEnabled && !this.muted) {
      if (this.ctx && this.ctx.state === 'running') {
        this.fadeBus(this.ambientGain, 1.0, 0.18);
        this.scheduleNextAmbient(1100 + Math.random() * 1400);
      } else {
        this.attachUnlockListeners();
      }
    }
  };

  private readonly handleUserGestureUnlock = (): void => {
    this.detachUnlockListeners();
    if (!this.ambientEnabled || this.muted || this.isPageHidden()) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'running') {
      this.fadeBus(this.ambientGain, 1.0, 0.2);
      this.scheduleNextAmbient(750 + Math.random() * 900);
    }
  };

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopAmbientTimer();
      this.detachUnlockListeners();
      this.fadeBus(this.masterGain, 0.0001, 0.025);
      return;
    }

    this.fadeBus(this.masterGain, 1.0, 0.03);
    if (this.ambientEnabled && !this.isPageHidden()) {
      const ctx = this.ensureContext();
      this.fadeBus(this.ambientGain, 1.0, 0.16);
      if (ctx && ctx.state === 'running') {
        this.scheduleNextAmbient(900 + Math.random() * 1200);
      } else {
        this.attachUnlockListeners();
      }
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  /** Toggle optional "书房静琴" late-night study ambient pentatonic soundscape */
  setAmbient(enabled: boolean): void {
    const prev = this.ambientEnabled;
    this.ambientEnabled = enabled;

    if (!enabled) {
      this.stopAmbientTimer();
      this.detachUnlockListeners();
      this.fadeBus(this.ambientGain, 0.0001, 0.12);
      return;
    }

    this.attachVisibilityListener();
    if (this.muted || this.isPageHidden()) return;

    const ctx = this.ensureContext();
    this.fadeBus(this.ambientGain, 1.0, 0.18);

    if (ctx && ctx.state === 'running') {
      if (!prev || this.ambientTimer === null) {
        this.scheduleNextAmbient(prev ? 1800 : 520);
      }
    } else {
      this.attachUnlockListeners();
    }
  }

  isAmbient(): boolean {
    return this.ambientEnabled;
  }

  private isPageHidden(): boolean {
    return typeof document !== 'undefined' && document.hidden;
  }

  private attachVisibilityListener(): void {
    if (this.visibilityBound || typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.visibilityBound = true;
  }

  private attachUnlockListeners(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    window.addEventListener('pointerdown', this.handleUserGestureUnlock, { passive: true, once: true });
    window.addEventListener('keydown', this.handleUserGestureUnlock, { passive: true, once: true });
    this.unlockBound = true;
  }

  private detachUnlockListeners(): void {
    if (!this.unlockBound || typeof window === 'undefined') return;
    window.removeEventListener('pointerdown', this.handleUserGestureUnlock);
    window.removeEventListener('keydown', this.handleUserGestureUnlock);
    this.unlockBound = false;
  }

  private stopAmbientTimer(): void {
    if (this.ambientTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
  }

  private scheduleNextAmbient(delayMs: number): void {
    if (typeof window === 'undefined') return;
    this.stopAmbientTimer();
    if (!this.ambientEnabled || this.muted || this.isPageHidden()) return;

    this.ambientTimer = window.setTimeout(() => {
      this.ambientTimer = null;
      this.playAmbientPhrase();
    }, Math.max(250, Math.round(delayMs)));
  }

  private fadeBus(bus: GainNode | null, target: number, seconds: number): void {
    if (!bus || !this.ctx) return;
    const now = this.ctx.currentTime;
    const safeTarget = Math.max(0.0001, target);
    try {
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), now);
      bus.gain.exponentialRampToValueAtTime(safeTarget, now + Math.max(0.01, seconds));
    } catch {
      bus.gain.value = safeTarget;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;

    const AudioCtx = window.AudioContext || (window as AudioWindow).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      const ctx = new AudioCtx();
      const masterGain = ctx.createGain();
      const sfxGain = ctx.createGain();
      const ambientGain = ctx.createGain();
      const limiter = ctx.createDynamicsCompressor();

      limiter.threshold.setValueAtTime(-10, ctx.currentTime);
      limiter.knee.setValueAtTime(18, ctx.currentTime);
      limiter.ratio.setValueAtTime(6, ctx.currentTime);
      limiter.attack.setValueAtTime(0.004, ctx.currentTime);
      limiter.release.setValueAtTime(0.16, ctx.currentTime);

      masterGain.gain.setValueAtTime(this.muted ? 0.0001 : 1.0, ctx.currentTime);
      sfxGain.gain.setValueAtTime(1.0, ctx.currentTime);
      ambientGain.gain.setValueAtTime(this.ambientEnabled ? 1.0 : 0.0001, ctx.currentTime);

      sfxGain.connect(masterGain);
      ambientGain.connect(masterGain);
      masterGain.connect(limiter);
      limiter.connect(ctx.destination);

      ctx.onstatechange = () => {
        if (
          ctx.state === 'running' &&
          this.ambientEnabled &&
          !this.muted &&
          !this.isPageHidden() &&
          this.ambientTimer === null
        ) {
          this.detachUnlockListeners();
          this.fadeBus(this.ambientGain, 1.0, 0.2);
          this.scheduleNextAmbient(850 + Math.random() * 1100);
        }
      };

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.sfxGain = sfxGain;
      this.ambientGain = ambientGain;
      this.noiseBuffer = this.createNoiseBuffer(ctx);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.max(1024, Math.floor(ctx.sampleRate * 0.18));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < length; i++) {
      // Gently pink-tinted noise avoids metallic harshness in transients
      const white = Math.random() * 2 - 1;
      prev = prev * 0.35 + white * 0.65;
      data[i] = prev;
    }
    return buffer;
  }

  private getBus(target: 'sfx' | 'ambient'): GainNode | null {
    return target === 'ambient' ? this.ambientGain : this.sfxGain;
  }

  /**
   * Physical guzheng / guqin string synthesis:
   * fundamental + 2x/3x overtones + short filtered nail-on-silk transient
   * routed through a warm decaying lowpass filter.
   */
  private pluckString(opts: PluckOptions): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bus = this.getBus(opts.targetBus ?? 'sfx');
    if (!bus) return;

    const {
      freq,
      startOffset = 0,
      duration = 0.46,
      gainPeak = 0.12,
      brightness = 1.0,
      harmonicMode = false,
      transientGain = 0.18,
    } = opts;

    if (freq < 40) return;
    const now = ctx.currentTime + Math.max(0, startOffset);
    const stopAt = now + duration + 0.04;

    const voiceGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(harmonicMode ? 0.9 : 1.35, now);

    const openCutoff = Math.min(5400, freq * (harmonicMode ? 3.2 : 4.8 * brightness));
    const restCutoff = Math.max(320, freq * (harmonicMode ? 1.85 : 1.55));
    filter.frequency.setValueAtTime(openCutoff, now);
    filter.frequency.exponentialRampToValueAtTime(restCutoff, now + duration * 0.85);

    const attackTime = harmonicMode ? 0.018 : 0.008;
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(gainPeak, now + attackTime);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    filter.connect(voiceGain);
    voiceGain.connect(bus);

    // 1. Fundamental voice (subtle silk pitch settle on attack)
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = harmonicMode ? 'sine' : 'triangle';
    const settleFactor = harmonicMode ? 1.0 : 1.003;
    osc1.frequency.setValueAtTime(freq * settleFactor, now);
    if (!harmonicMode) {
      osc1.frequency.exponentialRampToValueAtTime(freq, now + 0.022);
    }
    g1.gain.setValueAtTime(harmonicMode ? 0.82 : 0.78, now);
    osc1.connect(g1);
    g1.connect(filter);

    // 2. 2x octave overtone (warmth & body)
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    osc2.detune.setValueAtTime(harmonicMode ? 1.2 : 2.0, now);
    const h2Peak = harmonicMode ? 0.28 : 0.32 * brightness;
    g2.gain.setValueAtTime(Math.max(0.0001, h2Peak), now);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + duration * (harmonicMode ? 0.8 : 0.62));
    osc2.connect(g2);
    g2.connect(filter);

    // 3. 3x twelfth overtone (silk shimmer, decays fastest)
    const osc3 = ctx.createOscillator();
    const g3 = ctx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);
    osc3.detune.setValueAtTime(-1.8, now);
    const h3Peak = harmonicMode ? 0.08 : 0.13 * brightness;
    g3.gain.setValueAtTime(Math.max(0.0001, h3Peak), now);
    g3.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.36);
    osc3.connect(g3);
    g3.connect(filter);

    // 4. Short filtered nail-on-silk pluck transient
    let noiseNode: AudioBufferSourceNode | null = null;
    let noiseBand: BiquadFilterNode | null = null;
    let noiseGain: GainNode | null = null;
    if (this.noiseBuffer && transientGain > 0) {
      noiseNode = ctx.createBufferSource();
      noiseNode.buffer = this.noiseBuffer;

      noiseBand = ctx.createBiquadFilter();
      noiseBand.type = 'bandpass';
      noiseBand.frequency.setValueAtTime(Math.min(4400, Math.max(1200, freq * 3.6)), now);
      noiseBand.Q.setValueAtTime(2.4, now);

      noiseGain = ctx.createGain();
      const burstLen = harmonicMode ? 0.02 : 0.016;
      const peak = Math.max(0.0001, gainPeak * transientGain);
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.linearRampToValueAtTime(peak, now + 0.0025);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + burstLen);

      noiseNode.connect(noiseBand);
      noiseBand.connect(noiseGain);
      noiseGain.connect(bus);

      noiseNode.start(now);
      noiseNode.stop(now + burstLen + 0.01);
    }

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);

    osc1.onended = () => {
      osc1.disconnect();
      osc2.disconnect();
      osc3.disconnect();
      g1.disconnect();
      g2.disconnect();
      g3.disconnect();
      filter.disconnect();
      voiceGain.disconnect();
      noiseNode?.disconnect();
      noiseBand?.disconnect();
      noiseGain?.disconnect();
    };
  }

  /**
   * Carved pearwood movable-type block tap ("梨木活字落格声"):
   * hollow wooden body pitch-drop + resonant bandpass click.
   */
  private playWoodTap(opts: WoodTapOptions = {}): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const {
      baseFreq = 690,
      startOffset = 0,
      gainPeak = 0.08,
      crispness = 1.0,
    } = opts;

    const now = ctx.currentTime + Math.max(0, startOffset);
    // Subtle natural wood variation so repeated taps feel hand-carved
    const jitter = 0.965 + Math.random() * 0.07;
    const freq = baseFreq * jitter;

    // Resonant wood cavity body
    const bodyOsc = ctx.createOscillator();
    const bodyFilter = ctx.createBiquadFilter();
    const bodyGain = ctx.createGain();

    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(freq, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(freq * 0.64, now + 0.032);

    bodyFilter.type = 'bandpass';
    bodyFilter.frequency.setValueAtTime(freq * 1.12, now);
    bodyFilter.Q.setValueAtTime(3.2, now);

    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(gainPeak, now + 0.003);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    bodyOsc.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(this.sfxGain);

    bodyOsc.start(now);
    bodyOsc.stop(now + 0.068);

    // Tactile crisp wood-on-wood contact transient
    let clickSrc: AudioBufferSourceNode | null = null;
    let clickFilter: BiquadFilterNode | null = null;
    let clickGain: GainNode | null = null;
    if (this.noiseBuffer) {
      clickSrc = ctx.createBufferSource();
      clickSrc.buffer = this.noiseBuffer;

      clickFilter = ctx.createBiquadFilter();
      clickFilter.type = 'bandpass';
      clickFilter.frequency.setValueAtTime(Math.min(3400, freq * 2.05 * crispness), now);
      clickFilter.Q.setValueAtTime(4.8, now);

      clickGain = ctx.createGain();
      clickGain.gain.setValueAtTime(0.0001, now);
      clickGain.gain.linearRampToValueAtTime(gainPeak * 0.95 * crispness, now + 0.002);
      clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

      clickSrc.connect(clickFilter);
      clickFilter.connect(clickGain);
      clickGain.connect(this.sfxGain);

      clickSrc.start(now);
      clickSrc.stop(now + 0.035);
    }

    bodyOsc.onended = () => {
      bodyOsc.disconnect();
      bodyFilter.disconnect();
      bodyGain.disconnect();
      clickSrc?.disconnect();
      clickFilter?.disconnect();
      clickGain?.disconnect();
    };
  }

  /**
   * Ancient bronze chime (编钟) synthesis with warm fundamental and soft metallic partials.
   */
  private strikeBronzeChime(
    freq: number,
    startOffset = 0,
    duration = 1.15,
    gainPeak = 0.1
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime + Math.max(0, startOffset);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(gainPeak, now + 0.009);
    master.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    master.connect(this.sfxGain);

    // Bronze chime partial ratios: fundamental, octave, bright bell overtone, fleeting strike ping
    const partials: Array<{ ratio: number; weight: number; decay: number }> = [
      { ratio: 1.0, weight: 0.72, decay: duration },
      { ratio: 2.0, weight: 0.24, decay: duration * 0.68 },
      { ratio: 2.98, weight: 0.09, decay: duration * 0.36 },
      { ratio: 4.02, weight: 0.035, decay: duration * 0.18 },
    ];

    const nodes: AudioNode[] = [master];

    partials.forEach((p, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * p.ratio, now);
      g.gain.setValueAtTime(Math.max(0.0001, p.weight), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + p.decay + 0.03);
      nodes.push(osc, g);
      if (idx === 0) {
        osc.onended = () => {
          for (const node of nodes) {
            node.disconnect();
          }
        };
      }
    });

    // Soft padded mallet tap
    if (this.noiseBuffer) {
      const mallet = ctx.createBufferSource();
      mallet.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(3600, freq * 3.1), now);
      bp.Q.setValueAtTime(3.0, now);
      const mg = ctx.createGain();
      mg.gain.setValueAtTime(0.0001, now);
      mg.gain.linearRampToValueAtTime(gainPeak * 0.22, now + 0.002);
      mg.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);
      mallet.connect(bp);
      bp.connect(mg);
      mg.connect(this.sfxGain);
      mallet.start(now);
      mallet.stop(now + 0.022);
      nodes.push(mallet, bp, mg);
    }
  }

  private playAmbientPhrase(): void {
    if (!this.ambientEnabled || this.muted || this.isPageHidden()) {
      this.stopAmbientTimer();
      return;
    }
    if (!this.ctx || this.ctx.state !== 'running') {
      this.stopAmbientTimer();
      this.attachUnlockListeners();
      return;
    }

    const total = AMBIENT_NOTES.length;
    let nextIdx: number;
    if (this.lastAmbientIdx < 0) {
      nextIdx = Math.floor(Math.random() * total);
    } else if (Math.random() < 0.74) {
      // Gentle stepwise / pentatonic neighboring leap for serene calligraphy atmosphere
      const stepOptions = [-3, -2, -1, 1, 2, 3];
      const delta = stepOptions[Math.floor(Math.random() * stepOptions.length)];
      nextIdx = Math.max(0, Math.min(total - 1, this.lastAmbientIdx + delta));
      if (nextIdx === this.lastAmbientIdx) {
        nextIdx = (this.lastAmbientIdx + 2) % total;
      }
    } else {
      nextIdx = Math.floor(Math.random() * total);
      if (nextIdx === this.lastAmbientIdx) {
        nextIdx = (nextIdx + 1) % total;
      }
    }
    this.lastAmbientIdx = nextIdx;

    const pick = AMBIENT_NOTES[nextIdx];
    // Strictly ultra-low gain 0.025 ~ 0.04 like distant qin in a quiet study
    const gain = 0.025 + Math.random() * 0.015;
    const dur = pick.harmonic ? 1.85 + Math.random() * 0.65 : 1.45 + Math.random() * 0.55;

    this.pluckString({
      freq: pick.freq,
      startOffset: 0,
      duration: dur,
      gainPeak: gain,
      brightness: pick.harmonic ? 0.9 : 0.78,
      harmonicMode: pick.harmonic,
      transientGain: 0.08,
      targetBus: 'ambient',
    });

    // Occasional soft answering harmonic sigh (~24% chance)
    if (Math.random() < 0.24) {
      const answerIdx = Math.min(total - 1, Math.max(0, nextIdx + (nextIdx < total - 3 ? 3 : -2)));
      const answer = AMBIENT_NOTES[answerIdx];
      this.pluckString({
        freq: answer.freq,
        startOffset: 0.42 + Math.random() * 0.26,
        duration: 1.65,
        gainPeak: 0.018 + Math.random() * 0.008,
        brightness: 0.82,
        harmonicMode: true,
        transientGain: 0.05,
        targetBus: 'ambient',
      });
    }

    const nextWait = AMBIENT_MIN_MS + Math.random() * (AMBIENT_MAX_MS - AMBIENT_MIN_MS);
    this.scheduleNextAmbient(nextWait);
  }

  /* ==================== Public SFX API ==================== */

  playSelect(): void {
    // Tactile light pearwood tap + delicate silk string touch
    this.playWoodTap({ baseFreq: 860, gainPeak: 0.048, crispness: 0.9 });
    this.pluckString({
      freq: 523.25,
      startOffset: 0.005,
      duration: 0.14,
      gainPeak: 0.032,
      brightness: 0.85,
      transientGain: 0.1,
    });
  }

  playPlace(stepIndex = 0, combo = 0): void {
    const safeCombo = Math.max(0, Math.floor(combo));
    const ladderIdx =
      safeCombo > 0
        ? Math.min(PENTATONIC_LADDER.length - 1, safeCombo - 1)
        : Math.abs(stepIndex) % 5;
    const freq = PENTATONIC_LADDER[ladderIdx];

    // Higher combo lifts tonal clarity & resonant warmth gently
    const comboBoost = Math.min(1, Math.max(0, safeCombo - 1) / 7);
    const brightness = 0.96 + comboBoost * 0.36;

    // 1. Pearwood movable-type block settling cleanly into the grid
    this.playWoodTap({
      baseFreq: 660 + comboBoost * 150,
      startOffset: 0,
      gainPeak: 0.072,
      crispness: 0.95 + comboBoost * 0.2,
    });

    // 2. Guzheng pentatonic pluck immediately resonating after wood contact
    this.pluckString({
      freq,
      startOffset: 0.007,
      duration: 0.36 + comboBoost * 0.14,
      gainPeak: 0.095 + comboBoost * 0.02,
      brightness,
      transientGain: 0.18,
    });

    // 3. Soft sympathetic harmonic shimmer from combo 3 onward
    if (safeCombo >= 3) {
      const shimmerFreq = safeCombo >= 6 ? freq * 1.5 : freq * 2;
      this.pluckString({
        freq: Math.min(2637.02, shimmerFreq),
        startOffset: 0.024,
        duration: 0.42 + comboBoost * 0.16,
        gainPeak: 0.02 + comboBoost * 0.018,
        harmonicMode: true,
        transientGain: 0.04,
      });
    }
  }

  playWrong(): void {
    // Gentle muted wooden knock + soft low damped string (never harsh or alarming)
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    this.playWoodTap({ baseFreq: 310, gainPeak: 0.06, crispness: 0.5 });

    const now = ctx.currentTime + 0.008;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(215, now);
    osc.frequency.exponentialRampToValueAtTime(158, now + 0.17);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.17);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.072, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.22);
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  playClear(): void {
    // Light wood lift + gentle descending silk brush
    this.playWoodTap({ baseFreq: 780, gainPeak: 0.036, crispness: 0.72 });
    this.pluckString({
      freq: 392.0,
      startOffset: 0.006,
      duration: 0.18,
      gainPeak: 0.055,
      brightness: 0.8,
      transientGain: 0.1,
    });
  }

  playWordComplete(wordLength = 4): void {
    // Warm flowing guzheng cascade along pentatonic scale
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const count = Math.max(3, Math.min(notes.length, wordLength));
    for (let i = 0; i < count; i++) {
      this.pluckString({
        freq: notes[i],
        startOffset: i * 0.064,
        duration: 0.5 + i * 0.045,
        gainPeak: 0.092 + i * 0.007,
        brightness: 1.0 + i * 0.06,
        transientGain: 0.16,
      });
    }
    // Gentle crystalline harmonic finish on the top note
    const topFreq = notes[count - 1];
    this.pluckString({
      freq: topFreq * 2 <= 2100 ? topFreq * 2 : topFreq,
      startOffset: count * 0.064,
      duration: 0.72,
      gainPeak: 0.035,
      harmonicMode: true,
      transientGain: 0.05,
    });
  }

  /** Dual-string harmonic chord when one character completes two intersecting words */
  playDualComplete(): void {
    // Rolled guzheng dual-string dyads ("大撮/小撮" harmony) + floating guqin harmonics
    this.pluckString({
      freq: 523.25, // C5
      startOffset: 0,
      duration: 0.76,
      gainPeak: 0.095,
      brightness: 1.08,
    });
    this.pluckString({
      freq: 783.99, // G5
      startOffset: 0.018,
      duration: 0.82,
      gainPeak: 0.088,
      brightness: 1.12,
    });

    this.pluckString({
      freq: 659.25, // E5
      startOffset: 0.072,
      duration: 0.88,
      gainPeak: 0.09,
      brightness: 1.15,
    });
    this.pluckString({
      freq: 1046.5, // C6
      startOffset: 0.092,
      duration: 0.96,
      gainPeak: 0.092,
      brightness: 1.18,
    });

    // Ethereal high dual harmonics lingering in the air
    this.pluckString({
      freq: 1318.51, // E6 泛音
      startOffset: 0.155,
      duration: 1.15,
      gainPeak: 0.042,
      harmonicMode: true,
      transientGain: 0.06,
    });
    this.pluckString({
      freq: 1567.98, // G6 泛音
      startOffset: 0.185,
      duration: 1.25,
      gainPeak: 0.034,
      harmonicMode: true,
      transientGain: 0.04,
    });
  }

  /** Cinnabar stone seal pressing into xuan paper with warm low thump & delicate afterglow */
  playSealStamp(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;

    // 1. Warm damped low thump (stone seal settling onto cushioned paper)
    const thumpOsc = ctx.createOscillator();
    const thumpFilter = ctx.createBiquadFilter();
    const thumpGain = ctx.createGain();

    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime(142, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(54, now + 0.095);

    thumpFilter.type = 'lowpass';
    thumpFilter.frequency.setValueAtTime(320, now);
    thumpFilter.frequency.exponentialRampToValueAtTime(110, now + 0.13);

    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.linearRampToValueAtTime(0.22, now + 0.006);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.155);

    thumpOsc.connect(thumpFilter);
    thumpFilter.connect(thumpGain);
    thumpGain.connect(this.sfxGain);

    thumpOsc.start(now);
    thumpOsc.stop(now + 0.175);

    // 2. Soft textured paper & cinnabar-paste contact press
    let pressNode: AudioBufferSourceNode | null = null;
    let pressFilter: BiquadFilterNode | null = null;
    let pressGain: GainNode | null = null;
    if (this.noiseBuffer) {
      pressNode = ctx.createBufferSource();
      pressNode.buffer = this.noiseBuffer;

      pressFilter = ctx.createBiquadFilter();
      pressFilter.type = 'bandpass';
      pressFilter.frequency.setValueAtTime(380, now);
      pressFilter.Q.setValueAtTime(1.3, now);

      pressGain = ctx.createGain();
      pressGain.gain.setValueAtTime(0.0001, now);
      pressGain.gain.linearRampToValueAtTime(0.11, now + 0.008);
      pressGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.062);

      pressNode.connect(pressFilter);
      pressFilter.connect(pressGain);
      pressGain.connect(this.sfxGain);

      pressNode.start(now);
      pressNode.stop(now + 0.075);
    }

    thumpOsc.onended = () => {
      thumpOsc.disconnect();
      thumpFilter.disconnect();
      thumpGain.disconnect();
      pressNode?.disconnect();
      pressFilter?.disconnect();
      pressGain?.disconnect();
    };

    // 3. Light graceful stone-jade resonance afterglow
    this.pluckString({
      freq: 440.0,
      startOffset: 0.03,
      duration: 0.56,
      gainPeak: 0.032,
      harmonicMode: true,
      transientGain: 0.03,
    });
    this.pluckString({
      freq: 659.25,
      startOffset: 0.055,
      duration: 0.62,
      gainPeak: 0.024,
      harmonicMode: true,
      transientGain: 0.02,
    });
  }

  /** Ceremonial bronze chime (编钟) pentatonic chord for achievements */
  playAchievement(): void {
    this.strikeBronzeChime(392.0, 0, 1.35, 0.085); // G4 grounding resonance
    this.strikeBronzeChime(523.25, 0.055, 1.3, 0.095); // C5
    this.strikeBronzeChime(659.25, 0.135, 1.35, 0.09); // E5
    this.strikeBronzeChime(783.99, 0.22, 1.45, 0.095); // G5
    this.strikeBronzeChime(1046.5, 0.315, 1.65, 0.1); // C6
    this.pluckString({
      freq: 1318.51,
      startOffset: 0.36,
      duration: 1.3,
      gainPeak: 0.04,
      harmonicMode: true,
      transientGain: 0.04,
    });
  }

  /** Soft wooden fish / water-clock countdown tick for timed "飞花雅试" mode */
  playRushTick(urgent = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    const startFreq = urgent ? 710 : 515;
    const endFreq = urgent ? 605 : 455;
    const peak = urgent ? 0.072 : 0.048;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.042);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(startFreq * 1.15, now);
    filter.Q.setValueAtTime(urgent ? 3.8 : 2.8, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.0035);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (urgent ? 0.072 : 0.064));

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.085);
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
    };

    // Subtle crisp wooden knock companion; urgent adds gentle upper water-drop chime
    this.playWoodTap({
      baseFreq: urgent ? 960 : 640,
      startOffset: 0,
      gainPeak: urgent ? 0.042 : 0.028,
      crispness: urgent ? 1.12 : 0.76,
    });

    if (urgent) {
      this.pluckString({
        freq: 1046.5,
        startOffset: 0.012,
        duration: 0.14,
        gainPeak: 0.026,
        harmonicMode: true,
        transientGain: 0.04,
      });
    }
  }

  playRankUp(): void {
    // Celebratory imperial bronze chime + guzheng cascade flourish
    const chimeNotes = [523.25, 659.25, 783.99, 1046.5, 1174.66];
    chimeNotes.forEach((freq, idx) => {
      this.strikeBronzeChime(freq, idx * 0.085, 1.35 + idx * 0.08, 0.09);
      this.pluckString({
        freq,
        startOffset: idx * 0.085 + 0.02,
        duration: 0.9,
        gainPeak: 0.068,
        brightness: 1.12,
      });
    });
    this.pluckString({
      freq: 1318.51,
      startOffset: 0.48,
      duration: 1.4,
      gainPeak: 0.045,
      harmonicMode: true,
      transientGain: 0.05,
    });
  }

  playLevelComplete(): void {
    // Graceful guzheng pentatonic flourish grounded with a warm low C4 resonance
    this.pluckString({
      freq: 261.63, // C4 warm base
      startOffset: 0,
      duration: 1.35,
      gainPeak: 0.085,
      brightness: 0.85,
      transientGain: 0.12,
    });

    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    notes.forEach((freq, idx) => {
      this.pluckString({
        freq,
        startOffset: idx * 0.086,
        duration: 0.78 + idx * 0.06,
        gainPeak: 0.095 + idx * 0.005,
        brightness: 1.02 + idx * 0.05,
        transientGain: 0.16,
      });
    });

    this.pluckString({
      freq: 1567.98, // G6 subtle harmonic shimmer
      startOffset: 0.56,
      duration: 1.15,
      gainPeak: 0.032,
      harmonicMode: true,
      transientGain: 0.04,
    });
  }
}

export const sound = new SoundEngine();
