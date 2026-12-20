/**
 * Gate 4 — Siege Gate-Breach & World Invasion + Mythic+ Keystones + 10-Man Mini-Raid & DBM Engine
 * Strictly pure TypeScript — zero DOM, React, or Three.js dependencies.
 */

import type { SeededRNG } from '../rng';
import type { DamageSchool, UnitState } from '../types';

export type SiegeGateStage = 'INTACT' | 'CRACKED' | 'BREACHED' | 'COLLAPSED';

export interface SiegeInvasionDef {
  id: string;
  zoneId: string;
  name: string;
  nameZh: string;
  gateName: string;
  gateNameZh: string;
  recommendedLevel: number;
  gateMaxHp: number;
  gateArmor: number;
  gatePos: { x: number; z: number };
  wavesTotal: number;
  bossArchetypeId: string;
  rewardGold: number;
  rewardDust: number;
  rewardFuelCells: number;
}

export const SIEGE_INVASION_CATALOG: SiegeInvasionDef[] = [
  {
    id: 'siege_goldbrook_gate',
    zoneId: 'sunspire_woods',
    name: 'Ironspire Timber Gate Breach',
    nameZh: '铁尖木栅攻城突围',
    gateName: 'Briar Iron-Reinforced Palisade',
    gateNameZh: '荆棘铁箍城门',
    recommendedLevel: 8,
    gateMaxHp: 4500,
    gateArmor: 160,
    gatePos: { x: 9.5, z: 0 },
    wavesTotal: 3,
    bossArchetypeId: 'boss_foreman_kragg',
    rewardGold: 260,
    rewardDust: 45,
    rewardFuelCells: 4,
  },
  {
    id: 'siege_westgrain_citadel',
    zoneId: 'westfall_plains',
    name: 'Westgrain Sentinel Bastion Siege',
    nameZh: '西麦哨塔攻城战',
    gateName: 'Redband Bulwark Gate',
    gateNameZh: '赤带堡垒铁门',
    recommendedLevel: 18,
    gateMaxHp: 11500,
    gateArmor: 240,
    gatePos: { x: 9.5, z: 0 },
    wavesTotal: 3,
    bossArchetypeId: 'boss_archmage_vaelen',
    rewardGold: 620,
    rewardDust: 95,
    rewardFuelCells: 6,
  },
  {
    id: 'siege_obsidian_outer_wall',
    zoneId: 'dragonspine_citadel',
    name: 'Obsidian Citadel Gate Assault',
    nameZh: '黑曜要塞外城破门战',
    gateName: 'Dragonforged Obsidian Gate',
    gateNameZh: '龙铸黑曜巨门',
    recommendedLevel: 55,
    gateMaxHp: 42000,
    gateArmor: 460,
    gatePos: { x: 9.5, z: 0 },
    wavesTotal: 3,
    bossArchetypeId: 'boss_ragnok',
    rewardGold: 2800,
    rewardDust: 320,
    rewardFuelCells: 10,
  },
];

export interface ActiveSiegeInvasion {
  invasionId: string;
  zoneId: string;
  name: string;
  nameZh: string;
  gateName: string;
  gateNameZh: string;
  gateHp: number;
  gateMaxHp: number;
  gateArmor: number;
  gatePos: { x: number; z: number };
  gateStage: SiegeGateStage;
  currentWave: number;
  wavesTotal: number;
  elapsedTicks: number;
  timeLimitTicks: number;
  warRigDamageDealt: number;
  infantryDamageDealt: number;
  completed: boolean;
  failed: boolean;
}

// === MYTHIC+ KEYSTONE SYSTEM ===

export type MythicAffixId = 'FORTIFIED' | 'TYRANNICAL' | 'BOLSTERING' | 'VOLCANIC' | 'SANGUINE';

export interface MythicAffixDef {
  id: MythicAffixId;
  name: string;
  nameZh: string;
  minKeystoneLevel: number;
  description: string;
  descriptionZh: string;
}

