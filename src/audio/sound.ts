/**
 * Gentle pentatonic guzheng / chime synthesizer using Web Audio API.
 * Zero external audio files, calm and pleasant for all ages.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Pluck a single warm guzheng-like pentatonic tone */
  private pluck(freq: number, startOffset = 0, duration = 0.42, gainPeak = 0.13): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();
    const harmGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3200, freq * 4.5), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.4), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    harmGain.gain.setValueAtTime(0.0001, now);
    harmGain.gain.linearRampToValueAtTime(gainPeak * 0.25, now + 0.008);
    harmGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.55);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    harmonic.connect(harmGain);
    harmGain.connect(ctx.destination);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + duration + 0.03);
    harmonic.stop(now + duration + 0.03);
  }

  playSelect(): void {
    this.pluck(523.25, 0, 0.11, 0.045); // Soft C5 tap
  }

  playPlace(stepIndex = 0): void {
    // Pentatonic C5, D5, E5, G5, A5 cycling softly
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0];
    const freq = notes[Math.abs(stepIndex) % notes.length];
    this.pluck(freq, 0, 0.34, 0.1);
  }

  playWrong(): void {
    // Gentle low muted wooden tone (never harsh)
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(165, now + 0.16);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playClear(): void {
    this.pluck(392.0, 0, 0.16, 0.06); // Gentle G4
  }

  playWordComplete(wordLength = 4): void {
    // Warm rising guzheng/chime cascade along pentatonic scale
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0];
    const count = Math.max(3, Math.min(5, wordLength));
    for (let i = 0; i < count; i++) {
      this.pluck(notes[i], i * 0.068, 0.48 + i * 0.04, 0.1 + i * 0.008);
    }
  }

  playRankUp(): void {
    // Celebratory imperial bronze chime flourish
    const notes = [523.25, 659.25, 783.99, 1046.5, 1174.66];
    notes.forEach((n, idx) => {
      this.pluck(n, idx * 0.085, 0.85, 0.12);
    });
  }

  playLevelComplete(): void {
    // Graceful guzheng pentatonic flourish: C5 -> D5 -> E5 -> G5 -> A5 -> C6
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    notes.forEach((n, idx) => {
      this.pluck(n, idx * 0.09, 0.72, 0.11);
    });
  }
}

export const sound = new SoundEngine();
