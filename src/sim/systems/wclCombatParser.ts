/**
 * Gate 4 — DawnLogs (WCL 0–100 Parse & Wipe Scrubber Engine)
 * Strictly pure TypeScript — zero DOM, React, or Three.js dependencies.
 */

import type { ClassId, Role, SimEvent, UnitState } from '../types';

export type WclParseBracket = 'GREY' | 'GREEN' | 'BLUE' | 'PURPLE' | 'ORANGE' | 'PINK';

export interface DeathRecapEvent {
  tick: number;
  secondsBeforeDeath: number;
  kind: 'DAMAGE' | 'HEAL';
  sourceId: string;
  skillName: string;
  amount: number;
  isCrit: boolean;
  isCrushingBlow?: boolean;
}

export interface HeroDeathRecap {
  unitId: string;
  unitName: string;
  deathTick: number;
  killingBlowSkill: string;
  killingBlowAmount: number;
  events: DeathRecapEvent[];
}

export interface WclUnitPerformance {
  unitId: string;
  unitName: string;
  classId: ClassId;
  role: Role;
  level: number;
  totalDamage: number;
  totalHealing: number;
  effectiveHealing: number;
  overhealPct: number;
  damageTaken: number;
  dps: number;
  hps: number;
  interrupts: number;
  deaths: number;
  hits: number;
  crits: number;
  misses: number;
  glancings: number;
  crushingBlowsTaken: number;
  critPct: number;
  parseScore: number; // 0..100
  parseBracket: WclParseBracket;
}

export interface EncounterReplayFrame {
  second: number;
  tick: number;
  partyAvgHpPct: number;
  bossHpPct: number;
  partyDpsInstant: number;
  partyHpsInstant: number;
  activeBossCast: string | null;
  deathsInSecond: number;
  interruptsInSecond: number;
}

export interface DawnLogsEncounterReport {
  id: string;
  encounterName: string;
  mode: 'FIELD' | 'DUNGEON' | 'MYTHIC_PLUS' | 'RAID' | 'SIEGE';
  keystoneLevel?: number;
  startTick: number;
  endTick: number;
  durationSeconds: number;
  outcome: 'KILL' | 'WIPE' | 'IN_PROGRESS';
  wipeReason?: string | null;
  partyAvgParse: number;
  partyParseBracket: WclParseBracket;
  totalPartyDamage: number;
  totalPartyDps: number;
  totalInterrupts: number;
  totalDeaths: number;
  units: WclUnitPerformance[];
  deathRecaps: HeroDeathRecap[];
  timeline: EncounterReplayFrame[];
}

interface ActiveUnitAccumulator {
  unitId: string;
  unitName: string;
  classId: ClassId;
  role: Role;
  level: number;
  totalDamage: number;
  totalHealing: number;
  effectiveHealing: number;
  damageTaken: number;
  interrupts: number;
  deaths: number;
  hits: number;
  crits: number;
  misses: number;
  glancings: number;
  crushingBlowsTaken: number;
  recentIncoming: Array<{
    tick: number;
    kind: 'DAMAGE' | 'HEAL';
    sourceId: string;
    skillName: string;
    amount: number;
    isCrit: boolean;
    isCrushingBlow?: boolean;
  }>;
}

export interface DawnLogsState {
  activeEncounterId: string;
  activeEncounterName: string;
  activeMode: DawnLogsEncounterReport['mode'];
  activeKeystoneLevel?: number;
  startTick: number;
  lastRecordedTick: number;
  currentReport: DawnLogsEncounterReport;
  archivedReports: DawnLogsEncounterReport[];
}

export const WCL_BRACKET_COLORS: Record<WclParseBracket, string> = {
  GREY: '#666666',
  GREEN: '#1eff00',
  BLUE: '#0070ff',
  PURPLE: '#a335ee',
  ORANGE: '#ff8000',
  PINK: '#e268a8',
};

export function getWclParseBracket(score: number): WclParseBracket {
  if (score >= 99) return 'PINK';
  if (score >= 95) return 'ORANGE';
  if (score >= 75) return 'PURPLE';
  if (score >= 50) return 'BLUE';
  if (score >= 25) return 'GREEN';
  return 'GREY';
}

/**
 * Class- and level-normalized historical median (50th percentile) DPS / HPS baseline
 * calibrated to Hardcore v5.0 combat pacing.
 */
