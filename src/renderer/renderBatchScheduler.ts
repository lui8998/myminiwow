import type { GraphicsQualityPreset } from './qualityConfig';

export type CrowdTier = 'NORMAL' | 'HIGH_CROWD' | 'EXTREME_SWARM';

export interface CrowdRenderBudget {
  tier: CrowdTier;
  maxDamageVfxPerFrame: number;
  maxNonCritProjectilesPerFrame: number;
  maxImpactBurstsPerFrame: number;
  particleScaleFactor: number;
  maxDynamicEnemyShadows: number;
  cinematicMaxProjectiles: number;
  cinematicMaxShockwaves: number;
  cinematicMaxLights: number;
  enableSecondaryLightning: boolean;
  ambientMoteUpdateStride: number;
}

export interface FrameVfxAllowance {
  damageVfxEmitted: number;
  nonCritProjectilesEmitted: number;
  impactBurstsEmitted: number;
}

export type VfxEventPriority =
  | 'CRITICAL'
  | 'NORMAL_DAMAGE'
  | 'NON_CRIT_PROJECTILE'
  | 'IMPACT_BURST';

/**
 * Exponential moving average frame time tracker clamped against background tab pauses.
 */
export function updateEmaFrameMs(prevEmaMs: number, rawFrameMs: number, alpha = 0.12): number {
  const safePrev = Number.isFinite(prevEmaMs) && prevEmaMs > 0 ? prevEmaMs : 16.67;
  const clampedRaw = Math.min(80, Math.max(4, Number.isFinite(rawFrameMs) ? rawFrameMs : 16.67));
  return safePrev * (1 - alpha) + clampedRaw * alpha;
}

/**
 * Computes an adaptive high-crowd rendering budget from live enemy/actor counts,
 * smoothed frame time, and the user's selected graphics quality preset.
 */
export function computeCrowdAdaptiveBudget(
  activeEnemyCount: number,
  totalActorCount: number,
  emaFrameMs: number,
  qualityPreset: GraphicsQualityPreset,
): CrowdRenderBudget {
  const isPerformance = qualityPreset === 'SMOOTH';
  const highFramePressure = emaFrameMs >= 26;
  const severeFramePressure = emaFrameMs >= 36;

  let tier: CrowdTier = 'NORMAL';
  if (
    activeEnemyCount >= 14 ||
    totalActorCount >= 26 ||
    severeFramePressure ||
    (isPerformance && (activeEnemyCount >= 10 || highFramePressure))
  ) {
    tier = 'EXTREME_SWARM';
  } else if (
    activeEnemyCount >= 8 ||
    totalActorCount >= 18 ||
    highFramePressure ||
    (isPerformance && activeEnemyCount >= 6)
  ) {
    tier = 'HIGH_CROWD';
  }

  if (tier === 'EXTREME_SWARM') {
    return {
      tier,
      maxDamageVfxPerFrame: isPerformance ? 5 : 7,
      maxNonCritProjectilesPerFrame: isPerformance ? 2 : 3,
      maxImpactBurstsPerFrame: isPerformance ? 4 : 6,
      particleScaleFactor: isPerformance ? 0.38 : 0.48,
      maxDynamicEnemyShadows: isPerformance ? 0 : 3,
      cinematicMaxProjectiles: isPerformance ? 3 : 4,
      cinematicMaxShockwaves: isPerformance ? 2 : 3,
      cinematicMaxLights: isPerformance ? 2 : 3,
      enableSecondaryLightning: false,
      ambientMoteUpdateStride: 3,
    };
  }

  if (tier === 'HIGH_CROWD') {
    return {
      tier,
      maxDamageVfxPerFrame: isPerformance ? 8 : 11,
      maxNonCritProjectilesPerFrame: isPerformance ? 4 : 6,
      maxImpactBurstsPerFrame: isPerformance ? 6 : 9,
      particleScaleFactor: isPerformance ? 0.58 : 0.72,
      maxDynamicEnemyShadows: isPerformance ? 0 : 6,
      cinematicMaxProjectiles: isPerformance ? 4 : 6,
      cinematicMaxShockwaves: isPerformance ? 3 : 5,
      cinematicMaxLights: isPerformance ? 2 : 4,
      enableSecondaryLightning: !isPerformance,
      ambientMoteUpdateStride: 2,
    };
  }

  return {
    tier: 'NORMAL',
    maxDamageVfxPerFrame: isPerformance ? 12 : 18,
    maxNonCritProjectilesPerFrame: isPerformance ? 6 : 10,
    maxImpactBurstsPerFrame: isPerformance ? 10 : 16,
    particleScaleFactor: isPerformance ? 0.75 : 1.0,
    maxDynamicEnemyShadows: isPerformance ? 0 : 12,
    cinematicMaxProjectiles: isPerformance ? 6 : 10,
    cinematicMaxShockwaves: isPerformance ? 4 : 8,
    cinematicMaxLights: isPerformance ? 3 : 6,
    enableSecondaryLightning: true,
    ambientMoteUpdateStride: isPerformance ? 2 : 1,
  };
}

