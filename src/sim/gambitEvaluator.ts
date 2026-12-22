import { getSkill } from './data/skills';
import { distanceXZ } from './formulas';
import {
  countActiveNonCCEnemies,
  countInjuredAllies,
  doesUnitHaveAggro,
  getEffectiveThreat,
  getHeroThreatPctOfHolder,
  hasAnyActiveCC,
  hasBreakableCC,
  isUnitIncapacitated,
  selectCCDisciplinedPrimaryTarget,
  selectCCPriorityTarget,
  selectHealerTriageTarget,
  selectTabTankTarget,
  shouldThrottleDpsForThreat,
} from './systems/tacticalAI';
import type { GambitCondition, GambitRule, GambitTargetSelector, SkillDef, UnitState } from './types';

export interface GambitDecision {
  rule: GambitRule;
  skill: SkillDef;
  target: UnitState;
}

export function resolveSkillTarget(
  actor: UnitState,
  selector: GambitTargetSelector,
  allies: UnitState[],
  enemies: UnitState[],
  hardTargetId?: string | null,
): UnitState | null {
  const livingAllies = allies.filter((u) => u.hp > 0);
  const livingEnemies = enemies.filter((u) => u.hp > 0);

  switch (selector) {
    case 'SELF':
      return actor.hp > 0 ? actor : null;

    case 'TANK_ALLY': {
      const tank = livingAllies.find((a) => a.role === 'TANK');
      return tank ?? livingAllies[0] ?? null;
    }

    case 'TRIAGE_ALLY':
      return selectHealerTriageTarget(actor, livingAllies, livingEnemies);

    case 'LOWEST_HP_ALLY': {
      if (livingAllies.length === 0) return null;
      let lowest = livingAllies[0];
      let lowestRatio = lowest.hp / Math.max(1, lowest.maxHp);
      for (let i = 1; i < livingAllies.length; i++) {
        const ratio = livingAllies[i].hp / Math.max(1, livingAllies[i].maxHp);
        if (ratio < lowestRatio) {
          lowestRatio = ratio;
          lowest = livingAllies[i];
        }
      }
      return lowest;
    }

    case 'CASTING_ENEMY': {
      const casting = livingEnemies.find(
        (e) => !isUnitIncapacitated(e) && e.castState !== null && e.castState.interruptible,
      );
      return casting ?? null;
    }

    case 'HIGHEST_THREAT_LOOSE_ENEMY': {
      const tankIds = new Set(livingAllies.filter((a) => a.role === 'TANK').map((a) => a.id));
      if (tankIds.size === 0) return null;
      const loose = livingEnemies.filter(
        (e) => !isUnitIncapacitated(e) && e.currentTargetId && !tankIds.has(e.currentTargetId),
      );
      if (loose.length === 0) return null;
      loose.sort((a, b) => {
        const maxA = Math.max(0, ...livingAllies.map((p) => getEffectiveThreat(a, p)));
        const maxB = Math.max(0, ...livingAllies.map((p) => getEffectiveThreat(b, p)));
        return maxB - maxA;
      });
      return loose[0];
    }

    case 'SECONDARY_THREAT_ENEMY':
      return selectTabTankTarget(actor, livingAllies, livingEnemies, hardTargetId);

    case 'CC_CANDIDATE_ENEMY':
      return selectCCPriorityTarget(actor, livingEnemies, hardTargetId);

    case 'CURRENT_TARGET':
    default:
      return selectCCDisciplinedPrimaryTarget(actor, livingEnemies, hardTargetId);
  }
}

