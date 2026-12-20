/**
 * Chronicles of Dawnshire — Titan Relics Engine (Pure TypeScript, Zero DOM/Three/React)
 * Integrates:
 *  1) 18 Season of Discovery Cross-Role Engravings (CHEST / HANDS / CLOAK)
 *  2) 12 Drop Runes + 12 Diablo II x Warcraft Socketed Base Runewords + Party Auras
 *  3) 2 Legendary Weapon Cross-Dungeon Epic Quest Chains (Stormseeker & Sulfuron)
 */

import {
  ENGRAVING_BY_ID,
  SOD_ENGRAVINGS,
  type ClassId as ContentClassId,
  type EngravingDef,
  type EngravingSlot,
  type RoleId,
} from './content/engravings';
import { LEGENDARY_WEAPON_CHAINS, type LegendaryQuestChainDef } from './content/legendaryQuests';
import {
  matchRuneword,
  RUNE_STONES,
  RUNEWORDS,
  type BaseItemCategory,
  type RuneId,
  type RunewordDef,
} from './content/runewords';
import type { SeededRNG } from './rng';
import type {
  ClassId,
  EquipSlot,
  GeneratedItem,
  PrimaryStats,
  UnitState,
} from './types';

export type { BaseItemCategory, EngravingSlot, RuneId };

export interface SocketedBaseItem {
  id: string;
  name: string;
  zhName: string;
  rarity: 'COMMON' | 'SUPERIOR';
  category: BaseItemCategory;
  equipSlot: EquipSlot;
  visualStyle: GeneratedItem['visualStyle'];
  sockets: 2 | 3 | 4;
  itemLevel: number;
  baseWeaponDamage?: number;
  baseArmor?: number;
}

export interface LegendaryQuestProgress {
  chainId: string;
  stepProgress: Record<string, number>;
  stepCompleted: [boolean, boolean, boolean];
  forged: boolean;
  sulfuronVariant?: 'PHYSICAL' | 'SPELL';
}

export interface TitanRelicsState {
  unlockedEngravingIds: string[];
  equippedEngravingsByUnit: Record<string, Partial<Record<EngravingSlot, string>>>;
  runeInventory: Record<RuneId, number>;
  socketedBases: SocketedBaseItem[];
  craftedRunewordIds: string[];
  legendaryQuests: Record<string, LegendaryQuestProgress>;
}

export interface UnitEngravingModifiers {
  activeIds: string[];
  roleOverride?: RoleId;
  threatMult: number;
  armorMult: number;
  attackSpeedBonusPct: number;
  physicalDrPct: number;
  critBonusPct: number;
  parryBonus: number;
  blockBonus: number;
  armorToApRatio: number;
  rangedDmgMult: number;
  arcaneDmgToHealRatio: number;
  shadowDmgToPartyHealRatio: number;
  shadowDmgToPartyManaRatio: number;
  holyBlockSplashApCoeff: number;
  riposteAoeApCoeff: number;
  beaconTransferRatio: number;
  igniteBurnPct: number;
  grantsTaunt: boolean;
  enigmaStatsPct: number;
  enigmaDodgeBonus: number;
}

export interface PartyRunewordAuras {
  activeRunewordIds: string[];
  activeAuraIds: string[];
  meditationManaPctPerSec: number;
  convictionEnemyDmgAmp: number;
  convictionEnemyArmorReduction: number;
  battleOrdersHpManaPct: number;
  fanaticismHastePct: number;
  fanaticismPhysDmgPct: number;
  oakSageDamageTakenReduction: number;
  exilePartyArmorPct: number;
  exileLifeTapChance: number;
}

const LEGACY_TO_CONTENT_CLASS: Record<ClassId, ContentClassId> = {
  DAWNBRINGER: 'PALADIN',
  VANGUARD: 'WARRIOR',
  CLERIC: 'PRIEST',
  ARCANIST: 'MAGE',
  SHADOWBLADE: 'ROGUE',
  WILDSTALKER: 'RANGER',
};

const CONTENT_TO_LEGACY_CLASS: Record<ContentClassId, ClassId> = {
  PALADIN: 'DAWNBRINGER',
  WARRIOR: 'VANGUARD',
  PRIEST: 'CLERIC',
  MAGE: 'ARCANIST',
  ROGUE: 'SHADOWBLADE',
  RANGER: 'WILDSTALKER',
};

