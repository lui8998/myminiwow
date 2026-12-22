import { CLASSES } from './data/classes';
import { SANCTUARY_FLASKS } from './data/journey';
import type { AggregatedRaidBuffModifiers } from './manualCommandQueue';
import {
  classicXpForNextLevel,
  getItemDurability,
  RESURRECTION_SICKNESS_STAT_PENALTY,
} from './systems/hardcorePacing';
import {
  getEffectiveThreat,
  getPullThresholdForUnit,
  isUnitIncapacitated,
} from './systems/tacticalAI';
import type { PartyRunewordAuras, UnitEngravingModifiers } from './titanRelicsEngine';
import type {
  ActiveWorldBuff,
  ClassId,
  GeneratedItem,
  GuildBonuses,
  PrimaryStats,
  TalentDef,
  UnitState,
} from './types';

export interface DerivedStats {
  maxHp: number;
  maxResource: number;
  attackPower: number;
  spellPower: number;
  meleeCritChance: number;
  spellCritChance: number;
  dodgeChance: number;
  parryChance: number;
  blockChance: number;
  armor: number;
  damageMult: number;
  healMult: number;
  threatMult: number;
  hasteMult: number;
  manaRegenPerTickFSR: number;
  manaRegenPerTickInCast: number;
  rageGainMult: number;
}

export function xpForLevel(level: number): number {
  return classicXpForNextLevel(level);
}

/**
 * Classic Armor Mitigation formula:
 * DR = armor / (armor + 400 + 85 * attackerLevel), capped at 0.75.
 */
export function calculateArmorDR(armor: number, attackerLevel: number): number {
  const safeArmor = Math.max(0, armor);
  const denom = safeArmor + 400 + 85 * Math.max(1, attackerLevel);
  if (denom <= 0) return 0;
  return Math.min(0.75, safeArmor / denom);
}

const TALENT_BY_ID: Record<string, TalentDef> = {};
for (const classDef of Object.values(CLASSES)) {
  for (const t of classDef.talents) {
    TALENT_BY_ID[t.id] = t;
  }
}

export function aggregateTalents(unit: UnitState) {
  const totals = {
    staminaPct: 0,
    strengthPct: 0,
    agilityPct: 0,
    intellectPct: 0,
    spiritPct: 0,
    armorPct: 0,
    damagePct: 0,
    healPct: 0,
    critPct: 0,
    threatPct: 0,
    manaRegenPct: 0,
    rageGainPct: 0,
  };
  if (!unit.isPlayer || !unit.classId) return totals;

  for (const talentId in unit.talents) {
    const ranks = unit.talents[talentId];
    if (ranks <= 0) continue;
    const def = TALENT_BY_ID[talentId];
    if (!def) continue;
    const e = def.effects;
    if (e.staminaPct) totals.staminaPct += e.staminaPct * ranks;
    if (e.strengthPct) totals.strengthPct += e.strengthPct * ranks;
    if (e.agilityPct) totals.agilityPct += e.agilityPct * ranks;
    if (e.intellectPct) totals.intellectPct += e.intellectPct * ranks;
    if (e.spiritPct) totals.spiritPct += e.spiritPct * ranks;
    if (e.armorPct) totals.armorPct += e.armorPct * ranks;
    if (e.damagePct) totals.damagePct += e.damagePct * ranks;
    if (e.healPct) totals.healPct += e.healPct * ranks;
    if (e.critPct) totals.critPct += e.critPct * ranks;
    if (e.threatPct) totals.threatPct += e.threatPct * ranks;
    if (e.manaRegenPct) totals.manaRegenPct += e.manaRegenPct * ranks;
    if (e.rageGainPct) totals.rageGainPct += e.rageGainPct * ranks;
  }
  return totals;
}

const FLASK_BY_ID = Object.fromEntries(SANCTUARY_FLASKS.map((f) => [f.id, f]));

/**
 * Computes a weighted power score for an item relative to a hero's class for smart Auto-Equip.
 */
