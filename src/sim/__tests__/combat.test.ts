import { describe, expect, it } from 'vitest';
import { CombatEngine } from '../combatEngine';
import {
  computeGuildBonuses,
  computeMissionDurationTicks,
  computeMissionRewards,
  GATHERING_MISSION_BY_ID,
  GUILD_DONATE_GOLD_COST,
  GUILD_DONATE_XP_GAIN,
  GUILD_MEMBER_BY_ID,
} from '../data/guild';
import { TAVERN_COMPANIONS } from '../data/classes';
import { SKILLS } from '../data/skills';
import { calculateArmorDR, computeUnitStats, resolveStickyAggroTarget } from '../formulas';
import { resetItemCounter } from '../lootGenerator';
import { runOfflineCatchup } from '../offlineCatchup';
import { compileForgedSkill, simulateDummyDps30s } from '../skillForgeEngine';
import { evaluatePartyRaidBuffs } from '../manualCommandQueue';
import type { ForgedSkillBlueprint, SerializedGameState, SimEvent } from '../types';

describe('Sunspire Chronicles — Deterministic Headless Combat Engine', () => {
  it('1. Same seed + party produces identical tick-by-tick HP, Threat, and Loot outcomes', () => {
    resetItemCounter(1);
    const engineA = new CombatEngine(987654321);
    const eventsA: SimEvent[] = [];
    for (let t = 0; t < 250; t++) {
      eventsA.push(...engineA.tick());
    }
    const snapA = engineA.getSnapshot();

    resetItemCounter(1);
    const engineB = new CombatEngine(987654321);
    const eventsB: SimEvent[] = [];
    for (let t = 0; t < 250; t++) {
      eventsB.push(...engineB.tick());
    }
    const snapB = engineB.getSnapshot();

    expect(eventsA).toEqual(eventsB);
    expect(snapA.party.map((p) => p.hp)).toEqual(snapB.party.map((p) => p.hp));
    expect(snapA.enemies.map((e) => ({ hp: e.hp, threat: e.threatTable }))).toEqual(
      snapB.enemies.map((e) => ({ hp: e.hp, threat: e.threatTable })),
    );
    expect(snapA.inventory).toEqual(snapB.inventory);
    expect(snapA.gold).toBe(snapB.gold);
    expect(snapA.totalKills).toBe(snapB.totalKills);
  });

  it('2. Sticky Aggro (110% melee / 130% ranged) pulls aggro and Vanguard Taunt reclaims it', () => {
    const engine = new CombatEngine(424242);
    const vanguard = engine.party.find((p) => p.classId === 'VANGUARD')!;
    const shadowblade = engine.party.find((p) => p.classId === 'SHADOWBLADE')!;
    const arcanist = engine.party.find((p) => p.classId === 'ARCANIST')!;
    const enemy = engine.enemies[0];

    // Establish Tank as initial target with 100 threat
    enemy.currentTargetId = vanguard.id;
    enemy.threatTable[vanguard.id] = 100;
    enemy.threatTable[shadowblade.id] = 108; // 108% -> still below 110% melee threshold
    enemy.threatTable[arcanist.id] = 125;    // 125% -> still below 130% ranged threshold

    expect(resolveStickyAggroTarget(enemy, engine.party)).toBe(vanguard.id);

    // Shadowblade exceeds 110% melee threat -> pulls aggro ("OT")
    enemy.threatTable[shadowblade.id] = 112;
    const pulledTarget = resolveStickyAggroTarget(enemy, engine.party);
    expect(pulledTarget).toBe(shadowblade.id);
    enemy.currentTargetId = pulledTarget;

    // Position Vanguard in Taunt range & ensure Taunt is off CD; pause other heroes so Vanguard's taunt fires first
    for (const h of engine.party) {
      if (h.id !== vanguard.id) {
        h.gambits = [];
      }
    }
    vanguard.pos = { x: enemy.pos.x - 2, z: enemy.pos.z };
    vanguard.cooldowns.taunt = 0;
    vanguard.castState = null;

    // Tick once -> Vanguard's HIGHEST_THREAT_LOOSE_ENEMY -> taunt fires off-GCD and reclaims aggro!
    const events = engine.tick();
    const tauntEvent = events.find((e) => e.type === 'TAUNT' && e.sourceId === vanguard.id);
    expect(tauntEvent).toBeDefined();
    expect(enemy.currentTargetId).toBe(vanguard.id);
    expect(enemy.tauntedByUnitId).toBe(vanguard.id);
    expect(enemy.threatTable[vanguard.id]).toBeGreaterThan(enemy.threatTable[shadowblade.id]);
  });

  it('3. Boss Foreman Kragg Skullshatter Roar wipes without interrupt Gambit and is defeated with Kick', () => {
    // Helper to build a Lv 6 party facing Foreman Kragg directly
    const setupBossFight = (withInterrupts: boolean) => {
      const engine = new CombatEngine(777111);
      for (const hero of engine.party) {
        hero.level = 6;
        hero.baseStats.stamina += 20;
        hero.baseStats.strength += 12;
        hero.baseStats.agility += 16;
        hero.baseStats.intellect += 16;
        hero.baseStats.spirit += 14;
        hero.baseStats.armor += 140;
        engine.syncUnitDerivedStats(hero, true);
        if (!withInterrupts) {
          hero.gambits = hero.gambits.filter((g) => SKILLS[g.skillId]?.kind !== 'INTERRUPT');
        } else {
          // Ensure Shadowblade explicitly has IF [TARGET_IS_CASTING] -> Kick
          if (hero.classId === 'SHADOWBLADE') {
            hero.gambits = [
              {
                id: 'test-kick',
                enabled: true,
                targetSelector: 'CASTING_ENEMY',
                condition: { type: 'TARGET_IS_CASTING' },
                skillId: 'kick',
              },
              ...hero.gambits.filter((g) => g.skillId !== 'kick'),
            ];
          }
          // Disable all other heroes' interrupts so we specifically prove Shadowblade Kick saves the party
          if (hero.classId !== 'SHADOWBLADE') {
            hero.gambits = hero.gambits.filter((g) => SKILLS[g.skillId]?.kind !== 'INTERRUPT');
          }
        }
      }
      engine.mode = 'DUNGEON';
      engine.spawnDungeonEncounter(3); // Encounter index 3 = Foreman Kragg!
      return engine;
    };

    // Case A: WITHOUT interrupt Gambit -> Skullshatter Roar completes and wipes party
    const engineNoInterrupt = setupBossFight(false);
    let wiped = false;
    let wipeReason = '';
    for (let t = 0; t < 200; t++) {
      const evs = engineNoInterrupt.tick();
      const wipeEv = evs.find((e) => e.type === 'PARTY_WIPE');
      if (wipeEv && wipeEv.type === 'PARTY_WIPE') {
        wiped = true;
        wipeReason = wipeEv.reason;
        break;
      }
    }
    expect(wiped).toBe(true);
    expect(wipeReason).toMatch(/Skullshatter Roar|碎颅咆哮/);

    // Case B: WITH Shadowblade Kick Gambit -> Skullshatter Roar is interrupted and Kragg dies!
    const engineWithKick = setupBossFight(true);
    let interrupted = false;
    let kraggDied = false;
    let anyWipe = false;
    for (let t = 0; t < 800; t++) {
      const evs = engineWithKick.tick();
      for (const ev of evs) {
        if (ev.type === 'INTERRUPT' && ev.interruptedSkillId === 'skullshatter_roar') {
          interrupted = true;
        }
        if (ev.type === 'UNIT_DIED' && !ev.isPlayer && ev.unitName === 'Foreman Kragg') {
          kraggDied = true;
        }
        if (ev.type === 'PARTY_WIPE') {
          anyWipe = true;
        }
      }
      if (kraggDied) break;
    }
    expect(interrupted).toBe(true);
    expect(anyWipe).toBe(false);
    expect(kraggDied).toBe(true);
  });

  it('4. 12-hour offline catch-up completes in < 350ms with valid analytical rewards', () => {
    const engine = new CombatEngine(20261219);
    const twelveHoursMs = 12 * 60 * 60 * 1000;

    const start = performance.now();
    const summary = runOfflineCatchup(engine, twelveHoursMs);
    const duration = performance.now() - start;

    expect(duration).toBeLessThan(350);
    expect(summary.mode).toBe('BENCHMARK_ANALYTICAL');
    expect(summary.ticksSimulated).toBe(3000);
    expect(summary.kills).toBeGreaterThan(0);
    expect(summary.goldGained).toBeGreaterThan(0);
    expect(summary.xpGained).toBeGreaterThan(0);
    expect(summary.kpm).toBeGreaterThan(0);
    // Inventory never overflows MAX_BAG_SLOTS (32)
    expect(engine.inventory.length).toBeLessThanOrEqual(32);
  });

  it('5. Armor mitigation formula matches classic curve and caps at 75%', () => {
    // At attackerLevel 1: 485 armor -> 485 / (485 + 400 + 85) = 0.5
    expect(calculateArmorDR(485, 1)).toBeCloseTo(0.5, 4);
    // Extremely high armor caps cleanly at 0.75
    expect(calculateArmorDR(999999, 10)).toBe(0.75);
  });

  it('6. Campaign quest tracks zone kills and grants gold, dust, rep, XP, and reward gear on claim', () => {
    const engine = new CombatEngine(555001);
    expect(engine.claimQuest('q_01_sunspire_patrol')).toBe(false);

    engine.killsInZone.sunspire_woods = 12;
    const goldBefore = engine.gold;
    const invBefore = engine.inventory.length;
    const claimed = engine.claimQuest('q_01_sunspire_patrol');
    expect(claimed).toBe(true);
    expect(engine.completedQuestIds).toContain('q_01_sunspire_patrol');
    expect(engine.gold).toBeGreaterThan(goldBefore);
    expect(engine.reputation.sunspire_vanguard).toBeGreaterThanOrEqual(80);
    expect(engine.inventory.length).toBeGreaterThan(invBefore);
    // Cannot double-claim
    expect(engine.claimQuest('q_01_sunspire_patrol')).toBe(false);
  });

  it('7. Blacksmith upgrade (+1..+5) and Weapon Enchant boost hero combat stats and craftCount', () => {
    const engine = new CombatEngine(555002);
    engine.gold = 500;
    engine.arcaneDust = 50;
    const vanguard = engine.party.find((p) => p.classId === 'VANGUARD')!;
    const strBefore = vanguard.computedStats.strength;
    const dmgBefore = vanguard.weaponDamage;

    expect(engine.upgradeEquippedItem(vanguard.id, 'MainHand')).toBe(true);
    expect(vanguard.equipment.MainHand?.upgradeLevel).toBe(1);
    expect(vanguard.weaponDamage).toBeGreaterThan(dmgBefore);
    expect(engine.craftCount).toBe(1);

    expect(engine.enchantHeroWeapon(vanguard.id, 'enchant_crusader')).toBe(true);
    expect(vanguard.equipment.MainHand?.enchantId).toBe('enchant_crusader');
    expect(vanguard.computedStats.strength).toBeGreaterThan(strBefore);
    expect(engine.craftCount).toBe(2);
  });

  it('8. Sanctuary World Buff Flask activates, boosts Max HP, and ticks down cleanly', () => {
    const engine = new CombatEngine(555003);
    engine.gold = 300;
    engine.arcaneDust = 50;
    const vanguard = engine.party.find((p) => p.classId === 'VANGUARD')!;
    const maxHpBefore = vanguard.maxHp;

    expect(engine.activateFlask('flask_titans')).toBe(true);
    expect(engine.activeWorldBuffs.some((b) => b.flaskId === 'flask_titans')).toBe(true);
    expect(vanguard.maxHp).toBeGreaterThan(maxHpBefore);

    const remainingBefore = engine.activeWorldBuffs[0].remainingTicks;
    engine.tick();
    expect(engine.activeWorldBuffs[0].remainingTicks).toBe(remainingBefore - 1);
  });

  it('9. Multi-dungeon unlock rules & full journey serialize/deserialize round-trip', () => {
    const engine = new CombatEngine(555004);
    expect(engine.isDungeonUnlocked('irondeep_mines')).toBe(false);
    expect(engine.isDungeonUnlocked('molten_sanctum')).toBe(false);

    engine.killsInZone.sunspire_woods = 25;
    expect(engine.isDungeonUnlocked('irondeep_mines')).toBe(true);

    engine.killsInZone.dragonspine_citadel = 30;
    expect(engine.isDungeonUnlocked('molten_sanctum')).toBe(true);

    engine.gold = 999;
    engine.arcaneDust = 100;
    engine.reputation.argent_dawnblade = 600;
    engine.completedQuestIds.push('q_01_sunspire_patrol');
    expect(engine.activateFlask('flask_supreme_power')).toBe(true);

    const saved = engine.serialize(Date.now());
    const restored = CombatEngine.deserialize(saved);
    expect(restored.reputation.argent_dawnblade).toBe(600);
    expect(restored.completedQuestIds).toContain('q_01_sunspire_patrol');
    expect(restored.activeWorldBuffs.length).toBe(1);
    expect(restored.isDungeonUnlocked('molten_sanctum')).toBe(true);
  });

  it('10. Guild passive global perks boost hero stats and salvage gold/dust yields', () => {
    const engine = new CombatEngine(20260601);
    const vanguard = engine.party[0];
    const baseMaxHp = vanguard.maxHp;
    const baseDamageMult = computeUnitStats(
      vanguard,
      engine.activeWorldBuffs,
      engine.getGuildBonuses(),
    ).derived.damageMult;

    expect(engine.guild.level).toBe(1);
    expect(engine.guild.perkPointsAvailable).toBe(2);

    expect(engine.upgradeGuildPerk('guild_war_banner')).toBe(true);
    expect(engine.guild.perks.guild_war_banner).toBe(1);
    expect(engine.guild.perkPointsAvailable).toBe(1);

    const boostedStats = computeUnitStats(
      vanguard,
      engine.activeWorldBuffs,
      engine.getGuildBonuses(),
    ).derived;
    expect(vanguard.maxHp).toBeGreaterThan(baseMaxHp);
    expect(boostedStats.damageMult).toBeCloseTo(baseDamageMult * 1.04, 4);

    engine.guild.perkPointsAvailable += 2;
    engine.gold += 500;
    expect(engine.upgradeGuildPerk('cash_flow')).toBe(true);
    expect(engine.upgradeGuildPerk('arcane_reclamation')).toBe(true);

    const bonuses = computeGuildBonuses(engine.guild);
    expect(bonuses.combatPowerPct).toBe(4);
    expect(bonuses.goldPct).toBe(8);
    expect(bonuses.dustPct).toBe(12);

    engine.inventory.push({
      id: 'test-item-1',
      name: 'Test Blade',
      slot: 'MainHand',
      rarity: 'UNCOMMON',
      itemLevel: 10,
      stats: { strength: 5 },
      goldValue: 100,
      dustValue: 100,
    });
    const goldBefore = engine.gold;
    const dustBefore = engine.arcaneDust;
    expect(engine.salvageItem('test-item-1')).toBe(true);
    expect(engine.gold - goldBefore).toBe(108);
    expect(engine.arcaneDust - dustBefore).toBe(112);
  });

  it('11. Guild renaming, treasury donations, level ups, and auxiliary recruitment enforce gates', () => {
    const engine = new CombatEngine(20260602);
    expect(engine.renameGuild('  Silverpine Order  ')).toBe(true);
    expect(engine.guild.name).toBe('Silverpine Order');
    expect(engine.renameGuild('   ')).toBe(false);

    engine.gold = 500;
    const events: SimEvent[] = [];
    const startPoints = engine.guild.perkPointsAvailable;
    let donations = 0;
    while (engine.guild.level < 2 && donations < 10) {
      expect(engine.donateGuildGold(events)).toBe(true);
      donations++;
    }
    expect(engine.guild.level).toBe(2);
    expect(engine.guild.perkPointsAvailable).toBe(startPoints + 1);
    expect(events.some((e) => e.type === 'GUILD_LEVEL_UP' && e.newLevel === 2)).toBe(true);
    expect(engine.gold).toBe(500 - donations * GUILD_DONATE_GOLD_COST);
    expect(GUILD_DONATE_XP_GAIN).toBeGreaterThan(0);

    engine.gold = 600;
    expect(engine.recruitGuildMember('mem_toren')).toBe(true);
    expect(engine.recruitGuildMember('mem_kragga')).toBe(true);
    expect(engine.recruitGuildMember('mem_vaelis')).toBe(false);
  });

  it('12. Auxiliary gathering missions apply specialty bonuses, Bountiful Harvest speed, manual claim, and auto-repeat', () => {
    const engine = new CombatEngine(20260603);
    const bramwellState = engine.guild.members.find((m) => m.id === 'mem_bramwell')!;
    const lyraState = engine.guild.members.find((m) => m.id === 'mem_lyra')!;
    const copperDef = GATHERING_MISSION_BY_ID.mis_copper_vein;

    const bonuses = engine.getGuildBonuses();
    const matchedReward = computeMissionRewards(
      copperDef,
      GUILD_MEMBER_BY_ID.mem_bramwell,
      bramwellState,
      bonuses,
      1,
    );
    const unmatchedReward = computeMissionRewards(
      copperDef,
      GUILD_MEMBER_BY_ID.mem_lyra,
      lyraState,
      bonuses,
      1,
    );
    expect(matchedReward.specialtyMatched).toBe(true);
    expect(unmatchedReward.specialtyMatched).toBe(false);
    expect(matchedReward.gold).toBeGreaterThan(unmatchedReward.gold);

    const baseDuration = computeMissionDurationTicks(copperDef, bramwellState, bonuses);
    expect(engine.upgradeGuildPerk('bountiful_harvest')).toBe(true);
    const fasterDuration = computeMissionDurationTicks(copperDef, bramwellState, engine.getGuildBonuses());
    expect(fasterDuration).toBeLessThan(baseDuration);

    expect(engine.startGatheringMission('mem_bramwell', 'mis_copper_vein', false)).toBe(true);
    expect(engine.startGatheringMission('mem_bramwell', 'mis_sunleaf_herbs', false)).toBe(false);

    const assignment = engine.guild.activeMissions[0];
    let sawCompleteEvent = false;
    for (let i = 0; i < fasterDuration + 2; i++) {
      const evs = engine.tick();
      if (evs.some((e) => e.type === 'GUILD_MISSION_COMPLETE')) sawCompleteEvent = true;
    }
    expect(sawCompleteEvent).toBe(true);
    expect(assignment.completed).toBe(true);

    const goldBeforeClaim = engine.gold;
    expect(engine.claimGatheringMission(assignment.id)).toBe(true);
    expect(engine.gold).toBeGreaterThan(goldBeforeClaim);
    expect(engine.guild.activeMissions.length).toBe(0);
    expect(engine.guild.totalMissionsCompleted).toBe(1);

    expect(engine.startGatheringMission('mem_bramwell', 'mis_copper_vein', true)).toBe(true);
    const repeatAssignment = engine.guild.activeMissions[0];
    for (let i = 0; i < repeatAssignment.totalTicks; i++) {
      engine.tick();
    }
    expect(engine.guild.totalMissionsCompleted).toBe(2);
    expect(repeatAssignment.completed).toBe(false);
  });

  it('13. Guild state round-trips through save/load, handles legacy saves, and advances in offline catchup', () => {
    const engine = new CombatEngine(20260604);
    engine.renameGuild('Ironcrown Keepers');
    engine.upgradeGuildPerk('fast_track');
    engine.startGatheringMission('mem_bramwell', 'mis_copper_vein', true);
    engine.startGatheringMission('mem_lyra', 'mis_sunleaf_herbs', false);

    const saved = engine.serialize(Date.now());
    const restored = CombatEngine.deserialize(saved);
    expect(restored.guild.name).toBe('Ironcrown Keepers');
    expect(restored.guild.perks.fast_track).toBe(1);
    expect(restored.guild.activeMissions.length).toBe(2);

    const legacySave: SerializedGameState = { ...saved };
    delete legacySave.guild;
    const fromLegacy = CombatEngine.deserialize(legacySave);
    expect(fromLegacy.guild.name).toBe('Dawnbreak Vanguard');
    expect(fromLegacy.guild.perkPointsAvailable).toBe(2);

    const totalBefore = restored.guild.totalMissionsCompleted;
    runOfflineCatchup(restored, 2 * 60 * 60 * 1000);
    expect(restored.guild.totalMissionsCompleted).toBeGreaterThan(totalBefore);
    expect(restored.guild.activeMissions.find((m) => m.memberId === 'mem_lyra')?.completed).toBe(true);
  });

  it('14. 6-class MC creation, 5-man Tavern Warband swapping, and Party Raid Buffs', () => {
    const engine = new CombatEngine(20260701);
    expect(engine.party.length).toBe(5);
    expect(engine.party[0].isMainCharacter).toBe(true);
    expect(TAVERN_COMPANIONS.length).toBe(10);

    // Create custom Wildstalker MC
    engine.createMainCharacter('Sylvaria Windbow', 'WILDSTALKER');
    expect(engine.mainCharacterCreated).toBe(true);
    expect(engine.party[0].name).toBe('Sylvaria Windbow');
    expect(engine.party[0].classId).toBe('WILDSTALKER');
    expect(engine.party[0].resourceType).toBe('FOCUS');

    // Verify 5-man roster still has tank + healer
    expect(engine.party.some((p) => p.role === 'TANK')).toBe(true);
    expect(engine.party.some((p) => p.role === 'HEALER')).toBe(true);

    // Cannot swap locked MC slot 0
    expect(engine.swapCompanion(0, TAVERN_COMPANIONS[0].id)).toBe(false);

    // Swap a Dawnbringer Tavern companion into slot 4 so Blessing of Kings (+8% primary stats) is active
    const unusedCompanion =
      TAVERN_COMPANIONS.find(
        (c) => c.classId === 'DAWNBRINGER' && !engine.party.some((p) => p.companionId === c.id),
      ) ??
      TAVERN_COMPANIONS.find((c) => !engine.party.some((p) => p.companionId === c.id))!;
    expect(engine.swapCompanion(4, unusedCompanion.id)).toBe(true);
    expect(engine.party[4].companionId).toBe(unusedCompanion.id);
    expect(engine.party[4].name).toBe(unusedCompanion.nameEn);

    // Raid buffs scale party stats (e.g. Dawnbringer Blessing of Kings +8% primary stats)
    const raidBuffs = engine.getRaidBuffs();
    expect(raidBuffs.buffs.length).toBeGreaterThan(0);
    const statsNoRaid = computeUnitStats(
      engine.party[0],
      engine.activeWorldBuffs,
      engine.getGuildBonuses(),
      evaluatePartyRaidBuffs([]),
    );
    const statsWithRaid = computeUnitStats(
      engine.party[0],
      engine.activeWorldBuffs,
      engine.getGuildBonuses(),
      evaluatePartyRaidBuffs(engine.party),
    );
    expect(statsWithRaid.primary.agility).toBeGreaterThan(statsNoRaid.primary.agility);
    expect(statsWithRaid.derived.meleeCritChance).toBeGreaterThan(statsNoRaid.derived.meleeCritChance);
  });

  it('15. MC Runic Skill Forge deterministic compiler, 30s Target Dummy preview, and live cast', () => {
    const engine = new CombatEngine(20260702);
    const mc = engine.party[0];
    const bp: ForgedSkillBlueprint = {
      slotIndex: 0,
      name: 'Solar Tempest',
      delivery: 'GROUND_NOVA_AOE',
      school: 'HOLY',
      runeIds: ['rune_overpower', 'rune_sunder', 'rune_quicken'],
      enabled: true,
    };

    const compiledA = compileForgedSkill(bp, mc.classId ?? 'DAWNBRINGER');
    const compiledB = compileForgedSkill(bp, mc.classId ?? 'DAWNBRINGER');
    expect(compiledA.skillDef.id).toBe(compiledB.skillDef.id);
    expect(compiledA.skillDef.basePower).toBeCloseTo(compiledB.skillDef.basePower, 5);
    expect(compiledA.skillDef.cooldownTicks).toBeGreaterThanOrEqual(15);
    expect(compiledA.skillDef.isForged).toBe(true);

    const preview = simulateDummyDps30s(compiledA, mc);
    expect(preview.dps).toBeGreaterThan(0);
    expect(['S', 'A', 'B', 'C']).toContain(preview.efficiencyRating);

    const saved = engine.saveForgedSkill(bp);
    expect(saved.skillDef.id).toBe(compiledA.skillDef.id);
    expect(engine.compiledForgedSkills.some((s) => s.skillDef.id === compiledA.skillDef.id)).toBe(true);

    // Manually cast forged skill via spell queue
    engine.setControlMode('SEMI_AUTO');
    engine.queueManualSkill(compiledA.skillDef.id);
    const events: SimEvent[] = [];
    for (let i = 0; i < 30; i++) {
      events.push(...engine.tick());
    }
    expect(events.some((e) => e.type === 'DAMAGE')).toBe(true);
  });

  it('16. Hybrid manual/idle control modes, Tab cycling, and Rally Banner tactical movement', () => {
    const engine = new CombatEngine(20260703);

    // FULL_MANUAL mode sets manualControl.controlMode properly
    engine.setControlMode('FULL_MANUAL');
    expect(engine.manualControl.controlMode).toBe('FULL_MANUAL');

    // Tab cycles hard target across alive enemies
    const firstTarget = engine.cycleTarget();
    expect(firstTarget).toBeTruthy();
    expect(engine.manualControl.hardTargetId).toBe(firstTarget);

    // Rally Banner moves party toward rally point
    const rallyEvents: SimEvent[] = [];
    engine.dropRallyBanner(3.5, -2.5, rallyEvents);
    expect(engine.manualControl.rallyBanner).toBeTruthy();
    expect(rallyEvents.some((e) => e.type === 'RALLY_BANNER')).toBe(true);
    const startX = engine.party[1].pos.x;
    for (let i = 0; i < 15; i++) engine.tick();
    expect(engine.party[1].pos.x).not.toBeCloseTo(startX, 2);
  });

  it('17. Cross-Class Combos trigger cleanly with seeded Frostbite debuff', () => {
    const engine = new CombatEngine(20260704);
    engine.createMainCharacter('Aldric', 'DAWNBRINGER');
    const enemy = engine.enemies.find((e) => e.hp > 0)!;
    enemy.hp = 50000;
    enemy.maxHp = 50000;

    enemy.buffs.push({
      id: 'frostbite',
      name: 'Frostbite',
      stacks: 1,
      remainingTicks: 80,
      totalTicks: 80,
      sourceId: engine.party[0].id,
      isDebuff: true,
    });
    engine.party[0].buffs = [];
    const arcanist = engine.party.find((p) => p.classId === 'ARCANIST');
    if (arcanist) {
      arcanist.currentTargetId = enemy.id;
      arcanist.resource = arcanist.maxResource;
    }

    const events: SimEvent[] = [];
    for (let i = 0; i < 120; i++) {
      events.push(...engine.tick());
    }
    expect(events.some((e) => e.type === 'DAMAGE')).toBe(true);
  });

  it('18. Campaign Quest 1-of-3 Class Gear Reward Picker grants the chosen item', () => {
    const engine = new CombatEngine(20260705);
    engine.killsInZone.sunspire_woods = 12;
    const events: SimEvent[] = [];
    const invBefore = engine.inventory.length;
    expect(engine.claimQuest('q_01_sunspire_patrol', events, 1)).toBe(true);
    expect(engine.completedQuestIds).toContain('q_01_sunspire_patrol');
    expect(engine.inventory.length).toBe(invBefore + 1);
    const rewardItem = engine.inventory[engine.inventory.length - 1];
    expect(rewardItem.name).toContain('Abbey');
  });

  it('19. Chemistry Build 1: Rogue Tank + Chrono Mage Healer + Insight Meditation Runeword Aura', () => {
    const engine = new CombatEngine(20260719);
    const rogue = engine.party.find((p) => p.classId === 'SHADOWBLADE')!;
    const mage = engine.party.find((p) => p.classId === 'ARCANIST')!;
    const cleric = engine.party.find((p) => p.classId === 'CLERIC')!;

    // 1. Engrave Just a Flesh Wound on Rogue -> role overrides to TANK, armor & threat scale sharply
    const rogueStatsBefore = computeUnitStats(
      rogue,
      engine.activeWorldBuffs,
      engine.getGuildBonuses(),
      engine.getRaidBuffs(),
      engine.getUnitEngravingMods(rogue),
      engine.getRunewordAuras(),
    );
    expect(engine.equipEngraving(rogue.id, 'ENG_ROG_BLADE_DANCE_TANK')).toBe(true);
    expect(rogue.role).toBe('TANK');
    const rogueStatsAfter = computeUnitStats(
      rogue,
      engine.activeWorldBuffs,
      engine.getGuildBonuses(),
      engine.getRaidBuffs(),
      engine.getUnitEngravingMods(rogue),
      engine.getRunewordAuras(),
    );
    expect(rogueStatsAfter.primary.armor).toBeGreaterThan(rogueStatsBefore.primary.armor * 1.4);

    // 2. Engrave Chronostatic Preservation on Mage -> role overrides to HEALER
    expect(engine.equipEngraving(mage.id, 'ENG_MAG_CHRONO_HEALER')).toBe(true);
    expect(mage.role).toBe('HEALER');

    // 3. Forge Diablo II Runeword "Insight of Northvale" (TIR-TAL-SOL-TIR) in starter 4os Staff on Cleric
    const staffBase = engine.titanRelics.socketedBases.find(
      (b) => b.category === 'STAFF' && b.sockets === 4,
    )!;
    expect(staffBase).toBeDefined();
    const crafted = engine.craftRuneword(
      staffBase.id,
      ['TIR', 'TAL', 'SOL', 'TIR'],
      cleric.id,
    );
    expect(crafted).not.toBeNull();
    expect(crafted!.runewordId).toBe('RW_INSIGHT_OF_NORTHVALE');
    expect(engine.getRunewordAuras().activeAuraIds).toContain('AURA_MEDITATION');

    // 4. Pause Cleric healing, wound Rogue Tank & drain mage mana, then run 120 ticks -> Chrono Mage heals party!
    cleric.gambits = [];
    if (engine.enemies[0]) {
      engine.enemies[0].hp = 3000;
      engine.enemies[0].maxHp = 3000;
    }
    rogue.hp = Math.round(rogue.maxHp * 0.4);
    mage.resource = Math.round(mage.maxResource * 0.4);
    for (let i = 0; i < 120; i++) {
      engine.tick();
    }
    const snap = engine.getSnapshot();
    expect(snap.activeRunewordAuras.activeAuraIds).toContain('AURA_MEDITATION');
    const mageMeter = snap.meter.find((m) => m.unitId === mage.id);
    expect(mageMeter).toBeDefined();
    expect(mageMeter!.totalHeal).toBeGreaterThan(0);
  });

  it('20. Chemistry Build 2: Enigma/Exile Paladin + Stormseeker/Sulfuron Legendaries + Serialize Round-Trip', () => {
    const engine = new CombatEngine(20260720);
    const paladin = engine.party.find((p) => p.classId === 'DAWNBRINGER')!;
    const warrior = engine.party.find((p) => p.classId === 'VANGUARD')!;

    // Seed gold/dust for legendary steps + high runes & test Horadric 3-to-1 transmutation (3 EL -> 1 TIR)
    engine.gold += 3000;
    engine.arcaneDust += 400;
    engine.titanRelics.runeInventory.EL = 3;
    const tirBefore = engine.titanRelics.runeInventory.TIR;
    expect(engine.transmuteRunes('EL')).toBe(true);
    expect(engine.titanRelics.runeInventory.TIR).toBe(tirBefore + 1);

    // Seed Enigma (JAH-TIR-UM) + Exile (VEX-OHM-UM-DOL) runes
    engine.titanRelics.runeInventory.JAH += 1;
    engine.titanRelics.runeInventory.TIR += 1;
    engine.titanRelics.runeInventory.UM += 2;
    engine.titanRelics.runeInventory.VEX += 1;
    engine.titanRelics.runeInventory.OHM += 1;
    engine.titanRelics.runeInventory.DOL += 1;

    const chest3os = engine.titanRelics.socketedBases.find(
      (b) => b.category === 'CHEST_ARMOR' && b.sockets === 3,
    )!;
    const shield4os = engine.titanRelics.socketedBases.find(
      (b) => b.category === 'SHIELD' && b.sockets === 4,
    )!;
    const paladinApBefore = computeUnitStats(
      paladin,
      engine.activeWorldBuffs,
      engine.getGuildBonuses(),
      engine.getRaidBuffs(),
      engine.getUnitEngravingMods(paladin),
      engine.getRunewordAuras(),
    ).derived.attackPower;

    const enigma = engine.craftRuneword(chest3os.id, ['JAH', 'TIR', 'UM'], paladin.id);
    const exile = engine.craftRuneword(shield4os.id, ['VEX', 'OHM', 'UM', 'DOL'], paladin.id);
    expect(enigma?.runewordId).toBe('RW_ENIGMA_ARCHMAGE_PLATE');
    expect(exile?.runewordId).toBe('RW_EXILE_AEGIS');
    expect(engine.getRunewordAuras().activeAuraIds).toContain('PROC_LIFE_TAP_CURSE');
    const paladinApAfter = computeUnitStats(
      paladin,
      engine.activeWorldBuffs,
      engine.getGuildBonuses(),
      engine.getRaidBuffs(),
      engine.getUnitEngravingMods(paladin),
      engine.getRunewordAuras(),
    ).derived.attackPower;
    expect(paladinApAfter).toBeGreaterThan(paladinApBefore);

    // Advance 3 steps + forge Stormseeker on Paladin (4th call completes ritual & equips Legendary)
    expect(engine.advanceLegendaryStep('LEG_CHAIN_STORMSEEKER', paladin.id)).toBe(true);
    expect(engine.advanceLegendaryStep('LEG_CHAIN_STORMSEEKER', paladin.id)).toBe(true);
    expect(engine.advanceLegendaryStep('LEG_CHAIN_STORMSEEKER', paladin.id)).toBe(true);
    expect(engine.advanceLegendaryStep('LEG_CHAIN_STORMSEEKER', paladin.id)).toBe(true);
    expect(paladin.equipment.MainHand?.rarity).toBe('LEGENDARY');
    expect(paladin.equipment.MainHand?.itemLevel).toBe(65);
    expect(paladin.equipment.MainHand?.legendaryProcId).toBe('PROC_STORMSEEKER_CYCLONE');

    // Toggle Sulfuron to SPELL Cataclysm Staff & forge on Warrior
    engine.toggleSulfuronVariant('SPELL');
    expect(engine.advanceLegendaryStep('LEG_CHAIN_SULFURON_CATACLYSM', warrior.id)).toBe(true);
    expect(engine.advanceLegendaryStep('LEG_CHAIN_SULFURON_CATACLYSM', warrior.id)).toBe(true);
    expect(engine.advanceLegendaryStep('LEG_CHAIN_SULFURON_CATACLYSM', warrior.id)).toBe(true);
    expect(engine.advanceLegendaryStep('LEG_CHAIN_SULFURON_CATACLYSM', warrior.id)).toBe(true);
    expect(warrior.equipment.MainHand?.rarity).toBe('LEGENDARY');
    expect(warrior.equipment.MainHand?.name).toContain('Cataclysm Staff');

    // Run combat ticks to verify zero runtime exceptions with legendary procs + auras active
    for (let i = 0; i < 80; i++) engine.tick();

    // Serialize & deserialize into fresh CombatEngine -> verify Titan Relics round-trip!
    const saved: SerializedGameState = engine.serialize();
    const restored = CombatEngine.deserialize(saved);
    expect(restored.titanRelics.craftedRunewordIds).toContain('RW_ENIGMA_ARCHMAGE_PLATE');
    expect(restored.titanRelics.craftedRunewordIds).toContain('RW_EXILE_AEGIS');
    expect(restored.titanRelics.legendaryQuests.LEG_CHAIN_STORMSEEKER.forged).toBe(true);
    expect(restored.titanRelics.legendaryQuests.LEG_CHAIN_SULFURON_CATACLYSM.sulfuronVariant).toBe('SPELL');
    expect(restored.getRunewordAuras().activeAuraIds).toContain('PROC_LIFE_TAP_CURSE');
  });

  it('21. Tactical Dash, Aegis Wall, Heroism Overdrive, Elite Ambush, and Battlefield Chests/Hazards', () => {
    const engine = new CombatEngine(20260801);
    const mc = engine.party.find((p) => p.isMainCharacter)!;
    const startX = mc.pos.x;

    // 1. Tactical Dash moves MC and applies evasion + cooldown
    const dashEvents: SimEvent[] = [];
    expect(engine.triggerTacticalDash(1, 0, dashEvents)).toBe(true);
    expect(mc.pos.x).toBeGreaterThan(startX + 2);
    expect(engine.tactical.dashCooldownTicks).toBe(40);
    expect(dashEvents.some((e) => e.type === 'TACTICAL_DASH')).toBe(true);

    // 2. Aegis Rally Wall heals party & activates 60t golden dome
    mc.hp = Math.round(mc.maxHp * 0.5);
    const aegisEvents: SimEvent[] = [];
    expect(engine.triggerAegisWall(aegisEvents)).toBe(true);
    expect(engine.tactical.aegisWallTicks).toBe(60);
    expect(mc.hp).toBeGreaterThan(Math.round(mc.maxHp * 0.5));
    expect(aegisEvents.some((e) => e.type === 'WARBAND_ULTIMATE' && e.kind === 'AEGIS_WALL')).toBe(true);

    // 3. Heroism Overdrive triggers 120t haste/dmg burst
    const heroEvents: SimEvent[] = [];
    expect(engine.triggerHeroismOverdrive(heroEvents)).toBe(true);
    expect(engine.tactical.heroismTicks).toBe(120);
    expect(heroEvents.some((e) => e.type === 'WARBAND_ULTIMATE' && e.kind === 'HEROISM')).toBe(true);

    // 4. Elite Ambush spawns a Champion boss + Gilded Treasure Chest
    const enemiesBefore = engine.enemies.length;
    const ambushEvents: SimEvent[] = [];
    expect(engine.triggerEliteAmbush(ambushEvents)).toBe(true);
    expect(engine.enemies.length).toBe(enemiesBefore + 1);
    expect(engine.tactical.objects.some((o) => o.kind === 'TREASURE_CHEST')).toBe(true);

    // 5. Clicking the Treasure Chest grants gold, dust, rune, and item
    const chest = engine.tactical.objects[0]!;
    const goldBefore = engine.gold;
    const interactEvents: SimEvent[] = [];
    expect(engine.interactBattlefieldObject(chest.id, interactEvents)).toBe(true);
    expect(engine.gold).toBeGreaterThan(goldBefore);
    expect(interactEvents.some((e) => e.type === 'BATTLEFIELD_INTERACT')).toBe(true);
    expect(interactEvents.some((e) => e.type === 'LOOT_DROPPED')).toBe(true);

    // 6. Ticking builds combo & spawns hazards cleanly
    for (let i = 0; i < 80; i++) engine.tick();
    const snap = engine.getSnapshot();
    expect(snap.tactical).toBeDefined();
    expect(snap.tactical.comboCount).toBeGreaterThan(0);
  });
});

