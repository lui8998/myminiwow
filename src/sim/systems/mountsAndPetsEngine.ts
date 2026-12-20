/**
 * Chronicles of Dawnshire (v5.0 Colossus Master Edition)
 * OVERHAUL 3: Royal Stables Mounts (Hotkey [Z], Barding, Cavalry Charge Trample)
 *             & All-Class 3-Stage Evolving Guardian Combat Pets (Beast Soul & Auto-Loot Run).
 *
 * Strictly pure TypeScript — ZERO imports from three, react, window, or document.
 * Runs identically in Web Worker, Node.js (vitest), and headless catch-up simulation.
 */

import { BASE_UNMOUNTED_RUN_SPEED_UPS } from './hardcorePacing';
import type { DamageSchool } from '../types';

// ============================================================================
// ROYAL STABLES MOUNTS & BARDING CONTRACTS
// ============================================================================

export type MountId =
  | 'dawnshire_steed'
  | 'irondeep_ram'
  | 'royal_armored_destrier'
  | 'sabertooth_stalker'
  | 'stormwing_gryphon'
  | 'dreadsteed_solar';

export type MountVisualKind =
  | 'HORSE'
  | 'RAM'
  | 'ARMORED_HORSE'
  | 'SABER'
  | 'GRYPHON'
  | 'SOLAR_STEED';

export type BardingSlotId = 'SADDLE' | 'BARDING_ARMOR' | 'HORSESHOES';

export const BARDING_SLOTS: BardingSlotId[] = ['SADDLE', 'BARDING_ARMOR', 'HORSESHOES'];
export const MAX_BARDING_TIER = 4;

export interface MountDef {
  id: MountId;
  nameEn: string;
  nameZh: string;
  tier: 1 | 2 | 3;
  visualKind: MountVisualKind;
  /** Speed bonus over 5.2 u/s base run speed (0.60 = +60%, 1.00 = +100%, 1.40 = +140%). */
  speedBonusPct: number;
  trampleDamageMult: number;
  trampleKnockbackBonus: number;
  trampleSchool: DamageSchool;
  minLevel: number;
  goldCost: number;
  accentHex: string;
  modelHookId: string;
  descriptionEn: string;
  descriptionZh: string;
}