export const MYTHIC_AFFIX_CATALOG: Record<MythicAffixId, MythicAffixDef> = {
  FORTIFIED: {
    id: 'FORTIFIED',
    name: 'Fortified',
    nameZh: '强韧',
    minKeystoneLevel: 2,
    description: 'Non-boss enemies have +20% health and deal +25% damage.',
    descriptionZh: '非首领敌人生命值提高20%，伤害提高25%。',
  },
  TYRANNICAL: {
    id: 'TYRANNICAL',
    name: 'Tyrannical',
    nameZh: '残暴',
    minKeystoneLevel: 2,
    description: 'Bosses have +30% health and deal +20% damage.',
    descriptionZh: '首领生命值提高30%，伤害提高20%。',
  },
  BOLSTERING: {
    id: 'BOLSTERING',
    name: 'Bolstering',
    nameZh: '激励',
    minKeystoneLevel: 4,
    description: 'When any non-boss enemy dies, nearby allies gain +15% max HP and +15% damage.',
    descriptionZh: '非首领敌人阵亡时，强化附近盟友+15%最大生命与伤害。',
  },
  VOLCANIC: {
    id: 'VOLCANIC',
    name: 'Volcanic',
    nameZh: '火山',
    minKeystoneLevel: 7,
    description: 'Periodic volcanic plumes erupt beneath ranged heroes every 6 seconds.',
    descriptionZh: '每6秒在远程英雄脚下喷发火山熔岩柱。',
  },
  SANGUINE: {
    id: 'SANGUINE',
    name: 'Sanguine',
    nameZh: '血池',
    minKeystoneLevel: 10,
    description: 'Slain non-boss enemies leave ichor that heals surviving enemies for 4% max HP.',
    descriptionZh: '阵亡杂兵残留血池，为存活敌人回复4%最大生命。',
  },
};

export interface MythicKeystoneState {
  active: boolean;
  dungeonId: string;
  keystoneLevel: number; // 2..20
  highestClearedLevel: number;
  activeAffixes: MythicAffixId[];
  remainingTicks: number;
  totalTimeLimitTicks: number;
  deathsCount: number;
  deathPenaltyTicks: number; // 50 ticks (5s) per death
  volcanicTimerTicks: number;
  bolsteringStacksApplied: number;
  lastKeystoneDelta: number; // +1, +2, +3, or -1
  mythicRating: number;
}

// === 10-MAN MINI-RAID & DBM TIMERS ===

export type DBMAlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL';
export type DBMMechanicKind =
  | 'INTERRUPT'
  | 'DODGE'
  | 'SOAK'
  | 'TANK_SWAP'
  | 'ADDS'
  | 'PHASE_SHIFT'
  | 'ENRAGE';

export interface DBMAlertTimer {
  id: string;
  label: string;
  labelZh: string;
  mechanic: DBMMechanicKind;
  severity: DBMAlertSeverity;
  remainingTicks: number;
  totalTicks: number;
  targetName?: string;
}

export interface DBMAlertBanner {
  id: string;
  tick: number;
  label: string;
  labelZh: string;
  mechanic: DBMMechanicKind;
  severity: DBMAlertSeverity;
  remainingTicks: number;
}

export interface RaidAuxiliaryMember {
  id: string;
  name: string;
  role: 'TANK' | 'HEALER' | 'DPS';
  classLabel: string;
  hpPct: number;
  dpsContribution: number;
  hpsContribution: number;
}

export interface RaidEncounterState {
  isTenManRaidActive: boolean;
  bossName: string | null;
  bossPhase: 1 | 2 | 3;
  phaseLabel: string;
  enrageRemainingTicks: number;
  enrageTotalTicks: number;
  isEnraged: boolean;
  auxiliaryWing: RaidAuxiliaryMember[];
  dbmTimers: DBMAlertTimer[];
  dbmBanners: DBMAlertBanner[];
  totalMechanicsHandled: number;
}

