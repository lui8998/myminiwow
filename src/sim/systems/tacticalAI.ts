import type { CrowdControlKind, SkillDef, UnitState } from '../types';

/**
 * Pure Classic MMORPG Party AI, Threat Table, Crowd Control & Healer Triage Engine.
 * Zero Three.js or React imports — 100% deterministic and unit-testable.
 */

export const DR_WINDOW_TICKS = 150; // 15.0 seconds Classic Diminishing Returns reset window
export const MELEE_PULL_THRESHOLD = 1.1; // 110% threat to pull aggro in melee range
export const RANGED_PULL_THRESHOLD = 1.3; // 130% threat to pull aggro at range
export const MELEE_THREAT_RANGE = 3.5;

export interface OmenThreatRow {
  unitId: string;
  rawThreat: number;
  effectiveThreat: number;
  threatPct: number; // % relative to current aggro holder's effective threat
  pullThresholdPct: number; // 110 (melee) or 130 (ranged)
  isAggroHolder: boolean;
  isFaded: boolean;
  status: 'TANKING' | 'DANGER_OT' | 'WARNING' | 'SAFE';
}

export interface CCApplyResult {
  applied: boolean;
  durationTicks: number;
  drLevel: number; // 1 = full, 2 = 50%, 3 = 25%, 4 = immune
  immuneReason?: 'BOSS_IMMUNE' | 'DR_IMMUNE';
}

export interface TauntApplyResult {
  applied: boolean;
  newThreat: number;
  durationTicks: number;
  drLevel: number;
  immune: boolean;
}