export function toContentClassId(classId: ClassId): ContentClassId {
  return LEGACY_TO_CONTENT_CLASS[classId];
}

export function fromContentClassId(classId: ContentClassId): ClassId {
  return CONTENT_TO_LEGACY_CLASS[classId];
}

export function createEmptyRuneInventory(): Record<RuneId, number> {
  return {
    EL: 0,
    TIR: 0,
    TAL: 0,
    SOL: 0,
    SHAEL: 0,
    DOL: 0,
    HEL: 0,
    UM: 0,
    VEX: 0,
    OHM: 0,
    LO: 0,
    JAH: 0,
  };
}

export function createStarterSocketedBases(): SocketedBaseItem[] {
  return [
    {
      id: 'base-starter-staff-4os',
      name: 'Superior Gnarled Battle Staff (4os)',
      zhName: '超强苍老战杖 (4孔)',
      rarity: 'SUPERIOR',
      category: 'STAFF',
      equipSlot: 'MainHand',
      visualStyle: 'STAFF',
      sockets: 4,
      itemLevel: 20,
      baseWeaponDamage: 26,
    },
    {
      id: 'base-starter-shield-2os',
      name: 'Superior Ironclad Heater Shield (2os)',
      zhName: '超强铁壁筝盾 (2孔)',
      rarity: 'SUPERIOR',
      category: 'SHIELD',
      equipSlot: 'OffHand',
      visualStyle: 'SHIELD',
      sockets: 2,
      itemLevel: 18,
      baseArmor: 190,
    },
    {
      id: 'base-starter-sword-3os',
      name: 'Superior Crystal Longsword (3os)',
      zhName: '超强水晶长剑 (3孔)',
      rarity: 'SUPERIOR',
      category: 'SWORD_1H',
      equipSlot: 'MainHand',
      visualStyle: 'SWORD',
      sockets: 3,
      itemLevel: 18,
      baseWeaponDamage: 24,
    },
    {
      id: 'base-starter-chest-3os',
      name: 'Superior Archon Plate (3os)',
      zhName: '超强执政官铠甲 (3孔)',
      rarity: 'SUPERIOR',
      category: 'CHEST_ARMOR',
      equipSlot: 'Chest',
      visualStyle: 'ARMOR',
      sockets: 3,
      itemLevel: 38,
      baseArmor: 340,
    },
    {
      id: 'base-starter-shield-4os',
      name: 'Superior Sacred Targe (4os)',
      zhName: '超强神圣小盾 (4孔)',
      rarity: 'SUPERIOR',
      category: 'SHIELD',
      equipSlot: 'OffHand',
      visualStyle: 'SHIELD',
      sockets: 4,
      itemLevel: 38,
      baseArmor: 310,
    },
  ];
}

export function createInitialTitanRelicsState(): TitanRelicsState {
  // Unlock all 6 flagship cross-role CHEST engravings at start so players can immediately
  // experience Rogue Tank, Chrono Mage Healer, Void Priest Tank, Gladiator Warrior, etc.
  const starterUnlocked = SOD_ENGRAVINGS.filter((e) => e.slot === 'CHEST').map((e) => e.id);

  const runeInventory = createEmptyRuneInventory();
  runeInventory.EL = 2;
  runeInventory.TIR = 3;
  runeInventory.TAL = 2;
  runeInventory.SOL = 2;
  runeInventory.SHAEL = 1;
  runeInventory.DOL = 1;

  const legendaryQuests: Record<string, LegendaryQuestProgress> = {};
  for (const chain of LEGENDARY_WEAPON_CHAINS) {
    const stepProgress: Record<string, number> = {};
    for (const st of chain.steps) {
      if (st.requiredItems) {
        for (const req of st.requiredItems) {
          stepProgress[req.itemId] = 0;
        }
      }
    }
    legendaryQuests[chain.id] = {
      chainId: chain.id,
      stepProgress,
      stepCompleted: [false, false, false],
      forged: false,
      sulfuronVariant: chain.id === 'LEG_CHAIN_SULFURON_CATACLYSM' ? 'PHYSICAL' : undefined,
    };
  }

  return {
    unlockedEngravingIds: starterUnlocked,
    equippedEngravingsByUnit: {},
    runeInventory,
    socketedBases: createStarterSocketedBases(),
    craftedRunewordIds: [],
    legendaryQuests,
  };
}