export interface EndgameSiegeRaidState {
  activeSiege: ActiveSiegeInvasion | null;
  siegesCleared: number;
  conquestMarks: number;
  mythic: MythicKeystoneState;
  raid: RaidEncounterState;
}

export const SIEGE_WAR_RIG_DAMAGE_MULT = 3.2;
export const SIEGE_INFANTRY_DAMAGE_MULT = 0.65;
export const MYTHIC_DEATH_PENALTY_TICKS = 50; // 5.0s per hero death

export function createDefaultAuxiliaryWing(partyLevel: number): RaidAuxiliaryMember[] {
  const scale = Math.max(1, partyLevel / 10);
  return [
    {
      id: 'raid_aux_offtank',
      name: 'Marshal Ironclad',
      role: 'TANK',
      classLabel: 'Protection Vanguard',
      hpPct: 100,
      dpsContribution: Math.round(18 * scale),
      hpsContribution: 0,
    },
    {
      id: 'raid_aux_healer',
      name: 'High Priestess Seraphina',
      role: 'HEALER',
      classLabel: 'Holy Cleric',
      hpPct: 100,
      dpsContribution: Math.round(6 * scale),
      hpsContribution: Math.round(42 * scale),
    },
    {
      id: 'raid_aux_dps1',
      name: 'Archmage Thalen',
      role: 'DPS',
      classLabel: 'Frost Arcanist',
      hpPct: 100,
      dpsContribution: Math.round(34 * scale),
      hpsContribution: 0,
    },
    {
      id: 'raid_aux_dps2',
      name: 'Captain Valeria',
      role: 'DPS',
      classLabel: 'Assassination Shadowblade',
      hpPct: 100,
      dpsContribution: Math.round(36 * scale),
      hpsContribution: 0,
    },
    {
      id: 'raid_aux_dps3',
      name: 'Ranger-General Sylvan',
      role: 'DPS',
      classLabel: 'Marksmanship Wildstalker',
      hpPct: 100,
      dpsContribution: Math.round(33 * scale),
      hpsContribution: 0,
    },
  ];
}

export function createInitialEndgameSiegeRaidState(): EndgameSiegeRaidState {
  return {
    activeSiege: null,
    siegesCleared: 0,
    conquestMarks: 0,
    mythic: {
      active: false,
      dungeonId: 'irondeep_mines',
      keystoneLevel: 2,
      highestClearedLevel: 0,
      activeAffixes: ['FORTIFIED'],
      remainingTicks: 0,
      totalTimeLimitTicks: 3000,
      deathsCount: 0,
      deathPenaltyTicks: MYTHIC_DEATH_PENALTY_TICKS,
      volcanicTimerTicks: 60,
      bolsteringStacksApplied: 0,
      lastKeystoneDelta: 0,
      mythicRating: 0,
    },
    raid: {
      isTenManRaidActive: false,
      bossName: null,
      bossPhase: 1,
      phaseLabel: 'Standby',
      enrageRemainingTicks: 0,
      enrageTotalTicks: 2400,
      isEnraged: false,
      auxiliaryWing: createDefaultAuxiliaryWing(55),
      dbmTimers: [],
      dbmBanners: [],
      totalMechanicsHandled: 0,
    },
  };
}

export function normalizeEndgameSiegeRaidState(
  raw?: Partial<EndgameSiegeRaidState> | null
): EndgameSiegeRaidState {
  const base = createInitialEndgameSiegeRaidState();
  if (!raw) return base;
  return {
    activeSiege: raw.activeSiege ? { ...raw.activeSiege } : null,
    siegesCleared: Math.max(0, Math.floor(raw.siegesCleared ?? 0)),
    conquestMarks: Math.max(0, Math.floor(raw.conquestMarks ?? 0)),
    mythic: {
      ...base.mythic,
      ...(raw.mythic ?? {}),
      activeAffixes: Array.isArray(raw.mythic?.activeAffixes)
        ? [...raw.mythic.activeAffixes]
        : [...base.mythic.activeAffixes],
    },
    raid: {
      ...base.raid,
      ...(raw.raid ?? {}),
      auxiliaryWing: Array.isArray(raw.raid?.auxiliaryWing) && raw.raid.auxiliaryWing.length > 0
        ? raw.raid.auxiliaryWing.map((m) => ({ ...m }))
        : base.raid.auxiliaryWing,
      dbmTimers: Array.isArray(raw.raid?.dbmTimers)
        ? raw.raid.dbmTimers.map((t) => ({ ...t }))
        : [],
      dbmBanners: Array.isArray(raw.raid?.dbmBanners)
        ? raw.raid.dbmBanners.map((b) => ({ ...b }))
        : [],
    },
  };
}

