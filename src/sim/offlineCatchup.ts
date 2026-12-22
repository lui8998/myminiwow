import { CombatEngine, MAX_BAG_SLOTS, TICK_MS } from './combatEngine';
import { CLASSES } from './data/classes';
import {
  computeMissionDurationTicks,
  computeMissionRewards,
  GATHERING_MISSION_BY_ID,
  GUILD_MEMBER_BY_ID,
  memberXpForLevel,
} from './data/guild';
import { getZone } from './data/zones';
import { xpForLevel } from './formulas';
import { generateLootItem, shouldAutoSalvage } from './lootGenerator';
import type { GeneratedItem, OfflineSummary } from './types';

const SHORT_ABSENCE_MAX_MS = 30 * 60 * 1000; // 30 minutes
const MAX_OFFLINE_MS = 24 * 60 * 60 * 1000;  // 24 hours cap
const BENCHMARK_TICKS = 3000;                // 5 minutes @ 10Hz
const ANALYTICAL_EFFICIENCY = 0.85;

/**
 * Computes offline catch-up deterministically and cleanly:
 * - <= 30m: exact headless CombatEngine.tick() loop (up to 18,000 ticks)
 * - > 30m (up to 24h): 3,000-tick benchmark simulation to measure actual KPM & survival,
 *   then analytically extrapolates remaining minutes at 85% efficiency.
 */
