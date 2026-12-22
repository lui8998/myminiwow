/**
 * Core Data Contracts for Chronicles of Dawnshire simulation engine.
 * Strictly pure TypeScript — zero DOM, React, or Three.js dependencies.
 */

import type { HardcorePacingState } from './systems/hardcorePacing';
import type {
  MountDerivedSpecs,
  MountId,
  MountsAndPetsState,
  PetDerivedSpecs,
  PetEvolutionStage,
  PetSpeciesId,
} from './systems/mountsAndPetsEngine';
import type { WarRigDerivedSpecs, WarRigPartId, WarRigState } from './systems/siegeVehicleEngine';
import type {
  DBMAlertSeverity,
  DBMMechanicKind,
  EndgameSiegeRaidState,
  SiegeGateStage,
} from './systems/siegeAndRaidEngine';
import type { DawnLogsEncounterReport, DawnLogsState } from './systems/wclCombatParser';
import type { AuctionHouseState } from './systems/auctionHouseSim';
import type { FellowRealmState } from './systems/fellowPlayersEngine';
import type { WavePacingState, WaveShrineBuffId } from './systems/wavePacingEngine';
import type {
  ElementalReactionId,
  PlayabilityState,
  RunSynergyTag,
  WarbandStance,
} from './systems/playabilityEngine';
import type { PartyRunewordAuras, RuneId, TitanRelicsState } from './titanRelicsEngine';

export type Role = 'TANK' | 'HEALER' | 'DPS';
export type ResourceType = 'RAGE' | 'MANA' | 'ENERGY' | 'FOCUS';
export type Rarity = 'POOR' | 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';
export type ClassId =
  | 'DAWNBRINGER'
  | 'VANGUARD'
  | 'CLERIC'
  | 'ARCANIST'
  | 'SHADOWBLADE'
  | 'WILDSTALKER';

export type DamageSchool =
  | 'PHYSICAL'
  | 'FIRE'
  | 'FROST'
  | 'ARCANE'
  | 'HOLY'
  | 'SHADOW'
  | 'NATURE';

export type ControlMode = 'FULL_IDLE' | 'SEMI_AUTO' | 'FULL_MANUAL';

export type EquipSlot =
  | 'MainHand'
  | 'OffHand'
  | 'Head'
  | 'Shoulders'
  | 'Cloak'
  | 'Chest'
  | 'Hands'
  | 'Waist'
  | 'Legs'
  | 'Feet'
  | 'Ring'
  | 'Trinket';

export type AutoSalvageThreshold = 'NONE' | 'POOR' | 'COMMON' | 'UNCOMMON' | 'RARE';

export interface PrimaryStats {
  stamina: number;      // 1 Stamina = 10 MaxHP
  strength: number;     // Melee Attack Power & Block value
  agility: number;      // Melee/Ranged Crit % & Dodge %
  intellect: number;    // 1 Intellect = 15 MaxMana, Spell Power & Spell Crit %
  spirit: number;       // Out-of-5s-cast Mana Regen (FSR rule)
  armor: number;        // Physical damage reduction
}

export interface ItemProc {
  id: string;
  triggerSkillId?: string;
  chance: number;
  description: string;
  bonusSkillId?: string;
  bonusEnergy?: number;
  bonusBuffId?: string;
  threatBonusPct?: number;
  critBonusPct?: number;
}

export interface GeneratedItem {
  id: string;
  name: string;
  slot: EquipSlot;
  rarity: Rarity;
  itemLevel: number;
  stats: Partial<PrimaryStats>;
  weaponDamage?: number;
  armorClass?: 'PLATE' | 'MAIL' | 'LEATHER' | 'CLOTH' | 'ANY';
  preferredClasses?: ClassId[];
  suffix?: string;
  proc?: ItemProc;
  goldValue: number;
  dustValue: number;
  visualStyle?: 'SWORD' | 'SHIELD' | 'STAFF' | 'DAGGER' | 'MACE' | 'BOW' | 'ARMOR' | 'TRINKET';
  upgradeLevel?: number;
  enchantId?: string;
  enchantStats?: Partial<PrimaryStats>;
  runewordId?: string;
  runewordAuraId?: string;
  legendaryId?: string;
  legendaryProcId?: string;
  durability?: number;
  maxDurability?: number;
}

// === MC RUNIC SKILL FORGE CONTRACTS ===

export type SkillDelivery =
  | 'MELEE_STRIKE'
  | 'PROJECTILE_BOLT'
  | 'GROUND_NOVA_AOE'
  | 'CHANNELED_BEAM'
  | 'HOLY_MEND_OR_WARD';