// === SIEGE GATE-BREACH LOGIC ===

export function getSiegeInvasionDef(invasionId?: string, zoneId?: string): SiegeInvasionDef {
  if (invasionId) {
    const byId = SIEGE_INVASION_CATALOG.find((s) => s.id === invasionId);
    if (byId) return byId;
  }
  if (zoneId) {
    const byZone = SIEGE_INVASION_CATALOG.find((s) => s.zoneId === zoneId);
    if (byZone) return byZone;
  }
  return SIEGE_INVASION_CATALOG[0];
}

export function computeSiegeGateStage(hp: number, maxHp: number): SiegeGateStage {
  if (hp <= 0) return 'COLLAPSED';
  const pct = hp / Math.max(1, maxHp);
  if (pct <= 0.35) return 'BREACHED';
  if (pct <= 0.72) return 'CRACKED';
  return 'INTACT';
}

export function createActiveSiegeInvasion(def: SiegeInvasionDef): ActiveSiegeInvasion {
  return {
    invasionId: def.id,
    zoneId: def.zoneId,
    name: def.name,
    nameZh: def.nameZh,
    gateName: def.gateName,
    gateNameZh: def.gateNameZh,
    gateHp: def.gateMaxHp,
    gateMaxHp: def.gateMaxHp,
    gateArmor: def.gateArmor,
    gatePos: { ...def.gatePos },
    gateStage: 'INTACT',
    currentWave: 1,
    wavesTotal: def.wavesTotal,
    elapsedTicks: 0,
    timeLimitTicks: 2400, // 4 minutes
    warRigDamageDealt: 0,
    infantryDamageDealt: 0,
    completed: false,
    failed: false,
  };
}

export function applySiegeGateDamage(
  siege: ActiveSiegeInvasion,
  rawDamage: number,
  fromWarRig: boolean
): {
  appliedDamage: number;
  previousStage: SiegeGateStage;
  newStage: SiegeGateStage;
  gateDestroyedNow: boolean;
} {
  if (siege.gateHp <= 0 || siege.completed || siege.failed) {
    return {
      appliedDamage: 0,
      previousStage: siege.gateStage,
      newStage: siege.gateStage,
      gateDestroyedNow: false,
    };
  }
  const previousStage = siege.gateStage;
  const armorDR = siege.gateArmor / (siege.gateArmor + 600);
  const mult = fromWarRig ? SIEGE_WAR_RIG_DAMAGE_MULT : SIEGE_INFANTRY_DAMAGE_MULT;
  // War-Rig ignores half of structural armor
  const effectiveDR = fromWarRig ? armorDR * 0.45 : armorDR;
  const applied = Math.max(1, Math.round(rawDamage * mult * (1 - effectiveDR)));
  const clamped = Math.min(siege.gateHp, applied);
  siege.gateHp = Math.max(0, siege.gateHp - clamped);

  if (fromWarRig) {
    siege.warRigDamageDealt += clamped;
  } else {
    siege.infantryDamageDealt += clamped;
  }

  siege.gateStage = computeSiegeGateStage(siege.gateHp, siege.gateMaxHp);
  return {
    appliedDamage: clamped,
    previousStage,
    newStage: siege.gateStage,
    gateDestroyedNow: previousStage !== 'COLLAPSED' && siege.gateStage === 'COLLAPSED',
  };
}

