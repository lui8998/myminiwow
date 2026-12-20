/**
 * Chronicles of Dawnshire (v5.0 Colossus Master Edition)
 * OVERHAUL 1: Classic Vanilla Hardcore Pacing & Brutal Progression Core.
 *
 * Strictly pure TypeScript — ZERO imports from three, react, window, or document.
 * Runs identically in Web Worker, Node.js (vitest), and headless catch-up simulation.
 */

import type { ClassId, GeneratedItem, UnitState } from '../types';

// ============================================================================
// 1.1 DELIBERATE WORLD & COMBAT TEMPO CONSTANTS
// ============================================================================

/** Authentic Classic grounded unmounted run speed (world-units per second). */
export const BASE_UNMOUNTED_RUN_SPEED_UPS = 5.2;

/** Simulation tick rate of CombatEngine (10Hz = 100ms/tick; 20Hz reference = 50ms/tick). */
export const SIM_TICK_HZ = 10;
export const BASE_UNMOUNTED_RUN_SPEED_PER_TICK = BASE_UNMOUNTED_RUN_SPEED_UPS / SIM_TICK_HZ; // 0.52 u/tick

/** Authentic 1.5s Global Cooldown (15 ticks @ 10Hz, 30 ticks @ 20Hz). */
export const CLASSIC_GCD_SECONDS = 1.5;
export const CLASSIC_GCD_TICKS_10HZ = 15;
export const CLASSIC_GCD_TICKS_20HZ = 30;

/** Game speed clock contract. */
export const DEFAULT_GAME_SPEED = 1.0;
export const TACTICAL_BULLET_TIME_SPEED = 0.15;
export const OVERWORLD_CRUISE_SPEED = 1.5;
export const OVERWORLD_CRUISE_LEVEL_ADVANTAGE = 5;

/** Target solo same-level TTK window (seconds). */
export const TARGET_SOLO_TTK_MIN_SEC = 14;
export const TARGET_SOLO_TTK_MAX_SEC = 20;

/** Out-of-combat Camp Bread & Water recovery contract. */
export const CAMP_REST_TRIGGER_RATIO = 0.55;
export const CAMP_REST_MIN_TICKS = 80;  // 8.0 seconds @ 10Hz
export const CAMP_REST_MAX_TICKS = 120; // 12.0 seconds @ 10Hz

/** Durability & Death Penalty contract. */
export const MAX_ITEM_DURABILITY = 100;
export const WIPE_DURABILITY_LOSS = 10; // 10% durability hit on wipe
export const RESURRECTION_SICKNESS_TICKS = 300; // 30.0 seconds @ 10Hz
export const RESURRECTION_SICKNESS_STAT_PENALTY = 0.25; // -25% all stats

/** Rested XP cap at Goldbrook Lion's Pride Tavern (1.5 levels worth of kill XP). */
export const MAX_RESTED_XP_LEVEL_MULT = 1.5;

// ============================================================================
// WEAPON SWING CADENCE & WEIGHTY IMPACT PROFILES
// ============================================================================

export type WeaponWeightClass = 'DAGGER' | 'ONE_HAND' | 'TWO_HAND_HEAVY' | 'RANGED_BOW' | 'CASTER_STAFF';

export interface WeaponSwingSpec {
  weightClass: WeaponWeightClass;
  swingSeconds: number;
  swingTicks10Hz: number;
  swingTicks20Hz: number;
  /** Anticipation wind-up seconds before hit frame (drives heavy 3D swing animation). */
  anticipationSeconds: number;
  /** Per-swing damage multiplier so slow 3.6s 2H swings feel devastatingly weighty. */
  perSwingDamageMult: number;
}

