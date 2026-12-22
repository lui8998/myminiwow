import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  HERO_RIG_MANIFEST,
  ICON_MANIFEST,
  MOUNT_MANIFEST,
  WEAPON_MANIFEST,
} from '../../assets/assetManifest';
import {
  buildCompositorCacheKey,
  computeCooldownSweepAngles,
  createSeededRng,
  fnv1aHash,
} from '../IconCompositor';
import {
  createLootPillarMaterial,
  createStylizedWaterMaterial,
  createTerrainSplatMaterial,
  LOOT_PILLAR_FRAGMENT_GLSL,
  STYLIZED_WATER_FRAGMENT_GLSL,
  TERRAIN_SPLAT_FRAGMENT_GLSL,
} from '../PainterlyShaders';
import {
  clampPan,
  computeBulletTimePitchFactor,
  generateCaveImpulseSamples,
} from '../SpatialAudioSynth';
import { SOD_ENGRAVINGS } from '../../sim/content/engravings';
import { matchRuneword, RUNE_STONES, RUNEWORDS } from '../../sim/content/runewords';
import { LEGENDARY_WEAPON_CHAINS } from '../../sim/content/legendaryQuests';

const ROOT = path.resolve(process.cwd());

describe('Phase 1 — Industrial Asset Pipeline, Compositor, Shaders, Audio & Content Addendum', () => {
  it('1. Asset catalog and all 12 glTF 2.0 binary .glb rigs + 54 .svg glyphs exist and pass header validation', () => {
    const catalogPath = path.join(ROOT, 'public/assets/asset-catalog.json');
    expect(fs.existsSync(catalogPath)).toBe(true);
    const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
    expect(catalog.models.length).toBeGreaterThanOrEqual(12);
    expect(catalog.icons.length).toBeGreaterThanOrEqual(54);

    // Every .glb must start with little-endian 'glTF' magic (0x46546C67) and version 2
    for (const model of catalog.models) {
      const filePath = path.join(ROOT, 'public', model.url);
      expect(fs.existsSync(filePath)).toBe(true);
      const buf = fs.readFileSync(filePath);
      expect(buf.readUInt32LE(0)).toBe(0x46546c67);
      expect(buf.readUInt32LE(4)).toBe(2);
      expect(buf.byteLength).toBeGreaterThan(256);
    }

    // Every .svg must contain valid <svg markup
    for (const icon of catalog.icons) {
      const filePath = path.join(ROOT, 'public', icon.url);
      expect(fs.existsSync(filePath)).toBe(true);
      const svg = fs.readFileSync(filePath, 'utf8');
      expect(svg).toContain('<svg');
      expect(svg).toContain('</svg>');
    }
  });

  it('2. Asset manifest defines 6 classes, 8 weapons (incl. both Legendaries), 3 mounts, and 54 icons', () => {
    expect(Object.keys(HERO_RIG_MANIFEST)).toHaveLength(6);
    expect(Object.keys(WEAPON_MANIFEST)).toHaveLength(8);
    expect(WEAPON_MANIFEST.LEGENDARY_THUNDERBLADE.rarity).toBe('LEGENDARY');
    expect(WEAPON_MANIFEST.LEGENDARY_SULFURON_HAMMER.rarity).toBe('LEGENDARY');
    expect(Object.keys(MOUNT_MANIFEST)).toHaveLength(3);
    expect(ICON_MANIFEST).toHaveLength(54);
    for (const ic of ICON_MANIFEST) {
      expect(ic.fallbackPath.length).toBeGreaterThan(10);
      expect(ic.svgUrl.startsWith('/assets/icons/svg/')).toBe(true);
    }
  });

  it('3. IconCompositor pure seeding, cache-key, and cooldown sweep math are deterministic', () => {
    expect(fnv1aHash('gear_thunderblade')).toBe(fnv1aHash('gear_thunderblade'));
    expect(fnv1aHash('gear_thunderblade')).not.toBe(fnv1aHash('skill_pyroblast'));

    const r1 = createSeededRng(42);
    const r2 = createSeededRng(42);
    expect([r1(), r1(), r1()]).toEqual([r2(), r2(), r2()]);

    const k1 = buildCompositorCacheKey({ iconId: 'gear_thunderblade', cooldownProgress: 0.5, isProcced: true });
    const k2 = buildCompositorCacheKey({ iconId: 'gear_thunderblade', cooldownProgress: 0.5, isProcced: true });
    expect(k1).toBe(k2);

    const idleSweep = computeCooldownSweepAngles(0);
    expect(idleSweep.active).toBe(false);
    const halfSweep = computeCooldownSweepAngles(0.5);
    expect(halfSweep.active).toBe(true);
    expect(halfSweep.endAngle - halfSweep.startAngle).toBeCloseTo(Math.PI, 4);
  });

  it('4. Custom GLSL Painterly Terrain, Water, and Loot Pillar shaders construct valid Three.js ShaderMaterials', () => {
    const terrain = createTerrainSplatMaterial();
    expect(terrain.uniforms.uLayerWeights).toBeDefined();
    expect(TERRAIN_SPLAT_FRAGMENT_GLSL).toContain('sampleVolcanic');

    const water = createStylizedWaterMaterial();
    expect(water.transparent).toBe(true);
    expect(STYLIZED_WATER_FRAGMENT_GLSL).toContain('causticPattern');

    const pillar = createLootPillarMaterial('LEGENDARY');
    expect(pillar.transparent).toBe(true);
    expect(LOOT_PILLAR_FRAGMENT_GLSL).toContain('centerCore');

    terrain.dispose();
    water.dispose();
    pillar.dispose();
  });

  it('5. SpatialAudioSynth DSP helpers produce bounded stereo pan, bullet-time pitch, and cave reverb IR', () => {
    expect(clampPan(-2.5)).toBe(-1);
    expect(clampPan(2.5)).toBe(1);
    expect(clampPan(Number.NaN)).toBe(0);

    expect(computeBulletTimePitchFactor(1.0)).toBe(1);
    expect(computeBulletTimePitchFactor(0.15)).toBeLessThan(0.7);

    const ir = generateCaveImpulseSamples(44100, 1.0, 2.5);
    expect(ir.left.length).toBe(44100);
    expect(ir.right.length).toBe(44100);
    // Early stone wall reflection tap around 28ms should have clear energy
    const tapIdx = Math.floor(0.028 * 44100);
    expect(Math.abs(ir.left[tapIdx]!)).toBeGreaterThan(0.1);
  });

  it('6. SPEC_CONTENT_ADDENDUM data tables enforce 18 SoD Engravings, 12 Runewords, and 2 Legendary Chains', () => {
    expect(SOD_ENGRAVINGS).toHaveLength(18);
    expect(SOD_ENGRAVINGS.filter((e) => e.roleOverride).length).toBeGreaterThanOrEqual(6);

    expect(RUNE_STONES).toHaveLength(12);
    expect(RUNEWORDS).toHaveLength(12);
    // Diablo II rule: Superior 4-socket Staff with VEX+HEL+JAH+LO -> Infinity of the Storm
    const inf = matchRuneword('SUPERIOR', 'STAFF', 4, ['VEX', 'HEL', 'JAH', 'LO']);
    expect(inf?.id).toBe('RW_INFINITY_CONVICTION');
    // Epic base MUST NOT trigger runeword!
    expect(matchRuneword('EPIC', 'STAFF', 4, ['VEX', 'HEL', 'JAH', 'LO'])).toBeNull();
    // Wrong order MUST NOT trigger runeword!
    expect(matchRuneword('COMMON', 'STAFF', 4, ['LO', 'JAH', 'HEL', 'VEX'])).toBeNull();

    expect(LEGENDARY_WEAPON_CHAINS).toHaveLength(2);
    expect(LEGENDARY_WEAPON_CHAINS[0]!.steps).toHaveLength(3);
    expect(LEGENDARY_WEAPON_CHAINS[1]!.steps).toHaveLength(3);
  });
});