// === MYTHIC+ KEYSTONE SCALING & AFFIX LOGIC ===

export function resolveMythicAffixesForLevel(
  keystoneLevel: number,
  weekRotationIndex = 0
): MythicAffixId[] {
  const level = Math.max(2, Math.min(20, Math.floor(keystoneLevel)));
  const affixes: MythicAffixId[] = [];
  affixes.push(weekRotationIndex % 2 === 0 ? 'FORTIFIED' : 'TYRANNICAL');
  if (level >= 4) affixes.push('BOLSTERING');
  if (level >= 7) affixes.push('VOLCANIC');
  if (level >= 10) affixes.push('SANGUINE');
  return affixes;
}

export function computeMythicScaling(
  keystoneLevel: number,
  affixes: MythicAffixId[],
  isBoss: boolean
): {
  hpMult: number;
  dmgMult: number;
  lootItemLevelBonus: number;
  timeLimitTicks: number;
} {
  const lvl = Math.max(2, Math.min(20, Math.floor(keystoneLevel)));
  let hpMult = 1 + (lvl - 1) * 0.14;
  let dmgMult = 1 + (lvl - 1) * 0.1;

  if (!isBoss && affixes.includes('FORTIFIED')) {
    hpMult *= 1.2;
    dmgMult *= 1.25;
  }
  if (isBoss && affixes.includes('TYRANNICAL')) {
    hpMult *= 1.3;
    dmgMult *= 1.2;
  }

  return {
    hpMult: Number(hpMult.toFixed(3)),
    dmgMult: Number(dmgMult.toFixed(3)),
    lootItemLevelBonus: lvl * 2,
    timeLimitTicks: Math.max(1800, 3600 - (lvl - 2) * 45), // 6 min down to 4.5 min
  };
}

export function computeKeystoneClearUpgrade(
  remainingTicks: number,
  totalTimeLimitTicks: number
): {
  timed: boolean;
  levelDelta: number;
  ratingGain: number;
} {
  if (remainingTicks <= 0) {
    return { timed: false, levelDelta: -1, ratingGain: 45 };
  }
  const pctLeft = remainingTicks / Math.max(1, totalTimeLimitTicks);
  if (pctLeft >= 0.4) {
    return { timed: true, levelDelta: 3, ratingGain: 180 };
  }
  if (pctLeft >= 0.2) {
    return { timed: true, levelDelta: 2, ratingGain: 140 };
  }
  return { timed: true, levelDelta: 1, ratingGain: 100 };
}

export function applyBolsteringOnMobDeath(
  deadEnemy: UnitState,
  survivingEnemies: UnitState[]
): number {
  if (deadEnemy.isBoss) return 0;
  let bolsteredCount = 0;
  for (const ally of survivingEnemies) {
    if (ally.id === deadEnemy.id || ally.hp <= 0 || ally.isBoss) continue;
    const dx = ally.pos.x - deadEnemy.pos.x;
    const dz = ally.pos.z - deadEnemy.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= 9.0) {
      ally.maxHp = Math.round(ally.maxHp * 1.15);
      ally.hp = Math.min(ally.maxHp, Math.round(ally.hp * 1.15));
      ally.weaponDamage = Math.round(ally.weaponDamage * 1.15);
      bolsteredCount += 1;
    }
  }
  return bolsteredCount;
}

export function applySanguineOnMobDeath(
  deadEnemy: UnitState,
  survivingEnemies: UnitState[]
): number {
  if (deadEnemy.isBoss) return 0;
  let totalHealed = 0;
  for (const ally of survivingEnemies) {
    if (ally.id === deadEnemy.id || ally.hp <= 0) continue;
    const heal = Math.max(1, Math.round(ally.maxHp * 0.04));
    const before = ally.hp;
    ally.hp = Math.min(ally.maxHp, ally.hp + heal);
    totalHealed += ally.hp - before;
  }
  return totalHealed;
}

