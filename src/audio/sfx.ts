import type { SimEvent } from '../sim/types';

/**
 * Procedural Web Audio API synthesizer for fantasy RPG combat feedback.
 * Zero external MP3/WAV dependencies.
 */
class ProceduralSFX {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastSoundAt: Record<string, number> = {};

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (this.muted) return;
    if (!this.ctx && typeof window !== 'undefined') {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.ctx = new Ctx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private canPlay(key: string, minGapMs: number): boolean {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
    const now = performance.now();
    if (now - (this.lastSoundAt[key] ?? 0) < minGapMs) return false;
    this.lastSoundAt[key] = now;
    return true;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0,
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + durationSec);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playEvents(events: SimEvent[]): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    for (const ev of events) {
      if (ev.type === 'INTERRUPT' && this.canPlay('interrupt', 180)) {
        this.playTone(720, 260, 0.14, 'triangle', 0.12);
        this.playTone(1080, 1440, 0.16, 'sine', 0.09, 0.05);
      } else if (ev.type === 'TAUNT' && this.canPlay('taunt', 260)) {
        this.playTone(170, 220, 0.22, 'sawtooth', 0.08);
      } else if (ev.type === 'LEVEL_UP' && this.canPlay('lvl', 400)) {
        this.playTone(523.25, 523.25, 0.14, 'triangle', 0.1, 0);
        this.playTone(659.25, 659.25, 0.14, 'triangle', 0.1, 0.09);
        this.playTone(783.99, 1046.5, 0.28, 'triangle', 0.11, 0.18);
      } else if (ev.type === 'LOOT_DROPPED' && !ev.autoSalvaged && this.canPlay('loot', 220)) {
        const pitch = ev.item.rarity === 'EPIC' ? 980 : ev.item.rarity === 'RARE' ? 840 : 680;
        this.playTone(pitch, pitch * 1.25, 0.16, 'sine', 0.08);
      } else if (ev.type === 'DAMAGE' && ev.isCrit && this.canPlay('crit', 140)) {
        const jitter = 0.92 + Math.random() * 0.16;
        this.playTone(320 * jitter, 110, 0.12, 'sawtooth', 0.075);
      } else if (ev.type === 'DAMAGE' && !ev.isDodge && this.canPlay('hit', 120)) {
        const jitter = 0.92 + Math.random() * 0.16;
        if (ev.school === 'FIRE') {
          this.playTone(260 * jitter, 90, 0.11, 'sawtooth', 0.045);
        } else if (ev.school === 'FROST') {
          this.playTone(880 * jitter, 420, 0.09, 'triangle', 0.04);
        } else {
          this.playTone(190 * jitter, 75, 0.07, 'square', 0.032);
        }
      } else if (ev.type === 'HEAL' && ev.effectiveAmount > 0 && this.canPlay('heal', 260)) {
        this.playTone(587, 880, 0.14, 'sine', 0.045);
      }
    }
  }
}

export const sfx = new ProceduralSFX();