export type RuneCategory = 'POWER' | 'ELEMENTAL' | 'TACTICAL' | 'SUPPORT';

export interface SkillRuneDef {
  id: string;
  nameEn: string;
  nameZh: string;
  category: RuneCategory;
  descriptionEn: string;
  descriptionZh: string;
  powerMult?: number;        // Multiplicative power delta (e.g. 0.25 = +25%)
  costMult?: number;         // Resource cost multiplier delta
  cooldownDeltaTicks?: number;
  castDeltaTicks?: number;
  critBonusPct?: number;
  threatMultBonus?: number;
  addsInterrupt?: boolean;
  addsTaunt?: boolean;
  addsBleedDot?: boolean;
  addsChillDebuff?: boolean;
  addsBurnDot?: boolean;
  addsSunderDebuff?: boolean;
  addsLifestealPct?: number;
  addsExecuteBonusPct?: number;
  addsPartyManaRestorePct?: number;
  addsShieldWard?: boolean;
  iconGlyph: string;
  accentHex: string;
}

export interface ForgedSkillBlueprint {
  slotIndex: 0 | 1 | 2;
  name: string;
  delivery: SkillDelivery;
  school: DamageSchool;
  runeIds: string[]; // Up to 3 runes
  enabled: boolean;
}

export interface ForgedSkillCompiled {
  blueprint: ForgedSkillBlueprint;
  skillDef: SkillDef;
  powerBudgetScore: number;
  lifestealPct: number;
  executeBonusPct: number;
  bonusCritPct: number;
  partyManaRestorePct: number;
}

// === TAVERN COMPANIONS & MANUAL CONTROL ===

export interface CompanionTemplate {
  id: string;
  nameEn: string;
  nameZh: string;
  titleEn: string;
  titleZh: string;
  classId: ClassId;
  role: Role;
  loreEn: string;
  loreZh: string;
  defaultSelected?: boolean;
  accentHex: string;
}

export interface RallyBannerState {
  x: number;
  z: number;
  remainingTicks: number;
  totalTicks: number;
}

export interface QueuedManualSkill {
  skillId: string;
  remainingTicks: number;
}

export interface ManualControlState {
  controlMode: ControlMode;
  hardTargetId: string | null;
  moveTargetPos: { x: number; z: number } | null;
  moveInput: { dx: number; dz: number };
  rallyBanner: RallyBannerState | null;
  queuedSkill: QueuedManualSkill | null;
  autoCastSlots: Record<string, boolean>; // skillId -> whether auto-cast is enabled in SEMI_AUTO/FULL_IDLE
}

export interface RaidBuffSummary {
  id: string;
  classId: ClassId;
  nameEn: string;
  nameZh: string;
  effectEn: string;
  effectZh: string;
}

export interface PartySynergySummary {
  id: string;
  nameEn: string;
  nameZh: string;
  effectEn: string;
  effectZh: string;
  active: boolean;
}

export type GambitTargetSelector =
  | 'CURRENT_TARGET'
  | 'HIGHEST_THREAT_LOOSE_ENEMY' // Enemy not targeting Tank (for Taunt)
  | 'SECONDARY_THREAT_ENEMY'     // Un-CC'd secondary mob needing Tab-Tank threat
  | 'CC_CANDIDATE_ENEMY'         // Secondary non-boss add for Polymorph / Sap / Freezing Trap
  | 'CASTING_ENEMY'              // Enemy currently channeling interruptible spell
  | 'LOWEST_HP_ALLY'
  | 'TRIAGE_ALLY'                // Weighted Classic Healer triage (Tank/Aggro urgency)
  | 'TANK_ALLY'
  | 'SELF';

export type GambitCondition =
  | { type: 'ALWAYS' }
  | { type: 'HP_BELOW_PCT'; threshold: number }
  | { type: 'RESOURCE_ABOVE'; threshold: number }
  | { type: 'TARGET_IS_CASTING' }
  | { type: 'MISSING_BUFF'; buffId: string }
  | { type: 'ENEMY_COUNT_AT_LEAST'; count: number }
  | { type: 'THREAT_PCT_ABOVE'; threshold: number }
  | { type: 'SELF_HAS_AGGRO' }
  | { type: 'PARTY_INJURED_AT_LEAST'; count: number; hpPct: number }
  | { type: 'NO_CC_ACTIVE' };

export interface GambitRule {
  id: string;
  enabled: boolean;
  targetSelector: GambitTargetSelector;
  condition: GambitCondition;
  skillId: string;
}