function evaluateCondition(
  actor: UnitState,
  target: UnitState,
  condition: GambitCondition,
  allies: UnitState[],
  enemies: UnitState[],
): boolean {
  switch (condition.type) {
    case 'ALWAYS':
      return true;
    case 'HP_BELOW_PCT': {
      const pct = (target.hp / Math.max(1, target.maxHp)) * 100;
      return pct < condition.threshold;
    }
    case 'RESOURCE_ABOVE':
      return actor.resource >= condition.threshold;
    case 'TARGET_IS_CASTING':
      return target.castState !== null && target.castState.interruptible;
    case 'MISSING_BUFF':
      return !target.buffs.some((b) => b.id === condition.buffId);
    case 'ENEMY_COUNT_AT_LEAST':
      // Count active NON-CC'd enemies so AoE gambits never accidentally break Polymorph/Sap/Trap!
      return countActiveNonCCEnemies(enemies) >= condition.count;
    case 'THREAT_PCT_ABOVE': {
      const threatTarget = target.isPlayer
        ? selectCCDisciplinedPrimaryTarget(actor, enemies)
        : target;
      const pct = getHeroThreatPctOfHolder(actor, threatTarget, allies.filter((a) => a.hp > 0));
      return pct >= condition.threshold;
    }
    case 'SELF_HAS_AGGRO':
      return doesUnitHaveAggro(actor, enemies);
    case 'PARTY_INJURED_AT_LEAST':
      return countInjuredAllies(allies, condition.hpPct) >= condition.count;
    case 'NO_CC_ACTIVE':
      return !hasAnyActiveCC(enemies);
    default:
      return false;
  }
}

export interface EvaluateGambitsOptions {
  customSkills?: Record<string, SkillDef>;
  hardTargetId?: string | null;
  autoCastFilter?: Record<string, boolean>;
}

/**
 * Evaluates a unit's Gambits top-to-bottom.
 * Respects Classic MMORPG GCD, off-GCD Interrupts / Taunt / Threat Drops,
 * Crowd-Control discipline (never AoE-breaking active CC), and DPS threat throttling.
 */
export function evaluateGambits(
  actor: UnitState,
  allies: UnitState[],
  enemies: UnitState[],
  options: EvaluateGambitsOptions = {},
): GambitDecision | null {
  if (actor.hp <= 0) return null;

  const livingEnemies = enemies.filter((e) => e.hp > 0);
  if (actor.isPlayer && livingEnemies.length === 0) return null;

  const activeCCPresent = hasAnyActiveCC(livingEnemies);

  for (const rule of actor.gambits) {
    if (!rule.enabled) continue;
    if (options.autoCastFilter && options.autoCastFilter[rule.skillId] === false) {
      continue;
    }
    let skill: SkillDef;
    try {
      skill = getSkill(rule.skillId, options.customSkills);
    } catch {
      continue;
    }

    if (actor.castState !== null) {
      const canInterruptCast = skill.offGcd && (skill.kind === 'INTERRUPT' || skill.kind === 'THREAT_DROP');
      if (!canInterruptCast) {
        continue;
      }
    }
    if (!skill.offGcd && actor.gcdRemainingTicks > 0) {
      continue;
    }

    if ((actor.cooldowns[skill.id] ?? 0) > 0) continue;
    if (skill.resourceCost > 0 && actor.resource < skill.resourceCost) continue;

    // Classic CC Discipline: hold back AoE damage spells while a breakable CC (Sheep/Sap/Trap) is active
    // unless every remaining living enemy is CC'd (handled cleanly by AoE target skip too)
    if (
      actor.isPlayer &&
      skill.kind === 'DAMAGE' &&
      skill.targetType === 'AOE_ENEMY' &&
      activeCCPresent &&
      countActiveNonCCEnemies(livingEnemies) < 2
    ) {
      continue;
    }

    const target = resolveSkillTarget(
      actor,
      rule.targetSelector,
      allies,
      enemies,
      actor.isPlayer ? options.hardTargetId : null,
    );
    if (!target) continue;

    // Never cast CC on a boss or an already-CC'd enemy
    if (skill.kind === 'CC' && (target.isBoss || hasBreakableCC(target))) {
      continue;
    }

    if (skill.range > 0 && target.id !== actor.id) {
      const dist = distanceXZ(actor.pos, target.pos);
      if (dist > skill.range + 0.6) continue;
    }

    if (!evaluateCondition(actor, target, rule.condition, allies, enemies)) {
      continue;
    }

    // Classic DPS Threat-Throttling: hold back high-burst skills when dangerously close to pulling OT off Tank
    if (actor.isPlayer && !target.isPlayer && shouldThrottleDpsForThreat(actor, target, allies, skill)) {
      continue;
    }

    return { rule, skill, target };
  }

  return null;
}