export function runOfflineCatchup(engine: CombatEngine, rawElapsedMs: number): OfflineSummary {
  const startNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const elapsedMs = Math.max(0, Math.min(rawElapsedMs, MAX_OFFLINE_MS));

  if (elapsedMs < 5000) {
    return {
      elapsedMs,
      mode: 'EXACT_SIM',
      ticksSimulated: 0,
      kills: 0,
      xpGained: 0,
      goldGained: 0,
      dustGained: 0,
      itemsKept: [],
      itemsAutoSalvaged: 0,
      wipes: 0,
      computeMs: 0,
    };
  }

  // Case 1: Short absence (<= 30 min) — exact tick-by-tick simulation
  if (elapsedMs <= SHORT_ABSENCE_MAX_MS) {
    const targetTicks = Math.floor(elapsedMs / TICK_MS);
    const goldBefore = engine.gold;
    const dustBefore = engine.arcaneDust;
    const killsBefore = engine.totalKills;
    const xpBefore = computeTotalPartyXp(engine);

    const itemsKept: GeneratedItem[] = [];
    let itemsAutoSalvaged = 0;
    let wipes = 0;

    for (let i = 0; i < targetTicks; i++) {
      const events = engine.tick();
      for (const ev of events) {
        if (ev.type === 'LOOT_DROPPED') {
          if (ev.autoSalvaged) itemsAutoSalvaged++;
          else itemsKept.push(ev.item);
        } else if (ev.type === 'PARTY_WIPE') {
          wipes++;
        }
      }
    }

    const endNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      elapsedMs,
      mode: 'EXACT_SIM',
      ticksSimulated: targetTicks,
      kills: engine.totalKills - killsBefore,
      xpGained: Math.max(0, computeTotalPartyXp(engine) - xpBefore),
      goldGained: Math.max(0, engine.gold - goldBefore),
      dustGained: Math.max(0, engine.arcaneDust - dustBefore),
      itemsKept,
      itemsAutoSalvaged,
      wipes,
      computeMs: Math.max(0, endNow - startNow),
    };
  }

  // Case 2: Long absence (> 30m, <= 24h) — 3,000-tick benchmark + analytical extrapolation
  const benchmarkClone = CombatEngine.deserialize(engine.serialize());
  benchmarkClone.headlessBenchmark = true;
  const benchGoldBefore = benchmarkClone.gold;
  const benchDustBefore = benchmarkClone.arcaneDust;
  const benchKillsBefore = benchmarkClone.totalKills;
  const benchXpBefore = computeTotalPartyXp(benchmarkClone);

  let benchWipes = 0;
  let benchLootDrops = 0;
  for (let i = 0; i < BENCHMARK_TICKS; i++) {
    const events = benchmarkClone.tick();
    for (const ev of events) {
      if (ev.type === 'PARTY_WIPE') benchWipes++;
      if (ev.type === 'LOOT_DROPPED') benchLootDrops++;
    }
  }

  const benchMinutes = (BENCHMARK_TICKS * TICK_MS) / 60000; // 5.0 min
  const benchKills = Math.max(0, benchmarkClone.totalKills - benchKillsBefore);
  const benchGold = Math.max(0, benchmarkClone.gold - benchGoldBefore);
  const benchDust = Math.max(0, benchmarkClone.arcaneDust - benchDustBefore);
  const benchXp = Math.max(0, computeTotalPartyXp(benchmarkClone) - benchXpBefore);

  const kpm = benchKills / benchMinutes;
  const survivalRate = Math.max(0.2, 1 - benchWipes * 0.15);

  const totalMinutes = elapsedMs / 60000;
  const effectiveMultiplier = (totalMinutes / benchMinutes) * ANALYTICAL_EFFICIENCY * survivalRate;

  const estKills = Math.round(benchKills * effectiveMultiplier);
  const estXpPerHero = Math.round((benchXp / Math.max(1, engine.party.length)) * effectiveMultiplier);
  let estGold = Math.round(benchGold * effectiveMultiplier);
  let estDust = Math.round(benchDust * effectiveMultiplier);

  // Apply kills, zone progress, XP, gold, dust directly to live engine
  engine.totalKills += estKills;
  if (engine.mode === 'FIELD') {
    engine.killsInZone[engine.zoneId] = (engine.killsInZone[engine.zoneId] ?? 0) + estKills;
  }

  const zone = getZone(engine.zoneId);
  const avgLevel = Math.max(
    zone.levelMin,
    Math.min(
      zone.levelMax,
      Math.round(engine.party.reduce((s, p) => s + p.level, 0) / Math.max(1, engine.party.length)),
    ),
  );

  // Grant extrapolated XP & level ups
  if (estXpPerHero > 0) {
    for (const hero of engine.party) {
      hero.xp += estXpPerHero;
      while (hero.xp >= hero.xpToNext) {
        hero.xp -= hero.xpToNext;
        hero.level += 1;
        hero.xpToNext = xpForLevel(hero.level);
        hero.talentPointsAvailable += 1;
        if (hero.classId) {
          const growth = CLASSES[hero.classId].statsPerLevel;
          hero.baseStats.stamina += growth.stamina;
          hero.baseStats.strength += growth.strength;
          hero.baseStats.agility += growth.agility;
          hero.baseStats.intellect += growth.intellect;
          hero.baseStats.spirit += growth.spirit;
          hero.baseStats.armor += growth.armor;
        }
        engine.syncUnitDerivedStats(hero, true);
      }
    }
  }

  // Deterministic loot rolls (capped cleanly at 180 rolls to stay < 150ms even for 24h)
  const expectedDrops = Math.min(180, Math.max(1, Math.round(benchLootDrops * effectiveMultiplier)));
  const itemsKept: GeneratedItem[] = [];
  let itemsAutoSalvaged = 0;

  for (let i = 0; i < expectedDrops; i++) {
    const item = generateLootItem(engine.rng, avgLevel);
    const autoSalvaged =
      shouldAutoSalvage(item, engine.autoSalvageThreshold) || engine.inventory.length >= MAX_BAG_SLOTS;
    if (autoSalvaged) {
      estGold += item.goldValue;
      estDust += item.dustValue;
      itemsAutoSalvaged++;
    } else {
      engine.inventory.push(item);
      itemsKept.push(item);
    }
  }

  // Advance active Guild Gathering Missions over the offline interval
  const offlineTicks = Math.floor(elapsedMs / TICK_MS);
  const guildBonuses = engine.getGuildBonuses();
  for (const am of engine.guild.activeMissions) {
    if (am.completed) continue;
    const mDef = GATHERING_MISSION_BY_ID[am.missionId];
    const memberDef = GUILD_MEMBER_BY_ID[am.memberId];
    const memberState = engine.guild.members.find((m) => m.id === am.memberId);
    if (!mDef || !memberDef || !memberState) continue;

    if (offlineTicks >= am.remainingTicks) {
      if (am.autoRepeat) {
        const cycleTicks = Math.max(40, computeMissionDurationTicks(mDef, memberState, guildBonuses));
        const extraCycles = Math.floor((offlineTicks - am.remainingTicks) / cycleTicks);
        const totalCycles = Math.min(60, 1 + extraCycles);
        const reward = computeMissionRewards(mDef, memberDef, memberState, guildBonuses, avgLevel);
        estGold += reward.gold * totalCycles;
        estDust += reward.dust * totalCycles;
        if (reward.repFactionId && reward.rep > 0) {
          engine.reputation[reward.repFactionId] =
            (engine.reputation[reward.repFactionId] ?? 0) + reward.rep * totalCycles;
        }
        memberState.missionsCompleted += totalCycles;
        memberState.xp += reward.memberXp * totalCycles;
        while (memberState.xp >= memberState.xpToNext && memberState.level < 20) {
          memberState.xp -= memberState.xpToNext;
          memberState.level += 1;
          memberState.xpToNext = memberXpForLevel(memberState.level);
        }
        engine.guild.totalMissionsCompleted += totalCycles;
        engine.grantGuildXp(reward.guildXp * totalCycles);
        const rem = (offlineTicks - am.remainingTicks) % cycleTicks;
        am.totalTicks = cycleTicks;
        am.remainingTicks = Math.max(1, cycleTicks - rem);
      } else {
        am.remainingTicks = 0;
        am.completed = true;
      }
    } else {
      am.remainingTicks -= offlineTicks;
    }
  }

  engine.gold += estGold;
  engine.arcaneDust += estDust;
  engine.tickCount += BENCHMARK_TICKS;

  const endNow = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    elapsedMs,
    mode: 'BENCHMARK_ANALYTICAL',
    ticksSimulated: BENCHMARK_TICKS,
    kills: estKills,
    xpGained: estXpPerHero * engine.party.length,
    goldGained: estGold,
    dustGained: estDust,
    itemsKept,
    itemsAutoSalvaged,
    wipes: Math.round(benchWipes * (totalMinutes / benchMinutes)),
    kpm: Number(kpm.toFixed(1)),
    survivalRate: Math.round(survivalRate * 100),
    computeMs: Math.max(0, endNow - startNow),
  };
}

function computeTotalPartyXp(engine: CombatEngine): number {
  let total = 0;
  for (const h of engine.party) {
    let cum = h.xp;
    for (let lvl = 1; lvl < h.level; lvl++) {
      cum += xpForLevel(lvl);
    }
    total += cum;
  }
  return total;
}