export type CrowdControlKind = 'INCAPACITATE' | 'ROOT' | 'STUN';

export interface ActiveBuff {
  id: string;
  name: string;
  stacks: number;
  remainingTicks: number;
  totalTicks: number;
  sourceId: string;
  isDebuff?: boolean;
  hotPerTick?: number;
  dotPerTick?: number;
  dotSchool?: DamageSchool;
  statModifiers?: Partial<PrimaryStats>;
  damageTakenMult?: number;
  dodgeBonus?: number;
  threatMult?: number;
  ccKind?: CrowdControlKind;
  breakOnDamage?: boolean;
  threatSuppressionFlat?: number;
  threatSuppressionPct?: number;
}

export interface CastState {
  skillId: string;
  skillName: string;
  targetId: string;
  remainingTicks: number;
  totalTicks: number;
  interruptible: boolean;
  isAoE?: boolean;
  aoeRadius?: number;
  aoeCenter?: { x: number; z: number };
}

export interface UnitState {
  id: string;
  name: string;
  isPlayer: boolean;
  isMainCharacter?: boolean;
  companionId?: string;
  classId?: ClassId;
  archetypeId?: string;
  isBoss?: boolean;
  isRareElite?: boolean;
  isTreasureGoblin?: boolean;
  role: Role;
  level: number;
  xp: number;
  xpToNext: number;
  pos: { x: number; z: number };
  facing: number;
  hp: number;
  maxHp: number;
  resource: number;
  maxResource: number;
  resourceType: ResourceType;
  baseStats: PrimaryStats;
  computedStats: PrimaryStats;
  weaponDamage: number;
  attackRange: number;
  moveSpeed: number;
  autoAttackIntervalTicks: number;
  autoAttackTimerTicks: number;
  gcdRemainingTicks: number; // Standard GCD = 15 ticks (1.5s)
  ticksSinceManaSpend: number;
  castState: null | CastState;
  cooldowns: Record<string, number>; // skillId -> remainingTicks
  buffs: ActiveBuff[];
  threatTable: Record<string, number>; // Used on Enemy units: playerUnitId -> threatValue
  currentTargetId: string | null;
  tauntedByUnitId?: string | null;
  tauntRemainingTicks?: number;
  tauntDr?: { count: number; resetTick: number };
  ccDr?: Partial<Record<CrowdControlKind, { count: number; resetTick: number }>>;
  stagger?: number;
  maxStagger?: number;
  staggeredTicks?: number;
  gambits: GambitRule[];
  equipment: Partial<Record<EquipSlot, GeneratedItem>>;
  talents: Record<string, number>; // talentId -> ranks allocated
  talentPointsAvailable: number;
}

export interface SkillDef {
  id: string;
  name: string;
  description: string;
  school: DamageSchool;
  kind: 'DAMAGE' | 'HEAL' | 'BUFF' | 'TAUNT' | 'INTERRUPT' | 'SUMMON' | 'CC' | 'THREAT_DROP';
  targetType: 'ENEMY' | 'ALLY' | 'SELF' | 'AOE_ENEMY' | 'AOE_ALLY';
  resourceCost: number;
  resourceType?: ResourceType;
  castTicks: number;           // 0 = instant
  cooldownTicks: number;       // 0 = no CD
  range: number;
  offGcd?: boolean;
  interruptible?: boolean;
  basePower: number;           // Base damage or heal
  apScale?: number;            // Attack Power scaling
  spScale?: number;            // Spell Power scaling
  threatMult?: number;         // Additional multiplier on threat
  flatBonusThreat?: number;    // Extra threat (e.g. Sunder Strike)
  rageGain?: number;           // For Vanguard / Dawnbringer generators
  focusGain?: number;          // For Wildstalker generators
  isForged?: boolean;
  forgedSlotIndex?: 0 | 1 | 2;
  delivery?: SkillDelivery;
  bonusCritPct?: number;
  lifestealPct?: number;
  executeBonusPct?: number;
  partyManaRestorePct?: number;
  ccKind?: CrowdControlKind;
  ccDurationTicks?: number;
  ccBreakOnDamage?: boolean;
  threatDropPct?: number;
  threatDropAllEnemies?: boolean;
  fadeDurationTicks?: number;
  fadeFlatSuppression?: number;
  buffApplied?: {
    id: string;
    name: string;
    durationTicks: number;
    isDebuff?: boolean;
    hotPower?: number;
    dotPower?: number;
    statModifiers?: Partial<PrimaryStats>;
    damageTakenMult?: number;
    dodgeBonus?: number;
    threatMult?: number;
    ccKind?: CrowdControlKind;
    breakOnDamage?: boolean;
    threatSuppressionFlat?: number;
    threatSuppressionPct?: number;
  };
  summonArchetypeId?: string;
  summonCount?: number;
  isBossWipeCheck?: boolean;
}

