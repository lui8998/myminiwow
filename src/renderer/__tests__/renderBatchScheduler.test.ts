import { describe, expect, it } from 'vitest';
import {
  computeCrowdAdaptiveBudget,
  computeUnitAnimStride,
  consumeVfxEventAllowance,
  resetFrameVfxAllowance,
  shouldCastUnitDynamicShadow,
  updateEmaFrameMs,
  type FrameVfxAllowance,
} from '../renderBatchScheduler';

describe('renderBatchScheduler — High-Crowd Adaptive Batching & LOD Policy', () => {
  it('1. Smooths EMA frame times while clamping background-tab spikes', () => {
    let ema = 16.67;
    // Simulate a 4000ms background tab pause -> clamped to 80ms
    ema = updateEmaFrameMs(ema, 4000, 0.12);
    expect(ema).toBeGreaterThan(20);
    expect(ema).toBeLessThan(26);

    // Recovers smoothly back toward 16.67ms
    for (let i = 0; i < 40; i++) {
      ema = updateEmaFrameMs(ema, 16.67, 0.12);
    }
    expect(ema).toBeCloseTo(16.67, 1);
  });

  it('2. Transitions smoothly from NORMAL -> HIGH_CROWD -> EXTREME_SWARM under dense enemy counts', () => {
    const normal = computeCrowdAdaptiveBudget(4, 11, 16.6, 'ULTRA');
    const high = computeCrowdAdaptiveBudget(10, 17, 16.6, 'ULTRA');
    const extreme = computeCrowdAdaptiveBudget(18, 28, 16.6, 'ULTRA');

    expect(normal.tier).toBe('NORMAL');
    expect(high.tier).toBe('HIGH_CROWD');
    expect(extreme.tier).toBe('EXTREME_SWARM');

    expect(high.particleScaleFactor).toBeLessThan(normal.particleScaleFactor);
    expect(extreme.particleScaleFactor).toBeLessThan(high.particleScaleFactor);
    expect(extreme.maxDynamicEnemyShadows).toBeLessThan(high.maxDynamicEnemyShadows);
    expect(extreme.cinematicMaxLights).toBeLessThanOrEqual(high.cinematicMaxLights);
    expect(extreme.enableSecondaryLightning).toBe(false);
  });

  it('3. Always keeps Heroes, Bosses, Hard Targets, and dying units at full 60Hz stride = 1', () => {
    expect(
      computeUnitAnimStride({
        isPlayer: true,
        isFellow: false,
        isBoss: false,
        isHardTarget: false,
        isDead: false,
        distSqToFocus: 500,
        tier: 'EXTREME_SWARM',
      }),
    ).toBe(1);

    expect(
      computeUnitAnimStride({
        isPlayer: false,
        isFellow: false,
        isBoss: true,
        isHardTarget: false,
        isDead: false,
        distSqToFocus: 500,
        tier: 'EXTREME_SWARM',
      }),
    ).toBe(1);

    expect(
      computeUnitAnimStride({
        isPlayer: false,
        isFellow: false,
        isBoss: false,
        isHardTarget: true,
        isDead: false,
        distSqToFocus: 500,
        tier: 'EXTREME_SWARM',
      }),
    ).toBe(1);

    // Distant swarm minion steps at stride 3 in EXTREME_SWARM
    expect(
      computeUnitAnimStride({
        isPlayer: false,
        isFellow: false,
        isBoss: false,
        isHardTarget: false,
        isDead: false,
        distSqToFocus: 120,
        tier: 'EXTREME_SWARM',
      }),
    ).toBe(3);
  });

  it('4. Prioritizes dynamic shadow maps for Heroes, Bosses, and Hard Targets while capping swarm minions', () => {
    expect(
      shouldCastUnitDynamicShadow({
        shadowsEnabled: true,
        isPlayer: true,
        isFellow: false,
        isBoss: false,
        isHardTarget: false,
        enemyShadowRank: 99,
        maxDynamicEnemyShadows: 3,
      }),
    ).toBe(true);

    expect(
      shouldCastUnitDynamicShadow({
        shadowsEnabled: true,
        isPlayer: false,
        isFellow: false,
        isBoss: true,
        isHardTarget: false,
        enemyShadowRank: 99,
        maxDynamicEnemyShadows: 3,
      }),
    ).toBe(true);

    expect(
      shouldCastUnitDynamicShadow({
        shadowsEnabled: true,
        isPlayer: false,
        isFellow: false,
        isBoss: false,
        isHardTarget: false,
        enemyShadowRank: 2,
        maxDynamicEnemyShadows: 3,
      }),
    ).toBe(true);

    expect(
      shouldCastUnitDynamicShadow({
        shadowsEnabled: true,
        isPlayer: false,
        isFellow: false,
        isBoss: false,
        isHardTarget: false,
        enemyShadowRank: 5,
        maxDynamicEnemyShadows: 3,
      }),
    ).toBe(false);
  });

  it('5. Never drops CRITICAL VFX events while bounding non-crit swarm bursts per frame', () => {
    const budget = computeCrowdAdaptiveBudget(18, 28, 30, 'ULTRA');
    const allowance: FrameVfxAllowance = {
      damageVfxEmitted: 0,
      nonCritProjectilesEmitted: 0,
      impactBurstsEmitted: 0,
    };

    let allowedNormal = 0;
    for (let i = 0; i < 20; i++) {
      if (consumeVfxEventAllowance(allowance, budget, 'NORMAL_DAMAGE')) {
        allowedNormal += 1;
      }
    }
    expect(allowedNormal).toBe(budget.maxDamageVfxPerFrame);

    // Even after normal cap is exhausted, CRITICAL hits/ults ALWAYS pass
    expect(consumeVfxEventAllowance(allowance, budget, 'CRITICAL')).toBe(true);
    expect(consumeVfxEventAllowance(allowance, budget, 'CRITICAL')).toBe(true);

    resetFrameVfxAllowance(allowance);
    expect(allowance.damageVfxEmitted).toBe(0);
    expect(consumeVfxEventAllowance(allowance, budget, 'NORMAL_DAMAGE')).toBe(true);
  });
});
