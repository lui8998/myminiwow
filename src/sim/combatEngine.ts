import { CLASSES, COMPANION_BY_ID, GAMBIT_PRESETS, TAVERN_COMPANIONS } from './data/classes';
import {
  computeGuildBonuses,
  computeMissionDurationTicks,
  computeMissionRewards,
  createInitialGuildState,
  GATHERING_MISSION_BY_ID,
  GUILD_DONATE_GOLD_COST,
  GUILD_DONATE_XP_GAIN,
  GUILD_MEMBER_BY_ID,
  GUILD_MEMBERS,
  GUILD_PERK_BY_ID,
  GUILD_PERKS,
  getPerkUpgradeGoldCost,
  guildXpForLevel,
  MAX_GUILD_LEVEL,
  memberXpForLevel,
} from './data/guild';
import {
  CAMPAIGN_QUESTS,
  FACTION_RELICS,
  getFactionForDungeon,
  getFactionForZone,
  SANCTUARY_FLASKS,
  WEAPON_ENCHANTS,
} from './data/journey';
import { getSkill } from './data/skills';
import { DUNGEON_LIST, DUNGEONS, ENEMY_ARCHETYPES, getZone, ZONES } from './data/zones';
import {
  calculateArmorDR,
  calculateDamageThreat,
  calculateHealThreatPerEnemy,
  computeUnitStats,
  distanceXZ,
  resolveStickyAggroTarget,
  scoreItemForClass,
  xpForLevel,
} from './formulas';
import { evaluateGambits, resolveSkillTarget } from './gambitEvaluator';
import {
  applyPermanentThreatDrop,
  breakCrowdControlOnDamage,
  computeOmenThreatTable,
  hasBreakableCC,
  isUnitIncapacitated,
  isUnitRooted,
  resolveCrowdControlApplication,
  resolveTauntApplication,
  selectCCDisciplinedPrimaryTarget,
  shouldCancelOverhealCast,
} from './systems/tacticalAI';
import {
  ALL_EQUIP_SLOTS,
  createStarterUniform,
  generateLootItem,
  shouldAutoSalvage,
} from './lootGenerator';
import {
  type AggregatedRaidBuffModifiers,
  createInitialManualControl,
  cycleTabTarget,
  enqueueManualSkill,
  evaluatePartyRaidBuffs,
  evaluatePartySynergies,
  RALLY_BANNER_DURATION_TICKS,
  tickManualQueueTimers,
} from './manualCommandQueue';
import { SeededRNG } from './rng';
import {
  compileForgedSkill,
  createDefaultForgedBlueprints,
} from './skillForgeEngine';
import { ENGRAVING_BY_ID } from './content/engravings';
import { LEGENDARY_WEAPON_CHAINS } from './content/legendaryQuests';
import {
  computePartyRunewordAuras,
  computeUnitEngravingModifiers,
  createInitialTitanRelicsState,
  forgeLegendaryWeaponItem,
  forgeRunewordItem,
  getNextRuneId,
  normalizeTitanRelicsState,
  rollRuneDrop,
  rollSocketedBaseDrop,
  toContentClassId,
  type EngravingSlot,
  type PartyRunewordAuras,
  type RuneId,
  type TitanRelicsState,
  type UnitEngravingModifiers,
} from './titanRelicsEngine';
import {
  applyEquipmentDurabilityWear,
  BASE_UNMOUNTED_RUN_SPEED_PER_TICK,
  calculatePartyRepairCost,
  canUnlockOverworldCruise,
  computeClassicKillXp,
  computeHardcoreMobDamage,
  computeHardcoreMobMaxHp,
  createInitialHardcorePacingState,
  evaluateCampRestTicksNeeded,
  evaluateLevelDeltaCombat,
  getMaxRestedXpPool,
  normalizeHardcorePacingState,
  repairPartyEquipment,
  resolveUnitWeaponSwing,
  RESURRECTION_SICKNESS_TICKS,
  WIPE_DURABILITY_LOSS,
  type HardcorePacingState,
} from './systems/hardcorePacing';
import {
  absorbWarRigDamage,
  assignDefaultCrewStations,
  computeRamKnockbackPosition,
  computeWarRigSpecs,
  createInitialWarRigState,
  getWarRigFuelGoldCost,
  getWarRigHullRepairCost,
  getWarRigUpgradeCost,
  normalizeWarRigState,
  reassignCrewStation,
  stepWarRigPhysicsTick,
  WAR_RIG_PART_CATALOG,
  type WarRigDerivedSpecs,
  type WarRigPartId,
  type WarRigState,
  type WarRigStationId,
} from './systems/siegeVehicleEngine';
import {
  computeMountSpecs,
  computePetSpecs,
  createInitialMountsAndPetsState,
  getBardingUpgradeCost,
  grantPetXp,
  MOUNT_CATALOG,
  normalizeMountsAndPetsState,
  PET_CATALOG,
  type BardingSlotId,
  type MountDerivedSpecs,
  type MountId,
  type MountsAndPetsState,
  type PetDerivedSpecs,
  type PetSpeciesId,
} from './systems/mountsAndPetsEngine';
import {
  applyBolsteringOnMobDeath,
  applySanguineOnMobDeath,
  applySiegeGateDamage,
  computeKeystoneClearUpgrade,
  computeMythicScaling,
  createActiveSiegeInvasion,
  createInitialEndgameSiegeRaidState,
  getSiegeInvasionDef,
  initializeRaidBossScript,
  MYTHIC_DEATH_PENALTY_TICKS,
  normalizeEndgameSiegeRaidState,
  resolveMythicAffixesForLevel,
  tickRaidEncounter,
  type EndgameSiegeRaidState,
} from './systems/siegeAndRaidEngine';
import { DawnLogsTracker } from './systems/wclCombatParser';
import {
  AUCTION_COMMODITY_BY_ID,
  AUCTION_MARKET_CYCLE_TICKS,
  createInitialAuctionHouseState,
  normalizeAuctionHouseState,
  stepAuctionMarketCycle,
  type AuctionHouseState,
} from './systems/auctionHouseSim';
import {
  createInitialFellowRealmState,
  handlePlayerRealmChat,
  normalizeFellowRealmState,
  stepFellowRealmTick,
  type FellowRealmState,
} from './systems/fellowPlayersEngine';
import {
  createInitialWavePacingState,
  enterManualRespite,
  getWaveBlessingModifiers,
  normalizeWavePacingState,
  onWaveClearedPacing,
  selectWaveShrineBuff,
  soundHornStartNextWave,
  WAVE_SHRINE_BUFFS,
  type WavePacingState,
  type WaveRespiteInterval,
  type WaveShrineBuffId,
} from './systems/wavePacingEngine';
import {
  addSynergyFromShrineBuff,
  advanceLiveBounty,
  applyStaggerDamage,
  consumeEmpoweredProc,
  consumePerfectCounterStrike,
  createInitialPlayabilityState,
  evaluateElementalReaction,
  getFeverModifiers,
  normalizePlayabilityState,
  recordFeverKill,
  RUN_SYNERGY_DEFS,
  tickPlayabilityTimers,
  triggerEmpoweredProc,
  triggerPerfectCounterWindow,
  WARBAND_STANCES,
  type ElementalPrimerEntry,
  type LiveBountyKind,
  type PlayabilityState,
  type WarbandStance,
} from './systems/playabilityEngine';
import type {
  ActiveWorldBuff,
  AutoSalvageThreshold,
  BattlefieldObject,
  BattlefieldObjectKind,
  ClassId,
  CombatLogEntry,
  ControlMode,
  EquipSlot,
  FactionId,
  ForgedSkillBlueprint,
  ForgedSkillCompiled,
  GambitRule,
  GeneratedItem,
  GroundHazard,
  GuildBonuses,
  GuildPerkId,
  GuildState,
  ManualControlState,
  MeterEntry,
  SerializedGameState,
  SimEvent,
  SimSnapshot,
  SkillDef,
  TacticalState,
  UnitState,
} from './types';

function createInitialTacticalState(): TacticalState {
  return {
    comboCount: 0,
    comboTimerTicks: 0,
    overdrivePct: 35,
    heroismTicks: 0,
    aegisWallTicks: 0,
    dashCooldownTicks: 0,
    aegisCooldownTicks: 0,
    heroismCooldownTicks: 0,
    eliteAmbushCooldownTicks: 0,
    perfectDodges: 0,
    activeShrine: null,
    hazards: [],
    objects: [],
  };
}

export const TICK_MS = 100; // 10Hz deterministic fixed timestep (400ms Spell Queue = 4 ticks)
export const STANDARD_GCD_TICKS = 15; // 1.5s
export const FSR_TICKS = 50; // 5.0s Five-Second Rule
export const MAX_BAG_SLOTS = 32;
export const RESURRECT_TICKS = 30; // 3.0s resurrect on wipe

const FORMATION_SLOTS: Array<{ x: number; z: number }> = [
  { x: -2.0, z: 0.4 },   // Slot 0 (MC / Front-mid)
  { x: -2.5, z: -1.6 },  // Slot 1 (Frontline Tank / Melee)
  { x: -5.8, z: 2.1 },   // Slot 2 (Healer Backline)
  { x: -6.2, z: -0.4 },  // Slot 3 (Ranged DPS 1)
  { x: -3.6, z: -2.5 },  // Slot 4 (Flanker / Ranged DPS 2)
];

function getSpawnForHero(hero: UnitState, slotIndex: number): { x: number; z: number } {
  if (hero.role === 'TANK') {
    return slotIndex === 0 ? { x: -1.9, z: 0.2 } : { x: -2.3, z: -1.3 };
  }
  if (hero.role === 'HEALER') {
    return { x: -6.0, z: 2.0 };
  }
  if (hero.classId === 'SHADOWBLADE') {
    return { x: -3.2, z: -2.3 };
  }
  if (hero.classId === 'WILDSTALKER') {
    return { x: -6.4, z: -2.2 };
  }
  return FORMATION_SLOTS[slotIndex] ?? { x: -5.5, z: 0 };
}

interface MeterAccumulator {
  damageWindow: Array<{ tick: number; amount: number }>;
  healWindow: Array<{ tick: number; amount: number }>;
  totalDamage: number;
  totalHeal: number;
}

export class CombatEngine {
  public rng: SeededRNG;
  public tickCount = 0;
  public mcHoldPos: { x: number; z: number } | null = null;
  private mcHoldGraceTicks = 0;
  /** True only on ephemeral clones created inside runOfflineCatchup() to skip UI-only log/chat telemetry. */
  public headlessBenchmark = false;
  public paused = false;
  public speedMultiplier: 1 | 2 | 4 = 1;
  public mode: 'FIELD' | 'DUNGEON' = 'FIELD';
  public zoneId = 'sunspire_woods';
  public dungeonId = 'irondeep_mines';
  public dungeonEncounterIndex = 0;
  public autoPushDungeon = false;
  public resurrectCountdownTicks = 0;
  public lastWipeReason: string | null = null;
  public killsInZone: Record<string, number> = {
    sunspire_woods: 0,
    westfall_plains: 0,
    stranglethorn_wilds: 0,
    frostpeak_crags: 0,
    ashen_wastes: 0,
    dragonspine_citadel: 0,
  };
  public totalKills = 0;
  public dungeonsCleared = 0;
  public dungeonClearsById: Record<string, number> = {
    irondeep_mines: 0,
    sunken_ziggurat: 0,
    frostcrown_sanctum: 0,
    molten_sanctum: 0,
  };
  public gold = 25;
  public arcaneDust = 0;
  public autoSalvageThreshold: AutoSalvageThreshold = 'POOR';
  public completedQuestIds: string[] = [];
  public craftCount = 0;
  public reputation: Record<FactionId, number> = {
    sunspire_vanguard: 0,
    emerald_expedition: 0,
    ironforge_hearthguard: 0,
    argent_dawnblade: 0,
  };
  public purchasedRelicIds: string[] = [];
  public activeWorldBuffs: ActiveWorldBuff[] = [];
  public guild: GuildState = createInitialGuildState();

  // v2.0 Chronicles of Dawnshire State
  public mainCharacterCreated = false;
  public activeCompanionIds: string[] = [
    'comp_garret',
    'comp_elara',
    'comp_fizzlebang',
    'comp_vane',
  ];
  public forgedSkills: ForgedSkillBlueprint[] = createDefaultForgedBlueprints('DAWNBRINGER');
  public compiledForgedSkills: ForgedSkillCompiled[] = [];
  public manualControl: ManualControlState = createInitialManualControl();
  public titanRelics: TitanRelicsState = createInitialTitanRelicsState();
  public tactical: TacticalState = createInitialTacticalState();
  public hardcore: HardcorePacingState = createInitialHardcorePacingState(1);
  public warRig: WarRigState = createInitialWarRigState();
  public mountsAndPets: MountsAndPetsState = createInitialMountsAndPetsState();
  public endgame: EndgameSiegeRaidState = createInitialEndgameSiegeRaidState();
  public dawnLogsTracker: DawnLogsTracker = new DawnLogsTracker();
  public auctionHouse: AuctionHouseState = createInitialAuctionHouseState();
  public fellowRealm: FellowRealmState = createInitialFellowRealmState(1);
  public wavePacing: WavePacingState = createInitialWavePacingState();
  public playability: PlayabilityState = createInitialPlayabilityState();
  private elementalPrimers: Map<string, ElementalPrimerEntry> = new Map();

  public party: UnitState[] = [];
  public enemies: UnitState[] = [];
  public inventory: GeneratedItem[] = [];
  public combatLog: CombatLogEntry[] = [];

  private enemySeq = 1;
  private logSeq = 1;
  private missionSeq = 1;
  private baseSeq = 1;
  private tacticalSeq = 1;
  private lootOrbSeq = 1;
  private spawnDelayTicks = 0;
  private cachedGuildBonuses: GuildBonuses | null = null;
  private cachedRaidBuffs: AggregatedRaidBuffModifiers | null = null;
  private cachedRunewordAuras: PartyRunewordAuras | null = null;
  private cachedEngravingMods: Map<string, UnitEngravingModifiers> = new Map();
  private cachedManaRegenFSR: Map<string, number> = new Map();
  private cachedDerivedStats: Map<string, ReturnType<typeof computeUnitStats>['derived']> = new Map();
  private procIcdMap: Map<string, number> = new Map();
  private customSkillLookup: Record<string, SkillDef> = {};
  private meterMap: Map<string, MeterAccumulator> = new Map();
  private tacticalRng: SeededRNG;

  constructor(seed: number = 1337420) {
    this.rng = new SeededRNG(seed);
    this.tacticalRng = new SeededRNG((seed ^ 0x9e3779b9) >>> 0);
    this.auctionHouse = createInitialAuctionHouseState(this.tacticalRng);
    this.initializeParty('Aldric Dawncrest', 'DAWNBRINGER');
    this.spawnFieldWave();
    this.dawnLogsTracker.startEncounter(getZone(this.zoneId).name, 'FIELD', 0, this.party);
  }

  private createHeroUnit(
    id: string,
    name: string,
    classId: ClassId,
    slotIndex: number,
    options: { isMainCharacter?: boolean; companionId?: string; level?: number } = {},
  ): UnitState {
    const def = CLASSES[classId];
    const level = Math.max(1, options.level ?? 1);
    const equipment: Partial<Record<EquipSlot, GeneratedItem>> = createStarterUniform(classId);

    const baseStats = {
      stamina: Math.round(def.baseStats.stamina + (level - 1) * def.statsPerLevel.stamina),
      strength: Math.round(def.baseStats.strength + (level - 1) * def.statsPerLevel.strength),
      agility: Math.round(def.baseStats.agility + (level - 1) * def.statsPerLevel.agility),
      intellect: Math.round(def.baseStats.intellect + (level - 1) * def.statsPerLevel.intellect),
      spirit: Math.round(def.baseStats.spirit + (level - 1) * def.statsPerLevel.spirit),
      armor: Math.round(def.baseStats.armor + (level - 1) * def.statsPerLevel.armor),
    };

    const unit: UnitState = {
      id,
      name,
      isPlayer: true,
      isMainCharacter: options.isMainCharacter,
      companionId: options.companionId,
      classId,
      role: def.role,
      level,
      xp: 0,
      xpToNext: xpForLevel(level),
      pos: { x: -3, z: 0 },
      facing: 0,
      hp: 100,
      maxHp: 100,
      resource: def.resourceType === 'RAGE' ? 0 : def.maxResourceBase,
      maxResource: def.maxResourceBase,
      resourceType: def.resourceType,
      baseStats,
      computedStats: { ...baseStats },
      weaponDamage: 10,
      attackRange: def.attackRange,
      moveSpeed: BASE_UNMOUNTED_RUN_SPEED_PER_TICK,
      autoAttackIntervalTicks: resolveUnitWeaponSwing(classId, equipment.MainHand, equipment.OffHand).swingTicks10Hz,
      autoAttackTimerTicks: 4 + slotIndex,
      gcdRemainingTicks: 0,
      ticksSinceManaSpend: FSR_TICKS,
      castState: null,
      cooldowns: {},
      buffs: [],
      threatTable: {},
      currentTargetId: null,
      gambits: def.defaultGambits.map((g) => ({ ...g, condition: { ...g.condition } })),
      equipment,
      talents: {},
      talentPointsAvailable: level,
    };

    const sp = getSpawnForHero(unit, slotIndex);
    unit.pos = { x: sp.x, z: sp.z };

    this.meterMap.set(unit.id, {
      damageWindow: [],
      healWindow: [],
      totalDamage: 0,
      totalHeal: 0,
    });
    return unit;
  }

  private initializeParty(mcName: string, mcClassId: ClassId, companionIds?: string[]): void {
    this.meterMap.clear();
    const chosenCompanions = companionIds ?? this.pickBalancedCompanionsForClass(mcClassId);
    this.activeCompanionIds = chosenCompanions.slice(0, 4);

    const mc = this.createHeroUnit('hero-mc', mcName, mcClassId, 0, {
      isMainCharacter: true,
      level: 1,
    });

    const companions = this.activeCompanionIds.map((compId, idx) => {
      const tpl = COMPANION_BY_ID[compId] ?? TAVERN_COMPANIONS[idx];
      return this.createHeroUnit(`hero-${tpl.id}`, tpl.nameEn, tpl.classId, idx + 1, {
        companionId: tpl.id,
        level: 1,
      });
    });

    this.party = [mc, ...companions];
    this.forgedSkills = createDefaultForgedBlueprints(mcClassId);
    this.rebuildForgedSkillCache();
    this.syncMcForgedGambits();

    const defaultAutoIds = [
      ...CLASSES[mcClassId].skillIds,
      ...this.compiledForgedSkills.filter((f) => f.blueprint.enabled).map((f) => f.skillDef.id),
    ];
    this.manualControl = createInitialManualControl(defaultAutoIds);

    this.invalidateCaches();
    for (const hero of this.party) {
      this.syncUnitDerivedStats(hero, true);
    }
    this.warRig = createInitialWarRigState(this.party);
  }

  private pickBalancedCompanionsForClass(mcClassId: ClassId): string[] {
    // Always preserve Holy Trinity + iconic companions (including Garret, Elara, Fizzlebang, Vane when possible)
    if (mcClassId === 'DAWNBRINGER') {
      return ['comp_garret', 'comp_elara', 'comp_fizzlebang', 'comp_vane'];
    }
    if (mcClassId === 'VANGUARD') {
      return ['comp_elara', 'comp_fizzlebang', 'comp_vane', 'comp_kaelia'];
    }
    if (mcClassId === 'CLERIC') {
      return ['comp_garret', 'comp_alistair', 'comp_fizzlebang', 'comp_kaelia'];
    }
    if (mcClassId === 'ARCANIST') {
      return ['comp_garret', 'comp_elara', 'comp_vane', 'comp_kaelia'];
    }
    if (mcClassId === 'SHADOWBLADE') {
      return ['comp_garret', 'comp_elara', 'comp_fizzlebang', 'comp_kaelia'];
    }
    // WILDSTALKER
    return ['comp_garret', 'comp_elara', 'comp_fizzlebang', 'comp_vane'];
  }

  public createMainCharacter(rawName: string, classId: ClassId): boolean {
    if (!CLASSES[classId]) return false;
    const cleanName = rawName.trim().slice(0, 24) || `${CLASSES[classId].name} Hero`;
    this.mainCharacterCreated = true;
    this.initializeParty(cleanName, classId);
    this.spawnFieldWave();
    this.pushLog('SYSTEM', `${cleanName} (${CLASSES[classId].name}) leads the Dawnshire Warband!`);
    return true;
  }

  public getMainCharacter(): UnitState {
    return this.party.find((p) => p.isMainCharacter) ?? this.party[0];
  }

  public swapCompanion(slotIndex: number, companionId: string): boolean {
    if (slotIndex < 1 || slotIndex > 4) return false;
    const tpl = COMPANION_BY_ID[companionId];
    if (!tpl) return false;
    if (this.activeCompanionIds.includes(companionId)) return false;

    const avgLevel = Math.max(
      1,
      Math.round(this.party.reduce((s, p) => s + p.level, 0) / Math.max(1, this.party.length)),
    );
    const oldUnit = this.party[slotIndex];
    const newHero = this.createHeroUnit(`hero-${tpl.id}`, tpl.nameEn, tpl.classId, slotIndex, {
      companionId: tpl.id,
      level: oldUnit?.level ?? avgLevel,
    });
    if (oldUnit) {
      newHero.xp = oldUnit.xp;
    }

    this.party[slotIndex] = newHero;
    this.activeCompanionIds[slotIndex - 1] = companionId;
    this.invalidateCaches();
    for (const h of this.party) {
      this.syncUnitDerivedStats(h, h.id === newHero.id);
    }
    this.warRig.crewAssignments = assignDefaultCrewStations(this.party);
    this.syncWarRigDerivedCaps(false);
    this.pushLog('SYSTEM', `${tpl.nameEn} (${CLASSES[tpl.classId].name}) joined the active 5-man party!`);
    return true;
  }

  private invalidateCaches(): void {
    this.cachedGuildBonuses = null;
    this.cachedRaidBuffs = null;
    this.cachedRunewordAuras = null;
    this.cachedEngravingMods.clear();
    this.cachedManaRegenFSR.clear();
    this.cachedDerivedStats.clear();
  }

  private rebuildForgedSkillCache(): void {
    const mc = this.getMainCharacter();
    const mcClass: ClassId = mc?.classId ?? 'DAWNBRINGER';
    this.compiledForgedSkills = this.forgedSkills.map((bp) => compileForgedSkill(bp, mcClass));
    this.customSkillLookup = {};
    for (const c of this.compiledForgedSkills) {
      this.customSkillLookup[c.skillDef.id] = c.skillDef;
    }
  }

  private syncMcForgedGambits(): void {
    const mc = this.getMainCharacter();
    if (!mc) return;
    // Remove old forged gambit rules and prepend enabled forged skills cleanly
    const baseGambits = mc.gambits.filter((g) => !g.skillId.startsWith('forged_slot_'));
    const forgedRules: GambitRule[] = [];
    for (const compiled of this.compiledForgedSkills) {
      if (!compiled.blueprint.enabled) continue;
      const sk = compiled.skillDef;
      let targetSelector: GambitRule['targetSelector'] = 'CURRENT_TARGET';
      let condition: GambitRule['condition'] = { type: 'ALWAYS' };
      if (sk.kind === 'INTERRUPT') {
        targetSelector = 'CASTING_ENEMY';
        condition = { type: 'TARGET_IS_CASTING' };
      } else if (sk.kind === 'HEAL') {
        targetSelector = 'LOWEST_HP_ALLY';
        condition = { type: 'HP_BELOW_PCT', threshold: 72 };
      } else if (sk.targetType === 'AOE_ENEMY') {
        condition = { type: 'ENEMY_COUNT_AT_LEAST', count: 2 };
      }
      forgedRules.push({
        id: `forged-g-${compiled.blueprint.slotIndex}`,
        enabled: true,
        targetSelector,
        condition,
        skillId: sk.id,
      });
    }
    // Keep Taunt/Interrupt base rules at the very top, then forged skills, then remaining fillers
    const topUrgent = baseGambits.filter(
      (g) => g.condition.type === 'TARGET_IS_CASTING' || g.targetSelector === 'HIGHEST_THREAT_LOOSE_ENEMY',
    );
    const rest = baseGambits.filter((g) => !topUrgent.includes(g));
    mc.gambits = [...topUrgent, ...forgedRules, ...rest];
  }

  public saveForgedSkill(blueprint: ForgedSkillBlueprint): ForgedSkillCompiled {
    const idx = Math.max(0, Math.min(2, blueprint.slotIndex)) as 0 | 1 | 2;
    const cleanBp: ForgedSkillBlueprint = {
      ...blueprint,
      slotIndex: idx,
      runeIds: blueprint.runeIds.slice(0, 3),
    };
    this.forgedSkills[idx] = cleanBp;
    this.rebuildForgedSkillCache();
    this.syncMcForgedGambits();
    const compiled = this.compiledForgedSkills[idx];
    this.manualControl.autoCastSlots[compiled.skillDef.id] = cleanBp.enabled;
    this.pushLog('SYSTEM', `Runic Skill Forged: [${compiled.skillDef.name}] (${compiled.skillDef.school})!`);
    return compiled;
  }

  // === HYBRID MANUAL + IDLE CONTROLS ===

  public setControlMode(mode: ControlMode): void {
    this.manualControl.controlMode = mode;
    if (mode === 'FULL_IDLE') {
      this.manualControl.moveTargetPos = null;
      this.manualControl.moveInput = { dx: 0, dz: 0 };
      this.mcHoldPos = null;
    }
    this.pushLog('SYSTEM', `Control Mode switched to ${mode}.`);
  }

  public queueManualSkill(skillId: string): void {
    enqueueManualSkill(this.manualControl, skillId);
  }

  public toggleAutoCastSlot(skillId: string): boolean {
    const current = this.manualControl.autoCastSlots[skillId] !== false;
    this.manualControl.autoCastSlots[skillId] = !current;
    return this.manualControl.autoCastSlots[skillId];
  }

  public setHardTarget(enemyId: string | null): void {
    if (!enemyId) {
      this.manualControl.hardTargetId = null;
      return;
    }
    const found = this.enemies.find((e) => e.id === enemyId && e.hp > 0);
    if (found) {
      this.manualControl.hardTargetId = found.id;
      const mc = this.getMainCharacter();
      if (mc) mc.currentTargetId = found.id;
    }
  }

  public cycleTarget(): string | null {
    const mc = this.getMainCharacter();
    const nextId = cycleTabTarget(
      this.enemies,
      this.manualControl.hardTargetId,
      mc ? mc.pos : { x: 0, z: 0 },
    );
    this.manualControl.hardTargetId = nextId;
    if (mc && nextId) {
      mc.currentTargetId = nextId;
    }
    return nextId;
  }

  public setMoveInput(dx: number, dz: number): void {
    const len = Math.hypot(dx, dz);
    const mc = this.getMainCharacter();
    if (len > 0.01) {
      this.manualControl.moveInput = { dx: dx / len, dz: dz / len };
      this.manualControl.moveTargetPos = null;
      if (mc) {
        this.mcHoldPos = { x: mc.pos.x, z: mc.pos.z };
        this.mcHoldGraceTicks = 45;
      }
    } else {
      const wasMoving = Math.hypot(this.manualControl.moveInput.dx, this.manualControl.moveInput.dz) > 0.01;
      this.manualControl.moveInput = { dx: 0, dz: 0 };
      if (wasMoving && mc) {
        this.mcHoldPos = { x: mc.pos.x, z: mc.pos.z };
        this.mcHoldGraceTicks = 45;
      }
    }
  }

  public setMoveTarget(x: number, z: number): void {
    const cx = Math.max(-16.5, Math.min(16.5, x));
    const cz = Math.max(-16.5, Math.min(16.5, z));
    this.manualControl.moveTargetPos = { x: cx, z: cz };
    this.mcHoldPos = { x: cx, z: cz };
    this.mcHoldGraceTicks = 45;
  }

  public dropRallyBanner(x?: number, z?: number, outEvents?: SimEvent[]): void {
    const mc = this.getMainCharacter();
    const bx = typeof x === 'number' ? Math.max(-15.5, Math.min(15.5, x)) : Math.max(-15.0, (mc?.pos.x ?? -3) - 2.2);
    const bz = typeof z === 'number' ? Math.max(-15.5, Math.min(15.5, z)) : (mc?.pos.z ?? 0) > 0 ? -3.4 : 3.4;
    if (this.manualControl.controlMode === 'FULL_IDLE') {
      this.mcHoldPos = null;
    }

    this.manualControl.rallyBanner = {
      x: bx,
      z: bz,
      remainingTicks: RALLY_BANNER_DURATION_TICKS,
      totalTicks: RALLY_BANNER_DURATION_TICKS,
    };
    // Grant brief tactical evade ward to all living heroes rallying
    for (const h of this.party) {
      if (h.hp <= 0) continue;
      this.applyBuffToUnit(h, {
        id: 'rally_evade',
        name: 'Rally Evasion',
        stacks: 1,
        remainingTicks: RALLY_BANNER_DURATION_TICKS,
        totalTicks: RALLY_BANNER_DURATION_TICKS,
        sourceId: mc?.id ?? h.id,
        damageTakenMult: 0.75,
        dodgeBonus: 0.2,
      });
    }
    outEvents?.push({ type: 'RALLY_BANNER', tick: this.tickCount, x: bx, z: bz });
    this.pushLog('ALERT', `Command Rally Banner planted! Squad regrouping & evading AoE for 4s.`);
  }

  public getGuildBonuses(): GuildBonuses {
    if (!this.cachedGuildBonuses) {
      this.cachedGuildBonuses = computeGuildBonuses(this.guild);
    }
    return this.cachedGuildBonuses;
  }

  public getRaidBuffs(): AggregatedRaidBuffModifiers {
    if (!this.cachedRaidBuffs) {
      this.cachedRaidBuffs = evaluatePartyRaidBuffs(this.party);
    }
    return this.cachedRaidBuffs;
  }

  public getRunewordAuras(): PartyRunewordAuras {
    if (!this.cachedRunewordAuras) {
      this.cachedRunewordAuras = computePartyRunewordAuras(this.party);
    }
    return this.cachedRunewordAuras;
  }

  public getUnitEngravingMods(unit: UnitState): UnitEngravingModifiers {
    const cached = this.cachedEngravingMods.get(unit.id);
    if (cached) return cached;
    const computed = computeUnitEngravingModifiers(this.titanRelics, unit);
    this.cachedEngravingMods.set(unit.id, computed);
    return computed;
  }

  public getDerivedStats(unit: UnitState): ReturnType<typeof computeUnitStats>['derived'] {
    const cached = this.cachedDerivedStats.get(unit.id);
    if (cached) return cached;
    if (this.cachedDerivedStats.size > 64) {
      this.cachedDerivedStats.clear();
    }
    const resSick = unit.isPlayer && this.hardcore.resurrectionSicknessTicks > 0;
    const { derived } = computeUnitStats(
      unit,
      unit.isPlayer ? this.activeWorldBuffs : undefined,
      unit.isPlayer ? this.getGuildBonuses() : undefined,
      unit.isPlayer ? this.getRaidBuffs() : undefined,
      unit.isPlayer ? this.getUnitEngravingMods(unit) : undefined,
      unit.isPlayer ? this.getRunewordAuras() : undefined,
      resSick,
    );
    this.cachedDerivedStats.set(unit.id, derived);
    this.cachedManaRegenFSR.set(unit.id, derived.manaRegenPerTickFSR);
    return derived;
  }

  public syncUnitDerivedStats(unit: UnitState, refillVitals: boolean = false): void {
    const engMods = unit.isPlayer ? this.getUnitEngravingMods(unit) : undefined;
    if (unit.isPlayer && unit.classId) {
      unit.role = engMods?.roleOverride ?? CLASSES[unit.classId].role;
    }
    const resSick = unit.isPlayer && this.hardcore.resurrectionSicknessTicks > 0;
    const { primary, derived, weaponDamage } = computeUnitStats(
      unit,
      unit.isPlayer ? this.activeWorldBuffs : undefined,
      unit.isPlayer ? this.getGuildBonuses() : undefined,
      unit.isPlayer ? this.getRaidBuffs() : undefined,
      engMods,
      unit.isPlayer ? this.getRunewordAuras() : undefined,
      resSick,
    );
    const oldMaxHp = Math.max(1, unit.maxHp);
    unit.computedStats = primary;
    unit.weaponDamage = weaponDamage;
    unit.maxHp = derived.maxHp;
    unit.maxResource = derived.maxResource;
    this.cachedManaRegenFSR.set(unit.id, derived.manaRegenPerTickFSR);
    this.cachedDerivedStats.set(unit.id, derived);
    if (unit.isPlayer && unit.classId) {
      const swingSpec = resolveUnitWeaponSwing(unit.classId, unit.equipment.MainHand, unit.equipment.OffHand);
      unit.autoAttackIntervalTicks = Math.max(
        12,
        Math.round(swingSpec.swingTicks10Hz / derived.hasteMult),
      );
    }
    if (refillVitals) {
      unit.hp = unit.maxHp;
      unit.resource = unit.resourceType === 'RAGE' ? 0 : unit.maxResource;
    } else {
      if (unit.hp > 0) {
        const ratio = unit.hp / oldMaxHp;
        unit.hp = Math.min(unit.maxHp, Math.max(1, Math.round(ratio * unit.maxHp)));
      }
      unit.resource = Math.min(unit.maxResource, unit.resource);
    }
  }

  // === TITAN RELICS: 18 SoD ENGRAVINGS, 12 RUNEWORDS & 2 LEGENDARY CHAINS ===

  public unlockEngraving(engravingId: string): boolean {
    const eng = ENGRAVING_BY_ID[engravingId];
    if (!eng) return false;
    if (this.titanRelics.unlockedEngravingIds.includes(engravingId)) return true;
    const costGold = 120;
    if (this.gold < costGold) return false;
    this.gold -= costGold;
    this.titanRelics.unlockedEngravingIds.push(engravingId);
    this.pushLog('SYSTEM', `Unlocked Engraving: [${eng.name}] (${eng.zhName})!`);
    return true;
  }

  public equipEngraving(unitId: string, engravingId: string): boolean {
    const hero = this.party.find((p) => p.id === unitId);
    const eng = ENGRAVING_BY_ID[engravingId];
    if (!hero || !hero.classId || !eng) return false;
    if (toContentClassId(hero.classId) !== eng.classId) return false;
    if (!this.titanRelics.unlockedEngravingIds.includes(engravingId)) return false;

    const slots = this.titanRelics.equippedEngravingsByUnit[unitId] ?? {};
    slots[eng.slot] = engravingId;
    this.titanRelics.equippedEngravingsByUnit[unitId] = slots;
    this.invalidateCaches();
    this.syncUnitDerivedStats(hero, false);
    this.pushLog(
      'SYSTEM',
      `${hero.name} engraved [${eng.name}] (${eng.slot})${eng.roleOverride ? ` → Role: ${eng.roleOverride}` : ''}!`,
    );
    return true;
  }

  public unequipEngraving(unitId: string, slot: EngravingSlot): boolean {
    const hero = this.party.find((p) => p.id === unitId);
    const slots = this.titanRelics.equippedEngravingsByUnit[unitId];
    if (!hero || !slots || !slots[slot]) return false;
    delete slots[slot];
    this.invalidateCaches();
    this.syncUnitDerivedStats(hero, false);
    return true;
  }

  public transmuteRunes(runeId: RuneId): boolean {
    const next = getNextRuneId(runeId);
    if (!next) return false;
    if ((this.titanRelics.runeInventory[runeId] ?? 0) < 3) return false;
    this.titanRelics.runeInventory[runeId] -= 3;
    this.titanRelics.runeInventory[next] = (this.titanRelics.runeInventory[next] ?? 0) + 1;
    this.pushLog('LOOT', `Horadric Cube: 3x ${runeId} transmuted into 1x ${next} Rune!`);
    return true;
  }

  public craftRuneword(
    baseId: string,
    runeSequence: RuneId[],
    targetUnitId?: string,
  ): GeneratedItem | null {
    const baseIdx = this.titanRelics.socketedBases.findIndex((b) => b.id === baseId);
    if (baseIdx === -1) return null;
    const base = this.titanRelics.socketedBases[baseIdx];

    // Validate rune availability
    const needed: Partial<Record<RuneId, number>> = {};
    for (const r of runeSequence) {
      needed[r] = (needed[r] ?? 0) + 1;
    }
    for (const [r, count] of Object.entries(needed) as Array<[RuneId, number]>) {
      if ((this.titanRelics.runeInventory[r] ?? 0) < count) return null;
    }

    const forged = forgeRunewordItem(base, runeSequence, this.tickCount);
    if (!forged) return null;

    for (const [r, count] of Object.entries(needed) as Array<[RuneId, number]>) {
      this.titanRelics.runeInventory[r] -= count;
    }
    this.titanRelics.socketedBases.splice(baseIdx, 1);
    if (!this.titanRelics.craftedRunewordIds.includes(forged.runeword.id)) {
      this.titanRelics.craftedRunewordIds.push(forged.runeword.id);
    }

    if (this.inventory.length < MAX_BAG_SLOTS) {
      this.inventory.push(forged.item);
    } else {
      this.inventory[this.inventory.length - 1] = forged.item;
    }
    this.craftCount += 1;

    if (targetUnitId) {
      this.equipItem(targetUnitId, forged.item.id);
    } else {
      this.invalidateCaches();
    }

    this.pushLog(
      'LOOT',
      `RUNEWORD FORGED: [${forged.item.name}] — ${forged.runeword.uniqueAuraOrProc.name}!`,
    );
    return forged.item;
  }

  public toggleSulfuronVariant(variant: 'PHYSICAL' | 'SPELL'): void {
    const prog = this.titanRelics.legendaryQuests.LEG_CHAIN_SULFURON_CATACLYSM;
    if (prog) {
      prog.sulfuronVariant = variant;
    }
  }

  public advanceLegendaryStep(
    chainId: string,
    targetUnitId?: string,
    outEvents?: SimEvent[],
  ): boolean {
    const chain = LEGENDARY_WEAPON_CHAINS.find((c) => c.id === chainId);
    const prog = this.titanRelics.legendaryQuests[chainId];
    if (!chain || !prog || prog.forged) return false;

    const nextIdx = prog.stepCompleted.findIndex((done) => !done);
    if (nextIdx >= 0) {
      const step = chain.steps[nextIdx];
      const goldCost = nextIdx === 0 ? 180 : nextIdx === 1 ? 260 : 350;
      const dustCost = nextIdx === 0 ? 15 : nextIdx === 1 ? 30 : 45;

      // Check if required items are already collected via drops; if not, allow forging/attuning with gold + dust
      const hasAllDrops =
        step.requiredItems && step.requiredItems.length > 0
          ? step.requiredItems.every((req) => (prog.stepProgress[req.itemId] ?? 0) >= req.count)
          : false;

      if (!hasAllDrops) {
        if (this.gold < goldCost || this.arcaneDust < dustCost) return false;
        this.gold -= goldCost;
        this.arcaneDust -= dustCost;
        if (step.requiredItems) {
          for (const req of step.requiredItems) {
            prog.stepProgress[req.itemId] = req.count;
          }
        }
      }
      prog.stepCompleted[nextIdx] = true;
      this.pushLog('ALERT', `Legendary Quest [${chain.zhWeaponName}] Step ${nextIdx + 1}/3 Completed: ${step.title}!`);
      return true;
    }

    // All 3 steps complete -> Forge the Legendary Weapon!
    const forged = forgeLegendaryWeaponItem(
      chainId,
      prog.sulfuronVariant ?? 'PHYSICAL',
      this.tickCount,
    );
    if (!forged) return false;
    prog.forged = true;
    if (this.inventory.length < MAX_BAG_SLOTS) {
      this.inventory.push(forged.item);
    } else {
      this.inventory[this.inventory.length - 1] = forged.item;
    }
    this.craftCount += 1;

    if (targetUnitId) {
      this.equipItem(targetUnitId, forged.item.id);
    }
    outEvents?.push({
      type: 'LOOT_DROPPED',
      tick: this.tickCount,
      item: forged.item,
      autoSalvaged: false,
    });
    this.pushLog('ALERT', `LEGENDARY FORGED! [${forged.item.name}] descends from the heavens!`);
    return true;
  }

  private pushLog(category: CombatLogEntry['category'], text: string): void {
    if (this.headlessBenchmark) return;
    this.combatLog.unshift({
      id: this.logSeq++,
      tick: this.tickCount,
      category,
      text,
    });
    if (this.combatLog.length > 80) {
      this.combatLog.length = 80;
    }
  }

  private spawnEnemyFromArchetype(
    archetypeId: string,
    level: number,
    spawnIndex: number,
    totalCount: number,
    marchFromFar = false,
  ): UnitState {
    const arch = ENEMY_ARCHETYPES[archetypeId] ?? ENEMY_ARCHETYPES.timber_wolf;
    const effLevel = Math.max(1, level + arch.levelOffset);
    const maxHp = computeHardcoreMobMaxHp(effLevel, arch.hpMult, Boolean(arch.isBoss));
    const baseDmg = computeHardcoreMobDamage(effLevel, arch.dmgMult);

    const spreadZ = totalCount === 1 ? 0 : ((spawnIndex / Math.max(1, totalCount - 1)) - 0.5) * 5.6;
    const spawnX = marchFromFar
      ? (arch.isBoss ? 14.4 : 13.2 + (spawnIndex % 2) * 1.6)
      : (arch.isBoss ? 5.2 : 4.2 + (spawnIndex % 2) * 1.6);

    const unit: UnitState = {
      id: `enemy-${this.enemySeq++}`,
      name: arch.name,
      isPlayer: false,
      archetypeId: arch.id,
      isBoss: arch.isBoss,
      role: arch.role,
      level: effLevel,
      xp: 0,
      xpToNext: 1,
      pos: { x: spawnX, z: spreadZ },
      facing: Math.PI,
      hp: maxHp,
      maxHp,
      resource: 100,
      maxResource: 100,
      resourceType: 'MANA',
      baseStats: {
        stamina: effLevel * 4,
        strength: effLevel * 3,
        agility: effLevel * 2,
        intellect: effLevel * 3,
        spirit: effLevel * 2,
        armor: Math.round(arch.armor + effLevel * 12),
      },
      computedStats: {
        stamina: effLevel * 4,
        strength: effLevel * 3,
        agility: effLevel * 2,
        intellect: effLevel * 3,
        spirit: effLevel * 2,
        armor: Math.round(arch.armor + effLevel * 12),
      },
      weaponDamage: baseDmg,
      attackRange: arch.attackRange,
      moveSpeed: arch.moveSpeed,
      autoAttackIntervalTicks: arch.autoAttackTicks,
      autoAttackTimerTicks: 8 + spawnIndex * 4,
      gcdRemainingTicks: 0,
      ticksSinceManaSpend: FSR_TICKS,
      castState: null,
      cooldowns: {},
      buffs: [],
      threatTable: {},
      currentTargetId: null,
      tauntedByUnitId: null,
      tauntRemainingTicks: 0,
      stagger: arch.isBoss ? 220 : arch.hpMult >= 2.2 ? 100 : 0,
      maxStagger: arch.isBoss ? 220 : arch.hpMult >= 2.2 ? 100 : 0,
      staggeredTicks: 0,
      gambits: arch.gambits.map((g) => ({ ...g, condition: { ...g.condition } })),
      equipment: {},
      talents: {},
      talentPointsAvailable: 0,
    };

    if (arch.id === 'boss_foreman_kragg') {
      unit.cooldowns.skullshatter_roar = 25;
    }
    if (arch.id === 'boss_archmage_vaelen') {
      unit.cooldowns.summon_sparks = 30;
      unit.cooldowns.arcane_barrage = 55;
    }
    if (arch.id === 'boss_high_priest_zulkar' || arch.id === 'boss_serpent_hakkaris') {
      unit.cooldowns.venom_nova = 30;
    }
    if (arch.id === 'boss_jarl_skadi' || arch.id === 'boss_frostmaw') {
      unit.cooldowns.frost_breath = 30;
    }
    if (
      arch.id === 'boss_magmadar' ||
      arch.id === 'boss_baron_ashflare' ||
      arch.id === 'boss_majordomo' ||
      arch.id === 'boss_ragnok'
    ) {
      unit.cooldowns.magma_eruption = 32;
    }
    if (arch.id === 'boss_broodmother_nyxaria') {
      unit.cooldowns.obsidian_flame_breath = 34;
      unit.cooldowns.summon_whelps = 50;
    }

    return unit;
  }

  public spawnFieldWave(): void {
    const zone = getZone(this.zoneId);
    const avgPartyLevel = Math.max(
      1,
      Math.round(this.party.reduce((acc, p) => acc + p.level, 0) / Math.max(1, this.party.length)),
    );
    const targetLevel = Math.min(zone.levelMax, Math.max(zone.levelMin, avgPartyLevel));
    const isNoviceOpening =
      avgPartyLevel <= 2 &&
      (zone.id === 'sunspire_woods' || zone.id === 'stormwind_citadel');
    const count = isNoviceOpening
      ? Math.min(2, this.rng.int(zone.packSizeMin, zone.packSizeMax))
      : this.rng.int(zone.packSizeMin, zone.packSizeMax);
    const marchFromFar = this.tickCount > 0;

    this.enemies = [];
    for (let i = 0; i < count; i++) {
      const archId = this.rng.pick(zone.enemyPool);
      const mob = this.spawnEnemyFromArchetype(archId, targetLevel, i, count, marchFromFar);
      if (isNoviceOpening) {
        // Outpost Guard novice survival easing so brand-new Lv 1-2 parties never insta-wipe on pull 1
        mob.weaponDamage = Math.max(4, Math.round(mob.weaponDamage * 0.52));
      }
      this.enemies.push(mob);
    }
    this.manualControl.hardTargetId = this.enemies[0]?.id ?? null;
    if (!marchFromFar) {
      this.resetPartyPositions();
    }
  }

  public spawnDungeonEncounter(encounterIdx: number): void {
    const dungeon = DUNGEONS[this.dungeonId] ?? DUNGEONS.irondeep_mines;
    const enc = dungeon.encounters[encounterIdx];
    if (!enc) return;

    this.dungeonEncounterIndex = encounterIdx;
    this.enemies = enc.enemies.map((e, i) => {
      const unit = this.spawnEnemyFromArchetype(e.archetypeId, e.level, i, enc.enemies.length);
      if (this.endgame.mythic.active) {
        const scale = computeMythicScaling(
          this.endgame.mythic.keystoneLevel,
          this.endgame.mythic.activeAffixes,
          Boolean(unit.isBoss),
        );
        unit.maxHp = Math.round(unit.maxHp * scale.hpMult);
        unit.hp = unit.maxHp;
        unit.weaponDamage = Math.round(unit.weaponDamage * scale.dmgMult);
      }
      return unit;
    });
    this.manualControl.hardTargetId = this.enemies[0]?.id ?? null;
    this.resetPartyPositions();

    const bossUnit = this.enemies.find((e) => e.isBoss);
    if (bossUnit) {
      const mc = this.getMainCharacter();
      initializeRaidBossScript(this.endgame.raid, bossUnit, Boolean(dungeon.isRaid), mc.level);
      const logMode = this.endgame.mythic.active
        ? 'MYTHIC_PLUS'
        : dungeon.isRaid
          ? 'RAID'
          : 'DUNGEON';
      this.dawnLogsTracker.startEncounter(
        enc.name,
        logMode,
        this.tickCount,
        this.party,
        this.endgame.mythic.active ? this.endgame.mythic.keystoneLevel : undefined,
      );
    } else {
      this.endgame.raid.isTenManRaidActive = false;
      this.endgame.raid.bossName = null;
      this.endgame.raid.dbmTimers = [];
    }

    this.pushLog('SYSTEM', `Entered encounter: ${enc.name}`);
  }

  private resetPartyPositions(): void {
    for (let i = 0; i < this.party.length; i++) {
      const hero = this.party[i];
      const sp = getSpawnForHero(hero, i);
      hero.pos = { x: sp.x, z: sp.z };
      hero.castState = null;
      hero.currentTargetId = null;
    }
  }

  public isDungeonUnlocked(dungeonId?: string): boolean {
    const targetId = dungeonId ?? getZone(this.zoneId).linkedDungeonId ?? 'irondeep_mines';
    const dungeon = DUNGEONS[targetId] ?? DUNGEONS.irondeep_mines;
    if ((this.dungeonClearsById[dungeon.id] ?? 0) > 0) return true;
    if (dungeon.id === 'irondeep_mines' && this.dungeonsCleared > 0) return true;
    const unlockZone = getZone(dungeon.unlockZoneId);
    const kills = this.killsInZone[unlockZone.id] ?? 0;
    if (dungeon.id === 'molten_sanctum') {
      const dsKills = this.killsInZone.dragonspine_citadel ?? 0;
      return kills >= unlockZone.killsRequiredForDungeon || dsKills >= 25;
    }
    return kills >= unlockZone.killsRequiredForDungeon;
  }

  public setZone(zoneId: string): void {
    const zone = getZone(zoneId);
    this.mode = 'FIELD';
    this.zoneId = zone.id;
    this.dungeonId = zone.linkedDungeonId;
    this.resurrectCountdownTicks = 0;
    this.revivePartyFull();
    this.spawnFieldWave();
    this.pushLog('SYSTEM', `Traveled to ${zone.name}.`);
  }

  public enterDungeon(dungeonId?: string, forceAllow: boolean = false): boolean {
    const targetId = dungeonId && DUNGEONS[dungeonId] ? dungeonId : getZone(this.zoneId).linkedDungeonId;
    if (!forceAllow && !this.isDungeonUnlocked(targetId)) {
      return false;
    }
    this.mode = 'DUNGEON';
    this.dungeonId = DUNGEONS[targetId] ? targetId : 'irondeep_mines';
    this.resurrectCountdownTicks = 0;
    this.lastWipeReason = null;
    this.revivePartyFull();
    this.spawnDungeonEncounter(0);
    this.pushLog('ALERT', `Challenging ${DUNGEONS[this.dungeonId].name}!`);
    return true;
  }

  public leaveDungeonToField(): void {
    this.mode = 'FIELD';
    this.resurrectCountdownTicks = 0;
    this.revivePartyFull();
    this.spawnFieldWave();
    this.pushLog('SYSTEM', `Returned to ${getZone(this.zoneId).name}.`);
  }

  private revivePartyFull(): void {
    for (const hero of this.party) {
      hero.buffs = [];
      hero.castState = null;
      hero.cooldowns = {};
      hero.gcdRemainingTicks = 0;
      hero.ticksSinceManaSpend = FSR_TICKS;
      this.syncUnitDerivedStats(hero, true);
    }
  }

  public updateGambits(unitId: string, gambits: GambitRule[]): void {
    const unit = this.party.find((p) => p.id === unitId);
    if (!unit) return;
    unit.gambits = gambits.map((g) => ({ ...g, condition: { ...g.condition } }));
  }

  public applyGambitPreset(presetId: string): void {
    const preset = GAMBIT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    for (const hero of this.party) {
      if (!hero.classId) continue;
      const rules = preset.gambitsByClass[hero.classId];
      if (rules) {
        hero.gambits = rules.map((g) => ({ ...g, condition: { ...g.condition } }));
      }
    }
    this.syncMcForgedGambits();
    this.pushLog('SYSTEM', `Applied tactical preset: ${preset.name}.`);
  }

  public equipItem(unitId: string, itemId: string): boolean {
    const hero = this.party.find((p) => p.id === unitId);
    const idx = this.inventory.findIndex((it) => it.id === itemId);
    if (!hero || idx === -1) return false;

    const item = this.inventory[idx];
    const previous = hero.equipment[item.slot];
    hero.equipment[item.slot] = item;
    this.inventory.splice(idx, 1);
    if (previous) {
      this.inventory.push(previous);
    }
    this.invalidateCaches();
    for (const h of this.party) {
      this.syncUnitDerivedStats(h, false);
    }
    this.pushLog('LOOT', `${hero.name} equipped ${item.name}.`);
    return true;
  }

  public salvageItem(itemId: string): boolean {
    const idx = this.inventory.findIndex((it) => it.id === itemId);
    if (idx === -1) return false;
    const [item] = this.inventory.splice(idx, 1);
    const gb = this.getGuildBonuses();
    this.gold += Math.round(item.goldValue * (1 + gb.goldPct / 100));
    this.arcaneDust += Math.round(item.dustValue * (1 + gb.dustPct / 100));
    return true;
  }

  public salvageAllMatchingThreshold(): number {
    let count = 0;
    const gb = this.getGuildBonuses();
    const kept: GeneratedItem[] = [];
    for (const item of this.inventory) {
      if (shouldAutoSalvage(item, this.autoSalvageThreshold)) {
        this.gold += Math.round(item.goldValue * (1 + gb.goldPct / 100));
        this.arcaneDust += Math.round(item.dustValue * (1 + gb.dustPct / 100));
        count++;
      } else {
        kept.push(item);
      }
    }
    this.inventory = kept;
    if (count > 0) {
      this.pushLog('LOOT', `Salvaged ${count} items into Gold & Arcane Dust.`);
    }
    return count;
  }

  public allocateTalent(unitId: string, talentId: string): boolean {
    const hero = this.party.find((p) => p.id === unitId);
    if (!hero || !hero.classId || hero.talentPointsAvailable <= 0) return false;
    const def = CLASSES[hero.classId].talents.find((t) => t.id === talentId);
    if (!def) return false;
    const current = hero.talents[talentId] ?? 0;
    if (current >= def.maxRanks) return false;

    const branchPoints = CLASSES[hero.classId].talents
      .filter((t) => t.branch === def.branch)
      .reduce((sum, t) => sum + (hero.talents[t.id] ?? 0), 0);
    const tierReq = def.tier * 2;
    if (branchPoints < tierReq) return false;
    if (def.prereqId && (hero.talents[def.prereqId] ?? 0) < 1) return false;

    hero.talents[talentId] = current + 1;
    hero.talentPointsAvailable -= 1;
    this.syncUnitDerivedStats(hero, false);
    return true;
  }

  public resetTalents(unitId: string): void {
    const hero = this.party.find((p) => p.id === unitId);
    if (!hero) return;
    const spent = Object.values(hero.talents).reduce((a, b) => a + b, 0);
    hero.talents = {};
    hero.talentPointsAvailable += spent;
    this.syncUnitDerivedStats(hero, false);
  }

  public equipBestForHero(unitId: string): number {
    const hero = this.party.find((p) => p.id === unitId);
    if (!hero || !hero.classId) return 0;
    const classId = hero.classId;
    let swapped = 0;
    for (const slot of ALL_EQUIP_SLOTS) {
      const current = hero.equipment[slot];
      const currentScore = current ? scoreItemForClass(current, classId) : -1;
      let bestIdx = -1;
      let bestScore = currentScore;
      for (let i = 0; i < this.inventory.length; i++) {
        const candidate = this.inventory[i];
        if (candidate.slot !== slot) continue;
        const sc = scoreItemForClass(candidate, classId);
        if (sc > bestScore + 0.01) {
          bestScore = sc;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        const item = this.inventory[bestIdx];
        this.equipItem(unitId, item.id);
        swapped++;
      }
    }
    return swapped;
  }

  public equipBestForAllParty(): number {
    let totalSwapped = 0;
    for (const hero of this.party) {
      totalSwapped += this.equipBestForHero(hero.id);
    }
    return totalSwapped;
  }

  public craftProfessionGear(
    profession: 'BLACKSMITH' | 'JEWELCRAFT',
    heroId: string,
  ): GeneratedItem | null {
    const hero = this.party.find((p) => p.id === heroId) ?? this.party[0];
    if (!hero || !hero.classId) return null;
    const goldCost = profession === 'BLACKSMITH' ? 85 + hero.level * 12 : 75 + hero.level * 10;
    const dustCost = profession === 'BLACKSMITH' ? 6 + Math.floor(hero.level * 0.5) : 8 + Math.floor(hero.level * 0.6);
    if (this.gold < goldCost || this.arcaneDust < dustCost) return null;

    this.gold -= goldCost;
    this.arcaneDust -= dustCost;
    this.craftCount += 1;

    const targetSlots: EquipSlot[] =
      profession === 'BLACKSMITH'
        ? ['MainHand', 'Chest', 'Shoulders', 'Head', 'Hands', 'Legs', 'Feet', 'Waist']
        : ['Ring', 'Trinket', 'Cloak', 'OffHand'];

    const forcedRarity = this.rng.chance(0.28) ? 'EPIC' : 'RARE';
    let crafted = generateLootItem(this.rng, Math.max(hero.level + 2, 3), { forcedRarity });
    for (let attempt = 0; attempt < 18; attempt++) {
      if (targetSlots.includes(crafted.slot)) break;
      crafted = generateLootItem(this.rng, Math.max(hero.level + 2, 3), { forcedRarity });
    }
    if (!targetSlots.includes(crafted.slot)) {
      crafted.slot = targetSlots[0];
    }
    crafted.itemLevel = Math.max(crafted.itemLevel, hero.level + 3);
    this.inventory.unshift(crafted);
    if (this.inventory.length > 36) {
      this.inventory.pop();
    }
    this.pushLog(
      'LOOT',
      profession === 'BLACKSMITH'
        ? `锻造神兵：打造了装等 ${crafted.itemLevel} 的精工装备！`
        : `宝石铭雕：雕琢了装等 ${crafted.itemLevel} 的秘法饰品！`,
    );
    return crafted;
  }

  public gatherZoneEcologyNode(
    zoneId: string,
    nodeKind: 'ORE_HERB' | 'SIDE_QUEST' | 'HIDDEN_CHEST' | 'RARE_ELITE',
    outEvents?: SimEvent[],
  ): { gold: number; dust: number; rep: number; xp: number; item?: GeneratedItem } {
    const zone = getZone(zoneId);
    const lv = Math.max(zone.levelMin || 1, Math.max(1, ...this.party.map((p) => p.level)));
    const gb = this.getGuildBonuses();
    let gold = 0;
    let dust = 0;
    let rep = 0;
    let xp = 0;
    let item: GeneratedItem | undefined;

    if (nodeKind === 'ORE_HERB') {
      gold = Math.round((24 + lv * 6) * (1 + gb.goldPct / 100));
      dust = Math.round((4 + Math.floor(lv * 0.45)) * (1 + gb.dustPct / 100));
      rep = 35;
      xp = Math.round(45 + lv * 14);
      this.pushLog('LOOT', `【区域采集】在 ${zone.name} 采集富矿与草药：+${gold} 金币、+${dust} 奥术之尘。`);
    } else if (nodeKind === 'SIDE_QUEST') {
      gold = Math.round((48 + lv * 10) * (1 + gb.goldPct / 100));
      dust = Math.round((5 + Math.floor(lv * 0.5)) * (1 + gb.dustPct / 100));
      rep = 90;
      xp = Math.round(110 + lv * 28);
      this.pushLog('SYSTEM', `【支线委托】完成 ${zone.name} 守备官悬赏：+${xp} 经验、+${rep} 阵营声望。`);
    } else if (nodeKind === 'HIDDEN_CHEST') {
      gold = Math.round((65 + lv * 14) * (1 + gb.goldPct / 100));
      dust = Math.round((8 + Math.floor(lv * 0.6)) * (1 + gb.dustPct / 100));
      rep = 45;
      xp = Math.round(70 + lv * 18);
      item = generateLootItem(this.rng, lv + 1, { forcedRarity: this.rng.chance(0.35) ? 'EPIC' : 'RARE' });
      this.inventory.unshift(item);
      if (this.inventory.length > 36) this.inventory.pop();
      this.pushLog('LOOT', `【隐藏洞窟宝箱】发掘珍藏秘匣：+${gold} 金币，并获得装等 ${item.itemLevel} 珍稀战利品！`);
    } else {
      gold = Math.round((95 + lv * 18) * (1 + gb.goldPct / 100));
      dust = Math.round((11 + Math.floor(lv * 0.8)) * (1 + gb.dustPct / 100));
      rep = 140;
      xp = Math.round(160 + lv * 36);
      item = generateLootItem(this.rng, lv + 2, { isBoss: true });
      this.inventory.unshift(item);
      if (this.inventory.length > 36) this.inventory.pop();
      this.killsInZone[zone.id] = (this.killsInZone[zone.id] ?? 0) + 1;
      this.pushLog('SYSTEM', `【银龙稀有精英】追踪并触发稀有游荡首领！获得装等 ${item.itemLevel} 珍稀战利品！`);
    }

    this.gold += gold;
    this.arcaneDust += dust;
    const factionKey = getFactionForZone(zone.id);
    this.reputation[factionKey] = (this.reputation[factionKey] ?? 0) + rep;
    const evs: SimEvent[] = outEvents ?? [];
    if (item) {
      evs.push({
        type: 'LOOT_DROPPED',
        tick: this.tickCount,
        item,
        autoSalvaged: false,
      });
    }
    if (this.mode === 'FIELD') {
      if (
        nodeKind === 'RARE_ELITE' &&
        !this.enemies.some((e) => e.hp > 0 && (e as { isRareElite?: boolean }).isRareElite)
      ) {
        this.spawnWildEncounter('SILVER_RARE_ELITE', evs);
      } else if (nodeKind === 'HIDDEN_CHEST') {
        this.spawnWildEncounter(this.rng.chance(0.45) ? 'GOLDEN_GOBLIN' : 'RUNIC_CHEST', evs);
      }
    }
    this.grantPartyXp(xp, evs);
    return { gold, dust, rep, xp, item };
  }

  public getQuestProgress(questId: string): {
    current: number;
    required: number;
    completed: boolean;
    canClaim: boolean;
  } {
    const q = CAMPAIGN_QUESTS.find((c) => c.id === questId);
    if (!q) return { current: 0, required: 1, completed: false, canClaim: false };
    const completed = this.completedQuestIds.includes(q.id);
    let current = 0;
    if (q.kind === 'KILL_IN_ZONE' && q.targetZoneId) {
      current = this.killsInZone[q.targetZoneId] ?? 0;
    } else if (q.kind === 'CLEAR_DUNGEON' && q.targetDungeonId) {
      current = this.dungeonClearsById[q.targetDungeonId] ?? 0;
    } else if (q.kind === 'REACH_LEVEL') {
      current = Math.max(1, ...this.party.map((p) => p.level));
    } else if (q.kind === 'EQUIP_UPGRADE') {
      current = this.craftCount;
    }
    const clamped = Math.min(q.requiredCount, current);
    return {
      current: clamped,
      required: q.requiredCount,
      completed,
      canClaim: !completed && current >= q.requiredCount,
    };
  }

  public claimQuest(questId: string, outEvents?: SimEvent[], rewardChoiceIdx: number = 0): boolean {
    const q = CAMPAIGN_QUESTS.find((c) => c.id === questId);
    if (!q) return false;
    const prog = this.getQuestProgress(questId);
    if (!prog.canClaim) return false;

    this.completedQuestIds.push(q.id);
    const gb = this.getGuildBonuses();
    const questGold = Math.round(q.rewardGold * (1 + gb.goldPct / 100));
    const questDust = Math.round(q.rewardDust * (1 + gb.dustPct / 100));
    const questRep = Math.round(q.rewardRep * (1 + gb.repPct / 100));
    const questXp = Math.round(q.rewardXp * (1 + gb.xpPct / 100));
    this.gold += questGold;
    this.arcaneDust += questDust;
    this.reputation[q.rewardFactionId] = (this.reputation[q.rewardFactionId] ?? 0) + questRep;

    const lvlEvents: SimEvent[] = outEvents ?? [];
    this.grantPartyXp(questXp, lvlEvents);
    this.grantGuildXp(80, lvlEvents);

    const chosenDef =
      q.rewardChoices && q.rewardChoices.length > 0
        ? q.rewardChoices[Math.max(0, Math.min(q.rewardChoices.length - 1, rewardChoiceIdx))]
        : q.rewardItem;

    if (chosenDef) {
      const rewardGear: GeneratedItem = {
        id: `quest-item-${q.id}-${this.tickCount}`,
        name: chosenDef.name,
        slot: chosenDef.slot,
        rarity: chosenDef.rarity,
        itemLevel: chosenDef.itemLevel,
        weaponDamage: chosenDef.weaponDamage,
        stats: { ...chosenDef.stats },
        preferredClasses: chosenDef.preferredClasses,
        visualStyle: chosenDef.visualStyle,
        goldValue: Math.round(chosenDef.itemLevel * 8),
        dustValue: Math.round(chosenDef.itemLevel * 2),
      };
      if (this.inventory.length < MAX_BAG_SLOTS) {
        this.inventory.push(rewardGear);
      } else {
        this.inventory[this.inventory.length - 1] = rewardGear;
      }
      this.pushLog('LOOT', `Quest Reward: [${rewardGear.name}] (${rewardGear.rarity})!`);
    }

    this.pushLog('SYSTEM', `Completed Quest: ${q.titleEn} (+${q.rewardXp} XP, +${q.rewardGold}g, +${q.rewardRep} Rep).`);
    return true;
  }

  public getUpgradeCost(item: GeneratedItem): { gold: number; dust: number } {
    const lvl = item.upgradeLevel ?? 0;
    return {
      gold: Math.round(35 + item.itemLevel * 5 + lvl * 45),
      dust: Math.round(5 + Math.floor(item.itemLevel / 4) + lvl * 8),
    };
  }

  public upgradeEquippedItem(unitId: string, slot: EquipSlot): boolean {
    const hero = this.party.find((p) => p.id === unitId);
    if (!hero) return false;
    const item = hero.equipment[slot];
    if (!item) return false;
    const cur = item.upgradeLevel ?? 0;
    if (cur >= 5) return false;
    const cost = this.getUpgradeCost(item);
    if (this.gold < cost.gold || this.arcaneDust < cost.dust) return false;

    this.gold -= cost.gold;
    this.arcaneDust -= cost.dust;
    item.upgradeLevel = cur + 1;
    item.itemLevel += 2;
    if (item.weaponDamage) {
      item.weaponDamage = Math.max(item.weaponDamage + 2, Math.round(item.weaponDamage * 1.12));
    }
    for (const k of Object.keys(item.stats) as Array<keyof GeneratedItem['stats']>) {
      const v = item.stats[k];
      if (typeof v === 'number' && v > 0) {
        item.stats[k] = Math.max(v + 1, Math.round(v * 1.14));
      }
    }
    this.craftCount += 1;
    this.syncUnitDerivedStats(hero, false);
    this.pushLog('SYSTEM', `Blacksmith upgraded ${hero.name}'s ${item.name} to +${item.upgradeLevel}!`);
    return true;
  }

  public enchantHeroWeapon(unitId: string, enchantId: string): boolean {
    const hero = this.party.find((p) => p.id === unitId);
    const enc = WEAPON_ENCHANTS.find((e) => e.id === enchantId);
    if (!hero || !enc) return false;
    const weapon = hero.equipment.MainHand;
    if (!weapon) return false;
    if (this.gold < enc.goldCost || this.arcaneDust < enc.dustCost) return false;

    this.gold -= enc.goldCost;
    this.arcaneDust -= enc.dustCost;
    weapon.enchantId = enc.id;
    weapon.enchantStats = { ...enc.stats };
    this.craftCount += 1;
    this.syncUnitDerivedStats(hero, false);
    this.pushLog('SYSTEM', `Enchanted ${hero.name}'s ${weapon.name}!`);
    return true;
  }

  public activateFlask(flaskId: string): boolean {
    const def = SANCTUARY_FLASKS.find((f) => f.id === flaskId);
    if (!def) return false;
    if (this.gold < def.goldCost || this.arcaneDust < def.dustCost) return false;

    this.gold -= def.goldCost;
    this.arcaneDust -= def.dustCost;
    const existing = this.activeWorldBuffs.find((b) => b.flaskId === flaskId);
    if (existing) {
      existing.remainingTicks = def.durationTicks;
      existing.totalTicks = def.durationTicks;
    } else {
      this.activeWorldBuffs.push({
        flaskId,
        remainingTicks: def.durationTicks,
        totalTicks: def.durationTicks,
      });
    }
    for (const hero of this.party) {
      this.syncUnitDerivedStats(hero, false);
    }
    this.pushLog('SYSTEM', `Activated Sanctuary Flask: ${flaskId} (10m).`);
    return true;
  }

  public purchaseFactionRelic(relicId: string): boolean {
    const def = FACTION_RELICS.find((r) => r.id === relicId);
    if (!def) return false;
    if (this.purchasedRelicIds.includes(def.id)) return false;
    const curRep = this.reputation[def.factionId] ?? 0;
    if (curRep < def.requiredRep) return false;
    if (this.gold < def.goldCost || this.arcaneDust < def.dustCost) return false;
    if (this.inventory.length >= MAX_BAG_SLOTS) return false;

    this.gold -= def.goldCost;
    this.arcaneDust -= def.dustCost;
    this.purchasedRelicIds.push(def.id);
    const relic: GeneratedItem = {
      id: `relic-${def.id}-${this.tickCount}`,
      name: def.name,
      slot: def.slot,
      rarity: def.rarity,
      itemLevel: def.itemLevel,
      weaponDamage: def.weaponDamage,
      stats: { ...def.stats },
      preferredClasses: def.preferredClasses,
      visualStyle: def.visualStyle,
      proc: { ...def.proc },
      goldValue: Math.round(def.goldCost * 0.4),
      dustValue: Math.round(def.dustCost * 0.5),
    };
    this.inventory.push(relic);
    this.pushLog('LOOT', `Purchased Faction Relic [${relic.name}]!`);
    return true;
  }

  // === GUILD, PASSIVE GLOBAL PERKS & IDLE GATHERING MISSIONS ===

  public renameGuild(rawName: string): boolean {
    const trimmed = rawName.trim().slice(0, 28);
    if (!trimmed) return false;
    this.guild.name = trimmed;
    this.pushLog('SYSTEM', `Guild renamed to <${trimmed}>.`);
    return true;
  }

  public grantGuildXp(xpAmount: number, events: SimEvent[] = []): void {
    if (xpAmount <= 0 || this.guild.level >= MAX_GUILD_LEVEL) return;
    this.guild.xp += xpAmount;
    while (this.guild.xp >= this.guild.xpToNext && this.guild.level < MAX_GUILD_LEVEL) {
      this.guild.xp -= this.guild.xpToNext;
      this.guild.level += 1;
      this.guild.xpToNext = guildXpForLevel(this.guild.level);
      this.guild.perkPointsAvailable += 1;
      events.push({
        type: 'GUILD_LEVEL_UP',
        tick: this.tickCount,
        newLevel: this.guild.level,
      });
      this.pushLog(
        'SYSTEM',
        `Guild <${this.guild.name}> reached Level ${this.guild.level}! (+1 Guild Perk Point)`,
      );
    }
    if (this.guild.level >= MAX_GUILD_LEVEL) {
      this.guild.xp = 0;
    }
  }

  public donateGuildGold(outEvents?: SimEvent[]): boolean {
    if (this.gold < GUILD_DONATE_GOLD_COST) return false;
    if (this.guild.level >= MAX_GUILD_LEVEL) return false;
    this.gold -= GUILD_DONATE_GOLD_COST;
    this.grantGuildXp(GUILD_DONATE_XP_GAIN, outEvents ?? []);
    this.pushLog(
      'SYSTEM',
      `Donated ${GUILD_DONATE_GOLD_COST}g to <${this.guild.name}> Treasury (+${GUILD_DONATE_XP_GAIN} Guild XP).`,
    );
    return true;
  }

  public upgradeGuildPerk(perkId: GuildPerkId): boolean {
    const def = GUILD_PERK_BY_ID[perkId];
    if (!def) return false;
    const currentRank = this.guild.perks[perkId] ?? 0;
    if (currentRank >= def.maxRank) return false;
    if (this.guild.level < def.requiredGuildLevel) return false;
    if (this.guild.perkPointsAvailable <= 0) return false;
    const goldCost = getPerkUpgradeGoldCost(def, currentRank);
    if (this.gold < goldCost) return false;

    this.gold -= goldCost;
    this.guild.perkPointsAvailable -= 1;
    this.guild.perks[perkId] = currentRank + 1;
    this.cachedGuildBonuses = null;

    for (const hero of this.party) {
      this.syncUnitDerivedStats(hero, false);
    }
    this.pushLog('SYSTEM', `Guild Perk upgraded: ${perkId} Rank ${currentRank + 1}/${def.maxRank}!`);
    return true;
  }

  public recruitGuildMember(memberId: string): boolean {
    const def = GUILD_MEMBER_BY_ID[memberId];
    const state = this.guild.members.find((m) => m.id === memberId);
    if (!def || !state || state.recruited) return false;
    if (this.guild.level < def.requiredGuildLevel) return false;
    if (this.gold < def.recruitGoldCost) return false;

    this.gold -= def.recruitGoldCost;
    state.recruited = true;
    this.pushLog('SYSTEM', `Recruited ${def.nameEn} (${def.titleEn}) into <${this.guild.name}>!`);
    return true;
  }

  public startGatheringMission(
    memberId: string,
    missionId: string,
    autoRepeat: boolean = true,
  ): boolean {
    const mDef = GATHERING_MISSION_BY_ID[missionId];
    const memberDef = GUILD_MEMBER_BY_ID[memberId];
    const memberState = this.guild.members.find((m) => m.id === memberId);
    if (!mDef || !memberDef || !memberState || !memberState.recruited) return false;
    if (this.guild.level < mDef.requiredGuildLevel) return false;
    if (this.guild.activeMissions.some((am) => am.memberId === memberId)) return false;

    const bonuses = this.getGuildBonuses();
    const totalTicks = computeMissionDurationTicks(mDef, memberState, bonuses);
    this.guild.activeMissions.push({
      id: `gm-${this.missionSeq++}-${this.tickCount}`,
      missionId,
      memberId,
      remainingTicks: totalTicks,
      totalTicks,
      completed: false,
      autoRepeat,
    });
    this.pushLog('SYSTEM', `Dispatched ${memberDef.nameEn} on gathering mission.`);
    return true;
  }

  private resolveMissionPayout(
    missionId: string,
    memberId: string,
    events: SimEvent[],
  ): boolean {
    const mDef = GATHERING_MISSION_BY_ID[missionId];
    const memberDef = GUILD_MEMBER_BY_ID[memberId];
    const memberState = this.guild.members.find((m) => m.id === memberId);
    if (!mDef || !memberDef || !memberState) return false;

    const avgPartyLevel = Math.max(
      1,
      Math.round(this.party.reduce((s, p) => s + p.level, 0) / Math.max(1, this.party.length)),
    );
    const bonuses = this.getGuildBonuses();
    const reward = computeMissionRewards(mDef, memberDef, memberState, bonuses, avgPartyLevel);

    this.gold += reward.gold;
    this.arcaneDust += reward.dust;
    if (reward.repFactionId && reward.rep > 0) {
      this.reputation[reward.repFactionId] = (this.reputation[reward.repFactionId] ?? 0) + reward.rep;
    }

    memberState.missionsCompleted += 1;
    memberState.xp += reward.memberXp;
    while (memberState.xp >= memberState.xpToNext && memberState.level < 20) {
      memberState.xp -= memberState.xpToNext;
      memberState.level += 1;
      memberState.xpToNext = memberXpForLevel(memberState.level);
    }

    this.guild.totalMissionsCompleted += 1;
    this.grantGuildXp(reward.guildXp, events);

    if (mDef.lootChance && this.rng.chance(mDef.lootChance)) {
      const targetLvl = Math.min(60, avgPartyLevel + (mDef.lootItemLevelOffset ?? 0));
      const item = generateLootItem(this.rng, targetLvl, {
        isBoss: mDef.lootMinRarity === 'RARE',
      });
      const autoSalvaged =
        shouldAutoSalvage(item, this.autoSalvageThreshold) || this.inventory.length >= MAX_BAG_SLOTS;
      if (autoSalvaged) {
        this.gold += Math.round(item.goldValue * (1 + bonuses.goldPct / 100));
        this.arcaneDust += Math.round(item.dustValue * (1 + bonuses.dustPct / 100));
      } else {
        this.inventory.push(item);
        this.pushLog('LOOT', `Guild Mission Haul: [${item.name}] (${item.rarity})!`);
      }
      events.push({
        type: 'LOOT_DROPPED',
        tick: this.tickCount,
        item,
        autoSalvaged,
      });
    }

    this.pushLog(
      'LOOT',
      `${memberDef.nameEn} completed gathering: +${reward.gold}g, +${reward.dust} Dust, +${reward.guildXp} Guild XP.`,
    );
    return true;
  }

  public claimGatheringMission(assignmentId: string, outEvents?: SimEvent[]): boolean {
    const idx = this.guild.activeMissions.findIndex((am) => am.id === assignmentId);
    if (idx === -1) return false;
    const assignment = this.guild.activeMissions[idx];
    if (!assignment.completed) return false;

    const events = outEvents ?? [];
    this.resolveMissionPayout(assignment.missionId, assignment.memberId, events);
    this.guild.activeMissions.splice(idx, 1);
    return true;
  }

  public cancelGatheringMission(assignmentId: string): boolean {
    const idx = this.guild.activeMissions.findIndex((am) => am.id === assignmentId);
    if (idx === -1) return false;
    this.guild.activeMissions.splice(idx, 1);
    return true;
  }

  public toggleMissionAutoRepeat(assignmentId: string): boolean {
    const assignment = this.guild.activeMissions.find((am) => am.id === assignmentId);
    if (!assignment) return false;
    assignment.autoRepeat = !assignment.autoRepeat;
    return true;
  }

  private tickGuildMissions(events: SimEvent[]): void {
    if (this.guild.activeMissions.length === 0) return;
    const bonuses = this.getGuildBonuses();

    for (const am of this.guild.activeMissions) {
      if (am.completed) continue;
      am.remainingTicks = Math.max(0, am.remainingTicks - 1);
      if (am.remainingTicks <= 0) {
        events.push({
          type: 'GUILD_MISSION_COMPLETE',
          tick: this.tickCount,
          missionId: am.missionId,
          memberId: am.memberId,
        });
        if (am.autoRepeat) {
          this.resolveMissionPayout(am.missionId, am.memberId, events);
          const mDef = GATHERING_MISSION_BY_ID[am.missionId];
          const memberState = this.guild.members.find((m) => m.id === am.memberId);
          if (mDef && memberState) {
            const nextTicks = computeMissionDurationTicks(mDef, memberState, bonuses);
            am.totalTicks = nextTicks;
            am.remainingTicks = nextTicks;
            am.completed = false;
          } else {
            am.completed = true;
          }
        } else {
          am.completed = true;
        }
      }
    }
  }

  private grantPartyXp(xpGain: number, events: SimEvent[]): void {
    for (const hero of this.party) {
      hero.xp += xpGain;
      while (hero.xp >= hero.xpToNext) {
        hero.xp -= hero.xpToNext;
        hero.level += 1;
        hero.xpToNext = xpForLevel(hero.level);
        hero.talentPointsAvailable += 1;
        if (hero.classId) {
          const growth = CLASSES[hero.classId].statsPerLevel;
          hero.baseStats.stamina += growth.stamina;
          hero.baseStats.strength += growth.strength;
          hero.baseStats.agility += growth.agility;
          hero.baseStats.intellect += growth.intellect;
          hero.baseStats.spirit += growth.spirit;
          hero.baseStats.armor += growth.armor;
        }
        this.syncUnitDerivedStats(hero, true);
        events.push({
          type: 'LEVEL_UP',
          tick: this.tickCount,
          unitId: hero.id,
          unitName: hero.name,
          newLevel: hero.level,
        });
        this.pushLog('SYSTEM', `${hero.name} reached Level ${hero.level}! (+1 Talent Point)`);
      }
    }
  }

  /**
   * Advances simulation by exactly 1 deterministic tick (100ms).
   */
  public tick(): SimEvent[] {
    const events: SimEvent[] = [];
    this.tickCount += 1;

    // Tick 400ms Spell Queue & Rally Banner timers
    tickManualQueueTimers(this.manualControl);

    // Tick active Sanctuary World Buffs (flasks)
    if (this.activeWorldBuffs.length > 0) {
      let buffExpired = false;
      for (let i = this.activeWorldBuffs.length - 1; i >= 0; i--) {
        this.activeWorldBuffs[i].remainingTicks -= 1;
        if (this.activeWorldBuffs[i].remainingTicks <= 0) {
          this.activeWorldBuffs.splice(i, 1);
          buffExpired = true;
        }
      }
      if (buffExpired) {
        for (const h of this.party) {
          this.syncUnitDerivedStats(h, false);
        }
      }
    }

    // Tick Resurrection Sickness debuff timer (30s = 300 ticks)
    if (this.hardcore.resurrectionSicknessTicks > 0) {
      this.hardcore.resurrectionSicknessTicks -= 1;
      if (this.hardcore.resurrectionSicknessTicks === 0) {
        for (const h of this.party) {
          this.syncUnitDerivedStats(h, false);
        }
        this.pushLog('SYSTEM', 'Resurrection Sickness has faded. Full combat stats restored!');
      }
    }

    // Tick War-Rig field rebuild timer if destroyed
    if (this.warRig.rebuildCooldownTicks > 0) {
      this.warRig.rebuildCooldownTicks -= 1;
      if (this.warRig.rebuildCooldownTicks === 0 && this.warRig.hullHp <= 0) {
        this.warRig.hullHp = Math.round(this.warRig.maxHullHp * 0.5);
        this.warRig.shieldHp = Math.round(this.warRig.maxShieldHp * 0.5);
        this.pushLog('SYSTEM', 'Dwarven Siege War-Rig field repairs complete (50% Hull) — Ready to board [V]!');
      }
    }

    // Tick Royal Stables Mount timers
    if (this.mountsAndPets.stables.chargeCooldownTicks > 0) {
      this.mountsAndPets.stables.chargeCooldownTicks -= 1;
    }
    if (this.mountsAndPets.stables.chargeActiveTicks > 0) {
      this.mountsAndPets.stables.chargeActiveTicks -= 1;
    }

    // Tick auxiliary guild member idle gathering missions & playability timers
    this.tickGuildMissions(events);
    tickPlayabilityTimers(this.playability, this.wavePacing.inRespite);

    // Tick Boss/Elite Stagger Break recovery
    for (const enemy of this.enemies) {
      if (enemy.hp > 0 && enemy.staggeredTicks && enemy.staggeredTicks > 0) {
        enemy.staggeredTicks -= 1;
        if (enemy.staggeredTicks === 0 && enemy.maxStagger && enemy.maxStagger > 0) {
          enemy.stagger = enemy.maxStagger;
        }
      }
    }

    // Vanguard 2pc Synergy: pulse 6% max HP healing across alive party every 6 seconds in combat
    if (
      !this.wavePacing.inRespite &&
      this.party.length >= 2 &&
      this.playability.activeSynergies.includes('VANGUARD') &&
      this.enemies.some((e) => e.hp > 0)
    ) {
      this.playability.synergyPulseTick += 1;
      if (this.playability.synergyPulseTick >= 60) {
        this.playability.synergyPulseTick = 0;
        const mc = this.getMainCharacter();
        for (const h of this.party) {
          if (h.hp > 0 && h.hp < h.maxHp) {
            const healAmt = Math.max(8, Math.round(h.maxHp * 0.06));
            const eff = Math.min(h.maxHp - h.hp, healAmt);
            h.hp = Math.min(h.maxHp, h.hp + healAmt);
            events.push({
              type: 'HEAL',
              tick: this.tickCount,
              sourceId: mc?.id ?? h.id,
              targetId: h.id,
              skillId: 'synergy_vanguard_pulse',
              skillName: 'Vanguard Pulse',
              amount: healAmt,
              effectiveAmount: eff,
              isCrit: false,
            });
          }
        }
      }
    }

    if (this.resurrectCountdownTicks > 0) {
      this.resurrectCountdownTicks -= 1;
      if (this.resurrectCountdownTicks === 0) {
        this.mode = 'FIELD';
        this.revivePartyFull();
        this.spawnFieldWave();
        this.pushLog('SYSTEM', `Party resurrected in ${getZone(this.zoneId).name}.`);
      }
      return events;
    }

    // Safe Campfire Respite Phase — NO enemies spawn or ambush while commander prepares!
    if (this.wavePacing.inRespite) {
      this.tickCampRespitePhase(events);
      return events;
    }

    if (this.spawnDelayTicks > 0) {
      this.spawnDelayTicks -= 1;
      // Keep Guardian Pet dashing to collect ground Loot Orbs & fellow players roaming between waves!
      this.tickGuardianPet(this.party.filter((p) => p.hp > 0), [], events);
      if (!this.headlessBenchmark) {
        this.tickFellowRealm(events);
      }
      if (this.hardcore.campRestActive) {
        this.hardcore.campRestRemainingTicks = Math.max(0, this.hardcore.campRestRemainingTicks - 1);
        this.regenCampRestTick();
        if (this.hardcore.campRestRemainingTicks === 0) {
          this.hardcore.campRestActive = false;
          events.push({ type: 'CAMP_REST_END', tick: this.tickCount });
          this.pushLog('HEAL', 'Campfire recovery complete — party refreshed and ready to pull!');
        }
      } else {
        this.regenOutOfCombatTick();
      }
      if (this.spawnDelayTicks === 0) {
        if (this.mode === 'DUNGEON') {
          const dungeon = DUNGEONS[this.dungeonId] ?? DUNGEONS.irondeep_mines;
          if (this.dungeonEncounterIndex + 1 < dungeon.encounters.length) {
            this.spawnDungeonEncounter(this.dungeonEncounterIndex + 1);
          } else {
            this.dungeonsCleared += 1;
            this.dungeonClearsById[dungeon.id] = (this.dungeonClearsById[dungeon.id] ?? 0) + 1;
            const dFaction = getFactionForDungeon(dungeon.id);
            const dGb = this.getGuildBonuses();
            const clearRep = Math.round((dungeon.isRaid ? 250 : 120) * (1 + dGb.repPct / 100));
            this.reputation[dFaction] = (this.reputation[dFaction] ?? 0) + clearRep;
            this.grantGuildXp(dungeon.isRaid ? 180 : 90, events);
            events.push({
              type: 'DUNGEON_CLEARED',
              tick: this.tickCount,
              dungeonId: dungeon.id,
              dungeonName: dungeon.name,
            });
            this.pushLog('ALERT', `Victory! ${dungeon.name} cleared!`);
            this.dawnLogsTracker.finalizeEncounter('KILL');
            if (this.endgame.mythic.active) {
              const clearRes = computeKeystoneClearUpgrade(
                this.endgame.mythic.remainingTicks,
                this.endgame.mythic.totalTimeLimitTicks,
              );
              const clearedLevel = this.endgame.mythic.keystoneLevel;
              this.endgame.mythic.lastKeystoneDelta = clearRes.levelDelta;
              this.endgame.mythic.highestClearedLevel = Math.max(
                this.endgame.mythic.highestClearedLevel,
                clearedLevel,
              );
              this.endgame.mythic.mythicRating += clearRes.ratingGain;
              this.endgame.mythic.keystoneLevel = Math.max(
                2,
                Math.min(20, clearedLevel + clearRes.levelDelta),
              );
              this.endgame.mythic.active = false;
              this.endgame.conquestMarks += 15 + clearedLevel * 3;
              events.push({
                type: 'MYTHIC_KEYSTONE_CLEARED',
                tick: this.tickCount,
                dungeonId: dungeon.id,
                keystoneLevel: clearedLevel,
                timed: clearRes.timed,
                levelDelta: clearRes.levelDelta,
                ratingGain: clearRes.ratingGain,
              });
              this.pushLog(
                'ALERT',
                `Mythic +${clearedLevel} ${clearRes.timed ? 'TIMED' : 'DEPLETED'} (${clearRes.levelDelta > 0 ? `+${clearRes.levelDelta}` : clearRes.levelDelta} Key, +${clearRes.ratingGain} Rating)!`,
              );
            }
            if (this.autoPushDungeon) {
              this.revivePartyFull();
              this.spawnDungeonEncounter(0);
            } else {
              this.mode = 'FIELD';
              this.revivePartyFull();
              this.spawnFieldWave();
            }
          }
        } else {
          const zoneLinked = getZone(this.zoneId).linkedDungeonId;
          if (this.autoPushDungeon && zoneLinked && this.isDungeonUnlocked(zoneLinked)) {
            this.enterDungeon(zoneLinked);
          } else {
            this.spawnFieldWave();
          }
        }
      }
      return events;
    }

    const livingPlayers = this.party.filter((p) => p.hp > 0);
    const livingEnemies = this.enemies.filter((e) => e.hp > 0);

    // Ensure hardTargetId stays synced to an alive enemy
    if (
      !this.manualControl.hardTargetId ||
      !livingEnemies.some((e) => e.id === this.manualControl.hardTargetId)
    ) {
      this.manualControl.hardTargetId =
        livingEnemies.find((e) => e.isBoss)?.id ?? livingEnemies[0]?.id ?? null;
    }

    if (livingPlayers.length === 0) {
      this.handlePartyWipe(events);
      return events;
    }

    if (livingEnemies.length === 0) {
      if (
        this.endgame.activeSiege &&
        !this.endgame.activeSiege.completed &&
        !this.endgame.activeSiege.failed
      ) {
        this.tickGate4EndgameSystems(events);
        this.dawnLogsTracker.recordEvents(this.tickCount, events, this.party, this.enemies);
        return events;
      }

      const dungeonDef = this.mode === 'DUNGEON' ? (DUNGEONS[this.dungeonId] ?? DUNGEONS.irondeep_mines) : null;
      const nextEnc =
        dungeonDef && this.dungeonEncounterIndex + 1 < dungeonDef.encounters.length
          ? dungeonDef.encounters[this.dungeonEncounterIndex + 1]
          : null;
      const isDungeonHallClear = this.mode === 'DUNGEON' && Boolean(nextEnc);
      const nextIsBoss = Boolean(nextEnc?.isBoss);

      const pacingRes = onWaveClearedPacing(this.wavePacing, {
        isDungeonHallClear,
        nextIsBoss,
        bypassRespite: this.headlessBenchmark || (this.mode === 'DUNGEON' && this.endgame.mythic.active),
        rng: this.tacticalRng,
      });

      const zone = getZone(this.zoneId);
      events.push({
        type: 'WAVE_CLEARED',
        tick: this.tickCount,
        zoneId: this.zoneId,
        killsCurrent: this.killsInZone[this.zoneId] ?? 0,
        killsRequired: zone.killsRequiredForDungeon,
      });

      if (pacingRes.enteredRespite) {
        this.tactical.hazards = [];
        this.hardcore.campRestActive = true;
        this.hardcore.campRestRemainingTicks = 0;
        this.hardcore.campRestTotalTicks = 0;
        this.spawnDelayTicks = 0;
        this.enemies = [];
        this.manualControl.hardTargetId = null;
        events.push({
          type: 'WAVE_RESPITE_ENTERED',
          tick: this.tickCount,
          reason: this.wavePacing.respiteReason ?? 'WAVE_CYCLE',
          wavesClearedTotal: this.wavePacing.wavesClearedTotal,
          nextIsBossWave: this.wavePacing.nextIsBossWave,
        });
        this.pushLog(
          'HEAL',
          `Campfire Respite established! Party gathers around the brazier with Blacksmith & Merchant — sound the Horn when ready.`,
        );
        return events;
      }

      const campTicks = evaluateCampRestTicksNeeded(this.party);
      if (campTicks > 0) {
        this.hardcore.campRestActive = true;
        this.hardcore.campRestRemainingTicks = campTicks;
        this.hardcore.campRestTotalTicks = campTicks;
        this.spawnDelayTicks = campTicks;
        events.push({ type: 'CAMP_REST_START', tick: this.tickCount, durationTicks: campTicks });
        this.pushLog(
          'HEAL',
          `Party sits by the campfire with Hearth Bread & Spring Water (${(campTicks / 10).toFixed(1)}s)...`,
        );
      } else {
        this.spawnDelayTicks = 12;
      }
      return events;
    }

    // 1. Update timers, buffs, HoTs, DoTs, and resource regeneration
    for (let i = 0; i < livingPlayers.length; i++) {
      this.tickUnitStatus(livingPlayers[i], events);
    }
    for (let i = 0; i < livingEnemies.length; i++) {
      if (livingEnemies[i].hp > 0) {
        this.tickUnitStatus(livingEnemies[i], events);
      }
    }

    const aliveEnemiesNow = this.enemies.filter((e) => e.hp > 0);
    if (aliveEnemiesNow.length === 0) return events;

    // 2. Update enemy aggro targets (Sticky 110% / 130% rule + Taunt)
    for (const enemy of aliveEnemiesNow) {
      enemy.currentTargetId = resolveStickyAggroTarget(enemy, livingPlayers);
    }

    // 3 & 4. Mounted Dwarven Steam Siege War-Rig Mode ([V]) OR Standard Foot Warband
    if (this.warRig.deployed) {
      this.tickWarRigCombat(livingPlayers, aliveEnemiesNow, events);
    } else {
      // 3. Spatial positioning (WASD / Click-to-Move / Rally Banner / Holy Trinity AI)
      this.tickMovement(livingPlayers, aliveEnemiesNow);

      // 4. Cast progress, Manual Spell Queue, Gambits & Auto-attacks for Players
      for (const hero of livingPlayers) {
        if (hero.hp <= 0) continue;
        this.tickUnitActions(hero, livingPlayers, aliveEnemiesNow, events);
      }
    }

    // 5. Enemy actions (reuse filtered living hero array instead of allocating per enemy!)
    const aliveHeroesForEnemies: UnitState[] = [];
    for (let i = 0; i < this.party.length; i++) {
      if (this.party[i].hp > 0) aliveHeroesForEnemies.push(this.party[i]);
    }
    for (let i = 0; i < aliveEnemiesNow.length; i++) {
      const enemy = aliveEnemiesNow[i];
      if (enemy.hp <= 0) continue;
      if (aliveHeroesForEnemies.length === 0) break;
      this.tickUnitActions(enemy, aliveEnemiesNow, aliveHeroesForEnemies, events);
      // Compact dead heroes in-place only if someone just died
      for (let j = aliveHeroesForEnemies.length - 1; j >= 0; j--) {
        if (aliveHeroesForEnemies[j].hp <= 0) aliveHeroesForEnemies.splice(j, 1);
      }
    }

    const aliveEnemiesPost: UnitState[] = [];
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].hp > 0) aliveEnemiesPost.push(this.enemies[i]);
    }

    // 6. Active Tactical Systems: Ground Hazards, Clickable Shrines/Chests, Overdrive, Combo
    this.tickTacticalSystems(aliveHeroesForEnemies, aliveEnemiesPost, events);

    // 7. Overhaul 3: All-Class Guardian Combat Pet (Attacks, Beast Soul & Auto-Loot Orb Fetch)
    this.tickGuardianPet(aliveHeroesForEnemies, aliveEnemiesPost, events);

    // 8. Gate 4: Siege Gate-Breach, Mythic+ Timer/Affixes, 10-Man Raid DBM & Living Auction House
    if (!this.headlessBenchmark || this.endgame.activeSiege || this.endgame.mythic.active) {
      this.tickGate4EndgameSystems(events);
    }

    // 9. Living Realm: Simulated MMO Fellow Players roaming, assisting, and chatting
    if (!this.headlessBenchmark) {
      this.tickFellowRealm(events);
    }

    if (this.party.every((p) => p.hp <= 0) && this.resurrectCountdownTicks === 0) {
      this.handlePartyWipe(events);
    }

    // Record tick events into DawnLogs WCL parser & Wipe Scrubber
    if (!this.headlessBenchmark) {
      this.dawnLogsTracker.recordEvents(this.tickCount, events, this.party, this.enemies);
    }

    return events;
  }

  private handlePartyWipe(events: SimEvent[]): void {
    const reason = this.lastWipeReason ?? 'All party members fell in battle.';
    this.resurrectCountdownTicks = RESURRECT_TICKS;

    // Classic Overhaul 1: -10% Durability hit on all equipped gear across the party
    for (const hero of this.party) {
      applyEquipmentDurabilityWear(hero, WIPE_DURABILITY_LOSS, 'WIPE_PENALTY');
    }

    // Resurrection Sickness (30s, -25% stats) unless Cleric/Paladin Soulstone or Redemption was primed
    if (this.hardcore.soulstoneReady) {
      this.hardcore.soulstoneReady = false;
      events.push({
        type: 'RESURRECTION_SICKNESS',
        tick: this.tickCount,
        durationTicks: 0,
        preventedBySoulstone: true,
      });
      this.pushLog('HEAL', 'Redemption / Soulstone consumed! Party spared from Resurrection Sickness (-10% gear wear).');
    } else {
      this.hardcore.resurrectionSicknessTicks = RESURRECTION_SICKNESS_TICKS;
      events.push({
        type: 'RESURRECTION_SICKNESS',
        tick: this.tickCount,
        durationTicks: RESURRECTION_SICKNESS_TICKS,
        preventedBySoulstone: false,
      });
      this.pushLog('ALERT', 'Wipe Penalty: -10% equipment durability & 30s Resurrection Sickness (-25% stats)!');
    }

    events.push({ type: 'PARTY_WIPE', tick: this.tickCount, reason });
    this.pushLog('ALERT', reason);
    this.dawnLogsTracker.recordEvents(this.tickCount, events, this.party, this.enemies);
    this.dawnLogsTracker.finalizeEncounter('WIPE', reason);
  }

  public triggerCampRest(outEvents?: SimEvent[]): boolean {
    const livingEnemies = this.enemies.filter((e) => e.hp > 0);
    if (livingEnemies.length > 0 && this.spawnDelayTicks === 0) return false;
    const needed = Math.max(80, evaluateCampRestTicksNeeded(this.party));
    this.hardcore.campRestActive = true;
    this.hardcore.campRestRemainingTicks = needed;
    this.hardcore.campRestTotalTicks = needed;
    this.spawnDelayTicks = Math.max(this.spawnDelayTicks, needed);
    outEvents?.push({ type: 'CAMP_REST_START', tick: this.tickCount, durationTicks: needed });
    this.pushLog('HEAL', `Campfire lit! Resting with Hearth Bread & Spring Water (${(needed / 10).toFixed(1)}s).`);
    return true;
  }

  /**
   * "Blow Warhorn · Regroup Party" — Immediately revives fallen heroes (including MC),
   * restores 85% HP / 70% Resource, clears resurrection countdown & sickness, and re-anchors tank aggro!
   */
  public triggerWarhornRegroup(outEvents?: SimEvent[]): boolean {
    this.resurrectCountdownTicks = 0;
    this.hardcore.resurrectionSicknessTicks = 0;
    const tank = this.party.find((p) => p.role === 'TANK') ?? this.party[0];

    for (let i = 0; i < this.party.length; i++) {
      const hero = this.party[i];
      const wasDead = hero.hp <= 0;
      const targetHp = Math.max(hero.hp, Math.round(hero.maxHp * 0.85));
      const healed = Math.max(1, targetHp - Math.max(0, hero.hp));
      hero.hp = Math.min(hero.maxHp, targetHp);
      hero.resource = Math.max(hero.resource, Math.round(hero.maxResource * 0.7));
      hero.castState = null;

      if (wasDead) {
        // Rally fallen hero cleanly beside formation anchor
        hero.pos.x = -3.8 + (i % 3) * 1.1;
        hero.pos.z = -1.6 + Math.floor(i / 3) * 1.5;
      }

      outEvents?.push({
        type: 'HEAL',
        tick: this.tickCount,
        sourceId: tank?.id ?? hero.id,
        targetId: hero.id,
        skillId: 'warhorn_regroup',
        skillName: 'Warhorn Regroup',
        amount: healed,
        effectiveAmount: healed,
        isCrit: true,
      });
    }

    // Re-anchor enemy threat onto the Tank so revived squishy casters aren't instantly one-shot
    if (tank) {
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        e.threatTable[tank.id] = Math.max(e.threatTable[tank.id] ?? 0, 500);
        e.currentTargetId = tank.id;
      }
    }

    this.pushLog('HEAL', 'Warhorn Regroup sounded! Full 5-man warband rallied back to full fighting strength!');
    return true;
  }

  private tickCampRespitePhase(events: SimEvent[]): void {
    // Keep party alive & rapidly regenerate HP/Resource around the campfire brazier
    const campX = -4.2;
    const campZ = 2.0;
    const mc = this.getMainCharacter();
    for (let i = 0; i < this.party.length; i++) {
      const h = this.party[i];
      if (h.hp <= 0) {
        h.hp = Math.max(1, Math.round(h.maxHp * 0.2));
      }
      h.hp = Math.min(h.maxHp, h.hp + Math.max(2, Math.round(h.maxHp * 0.12)));
      if (h.resourceType === 'MANA' || h.resourceType === 'ENERGY' || h.resourceType === 'FOCUS') {
        h.resource = Math.min(h.maxResource, h.resource + Math.max(2, Math.round(h.maxResource * 0.14)));
      }
      h.castState = null;
      // Gently walk heroes into a warm semicircle around the campfire (unless player is manually walking MC)
      const isManualMc =
        h.id === mc?.id &&
        (Math.abs(this.manualControl.moveInput.dx) > 0.05 ||
          Math.abs(this.manualControl.moveInput.dz) > 0.05 ||
          this.manualControl.moveTargetPos !== null);
      if (isManualMc) {
        const speed = Math.max(0.32, h.moveSpeed * 1.15);
        if (Math.abs(this.manualControl.moveInput.dx) > 0.05 || Math.abs(this.manualControl.moveInput.dz) > 0.05) {
          const len = Math.hypot(this.manualControl.moveInput.dx, this.manualControl.moveInput.dz) || 1;
          h.pos.x = Math.max(-14, Math.min(14, h.pos.x + (this.manualControl.moveInput.dx / len) * speed));
          h.pos.z = Math.max(-14, Math.min(14, h.pos.z + (this.manualControl.moveInput.dz / len) * speed));
          h.facing = Math.atan2(this.manualControl.moveInput.dx, this.manualControl.moveInput.dz);
        } else if (this.manualControl.moveTargetPos) {
          const dx = this.manualControl.moveTargetPos.x - h.pos.x;
          const dz = this.manualControl.moveTargetPos.z - h.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist <= speed) {
            h.pos.x = this.manualControl.moveTargetPos.x;
            h.pos.z = this.manualControl.moveTargetPos.z;
            this.manualControl.moveTargetPos = null;
          } else {
            h.pos.x += (dx / dist) * speed;
            h.pos.z += (dz / dist) * speed;
            h.facing = Math.atan2(dx, dz);
          }
        }
      } else {
        const angle = -Math.PI * 0.78 + (i / Math.max(1, this.party.length - 1)) * Math.PI * 1.15;
        const seatX = campX + Math.cos(angle) * 2.25;
        const seatZ = campZ + Math.sin(angle) * 2.15;
        const dx = seatX - h.pos.x;
        const dz = seatZ - h.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.25) {
          const step = Math.min(dist, 0.32);
          h.pos.x += (dx / dist) * step;
          h.pos.z += (dz / dist) * step;
          h.facing = Math.atan2(dx, dz);
        } else {
          h.facing = Math.atan2(campX - h.pos.x, campZ - h.pos.z);
        }
      }
      for (const key of Object.keys(h.cooldowns)) {
        if (h.cooldowns[key] > 0) h.cooldowns[key] = Math.max(0, h.cooldowns[key] - 2);
      }
    }
    this.tickGuardianPet(this.party.filter((p) => p.hp > 0), [], events);
    if (!this.headlessBenchmark) {
      this.tickFellowRealm(events);
    }
  }

  public setWavePacingConfig(
    cfg: { wavesPerRespite?: WaveRespiteInterval; autoAdvance?: boolean },
    outEvents?: SimEvent[],
  ): void {
    if (cfg.wavesPerRespite === 3 || cfg.wavesPerRespite === 5 || cfg.wavesPerRespite === 10) {
      this.wavePacing.wavesPerRespite = cfg.wavesPerRespite;
    }
    if (typeof cfg.autoAdvance === 'boolean') {
      this.wavePacing.autoAdvance = cfg.autoAdvance;
      if (cfg.autoAdvance && this.wavePacing.inRespite) {
        this.soundNextWaveHorn(outEvents);
      }
    }
  }

  public enterCampRespiteNow(outEvents?: SimEvent[]): boolean {
    if (this.wavePacing.inRespite) return false;
    const dungeonDef = this.mode === 'DUNGEON' ? (DUNGEONS[this.dungeonId] ?? DUNGEONS.irondeep_mines) : null;
    const nextEnc =
      dungeonDef && this.dungeonEncounterIndex + 1 < dungeonDef.encounters.length
        ? dungeonDef.encounters[this.dungeonEncounterIndex + 1]
        : null;
    enterManualRespite(this.wavePacing, this.tacticalRng, Boolean(nextEnc?.isBoss));
    this.tactical.hazards = [];
    this.enemies = [];
    this.manualControl.hardTargetId = null;
    this.hardcore.campRestActive = true;
    this.spawnDelayTicks = 0;
    outEvents?.push({
      type: 'WAVE_RESPITE_ENTERED',
      tick: this.tickCount,
      reason: 'MANUAL',
      wavesClearedTotal: this.wavePacing.wavesClearedTotal,
      nextIsBossWave: this.wavePacing.nextIsBossWave,
    });
    this.pushLog('HEAL', 'Campfire Respite pitched! Party safely regroups by the brazier.');
    return true;
  }

  public pickWaveShrineBuff(buffId: WaveShrineBuffId, outEvents?: SimEvent[]): boolean {
    const ok = selectWaveShrineBuff(this.wavePacing, buffId);
    if (!ok) return false;
    const def = WAVE_SHRINE_BUFFS[buffId];
    const synRes = addSynergyFromShrineBuff(this.playability, buffId);
    outEvents?.push({
      type: 'WAVE_SHRINE_PICKED',
      tick: this.tickCount,
      buffId,
    });
    if (synRes.unlockedSetBonus) {
      const synDef = RUN_SYNERGY_DEFS[synRes.tag];
      outEvents?.push({
        type: 'SYNERGY_UNLOCKED',
        tick: this.tickCount,
        tag: synRes.tag,
      });
      this.pushLog('SYSTEM', `2pc Synergy Unlocked: ${synDef.nameEn} — ${synDef.bonusEn}`);
    }
    this.pushLog('SYSTEM', `Wave Shrine Blessing chosen: ${def.nameEn} (${def.descEn})`);
    return true;
  }

  public setWarbandStance(stance: WarbandStance, outEvents?: SimEvent[]): boolean {
    if (this.playability.stance === stance) return false;
    this.playability.stance = stance;
    const mod = WARBAND_STANCES[stance];
    // Visually shift non-MC party formation immediately for crisp 3D tactical feedback
    const baseOffsets: Array<[number, number]> = [
      [-1.4, 0],
      [-2.1, -1.7],
      [-4.2, -1.4],
      [-4.6, 0.8],
      [-2.2, 1.9],
    ];
    for (let i = 0; i < this.party.length; i++) {
      const h = this.party[i];
      if (h.hp <= 0 || h.isMainCharacter) continue;
      const [bx, bz] = baseOffsets[i] ?? [-3, 0];
      h.pos.x = Math.max(-7.8, Math.min(7.8, bx + mod.frontlinePushX));
      h.pos.z = Math.max(-5.8, Math.min(5.8, bz * mod.formationSpread));
    }
    outEvents?.push({
      type: 'STANCE_CHANGED',
      tick: this.tickCount,
      stance,
    });
    if (outEvents) {
      this.handleBountyProgress('STANCE_TACTICIAN', 1, outEvents);
    } else {
      const dummyEvs: SimEvent[] = [];
      this.handleBountyProgress('STANCE_TACTICIAN', 1, dummyEvs);
    }
    this.pushLog('SYSTEM', `Warband Stance shifted -> ${mod.nameEn} (${mod.descEn})`);
    return true;
  }

  private triggerMcSignatureProc(): void {
    const mc = this.getMainCharacter();
    if (!mc || mc.hp <= 0 || !mc.classId) return;
    const cls = CLASSES[mc.classId];
    if (!cls) return;
    for (const sid of cls.skillIds) {
      const sk = getSkill(sid, this.customSkillLookup);
      if (sk.kind === 'DAMAGE') {
        triggerEmpoweredProc(this.playability, sk.id, 60);
        return;
      }
    }
  }

  private applyBossStaggerHit(
    victim: UnitState,
    amount: number,
    events: SimEvent[],
    canCancelCast = false,
  ): void {
    if (victim.isPlayer || !victim.maxStagger || victim.maxStagger <= 0 || victim.hp <= 0) return;
    const res = applyStaggerDamage(victim, amount, 40);
    if (!res.broken) return;
    if (canCancelCast || !victim.isBoss) {
      victim.castState = null;
    }
    const bonusGold = 25 + victim.level * 12;
    this.gold += bonusGold;
    this.playability.bossStaggersTriggered += 1;
    this.triggerMcSignatureProc();
    events.push({
      type: 'BOSS_STAGGER_BREAK',
      tick: this.tickCount,
      targetId: victim.id,
      targetName: victim.name,
      x: victim.pos.x,
      z: victim.pos.z,
      bonusGold,
    });
    this.pushLog(
      'ALERT',
      `STAGGER BREAK! ${victim.name} is stunned & takes +50% damage for 4.0s (+${bonusGold}g)!`,
    );
  }

  private handleBountyProgress(kind: LiveBountyKind, delta: number, events: SimEvent[]): void {
    const res = advanceLiveBounty(this.playability, kind, delta, this.tacticalRng);
    if (!res.completed) return;
    this.gold += res.rewardGold;
    this.arcaneDust += res.rewardDust;
    events.push({
      type: 'BOUNTY_COMPLETED',
      tick: this.tickCount,
      rewardGold: res.rewardGold,
      rewardDust: res.rewardDust,
      bountiesCompleted: this.playability.bountiesCompleted,
      streakMult: res.streakMult,
    });
    // Spawn a celebratory interactive Treasure Chest on the battlefield!
    if (this.tactical.objects.length < 3) {
      this.tactical.objects.push({
        id: `bounty_chest_${this.tickCount}`,
        kind: 'TREASURE_CHEST',
        name: 'Bounty War Chest',
        zhName: '悬赏鎏金宝箱',
        x: 2.2 + (this.tacticalRng.next() - 0.5) * 3.0,
        z: (this.tacticalRng.next() - 0.5) * 3.0,
        remainingTicks: 180,
        totalTicks: 180,
      });
    }
    this.pushLog(
      'LOOT',
      `Live Bounty Completed (${res.streakMult.toFixed(2)}x Streak)! +${res.rewardGold}g, +${res.rewardDust} Arcane Dust & Bonus War Chest!`,
    );
  }

  public soundNextWaveHorn(outEvents?: SimEvent[]): boolean {
    if (!this.wavePacing.inRespite) return false;
    const isBoss = this.wavePacing.nextIsBossWave;
    soundHornStartNextWave(this.wavePacing);
    this.hardcore.campRestActive = false;
    this.hardcore.campRestRemainingTicks = 0;
    this.spawnDelayTicks = 0;
    // Restore party to full vitality upon sounding the Warhorn after camp prep
    for (const h of this.party) {
      h.hp = h.maxHp;
      if (h.resourceType === 'MANA' || h.resourceType === 'ENERGY' || h.resourceType === 'FOCUS') {
        h.resource = h.maxResource;
      }
    }
    if (this.mode === 'DUNGEON') {
      const dungeon = DUNGEONS[this.dungeonId] ?? DUNGEONS.irondeep_mines;
      if (this.dungeonEncounterIndex + 1 < dungeon.encounters.length) {
        this.spawnDungeonEncounter(this.dungeonEncounterIndex + 1);
      } else {
        this.spawnDungeonEncounter(0);
      }
    } else {
      const zoneLinked = getZone(this.zoneId).linkedDungeonId;
      if (this.autoPushDungeon && zoneLinked && this.isDungeonUnlocked(zoneLinked)) {
        this.enterDungeon(zoneLinked);
      } else {
        this.spawnFieldWave();
      }
    }
    outEvents?.push({
      type: 'WAVE_HORN_SOUNDED',
      tick: this.tickCount,
      waveNumber: this.wavePacing.currentWave,
      isBossWave: isBoss,
    });
    this.pushLog(
      'ALERT',
      isBoss
        ? `Warhorn sounded! Engaging Dungeon Boss (Wave ${this.wavePacing.currentWave})!`
        : `Warhorn sounded! Engaging Wave ${this.wavePacing.currentWave}!`,
    );
    return true;
  }

  public restAtGoldbrookTavern(hoursRested: number = 1): number {
    const mc = this.getMainCharacter();
    const maxPool = getMaxRestedXpPool(mc.level);
    const added = Math.round(maxPool * Math.min(1, Math.max(0.05, hoursRested * 0.12)));
    const before = this.hardcore.restedXpPool;
    this.hardcore.restedXpPool = Math.min(maxPool, before + added);
    const gained = this.hardcore.restedXpPool - before;
    if (gained > 0) {
      this.pushLog('SYSTEM', `Goldbrook Lion's Pride Tavern: +${gained} Rested XP accrued (+100% kill XP).`);
    }
    return gained;
  }

  public primeSoulstone(): boolean {
    const hasReviver = this.party.some((p) => p.classId === 'CLERIC' || p.classId === 'DAWNBRINGER');
    if (!hasReviver) return false;
    this.hardcore.soulstoneReady = true;
    this.pushLog('HEAL', 'Redemption / Soulstone Ward primed: next wipe avoids Resurrection Sickness.');
    return true;
  }

  public getPartyRepairCost(): number {
    return calculatePartyRepairCost(this.party);
  }

  public repairAllEquipment(outEvents?: SimEvent[]): { itemsRepaired: number; goldSpent: number } {
    const cost = calculatePartyRepairCost(this.party);
    if (cost <= 0) return { itemsRepaired: 0, goldSpent: 0 };
    if (this.gold < cost) return { itemsRepaired: 0, goldSpent: 0 };
    this.gold -= cost;
    const itemsRepaired = repairPartyEquipment(this.party);
    this.hardcore.totalRepairGoldSpent += cost;
    for (const h of this.party) {
      this.syncUnitDerivedStats(h, false);
    }
    outEvents?.push({
      type: 'EQUIPMENT_REPAIRED',
      tick: this.tickCount,
      itemsRepaired,
      goldSpent: cost,
    });
    this.pushLog('SYSTEM', `Blacksmith repaired ${itemsRepaired} pieces of gear for ${cost}g.`);
    return { itemsRepaired, goldSpent: cost };
  }

  public canUseOverworldCruise(): boolean {
    const mc = this.getMainCharacter();
    const zone = getZone(this.zoneId);
    const zoneStoryCompleted =
      (this.killsInZone[zone.id] ?? 0) >= zone.killsRequiredForDungeon ||
      (this.dungeonClearsById[zone.linkedDungeonId] ?? 0) > 0;
    return canUnlockOverworldCruise(mc.level, zone.levelMax, zoneStoryCompleted);
  }

  public toggleBulletTime(): boolean {
    this.hardcore.bulletTimeActive = !this.hardcore.bulletTimeActive;
    return this.hardcore.bulletTimeActive;
  }

  // ============================================================================
  // OVERHAUL 2: DWARVEN STEAM SIEGE WAR-RIG ENGINE API ([V])
  // ============================================================================

  public getWarRigSpecs(): WarRigDerivedSpecs {
    return computeWarRigSpecs(this.warRig.upgrades, this.party, this.warRig.crewAssignments);
  }

  public syncWarRigDerivedCaps(refillVitals: boolean = false): void {
    const specs = this.getWarRigSpecs();
    const prevMaxHull = Math.max(1, this.warRig.maxHullHp);
    const prevMaxShield = Math.max(1, this.warRig.maxShieldHp);
    this.warRig.maxHullHp = specs.maxHullHp;
    this.warRig.maxShieldHp = specs.maxShieldHp;
    this.warRig.maxFuel = specs.maxFuel;

    if (refillVitals) {
      this.warRig.hullHp = specs.maxHullHp;
      this.warRig.shieldHp = specs.maxShieldHp;
      this.warRig.fuel = specs.maxFuel;
    } else {
      if (this.warRig.hullHp > 0) {
        this.warRig.hullHp = Math.min(
          specs.maxHullHp,
          Math.max(1, Math.round((this.warRig.hullHp / prevMaxHull) * specs.maxHullHp)),
        );
      }
      this.warRig.shieldHp = Math.min(
        specs.maxShieldHp,
        Math.round((this.warRig.shieldHp / prevMaxShield) * specs.maxShieldHp),
      );
      this.warRig.fuel = Math.min(specs.maxFuel, this.warRig.fuel);
    }
  }

  public toggleWarRigMode(outEvents?: SimEvent[]): boolean {
    if (this.warRig.deployed) {
      this.warRig.deployed = false;
      this.warRig.speedUps = 0;
      this.warRig.ramBurstTicks = 0;
      // Fan crew cleanly around the parked War-Rig
      for (let i = 0; i < this.party.length; i++) {
        const h = this.party[i];
        const angle = (i / Math.max(1, this.party.length)) * Math.PI * 2;
        h.pos = {
          x: Math.max(-8.2, Math.min(8.2, this.warRig.pos.x + Math.cos(angle) * 1.4)),
          z: Math.max(-8.2, Math.min(8.2, this.warRig.pos.z + Math.sin(angle) * 1.4)),
        };
      }
      outEvents?.push({
        type: 'WAR_RIG_DISMOUNTED',
        tick: this.tickCount,
        x: this.warRig.pos.x,
        z: this.warRig.pos.z,
      });
      this.pushLog('SYSTEM', 'Squad dismounted from the Dwarven Steam Siege War-Rig!');
      return true;
    }

    const livingPlayers = this.party.filter((p) => p.hp > 0);
    if (livingPlayers.length === 0) return false;
    if (this.warRig.rebuildCooldownTicks > 0 || this.warRig.hullHp <= 0) return false;

    // Ensure all 5 stations are populated with current party
    const assignedCount = Object.values(this.warRig.crewAssignments).filter(Boolean).length;
    if (assignedCount < Math.min(5, this.party.length)) {
      this.warRig.crewAssignments = assignDefaultCrewStations(this.party);
    }
    this.syncWarRigDerivedCaps(false);

    const mc = this.getMainCharacter();
    // Auto-dismount Royal Stables Mount when boarding War-Rig
    if (this.mountsAndPets.stables.mounted) {
      this.mountsAndPets.stables.mounted = false;
      mc.moveSpeed = BASE_UNMOUNTED_RUN_SPEED_PER_TICK;
    }
    this.warRig.pos = { x: mc.pos.x, z: mc.pos.z };
    this.warRig.facingRad = 0;
    this.warRig.speedUps = 0;
    this.warRig.deployed = true;

    for (const h of this.party) {
      h.castState = null;
      h.pos = { x: this.warRig.pos.x, z: this.warRig.pos.z };
    }

    outEvents?.push({
      type: 'WAR_RIG_BOARDED',
      tick: this.tickCount,
      x: this.warRig.pos.x,
      z: this.warRig.pos.z,
    });
    this.pushLog('ALERT', 'All 5 heroes boarded the Dwarven Steam Siege War-Rig! Battle stations manned!');
    return true;
  }

  public assignWarRigCrewSeat(unitId: string, station: WarRigStationId): boolean {
    if (!this.party.some((p) => p.id === unitId)) return false;
    this.warRig.crewAssignments = reassignCrewStation(this.warRig.crewAssignments, unitId, station);
    this.syncWarRigDerivedCaps(false);
    const hero = this.party.find((p) => p.id === unitId);
    this.pushLog('SYSTEM', `${hero?.name ?? unitId} reassigned to War-Rig station [${station}].`);
    return true;
  }

  public upgradeWarRigPart(partId: WarRigPartId, outEvents?: SimEvent[]): boolean {
    const currentTier = this.warRig.upgrades[partId];
    const cost = getWarRigUpgradeCost(currentTier);
    if (!cost) return false;
    if (this.gold < cost.gold || this.arcaneDust < cost.arcaneDust) return false;

    this.gold -= cost.gold;
    this.arcaneDust -= cost.arcaneDust;
    const newTier = currentTier + 1;
    this.warRig.upgrades[partId] = newTier;
    this.syncWarRigDerivedCaps(false);

    const meta = WAR_RIG_PART_CATALOG[partId];
    const visualAttachmentId = meta.visualTierIds[newTier - 1];
    outEvents?.push({
      type: 'WAR_RIG_UPGRADED',
      tick: this.tickCount,
      partId,
      newTier,
      visualAttachmentId,
    });
    this.pushLog(
      'ALERT',
      `War-Rig Garage: [${meta.nameEn}] upgraded to Tier ${newTier} (${visualAttachmentId})!`,
    );
    return true;
  }

  public refuelWarRig(useFuelCellFirst: boolean = true): {
    fuelAdded: number;
    cellsUsed: number;
    goldSpent: number;
  } {
    const missing = Math.max(0, this.warRig.maxFuel - this.warRig.fuel);
    if (missing <= 0.1) return { fuelAdded: 0, cellsUsed: 0, goldSpent: 0 };

    if (useFuelCellFirst && this.warRig.blueIronFuelCells > 0) {
      this.warRig.blueIronFuelCells -= 1;
      const added = Math.min(missing, 55);
      this.warRig.fuel = Math.min(this.warRig.maxFuel, Number((this.warRig.fuel + added).toFixed(2)));
      this.pushLog('SYSTEM', `Loaded 1 Blue-Iron Fuel Cell (+${Math.round(added)} fuel).`);
      return { fuelAdded: Number(added.toFixed(2)), cellsUsed: 1, goldSpent: 0 };
    }

    const cost = getWarRigFuelGoldCost(this.warRig);
    if (cost <= 0 || this.gold < cost) return { fuelAdded: 0, cellsUsed: 0, goldSpent: 0 };
    this.gold -= cost;
    this.warRig.fuel = this.warRig.maxFuel;
    this.pushLog('SYSTEM', `War-Rig Blue-Iron fuel tank topped off for ${cost}g.`);
    return { fuelAdded: Number(missing.toFixed(2)), cellsUsed: 0, goldSpent: cost };
  }

  public repairWarRigHull(): { hullRestored: number; goldSpent: number } {
    const missing = Math.max(0, this.warRig.maxHullHp - this.warRig.hullHp);
    if (missing <= 0) return { hullRestored: 0, goldSpent: 0 };
    const cost = getWarRigHullRepairCost(this.warRig);
    if (this.gold < cost) return { hullRestored: 0, goldSpent: 0 };
    this.gold -= cost;
    this.warRig.hullHp = this.warRig.maxHullHp;
    this.warRig.shieldHp = this.warRig.maxShieldHp;
    this.warRig.rebuildCooldownTicks = 0;
    this.pushLog('SYSTEM', `War-Rig ironclad hull repaired (+${missing} HP) for ${cost}g.`);
    return { hullRestored: missing, goldSpent: cost };
  }

  public fireWarRigMainCannon(targetPos?: { x: number; z: number }, outEvents?: SimEvent[]): boolean {
    if (!this.warRig.deployed) return false;
    if (this.warRig.mainCannonCooldownTicks > 0 || this.warRig.overheatedTicks > 0) return false;
    if (this.warRig.fuel < 4) return false;

    const livingEnemies = this.enemies.filter((e) => e.hp > 0);
    if (livingEnemies.length === 0) return false;

    const primary =
      livingEnemies.find((e) => e.id === this.manualControl.hardTargetId) ??
      livingEnemies.find((e) => e.isBoss) ??
      livingEnemies[0];
    const impact = targetPos ?? { x: primary.pos.x, z: primary.pos.z };
    const specs = this.getWarRigSpecs();

    this.warRig.fuel = Math.max(0, Number((this.warRig.fuel - 4).toFixed(3)));
    this.warRig.mainCannonCooldownTicks = specs.mainCannonCooldownTicks;
    this.warRig.boilerHeat = Math.min(100, Number((this.warRig.boilerHeat + 24).toFixed(2)));
    if (this.warRig.boilerHeat >= 100) {
      this.warRig.overheatedTicks = 30;
      this.pushLog('ALERT', 'War-Rig Boiler OVERHEATED! Venting pressure for 3.0s!');
    }
    this.warRig.totalCannonVolleys += 1;

    const gunner =
      this.party.find((p) => p.id === this.warRig.crewAssignments.MAIN_CANNON && p.hp > 0) ??
      this.getMainCharacter();
    const evList = outEvents ?? [];

    let totalDamage = 0;
    let hits = 0;
    for (const enemy of livingEnemies) {
      if (enemy.hp <= 0) continue;
      if (distanceXZ(impact, enemy.pos) <= specs.mainCannonRadius) {
        const isCrit = this.rng.chance(0.18);
        const dmg = Math.max(
          1,
          Math.round(specs.mainCannonDamageBase * this.rng.range(0.92, 1.08) * (isCrit ? 1.6 : 1.0)),
        );
        totalDamage += dmg;
        hits += 1;
        this.applyDamage(
          gunner,
          enemy,
          dmg,
          'war_rig_siege_mortar',
          'Siege Mortar Shell',
          'FIRE',
          isCrit,
          1.35,
          25,
          true,
          evList,
        );
      }
    }

    evList.push({
      type: 'WAR_RIG_CANNON_IMPACT',
      tick: this.tickCount,
      x: impact.x,
      z: impact.z,
      radius: specs.mainCannonRadius,
      totalDamage,
      hits,
    });

    // Gate 4 Siege Synergy: War-Rig Main Cannon deals 3.2x structural damage to Fortified Siege Gates!
    if (this.endgame.activeSiege && this.endgame.activeSiege.gateHp > 0) {
      if (distanceXZ(impact, this.endgame.activeSiege.gatePos) <= specs.mainCannonRadius + 4.0) {
        this.attackSiegeGate(specs.mainCannonDamageBase, true, evList);
      }
    }
    return true;
  }

  public triggerWarRigSteamRam(outEvents?: SimEvent[]): boolean {
    if (!this.warRig.deployed) return false;
    if (this.warRig.ramCooldownTicks > 0 || this.warRig.overheatedTicks > 0) return false;
    if (this.warRig.fuel < 6) return false;

    const livingEnemies = this.enemies.filter((e) => e.hp > 0);
    if (livingEnemies.length > 0) {
      const target =
        livingEnemies.find((e) => e.id === this.manualControl.hardTargetId) ?? livingEnemies[0];
      this.warRig.facingRad = Math.atan2(
        target.pos.z - this.warRig.pos.z,
        target.pos.x - this.warRig.pos.x,
      );
    }

    const specs = this.getWarRigSpecs();
    this.warRig.fuel = Math.max(0, Number((this.warRig.fuel - 6).toFixed(3)));
    this.warRig.boilerHeat = Math.min(100, Number((this.warRig.boilerHeat + 22).toFixed(2)));
    if (this.warRig.boilerHeat >= 100) {
      this.warRig.overheatedTicks = 30;
    }
    this.warRig.ramBurstTicks = 18; // 1.8s full-throttle spiked plow ram
    this.warRig.ramCooldownTicks = 75;
    this.warRig.speedUps = Math.max(this.warRig.speedUps, specs.ramSpeedUps * 0.85);
    this.pushLog('ALERT', 'STEAM RAM ENGAGED! Ironclad plow surging through enemy ranks!');
    if (outEvents) {
      this.executeWarRigPlowCollisions(this.enemies.filter((e) => e.hp > 0), specs, outEvents);
    }
    if (this.endgame.activeSiege && this.endgame.activeSiege.gateHp > 0) {
      this.attackSiegeGate(specs.ramDamageBase, true, outEvents);
    }
    return true;
  }

  public ventWarRigBoiler(outEvents?: SimEvent[]): boolean {
    if (!this.warRig.deployed || this.warRig.steamVentCooldownTicks > 0) return false;
    const beforeHeat = this.warRig.boilerHeat;
    this.warRig.boilerHeat = Math.max(0, Number((this.warRig.boilerHeat - 48).toFixed(2)));
    const heatVented = Number((beforeHeat - this.warRig.boilerHeat).toFixed(2));
    this.warRig.overheatedTicks = 0;
    this.warRig.steamVentCooldownTicks = 60;

    const boilerHero =
      this.party.find((p) => p.id === this.warRig.crewAssignments.BOILER_REPAIR && p.hp > 0) ??
      this.getMainCharacter();
    const specs = this.getWarRigSpecs();
    const evList = outEvents ?? [];

    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue;
      if (distanceXZ(this.warRig.pos, enemy.pos) <= 4.5) {
        const dmg = Math.max(12, Math.round(specs.ramDamageBase * 0.55));
        this.applyDamage(
          boilerHero,
          enemy,
          dmg,
          'war_rig_steam_vent',
          'Scalding Steam Vent',
          'FIRE',
          false,
          1.1,
          10,
          true,
          evList,
        );
      }
    }

    evList.push({
      type: 'WAR_RIG_STEAM_VENT',
      tick: this.tickCount,
      x: this.warRig.pos.x,
      z: this.warRig.pos.z,
      heatVented,
    });
    this.pushLog('SYSTEM', `War-Rig Steam Vent purged ${Math.round(heatVented)} boiler heat!`);
    return true;
  }

  private executeWarRigPlowCollisions(
    livingEnemies: UnitState[],
    specs: WarRigDerivedSpecs,
    events: SimEvent[],
  ): void {
    const loader =
      this.party.find((p) => p.id === this.warRig.crewAssignments.LOADER_BAY && p.hp > 0) ??
      this.getMainCharacter();

    for (const enemy of livingEnemies) {
      if (enemy.hp <= 0) continue;
      const dist = distanceXZ(this.warRig.pos, enemy.pos);
      if (dist > 2.55) continue;
      if (!this.canTriggerProcIcd(`warRigRam:${enemy.id}`, 14)) continue;

      const fromX = enemy.pos.x;
      const fromZ = enemy.pos.z;
      const kb = computeRamKnockbackPosition(
        this.warRig.pos,
        enemy.pos,
        this.warRig.facingRad,
        specs.ramKnockbackUnits,
        Boolean(enemy.isBoss),
      );
      enemy.pos.x = kb.newX;
      enemy.pos.z = kb.newZ;

      // Interrupt non-boss or interruptible casts on impact
      if (enemy.castState && enemy.castState.interruptible) {
        const interrupted = enemy.castState;
        enemy.castState = null;
        events.push({
          type: 'INTERRUPT',
          tick: this.tickCount,
          sourceId: loader.id,
          targetId: enemy.id,
          interruptedSkillId: interrupted.skillId,
          interruptedSkillName: interrupted.skillName,
        });
      }

      const speedMult = 0.75 + Math.min(0.65, (this.warRig.speedUps / Math.max(1, specs.maxSpeedUps)) * 0.5);
      const dmg = Math.max(1, Math.round(specs.ramDamageBase * speedMult * this.rng.range(0.94, 1.06)));
      this.warRig.totalRamKnockbacks += 1;

      this.applyDamage(
        loader,
        enemy,
        dmg,
        'war_rig_spiked_ram',
        'Spiked Plow Ram',
        'PHYSICAL',
        this.warRig.ramBurstTicks > 0,
        2.0,
        40,
        false,
        events,
      );

      events.push({
        type: 'WAR_RIG_RAM_KNOCKBACK',
        tick: this.tickCount,
        targetId: enemy.id,
        fromX,
        fromZ,
        toX: kb.newX,
        toZ: kb.newZ,
        damage: dmg,
      });
    }
  }

  private tickWarRigCombat(
    livingPlayers: UnitState[],
    livingEnemies: UnitState[],
    events: SimEvent[],
  ): void {
    const specs = this.getWarRigSpecs();

    // Decrement vehicle timers (Loader Bay speeds up Ram cooldown recovery)
    const hasLoader = Boolean(
      this.warRig.crewAssignments.LOADER_BAY &&
        livingPlayers.some((p) => p.id === this.warRig.crewAssignments.LOADER_BAY),
    );
    if (this.warRig.mainCannonCooldownTicks > 0) this.warRig.mainCannonCooldownTicks -= 1;
    if (this.warRig.twinTurretTimerTicks > 0) this.warRig.twinTurretTimerTicks -= 1;
    if (this.warRig.ramCooldownTicks > 0) {
      this.warRig.ramCooldownTicks = Math.max(0, this.warRig.ramCooldownTicks - (hasLoader ? 1.25 : 1));
    }
    if (this.warRig.ramBurstTicks > 0) this.warRig.ramBurstTicks -= 1;
    if (this.warRig.steamVentCooldownTicks > 0) this.warRig.steamVentCooldownTicks -= 1;
    if (this.warRig.overheatedTicks > 0) this.warRig.overheatedTicks -= 1;

    // 1. Determine vehicle steering vector (Manual WASD -> Click-to-Move -> Tactical Siege AI)
    let desiredDir: { dx: number; dz: number } | null = null;
    const mi = this.manualControl.moveInput;
    if (Math.hypot(mi.dx, mi.dz) > 0.05) {
      desiredDir = { dx: mi.dx, dz: mi.dz };
    } else if (this.manualControl.moveTargetPos) {
      const dx = this.manualControl.moveTargetPos.x - this.warRig.pos.x;
      const dz = this.manualControl.moveTargetPos.z - this.warRig.pos.z;
      const d = Math.hypot(dx, dz);
      if (d <= 0.45) {
        this.manualControl.moveTargetPos = null;
      } else {
        desiredDir = { dx: dx / d, dz: dz / d };
      }
    } else if (livingEnemies.length > 0) {
      const primary =
        livingEnemies.find((e) => e.id === this.manualControl.hardTargetId) ?? livingEnemies[0];
      const dx = primary.pos.x - this.warRig.pos.x;
      const dz = primary.pos.z - this.warRig.pos.z;
      const dist = Math.hypot(dx, dz);
      if (this.warRig.ramBurstTicks > 0) {
        // Charge straight through the enemy cluster during Steam Ram!
        desiredDir = dist > 0.2 ? { dx: dx / dist, dz: dz / dist } : { dx: Math.cos(this.warRig.facingRad), dz: Math.sin(this.warRig.facingRad) };
      } else if (dist > 4.6) {
        desiredDir = { dx: dx / dist, dz: dz / dist };
      }
    }

    // 2. Step heavy inertia physics & Blue-Iron Fuel burn
    stepWarRigPhysicsTick(this.warRig, specs, desiredDir);

    // Keep mounted crew anchored to the War-Rig chassis
    for (const h of livingPlayers) {
      h.pos.x = this.warRig.pos.x;
      h.pos.z = this.warRig.pos.z;
      h.facing = this.warRig.facingRad;
    }

    // 3. Spiked Plow momentum knockback collisions
    if (this.warRig.speedUps >= specs.maxSpeedUps * 0.65 || this.warRig.ramBurstTicks > 0) {
      this.executeWarRigPlowCollisions(livingEnemies, specs, events);
    }

    // 4. Station 3 (SHIELD_CHAMBER): Regenerate Runic Shield Dome
    if (this.warRig.shieldHp < this.warRig.maxShieldHp) {
      const before = this.warRig.shieldHp;
      this.warRig.shieldHp = Math.min(
        this.warRig.maxShieldHp,
        Number((this.warRig.shieldHp + specs.shieldRegenPerTick).toFixed(2)),
      );
      const gained = Math.floor(this.warRig.shieldHp - before);
      const shieldHeroId = this.warRig.crewAssignments.SHIELD_CHAMBER;
      if (gained > 0 && shieldHeroId) {
        this.recordHealMeter(shieldHeroId, gained);
      }
    }

    // 5. Station 4 (BOILER_REPAIR): Repair hull integrity & vent steam heat
    if (this.warRig.hullHp > 0 && this.warRig.hullHp < this.warRig.maxHullHp) {
      const before = this.warRig.hullHp;
      this.warRig.hullHp = Math.min(
        this.warRig.maxHullHp,
        Number((this.warRig.hullHp + specs.hullRepairPerTick).toFixed(2)),
      );
      const repaired = Math.floor(this.warRig.hullHp - before);
      const boilerHeroId = this.warRig.crewAssignments.BOILER_REPAIR;
      if (repaired > 0 && boilerHeroId) {
        this.recordHealMeter(boilerHeroId, repaired);
      }
    }
    if (this.warRig.boilerHeat > 0) {
      this.warRig.boilerHeat = Math.max(
        0,
        Number((this.warRig.boilerHeat - specs.boilerCoolPerTick).toFixed(2)),
      );
    }
    if (
      this.manualControl.controlMode !== 'FULL_MANUAL' &&
      this.warRig.boilerHeat >= 90 &&
      this.warRig.steamVentCooldownTicks === 0
    ) {
      this.ventWarRigBoiler(events);
    }

    // 6. Station 2 (TWIN_TURRET): Rapid anti-infantry suppression fire
    if (this.warRig.twinTurretTimerTicks === 0 && livingEnemies.length > 0) {
      this.warRig.twinTurretTimerTicks = specs.twinTurretIntervalTicks;
      const turretHero =
        livingPlayers.find((p) => p.id === this.warRig.crewAssignments.TWIN_TURRET) ??
        livingPlayers[0];
      const target =
        livingEnemies.find((e) => e.castState?.interruptible) ??
        livingEnemies.find((e) => e.id === this.manualControl.hardTargetId) ??
        livingEnemies[0];

      if (target && target.hp > 0) {
        const isCrit = this.rng.chance(0.14);
        const dmg = Math.max(
          1,
          Math.round(specs.twinTurretDamageBase * this.rng.range(0.9, 1.1) * (isCrit ? 1.5 : 1.0)),
        );
        this.applyDamage(
          turretHero,
          target,
          dmg,
          'war_rig_twin_turret',
          'Twin Brass Turret',
          'PHYSICAL',
          isCrit,
          1.15,
          8,
          false,
          events,
        );
      }
    }

    // 7. Station 1 (MAIN_CANNON): Auto-fire Siege Mortar in FULL_IDLE / SEMI_AUTO
    if (
      this.manualControl.controlMode !== 'FULL_MANUAL' &&
      this.warRig.mainCannonCooldownTicks === 0 &&
      this.warRig.overheatedTicks === 0 &&
      this.warRig.boilerHeat < 78 &&
      this.warRig.fuel >= 4 &&
      livingEnemies.some((e) => e.hp > 0)
    ) {
      this.fireWarRigMainCannon(undefined, events);
    }
  }

  // ============================================================================
  // OVERHAUL 3: ROYAL STABLES MOUNTS ([Z]) & 3-STAGE EVOLVING GUARDIAN PETS
  // ============================================================================

  public getMountSpecs(): MountDerivedSpecs {
    const mc = this.getMainCharacter();
    return computeMountSpecs(this.mountsAndPets.stables, mc?.level ?? 1);
  }

  public getPetSpecs(): PetDerivedSpecs {
    const mc = this.getMainCharacter();
    return computePetSpecs(this.mountsAndPets.pet, mc?.level ?? 1);
  }

  public toggleMountMode(outEvents?: SimEvent[]): boolean {
    const mc = this.getMainCharacter();
    if (!mc || mc.hp <= 0) return false;

    const stables = this.mountsAndPets.stables;
    if (stables.mounted) {
      stables.mounted = false;
      stables.chargeActiveTicks = 0;
      mc.moveSpeed = BASE_UNMOUNTED_RUN_SPEED_PER_TICK;
      outEvents?.push({
        type: 'MOUNT_TOGGLED',
        tick: this.tickCount,
        mounted: false,
        mountId: stables.activeMountId,
      });
      this.pushLog('SYSTEM', `${mc.name} dismounted from ${MOUNT_CATALOG[stables.activeMountId].nameEn}.`);
      return true;
    }

    // Dismount War-Rig first if currently inside vehicle
    if (this.warRig.deployed) {
      this.toggleWarRigMode(outEvents);
    }

    const specs = this.getMountSpecs();
    stables.mounted = true;
    mc.moveSpeed = specs.mountedSpeedPerTick;
    outEvents?.push({
      type: 'MOUNT_TOGGLED',
      tick: this.tickCount,
      mounted: true,
      mountId: stables.activeMountId,
    });
    this.pushLog(
      'SYSTEM',
      `${mc.name} mounted [${MOUNT_CATALOG[stables.activeMountId].nameEn}] (${specs.mountedSpeedUps} u/s)!`,
    );
    return true;
  }

  public unlockMount(mountId: MountId): boolean {
    const def = MOUNT_CATALOG[mountId];
    if (!def) return false;
    const stables = this.mountsAndPets.stables;
    if (stables.unlockedMountIds.includes(mountId)) {
      return this.selectMount(mountId);
    }
    const mc = this.getMainCharacter();
    if (mc.level < def.minLevel || this.gold < def.goldCost) return false;

    this.gold -= def.goldCost;
    stables.unlockedMountIds.push(mountId);
    stables.activeMountId = mountId;
    if (stables.mounted) {
      mc.moveSpeed = this.getMountSpecs().mountedSpeedPerTick;
    }
    this.pushLog('ALERT', `Royal Stables: Unlocked [${def.nameEn}] (+${def.speedBonusPct}% speed)!`);
    return true;
  }

  public selectMount(mountId: MountId): boolean {
    const stables = this.mountsAndPets.stables;
    if (!stables.unlockedMountIds.includes(mountId)) return false;
    stables.activeMountId = mountId;
    if (stables.mounted) {
      const mc = this.getMainCharacter();
      if (mc) mc.moveSpeed = this.getMountSpecs().mountedSpeedPerTick;
    }
    return true;
  }

  public upgradeMountBarding(slot: BardingSlotId): boolean {
    const stables = this.mountsAndPets.stables;
    const current = stables.barding[slot];
    const cost = getBardingUpgradeCost(current);
    if (!cost) return false;
    if (this.gold < cost.gold || this.arcaneDust < cost.arcaneDust) return false;

    this.gold -= cost.gold;
    this.arcaneDust -= cost.arcaneDust;
    stables.barding[slot] = current + 1;
    if (stables.mounted) {
      const mc = this.getMainCharacter();
      if (mc) mc.moveSpeed = this.getMountSpecs().mountedSpeedPerTick;
    }
    this.pushLog('SYSTEM', `Royal Stables Barding [${slot}] upgraded to Tier ${stables.barding[slot]}!`);
    return true;
  }

  public triggerCavalryCharge(outEvents?: SimEvent[]): boolean {
    const mc = this.getMainCharacter();
    const stables = this.mountsAndPets.stables;
    if (!mc || mc.hp <= 0 || !stables.mounted || this.warRig.deployed) return false;
    if (stables.chargeCooldownTicks > 0) return false;

    const livingEnemies = this.enemies.filter((e) => e.hp > 0);
    if (livingEnemies.length === 0) return false;

    const target =
      livingEnemies.find((e) => e.id === this.manualControl.hardTargetId) ??
      livingEnemies.find((e) => e.isBoss) ??
      livingEnemies[0];

    const specs = this.getMountSpecs();
    const fromX = mc.pos.x;
    const fromZ = mc.pos.z;
    const angle = Math.atan2(target.pos.z - fromZ, target.pos.x - fromX);
    const toX = Math.max(-8.2, Math.min(8.2, target.pos.x - Math.cos(angle) * 0.9));
    const toZ = Math.max(-8.2, Math.min(8.2, target.pos.z - Math.sin(angle) * 0.9));

    mc.pos.x = toX;
    mc.pos.z = toZ;
    mc.facing = angle;
    stables.chargeCooldownTicks = specs.chargeCooldownTicks;
    stables.chargeActiveTicks = 12;
    stables.totalCavalryCharges += 1;

    const evList = outEvents ?? [];
    let hits = 0;
    let totalDamage = 0;

    for (const enemy of livingEnemies) {
      if (enemy.hp <= 0) continue;
      if (distanceXZ({ x: toX, z: toZ }, enemy.pos) <= specs.trampleRadius) {
        const kb = computeRamKnockbackPosition(
          { x: toX, z: toZ },
          enemy.pos,
          angle,
          specs.trampleKnockbackUnits,
          Boolean(enemy.isBoss),
        );
        enemy.pos.x = kb.newX;
        enemy.pos.z = kb.newZ;

        if (enemy.castState && enemy.castState.interruptible) {
          const interrupted = enemy.castState;
          enemy.castState = null;
          evList.push({
            type: 'INTERRUPT',
            tick: this.tickCount,
            sourceId: mc.id,
            targetId: enemy.id,
            interruptedSkillId: interrupted.skillId,
            interruptedSkillName: interrupted.skillName,
          });
        }

        const isCrit = this.rng.chance(0.24);
        const dmg = Math.max(
          1,
          Math.round(specs.trampleDamageBase * this.rng.range(0.92, 1.08) * (isCrit ? 1.65 : 1.0)),
        );
        hits += 1;
        totalDamage += dmg;

        this.applyDamage(
          mc,
          enemy,
          dmg,
          'cavalry_charge_trample',
          'Cavalry Charge Trample',
          specs.trampleSchool,
          isCrit,
          1.8,
          35,
          true,
          evList,
        );
      }
    }

    // Grant Cavalry Momentum buff for 4s (40 ticks), then cleanly dismount into combat!
    this.applyBuffToUnit(mc, {
      id: 'cavalry_momentum',
      name: 'Cavalry Momentum',
      stacks: 1,
      remainingTicks: 40,
      totalTicks: 40,
      sourceId: mc.id,
      damageTakenMult: 0.8,
      statModifiers: {
        strength: Math.max(4, Math.round(mc.baseStats.strength * 0.2)),
        agility: Math.max(4, Math.round(mc.baseStats.agility * 0.2)),
        intellect: Math.max(4, Math.round(mc.baseStats.intellect * 0.2)),
      },
    });

    stables.mounted = false;
    mc.moveSpeed = BASE_UNMOUNTED_RUN_SPEED_PER_TICK;

    evList.push({
      type: 'CAVALRY_CHARGE',
      tick: this.tickCount,
      fromX,
      fromZ,
      toX,
      toZ,
      hits,
      totalDamage,
      mountId: stables.activeMountId,
    });
    this.pushLog(
      'ALERT',
      `CAVALRY CHARGE! ${mc.name} trampled ${hits} enemies for ${totalDamage} ${specs.trampleSchool} damage!`,
    );
    return true;
  }

  public unlockPet(petId: PetSpeciesId): boolean {
    const def = PET_CATALOG[petId];
    if (!def) return false;
    const pet = this.mountsAndPets.pet;
    if (pet.unlockedPetIds.includes(petId)) {
      pet.activePetId = petId;
      return true;
    }
    if (this.gold < def.goldCost) return false;
    this.gold -= def.goldCost;
    pet.unlockedPetIds.push(petId);
    pet.activePetId = petId;
    pet.active = true;
    this.pushLog('ALERT', `Guardian Pet Adopted: [${def.nameEn}] (${def.nameZh})!`);
    return true;
  }

  public selectPet(petId: PetSpeciesId): boolean {
    const pet = this.mountsAndPets.pet;
    if (!pet.unlockedPetIds.includes(petId)) return false;
    pet.activePetId = petId;
    return true;
  }

  public togglePetActive(): boolean {
    this.mountsAndPets.pet.active = !this.mountsAndPets.pet.active;
    return this.mountsAndPets.pet.active;
  }

  public feedPetTreat(outEvents?: SimEvent[]): boolean {
    const pet = this.mountsAndPets.pet;
    if (pet.level >= 60 || this.gold < 35) return false;
    this.gold -= 35;
    const treatXp = Math.round(360 + pet.level * 180);
    const res = grantPetXp(pet, treatXp);
    if (res.evolved) {
      const specs = this.getPetSpecs();
      outEvents?.push({
        type: 'PET_EVOLVED',
        tick: this.tickCount,
        petId: pet.activePetId,
        newStage: res.newStage,
        stageName: specs.stageNameEn,
        visualStageId: specs.visualStageId,
      });
      this.pushLog(
        'ALERT',
        `PET EVOLVED! [${specs.stageNameEn}] reached Stage ${res.newStage} (Scale ${specs.visualScale}x)!`,
      );
    }
    return true;
  }

  public triggerPetBeastSoul(outEvents?: SimEvent[]): boolean {
    const pet = this.mountsAndPets.pet;
    if (!pet.active || pet.beastSoulCooldownTicks > 0) return false;
    const livingEnemies = this.enemies.filter((e) => e.hp > 0);
    if (livingEnemies.length === 0) return false;

    const mc = this.getMainCharacter();
    if (!mc || mc.hp <= 0) return false;

    const def = PET_CATALOG[pet.activePetId] ?? PET_CATALOG.timber_wolf_pup;
    const specs = this.getPetSpecs();
    pet.beastSoulCooldownTicks = specs.beastSoulCooldownTicks;
    pet.aiState = 'CASTING_SOUL';
    pet.totalBeastSoulsCast += 1;

    const evList = outEvents ?? [];
    let totalDamage = 0;

    // Execute species-specific Beast Soul Ultimate (CC-disciplined: skip breakable-CC mobs while active mobs remain)
    const activeNonCC = livingEnemies.filter((e) => !hasBreakableCC(e));
    const soulPool = activeNonCC.length > 0 ? activeNonCC : livingEnemies;
    const primary =
      soulPool.find((e) => e.id === this.manualControl.hardTargetId) ?? soulPool[0];

    if (def.beastSoulKind === 'CRIT_BLEED') {
      const dmg = Math.round(specs.beastSoulDamage * 1.45);
      totalDamage += dmg;
      this.applyDamage(mc, primary, dmg, `pet_soul_${def.id}`, def.beastSoulNameEn, def.beastSoulSchool, true, 0.7, 0, false, evList);
    } else {
      for (const enemy of soulPool) {
        if (enemy.hp <= 0) continue;
        const dmg = Math.max(1, Math.round(specs.beastSoulDamage * this.rng.range(0.92, 1.08)));
        totalDamage += dmg;
        this.applyDamage(
          mc,
          enemy,
          dmg,
          `pet_soul_${def.id}`,
          def.beastSoulNameEn,
          def.beastSoulSchool,
          this.rng.chance(0.22),
          0.75,
          0,
          true,
          evList,
        );
      }
    }

    // Species utility riders
    if (def.beastSoulKind === 'AOE_BUFF_AP') {
      for (const ally of this.party) {
        if (ally.hp <= 0) continue;
        this.applyBuffToUnit(ally, {
          id: 'beast_soul_howl',
          name: 'Furious Alpha Howl',
          stacks: 1,
          remainingTicks: 60,
          totalTicks: 60,
          sourceId: mc.id,
          statModifiers: { strength: 6 + pet.stage * 4, agility: 6 + pet.stage * 4 },
        });
      }
    } else if (def.beastSoulKind === 'AOE_RESTORE_MANA') {
      this.restorePartyManaPct(6 + pet.stage * 2);
    } else if (def.beastSoulKind === 'SUNDER_SHIELD') {
      const tank = this.party.find((p) => p.hp > 0 && p.role === 'TANK') ?? mc;
      this.applyBuffToUnit(tank, {
        id: 'beast_soul_ironhide',
        name: 'Iron-Tusk Bulwark',
        stacks: 1,
        remainingTicks: 50,
        totalTicks: 50,
        sourceId: mc.id,
        damageTakenMult: 0.8,
      });
    } else if (def.beastSoulKind === 'CONE_HEAL_PARTY' || def.beastSoulKind === 'NOVA_CLEANSE_HEAL') {
      for (const ally of this.party) {
        if (ally.hp <= 0) continue;
        const healAmt = Math.max(12, Math.round(ally.maxHp * (0.1 + pet.stage * 0.04)));
        const before = ally.hp;
        ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
        const eff = ally.hp - before;
        if (eff > 0) {
          this.recordHealMeter(mc.id, eff);
          evList.push({
            type: 'HEAL',
            tick: this.tickCount,
            sourceId: mc.id,
            targetId: ally.id,
            skillId: `pet_soul_${def.id}`,
            skillName: def.beastSoulNameEn,
            amount: healAmt,
            effectiveAmount: eff,
            isCrit: false,
          });
        }
      }
    }

    evList.push({
      type: 'PET_BEAST_SOUL',
      tick: this.tickCount,
      petId: pet.activePetId,
      skillName: def.beastSoulNameEn,
      x: pet.pos.x,
      z: pet.pos.z,
      totalDamage,
    });
    this.pushLog('COMBAT', `Guardian Pet [${specs.stageNameEn}] unleashed ${def.beastSoulNameEn} (${totalDamage} dmg)!`);
    return true;
  }

  private tickGuardianPet(
    livingPlayers: UnitState[],
    livingEnemies: UnitState[],
    events: SimEvent[],
  ): void {
    const pet = this.mountsAndPets.pet;
    if (!pet.active || livingPlayers.length === 0) return;

    const mc = livingPlayers.find((p) => p.isMainCharacter) ?? livingPlayers[0];
    const specs = this.getPetSpecs();

    if (pet.attackTimerTicks > 0) pet.attackTimerTicks -= 1;
    if (pet.beastSoulCooldownTicks > 0) pet.beastSoulCooldownTicks -= 1;

    // Expire very old loot orbs cleanly
    for (let i = pet.pendingLootOrbs.length - 1; i >= 0; i--) {
      pet.pendingLootOrbs[i].remainingTicks -= 1;
      if (pet.pendingLootOrbs[i].remainingTicks <= 0) {
        pet.pendingLootOrbs.splice(i, 1);
      }
    }

    // Priority 1: Physical Auto-Loot Run! Dash toward nearest PendingLootOrb and scoop it up!
    if (pet.autoLootEnabled && pet.pendingLootOrbs.length > 0) {
      let nearestIdx = 0;
      let nearestDist = Infinity;
      for (let i = 0; i < pet.pendingLootOrbs.length; i++) {
        const d = distanceXZ(pet.pos, pet.pendingLootOrbs[i]);
        if (d < nearestDist) {
          nearestDist = d;
          nearestIdx = i;
        }
      }
      const orb = pet.pendingLootOrbs[nearestIdx];
      pet.aiState = 'FETCHING_LOOT';
      if (nearestDist <= 0.85) {
        pet.pendingLootOrbs.splice(nearestIdx, 1);
        this.gold += orb.goldBonus;
        this.arcaneDust += orb.dustBonus;
        pet.totalLootFetched += 1;
        events.push({
          type: 'PET_LOOT_FETCHED',
          tick: this.tickCount,
          orbId: orb.id,
          x: orb.x,
          z: orb.z,
          goldBonus: orb.goldBonus,
          dustBonus: orb.dustBonus,
          label: orb.label,
        });
      } else {
        const dx = orb.x - pet.pos.x;
        const dz = orb.z - pet.pos.z;
        const step = Math.min(nearestDist, specs.moveSpeedPerTick);
        pet.pos.x += (dx / nearestDist) * step;
        pet.pos.z += (dz / nearestDist) * step;
        pet.facing = Math.atan2(dz, dx);
      }
      return;
    }

    // Priority 2: Combat assist (CC-disciplined: pet never breaks Polymorph/Sap/Trap while active mobs remain!)
    if (livingEnemies.length > 0 && (livingPlayers.length > 1 || pet.level > 1)) {
      const nonCC = livingEnemies.filter((e) => !hasBreakableCC(e));
      const pool = nonCC.length > 0 ? nonCC : livingEnemies;
      const target =
        pool.find((e) => e.id === this.manualControl.hardTargetId) ?? pool[0];
      const dist = distanceXZ(pet.pos, target.pos);
      if (dist > 2.2) {
        const dx = target.pos.x - pet.pos.x;
        const dz = target.pos.z - pet.pos.z;
        const step = Math.min(dist - 1.8, specs.moveSpeedPerTick);
        pet.pos.x += (dx / dist) * step;
        pet.pos.z += (dz / dist) * step;
        pet.facing = Math.atan2(dz, dx);
        pet.aiState = 'ATTACKING';
      } else {
        pet.aiState = 'ATTACKING';
        pet.facing = Math.atan2(target.pos.z - pet.pos.z, target.pos.x - pet.pos.x);
        if (pet.beastSoulCooldownTicks === 0 && this.manualControl.controlMode !== 'FULL_MANUAL') {
          this.triggerPetBeastSoul(events);
        } else if (pet.attackTimerTicks === 0) {
          pet.attackTimerTicks = specs.attackIntervalTicks;
          const isCrit = this.rng.chance(0.12 + pet.stage * 0.04);
          const dmg = Math.max(
            1,
            Math.round(specs.attackDamage * this.rng.range(0.9, 1.1) * (isCrit ? 1.5 : 1.0)),
          );
          this.applyDamage(
            mc,
            target,
            dmg,
            'pet_basic_bite',
            `${specs.stageNameEn} Bite`,
            'PHYSICAL',
            isCrit,
            0.5,
            0,
            false,
            events,
          );
        }
      }
      return;
    }

    // Priority 3: Heel snugly beside Main Character
    pet.aiState = 'IDLE';
    const heelX = mc.pos.x - 0.9;
    const heelZ = mc.pos.z + 1.15;
    const distMc = distanceXZ(pet.pos, { x: heelX, z: heelZ });
    if (distMc > 0.35) {
      const step = Math.min(distMc, specs.moveSpeedPerTick);
      pet.pos.x += ((heelX - pet.pos.x) / distMc) * step;
      pet.pos.z += ((heelZ - pet.pos.z) / distMc) * step;
      pet.facing = Math.atan2(heelZ - pet.pos.z, heelX - pet.pos.x);
    }
  }

  private regenCampRestTick(): void {
    const total = Math.max(80, this.hardcore.campRestTotalTicks);
    const stepRatio = 1.08 / total; // Smooth full recovery over 8-12s camp session
    for (const hero of this.party) {
      if (hero.hp <= 0) continue;
      hero.hp = Math.min(hero.maxHp, Math.ceil(hero.hp + hero.maxHp * stepRatio));
      if (hero.resourceType === 'MANA') {
        hero.resource = Math.min(hero.maxResource, hero.resource + hero.maxResource * stepRatio);
      } else if (hero.resourceType === 'RAGE') {
        hero.resource = Math.max(0, hero.resource - 1.5);
      } else if (hero.resourceType === 'ENERGY' || hero.resourceType === 'FOCUS') {
        hero.resource = Math.min(100, hero.resource + 2.5);
      }
      if (hero.gcdRemainingTicks > 0) hero.gcdRemainingTicks -= 1;
      for (const key of Object.keys(hero.cooldowns)) {
        if (hero.cooldowns[key] > 0) hero.cooldowns[key] -= 1;
      }
    }
  }

  private regenOutOfCombatTick(): void {
    for (const hero of this.party) {
      if (hero.hp <= 0) continue;
      hero.hp = Math.min(hero.maxHp, Math.round(hero.hp + hero.maxHp * 0.08));
      if (hero.resourceType === 'MANA') {
        hero.resource = Math.min(hero.maxResource, hero.resource + hero.maxResource * 0.08);
      } else if (hero.resourceType === 'RAGE') {
        hero.resource = Math.max(0, hero.resource - 1.5);
      } else if (hero.resourceType === 'ENERGY' || hero.resourceType === 'FOCUS') {
        hero.resource = Math.min(100, hero.resource + 2.5);
      }
      if (hero.gcdRemainingTicks > 0) hero.gcdRemainingTicks -= 1;
      for (const key of Object.keys(hero.cooldowns)) {
        if (hero.cooldowns[key] > 0) hero.cooldowns[key] -= 1;
      }
    }
  }

  private tickUnitStatus(unit: UnitState, events: SimEvent[]): void {
    if (unit.gcdRemainingTicks > 0) unit.gcdRemainingTicks -= 1;
    if (unit.autoAttackTimerTicks > 0) unit.autoAttackTimerTicks -= 1;
    if ((unit.tauntRemainingTicks ?? 0) > 0) {
      unit.tauntRemainingTicks = (unit.tauntRemainingTicks ?? 1) - 1;
      if (unit.tauntRemainingTicks === 0) unit.tauntedByUnitId = null;
    }

    for (const k in unit.cooldowns) {
      if (unit.cooldowns[k] > 0) unit.cooldowns[k] -= 1;
    }

    unit.ticksSinceManaSpend += 1;
    if (unit.resourceType === 'ENERGY') {
      unit.resource = Math.min(unit.maxResource, unit.resource + 2);
    } else if (unit.resourceType === 'FOCUS') {
      unit.resource = Math.min(unit.maxResource, unit.resource + 1.8);
    } else if (unit.resourceType === 'MANA' && unit.resource < unit.maxResource) {
      let fsrRate = this.cachedManaRegenFSR.get(unit.id);
      if (fsrRate === undefined) {
        const { derived } = computeUnitStats(
          unit,
          unit.isPlayer ? this.activeWorldBuffs : undefined,
          unit.isPlayer ? this.getGuildBonuses() : undefined,
          unit.isPlayer ? this.getRaidBuffs() : undefined,
          unit.isPlayer ? this.getUnitEngravingMods(unit) : undefined,
          unit.isPlayer ? this.getRunewordAuras() : undefined,
        );
        fsrRate = derived.manaRegenPerTickFSR;
        this.cachedManaRegenFSR.set(unit.id, fsrRate);
      }
      const rate = unit.ticksSinceManaSpend >= FSR_TICKS ? fsrRate : fsrRate * 0.22;
      const rwAuras = unit.isPlayer ? this.getRunewordAuras() : null;
      const meditationBonus =
        rwAuras && rwAuras.meditationManaPctPerSec > 0
          ? unit.maxResource * (rwAuras.meditationManaPctPerSec / 100 / 10)
          : 0;
      unit.resource = Math.min(unit.maxResource, unit.resource + rate + meditationBonus);
    }

    let statsDirty = false;
    for (let i = unit.buffs.length - 1; i >= 0; i--) {
      const b = unit.buffs[i];
      b.remainingTicks -= 1;
      if (b.hotPerTick && b.remainingTicks % 10 === 0 && unit.hp > 0) {
        const healAmt = Math.round(b.hotPerTick);
        const before = unit.hp;
        unit.hp = Math.min(unit.maxHp, unit.hp + healAmt);
        const eff = unit.hp - before;
        this.recordHealMeter(b.sourceId, eff);
        this.applyHealThreat(b.sourceId, eff);
        events.push({
          type: 'HEAL',
          tick: this.tickCount,
          sourceId: b.sourceId,
          targetId: unit.id,
          skillId: b.id,
          skillName: b.name,
          amount: healAmt,
          effectiveAmount: eff,
          isCrit: false,
        });
      }
      if (b.dotPerTick && b.remainingTicks % 10 === 0 && unit.hp > 0) {
        const sourceUnit = this.party.find((p) => p.id === b.sourceId) ?? this.party[0];
        if (sourceUnit) {
          this.applyDamage(
            sourceUnit,
            unit,
            Math.max(1, Math.round(b.dotPerTick)),
            b.id,
            b.name,
            b.dotSchool ?? 'SHADOW',
            false,
            0.8,
            0,
            false,
            events,
          );
        }
      }
      if (b.remainingTicks <= 0) {
        if (b.statModifiers) statsDirty = true;
        unit.buffs.splice(i, 1);
        this.cachedDerivedStats.delete(unit.id);
      }
    }
    if (statsDirty) {
      this.syncUnitDerivedStats(unit, false);
    }
  }

  private tickMovement(livingPlayers: UnitState[], livingEnemies: UnitState[]): void {
    const primaryEnemy =
      livingEnemies.find((e) => e.id === this.manualControl.hardTargetId) ??
      livingEnemies.find((e) => e.isBoss) ??
      livingEnemies[0];

    const banner = this.manualControl.rallyBanner;

    for (let i = 0; i < livingPlayers.length; i++) {
      const hero = livingPlayers[i];

      // Main Character manual WASD or Click-to-Move overrides auto-positioning immediately — NEVER fights the player!
      if (hero.isMainCharacter) {
        const { dx, dz } = this.manualControl.moveInput;
        if (Math.hypot(dx, dz) > 0.01) {
          hero.castState = null; // Moving cancels stationary cast just like classic WoW (instant skills & melee keep swinging!)
          hero.pos.x = Math.max(-16.5, Math.min(16.5, hero.pos.x + dx * hero.moveSpeed * 1.45));
          hero.pos.z = Math.max(-16.5, Math.min(16.5, hero.pos.z + dz * hero.moveSpeed * 1.45));
          hero.facing = Math.atan2(dx, dz);
          this.mcHoldPos = { x: hero.pos.x, z: hero.pos.z };
          this.mcHoldGraceTicks = 45;
          continue;
        }
        if (this.manualControl.moveTargetPos) {
          const distToClick = distanceXZ(hero.pos, this.manualControl.moveTargetPos);
          if (distToClick <= 0.25) {
            this.mcHoldPos = { x: hero.pos.x, z: hero.pos.z };
            this.mcHoldGraceTicks = 45;
            this.manualControl.moveTargetPos = null;
          } else {
            hero.castState = null;
            this.moveToward(
              hero,
              this.manualControl.moveTargetPos.x,
              this.manualControl.moveTargetPos.z,
              hero.moveSpeed * 1.45,
            );
            hero.facing = Math.atan2(
              this.manualControl.moveTargetPos.x - hero.pos.x,
              this.manualControl.moveTargetPos.z - hero.pos.z,
            );
            continue;
          }
        }
        // Hold-Ground: once the player manually walks or clicks to a spot, MC stays planted there instead of running back into fire!
        if (this.mcHoldPos) {
          if (primaryEnemy) {
            hero.facing = Math.atan2(primaryEnemy.pos.x - hero.pos.x, primaryEnemy.pos.z - hero.pos.z);
          }
          continue;
        }
      }

      // Active Rally Banner pulls all companions (and idle MC without manual hold) to the safe banner point!
      if (banner && (!hero.isMainCharacter || this.manualControl.controlMode === 'FULL_IDLE')) {
        const offsetAngle = i * 1.25;
        const bx = banner.x + Math.cos(offsetAngle) * 1.1;
        const bz = banner.z + Math.sin(offsetAngle) * 1.1;
        this.moveToward(hero, bx, bz, hero.moveSpeed * 1.35);
        if (primaryEnemy) {
          hero.facing = Math.atan2(primaryEnemy.pos.x - hero.pos.x, primaryEnemy.pos.z - hero.pos.z);
        }
        continue;
      }

      if (hero.castState) continue;

      // Full Manual MC holds current position unless directed by player
      if (hero.isMainCharacter && this.manualControl.controlMode === 'FULL_MANUAL') {
        if (primaryEnemy) {
          hero.facing = Math.atan2(primaryEnemy.pos.x - hero.pos.x, primaryEnemy.pos.z - hero.pos.z);
        }
        continue;
      }

      const mainTank = livingPlayers.find((p) => p.role === 'TANK') ?? null;

      if (hero.role === 'TANK' && primaryEnemy) {
        const target = livingEnemies.find((e) => e.id === hero.currentTargetId) ?? primaryEnemy;
        const zOffset = i === 0 ? 0.5 : -0.7;
        // Hold disciplined frontline while incoming wave marches across the road into player territory!
        let engageX = target.pos.x > 8.2 ? Math.min(2.6, target.pos.x - 1.9) : target.pos.x - 1.9;
        let engageZ = target.pos.z + zOffset;
        // Never walk the Tank straight back into an active ground hazard right after dodging out!
        if (this.tactical.hazards.length > 0) {
          const activeH = this.tactical.hazards[0];
          const hx = engageX - activeH.x;
          const hz = engageZ - activeH.z;
          const safeR = activeH.radius + 0.85;
          if (hx * hx + hz * hz < safeR * safeR) {
            const awayX = hero.pos.x - activeH.x;
            const awayZ = hero.pos.z - activeH.z;
            const awayLen = Math.max(0.01, Math.hypot(awayX, awayZ));
            engageX = Math.max(-9.2, Math.min(9.2, activeH.x + (awayX / awayLen) * safeR));
            engageZ = Math.max(-7.2, Math.min(7.2, activeH.z + (awayZ / awayLen) * safeR));
          }
        }
        this.moveToward(hero, engageX, engageZ, hero.moveSpeed);
        hero.facing = Math.atan2(target.pos.x - hero.pos.x, target.pos.z - hero.pos.z);
        // Authentic Main Tank Opening Intercept: lock threat on fresh enemies stepping into melee zone so healer/rogue don't get sniped
        for (let ei = 0; ei < livingEnemies.length; ei++) {
          const e = livingEnemies[ei];
          if ((e.threatTable[hero.id] ?? 0) < 35) {
            const edx = hero.pos.x - e.pos.x;
            const edz = hero.pos.z - e.pos.z;
            if (edx * edx + edz * edz <= 19.36) {
              e.threatTable[hero.id] = 65;
              if (e.currentTargetId !== hero.id) {
                e.currentTargetId = hero.id;
              }
            }
          }
        }
      } else if (hero.classId === 'SHADOWBLADE' && primaryEnemy) {
        const target = livingEnemies.find((e) => e.id === hero.currentTargetId) ?? primaryEnemy;
        const tankLocked =
          !mainTank ||
          (target.threatTable[mainTank.id] ?? 0) >= 25 ||
          distanceXZ(mainTank.pos, target.pos) <= 3.6;
        if (!tankLocked && mainTank) {
          // Wait behind Main Tank until Tank secures aggro — zero level-1 rogue face-pull suicide!
          this.moveToward(hero, mainTank.pos.x - 1.4, mainTank.pos.z - 1.2, hero.moveSpeed);
        } else {
          // Slip cleanly strictly BEHIND enemy's facing vector for authentic backstab flanking!
          const backX = target.pos.x - Math.sin(target.facing) * 1.45;
          const backZ = target.pos.z - Math.cos(target.facing) * 1.45;
          this.moveToward(hero, backX, backZ, hero.moveSpeed * 1.08);
        }
        hero.facing = Math.atan2(target.pos.x - hero.pos.x, target.pos.z - hero.pos.z);
      } else if (primaryEnemy) {
        const sp = getSpawnForHero(hero, i);
        this.moveToward(hero, sp.x, sp.z, hero.moveSpeed * 0.75);
        hero.facing = Math.atan2(primaryEnemy.pos.x - hero.pos.x, primaryEnemy.pos.z - hero.pos.z);
      }
    }

    for (let i = 0; i < livingEnemies.length; i++) {
      const enemy = livingEnemies[i];
      if (enemy.castState || isUnitIncapacitated(enemy) || isUnitRooted(enemy)) continue;
      const target = livingPlayers.find((p) => p.id === enemy.currentTargetId) ?? livingPlayers[0];
      if (!target) continue;
      const dist = distanceXZ(enemy.pos, target.pos);
      const stopDist = Math.max(1.8, enemy.attackRange - 0.5);
      if (dist > stopDist) {
        const angleOffset = (i - (livingEnemies.length - 1) / 2) * 0.45;
        const desiredX = target.pos.x + Math.cos(angleOffset) * (stopDist * 0.9);
        const desiredZ = target.pos.z + Math.sin(angleOffset) * (stopDist * 0.9);
        // Brisk march-in cadence while approaching from across the clearing into combat range
        const approachMult = enemy.pos.x > 7.5 ? 1.55 : 1.0;
        this.moveToward(enemy, desiredX, desiredZ, enemy.moveSpeed * approachMult);
      }
      enemy.facing = Math.atan2(target.pos.x - enemy.pos.x, target.pos.z - enemy.pos.z);
    }
  }

  private moveToward(unit: UnitState, tx: number, tz: number, speed: number): void {
    const dx = tx - unit.pos.x;
    const dz = tz - unit.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= 0.08) return;
    const step = Math.min(dist, speed);
    unit.pos.x = Math.max(-16.5, Math.min(16.5, unit.pos.x + (dx / dist) * step));
    unit.pos.z = Math.max(-16.5, Math.min(16.5, unit.pos.z + (dz / dist) * step));
  }

  private tryConsumeManualQueuedSkill(
    mc: UnitState,
    allies: UnitState[],
    enemies: UnitState[],
    events: SimEvent[],
  ): boolean {
    const queued = this.manualControl.queuedSkill;
    if (!queued) return false;
    let skill: SkillDef;
    try {
      skill = getSkill(queued.skillId, this.customSkillLookup);
    } catch {
      this.manualControl.queuedSkill = null;
      return false;
    }

    if (!skill.offGcd && mc.gcdRemainingTicks > 0) return false;
    if (mc.castState !== null && !(skill.offGcd && skill.kind === 'INTERRUPT')) return false;
    if ((mc.cooldowns[skill.id] ?? 0) > 0) return false;
    if (skill.resourceCost > 0 && mc.resource < skill.resourceCost) return false;

    const selector =
      skill.targetType === 'SELF'
        ? 'SELF'
        : skill.targetType === 'ALLY' || skill.targetType === 'AOE_ALLY'
        ? 'LOWEST_HP_ALLY'
        : skill.kind === 'INTERRUPT'
        ? 'CASTING_ENEMY'
        : 'CURRENT_TARGET';

    let target = resolveSkillTarget(mc, selector, allies, enemies, this.manualControl.hardTargetId);
    if (!target && skill.kind === 'INTERRUPT') {
      target = resolveSkillTarget(mc, 'CURRENT_TARGET', allies, enemies, this.manualControl.hardTargetId);
    }
    if (!target) return false;

    if (skill.range > 0 && target.id !== mc.id) {
      const dist = distanceXZ(mc.pos, target.pos);
      if (dist > skill.range + 1.4) return false;
    }

    // Consume queued manual skill!
    this.manualControl.queuedSkill = null;
    if (mc.castState && skill.offGcd && skill.kind === 'INTERRUPT') {
      mc.castState = null;
    }
    if (!skill.offGcd) {
      mc.gcdRemainingTicks = STANDARD_GCD_TICKS;
    }
    if (skill.castTicks > 0) {
      mc.castState = {
        skillId: skill.id,
        skillName: skill.name,
        targetId: target.id,
        remainingTicks: skill.castTicks,
        totalTicks: skill.castTicks,
        interruptible: skill.interruptible ?? true,
        isAoE: skill.targetType === 'AOE_ENEMY',
        aoeRadius: skill.targetType === 'AOE_ENEMY' ? 5.5 : undefined,
      };
    } else {
      this.executeSkill(mc, skill, target, allies, enemies, events);
    }
    return true;
  }

  private tickUnitActions(
    actor: UnitState,
    allies: UnitState[],
    enemies: UnitState[],
    events: SimEvent[],
  ): void {
    // Incapacitated units (Polymorph / Sap / Freezing Trap / Stun) cannot cast or attack!
    if (isUnitIncapacitated(actor)) {
      actor.castState = null;
      return;
    }

    // 0. Main Character 400ms Manual Spell Queue overrides immediately (even mid-idle!)
    if (actor.isMainCharacter && this.manualControl.queuedSkill) {
      if (this.tryConsumeManualQueuedSkill(actor, allies, enemies, events)) {
        return;
      }
    }

    // 1. Check active cast bar completion & Classic Healer Stop-Cast Anti-Overheal discipline
    if (actor.castState) {
      if (actor.isPlayer && !(actor.isMainCharacter && this.manualControl.controlMode === 'FULL_MANUAL')) {
        const activeSkill = getSkill(actor.castState.skillId, this.customSkillLookup);
        if (shouldCancelOverhealCast(actor, allies, activeSkill)) {
          const cancelledName = actor.castState.skillName;
          actor.castState = null;
          events.push({
            type: 'CAST_CANCELLED',
            tick: this.tickCount,
            unitId: actor.id,
            skillName: cancelledName,
            reason: 'OVERHEAL_SAVE',
          });
          this.pushLog('HEAL', `${actor.name} stop-cast ${cancelledName} (target topped — Mana conserved!).`);
          return;
        }

        const urgent = evaluateGambits(actor, allies, enemies, {
          customSkills: this.customSkillLookup,
          hardTargetId: this.manualControl.hardTargetId,
          autoCastFilter: actor.isMainCharacter ? this.manualControl.autoCastSlots : undefined,
        });
        if (urgent && urgent.skill.offGcd) {
          if (urgent.skill.kind === 'INTERRUPT') {
            actor.castState = null;
            this.executeSkill(actor, urgent.skill, urgent.target, allies, enemies, events);
            return;
          }
          if (urgent.skill.kind === 'THREAT_DROP') {
            this.executeSkill(actor, urgent.skill, urgent.target, allies, enemies, events);
          }
        }
      }

      if (!actor.castState) return;
      actor.castState.remainingTicks -= 1;
      if (actor.castState.remainingTicks <= 0) {
        const finished = actor.castState;
        actor.castState = null;
        const skill = getSkill(finished.skillId, this.customSkillLookup);
        const pool =
          skill.targetType === 'ALLY' || skill.targetType === 'AOE_ALLY' || skill.targetType === 'SELF'
            ? allies
            : enemies;
        const target = pool.find((u) => u.id === finished.targetId && u.hp > 0) ?? pool.find((u) => u.hp > 0);
        if (target) {
          this.executeSkill(actor, skill, target, allies, enemies, events);
        }
      }
      return;
    }

    // 2. Evaluate Gambits (skipped for MC only in FULL_MANUAL mode)
    const allowAutoCast = !actor.isMainCharacter || this.manualControl.controlMode !== 'FULL_MANUAL';
    if (allowAutoCast) {
      const decision = evaluateGambits(actor, allies, enemies, {
        customSkills: this.customSkillLookup,
        hardTargetId: actor.isPlayer ? this.manualControl.hardTargetId : null,
        autoCastFilter:
          actor.isMainCharacter && this.manualControl.controlMode === 'SEMI_AUTO'
            ? this.manualControl.autoCastSlots
            : undefined,
      });
      if (decision) {
        const { skill, target } = decision;
        if (!skill.offGcd) {
          actor.gcdRemainingTicks = STANDARD_GCD_TICKS;
        }
        if (skill.castTicks > 0) {
          actor.castState = {
            skillId: skill.id,
            skillName: skill.name,
            targetId: target.id,
            remainingTicks: skill.castTicks,
            totalTicks: skill.castTicks,
            interruptible: skill.interruptible ?? true,
            isAoE: skill.targetType === 'AOE_ENEMY',
            aoeRadius: skill.targetType === 'AOE_ENEMY' ? 5.5 : undefined,
            aoeCenter: skill.targetType === 'AOE_ENEMY' ? { x: target.pos.x, z: target.pos.z } : undefined,
          };
          if (actor.isBoss && skill.isBossWipeCheck) {
            events.push({
              type: 'BOSS_CAST_WARNING',
              tick: this.tickCount,
              bossId: actor.id,
              bossName: actor.name,
              skillName: skill.name,
              interruptible: skill.interruptible ?? true,
            });
            this.pushLog('ALERT', `${actor.name} begins casting ${skill.name}! (Interruptible)`);
          }
        } else {
          this.executeSkill(actor, skill, target, allies, enemies, events);
        }
      }
    }

    // 3. Auto-attack swing timer (CC-disciplined for Players so white hits never break Polymorph/Sap/Trap!)
    if (!actor.castState && actor.autoAttackTimerTicks <= 0) {
      const livingEnemies = enemies.filter((e) => e.hp > 0);
      const target = actor.isPlayer
        ? selectCCDisciplinedPrimaryTarget(actor, livingEnemies, this.manualControl.hardTargetId)
        : livingEnemies.find((e) => e.id === actor.currentTargetId) ??
          livingEnemies.find((e) => e.isBoss) ??
          livingEnemies[0];

      if (target && distanceXZ(actor.pos, target.pos) <= actor.attackRange + 0.7) {
        actor.currentTargetId = target.id;
        let swingInterval = actor.autoAttackIntervalTicks;
        if (actor.isPlayer) {
          let hasteMult = 1;
          if (this.tactical.heroismTicks > 0) hasteMult += 0.45;
          if (this.tactical.activeShrine?.kind === 'SHRINE_FRENZY') hasteMult += 0.28;
          swingInterval = Math.max(4, Math.round(swingInterval / hasteMult));
        }
        actor.autoAttackTimerTicks = swingInterval;
        this.executeAutoAttack(actor, target, events);
      }
    }
  }

  private executeAutoAttack(actor: UnitState, target: UnitState, events: SimEvent[]): void {
    const rwAuras = this.getRunewordAuras();
    const atkEng = actor.isPlayer ? this.getUnitEngravingMods(actor) : undefined;
    const defEng = target.isPlayer ? this.getUnitEngravingMods(target) : undefined;
    const atkDerived = this.getDerivedStats(actor);
    const defDerived = this.getDerivedStats(target);

    const isWand = actor.isPlayer && (actor.classId === 'CLERIC' || actor.classId === 'ARCANIST');
    const isBow = actor.isPlayer && actor.classId === 'WILDSTALKER';
    const school = isWand ? (actor.classId === 'CLERIC' ? 'HOLY' : 'FROST') : 'PHYSICAL';
    const swingSpec = actor.isPlayer
      ? resolveUnitWeaponSwing(actor.classId, actor.equipment.MainHand, actor.equipment.OffHand)
      : null;
    const lvlMod = evaluateLevelDeltaCombat(actor.level, target.level, actor.isPlayer);

    // Classic Level-Delta Miss / Spell Resist Suppression (+3 Lv -> -18% Melee Hit, -15% Spell Hit)
    if (actor.isPlayer) {
      const missChance = school === 'PHYSICAL' ? lvlMod.meleeMissPenalty : lvlMod.spellMissPenalty;
      if (missChance > 0 && this.rng.chance(missChance)) {
        events.push({
          type: 'DAMAGE',
          tick: this.tickCount,
          sourceId: actor.id,
          targetId: target.id,
          skillId: 'auto_attack',
          skillName: isWand ? 'Wand Bolt' : isBow ? 'Auto Shot' : 'Auto Attack',
          amount: 0,
          isCrit: false,
          isMiss: true,
          school,
        });
        return;
      }
    }

    // Classic Attack Table: Miss -> Dodge -> Parry -> Glancing / Crushing -> Block -> Hit/Crit
    if (school === 'PHYSICAL') {
      if (this.rng.chance(defDerived.dodgeChance)) {
        events.push({
          type: 'DAMAGE',
          tick: this.tickCount,
          sourceId: actor.id,
          targetId: target.id,
          skillId: 'auto_attack',
          skillName: isBow ? 'Auto Shot' : 'Auto Attack',
          amount: 0,
          isCrit: false,
          isDodge: true,
          school: 'PHYSICAL',
        });
        if (target.isPlayer && defEng && defEng.riposteAoeApCoeff > 0) {
          this.triggerRiposteCleave(target, defDerived.attackPower, defEng.riposteAoeApCoeff, events);
        }
        return;
      }
      if (!isBow && defDerived.parryChance > 0 && this.rng.chance(defDerived.parryChance)) {
        events.push({
          type: 'DAMAGE',
          tick: this.tickCount,
          sourceId: actor.id,
          targetId: target.id,
          skillId: 'auto_attack',
          skillName: 'Auto Attack',
          amount: 0,
          isCrit: false,
          isParry: true,
          school: 'PHYSICAL',
        });
        if (target.isPlayer && defEng && defEng.riposteAoeApCoeff > 0) {
          this.triggerRiposteCleave(target, defDerived.attackPower, defEng.riposteAoeApCoeff, events);
        }
        return;
      }
    }

    let raw = isWand
      ? actor.weaponDamage * 0.85 + atkDerived.spellPower * 0.25
      : actor.weaponDamage + atkDerived.attackPower * 0.22;
    if (swingSpec) {
      raw *= swingSpec.perSwingDamageMult;
    }
    const waveMod = getWaveBlessingModifiers(this.wavePacing);
    raw *= atkDerived.damageMult * this.rng.range(0.92, 1.08);
    if (actor.isPlayer) {
      raw *= waveMod.damageMult;
    } else if (target.isPlayer) {
      raw *= waveMod.damageTakenMult;
    }

    // Classic Glancing Blow (Player melee white hits vs higher-level mobs)
    let isGlancing = false;
    let isCrushingBlow = false;
    let isCrit = false;

    if (
      actor.isPlayer &&
      school === 'PHYSICAL' &&
      !isBow &&
      lvlMod.glancingBlowChance > 0 &&
      this.rng.chance(lvlMod.glancingBlowChance)
    ) {
      isGlancing = true;
      raw *= 1 - lvlMod.glancingDamagePenalty;
      this.hardcore.glancingBlowsDealt += 1;
    } else if (
      !actor.isPlayer &&
      target.isPlayer &&
      school === 'PHYSICAL' &&
      lvlMod.enemyCrushingBlowChance > 0 &&
      this.rng.chance(lvlMod.enemyCrushingBlowChance)
    ) {
      // Classic Crushing Blow (+3 Lv mob -> 15% chance for 1.5x devastating physical smash)
      isCrushingBlow = true;
      raw *= lvlMod.crushingBlowMultiplier;
      this.hardcore.crushingBlowsTaken += 1;
    } else {
      const critChance = isWand ? atkDerived.spellCritChance : atkDerived.meleeCritChance;
      isCrit = this.rng.chance(critChance);
      if (isCrit) raw *= 1.65;
    }

    let isBlock = false;
    if (school === 'PHYSICAL') {
      const effectiveArmor =
        actor.isPlayer && !target.isPlayer && rwAuras.convictionEnemyArmorReduction > 0
          ? defDerived.armor * (1 - rwAuras.convictionEnemyArmorReduction)
          : defDerived.armor;
      const dr = calculateArmorDR(effectiveArmor, actor.level);
      raw *= 1 - dr;
      // Crushing Blows cannot be blocked
      if (!isCrushingBlow && defDerived.blockChance > 0 && this.rng.chance(defDerived.blockChance)) {
        raw *= 0.65;
        isBlock = true;
      }
      if (target.isPlayer && defEng && defEng.physicalDrPct > 0) {
        raw *= 1 - defEng.physicalDrPct / 100;
      }
    } else if (actor.isPlayer && !target.isPlayer && rwAuras.convictionEnemyDmgAmp > 0) {
      raw *= 1 + rwAuras.convictionEnemyDmgAmp;
    }

    if (target.isPlayer && rwAuras.oakSageDamageTakenReduction > 0) {
      raw *= 1 - rwAuras.oakSageDamageTakenReduction;
    }

    for (const b of target.buffs) {
      if (b.damageTakenMult) raw *= b.damageTakenMult;
    }

    // Subtle Classic Equipment Durability wear during active melee/ranged combat
    if (actor.isPlayer) {
      applyEquipmentDurabilityWear(actor, 0.12, 'WEAPON_SWING');
    }
    if (target.isPlayer) {
      applyEquipmentDurabilityWear(target, 0.16, 'ARMOR_HIT');
    }

    const finalDmg = Math.max(1, Math.round(raw));
    this.applyDamage(
      actor,
      target,
      finalDmg,
      'auto_attack',
      isWand ? 'Wand Bolt' : isBow ? 'Auto Shot' : 'Auto Attack',
      school,
      isCrit,
      1.0,
      0,
      false,
      events,
      isBlock,
      isGlancing,
      isCrushingBlow,
    );

    if (isBlock && target.isPlayer && defEng && defEng.holyBlockSplashApCoeff > 0) {
      this.triggerAegisHolySplash(target, defDerived.attackPower, defEng.holyBlockSplashApCoeff, events);
    }

    if (actor.isPlayer && !target.isPlayer) {
      this.triggerOffensiveRelicProcs(actor, target, finalDmg, school, isCrit, atkDerived, atkEng, rwAuras, events);
    }

    if (actor.resourceType === 'RAGE') {
      const rage = Math.round((7 + (isCrit ? 4 : 0)) * atkDerived.rageGainMult);
      actor.resource = Math.min(actor.maxResource, actor.resource + rage);
    }
  }

  private executeSkill(
    actor: UnitState,
    skill: SkillDef,
    target: UnitState,
    allies: UnitState[],
    enemies: UnitState[],
    events: SimEvent[],
  ): void {
    const isEmpoweredProc = Boolean(
      actor.isMainCharacter && consumeEmpoweredProc(this.playability, skill.id),
    );
    if (isEmpoweredProc) {
      events.push({
        type: 'EMPOWERED_PROC_CAST',
        tick: this.tickCount,
        actorId: actor.id,
        skillId: skill.id,
        skillName: skill.name,
        x: actor.pos.x,
        z: actor.pos.z,
      });
    } else if (skill.resourceCost > 0) {
      if (actor.resource < skill.resourceCost) return;
      actor.resource = Math.max(0, actor.resource - skill.resourceCost);
      if (actor.resourceType === 'MANA') {
        actor.ticksSinceManaSpend = 0;
      }
    }

    if (skill.cooldownTicks > 0) {
      actor.cooldowns[skill.id] = isEmpoweredProc
        ? Math.floor(skill.cooldownTicks * 0.5)
        : skill.cooldownTicks;
    }

    const rwAuras = this.getRunewordAuras();
    const atkEng = actor.isPlayer ? this.getUnitEngravingMods(actor) : undefined;
    const atkDerived = this.getDerivedStats(actor);

    if (skill.rageGain && actor.resourceType === 'RAGE') {
      actor.resource = Math.min(
        actor.maxResource,
        actor.resource + Math.round(skill.rageGain * atkDerived.rageGainMult),
      );
    }
    if (skill.focusGain && actor.resourceType === 'FOCUS') {
      actor.resource = Math.min(actor.maxResource, actor.resource + skill.focusGain);
    }

    // Handle TAUNT (Classic Threat Equalization + Diminishing Returns)
    if (skill.kind === 'TAUNT') {
      const res = resolveTauntApplication(
        actor,
        target,
        allies.filter((a) => a.hp > 0),
        this.tickCount,
      );
      if (res.immune) {
        this.pushLog('COMBAT', `${target.name} is immune to ${actor.name}'s Taunt (Diminishing Returns)!`);
        return;
      }
      events.push({ type: 'TAUNT', tick: this.tickCount, sourceId: actor.id, targetId: target.id });
      const drSuffix = res.drLevel > 1 ? ` (DR ${res.drLevel}: ${(res.durationTicks / 10).toFixed(1)}s)` : '';
      this.pushLog('COMBAT', `${actor.name} taunts ${target.name}${drSuffix}!`);
      return;
    }

    // Handle CROWD CONTROL (Polymorph / Sap / Freezing Trap with Classic DR & Boss Immunity)
    if (skill.kind === 'CC') {
      const ccKind = skill.ccKind ?? 'INCAPACITATE';
      const baseDur = skill.ccDurationTicks ?? 60;
      const ccRes = resolveCrowdControlApplication(target, ccKind, baseDur, this.tickCount);
      if (!ccRes.applied) {
        const why = ccRes.immuneReason === 'BOSS_IMMUNE' ? 'Boss Immune' : 'Diminishing Returns Immune';
        this.pushLog('COMBAT', `${target.name} resisted ${actor.name}'s ${skill.name} (${why})!`);
        return;
      }
      target.castState = null;
      this.applyBuffToUnit(target, {
        id: `cc_${skill.id}`,
        name: skill.name,
        stacks: 1,
        remainingTicks: ccRes.durationTicks,
        totalTicks: ccRes.durationTicks,
        sourceId: actor.id,
        isDebuff: true,
        ccKind,
        breakOnDamage: skill.ccBreakOnDamage ?? true,
      });
      events.push({
        type: 'CC_APPLIED',
        tick: this.tickCount,
        sourceId: actor.id,
        targetId: target.id,
        skillId: skill.id,
        skillName: skill.name,
        ccKind,
        durationTicks: ccRes.durationTicks,
        drLevel: ccRes.drLevel,
      });
      this.pushLog(
        'ALERT',
        `${actor.name} incapacitated ${target.name} with ${skill.name} (${(ccRes.durationTicks / 10).toFixed(1)}s)!`,
      );
      return;
    }

    // Handle THREAT_DROP (Classic Priest Fade temporary suppression, Rogue Feint, Hunter Feign Death)
    if (skill.kind === 'THREAT_DROP') {
      const dropPct = skill.threatDropPct ?? 0.35;
      const isTemporary = Boolean(skill.fadeDurationTicks && skill.fadeDurationTicks > 0);
      if (isTemporary && skill.fadeDurationTicks) {
        this.applyBuffToUnit(actor, {
          id: skill.id,
          name: skill.name,
          stacks: 1,
          remainingTicks: skill.fadeDurationTicks,
          totalTicks: skill.fadeDurationTicks,
          sourceId: actor.id,
          threatSuppressionPct: dropPct,
          threatSuppressionFlat: skill.fadeFlatSuppression ?? 200,
        });
      } else {
        applyPermanentThreatDrop(
          actor,
          target.isPlayer ? null : target,
          enemies,
          dropPct,
          Boolean(skill.threatDropAllEnemies),
        );
      }
      // Immediately re-evaluate enemy aggro so enemies snap back to the Tank cleanly!
      const livingPlayersNow = allies.filter((a) => a.hp > 0);
      for (const e of enemies) {
        if (e.hp > 0 && !isUnitIncapacitated(e)) {
          e.currentTargetId = resolveStickyAggroTarget(e, livingPlayersNow);
        }
      }
      events.push({
        type: 'THREAT_DROP',
        tick: this.tickCount,
        sourceId: actor.id,
        skillName: skill.name,
        reductionPct: Math.round(dropPct * 100),
        temporary: isTemporary,
      });
      this.pushLog(
        'COMBAT',
        isTemporary
          ? `${actor.name} casts ${skill.name} — threat suppressed for ${(skill.fadeDurationTicks! / 10).toFixed(1)}s!`
          : `${actor.name} uses ${skill.name} (-${Math.round(dropPct * 100)}% Threat)!`,
      );
      return;
    }

    // Handle INTERRUPT
    if (skill.kind === 'INTERRUPT') {
      if (target.castState && target.castState.interruptible) {
        const interrupted = target.castState;
        target.castState = null;
        const interruptedDef = getSkill(interrupted.skillId, this.customSkillLookup);
        target.cooldowns[interrupted.skillId] = Math.max(80, interruptedDef.cooldownTicks);
        events.push({
          type: 'INTERRUPT',
          tick: this.tickCount,
          sourceId: actor.id,
          targetId: target.id,
          interruptedSkillId: interrupted.skillId,
          interruptedSkillName: interrupted.skillName,
        });
        if (actor.isPlayer && !target.isPlayer) {
          this.applyBossStaggerHit(target, 80, events, true);
          if (this.party.length >= 2) {
            triggerPerfectCounterWindow(this.playability, 24);
            this.handleBountyProgress('PERFECT_COUNTER', 1, events);
          }
        }
        this.pushLog('ALERT', `${actor.name} interrupted ${target.name}’s ${interrupted.skillName} with ${skill.name}!`);
      }
      if (skill.basePower > 0) {
        const dmg = Math.max(1, Math.round(skill.basePower + (skill.apScale ?? 0) * atkDerived.attackPower));
        this.applyDamage(actor, target, dmg, skill.id, skill.name, skill.school, false, 1.2, 20, false, events);
      }
      return;
    }

    // Handle SUMMON
    if (skill.kind === 'SUMMON' && skill.summonArchetypeId) {
      const count = skill.summonCount ?? 2;
      const existingAdds = this.enemies.filter((e) => e.hp > 0 && e.archetypeId === skill.summonArchetypeId).length;
      if (existingAdds < 4) {
        for (let i = 0; i < count; i++) {
          const add = this.spawnEnemyFromArchetype(skill.summonArchetypeId, actor.level, i, count);
          add.pos.x = actor.pos.x - 1.5 + this.rng.range(-1.2, 1.2);
          add.pos.z = actor.pos.z + (i - 1) * 2.2;
          const healer = this.party.find((p) => p.hp > 0 && p.role === 'HEALER');
          if (healer) {
            add.threatTable[healer.id] = 40;
            add.currentTargetId = healer.id;
          }
          this.enemies.push(add);
        }
        this.pushLog('ALERT', `${actor.name} summoned ${count} ${ENEMY_ARCHETYPES[skill.summonArchetypeId]?.name ?? 'Adds'}!`);
      }
      return;
    }

    // Handle BUFF
    if (skill.kind === 'BUFF' && skill.buffApplied) {
      const bDef = skill.buffApplied;
      const hotAmt = bDef.hotPower
        ? Math.round((bDef.hotPower + (skill.spScale ?? 0) * atkDerived.spellPower) * atkDerived.healMult)
        : undefined;
      this.applyBuffToUnit(target, {
        id: bDef.id,
        name: bDef.name,
        stacks: 1,
        remainingTicks: bDef.durationTicks,
        totalTicks: bDef.durationTicks,
        sourceId: actor.id,
        hotPerTick: hotAmt,
        statModifiers: bDef.statModifiers,
        damageTakenMult: bDef.damageTakenMult,
        dodgeBonus: bDef.dodgeBonus,
        threatMult: bDef.threatMult,
      });
      return;
    }

    // Handle HEAL / AOE_ALLY
    if (skill.kind === 'HEAL') {
      const targets = skill.targetType === 'AOE_ALLY' ? allies.filter((a) => a.hp > 0) : [target];
      for (const ally of targets) {
        const waveHealMod = actor.isPlayer ? getWaveBlessingModifiers(this.wavePacing).healMult : 1;
        let raw = (skill.basePower + (skill.spScale ?? 0) * atkDerived.spellPower) * atkDerived.healMult * waveHealMod;
        raw *= this.rng.range(0.95, 1.05);
        const waveCritMod = actor.isPlayer ? getWaveBlessingModifiers(this.wavePacing).critBonusPct / 100 : 0;
        const isCrit = this.rng.chance(atkDerived.spellCritChance + (skill.bonusCritPct ?? 0) / 100 + waveCritMod);
        if (isCrit) raw *= 1.5;
        const healAmt = Math.max(1, Math.round(raw));
        const before = ally.hp;
        ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
        const effective = ally.hp - before;

        this.recordHealMeter(actor.id, effective);
        this.applyHealThreat(actor.id, effective);

        if (skill.buffApplied && !skill.buffApplied.isDebuff) {
          this.applyBuffToUnit(ally, {
            id: skill.buffApplied.id,
            name: skill.buffApplied.name,
            stacks: 1,
            remainingTicks: skill.buffApplied.durationTicks,
            totalTicks: skill.buffApplied.durationTicks,
            sourceId: actor.id,
            damageTakenMult: skill.buffApplied.damageTakenMult,
          });
        }

        events.push({
          type: 'HEAL',
          tick: this.tickCount,
          sourceId: actor.id,
          targetId: ally.id,
          skillId: skill.id,
          skillName: skill.name,
          amount: healAmt,
          effectiveAmount: effective,
          isCrit,
        });

        // Beacon of Dawn: transfer 65% of direct heal to Main Tank
        if (actor.isPlayer && atkEng && atkEng.beaconTransferRatio > 0) {
          const tank = allies.find((a) => a.hp > 0 && a.role === 'TANK' && a.id !== ally.id);
          if (tank) {
            const beaconAmt = Math.max(1, Math.round(healAmt * atkEng.beaconTransferRatio));
            const tBefore = tank.hp;
            tank.hp = Math.min(tank.maxHp, tank.hp + beaconAmt);
            const tEff = tank.hp - tBefore;
            if (tEff > 0) {
              this.recordHealMeter(actor.id, tEff);
              events.push({
                type: 'HEAL',
                tick: this.tickCount,
                sourceId: actor.id,
                targetId: tank.id,
                skillId: 'beacon_of_dawn',
                skillName: 'Beacon of Dawn',
                amount: beaconAmt,
                effectiveAmount: tEff,
                isCrit: false,
              });
            }
          }
        }
      }
      this.checkItemProcs(actor, skill.id, target, allies, enemies, events);
      return;
    }

    // Handle DAMAGE / AOE_ENEMY (Classic CC Discipline: player AoE skips breakable-CC'd mobs while active mobs exist)
    const rawTargets = skill.targetType === 'AOE_ENEMY' ? enemies.filter((e) => e.hp > 0) : [target];
    const nonCCTargets =
      actor.isPlayer && skill.targetType === 'AOE_ENEMY'
        ? rawTargets.filter((e) => !hasBreakableCC(e))
        : rawTargets;
    const targets = nonCCTargets.length > 0 ? nonCCTargets : rawTargets;
    let totalDamageDealt = 0;

    for (const victim of targets) {
      if (victim.hp <= 0) continue;
      const defDerived = this.getDerivedStats(victim);

      let raw =
        skill.basePower +
        (skill.apScale ?? 0) * atkDerived.attackPower +
        (skill.spScale ?? 0) * atkDerived.spellPower;
      const waveDmgMod = getWaveBlessingModifiers(this.wavePacing);
      raw *= atkDerived.damageMult * this.rng.range(0.94, 1.06);
      if (actor.isPlayer) {
        raw *= waveDmgMod.damageMult;
        if (isEmpoweredProc) {
          raw *= 1.65;
        }
      } else if (victim.isPlayer) {
        raw *= waveDmgMod.damageTakenMult;
      }

      // Forged Execute Rune Bonus (<35% HP)
      if (skill.executeBonusPct && victim.hp / Math.max(1, victim.maxHp) < 0.35) {
        raw *= 1 + skill.executeBonusPct / 100;
      }

      // === CROSS-CLASS COMBO SYNERGIES ===
      let triggeredShatter = false;
      if (actor.isPlayer && !victim.isPlayer) {
        // 1. Glacial Shatter (2.5x): Frozen + Fireball / Pyroblast / Aimed Shot / Forged Fire|Physical
        const frozenIdx = victim.buffs.findIndex((b) => b.id === 'frozen_chill');
        if (
          frozenIdx >= 0 &&
          (skill.id === 'fireball' ||
            skill.id === 'pyroblast' ||
            skill.id === 'aimed_shot' ||
            (skill.isForged && (skill.school === 'FIRE' || skill.school === 'PHYSICAL')))
        ) {
          victim.buffs.splice(frozenIdx, 1);
          raw *= 2.5;
          triggeredShatter = true;
          events.push({
            type: 'COMBO_TRIGGERED',
            tick: this.tickCount,
            comboId: 'combo_shatter',
            label: 'SHATTER 2.5x!',
            targetId: victim.id,
          });
          this.pushLog('COMBAT', `COMBO! ${actor.name}'s ${skill.name} SHATTERED Frozen ${victim.name} for 2.5x!`);
        }

        // 2. Sundered Rupture: Sundered Armor + Eviscerate -> Deep Bleeding Rupture DoT
        const hasSunder = victim.buffs.some((b) => b.id === 'sundered_armor');
        if (hasSunder && skill.id === 'eviscerate') {
          this.applyBuffToUnit(victim, {
            id: 'bleeding_rupture',
            name: 'Bleeding Rupture',
            stacks: 1,
            remainingTicks: 60,
            totalTicks: 60,
            sourceId: actor.id,
            isDebuff: true,
            dotPerTick: Math.round(18 + atkDerived.attackPower * 0.25),
            dotSchool: 'PHYSICAL',
          });
          events.push({
            type: 'COMBO_TRIGGERED',
            tick: this.tickCount,
            comboId: 'combo_rupture',
            label: '撕裂重创！',
            targetId: victim.id,
          });
          this.pushLog('COMBAT', `连携爆发！${actor.name} 对破甲目标触发了【撕裂重创】！`);
        }

        // 3. Sanctified Conduit: Holy Fire + Dawnbringer Judgement -> 4% Party Mana Restore
        const hasHolyFire = victim.buffs.some((b) => b.id === 'holy_fire');
        if (hasHolyFire && skill.id === 'holy_judgement') {
          this.restorePartyManaPct(4);
          events.push({
            type: 'COMBO_TRIGGERED',
            tick: this.tickCount,
            comboId: 'combo_sanctified_mana',
            label: '+4% 全队法力!',
            targetId: victim.id,
          });
          this.pushLog('HEAL', `圣光连携！${actor.name} 的审判引爆神圣之火，回复全队 4% 法力！`);
        }
      }

      const isPhysical = skill.school === 'PHYSICAL';
      const lvlMod = evaluateLevelDeltaCombat(actor.level, victim.level, actor.isPlayer);

      // Classic Level-Delta Skill Miss / Spell Resist (+3 Lv -> -18% Melee / -15% Spell Hit)
      if (actor.isPlayer && !skill.isBossWipeCheck) {
        const missChance = isPhysical ? lvlMod.meleeMissPenalty : lvlMod.spellMissPenalty;
        if (missChance > 0 && this.rng.chance(missChance)) {
          events.push({
            type: 'DAMAGE',
            tick: this.tickCount,
            sourceId: actor.id,
            targetId: victim.id,
            skillId: skill.id,
            skillName: skill.name,
            amount: 0,
            isCrit: false,
            isMiss: true,
            school: skill.school,
            isAoE: skill.targetType === 'AOE_ENEMY',
          });
          continue;
        }
      }

      let isCrushingBlow = false;
      if (
        !actor.isPlayer &&
        victim.isPlayer &&
        isPhysical &&
        !skill.isBossWipeCheck &&
        lvlMod.enemyCrushingBlowChance > 0 &&
        this.rng.chance(lvlMod.enemyCrushingBlowChance)
      ) {
        isCrushingBlow = true;
        raw *= lvlMod.crushingBlowMultiplier;
        this.hardcore.crushingBlowsTaken += 1;
      }

      const critChance =
        (isPhysical ? atkDerived.meleeCritChance : atkDerived.spellCritChance) +
        (skill.bonusCritPct ?? 0) / 100;
      const isCrit =
        triggeredShatter || (!skill.isBossWipeCheck && !isCrushingBlow && this.rng.chance(critChance));
      if (isCrit && !triggeredShatter) raw *= 1.75;

      const defEng = victim.isPlayer ? this.getUnitEngravingMods(victim) : undefined;
      if (isPhysical && !skill.isBossWipeCheck) {
        const effectiveArmor =
          actor.isPlayer && !victim.isPlayer && rwAuras.convictionEnemyArmorReduction > 0
            ? defDerived.armor * (1 - rwAuras.convictionEnemyArmorReduction)
            : defDerived.armor;
        const dr = calculateArmorDR(effectiveArmor, actor.level);
        raw *= 1 - dr;
        if (victim.isPlayer && defEng && defEng.physicalDrPct > 0) {
          raw *= 1 - defEng.physicalDrPct / 100;
        }
      } else if (!isPhysical && actor.isPlayer && !victim.isPlayer && rwAuras.convictionEnemyDmgAmp > 0) {
        raw *= 1 + rwAuras.convictionEnemyDmgAmp;
      }

      if (!skill.isBossWipeCheck) {
        if (victim.isPlayer && rwAuras.oakSageDamageTakenReduction > 0) {
          raw *= 1 - rwAuras.oakSageDamageTakenReduction;
        }
        for (const b of victim.buffs) {
          if (b.damageTakenMult) raw *= b.damageTakenMult;
        }
      }

      if (actor.isPlayer) {
        applyEquipmentDurabilityWear(actor, 0.1, 'WEAPON_SWING');
      }
      if (victim.isPlayer) {
        applyEquipmentDurabilityWear(victim, 0.15, 'ARMOR_HIT');
      }

      const finalDmg = Math.max(1, Math.round(raw));
      totalDamageDealt += finalDmg;

      this.applyDamage(
        actor,
        victim,
        finalDmg,
        skill.id,
        skill.name,
        skill.school,
        isCrit,
        skill.threatMult ?? 1.0,
        skill.flatBonusThreat ?? 0,
        skill.targetType === 'AOE_ENEMY',
        events,
        false,
        false,
        isCrushingBlow,
      );

      if (actor.isPlayer && !victim.isPlayer) {
        this.triggerOffensiveRelicProcs(
          actor,
          victim,
          finalDmg,
          skill.school,
          isCrit,
          atkDerived,
          atkEng,
          rwAuras,
          events,
        );
      }

      // Apply skill debuff / DoT if target survived
      if (victim.hp > 0 && skill.buffApplied && skill.buffApplied.isDebuff) {
        this.applyBuffToUnit(victim, {
          id: skill.buffApplied.id,
          name: skill.buffApplied.name,
          stacks: 1,
          remainingTicks: skill.buffApplied.durationTicks,
          totalTicks: skill.buffApplied.durationTicks,
          sourceId: actor.id,
          isDebuff: true,
          dotPerTick: skill.buffApplied.dotPower,
          dotSchool: skill.school,
          damageTakenMult: skill.buffApplied.damageTakenMult,
        });
      }

      if (skill.isBossWipeCheck && victim.isPlayer && victim.hp <= 0) {
        const dungeon = DUNGEONS[this.dungeonId];
        const enc = dungeon?.encounters[this.dungeonEncounterIndex];
        this.lastWipeReason =
          enc?.hintOnWipe ?? `Wipe: ${actor.name} completed ${skill.name} uninterrupted.`;
      }
    }

    // Forged Lifesteal / Party Mana Restore / Self Ward
    if (totalDamageDealt > 0 && actor.hp > 0) {
      if (skill.lifestealPct) {
        const healAmt = Math.max(1, Math.round(totalDamageDealt * (skill.lifestealPct / 100)));
        const before = actor.hp;
        actor.hp = Math.min(actor.maxHp, actor.hp + healAmt);
        const eff = actor.hp - before;
        if (eff > 0) {
          this.recordHealMeter(actor.id, eff);
          events.push({
            type: 'HEAL',
            tick: this.tickCount,
            sourceId: actor.id,
            targetId: actor.id,
            skillId: skill.id,
            skillName: skill.name,
            amount: healAmt,
            effectiveAmount: eff,
            isCrit: false,
          });
        }
      }
      if (skill.partyManaRestorePct) {
        this.restorePartyManaPct(skill.partyManaRestorePct);
      }
      if (skill.buffApplied && !skill.buffApplied.isDebuff) {
        this.applyBuffToUnit(actor, {
          id: skill.buffApplied.id,
          name: skill.buffApplied.name,
          stacks: 1,
          remainingTicks: skill.buffApplied.durationTicks,
          totalTicks: skill.buffApplied.durationTicks,
          sourceId: actor.id,
          damageTakenMult: skill.buffApplied.damageTakenMult,
        });
      }
    }

    this.checkItemProcs(actor, skill.id, target, allies, enemies, events);
  }

  private restorePartyManaPct(pct: number): void {
    for (const h of this.party) {
      if (h.hp > 0 && h.resourceType === 'MANA') {
        h.resource = Math.min(h.maxResource, h.resource + h.maxResource * (pct / 100));
      }
    }
  }

  private checkItemProcs(
    actor: UnitState,
    skillId: string,
    target: UnitState,
    allies: UnitState[],
    enemies: UnitState[],
    events: SimEvent[],
  ): void {
    if (!actor.isPlayer) return;
    for (const item of Object.values(actor.equipment)) {
      const proc = item?.proc;
      if (!proc || !proc.triggerSkillId || proc.triggerSkillId !== skillId) continue;
      if (!this.rng.chance(proc.chance)) continue;

      if (proc.bonusSkillId && target.hp > 0) {
        const bonusSkill = getSkill(proc.bonusSkillId, this.customSkillLookup);
        events.push({
          type: 'PROC',
          tick: this.tickCount,
          unitId: actor.id,
          itemName: item.name,
          effectText: `Free ${bonusSkill.name}!`,
        });
        this.pushLog('COMBAT', `${item.name} proc: ${actor.name} hurls an instant ${bonusSkill.name}!`);
        this.executeSkill(actor, bonusSkill, target, allies, enemies, events);
      } else if (proc.bonusEnergy && actor.resourceType === 'ENERGY') {
        actor.resource = Math.min(actor.maxResource, actor.resource + proc.bonusEnergy);
        events.push({
          type: 'PROC',
          tick: this.tickCount,
          unitId: actor.id,
          itemName: item.name,
          effectText: `+${proc.bonusEnergy} Energy`,
        });
      } else if (proc.bonusBuffId && target.hp > 0) {
        const bSkill = getSkill(proc.bonusBuffId, this.customSkillLookup);
        if (bSkill.buffApplied) {
          const derived = this.getDerivedStats(actor);
          this.applyBuffToUnit(target, {
            id: bSkill.buffApplied.id,
            name: bSkill.buffApplied.name,
            stacks: 1,
            remainingTicks: bSkill.buffApplied.durationTicks,
            totalTicks: bSkill.buffApplied.durationTicks,
            sourceId: actor.id,
            hotPerTick: bSkill.buffApplied.hotPower
              ? Math.round((bSkill.buffApplied.hotPower + (bSkill.spScale ?? 0) * derived.spellPower) * derived.healMult)
              : undefined,
          });
          events.push({
            type: 'PROC',
            tick: this.tickCount,
            unitId: actor.id,
            itemName: item.name,
            effectText: `Free ${bSkill.name}`,
          });
        }
      }
    }
  }

  private applyBuffToUnit(unit: UnitState, buff: UnitState['buffs'][number]): void {
    const existingIdx = unit.buffs.findIndex((b) => b.id === buff.id);
    if (existingIdx >= 0) {
      unit.buffs[existingIdx] = buff;
    } else {
      unit.buffs.push(buff);
    }
    this.cachedDerivedStats.delete(unit.id);
    if (buff.statModifiers) {
      this.syncUnitDerivedStats(unit, false);
    }
  }

  private applyDamage(
    actor: UnitState,
    victim: UnitState,
    amount: number,
    skillId: string,
    skillName: string,
    school: SkillDef['school'],
    isCrit: boolean,
    skillThreatMult: number,
    flatBonusThreat: number,
    isAoE: boolean,
    events: SimEvent[],
    isBlock: boolean = false,
    isGlancing: boolean = false,
    isCrushingBlow: boolean = false,
  ): void {
    let adjustedAmount = amount;
    let triggeredCounterStrike = false;
    if (actor.isPlayer && !victim.isPlayer) {
      let dmgMult = 1 + Math.min(0.25, Math.max(0, this.tactical.comboCount - 10) * 0.01);
      if (this.tactical.heroismTicks > 0) dmgMult *= 1.35;
      if (this.tactical.activeShrine?.kind === 'SHRINE_FRENZY') dmgMult *= 1.25;
      if (this.party.length >= 2 && this.tickCount > 0) {
        const stanceMod = WARBAND_STANCES[this.playability.stance];
        const feverMod = getFeverModifiers(this.playability);
        dmgMult *= stanceMod.damageMult * (1 + feverMod.hasteBonus * 0.45);
        // Boss / Elite Stagger Break Vulnerability (+50% damage taken while broken!)
        if ((victim.staggeredTicks ?? 0) > 0) {
          dmgMult *= 1.5;
        }
        // Perfect Dodge Counter-Window ("极限闪反": 2.5x guaranteed crit!)
        if (!isAoE && !skillId.startsWith('synergy_') && consumePerfectCounterStrike(this.playability)) {
          dmgMult *= 2.5;
          isCrit = true;
          triggeredCounterStrike = true;
        }
      }
      // Classic Warcraft Flanking / Backstab Positional Bonus (+15% when striking behind target!)
      if (school === 'PHYSICAL' && !isAoE) {
        const toAtkX = actor.pos.x - victim.pos.x;
        const toAtkZ = actor.pos.z - victim.pos.z;
        const toAtkLen = Math.hypot(toAtkX, toAtkZ);
        if (toAtkLen > 0.1) {
          const faceX = Math.sin(victim.facing);
          const faceZ = Math.cos(victim.facing);
          const dot = (faceX * toAtkX + faceZ * toAtkZ) / toAtkLen;
          if (dot < -0.25) {
            dmgMult *= 1.15;
          }
        }
      }
      adjustedAmount = Math.max(1, Math.round(adjustedAmount * dmgMult));

      // Build Warband Combo & Overdrive gauge
      this.tactical.comboCount = Math.min(99, this.tactical.comboCount + (isCrit ? 2 : 1));
      this.tactical.comboTimerTicks = 50; // 5.0s combo decay window
      if (this.tactical.heroismTicks <= 0) {
        this.tactical.overdrivePct = Math.min(
          100,
          Number((this.tactical.overdrivePct + (isCrit ? 3.5 : 1.4)).toFixed(2)),
        );
      }

      if (triggeredCounterStrike) {
        events.push({
          type: 'PERFECT_COUNTER_STRIKE',
          tick: this.tickCount,
          actorId: actor.id,
          targetId: victim.id,
          x: victim.pos.x,
          z: victim.pos.z,
          damage: adjustedAmount,
        });
        this.tactical.dashCooldownTicks = Math.floor(this.tactical.dashCooldownTicks * 0.6);
        this.applyBossStaggerHit(victim, 65, events, true);
      } else if (
        this.party.length >= 2 &&
        this.tickCount > 0 &&
        skillId !== 'auto_attack' &&
        !skillId.startsWith('reaction_') &&
        !skillId.startsWith('synergy_')
      ) {
        this.applyBossStaggerHit(victim, isCrit ? 9 : 6, events, false);
      }

      // Chance for MC Crits in 5-man combat to prime an Empowered Instant Proc
      if (
        actor.isMainCharacter &&
        isCrit &&
        this.party.length >= 2 &&
        this.tickCount > 0 &&
        this.playability.empoweredProcTicks <= 0 &&
        this.tacticalRng.next() < 0.22
      ) {
        this.triggerMcSignatureProc();
      }

      // Elemental Chain Reactions & Arcane Echo 2pc Synergy (5-man squad combat only, non-recursive)
      if (this.party.length >= 2 && !skillId.startsWith('reaction_') && !skillId.startsWith('synergy_')) {
        const reaction = evaluateElementalReaction(this.elementalPrimers, victim.id, school, this.tickCount);
        if (reaction) {
          this.playability.reactionsTriggered += 1;
          this.applyBossStaggerHit(victim, 24, events, false);
          this.triggerMcSignatureProc();
          const burstDmg = Math.max(12, Math.round(adjustedAmount * reaction.bonusDamageMult));
          events.push({
            type: 'ELEMENTAL_REACTION',
            tick: this.tickCount,
            reactionId: reaction.reactionId,
            targetId: victim.id,
            x: victim.pos.x,
            z: victim.pos.z,
            school: reaction.school,
            labelZh: reaction.labelZh,
            labelEn: reaction.labelEn,
            damage: burstDmg,
          });
          for (const nearby of this.enemies) {
            if (nearby.hp <= 0 || distanceXZ(nearby.pos, victim.pos) > reaction.aoeRadius) continue;
            // Respect Classic MMORPG CC-discipline: never splash-break Polymorphed/Incapacitated secondary mobs!
            if (nearby.id !== victim.id && nearby.buffs.some((b) => b.ccKind === 'INCAPACITATE')) {
              continue;
            }
            const effBurst = nearby.isBoss ? Math.max(8, Math.round(burstDmg * 0.35)) : burstDmg;
            nearby.hp = Math.max(0, nearby.hp - effBurst);
            events.push({
              type: 'DAMAGE',
              tick: this.tickCount,
              sourceId: actor.id,
              targetId: nearby.id,
              skillId: `reaction_${reaction.reactionId.toLowerCase()}`,
              skillName: reaction.labelEn,
              amount: effBurst,
              isCrit: true,
              isBlock: false,
              school: reaction.school,
              isAoE: true,
            });
          }
          if (reaction.partyHealRatio > 0) {
            const healVal = Math.max(10, Math.round(burstDmg * reaction.partyHealRatio));
            for (const ally of this.party) {
              if (ally.hp > 0 && ally.hp < ally.maxHp) {
                ally.hp = Math.min(ally.maxHp, ally.hp + healVal);
              }
            }
          }
          this.handleBountyProgress('ELEMENTAL_COMBOS', 1, events);
        }

        // Arcane Echo 2pc Synergy: 28% chance on non-auto abilities to echo +55% bonus damage
        if (
          !isAoE &&
          skillId !== 'auto_attack' &&
          this.playability.activeSynergies.includes('ARCANE_ECHO') &&
          this.tacticalRng.next() < 0.28
        ) {
          const echoDmg = Math.max(8, Math.round(adjustedAmount * 0.55));
          victim.hp = Math.max(0, victim.hp - echoDmg);
          events.push({
            type: 'DAMAGE',
            tick: this.tickCount,
            sourceId: actor.id,
            targetId: victim.id,
            skillId: 'synergy_arcane_echo',
            skillName: 'Arcane Echo',
            amount: echoDmg,
            isCrit: false,
            isBlock: false,
            school: 'ARCANE',
            isAoE: false,
          });
        }
      }
    } else if (!actor.isPlayer && victim.isPlayer) {
      // Tactical 5-Man Squad Threat Pressure: scale enemy blows in full party combat
      // (leaves solo 1v1 Lv1 TTK calibration untouched when party.length === 1!)
      let drMult = this.party.length >= 2 ? 2.65 : 1;
      if (
        this.mode === 'FIELD' &&
        this.party.length >= 2 &&
        victim.level <= 3 &&
        (this.zoneId === 'sunspire_woods' || this.zoneId === 'stormwind_citadel')
      ) {
        drMult *= victim.level === 1 ? 0.45 : victim.level === 2 ? 0.62 : 0.78;
      }
      if (this.party.length >= 2) {
        drMult *= WARBAND_STANCES[this.playability.stance].damageTakenMult;
      }
      if (this.tactical.aegisWallTicks > 0) drMult *= 0.52;
      if (this.tactical.activeShrine?.kind === 'SHRINE_AEGIS') drMult *= 0.65;
      // Overhaul 3: Mounted Horse Barding Armor DR + Classic Daze dismount check
      if (victim.isMainCharacter && this.mountsAndPets.stables.mounted && !this.warRig.deployed) {
        const mSpecs = this.getMountSpecs();
        if (mSpecs.mountedDamageReductionPct > 0) {
          drMult *= 1 - mSpecs.mountedDamageReductionPct / 100;
        }
        if (mSpecs.dazeChanceOnHit > 0 && this.rng.chance(mSpecs.dazeChanceOnHit)) {
          this.mountsAndPets.stables.mounted = false;
          victim.moveSpeed = BASE_UNMOUNTED_RUN_SPEED_PER_TICK;
          events.push({ type: 'MOUNT_DAZED', tick: this.tickCount, unitId: victim.id });
          this.pushLog('ALERT', `${victim.name} was DAZED and dismounted by ${actor.name}!`);
        }
      }
      adjustedAmount = Math.max(1, Math.round(adjustedAmount * drMult));

      // Vanguard 2pc Synergy: reflect 15% thorns damage back to melee attackers
      if (this.party.length >= 2 && this.playability.activeSynergies.includes('VANGUARD') && actor.hp > 0) {
        const thornsDmg = Math.max(4, Math.round(adjustedAmount * 0.15));
        actor.hp = Math.max(0, actor.hp - thornsDmg);
      }

      // Frontline Cleave Splash: enemy swings cleave 34% damage onto 1 nearby ally in 5-man fights
      if (!isAoE && !this.warRig.deployed && this.party.length >= 2) {
        const nearbyAlly = this.party.find(
          (h) => h.id !== victim.id && h.hp > 0 && distanceXZ(h.pos, victim.pos) <= 2.8,
        );
        if (nearbyAlly) {
          const cleaveDmg = Math.max(4, Math.round(adjustedAmount * 0.34));
          nearbyAlly.hp = Math.max(0, nearbyAlly.hp - cleaveDmg);
          events.push({
            type: 'DAMAGE',
            tick: this.tickCount,
            sourceId: actor.id,
            targetId: nearbyAlly.id,
            skillId: 'enemy_cleave',
            skillName: 'Cleave',
            amount: cleaveDmg,
            isCrit: false,
            isBlock: false,
            school,
            isAoE: true,
          });
        }
      }
    }

    amount = adjustedAmount;

    // Overhaul 2: If squad is mounted inside Dwarven Steam War-Rig, route damage to Shield Dome -> Hull!
    if (!actor.isPlayer && victim.isPlayer && this.warRig.deployed) {
      const absorbed = absorbWarRigDamage(this.warRig, amount);
      events.push({
        type: 'DAMAGE',
        tick: this.tickCount,
        sourceId: actor.id,
        targetId: victim.id,
        skillId,
        skillName,
        amount,
        isCrit,
        isBlock: absorbed.shieldAbsorbed > 0 || isBlock,
        isGlancing: isGlancing || undefined,
        isCrushingBlow: isCrushingBlow || undefined,
        school,
        isAoE,
      });

      if (absorbed.destroyed) {
        // Emergency Eject: War-Rig wrecked, crew auto-ejects at 65% HP!
        this.warRig.deployed = false;
        this.warRig.speedUps = 0;
        this.warRig.ramBurstTicks = 0;
        this.warRig.rebuildCooldownTicks = 120; // 12.0s field rebuild
        for (let i = 0; i < this.party.length; i++) {
          const h = this.party[i];
          if (h.hp <= 0) continue;
          h.hp = Math.max(1, Math.min(h.hp, Math.round(h.maxHp * 0.65)));
          const angle = (i / Math.max(1, this.party.length)) * Math.PI * 2;
          h.pos = {
            x: Math.max(-15.5, Math.min(15.5, this.warRig.pos.x + Math.cos(angle) * 1.8)),
            z: Math.max(-15.5, Math.min(15.5, this.warRig.pos.z + Math.sin(angle) * 1.8)),
          };
        }
        events.push({
          type: 'WAR_RIG_DESTROYED',
          tick: this.tickCount,
          x: this.warRig.pos.x,
          z: this.warRig.pos.z,
        });
        this.pushLog('ALERT', 'WAR-RIG HULL BREACHED! Emergency eject — crew escaped at 65% HP!');
      }
      return;
    }

    victim.hp = Math.max(0, victim.hp - amount);

    // Classic Break-on-Damage CC: any direct damage wakes up Polymorph / Sap / Freezing Trap!
    if (amount > 0 && victim.hp > 0 && !victim.isPlayer) {
      const brokenCC = breakCrowdControlOnDamage(victim);
      for (const ccName of brokenCC) {
        events.push({
          type: 'CC_BROKEN',
          tick: this.tickCount,
          targetId: victim.id,
          breakerId: actor.id,
          ccName,
        });
        this.pushLog('ALERT', `${actor.name}'s ${skillName} broke ${ccName} on ${victim.name}!`);
      }
    }

    if (actor.isPlayer) {
      this.recordDamageMeter(actor.id, amount);
      const derived = this.getDerivedStats(actor);
      const threat = calculateDamageThreat(amount, derived.threatMult, skillThreatMult, flatBonusThreat);
      victim.threatTable[actor.id] = (victim.threatTable[actor.id] ?? 0) + threat;
    }

    if (victim.resourceType === 'RAGE' && victim.hp > 0) {
      const vDerived = this.getDerivedStats(victim);
      const rage = Math.min(20, Math.max(2, Math.round((amount / Math.max(1, victim.maxHp)) * 45 * vDerived.rageGainMult)));
      victim.resource = Math.min(victim.maxResource, victim.resource + rage);
    }

    events.push({
      type: 'DAMAGE',
      tick: this.tickCount,
      sourceId: actor.id,
      targetId: victim.id,
      skillId,
      skillName,
      amount,
      isCrit,
      isBlock,
      isGlancing: isGlancing || undefined,
      isCrushingBlow: isCrushingBlow || undefined,
      school,
      isAoE,
    });

    if (victim.hp <= 0) {
      victim.castState = null;
      events.push({
        type: 'UNIT_DIED',
        tick: this.tickCount,
        unitId: victim.id,
        unitName: victim.name,
        isPlayer: victim.isPlayer,
      });

      if (!victim.isPlayer) {
        this.onEnemyKilled(victim, events);
      } else {
        if (this.endgame.mythic.active) {
          this.endgame.mythic.deathsCount += 1;
          this.endgame.mythic.remainingTicks = Math.max(
            0,
            this.endgame.mythic.remainingTicks - MYTHIC_DEATH_PENALTY_TICKS,
          );
          this.pushLog('ALERT', `Mythic+ Death Penalty (-5.0s timer)! ${victim.name} fell.`);
        }
        this.pushLog('ALERT', `${victim.name} was slain by ${actor.name}!`);
      }
    }
  }

  private onEnemyKilled(enemy: UnitState, events: SimEvent[]): void {
    const arch = enemy.archetypeId ? ENEMY_ARCHETYPES[enemy.archetypeId] : undefined;
    const hasFeast = this.activeWorldBuffs.some((b) => b.flaskId === 'inn_feast');
    const feastMult = hasFeast ? 1.3 : 1.0;
    const gb = this.getGuildBonuses();
    const baseRawXp = Math.round(
      (arch?.xpReward ?? 45) * (1 + enemy.level * 0.14) * feastMult * (1 + gb.xpPct / 100),
    );
    const mc = this.getMainCharacter();
    const xpBreakdown = computeClassicKillXp(
      baseRawXp,
      enemy.level,
      mc?.level ?? 1,
      this.hardcore.restedXpPool,
      1.0,
    );
    if (xpBreakdown.restedConsumed > 0) {
      this.hardcore.restedXpPool = Math.max(0, this.hardcore.restedXpPool - xpBreakdown.restedConsumed);
    }
    const fortuneMult = this.tactical.activeShrine?.kind === 'SHRINE_FORTUNE' ? 2.0 : 1.0;
    const waveGoldMult = getWaveBlessingModifiers(this.wavePacing).goldMult;
    const feverRes = recordFeverKill(this.playability);
    const feverGoldMult = 1 + getFeverModifiers(this.playability).goldMultBonus;
    const goldenSynergyMult = this.playability.activeSynergies.includes('GOLDEN_CRUSADE') ? 1.45 : 1.0;
    const wildBonusMult = enemy.isTreasureGoblin ? 8.5 : enemy.isRareElite ? 3.2 : 1.0;
    const goldGain = Math.round(
      (arch?.goldReward ?? 6) *
        (1 + enemy.level * 0.1) *
        feastMult *
        (1 + gb.goldPct / 100) *
        fortuneMult *
        waveGoldMult *
        feverGoldMult *
        goldenSynergyMult *
        wildBonusMult,
    );

    this.totalKills += 1;
    if (this.mode === 'FIELD') {
      this.killsInZone[this.zoneId] = (this.killsInZone[this.zoneId] ?? 0) + 1;
    }
    this.gold += goldGain;
    this.elementalPrimers.delete(enemy.id);

    // Silver-Dragon Rare Elite & Golden Treasure Goblin guarantee Rare/Epic class gear + Arcane Dust burst!
    if (enemy.isRareElite || enemy.isTreasureGoblin) {
      const bonusDust = enemy.isTreasureGoblin ? 14 + enemy.level * 2 : 8 + enemy.level;
      this.arcaneDust += bonusDust;
      const rareDrop = generateLootItem(this.rng, enemy.level + 2, { isBoss: true });
      if (rareDrop.rarity === 'COMMON' || rareDrop.rarity === 'POOR' || rareDrop.rarity === 'UNCOMMON') {
        rareDrop.rarity = enemy.isTreasureGoblin ? 'EPIC' : 'RARE';
      }
      const autoSalvaged = this.inventory.length >= MAX_BAG_SLOTS;
      if (!autoSalvaged) {
        this.inventory.push(rareDrop);
      } else {
        this.gold += rareDrop.goldValue;
        this.arcaneDust += rareDrop.dustValue;
      }
      events.push({
        type: 'LOOT_DROPPED',
        tick: this.tickCount,
        item: rareDrop,
        autoSalvaged,
      });
      this.pushLog(
        'LOOT',
        enemy.isTreasureGoblin
          ? `Golden Treasure Goblin burst: +${goldGain}g, +${bonusDust} Dust & [${rareDrop.name}]!`
          : `Silver-Dragon Rare Elite defeated: +${goldGain}g, +${bonusDust} Dust & [${rareDrop.name}]!`,
      );
    }

    // Golden Crusade 2pc Synergy: +1 Arcane Dust every 5 kills
    if (this.playability.activeSynergies.includes('GOLDEN_CRUSADE')) {
      this.playability.goldenKillsCounter += 1;
      if (this.playability.goldenKillsCounter >= 5) {
        this.playability.goldenKillsCounter = 0;
        this.arcaneDust += 1;
      }
    }

    // Executioner 2pc Synergy: slain enemy detonates for 18% max HP AoE damage to nearby living foes
    if (this.playability.activeSynergies.includes('EXECUTIONER')) {
      const blastDmg = Math.max(15, Math.round(enemy.maxHp * 0.18));
      for (const other of this.enemies) {
        if (
          other.id !== enemy.id &&
          other.hp > 0 &&
          !other.buffs.some((b) => b.ccKind === 'INCAPACITATE') &&
          distanceXZ(other.pos, enemy.pos) <= 3.8
        ) {
          other.hp = Math.max(0, other.hp - blastDmg);
          events.push({
            type: 'DAMAGE',
            tick: this.tickCount,
            sourceId: mc?.id ?? this.party[0]?.id ?? 'party',
            targetId: other.id,
            skillId: 'synergy_executioner_blast',
            skillName: 'Executioner Detonation',
            amount: blastDmg,
            isCrit: true,
            isBlock: false,
            school: 'FIRE',
            isAoE: true,
          });
        }
      }
    }

    // Advance live kill bounties
    this.handleBountyProgress('SLAY_RAPID', 1, events);
    this.handleBountyProgress('STANCE_TACTICIAN', 1, events);
    if (feverRes.tierUp) {
      const fDef = getFeverModifiers(this.playability);
      this.pushLog('COMBAT', `Killstreak Fever -> ${fDef.nameEn} (${this.playability.feverKills}x)!`);
    }

    // Mythic+ On-Death Affixes (Bolstering / Sanguine)
    if (this.endgame.mythic.active) {
      if (this.endgame.mythic.activeAffixes.includes('BOLSTERING')) {
        const bolstered = applyBolsteringOnMobDeath(enemy, this.enemies);
        if (bolstered > 0) {
          this.endgame.mythic.bolsteringStacksApplied += bolstered;
          this.pushLog('ALERT', `Bolstering empowered ${bolstered} nearby enemies (+15% HP & DMG)!`);
        }
      }
      if (this.endgame.mythic.activeAffixes.includes('SANGUINE')) {
        const healed = applySanguineOnMobDeath(enemy, this.enemies);
        if (healed > 0) {
          this.pushLog('ALERT', `Sanguine ichor healed surviving enemies for ${healed} HP!`);
        }
      }
    }

    // Combo & Overdrive kill surge
    this.tactical.comboCount = Math.min(99, this.tactical.comboCount + (enemy.isBoss ? 5 : 2));
    this.tactical.comboTimerTicks = 55;
    if (this.tactical.heroismTicks <= 0) {
      this.tactical.overdrivePct = Math.min(100, Number((this.tactical.overdrivePct + (enemy.isBoss ? 22 : 7)).toFixed(2)));
    }

    const factionId =
      this.mode === 'DUNGEON'
        ? getFactionForDungeon(this.dungeonId)
        : getFactionForZone(this.zoneId);
    const repGain = Math.round((enemy.isBoss ? 35 : 4) * (1 + gb.repPct / 100));
    this.reputation[factionId] = (this.reputation[factionId] ?? 0) + repGain;
    this.grantGuildXp(enemy.isBoss ? 40 : 6, events);

    if (xpBreakdown.totalXp > 0) {
      this.grantPartyXp(xpBreakdown.totalXp, events);
    }

    const dropCount = enemy.isBoss ? 2 : this.rng.chance(0.28) ? 1 : 0;
    for (let i = 0; i < dropCount; i++) {
      const item = generateLootItem(this.rng, enemy.level, { isBoss: enemy.isBoss });
      const autoSalvaged = shouldAutoSalvage(item, this.autoSalvageThreshold) || this.inventory.length >= MAX_BAG_SLOTS;
      if (autoSalvaged) {
        this.gold += Math.round(item.goldValue * (1 + gb.goldPct / 100));
        this.arcaneDust += Math.round(item.dustValue * (1 + gb.dustPct / 100));
      } else {
        this.inventory.push(item);
        this.pushLog('LOOT', `Looted [${item.name}] (${item.rarity}).`);
      }
      events.push({
        type: 'LOOT_DROPPED',
        tick: this.tickCount,
        item,
        autoSalvaged,
      });
    }

    // Overhaul 3: Guardian Pet XP + Stage Evolution + Physical World-Space Loot Orb Spawn
    if (this.mountsAndPets.pet.active) {
      const pet = this.mountsAndPets.pet;
      const petXpGain = Math.round(28 + enemy.level * 6 + (enemy.isBoss ? 85 : 0));
      const evo = grantPetXp(pet, petXpGain);
      if (evo.evolved) {
        const pSpecs = this.getPetSpecs();
        events.push({
          type: 'PET_EVOLVED',
          tick: this.tickCount,
          petId: pet.activePetId,
          newStage: evo.newStage,
          stageName: pSpecs.stageNameEn,
          visualStageId: pSpecs.visualStageId,
        });
        this.pushLog(
          'ALERT',
          `PET EVOLVED! [${pSpecs.stageNameEn}] evolved to Stage ${evo.newStage} (Scale ${pSpecs.visualScale}x)!`,
        );
      }

      if (pet.autoLootEnabled && pet.pendingLootOrbs.length < 10) {
        const pSpecs = this.getPetSpecs();
        const scavengerGold = Math.max(1, Math.round(goldGain * (pSpecs.scavengerGoldBonusPct / 100)));
        const scavengerDust = enemy.isBoss ? 2 : this.rng.chance(0.25) ? 1 : 0;
        pet.pendingLootOrbs.push({
          id: `orb-${this.lootOrbSeq++}`,
          x: enemy.pos.x,
          z: enemy.pos.z,
          goldBonus: scavengerGold,
          dustBonus: scavengerDust,
          label: `+${scavengerGold}g${scavengerDust > 0 ? ` +${scavengerDust}d` : ''}`,
          remainingTicks: 180,
        });
      }
    }

    // Roll Blue-Iron Fuel Cell drops for Dwarven Steam War-Rig
    if (this.rng.chance(enemy.isBoss ? 0.85 : 0.22)) {
      const cells = enemy.isBoss ? 2 : 1;
      this.warRig.blueIronFuelCells += cells;
      events.push({ type: 'FUEL_DROPPED', tick: this.tickCount, cells });
      this.pushLog('LOOT', `Recovered +${cells} Blue-Iron Fuel Cell${cells > 1 ? 's' : ''} for the War-Rig!`);
    }

    // Roll Diablo II Rune Stone drops
    const droppedRune = rollRuneDrop(this.rng, enemy.level, Boolean(enemy.isBoss));
    if (droppedRune) {
      this.titanRelics.runeInventory[droppedRune] =
        (this.titanRelics.runeInventory[droppedRune] ?? 0) + 1;
      const isHigh = ['VEX', 'OHM', 'LO', 'JAH'].includes(droppedRune);
      events.push({
        type: 'RUNE_DROPPED',
        tick: this.tickCount,
        runeId: droppedRune,
        isHighRune: isHigh,
      });
      this.pushLog('LOOT', `Rune Stone Dropped: [${droppedRune} Rune]${isHigh ? ' (HIGH RUNE!)' : ''}!`);
    }

    // Roll Socketed Base drops (up to 14 kept)
    if (this.titanRelics.socketedBases.length < 14) {
      const baseDrop = rollSocketedBaseDrop(this.rng, enemy.level, this.tickCount, this.baseSeq++);
      if (baseDrop) {
        this.titanRelics.socketedBases.push(baseDrop);
        this.pushLog('LOOT', `Socketed Base Found: [${baseDrop.name}]!`);
      }
    }

    // Accumulate Legendary Epic Quest chain drops on boss kills & mining/combat
    const stormProg = this.titanRelics.legendaryQuests.LEG_CHAIN_STORMSEEKER;
    if (stormProg && !stormProg.forged) {
      if (enemy.isBoss && (stormProg.stepProgress.MAT_WINDLORD_BINDING_LEFT ?? 0) < 1 && this.rng.chance(0.22)) {
        stormProg.stepProgress.MAT_WINDLORD_BINDING_LEFT = 1;
        this.pushLog('ALERT', 'LEGENDARY DROP: Left Binding of the Windseeker acquired!');
      } else if (enemy.isBoss && (stormProg.stepProgress.MAT_WINDLORD_BINDING_RIGHT ?? 0) < 1 && this.rng.chance(0.22)) {
        stormProg.stepProgress.MAT_WINDLORD_BINDING_RIGHT = 1;
        this.pushLog('ALERT', 'LEGENDARY DROP: Right Binding of the Windseeker acquired!');
      }
      if ((stormProg.stepProgress.MAT_ELEMENTIUM_BAR ?? 0) < 10 && this.rng.chance(enemy.isBoss ? 0.5 : 0.08)) {
        stormProg.stepProgress.MAT_ELEMENTIUM_BAR = (stormProg.stepProgress.MAT_ELEMENTIUM_BAR ?? 0) + 1;
      }
    }
    const sulfProg = this.titanRelics.legendaryQuests.LEG_CHAIN_SULFURON_CATACLYSM;
    if (sulfProg && !sulfProg.forged) {
      if ((sulfProg.stepProgress.MAT_SULFURON_INGOT ?? 0) < 8 && this.rng.chance(enemy.isBoss ? 0.45 : 0.06)) {
        sulfProg.stepProgress.MAT_SULFURON_INGOT = (sulfProg.stepProgress.MAT_SULFURON_INGOT ?? 0) + 1;
      }
      if ((sulfProg.stepProgress.MAT_BLOOD_OF_MOUNTAIN ?? 0) < 20 && this.rng.chance(enemy.isBoss ? 0.65 : 0.12)) {
        sulfProg.stepProgress.MAT_BLOOD_OF_MOUNTAIN = (sulfProg.stepProgress.MAT_BLOOD_OF_MOUNTAIN ?? 0) + 1;
      }
      if (enemy.isBoss && (sulfProg.stepProgress.MAT_EYE_OF_RAGNAROK ?? 0) < 1 && this.rng.chance(0.18)) {
        sulfProg.stepProgress.MAT_EYE_OF_RAGNAROK = 1;
        this.pushLog('ALERT', 'LEGENDARY DROP: Eye of Ragnarok acquired!');
      }
    }
  }

  private canTriggerProcIcd(key: string, icdTicks: number): boolean {
    const readyAt = this.procIcdMap.get(key) ?? 0;
    if (this.tickCount < readyAt) return false;
    this.procIcdMap.set(key, this.tickCount + icdTicks);
    return true;
  }

  private triggerAegisHolySplash(
    paladin: UnitState,
    attackPower: number,
    coeff: number,
    events: SimEvent[],
  ): void {
    if (!this.canTriggerProcIcd(`aegis:${paladin.id}`, 8)) return;
    const dmg = Math.max(8, Math.round(14 + attackPower * coeff));
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (distanceXZ(paladin.pos, e.pos) <= 6.5) {
        this.applyDamage(paladin, e, dmg, 'aegis_martyr', 'Aegis Shockwave', 'HOLY', false, 1.9, 25, true, events);
      }
    }
    if (paladin.resourceType === 'MANA') {
      paladin.resource = Math.min(paladin.maxResource, paladin.resource + paladin.maxResource * 0.02);
    }
    events.push({
      type: 'PROC',
      tick: this.tickCount,
      unitId: paladin.id,
      itemName: 'Aegis of the Martyr',
      effectText: 'Holy Shockwave!',
    });
  }

  private triggerRiposteCleave(
    rogue: UnitState,
    attackPower: number,
    coeff: number,
    events: SimEvent[],
  ): void {
    if (!this.canTriggerProcIcd(`riposte:${rogue.id}`, 10)) return;
    const dmg = Math.max(10, Math.round(16 + attackPower * coeff));
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (distanceXZ(rogue.pos, e.pos) <= 5.5) {
        this.applyDamage(rogue, e, dmg, 'riposte_cleave', 'Blade Dance Riposte', 'PHYSICAL', false, 2.1, 30, true, events);
      }
    }
    events.push({
      type: 'PROC',
      tick: this.tickCount,
      unitId: rogue.id,
      itemName: 'Just a Flesh Wound',
      effectText: 'Riposte Cleave!',
    });
  }

  private triggerOffensiveRelicProcs(
    actor: UnitState,
    primaryVictim: UnitState,
    damageDealt: number,
    school: SkillDef['school'],
    isCrit: boolean,
    atkDerived: { attackPower: number; spellPower: number },
    atkEng: UnitEngravingModifiers | undefined,
    rwAuras: PartyRunewordAuras,
    events: SimEvent[],
  ): void {
    // 1. Chronostatic Preservation (Mage Healer): convert 85% Arcane/Spell dmg into smart party healing
    if (atkEng && atkEng.arcaneDmgToHealRatio > 0 && school !== 'PHYSICAL') {
      const healPool = Math.max(1, Math.round(damageDealt * atkEng.arcaneDmgToHealRatio));
      const livingAllies = this.party
        .filter((a) => a.hp > 0 && a.hp < a.maxHp)
        .sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp));
      const targetAlly = livingAllies[0] ?? this.party.find((a) => a.hp > 0);
      if (targetAlly) {
        const before = targetAlly.hp;
        targetAlly.hp = Math.min(targetAlly.maxHp, targetAlly.hp + healPool);
        const eff = targetAlly.hp - before;
        if (eff > 0) {
          this.recordHealMeter(actor.id, eff);
          events.push({
            type: 'HEAL',
            tick: this.tickCount,
            sourceId: actor.id,
            targetId: targetAlly.id,
            skillId: 'chronostatic_preservation',
            skillName: 'Chrono Heal',
            amount: healPool,
            effectiveAmount: eff,
            isCrit: false,
          });
        }
      }
    }

    // 2. Vampiric Dominance (Priest): 20% Shadow/Holy dmg -> party heal + 4% party mana
    if (atkEng && atkEng.shadowDmgToPartyHealRatio > 0 && (school === 'SHADOW' || school === 'HOLY')) {
      const perAlly = Math.max(1, Math.round((damageDealt * atkEng.shadowDmgToPartyHealRatio) / Math.max(1, this.party.length)));
      for (const ally of this.party) {
        if (ally.hp <= 0) continue;
        const before = ally.hp;
        ally.hp = Math.min(ally.maxHp, ally.hp + perAlly);
        const eff = ally.hp - before;
        if (eff > 0) this.recordHealMeter(actor.id, eff);
      }
      this.restorePartyManaPct(atkEng.shadowDmgToPartyManaRatio * 100);
    }

    // 3. Exile Life Tap Aura: 18% on hit heals party for 20% of damage dealt
    if (rwAuras.exileLifeTapChance > 0 && this.rng.chance(rwAuras.exileLifeTapChance)) {
      const tapAmt = Math.max(2, Math.round(damageDealt * 0.2));
      for (const ally of this.party) {
        if (ally.hp <= 0) continue;
        const before = ally.hp;
        ally.hp = Math.min(ally.maxHp, ally.hp + tapAmt);
        const eff = ally.hp - before;
        if (eff > 0) this.recordHealMeter(actor.id, eff);
      }
    }

    // 4. Legendary MainHand Procs (Stormseeker Cyclone Chain & Sulfuron Meteor Cataclysm)
    const mh = actor.equipment.MainHand;
    if (mh?.legendaryProcId === 'PROC_STORMSEEKER_CYCLONE') {
      if (this.rng.chance(0.28) && this.canTriggerProcIcd(`stormseeker:${actor.id}`, 16)) {
        const dmg = Math.max(45, Math.round(110 + atkDerived.attackPower * 0.6));
        const targets = this.enemies.filter((e) => e.hp > 0).slice(0, 5);
        for (const e of targets) {
          this.applyDamage(actor, e, dmg, 'stormseeker_cyclone', 'Cyclone Chain', 'NATURE', false, 2.6, 45, true, events);
        }
        events.push({
          type: 'PROC',
          tick: this.tickCount,
          unitId: actor.id,
          itemName: 'Stormseeker',
          effectText: 'CYCLONE CHAIN!',
        });
      }
    } else if (mh?.legendaryProcId === 'PROC_SULFURON_METEOR') {
      if ((isCrit || this.rng.chance(0.22)) && this.canTriggerProcIcd(`sulfuron:${actor.id}`, 35)) {
        const dmg = Math.max(85, Math.round(180 + Math.max(atkDerived.attackPower * 0.85, atkDerived.spellPower * 1.05)));
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          this.applyDamage(actor, e, dmg, 'sulfuron_meteor', 'Meteor Cataclysm', 'FIRE', isCrit, 1.4, 20, true, events);
        }
        for (const ally of this.party) {
          if (ally.hp <= 0) continue;
          const healAmt = Math.max(8, Math.round(ally.maxHp * 0.06));
          const before = ally.hp;
          ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
          const eff = ally.hp - before;
          if (eff > 0) this.recordHealMeter(actor.id, eff);
        }
        events.push({
          type: 'PROC',
          tick: this.tickCount,
          unitId: actor.id,
          itemName: 'Sulfuron',
          effectText: 'METEOR CATACLYSM!',
        });
      }
    }
    void primaryVictim;
  }

  private applyHealThreat(healerId: string, effectiveHeal: number): void {
    // Classic Rule: Heal threat splits only across active, non-incapacitated enemies (never wakes CC'd mobs)
    const activeEnemies = this.enemies.filter((e) => e.hp > 0 && !isUnitIncapacitated(e));
    const perEnemy = calculateHealThreatPerEnemy(effectiveHeal, activeEnemies.length);
    if (perEnemy <= 0) return;
    for (const e of activeEnemies) {
      e.threatTable[healerId] = (e.threatTable[healerId] ?? 0) + perEnemy;
    }
  }

  private recordDamageMeter(unitId: string, amount: number): void {
    const acc = this.meterMap.get(unitId);
    if (!acc) return;
    acc.totalDamage += amount;
    acc.damageWindow.push({ tick: this.tickCount, amount });
  }

  private recordHealMeter(unitId: string, amount: number): void {
    const acc = this.meterMap.get(unitId);
    if (!acc || amount <= 0) return;
    acc.totalHeal += amount;
    acc.healWindow.push({ tick: this.tickCount, amount });
  }

  // =========================================================================
  // GATE 4: SIEGE GATE-BREACH, MYTHIC+ KEYSTONES, 10-MAN RAID DBM & AUCTION HOUSE
  // =========================================================================

  public startSiegeInvasion(invasionId?: string): boolean {
    const def = getSiegeInvasionDef(invasionId, this.zoneId);
    this.mode = 'FIELD';
    this.zoneId = def.zoneId;
    this.endgame.mythic.active = false;
    this.endgame.activeSiege = createActiveSiegeInvasion(def);
    this.resurrectCountdownTicks = 0;
    this.spawnDelayTicks = 0;
    this.revivePartyFull();

    // Spawn Siege Wave 1 defenders in front of the Fortified Siege Gate
    const zone = getZone(def.zoneId);
    this.enemies = zone.enemyPool.slice(0, 3).map((archId, i) => {
      const unit = this.spawnEnemyFromArchetype(archId, def.recommendedLevel, i, 3);
      unit.pos = { x: def.gatePos.x - 1.8 - i * 0.6, z: (i - 1) * 2.2 };
      return unit;
    });
    this.manualControl.hardTargetId = this.enemies[0]?.id ?? null;
    this.dawnLogsTracker.startEncounter(def.name, 'SIEGE', this.tickCount, this.party);
    this.pushLog('ALERT', `SIEGE INVASION STARTED: ${def.name}! Deploy War-Rig [V] to breach ${def.gateName}!`);
    return true;
  }

  public attackSiegeGate(rawDamage: number, fromWarRig: boolean, outEvents?: SimEvent[]): number {
    const siege = this.endgame.activeSiege;
    if (!siege || siege.gateHp <= 0 || siege.completed || siege.failed) return 0;

    const res = applySiegeGateDamage(siege, rawDamage, fromWarRig);
    if (res.appliedDamage <= 0) return 0;

    const evList = outEvents ?? [];
    evList.push({
      type: 'SIEGE_GATE_DAMAGED',
      tick: this.tickCount,
      damage: res.appliedDamage,
      fromWarRig,
      gateHp: siege.gateHp,
      gateMaxHp: siege.gateMaxHp,
      stage: res.newStage,
    });

    if (res.gateDestroyedNow) {
      evList.push({
        type: 'SIEGE_GATE_BREACHED',
        tick: this.tickCount,
        invasionId: siege.invasionId,
        gateName: siege.gateName,
      });
      this.pushLog('ALERT', `SIEGE GATE COLLAPSED! ${siege.gateName} breached — Siege Commander incoming!`);
    }
    return res.appliedDamage;
  }

  public startMythicKeystone(
    dungeonId: string = 'irondeep_mines',
    keystoneLevel?: number,
    weekRotationIndex: number = 0,
  ): boolean {
    const targetId = DUNGEONS[dungeonId] ? dungeonId : 'irondeep_mines';
    const lvl = Math.max(2, Math.min(20, Math.floor(keystoneLevel ?? this.endgame.mythic.keystoneLevel)));
    const affixes = resolveMythicAffixesForLevel(lvl, weekRotationIndex);
    const scale = computeMythicScaling(lvl, affixes, false);

    this.endgame.activeSiege = null;
    this.endgame.mythic.active = true;
    this.endgame.mythic.dungeonId = targetId;
    this.endgame.mythic.keystoneLevel = lvl;
    this.endgame.mythic.activeAffixes = affixes;
    this.endgame.mythic.totalTimeLimitTicks = scale.timeLimitTicks;
    this.endgame.mythic.remainingTicks = scale.timeLimitTicks;
    this.endgame.mythic.deathsCount = 0;
    this.endgame.mythic.volcanicTimerTicks = 60;
    this.endgame.mythic.bolsteringStacksApplied = 0;

    this.mode = 'DUNGEON';
    this.dungeonId = targetId;
    this.resurrectCountdownTicks = 0;
    this.spawnDelayTicks = 0;
    this.lastWipeReason = null;
    this.revivePartyFull();
    this.spawnDungeonEncounter(0);
    this.dawnLogsTracker.startEncounter(
      `${DUNGEONS[targetId].name} +${lvl}`,
      'MYTHIC_PLUS',
      this.tickCount,
      this.party,
      lvl,
    );
    this.pushLog(
      'ALERT',
      `MYTHIC +${lvl} KEYSTONE ACTIVATED (${affixes.join(', ')}) — Timer: ${Math.round(scale.timeLimitTicks / 10)}s!`,
    );
    return true;
  }

  public enterTenManRaid(encounterIndex: number = 0): boolean {
    this.endgame.activeSiege = null;
    this.endgame.mythic.active = false;
    this.mode = 'DUNGEON';
    this.dungeonId = 'molten_sanctum';
    this.resurrectCountdownTicks = 0;
    this.spawnDelayTicks = 0;
    this.lastWipeReason = null;
    this.revivePartyFull();
    const clampedIdx = Math.max(0, Math.min(DUNGEONS.molten_sanctum.encounters.length - 1, encounterIndex));
    this.spawnDungeonEncounter(clampedIdx);
    this.pushLog('ALERT', `10-Man Raid Wing deployed in ${DUNGEONS.molten_sanctum.name}!`);
    return true;
  }

  private tickGate4EndgameSystems(events: SimEvent[]): void {
    // 1. Siege Gate-Breach Progression
    const siege = this.endgame.activeSiege;
    if (siege && !siege.completed && !siege.failed) {
      siege.elapsedTicks += 1;
      const aliveEnemies = this.enemies.filter((e) => e.hp > 0);
      if (aliveEnemies.length === 0) {
        const def = getSiegeInvasionDef(siege.invasionId);
        if (siege.currentWave < siege.wavesTotal) {
          siege.currentWave += 1;
          if (siege.currentWave === siege.wavesTotal) {
            // Final Wave: Siege Commander Boss
            const boss = this.spawnEnemyFromArchetype(def.bossArchetypeId, def.recommendedLevel + 1, 0, 1);
            boss.pos = { x: def.gatePos.x - 1.2, z: 0 };
            this.enemies = [boss];
            this.pushLog('ALERT', `Siege Wave ${siege.currentWave}/${siege.wavesTotal}: ${boss.name} breaches the courtyard!`);
          } else {
            const zone = getZone(def.zoneId);
            this.enemies = zone.enemyPool.slice(0, 3).map((archId, i) => {
              const u = this.spawnEnemyFromArchetype(archId, def.recommendedLevel + 1, i, 3);
              u.pos = { x: def.gatePos.x - 1.5 - i * 0.5, z: (i - 1) * 2.0 };
              return u;
            });
            this.pushLog('SYSTEM', `Siege Wave ${siege.currentWave}/${siege.wavesTotal} reinforcements arriving!`);
          }
        } else if (siege.gateHp <= 0) {
          // Siege Victory!
          siege.completed = true;
          this.endgame.siegesCleared += 1;
          const marks = 25;
          this.endgame.conquestMarks += marks;
          this.gold += def.rewardGold;
          this.arcaneDust += def.rewardDust;
          this.warRig.blueIronFuelCells += def.rewardFuelCells;
          events.push({
            type: 'SIEGE_INVASION_CLEARED',
            tick: this.tickCount,
            invasionId: siege.invasionId,
            conquestMarks: marks,
            goldReward: def.rewardGold,
          });
          this.dawnLogsTracker.finalizeEncounter('KILL');
          this.pushLog(
            'ALERT',
            `SIEGE VICTORY: ${def.name} conquered! +${def.rewardGold}g, +${def.rewardDust} Dust, +${def.rewardFuelCells} Fuel Cells, +${marks} Conquest Marks!`,
          );
        }
      } else if (siege.elapsedTicks >= siege.timeLimitTicks) {
        siege.failed = true;
        this.pushLog('ALERT', `Siege Invasion time expired — ${siege.gateName} held.`);
      }
    }

    // 2. Mythic+ Keystone Timer & Volcanic Affix
    if (this.endgame.mythic.active && this.mode === 'DUNGEON') {
      if (this.endgame.mythic.remainingTicks > 0) {
        this.endgame.mythic.remainingTicks -= 1;
      }
      if (this.endgame.mythic.activeAffixes.includes('VOLCANIC')) {
        this.endgame.mythic.volcanicTimerTicks -= 1;
        if (this.endgame.mythic.volcanicTimerTicks <= 0) {
          this.endgame.mythic.volcanicTimerTicks = 60; // Every 6.0s
          const rangedHeroes = this.party.filter(
            (h) => h.hp > 0 && (h.role === 'HEALER' || h.attackRange >= 6),
          );
          const victim = rangedHeroes[0] ?? this.party.find((h) => h.hp > 0);
          if (victim) {
            this.tactical.hazards.push({
              id: `volc_${this.tickCount}_${this.tacticalSeq++}`,
              kind: 'FIRE_METEOR',
              sourceId: 'mythic_volcanic',
              x: victim.pos.x,
              z: victim.pos.z,
              radius: 2.2,
              remainingTicks: 22,
              totalTicks: 22,
              damage: Math.round(victim.maxHp * 0.24),
              school: 'FIRE',
            });
          }
        }
      }
    }

    // 3. 10-Man Raid Multi-Phase & DBM Countdown Script
    const activeBoss = this.enemies.find((e) => e.isBoss && e.hp > 0);
    if (activeBoss && this.endgame.raid.bossName === activeBoss.name) {
      const raidOutcome = tickRaidEncounter(this.endgame.raid, activeBoss, this.tickCount, this.tacticalRng);

      if (raidOutcome.phaseChangedTo) {
        events.push({
          type: 'RAID_PHASE_TRANSITION',
          tick: this.tickCount,
          bossName: activeBoss.name,
          phase: raidOutcome.phaseChangedTo,
        });
        this.pushLog('ALERT', `${activeBoss.name} transitioned to Phase ${raidOutcome.phaseChangedTo}!`);
      }

      if (raidOutcome.enragedNow) {
        activeBoss.weaponDamage = Math.round(activeBoss.weaponDamage * 2.5);
      }

      for (const alert of raidOutcome.triggeredAlerts) {
        events.push({
          type: 'DBM_RAID_ALERT',
          tick: this.tickCount,
          label: alert.label,
          labelZh: alert.labelZh,
          mechanic: alert.mechanic,
          severity: alert.severity,
        });
      }

      if (raidOutcome.spawnHazard) {
        const targetHero = this.party.find((p) => p.hp > 0 && p.role !== 'TANK') ?? this.party.find((p) => p.hp > 0);
        if (targetHero) {
          this.tactical.hazards.push({
            id: `dbm_haz_${this.tickCount}_${this.tacticalSeq++}`,
            kind: raidOutcome.spawnHazard.kind,
            sourceId: activeBoss.id,
            x: targetHero.pos.x,
            z: targetHero.pos.z,
            radius: raidOutcome.spawnHazard.radius,
            remainingTicks: 28,
            totalTicks: 28,
            damage: raidOutcome.spawnHazard.damage,
            school: raidOutcome.spawnHazard.school,
          });
        }
      }

      // 10-Man Raid Auxiliary Wing contribution
      if (raidOutcome.auxiliaryRaidDamage > 0 && activeBoss.hp > 0) {
        const auxDmg = Math.min(activeBoss.hp - 1, raidOutcome.auxiliaryRaidDamage);
        if (auxDmg > 0) {
          activeBoss.hp -= auxDmg;
        }
      }
      if (raidOutcome.auxiliaryRaidHeal > 0) {
        const wounded = this.party
          .filter((p) => p.hp > 0 && p.hp < p.maxHp)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (wounded) {
          wounded.hp = Math.min(wounded.maxHp, wounded.hp + raidOutcome.auxiliaryRaidHeal);
        }
      }
    }

    // 4. Simulated Living Auction House Market Cycle
    if (
      this.tickCount > 0 &&
      this.tickCount - this.auctionHouse.lastMarketTick >= AUCTION_MARKET_CYCLE_TICKS
    ) {
      this.tickAuctionHouseMarket(events);
    }
  }

  public tickAuctionHouseMarket(outEvents?: SimEvent[]): string {
    const outcome = stepAuctionMarketCycle(this.auctionHouse, this.tickCount, this.tacticalRng);
    for (const sale of outcome.playerSalesCompleted) {
      this.gold += sale.netGoldEarned;
      outEvents?.push({
        type: 'AUCTION_TRADE',
        tick: this.tickCount,
        kind: 'SOLD',
        commodityName: sale.commodityName,
        goldAmount: sale.netGoldEarned,
      });
      this.pushLog(
        'LOOT',
        `Auction Sold: ${sale.commodityName} x${sale.quantity} -> +${sale.netGoldEarned}g (after 5% AH cut)!`,
      );
    }
    return outcome.marketShiftSummary;
  }

  public buyAuctionListing(listingId: string, outEvents?: SimEvent[]): boolean {
    const idx = this.auctionHouse.listings.findIndex((l) => l.id === listingId && !l.isPlayerListing);
    if (idx === -1) return false;
    const listing = this.auctionHouse.listings[idx];
    const def = AUCTION_COMMODITY_BY_ID[listing.commodityId];
    if (!def) return false;
    if (this.gold < listing.totalBuyout) return false;

    this.gold -= listing.totalBuyout;
    this.auctionHouse.totalGoldSpent += listing.totalBuyout;
    this.auctionHouse.listings.splice(idx, 1);

    // Deliver commodity immediately
    switch (def.rewardKind) {
      case 'FUEL_CELL':
        this.warRig.blueIronFuelCells += listing.quantity;
        break;
      case 'ARCANE_DUST':
        this.arcaneDust += listing.quantity;
        break;
      case 'PET_TREAT': {
        const res = grantPetXp(this.mountsAndPets.pet, 480 + this.mountsAndPets.pet.level * 140);
        if (res.evolved) {
          this.pushLog('ALERT', `Auction Treat evolved your Guardian Pet to Stage ${res.newStage}!`);
        }
        break;
      }
      case 'RUNE':
        if (def.runeId) {
          this.titanRelics.runeInventory[def.runeId] =
            (this.titanRelics.runeInventory[def.runeId] ?? 0) + listing.quantity;
        }
        break;
      case 'FLASK':
        if (def.flaskId) {
          const existing = this.activeWorldBuffs.find((b) => b.flaskId === def.flaskId);
          if (existing) {
            existing.remainingTicks = Math.max(existing.remainingTicks, 6000);
          } else {
            this.activeWorldBuffs.push({
              flaskId: def.flaskId,
              remainingTicks: 6000,
              totalTicks: 6000,
            });
          }
          for (const h of this.party) this.syncUnitDerivedStats(h, false);
        }
        break;
      case 'BOE_WEAPON': {
        const mc = this.getMainCharacter();
        const item = generateLootItem(this.tacticalRng, mc.level + 2, { forcedRarity: 'EPIC' });
        item.name = `${def.name} (Lv ${mc.level})`;
        item.slot = 'MainHand';
        if (this.inventory.length < MAX_BAG_SLOTS) {
          this.inventory.push(item);
        }
        break;
      }
    }

    this.auctionHouse.recentTrades.unshift({
      id: `tr_buy_${this.tickCount}_${listing.id}`,
      tick: this.tickCount,
      kind: 'BOUGHT',
      commodityName: def.name,
      quantity: listing.quantity,
      goldAmount: listing.totalBuyout,
    });
    if (this.auctionHouse.recentTrades.length > 12) this.auctionHouse.recentTrades.pop();

    outEvents?.push({
      type: 'AUCTION_TRADE',
      tick: this.tickCount,
      kind: 'BOUGHT',
      commodityName: def.name,
      goldAmount: listing.totalBuyout,
    });
    this.pushLog('LOOT', `Auction Bought: ${def.name} x${listing.quantity} for ${listing.totalBuyout}g.`);
    return true;
  }

  public postPlayerAuction(commodityId: string, buyoutGold: number): string | null {
    const def = AUCTION_COMMODITY_BY_ID[commodityId];
    if (!def) return null;
    const price = Math.max(5, Math.round(buyoutGold));

    // Deduct player's real inventory/stock for supported tradeable commodities
    if (def.rewardKind === 'FUEL_CELL') {
      if (this.warRig.blueIronFuelCells < def.stackSize) return null;
      this.warRig.blueIronFuelCells -= def.stackSize;
    } else if (def.rewardKind === 'ARCANE_DUST') {
      if (this.arcaneDust < def.stackSize) return null;
      this.arcaneDust -= def.stackSize;
    } else if (def.rewardKind === 'RUNE' && def.runeId) {
      if ((this.titanRelics.runeInventory[def.runeId] ?? 0) < 1) return null;
      this.titanRelics.runeInventory[def.runeId] -= 1;
    } else {
      return null;
    }

    const mc = this.getMainCharacter();
    const id = `ah_player_${this.tickCount}_${this.tacticalSeq++}`;
    this.auctionHouse.listings.unshift({
      id,
      commodityId,
      sellerName: mc.name,
      isPlayerListing: true,
      quantity: def.stackSize,
      unitPrice: price,
      totalBuyout: price,
      expiresAtTick: this.tickCount + 18000,
    });
    this.pushLog('SYSTEM', `Posted Auction: ${def.name} x${def.stackSize} for ${price}g buyout.`);
    return id;
  }

  public cancelPlayerAuction(listingId: string): boolean {
    const idx = this.auctionHouse.listings.findIndex((l) => l.id === listingId && l.isPlayerListing);
    if (idx === -1) return false;
    const [listing] = this.auctionHouse.listings.splice(idx, 1);
    const def = AUCTION_COMMODITY_BY_ID[listing.commodityId];
    if (def) {
      if (def.rewardKind === 'FUEL_CELL') {
        this.warRig.blueIronFuelCells += listing.quantity;
      } else if (def.rewardKind === 'ARCANE_DUST') {
        this.arcaneDust += listing.quantity;
      } else if (def.rewardKind === 'RUNE' && def.runeId) {
        this.titanRelics.runeInventory[def.runeId] =
          (this.titanRelics.runeInventory[def.runeId] ?? 0) + listing.quantity;
      }
      this.auctionHouse.recentTrades.unshift({
        id: `tr_cancel_${this.tickCount}_${listing.id}`,
        tick: this.tickCount,
        kind: 'CANCELLED',
        commodityName: def.name,
        quantity: listing.quantity,
        goldAmount: 0,
      });
      if (this.auctionHouse.recentTrades.length > 12) this.auctionHouse.recentTrades.pop();
    }
    return true;
  }

  public getMeterEntries(): MeterEntry[] {
    const windowTicks = 150;
    const cutoff = this.tickCount - windowTicks;
    const elapsedSec = Math.max(1, Math.min(windowTicks, this.tickCount) / 10);

    const primaryEnemy =
      (this.manualControl.hardTargetId
        ? this.enemies.find((e) => e.id === this.manualControl.hardTargetId && e.hp > 0)
        : undefined) ??
      this.enemies.find((e) => e.hp > 0 && e.isBoss) ??
      this.enemies.find((e) => e.hp > 0 && !isUnitIncapacitated(e)) ??
      this.enemies.find((e) => e.hp > 0);

    const livingParty = this.party.filter((p) => p.hp > 0);
    const omenTable = computeOmenThreatTable(primaryEnemy, livingParty);

    return this.party.map((hero) => {
      const acc = this.meterMap.get(hero.id);
      let recentDmg = 0;
      let recentHeal = 0;
      if (acc) {
        while (acc.damageWindow.length > 0 && acc.damageWindow[0].tick < cutoff) {
          acc.damageWindow.shift();
        }
        while (acc.healWindow.length > 0 && acc.healWindow[0].tick < cutoff) {
          acc.healWindow.shift();
        }
        for (const d of acc.damageWindow) recentDmg += d.amount;
        for (const h of acc.healWindow) recentHeal += h.amount;
      }
      const omen = omenTable[hero.id];
      const threat = omen ? omen.effectiveThreat : primaryEnemy ? Math.round(primaryEnemy.threatTable[hero.id] ?? 0) : 0;

      return {
        unitId: hero.id,
        name: hero.name,
        classId: hero.classId ?? 'VANGUARD',
        dps: Math.round(recentDmg / elapsedSec),
        hps: Math.round(recentHeal / elapsedSec),
        threat,
        threatPct: omen?.threatPct ?? 0,
        pullThresholdPct: omen?.pullThresholdPct ?? (hero.attackRange <= 3.5 ? 110 : 130),
        isAggroHolder: omen?.isAggroHolder ?? false,
        threatStatus: omen?.status ?? 'SAFE',
        isFaded: omen?.isFaded ?? false,
        totalDamage: acc?.totalDamage ?? 0,
        totalHeal: acc?.totalHeal ?? 0,
      };
    });
  }

  public getSnapshot(): SimSnapshot {
    const dungeon = DUNGEONS[this.dungeonId] ?? DUNGEONS.irondeep_mines;
    const enc = dungeon.encounters[this.dungeonEncounterIndex];
    const unlockedDungeons: Record<string, boolean> = {};
    for (const d of DUNGEON_LIST) {
      unlockedDungeons[d.id] = this.isDungeonUnlocked(d.id);
    }
    const zoneLinkedDungeon = getZone(this.zoneId).linkedDungeonId ?? this.dungeonId;

    return {
      tick: this.tickCount,
      paused: this.paused,
      speedMultiplier: this.speedMultiplier,
      mode: this.mode,
      zoneId: this.zoneId,
      dungeonId: this.dungeonId,
      dungeonEncounterIndex: this.dungeonEncounterIndex,
      dungeonEncounterTotal: dungeon.encounters.length,
      dungeonEncounterName: enc ? enc.name : dungeon.name,
      dungeonUnlocked: this.isDungeonUnlocked(zoneLinkedDungeon),
      unlockedDungeons,
      autoPushDungeon: this.autoPushDungeon,
      resurrectCountdownTicks: this.resurrectCountdownTicks,
      lastWipeReason: this.lastWipeReason,
      killsInZone: { ...this.killsInZone },
      totalKills: this.totalKills,
      dungeonsCleared: this.dungeonsCleared,
      dungeonClearsById: { ...this.dungeonClearsById },
      gold: this.gold,
      arcaneDust: this.arcaneDust,
      autoSalvageThreshold: this.autoSalvageThreshold,
      completedQuestIds: [...this.completedQuestIds],
      craftCount: this.craftCount,
      reputation: { ...this.reputation },
      purchasedRelicIds: [...this.purchasedRelicIds],
      activeWorldBuffs: this.activeWorldBuffs.map((b) => ({ ...b })),
      guild: {
        ...this.guild,
        perks: { ...this.guild.perks },
        members: this.guild.members.map((m) => ({ ...m })),
        activeMissions: this.guild.activeMissions.map((am) => ({ ...am })),
      },
      mainCharacterCreated: this.mainCharacterCreated,
      activeCompanionIds: [...this.activeCompanionIds],
      forgedSkills: this.forgedSkills.map((bp) => ({ ...bp, runeIds: [...bp.runeIds] })),
      compiledForgedSkills: this.compiledForgedSkills.map((c) => ({
        ...c,
        blueprint: { ...c.blueprint, runeIds: [...c.blueprint.runeIds] },
        skillDef: { ...c.skillDef },
      })),
      manualControl: {
        ...this.manualControl,
        moveInput: { ...this.manualControl.moveInput },
        moveTargetPos: this.manualControl.moveTargetPos ? { ...this.manualControl.moveTargetPos } : null,
        rallyBanner: this.manualControl.rallyBanner ? { ...this.manualControl.rallyBanner } : null,
        queuedSkill: this.manualControl.queuedSkill ? { ...this.manualControl.queuedSkill } : null,
        autoCastSlots: { ...this.manualControl.autoCastSlots },
      },
      activeRaidBuffs: this.getRaidBuffs().buffs,
      partySynergies: evaluatePartySynergies(this.party),
      titanRelics: {
        unlockedEngravingIds: [...this.titanRelics.unlockedEngravingIds],
        equippedEngravingsByUnit: { ...this.titanRelics.equippedEngravingsByUnit },
        runeInventory: { ...this.titanRelics.runeInventory },
        socketedBases: this.titanRelics.socketedBases.map((b) => ({ ...b })),
        craftedRunewordIds: [...this.titanRelics.craftedRunewordIds],
        legendaryQuests: { ...this.titanRelics.legendaryQuests },
      },
      activeRunewordAuras: this.getRunewordAuras(),
      tactical: {
        ...this.tactical,
        activeShrine: this.tactical.activeShrine ? { ...this.tactical.activeShrine } : null,
        hazards: this.tactical.hazards.map((h) => ({ ...h })),
        objects: this.tactical.objects.map((o) => ({ ...o })),
      },
      hardcore: { ...this.hardcore },
      warRig: {
        ...this.warRig,
        pos: { ...this.warRig.pos },
        crewAssignments: { ...this.warRig.crewAssignments },
        upgrades: { ...this.warRig.upgrades },
      },
      warRigSpecs: this.getWarRigSpecs(),
      mountsAndPets: {
        stables: {
          ...this.mountsAndPets.stables,
          unlockedMountIds: [...this.mountsAndPets.stables.unlockedMountIds],
          barding: { ...this.mountsAndPets.stables.barding },
        },
        pet: {
          ...this.mountsAndPets.pet,
          unlockedPetIds: [...this.mountsAndPets.pet.unlockedPetIds],
          pos: { ...this.mountsAndPets.pet.pos },
          pendingLootOrbs: this.mountsAndPets.pet.pendingLootOrbs.map((o) => ({ ...o })),
        },
      },
      mountSpecs: this.getMountSpecs(),
      petSpecs: this.getPetSpecs(),
      endgame: {
        ...this.endgame,
        activeSiege: this.endgame.activeSiege ? { ...this.endgame.activeSiege } : null,
        mythic: { ...this.endgame.mythic, activeAffixes: [...this.endgame.mythic.activeAffixes] },
        raid: { ...this.endgame.raid },
      },
      dawnLogs: this.dawnLogsTracker.getState(),
      auctionHouse: {
        ...this.auctionHouse,
        listings: this.auctionHouse.listings,
      },
      wavePacing: {
        ...this.wavePacing,
        shrineChoices: [...this.wavePacing.shrineChoices],
      },
      playability: {
        ...this.playability,
        synergyCounts: { ...this.playability.synergyCounts },
        activeSynergies: [...this.playability.activeSynergies],
        bounty: { ...this.playability.bounty },
      },
      fellowRealm: {
        ...this.fellowRealm,
        players: this.fellowRealm.players.map((p) => ({
          ...p,
          pos: { ...p.pos },
          targetPos: { ...p.targetPos },
        })),
        chat: this.fellowRealm.chat.map((c) => ({ ...c })),
      },
      party: this.party.map((u) => ({
        ...u,
        pos: { ...u.pos },
        baseStats: { ...u.baseStats },
        computedStats: { ...u.computedStats },
        cooldowns: { ...u.cooldowns },
        buffs: u.buffs.map((b) => ({ ...b })),
        castState: u.castState ? { ...u.castState } : null,
        threatTable: { ...u.threatTable },
        gambits: u.gambits.map((g) => ({ ...g, condition: { ...g.condition } })),
        equipment: { ...u.equipment },
        talents: { ...u.talents },
      })),
      enemies: this.enemies.map((u) => ({
        ...u,
        pos: { ...u.pos },
        baseStats: { ...u.baseStats },
        computedStats: { ...u.computedStats },
        cooldowns: { ...u.cooldowns },
        buffs: u.buffs.map((b) => ({ ...b })),
        castState: u.castState ? { ...u.castState } : null,
        threatTable: { ...u.threatTable },
        gambits: u.gambits.map((g) => ({ ...g, condition: { ...g.condition } })),
        equipment: { ...u.equipment },
        talents: { ...u.talents },
      })),
      inventory: [...this.inventory],
      meter: this.getMeterEntries(),
      combatLog: [...this.combatLog],
    };
  }

  // ==================== TACTICAL WARBAND COMMANDS & LIVE WORLD OBJECTS ====================

  public triggerTacticalDash(dx?: number, dz?: number, outEvents?: SimEvent[]): boolean {
    if (this.tactical.dashCooldownTicks > 0) return false;
    const mc = this.party.find((p) => p.isMainCharacter && p.hp > 0) ?? this.party.find((p) => p.hp > 0);
    if (!mc) return false;

    let dirX = dx ?? this.manualControl.moveInput.dx;
    let dirZ = dz ?? this.manualControl.moveInput.dz;

    const threatHazard = this.tactical.hazards.find(
      (h) => distanceXZ(mc.pos, { x: h.x, z: h.z }) <= h.radius + 1.45,
    );

    // If no explicit WASD input, smartly dash away from the nearest active Ground Hazard, or flank around target!
    if (Math.abs(dirX) < 0.05 && Math.abs(dirZ) < 0.05) {
      if (threatHazard) {
        dirX = mc.pos.x - threatHazard.x;
        dirZ = mc.pos.z - threatHazard.z;
        if (Math.hypot(dirX, dirZ) < 0.1) {
          dirX = -1;
          dirZ = 0.6;
        }
      } else {
        const nearestEnemy = this.enemies.find((e) => e.hp > 0);
        if (nearestEnemy) {
          // Sidestep / heroic leap perpendicular toward flank
          const ex = nearestEnemy.pos.x - mc.pos.x;
          const ez = nearestEnemy.pos.z - mc.pos.z;
          dirX = -ez * 0.7 + (ex > 0 ? 0.5 : -0.5);
          dirZ = ex * 0.7;
        } else {
          dirX = 1;
          dirZ = 0;
        }
      }
    }

    const len = Math.max(0.001, Math.hypot(dirX, dirZ));
    const dashDist = 4.4;
    const fromX = mc.pos.x;
    const fromZ = mc.pos.z;
    mc.pos.x = Math.max(-9.2, Math.min(9.2, mc.pos.x + (dirX / len) * dashDist));
    mc.pos.z = Math.max(-7.2, Math.min(7.2, mc.pos.z + (dirZ / len) * dashDist));
    this.manualControl.moveTargetPos = null;
    this.tactical.dashCooldownTicks = 40; // 4.0s CD

    // Brief Evasion window (1.2s)
    this.applyBuffToUnit(mc, {
      id: 'tactical_evasion',
      name: 'Heroic Evasion',
      stacks: 1,
      remainingTicks: 12,
      totalTicks: 12,
      sourceId: mc.id,
      damageTakenMult: 0.25,
    });

    // Perfect Evade ("极限闪避") Counter-Reward when dodging out of an active danger circle!
    if (threatHazard) {
      this.tactical.overdrivePct = Math.min(100, this.tactical.overdrivePct + 18);
      mc.resource = Math.min(mc.maxResource, mc.resource + mc.maxResource * 0.25);
      this.applyBuffToUnit(mc, {
        id: 'perfect_evade_counter',
        name: '极限闪避·反击',
        stacks: 1,
        remainingTicks: 35,
        totalTicks: 35,
        sourceId: mc.id,
        statModifiers: { strength: 18, agility: 18, intellect: 18 },
      });
      outEvents?.push({
        type: 'WARBAND_ULTIMATE',
        tick: this.tickCount,
        kind: 'HEROISM',
        label: '极限闪避！反击伤害 +35% · 怒气爆发！',
      });
    }

    const ev: SimEvent = {
      type: 'TACTICAL_DASH',
      tick: this.tickCount,
      unitId: mc.id,
      fromX,
      fromZ,
      toX: mc.pos.x,
      toZ: mc.pos.z,
    };
    outEvents?.push(ev);
    this.pushLog('COMBAT', `${mc.name} executed Tactical Dash!`);
    return true;
  }

  public triggerAegisWall(outEvents?: SimEvent[]): boolean {
    if (this.tactical.aegisCooldownTicks > 0) return false;
    const living = this.party.filter((p) => p.hp > 0);
    if (living.length === 0) return false;

    this.tactical.aegisWallTicks = 60; // 6.0s golden dome (-45% incoming dmg)
    this.tactical.aegisCooldownTicks = 180; // 18.0s CD
    const isPerfectGuard =
      this.tactical.hazards.length > 0 ||
      this.enemies.some((e) => e.hp > 0 && e.castState !== null);

    if (isPerfectGuard) {
      this.tactical.overdrivePct = Math.min(100, this.tactical.overdrivePct + 15);
    }

    for (const hero of living) {
      const healAmt = Math.max(15, Math.round(hero.maxHp * 0.22));
      const before = hero.hp;
      hero.hp = Math.min(hero.maxHp, hero.hp + healAmt);
      // Cleanse negative debuffs
      hero.buffs = hero.buffs.filter((b) => !b.isDebuff);
      if (isPerfectGuard) {
        this.applyBuffToUnit(hero, {
          id: 'aegis_counter_wrath',
          name: '完美盾反·战意',
          stacks: 1,
          remainingTicks: 50,
          totalTicks: 50,
          sourceId: hero.id,
          statModifiers: { strength: 14, agility: 14, intellect: 14 },
        });
      }
      outEvents?.push({
        type: 'HEAL',
        tick: this.tickCount,
        sourceId: hero.id,
        targetId: hero.id,
        skillId: 'aegis_rally_wall',
        skillName: 'Aegis Rally Wall',
        amount: healAmt,
        effectiveAmount: hero.hp - before,
        isCrit: false,
      });
    }

    outEvents?.push({
      type: 'WARBAND_ULTIMATE',
      tick: this.tickCount,
      kind: 'AEGIS_WALL',
      label: isPerfectGuard
        ? '完美盾反！全队减伤 45% · 反攻伤害 +25%！'
        : '圣盾壁垒！全队减伤 45% · 瞬间治疗 22%！',
    });
    this.pushLog('ALERT', 'WARBAND COMMAND: Aegis Rally Wall erected (-45% Damage Taken, +22% Party Heal)!');
    return true;
  }

  public triggerHeroismOverdrive(outEvents?: SimEvent[]): boolean {
    const canOverdrive = this.tactical.overdrivePct >= 100;
    const canCooldown = this.tactical.heroismCooldownTicks <= 0;
    if (!canOverdrive && !canCooldown) return false;
    if (this.party.every((p) => p.hp <= 0)) return false;

    if (canOverdrive) {
      this.tactical.overdrivePct = 0;
    } else {
      this.tactical.heroismCooldownTicks = 350; // 35.0s CD if used before 100% Overdrive
    }
    this.tactical.heroismTicks = 120; // 12.0s Bloodlust / Heroism Overdrive

    for (const hero of this.party) {
      if (hero.hp <= 0) continue;
      // Restore 20% resource burst immediately
      hero.resource = Math.min(hero.maxResource, hero.resource + hero.maxResource * 0.2);
    }

    outEvents?.push({
      type: 'WARBAND_ULTIMATE',
      tick: this.tickCount,
      kind: 'HEROISM',
      label: 'HEROISM OVERDRIVE! (+45% HASTE & +35% DMG)',
    });
    this.pushLog('ALERT', 'WARBAND ULTIMATE: HEROISM OVERDRIVE unleashed (+45% Haste, +35% Damage for 12s)!');
    return true;
  }

  public triggerEliteAmbush(outEvents?: SimEvent[]): boolean {
    if (this.tactical.eliteAmbushCooldownTicks > 0) return false;
    const zone = getZone(this.zoneId);
    const avgLevel = Math.max(
      1,
      Math.round(this.party.reduce((acc, p) => acc + p.level, 0) / Math.max(1, this.party.length)),
    );
    const archId = this.rng.pick(zone.enemyPool);
    const elite = this.spawnEnemyFromArchetype(archId, avgLevel + 1, this.enemies.length, this.enemies.length + 1, true);
    elite.name = `★ Champion ${elite.name}`;
    elite.isBoss = true;
    elite.maxHp = Math.round(elite.maxHp * 1.9);
    elite.hp = elite.maxHp;
    elite.maxStagger = 220;
    elite.stagger = 220;
    elite.staggeredTicks = 0;
    elite.pos = {
      x: 13.8 + this.rng.range(-0.6, 1.0),
      z: this.rng.range(-2.6, 2.6),
    };
    this.enemies.push(elite);
    this.manualControl.hardTargetId = elite.id;
    this.tactical.eliteAmbushCooldownTicks = 150; // 15.0s CD

    // Spawn an accompanying Gilded Treasure Chest on the battlefield!
    this.spawnBattlefieldObject('TREASURE_CHEST');

    outEvents?.push({
      type: 'ELITE_AMBUSH',
      tick: this.tickCount,
      label: `ELITE AMBUSH: ${elite.name} & Treasure Chest!`,
    });
    this.pushLog('ALERT', `ELITE AMBUSH! ${elite.name} charged into the clearing with a Gilded Chest!`);
    return true;
  }

  public spawnWildEncounter(
    forcedKind?: 'SILVER_RARE_ELITE' | 'GOLDEN_GOBLIN' | 'RUNIC_CHEST' | 'CARAVAN_RESCUE',
    outEvents?: SimEvent[],
  ): 'SILVER_RARE_ELITE' | 'GOLDEN_GOBLIN' | 'RUNIC_CHEST' | 'CARAVAN_RESCUE' {
    const kinds: Array<'SILVER_RARE_ELITE' | 'GOLDEN_GOBLIN' | 'RUNIC_CHEST' | 'CARAVAN_RESCUE'> = [
      'SILVER_RARE_ELITE',
      'GOLDEN_GOBLIN',
      'RUNIC_CHEST',
      'CARAVAN_RESCUE',
    ];
    const kind = forcedKind ?? this.tacticalRng.pick(kinds);
    const zone = getZone(this.zoneId);
    const avgLevel = Math.max(
      1,
      Math.round(this.party.reduce((acc, p) => acc + p.level, 0) / Math.max(1, this.party.length)),
    );

    if (kind === 'SILVER_RARE_ELITE') {
      const archId = this.rng.pick(zone.enemyPool);
      const rare = this.spawnEnemyFromArchetype(archId, avgLevel + 1, this.enemies.length, this.enemies.length + 1, false);
      rare.name = zone.ecology?.rareEliteEn ? `Silver ${zone.ecology.rareEliteEn}` : `Silverfang ${rare.name}`;
      rare.isBoss = false;
      rare.isRareElite = true;
      rare.maxHp = Math.round(rare.maxHp * 1.95);
      rare.hp = rare.maxHp;
      rare.maxStagger = 180;
      rare.stagger = 180;
      rare.staggeredTicks = 0;
      rare.pos = { x: 13.6 + this.rng.range(-0.5, 0.9), z: this.rng.range(-2.4, 2.4) };
      this.enemies.push(rare);
      outEvents?.push({
        type: 'WILD_ENCOUNTER_ANNOUNCED',
        tick: this.tickCount,
        kind: 'SILVER_RARE_ELITE',
        titleZh: `【银龙稀有精英】${zone.ecology?.rareEliteZh ?? '银鬃巡林者'} 现身荒野！首杀必掉精良职业装备！`,
        titleEn: `[Silver-Dragon Rare] ${rare.name} spotted! Guaranteed Rare+ class gear!`,
      });
      this.pushLog('ALERT', `Silver-Dragon Rare Elite [${rare.name}] appeared in the wilds!`);
      return kind;
    }

    if (kind === 'GOLDEN_GOBLIN') {
      const archId = zone.enemyPool[0] ?? 'briar_goblin';
      const goblin = this.spawnEnemyFromArchetype(archId, avgLevel, this.enemies.length, this.enemies.length + 1, false);
      goblin.archetypeId = 'treasure_goblin';
      goblin.name = 'Golden Treasure Goblin';
      goblin.isBoss = false;
      goblin.isRareElite = false;
      goblin.isTreasureGoblin = true;
      goblin.maxHp = Math.round(goblin.maxHp * 1.35);
      goblin.hp = goblin.maxHp;
      goblin.moveSpeed = Math.max(goblin.moveSpeed, 0.36);
      goblin.pos = { x: 12.8, z: this.rng.range(-2.2, 2.2) };
      this.enemies.push(goblin);
      outEvents?.push({
        type: 'WILD_ENCOUNTER_ANNOUNCED',
        tick: this.tickCount,
        kind: 'GOLDEN_GOBLIN',
        titleZh: '【全服奇遇·黄金盗宝哥布林】背着满袋金币与史诗装备窜出林地，速速截杀！',
        titleEn: '[Realm Event] Golden Treasure Goblin spotted carrying epic loot & gold!',
      });
      this.pushLog('ALERT', 'Golden Treasure Goblin spotted! Intercept it for massive gold & Epic loot!');
      return kind;
    }

    if (kind === 'CARAVAN_RESCUE') {
      this.spawnBattlefieldObject('CARAVAN_RESCUE');
      outEvents?.push({
        type: 'WILD_ENCOUNTER_ANNOUNCED',
        tick: this.tickCount,
        kind: 'CARAVAN_RESCUE',
        titleZh: '【路遇奇遇·商队救援】被袭商队在路边求援！点击马车援助获阵营声望与金币！',
        titleEn: '[Wild Event] Ambush on a Merchant Caravan! Click the wagon for Rep & Gold!',
      });
      this.pushLog('ALERT', 'Roadside Merchant Caravan needs rescue! Click the wagon to aid them.');
      return kind;
    }

    this.spawnBattlefieldObject('ANCIENT_RUNIC_CHEST');
    outEvents?.push({
      type: 'WILD_ENCOUNTER_ANNOUNCED',
      tick: this.tickCount,
      kind: 'RUNIC_CHEST',
      titleZh: '【路遇奇遇·上古符文宝箱】林间浮现微光符文宝箱，点击开启珍稀符文与蓝紫装！',
      titleEn: '[Wild Event] Ancient Runic Chest uncovered! Click to claim Runes & Rare gear!',
    });
    this.pushLog('ALERT', 'An Ancient Runic Chest shimmered into view beside the road!');
    return kind;
  }

  public interactBattlefieldObject(objectId: string, outEvents?: SimEvent[]): boolean {
    const idx = this.tactical.objects.findIndex((o) => o.id === objectId);
    if (idx < 0) return false;
    const obj = this.tactical.objects[idx];
    this.tactical.objects.splice(idx, 1);

    const avgLevel = Math.max(
      1,
      Math.round(this.party.reduce((acc, p) => acc + p.level, 0) / Math.max(1, this.party.length)),
    );
    let rewardText = '';

    if (obj.kind === 'TREASURE_CHEST' || obj.kind === 'ANCIENT_RUNIC_CHEST') {
      const isRunic = obj.kind === 'ANCIENT_RUNIC_CHEST';
      const goldBonus = Math.round(
        ((isRunic ? 52 : 35) + avgLevel * (isRunic ? 24 : 18)) *
          (this.tactical.activeShrine?.kind === 'SHRINE_FORTUNE' ? 2 : 1),
      );
      const dustBonus = (isRunic ? 12 : 6) + Math.floor(avgLevel * (isRunic ? 2.2 : 1.5));
      this.gold += goldBonus;
      this.arcaneDust += dustBonus;

      // Guaranteed Rare/Epic item drop
      const item = generateLootItem(this.rng, avgLevel + (isRunic ? 2 : 1), { isBoss: true });
      if (isRunic && (item.rarity === 'COMMON' || item.rarity === 'POOR' || item.rarity === 'UNCOMMON')) {
        item.rarity = 'RARE';
      }
      const autoSalvaged = this.inventory.length >= MAX_BAG_SLOTS;
      if (!autoSalvaged) {
        this.inventory.push(item);
      } else {
        this.gold += item.goldValue;
        this.arcaneDust += item.dustValue;
      }
      outEvents?.push({
        type: 'LOOT_DROPPED',
        tick: this.tickCount,
        item,
        autoSalvaged,
      });

      // Bonus Rune drop
      const rune = rollRuneDrop(this.rng, avgLevel + (isRunic ? 8 : 4), true) ?? 'EL';
      this.titanRelics.runeInventory[rune] = (this.titanRelics.runeInventory[rune] ?? 0) + 1;
      outEvents?.push({
        type: 'RUNE_DROPPED',
        tick: this.tickCount,
        runeId: rune,
        isHighRune: ['VEX', 'OHM', 'LO', 'JAH'].includes(rune),
      });

      this.tactical.overdrivePct = Math.min(100, this.tactical.overdrivePct + 18);
      rewardText = `+${goldBonus}g, +${dustBonus} Dust, [${rune} Rune] & [${item.name}]!`;
      this.pushLog('LOOT', `Opened ${obj.name}: ${rewardText}`);
    } else if (obj.kind === 'CARAVAN_RESCUE') {
      const goldBonus = 85 + avgLevel * 20;
      const repBonus = 120;
      this.gold += goldBonus;
      this.reputation.sunspire_vanguard = (this.reputation.sunspire_vanguard ?? 0) + repBonus;
      // Rescued caravan supplies heal and refresh party
      for (const hero of this.party) {
        if (hero.hp > 0) {
          hero.hp = hero.maxHp;
          hero.resource = hero.maxResource;
        }
      }
      this.tactical.overdrivePct = Math.min(100, this.tactical.overdrivePct + 22);
      rewardText = `+${goldBonus}g, +${repBonus} Faction Rep & Caravan Full Restore!`;
      this.pushLog('ALERT', `Caravan Rescued! ${rewardText}`);
    } else {
      this.tactical.activeShrine = {
        kind: obj.kind,
        remainingTicks: 200, // 20s Shrine Blessing
        totalTicks: 200,
      };
      this.tactical.overdrivePct = Math.min(100, this.tactical.overdrivePct + 25);
      if (obj.kind === 'SHRINE_FRENZY') {
        rewardText = 'FRENZY SHRINE! (+28% Haste & +25% DMG 20s)';
      } else if (obj.kind === 'SHRINE_AEGIS') {
        rewardText = 'AEGIS SHRINE! (-35% DMG & +4% HP/s 20s)';
      } else {
        rewardText = 'FORTUNE SHRINE! (2x Gold & Bonus Loot 20s)';
      }
      this.pushLog('ALERT', `Activated ${obj.name}: ${rewardText}`);
    }

    outEvents?.push({
      type: 'BATTLEFIELD_INTERACT',
      tick: this.tickCount,
      objectId: obj.id,
      kind: obj.kind,
      x: obj.x,
      z: obj.z,
      rewardText,
    });
    return true;
  }

  private spawnBattlefieldObject(forcedKind?: BattlefieldObjectKind): void {
    if (this.tactical.objects.length >= 2) return;
    const kinds: BattlefieldObjectKind[] = [
      'TREASURE_CHEST',
      'ANCIENT_RUNIC_CHEST',
      'CARAVAN_RESCUE',
      'SHRINE_FRENZY',
      'SHRINE_AEGIS',
      'SHRINE_FORTUNE',
    ];
    const kind = forcedKind ?? this.tacticalRng.pick(kinds);
    const meta: Record<BattlefieldObjectKind, { name: string; zhName: string }> = {
      TREASURE_CHEST: { name: 'Gilded War Chest', zhName: '鎏金战利品宝箱' },
      ANCIENT_RUNIC_CHEST: { name: 'Ancient Runic Chest', zhName: '上古符文宝箱' },
      CARAVAN_RESCUE: { name: 'Ambush Caravan Wagon', zhName: '受袭商队补给车' },
      SHRINE_FRENZY: { name: 'Shrine of Frenzy', zhName: '狂怒战意圣坛' },
      SHRINE_AEGIS: { name: 'Shrine of Aegis', zhName: '圣盾庇护圣坛' },
      SHRINE_FORTUNE: { name: 'Shrine of Fortune', zhName: '丰饶寻宝圣坛' },
    };

    const x = this.tacticalRng.range(-4.2, 5.2);
    const z = this.tacticalRng.range(-4.4, 4.4);
    this.tactical.objects.push({
      id: `bobj_${this.tacticalSeq++}`,
      kind,
      name: meta[kind].name,
      zhName: meta[kind].zhName,
      x: Number(x.toFixed(2)),
      z: Number(z.toFixed(2)),
      remainingTicks: 320, // 32s lifetime
      totalTicks: 320,
    });
  }

  private spawnGroundHazard(source: UnitState, targetHero: UnitState): void {
    if (this.tactical.hazards.length >= 3) return;
    const kinds: Array<{ kind: GroundHazard['kind']; school: SkillDef['school'] }> = [
      { kind: 'FIRE_METEOR', school: 'FIRE' },
      { kind: 'VOID_ERUPTION', school: 'SHADOW' },
      { kind: 'FROST_NOVA', school: 'FROST' },
      { kind: 'CLEAVE_SLAM', school: 'PHYSICAL' },
    ];
    const pick = this.tacticalRng.pick(kinds);
    const baseDmg = Math.max(36, Math.round(targetHero.maxHp * (source.isBoss ? 0.38 : 0.28)));
    this.tactical.hazards.push({
      id: `haz_${this.tacticalSeq++}`,
      kind: pick.kind,
      sourceId: source.id,
      x: Number(targetHero.pos.x.toFixed(2)),
      z: Number(targetHero.pos.z.toFixed(2)),
      radius: source.isBoss ? 2.8 : 2.3,
      remainingTicks: 20, // 2.0s crisp telegraph window to [Shift] Dash or [Q] Aegis
      totalTicks: 20,
      damage: baseDmg,
      school: pick.school,
    });
  }

  private tickTacticalSystems(
    livingPlayers: UnitState[],
    aliveEnemies: UnitState[],
    events: SimEvent[],
  ): void {
    const t = this.tactical;
    if (t.dashCooldownTicks > 0) t.dashCooldownTicks -= 1;
    if (t.aegisCooldownTicks > 0) t.aegisCooldownTicks -= 1;
    if (t.heroismCooldownTicks > 0) t.heroismCooldownTicks -= 1;
    if (t.eliteAmbushCooldownTicks > 0) t.eliteAmbushCooldownTicks -= 1;
    if (t.heroismTicks > 0) t.heroismTicks -= 1;
    if (t.aegisWallTicks > 0) t.aegisWallTicks -= 1;

    if (t.comboTimerTicks > 0) {
      t.comboTimerTicks -= 1;
      if (t.comboTimerTicks <= 0) t.comboCount = 0;
    }

    if (t.activeShrine) {
      t.activeShrine.remainingTicks -= 1;
      // Aegis Shrine heals 4% HP/s every 10 ticks
      if (t.activeShrine.kind === 'SHRINE_AEGIS' && this.tickCount % 10 === 0) {
        for (const hero of livingPlayers) {
          const heal = Math.max(4, Math.round(hero.maxHp * 0.04));
          hero.hp = Math.min(hero.maxHp, hero.hp + heal);
        }
      }
      if (t.activeShrine.remainingTicks <= 0) {
        t.activeShrine = null;
      }
    }

    // Heroism accelerates cast & GCD countdowns by 1 extra tick every 2 ticks (+50% cast/GCD haste)
    if (t.heroismTicks > 0 && this.tickCount % 2 === 0) {
      for (const hero of livingPlayers) {
        if (hero.gcdRemainingTicks > 1) hero.gcdRemainingTicks -= 1;
        if (hero.castState && hero.castState.remainingTicks > 1) {
          hero.castState.remainingTicks -= 1;
        }
      }
    }

    // Tick clickable Battlefield Objects (despawn expired)
    for (let i = t.objects.length - 1; i >= 0; i--) {
      t.objects[i].remainingTicks -= 1;
      if (t.objects[i].remainingTicks <= 0) {
        t.objects.splice(i, 1);
      }
    }

    // Spawn starter Treasure Chest early (tick 12) and periodically every 155 ticks
    if (this.tickCount === 12 || (this.tickCount > 20 && this.tickCount % 155 === 0)) {
      this.spawnBattlefieldObject(this.tickCount === 12 ? 'TREASURE_CHEST' : undefined);
    }

    // Periodic Wild World Encounters in open field (Silver-Dragon Rare Elite, Golden Treasure Goblin, Caravan Rescue, Runic Chest)
    if (
      this.mode === 'FIELD' &&
      this.tickCount > 80 &&
      this.tickCount % 220 === 0 &&
      !this.wavePacing.inRespite &&
      aliveEnemies.length < 6
    ) {
      this.spawnWildEncounter(undefined, events);
    }

    // Periodically drop dodgeable Ground Hazards from Bosses (every 35t) & regular waves (every 45t)
    const boss = aliveEnemies.find((e) => e.isBoss);
    if (boss && this.tickCount > 12 && this.tickCount % 35 === 0 && livingPlayers.length > 0) {
      const targetHero = this.tacticalRng.pick(livingPlayers);
      this.spawnGroundHazard(boss, targetHero);
    } else if (aliveEnemies.length > 0 && this.tickCount >= 18 && this.tickCount % 45 === 0 && livingPlayers.length > 0) {
      const caster = this.tacticalRng.pick(aliveEnemies);
      const targetHero = this.party.find((p) => p.isMainCharacter && p.hp > 0) ?? livingPlayers[0];
      this.spawnGroundHazard(caster, targetHero);
    }

    // Tick & detonate Ground Hazards
    const mc = livingPlayers.find((p) => p.isMainCharacter);
    for (let i = t.hazards.length - 1; i >= 0; i--) {
      const haz = t.hazards[i];
      haz.remainingTicks -= 1;
      if (haz.remainingTicks <= 0) {
        t.hazards.splice(i, 1);
        let mcHit = false;
        const sourceUnit = this.enemies.find((e) => e.id === haz.sourceId) ?? aliveEnemies[0];

        for (const hero of livingPlayers) {
          if (hero.hp <= 0) continue;
          const dist = distanceXZ(hero.pos, { x: haz.x, z: haz.z });
          if (dist <= haz.radius) {
            if (hero.isMainCharacter) mcHit = true;
            if (sourceUnit) {
              this.applyDamage(
                sourceUnit,
                hero,
                haz.damage,
                `hazard_${haz.kind.toLowerCase()}`,
                haz.kind.replace('_', ' '),
                haz.school,
                false,
                0,
                0,
                true,
                events,
              );
            }
          }
        }

        // Check PERFECT DODGE by Main Character (outside radius, within near-miss zone)
        let dodgedByMc = false;
        if (mc && !mcHit) {
          const mcDist = distanceXZ(mc.pos, { x: haz.x, z: haz.z });
          if (mcDist > haz.radius && mcDist <= haz.radius + 4.0) {
            dodgedByMc = true;
            t.perfectDodges += 1;
            t.comboCount = Math.min(99, t.comboCount + 3);
            t.comboTimerTicks = 55;
            t.overdrivePct = Math.min(100, t.overdrivePct + 20);
            triggerPerfectCounterWindow(this.playability, 24);
            this.handleBountyProgress('PERFECT_COUNTER', 1, events);
            this.pushLog('COMBAT', `PERFECT DODGE! ${mc.name} evaded ${haz.kind} -> Counter-Window 2.5x CRIT ready!`);
          }
        }

        events.push({
          type: 'HAZARD_DETONATE',
          tick: this.tickCount,
          x: haz.x,
          z: haz.z,
          radius: haz.radius,
          school: haz.school,
          dodgedByMc,
        });
      }
    }
  }

  public serialize(nowMs: number = Date.now()): SerializedGameState {
    return {
      version: 2,
      savedAt: nowMs,
      rngState: this.rng.getState(),
      tick: this.tickCount,
      mode: this.mode,
      zoneId: this.zoneId,
      dungeonId: this.dungeonId,
      dungeonEncounterIndex: this.dungeonEncounterIndex,
      autoPushDungeon: this.autoPushDungeon,
      killsInZone: { ...this.killsInZone },
      totalKills: this.totalKills,
      dungeonsCleared: this.dungeonsCleared,
      dungeonClearsById: { ...this.dungeonClearsById },
      gold: this.gold,
      arcaneDust: this.arcaneDust,
      autoSalvageThreshold: this.autoSalvageThreshold,
      completedQuestIds: [...this.completedQuestIds],
      craftCount: this.craftCount,
      reputation: { ...this.reputation },
      purchasedRelicIds: [...this.purchasedRelicIds],
      activeWorldBuffs: this.activeWorldBuffs.map((b) => ({ ...b })),
      guild: JSON.parse(JSON.stringify(this.guild)),
      mainCharacterCreated: this.mainCharacterCreated,
      activeCompanionIds: [...this.activeCompanionIds],
      forgedSkills: JSON.parse(JSON.stringify(this.forgedSkills)),
      controlMode: this.manualControl.controlMode,
      autoCastSlots: { ...this.manualControl.autoCastSlots },
      titanRelics: JSON.parse(JSON.stringify(this.titanRelics)),
      hardcore: { ...this.hardcore },
      warRig: JSON.parse(JSON.stringify(this.warRig)),
      mountsAndPets: JSON.parse(JSON.stringify(this.mountsAndPets)),
      endgame: JSON.parse(JSON.stringify(this.endgame)),
      dawnLogsArchived: JSON.parse(JSON.stringify(this.dawnLogsTracker.getState().archivedReports)),
      auctionHouse: JSON.parse(JSON.stringify(this.auctionHouse)),
      fellowRealm: JSON.parse(JSON.stringify(this.fellowRealm)),
      wavePacing: JSON.parse(JSON.stringify(this.wavePacing)),
      playability: JSON.parse(JSON.stringify(this.playability)),
      party: this.party.map((u) => JSON.parse(JSON.stringify(u))),
      inventory: this.inventory.map((i) => JSON.parse(JSON.stringify(i))),
    };
  }

  private tickFellowRealm(events: SimEvent[]): void {
    const actions = stepFellowRealmTick(
      this.fellowRealm,
      this.tickCount,
      this.party,
      this.enemies,
      this.tacticalRng,
      this.warRig.deployed,
    );

    for (const act of actions) {
      if (act.kind === 'HEAL_ALLY') {
        const hero = this.party.find((h) => h.id === act.targetId && h.hp > 0);
        if (hero) {
          const eff = Math.min(hero.maxHp - hero.hp, act.amount);
          hero.hp = Math.min(hero.maxHp, hero.hp + act.amount);
          events.push({
            type: 'HEAL',
            tick: this.tickCount,
            sourceId: act.fellowId,
            targetId: hero.id,
            skillId: 'fellow_heal',
            skillName: act.skillName,
            amount: act.amount,
            effectiveAmount: eff,
            isCrit: false,
          });
          events.push({
            type: 'FELLOW_ASSIST',
            tick: this.tickCount,
            fellowId: act.fellowId,
            fellowName: act.fellowName,
            kind: 'HEAL_ALLY',
            targetId: hero.id,
            amount: act.amount,
            school: act.school,
          });
        }
      } else if (act.kind === 'DAMAGE_ENEMY') {
        const rawEnemy = this.enemies.find((e) => e.id === act.targetId && e.hp > 0);
        const enemy =
          rawEnemy && hasBreakableCC(rawEnemy)
            ? this.enemies.find((e) => e.hp > 0 && !hasBreakableCC(e)) ?? rawEnemy
            : rawEnemy;
        if (enemy) {
          enemy.hp = Math.max(0, enemy.hp - act.amount);
          events.push({
            type: 'DAMAGE',
            tick: this.tickCount,
            sourceId: act.fellowId,
            targetId: enemy.id,
            skillId: 'fellow_assist_strike',
            skillName: act.skillName,
            amount: act.amount,
            isCrit: false,
            isBlock: false,
            school: act.school,
          });
          events.push({
            type: 'FELLOW_ASSIST',
            tick: this.tickCount,
            fellowId: act.fellowId,
            fellowName: act.fellowName,
            kind: 'DAMAGE_ENEMY',
            targetId: enemy.id,
            amount: act.amount,
            school: act.school,
          });
          if (enemy.hp <= 0) {
            this.onEnemyKilled(enemy, events);
          }
        }
      }
    }
  }

  public sendRealmChat(text: string, outEvents?: SimEvent[]): void {
    const mc = this.getMainCharacter() ?? this.party[0];
    const { bonusHealAllPct } = handlePlayerRealmChat(
      this.fellowRealm,
      this.tickCount,
      mc?.name ?? '冒险者',
      mc?.classId ?? 'DAWNBRINGER',
      text,
      this.party,
      this.tacticalRng,
    );
    if (bonusHealAllPct > 0) {
      const cleric = this.fellowRealm.players.find((p) => p.classId === 'CLERIC') ?? this.fellowRealm.players[0];
      for (const h of this.party) {
        if (h.hp <= 0) continue;
        const heal = Math.max(18, Math.round(h.maxHp * bonusHealAllPct));
        const eff = Math.min(h.maxHp - h.hp, heal);
        h.hp = Math.min(h.maxHp, h.hp + heal);
        outEvents?.push({
          type: 'HEAL',
          tick: this.tickCount,
          sourceId: cleric?.id ?? 'fellow-cleric',
          targetId: h.id,
          skillId: 'fellow_hymn',
          skillName: '圣光赞美诗(同服援助)',
          amount: heal,
          effectiveAmount: eff,
          isCrit: true,
        });
      }
      if (cleric && this.party[0]) {
        outEvents?.push({
          type: 'FELLOW_ASSIST',
          tick: this.tickCount,
          fellowId: cleric.id,
          fellowName: cleric.name,
          kind: 'HEAL_ALLY',
          targetId: this.party[0].id,
          amount: Math.max(18, Math.round(this.party[0].maxHp * bonusHealAllPct)),
          school: 'HOLY',
        });
      }
      this.pushLog('HEAL', `${cleric?.name ?? '牧师甜甜'} 听到了你的求援，为全队施放了圣光赞美诗！`);
    }
  }

  public callFellowAssist(fellowId?: string, outEvents?: SimEvent[]): void {
    const mc = this.getMainCharacter() ?? this.party[0];
    const targetFellow = fellowId
      ? this.fellowRealm.players.find((p) => p.id === fellowId)
      : this.fellowRealm.players.find((p) => p.classId === 'CLERIC') ?? this.fellowRealm.players[0];
    if (!targetFellow || !mc) return;

    targetFellow.activity = 'ASSISTING';
    targetFellow.mounted = false;
    targetFellow.assistCooldownTicks = 0;
    targetFellow.targetPos = {
      x: Math.max(-8.2, Math.min(8.2, mc.pos.x - 1.5)),
      z: Math.max(-7.5, Math.min(7.5, mc.pos.z + 1.5)),
    };
    targetFellow.emoteText = '马上到！稳住！';
    targetFellow.emoteTicks = 36;

    // Immediate clutch heal or nuke on call!
    const injured = [...this.party]
      .filter((h) => h.hp > 0)
      .sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp))[0];
    if (injured && (targetFellow.classId === 'CLERIC' || targetFellow.classId === 'DAWNBRINGER')) {
      const heal = Math.max(28, Math.round(injured.maxHp * 0.22));
      const eff = Math.min(injured.maxHp - injured.hp, heal);
      injured.hp = Math.min(injured.maxHp, injured.hp + heal);
      outEvents?.push({
        type: 'HEAL',
        tick: this.tickCount,
        sourceId: targetFellow.id,
        targetId: injured.id,
        skillId: 'fellow_clutch_heal',
        skillName: `${targetFellow.name}·急救圣光`,
        amount: heal,
        effectiveAmount: eff,
        isCrit: true,
      });
      outEvents?.push({
        type: 'FELLOW_ASSIST',
        tick: this.tickCount,
        fellowId: targetFellow.id,
        fellowName: targetFellow.name,
        kind: 'HEAL_ALLY',
        targetId: injured.id,
        amount: heal,
        school: 'HOLY',
      });
      this.fellowRealm.totalAssists += 1;
    } else {
      const enemy = this.enemies.find((e) => e.hp > 0);
      if (enemy) {
        const dmg = Math.max(24, Math.round(28 + targetFellow.level * 7));
        enemy.hp = Math.max(0, enemy.hp - dmg);
        outEvents?.push({
          type: 'DAMAGE',
          tick: this.tickCount,
          sourceId: targetFellow.id,
          targetId: enemy.id,
          skillId: 'fellow_burst',
          skillName: `${targetFellow.name}·支援重击`,
          amount: dmg,
          isCrit: true,
          isBlock: false,
          school: targetFellow.classId === 'ARCANIST' ? 'FROST' : 'PHYSICAL',
        });
        outEvents?.push({
          type: 'FELLOW_ASSIST',
          tick: this.tickCount,
          fellowId: targetFellow.id,
          fellowName: targetFellow.name,
          kind: 'DAMAGE_ENEMY',
          targetId: enemy.id,
          amount: dmg,
          school: targetFellow.classId === 'ARCANIST' ? 'FROST' : 'PHYSICAL',
        });
        this.fellowRealm.totalAssists += 1;
        if (enemy.hp <= 0) {
          this.onEnemyKilled(enemy, outEvents ?? []);
        }
      }
    }
  }

  public static deserialize(data: SerializedGameState): CombatEngine {
    const engine = new CombatEngine(data.rngState || 1337420);
    engine.rng.setState(data.rngState || 1337420);
    engine.tickCount = data.tick ?? 0;
    engine.mode = data.mode === 'DUNGEON' ? 'DUNGEON' : 'FIELD';
    engine.zoneId = getZone(data.zoneId).id;
    engine.dungeonId = DUNGEONS[data.dungeonId] ? data.dungeonId : 'irondeep_mines';
    engine.dungeonEncounterIndex = Math.max(0, data.dungeonEncounterIndex ?? 0);
    engine.autoPushDungeon = Boolean(data.autoPushDungeon);
    const defaultKills: Record<string, number> = {};
    for (const z of ZONES) defaultKills[z.id] = 0;
    engine.killsInZone = {
      ...defaultKills,
      ...(data.killsInZone ?? {}),
    };
    engine.totalKills = data.totalKills ?? 0;
    engine.dungeonsCleared = data.dungeonsCleared ?? 0;
    const defaultClears: Record<string, number> = {};
    for (const d of DUNGEON_LIST) defaultClears[d.id] = 0;
    engine.dungeonClearsById = {
      ...defaultClears,
      ...(data.dungeonClearsById ?? {}),
    };
    engine.gold = data.gold ?? 25;
    engine.arcaneDust = data.arcaneDust ?? 0;
    engine.autoSalvageThreshold = data.autoSalvageThreshold ?? 'POOR';
    engine.completedQuestIds = Array.isArray(data.completedQuestIds) ? [...data.completedQuestIds] : [];
    engine.craftCount = data.craftCount ?? 0;
    engine.reputation = {
      sunspire_vanguard: 0,
      emerald_expedition: 0,
      ironforge_hearthguard: 0,
      argent_dawnblade: 0,
      ...(data.reputation ?? {}),
    };
    engine.purchasedRelicIds = Array.isArray(data.purchasedRelicIds) ? [...data.purchasedRelicIds] : [];
    engine.activeWorldBuffs = Array.isArray(data.activeWorldBuffs)
      ? data.activeWorldBuffs.map((b) => ({ ...b }))
      : [];

    if (data.guild) {
      const defGuild = createInitialGuildState();
      const mergedPerks = { ...defGuild.perks };
      if (data.guild.perks) {
        for (const p of GUILD_PERKS) {
          if (typeof data.guild.perks[p.id] === 'number') {
            mergedPerks[p.id] = Math.max(0, Math.min(p.maxRank, data.guild.perks[p.id]));
          }
        }
      }
      const savedMembers = Array.isArray(data.guild.members) ? data.guild.members : [];
      const mergedMembers = GUILD_MEMBERS.map((mDef) => {
        const found = savedMembers.find((sm) => sm.id === mDef.id);
        return found
          ? {
              id: mDef.id,
              recruited: Boolean(found.recruited || mDef.startsRecruited),
              level: Math.max(1, found.level ?? 1),
              xp: Math.max(0, found.xp ?? 0),
              xpToNext: found.xpToNext ?? memberXpForLevel(found.level ?? 1),
              missionsCompleted: Math.max(0, found.missionsCompleted ?? 0),
            }
          : {
              id: mDef.id,
              recruited: mDef.startsRecruited,
              level: 1,
              xp: 0,
              xpToNext: memberXpForLevel(1),
              missionsCompleted: 0,
            };
      });
      engine.guild = {
        name: typeof data.guild.name === 'string' && data.guild.name.trim() ? data.guild.name : defGuild.name,
        level: Math.max(1, Math.min(MAX_GUILD_LEVEL, data.guild.level ?? 1)),
        xp: Math.max(0, data.guild.xp ?? 0),
        xpToNext: data.guild.xpToNext ?? guildXpForLevel(data.guild.level ?? 1),
        perkPointsAvailable: Math.max(0, data.guild.perkPointsAvailable ?? 0),
        perks: mergedPerks,
        members: mergedMembers,
        activeMissions: Array.isArray(data.guild.activeMissions)
          ? data.guild.activeMissions.map((am) => ({ ...am }))
          : [],
        totalMissionsCompleted: Math.max(0, data.guild.totalMissionsCompleted ?? 0),
      };
    } else {
      engine.guild = createInitialGuildState();
    }

    engine.mainCharacterCreated = Boolean(data.mainCharacterCreated);
    if (Array.isArray(data.activeCompanionIds) && data.activeCompanionIds.length === 4) {
      engine.activeCompanionIds = [...data.activeCompanionIds];
    }

    if (Array.isArray(data.party) && data.party.length >= 4 && data.party.length <= 5) {
      engine.party = data.party.map((u) => JSON.parse(JSON.stringify(u)));
      if (!engine.party.some((p) => p.isMainCharacter)) {
        engine.party[0].isMainCharacter = true;
      }
      engine.meterMap.clear();
      for (const h of engine.party) {
        engine.meterMap.set(h.id, {
          damageWindow: [],
          healWindow: [],
          totalDamage: 0,
          totalHeal: 0,
        });
      }
    }

    if (Array.isArray(data.forgedSkills) && data.forgedSkills.length === 3) {
      engine.forgedSkills = JSON.parse(JSON.stringify(data.forgedSkills));
    } else {
      const mcClass = engine.getMainCharacter()?.classId ?? 'DAWNBRINGER';
      engine.forgedSkills = createDefaultForgedBlueprints(mcClass);
    }
    engine.rebuildForgedSkillCache();

    engine.manualControl.controlMode = data.controlMode ?? 'FULL_IDLE';
    if (data.autoCastSlots) {
      engine.manualControl.autoCastSlots = { ...data.autoCastSlots };
    }

    engine.titanRelics = normalizeTitanRelicsState(data.titanRelics);
    engine.hardcore = normalizeHardcorePacingState(data.hardcore, engine.getMainCharacter()?.level ?? 1);
    engine.invalidateCaches();
    for (const h of engine.party) {
      engine.syncUnitDerivedStats(h, false);
    }
    engine.warRig = normalizeWarRigState(data.warRig, engine.party);
    engine.mountsAndPets = normalizeMountsAndPetsState(data.mountsAndPets);
    engine.endgame = normalizeEndgameSiegeRaidState(data.endgame);
    engine.dawnLogsTracker.restoreArchivedReports(data.dawnLogsArchived);
    engine.auctionHouse = normalizeAuctionHouseState(data.auctionHouse);
    engine.fellowRealm = normalizeFellowRealmState(data.fellowRealm, engine.getMainCharacter()?.level ?? 1);
    engine.wavePacing = normalizeWavePacingState(data.wavePacing);
    engine.playability = normalizePlayabilityState(data.playability);

    if (Array.isArray(data.inventory)) {
      engine.inventory = data.inventory.map((it) => JSON.parse(JSON.stringify(it)));
    }

    if (engine.wavePacing.inRespite) {
      engine.enemies = [];
      engine.hardcore.campRestActive = true;
    } else if (engine.mode === 'DUNGEON') {
      engine.spawnDungeonEncounter(engine.dungeonEncounterIndex);
    } else {
      engine.spawnFieldWave();
    }
    return engine;
  }
}
