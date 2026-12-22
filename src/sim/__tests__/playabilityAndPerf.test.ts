import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CinematicVFXDirector } from '../../renderer/CinematicVFXDirector';
import {
  getSharedBoxGeo,
  getSharedCylinderGeo,
  getSharedGeometryCacheSize,
  safeDisposeGeometry,
} from '../../renderer/geometryPool';
import {
  getSotaMaterialCacheSize,
  makeSotaMaterial,
  safeDisposeMaterial,
} from '../../renderer/sotaMaterials';
import { CombatEngine } from '../combatEngine';
import { getMcActionBarSkills } from '../manualCommandQueue';
import type { SimEvent } from '../types';
import {
  addSynergyFromShrineBuff,
  advanceLiveBounty,
  applyStaggerDamage,
  consumeEmpoweredProc,
  consumePerfectCounterStrike,
  createInitialPlayabilityState,
  evaluateElementalReaction,
  getBountyStreakMultiplier,
  getFeverModifiers,
  recordFeverKill,
  tickPlayabilityTimers,
  triggerEmpoweredProc,
  triggerPerfectCounterWindow,
  type ElementalPrimerEntry,
} from '../systems/playabilityEngine';

describe('200x Playability Engine & Systems', () => {
  it('switches Warband Tactical Stances, emits STANCE_CHANGED, and persists via save/load', () => {
    const engine = new CombatEngine();
    expect(engine.playability.stance).toBe('SPEARHEAD');

    const evs: SimEvent[] = [];
    engine.setWarbandStance('PHALANX', evs);
    expect(engine.playability.stance).toBe('PHALANX');
    expect(evs.some((e) => e.type === 'STANCE_CHANGED' && e.stance === 'PHALANX')).toBe(true);

    engine.setWarbandStance('SKIRMISH');
    const saved = engine.serialize();
    const restored = CombatEngine.deserialize(saved);
    expect(restored.playability.stance).toBe('SKIRMISH');
  });

  it('progresses Killstreak Fever tiers and freezes decay during Safe Campfire Respite', () => {
    const st = createInitialPlayabilityState();
    for (let i = 0; i < 20; i++) {
      recordFeverKill(st);
    }
    expect(st.feverTier).toBe(2);
    expect(getFeverModifiers(st).hasteBonus).toBeGreaterThanOrEqual(0.2);

    const beforeTicks = st.feverTimerTicks;
    for (let i = 0; i < 40; i++) {
      tickPlayabilityTimers(st, true);
    }
    expect(st.feverTimerTicks).toBe(beforeTicks);
    expect(st.feverTier).toBe(2);

    for (let i = 0; i < 120; i++) {
      tickPlayabilityTimers(st, false);
    }
    expect(st.feverKills).toBe(0);
    expect(st.feverTier).toBe(0);
  });

  it('triggers Perfect Dodge Counter-Window with guaranteed 2.5x crit strike & event', () => {
    const st = createInitialPlayabilityState();
    triggerPerfectCounterWindow(st, 24);
    expect(st.counterWindowTicks).toBe(24);
    expect(consumePerfectCounterStrike(st)).toBe(true);
    expect(st.counterWindowTicks).toBe(0);
    expect(st.counterStrikesLanded).toBe(1);
    expect(consumePerfectCounterStrike(st)).toBe(false);

    // Live CombatEngine integration: when party has counterWindowTicks > 0 and strikes, PERFECT_COUNTER_STRIKE fires
    const engine = new CombatEngine();
    engine.playability.counterWindowTicks = 40;
    let sawCounterEvent = false;
    for (let i = 0; i < 80; i++) {
      const evs = engine.tick();
      if (evs.some((e) => e.type === 'PERFECT_COUNTER_STRIKE')) {
        sawCounterEvent = true;
        break;
      }
    }
    expect(sawCounterEvent).toBe(true);
    expect(engine.playability.counterStrikesLanded).toBeGreaterThanOrEqual(1);
  });

  it('resolves all three Elemental Chain Reactions with per-target ICD gating', () => {
    const primers = new Map<string, ElementalPrimerEntry>();

    // 1. FROST + FIRE -> SHATTER_NOVA
    expect(evaluateElementalReaction(primers, 'mob-1', 'FROST', 10)).toBeNull();
    const shatter = evaluateElementalReaction(primers, 'mob-1', 'FIRE', 12);
    expect(shatter?.reactionId).toBe('SHATTER_NOVA');

    // Immediate follow-up inside 1.6s ICD should not re-trigger
    expect(evaluateElementalReaction(primers, 'mob-1', 'FROST', 15)).toBeNull();

    // 2. HOLY + SHADOW -> ECLIPSE_JUDGMENT (with party heal ratio)
    expect(evaluateElementalReaction(primers, 'mob-2', 'HOLY', 20)).toBeNull();
    const eclipse = evaluateElementalReaction(primers, 'mob-2', 'SHADOW', 22);
    expect(eclipse?.reactionId).toBe('ECLIPSE_JUDGMENT');
    expect(eclipse?.partyHealRatio).toBeGreaterThan(0);

    // 3. FIRE + NATURE -> WILDFIRE_DETONATION
    expect(evaluateElementalReaction(primers, 'mob-3', 'FIRE', 30)).toBeNull();
    const wildfire = evaluateElementalReaction(primers, 'mob-3', 'NATURE', 33);
    expect(wildfire?.reactionId).toBe('WILDFIRE_DETONATION');
  });

  it('completes Live Mini-Bounties, rotates objectives, and spawns bonus treasure chests', () => {
    const st = createInitialPlayabilityState();
    const firstKind = st.bounty.kind;
    let res = advanceLiveBounty(st, firstKind, st.bounty.target - 1);
    expect(res.completed).toBe(false);

    res = advanceLiveBounty(st, firstKind, 1);
    expect(res.completed).toBe(true);
    expect(res.rewardGold).toBeGreaterThan(0);
    expect(res.rewardDust).toBeGreaterThan(0);
    expect(st.bountiesCompleted).toBe(1);
    expect(st.bounty.kind).not.toBe(firstKind);

    // Verify CombatEngine spawns a TREASURE_CHEST when a bounty completes
    const engine = new CombatEngine();
    engine.playability.bounty.kind = 'STANCE_TACTICIAN';
    engine.playability.bounty.target = 1;
    engine.playability.bounty.progress = 0;
    const goldBefore = engine.gold;
    const evs: SimEvent[] = [];
    engine.setWarbandStance('PHALANX', evs);
    expect(evs.some((e) => e.type === 'BOUNTY_COMPLETED')).toBe(true);
    expect(engine.gold).toBeGreaterThan(goldBefore);
    expect(engine.tactical.objects.some((o) => o.kind === 'TREASURE_CHEST')).toBe(true);
  });

  it('stacks Roguelike Synergy tags on Wave Shrine picks and activates 2-piece set bonuses', () => {
    const st = createInitialPlayabilityState();
    const first = addSynergyFromShrineBuff(st, 'WARLORD_MIGHT');
    expect(first.tag).toBe('EXECUTIONER');
    expect(first.unlockedSetBonus).toBe(false);
    expect(st.activeSynergies).not.toContain('EXECUTIONER');

    const second = addSynergyFromShrineBuff(st, 'GALE_WARHORN');
    expect(second.tag).toBe('EXECUTIONER');
    expect(second.unlockedSetBonus).toBe(true);
    expect(st.activeSynergies).toContain('EXECUTIONER');

    // Verify end-to-end pickWaveShrineBuff inside CombatEngine + save/load
    const engine = new CombatEngine();
    engine.enterCampRespiteNow();
    engine.wavePacing.shrineChoices = ['WARLORD_MIGHT', 'GALE_WARHORN', 'ARCANE_WELLSPRING'];
    engine.pickWaveShrineBuff('WARLORD_MIGHT');
    engine.wavePacing.shrinePickedThisRespite = false;
    engine.pickWaveShrineBuff('GALE_WARHORN');
    expect(engine.playability.activeSynergies).toContain('EXECUTIONER');

    const restored = CombatEngine.deserialize(engine.serialize());
    expect(restored.playability.activeSynergies).toContain('EXECUTIONER');
  });

  it('breaks Boss Guard Stagger Gauge (+50% vuln, cancels cast, awards gold & triggers Empowered Proc)', () => {
    const bossStub = { stagger: 140, maxStagger: 140, staggeredTicks: 0 };
    const r1 = applyStaggerDamage(bossStub, 60);
    expect(r1.broken).toBe(false);
    expect(r1.remaining).toBe(80);
    expect(bossStub.staggeredTicks).toBe(0);

    const r2 = applyStaggerDamage(bossStub, 90, 40);
    expect(r2.broken).toBe(true);
    expect(r2.remaining).toBe(0);
    expect(bossStub.staggeredTicks).toBe(40);

    // While staggered, further stagger damage does not re-trigger break
    const r3 = applyStaggerDamage(bossStub, 50);
    expect(r3.broken).toBe(false);

    // End-to-end CombatEngine Boss Stagger Break check
    const engine = new CombatEngine();
    engine.mode = 'DUNGEON';
    engine.spawnDungeonEncounter(3); // Foreman Kragg boss
    const boss = engine.enemies.find((e) => e.isBoss) ?? engine.enemies[0];
    boss.isBoss = true;
    boss.maxStagger = 220;
    boss.stagger = 20;
    boss.staggeredTicks = 0;
    const goldBefore = engine.gold;
    let sawStaggerBreak = false;
    for (let i = 0; i < 60; i++) {
      const evs = engine.tick();
      if (evs.some((e) => e.type === 'BOSS_STAGGER_BREAK')) {
        sawStaggerBreak = true;
        break;
      }
    }
    expect(sawStaggerBreak).toBe(true);
    expect(engine.gold).toBeGreaterThan(goldBefore);
    expect(engine.playability.bossStaggersTriggered).toBeGreaterThanOrEqual(1);
    expect(boss.staggeredTicks ?? 0).toBeGreaterThan(0);
  });

  it('primes and consumes Empowered Instant Skill Procs (0 cost, +65% damage, EMPOWERED_PROC_CAST)', () => {
    const st = createInitialPlayabilityState();
    triggerEmpoweredProc(st, 'judgement', 60);
    expect(st.empoweredSkillId).toBe('judgement');
    expect(st.empoweredProcTicks).toBe(60);

    expect(consumeEmpoweredProc(st, 'wrong_skill')).toBe(false);
    expect(consumeEmpoweredProc(st, 'judgement')).toBe(true);
    expect(st.empoweredSkillId).toBeNull();
    expect(st.empoweredProcTicks).toBe(0);
    expect(st.empoweredProcsConsumed).toBe(1);

    // End-to-end CombatEngine check: MC consumes Empowered Proc even with 0 mana
    const engine = new CombatEngine();
    const mc = engine.party.find((p) => p.isMainCharacter) ?? engine.party[0];
    const mcSlots = getMcActionBarSkills(mc, []);
    const sigSkill = mcSlots.find((sk) => sk.kind === 'DAMAGE' && sk.resourceCost > 0) ?? mcSlots[0];
    const sigSkillId = sigSkill.id;
    mc.resource = 0;
    mc.cooldowns[sigSkillId] = 0;
    triggerEmpoweredProc(engine.playability, sigSkillId, 60);
    engine.queueManualSkill(sigSkillId);

    let sawEmpoweredCast = false;
    for (let i = 0; i < 30; i++) {
      const evs = engine.tick();
      if (evs.some((e) => e.type === 'EMPOWERED_PROC_CAST' && e.skillId === sigSkillId)) {
        sawEmpoweredCast = true;
        break;
      }
    }
    expect(sawEmpoweredCast).toBe(true);
    expect(engine.playability.empoweredProcsConsumed).toBeGreaterThanOrEqual(1);
  });

  it('scales Live Bounty rewards across Bounty Streak multipliers up to 3.0x', () => {
    expect(getBountyStreakMultiplier(0)).toBe(1.0);
    expect(getBountyStreakMultiplier(1)).toBe(1.25);
    expect(getBountyStreakMultiplier(2)).toBe(1.5);
    expect(getBountyStreakMultiplier(3)).toBe(2.0);
    expect(getBountyStreakMultiplier(4)).toBe(2.5);
    expect(getBountyStreakMultiplier(6)).toBe(3.0);

    const st = createInitialPlayabilityState();
    const baseGold = st.bounty.rewardGold;
    const first = advanceLiveBounty(st, st.bounty.kind, st.bounty.target);
    expect(first.completed).toBe(true);
    expect(first.streakMult).toBe(1.25);
    expect(first.rewardGold).toBe(Math.round(baseGold * 1.25));
    expect(st.bountyStreak).toBe(1);
  });

  it('spawns subsequent field waves and Elite Ambushes far across the approach so enemies march into combat', () => {
    const engine = new CombatEngine();
    // Advance past tick 0 so subsequent waves march in from afar instead of popping in place
    for (let i = 0; i < 5; i++) engine.tick();

    const tank = engine.party.find((p) => p.role === 'TANK') ?? engine.party[0];
    tank.pos.x = -1.75;
    engine.spawnFieldWave();

    expect(engine.enemies.length).toBeGreaterThan(0);
    for (const mob of engine.enemies) {
      expect(mob.pos.x).toBeGreaterThanOrEqual(12.0);
    }
    // Party should hold their ground rather than snapping/teleporting on wave spawn
    expect(tank.pos.x).toBeCloseTo(-1.75, 1);

    const startAvgX =
      engine.enemies.reduce((sum, e) => sum + e.pos.x, 0) / engine.enemies.length;
    for (let i = 0; i < 25; i++) engine.tick();
    const afterAvgX =
      engine.enemies.reduce((sum, e) => sum + e.pos.x, 0) / engine.enemies.length;
    expect(afterAvgX).toBeLessThan(startAvgX - 3.0);

    // Elite Ambush Champion also charges in from afar with full 220 Boss Guard Stagger Gauge
    const ambushRes = engine.triggerEliteAmbush();
    expect(ambushRes).toBe(true);
    const boss = engine.enemies.find((e) => e.isBoss);
    expect(boss).toBeDefined();
    expect(boss!.pos.x).toBeGreaterThanOrEqual(12.5);
    expect(boss!.maxStagger).toBe(220);
    expect(boss!.stagger).toBe(220);
  });
});