export interface TalentDef {
  id: string;
  name: string;
  branch: string;
  tier: 0 | 1 | 2 | 3 | 4;
  col?: 0 | 1 | 2;
  prereqId?: string;
  iconSkillId?: string;
  capstoneSkillId?: string;
  maxRanks: number;
  description: string;
  effects: {
    staminaPct?: number;
    strengthPct?: number;
    agilityPct?: number;
    intellectPct?: number;
    spiritPct?: number;
    armorPct?: number;
    damagePct?: number;
    healPct?: number;
    critPct?: number;
    threatPct?: number;
    manaRegenPct?: number;
    rageGainPct?: number;
  };
}

export interface ClassDef {
  id: ClassId;
  name: string;
  title: string;
  role: Role;
  resourceType: ResourceType;
  maxResourceBase: number;
  color: string;
  raidBuff: RaidBuffSummary;
  baseStats: PrimaryStats;
  statsPerLevel: PrimaryStats;
  attackRange: number;
  autoAttackTicks: number;
  skillIds: string[];
  defaultGambits: GambitRule[];
  talentBranches: [string, string, string];
  talents: TalentDef[];
}

export type FactionId =
  | 'sunspire_vanguard'
  | 'emerald_expedition'
  | 'ironforge_hearthguard'
  | 'argent_dawnblade';

export type RealmTheme =
  | 'SUNSPIRE'
  | 'WESTFALL'
  | 'STRANGLETHORN'
  | 'FROSTPEAK'
  | 'ASHEN'
  | 'DRAGONSPINE'
  | 'IRONDEEP'
  | 'ZIGGURAT'
  | 'FROSTCROWN'
  | 'MOLTEN';

export type KingdomId =
  | 'EASTERN_CROWN'
  | 'SOUTHERN_FRONTIER'
  | 'SOUTHERN_ISLES'
  | 'FROST_VOLCANIC'
  | 'NORTHERN_CALDERA';

export type ZoneRegionKind =
  | 'CAPITAL'
  | 'CAPITAL_HUB'
  | 'WILD'
  | 'WILD_FRONTIER'
  | 'WILD_OUTPOST'
  | 'HARBOR'
  | 'PIRATE_HARBOR'
  | 'VALLEY'
  | 'ORE_VALLEY'
  | 'STRONGHOLD'
  | 'FACTION_STRONGHOLD'
  | 'FACTION_FORTRESS'
  | 'ARENA'
  | 'ARENA_ISLE'
  | 'WORLD_BOSS'
  | 'WORLD_BOSS_LAIR';

export type DungeonDifficulty = 'NORMAL' | 'HEROIC' | 'MYTHIC';
export type DungeonRouteId =
  | 'STANDARD'
  | 'STEALTH_SKIP'
  | 'TREASURE_VAULT'
  | 'VAULT_ASSAULT'
  | 'SECRET_ALTAR'
  | 'HIDDEN_ALTAR';

export interface ActiveWorldBuff {
  flaskId: string;
  remainingTicks: number;
  totalTicks: number;
}

export type GuildPerkId =
  | 'fast_track'
  | 'cash_flow'
  | 'guild_war_banner'
  | 'arcane_reclamation'
  | 'for_great_justice'
  | 'bountiful_harvest';

export type GatheringSpecialty = 'MINING' | 'HERBALISM' | 'ENCHANTING' | 'SCOUTING' | 'EXPEDITION';

export interface GuildBonuses {
  xpPct: number;
  goldPct: number;
  dustPct: number;
  repPct: number;
  combatPowerPct: number;
  missionSpeedPct: number;
  missionYieldPct: number;
}

export interface GuildMemberState {
  id: string;
  recruited: boolean;
  level: number;
  xp: number;
  xpToNext: number;
  missionsCompleted: number;
}

export interface ActiveGatheringMission {
  id: string;
  missionId: string;
  memberId: string;
  remainingTicks: number;
  totalTicks: number;
  completed: boolean;
  autoRepeat: boolean;
}

export interface GuildState {
  name: string;
  level: number;
  xp: number;
  xpToNext: number;
  perkPointsAvailable: number;
  perks: Record<GuildPerkId, number>;
  members: GuildMemberState[];
  activeMissions: ActiveGatheringMission[];
  totalMissionsCompleted: number;
}

