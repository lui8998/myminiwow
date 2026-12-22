/**
 * Chronicles of Dawnshire (v4.0 Titan Architecture)
 * Procedural WebAudio Spatial SFX & Cave Reverb Synthesizer.
 *
 * Zero external .mp3/.wav files. Synthesizes:
 *  - Metallic FM Steel Clangs & Heavy 2H Melee Crits
 *  - 7 Distinct Magic School Spell Impacts (Fire, Frost, Arcane, Holy, Shadow, Nature, Physical)
 *  - DBM Boss Warning Brass Airhorn ("3-2-1" Urgent Alert)
 *  - Diablo/Warcraft Loot Sky-Beam Drop Chimes (Rare -> Legendary Gong)
 *  - Spell Interrupt Snap, Runic Forge Anvil Hammer & Dragon Roar
 *  - Real-time StereoPanner spatialization + ConvolverNode procedural Dungeon Cave Reverb
 *  - Spacebar Bullet-Time (0.15x) global pitch-shift modulation
 */

import type { ItemRarity, MagicSchool } from '../assets/assetManifest';

export type AcousticEnvironment = 'OPEN_SHIRE' | 'DUNGEON_CAVE';

export function clampPan(pan: number): number {
  if (!Number.isFinite(pan)) return 0;
  return Math.max(-1, Math.min(1, pan));
}

export function computeBulletTimePitchFactor(timeScale: number): number {
  const clamped = Math.max(0.15, Math.min(1.5, timeScale));
  return Number((0.55 + clamped * 0.45).toFixed(4));
}

/**
 * Deterministic stereo impulse-response sample generator for the Dungeon Cave ConvolverNode.
 * Pure math function so it can be unit-tested in Node without DOM AudioContext.
 */
export function generateCaveImpulseSamples(
  sampleRate: number,
  durationSec = 1.65,
  decayPower = 2.8,
): { left: Float32Array; right: Float32Array } {
  const length = Math.max(128, Math.floor(sampleRate * durationSec));
  const left = new Float32Array(length);
  const right = new Float32Array(length);

  // Deterministic LCG PRNG so reverb tail is reproducible
  let seed = 0x51a7c0de;
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 4294967296) * 2 - 1;
  };

  let lpL = 0;
  let lpR = 0;
  for (let i = 0; i < length; i++) {
    const t = i / length;
    const env = Math.pow(1 - t, decayPower);
    // Warm low-pass damping simulating stone cave reflections
    const damp = 0.22 + (1 - t) * 0.45;
    lpL = lpL + damp * (nextRand() - lpL);
    lpR = lpR + damp * (nextRand() - lpR);
    left[i] = lpL * env * 0.85;
    right[i] = lpR * env * 0.85;
  }

  // Distinct early stone wall slap-back taps at ~28ms, ~64ms, ~110ms
  const taps: Array<[number, number, number]> = [
    [0.028, 0.55, 0.35],
    [0.064, 0.28, 0.46],
    [0.11, 0.34, 0.25],
  ];
  for (const [sec, ampL, ampR] of taps) {
    const idx = Math.floor(sec * sampleRate);
    if (idx < length) {
      left[idx] = Math.max(-1, Math.min(1, (left[idx] ?? 0) + ampL));
      right[idx] = Math.max(-1, Math.min(1, (right[idx] ?? 0) + ampR));
    }
  }

  return { left, right };
}