export function normalizeTitanRelicsState(raw?: Partial<TitanRelicsState> | null): TitanRelicsState {
  const def = createInitialTitanRelicsState();
  if (!raw) return def;

  const unlockedSet = new Set<string>(def.unlockedEngravingIds);
  if (Array.isArray(raw.unlockedEngravingIds)) {
    for (const id of raw.unlockedEngravingIds) {
      if (ENGRAVING_BY_ID[id]) unlockedSet.add(id);
    }
  }

  const runeInventory = createEmptyRuneInventory();
  if (raw.runeInventory) {
    for (const r of RUNE_STONES) {
      const val = raw.runeInventory[r.id];
      runeInventory[r.id] = typeof val === 'number' && val >= 0 ? Math.floor(val) : 0;
    }
  } else {
    Object.assign(runeInventory, def.runeInventory);
  }

  const legendaryQuests: Record<string, LegendaryQuestProgress> = {};
  for (const chain of LEGENDARY_WEAPON_CHAINS) {
    const saved = raw.legendaryQuests?.[chain.id];
    const base = def.legendaryQuests[chain.id];
    if (saved) {
      legendaryQuests[chain.id] = {
        chainId: chain.id,
        stepProgress: { ...base.stepProgress, ...(saved.stepProgress ?? {}) },
        stepCompleted: [
          Boolean(saved.stepCompleted?.[0]),
          Boolean(saved.stepCompleted?.[1]),
          Boolean(saved.stepCompleted?.[2]),
        ],
        forged: Boolean(saved.forged),
        sulfuronVariant:
          chain.id === 'LEG_CHAIN_SULFURON_CATACLYSM'
            ? saved.sulfuronVariant === 'SPELL'
              ? 'SPELL'
              : 'PHYSICAL'
            : undefined,
      };
    } else {
      legendaryQuests[chain.id] = base;
    }
  }

  return {
    unlockedEngravingIds: Array.from(unlockedSet),
    equippedEngravingsByUnit: raw.equippedEngravingsByUnit
      ? JSON.parse(JSON.stringify(raw.equippedEngravingsByUnit))
      : {},
    runeInventory,
    socketedBases:
      Array.isArray(raw.socketedBases) && raw.socketedBases.length > 0
        ? raw.socketedBases.map((b) => ({ ...b }))
        : def.socketedBases,
    craftedRunewordIds: Array.isArray(raw.craftedRunewordIds) ? [...raw.craftedRunewordIds] : [],
    legendaryQuests,
  };
}

export function getUnitEquippedEngravings(
  state: TitanRelicsState,
  unitId: string,
): EngravingDef[] {
  const slots = state.equippedEngravingsByUnit[unitId];
  if (!slots) return [];
  const res: EngravingDef[] = [];
  for (const slot of ['CHEST', 'HANDS', 'CLOAK'] as const) {
    const id = slots[slot];
    if (id && ENGRAVING_BY_ID[id]) {
      res.push(ENGRAVING_BY_ID[id]);
    }
  }
  return res;
}