/**
 * Determines the skeletal animation / procedural update frame stride (1 = every frame,
 * 2 = every 2nd frame with accumulated dt, 3 = every 3rd frame).
 *
 * Heroes, Bosses, Hard-Targeted enemies, and dying units ALWAYS run at full 60Hz (stride = 1).
 */
export function computeUnitAnimStride(params: {
  isPlayer: boolean;
  isFellow: boolean;
  isBoss: boolean;
  isHardTarget: boolean;
  isDead: boolean;
  distSqToFocus: number;
  tier: CrowdTier;
}): number {
  if ((params.isPlayer && !params.isFellow) || params.isBoss || params.isHardTarget || params.isDead) {
    return 1;
  }

  if (params.isFellow) {
    if (params.tier === 'EXTREME_SWARM') return 3;
    if (params.tier === 'HIGH_CROWD') return 2;
    return params.distSqToFocus > 110 ? 2 : 1;
  }

  if (params.tier === 'NORMAL') {
    return params.distSqToFocus > 180 ? 2 : 1;
  }

  if (params.tier === 'HIGH_CROWD') {
    if (params.distSqToFocus > 110) return 3;
    if (params.distSqToFocus > 36) return 2;
    return 1;
  }

  // EXTREME_SWARM
  if (params.distSqToFocus > 80) return 3;
  if (params.distSqToFocus > 20) return 2;
  return 1;
}

/**
 * Decides whether a unit should cast a real directional shadow map shadow.
 * Excess distant minions gracefully fall back to the single-draw-call batched contact shadow disc.
 */
export function shouldCastUnitDynamicShadow(params: {
  shadowsEnabled: boolean;
  isPlayer: boolean;
  isFellow: boolean;
  isBoss: boolean;
  isHardTarget: boolean;
  enemyShadowRank: number;
  maxDynamicEnemyShadows: number;
}): boolean {
  if (!params.shadowsEnabled) return false;
  if (params.isPlayer && !params.isFellow) return true;
  if (params.isBoss || params.isHardTarget) return true;
  if (params.isFellow) return params.maxDynamicEnemyShadows >= 6;
  return params.enemyShadowRank < params.maxDynamicEnemyShadows;
}

/**
 * Per-frame VFX event gatekeeper: critical hits, ultimates, boss telegraphs,
 * and interrupts are NEVER dropped; redundant swarm non-crit events are bounded cleanly.
 */
export function consumeVfxEventAllowance(
  allowance: FrameVfxAllowance,
  budget: CrowdRenderBudget,
  priority: VfxEventPriority,
): boolean {
  if (priority === 'CRITICAL') {
    allowance.damageVfxEmitted += 1;
    return true;
  }
  if (priority === 'NORMAL_DAMAGE') {
    if (allowance.damageVfxEmitted >= budget.maxDamageVfxPerFrame) return false;
    allowance.damageVfxEmitted += 1;
    return true;
  }
  if (priority === 'NON_CRIT_PROJECTILE') {
    if (allowance.nonCritProjectilesEmitted >= budget.maxNonCritProjectilesPerFrame) return false;
    allowance.nonCritProjectilesEmitted += 1;
    return true;
  }
  if (allowance.impactBurstsEmitted >= budget.maxImpactBurstsPerFrame) return false;
  allowance.impactBurstsEmitted += 1;
  return true;
}

export function resetFrameVfxAllowance(allowance: FrameVfxAllowance): void {
  allowance.damageVfxEmitted = 0;
  allowance.nonCritProjectilesEmitted = 0;
  allowance.impactBurstsEmitted = 0;
}