export function scoreItemForClass(item: GeneratedItem, classId: ClassId): number {
  const s = item.stats;
  const e = item.enchantStats ?? {};
  const sta = (s.stamina ?? 0) + (e.stamina ?? 0);
  const str = (s.strength ?? 0) + (e.strength ?? 0);
  const agi = (s.agility ?? 0) + (e.agility ?? 0);
  const int = (s.intellect ?? 0) + (e.intellect ?? 0);
  const spi = (s.spirit ?? 0) + (e.spirit ?? 0);
  const arm = (s.armor ?? 0) + (e.armor ?? 0);
  const wd = item.weaponDamage ?? 0;

  let score = 0;
  if (classId === 'VANGUARD') {
    score = sta * 3.0 + str * 2.4 + arm * 0.25 + agi * 0.8 + wd * 2.2;
  } else if (classId === 'DAWNBRINGER') {
    score = sta * 2.8 + str * 2.2 + int * 1.9 + arm * 0.25 + spi * 1.1 + wd * 2.1;
  } else if (classId === 'CLERIC') {
    score = int * 2.8 + spi * 2.6 + sta * 1.4 + wd * 1.1;
  } else if (classId === 'ARCANIST') {
    score = int * 3.4 + spi * 1.4 + sta * 1.1 + wd * 1.3;
  } else if (classId === 'WILDSTALKER') {
    score = agi * 3.4 + sta * 1.4 + str * 1.0 + wd * 2.6;
  } else {
    score = agi * 3.2 + str * 1.5 + sta * 1.3 + wd * 2.5;
  }
  if (item.proc) score += 18;
  return score;
}

/**
 * Recomputes a unit's primary and derived stats from base stats, equipment, enchants,
 * buffs, flasks, talents, guild bonuses, and active 5-man Raid Buffs.
 */
