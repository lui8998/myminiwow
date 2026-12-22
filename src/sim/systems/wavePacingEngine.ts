/**
 * Pure Wave Pacing & Campfire Respite Engine
 * Gives the commander deliberate control over battle rhythm:
 * - Configurable respite cadence (every 3, 5, or 10 waves, or after a dungeon hall)
 * - Automatic Safe Campfire Respite where NO enemies ambush the party
 * - 3-Choice Wave Blessing Shrine (三选一波次强化圣坛) during respite
 * - Prominent Horn trigger to launch the next wave or Boss encounter
 * - Optional "Auto-Advance Waves" toggle for uninterrupted AFK grinding
 */

import type { SeededRNG } from '../rng';

export type WaveRespiteInterval = 3 | 5 | 10;

export type WaveShrineBuffId =
  | 'WARLORD_MIGHT'
  | 'TITAN_BASTION'
  | 'GALE_WARHORN'
  | 'ARCANE_WELLSPRING'
  | 'PLUNDER_COMPASS'
  | 'LIGHT_RENEWAL';

export interface WaveShrineBuffDef {
  id: WaveShrineBuffId;
  nameEn: string;
  nameZh: string;
  descEn: string;
  descZh: string;
  accentHex: string;
  damageMultBonus: number;       // e.g. 0.20 = +20% damage
  damageTakenReduction: number;  // e.g. 0.22 = -22% incoming damage
  hasteBonus: number;            // e.g. 0.20 = +20% swing/regen tempo
  critBonusPct: number;          // e.g. 10 = +10% crit chance
  healMultBonus: number;         // e.g. 0.25 = +25% healing
  lifestealPct: number;          // e.g. 0.08 = 8% lifesteal
  goldBonusPct: number;          // e.g. 0.45 = +45% gold gain
  regenMultBonus: number;        // e.g. 0.35 = +35% resource regen
}

export const WAVE_SHRINE_BUFFS: Record<WaveShrineBuffId, WaveShrineBuffDef> = {
  WARLORD_MIGHT: {
    id: 'WARLORD_MIGHT',
    nameEn: "Warlord's Battlecry",
    nameZh: '战神怒吼祝福',
    descEn: '+22% Party Damage & +6% Crit Strike',
    descZh: '全队伤害 +22%，暴击率 +6%',
    accentHex: '#ef4444',
    damageMultBonus: 0.22,
    damageTakenReduction: 0,
    hasteBonus: 0,
    critBonusPct: 6,
    healMultBonus: 0,
    lifestealPct: 0,
    goldBonusPct: 0,
    regenMultBonus: 0,
  },
  TITAN_BASTION: {
    id: 'TITAN_BASTION',
    nameEn: "Titan's Stone Bulwark",
    nameZh: '泰坦壁垒护佑',
    descEn: '-22% Damage Taken & +15% Healing Received',
    descZh: '全队减伤 22%，受治疗效果 +15%',
    accentHex: '#38bdf8',
    damageMultBonus: 0,
    damageTakenReduction: 0.22,
    hasteBonus: 0,
    critBonusPct: 0,
    healMultBonus: 0.15,
    lifestealPct: 0,
    goldBonusPct: 0,
    regenMultBonus: 0,
  },
  GALE_WARHORN: {
    id: 'GALE_WARHORN',
    nameEn: 'Gale Warhorn Haste',
    nameZh: '疾风号角急速',
    descEn: '+20% Attack Tempo & +10% Party Damage',
    descZh: '全队攻速/节奏 +20%，伤害 +10%',
    accentHex: '#22c55e',
    damageMultBonus: 0.10,
    damageTakenReduction: 0,
    hasteBonus: 0.20,
    critBonusPct: 0,
    healMultBonus: 0,
    lifestealPct: 0,
    goldBonusPct: 0,
    regenMultBonus: 0.12,
  },
  ARCANE_WELLSPRING: {
    id: 'ARCANE_WELLSPRING',
    nameEn: 'Arcane Wellspring',
    nameZh: '秘法涌泉共鸣',
    descEn: '+40% Mana/Resource Regen & +12% Crit Strike',
    descZh: '回蓝与能量恢复 +40%，暴击率 +12%',
    accentHex: '#a855f7',
    damageMultBonus: 0.08,
    damageTakenReduction: 0,
    hasteBonus: 0,
    critBonusPct: 12,
    healMultBonus: 0,
    lifestealPct: 0,
    goldBonusPct: 0,
    regenMultBonus: 0.40,
  },
  PLUNDER_COMPASS: {
    id: 'PLUNDER_COMPASS',
    nameEn: "Plunderer's Gold Compass",
    nameZh: '寻宝罗盘赐福',
    descEn: '+50% Gold Drops & +12% Party Damage',
    descZh: '金币掉落 +50%，全队伤害 +12%',
    accentHex: '#eab308',
    damageMultBonus: 0.12,
    damageTakenReduction: 0,
    hasteBonus: 0,
    critBonusPct: 0,
    healMultBonus: 0,
    lifestealPct: 0,
    goldBonusPct: 0.50,
    regenMultBonus: 0,
  },
  LIGHT_RENEWAL: {
    id: 'LIGHT_RENEWAL',
    nameEn: "Light's Renewal Vow",
    nameZh: '圣光复苏契约',
    descEn: '+28% Healing Power & 8% Combat Lifesteal',
    descZh: '全队治疗量 +28%，攻击附带 8% 吸血',
    accentHex: '#f59e0b',
    damageMultBonus: 0.05,
    damageTakenReduction: 0.08,
    hasteBonus: 0,
    critBonusPct: 0,
    healMultBonus: 0.28,
    lifestealPct: 0.08,
    goldBonusPct: 0,
    regenMultBonus: 0.15,
  },
};