// === 10-MAN RAID MULTI-PHASE & DBM ENGINE ===

export function initializeRaidBossScript(
  raid: RaidEncounterState,
  boss: UnitState,
  isTenManRaid: boolean,
  partyLevel: number
): void {
  raid.isTenManRaidActive = isTenManRaid;
  raid.bossName = boss.name;
  raid.bossPhase = 1;
  raid.phaseLabel = 'Phase 1: Assault Formation';
  raid.enrageTotalTicks = isTenManRaid ? 2400 : 1800; // 4 min / 3 min
  raid.enrageRemainingTicks = raid.enrageTotalTicks;
  raid.isEnraged = false;
  raid.auxiliaryWing = createDefaultAuxiliaryWing(partyLevel);
  raid.dbmBanners = [];
  raid.dbmTimers = [
    {
      id: 'dbm_interrupt_check',
      label: 'Fatal Raid Cast (Interrupt)',
      labelZh: '致命首领读条（准备打断）',
      mechanic: 'INTERRUPT',
      severity: 'CRITICAL',
      remainingTicks: 70, // 7.0s
      totalTicks: 120,
      targetName: boss.name,
    },
    {
      id: 'dbm_soak_meteor',
      label: 'Solar Meteor Soak',
      labelZh: '烈阳陨石分摊',
      mechanic: 'SOAK',
      severity: 'WARNING',
      remainingTicks: 110, // 11.0s
      totalTicks: 160,
    },
    {
      id: 'dbm_tank_swap',
      label: 'Sunder Armor Tank Swap',
      labelZh: '破甲换坦预警',
      mechanic: 'TANK_SWAP',
      severity: 'INFO',
      remainingTicks: 150, // 15.0s
      totalTicks: 180,
    },
  ];
}

export interface RaidTickOutcome {
  phaseChangedTo: (2 | 3) | null;
  enragedNow: boolean;
  triggeredAlerts: DBMAlertBanner[];
  auxiliaryRaidDamage: number;
  auxiliaryRaidHeal: number;
  spawnHazard: {
    kind: 'FIRE_METEOR' | 'VOID_ERUPTION';
    school: DamageSchool;
    damage: number;
    radius: number;
  } | null;
}