export function computeUnitStats(
  unit: UnitState,
  activeWorldBuffs?: ActiveWorldBuff[],
  guildBonuses?: GuildBonuses,
  raidBuffs?: AggregatedRaidBuffModifiers,
  engravingMods?: UnitEngravingModifiers,
  runewordAuras?: PartyRunewordAuras,
  resurrectionSicknessActive: boolean = false,
): { primary: PrimaryStats; derived: DerivedStats; weaponDamage: number } {
  const primary: PrimaryStats = {
    stamina: unit.baseStats.stamina,
    strength: unit.baseStats.strength,
    agility: unit.baseStats.agility,
    intellect: unit.baseStats.intellect,
    spirit: unit.baseStats.spirit,
    armor: unit.baseStats.armor,
  };

  let weaponDamage = unit.isPlayer ? 8 + unit.level * 2.4 : unit.weaponDamage;
  let itemThreatPct = 0;
  let itemCritPct = 0;
  let hasShield = false;

  for (const slot in unit.equipment) {
    const item = unit.equipment[slot as keyof typeof unit.equipment];
    if (!item) continue;
    // Broken equipment (0/100 durability) loses 50% of its stats & weapon power until repaired
    const durFactor = unit.isPlayer && getItemDurability(item) <= 0 ? 0.5 : 1.0;
    if (item.stats.stamina) primary.stamina += Math.round(item.stats.stamina * durFactor);
    if (item.stats.strength) primary.strength += Math.round(item.stats.strength * durFactor);
    if (item.stats.agility) primary.agility += Math.round(item.stats.agility * durFactor);
    if (item.stats.intellect) primary.intellect += Math.round(item.stats.intellect * durFactor);
    if (item.stats.spirit) primary.spirit += Math.round(item.stats.spirit * durFactor);
    if (item.stats.armor) primary.armor += Math.round(item.stats.armor * durFactor);
    if (item.enchantStats) {
      if (item.enchantStats.stamina) primary.stamina += Math.round(item.enchantStats.stamina * durFactor);
      if (item.enchantStats.strength) primary.strength += Math.round(item.enchantStats.strength * durFactor);
      if (item.enchantStats.agility) primary.agility += Math.round(item.enchantStats.agility * durFactor);
      if (item.enchantStats.intellect) primary.intellect += Math.round(item.enchantStats.intellect * durFactor);
      if (item.enchantStats.spirit) primary.spirit += Math.round(item.enchantStats.spirit * durFactor);
      if (item.enchantStats.armor) primary.armor += Math.round(item.enchantStats.armor * durFactor);
    }
    if (item.slot === 'MainHand' && item.weaponDamage) {
      weaponDamage = Math.max(1, Math.round(item.weaponDamage * durFactor));
    }
    if (item.slot === 'OffHand' && item.visualStyle === 'SHIELD') {
      hasShield = true;
    }
    if (item.proc?.threatBonusPct) itemThreatPct += item.proc.threatBonusPct;
    if (item.proc?.critBonusPct) itemCritPct += item.proc.critBonusPct;
  }

  let buffDodge = 0;
  let buffThreatMult = 1;
  for (const buff of unit.buffs) {
    if (buff.statModifiers) {
      if (buff.statModifiers.stamina) primary.stamina += buff.statModifiers.stamina;
      if (buff.statModifiers.strength) primary.strength += buff.statModifiers.strength;
      if (buff.statModifiers.agility) primary.agility += buff.statModifiers.agility;
      if (buff.statModifiers.intellect) primary.intellect += buff.statModifiers.intellect;
      if (buff.statModifiers.spirit) primary.spirit += buff.statModifiers.spirit;
      if (buff.statModifiers.armor) primary.armor += buff.statModifiers.armor;
    }
    if (buff.dodgeBonus) buffDodge += buff.dodgeBonus;
    if (buff.threatMult) buffThreatMult *= buff.threatMult;
  }

  let flaskHpPct = 0;
  let flaskArmorPct = 0;
  let flaskDmgPct = 0;
  let flaskHealPct = 0;
  let flaskCritPct = 0;
  if (unit.isPlayer && activeWorldBuffs && activeWorldBuffs.length > 0) {
    for (const wb of activeWorldBuffs) {
      if (wb.remainingTicks <= 0) continue;
      const fDef = FLASK_BY_ID[wb.flaskId];
      if (!fDef) continue;
      if (fDef.maxHpPct) flaskHpPct += fDef.maxHpPct;
      if (fDef.armorPct) flaskArmorPct += fDef.armorPct;
      if (fDef.damagePct) flaskDmgPct += fDef.damagePct;
      if (fDef.healPct) flaskHealPct += fDef.healPct;
      if (fDef.critPct) flaskCritPct += fDef.critPct;
    }
  }

  const rbAll = unit.isPlayer ? (raidBuffs?.allPrimaryPct ?? 0) : 0;
  const rbSta = unit.isPlayer ? (raidBuffs?.staminaPct ?? 0) : 0;
  const rbInt = unit.isPlayer ? (raidBuffs?.intellectPct ?? 0) : 0;
  const rbAp = unit.isPlayer ? (raidBuffs?.apPct ?? 0) : 0;
  const rbCrit = unit.isPlayer ? (raidBuffs?.critPct ?? 0) : 0;
  const rbManaRegen = unit.isPlayer ? (raidBuffs?.manaRegenPct ?? 0) : 0;
  const rbHaste = unit.isPlayer ? (raidBuffs?.hastePct ?? 0) : 0;

  const enigmaPct = unit.isPlayer ? (engravingMods?.enigmaStatsPct ?? 0) : 0;
  const engArmorMult = unit.isPlayer ? (engravingMods?.armorMult ?? 1) : 1;
  const exileArmorPct = unit.isPlayer ? (runewordAuras?.exilePartyArmorPct ?? 0) : 0;
  const battleOrdersPct = unit.isPlayer ? (runewordAuras?.battleOrdersHpManaPct ?? 0) : 0;
  const fanHastePct = unit.isPlayer ? (runewordAuras?.fanaticismHastePct ?? 0) : 0;
  const fanPhysDmgPct = unit.isPlayer ? (runewordAuras?.fanaticismPhysDmgPct ?? 0) : 0;

  const resPenaltyMult =
    unit.isPlayer && resurrectionSicknessActive ? 1 - RESURRECTION_SICKNESS_STAT_PENALTY : 1.0;

  const t = aggregateTalents(unit);
  primary.stamina = Math.round(primary.stamina * (1 + (t.staminaPct + rbAll + rbSta + enigmaPct) / 100) * resPenaltyMult);
  primary.strength = Math.round(primary.strength * (1 + (t.strengthPct + rbAll + enigmaPct) / 100) * resPenaltyMult);
  primary.agility = Math.round(primary.agility * (1 + (t.agilityPct + rbAll + enigmaPct) / 100) * resPenaltyMult);
  primary.intellect = Math.round(primary.intellect * (1 + (t.intellectPct + rbAll + rbInt + enigmaPct) / 100) * resPenaltyMult);
  primary.spirit = Math.round(primary.spirit * (1 + (t.spiritPct + rbAll + enigmaPct) / 100) * resPenaltyMult);
  primary.armor = Math.round(
    primary.armor * (1 + (t.armorPct + flaskArmorPct + exileArmorPct) / 100) * engArmorMult * resPenaltyMult,
  );

  const guildCombatPct = unit.isPlayer ? (guildBonuses?.combatPowerPct ?? 0) : 0;

  const baseHpFloor = unit.isPlayer ? 80 + unit.level * 12 : unit.maxHp;
  const maxHp = unit.isPlayer
    ? Math.round(
        (baseHpFloor + primary.stamina * 10) *
          (1 + (flaskHpPct + guildCombatPct + battleOrdersPct) / 100),
      )
    : unit.maxHp;

  let maxResource = 100;
  if (unit.resourceType === 'MANA') {
    const classBase = unit.classId ? CLASSES[unit.classId].maxResourceBase : 100;
    maxResource = Math.round((classBase + primary.intellect * 15) * (1 + battleOrdersPct / 100));
  } else {
    maxResource = 100;
  }

  const baseAttackPower =
    unit.classId === 'SHADOWBLADE' || unit.classId === 'WILDSTALKER'
      ? primary.agility * 2.15 + primary.strength * 1.05
      : primary.strength * 2.0 + primary.agility * 0.8;
  const armorToApBonus =
    unit.isPlayer && engravingMods && engravingMods.armorToApRatio > 0
      ? primary.armor * engravingMods.armorToApRatio
      : 0;
  const attackPower = (baseAttackPower + armorToApBonus) * (1 + rbAp / 100);

  const spellPower = primary.intellect * 1.9 + primary.spirit * 0.4;

  const engCritPct = unit.isPlayer ? (engravingMods?.critBonusPct ?? 0) : 0;
  const meleeCritChance = Math.min(
    0.75,
    0.06 +
      primary.agility * 0.0045 +
      (t.critPct + itemCritPct + flaskCritPct + rbCrit + engCritPct) / 100,
  );
  const spellCritChance = Math.min(
    0.75,
    0.05 +
      primary.intellect * 0.004 +
      (t.critPct + itemCritPct + flaskCritPct + rbCrit + engCritPct) / 100,
  );
  const dodgeChance = Math.min(
    0.65,
    0.04 + primary.agility * 0.003 + buffDodge + (unit.isPlayer ? (engravingMods?.enigmaDodgeBonus ?? 0) : 0),
  );
  const parryChance =
    unit.role === 'TANK' || unit.classId === 'SHADOWBLADE'
      ? Math.min(0.48, 0.05 + primary.strength * 0.0012 + (unit.isPlayer ? (engravingMods?.parryBonus ?? 0) : 0))
      : 0;
  const blockChance = hasShield
    ? Math.min(0.65, 0.1 + primary.strength * 0.0015 + (unit.isPlayer ? (engravingMods?.blockBonus ?? 0) : 0))
    : 0;

  const stanceThreatMult =
    unit.classId === 'VANGUARD' || unit.classId === 'DAWNBRINGER'
      ? engravingMods?.roleOverride === 'DPS' || engravingMods?.roleOverride === 'HEALER'
        ? 1.0
        : 1.85
      : 1.0;
  const engThreatMult = unit.isPlayer ? (engravingMods?.threatMult ?? 1) : 1;
  const threatMult = Math.max(
    0.3,
    stanceThreatMult * buffThreatMult * engThreatMult * (1 + (t.threatPct + itemThreatPct) / 100),
  );

  const manaRegenPerSecFSR =
    (6 + primary.spirit * 0.65) * (1 + (t.manaRegenPct + rbManaRegen) / 100);
  const manaRegenPerTickFSR = manaRegenPerSecFSR / 10;
  const manaRegenPerTickInCast = manaRegenPerTickFSR * 0.22;

  const engHastePct = unit.isPlayer ? (engravingMods?.attackSpeedBonusPct ?? 0) : 0;
  const rangedMult = unit.isPlayer && unit.classId === 'WILDSTALKER' ? (engravingMods?.rangedDmgMult ?? 1) : 1;

  return {
    primary,
    weaponDamage,
    derived: {
      maxHp,
      maxResource,
      attackPower,
      spellPower,
      meleeCritChance,
      spellCritChance,
      dodgeChance,
      parryChance,
      blockChance,
      armor: primary.armor,
      damageMult: (1 + (t.damagePct + flaskDmgPct + guildCombatPct + fanPhysDmgPct) / 100) * rangedMult,
      healMult: 1 + (t.healPct + flaskHealPct + guildCombatPct) / 100,
      threatMult,
      hasteMult: 1 + (rbHaste + engHastePct + fanHastePct) / 100,
      manaRegenPerTickFSR,
      manaRegenPerTickInCast,
      rageGainMult: 1 + t.rageGainPct / 100,
    },
  };
}