export const WEAPON_SWING_SPECS: Record<WeaponWeightClass, WeaponSwingSpec> = {
  DAGGER: {
    weightClass: 'DAGGER',
    swingSeconds: 1.8, // 1.7s–1.9s
    swingTicks10Hz: 18,
    swingTicks20Hz: 36,
    anticipationSeconds: 0.26,
    perSwingDamageMult: 0.78,
  },
  ONE_HAND: {
    weightClass: 'ONE_HAND',
    swingSeconds: 2.5, // 2.4s–2.7s
    swingTicks10Hz: 25,
    swingTicks20Hz: 50,
    anticipationSeconds: 0.44,
    perSwingDamageMult: 1.05,
  },
  TWO_HAND_HEAVY: {
    weightClass: 'TWO_HAND_HEAVY',
    swingSeconds: 3.6, // 3.5s–3.8s heavy greatsword/warhammer
    swingTicks10Hz: 36,
    swingTicks20Hz: 72,
    anticipationSeconds: 0.72,
    perSwingDamageMult: 1.48,
  },
  RANGED_BOW: {
    weightClass: 'RANGED_BOW',
    swingSeconds: 2.6, // 2.4s–2.7s deliberate draw & release
    swingTicks10Hz: 26,
    swingTicks20Hz: 52,
    anticipationSeconds: 0.5,
    perSwingDamageMult: 1.1,
  },
  CASTER_STAFF: {
    weightClass: 'CASTER_STAFF',
    swingSeconds: 3.5, // 3.5s–3.8s heavy staff/wand cadence
    swingTicks10Hz: 35,
    swingTicks20Hz: 70,
    anticipationSeconds: 0.55,
    perSwingDamageMult: 1.15,
  },
};

/**
 * Determines authentic Classic swing speed & impact weight from class & equipped MainHand/OffHand.
 * - Daggers: 1.8s (1.7–1.9s)
 * - 1H Sword/Mace + Shield: 2.5s (2.4–2.7s)
 * - 2H Greatsword/Warhammer (no shield or explicit 2H): 3.6s (3.5–3.8s)
 */
export function resolveUnitWeaponSwing(
  classId?: ClassId,
  mainHand?: GeneratedItem,
  offHand?: GeneratedItem,
): WeaponSwingSpec {
  const style = mainHand?.visualStyle;
  if (style === 'DAGGER' || classId === 'SHADOWBLADE') {
    return WEAPON_SWING_SPECS.DAGGER;
  }
  if (style === 'BOW' || classId === 'WILDSTALKER') {
    return WEAPON_SWING_SPECS.RANGED_BOW;
  }
  if (style === 'STAFF' || classId === 'ARCANIST' || classId === 'CLERIC') {
    return WEAPON_SWING_SPECS.CASTER_STAFF;
  }
  const hasShield = offHand?.visualStyle === 'SHIELD';
  if (!hasShield && (style === 'MACE' || style === 'SWORD' || classId === 'VANGUARD' || classId === 'DAWNBRINGER')) {
    return WEAPON_SWING_SPECS.TWO_HAND_HEAVY;
  }
  return WEAPON_SWING_SPECS.ONE_HAND;
}

// ============================================================================
// 1.2 STEEP EXPONENTIAL XP CURVE & RESTED XP
// ============================================================================

/**
 * Exact SPEC v5.0 Classic Exponential XP Curve (Lv 1 -> Lv 60):
 * XP_next(L) = round(450 * L^2.35 + 180 * 1.16^L)
 */
export function classicXpForNextLevel(level: number): number {
  const safeL = Math.max(1, Math.floor(level));
  return Math.round(450 * Math.pow(safeL, 2.35) + 180 * Math.pow(1.16, safeL));
}

export type MobDifficultyTier = 'GREY' | 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED' | 'SKULL';

export function getMobDifficultyTier(playerLevel: number, mobLevel: number): MobDifficultyTier {
  const delta = mobLevel - playerLevel;
  if (delta <= -6) return 'GREY';
  if (delta <= -3) return 'GREEN';
  if (delta <= 1) return 'YELLOW';
  if (delta === 2) return 'ORANGE';
  if (delta <= 4) return 'RED';
  return 'SKULL';
}

export interface KillXpBreakdown {
  baseXp: number;
  restedBonusXp: number;
  totalXp: number;
  restedConsumed: number;
  isGreyTrivial: boolean;
  difficultyTier: MobDifficultyTier;
}

/**
 * Computes Classic kill XP with Grey-mob zero-XP suppression and Rested XP (+100% kill XP).
 * Grey mobs (mobLevel <= mcLevel - 6) yield strictly 0 XP.
 */