export const MOUNT_CATALOG: Record<MountId, MountDef> = {
  dawnshire_steed: {
    id: 'dawnshire_steed',
    nameEn: 'Dawnshire Charger',
    nameZh: '晨郡军马',
    tier: 1,
    visualKind: 'HORSE',
    speedBonusPct: 60,
    trampleDamageMult: 1.0,
    trampleKnockbackBonus: 0,
    trampleSchool: 'PHYSICAL',
    minLevel: 1,
    goldCost: 0,
    accentHex: '#d4a373',
    modelHookId: 'mount_dawnshire_steed',
    descriptionEn: 'Loyal Goldbrook warhorse (+60% speed). Ready for immediate cavalry charges.',
    descriptionZh: '忠诚的金溪郡军马（+60% 移速），随时可发起骑乘破阵冲锋。',
  },
  irondeep_ram: {
    id: 'irondeep_ram',
    nameEn: 'Irondeep Battle Ram',
    nameZh: '铁渊重角战羊',
    tier: 1,
    visualKind: 'RAM',
    speedBonusPct: 60,
    trampleDamageMult: 1.12,
    trampleKnockbackBonus: 0.45,
    trampleSchool: 'PHYSICAL',
    minLevel: 1,
    goldCost: 180,
    accentHex: '#94a3b8',
    modelHookId: 'mount_irondeep_ram',
    descriptionEn: 'Stubborn dwarven mountain ram (+60% speed, +0.45u Trample knockback).',
    descriptionZh: '矮人山地战羊（+60% 移速，骑乘冲锋额外 +0.45u 击退）。',
  },
  royal_armored_destrier: {
    id: 'royal_armored_destrier',
    nameEn: 'Royal Armored Destrier',
    nameZh: '皇家重甲战驹',
    tier: 2,
    visualKind: 'ARMORED_HORSE',
    speedBonusPct: 100,
    trampleDamageMult: 1.25,
    trampleKnockbackBonus: 0.55,
    trampleSchool: 'HOLY',
    minLevel: 20,
    goldCost: 850,
    accentHex: '#eab308',
    modelHookId: 'mount_royal_destrier',
    descriptionEn: 'Epic plated war-steed (+100% speed, Holy trample shockwave).',
    descriptionZh: '史诗板甲战马（+100% 移速，冲锋附带神圣震荡伤害）。',
  },
  sabertooth_stalker: {
    id: 'sabertooth_stalker',
    nameEn: 'Sunspire Nightsaber',
    nameZh: '日塔夜刃豹',
    tier: 2,
    visualKind: 'SABER',
    speedBonusPct: 100,
    trampleDamageMult: 1.32,
    trampleKnockbackBonus: 0.25,
    trampleSchool: 'PHYSICAL',
    minLevel: 20,
    goldCost: 850,
    accentHex: '#38bdf8',
    modelHookId: 'mount_nightsaber',
    descriptionEn: 'Ferocious elven war-cat (+100% speed, razor-clawed pounce charge).',
    descriptionZh: '迅捷的精灵夜刃豹（+100% 移速，扑击破阵伤害提升 32%）。',
  },
  stormwing_gryphon: {
    id: 'stormwing_gryphon',
    nameEn: 'Stormwing Imperial Gryphon',
    nameZh: '风暴翼帝国狮鹫',
    tier: 3,
    visualKind: 'GRYPHON',
    speedBonusPct: 140,
    trampleDamageMult: 1.48,
    trampleKnockbackBonus: 0.9,
    trampleSchool: 'NATURE',
    minLevel: 40,
    goldCost: 2400,
    accentHex: '#60a5fa',
    modelHookId: 'mount_imperial_gryphon',
    descriptionEn: 'Mythic winged sovereign (+140% speed, gale-force dive impact).',
    descriptionZh: '神话帝国狮鹫（+140% 移速，风暴俯冲强力击飞敌阵）。',
  },
  dreadsteed_solar: {
    id: 'dreadsteed_solar',
    nameEn: 'Solaris Dreadsteed',
    nameZh: '烈阳圣焰梦魇兽',
    tier: 3,
    visualKind: 'SOLAR_STEED',
    speedBonusPct: 140,
    trampleDamageMult: 1.55,
    trampleKnockbackBonus: 0.75,
    trampleSchool: 'FIRE',
    minLevel: 40,
    goldCost: 2400,
    accentHex: '#f97316',
    modelHookId: 'mount_solar_dreadsteed',
    descriptionEn: 'Blazing mythic war-steed (+140% speed, ignites enemies with solar hooves).',
    descriptionZh: '烈阳圣焰神话坐骑（+140% 移速，铁蹄践踏点燃敌方阵线）。',
  },
};

export const MOUNT_LIST: MountDef[] = Object.values(MOUNT_CATALOG);

export interface MountDerivedSpecs {
  mountedSpeedUps: number;
  mountedSpeedPerTick: number;
  dazeChanceOnHit: number;
  mountedDamageReductionPct: number;
  chargeCooldownTicks: number;
  trampleDamageBase: number;
  trampleRadius: number;
  trampleKnockbackUnits: number;
  trampleSchool: DamageSchool;
}

export interface StablesState {
  mounted: boolean;
  activeMountId: MountId;
  unlockedMountIds: MountId[];
  /** Upgradeable Mount Barding slots (0 = none, 1..4 = Iron -> Mythril). */
  barding: Record<BardingSlotId, number>;
  /** Cooldown for Cavalry Charge Trample (10Hz ticks). */
  chargeCooldownTicks: number;
  /** Remaining ticks of active Cavalry Charge surge animation/hitbox. */
  chargeActiveTicks: number;
  totalCavalryCharges: number;
}

// ============================================================================
// ALL-CLASS 3-STAGE EVOLVING GUARDIAN COMBAT PETS
// ============================================================================

export type PetSpeciesId =
  | 'timber_wolf_pup'
  | 'arcane_owl'
  | 'iron_boar'
  | 'emerald_whelp'
  | 'shadow_panther'
  | 'phoenix_hatchling';

export type PetEvolutionStage = 1 | 2 | 3;

export interface PetSpeciesDef {
  id: PetSpeciesId;
  nameEn: string;
  nameZh: string;
  stageNamesEn: [string, string, string];
  stageNamesZh: [string, string, string];
  visualStageIds: [string, string, string];
  beastSoulNameEn: string;
  beastSoulNameZh: string;
  beastSoulSchool: DamageSchool;
  beastSoulKind: 'AOE_BUFF_AP' | 'AOE_RESTORE_MANA' | 'SUNDER_SHIELD' | 'CONE_HEAL_PARTY' | 'CRIT_BLEED' | 'NOVA_CLEANSE_HEAL';
  goldCost: number;
  accentHex: string;
  baseAttackPower: number;
}

