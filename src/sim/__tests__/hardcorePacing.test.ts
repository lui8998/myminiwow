import { describe, expect, it } from 'vitest';
import { CombatEngine, STANDARD_GCD_TICKS } from '../combatEngine';
import { ENGRAVING_BY_ID } from '../content/engravings';
import { LEGENDARY_WEAPON_CHAINS } from '../content/legendaryQuests';
import { RUNEWORDS } from '../content/runewords';
import { computeUnitStats, xpForLevel } from '../formulas';
import {
  BASE_UNMOUNTED_RUN_SPEED_PER_TICK,
  BASE_UNMOUNTED_RUN_SPEED_UPS,
  CAMP_REST_MAX_TICKS,
  CAMP_REST_MIN_TICKS,
  CLASSIC_GCD_SECONDS,
  CLASSIC_GCD_TICKS_20HZ,
  classicXpForNextLevel,
  computeClassicKillXp,
  computeHardcoreMobMaxHp,
  evaluateLevelDeltaCombat,
  getItemDurability,
  getMaxRestedXpPool,
  resolveUnitWeaponSwing,
  RESURRECTION_SICKNESS_TICKS,
  WIPE_DURABILITY_LOSS,
} from '../systems/hardcorePacing';
import type { SimEvent } from '../types';

/**
 * Helper: runs a solo Lv 1 hero vs a single same-level (Lv 1, hpMult = 1.0) overworld mob
 * inside real CombatEngine and returns exact TTK in seconds.
 */
function measureSoloSameLevelTTK(seed: number, classId: 'DAWNBRINGER' | 'VANGUARD' | 'SHADOWBLADE' = 'DAWNBRINGER'): {
  ttkSeconds: number;
  killed: boolean;
  heroSurvived: boolean;
  mobMaxHp: number;
} {
  const engine = new CombatEngine(seed);
  engine.createMainCharacter('Aldric', classId);
  // Isolate solo hero (1v1 classic overworld pull)
  const mc = engine.getMainCharacter();
  engine.party = [mc];
  engine.hardcore.restedXpPool = 0;

  // Spawn a single Lv 1 same-level mob (briar_marauder has hpMult=1.05, levelOffset=0 -> standard mob)
  engine.zoneId = 'sunspire_woods';
  engine.spawnFieldWave();
  const singleMob = engine.enemies[0];
  // Use authentic computeHardcoreMobMaxHp(1, 1.0, false) for same-level Overworld mob
  const realLv1Hp = computeHardcoreMobMaxHp(1, 1.0, false);
  singleMob.level = 1;
  singleMob.maxHp = realLv1Hp;
  singleMob.hp = realLv1Hp;
  singleMob.pos = { x: 2.2, z: 0 };
  mc.pos = { x: 0, z: 0 };
  engine.enemies = [singleMob];
  engine.manualControl.hardTargetId = singleMob.id;

  const startTick = engine.tickCount;
  let killed = false;
  for (let i = 0; i < 400; i++) {
    const evs = engine.tick();
    if (evs.some((e) => e.type === 'UNIT_DIED' && !e.isPlayer)) {
      killed = true;
      break;
    }
    if (mc.hp <= 0) break;
  }

  return {
    ttkSeconds: Number(((engine.tickCount - startTick) / 10).toFixed(1)),
    killed,
    heroSurvived: mc.hp > 0,
    mobMaxHp: singleMob.maxHp,
  };
}

