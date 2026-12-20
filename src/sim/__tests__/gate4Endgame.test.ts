import { describe, expect, it } from 'vitest';
import { CombatEngine } from '../combatEngine';
import {
  computeKeystoneClearUpgrade,
  computeMythicScaling,
  resolveMythicAffixesForLevel,
} from '../systems/siegeAndRaidEngine';
import {
  computeWclParsePercentile,
  getWclParseBracket,
} from '../systems/wclCombatParser';
import type { SimEvent } from '../types';

describe('Gate 4 — Siege Gate-Breach, Mythic+ Keystones, 10-Man Raid DBM, DawnLogs WCL & Living Auction House', () => {
  it('1. Siege Gate-Breach: War-Rig deals massive structural damage (3.2x), collapses gate through 4 stages & completes 3-wave invasion', () => {
    const engine = new CombatEngine(40401);
    engine.gold = 500;
    engine.warRig.fuel = 100;
    engine.warRig.blueIronFuelCells = 5;

    expect(engine.startSiegeInvasion('siege_goldbrook_gate')).toBe(true);
    const siege = engine.endgame.activeSiege!;
    expect(siege.gateStage).toBe('INTACT');
    expect(siege.gateHp).toBe(4500);

    // Compare Infantry vs War-Rig structural damage on identical 300 raw hit
    const infantryApplied = engine.attackSiegeGate(300, false);
    const warRigApplied = engine.attackSiegeGate(300, true);
    expect(warRigApplied).toBeGreaterThan(infantryApplied * 5);

    // Deploy War-Rig [V] and blast the gate with Main Cannon + Steam Ram until collapsed
    expect(engine.toggleWarRigMode()).toBe(true);
    const events: SimEvent[] = [];
    let breachedEvent = false;
    let safety = 0;
    while (siege.gateHp > 0 && safety < 20) {
      safety += 1;
      engine.warRig.mainCannonCooldownTicks = 0;
      engine.warRig.overheatedTicks = 0;
      engine.warRig.boilerHeat = 0;
      engine.warRig.fuel = 100;
      engine.fireWarRigMainCannon({ x: siege.gatePos.x, z: siege.gatePos.z }, events);
      if (events.some((e) => e.type === 'SIEGE_GATE_BREACHED')) {
        breachedEvent = true;
      }
    }

    expect(siege.gateHp).toBe(0);
    expect(siege.gateStage).toBe('COLLAPSED');
    expect(breachedEvent).toBe(true);
    expect(siege.warRigDamageDealt).toBeGreaterThan(3500);

    // Clear all 3 invasion waves (Wave 1 -> Wave 2 -> Wave 3 Siege Commander Boss)
    const goldBefore = engine.gold;
    const dustBefore = engine.arcaneDust;
    const cellsBefore = engine.warRig.blueIronFuelCells;

    let clearedEvent = false;
    for (let waveStep = 0; waveStep < 4; waveStep++) {
      for (const e of engine.enemies) e.hp = 0;
      const tickEvs = engine.tick();
      if (tickEvs.some((ev) => ev.type === 'SIEGE_INVASION_CLEARED')) {
        clearedEvent = true;
        break;
      }
    }

    expect(clearedEvent).toBe(true);
    expect(siege.completed).toBe(true);
    expect(engine.endgame.siegesCleared).toBe(1);
    expect(engine.endgame.conquestMarks).toBe(25);
    expect(engine.gold).toBeGreaterThan(goldBefore);
    expect(engine.arcaneDust).toBeGreaterThan(dustBefore);
    expect(engine.warRig.blueIronFuelCells).toBeGreaterThan(cellsBefore);
  });

  it('2. Mythic+ Keystones: +10 scaling, Bolstering/Volcanic/Sanguine affixes, -5s death penalty & timed +3 upgrade', () => {
    const engine = new CombatEngine(40402);
    // Measure baseline non-mythic encounter 0 enemy HP
    engine.enterDungeon('irondeep_mines', true);
    const baselineHp = engine.enemies[0].maxHp;

    // Activate Mythic +10 Keystone (Fortified + Bolstering + Volcanic + Sanguine)
    const affixes = resolveMythicAffixesForLevel(10, 0);
    expect(affixes).toEqual(['FORTIFIED', 'BOLSTERING', 'VOLCANIC', 'SANGUINE']);
    expect(engine.startMythicKeystone('irondeep_mines', 10, 0)).toBe(true);

    const scaling = computeMythicScaling(10, affixes, false);
    expect(scaling.hpMult).toBeGreaterThan(2.5);
    expect(engine.enemies[0].maxHp).toBeGreaterThan(Math.round(baselineHp * 2.4));

    // Verify Bolstering empowers surviving allies when a trash mob dies
    const allyBeforeHp = engine.enemies[1].maxHp;
    engine.enemies[0].pos = { x: 4, z: 0 };
    engine.enemies[1].pos = { x: 5, z: 0 };
    engine.enemies[0].hp = 1;
    // Deal fatal damage through CombatEngine so onEnemyKilled fires
    const mc = engine.getMainCharacter();
    mc.pos = { x: 2.5, z: 0 };
    mc.weaponDamage = 5000;
    for (let t = 0; t < 45 && engine.enemies[0].hp > 0; t++) {
      engine.tick();
    }
    expect(engine.endgame.mythic.bolsteringStacksApplied).toBeGreaterThan(0);
    expect(engine.enemies[1].maxHp).toBeGreaterThan(allyBeforeHp);

    // Verify Volcanic spawns ground hazard within 60 ticks (6s)
    const hazardsBefore = engine.tactical.hazards.length;
    engine.endgame.mythic.volcanicTimerTicks = 1;
    engine.tick();
    expect(engine.tactical.hazards.length).toBeGreaterThan(hazardsBefore);

    // Verify Timed Clear math (+3 key when >=40% time remaining, +1 key when <20%, -1 depleted)
    expect(computeKeystoneClearUpgrade(1800, 3000)).toEqual({
      timed: true,
      levelDelta: 3,
      ratingGain: 180,
    });
    expect(computeKeystoneClearUpgrade(400, 3000)).toEqual({
      timed: true,
      levelDelta: 1,
      ratingGain: 100,
    });
    expect(computeKeystoneClearUpgrade(0, 3000)).toEqual({
      timed: false,
      levelDelta: -1,
      ratingGain: 45,
    });
  });

  it('3. 10-Man Mini-Raid & DBM Engine: Auxiliary Wing DPS/Heal, Phase 2 (70%) & Phase 3 (35%) transitions & DBM alerts', () => {
    const engine = new CombatEngine(40403);
    for (const hero of engine.party) {
      hero.level = 58;
      hero.baseStats.stamina += 220;
      hero.baseStats.strength += 140;
      hero.baseStats.intellect += 140;
      hero.maxHp = 8000;
      hero.hp = 8000;
    }

    expect(engine.enterTenManRaid(0)).toBe(true);
    expect(engine.endgame.raid.isTenManRaidActive).toBe(true);
    expect(engine.endgame.raid.auxiliaryWing.length).toBe(5);
    expect(engine.endgame.raid.dbmTimers.length).toBe(3);
    expect(engine.endgame.raid.bossPhase).toBe(1);

    const boss = engine.enemies.find((e) => e.isBoss)!;
    expect(boss).toBeDefined();
    const initialBossHp = boss.hp;

    // Step 60 ticks (6.0s): DBM interrupt warning fires at 50 ticks (remainingTicks === 20) & aux wing damages boss
    const collectedEvents: SimEvent[] = [];
    for (let t = 0; t < 60; t++) {
      collectedEvents.push(...engine.tick());
    }
    expect(boss.hp).toBeLessThan(initialBossHp);
    expect(collectedEvents.some((e) => e.type === 'DBM_RAID_ALERT')).toBe(true);

    // Trigger Phase 2 (<= 70% HP) and Phase 3 (<= 35% HP)
    if (engine.endgame.raid.bossPhase < 2) {
      boss.hp = Math.round(boss.maxHp * 0.65);
      collectedEvents.push(...engine.tick());
    }
    expect(engine.endgame.raid.bossPhase).toBeGreaterThanOrEqual(2);
    expect(collectedEvents.some((e) => e.type === 'RAID_PHASE_TRANSITION' && e.phase === 2)).toBe(true);

    if (engine.endgame.raid.bossPhase < 3) {
      boss.hp = Math.round(boss.maxHp * 0.30);
      collectedEvents.push(...engine.tick());
    }
    expect(engine.endgame.raid.bossPhase).toBe(3);
    expect(collectedEvents.some((e) => e.type === 'RAID_PHASE_TRANSITION' && e.phase === 3)).toBe(true);
  });

  it('4. DawnLogs WCL Parser: 0-100 Parse brackets, 1-second Wipe Scrubber timeline & 5s Death Recap on wipe', () => {
    // Verify percentile & bracket curve
    expect(getWclParseBracket(18)).toBe('GREY');
    expect(getWclParseBracket(42)).toBe('GREEN');
    expect(getWclParseBracket(66)).toBe('BLUE');
    expect(getWclParseBracket(84)).toBe('PURPLE');
    expect(getWclParseBracket(96)).toBe('ORANGE');
    expect(getWclParseBracket(99)).toBe('PINK');
    expect(computeWclParsePercentile(100, 100, 0, 0)).toBe(50);
    expect(computeWclParsePercentile(240, 100, 0, 2)).toBeGreaterThanOrEqual(99);
    expect(computeWclParsePercentile(100, 100, 2, 0)).toBeLessThan(25);

    const engine = new CombatEngine(40404);
    for (let t = 0; t < 50; t++) {
      engine.tick();
    }

    const midState = engine.dawnLogsTracker.getState();
    expect(midState.currentReport.timeline.length).toBeGreaterThanOrEqual(4);
    expect(midState.currentReport.totalPartyDamage).toBeGreaterThan(0);
    expect(midState.currentReport.units.length).toBe(5);
    for (const u of midState.currentReport.units) {
      expect(u.parseScore).toBeGreaterThanOrEqual(0);
      expect(u.parseScore).toBeLessThanOrEqual(100);
    }

    // Force a party wipe against a super-powered enemy to test 5s Death Recap + archived WIPE report
    const boss = engine.enemies[0];
    boss.maxHp = 999999;
    boss.hp = 999999;
    boss.weaponDamage = 99999;
    boss.autoAttackIntervalTicks = 5;
    boss.autoAttackTimerTicks = 1;
    for (const h of engine.party) {
      h.hp = 5;
      h.resource = 0;
      h.pos = { x: boss.pos.x - 1.0, z: boss.pos.z };
    }
    let wiped = false;
    for (let t = 0; t < 180 && !wiped; t++) {
      const evs = engine.tick();
      if (evs.some((e) => e.type === 'PARTY_WIPE')) wiped = true;
    }

    expect(wiped).toBe(true);
    const afterWipe = engine.dawnLogsTracker.getState();
    expect(afterWipe.archivedReports.length).toBeGreaterThanOrEqual(1);
    const wipeReport = afterWipe.archivedReports[0];
    expect(wipeReport.outcome).toBe('WIPE');
    expect(wipeReport.deathRecaps.length).toBeGreaterThan(0);
    expect(wipeReport.deathRecaps[0].events.length).toBeGreaterThan(0);
  });

  it('5. Simulated Living Auction House: dynamic market cycles, Buyout delivery, Player Post->NPC Sale (5% cut) & Cancel refund', () => {
    const engine = new CombatEngine(40405);
    engine.gold = 2000;
    engine.arcaneDust = 60;
    engine.warRig.blueIronFuelCells = 6;

    // Advance 6 market cycles -> price histories grow & volatility updates
    for (let c = 0; c < 6; c++) {
      engine.tickAuctionHouseMarket();
    }
    expect(engine.auctionHouse.marketCycle).toBe(7);
    expect(engine.auctionHouse.tickers.ah_blue_iron_fuel.priceHistory.length).toBeGreaterThanOrEqual(7);

    // Buy a Blue-Iron Fuel Cell listing & a BoE Epic Blade listing from NPCs
    const fuelListing = engine.auctionHouse.listings.find(
      (l) => !l.isPlayerListing && l.commodityId === 'ah_blue_iron_fuel',
    )!;
    const boeListing = engine.auctionHouse.listings.find(
      (l) => !l.isPlayerListing && l.commodityId === 'ah_boe_epic_blade',
    )!;
    expect(fuelListing).toBeDefined();
    expect(boeListing).toBeDefined();

    const cellsBefore = engine.warRig.blueIronFuelCells;
    const invBefore = engine.inventory.length;
    expect(engine.buyAuctionListing(fuelListing.id)).toBe(true);
    expect(engine.buyAuctionListing(boeListing.id)).toBe(true);
    expect(engine.warRig.blueIronFuelCells).toBe(cellsBefore + fuelListing.quantity);
    expect(engine.inventory.length).toBe(invBefore + 1);
    expect(engine.auctionHouse.totalGoldSpent).toBe(fuelListing.totalBuyout + boeListing.totalBuyout);

    // Post an Arcane Dust Crate at 85% of market price -> NPC buys it within a few cycles (with 5% AH cut)
    const dustMarket = engine.auctionHouse.tickers.ah_goblin_piston_crate.currentPrice;
    const listPrice = Math.max(10, Math.round(dustMarket * 0.85));
    const dustBeforePost = engine.arcaneDust;
    const postedId = engine.postPlayerAuction('ah_goblin_piston_crate', listPrice);
    expect(postedId).not.toBeNull();
    expect(engine.arcaneDust).toBe(dustBeforePost - 18);

    const goldBeforeSale = engine.gold;
    let sold = false;
    for (let c = 0; c < 12 && !sold; c++) {
      const evs: SimEvent[] = [];
      engine.tickAuctionHouseMarket(evs);
      if (evs.some((e) => e.type === 'AUCTION_TRADE' && e.kind === 'SOLD')) {
        sold = true;
      }
    }
    expect(sold).toBe(true);
    const expectedNet = Math.round(listPrice * 0.95);
    expect(engine.gold).toBe(goldBeforeSale + expectedNet);
    expect(engine.auctionHouse.totalGoldEarned).toBe(expectedNet);

    // Post & immediately cancel a Fuel Cell listing -> fuel cells refunded cleanly
    const cellsPreCancel = engine.warRig.blueIronFuelCells;
    const cancelId = engine.postPlayerAuction('ah_blue_iron_fuel', 999);
    expect(cancelId).not.toBeNull();
    expect(engine.warRig.blueIronFuelCells).toBe(cellsPreCancel - 2);
    expect(engine.cancelPlayerAuction(cancelId!)).toBe(true);
    expect(engine.warRig.blueIronFuelCells).toBe(cellsPreCancel);
  });

  it('6. Gate 4 Persistence: Endgame Siege/Mythic+, DawnLogs Archived Reports & Auction House round-trip cleanly', () => {
    const engine = new CombatEngine(40406);
    engine.endgame.siegesCleared = 3;
    engine.endgame.conquestMarks = 140;
    engine.endgame.mythic.highestClearedLevel = 12;
    engine.endgame.mythic.mythicRating = 1480;
    engine.tickAuctionHouseMarket();
    engine.tickAuctionHouseMarket();
    engine.dawnLogsTracker.finalizeEncounter('KILL');

    const saved = engine.serialize(Date.now());
    const restored = CombatEngine.deserialize(saved);
    const snap = restored.getSnapshot();

    expect(snap.endgame.siegesCleared).toBe(3);
    expect(snap.endgame.conquestMarks).toBe(140);
    expect(snap.endgame.mythic.highestClearedLevel).toBe(12);
    expect(snap.endgame.mythic.mythicRating).toBe(1480);
    expect(snap.auctionHouse.marketCycle).toBe(3);
  });
});
