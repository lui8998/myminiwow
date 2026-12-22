import { describe, expect, it } from 'vitest';
import {
  localizeDungeon,
  localizeFactionRelic,
  localizeItemName,
  localizeSlot,
  localizeZone,
  TALENT_BRANCH_ZH,
  TALENT_ZH,
} from '../../i18n/locale';
import { CombatEngine } from '../combatEngine';
import { CLASSES } from '../data/classes';
import { FACTION_RELICS } from '../data/journey';
import { DUNGEON_LIST, NAMED_BOSS_DROPS, ZONES } from '../data/zones';
import {
  ALL_EQUIP_SLOTS,
  createStarterUniform,
  generateLootItem,
} from '../lootGenerator';
import { SeededRNG } from '../rng';
import { evaluatePartyReadiness } from '../systems/readinessAdvisor';
import type { ClassId } from '../types';

const LATIN_REGEX = /[A-Za-z]/;

describe('Epic Overhaul 6 — Pure Chinese, 12 Slots, 5-Tier Talents, 12 Zones & Readiness Advisor', () => {
  it('produces 100% pure Chinese item names with zero Latin/English leaks across 200 generated items, boss drops, relics & starter uniforms', () => {
    const rng = new SeededRNG(424242);

    // 200 random items across all levels and rarities
    for (let i = 0; i < 200; i++) {
      const lv = 1 + (i % 60);
      const item = generateLootItem(rng, lv, { isBoss: i % 7 === 0 });
      const zh = localizeItemName('zh', item);
      expect(zh.length).toBeGreaterThan(1);
      expect(LATIN_REGEX.test(zh), `English leak in generated item: "${item.name}" -> "${zh}"`).toBe(false);
    }

    // All named boss drops
    for (const drop of NAMED_BOSS_DROPS) {
      const zh = localizeItemName('zh', {
        name: drop.name,
        slot: drop.slot,
      });
      expect(LATIN_REGEX.test(zh), `English leak in boss drop: "${drop.name}" -> "${zh}"`).toBe(false);
    }

    // All faction relics
    for (const relic of FACTION_RELICS) {
      const loc = localizeFactionRelic('zh', relic);
      expect(LATIN_REGEX.test(loc.name), `English leak in relic name: "${loc.name}"`).toBe(false);
      expect(LATIN_REGEX.test(loc.procDesc), `English leak in relic proc: "${loc.procDesc}"`).toBe(false);
    }

    // All 6 classes' 12-slot starter uniforms
    const classIds: ClassId[] = ['DAWNBRINGER', 'VANGUARD', 'ARCANIST', 'CLERIC', 'SHADOWBLADE', 'WILDSTALKER'];
    for (const cid of classIds) {
      const uniform = createStarterUniform(cid);
      expect(Object.keys(uniform).length).toBe(12);
      for (const slot of ALL_EQUIP_SLOTS) {
        expect(uniform[slot]).toBeDefined();
        const zhSlot = localizeSlot('zh', slot);
        const zhName = localizeItemName('zh', uniform[slot]!);
        expect(LATIN_REGEX.test(zhSlot)).toBe(false);
        expect(LATIN_REGEX.test(zhName), `English leak in starter item: "${uniform[slot]!.name}" -> "${zhName}"`).toBe(false);
      }
    }
  });

  it('has 5-tier talent trees (15 talents per class = 90 total) with pure Chinese names and strict prereq/tier gating', () => {
    const classIds = Object.keys(CLASSES) as ClassId[];
    let totalTalents = 0;

    for (const cid of classIds) {
      const cls = CLASSES[cid];
      expect(cls.talentBranches.length).toBe(3);
      expect(cls.talents.length).toBe(15);
      totalTalents += cls.talents.length;

      for (const branch of cls.talentBranches) {
        const bZh = TALENT_BRANCH_ZH[branch];
        expect(bZh, `Missing TALENT_BRANCH_ZH for ${branch}`).toBeTruthy();
        expect(LATIN_REGEX.test(bZh)).toBe(false);

        const bTalents = cls.talents.filter((t) => t.branch === branch).sort((a, b) => a.tier - b.tier);
        expect(bTalents.map((t) => t.tier)).toEqual([0, 1, 2, 3, 4]);
        expect(bTalents[4].capstoneSkillId).toBeTruthy();
      }

      for (const tal of cls.talents) {
        const zh = TALENT_ZH[tal.id];
        expect(zh, `Missing TALENT_ZH for ${tal.id}`).toBeTruthy();
        expect(LATIN_REGEX.test(zh.name), `English leak in talent name ${tal.id}: ${zh.name}`).toBe(false);
      }
    }
    expect(totalTalents).toBe(90);

    // Verify CombatEngine enforces 5-tier prereq & branch-point gating
    const engine = new CombatEngine(7777);
    const mc = engine.party[0];
    mc.talentPointsAvailable = 12;
    const protTalents = CLASSES[mc.classId!].talents
      .filter((t) => t.branch === CLASSES[mc.classId!].talentBranches[0])
      .sort((a, b) => a.tier - b.tier);

    // Cannot skip straight to Tier 1 or Tier 4
    expect(engine.allocateTalent(mc.id, protTalents[1].id)).toBe(false);
    expect(engine.allocateTalent(mc.id, protTalents[4].id)).toBe(false);

    // Spend 2 points in Tier 0 -> Tier 1 unlocks
    expect(engine.allocateTalent(mc.id, protTalents[0].id)).toBe(true);
    expect(engine.allocateTalent(mc.id, protTalents[0].id)).toBe(true);
    expect(engine.allocateTalent(mc.id, protTalents[1].id)).toBe(true);
    expect(engine.allocateTalent(mc.id, protTalents[1].id)).toBe(true);
    // 4 pts spent -> Tier 2 unlocks
    expect(engine.allocateTalent(mc.id, protTalents[2].id)).toBe(true);
    expect(engine.allocateTalent(mc.id, protTalents[2].id)).toBe(true);
    // 6 pts spent -> Tier 3 unlocks
    expect(engine.allocateTalent(mc.id, protTalents[3].id)).toBe(true);
    expect(engine.allocateTalent(mc.id, protTalents[3].id)).toBe(true);
    // 8 pts spent -> Tier 4 Capstone Ultimate unlocks!
    expect(engine.allocateTalent(mc.id, protTalents[4].id)).toBe(true);
  });

  it('spawns all 5 party heroes wearing full 12-slot starter uniforms and evaluates readiness accurately', () => {
    const engine = new CombatEngine(2026);
    for (const hero of engine.party) {
      expect(Object.keys(hero.equipment).length).toBe(12);
    }

    // Initially no empty slots and no upgrades in empty bag
    const initialSnap = engine.getSnapshot();
    const initialReport = evaluatePartyReadiness(initialSnap);
    expect(initialReport.emptySlotCount).toBe(0);

    // Add a high-iLvl epic MainHand into bag -> readiness advisor must flag EQUIP_ALL
    const rng = new SeededRNG(99);
    const epicUpgrade = generateLootItem(rng, 25, { forcedRarity: 'EPIC' });
    engine.inventory.push(epicUpgrade);
    const bagReport = evaluatePartyReadiness(engine.getSnapshot());
    expect(bagReport.hasAdvisory).toBe(true);
    expect(bagReport.bagUpgradeCount).toBeGreaterThan(0);
    expect(bagReport.primaryAction).toBe('EQUIP_ALL');

    // One-click equipBestForAllParty equips it cleanly
    const swapped = engine.equipBestForAllParty();
    expect(swapped).toBeGreaterThan(0);

    // Unspent talent point triggers OPEN_TALENTS
    for (const h of engine.party) h.talentPointsAvailable = 0;
    engine.party[0].talentPointsAvailable = 2;
    const talentReport = evaluatePartyReadiness(engine.getSnapshot());
    expect(talentReport.hasAdvisory).toBe(true);
    expect(talentReport.unspentTalentPoints).toBe(2);
    expect(talentReport.primaryAction).toBe('OPEN_TALENTS');
  });

  it('provides 12 connected realms across 3 kingdoms, 6 dungeons, and working profession crafting & ecology gathering', () => {
    expect(ZONES.length).toBe(12);
    expect(DUNGEON_LIST.length).toBe(6);
    const zoneIds = new Set(ZONES.map((z) => z.id));

    for (const z of ZONES) {
      expect(z.ecology).toBeDefined();
      expect((z.flightLinks ?? []).length).toBeGreaterThan(0);
      for (const link of z.flightLinks ?? []) {
        expect(zoneIds.has(link), `Invalid flightLink ${link} on ${z.id}`).toBe(true);
      }
      const loc = localizeZone('zh', z.id);
      expect(LATIN_REGEX.test(loc.name), `English leak in zone name ${z.id}: ${loc.name}`).toBe(false);
    }

    for (const d of DUNGEON_LIST) {
      const loc = localizeDungeon('zh', d.id);
      expect(LATIN_REGEX.test(loc.name), `English leak in dungeon name ${d.id}: ${loc.name}`).toBe(false);
    }

    const engine = new CombatEngine(8888);
    engine.gold = 500;
    engine.arcaneDust = 50;
    const crafted = engine.craftProfessionGear('BLACKSMITH', engine.party[0].id);
    expect(crafted).not.toBeNull();
    expect(engine.inventory.some((i) => i.id === crafted!.id)).toBe(true);

    const goldBefore = engine.gold;
    const ecoResult = engine.gatherZoneEcologyNode('sunspire_woods', 'HIDDEN_CHEST');
    expect(ecoResult.gold).toBeGreaterThan(0);
    expect(ecoResult.item).toBeDefined();
    expect(engine.gold).toBeGreaterThan(goldBefore);
  });
});