export class SpatialAudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private masterVolume = 0.72;
  private environment: AcousticEnvironment = 'DUNGEON_CAVE';
  private timeScale = 1.0;

  private ensureContext(): AudioContext | null {
    if (this.muted || this.masterVolume <= 0.001 || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;

      const ctx = new AudioCtor();
      const master = ctx.createGain();
      master.gain.value = this.masterVolume * 0.62;
      master.connect(ctx.destination);

      const dry = ctx.createGain();
      const wet = ctx.createGain();
      const convolver = ctx.createConvolver();

      // Build procedural stereo Cave Reverb Impulse Response
      const ir = generateCaveImpulseSamples(ctx.sampleRate, 1.65, 2.75);
      const irBuf = ctx.createBuffer(2, ir.left.length, ctx.sampleRate);
      irBuf.copyToChannel(ir.left as Float32Array<ArrayBuffer>, 0);
      irBuf.copyToChannel(ir.right as Float32Array<ArrayBuffer>, 1);
      convolver.buffer = irBuf;

      dry.connect(master);
      convolver.connect(wet);
      wet.connect(master);

      // Shared white-noise buffer for steel scrapes, fire crackles, and impacts
      const nLen = Math.floor(ctx.sampleRate * 0.8);
      const nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
      const nData = nBuf.getChannelData(0);
      for (let i = 0; i < nLen; i++) {
        nData[i] = Math.random() * 2 - 1;
      }

      this.ctx = ctx;
      this.masterGain = master;
      this.dryGain = dry;
      this.wetGain = wet;
      this.convolver = convolver;
      this.noiseBuffer = nBuf;
      this.applyEnvironmentMix();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private applyEnvironmentMix(): void {
    if (!this.dryGain || !this.wetGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.environment === 'DUNGEON_CAVE') {
      this.dryGain.gain.setTargetAtTime(0.82, now, 0.03);
      this.wetGain.gain.setTargetAtTime(0.46, now, 0.03);
    } else {
      this.dryGain.gain.setTargetAtTime(0.96, now, 0.03);
      this.wetGain.gain.setTargetAtTime(0.08, now, 0.03);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.masterVolume * 0.62, this.ctx.currentTime, 0.02);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(vol: number): void {
    const clamped = Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : 0.72;
    this.masterVolume = clamped;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : clamped * 0.62, this.ctx.currentTime, 0.02);
    }
  }

  public getVolume(): number {
    return this.masterVolume;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setEnvironment(env: AcousticEnvironment): void {
    this.environment = env;
    this.applyEnvironmentMix();
  }

  public getEnvironment(): AcousticEnvironment {
    return this.environment;
  }

  public setBulletTimeScale(scale: number): void {
    this.timeScale = Math.max(0.15, Math.min(1.5, scale));
  }

  public getBulletTimeScale(): number {
    return this.timeScale;
  }

  private createSpatialBus(ctx: AudioContext, pan: number): GainNode {
    const bus = ctx.createGain();
    const clampedPan = clampPan(pan);
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = clampedPan;
      bus.connect(panner);
      if (this.dryGain) panner.connect(this.dryGain);
      if (this.convolver) panner.connect(this.convolver);
    } else {
      if (this.dryGain) bus.connect(this.dryGain);
      if (this.convolver) bus.connect(this.convolver);
    }
    return bus;
  }

  /**
   * 1. Metallic Steel Clang / Heavy 2H Melee Crit (Inharmonic bell partials + filtered scrape)
   */
  public playSteelClang(pan = 0, isCrit = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const pitch = computeBulletTimePitchFactor(this.timeScale);
    const out = this.createSpatialBus(ctx, pan);

    const partials = isCrit ? [280, 610, 1180, 1940, 2860] : [420, 960, 1780, 2640];
    partials.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(freq * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(freq * pitch * 0.72, now + (isCrit ? 0.34 : 0.18));

      const amp = (isCrit ? 0.22 : 0.14) / (idx + 1);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, now + (isCrit ? 0.36 : 0.19));

      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.38);
    });

    // Sub-bass impact punch on Crit
    if (isCrit) {
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(135 * pitch, now);
      sub.frequency.exponentialRampToValueAtTime(38 * pitch, now + 0.24);
      subG.gain.setValueAtTime(0.45, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      sub.connect(subG);
      subG.connect(out);
      sub.start(now);
      sub.stop(now + 0.28);
    }

    // Metallic blade scrape transient
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400 * pitch, now);
      bp.Q.value = 2.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(isCrit ? 0.32 : 0.2, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(out);
      src.start(now);
      src.stop(now + 0.12);
    }
  }

  /**
   * 2. Magic School Spell Impacts (Fire, Frost, Arcane, Holy, Shadow, Nature, Physical)
   */
  public playSpellImpact(school: MagicSchool, pan = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const pitch = computeBulletTimePitchFactor(this.timeScale);
    const out = this.createSpatialBus(ctx, pan);

    if (school === 'FIRE') {
      // Filtered combustion whoosh + low detonation boom
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1600 * pitch, now);
        lp.frequency.exponentialRampToValueAtTime(180 * pitch, now + 0.45);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.45, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        src.connect(lp);
        lp.connect(g);
        g.connect(out);
        src.start(now);
        src.stop(now + 0.5);
      }
      const boom = ctx.createOscillator();
      const bg = ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(140 * pitch, now);
      boom.frequency.exponentialRampToValueAtTime(36 * pitch, now + 0.35);
      bg.gain.setValueAtTime(0.42, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      boom.connect(bg);
      bg.connect(out);
      boom.start(now);
      boom.stop(now + 0.4);
    } else if (school === 'FROST') {
      // Crystalline shattering high chimes
      [1180, 1760, 2349, 3135].forEach((hz, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const start = now + idx * 0.025;
        osc.frequency.setValueAtTime(hz * pitch, start);
        osc.frequency.exponentialRampToValueAtTime(hz * 0.94 * pitch, start + 0.3);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.16, start + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
        osc.connect(g);
        g.connect(out);
        osc.start(start);
        osc.stop(start + 0.36);
      });
    } else if (school === 'HOLY') {
      // Cathedral major-9th radiant shimmer chord
      [523.25, 659.25, 783.99, 1174.66].forEach((hz) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(hz * pitch, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.13, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.68);
      });
    } else if (school === 'ARCANE') {
      // Resonant sweeping synth pulse
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();
      osc1.type = 'sawtooth';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(340 * pitch, now);
      osc1.frequency.exponentialRampToValueAtTime(980 * pitch, now + 0.22);
      osc2.frequency.setValueAtTime(680 * pitch, now);
      osc2.frequency.exponentialRampToValueAtTime(420 * pitch, now + 0.32);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100 * pitch, now);
      filter.Q.value = 3.2;

      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(g);
      g.connect(out);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.38);
      osc2.stop(now + 0.38);
    } else if (school === 'SHADOW') {
      // Detuned void sub-drone
      [110, 116.5, 220].forEach((hz) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(hz * pitch, now);
        osc.frequency.exponentialRampToValueAtTime(hz * 0.62 * pitch, now + 0.48);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 460;
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        osc.connect(lp);
        lp.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.52);
      });
    } else if (school === 'NATURE') {
      // Warm harmonic emerald wind swell
      [392, 493.88, 587.33].forEach((hz, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const st = now + i * 0.04;
        osc.frequency.setValueAtTime(hz * pitch, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.14, st + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.42);
        osc.connect(g);
        g.connect(out);
        osc.start(st);
        osc.stop(st + 0.45);
      });
    } else {
      this.playSteelClang(pan, false);
    }
  }

  /**
   * 3. Iconic DBM Brass Warning Horn ("RUN AWAY LITTLE GIRL!" / 3-2-1 Boss Alert)
   */
  public playDbmAirhorn(urgent = true): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const pitch = computeBulletTimePitchFactor(this.timeScale);
    const out = this.createSpatialBus(ctx, 0);

    const blasts = urgent ? [0, 0.24] : [0];
    for (const offset of blasts) {
      const start = now + offset;
      const baseHz = (urgent ? 233.08 : 196.0) * pitch; // Bb3 / G3 dramatic raid brass
      [baseHz, baseHz * 1.007, baseHz * 1.498, baseHz * 2.0].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, start);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, start);
        filter.frequency.exponentialRampToValueAtTime(1950, start + 0.05);
        filter.frequency.exponentialRampToValueAtTime(680, start + 0.32);

        const amp = idx === 0 ? 0.16 : 0.1;
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(amp, start + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.34);

        osc.connect(filter);
        filter.connect(g);
        g.connect(out);
        osc.start(start);
        osc.stop(start + 0.36);
      });
    }
  }

  /**
   * 4. Diablo / Warcraft Loot Sky-Beam Drop Chime (scales from Rare sparkle to Legendary Gong!)
   */
  public playLootBeamChime(rarity: ItemRarity, pan = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const pitch = computeBulletTimePitchFactor(this.timeScale);
    const out = this.createSpatialBus(ctx, pan);

    const notes =
      rarity === 'LEGENDARY'
        ? [261.63, 392.0, 523.25, 659.25, 1046.5]
        : rarity === 'EPIC'
        ? [440, 554.37, 659.25, 880]
        : [523.25, 659.25, 783.99];

    notes.forEach((hz, idx) => {
      const start = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = rarity === 'LEGENDARY' && idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(hz * pitch, start);

      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(rarity === 'LEGENDARY' ? 0.18 : 0.13, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, start + (rarity === 'LEGENDARY' ? 1.05 : 0.55));

      osc.connect(g);
      g.connect(out);
      osc.start(start);
      osc.stop(start + 1.1);
    });
  }

  /**
   * 5. Crisp Spell-Interrupt Shatter Snap
   */
  public playInterruptSnap(pan = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const pitch = computeBulletTimePitchFactor(this.timeScale);
    const out = this.createSpatialBus(ctx, pan);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1420 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(240 * pitch, now + 0.14);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /**
   * 6. Runic Skill Forge Anvil Hammer Strike
   */
  public playForgeAnvil(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialBus(ctx, 0);
    [880, 1342, 2110, 3260].forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, now);
      g.gain.setValueAtTime(0.2 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.65);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.68);
    });
  }
  /**
   * 7. Heavy Shield Block Metallic Clank + Oak Buckler Thud
   */
  public playShieldBlock(pan = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pitch = computeBulletTimePitchFactor(this.timeScale);
    const out = this.createSpatialBus(ctx, pan);

    // Metallic rim ring
    [520, 945, 1620].forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(hz * 0.86 * pitch, now + 0.16);
      g.gain.setValueAtTime(0.14 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.2);
    });
    // Heavy wooden/iron impact thud
    const thud = ctx.createOscillator();
    const tg = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(145 * pitch, now);
    thud.frequency.exponentialRampToValueAtTime(48 * pitch, now + 0.12);
    tg.gain.setValueAtTime(0.26, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    thud.connect(tg);
    tg.connect(out);
    thud.start(now);
    thud.stop(now + 0.15);
  }

  /**
   * 8. Crisp Gold Coin Bag Jingle Cascade
   */
  public playCoinJingle(pan = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialBus(ctx, pan);
    [2217.46, 2637.02, 3135.96].forEach((hz, idx) => {
      const start = now + idx * 0.042;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.11, start + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, start + 0.24);
      osc.connect(g);
      g.connect(out);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }

  /**
   * 9. Triumphant Warcraft Level-Up Brass Fanfare & Golden Shimmer
   */
  public playLevelUpFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialBus(ctx, 0);
    // Warm rising heroic C-major brass fifth + octave chord
    const notes: Array<[number, number, number]> = [
      [261.63, 0.0, 0.28],
      [329.63, 0.1, 0.28],
      [392.0, 0.2, 0.34],
      [523.25, 0.32, 0.72],
      [659.25, 0.36, 0.68],
      [783.99, 0.4, 0.65],
    ];
    for (const [hz, offset, dur] of notes) {
      const start = now + offset;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(hz, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1650, start);
      filter.frequency.exponentialRampToValueAtTime(920, start + dur);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.11, start + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
      osc.connect(filter);
      filter.connect(g);
      g.connect(out);
      osc.start(start);
      osc.stop(start + dur + 0.04);
    }
  }

  /**
   * 10. Heroic Tank Taunt War-Shout + Shield Slam Snap
   */
  public playTauntRoar(pan = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pitch = computeBulletTimePitchFactor(this.timeScale);
    const out = this.createSpatialBus(ctx, pan);

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(92 * pitch, now + 0.24);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, now);
    filter.Q.value = 2.4;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(filter);
    filter.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  /**
   * 11. Subtle Procedural Biome Ambient Pulse (Forest birds/wind, Camp bonfire crackle, Dungeon cave breeze)
   */
  public playAmbientPulse(biome: 'FOREST' | 'CAMP' | 'DUNGEON'): void {
    if (this.muted || this.masterVolume <= 0.01) return;
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pan = (Math.random() - 0.5) * 1.1;
    const out = this.createSpatialBus(ctx, pan);

    if (biome === 'CAMP') {
      // Cozy bonfire wood crackle pop + warm low ember hum
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1900 + Math.random() * 1600, now);
        bp.Q.value = 3.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0005, now);
        g.gain.linearRampToValueAtTime(0.045, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 0.07);
        src.connect(bp);
        bp.connect(g);
        g.connect(out);
        src.start(now, Math.random() * 0.4, 0.09);
      }
      return;
    }

    if (biome === 'DUNGEON') {
      // Distant subterranean stone wind breath
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(64 + Math.random() * 14, now);
      osc.frequency.linearRampToValueAtTime(55, now + 1.4);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(190, now);
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(0.032, now + 0.45);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 1.5);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 1.55);
      return;
    }

    // FOREST: Gentle sunlit woodland bird trill or soft leaf breeze
    if (Math.random() < 0.62) {
      const baseHz = 1850 + Math.random() * 750;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseHz, now);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 1.24, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.94, now + 0.19);
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(0.028, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.22);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.24);
    } else if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(480, now);
      lp.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(0.022, now + 0.3);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.75);
      src.connect(lp);
      lp.connect(g);
      g.connect(out);
      src.start(now, 0, 0.78);
    }
  }
}

export const spatialAudio = new SpatialAudioSynth();