export function computeUnitEngravingModifiers(
  state: TitanRelicsState | undefined,
  unit: UnitState,
): UnitEngravingModifiers {
  const mods: UnitEngravingModifiers = {
    activeIds: [],
    threatMult: 1,
    armorMult: 1,
    attackSpeedBonusPct: 0,
    physicalDrPct: 0,
    critBonusPct: 0,
    parryBonus: 0,
    blockBonus: 0,
    armorToApRatio: 0,
    rangedDmgMult: 1,
    arcaneDmgToHealRatio: 0,
    shadowDmgToPartyHealRatio: 0,
    shadowDmgToPartyManaRatio: 0,
    holyBlockSplashApCoeff: 0,
    riposteAoeApCoeff: 0,
    beaconTransferRatio: 0,
    igniteBurnPct: 0,
    grantsTaunt: false,
    enigmaStatsPct: 0,
    enigmaDodgeBonus: 0,
  };

  if (!unit.isPlayer) return mods;

  // Check equipped Runeword personal passives (e.g. Enigma)
  for (const item of Object.values(unit.equipment)) {
    if (!item?.runewordId) continue;
    if (item.runewordId === 'RW_ENIGMA_ARCHMAGE_PLATE') {
      mods.enigmaStatsPct += 10;
      mods.enigmaDodgeBonus += 0.12;
    }
    if (item.runewordId === 'RW_RHYME_BASTION') {
      mods.blockBonus += 0.2;
    }
    if (item.runewordId === 'RW_EXILE_AEGIS') {
      mods.blockBonus += 0.24;
      mods.threatMult *= 1.25;
    }
    if (item.runewordId === 'RW_GRIEF_OF_THE_FALLEN') {
      mods.attackSpeedBonusPct += 35;
      mods.critBonusPct += 15;
    }
    if (item.runewordId === 'RW_CRIMSON_MALICE') {
      mods.attackSpeedBonusPct += 25;
    }
    if (item.runewordId === 'RW_FORTITUDE_GLACIER') {
      mods.physicalDrPct += 12;
    }
  }

  if (!state) return mods;

  const equipped = getUnitEquippedEngravings(state, unit.id);
  for (const eng of equipped) {
    mods.activeIds.push(eng.id);
    if (eng.roleOverride) mods.roleOverride = eng.roleOverride;
    if (eng.threatMultiplier) mods.threatMult *= eng.threatMultiplier;
    if (eng.armorMultiplier) mods.armorMult *= eng.armorMultiplier;

    const p = eng.mechanics.params;
    if (eng.id === 'ENG_PAL_AEGIS_MARTYR') {
      mods.holyBlockSplashApCoeff = Number(p.holySplashApCoeff ?? 0.45);
      mods.blockBonus += Number(p.redoubtBlockBonusPct ?? 30) / 100;
      mods.grantsTaunt = true;
    } else if (eng.id === 'ENG_PAL_BEACON_DAWN') {
      mods.beaconTransferRatio = Number(p.transferHealRatio ?? 0.65);
    } else if (eng.id === 'ENG_WAR_GLADIATOR_STANCE') {
      mods.armorToApRatio = Number(p.armorToApRatio ?? 0.18);
      mods.attackSpeedBonusPct += Number(p.attackSpeedBonusPct ?? 20);
    } else if (eng.id === 'ENG_PRI_VOID_METAMORPHOSIS') {
      mods.grantsTaunt = true;
      mods.physicalDrPct += 15;
    } else if (eng.id === 'ENG_PRI_VAMPIRIC_DOMINANCE') {
      mods.shadowDmgToPartyHealRatio = Number(p.shadowDmgToPartyHealRatio ?? 0.2);
      mods.shadowDmgToPartyManaRatio = Number(p.shadowDmgToPartyManaRatio ?? 0.04);
    } else if (eng.id === 'ENG_MAG_CHRONO_HEALER') {
      mods.arcaneDmgToHealRatio = Number(p.arcaneDmgToHealRatio ?? 0.85);
    } else if (eng.id === 'ENG_MAG_HOT_STREAK') {
      mods.igniteBurnPct = Number(p.igniteBurnOver4sPct ?? 0.4);
      mods.critBonusPct += 8;
    } else if (eng.id === 'ENG_ROG_BLADE_DANCE_TANK') {
      mods.physicalDrPct += Number(p.physicalDrPct ?? 22);
      mods.parryBonus += 0.24;
      mods.riposteAoeApCoeff = Number(p.riposteAoeApCoeff ?? 0.55);
      mods.grantsTaunt = true;
    } else if (eng.id === 'ENG_ROG_DEADLY_BREW') {
      mods.critBonusPct += 6;
    } else if (eng.id === 'ENG_RAN_ALPHA_BEAR_TANK') {
      mods.armorMult *= 1.85;
      mods.physicalDrPct += 16;
      mods.grantsTaunt = true;
    } else if (eng.id === 'ENG_RAN_RAPTOR_MELEE') {
      mods.attackSpeedBonusPct += 22;
    } else if (eng.id === 'ENG_RAN_LONE_SNIPER') {
      mods.rangedDmgMult *= Number(p.rangedDmgMultiplier ?? 1.28);
    }
  }

  return mods;
}