export const PET_CATALOG: Record<PetSpeciesId, PetSpeciesDef> = {
  timber_wolf_pup: {
    id: 'timber_wolf_pup',
    nameEn: 'Sunspire Dire Wolf',
    nameZh: '日塔恐狼',
    stageNamesEn: ['Timber Pup', 'Sunspire Dire Wolf', 'Fenrir Alpha Sovereign'],
    stageNamesZh: ['林地幼狼', '日塔恐狼', '芬里尔霜狼王'],
    visualStageIds: ['pet_wolf_s1', 'pet_wolf_s2', 'pet_wolf_s3_alpha'],
    beastSoulNameEn: 'Furious Alpha Howl',
    beastSoulNameZh: '狼王狂怒战嚎',
    beastSoulSchool: 'PHYSICAL',
    beastSoulKind: 'AOE_BUFF_AP',
    goldCost: 0,
    accentHex: '#94a3b8',
    baseAttackPower: 22,
  },
  arcane_owl: {
    id: 'arcane_owl',
    nameEn: 'Chronicle Arcane Owl',
    nameZh: '奥术秘银枭',
    stageNamesEn: ['Starlight Owlet', 'Chronicle Arcane Owl', 'Astral Celestial Owl'],
    stageNamesZh: ['星辉雏枭', '奥术秘银枭', '星界神谕巨枭'],
    visualStageIds: ['pet_owl_s1', 'pet_owl_s2', 'pet_owl_s3_alpha'],
    beastSoulNameEn: 'Arcane Starfall',
    beastSoulNameZh: '奥术星辰坠落',
    beastSoulSchool: 'ARCANE',
    beastSoulKind: 'AOE_RESTORE_MANA',
    goldCost: 220,
    accentHex: '#a855f7',
    baseAttackPower: 20,
  },
  iron_boar: {
    id: 'iron_boar',
    nameEn: 'Irondeep Armored Boar',
    nameZh: '铁渊重甲战猪',
    stageNamesEn: ['Bristle Piglet', 'Irondeep Armored Boar', 'Titan-Tusk Juggernaut'],
    stageNamesZh: ['鬃毛小猪', '铁渊重甲战猪', '泰坦巨牙战猪'],
    visualStageIds: ['pet_boar_s1', 'pet_boar_s2', 'pet_boar_s3_alpha'],
    beastSoulNameEn: 'Tusker Gore Charge',
    beastSoulNameZh: '巨牙破甲冲锋',
    beastSoulSchool: 'PHYSICAL',
    beastSoulKind: 'SUNDER_SHIELD',
    goldCost: 260,
    accentHex: '#d97706',
    baseAttackPower: 24,
  },
  emerald_whelp: {
    id: 'emerald_whelp',
    nameEn: 'Emerald Sanctuary Whelp',
    nameZh: '翡翠圣殿幼龙',
    stageNamesEn: ['Emerald Hatchling', 'Emerald Sanctuary Drake', 'Verdant Aspect Wyrm'],
    stageNamesZh: ['翡翠龙雏', '翡翠圣殿幼龙', '翠绿星界巨龙'],
    visualStageIds: ['pet_whelp_s1', 'pet_whelp_s2', 'pet_whelp_s3_alpha'],
    beastSoulNameEn: 'Verdant Renewal Breath',
    beastSoulNameZh: '翡翠复苏龙息',
    beastSoulSchool: 'NATURE',
    beastSoulKind: 'CONE_HEAL_PARTY',
    goldCost: 550,
    accentHex: '#10b981',
    baseAttackPower: 23,
  },
  shadow_panther: {
    id: 'shadow_panther',
    nameEn: 'Stranglethorn Shadow Lynx',
    nameZh: '荆棘暗影猎豹',
    stageNamesEn: ['Shadow Cub', 'Stranglethorn Shadow Lynx', 'Eclipse Nightstalker'],
    stageNamesZh: ['暗影幼豹', '荆棘暗影猎豹', '月蚀暗影猎王'],
    visualStageIds: ['pet_panther_s1', 'pet_panther_s2', 'pet_panther_s3_alpha'],
    beastSoulNameEn: 'Eclipse Prowl Ambush',
    beastSoulNameZh: '月蚀潜影突袭',
    beastSoulSchool: 'SHADOW',
    beastSoulKind: 'CRIT_BLEED',
    goldCost: 680,
    accentHex: '#6366f1',
    baseAttackPower: 27,
  },
  phoenix_hatchling: {
    id: 'phoenix_hatchling',
    nameEn: 'Dawnfire Phoenix',
    nameZh: '晨焰凤凰',
    stageNamesEn: ['Ember Chick', 'Dawnfire Phoenix', 'Solaris Immortal Phoenix'],
    stageNamesZh: ['余烬雏凤', '晨焰凤凰', '烈阳不朽圣凤'],
    visualStageIds: ['pet_phoenix_s1', 'pet_phoenix_s2', 'pet_phoenix_s3_alpha'],
    beastSoulNameEn: 'Solar Rebirth Nova',
    beastSoulNameZh: '烈阳涅槃新星',
    beastSoulSchool: 'FIRE',
    beastSoulKind: 'NOVA_CLEANSE_HEAL',
    goldCost: 1200,
    accentHex: '#f59e0b',
    baseAttackPower: 26,
  },
};