function distXZ(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/**
 * Returns active temporary threat suppression (e.g., Cleric Fade).
 */
export function getUnitFadeSuppression(unit: UnitState): {
  flat: number;
  pct: number;
  isFaded: boolean;
} {
  let flat = 0;
  let pct = 0;
  for (const b of unit.buffs) {
    if (b.threatSuppressionFlat) flat += b.threatSuppressionFlat;
    if (b.threatSuppressionPct) pct = Math.min(0.95, pct + b.threatSuppressionPct);
  }
  return { flat, pct, isFaded: flat > 0 || pct > 0 };
}

/**
 * Computes effective threat on `enemy` for `player`, factoring in temporary Fade suppression
 * without erasing underlying stored threat (so threat returns cleanly when Fade expires).
 */
export function getEffectiveThreat(enemy: UnitState, player: UnitState): number {
  const raw = enemy.threatTable[player.id] ?? 0;
  if (raw <= 0) return 0;
  const fade = getUnitFadeSuppression(player);
  if (!fade.isFaded) return raw;
  return Math.max(0, Math.round(raw * (1 - fade.pct) - fade.flat));
}

export function getPullThresholdForUnit(enemy: UnitState, player: UnitState): number {
  const isMelee = player.attackRange <= MELEE_THREAT_RANGE || distXZ(enemy.pos, player.pos) <= MELEE_THREAT_RANGE;
  return isMelee ? MELEE_PULL_THRESHOLD : RANGED_PULL_THRESHOLD;
}

/**
 * Computes an authentic Classic Omen-style Threat Table snapshot for a given enemy.
 */
export function computeOmenThreatTable(
  enemy: UnitState | undefined,
  livingPlayers: UnitState[],
): Record<string, OmenThreatRow> {
  const result: Record<string, OmenThreatRow> = {};
  if (!enemy || enemy.hp <= 0) {
    for (const p of livingPlayers) {
      const pullPct = p.attackRange <= MELEE_THREAT_RANGE ? 110 : 130;
      result[p.id] = {
        unitId: p.id,
        rawThreat: 0,
        effectiveThreat: 0,
        threatPct: 0,
        pullThresholdPct: pullPct,
        isAggroHolder: false,
        isFaded: getUnitFadeSuppression(p).isFaded,
        status: 'SAFE',
      };
    }
    return result;
  }

  const holderId = enemy.currentTargetId;
  const holderUnit = livingPlayers.find((p) => p.id === holderId) ?? null;
  const holderEffThreat = holderUnit
    ? Math.max(1, getEffectiveThreat(enemy, holderUnit))
    : Math.max(1, ...livingPlayers.map((p) => getEffectiveThreat(enemy, p)));

  for (const p of livingPlayers) {
    const rawThreat = Math.round(enemy.threatTable[p.id] ?? 0);
    const effectiveThreat = Math.round(getEffectiveThreat(enemy, p));
    const pullThreshold = getPullThresholdForUnit(enemy, p);
    const pullThresholdPct = Math.round(pullThreshold * 100);
    const isAggroHolder = holderId === p.id;
    const isFaded = getUnitFadeSuppression(p).isFaded;
    const threatPct =
      rawThreat <= 0 && !isAggroHolder
        ? 0
        : isAggroHolder && effectiveThreat > 0
        ? 100
        : Math.round((effectiveThreat / holderEffThreat) * 100);

    let status: OmenThreatRow['status'] = 'SAFE';
    if (isAggroHolder) {
      status = p.role === 'TANK' ? 'TANKING' : 'DANGER_OT';
    } else if (p.role !== 'TANK') {
      const ratioToPull = threatPct / Math.max(1, pullThresholdPct);
      if (ratioToPull >= 0.92) status = 'DANGER_OT';
      else if (ratioToPull >= 0.78) status = 'WARNING';
    }

    result[p.id] = {
      unitId: p.id,
      rawThreat,
      effectiveThreat,
      threatPct,
      pullThresholdPct,
      isAggroHolder,
      isFaded,
      status,
    };
  }

  return result;
}

/**
 * Computes a hero's current threat percentage relative to the current aggro holder on `enemy`.
 */
export function getHeroThreatPctOfHolder(
  hero: UnitState,
  enemy: UnitState | null,
  livingPlayers: UnitState[],
): number {
  if (!enemy || enemy.hp <= 0) return 0;
  const table = computeOmenThreatTable(enemy, livingPlayers);
  return table[hero.id]?.threatPct ?? 0;
}

/**
 * Checks whether any living non-incapacitated enemy is currently targeting `unit`.
 */
export function doesUnitHaveAggro(unit: UnitState, enemies: UnitState[]): boolean {
  for (const e of enemies) {
    if (e.hp > 0 && !isUnitIncapacitated(e) && e.currentTargetId === unit.id) {
      return true;
    }
  }
  return false;
}

/**
 * Classic Diminishing Returns curve: 100% -> 50% -> 25% -> Immune (within 15s window).
 */
export function computeDiminishingMultiplier(priorApplications: number): number {
  if (priorApplications <= 0) return 1.0;
  if (priorApplications === 1) return 0.5;
  if (priorApplications === 2) return 0.25;
  return 0;
}

export function isUnitIncapacitated(unit: UnitState): boolean {
  for (const b of unit.buffs) {
    if (b.ccKind === 'INCAPACITATE' || b.ccKind === 'STUN') return true;
  }
  return false;
}

export function isUnitRooted(unit: UnitState): boolean {
  for (const b of unit.buffs) {
    if (b.ccKind === 'ROOT') return true;
  }
  return false;
}

export function isUnitCrowdControlled(unit: UnitState): boolean {
  for (const b of unit.buffs) {
    if (b.ccKind) return true;
  }
  return false;
}

export function hasBreakableCC(unit: UnitState): boolean {
  for (const b of unit.buffs) {
    if (b.ccKind && b.breakOnDamage) return true;
  }
  return false;
}

export function countActiveNonCCEnemies(enemies: UnitState[]): number {
  let count = 0;
  for (const e of enemies) {
    if (e.hp > 0 && !hasBreakableCC(e)) count++;
  }
  return count;
}

export function hasAnyActiveCC(enemies: UnitState[]): boolean {
  for (const e of enemies) {
    if (e.hp > 0 && isUnitIncapacitated(e)) return true;
  }
  return false;
}

/**
 * Evaluates & applies Classic Crowd Control Diminishing Returns + Boss Immunity.
 * Mutates `target.ccDr` cleanly on successful application.
 */
export function resolveCrowdControlApplication(
  target: UnitState,
  ccKind: CrowdControlKind,
  baseDurationTicks: number,
  tickCount: number,
): CCApplyResult {
  if (target.isBoss && (ccKind === 'INCAPACITATE' || ccKind === 'STUN')) {
    return { applied: false, durationTicks: 0, drLevel: 4, immuneReason: 'BOSS_IMMUNE' };
  }

  if (!target.ccDr) target.ccDr = {};
  const existing = target.ccDr[ccKind];
  const priorCount = existing && tickCount < existing.resetTick ? existing.count : 0;
  const mult = computeDiminishingMultiplier(priorCount);

  if (mult <= 0) {
    return { applied: false, durationTicks: 0, drLevel: 4, immuneReason: 'DR_IMMUNE' };
  }

  const durationTicks = Math.max(10, Math.round(baseDurationTicks * mult));
  target.ccDr[ccKind] = {
    count: priorCount + 1,
    resetTick: tickCount + durationTicks + DR_WINDOW_TICKS,
  };

  return {
    applied: true,
    durationTicks,
    drLevel: priorCount + 1,
  };
}

/**
 * Breaks any damage-sensitive CC (Polymorph, Sap, Freezing Trap) when the target takes damage.
 * Returns the names of broken CC buffs (empty if none broken).
 */
export function breakCrowdControlOnDamage(victim: UnitState): string[] {
  const broken: string[] = [];
  for (let i = victim.buffs.length - 1; i >= 0; i--) {
    const b = victim.buffs[i];
    if (b.ccKind && b.breakOnDamage) {
      broken.push(b.name);
      victim.buffs.splice(i, 1);
    }
  }
  return broken;
}

/**
 * Evaluates Classic Taunt threat equalization + Taunt Diminishing Returns (3.0s -> 1.5s -> 0.75s -> Immune).
 * Note: Threat equalization always occurs on non-immune taunts; DR protects bosses/mobs against infinite taunt-ping-pong.
 */
export function resolveTauntApplication(
  tank: UnitState,
  target: UnitState,
  livingPlayers: UnitState[],
  tickCount: number,
): TauntApplyResult {
  const existing = target.tauntDr;
  const priorCount = existing && tickCount < existing.resetTick ? existing.count : 0;
  const mult = computeDiminishingMultiplier(priorCount);

  if (mult <= 0) {
    return { applied: false, newThreat: target.threatTable[tank.id] ?? 0, durationTicks: 0, drLevel: 4, immune: true };
  }

  let maxThreat = 0;
  for (const p of livingPlayers) {
    const eff = getEffectiveThreat(target, p);
    if (eff > maxThreat) maxThreat = eff;
  }
  // Fallback to raw table values if livingPlayers doesn't include everyone
  for (const val of Object.values(target.threatTable)) {
    if (val > maxThreat) maxThreat = val;
  }

  const newThreat = Math.max(
    target.threatTable[tank.id] ?? 0,
    Math.max(10, Math.round(maxThreat * 1.1) + 5),
  );
  const durationTicks = Math.max(8, Math.round(30 * mult));

  target.threatTable[tank.id] = newThreat;
  target.tauntedByUnitId = tank.id;
  target.tauntRemainingTicks = durationTicks;
  target.currentTargetId = tank.id;
  target.tauntDr = {
    count: priorCount + 1,
    resetTick: tickCount + durationTicks + DR_WINDOW_TICKS,
  };

  return {
    applied: true,
    newThreat,
    durationTicks,
    drLevel: priorCount + 1,
    immune: false,
  };
}

/**
 * Permanently reduces an actor's threat on target enemy (Feint) or all living enemies (Feign Death).
 */
export function applyPermanentThreatDrop(
  actor: UnitState,
  target: UnitState | null,
  enemies: UnitState[],
  reductionPct: number,
  allEnemies: boolean,
): number {
  const factor = Math.max(0, Math.min(1, 1 - reductionPct));
  const affected = allEnemies
    ? enemies.filter((e) => e.hp > 0)
    : target && target.hp > 0
    ? [target]
    : [];

  let totalDropped = 0;
  for (const e of affected) {
    const before = e.threatTable[actor.id] ?? 0;
    if (before > 0) {
      const after = Math.floor(before * factor);
      e.threatTable[actor.id] = after;
      totalDropped += before - after;
    }
  }
  return totalDropped;
}

/**
 * CC-Disciplined Focus Fire ("Kill Skull, Don't Break Sheep!"):
 * Picks the active primary target while skipping breakable-CC'd mobs whenever non-CC'd mobs remain.
 */
export function selectCCDisciplinedPrimaryTarget(
  actor: UnitState,
  enemies: UnitState[],
  hardTargetId?: string | null,
): UnitState | null {
  const living = enemies.filter((e) => e.hp > 0);
  if (living.length === 0) return null;

  const activeNonCC = living.filter((e) => !hasBreakableCC(e));
  const pool = activeNonCC.length > 0 ? activeNonCC : living;

  if (hardTargetId) {
    const hard = pool.find((e) => e.id === hardTargetId);
    if (hard) return hard;
  }
  if (actor.currentTargetId) {
    const curr = pool.find((e) => e.id === actor.currentTargetId);
    if (curr) return curr;
  }
  const boss = pool.find((e) => e.isBoss);
  if (boss) return boss;

  // Prefer closest active enemy for melee, or primary lowest-HP/focus enemy for ranged
  let best = pool[0];
  let bestDist = distXZ(actor.pos, best.pos);
  for (let i = 1; i < pool.length; i++) {
    const d = distXZ(actor.pos, pool[i].pos);
    if (d < bestDist) {
      bestDist = d;
      best = pool[i];
    }
  }
  return best;
}

/**
 * Classic CC Target Selector (`CC_CANDIDATE_ENEMY`):
 * Picks the highest-priority SECONDARY non-boss, non-CC'd enemy when >= 2 active non-CC'd enemies exist.
 * Never picks the primary Skull target or a Boss, and prefers dangerous casters/ranged adds.
 */
export function selectCCPriorityTarget(
  actor: UnitState,
  enemies: UnitState[],
  hardTargetId?: string | null,
): UnitState | null {
  const activeNonCC = enemies.filter((e) => e.hp > 0 && !hasBreakableCC(e));
  if (activeNonCC.length < 2) return null;

  const primary = selectCCDisciplinedPrimaryTarget(actor, activeNonCC, hardTargetId);
  const candidates = activeNonCC.filter((e) => !e.isBoss && e.id !== primary?.id);
  if (candidates.length === 0) return null;

  // Rank candidates: casters/ranged first, then highest maxHp (toughest secondary add)
  candidates.sort((a, b) => {
    const casterScoreA = a.attackRange > 4.5 || a.castState ? 1 : 0;
    const casterScoreB = b.attackRange > 4.5 || b.castState ? 1 : 0;
    if (casterScoreB !== casterScoreA) return casterScoreB - casterScoreA;
    return b.maxHp - a.maxHp;
  });

  return candidates[0];
}

/**
 * Classic Tab-Tanking Target Selector (`SECONDARY_THREAT_ENEMY`):
 * If the Tank already holds a safe threat lead (>= 135%) on the primary target (or holds aggro on it cleanly),
 * returns an un-CC'd secondary enemy whose Tank threat lead is weak (< 115%) or that is currently targeting a non-Tank!
 */
export function selectTabTankTarget(
  tank: UnitState,
  allies: UnitState[],
  enemies: UnitState[],
  hardTargetId?: string | null,
): UnitState | null {
  const livingAllies = allies.filter((a) => a.hp > 0);
  const activeNonCC = enemies.filter((e) => e.hp > 0 && !hasBreakableCC(e));
  if (activeNonCC.length < 2) return null;

  const tankIds = new Set(livingAllies.filter((a) => a.role === 'TANK').map((a) => a.id));
  const primary = selectCCDisciplinedPrimaryTarget(tank, activeNonCC, hardTargetId);

  // Check if primary threat lead is comfortable enough to spend a GCD tab-sundering a secondary add
  if (primary) {
    const tankThreat = getEffectiveThreat(primary, tank);
    let highestNonTankThreat = 0;
    for (const a of livingAllies) {
      if (tankIds.has(a.id)) continue;
      const th = getEffectiveThreat(primary, a);
      if (th > highestNonTankThreat) highestNonTankThreat = th;
    }
    const primarySecure =
      primary.currentTargetId === tank.id &&
      (highestNonTankThreat === 0 || tankThreat >= highestNonTankThreat * 1.25);
    // Still allow tab-tank if a secondary mob is already completely loose on a non-tank!
    const anyLooseSecondary = activeNonCC.some(
      (e) => e.id !== primary.id && e.currentTargetId && !tankIds.has(e.currentTargetId),
    );
    if (!primarySecure && !anyLooseSecondary) return null;
  }

  // Find the most threatened secondary un-CC'd enemy
  let bestSec: UnitState | null = null;
  let bestUrgency = -Infinity;

  for (const e of activeNonCC) {
    if (e.id === primary?.id) continue;
    const tankThreat = getEffectiveThreat(e, tank);
    let highestNonTank = 0;
    for (const a of livingAllies) {
      if (tankIds.has(a.id)) continue;
      const th = getEffectiveThreat(e, a);
      if (th > highestNonTank) highestNonTank = th;
    }
    const isLoose = e.currentTargetId !== null && !tankIds.has(e.currentTargetId);
    const ratio = highestNonTank > 0 ? tankThreat / highestNonTank : tankThreat > 0 ? 2.0 : 0.5;
    if (isLoose || ratio < 1.2) {
      const urgency = (isLoose ? 1000 : 0) + (1.2 - ratio) * 100 + highestNonTank * 0.1;
      if (urgency > bestUrgency) {
        bestUrgency = urgency;
        bestSec = e;
      }
    }
  }

  return bestSec;
}

/**
 * Classic Weighted Healer Triage (`TRIAGE_ALLY`):
 * Evaluates incoming danger rather than naive lowest HP%:
 * - Actively tanking Tank gets +0.16 urgency weight
 * - Any non-tank currently holding OT aggro gets +0.14 urgency weight
 * - Healer self-preservation gets +0.10 weight when below 65% HP
 */
export function selectHealerTriageTarget(
  healer: UnitState,
  allies: UnitState[],
  enemies: UnitState[],
): UnitState | null {
  const livingAllies = allies.filter((a) => a.hp > 0);
  if (livingAllies.length === 0) return null;

  const targetedCounts = new Map<string, number>();
  for (const e of enemies) {
    if (e.hp > 0 && !isUnitIncapacitated(e) && e.currentTargetId) {
      targetedCounts.set(e.currentTargetId, (targetedCounts.get(e.currentTargetId) ?? 0) + 1);
    }
  }

  let best = livingAllies[0];
  let bestScore = -Infinity;

  for (const a of livingAllies) {
    const hpRatio = a.hp / Math.max(1, a.maxHp);
    const missingPct = 1 - hpRatio;
    const attackers = targetedCounts.get(a.id) ?? 0;
    let score = missingPct;

    // Critical emergency floor (<35% HP) always spikes urgency dramatically
    if (hpRatio < 0.35) score += 0.35;
    // Tank actively taking hits gets priority in close ties
    if (a.role === 'TANK' && attackers > 0) score += 0.14 + Math.min(0.12, (attackers - 1) * 0.04);
    // Squishy ally currently being hit (OT!) needs rescue
    if (a.role !== 'TANK' && attackers > 0 && hpRatio < 0.85) score += 0.16;
    // Healer self-preservation ("If healer dies, party wipes")
    if (a.id === healer.id && hpRatio < 0.65) score += 0.1;

    if (score > bestScore) {
      bestScore = score;
      best = a;
    }
  }

  return best;
}

/**
 * Counts how many living allies are currently below `hpPct`% HP (for AoE Heal decisions like Holy Radiance).
 */
export function countInjuredAllies(allies: UnitState[], hpPct: number): number {
  let count = 0;
  for (const a of allies) {
    if (a.hp > 0 && (a.hp / Math.max(1, a.maxHp)) * 100 < hpPct) {
      count++;
    }
  }
  return count;
}

/**
 * Classic Stop-Cast Anti-Overheal Check:
 * If the Healer is about to finish a direct single-target heal (`<= 3` ticks remaining)
 * and the target has already been topped up above `93%` HP by HoTs/other heals,
 * cancel the cast to save Mana and keep the 5-Second Rule ticking!
 */
export function shouldCancelOverhealCast(
  healer: UnitState,
  allies: UnitState[],
  skill: SkillDef,
): boolean {
  if (!healer.castState) return false;
  if (skill.kind !== 'HEAL' || skill.targetType !== 'ALLY') return false;
  if (healer.castState.remainingTicks > 3 || healer.castState.totalTicks < 10) return false;

  const target = allies.find((a) => a.id === healer.castState?.targetId && a.hp > 0);
  if (!target) return true; // Target died -> cancel!
  const hpPct = (target.hp / Math.max(1, target.maxHp)) * 100;
  return hpPct >= 93;
}

/**
 * Classic DPS Threat-Throttling Discipline:
 * Returns true if a non-Tank DPS should hold back a high-burst skill because they are at >= 92%
 * of the melee (110%) or ranged (130%) pull threshold while a living Tank holds aggro on `target`.
 * (Never blocks interrupts, buffs, heals, CC, or threat drops!)
 */
export function shouldThrottleDpsForThreat(
  actor: UnitState,
  target: UnitState,
  allies: UnitState[],
  skill: SkillDef,
): boolean {
  if (!actor.isPlayer || actor.role === 'TANK') return false;
  if (skill.kind !== 'DAMAGE') return false;

  const livingAllies = allies.filter((a) => a.hp > 0);
  const hasLivingTank = livingAllies.some((a) => a.role === 'TANK');
  if (!hasLivingTank) return false;

  // Only throttle if a Tank is currently holding this target
  const holder = livingAllies.find((a) => a.id === target.currentTargetId);
  if (!holder || holder.role !== 'TANK') return false;

  // Don't throttle low-damage fillers when target is in execute range (<18% HP)
  if (target.hp / Math.max(1, target.maxHp) < 0.18) return false;

  const table = computeOmenThreatTable(target, livingAllies);
  const row = table[actor.id];
  if (!row || row.isAggroHolder || row.isFaded) return false;

  // Hold back heavy burst/AoE skills once within 92% of pull threshold
  const ratioToPull = row.threatPct / Math.max(1, row.pullThresholdPct);
  const isHeavyBurst = skill.basePower >= 35 || skill.targetType === 'AOE_ENEMY';
  return isHeavyBurst && ratioToPull >= 0.92;
}
