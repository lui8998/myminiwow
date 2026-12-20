import { describe, expect, it } from 'vitest';
import { CombatEngine } from '../combatEngine';
import { BASE_UNMOUNTED_RUN_SPEED_PER_TICK } from '../systems/hardcorePacing';
import {
  BARDING_SLOTS,
  MAX_BARDING_TIER,
  MOUNT_LIST,
  PET_LIST,
} from '../systems/mountsAndPetsEngine';
import type { SimEvent } from '../types';

describe('Gate 3 — Overhaul 3: Royal Stables Mounts ([Z]) & 3-Stage Evolving Guardian Pets', () => {
  it('1. Toggles Mount Mode ([Z]) across 3 classic speed tiers (+60%/+100%/+140%) with War-Rig mutual exclusion', () => {
    const engine = new CombatEngine(30301);
    const mc = engine.getMainCharacter();
    expect(MOUNT_LIST.length).toBe(6);
    expect(PET_LIST.length).toBe(6);
    expect(mc.moveSpeed).toBeCloseTo(BASE_UNMOUNTED_RUN_SPEED_PER_TICK, 5);

    // Mount starter Tier 1 Dawnshire Charger (+60% speed -> 8.32 u/s)
    const evs: SimEvent[] = [];
    expect(engine.toggleMountMode(evs)).toBe(true);
    expect(engine.mountsAndPets.stables.mounted).toBe(true);
    expect(engine.getMountSpecs().mountedSpeedUps).toBeCloseTo(8.32, 2);
    expect(mc.moveSpeed).toBeCloseTo(0.832, 3);
    expect(evs.some((e) => e.type === 'MOUNT_TOGGLED' && e.mounted)).toBe(true);

    // Unlock Tier 2 Royal Armored Destrier (+100% -> 10.40 u/s) requires Lv 20
    engine.gold = 10000;
    expect(engine.unlockMount('royal_armored_destrier')).toBe(false); // Lv 1 too low
    mc.level = 20;
    expect(engine.unlockMount('royal_armored_destrier')).toBe(true);
    expect(engine.getMountSpecs().mountedSpeedUps).toBeCloseTo(10.4, 2);

    // Unlock Tier 3 Solaris Dreadsteed (+140% -> 12.48 u/s) at Lv 40
    mc.level = 40;
    expect(engine.unlockMount('dreadsteed_solar')).toBe(true);
    expect(engine.getMountSpecs().mountedSpeedUps).toBeCloseTo(12.48, 2);

    // Boarding War-Rig [V] auto-dismounts horse [Z], and mounting [Z] auto-dismounts War-Rig
    expect(engine.toggleWarRigMode()).toBe(true);
    expect(engine.warRig.deployed).toBe(true);
    expect(engine.mountsAndPets.stables.mounted).toBe(false);

    expect(engine.toggleMountMode()).toBe(true);
    expect(engine.mountsAndPets.stables.mounted).toBe(true);
    expect(engine.warRig.deployed).toBe(false);
  });

  it('2. Upgrades all 3 Mount Barding slots (Saddle, Barding Armor, Horseshoes) for Daze Immunity, DR & Speed', () => {
    const engine = new CombatEngine(30302);
    engine.gold = 20000;
    engine.arcaneDust = 2000;

    const baseSpecs = engine.getMountSpecs();
    expect(baseSpecs.dazeChanceOnHit).toBeCloseTo(0.18, 3);
    expect(baseSpecs.mountedDamageReductionPct).toBe(0);

    for (const slot of BARDING_SLOTS) {
      for (let t = 0; t < MAX_BARDING_TIER; t++) {
        expect(engine.upgradeMountBarding(slot)).toBe(true);
      }
      expect(engine.mountsAndPets.stables.barding[slot]).toBe(MAX_BARDING_TIER);
      expect(engine.upgradeMountBarding(slot)).toBe(false);
    }

    const maxSpecs = engine.getMountSpecs();
    console.log(
      `[Gate 3 Barding T0->T4] Speed: ${baseSpecs.mountedSpeedUps}->${maxSpecs.mountedSpeedUps} u/s, DazeChance: ${baseSpecs.dazeChanceOnHit}->${maxSpecs.dazeChanceOnHit}, MountedDR: ${baseSpecs.mountedDamageReductionPct}%->${maxSpecs.mountedDamageReductionPct}%, TrampleDmg: ${baseSpecs.trampleDamageBase}->${maxSpecs.trampleDamageBase}`,
    );
    expect(maxSpecs.dazeChanceOnHit).toBe(0); // Immune to daze dismount at Tier 3+ Saddle
    expect(maxSpecs.mountedDamageReductionPct).toBe(24);
    expect(maxSpecs.mountedSpeedUps).toBeGreaterThan(baseSpecs.mountedSpeedUps + 1.0);
    expect(maxSpecs.trampleDamageBase).toBeGreaterThan(baseSpecs.trampleDamageBase * 1.4);
  });

  it('3. Executes Cavalry Charge Trample breaking enemy formations, knocking back mobs & granting Momentum buff', () => {
    const engine = new CombatEngine(30303);
    const mc = engine.getMainCharacter();
    mc.pos = { x: -4.0, z: 0 };

    // Cluster enemies ahead and put one in an interruptible cast
    for (let i = 0; i < engine.enemies.length; i++) {
      engine.enemies[i].maxHp = 2500;
      engine.enemies[i].hp = 2500;
      engine.enemies[i].pos = { x: 2.0 + i * 0.4, z: (i - 0.5) * 0.6 };
    }
    engine.enemies[0].castState = {
      skillId: 'dark_bolt',
      skillName: 'Dark Bolt',
      targetId: mc.id,
      remainingTicks: 15,
      totalTicks: 20,
      interruptible: true,
    };
    const startEnemyX = engine.enemies[0].pos.x;

    // Cannot charge while unmounted
    expect(engine.triggerCavalryCharge()).toBe(false);

    // Mount and execute Cavalry Charge Trample!
    expect(engine.toggleMountMode()).toBe(true);
    const chargeEvents: SimEvent[] = [];
    expect(engine.triggerCavalryCharge(chargeEvents)).toBe(true);

    const chargeEv = chargeEvents.find((e) => e.type === 'CAVALRY_CHARGE');
    expect(chargeEv).toBeDefined();
    if (chargeEv && chargeEv.type === 'CAVALRY_CHARGE') {
      expect(chargeEv.hits).toBeGreaterThanOrEqual(1);
      expect(chargeEv.totalDamage).toBeGreaterThan(50);
      console.log(
        `[Gate 3 Cavalry Charge] Hits=${chargeEv.hits}, TotalTrampleDmg=${chargeEv.totalDamage}, EnemyKnocked=${(engine.enemies[0].pos.x - startEnemyX).toFixed(2)}u`,
      );
    }

    expect(chargeEvents.some((e) => e.type === 'INTERRUPT')).toBe(true);
    expect(engine.enemies[0].pos.x).toBeGreaterThan(startEnemyX + 1.2);
    expect(mc.buffs.some((b) => b.id === 'cavalry_momentum')).toBe(true);
    // Cleanly dismounted into melee combat after charge impact
    expect(engine.mountsAndPets.stables.mounted).toBe(false);
    expect(engine.mountsAndPets.stables.totalCavalryCharges).toBe(1);
  });

  it('4. Evolves All-Class Guardian Combat Pet through 3 Visual & Power Stages (Stage 1 Cub -> Stage 2 Adult -> Stage 3 Alpha)', () => {
    const engine = new CombatEngine(30304);
    engine.gold = 50000;

    const s1 = engine.getPetSpecs();
    expect(s1.stage).toBe(1);
    expect(s1.visualScale).toBe(0.65);
    expect(s1.visualStageId).toBe('pet_wolf_s1');

    const evoEvents: SimEvent[] = [];
    // Feed treats until Stage 2 (Lv 10)
    for (let i = 0; i < 60 && engine.mountsAndPets.pet.stage < 2; i++) {
      engine.feedPetTreat(evoEvents);
    }
    const s2 = engine.getPetSpecs();
    expect(s2.stage).toBe(2);
    expect(s2.visualScale).toBe(1.0);
    expect(s2.visualStageId).toBe('pet_wolf_s2');
    expect(s2.attackDamage).toBeGreaterThan(s1.attackDamage * 1.5);

    // Continue feeding treats until Stage 3 (Lv 25 Alpha Apex)
    for (let i = 0; i < 200 && engine.mountsAndPets.pet.stage < 3; i++) {
      engine.feedPetTreat(evoEvents);
    }
    const s3 = engine.getPetSpecs();
    console.log(
      `[Gate 3 Pet 3-Stage Evolution] S1(${s1.stageNameEn}, ${s1.visualScale}x, dmg=${s1.attackDamage}) -> S2(${s2.stageNameEn}, ${s2.visualScale}x, dmg=${s2.attackDamage}) -> S3(${s3.stageNameEn}, ${s3.visualScale}x, dmg=${s3.attackDamage})`,
    );
    expect(s3.stage).toBe(3);
    expect(s3.visualScale).toBe(1.38);
    expect(s3.visualStageId).toBe('pet_wolf_s3_alpha');
    expect(s3.attackDamage).toBeGreaterThan(s2.attackDamage * 1.8);
    expect(evoEvents.filter((e) => e.type === 'PET_EVOLVED').length).toBe(2);
  });

  it('5. Fires distinct Beast Soul Ultimates across Guardian Pet species (Wolf AP Howl, Owl Mana Starfall, Phoenix Rebirth Heal)', () => {
    const engine = new CombatEngine(30305);
    engine.gold = 5000;
    for (const e of engine.enemies) {
      e.maxHp = 5000;
      e.hp = 5000;
    }

    // 1. Wolf -> Furious Alpha Howl (+Party STR/AGI buff)
    engine.mountsAndPets.pet.beastSoulCooldownTicks = 0;
    const wolfEvents: SimEvent[] = [];
    expect(engine.triggerPetBeastSoul(wolfEvents)).toBe(true);
    expect(wolfEvents.some((e) => e.type === 'PET_BEAST_SOUL')).toBe(true);
    expect(engine.party[0].buffs.some((b) => b.id === 'beast_soul_howl')).toBe(true);

    // 2. Arcane Owl -> Arcane Starfall (+Party Mana restore)
    expect(engine.unlockPet('arcane_owl')).toBe(true);
    const manaHero = engine.party.find((p) => p.resourceType === 'MANA')!;
    manaHero.resource = 10;
    engine.mountsAndPets.pet.beastSoulCooldownTicks = 0;
    expect(engine.triggerPetBeastSoul()).toBe(true);
    expect(manaHero.resource).toBeGreaterThan(15);

    // 3. Dawnfire Phoenix -> Solar Rebirth Nova (+Party Heal & Fire AoE)
    expect(engine.unlockPet('phoenix_hatchling')).toBe(true);
    const mc = engine.getMainCharacter();
    mc.hp = Math.round(mc.maxHp * 0.4);
    const hpBefore = mc.hp;
    engine.mountsAndPets.pet.beastSoulCooldownTicks = 0;
    const phxEvents: SimEvent[] = [];
    expect(engine.triggerPetBeastSoul(phxEvents)).toBe(true);
    expect(mc.hp).toBeGreaterThan(hpBefore);
    expect(phxEvents.some((e) => e.type === 'HEAL' && e.targetId === mc.id)).toBe(true);
  });

  it('6. Physically runs across battlefield to Auto-Loot dropped Loot Orbs & preserves Stables/Pets across save/load', () => {
    const engine = new CombatEngine(30306);
    const pet = engine.mountsAndPets.pet;
    pet.pos = { x: -4.0, z: 0 };

    // Place a single low-HP enemy far across the arena and slay it to spawn a physical Loot Orb
    const mob = engine.enemies[0];
    mob.pos = { x: 4.5, z: 1.5 };
    mob.hp = 1;
    engine.enemies = [mob];

    const startGold = engine.gold;
    let fetchedEventCount = 0;
    let sawFetchingState = false;

    for (let i = 0; i < 60; i++) {
      const evs = engine.tick();
      if (pet.aiState === 'FETCHING_LOOT') sawFetchingState = true;
      for (const ev of evs) {
        if (ev.type === 'PET_LOOT_FETCHED') {
          fetchedEventCount += 1;
        }
      }
      if (fetchedEventCount > 0) break;
    }

    console.log(
      `[Gate 3 Pet Auto-Loot Run] Fetched=${fetchedEventCount}, PetFinalPos=(${pet.pos.x.toFixed(1)}, ${pet.pos.z.toFixed(1)}), TotalGoldGained=${engine.gold - startGold}`,
    );
    expect(sawFetchingState).toBe(true);
    expect(fetchedEventCount).toBeGreaterThanOrEqual(1);
    expect(pet.totalLootFetched).toBeGreaterThanOrEqual(1);
    expect(pet.pos.x).toBeGreaterThan(2.5); // Physically ran from -4.0 toward 4.5!

    // Serialize / Deserialize round-trip check
    engine.gold = 3000;
    engine.arcaneDust = 100;
    expect(engine.upgradeMountBarding('SADDLE')).toBe(true);
    engine.mountsAndPets.stables.totalCavalryCharges = 5;
    const restored = CombatEngine.deserialize(engine.serialize());
    expect(restored.mountsAndPets.stables.barding.SADDLE).toBe(1);
    expect(restored.mountsAndPets.stables.totalCavalryCharges).toBe(5);
    expect(restored.mountsAndPets.pet.totalLootFetched).toBe(pet.totalLootFetched);
  });
});