export const PET_LIST: PetSpeciesDef[] = Object.values(PET_CATALOG);

export interface PendingLootOrb {
  id: string;
  x: number;
  z: number;
  goldBonus: number;
  dustBonus: number;
  label: string;
  remainingTicks: number;
}

export interface PetDerivedSpecs {
  stage: PetEvolutionStage;
  stageNameEn: string;
  stageNameZh: string;
  visualScale: number;
  visualStageId: string;
  attackDamage: number;
  attackIntervalTicks: number;
  beastSoulDamage: number;
  beastSoulCooldownTicks: number;
  moveSpeedPerTick: number;
  scavengerGoldBonusPct: number;
}

export interface PetCompanionState {
  active: boolean;
  activePetId: PetSpeciesId;
  unlockedPetIds: PetSpeciesId[];
  level: number;
  xp: number;
  xpToNext: number;
  stage: PetEvolutionStage;
  pos: { x: number; z: number };
  facing: number;
  /** Current behavioral state for 3D animations (IDLE, ATTACKING, FETCHING_LOOT, CASTING_SOUL). */
  aiState: 'IDLE' | 'ATTACKING' | 'FETCHING_LOOT' | 'CASTING_SOUL';
  attackTimerTicks: number;
  beastSoulCooldownTicks: number;
  autoLootEnabled: boolean;
  pendingLootOrbs: PendingLootOrb[];
  totalLootFetched: number;
  totalBeastSoulsCast: number;
}

export interface MountsAndPetsState {
  stables: StablesState;
  pet: PetCompanionState;
}

// ============================================================================
// PURE COMPUTATION, EVOLUTION & UPGRADE CURVES
// ============================================================================

export function petXpForLevel(level: number): number {
  const L = Math.max(1, Math.floor(level));
  return Math.round(160 * Math.pow(L, 1.72));
}

export function getPetEvolutionStage(level: number): PetEvolutionStage {
  if (level >= 25) return 3;
  if (level >= 10) return 2;
  return 1;
}

export function getBardingUpgradeCost(currentTier: number): { gold: number; arcaneDust: number } | null {
  const t = Math.floor(currentTier);
  if (t >= MAX_BARDING_TIER) return null;
  const gold = Math.round(65 * Math.pow(2.15, t));
  const arcaneDust = Math.round(4 * Math.pow(2.0, t));
  return { gold, arcaneDust };
}

export function computeMountSpecs(stables: StablesState, mcLevel: number): MountDerivedSpecs {
  const def = MOUNT_CATALOG[stables.activeMountId] ?? MOUNT_CATALOG.dawnshire_steed;
  const saddleTier = Math.max(0, Math.min(MAX_BARDING_TIER, stables.barding.SADDLE));
  const armorTier = Math.max(0, Math.min(MAX_BARDING_TIER, stables.barding.BARDING_ARMOR));
  const shoeTier = Math.max(0, Math.min(MAX_BARDING_TIER, stables.barding.HORSESHOES));

  // Speed: 5.2 u/s * (1 + mountSpeedPct + horseshoeBonus)
  const horseshoeSpeedPct = shoeTier * 6; // +0%..+24% extra mounted speed
  const totalSpeedPct = def.speedBonusPct + horseshoeSpeedPct;
  const mountedSpeedUps = Number((BASE_UNMOUNTED_RUN_SPEED_UPS * (1 + totalSpeedPct / 100)).toFixed(2));

  // Classic Daze chance: 18% baseline -> drops 6% per Saddle tier -> 0% immune at Tier 3+ Saddle
  const dazeChanceOnHit = Number(Math.max(0, 0.18 - saddleTier * 0.06).toFixed(3));
  const mountedDamageReductionPct = armorTier * 6; // 0%..24% DR while riding

  const chargeCooldownTicks = Math.max(55, 110 - saddleTier * 12);
  const trampleDamageBase = Math.round(
    (68 + Math.max(1, mcLevel) * 18) * def.trampleDamageMult * (1 + armorTier * 0.14),
  );
  const trampleRadius = Number((3.0 + armorTier * 0.25).toFixed(2));
  const trampleKnockbackUnits = Number(
    (1.95 + def.trampleKnockbackBonus + shoeTier * 0.25).toFixed(2),
  );

  return {
    mountedSpeedUps,
    mountedSpeedPerTick: Number((mountedSpeedUps / 10).toFixed(3)),
    dazeChanceOnHit,
    mountedDamageReductionPct,
    chargeCooldownTicks,
    trampleDamageBase,
    trampleRadius,
    trampleKnockbackUnits,
    trampleSchool: def.trampleSchool,
  };
}