export function distanceXZ(a: { x: number; z: number }, b: { x: number; z: number }): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.hypot(dx, dz);
}

/**
 * Sticky Aggro evaluation (Classic 110% melee / 130% ranged rule + Fade suppression).
 */
export function resolveStickyAggroTarget(enemy: UnitState, livingPlayers: UnitState[]): string | null {
  if (livingPlayers.length === 0) return null;

  const byId = new Map<string, UnitState>();
  for (const p of livingPlayers) byId.set(p.id, p);

  // Incapacitated enemies (Polymorph / Sap / Freezing Trap) stay asleep and do not switch targets
  if (isUnitIncapacitated(enemy)) {
    return enemy.currentTargetId && byId.has(enemy.currentTargetId) ? enemy.currentTargetId : null;
  }

  if (enemy.tauntedByUnitId && (enemy.tauntRemainingTicks ?? 0) > 0) {
    if (byId.has(enemy.tauntedByUnitId)) {
      return enemy.tauntedByUnitId;
    }
  }

  const currentId = enemy.currentTargetId && byId.has(enemy.currentTargetId) ? enemy.currentTargetId : null;

  if (!currentId) {
    let bestId: string | null = null;
    let bestThreat = -1;
    for (const p of livingPlayers) {
      const th = getEffectiveThreat(enemy, p);
      if (th > bestThreat) {
        bestThreat = th;
        bestId = p.id;
      }
    }
    if (bestThreat > 0 && bestId) return bestId;
    const tank = livingPlayers.find((p) => p.role === 'TANK');
    return tank ? tank.id : livingPlayers[0].id;
  }

  const currentPlayer = byId.get(currentId)!;
  const currentThreat = getEffectiveThreat(enemy, currentPlayer);
  let winnerId = currentId;
  let winnerThreat = currentThreat;

  for (const p of livingPlayers) {
    if (p.id === currentId) continue;
    const th = getEffectiveThreat(enemy, p);
    const thresholdMult = getPullThresholdForUnit(enemy, p);
    if (th > currentThreat * thresholdMult && th > winnerThreat) {
      winnerId = p.id;
      winnerThreat = th;
    }
  }

  return winnerId;
}

export function calculateDamageThreat(
  damage: number,
  unitThreatMult: number,
  skillThreatMult: number = 1,
  flatBonusThreat: number = 0,
): number {
  return Math.max(0, Math.round(damage * unitThreatMult * skillThreatMult + flatBonusThreat));
}

export function calculateHealThreatPerEnemy(effectiveHeal: number, engagedEnemyCount: number): number {
  if (effectiveHeal <= 0 || engagedEnemyCount <= 0) return 0;
  return (effectiveHeal * 0.5) / engagedEnemyCount;
}