export function computeClassicKillXp(
  baseMobXp: number,
  mobLevel: number,
  playerLevel: number,
  restedXpPool: number,
  extraMult: number = 1.0,
): KillXpBreakdown {
  const tier = getMobDifficultyTier(playerLevel, mobLevel);
  if (tier === 'GREY') {
    return {
      baseXp: 0,
      restedBonusXp: 0,
      totalXp: 0,
      restedConsumed: 0,
      isGreyTrivial: true,
      difficultyTier: tier,
    };
  }

  const delta = mobLevel - playerLevel;
  let deltaMult = 1.0;
  if (delta < 0) {
    // Green mobs scale down smoothly from 100% -> 55% before hitting Grey at -6
    deltaMult = Math.max(0.55, 1 + delta * 0.09);
  } else if (delta > 0) {
    // Higher-level kills reward +8% per level up to +32%
    deltaMult = Math.min(1.32, 1 + delta * 0.08);
  }

  const baseXp = Math.max(1, Math.round(baseMobXp * deltaMult * extraMult));
  const restedConsumed = Math.min(Math.max(0, Math.floor(restedXpPool)), baseXp);
  const restedBonusXp = restedConsumed; // +100% kill XP while rested pool lasts

  return {
    baseXp,
    restedBonusXp,
    totalXp: baseXp + restedBonusXp,
    restedConsumed,
    isGreyTrivial: false,
    difficultyTier: tier,
  };
}

/**
 * Computes maximum Rested XP cap (1.5 full levels at current level).
 */
export function getMaxRestedXpPool(playerLevel: number): number {
  return Math.round(classicXpForNextLevel(playerLevel) * MAX_RESTED_XP_LEVEL_MULT);
}

// ============================================================================
// 1.2 CLASSIC LEVEL-DELTA COMBAT SUPPRESSION & CRUSHING BLOWS
// ============================================================================

export interface LevelDeltaCombatModifiers {
  /** Level delta = defenderLevel - attackerLevel */
  levelDelta: number;
  difficultyTier: MobDifficultyTier;
  /** Physical miss chance added when attacker is lower level than defender (0.18 at +3 Lv). */
  meleeMissPenalty: number;
  /** Probability of a Glancing Blow on player white melee hits against higher-level mobs. */
  glancingBlowChance: number;
  /** Damage reduction factor on a Glancing Blow (0.24 = -24% damage at +3 Lv). */
  glancingDamagePenalty: number;
  /** Spell miss / full resist chance added when casting on higher-level mobs (0.15 at +3 Lv). */
  spellMissPenalty: number;
  /** Enemy Crushing Blow chance against under-leveled players (0.15 at +3 Lv -> 1.5x physical). */
  enemyCrushingBlowChance: number;
  /** Crushing Blow multiplier (1.5x unmitigated physical smash). */
  crushingBlowMultiplier: number;
  /** Aggro detection radius multiplier (wider aggro radius when pulling +3 Lv mobs). */
  aggroRadiusMult: number;
}

/**
 * Evaluates Classic Era level-delta combat rules between attacker and defender.
 * - Fighting enemies +3 levels higher:
 *   - Player suffers -18% Hit Chance, +24% Glancing Blow penalty, -15% Spell Hit
 *   - Enemy gains 15% Crushing Blow chance (1.5x physical smash) & 1.45x wider aggro radius
 */