export function computePetSpecs(pet: PetCompanionState, mcLevel: number): PetDerivedSpecs {
  const def = PET_CATALOG[pet.activePetId] ?? PET_CATALOG.timber_wolf_pup;
  const stage = getPetEvolutionStage(pet.level);
  const stageScaleMap: Record<PetEvolutionStage, number> = { 1: 0.65, 2: 1.0, 3: 1.38 };
  const stagePowerMap: Record<PetEvolutionStage, number> = { 1: 1.0, 2: 1.45, 3: 2.05 };
  const stageCdMultMap: Record<PetEvolutionStage, number> = { 1: 1.0, 2: 0.8, 3: 0.65 };

  const effLevel = Math.max(pet.level, Math.floor(mcLevel * 0.85));
  const attackDamage = Math.round((def.baseAttackPower + effLevel * 6.5) * stagePowerMap[stage]);
  const beastSoulDamage = Math.round(attackDamage * 2.65);
  const beastSoulCooldownTicks = Math.max(55, Math.round(100 * stageCdMultMap[stage]));
  const moveSpeedPerTick = stage === 3 ? 0.88 : stage === 2 ? 0.8 : 0.72; // 7.2..8.8 u/s snappy loot fetch run!

  return {
    stage,
    stageNameEn: def.stageNamesEn[stage - 1],
    stageNameZh: def.stageNamesZh[stage - 1],
    visualScale: stageScaleMap[stage],
    visualStageId: def.visualStageIds[stage - 1],
    attackDamage,
    attackIntervalTicks: stage === 3 ? 13 : stage === 2 ? 15 : 17,
    beastSoulDamage,
    beastSoulCooldownTicks,
    moveSpeedPerTick,
    scavengerGoldBonusPct: stage === 3 ? 25 : stage === 2 ? 18 : 12,
  };
}

export function createInitialMountsAndPetsState(): MountsAndPetsState {
  return {
    stables: {
      mounted: false,
      activeMountId: 'dawnshire_steed',
      unlockedMountIds: ['dawnshire_steed'],
      barding: {
        SADDLE: 0,
        BARDING_ARMOR: 0,
        HORSESHOES: 0,
      },
      chargeCooldownTicks: 0,
      chargeActiveTicks: 0,
      totalCavalryCharges: 0,
    },
    pet: {
      active: true,
      activePetId: 'timber_wolf_pup',
      unlockedPetIds: ['timber_wolf_pup'],
      level: 1,
      xp: 0,
      xpToNext: petXpForLevel(1),
      stage: 1,
      pos: { x: -2.8, z: 1.6 },
      facing: 0,
      aiState: 'IDLE',
      attackTimerTicks: 12,
      beastSoulCooldownTicks: 25,
      autoLootEnabled: true,
      pendingLootOrbs: [],
      totalLootFetched: 0,
      totalBeastSoulsCast: 0,
    },
  };
}