export function tickRaidEncounter(
  raid: RaidEncounterState,
  boss: UnitState,
  tick: number,
  rng: SeededRNG
): RaidTickOutcome {
  const outcome: RaidTickOutcome = {
    phaseChangedTo: null,
    enragedNow: false,
    triggeredAlerts: [],
    auxiliaryRaidDamage: 0,
    auxiliaryRaidHeal: 0,
    spawnHazard: null,
  };

  if (boss.hp <= 0) {
    raid.dbmTimers = [];
    return outcome;
  }

  // 1. Check multi-phase HP thresholds (70% -> Phase 2, 35% -> Phase 3)
  const hpPct = boss.hp / Math.max(1, boss.maxHp);
  if (raid.bossPhase === 1 && hpPct <= 0.7) {
    raid.bossPhase = 2;
    raid.phaseLabel = 'Phase 2: Skyfire & Add Surge';
    outcome.phaseChangedTo = 2;
    const banner: DBMAlertBanner = {
      id: `dbm_p2_${tick}`,
      tick,
      label: `PHASE 2: ${boss.name} unleashes Skyfire & Reinforcements!`,
      labelZh: `二阶段转场：${boss.name} 召唤天火与增援！`,
      mechanic: 'PHASE_SHIFT',
      severity: 'CRITICAL',
      remainingTicks: 50,
    };
    raid.dbmBanners.push(banner);
    outcome.triggeredAlerts.push(banner);
  } else if (raid.bossPhase <= 2 && hpPct <= 0.35) {
    raid.bossPhase = 3;
    raid.phaseLabel = 'Phase 3: Desperation Burn';
    outcome.phaseChangedTo = 3;
    const banner: DBMAlertBanner = {
      id: `dbm_p3_${tick}`,
      tick,
      label: `PHASE 3 BURN: ${boss.name} enters Frenzy — Pop Heroism!`,
      labelZh: `三阶段斩杀：${boss.name} 狂暴蓄势 — 开启英勇嗜血！`,
      mechanic: 'PHASE_SHIFT',
      severity: 'CRITICAL',
      remainingTicks: 50,
    };
    raid.dbmBanners.push(banner);
    outcome.triggeredAlerts.push(banner);
  }

  // 2. Hard Enrage Timer
  if (!raid.isEnraged && raid.enrageRemainingTicks > 0) {
    raid.enrageRemainingTicks -= 1;
    if (raid.enrageRemainingTicks === 0) {
      raid.isEnraged = true;
      outcome.enragedNow = true;
      const banner: DBMAlertBanner = {
        id: `dbm_enrage_${tick}`,
        tick,
        label: `BERSERK ENRAGE: ${boss.name} damage increased by 150%!`,
        labelZh: `狂暴倒计时结束：${boss.name} 伤害暴增150%！`,
        mechanic: 'ENRAGE',
        severity: 'CRITICAL',
        remainingTicks: 80,
      };
      raid.dbmBanners.push(banner);
      outcome.triggeredAlerts.push(banner);
    }
  }

  // 3. Tick DBM countdown timers & emit warnings at 2.0s (20 ticks) and execution at 0
  for (const timer of raid.dbmTimers) {
    timer.remainingTicks = Math.max(0, timer.remainingTicks - 1);
    if (timer.remainingTicks === 20) {
      const warn: DBMAlertBanner = {
        id: `dbm_warn_${timer.id}_${tick}`,
        tick,
        label: `IN 2.0s: ${timer.label}!`,
        labelZh: `2秒预警：${timer.labelZh}！`,
        mechanic: timer.mechanic,
        severity: timer.severity,
        remainingTicks: 30,
      };
      raid.dbmBanners.push(warn);
      outcome.triggeredAlerts.push(warn);
    } else if (timer.remainingTicks === 0) {
      raid.totalMechanicsHandled += 1;
      if (timer.mechanic === 'SOAK') {
        outcome.spawnHazard = {
          kind: raid.bossPhase >= 2 ? 'VOID_ERUPTION' : 'FIRE_METEOR',
          school: raid.bossPhase >= 2 ? 'SHADOW' : 'FIRE',
          damage: Math.round(boss.weaponDamage * (1.25 + raid.bossPhase * 0.2)),
          radius: 3.2,
        };
      }
      // Reset timer slightly faster in later phases
      const phaseAccel = raid.bossPhase === 3 ? 0.78 : raid.bossPhase === 2 ? 0.88 : 1.0;
      timer.remainingTicks = Math.max(50, Math.round(timer.totalTicks * phaseAccel));
    }
  }

  // Expire old banners
  for (const b of raid.dbmBanners) {
    b.remainingTicks = Math.max(0, b.remainingTicks - 1);
  }
  raid.dbmBanners = raid.dbmBanners.filter((b) => b.remainingTicks > 0).slice(-6);

  // 4. 10-Man Auxiliary Raid Wing contribution every 10 ticks (1.0s)
  if (raid.isTenManRaidActive && tick % 10 === 0) {
    let totalAuxDps = 0;
    let totalAuxHps = 0;
    for (const aux of raid.auxiliaryWing) {
      const variance = 0.9 + rng.next() * 0.2;
      totalAuxDps += Math.round(aux.dpsContribution * variance);
      totalAuxHps += Math.round(aux.hpsContribution * variance);
      // Light visual HP pulse on auxiliary wing
      aux.hpPct = Math.max(58, Math.min(100, Math.round(88 + (rng.next() - 0.45) * 20)));
    }
    outcome.auxiliaryRaidDamage = totalAuxDps;
    outcome.auxiliaryRaidHeal = totalAuxHps;
  }

  return outcome;
}
