/**
 * Calibrated 3-Stage Spell VFX Lighting Pass, Anti-Glare Selective Bloom,
 * and Biome Volumetric Fog Profiles.
 *
 * Pure deterministic configuration & lighting math (zero WebGL DOM dependencies)
 * so every lighting curve, glare ceiling, and biome mist profile can be unit-tested.
 */

import type { DamageSchool, RealmTheme } from '../sim/types';

export type ImpactDecalStyle = 'SCORCH' | 'FROST_RIME' | 'ARCANE_SIGIL' | 'CONSECRATE';

export interface SchoolVfxPalette {
  /** Crisp inner chromatic core (saturated, never blinding flat white) */
  coreHex: number;
  /** Rich mid-band Fresnel aura */
  rimHex: number;
  /** Dark obsidian/indigo/bronze under-halo for high figure-ground contrast */
  darkContrastHex: number;
  /** Dynamic PointLight color illuminating terrain & armor */
  lightHex: number;
  /** Calibrated HDR emissive intensity (capped <= 1.42 to eliminate harsh bloom glare) */
  emissiveIntensity: number;
  /** Persistent Stage 3 ground decal style */
  decalStyle: ImpactDecalStyle;
}

export const SCHOOL_VFX_PALETTES: Record<DamageSchool, SchoolVfxPalette> = {
  PHYSICAL: {
    coreHex: 0xf7cf74,
    rimHex: 0xd97706,
    darkContrastHex: 0x261a10,
    lightHex: 0xffb84d,
    emissiveIntensity: 1.16,
    decalStyle: 'SCORCH',
  },
  FIRE: {
    coreHex: 0xff9f45,
    rimHex: 0xe63917,
    darkContrastHex: 0x240c08,
    lightHex: 0xff621f,
    emissiveIntensity: 1.32,
    decalStyle: 'SCORCH',
  },
  FROST: {
    coreHex: 0x7ce3ff,
    rimHex: 0x0ea5e9,
    darkContrastHex: 0x0b1f3a,
    lightHex: 0x38bdf8,
    emissiveIntensity: 1.24,
    decalStyle: 'FROST_RIME',
  },
  ARCANE: {
    coreHex: 0xd8a6ff,
    rimHex: 0x9333ea,
    darkContrastHex: 0x1b0d33,
    lightHex: 0xb76eff,
    emissiveIntensity: 1.3,
    decalStyle: 'ARCANE_SIGIL',
  },
  HOLY: {
    coreHex: 0xffdf7a,
    rimHex: 0xd99b1e,
    darkContrastHex: 0x2b1d08,
    lightHex: 0xffc94a,
    emissiveIntensity: 1.2,
    decalStyle: 'CONSECRATE',
  },
  SHADOW: {
    coreHex: 0xc084fc,
    rimHex: 0x6b21a8,
    darkContrastHex: 0x120621,
    lightHex: 0x8b3dff,
    emissiveIntensity: 1.28,
    decalStyle: 'ARCANE_SIGIL',
  },
  NATURE: {
    coreHex: 0x6ef09c,
    rimHex: 0x16a34a,
    darkContrastHex: 0x0a2414,
    lightHex: 0x34d378,
    emissiveIntensity: 1.22,
    decalStyle: 'CONSECRATE',
  },
};

export interface BloomAndContrastConfig {
  /** UnrealBloomPass strength — restrained to prevent white-out glare */
  bloomStrength: number;
  /** Tight, silky bloom halo spread */
  bloomRadius: number;
  /** Strict HDR luminance threshold so normal sunlit terrain never blooms */
  bloomThreshold: number;
  /** Filmic toneMappingExposure calibrated for crisp spell contrast */
  toneMappingExposure: number;
  /** Soft-knee highlight compression knee in final filmic pass */
  highlightKnee: number;
  /** Subtle contrast S-curve lift (1.0 = neutral, >1.0 = punchier magical contrast) */
  contrastBoost: number;
  /** Gentle color saturation lift so elemental spells feel vibrant, not bleached */
  saturationBoost: number;
  /** Subtle peripheral vignette darkening to focus attention on combat center */
  vignetteStrength: number;
  /** Maximum simultaneous pooled PointLights for spell VFX (GPU budget <= 6) */
  maxPooledSpellLights: number;
}

export const BLOOM_AND_CONTRAST_CONFIG: BloomAndContrastConfig = {
  bloomStrength: 0.22,
  bloomRadius: 0.28,
  bloomThreshold: 1.08,
  toneMappingExposure: 0.86,
  highlightKnee: 0.92,
  contrastBoost: 1.07,
  saturationBoost: 1.08,
  vignetteStrength: 0.24,
  maxPooledSpellLights: 6,
};