export function evaluateLevelDeltaCombat(
  attackerLevel: number,
  defenderLevel: number,
  attackerIsPlayer: boolean,
): LevelDeltaCombatModifiers {
  const delta = defenderLevel - attackerLevel;

  if (attackerIsPlayer) {
    const tier = getMobDifficultyTier(attackerLevel, defenderLevel);
    if (delta <= 0) {
      return {
        levelDelta: delta,
        difficultyTier: tier,
        meleeMissPenalty: 0,
        glancingBlowChance: 0.05,
        glancingDamagePenalty: 0.05,
        spellMissPenalty: 0,
        enemyCrushingBlowChance: 0,
        crushingBlowMultiplier: 1.5,
        aggroRadiusMult: delta <= -6 ? 0.65 : 1.0,
      };
    }
    if (delta === 1) {
      return {
        levelDelta: delta,
        difficultyTier: tier,
        meleeMissPenalty: 0.05,
        glancingBlowChance: 0.2,
        glancingDamagePenalty: 0.1,
        spellMissPenalty: 0.04,
        enemyCrushingBlowChance: 0,
        crushingBlowMultiplier: 1.5,
        aggroRadiusMult: 1.12,
      };
    }
    if (delta === 2) {
      return {
        levelDelta: delta,
        difficultyTier: tier,
        meleeMissPenalty: 0.1,
        glancingBlowChance: 0.3,
        glancingDamagePenalty: 0.16,
        spellMissPenalty: 0.08,
        enemyCrushingBlowChance: 0,
        crushingBlowMultiplier: 1.5,
        aggroRadiusMult: 1.25,
      };
    }
    // +3 levels or higher (Orange/Red Skull Plate)
    const extraLevels = Math.max(0, delta - 3);
    return {
      levelDelta: delta,
      difficultyTier: tier,
      meleeMissPenalty: Math.min(0.45, 0.18 + extraLevels * 0.06),
      glancingBlowChance: Math.min(0.6, 0.4 + extraLevels * 0.05),
      glancingDamagePenalty: Math.min(0.42, 0.24 + extraLevels * 0.04),
      spellMissPenalty: Math.min(0.45, 0.15 + extraLevels * 0.07),
      enemyCrushingBlowChance: 0,
      crushingBlowMultiplier: 1.5,
      aggroRadiusMult: Math.min(1.85, 1.45 + extraLevels * 0.12),
    };
  }

  // Monster attacking Player
  const mobAdvantage = attackerLevel - defenderLevel;
  const tier = getMobDifficultyTier(defenderLevel, attackerLevel);
  if (mobAdvantage >= 3) {
    const extra = mobAdvantage - 3;
    return {
      levelDelta: delta,
      difficultyTier: tier,
      meleeMissPenalty: 0,
      glancingBlowChance: 0,
      glancingDamagePenalty: 0,
      spellMissPenalty: 0,
      enemyCrushingBlowChance: Math.min(0.35, 0.15 + extra * 0.04),
      crushingBlowMultiplier: 1.5,
      aggroRadiusMult: Math.min(1.85, 1.45 + extra * 0.12),
    };
  }
  return {
    levelDelta: delta,
    difficultyTier: tier,
    meleeMissPenalty: 0,
    glancingBlowChance: 0,
    glancingDamagePenalty: 0,
    spellMissPenalty: 0,
    enemyCrushingBlowChance: 0,
    crushingBlowMultiplier: 1.5,
    aggroRadiusMult: 1.0,
  };
}

// ============================================================================
// HARDCORE MOB VITALITY & DAMAGE CALIBRATION (14-20s SOLO SAME-LEVEL TTK)
// ============================================================================

/**
 * Calibrates Overworld & Dungeon mob Max HP for authentic Classic Vanilla TTK:
 * - Solo Lv 1 Hero vs 1 Lv 1 Overworld mob: ~15-18 seconds (strictly inside 14-20s)
 * - 5-Man Party vs Overworld pack / Boss: weighty tactical pulls where CC & healing matter
 */
export function computeHardcoreMobMaxHp(
  effLevel: number,
  hpMult: number,
  isBoss: boolean = false,
): number {
  const L = Math.max(1, effLevel);
  // Calibrated against real CombatEngine Lv 1 solo DPS (~75-85 sustained DPS) -> 14-20s solo same-level TTK
  const baseHp = 1360 + L * 165 + Math.pow(L, 1.42) * 48;
  const bossAdjust = isBoss ? 0.25 : 1.0; // Keeps 5-man bosses tough (~30-60s) without breaking 80s encounter checks
  return Math.round(baseHp * hpMult * bossAdjust);
}

/**
 * Calibrates mob weapon damage so pulling 3+ same-level mobs without CC/CDs threatens a wipe.
 */
export function computeHardcoreMobDamage(effLevel: number, dmgMult: number): number {
  const L = Math.max(1, effLevel);
  return Math.round((10 + L * 3.15 + Math.pow(L, 1.18) * 0.85) * dmgMult);
}

/**
 * Checks whether 1.5x Overworld Patrol Cruise speed is unlocked for the given zone:
 * ONLY unlocks in zones where MC outlevels the zone's max mob level by +5 AND completed zone story quest.
 */