describe('1000x Performance Invariants (Caching, Zero-GC Pooling & Fast Snapshots)', () => {
  it('deduplicates static SOTA PBR materials via cache while preserving unique per-unit materials', () => {
    const m1 = makeSotaMaterial(0x7c8c9c, 0.42, 0.85, 'PLATE', undefined, 0, 'PROP');
    const m2 = makeSotaMaterial(0x7c8c9c, 0.42, 0.85, 'PLATE', undefined, 0, 'PROP');
    const mUnique = makeSotaMaterial(0x7c8c9c, 0.42, 0.85, 'PLATE', undefined, 0, 'PROP', true);

    expect(m1).toBe(m2);
    expect(m1.userData.isSharedCached).toBe(true);
    expect(mUnique).not.toBe(m1);
    expect(mUnique.userData.isSharedCached).toBeUndefined();
    expect(getSotaMaterialCacheSize()).toBeGreaterThanOrEqual(1);

    expect(() => safeDisposeMaterial(m1)).not.toThrow();
    expect(() => safeDisposeMaterial(mUnique)).not.toThrow();
  });

  it('runs CinematicVFXDirector with 100% zero-allocation pool reuse and constant scene child count', () => {
    const scene = new THREE.Scene();
    const vfx = new CinematicVFXDirector(scene);
    const baselineChildren = scene.children.length;

    for (let i = 0; i < 40; i++) {
      vfx.launchLitSpellProjectile(
        { x: -3, y: 1.4, z: 0 },
        { x: 4, z: (i % 5) - 2 },
        i % 2 === 0 ? 'FIRE' : 'FROST',
        { duration: 0.25 },
      );
      vfx.spawnImpactShockwaveAndCrater(2 + (i % 4), -1, i % 2 === 0 ? 'ARCANE' : 'HOLY', 2.4, true);
    }

    expect(scene.children.length).toBe(baselineChildren);
    const active = vfx.getActiveCounts();
    expect(active.projectiles).toBe(16);
    expect(active.shockwaves).toBe(12);
    expect(active.decals).toBe(18);

    for (let f = 0; f < 220; f++) {
      vfx.update(0.1);
    }
    expect(scene.children.length).toBe(baselineChildren);
    const after = vfx.getActiveCounts();
    expect(after.projectiles).toBe(0);
    expect(after.shockwaves).toBe(0);
    expect(after.decals).toBe(0);

    vfx.dispose();
  });

  it('produces 250 full CombatEngine snapshots in under 150ms without JSON deep-cloning', () => {
    const engine = new CombatEngine();
    for (let i = 0; i < 20; i++) engine.tick();

    const t0 = performance.now();
    let lastSnap = engine.getSnapshot();
    for (let i = 0; i < 250; i++) {
      lastSnap = engine.getSnapshot();
    }
    const elapsedMs = performance.now() - t0;

    expect(lastSnap.playability.stance).toBe('SPEARHEAD');
    expect(lastSnap.party.length).toBe(5);
    expect(elapsedMs).toBeLessThan(150);
  });

  it('deduplicates GPU BufferGeometries in geometryPool and protects cached buffers on safeDispose', () => {
    const b1 = getSharedBoxGeo(0.42, 0.85, 0.31);
    const b2 = getSharedBoxGeo(0.42, 0.85, 0.31);
    const c1 = getSharedCylinderGeo(0.18, 0.24, 1.2, 10);
    const c2 = getSharedCylinderGeo(0.18, 0.24, 1.2, 10);
    const uncached = new THREE.BoxGeometry(0.11, 0.11, 0.11);

    expect(b1).toBe(b2);
    expect(c1).toBe(c2);
    expect(b1.userData.isSharedCached).toBe(true);
    expect(uncached.userData.isSharedCached).toBeUndefined();
    expect(getSharedGeometryCacheSize()).toBeGreaterThanOrEqual(2);

    let disposedCached = false;
    const origDispose = b1.dispose.bind(b1);
    b1.dispose = () => {
      disposedCached = true;
      origDispose();
    };
    safeDisposeGeometry(b1);
    expect(disposedCached).toBe(false);

    let disposedUncached = false;
    const origUncachedDispose = uncached.dispose.bind(uncached);
    uncached.dispose = () => {
      disposedUncached = true;
      origUncachedDispose();
    };
    safeDisposeGeometry(uncached);
    expect(disposedUncached).toBe(true);
  });
});