export interface EnemyArchetype {
  id: string;
  name: string;
  role: Role;
  isBoss?: boolean;
  levelOffset: number;
  hpMult: number;
  dmgMult: number;
  armor: number;
  attackRange: number;
  autoAttackTicks: number;
  moveSpeed: number;
  visualKind:
    | 'WOLF'
    | 'GOBLIN'
    | 'TREANT'
    | 'GOLEM'
    | 'BANDIT'
    | 'PANTHER'
    | 'TROLL'
    | 'MINER'
    | 'SPARK'
    | 'DRAGON'
    | 'EMBERLORD'
    | 'BOSS_KRAGG'
    | 'BOSS_VAELEN';
  colorPrimary: string;
  colorAccent: string;
  scale: number;
  gambits: GambitRule[];
  xpReward: number;
  goldReward: number;
}

export interface ZoneEcologyInfo {
  outpostName?: string;
  outpostZh?: string;
  outpostEn?: string;
  oreHerbNode?: string;
  gatheringNodeZh?: string;
  gatheringNodeEn?: string;
  sideQuestTitle?: string;
  sideQuestZh?: string;
  sideQuestEn?: string;
  rareEliteName?: string;
  rareEliteZh?: string;
  rareEliteEn?: string;
  hiddenChestName?: string;
  hiddenTreasureZh?: string;
  hiddenTreasureEn?: string;
}

export interface ZoneDef {
  id: string;
  actNumber: 1 | 2 | 3 | 4;
  kingdom?: KingdomId;
  kingdomId?: KingdomId;
  regionKind?: ZoneRegionKind;
  isSafeHub?: boolean;
  connectedZoneIds?: string[];
  flightLinks?: string[];
  ecology?: ZoneEcologyInfo;
  name: string;
  subtitle: string;
  levelMin: number;
  levelMax: number;
  killsRequiredForDungeon: number;
  linkedDungeonId: string;
  mapCoords: { x: number; y: number };
  theme: RealmTheme;
  enemyPool: string[];
  packSizeMin: number;
  packSizeMax: number;
}

export interface DungeonEncounterDef {
  id: string;
  name: string;
  isBoss: boolean;
  enemies: Array<{ archetypeId: string; level: number }>;
  hintOnWipe?: string;
}

export interface DungeonDef {
  id: string;
  actNumber: 1 | 2 | 3 | 4;
  name: string;
  subtitle: string;
  recommendedLevel: number;
  isRaid?: boolean;
  unlockZoneId: string;
  mapCoords: { x: number; y: number };
  theme: RealmTheme;
  encounters: DungeonEncounterDef[];
}

