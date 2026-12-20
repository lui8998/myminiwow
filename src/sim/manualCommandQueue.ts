/**
 * Pure TypeScript Manual Command Queue, Raid Buffs, and Cross-Class Synergy Evaluator.
 * Handles 400ms Spell Queue Window, Tab-Target Cycling, Rally Banner Dodge,
 * Right-Click Auto-Cast Slots, Raid Buff aggregation, and Combo Synergies.
 * Zero DOM, React, or Three.js dependencies.
 */

import { CLASSES } from './data/classes';
import { getSkill } from './data/skills';
import { distanceXZ } from './formulas';
import type {
  ForgedSkillCompiled,
  ManualControlState,
  PartySynergySummary,
  RaidBuffSummary,
  SkillDef,
  UnitState,
} from './types';

export const SPELL_QUEUE_WINDOW_TICKS = 4; // 400ms @ 10Hz fixed timestep
export const RALLY_BANNER_DURATION_TICKS = 40; // 4.0 seconds

export function createInitialManualControl(defaultAutoCastSkillIds: string[] = []): ManualControlState {
  const autoCastSlots: Record<string, boolean> = {};
  for (const id of defaultAutoCastSkillIds) {
    autoCastSlots[id] = true;
  }
  return {
    controlMode: 'SEMI_AUTO',
    hardTargetId: null,
    moveTargetPos: null,
    moveInput: { dx: 0, dz: 0 },
    rallyBanner: null,
    queuedSkill: null,
    autoCastSlots,
  };
}

/**
 * Enqueues a manual skill press into the 400ms Spell Queue Window.
 * If GCD is active, the skill fires on the exact tick GCD expires!
 */
export function enqueueManualSkill(state: ManualControlState, skillId: string): void {
  state.queuedSkill = {
    skillId,
    remainingTicks: SPELL_QUEUE_WINDOW_TICKS,
  };
}

export function tickManualQueueTimers(state: ManualControlState): void {
  if (state.queuedSkill) {
    state.queuedSkill.remainingTicks -= 1;
    if (state.queuedSkill.remainingTicks <= 0) {
      state.queuedSkill = null;
    }
  }
  if (state.rallyBanner) {
    state.rallyBanner.remainingTicks -= 1;
    if (state.rallyBanner.remainingTicks <= 0) {
      state.rallyBanner = null;
    }
  }
}

/**
 * Classic MMO Tab-Target cycling:
 * Prioritizes casting enemies (interruptible first), then cycles by proximity.
 */
export function cycleTabTarget(
  enemies: UnitState[],
  currentTargetId: string | null,
  mcPos: { x: number; z: number },
): string | null {
  const living = enemies.filter((e) => e.hp > 0);
  if (living.length === 0) return null;

  const sorted = [...living].sort((a, b) => {
    const aCast = a.castState?.interruptible ? 1 : 0;
    const bCast = b.castState?.interruptible ? 1 : 0;
    if (aCast !== bCast) return bCast - aCast;
    const aBoss = a.isBoss ? 1 : 0;
    const bBoss = b.isBoss ? 1 : 0;
    if (aBoss !== bBoss) return bBoss - aBoss;
    return distanceXZ(mcPos, a.pos) - distanceXZ(mcPos, b.pos);
  });

  if (!currentTargetId) return sorted[0].id;
  const idx = sorted.findIndex((e) => e.id === currentTargetId);
  if (idx === -1) return sorted[0].id;
  return sorted[(idx + 1) % sorted.length].id;
}

/**
 * Builds the Main Character's 10-slot Action Bar list (6 class skills + up to 3 forged skills).
 */
export function getMcActionBarSkills(
  mc: UnitState | undefined,
  compiledForged: ForgedSkillCompiled[],
): SkillDef[] {
  if (!mc || !mc.classId) return [];
  const def = CLASSES[mc.classId];
  const baseSkills = def.skillIds.map((id) => getSkill(id));
  const forged = compiledForged
    .filter((f) => f.blueprint.enabled)
    .map((f) => f.skillDef);
  return [...baseSkills, ...forged].slice(0, 10);
}