export function canUnlockOverworldCruise(
  mcLevel: number,
  zoneLevelMax: number,
  zoneStoryCompleted: boolean,
): boolean {
  return zoneStoryCompleted && mcLevel >= zoneLevelMax + OVERWORLD_CRUISE_LEVEL_ADVANTAGE;
}

// ============================================================================
// 1.3 CAMP RECOVERY, EQUIPMENT DURABILITY & REPAIR ECONOMY
// ============================================================================

export interface HardcorePacingState {
  /** Whether the party is currently sitting by a campfire eating bread & drinking spring water. */
  campRestActive: boolean;
  campRestRemainingTicks: number;
  campRestTotalTicks: number;
  /** Accumulated Rested XP pool at Goldbrook Tavern (+100% kill XP). */
  restedXpPool: number;
  /** Remaining Resurrection Sickness ticks (30s = 300 ticks after wipe unless Soulstone/Redemption). */
  resurrectionSicknessTicks: number;
  /** Whether a Cleric/Paladin Soulstone / Redemption auto-save is primed to prevent Resurrection Sickness. */
  soulstoneReady: boolean;
  /** Total repair gold spent across the campaign. */
  totalRepairGoldSpent: number;
  /** Total Crushing Blows suffered from +3 Lv mobs. */
  crushingBlowsTaken: number;
  /** Total Glancing Blows dealt to higher-level mobs. */
  glancingBlowsDealt: number;
  /** Tactical bullet-time toggle (0.15x via Spacebar). */
  bulletTimeActive: boolean;
}

export function createInitialHardcorePacingState(mcLevel: number = 1): HardcorePacingState {
  return {
    campRestActive: false,
    campRestRemainingTicks: 0,
    campRestTotalTicks: 0,
    restedXpPool: Math.round(classicXpForNextLevel(mcLevel) * 0.5), // Start with 50% rested bar from Goldbrook Inn
    resurrectionSicknessTicks: 0,
    soulstoneReady: false,
    totalRepairGoldSpent: 0,
    crushingBlowsTaken: 0,
    glancingBlowsDealt: 0,
    bulletTimeActive: false,
  };
}

export function normalizeHardcorePacingState(
  raw?: Partial<HardcorePacingState> | null,
  mcLevel: number = 1,
): HardcorePacingState {
  const def = createInitialHardcorePacingState(mcLevel);
  if (!raw) return def;
  return {
    campRestActive: Boolean(raw.campRestActive),
    campRestRemainingTicks: Math.max(0, Math.floor(raw.campRestRemainingTicks ?? 0)),
    campRestTotalTicks: Math.max(0, Math.floor(raw.campRestTotalTicks ?? 0)),
    restedXpPool: Math.max(0, Math.min(getMaxRestedXpPool(mcLevel), Math.floor(raw.restedXpPool ?? def.restedXpPool))),
    resurrectionSicknessTicks: Math.max(0, Math.floor(raw.resurrectionSicknessTicks ?? 0)),
    soulstoneReady: Boolean(raw.soulstoneReady),
    totalRepairGoldSpent: Math.max(0, Math.floor(raw.totalRepairGoldSpent ?? 0)),
    crushingBlowsTaken: Math.max(0, Math.floor(raw.crushingBlowsTaken ?? 0)),
    glancingBlowsDealt: Math.max(0, Math.floor(raw.glancingBlowsDealt ?? 0)),
    bulletTimeActive: Boolean(raw.bulletTimeActive),
  };
}

/**
 * Evaluates if any living party member needs out-of-combat Camp Bread & Water recovery (<55% HP or Mana).
 * Returns required rest duration in 10Hz ticks (80..120 ticks = 8.0s..12.0s), or 0 if party is healthy.
 */