export interface BiomeAtmosphereProfile {
  /** Horizon & distance exponential fog color */
  fogHex: number;
  /** Exponential fog density (distance depth without washing out near heroes) */
  fogDensity: number;
  /** Ground-hugging valley volumetric mist primary tint */
  mistColorHex: number;
  /** Secondary deeper mist shadow tint for cloud-layer depth */
  mistShadowHex: number;
  /** Peak mist layer opacity in outer valley (0 in combat clearing) */
  mistOpacity: number;
  /** Volumetric mist drift speed multiplier */
  mistDriftSpeed: number;
  /** Cathedral volumetric light shaft color */
  godRayHex: number;
  /** Cathedral shaft base opacity (calibrated glare-free with Fresnel falloff) */
  godRayOpacity: number;
  /** Directional rim backlight color for crisp silhouette separation */
  rimLightHex: number;
  /** Directional rim backlight intensity */
  rimLightIntensity: number;
}

export const BIOME_ATMOSPHERE_PROFILES: Record<RealmTheme, BiomeAtmosphereProfile> = {
  SUNSPIRE: {
    fogHex: 0x29445f,
    fogDensity: 0.0052,
    mistColorHex: 0x8fb5c9,
    mistShadowHex: 0x344f5c,
    mistOpacity: 0.19,
    mistDriftSpeed: 1.0,
    godRayHex: 0xffdf99,
    godRayOpacity: 0.115,
    rimLightHex: 0x7cb0ff,
    rimLightIntensity: 0.34,
  },
  WESTFALL: {
    fogHex: 0x452d1d,
    fogDensity: 0.0058,
    mistColorHex: 0xd49456,
    mistShadowHex: 0x4a2c17,
    mistOpacity: 0.22,
    mistDriftSpeed: 1.15,
    godRayHex: 0xffc873,
    godRayOpacity: 0.125,
    rimLightHex: 0xffb36b,
    rimLightIntensity: 0.32,
  },
  STRANGLETHORN: {
    fogHex: 0x133028,
    fogDensity: 0.0064,
    mistColorHex: 0x4fa684,
    mistShadowHex: 0x0f2b23,
    mistOpacity: 0.28,
    mistDriftSpeed: 0.85,
    godRayHex: 0xcff2a8,
    godRayOpacity: 0.12,
    rimLightHex: 0x5eead4,
    rimLightIntensity: 0.34,
  },
  FROSTPEAK: {
    fogHex: 0x1f3659,
    fogDensity: 0.0058,
    mistColorHex: 0x9ac8eb,
    mistShadowHex: 0x1d3457,
    mistOpacity: 0.26,
    mistDriftSpeed: 1.25,
    godRayHex: 0xcceeff,
    godRayOpacity: 0.105,
    rimLightHex: 0x7dd3fc,
    rimLightIntensity: 0.36,
  },
  ASHEN: {
    fogHex: 0x26120f,
    fogDensity: 0.0068,
    mistColorHex: 0xa34329,
    mistShadowHex: 0x240f0c,
    mistOpacity: 0.27,
    mistDriftSpeed: 1.1,
    godRayHex: 0xff8a47,
    godRayOpacity: 0.11,
    rimLightHex: 0xfb923c,
    rimLightIntensity: 0.36,
  },
  DRAGONSPINE: {
    fogHex: 0x1b1336,
    fogDensity: 0.0066,
    mistColorHex: 0x7c59b8,
    mistShadowHex: 0x170f30,
    mistOpacity: 0.29,
    mistDriftSpeed: 0.95,
    godRayHex: 0xd4b2ff,
    godRayOpacity: 0.115,
    rimLightHex: 0xc084fc,
    rimLightIntensity: 0.38,
  },
  IRONDEEP: {
    fogHex: 0x111626,
    fogDensity: 0.0074,
    mistColorHex: 0x4a608a,
    mistShadowHex: 0x0e1324,
    mistOpacity: 0.3,
    mistDriftSpeed: 0.78,
    godRayHex: 0xffc078,
    godRayOpacity: 0.125,
    rimLightHex: 0x60a5fa,
    rimLightIntensity: 0.38,
  },
  ZIGGURAT: {
    fogHex: 0x0c211b,
    fogDensity: 0.0072,
    mistColorHex: 0x3b8c6b,
    mistShadowHex: 0x091c17,
    mistOpacity: 0.3,
    mistDriftSpeed: 0.8,
    godRayHex: 0xa7f382,
    godRayOpacity: 0.12,
    rimLightHex: 0x34d399,
    rimLightIntensity: 0.36,
  },
  FROSTCROWN: {
    fogHex: 0x0e1c38,
    fogDensity: 0.0072,
    mistColorHex: 0x5288bd,
    mistShadowHex: 0x0b1730,
    mistOpacity: 0.3,
    mistDriftSpeed: 1.05,
    godRayHex: 0x99dcff,
    godRayOpacity: 0.12,
    rimLightHex: 0x38bdf8,
    rimLightIntensity: 0.4,
  },
  MOLTEN: {
    fogHex: 0x240b07,
    fogDensity: 0.0075,
    mistColorHex: 0xb83a14,
    mistShadowHex: 0x1f0906,
    mistOpacity: 0.28,
    mistDriftSpeed: 1.2,
    godRayHex: 0xff7b29,
    godRayOpacity: 0.115,
    rimLightHex: 0xf97316,
    rimLightIntensity: 0.4,
  },
};

