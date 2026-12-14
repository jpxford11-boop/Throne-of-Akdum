export class SoundEngine {
  ctx: AudioContext | null = null;
  muted = false;
  volume = 0.85;
  private noiseBuffer: AudioBuffer | null = null;
  private unlocked = false;
  private lastHoofTime = 0;
  private lastDrumTime = 0;
  private lastTrumpetTime = 0;
  private lastMeleeTime = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.unlock();
      };
      window.addEventListener('pointerdown', unlock, { once: true, passive: true });
      window.addEventListener('keydown', unlock, { once: true, passive: true });
    }
  }

  unlock() {
    if (this.unlocked) return;
    const ctx = this.ensureCtx(true);
    if (ctx) {
      this.unlocked = true;
    }
  }

  private ensureCtx(forceForUnlock = false): AudioContext | null {
    if (!forceForUnlock && (this.muted || this.volume <= 0.01)) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuffer) {
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  private v(base: number): number {
    return base * this.volume;
  }

  playClick() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(540, t);
    osc.frequency.exponentialRampToValueAtTime(310, t + 0.042);
    gain.gain.setValueAtTime(this.v(0.055), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.052);
  }

  playOrder() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(490, t + 0.06);
    gain.gain.setValueAtTime(this.v(0.055), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.075);
  }

  /** Deep brass war-horn chord (sawtooth + low-pass filter sweep) for deployment or army charge */
  playWarHorn() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Deep Aksumite horn fifth chord (D2 + A2 + F#3)
    const freqs = [110, 164.81, 220];
    const master = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, t);
    filter.frequency.exponentialRampToValueAtTime(1450, t + 0.22);
    filter.frequency.exponentialRampToValueAtTime(560, t + 0.95);
    filter.Q.value = 1.8;

    master.gain.setValueAtTime(0.001, t);
    master.gain.linearRampToValueAtTime(this.v(0.11), t + 0.09);
    master.gain.setValueAtTime(this.v(0.095), t + 0.55);
    master.gain.exponentialRampToValueAtTime(0.001, t + 1.05);

    filter.connect(master).connect(ctx.destination);

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 0.96, t);
      osc.frequency.linearRampToValueAtTime(freq, t + 0.12);
      osc.detune.setValueAtTime((idx - 1) * 6, t);
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + 1.08);
    });
  }

  /** Resonant brassy pitch-bend sweep when selecting or charging with War Elephants */
  playElephantTrumpet() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = performance.now();
    if (now - this.lastTrumpetTime < 650) return;
    this.lastTrumpetTime = now;

    const t = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';

    // Pitch bend up then resonant downward bellow
    osc1.frequency.setValueAtTime(215, t);
    osc1.frequency.exponentialRampToValueAtTime(560, t + 0.14);
    osc1.frequency.exponentialRampToValueAtTime(175, t + 0.52);

    osc2.frequency.setValueAtTime(325, t);
    osc2.frequency.exponentialRampToValueAtTime(740, t + 0.14);
    osc2.frequency.exponentialRampToValueAtTime(220, t + 0.52);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, t);
    filter.frequency.linearRampToValueAtTime(1180, t + 0.15);
    filter.frequency.exponentialRampToValueAtTime(480, t + 0.5);
    filter.Q.value = 2.6;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(this.v(0.1), t + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.54);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain).connect(ctx.destination);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.56);
    osc2.stop(t + 0.56);
  }

  /** Filtered white-noise whoosh for Sabaean Archers volleys */
  playArrowVolley() {
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuffer) return;
    const t = ctx.currentTime;
    for (let burst = 0; burst < 3; burst++) {
      const off = burst * 0.028;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400 + burst * 320, t + off);
      filter.frequency.exponentialRampToValueAtTime(1150, t + off + 0.09);
      filter.Q.value = 2.1;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(this.v(0.002), t + off);
      gain.gain.linearRampToValueAtTime(this.v(0.052), t + off + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + off + 0.11);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(t + off, 0, 0.12);
    }
  }

  playJavelinThrow() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(840, t);
    osc.frequency.exponentialRampToValueAtTime(250, t + 0.07);
    gain.gain.setValueAtTime(this.v(0.042), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.085);
  }

  /** Low torsion creak & sub-bass launch thud for Siege Engineers */
  playOnagerFire() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.24);
    oGain.gain.setValueAtTime(this.v(0.18), t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(oGain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.27);

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 460;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(this.v(0.11), t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      src.connect(filter).connect(nGain).connect(ctx.destination);
      src.start(t, 0, 0.24);
    }
  }

  /** Sub-bass thud + stone crackle on boulder impact */
  playBoulderImpact() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;

    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.32);
    sGain.gain.setValueAtTime(this.v(0.2), t);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    sub.connect(sGain).connect(ctx.destination);
    sub.start(t);
    sub.stop(t + 0.35);

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(780, t);
      filter.frequency.exponentialRampToValueAtTime(220, t + 0.34);
      filter.Q.value = 1.2;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(this.v(0.13), t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      src.connect(filter).connect(nGain).connect(ctx.destination);
      src.start(t, 0, 0.36);
    }
  }

  /** Crisp metallic sword & spear clinks during melee engagement */
  playMeleeHit() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = performance.now();
    if (now - this.lastMeleeTime < 75) return;
    this.lastMeleeTime = now;

    const t = ctx.currentTime;
    const base = 1380 + Math.random() * 520;

    [base, base * 1.47].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.085);
      gain.gain.setValueAtTime(this.v(idx === 0 ? 0.045 : 0.022), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.095);
    });
  }

  /** Triumphant 3-note brass fanfare for victory modal */
  playVictoryFanfare() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [293.66, 369.99, 587.33]; // D4 - F#4 - D5
    const offsets = [0, 0.16, 0.34];
    const durations = [0.15, 0.16, 0.65];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t + offsets[i]);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(950, t + offsets[i]);
      filter.frequency.exponentialRampToValueAtTime(2100, t + offsets[i] + 0.08);
      filter.frequency.exponentialRampToValueAtTime(1100, t + offsets[i] + durations[i]);

      gain.gain.setValueAtTime(0.001, t + offsets[i]);
      gain.gain.linearRampToValueAtTime(this.v(0.085), t + offsets[i] + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offsets[i] + durations[i]);

      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(t + offsets[i]);
      osc.stop(t + offsets[i] + durations[i] + 0.03);
    });
  }

  playHoofbeats() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = performance.now();
    if (now - this.lastHoofTime < 550) return;
    this.lastHoofTime = now;
    const t = ctx.currentTime;

    [0, 0.065, 0.145, 0.21].forEach((off, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx % 2 === 0 ? 155 : 132, t + off);
      osc.frequency.exponentialRampToValueAtTime(60, t + off + 0.045);
      gain.gain.setValueAtTime(this.v(0.05), t + off);
      gain.gain.exponentialRampToValueAtTime(0.001, t + off + 0.05);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t + off);
      osc.stop(t + off + 0.055);
    });
  }

  playKeberoDrums() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = performance.now();
    if (now - this.lastDrumTime < 450) return;
    this.lastDrumTime = now;
    const t = ctx.currentTime;

    [0, 0.075, 0.15, 0.23, 0.31].forEach((off, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx % 2 === 0 ? 128 : 98, t + off);
      osc.frequency.exponentialRampToValueAtTime(52, t + off + 0.08);
      gain.gain.setValueAtTime(this.v(idx === 4 ? 0.075 : 0.05), t + off);
      gain.gain.exponentialRampToValueAtTime(0.001, t + off + 0.09);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t + off);
      osc.stop(t + off + 0.095);
    });
  }

  playLevelUp() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [440, 554.37, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.07);
      gain.gain.setValueAtTime(this.v(0.05), t + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t + i * 0.07);
      osc.stop(t + i * 0.07 + 0.19);
    });
  }

  playBuild() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [0, 0.08].forEach((off, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 190 : 250, t + off);
      osc.frequency.exponentialRampToValueAtTime(95, t + off + 0.06);
      gain.gain.setValueAtTime(this.v(0.05), t + off);
      gain.gain.exponentialRampToValueAtTime(0.001, t + off + 0.065);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t + off);
      osc.stop(t + off + 0.07);
    });
  }
}

export const soundEngine = new SoundEngine();
export const audio = soundEngine;