export type SimEvent =
  | {
      type: 'DAMAGE';
      tick: number;
      sourceId: string;
      targetId: string;
      skillId: string;
      skillName: string;
      amount: number;
      isCrit: boolean;
      isDodge?: boolean;
      isParry?: boolean;
      isBlock?: boolean;
      isMiss?: boolean;
      isGlancing?: boolean;
      isCrushingBlow?: boolean;
      school: DamageSchool;
      isAoE?: boolean;
    }
  | {
      type: 'HEAL';
      tick: number;
      sourceId: string;
      targetId: string;
      skillId: string;
      skillName: string;
      amount: number;
      effectiveAmount: number;
      isCrit: boolean;
    }
  | {
      type: 'INTERRUPT';
      tick: number;
      sourceId: string;
      targetId: string;
      interruptedSkillId: string;
      interruptedSkillName: string;
    }
  | { type: 'TAUNT'; tick: number; sourceId: string; targetId: string }
  | { type: 'UNIT_DIED'; tick: number; unitId: string; unitName: string; isPlayer: boolean }
  | { type: 'LOOT_DROPPED'; tick: number; item: GeneratedItem; autoSalvaged: boolean }
  | { type: 'WAVE_CLEARED'; tick: number; zoneId: string; killsCurrent: number; killsRequired: number }
  | { type: 'PARTY_WIPE'; tick: number; reason: string }
  | { type: 'DUNGEON_CLEARED'; tick: number; dungeonId: string; dungeonName: string }
  | { type: 'LEVEL_UP'; tick: number; unitId: string; unitName: string; newLevel: number }
  | { type: 'PROC'; tick: number; unitId: string; itemName: string; effectText: string }
  | { type: 'COMBO_TRIGGERED'; tick: number; comboId: string; label: string; targetId: string }
  | { type: 'RALLY_BANNER'; tick: number; x: number; z: number }
  | { type: 'GUILD_LEVEL_UP'; tick: number; newLevel: number }
  | { type: 'GUILD_MISSION_COMPLETE'; tick: number; missionId: string; memberId: string }
  | { type: 'RUNE_DROPPED'; tick: number; runeId: RuneId; isHighRune: boolean }
  | { type: 'BOSS_CAST_WARNING'; tick: number; bossId: string; bossName: string; skillName: string; interruptible: boolean }
  | { type: 'HAZARD_DETONATE'; tick: number; x: number; z: number; radius: number; school: DamageSchool; dodgedByMc: boolean }
  | { type: 'TACTICAL_DASH'; tick: number; unitId: string; fromX: number; fromZ: number; toX: number; toZ: number }
  | { type: 'WARBAND_ULTIMATE'; tick: number; kind: 'HEROISM' | 'AEGIS_WALL'; label: string }
  | { type: 'BATTLEFIELD_INTERACT'; tick: number; objectId: string; kind: BattlefieldObjectKind; x: number; z: number; rewardText: string }
  | { type: 'ELITE_AMBUSH'; tick: number; label: string }
  | { type: 'CAMP_REST_START'; tick: number; durationTicks: number }
  | { type: 'CAMP_REST_END'; tick: number }
  | { type: 'EQUIPMENT_REPAIRED'; tick: number; itemsRepaired: number; goldSpent: number }
  | { type: 'RESURRECTION_SICKNESS'; tick: number; durationTicks: number; preventedBySoulstone: boolean }
  | { type: 'WAR_RIG_BOARDED'; tick: number; x: number; z: number }
  | { type: 'WAR_RIG_DISMOUNTED'; tick: number; x: number; z: number }
  | { type: 'WAR_RIG_CANNON_IMPACT'; tick: number; x: number; z: number; radius: number; totalDamage: number; hits: number }
  | { type: 'WAR_RIG_RAM_KNOCKBACK'; tick: number; targetId: string; fromX: number; fromZ: number; toX: number; toZ: number; damage: number }
  | { type: 'WAR_RIG_STEAM_VENT'; tick: number; x: number; z: number; heatVented: number }
  | { type: 'WAR_RIG_DESTROYED'; tick: number; x: number; z: number }
  | { type: 'WAR_RIG_UPGRADED'; tick: number; partId: WarRigPartId; newTier: number; visualAttachmentId: string }
  | { type: 'FUEL_DROPPED'; tick: number; cells: number }
  | { type: 'MOUNT_TOGGLED'; tick: number; mounted: boolean; mountId: MountId }
  | { type: 'CAVALRY_CHARGE'; tick: number; fromX: number; fromZ: number; toX: number; toZ: number; hits: number; totalDamage: number; mountId: MountId }
  | { type: 'MOUNT_DAZED'; tick: number; unitId: string }
  | { type: 'PET_EVOLVED'; tick: number; petId: PetSpeciesId; newStage: PetEvolutionStage; stageName: string; visualStageId: string }
  | { type: 'PET_BEAST_SOUL'; tick: number; petId: PetSpeciesId; skillName: string; x: number; z: number; totalDamage: number }
  | { type: 'PET_LOOT_FETCHED'; tick: number; orbId: string; x: number; z: number; goldBonus: number; dustBonus: number; label: string }
  | { type: 'SIEGE_GATE_DAMAGED'; tick: number; damage: number; fromWarRig: boolean; gateHp: number; gateMaxHp: number; stage: SiegeGateStage }
  | { type: 'SIEGE_GATE_BREACHED'; tick: number; invasionId: string; gateName: string }
  | { type: 'SIEGE_INVASION_CLEARED'; tick: number; invasionId: string; conquestMarks: number; goldReward: number }
  | { type: 'MYTHIC_KEYSTONE_CLEARED'; tick: number; dungeonId: string; keystoneLevel: number; timed: boolean; levelDelta: number; ratingGain: number }
  | { type: 'DBM_RAID_ALERT'; tick: number; label: string; labelZh: string; mechanic: DBMMechanicKind; severity: DBMAlertSeverity }
  | { type: 'RAID_PHASE_TRANSITION'; tick: number; bossName: string; phase: 2 | 3 }
  | { type: 'AUCTION_TRADE'; tick: number; kind: 'BOUGHT' | 'SOLD'; commodityName: string; goldAmount: number }
  | {
      type: 'FELLOW_ASSIST';
      tick: number;
      fellowId: string;
      fellowName: string;
      kind: 'HEAL_ALLY' | 'DAMAGE_ENEMY';
      targetId: string;
      amount: number;
      school: DamageSchool;
    }
  | {
      type: 'CC_APPLIED';
      tick: number;
      sourceId: string;
      targetId: string;
      skillId: string;
      skillName: string;
      ccKind: CrowdControlKind;
      durationTicks: number;
      drLevel: number;
    }
  | {
      type: 'CC_BROKEN';
      tick: number;
      targetId: string;
      breakerId: string;
      ccName: string;
    }
  | {
      type: 'THREAT_DROP';
      tick: number;
      sourceId: string;
      skillName: string;
      reductionPct: number;
      temporary: boolean;
    }
  | {
      type: 'CAST_CANCELLED';
      tick: number;
      unitId: string;
      skillName: string;
      reason: 'OVERHEAL_SAVE' | 'TARGET_DEAD';
    }
  | {
      type: 'WAVE_RESPITE_ENTERED';
      tick: number;
      reason: 'WAVE_CYCLE' | 'DUNGEON_HALL' | 'MANUAL';
      wavesClearedTotal: number;
      nextIsBossWave: boolean;
    }
  | {
      type: 'WAVE_HORN_SOUNDED';
      tick: number;
      waveNumber: number;
      isBossWave: boolean;
    }
  | {
      type: 'WAVE_SHRINE_PICKED';
      tick: number;
      buffId: WaveShrineBuffId;
    }
  | {
      type: 'ELEMENTAL_REACTION';
      tick: number;
      reactionId: ElementalReactionId;
      targetId: string;
      x: number;
      z: number;
      school: DamageSchool;
      labelZh: string;
      labelEn: string;
      damage: number;
    }
  | {
      type: 'PERFECT_COUNTER_STRIKE';
      tick: number;
      actorId: string;
      targetId: string;
      x: number;
      z: number;
      damage: number;
    }
  | {
      type: 'BOUNTY_COMPLETED';
      tick: number;
      rewardGold: number;
      rewardDust: number;
      bountiesCompleted: number;
      streakMult?: number;
    }
  | {
      type: 'SYNERGY_UNLOCKED';
      tick: number;
      tag: RunSynergyTag;
    }
  | {
      type: 'STANCE_CHANGED';
      tick: number;
      stance: WarbandStance;
    }
  | {
      type: 'BOSS_STAGGER_BREAK';
      tick: number;
      targetId: string;
      targetName: string;
      x: number;
      z: number;
      bonusGold: number;
    }
  | {
      type: 'EMPOWERED_PROC_CAST';
      tick: number;
      actorId: string;
      skillId: string;
      skillName: string;
      x: number;
      z: number;
    }
  | {
      type: 'WILD_ENCOUNTER_ANNOUNCED';
      tick: number;
      kind: 'SILVER_RARE_ELITE' | 'GOLDEN_GOBLIN' | 'RUNIC_CHEST' | 'CARAVAN_RESCUE';
      titleZh: string;
      titleEn: string;
    };

