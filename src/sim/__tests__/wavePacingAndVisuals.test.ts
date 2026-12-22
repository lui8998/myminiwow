import { describe, expect, it } from 'vitest';
import { CombatEngine } from '../combatEngine';
import { SeededRNG } from '../rng';
import {
  createInitialWavePacingState,
  getWaveBlessingModifiers,
  onWaveClearedPacing,
  selectWaveShrineBuff,
  soundHornStartNextWave,
  WAVE_SHRINE_BUFFS,
} from '../systems/wavePacingEngine';
import { GRAPHICS_QUALITY_PRESETS, getQualityBudget } from '../../renderer/qualityConfig';
import { RIM_LIGHT_PROFILES } from '../../renderer/sotaMaterials';
import { classifyUnitPlate } from '../../renderer/FloatingTextLayer';
import type { UnitState } from '../types';

function makeUnitStub(overrides: Partial<UnitState> & { isElite?: boolean }): UnitState {
  return {
    id: 'unit-1',
    name: 'Test Unit',
    isPlayer: false,
    role: 'DPS',
    level: 1,
    xp: 0,
    xpToNext: 100,
    hp: 100,
    maxHp: 100,
    resource: 100,
    maxResource: 100,
    resourceType: 'MANA',
    baseStats: { stamina: 10, strength: 10, agility: 10, intellect: 10, spirit: 10, armor: 10 },
    computedStats: { stamina: 10, strength: 10, agility: 10, intellect: 10, spirit: 10, armor: 10 },
    weaponDamage: 10,
    attackRange: 2.0,
    moveSpeed: 0.4,
    pos: { x: 0, z: 0 },
    facing: 0,
    gcdRemainingTicks: 0,
    autoAttackTimerTicks: 0,
    autoAttackIntervalTicks: 24,
    ticksSinceManaSpend: 0,
    cooldowns: {},
    buffs: [],
    castState: null,
    currentTargetId: null,
    threatTable: {},
    tauntedByUnitId: null,
    tauntRemainingTicks: 0,
    gambits: [],
    equipment: {},
    talents: {},
    talentPointsAvailable: 0,
    ...overrides,
  };
}

describe('Pillar 4 — Wave Pacing & Campfire Safe Respite', () => {
  it('enters safe campfire respite after clearing N waves when autoAdvance is disabled, rolls 3 shrine buffs, and resumes on Warhorn', () => {
    const state = createInitialWavePacingState();
    state.wavesPerRespite = 3;
    state.autoAdvance = false;
    const rng = new SeededRNG(4242);

    expect(onWaveClearedPacing(state, { rng }).enteredRespite).toBe(false);
    expect(state.wavesClearedInCycle).toBe(1);

    expect(onWaveClearedPacing(state, { rng }).enteredRespite).toBe(false);
    expect(state.wavesClearedInCycle).toBe(2);

    expect(onWaveClearedPacing(state, { rng }).enteredRespite).toBe(true);
    expect(state.inRespite).toBe(true);
    expect(state.shrineChoices).toHaveLength(3);
    expect(state.shrinePickedThisRespite).toBe(false);

    // Pick a blessing from the 3-choice shrine
    const chosenId = state.shrineChoices[0];
    expect(selectWaveShrineBuff(state, chosenId)).toBe(true);
    expect(state.activeBlessing).toBe(chosenId);
    expect(state.shrinePickedThisRespite).toBe(true);

    // Active shrine modifiers apply cleanly
    const mods = getWaveBlessingModifiers(state);
    const buffDef = WAVE_SHRINE_BUFFS[chosenId];
    expect(mods.damageMult).toBeCloseTo(1 + buffDef.damageMultBonus, 5);
    expect(mods.healMult).toBeCloseTo(1 + buffDef.healMultBonus, 5);
    expect(mods.goldMult).toBeCloseTo(1 + buffDef.goldBonusPct, 5);

    // Sound the Warhorn -> exits respite cleanly and advances cycle
    expect(soundHornStartNextWave(state)).toBe(true);
    expect(state.inRespite).toBe(false);
    expect(state.wavesClearedInCycle).toBe(0);
  });

  it('chains waves continuously without pausing when autoAdvance is enabled', () => {
    const state = createInitialWavePacingState();
    state.wavesPerRespite = 3;
    state.autoAdvance = true;
    const rng = new SeededRNG(9001);

    for (let i = 0; i < 6; i++) {
      const res = onWaveClearedPacing(state, { rng });
      expect(res.enteredRespite).toBe(false);
      expect(state.inRespite).toBe(false);
    }
    expect(state.wavesClearedTotal).toBe(6);
  });

  it('CombatEngine freezes enemy spawns during campfire respite, heals party to 100%, and preserves wavePacing across save/load', () => {
    const engine = new CombatEngine(2026);
    engine.setWavePacingConfig({ wavesPerRespite: 3, autoAdvance: false });

    // Wound the party and enter manual campfire respite
    for (const h of engine.party) {
      h.hp = Math.max(1, Math.floor(h.maxHp * 0.4));
      h.resource = Math.floor(h.maxResource * 0.25);
    }
    engine.enterCampRespiteNow();
    expect(engine.getSnapshot().wavePacing.inRespite).toBe(true);
    expect(engine.getSnapshot().wavePacing.shrineChoices).toHaveLength(3);

    // Tick 60 times (6 seconds): ZERO enemies should spawn and party should fully recover!
    for (let t = 0; t < 60; t++) {
      engine.tick();
    }
    const snapDuringRespite = engine.getSnapshot();
    expect(snapDuringRespite.wavePacing.inRespite).toBe(true);
    expect(snapDuringRespite.enemies.length).toBe(0);
    for (const h of snapDuringRespite.party) {
      expect(h.hp).toBe(h.maxHp);
      if (h.resourceType !== 'RAGE') {
        expect(h.resource).toBe(h.maxResource);
      }
    }

    // Pick a shrine buff and verify save/load persistence
    const buffId = snapDuringRespite.wavePacing.shrineChoices[0];
    engine.pickWaveShrineBuff(buffId);
    const saved = engine.serialize();
    const reloaded = CombatEngine.deserialize(saved);
    expect(reloaded.getSnapshot().wavePacing.inRespite).toBe(true);
    expect(reloaded.getSnapshot().wavePacing.activeBlessing).toBe(buffId);

    // Sound the Warhorn -> enemies spawn and combat resumes!
    reloaded.soundNextWaveHorn();
    expect(reloaded.getSnapshot().wavePacing.inRespite).toBe(false);
    expect(reloaded.getSnapshot().enemies.length).toBeGreaterThan(0);
  });
});

