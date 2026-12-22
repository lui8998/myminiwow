import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  REAL_GAME_ICON_IDS,
  resolveClassGameIconSvg,
  resolveItemGameIconSvg,
  resolveRuneGameIconSvg,
  resolveSkillGameIconSvg,
  resolveUtilityGameIconSvg,
} from '../../art/GameIconsSvgLoader';
import {
  REAL_GLB_URLS,
  resolveEnemyGlbSpec,
  resolveHeroGlbId,
  resolveHeroWeaponGlbs,
  resolveMountGlbId,
  resolvePetGlbId,
} from '../../renderer/RealGlbLibrary';
import { CLASSES } from '../data/classes';
import { SKILLS } from '../data/skills';
import { ALL_EQUIP_SLOTS } from '../lootGenerator';
import { SKILL_RUNES } from '../skillForgeEngine';
import { MOUNT_CATALOG, PET_CATALOG } from '../systems/mountsAndPetsEngine';
import type { ClassId, EquipSlot, GeneratedItem } from '../types';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const SVG_ID_SET = new Set<string>(REAL_GAME_ICON_IDS);

describe('Authentic CC0 3D GLB Models & Game-Icons SVG Verification', () => {
  it('all 64 GLB models exist on disk, are > 4KB, and have valid binary glTF magic header', () => {
    const entries = Object.entries(REAL_GLB_URLS);
    expect(entries.length).toBe(64);

    for (const [id, url] of entries) {
      const filePath = path.join(PUBLIC_DIR, url.replace(/^\//, ''));
      expect(fs.existsSync(filePath), `Missing GLB file for ${id}: ${filePath}`).toBe(true);
      const stat = fs.statSync(filePath);
      expect(stat.size, `GLB file too small for ${id}`).toBeGreaterThan(4000);
      const fd = fs.openSync(filePath, 'r');
      const header = Buffer.alloc(4);
      fs.readSync(fd, header, 0, 4, 0);
      fs.closeSync(fd);
      expect(header.toString('ascii'), `Invalid glTF magic header for ${id}`).toBe('glTF');
    }

    const kenneyColormap = path.join(PUBLIC_DIR, 'assets', 'models', 'Textures', 'colormap.png');
    expect(fs.existsSync(kenneyColormap), 'Missing Kenney siege Textures/colormap.png').toBe(true);
    expect(fs.statSync(kenneyColormap).size).toBeGreaterThan(2000);
  });

  it('all 95 Game-Icons CC0 SVGs exist on disk, contain <svg>, and strip solid black backdrop rects', () => {
    expect(REAL_GAME_ICON_IDS.length).toBe(95);

    for (const id of REAL_GAME_ICON_IDS) {
      const filePath = path.join(PUBLIC_DIR, 'assets', 'icons', 'svg', `${id}.svg`);
      expect(fs.existsSync(filePath), `Missing SVG file: ${filePath}`).toBe(true);
      const raw = fs.readFileSync(filePath, 'utf8');
      expect(raw.includes('<svg'), `Invalid SVG markup for ${id}`).toBe(true);
      expect(raw.includes('fill="#000"'), `Black background rect not stripped in ${id}`).toBe(false);
    }
  });

  it('resolves all 6 hero classes to real KayKit GLBs, real Quaternius weapons, and unique class SVGs', () => {
    const classes: ClassId[] = [
      'DAWNBRINGER',
      'VANGUARD',
      'CLERIC',
      'ARCANIST',
      'SHADOWBLADE',
      'WILDSTALKER',
    ];
    const classSvgIds = new Set<string>();
    const heroGlbIds = new Set<string>();

    for (const cid of classes) {
      const glbId = resolveHeroGlbId(cid);
      expect(REAL_GLB_URLS[glbId]).toBeDefined();
      heroGlbIds.add(glbId);

      const weapons = resolveHeroWeaponGlbs(cid);
      expect(weapons.mainHand || weapons.offHand).toBeDefined();
      if (weapons.mainHand) expect(REAL_GLB_URLS[weapons.mainHand]).toBeDefined();
      if (weapons.offHand) expect(REAL_GLB_URLS[weapons.offHand]).toBeDefined();

      const svgId = resolveClassGameIconSvg(cid);
      expect(SVG_ID_SET.has(svgId)).toBe(true);
      classSvgIds.add(svgId);
    }

    expect(classSvgIds.size).toBe(6);
    expect(heroGlbIds.size).toBe(6);
  });

  it('gives every Paladin (DAWNBRINGER) action bar skill a 100% unique Game-Icons SVG (zero duplicate hammers)', () => {
    const paladinSkillIds = CLASSES.DAWNBRINGER.skillIds;
    expect(paladinSkillIds.length).toBeGreaterThanOrEqual(6);

    const seen = new Set<string>();
    for (const skillId of paladinSkillIds) {
      const skill = SKILLS[skillId];
      expect(skill, `Unknown skill ${skillId}`).toBeDefined();
      const svgId = resolveSkillGameIconSvg(skillId, skill.school, skill.delivery);
      expect(SVG_ID_SET.has(svgId), `Unverified SVG id ${svgId} for ${skillId}`).toBe(true);
      expect(seen.has(svgId), `Duplicate SVG icon ${svgId} on Paladin bar for ${skillId}`).toBe(false);
      seen.add(svgId);
    }
  });

  it('resolves all 12 equipment slots to 12 distinct verified Game-Icons SVGs', () => {
    expect(ALL_EQUIP_SLOTS.length).toBe(12);
    const seen = new Set<string>();

    for (const slot of ALL_EQUIP_SLOTS) {
      const fakeItem: GeneratedItem = {
        id: `item_${slot}`,
        name: `Test ${slot}`,
        slot: slot as EquipSlot,
        rarity: 'EPIC',
        itemLevel: 25,
        stats: { stamina: 10 },
        goldValue: 100,
        dustValue: 5,
      };
      const svgId = resolveItemGameIconSvg(fakeItem);
      expect(SVG_ID_SET.has(svgId), `Invalid SVG ${svgId} for slot ${slot}`).toBe(true);
      expect(seen.has(svgId), `Duplicate SVG ${svgId} for slot ${slot}`).toBe(false);
      seen.add(svgId);
    }
    expect(seen.size).toBe(12);
  });

  it('resolves all mounts, pets, runes, utilities, and enemy archetypes to verified real assets', () => {
    for (const mountId of Object.keys(MOUNT_CATALOG)) {
      const mountSpec = resolveMountGlbId(mountId);
      expect(REAL_GLB_URLS[mountSpec.glbId], `Invalid mount GLB for ${mountId}`).toBeDefined();
    }

    for (const petId of Object.keys(PET_CATALOG)) {
      const petSpec = resolvePetGlbId(petId);
      expect(REAL_GLB_URLS[petSpec.glbId], `Invalid pet GLB for ${petId}`).toBeDefined();
    }

    for (const rune of SKILL_RUNES) {
      const svgId = resolveRuneGameIconSvg(rune.id);
      expect(SVG_ID_SET.has(svgId), `Invalid rune SVG ${svgId} for ${rune.id}`).toBe(true);
    }

    const utilKinds = [
      'DASH',
      'AEGIS',
      'HEROISM',
      'BANNER',
      'FORGE',
      'WAR_RIG',
      'WAR_RIG_CANNON',
      'WAR_RIG_RAM',
      'WAR_RIG_VENT',
      'WAR_RIG_GARAGE',
      'MOUNT',
      'CAVALRY_CHARGE',
      'PET_SOUL',
    ] as const;
    for (const kind of utilKinds) {
      const svgId = resolveUtilityGameIconSvg(kind);
      expect(SVG_ID_SET.has(svgId), `Invalid utility SVG ${svgId} for ${kind}`).toBe(true);
    }

    const enemySamples: Array<{ name: string; isBoss?: boolean; expectedGlb: string }> = [
      { name: 'Risen Skeleton Warrior', expectedGlb: 'enemy_skeleton_warrior' },
      { name: 'Crypt Skeleton Mage', expectedGlb: 'enemy_skeleton_mage' },
      { name: 'Blackrock Orc Raider', expectedGlb: 'enemy_orc_raider' },
      { name: 'Dire Timber Wolf', expectedGlb: 'pet_wolf' },
      { name: 'Ironhide Cave Bear', expectedGlb: 'enemy_bear' },
      { name: 'Broodmother Spider', expectedGlb: 'enemy_spider' },
      { name: 'Cinderwing Brood Dragon', isBoss: true, expectedGlb: 'boss_dragon' },
    ];
    for (const sample of enemySamples) {
      const spec = resolveEnemyGlbSpec({ name: sample.name, isBoss: sample.isBoss });
      expect(REAL_GLB_URLS[spec.glbId]).toBeDefined();
      expect(spec.glbId).toBe(sample.expectedGlb);
    }
  });
});