describe('Gate 1 — Overhaul 1: Classic Vanilla Hardcore Pacing & Context Reuse', () => {
  it('1. Preserves & integrates existing v4.0 high-value content tables (18 Engravings, 12 Runewords, 2 Legendary Chains)', () => {
    expect(Object.keys(ENGRAVING_BY_ID).length).toBe(18);
    expect(RUNEWORDS.length).toBe(12);
    expect(LEGENDARY_WEAPON_CHAINS.length).toBe(2);

    const engine = new CombatEngine(50501);
    const snap = engine.getSnapshot();
    expect(Object.keys(snap.titanRelics.legendaryQuests)).toContain('LEG_CHAIN_STORMSEEKER');
    expect(Object.keys(snap.titanRelics.legendaryQuests)).toContain('LEG_CHAIN_SULFURON_CATACLYSM');
    expect(snap.hardcore).toBeDefined();
  });

  it('2. Enforces authentic 14–20s Solo Same-Level TTK (12s <= TTK <= 24s) without arcade one-shotting', () => {
    const seeds = [101, 202, 303, 404, 505];
    const results = seeds.map((s) => measureSoloSameLevelTTK(s, 'DAWNBRINGER'));
    const avgTtk = Number(
      (results.reduce((sum, r) => sum + r.ttkSeconds, 0) / results.length).toFixed(2),
    );

    console.log(
      `[Gate 1 TTK Benchmark] Solo Lv 1 Dawnbringer vs Lv 1 Mob (HP=${results[0].mobMaxHp}):`,
      results.map((r) => `${r.ttkSeconds}s`).join(', '),
      `=> Avg = ${avgTtk}s`,
    );

    for (const r of results) {
      expect(r.killed).toBe(true);
      expect(r.heroSurvived).toBe(true);
      expect(r.ttkSeconds).toBeGreaterThanOrEqual(12);
      expect(r.ttkSeconds).toBeLessThanOrEqual(24);
    }
    expect(avgTtk).toBeGreaterThanOrEqual(14);
    expect(avgTtk).toBeLessThanOrEqual(20);
  });

  it('3. Enforces grounded 5.2 u/s movement speed, 1.5s GCD, and weighty weapon swing timers (Dagger/1H/2H)', () => {
    expect(BASE_UNMOUNTED_RUN_SPEED_UPS).toBe(5.2);
    expect(BASE_UNMOUNTED_RUN_SPEED_PER_TICK).toBeCloseTo(0.52, 5);
    expect(CLASSIC_GCD_SECONDS).toBe(1.5);
    expect(STANDARD_GCD_TICKS).toBe(15);
    expect(CLASSIC_GCD_TICKS_20HZ).toBe(30);

    const dagger = resolveUnitWeaponSwing('SHADOWBLADE');
    const oneHandShield = resolveUnitWeaponSwing(
      'VANGUARD',
      { id: 'w1', name: 'Sword', slot: 'MainHand', rarity: 'COMMON', itemLevel: 1, stats: {}, goldValue: 1, dustValue: 1, visualStyle: 'SWORD' },
      { id: 's1', name: 'Shield', slot: 'OffHand', rarity: 'COMMON', itemLevel: 1, stats: {}, goldValue: 1, dustValue: 1, visualStyle: 'SHIELD' },
    );
    const twoHandHeavy = resolveUnitWeaponSwing(
      'VANGUARD',
      { id: 'w2', name: 'Claymore', slot: 'MainHand', rarity: 'RARE', itemLevel: 10, stats: {}, goldValue: 10, dustValue: 5, visualStyle: 'SWORD' },
      undefined,
    );

    expect(dagger.swingSeconds).toBeGreaterThanOrEqual(1.7);
    expect(dagger.swingSeconds).toBeLessThanOrEqual(1.9);
    expect(oneHandShield.swingSeconds).toBeGreaterThanOrEqual(2.4);
    expect(oneHandShield.swingSeconds).toBeLessThanOrEqual(2.7);
    expect(twoHandHeavy.swingSeconds).toBeGreaterThanOrEqual(3.5);
    expect(twoHandHeavy.swingSeconds).toBeLessThanOrEqual(3.8);
    expect(twoHandHeavy.perSwingDamageMult).toBeGreaterThan(oneHandShield.perSwingDamageMult);

    const engine = new CombatEngine(7701);
    const mc = engine.getMainCharacter();
    expect(mc.moveSpeed).toBeCloseTo(0.52, 5);
  });

  it('4. Enforces steep exponential Classic XP curve, Grey-mob 0 XP, and Rested XP (+100% up to 1.5 levels)', () => {
    // Exact formula: round(450 * L^2.35 + 180 * 1.16^L)
    expect(xpForLevel(1)).toBe(classicXpForNextLevel(1));
    expect(classicXpForNextLevel(1)).toBe(Math.round(450 * Math.pow(1, 2.35) + 180 * Math.pow(1.16, 1)));
    expect(classicXpForNextLevel(15)).toBe(Math.round(450 * Math.pow(15, 2.35) + 180 * Math.pow(1.16, 15)));
    expect(classicXpForNextLevel(40)).toBe(Math.round(450 * Math.pow(40, 2.35) + 180 * Math.pow(1.16, 40)));
    expect(classicXpForNextLevel(60)).toBe(Math.round(450 * Math.pow(60, 2.35) + 180 * Math.pow(1.16, 60)));

    console.log(
      `[Gate 1 XP Curve] Lv1->2: ${classicXpForNextLevel(1)}, Lv10->11: ${classicXpForNextLevel(10)}, Lv25->26: ${classicXpForNextLevel(25)}, Lv40->41: ${classicXpForNextLevel(40)}, Lv59->60: ${classicXpForNextLevel(59)}`,
    );

    // Grey mob (mobLevel <= mcLevel - 6) yields strictly 0 XP
    const grey = computeClassicKillXp(100, 4, 10, 5000);
    expect(grey.isGreyTrivial).toBe(true);
    expect(grey.totalXp).toBe(0);
    expect(grey.restedConsumed).toBe(0);

    // Same-level mob with Rested XP yields +100% bonus XP
    const rested = computeClassicKillXp(100, 10, 10, 500);
    expect(rested.isGreyTrivial).toBe(false);
    expect(rested.baseXp).toBe(100);
    expect(rested.restedBonusXp).toBe(100);
    expect(rested.totalXp).toBe(200);
    expect(rested.restedConsumed).toBe(100);

    // Verify in live CombatEngine: Lv 10 MC killing Lv 1 mob gets 0 XP!
    const engine = new CombatEngine(8802);
    const mc = engine.getMainCharacter();
    mc.level = 10;
    mc.xp = 0;
    mc.xpToNext = xpForLevel(10);
    engine.enemies = [engine.enemies[0]];
    engine.enemies[0].level = 1;
    engine.enemies[0].hp = 1;
    for (let i = 0; i < 40; i++) {
      engine.tick();
      if (engine.totalKills > 0) break;
    }
    expect(engine.totalKills).toBeGreaterThan(0);
    expect(mc.xp).toBe(0);

    // Goldbrook Tavern rest cap = 1.5x level XP
    engine.hardcore.restedXpPool = 0;
    engine.restAtGoldbrookTavern(20);
    expect(engine.hardcore.restedXpPool).toBe(getMaxRestedXpPool(10));
  });

  it('5. Enforces +3 Lv Combat Suppression (-18% Melee Hit, +24% Glancing, -15% Spell Hit, 15% Enemy Crushing Blow)', () => {
    const playerVsHigh = evaluateLevelDeltaCombat(10, 13, true);
    expect(playerVsHigh.meleeMissPenalty).toBeCloseTo(0.18, 5);
    expect(playerVsHigh.glancingDamagePenalty).toBeCloseTo(0.24, 5);
    expect(playerVsHigh.spellMissPenalty).toBeCloseTo(0.15, 5);
    expect(playerVsHigh.aggroRadiusMult).toBeGreaterThanOrEqual(1.45);

    const highVsPlayer = evaluateLevelDeltaCombat(13, 10, false);
    expect(highVsPlayer.enemyCrushingBlowChance).toBeCloseTo(0.15, 5);
    expect(highVsPlayer.crushingBlowMultiplier).toBe(1.5);

    // Live simulation of Lv 10 hero vs Lv 13 (+3 Lv) bruiser
    const engine = new CombatEngine(9903);
    const tank = engine.party.find((p) => p.role === 'TANK') ?? engine.party[0];
    tank.level = 10;
    engine.syncUnitDerivedStats(tank, true);
    tank.maxHp = 20000;
    tank.hp = 20000;
    engine.party = [tank];

    const bossMob = engine.enemies[0];
    bossMob.level = 13;
    bossMob.maxHp = 20000;
    bossMob.hp = 20000;
    bossMob.pos = { x: 1.5, z: 0 };
    tank.pos = { x: 0, z: 0 };
    engine.enemies = [bossMob];

    let misses = 0;
    let glances = 0;
    let crushings = 0;
    for (let i = 0; i < 600; i++) {
      const evs = engine.tick();
      for (const ev of evs) {
        if (ev.type === 'DAMAGE') {
          if (ev.sourceId === tank.id && ev.isMiss) misses += 1;
          if (ev.sourceId === tank.id && ev.isGlancing) glances += 1;
          if (ev.sourceId === bossMob.id && ev.isCrushingBlow) crushings += 1;
        }
      }
    }

    console.log(
      `[Gate 1 +3 Lv Suppression] Over 60s combat vs +3 Lv mob: Player Misses=${misses}, Glancing Blows=${glances}, Enemy Crushing Blows=${crushings}`,
    );
    expect(misses).toBeGreaterThan(0);
    expect(glances).toBeGreaterThan(0);
    expect(crushings).toBeGreaterThan(0);
    expect(engine.hardcore.glancingBlowsDealt).toBe(glances);
    expect(engine.hardcore.crushingBlowsTaken).toBe(crushings);
  });

  it('6. Triggers Out-of-Combat Camp Bread & Water recovery (8–12s) when party falls below 55% HP/Mana', () => {
    const engine = new CombatEngine(4404);
    const mc = engine.getMainCharacter();
    mc.hp = Math.round(mc.maxHp * 0.3);
    // Clear current wave immediately
    for (const e of engine.enemies) e.hp = 0;

    const allEvents: SimEvent[] = [];
    const firstEvents = engine.tick();
    allEvents.push(...firstEvents);

    const startEv = firstEvents.find((e) => e.type === 'CAMP_REST_START');
    expect(startEv).toBeDefined();
    if (startEv && startEv.type === 'CAMP_REST_START') {
      expect(startEv.durationTicks).toBeGreaterThanOrEqual(CAMP_REST_MIN_TICKS);
      expect(startEv.durationTicks).toBeLessThanOrEqual(CAMP_REST_MAX_TICKS);
    }
    expect(engine.hardcore.campRestActive).toBe(true);

    // Tick through camp rest
    let ended = false;
    for (let i = 0; i < 130; i++) {
      const evs = engine.tick();
      if (evs.some((e) => e.type === 'CAMP_REST_END')) {
        ended = true;
        break;
      }
    }
    expect(ended).toBe(true);
    expect(engine.hardcore.campRestActive).toBe(false);
    expect(mc.hp).toBeGreaterThanOrEqual(Math.round(mc.maxHp * 0.95));
  });

  it('7. Enforces Equipment Durability wear, -10% Wipe durability + 30s Res Sickness (with Soulstone bypass) & Repair Gold Sink', () => {
    const engine = new CombatEngine(5505);
    const mc = engine.getMainCharacter();
    const initialWeaponDur = getItemDurability(mc.equipment.MainHand);
    expect(initialWeaponDur).toBe(100);

    // Broken gear (0/100) halves item stats
    const fullWeaponDmg = computeUnitStats(mc).weaponDamage;
    mc.equipment.MainHand!.durability = 0;
    const brokenWeaponDmg = computeUnitStats(mc).weaponDamage;
    expect(brokenWeaponDmg).toBeLessThan(fullWeaponDmg);
    mc.equipment.MainHand!.durability = 100;

    // Force a party wipe without Soulstone -> -10% durability & 30s (300 ticks) Resurrection Sickness
    for (const h of engine.party) h.hp = 0;
    const wipeEvents = engine.tick();
    expect(wipeEvents.some((e) => e.type === 'PARTY_WIPE')).toBe(true);
    expect(getItemDurability(mc.equipment.MainHand)).toBe(100 - WIPE_DURABILITY_LOSS);
    expect(engine.hardcore.resurrectionSicknessTicks).toBe(RESURRECTION_SICKNESS_TICKS);

    // Verify Resurrection Sickness reduces stats by 25%
    const normalStats = computeUnitStats(mc, undefined, undefined, undefined, undefined, undefined, false).primary;
    const sickStats = computeUnitStats(mc, undefined, undefined, undefined, undefined, undefined, true).primary;
    expect(sickStats.stamina).toBeLessThan(normalStats.stamina);

    // Verify Blacksmith Repair gold sink restores all gear to 100/100
    engine.gold = 500;
    const repairCost = engine.getPartyRepairCost();
    expect(repairCost).toBeGreaterThan(0);
    const repResult = engine.repairAllEquipment();
    expect(repResult.itemsRepaired).toBeGreaterThan(0);
    expect(repResult.goldSpent).toBe(repairCost);
    expect(getItemDurability(mc.equipment.MainHand)).toBe(100);
    expect(engine.hardcore.totalRepairGoldSpent).toBe(repairCost);

    // Verify Soulstone / Redemption prevents Resurrection Sickness on wipe
    engine.hardcore.resurrectionSicknessTicks = 0;
    engine.resurrectCountdownTicks = 0;
    expect(engine.primeSoulstone()).toBe(true);
    for (const h of engine.party) h.hp = 0;
    const ssEvents = engine.tick();
    const resEv = ssEvents.find((e) => e.type === 'RESURRECTION_SICKNESS');
    expect(resEv).toBeDefined();
    if (resEv && resEv.type === 'RESURRECTION_SICKNESS') {
      expect(resEv.preventedBySoulstone).toBe(true);
    }
    expect(engine.hardcore.resurrectionSicknessTicks).toBe(0);
  });

  it('8. Locks 1.5x Overworld Patrol Cruise until +5 Lv & Zone Story completion, and preserves hardcore state across serialize/deserialize', () => {
    const engine = new CombatEngine(6606);
    expect(engine.canUseOverworldCruise()).toBe(false);

    const mc = engine.getMainCharacter();
    mc.level = 15; // Sunspire Woods levelMax is 10 -> +5 Lv advantage, but story not yet complete
    expect(engine.canUseOverworldCruise()).toBe(false);

    engine.killsInZone.sunspire_woods = 25; // Zone story complete (killsRequiredForDungeon = 25)
    expect(engine.canUseOverworldCruise()).toBe(true);

    engine.hardcore.totalRepairGoldSpent = 42;
    engine.hardcore.crushingBlowsTaken = 7;
    const restored = CombatEngine.deserialize(engine.serialize());
    expect(restored.hardcore.totalRepairGoldSpent).toBe(42);
    expect(restored.hardcore.crushingBlowsTaken).toBe(7);
  });
});