export const ALL_WAVE_SHRINE_IDS: WaveShrineBuffId[] = Object.keys(
  WAVE_SHRINE_BUFFS,
) as WaveShrineBuffId[];

export interface WavePacingState {
  currentWave: number;
  wavesClearedTotal: number;
  wavesClearedInCycle: number;
  wavesPerRespite: WaveRespiteInterval;
  autoAdvance: boolean;
  inRespite: boolean;
  respiteReason: 'WAVE_CYCLE' | 'DUNGEON_HALL' | 'MANUAL' | null;
  shrineChoices: WaveShrineBuffId[];
  activeBlessing: WaveShrineBuffId | null;
  shrinePickedThisRespite: boolean;
  nextIsBossWave: boolean;
}

export interface WaveBlessingModifiers {
  damageMult: number;
  damageTakenMult: number;
  critBonusPct: number;
  healMult: number;
  lifestealPct: number;
  goldMult: number;
  regenMult: number;
  hasteBonus: number;
}

export function createInitialWavePacingState(): WavePacingState {
  return {
    currentWave: 1,
    wavesClearedTotal: 0,
    wavesClearedInCycle: 0,
    wavesPerRespite: 5,
    autoAdvance: false,
    inRespite: false,
    respiteReason: null,
    shrineChoices: ['WARLORD_MIGHT', 'TITAN_BASTION', 'LIGHT_RENEWAL'],
    activeBlessing: null,
    shrinePickedThisRespite: false,
    nextIsBossWave: false,
  };
}

export function normalizeWavePacingState(raw?: Partial<WavePacingState> | null): WavePacingState {
  const base = createInitialWavePacingState();
  if (!raw) return base;
  const interval: WaveRespiteInterval =
    raw.wavesPerRespite === 3 || raw.wavesPerRespite === 5 || raw.wavesPerRespite === 10
      ? raw.wavesPerRespite
      : 5;
  const validChoices = Array.isArray(raw.shrineChoices)
    ? raw.shrineChoices.filter((id): id is WaveShrineBuffId => id in WAVE_SHRINE_BUFFS).slice(0, 3)
    : base.shrineChoices;
  return {
    currentWave: Math.max(1, Math.floor(raw.currentWave ?? 1)),
    wavesClearedTotal: Math.max(0, Math.floor(raw.wavesClearedTotal ?? 0)),
    wavesClearedInCycle: Math.max(0, Math.floor(raw.wavesClearedInCycle ?? 0)),
    wavesPerRespite: interval,
    autoAdvance: Boolean(raw.autoAdvance),
    inRespite: Boolean(raw.inRespite),
    respiteReason:
      raw.respiteReason === 'WAVE_CYCLE' ||
      raw.respiteReason === 'DUNGEON_HALL' ||
      raw.respiteReason === 'MANUAL'
        ? raw.respiteReason
        : null,
    shrineChoices: validChoices.length === 3 ? validChoices : base.shrineChoices,
    activeBlessing:
      raw.activeBlessing && raw.activeBlessing in WAVE_SHRINE_BUFFS ? raw.activeBlessing : null,
    shrinePickedThisRespite: Boolean(raw.shrinePickedThisRespite),
    nextIsBossWave: Boolean(raw.nextIsBossWave),
  };
}