export interface Stage1CastLighting {
  ringScale: number;
  lightIntensity: number;
  lightDistance: number;
  spiralSpeed: number;
  contrastOpacity: number;
  chargeGlow: number;
}

/**
 * Stage 1 (Cast Charge-Up): smoothly ramps runic circle focus, dark under-halo contrast,
 * and caster ground PointLight as spell cast progress approaches release (0 -> 1).
 */
export function computeStage1CastLighting(progress: number, isBoss: boolean): Stage1CastLighting {
  const p = Math.max(0, Math.min(1, progress));
  const easeIn = p * p;
  const bossMul = isBoss ? 1.38 : 1.0;
  return {
    ringScale: (isBoss ? 1.55 : 0.96) * (0.86 + p * 0.22),
    lightIntensity: (0.48 + easeIn * 0.92) * bossMul,
    lightDistance: (3.8 + p * 1.4) * (isBoss ? 1.25 : 1.0),
    spiralSpeed: 1.6 + p * 2.8,
    contrastOpacity: 0.38 + p * 0.28,
    chargeGlow: 0.55 + easeIn * 0.45,
  };
}

export interface Stage2FlightLighting {
  heightOffset: number;
  lightIntensity: number;
  lightDistance: number;
  coreScale: number;
}

/**
 * Stage 2 (Ballistic Flight): modulates the traveling PointLight intensity so it paints
 * stronger colored illumination onto the terrain near launch & impact without overexposing mid-air.
 */
export function computeStage2FlightLighting(
  t: number,
  arcHeight: number,
  scale = 1.0,
): Stage2FlightLighting {
  const clampedT = Math.max(0, Math.min(1, t));
  const heightOffset = Math.sin(clampedT * Math.PI) * arcHeight;
  // Slightly brighter near ground (launch & impact plunge) for dramatic grass/cobble lighting
  const groundProximity = 1.0 - Math.sin(clampedT * Math.PI) * 0.24;
  const clampedScale = Math.max(0.7, Math.min(1.85, scale));
  return {
    heightOffset,
    lightIntensity: Math.min(2.1, (1.15 + (clampedScale - 1.0) * 0.45) * groundProximity),
    lightDistance: 5.4 + (clampedScale - 1.0) * 1.6,
    coreScale: clampedScale * (0.94 + Math.sin(clampedT * Math.PI) * 0.14),
  };
}

export interface Stage3ImpactLighting {
  flashIntensity: number;
  lightDistance: number;
  shockwaveScale: number;
  shockwaveOpacity: number;
}

/**
 * Stage 3 (Impact Detonation): sharp punchy impact flash decaying quadratically over ~0.22s
 * paired with crisp shockwave expansion and glare-free opacity roll-off.
 */
export function computeStage3ImpactLighting(
  age: number,
  maxAge: number,
  radius: number,
  power = 1.0,
): Stage3ImpactLighting {
  const t = Math.max(0, Math.min(1, age / Math.max(0.001, maxAge)));
  const eased = 1 - (1 - t) * (1 - t);
  const flashDuration = Math.min(0.24, maxAge * 0.65);
  const flashT = Math.max(0, Math.min(1, age / Math.max(0.001, flashDuration)));
  const flashDecay = Math.pow(1 - flashT, 2.2);
  const clampedPower = Math.max(0.75, Math.min(1.6, power));
  const maxScale = Math.min(2.6, Math.max(1.25, radius * 0.9));
  return {
    flashIntensity: 1.85 * clampedPower * flashDecay,
    lightDistance: 6.2 + Math.min(2.8, radius * 0.45),
    shockwaveScale: 0.3 + eased * maxScale,
    shockwaveOpacity: 0.72 * Math.pow(1 - t, 1.35),
  };
}

export interface DecalCoolingState {
  /** 1.0 = incandescent freshly-blasted fissures, 0.0 = cooled dark soot/frost/etching */
  glowHeat: number;
  /** Final decal alpha */
  opacity: number;
}

/**
 * Stage 3 Persistent Ground Decal Cooling: hot impact glow cools over the first 4.5s
 * into dark scorched soot/crystalline rime, then gently dissolves in the final 4s.
 */
export function computeDecalCoolingFactor(age: number, maxAge: number): DecalCoolingState {
  const safeAge = Math.max(0, age);
  const safeMax = Math.max(4.5, maxAge);
  const glowHeat = Math.max(0, Math.pow(1 - Math.min(1, safeAge / 4.5), 1.6));
  const fadeStart = safeMax - 4.0;
  const opacity =
    safeAge <= fadeStart
      ? 0.9
      : Math.max(0, 0.9 * ((safeMax - safeAge) / 4.0));
  return { glowHeat, opacity };
}
