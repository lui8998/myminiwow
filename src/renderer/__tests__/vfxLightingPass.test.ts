import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { DamageSchool, RealmTheme } from '../../sim/types';
import { CinematicVFXDirector } from '../CinematicVFXDirector';
import { CathedralGodRays, VolumetricFogLayer } from '../RichWorldStage';
import {
  BIOME_ATMOSPHERE_PROFILES,
  BLOOM_AND_CONTRAST_CONFIG,
  computeDecalCoolingFactor,
  computeStage1CastLighting,
  computeStage2FlightLighting,
  computeStage3ImpactLighting,
  SCHOOL_VFX_PALETTES,
} from '../vfxLightingConfig';

const ALL_SCHOOLS: DamageSchool[] = ['PHYSICAL', 'FIRE', 'FROST', 'ARCANE', 'HOLY', 'SHADOW', 'NATURE'];
const ALL_THEMES: RealmTheme[] = [
  'SUNSPIRE',
  'WESTFALL',
  'STRANGLETHORN',
  'FROSTPEAK',
  'ASHEN',
  'DRAGONSPINE',
  'IRONDEEP',
  'ZIGGURAT',
  'FROSTCROWN',
  'MOLTEN',
];

describe('Refined 3-Stage Spell VFX Lighting Pass, Anti-Glare Bloom & Volumetric Fog', () => {
  it('1. Enforces glare-safe Selective Bloom thresholds, filmic knee & capped school emissive intensities', () => {
    expect(BLOOM_AND_CONTRAST_CONFIG.bloomStrength).toBeGreaterThan(0.1);
    expect(BLOOM_AND_CONTRAST_CONFIG.bloomStrength).toBeLessThanOrEqual(0.28);
    expect(BLOOM_AND_CONTRAST_CONFIG.bloomThreshold).toBeGreaterThanOrEqual(1.0);
    expect(BLOOM_AND_CONTRAST_CONFIG.highlightKnee).toBeGreaterThanOrEqual(0.8);
    expect(BLOOM_AND_CONTRAST_CONFIG.highlightKnee).toBeLessThanOrEqual(1.0);
    expect(BLOOM_AND_CONTRAST_CONFIG.contrastBoost).toBeGreaterThan(1.0);
    expect(BLOOM_AND_CONTRAST_CONFIG.maxPooledSpellLights).toBeLessThanOrEqual(6);

    for (const school of ALL_SCHOOLS) {
      const pal = SCHOOL_VFX_PALETTES[school];
      expect(pal.emissiveIntensity).toBeGreaterThanOrEqual(1.1);
      expect(pal.emissiveIntensity).toBeLessThanOrEqual(1.42);
      // Dark contrast backing must be darker than the core hex
      const coreCol = new THREE.Color(pal.coreHex);
      const darkCol = new THREE.Color(pal.darkContrastHex);
      expect(coreCol.r + coreCol.g + coreCol.b).toBeGreaterThan((darkCol.r + darkCol.g + darkCol.b) * 2.5);
    }
  });

  it('2. Computes smooth 3-stage spell lighting curves (Stage 1 ramp, Stage 2 arc, Stage 3 flash & decal cooling)', () => {
    // Stage 1: ramps intensity & focus as cast progress approaches 1.0
    const s1Start = computeStage1CastLighting(0.1, false);
    const s1Peak = computeStage1CastLighting(0.95, false);
    const s1Boss = computeStage1CastLighting(0.95, true);
    expect(s1Peak.lightIntensity).toBeGreaterThan(s1Start.lightIntensity);
    expect(s1Peak.contrastOpacity).toBeGreaterThan(s1Start.contrastOpacity);
    expect(s1Boss.lightIntensity).toBeGreaterThan(s1Peak.lightIntensity);

    // Stage 2: arcs upward mid-flight and modulates light intensity near ground without glare spikes
    const s2Launch = computeStage2FlightLighting(0.0, 2.0, 1.2);
    const s2Apex = computeStage2FlightLighting(0.5, 2.0, 1.2);
    const s2Impact = computeStage2FlightLighting(1.0, 2.0, 1.2);
    expect(s2Apex.heightOffset).toBeCloseTo(2.0, 3);
    expect(s2Launch.lightIntensity).toBeGreaterThan(s2Apex.lightIntensity);
    expect(s2Impact.lightIntensity).toBeCloseTo(s2Launch.lightIntensity, 3);
    expect(s2Launch.lightIntensity).toBeLessThanOrEqual(2.1);

    // Stage 3: sharp impact flash decays smoothly to 0 while shockwave expands and fades
    const s3Hit = computeStage3ImpactLighting(0.0, 0.4, 2.4, 1.1);
    const s3Mid = computeStage3ImpactLighting(0.15, 0.4, 2.4, 1.1);
    const s3End = computeStage3ImpactLighting(0.4, 0.4, 2.4, 1.1);
    expect(s3Hit.flashIntensity).toBeGreaterThan(1.5);
    expect(s3Mid.flashIntensity).toBeLessThan(s3Hit.flashIntensity);
    expect(s3End.flashIntensity).toBe(0);
    expect(s3End.shockwaveScale).toBeGreaterThan(s3Hit.shockwaveScale);
    expect(s3End.shockwaveOpacity).toBe(0);

    // Persistent ground decal cools down incandescent fissures before fading opacity
    const coolFresh = computeDecalCoolingFactor(0.1, 18.0);
    const coolMid = computeDecalCoolingFactor(6.0, 18.0);
    const coolEnd = computeDecalCoolingFactor(17.0, 18.0);
    expect(coolFresh.glowHeat).toBeGreaterThan(0.9);
    expect(coolMid.glowHeat).toBe(0);
    expect(coolMid.opacity).toBeCloseTo(0.9, 2);
    expect(coolEnd.opacity).toBeLessThan(0.3);
  });

  it('3. Runs full 3-stage CinematicVFXDirector lifecycle (Stage 1 Cast -> Stage 2 Lit Bolt -> Stage 3 Impact & Decal) within light budget', () => {
    const scene = new THREE.Scene();
    const director = new CinematicVFXDirector(scene);

    // Stage 1: Sync 3 simultaneous casters (Arcanist, Cleric, Boss)
    director.syncCastAuras(
      [
        { x: -3, z: 1, school: 'FROST', progress: 0.75, isBoss: false },
        { x: -4, z: -1, school: 'HOLY', progress: 0.4, isBoss: false },
        { x: 4, z: 0, school: 'SHADOW', progress: 0.9, isBoss: true },
      ],
      1.2,
    );
    expect(director.getActiveCounts().castAuras).toBe(3);
    expect(director.getLightPoolStats().active).toBe(2); // capped at 2 cast lights

    // Stage 2: Launch 3 sculpted lit spell projectiles across different elemental schools
    director.launchLitSpellProjectile({ x: -3, y: 1.4, z: 1 }, { x: 4, z: 0 }, 'FIRE', { duration: 0.25 });
    director.launchLitSpellProjectile({ x: -3, y: 1.4, z: -1 }, { x: 4, z: 1 }, 'FROST', { duration: 0.25 });
    director.launchLitSpellProjectile({ x: -2, y: 1.4, z: 2 }, { x: 3, z: -1 }, 'ARCANE', { duration: 0.25 });
    expect(director.getActiveCounts().projectiles).toBe(3);
    expect(director.getLightPoolStats().active).toBeLessThanOrEqual(BLOOM_AND_CONTRAST_CONFIG.maxPooledSpellLights);

    // Step mid-flight
    director.update(0.12);
    expect(director.getActiveCounts().projectiles).toBe(3);

    // Step past impact -> transitions to Stage 3 shockwaves, impact flash lights & persistent cooling decals!
    director.update(0.18);
    expect(director.getActiveCounts().projectiles).toBe(0);
    expect(director.getActiveCounts().shockwaves).toBe(3);
    expect(director.getActiveCounts().decals).toBe(3);

    // Step past shockwave end -> impact flash lights released cleanly, decals remain cooling on terrain
    director.update(0.5);
    expect(director.getActiveCounts().shockwaves).toBe(0);
    expect(director.getActiveCounts().decals).toBe(3);

    director.dispose();
    expect(director.getLightPoolStats().total).toBe(0);
  });

  it('4. Builds and updates VolumetricFogLayer & glare-free CathedralGodRays across all 10 biomes cleanly', () => {
    const fogLayer = new VolumetricFogLayer();
    const godRays = new CathedralGodRays();

    expect(fogLayer.group.children.length).toBe(2);
    expect(godRays.group.children.length).toBe(3);

    for (const theme of ALL_THEMES) {
      const profile = BIOME_ATMOSPHERE_PROFILES[theme];
      expect(profile.mistOpacity).toBeGreaterThan(0.15);
      expect(profile.mistOpacity).toBeLessThanOrEqual(0.35);
      expect(profile.godRayOpacity).toBeGreaterThan(0.08);
      expect(profile.godRayOpacity).toBeLessThanOrEqual(0.16);

      fogLayer.applyTheme(theme);
      fogLayer.update(3.5);
      godRays.applyTheme(theme);
      godRays.update(3.5);
    }

    fogLayer.dispose();
    godRays.dispose();
  });
});