export function rollWaveShrineChoices(rng?: SeededRNG | null): WaveShrineBuffId[] {
  const pool = [...ALL_WAVE_SHRINE_IDS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor((rng ? rng.next() : ((i * 37 + 13) % 100) / 100) * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, 3);
}

/**
 * Called whenever a field wave or dungeon hall encounter is cleared.
 * Returns whether the battlefield should enter Safe Campfire Respite.
 */
export function onWaveClearedPacing(
  state: WavePacingState,
  opts: {
    isDungeonHallClear?: boolean;
    nextIsBoss?: boolean;
    bypassRespite?: boolean;
    rng?: SeededRNG | null;
  } = {},
): { enteredRespite: boolean } {
  state.wavesClearedTotal += 1;
  state.wavesClearedInCycle += 1;
  state.nextIsBossWave = Boolean(opts.nextIsBoss);

  const reachedCycle = state.wavesClearedInCycle >= state.wavesPerRespite;
  const shouldPause =
    !opts.bypassRespite &&
    !state.autoAdvance &&
    (reachedCycle || Boolean(opts.isDungeonHallClear));

  if (shouldPause) {
    state.inRespite = true;
    state.respiteReason = opts.isDungeonHallClear ? 'DUNGEON_HALL' : 'WAVE_CYCLE';
    state.shrineChoices = rollWaveShrineChoices(opts.rng);
    state.shrinePickedThisRespite = false;
    return { enteredRespite: true };
  }

  if (reachedCycle) {
    state.wavesClearedInCycle = 0;
  }
  state.currentWave += 1;
  return { enteredRespite: false };
}

export function enterManualRespite(
  state: WavePacingState,
  rng?: SeededRNG | null,
  nextIsBoss = false,
): void {
  state.inRespite = true;
  state.respiteReason = 'MANUAL';
  state.nextIsBossWave = nextIsBoss;
  state.shrineChoices = rollWaveShrineChoices(rng);
  state.shrinePickedThisRespite = false;
}

export function selectWaveShrineBuff(
  state: WavePacingState,
  buffId: WaveShrineBuffId,
): boolean {
  if (!state.inRespite) return false;
  if (!(buffId in WAVE_SHRINE_BUFFS)) return false;
  if (!state.shrineChoices.includes(buffId)) return false;
  state.activeBlessing = buffId;
  state.shrinePickedThisRespite = true;
  return true;
}

export function soundHornStartNextWave(state: WavePacingState): boolean {
  if (!state.inRespite) return false;
  state.inRespite = false;
  state.respiteReason = null;
  if (state.wavesClearedInCycle >= state.wavesPerRespite) {
    state.wavesClearedInCycle = 0;
  }
  state.currentWave += 1;
  return true;
}

export function getWaveBlessingModifiers(state?: WavePacingState | null): WaveBlessingModifiers {
  if (!state?.activeBlessing) {
    return {
      damageMult: 1,
      damageTakenMult: 1,
      critBonusPct: 0,
      healMult: 1,
      lifestealPct: 0,
      goldMult: 1,
      regenMult: 1,
      hasteBonus: 0,
    };
  }
  const def = WAVE_SHRINE_BUFFS[state.activeBlessing];
  if (!def) {
    return {
      damageMult: 1,
      damageTakenMult: 1,
      critBonusPct: 0,
      healMult: 1,
      lifestealPct: 0,
      goldMult: 1,
      regenMult: 1,
      hasteBonus: 0,
    };
  }
  return {
    damageMult: 1 + def.damageMultBonus,
    damageTakenMult: Math.max(0.55, 1 - def.damageTakenReduction),
    critBonusPct: def.critBonusPct,
    healMult: 1 + def.healMultBonus,
    lifestealPct: def.lifestealPct,
    goldMult: 1 + def.goldBonusPct,
    regenMult: 1 + def.regenMultBonus,
    hasteBonus: def.hasteBonus,
  };
}