export function computePartyRunewordAuras(party: UnitState[]): PartyRunewordAuras {
  const res: PartyRunewordAuras = {
    activeRunewordIds: [],
    activeAuraIds: [],
    meditationManaPctPerSec: 0,
    convictionEnemyDmgAmp: 0,
    convictionEnemyArmorReduction: 0,
    battleOrdersHpManaPct: 0,
    fanaticismHastePct: 0,
    fanaticismPhysDmgPct: 0,
    oakSageDamageTakenReduction: 0,
    exilePartyArmorPct: 0,
    exileLifeTapChance: 0,
  };

  const seenRw = new Set<string>();
  const seenAura = new Set<string>();

  for (const hero of party) {
    for (const item of Object.values(hero.equipment)) {
      if (!item?.runewordId) continue;
      seenRw.add(item.runewordId);
      const auraId = item.runewordAuraId;
      if (auraId) seenAura.add(auraId);

      if (auraId === 'AURA_MEDITATION') {
        res.meditationManaPctPerSec = Math.max(res.meditationManaPctPerSec, 1.8);
      } else if (auraId === 'AURA_CONVICTION_BREAK') {
        res.convictionEnemyDmgAmp = Math.max(res.convictionEnemyDmgAmp, 0.45);
        res.convictionEnemyArmorReduction = Math.max(res.convictionEnemyArmorReduction, 0.25);
      } else if (auraId === 'AURA_BATTLE_ORDERS') {
        res.battleOrdersHpManaPct = Math.max(res.battleOrdersHpManaPct, 18);
      } else if (auraId === 'AURA_FANATICISM') {
        res.fanaticismHastePct = Math.max(res.fanaticismHastePct, 22);
        res.fanaticismPhysDmgPct = Math.max(res.fanaticismPhysDmgPct, 18);
      } else if (auraId === 'AURA_OAK_SAGE') {
        res.oakSageDamageTakenReduction = Math.max(res.oakSageDamageTakenReduction, 0.12);
      } else if (auraId === 'PROC_LIFE_TAP_CURSE') {
        res.exilePartyArmorPct = Math.max(res.exilePartyArmorPct, 20);
        res.exileLifeTapChance = Math.max(res.exileLifeTapChance, 0.18);
      }
    }
  }

  res.activeRunewordIds = Array.from(seenRw);
  res.activeAuraIds = Array.from(seenAura);
  return res;
}

export function forgeRunewordItem(
  base: SocketedBaseItem,
  runeSequence: readonly RuneId[],
  tickCount: number,
): { runeword: RunewordDef; item: GeneratedItem } | null {
  const rw = matchRuneword(base.rarity, base.category, base.sockets, runeSequence);
  if (!rw) return null;

  const stats: Partial<PrimaryStats> = {};
  if (rw.stats.stamina) stats.stamina = rw.stats.stamina;
  if (rw.stats.strength) stats.strength = rw.stats.strength;
  if (rw.stats.agility) stats.agility = rw.stats.agility;
  if (rw.stats.intellect) stats.intellect = rw.stats.intellect;
  if (rw.stats.spirit) stats.spirit = rw.stats.spirit;
  if (rw.stats.armor || base.baseArmor) {
    stats.armor = (rw.stats.armor ?? 0) + (base.baseArmor ?? 0);
  }
  // Map spellPower / rangedAttackPower into intellect/agility cleanly for CombatEngine formulas
  if (rw.stats.spellPower) {
    stats.intellect = (stats.intellect ?? 0) + Math.round(rw.stats.spellPower * 0.45);
  }
  if (rw.stats.rangedAttackPower) {
    stats.agility = (stats.agility ?? 0) + Math.round(rw.stats.rangedAttackPower * 0.35);
  }

  let weaponDamage = base.baseWeaponDamage;
  if (base.equipSlot === 'MainHand') {
    weaponDamage = Math.round(
      (base.baseWeaponDamage ?? 18 + rw.requiredLevel * 1.6) +
        (rw.stats.flatWeaponDamageBonus ?? Math.round(rw.requiredLevel * 0.9)),
    );
  }

  const item: GeneratedItem = {
    id: `rw-${rw.id}-${tickCount}-${base.id}`,
    name: `${rw.name} [${rw.runeSequence.join('·')}]`,
    slot: base.equipSlot,
    rarity: 'EPIC',
    itemLevel: Math.max(base.itemLevel, rw.requiredLevel + 10),
    stats,
    weaponDamage,
    visualStyle: base.visualStyle,
    goldValue: rw.requiredLevel * 25,
    dustValue: rw.requiredLevel * 6,
    runewordId: rw.id,
    runewordAuraId: rw.uniqueAuraOrProc.id,
    proc: {
      id: rw.uniqueAuraOrProc.id,
      chance: rw.uniqueAuraOrProc.chance,
      description: `${rw.uniqueAuraOrProc.name}: ${rw.uniqueAuraOrProc.effectSummary}`,
      threatBonusPct: rw.stats.threatBonusPct,
      critBonusPct: rw.stats.critChancePct ?? rw.stats.spellCritPct,
    },
  };

  return { runeword: rw, item };
}