export function computeWclExpectedBaseline(
  role: Role,
  level: number
): { medianDps: number; medianHps: number } {
  const lvlScale = 1 + (Math.max(1, level) - 1) * 0.145 + Math.pow(Math.max(1, level), 1.25) * 0.06;
  if (role === 'HEALER') {
    return {
      medianDps: Math.round(14 * lvlScale),
      medianHps: Math.round(52 * lvlScale),
    };
  }
  if (role === 'TANK') {
    return {
      medianDps: Math.round(36 * lvlScale),
      medianHps: Math.round(12 * lvlScale),
    };
  }
  return {
    medianDps: Math.round(56 * lvlScale),
    medianHps: Math.round(4 * lvlScale),
  };
}

/**
 * Smooth logistic curve mapping observed performance ratio against median into 0..100 WCL percentile.
 * ratio = 1.0 -> 50 parse; 1.45 -> ~82 parse; 1.85 -> ~95 parse; 2.25+ -> 99..100 parse.
 */
export function computeWclParsePercentile(
  observed: number,
  median: number,
  deaths: number,
  interrupts: number
): number {
  if (observed <= 0 || median <= 0) return 0;
  const ratio = observed / median;
  const z = (ratio - 1.0) * 3.1;
  const raw = 100 / (1 + Math.exp(-z));
  // Reward clean execution (interrupts) and penalize deaths
  const executionBonus = Math.min(6, interrupts * 2.5);
  const deathPenalty = deaths * 18;
  return Math.max(1, Math.min(100, Math.round(raw + executionBonus - deathPenalty)));
}

export class DawnLogsTracker {
  private encounterSeq = 1;
  private activeId = 'log_1';
  private activeName = 'Goldbrook Shire Patrol';
  private activeMode: DawnLogsEncounterReport['mode'] = 'FIELD';
  private activeKeystoneLevel: number | undefined = undefined;
  private startTick = 0;
  private lastTick = 0;
  private units: Map<string, ActiveUnitAccumulator> = new Map();
  private deathRecaps: HeroDeathRecap[] = [];
  private timeline: EncounterReplayFrame[] = [];
  private archivedReports: DawnLogsEncounterReport[] = [];

  // Per-second sliding counters for timeline scrubber
  private secDamage = 0;
  private secHeal = 0;
  private secDeaths = 0;
  private secInterrupts = 0;

  public startEncounter(
    name: string,
    mode: DawnLogsEncounterReport['mode'],
    tick: number,
    party: UnitState[],
    keystoneLevel?: number
  ): void {
    this.encounterSeq += 1;
    this.activeId = `log_${this.encounterSeq}_${tick}`;
    this.activeName = name;
    this.activeMode = mode;
    this.activeKeystoneLevel = keystoneLevel;
    this.startTick = tick;
    this.lastTick = tick;
    this.units.clear();
    this.deathRecaps = [];
    this.timeline = [];
    this.secDamage = 0;
    this.secHeal = 0;
    this.secDeaths = 0;
    this.secInterrupts = 0;

    for (const hero of party) {
      this.ensureUnit(hero);
    }
  }

  private ensureUnit(hero: UnitState): ActiveUnitAccumulator {
    let acc = this.units.get(hero.id);
    if (!acc) {
      acc = {
        unitId: hero.id,
        unitName: hero.name,
        classId: hero.classId ?? 'DAWNBRINGER',
        role: hero.role,
        level: hero.level,
        totalDamage: 0,
        totalHealing: 0,
        effectiveHealing: 0,
        damageTaken: 0,
        interrupts: 0,
        deaths: 0,
        hits: 0,
        crits: 0,
        misses: 0,
        glancings: 0,
        crushingBlowsTaken: 0,
        recentIncoming: [],
      };
      this.units.set(hero.id, acc);
    } else {
      acc.level = hero.level;
      acc.unitName = hero.name;
    }
    return acc;
  }