export interface GroundHazard {
  id: string;
  kind: 'FIRE_METEOR' | 'VOID_ERUPTION' | 'FROST_NOVA' | 'CLEAVE_SLAM';
  sourceId: string;
  x: number;
  z: number;
  radius: number;
  remainingTicks: number;
  totalTicks: number;
  damage: number;
  school: DamageSchool;
}

export type BattlefieldObjectKind =
  | 'TREASURE_CHEST'
  | 'ANCIENT_RUNIC_CHEST'
  | 'CARAVAN_RESCUE'
  | 'SHRINE_FRENZY'
  | 'SHRINE_AEGIS'
  | 'SHRINE_FORTUNE';

export interface BattlefieldObject {
  id: string;
  kind: BattlefieldObjectKind;
  name: string;
  zhName: string;
  x: number;
  z: number;
  remainingTicks: number;
  totalTicks: number;
}

export interface ActiveShrineBuff {
  kind: 'SHRINE_FRENZY' | 'SHRINE_AEGIS' | 'SHRINE_FORTUNE';
  remainingTicks: number;
  totalTicks: number;
}

export interface TacticalState {
  comboCount: number;
  comboTimerTicks: number;
  overdrivePct: number;
  heroismTicks: number;
  aegisWallTicks: number;
  dashCooldownTicks: number;
  aegisCooldownTicks: number;
  heroismCooldownTicks: number;
  eliteAmbushCooldownTicks: number;
  perfectDodges: number;
  activeShrine: ActiveShrineBuff | null;
  hazards: GroundHazard[];
  objects: BattlefieldObject[];
}

export interface CombatLogEntry {
  id: number;
  tick: number;
  category: 'COMBAT' | 'HEAL' | 'LOOT' | 'SYSTEM' | 'ALERT';
  text: string;
}

