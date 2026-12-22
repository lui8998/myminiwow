import { spatialAudio } from '../art/SpatialAudioSynth';
import type { MagicSchool } from '../assets/assetManifest';
import type { SimEvent } from '../sim/types';

/**
 * Unified Warcraft Combat Audio Dispatcher.
 * Delegates all combat events to SpatialAudioSynth (metallic steel clangs, shield blocks,
 * 7 magic schools, taunt roars, interrupt shatters, coin cascades, level-up brass fanfares,
 * and biome ambient soundscapes) with zero external audio asset dependencies.
 */
class ProceduralSFX {
  private muted = false;
  private volume = 0.72;
  private lastSoundAt: Record<string, number> = {};
  private lastAmbientAt = 0;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    spatialAudio.setMuted(muted);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(vol: number): void {
    const clamped = Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : 0.72;
    this.volume = clamped;
    spatialAudio.setVolume(clamped);
  }

  public getVolume(): number {
    return this.volume;
  }

  public unlock(): void {
    if (this.muted) return;
    spatialAudio.unlock();
  }

  private canPlay(key: string, minGapMs: number): boolean {
    if (this.muted || this.volume <= 0.005) return false;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (this.lastSoundAt[key] ?? 0) < minGapMs) return false;
    this.lastSoundAt[key] = now;
    return true;
  }

  public tickAmbient(biome: 'FOREST' | 'CAMP' | 'DUNGEON'): void {
    if (this.muted || this.volume <= 0.01) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const gap = biome === 'CAMP' ? 1850 : biome === 'DUNGEON' ? 4200 : 3400;
    if (now - this.lastAmbientAt < gap) return;
    this.lastAmbientAt = now;
    spatialAudio.playAmbientPulse(biome);
  }

  public playEvents(events: SimEvent[]): void {
    if (this.muted || this.volume <= 0.005) return;
    for (const ev of events) {
      const randPan = (Math.random() - 0.5) * 0.45;
      if (ev.type === 'INTERRUPT' && this.canPlay('interrupt', 180)) {
        spatialAudio.playInterruptSnap(randPan);
      } else if (ev.type === 'TAUNT' && this.canPlay('taunt', 260)) {
        spatialAudio.playTauntRoar(randPan);
      } else if (ev.type === 'LEVEL_UP' && this.canPlay('lvl', 550)) {
        spatialAudio.playLevelUpFanfare();
      } else if (ev.type === 'LOOT_DROPPED' && !ev.autoSalvaged && this.canPlay('loot', 220)) {
        const rarity = ev.item.rarity;
        if (rarity === 'LEGENDARY' || rarity === 'EPIC' || rarity === 'RARE') {
          spatialAudio.playLootBeamChime(rarity, randPan);
        } else {
          spatialAudio.playCoinJingle(randPan);
        }
      } else if (ev.type === 'PET_LOOT_FETCHED' && this.canPlay('coin', 240)) {
        spatialAudio.playCoinJingle(randPan);
      } else if (ev.type === 'BOUNTY_COMPLETED' && this.canPlay('coin', 240)) {
        spatialAudio.playCoinJingle(0);
      } else if (ev.type === 'DAMAGE') {
        if ((ev.isBlock || ev.isParry) && this.canPlay('block', 130)) {
          spatialAudio.playShieldBlock(randPan);
        } else if (!ev.isDodge && !ev.isMiss) {
          if (ev.school === 'PHYSICAL') {
            if (ev.isCrit && this.canPlay('crit', 135)) {
              spatialAudio.playSteelClang(randPan, true);
            } else if (this.canPlay('hit', 120)) {
              spatialAudio.playSteelClang(randPan, false);
            }
          } else if (this.canPlay(`spell_${ev.school}`, 150)) {
            spatialAudio.playSpellImpact(ev.school as MagicSchool, randPan);
          }
        }
      } else if (ev.type === 'HEAL' && ev.effectiveAmount > 0 && this.canPlay('heal', 280)) {
        spatialAudio.playSpellImpact('HOLY', randPan);
      }
    }
  }
}

export const sfx = new ProceduralSFX();