describe('Pillars 1–3 — Quality Presets, Rim Light Hierarchy & WoW Unit Plate Classification', () => {
  it('Esports Smooth preset lowers rendering budget cleanly relative to Ultra Quality', () => {
    const ultra = getQualityBudget('ULTRA');
    const smooth = getQualityBudget('SMOOTH');
    expect(GRAPHICS_QUALITY_PRESETS.ULTRA.enableShadows).toBe(true);
    expect(GRAPHICS_QUALITY_PRESETS.SMOOTH.enableShadows).toBe(false);
    expect(smooth.pixelRatioCap).toBeLessThan(ultra.pixelRatioCap);
    expect(smooth.grassVisibleRatio).toBeLessThan(ultra.grassVisibleRatio);
    expect(smooth.enableBloom).toBe(false);
    expect(smooth.enableVolumetricFog).toBe(false);
    expect(smooth.enableFellowVerletCape).toBe(false);
    expect(smooth.horizonUpdateStride).toBeGreaterThan(ultra.horizonUpdateStride);
  });

  it('enforces cinematic figure-ground rim light hierarchy (HERO > ENEMY > FELLOW > PROP)', () => {
    expect(RIM_LIGHT_PROFILES.HERO.intensity).toBeGreaterThan(RIM_LIGHT_PROFILES.ENEMY.intensity);
    expect(RIM_LIGHT_PROFILES.ENEMY.intensity).toBeGreaterThan(RIM_LIGHT_PROFILES.FELLOW.intensity);
    expect(RIM_LIGHT_PROFILES.FELLOW.intensity).toBeGreaterThan(RIM_LIGHT_PROFILES.PROP.intensity);
  });

  it('classifies MC, party teammates, elite/bosses, hostile engaged mobs, and neutral mobs distinctly', () => {
    expect(classifyUnitPlate(makeUnitStub({ isPlayer: true, isMainCharacter: true }))).toBe('MAIN_CHARACTER');
    expect(classifyUnitPlate(makeUnitStub({ isPlayer: true, isMainCharacter: false }))).toBe('PARTY_MEMBER');
    expect(classifyUnitPlate(makeUnitStub({ isPlayer: false, isBoss: true }))).toBe('ENEMY_BOSS_ELITE');
    expect(classifyUnitPlate(makeUnitStub({ isPlayer: false, isElite: true }))).toBe('ENEMY_BOSS_ELITE');
    expect(classifyUnitPlate(makeUnitStub({ isPlayer: false, currentTargetId: 'hero-1' }))).toBe('ENEMY_HOSTILE');
    expect(classifyUnitPlate(makeUnitStub({ isPlayer: false, hp: 60, maxHp: 100 }))).toBe('ENEMY_HOSTILE');
    expect(classifyUnitPlate(makeUnitStub({ isPlayer: false, hp: 100, maxHp: 100, currentTargetId: null }))).toBe(
      'ENEMY_NEUTRAL',
    );
  });
});
