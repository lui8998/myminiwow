import { describe, expect, it } from 'vitest';
import { CombatEngine } from '../combatEngine';
import {
  MAX_WAR_RIG_PART_TIER,
  WAR_RIG_PARTS,
  WAR_RIG_STATIONS,
  getWarRigUpgradeCost,
} from '../systems/siegeVehicleEngine';
import type { SimEvent } from '../types';

describe('Gate 2 — Overhaul 2: Dwarven Steam Siege War-Rig Engine ([V])', () => {
  it('1. Boards & dismounts all 5 heroes into the 5 distinct War-Rig crew stations with lossless seat swapping', () => {
    const engine = new CombatEngine(20201);
    const boardEvents: SimEvent[] = [];

    expect(engine.warRig.deployed).toBe(false);
    expect(engine.toggleWarRigMode(boardEvents)).toBe(true);
    expect(engine.warRig.deployed).toBe(true);
    expect(boardEvents.some((e) => e.type === 'WAR_RIG_BOARDED')).toBe(true);

    // All 5 stations manned by 5 unique heroes
    const assignedIds = WAR_RIG_STATIONS.map((s) => engine.warRig.crewAssignments[s]);
    expect(assignedIds.every(Boolean)).toBe(true);
    expect(new Set(assignedIds).size).toBe(5);

    // Swap MAIN_CANNON and TWIN_TURRET crew members
    const origGunner = engine.warRig.crewAssignments.MAIN_CANNON!;
    const origTurret = engine.warRig.crewAssignments.TWIN_TURRET!;
    expect(engine.assignWarRigCrewSeat(origTurret, 'MAIN_CANNON')).toBe(true);
    expect(engine.warRig.crewAssignments.MAIN_CANNON).toBe(origTurret);
    expect(engine.warRig.crewAssignments.TWIN_TURRET).toBe(origGunner);

    // Dismount cleanly fans party out
    const dismountEvents: SimEvent[] = [];
    expect(engine.toggleWarRigMode(dismountEvents)).toBe(true);
    expect(engine.warRig.deployed).toBe(false);
    expect(dismountEvents.some((e) => e.type === 'WAR_RIG_DISMOUNTED')).toBe(true);
  });

  it('2. Runs complete 5-crew War-Rig combat loop (Main Cannon AoE, Twin Turrets, Shield Dome, Boiler Repair & Damage Absorption)', () => {
    const engine = new CombatEngine(20202);
    engine.toggleWarRigMode();

    // Bring enemies closer and make them chunky so we observe full multi-station synergy
    for (const e of engine.enemies) {
      e.maxHp = 2200;
      e.hp = 2200;
      e.pos = { x: 1.5, z: 0 };
    }
    engine.warRig.pos = { x: -2.0, z: 0 };
    engine.warRig.hullHp = Math.round(engine.warRig.maxHullHp * 0.75);
    engine.warRig.shieldHp = Math.round(engine.warRig.maxShieldHp * 0.5);

    const startFuel = engine.warRig.fuel;
    let cannonImpacts = 0;
    let turretShots = 0;
    let totalCannonDmg = 0;

    for (let i = 0; i < 150; i++) {
      const evs = engine.tick();
      for (const ev of evs) {
        if (ev.type === 'WAR_RIG_CANNON_IMPACT') {
          cannonImpacts += 1;
          totalCannonDmg += ev.totalDamage;
        }
        if (ev.type === 'DAMAGE' && ev.skillId === 'war_rig_twin_turret') {
          turretShots += 1;
        }
      }
    }

    console.log(
      `[Gate 2 War-Rig Combat 15s] Cannon Volleys=${cannonImpacts} (Total AoE Dmg=${totalCannonDmg}), Twin Turret Shots=${turretShots}, Hull=${Math.round(engine.warRig.hullHp)}/${engine.warRig.maxHullHp}, Shield=${Math.round(engine.warRig.shieldHp)}/${engine.warRig.maxShieldHp}, Fuel=${engine.warRig.fuel.toFixed(1)}/${engine.warRig.maxFuel}`,
    );

    expect(cannonImpacts).toBeGreaterThanOrEqual(2);
    expect(totalCannonDmg).toBeGreaterThan(200);
    expect(turretShots).toBeGreaterThanOrEqual(8);
    expect(engine.warRig.fuel).toBeLessThan(startFuel);
    expect(engine.warRig.totalDamageAbsorbedByHull).toBeGreaterThan(0);
    // Mounted crew personal HP remains untouched while hull holds!
    for (const hero of engine.party) {
      expect(hero.hp).toBe(hero.maxHp);
    }
  });

  it('3. Executes heavy inertia & Spiked Plow Ramming Knockback (regular mobs launched >= 2.5u, bosses resist knockback)', () => {
    const engine = new CombatEngine(20203);
    engine.toggleWarRigMode();
    engine.warRig.pos = { x: -2.0, z: 0 };
    engine.warRig.facingRad = 0;

    // Place a regular mob and a boss directly in front of the Spiked Plow
    const mob = engine.enemies[0];
    mob.isBoss = false;
    mob.maxHp = 3000;
    mob.hp = 3000;
    mob.pos = { x: 0.2, z: 0 };

    const boss = engine.enemies[1] ?? engine.enemies[0];
    if (boss !== mob) {
      boss.isBoss = true;
      boss.maxHp = 8000;
      boss.hp = 8000;
      boss.pos = { x: 0.3, z: 0.6 };
      engine.enemies = [mob, boss];
    }

    const mobStartX = mob.pos.x;
    const bossStartX = boss.pos.x;
    const ramEvents: SimEvent[] = [];

    expect(engine.triggerWarRigSteamRam(ramEvents)).toBe(true);
    expect(engine.warRig.speedUps).toBeGreaterThan(6);

    for (let i = 0; i < 10; i++) {
      ramEvents.push(...engine.tick());
    }

    const mobKbEvents = ramEvents.filter(
      (e): e is Extract<SimEvent, { type: 'WAR_RIG_RAM_KNOCKBACK' }> =>
        e.type === 'WAR_RIG_RAM_KNOCKBACK' && e.targetId === mob.id,
    );
    expect(mobKbEvents.length).toBeGreaterThan(0);

    const mobDisplaced = Math.hypot(mobKbEvents[0].toX - mobStartX, mobKbEvents[0].toZ - 0);
    expect(mobDisplaced).toBeGreaterThanOrEqual(2.5);

    if (boss !== mob) {
      const bossKbEvents = ramEvents.filter(
        (e): e is Extract<SimEvent, { type: 'WAR_RIG_RAM_KNOCKBACK' }> =>
          e.type === 'WAR_RIG_RAM_KNOCKBACK' && e.targetId === boss.id,
      );
      expect(bossKbEvents.length).toBeGreaterThan(0);
      const bossDisplaced = Math.hypot(bossKbEvents[0].toX - bossStartX, bossKbEvents[0].toZ - 0.6);
      expect(bossDisplaced).toBeLessThan(1.5);
      console.log(
        `[Gate 2 Ram Physics] Mob Knockback=${mobDisplaced.toFixed(2)}u (Dmg=${mobKbEvents[0].damage}) vs Boss Resist Knockback=${bossDisplaced.toFixed(2)}u`,
      );
    }
  });

  it('4. Enforces Blue-Iron Fuel lockout at 0 fuel, Fuel Cell & Gold refueling, and Boiler Overheat + Steam Vent cooling', () => {
    const engine = new CombatEngine(20204);
    engine.toggleWarRigMode();

    // Drain fuel to 0 -> Main Cannon & Steam Ram must lock out
    engine.warRig.fuel = 0;
    expect(engine.fireWarRigMainCannon()).toBe(false);
    expect(engine.triggerWarRigSteamRam()).toBe(false);

    // Refuel using 1 Blue-Iron Fuel Cell (+55 fuel)
    const cellsBefore = engine.warRig.blueIronFuelCells;
    expect(cellsBefore).toBeGreaterThan(0);
    const cellRefuel = engine.refuelWarRig(true);
    expect(cellRefuel.cellsUsed).toBe(1);
    expect(cellRefuel.fuelAdded).toBeGreaterThanOrEqual(50);
    expect(engine.warRig.blueIronFuelCells).toBe(cellsBefore - 1);

    // Top off remaining tank with Gold
    engine.gold = 500;
    const goldRefuel = engine.refuelWarRig(false);
    expect(goldRefuel.goldSpent).toBeGreaterThan(0);
    expect(engine.warRig.fuel).toBe(engine.warRig.maxFuel);

    // Trigger Boiler Overheat (90 + 24 -> 100 -> 30 ticks lockout), then clear via Steam Vent!
    engine.warRig.boilerHeat = 90;
    engine.warRig.mainCannonCooldownTicks = 0;
    expect(engine.fireWarRigMainCannon()).toBe(true);
    expect(engine.warRig.overheatedTicks).toBe(30);
    expect(engine.fireWarRigMainCannon()).toBe(false);

    const ventEvents: SimEvent[] = [];
    expect(engine.ventWarRigBoiler(ventEvents)).toBe(true);
    expect(engine.warRig.overheatedTicks).toBe(0);
    expect(engine.warRig.boilerHeat).toBeLessThanOrEqual(55);
    expect(ventEvents.some((e) => e.type === 'WAR_RIG_STEAM_VENT')).toBe(true);
  });

  it('5. Triggers Emergency Crew Eject at 65% HP on Hull Destruction & supports Garage Hull Repair', () => {
    const engine = new CombatEngine(20205);
    engine.toggleWarRigMode();

    // Put War-Rig near hull collapse and let enemy melee shatter it
    engine.warRig.shieldHp = 0;
    engine.warRig.hullHp = 5;
    const enemy = engine.enemies[0];
    enemy.pos = { x: engine.warRig.pos.x + 1.0, z: engine.warRig.pos.z };
    enemy.weaponDamage = 80;
    enemy.autoAttackTimerTicks = 1;

    let destroyedEv = false;
    for (let i = 0; i < 30; i++) {
      const evs = engine.tick();
      if (evs.some((e) => e.type === 'WAR_RIG_DESTROYED')) {
        destroyedEv = true;
        break;
      }
    }

    expect(destroyedEv).toBe(true);
    expect(engine.warRig.deployed).toBe(false);
    expect(engine.warRig.rebuildCooldownTicks).toBeGreaterThan(0);
    // Cannot immediately re-board while wrecked
    expect(engine.toggleWarRigMode()).toBe(false);
    // All crew survived via emergency eject (~65% HP)
    for (const h of engine.party) {
      expect(h.hp).toBeGreaterThan(0);
      expect(h.hp).toBeLessThanOrEqual(Math.round(h.maxHp * 0.72));
    }

    // Garage repair restores full hull & clears rebuild cooldown
    engine.gold = 500;
    const rep = engine.repairWarRigHull();
    expect(rep.hullRestored).toBeGreaterThan(0);
    expect(rep.goldSpent).toBeGreaterThan(0);
    expect(engine.warRig.hullHp).toBe(engine.warRig.maxHullHp);
    expect(engine.warRig.rebuildCooldownTicks).toBe(0);
    expect(engine.toggleWarRigMode()).toBe(true);
  });

  it('6. Upgrades all 4 Garage War-Rig parts (Tier 1 -> Tier 5) with 3D attachment hooks & lossless save/load round-trip', () => {
    const engine = new CombatEngine(20206);
    const baseSpecs = engine.getWarRigSpecs();

    engine.gold = 50000;
    engine.arcaneDust = 5000;

    const upgradeEvents: SimEvent[] = [];
    for (const partId of WAR_RIG_PARTS) {
      for (let tier = 1; tier < MAX_WAR_RIG_PART_TIER; tier++) {
        expect(getWarRigUpgradeCost(tier)).not.toBeNull();
        expect(engine.upgradeWarRigPart(partId, upgradeEvents)).toBe(true);
      }
      expect(engine.warRig.upgrades[partId]).toBe(MAX_WAR_RIG_PART_TIER);
      // Cannot upgrade past Tier 5
      expect(engine.upgradeWarRigPart(partId, upgradeEvents)).toBe(false);
    }

    const maxSpecs = engine.getWarRigSpecs();
    console.log(
      `[Gate 2 Garage T1->T5] Hull: ${baseSpecs.maxHullHp}->${maxSpecs.maxHullHp}, Shield: ${baseSpecs.maxShieldHp}->${maxSpecs.maxShieldHp}, Fuel: ${baseSpecs.maxFuel}->${maxSpecs.maxFuel}, Speed: ${baseSpecs.maxSpeedUps}->${maxSpecs.maxSpeedUps} u/s, Cannon: ${baseSpecs.mainCannonDamageBase}->${maxSpecs.mainCannonDamageBase}, RamKB: ${baseSpecs.ramKnockbackUnits}->${maxSpecs.ramKnockbackUnits}u`,
    );

    expect(maxSpecs.maxHullHp).toBeGreaterThan(baseSpecs.maxHullHp * 1.9);
    expect(maxSpecs.maxShieldHp).toBeGreaterThan(baseSpecs.maxShieldHp * 2.0);
    expect(maxSpecs.maxFuel).toBe(220);
    expect(maxSpecs.maxSpeedUps).toBeGreaterThan(baseSpecs.maxSpeedUps + 2.5);
    expect(maxSpecs.mainCannonDamageBase).toBeGreaterThan(baseSpecs.mainCannonDamageBase * 1.9);
    expect(maxSpecs.ramKnockbackUnits).toBeGreaterThan(baseSpecs.ramKnockbackUnits + 1.5);
    expect(maxSpecs.visualAttachments).toEqual({
      CHASSIS_RAM: 'ram_colossus_dread_blade',
      MAIN_CANNON: 'cannon_titan_siege_bertha',
      TURRET_SHIELD: 'turret_aegis_arc_pylons',
      STEAM_ENGINE: 'engine_colossus_reactor',
    });

    // Serialize / Deserialize round-trip check
    engine.warRig.blueIronFuelCells = 9;
    engine.warRig.totalCannonVolleys = 14;
    const restored = CombatEngine.deserialize(engine.serialize());
    expect(restored.warRig.upgrades).toEqual({
      CHASSIS_RAM: 5,
      MAIN_CANNON: 5,
      TURRET_SHIELD: 5,
      STEAM_ENGINE: 5,
    });
    expect(restored.warRig.blueIronFuelCells).toBe(9);
    expect(restored.warRig.totalCannonVolleys).toBe(14);
    expect(restored.getWarRigSpecs().visualAttachments.MAIN_CANNON).toBe('cannon_titan_siege_bertha');
  });
});