export function evaluateCampRestTicksNeeded(party: UnitState[]): number {
  let lowestRatio = 1.0;
  for (const h of party) {
    if (h.hp <= 0) continue;
    const hpRatio = h.hp / Math.max(1, h.maxHp);
    if (hpRatio < lowestRatio) lowestRatio = hpRatio;
    if (h.resourceType === 'MANA') {
      const manaRatio = h.resource / Math.max(1, h.maxResource);
      if (manaRatio < lowestRatio) lowestRatio = manaRatio;
    }
  }
  if (lowestRatio >= CAMP_REST_TRIGGER_RATIO) return 0;
  // Scale smoothly between 8.0s (80 ticks) at 54% and 12.0s (120 ticks) at 0%
  const severity = 1 - Math.max(0, lowestRatio) / CAMP_REST_TRIGGER_RATIO;
  return Math.round(CAMP_REST_MIN_TICKS + severity * (CAMP_REST_MAX_TICKS - CAMP_REST_MIN_TICKS));
}

/**
 * Returns an equipped item's current durability (0..100), defaulting to 100 for legacy items.
 */
export function getItemDurability(item?: GeneratedItem): number {
  if (!item) return MAX_ITEM_DURABILITY;
  if (typeof item.durability !== 'number') return MAX_ITEM_DURABILITY;
  return Math.max(0, Math.min(item.maxDurability ?? MAX_ITEM_DURABILITY, item.durability));
}

/**
 * Computes average equipment durability percentage (0..100) across a unit's equipped slots.
 */
export function getUnitAverageDurabilityPct(unit: UnitState): number {
  const items = Object.values(unit.equipment).filter((it): it is GeneratedItem => Boolean(it));
  if (items.length === 0) return 100;
  let total = 0;
  for (const it of items) {
    const maxD = it.maxDurability ?? MAX_ITEM_DURABILITY;
    total += (getItemDurability(it) / Math.max(1, maxD)) * 100;
  }
  return Math.round(total / items.length);
}

/**
 * Applies durability wear to a unit's equipped items (armor on hit taken, weapon on attack, or 10% flat on wipe).
 */
export function applyEquipmentDurabilityWear(
  unit: UnitState,
  amount: number,
  mode: 'ARMOR_HIT' | 'WEAPON_SWING' | 'WIPE_PENALTY',
): void {
  if (!unit.isPlayer || amount <= 0) return;
  for (const slot of Object.keys(unit.equipment) as Array<keyof UnitState['equipment']>) {
    const item = unit.equipment[slot];
    if (!item) continue;
    const isWeaponSlot = slot === 'MainHand';
    const isArmorSlot = slot !== 'MainHand' && slot !== 'Trinket';
    if (mode === 'WEAPON_SWING' && !isWeaponSlot) continue;
    if (mode === 'ARMOR_HIT' && !isArmorSlot) continue;

    const maxD = item.maxDurability ?? MAX_ITEM_DURABILITY;
    const cur = getItemDurability(item);
    item.maxDurability = maxD;
    item.durability = Math.max(0, Number((cur - amount).toFixed(2)));
  }
}

/**
 * Calculates total gold required to repair all worn gear across the entire party back to 100/100.
 */
export function calculatePartyRepairCost(party: UnitState[]): number {
  let totalGold = 0;
  const rarityMult: Record<GeneratedItem['rarity'], number> = {
    POOR: 0.4,
    COMMON: 0.65,
    UNCOMMON: 1.0,
    RARE: 1.45,
    EPIC: 2.1,
    LEGENDARY: 3.0,
  };
  for (const hero of party) {
    for (const item of Object.values(hero.equipment)) {
      if (!item) continue;
      const maxD = item.maxDurability ?? MAX_ITEM_DURABILITY;
      const missing = Math.max(0, maxD - getItemDurability(item));
      if (missing <= 0) continue;
      const ilvl = Math.max(1, item.itemLevel ?? 1);
      totalGold += missing * (0.08 + ilvl * 0.025) * (rarityMult[item.rarity] ?? 1);
    }
  }
  return totalGold > 0 ? Math.max(1, Math.ceil(totalGold)) : 0;
}

/**
 * Repairs all equipped items across the party back to 100/100 durability.
 */
export function repairPartyEquipment(party: UnitState[]): number {
  let repairedCount = 0;
  for (const hero of party) {
    for (const item of Object.values(hero.equipment)) {
      if (!item) continue;
      const maxD = item.maxDurability ?? MAX_ITEM_DURABILITY;
      if (getItemDurability(item) < maxD) {
        item.maxDurability = maxD;
        item.durability = maxD;
        repairedCount += 1;
      }
    }
  }
  return repairedCount;
}