export function normalizeMountsAndPetsState(
  raw?: Partial<MountsAndPetsState> | null,
): MountsAndPetsState {
  const def = createInitialMountsAndPetsState();
  if (!raw) return def;

  const rawStables = raw.stables;
  const unlockedMounts = Array.isArray(rawStables?.unlockedMountIds)
    ? (rawStables.unlockedMountIds.filter((id): id is MountId => Boolean(MOUNT_CATALOG[id as MountId])) as MountId[])
    : def.stables.unlockedMountIds;
  if (!unlockedMounts.includes('dawnshire_steed')) unlockedMounts.unshift('dawnshire_steed');

  const activeMountId =
    rawStables?.activeMountId && unlockedMounts.includes(rawStables.activeMountId)
      ? rawStables.activeMountId
      : 'dawnshire_steed';

  const rawPet = raw.pet;
  const unlockedPets = Array.isArray(rawPet?.unlockedPetIds)
    ? (rawPet.unlockedPetIds.filter((id): id is PetSpeciesId => Boolean(PET_CATALOG[id as PetSpeciesId])) as PetSpeciesId[])
    : def.pet.unlockedPetIds;
  if (!unlockedPets.includes('timber_wolf_pup')) unlockedPets.unshift('timber_wolf_pup');

  const activePetId =
    rawPet?.activePetId && unlockedPets.includes(rawPet.activePetId)
      ? rawPet.activePetId
      : 'timber_wolf_pup';

  const petLevel = Math.max(1, Math.min(60, Math.floor(rawPet?.level ?? 1)));

  return {
    stables: {
      mounted: Boolean(rawStables?.mounted),
      activeMountId,
      unlockedMountIds: unlockedMounts,
      barding: {
        SADDLE: Math.max(0, Math.min(MAX_BARDING_TIER, Math.floor(rawStables?.barding?.SADDLE ?? 0))),
        BARDING_ARMOR: Math.max(0, Math.min(MAX_BARDING_TIER, Math.floor(rawStables?.barding?.BARDING_ARMOR ?? 0))),
        HORSESHOES: Math.max(0, Math.min(MAX_BARDING_TIER, Math.floor(rawStables?.barding?.HORSESHOES ?? 0))),
      },
      chargeCooldownTicks: Math.max(0, Math.floor(rawStables?.chargeCooldownTicks ?? 0)),
      chargeActiveTicks: Math.max(0, Math.floor(rawStables?.chargeActiveTicks ?? 0)),
      totalCavalryCharges: Math.max(0, Math.floor(rawStables?.totalCavalryCharges ?? 0)),
    },
    pet: {
      active: rawPet?.active !== false,
      activePetId,
      unlockedPetIds: unlockedPets,
      level: petLevel,
      xp: Math.max(0, Math.floor(rawPet?.xp ?? 0)),
      xpToNext: petXpForLevel(petLevel),
      stage: getPetEvolutionStage(petLevel),
      pos: {
        x: typeof rawPet?.pos?.x === 'number' ? rawPet.pos.x : def.pet.pos.x,
        z: typeof rawPet?.pos?.z === 'number' ? rawPet.pos.z : def.pet.pos.z,
      },
      facing: typeof rawPet?.facing === 'number' ? rawPet.facing : 0,
      aiState: rawPet?.aiState ?? 'IDLE',
      attackTimerTicks: Math.max(0, Math.floor(rawPet?.attackTimerTicks ?? 12)),
      beastSoulCooldownTicks: Math.max(0, Math.floor(rawPet?.beastSoulCooldownTicks ?? 25)),
      autoLootEnabled: rawPet?.autoLootEnabled !== false,
      pendingLootOrbs: Array.isArray(rawPet?.pendingLootOrbs)
        ? rawPet.pendingLootOrbs.map((o) => ({ ...o }))
        : [],
      totalLootFetched: Math.max(0, Math.floor(rawPet?.totalLootFetched ?? 0)),
      totalBeastSoulsCast: Math.max(0, Math.floor(rawPet?.totalBeastSoulsCast ?? 0)),
    },
  };
}

/**
 * Grants XP to the Guardian Pet, handling multi-level-ups and Stage 1 -> 2 -> 3 Evolution transitions!
 */
export function grantPetXp(
  pet: PetCompanionState,
  xpGain: number,
): { leveledUp: boolean; evolved: boolean; newLevel: number; newStage: PetEvolutionStage } {
  if (xpGain <= 0 || pet.level >= 60) {
    return { leveledUp: false, evolved: false, newLevel: pet.level, newStage: pet.stage };
  }
  const prevStage = pet.stage;
  let leveledUp = false;
  pet.xp += Math.round(xpGain);

  while (pet.level < 60 && pet.xp >= pet.xpToNext) {
    pet.xp -= pet.xpToNext;
    pet.level += 1;
    pet.xpToNext = petXpForLevel(pet.level);
    leveledUp = true;
  }

  pet.stage = getPetEvolutionStage(pet.level);
  const evolved = pet.stage > prevStage;
  return { leveledUp, evolved, newLevel: pet.level, newStage: pet.stage };
}