export interface AggregatedRaidBuffModifiers {
  buffs: RaidBuffSummary[];
  allPrimaryPct: number;
  apPct: number;
  staminaPct: number;
  intellectPct: number;
  manaRegenPct: number;
  critPct: number;
  hastePct: number;
}

/**
 * Evaluates unique Class Raid Buffs brought by the active 5-Man party roster.
 */
export function evaluatePartyRaidBuffs(party: UnitState[]): AggregatedRaidBuffModifiers {
  const seen = new Set<string>();
  const buffs: RaidBuffSummary[] = [];
  let allPrimaryPct = 0;
  let apPct = 0;
  let staminaPct = 0;
  let intellectPct = 0;
  let manaRegenPct = 0;
  let critPct = 0;
  let hastePct = 0;

  for (const unit of party) {
    if (!unit.classId || seen.has(unit.classId)) continue;
    seen.add(unit.classId);
    const def = CLASSES[unit.classId];
    buffs.push(def.raidBuff);

    switch (unit.classId) {
      case 'DAWNBRINGER':
        allPrimaryPct += 8;
        break;
      case 'VANGUARD':
        apPct += 10;
        break;
      case 'CLERIC':
        staminaPct += 10;
        break;
      case 'ARCANIST':
        intellectPct += 10;
        manaRegenPct += 12;
        break;
      case 'SHADOWBLADE':
        critPct += 6;
        break;
      case 'WILDSTALKER':
        hastePct += 8;
        break;
    }
  }

  return {
    buffs,
    allPrimaryPct,
    apPct,
    staminaPct,
    intellectPct,
    manaRegenPct,
    critPct,
    hastePct,
  };
}

/**
 * Computes active Cross-Class Combo Synergies for the Tavern Roster UI & combat engine.
 */
export function evaluatePartySynergies(party: UnitState[]): PartySynergySummary[] {
  const classes = new Set(party.map((p) => p.classId));
  const hasFrost = classes.has('ARCANIST') || classes.has('WILDSTALKER');
  const hasShatterFinisher = classes.has('ARCANIST') || classes.has('WILDSTALKER') || classes.has('SHADOWBLADE');
  const hasSunder = classes.has('VANGUARD');
  const hasEviscerate = classes.has('SHADOWBLADE');
  const hasHolyFire = classes.has('CLERIC');
  const hasJudgement = classes.has('DAWNBRINGER');

  return [
    {
      id: 'combo_shatter',
      nameEn: 'Glacial Shatter (2.5x)',
      nameZh: '寒冰碎裂 (2.5倍暴伤)',
      effectEn: 'Frost Chill + Aimed Shot / Pyroblast / Fireball detonates for 2.5x Shatter damage.',
      effectZh: '冰冻目标受到瞄准射击/火球/炎爆打击时触发 2.5 倍碎冰爆裂！',
      active: hasFrost && hasShatterFinisher,
    },
    {
      id: 'combo_rupture',
      nameEn: 'Sundered Rupture',
      nameZh: '破甲裂伤',
      effectEn: 'Vanguard Sunder Strike + Shadowblade Eviscerate triggers deep Bleeding Rupture.',
      effectZh: '先锋破甲打击配合影刃刺骨触发高额流血裂伤！',
      active: hasSunder && hasEviscerate,
    },
    {
      id: 'combo_sanctified_mana',
      nameEn: 'Sanctified Conduit',
      nameZh: '圣光回蓝协奏',
      effectEn: 'Cleric Smite (Holy Fire) + Dawnbringer Judgement restores 4% Max Mana to the entire party.',
      effectZh: '牧师惩击圣火配合破晓圣骑审判为全队回复 4% 法力值！',
      active: hasHolyFire && hasJudgement,
    },
  ];
}