  public recordEvents(
    tick: number,
    events: SimEvent[],
    party: UnitState[],
    enemies: UnitState[]
  ): void {
    this.lastTick = tick;
    const partyById = new Map<string, UnitState>();
    for (const h of party) {
      partyById.set(h.id, h);
      this.ensureUnit(h);
    }

    for (const ev of events) {
      if (ev.type === 'DAMAGE') {
        const srcHero = partyById.get(ev.sourceId);
        if (srcHero) {
          const acc = this.ensureUnit(srcHero);
          if (ev.isMiss || ev.isDodge || ev.isParry) {
            acc.misses += 1;
          } else {
            acc.hits += 1;
            acc.totalDamage += ev.amount;
            this.secDamage += ev.amount;
            if (ev.isCrit) acc.crits += 1;
            if (ev.isGlancing) acc.glancings += 1;
          }
        }
        const tgtHero = partyById.get(ev.targetId);
        if (tgtHero && ev.amount > 0) {
          const acc = this.ensureUnit(tgtHero);
          acc.damageTaken += ev.amount;
          if (ev.isCrushingBlow) acc.crushingBlowsTaken += 1;
          acc.recentIncoming.push({
            tick: ev.tick,
            kind: 'DAMAGE',
            sourceId: ev.sourceId,
            skillName: ev.skillName,
            amount: ev.amount,
            isCrit: ev.isCrit,
            isCrushingBlow: ev.isCrushingBlow,
          });
          if (acc.recentIncoming.length > 16) acc.recentIncoming.shift();
        }
      } else if (ev.type === 'HEAL') {
        const srcHero = partyById.get(ev.sourceId);
        if (srcHero) {
          const acc = this.ensureUnit(srcHero);
          acc.totalHealing += ev.amount;
          acc.effectiveHealing += ev.effectiveAmount;
          this.secHeal += ev.effectiveAmount;
        }
        const tgtHero = partyById.get(ev.targetId);
        if (tgtHero && ev.effectiveAmount > 0) {
          const acc = this.ensureUnit(tgtHero);
          acc.recentIncoming.push({
            tick: ev.tick,
            kind: 'HEAL',
            sourceId: ev.sourceId,
            skillName: ev.skillName,
            amount: ev.effectiveAmount,
            isCrit: ev.isCrit,
          });
          if (acc.recentIncoming.length > 16) acc.recentIncoming.shift();
        }
      } else if (ev.type === 'INTERRUPT') {
        const srcHero = partyById.get(ev.sourceId);
        if (srcHero) {
          const acc = this.ensureUnit(srcHero);
          acc.interrupts += 1;
          this.secInterrupts += 1;
        }
      } else if (ev.type === 'UNIT_DIED' && ev.isPlayer) {
        const deadHero = partyById.get(ev.unitId);
        if (deadHero) {
          const acc = this.ensureUnit(deadHero);
          acc.deaths += 1;
          this.secDeaths += 1;
          const windowEvents: DeathRecapEvent[] = acc.recentIncoming
            .filter((e) => ev.tick - e.tick <= 50) // Last 5.0 seconds
            .map((e) => ({
              tick: e.tick,
              secondsBeforeDeath: Number(((ev.tick - e.tick) / 10).toFixed(1)),
              kind: e.kind,
              sourceId: e.sourceId,
              skillName: e.skillName,
              amount: e.amount,
              isCrit: e.isCrit,
              isCrushingBlow: e.isCrushingBlow,
            }));
          const lastDmg = [...windowEvents].reverse().find((e) => e.kind === 'DAMAGE');
          this.deathRecaps.push({
            unitId: deadHero.id,
            unitName: deadHero.name,
            deathTick: ev.tick,
            killingBlowSkill: lastDmg?.skillName ?? 'Lethal Blow',
            killingBlowAmount: lastDmg?.amount ?? 0,
            events: windowEvents,
          });
        }
      } else if (ev.type === 'WAR_RIG_CANNON_IMPACT' || ev.type === 'WAR_RIG_RAM_KNOCKBACK') {
        const mc = party.find((h) => h.isMainCharacter) ?? party[0];
        if (mc) {
          const acc = this.ensureUnit(mc);
          const dmg = ev.type === 'WAR_RIG_CANNON_IMPACT' ? ev.totalDamage : ev.damage;
          acc.totalDamage += dmg;
          acc.hits += 1;
          this.secDamage += dmg;
        }
      } else if (ev.type === 'CAVALRY_CHARGE' || ev.type === 'PET_BEAST_SOUL') {
        const mc = party.find((h) => h.isMainCharacter) ?? party[0];
        if (mc && ev.totalDamage > 0) {
          const acc = this.ensureUnit(mc);
          acc.totalDamage += ev.totalDamage;
          acc.hits += 1;
          this.secDamage += ev.totalDamage;
        }
      }
    }

    // Record 1-second replay scrubber frame every 10 ticks
    if (tick > this.startTick && (tick - this.startTick) % 10 === 0) {
      const partyAvgHpPct =
        party.length > 0
          ? Math.round(
              (party.reduce((s, h) => s + Math.max(0, h.hp) / Math.max(1, h.maxHp), 0) /
                party.length) *
                100
            )
          : 0;
      const primaryEnemy = enemies.find((e) => e.isBoss && e.hp > 0) ?? enemies.find((e) => e.hp > 0);
      const bossHpPct = primaryEnemy
        ? Math.round((Math.max(0, primaryEnemy.hp) / Math.max(1, primaryEnemy.maxHp)) * 100)
        : 0;
      const activeBossCast = primaryEnemy?.castState ? primaryEnemy.castState.skillName : null;

      this.timeline.push({
        second: Math.round((tick - this.startTick) / 10),
        tick,
        partyAvgHpPct,
        bossHpPct,
        partyDpsInstant: this.secDamage,
        partyHpsInstant: this.secHeal,
        activeBossCast,
        deathsInSecond: this.secDeaths,
        interruptsInSecond: this.secInterrupts,
      });
      if (this.timeline.length > 360) {
        this.timeline.shift();
      }
      this.secDamage = 0;
      this.secHeal = 0;
      this.secDeaths = 0;
      this.secInterrupts = 0;
    }
  }

