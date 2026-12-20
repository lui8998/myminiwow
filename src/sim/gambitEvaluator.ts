import { getSkill } from './data/skills';
import { distanceXZ } from './formulas';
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
      const casting = livingEnemies.find((e) => e.castState !== null && e.castState.interruptible);
      return casting ?? null;
    }

    case 'HIGHEST_THREAT_LOOSE_ENEMY': {
      const tankIds = new Set(livingAllies.filter((a) => a.role === 'TANK').map((a) => a.id));
      if (tankIds.size === 0) return null;
      const loose = livingEnemies.filter((e) => e.currentTargetId && !tankIds.has(e.currentTargetId));
      if (loose.length === 0) return null;
      loose.sort((a, b) => {
        const maxA = Math.max(0, ...Object.values(a.threatTable));
        const maxB = Math.max(0, ...Object.values(b.threatTable));
        return maxB - maxA;
      });
      return loose[0];
    }

    case 'CURRENT_TARGET':
    default: {
      if (hardTargetId) {
        const hard = livingEnemies.find((e) => e.id === hardTargetId);
        if (hard) return hard;
      }
      if (actor.currentTargetId) {
        const found = livingEnemies.find((e) => e.id === actor.currentTargetId);
        if (found) return found;
      }
      const boss = livingEnemies.find((e) => e.isBoss);
      if (boss) return boss;
      if (livingEnemies.length === 0) return null;
      let closest = livingEnemies[0];
      let bestDist = distanceXZ(actor.pos, closest.pos);
      for (let i = 1; i < livingEnemies.length; i++) {
        const d = distanceXZ(actor.pos, livingEnemies[i].pos);
        if (d < bestDist) {
          bestDist = d;
          closest = livingEnemies[i];
        }
      }
      return closest;
    }
  }
}

function evaluateCondition(
  actor: UnitState,
  target: UnitState,
  condition: GambitCondition,
  livingEnemyCount: number,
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
      return livingEnemyCount >= condition.count;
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
 * Respects GCD while allowing off-GCD interrupts & Taunt to fire immediately.
 */
export function evaluateGambits(
  actor: UnitState,
  allies: UnitState[],
  enemies: UnitState[],
  options: EvaluateGambitsOptions = {},
): GambitDecision | null {
  if (actor.hp <= 0) return null;

  const livingEnemyCount = enemies.filter((e) => e.hp > 0).length;
  if (actor.isPlayer && livingEnemyCount === 0) return null;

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
      if (!(skill.offGcd && skill.kind === 'INTERRUPT')) {
        continue;
      }
    }
    if (!skill.offGcd && actor.gcdRemainingTicks > 0) {
      continue;
    }

    if ((actor.cooldowns[skill.id] ?? 0) > 0) continue;
    if (skill.resourceCost > 0 && actor.resource < skill.resourceCost) continue;

    const target = resolveSkillTarget(
      actor,
      rule.targetSelector,
      allies,
      enemies,
      actor.isPlayer ? options.hardTargetId : null,
    );
    if (!target) continue;

    if (skill.range > 0 && target.id !== actor.id) {
      const dist = distanceXZ(actor.pos, target.pos);
      if (dist > skill.range + 0.6) continue;
    }

    if (!evaluateCondition(actor, target, rule.condition, livingEnemyCount)) {
      continue;
    }

    return { rule, skill, target };
  }

  return null;
}