export interface MeterEntry {
  unitId: string;
  name: string;
  classId: ClassId;
  dps: number;
  hps: number;
  threat: number;
  threatPct?: number;
  pullThresholdPct?: number;
  isAggroHolder?: boolean;
  threatStatus?: 'TANKING' | 'DANGER_OT' | 'WARNING' | 'SAFE';
  isFaded?: boolean;
  totalDamage: number;
  totalHeal: number;
}

export interface OfflineSummary {
  elapsedMs: number;
  mode: 'EXACT_SIM' | 'BENCHMARK_ANALYTICAL';
  ticksSimulated: number;
  kills: number;
  xpGained: number;
  goldGained: number;
  dustGained: number;
  itemsKept: GeneratedItem[];
  itemsAutoSalvaged: number;
  wipes: number;
  kpm?: number;
  survivalRate?: number;
  computeMs: number;
}

export interface SimSnapshot {
  tick: number;
  paused: boolean;
  speedMultiplier: 1 | 2 | 4;
  mode: 'FIELD' | 'DUNGEON';
  zoneId: string;
  dungeonId: string;
  dungeonEncounterIndex: number;
  dungeonEncounterTotal: number;
  dungeonEncounterName: string;
  dungeonUnlocked: boolean;
  unlockedDungeons: Record<string, boolean>;
  dungeonClearsById: Record<string, number>;
  autoPushDungeon: boolean;
  resurrectCountdownTicks: number;
  lastWipeReason: string | null;
  killsInZone: Record<string, number>;
  totalKills: number;
  dungeonsCleared: number;
  gold: number;
  arcaneDust: number;
  autoSalvageThreshold: AutoSalvageThreshold;
  completedQuestIds: string[];
  craftCount: number;
  reputation: Record<FactionId, number>;
  purchasedRelicIds: string[];
  activeWorldBuffs: ActiveWorldBuff[];
  guild: GuildState;
  mainCharacterCreated: boolean;
  activeCompanionIds: string[];
  forgedSkills: ForgedSkillBlueprint[];
  compiledForgedSkills: ForgedSkillCompiled[];
  manualControl: ManualControlState;
  activeRaidBuffs: RaidBuffSummary[];
  partySynergies: PartySynergySummary[];
  titanRelics: TitanRelicsState;
  activeRunewordAuras: PartyRunewordAuras;
  tactical: TacticalState;
  hardcore: HardcorePacingState;
  warRig: WarRigState;
  warRigSpecs: WarRigDerivedSpecs;
  mountsAndPets: MountsAndPetsState;
  mountSpecs: MountDerivedSpecs;
  petSpecs: PetDerivedSpecs;
  endgame: EndgameSiegeRaidState;
  dawnLogs: DawnLogsState;
  auctionHouse: AuctionHouseState;
  fellowRealm: FellowRealmState;
  wavePacing: WavePacingState;
  playability: PlayabilityState;
  party: UnitState[];
  enemies: UnitState[];
  inventory: GeneratedItem[];
  meter: MeterEntry[];
  combatLog: CombatLogEntry[];
}

export interface SerializedGameState {
  version: number;
  savedAt: number;
  rngState: number;
  tick: number;
  mode: 'FIELD' | 'DUNGEON';
  zoneId: string;
  dungeonId: string;
  dungeonEncounterIndex: number;
  autoPushDungeon: boolean;
  killsInZone: Record<string, number>;
  totalKills: number;
  dungeonsCleared: number;
  dungeonClearsById?: Record<string, number>;
  gold: number;
  arcaneDust: number;
  autoSalvageThreshold: AutoSalvageThreshold;
  completedQuestIds?: string[];
  craftCount?: number;
  reputation?: Partial<Record<FactionId, number>>;
  purchasedRelicIds?: string[];
  activeWorldBuffs?: ActiveWorldBuff[];
  guild?: GuildState;
  mainCharacterCreated?: boolean;
  activeCompanionIds?: string[];
  forgedSkills?: ForgedSkillBlueprint[];
  controlMode?: ControlMode;
  autoCastSlots?: Record<string, boolean>;
  titanRelics?: TitanRelicsState;
  hardcore?: HardcorePacingState;
  warRig?: WarRigState;
  mountsAndPets?: MountsAndPetsState;
  endgame?: EndgameSiegeRaidState;
  dawnLogsArchived?: DawnLogsEncounterReport[];
  auctionHouse?: AuctionHouseState;
  fellowRealm?: FellowRealmState;
  wavePacing?: WavePacingState;
  playability?: PlayabilityState;
  party: UnitState[];
  inventory: GeneratedItem[];
}