  public buildCurrentReport(
    outcome: DawnLogsEncounterReport['outcome'] = 'IN_PROGRESS',
    wipeReason?: string | null
  ): DawnLogsEncounterReport {
    const durationSeconds = Math.max(1, Number(((this.lastTick - this.startTick) / 10).toFixed(1)));
    const units: WclUnitPerformance[] = [];
    let totalPartyDamage = 0;
    let totalInterrupts = 0;
    let totalDeaths = 0;

    for (const acc of this.units.values()) {
      const dps = Number((acc.totalDamage / durationSeconds).toFixed(1));
      const hps = Number((acc.effectiveHealing / durationSeconds).toFixed(1));
      const overhealPct =
        acc.totalHealing > 0
          ? Math.round(((acc.totalHealing - acc.effectiveHealing) / acc.totalHealing) * 100)
          : 0;
      const critPct = acc.hits > 0 ? Math.round((acc.crits / acc.hits) * 100) : 0;

      const baseline = computeWclExpectedBaseline(acc.role, acc.level);
      const metricObserved = acc.role === 'HEALER' ? hps : dps;
      const metricMedian = acc.role === 'HEALER' ? baseline.medianHps : baseline.medianDps;
      const parseScore = computeWclParsePercentile(
        metricObserved,
        metricMedian,
        acc.deaths,
        acc.interrupts
      );

      units.push({
        unitId: acc.unitId,
        unitName: acc.unitName,
        classId: acc.classId,
        role: acc.role,
        level: acc.level,
        totalDamage: acc.totalDamage,
        totalHealing: acc.totalHealing,
        effectiveHealing: acc.effectiveHealing,
        overhealPct,
        damageTaken: acc.damageTaken,
        dps,
        hps,
        interrupts: acc.interrupts,
        deaths: acc.deaths,
        hits: acc.hits,
        crits: acc.crits,
        misses: acc.misses,
        glancings: acc.glancings,
        crushingBlowsTaken: acc.crushingBlowsTaken,
        critPct,
        parseScore,
        parseBracket: getWclParseBracket(parseScore),
      });

      totalPartyDamage += acc.totalDamage;
      totalInterrupts += acc.interrupts;
      totalDeaths += acc.deaths;
    }

    units.sort((a, b) => b.parseScore - a.parseScore || b.dps - a.dps);
    const partyAvgParse =
      units.length > 0
        ? Math.round(units.reduce((s, u) => s + u.parseScore, 0) / units.length)
        : 0;

    return {
      id: this.activeId,
      encounterName: this.activeName,
      mode: this.activeMode,
      keystoneLevel: this.activeKeystoneLevel,
      startTick: this.startTick,
      endTick: this.lastTick,
      durationSeconds,
      outcome,
      wipeReason: wipeReason ?? null,
      partyAvgParse,
      partyParseBracket: getWclParseBracket(partyAvgParse),
      totalPartyDamage,
      totalPartyDps: Number((totalPartyDamage / durationSeconds).toFixed(1)),
      totalInterrupts,
      totalDeaths,
      units,
      deathRecaps: [...this.deathRecaps],
      timeline: [...this.timeline],
    };
  }

  public finalizeEncounter(
    outcome: 'KILL' | 'WIPE',
    wipeReason?: string | null
  ): DawnLogsEncounterReport {
    const report = this.buildCurrentReport(outcome, wipeReason);
    if (report.totalPartyDamage > 0 || report.deathRecaps.length > 0) {
      this.archivedReports.unshift(report);
      if (this.archivedReports.length > 8) {
        this.archivedReports.pop();
      }
    }
    return report;
  }

  public getState(): DawnLogsState {
    return {
      activeEncounterId: this.activeId,
      activeEncounterName: this.activeName,
      activeMode: this.activeMode,
      activeKeystoneLevel: this.activeKeystoneLevel,
      startTick: this.startTick,
      lastRecordedTick: this.lastTick,
      currentReport: this.buildCurrentReport('IN_PROGRESS'),
      archivedReports: this.archivedReports.map((r) => ({ ...r })),
    };
  }

  public restoreArchivedReports(reports?: DawnLogsEncounterReport[]): void {
    if (!Array.isArray(reports)) return;
    this.archivedReports = reports.slice(0, 8).map((r) => ({ ...r }));
  }
}