export function forgeLegendaryWeaponItem(
  chainId: string,
  sulfuronVariant: 'PHYSICAL' | 'SPELL' = 'PHYSICAL',
  tickCount: number = 0,
): { chain: LegendaryQuestChainDef; item: GeneratedItem } | null {
  const chain = LEGENDARY_WEAPON_CHAINS.find((c) => c.id === chainId);
  if (!chain) return null;

  const isStormseeker = chain.id === 'LEG_CHAIN_STORMSEEKER';
  const ps = chain.finalWeaponStats.primaryStats;
  const stats: Partial<PrimaryStats> = {
    stamina: ps.stamina ?? 45,
    strength: isStormseeker
      ? 36
      : sulfuronVariant === 'PHYSICAL'
      ? (ps.strength ?? 52) + 28
      : ps.strength ?? 52,
    agility: ps.agility ?? 20,
    intellect: isStormseeker
      ? 14
      : sulfuronVariant === 'SPELL'
      ? (ps.intellect ?? 52) + 64
      : ps.intellect ?? 52,
    spirit: isStormseeker ? 12 : 28,
    armor: isStormseeker ? 160 : 120,
  };

  const preferredClasses = chain.eligibleClasses.map(fromContentClassId);
  const item: GeneratedItem = {
    id: `leg-${chain.weaponId}-${tickCount}`,
    name: isStormseeker
      ? chain.weaponName
      : `${chain.weaponName} (${sulfuronVariant === 'SPELL' ? 'Cataclysm Staff' : 'Obsidian Maul'})`,
    slot: 'MainHand',
    rarity: 'LEGENDARY',
    itemLevel: chain.finalWeaponStats.itemLevel,
    weaponDamage: isStormseeker ? 132 : sulfuronVariant === 'PHYSICAL' ? 195 : 148,
    stats,
    preferredClasses,
    visualStyle: isStormseeker ? 'SWORD' : 'MACE',
    goldValue: 2500,
    dustValue: 500,
    legendaryId: chain.weaponId,
    legendaryProcId: isStormseeker ? 'PROC_STORMSEEKER_CYCLONE' : 'PROC_SULFURON_METEOR',
    proc: {
      id: isStormseeker ? 'PROC_STORMSEEKER_CYCLONE' : 'PROC_SULFURON_METEOR',
      chance: chain.finalWeaponStats.legendaryProc.procChanceOnHit,
      description: `${chain.finalWeaponStats.legendaryProc.name}: ${chain.finalWeaponStats.legendaryProc.mechanicsDescription}`,
      threatBonusPct: isStormseeker ? 65 : 15,
      critBonusPct: ps.critChancePct ?? 8,
    },
  };

  return { chain, item };
}

const LOW_RUNES: RuneId[] = ['EL', 'TIR', 'TAL', 'SOL'];
const MID_RUNES: RuneId[] = ['SHAEL', 'DOL', 'HEL', 'UM'];
const HIGH_RUNES: RuneId[] = ['VEX', 'OHM', 'LO', 'JAH'];

export function rollRuneDrop(
  rng: SeededRNG,
  enemyLevel: number,
  isBoss: boolean,
): RuneId | null {
  const baseChance = isBoss ? 0.65 : 0.14;
  if (!rng.chance(baseChance)) return null;

  const roll = rng.next();
  if (isBoss && enemyLevel >= 12 && roll < 0.25) {
    return rng.pick(HIGH_RUNES);
  }
  if ((isBoss && enemyLevel >= 5) || (enemyLevel >= 14 && roll < 0.45)) {
    return rng.pick(MID_RUNES);
  }
  if (roll < 0.12 && enemyLevel >= 6) {
    return rng.pick(MID_RUNES);
  }
  return rng.pick(LOW_RUNES);
}

const BASE_TEMPLATES: Array<Omit<SocketedBaseItem, 'id' | 'itemLevel' | 'rarity'>> = [
  {
    name: 'Battle Staff',
    zhName: '战斗法杖',
    category: 'STAFF',
    equipSlot: 'MainHand',
    visualStyle: 'STAFF',
    sockets: 4,
    baseWeaponDamage: 24,
  },
  {
    name: 'Crystal Longsword',
    zhName: '水晶长剑',
    category: 'SWORD_1H',
    equipSlot: 'MainHand',
    visualStyle: 'SWORD',
    sockets: 4,
    baseWeaponDamage: 28,
  },
  {
    name: 'Runed Sabre',
    zhName: '符文军刀',
    category: 'SWORD_1H',
    equipSlot: 'MainHand',
    visualStyle: 'SWORD',
    sockets: 3,
    baseWeaponDamage: 22,
  },
  {
    name: 'Sacred Targe',
    zhName: '神圣小盾',
    category: 'SHIELD',
    equipSlot: 'OffHand',
    visualStyle: 'SHIELD',
    sockets: 4,
    baseArmor: 260,
  },
  {
    name: 'Heater Shield',
    zhName: '铁壁筝盾',
    category: 'SHIELD',
    equipSlot: 'OffHand',
    visualStyle: 'SHIELD',
    sockets: 2,
    baseArmor: 170,
  },
  {
    name: 'Archon Plate',
    zhName: '执政官铠甲',
    category: 'CHEST_ARMOR',
    equipSlot: 'Chest',
    visualStyle: 'ARMOR',
    sockets: 3,
    baseArmor: 320,
  },
  {
    name: 'Glacier Plate',
    zhName: '冰川板甲',
    category: 'CHEST_ARMOR',
    equipSlot: 'Chest',
    visualStyle: 'ARMOR',
    sockets: 4,
    baseArmor: 380,
  },
  {
    name: 'Windrunner Greatbow',
    zhName: '风行者长弓',
    category: 'BOW',
    equipSlot: 'MainHand',
    visualStyle: 'BOW',
    sockets: 4,
    baseWeaponDamage: 34,
  },
];

export function rollSocketedBaseDrop(
  rng: SeededRNG,
  enemyLevel: number,
  tickCount: number,
  seq: number,
): SocketedBaseItem | null {
  if (!rng.chance(0.11)) return null;
  const tpl = rng.pick(BASE_TEMPLATES);
  const superior = rng.chance(0.45);
  const scale = 1 + enemyLevel * 0.08;
  return {
    ...tpl,
    id: `base-${tickCount}-${seq}`,
    rarity: superior ? 'SUPERIOR' : 'COMMON',
    name: `${superior ? 'Superior ' : ''}${tpl.name} (${tpl.sockets}os)`,
    zhName: `${superior ? '超强' : ''}${tpl.zhName} (${tpl.sockets}孔)`,
    itemLevel: Math.max(10, enemyLevel + 4),
    baseWeaponDamage: tpl.baseWeaponDamage ? Math.round(tpl.baseWeaponDamage * scale) : undefined,
    baseArmor: tpl.baseArmor ? Math.round(tpl.baseArmor * scale) : undefined,
  };
}

export function getNextRuneId(runeId: RuneId): RuneId | null {
  const idx = RUNE_STONES.findIndex((r) => r.id === runeId);
  if (idx < 0 || idx >= RUNE_STONES.length - 1) return null;
  return RUNE_STONES[idx + 1].id;
}

export function getRunewordById(id: string): RunewordDef | undefined {
  return RUNEWORDS.find((rw) => rw.id === id);
}
