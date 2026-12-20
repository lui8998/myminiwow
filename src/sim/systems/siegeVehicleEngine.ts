/**
 * Chronicles of Dawnshire (v5.0 Colossus Master Edition)
 * OVERHAUL 2: Dwarven Steam Siege War-Rig Mode (Hotkey [V]).
 *
 * Strictly pure TypeScript — ZERO imports from three, react, window, or document.
 * Runs identically in Web Worker, Node.js (vitest), and headless catch-up simulation.
 */

import type { UnitState } from '../types';

// ============================================================================
// CORE WAR-RIG TYPES & 5-CREW STATION CONTRACTS
// ============================================================================

export type WarRigStationId =
  | 'MAIN_CANNON'
  | 'TWIN_TURRET'
  | 'SHIELD_CHAMBER'
  | 'BOILER_REPAIR'
  | 'LOADER_BAY';

export type WarRigPartId =
  | 'CHASSIS_RAM'
  | 'MAIN_CANNON'
  | 'TURRET_SHIELD'
  | 'STEAM_ENGINE';

export const WAR_RIG_STATIONS: WarRigStationId[] = [
  'MAIN_CANNON',
  'TWIN_TURRET',
  'SHIELD_CHAMBER',
  'BOILER_REPAIR',
  'LOADER_BAY',
];

export const WAR_RIG_PARTS: WarRigPartId[] = [
  'CHASSIS_RAM',
  'MAIN_CANNON',
  'TURRET_SHIELD',
  'STEAM_ENGINE',
];

export const MAX_WAR_RIG_PART_TIER = 5;

export interface WarRigPartMeta {
  id: WarRigPartId;
  nameEn: string;
  nameZh: string;
  descriptionEn: string;
  descriptionZh: string;
  /** Visual 3D attachment tier identifiers consumed by Gate 5 Ultra-3D Garage & Battlefield Rig. */
  visualTierIds: [string, string, string, string, string];
}

export const WAR_RIG_PART_CATALOG: Record<WarRigPartId, WarRigPartMeta> = {
  CHASSIS_RAM: {
    id: 'CHASSIS_RAM',
    nameEn: 'Ironclad Hull & Spiked Ram',
    nameZh: '铁甲车体与尖刺撞角',
    descriptionEn: 'Reinforces hull integrity, ramming crush damage, and enemy knockback impulse.',
    descriptionZh: '提升战车装甲耐久、冲撞碾压伤害与撞飞击退距离。',
    visualTierIds: [
      'ram_timber_iron',
      'ram_riveted_plow',
      'ram_serrated_dozer',
      'ram_runed_steam_plow',
      'ram_colossus_dread_blade',
    ],
  },
  MAIN_CANNON: {
    id: 'MAIN_CANNON',
    nameEn: 'Dwarven Siege Mortar',
    nameZh: '矮人重型攻城主炮',
    descriptionEn: 'Upgrades main cannon AoE blast damage, crater radius, and shell reload cadence.',
    descriptionZh: '强化主炮高爆范围伤害、弹坑半径与装填速度。',
    visualTierIds: [
      'cannon_bronze_tube',
      'cannon_iron_howitzer',
      'cannon_twin_breech',
      'cannon_blueiron_rail',
      'cannon_titan_siege_bertha',
    ],
  },
  TURRET_SHIELD: {
    id: 'TURRET_SHIELD',
    nameEn: 'Twin Sponsons & Runic Shield Dome',
    nameZh: '双联副炮塔与符文护盾舱',
    descriptionEn: 'Boosts rapid-fire anti-infantry turrets and regenerative Arcane Aegis barrier.',
    descriptionZh: '强化双联副炮塔射速火力与自动回复的奥术护盾值。',
    visualTierIds: [
      'turret_single_pintle',
      'turret_twin_repeating',
      'turret_brass_gatling',
      'turret_runic_dome_sponsons',
      'turret_aegis_arc_pylons',
    ],
  },
  STEAM_ENGINE: {
    id: 'STEAM_ENGINE',
    nameEn: 'Blue-Iron Steam Boiler',
    nameZh: '蓝铁蒸汽锅炉引擎',
    descriptionEn: 'Increases top speed, Blue-Iron fuel tank capacity, efficiency, and boiler cooling.',
    descriptionZh: '提升最高航速、蓝铁燃料容量、燃效以及锅炉散热速率。',
    visualTierIds: [
      'engine_coal_furnace',
      'engine_dual_piston',
      'engine_blueiron_turbine',
      'engine_supercharged_stacks',
      'engine_colossus_reactor',
    ],
  },
};

export interface WarRigDerivedSpecs {
  maxHullHp: number;
  maxShieldHp: number;
  shieldRegenPerTick: number;
  hullRepairPerTick: number;
  maxFuel: number;
  fuelBurnPerSecondDrive: number;
  maxSpeedUps: number; // world-units per second
  maxSpeedPerTick: number; // @ 10Hz
  ramSpeedUps: number;
  ramDamageBase: number;
  ramKnockbackUnits: number;
  mainCannonDamageBase: number;
  mainCannonRadius: number;
  mainCannonCooldownTicks: number;
  twinTurretDamageBase: number;
  twinTurretIntervalTicks: number;
  boilerCoolPerTick: number;
  visualAttachments: Record<WarRigPartId, string>;
}

export interface WarRigState {
  /** Whether the 5-man warband is currently mounted inside the Siege War-Rig ([V]). */
  deployed: boolean;
  /** World-space chassis position & orientation. */
  pos: { x: number; z: number };
  facingRad: number;
  /** Current linear velocity (world-units/sec) with authentic heavy inertia. */
  speedUps: number;
  /** Hull integrity & Runic Shield Barrier. */
  hullHp: number;
  maxHullHp: number;
  shieldHp: number;
  maxShieldHp: number;
  /** Blue-Iron Fuel gauge & reserve fuel cells collected from enemies/missions. */
  fuel: number;
  maxFuel: number;
  blueIronFuelCells: number;
  /** Boiler steam pressure (0..100). Hits 100 -> overheated lockout for 3s. */
  boilerHeat: number;
  overheatedTicks: number;
  /** Active ability & collision cooldowns (10Hz ticks). */
  mainCannonCooldownTicks: number;
  twinTurretTimerTicks: number;
  ramCooldownTicks: number;
  ramBurstTicks: number;
  steamVentCooldownTicks: number;
  /** Respawn/field-rebuild lockout after hull destruction. */
  rebuildCooldownTicks: number;
  /** 5-Crew station mapping: station -> hero unitId (or null). */
  crewAssignments: Record<WarRigStationId, string | null>;
  /** Garage 4-part upgrade levels (1..5). */
  upgrades: Record<WarRigPartId, number>;
  /** Lifetime telemetry stats. */
  totalRamKnockbacks: number;
  totalCannonVolleys: number;
  totalDamageAbsorbedByHull: number;
}

// ============================================================================
// INITIALIZATION, NORMALIZATION & CREW AUTO-ASSIGNMENT
// ============================================================================

export function assignDefaultCrewStations(party: UnitState[]): Record<WarRigStationId, string | null> {
  const result: Record<WarRigStationId, string | null> = {
    MAIN_CANNON: null,
    TWIN_TURRET: null,
    SHIELD_CHAMBER: null,
    BOILER_REPAIR: null,
    LOADER_BAY: null,
  };
  const unassigned = [...party];

  const claim = (station: WarRigStationId, predicate: (u: UnitState) => boolean): void => {
    const idx = unassigned.findIndex(predicate);
    if (idx >= 0) {
      result[station] = unassigned[idx].id;
      unassigned.splice(idx, 1);
    }
  };

  // Priority role fit:
  // 1. BOILER_REPAIR -> Healer (Cleric / Dawnbringer heal spec)
  claim('BOILER_REPAIR', (u) => u.role === 'HEALER' || u.classId === 'CLERIC');
  // 2. SHIELD_CHAMBER -> Tank (Vanguard / Dawnbringer)
  claim('SHIELD_CHAMBER', (u) => u.role === 'TANK' || u.classId === 'VANGUARD' || u.classId === 'DAWNBRINGER');
  // 3. MAIN_CANNON -> Main Character or heavy burst caster/DPS
  claim('MAIN_CANNON', (u) => Boolean(u.isMainCharacter) || u.classId === 'ARCANIST');
  // 4. TWIN_TURRET -> Ranged/agile DPS (Wildstalker / Shadowblade)
  claim('TWIN_TURRET', (u) => u.classId === 'WILDSTALKER' || u.classId === 'SHADOWBLADE' || u.role === 'DPS');
  // 5. LOADER_BAY -> Remaining hero
  claim('LOADER_BAY', () => true);

  // Fill any empty station with remaining unassigned heroes
  for (const st of WAR_RIG_STATIONS) {
    if (!result[st] && unassigned.length > 0) {
      result[st] = unassigned.shift()!.id;
    }
  }

  return result;
}

export function createInitialWarRigState(party: UnitState[] = []): WarRigState {
  const upgrades: Record<WarRigPartId, number> = {
    CHASSIS_RAM: 1,
    MAIN_CANNON: 1,
    TURRET_SHIELD: 1,
    STEAM_ENGINE: 1,
  };
  const crew = assignDefaultCrewStations(party);
  const specs = computeWarRigSpecs(upgrades, party, crew);

  return {
    deployed: false,
    pos: { x: -3.2, z: 0 },
    facingRad: 0,
    speedUps: 0,
    hullHp: specs.maxHullHp,
    maxHullHp: specs.maxHullHp,
    shieldHp: specs.maxShieldHp,
    maxShieldHp: specs.maxShieldHp,
    fuel: specs.maxFuel,
    maxFuel: specs.maxFuel,
    blueIronFuelCells: 3, // Start with 3 Blue-Iron Fuel Cells in reserve
    boilerHeat: 0,
    overheatedTicks: 0,
    mainCannonCooldownTicks: 0,
    twinTurretTimerTicks: 8,
    ramCooldownTicks: 0,
    ramBurstTicks: 0,
    steamVentCooldownTicks: 0,
    rebuildCooldownTicks: 0,
    crewAssignments: crew,
    upgrades,
    totalRamKnockbacks: 0,
    totalCannonVolleys: 0,
    totalDamageAbsorbedByHull: 0,
  };
}

export function normalizeWarRigState(
  raw: Partial<WarRigState> | null | undefined,
  party: UnitState[],
): WarRigState {
  const def = createInitialWarRigState(party);
  if (!raw) return def;

  const upgrades: Record<WarRigPartId, number> = {
    CHASSIS_RAM: clampTier(raw.upgrades?.CHASSIS_RAM ?? 1),
    MAIN_CANNON: clampTier(raw.upgrades?.MAIN_CANNON ?? 1),
    TURRET_SHIELD: clampTier(raw.upgrades?.TURRET_SHIELD ?? 1),
    STEAM_ENGINE: clampTier(raw.upgrades?.STEAM_ENGINE ?? 1),
  };

  const validIds = new Set(party.map((p) => p.id));
  const crew: Record<WarRigStationId, string | null> = { ...def.crewAssignments };
  if (raw.crewAssignments) {
    const used = new Set<string>();
    for (const st of WAR_RIG_STATIONS) {
      const uid = raw.crewAssignments[st];
      if (uid && validIds.has(uid) && !used.has(uid)) {
        crew[st] = uid;
        used.add(uid);
      } else {
        crew[st] = null;
      }
    }
    // Re-populate any empty stations if party has unassigned heroes
    const missingHeroes = party.filter((p) => !used.has(p.id));
    for (const st of WAR_RIG_STATIONS) {
      if (!crew[st] && missingHeroes.length > 0) {
        crew[st] = missingHeroes.shift()!.id;
      }
    }
  }

  const specs = computeWarRigSpecs(upgrades, party, crew);

  return {
    deployed: Boolean(raw.deployed),
    pos: {
      x: typeof raw.pos?.x === 'number' ? raw.pos.x : def.pos.x,
      z: typeof raw.pos?.z === 'number' ? raw.pos.z : def.pos.z,
    },
    facingRad: typeof raw.facingRad === 'number' ? raw.facingRad : 0,
    speedUps: Math.max(0, Number(raw.speedUps ?? 0)),
    hullHp: Math.max(0, Math.min(specs.maxHullHp, Math.round(raw.hullHp ?? specs.maxHullHp))),
    maxHullHp: specs.maxHullHp,
    shieldHp: Math.max(0, Math.min(specs.maxShieldHp, Math.round(raw.shieldHp ?? specs.maxShieldHp))),
    maxShieldHp: specs.maxShieldHp,
    fuel: Math.max(0, Math.min(specs.maxFuel, Number(raw.fuel ?? specs.maxFuel))),
    maxFuel: specs.maxFuel,
    blueIronFuelCells: Math.max(0, Math.floor(raw.blueIronFuelCells ?? def.blueIronFuelCells)),
    boilerHeat: Math.max(0, Math.min(100, Number(raw.boilerHeat ?? 0))),
    overheatedTicks: Math.max(0, Math.floor(raw.overheatedTicks ?? 0)),
    mainCannonCooldownTicks: Math.max(0, Math.floor(raw.mainCannonCooldownTicks ?? 0)),
    twinTurretTimerTicks: Math.max(0, Math.floor(raw.twinTurretTimerTicks ?? 8)),
    ramCooldownTicks: Math.max(0, Math.floor(raw.ramCooldownTicks ?? 0)),
    ramBurstTicks: Math.max(0, Math.floor(raw.ramBurstTicks ?? 0)),
    steamVentCooldownTicks: Math.max(0, Math.floor(raw.steamVentCooldownTicks ?? 0)),
    rebuildCooldownTicks: Math.max(0, Math.floor(raw.rebuildCooldownTicks ?? 0)),
    crewAssignments: crew,
    upgrades,
    totalRamKnockbacks: Math.max(0, Math.floor(raw.totalRamKnockbacks ?? 0)),
    totalCannonVolleys: Math.max(0, Math.floor(raw.totalCannonVolleys ?? 0)),
    totalDamageAbsorbedByHull: Math.max(0, Math.floor(raw.totalDamageAbsorbedByHull ?? 0)),
  };
}

function clampTier(val: number): number {
  return Math.max(1, Math.min(MAX_WAR_RIG_PART_TIER, Math.floor(val)));
}

// ============================================================================
// DERIVED STATS FROM 4 GARAGE UPGRADES + 5 CREW MEMBERS
// ============================================================================

export function computeWarRigSpecs(
  upgrades: Record<WarRigPartId, number>,
  party: UnitState[],
  crewAssignments: Record<WarRigStationId, string | null>,
): WarRigDerivedSpecs {
  const byId = new Map<string, UnitState>();
  for (const u of party) byId.set(u.id, u);

  const avgLevel =
    party.length > 0
      ? party.reduce((s, u) => s + u.level, 0) / party.length
      : 1;

  const tChassis = clampTier(upgrades.CHASSIS_RAM);
  const tCannon = clampTier(upgrades.MAIN_CANNON);
  const tTurret = clampTier(upgrades.TURRET_SHIELD);
  const tEngine = clampTier(upgrades.STEAM_ENGINE);

  const gunner = crewAssignments.MAIN_CANNON ? byId.get(crewAssignments.MAIN_CANNON) : undefined;
  const turretCrew = crewAssignments.TWIN_TURRET ? byId.get(crewAssignments.TWIN_TURRET) : undefined;
  const shieldCrew = crewAssignments.SHIELD_CHAMBER ? byId.get(crewAssignments.SHIELD_CHAMBER) : undefined;
  const boilerCrew = crewAssignments.BOILER_REPAIR ? byId.get(crewAssignments.BOILER_REPAIR) : undefined;
  const loaderCrew = crewAssignments.LOADER_BAY ? byId.get(crewAssignments.LOADER_BAY) : undefined;

  // Crew bonuses scale authentically with assigned heroes' live stats
  const gunnerPower = gunner
    ? gunner.computedStats.strength * 2.1 + gunner.computedStats.intellect * 2.1 + gunner.weaponDamage * 1.4
    : 20;
  const turretPower = turretCrew
    ? turretCrew.computedStats.agility * 1.8 + turretCrew.computedStats.strength * 1.2 + turretCrew.weaponDamage
    : 16;
  const shieldPower = shieldCrew
    ? shieldCrew.computedStats.stamina * 8 + shieldCrew.computedStats.intellect * 10 + shieldCrew.computedStats.armor * 0.45
    : 120;
  const boilerPower = boilerCrew
    ? boilerCrew.computedStats.spirit * 1.8 + boilerCrew.computedStats.intellect * 1.5
    : 18;
  const loaderSpeedBonus = loaderCrew
    ? Math.min(0.32, 0.08 + (loaderCrew.computedStats.agility + loaderCrew.computedStats.strength) * 0.0025)
    : 0;

  const maxHullHp = Math.round(
    (950 + avgLevel * 240 + party.reduce((s, h) => s + h.maxHp, 0) * 0.48) *
      (1 + (tChassis - 1) * 0.28),
  );
  const maxShieldHp = Math.round((340 + avgLevel * 75 + shieldPower) * (1 + (tTurret - 1) * 0.3));
  const shieldRegenPerTick = Number(
    ((maxShieldHp * 0.012 + (shieldCrew ? 4.5 : 1.0)) * (1 + (tTurret - 1) * 0.16)).toFixed(2),
  );
  const hullRepairPerTick = Number(
    ((boilerCrew ? 5.5 + boilerPower * 0.18 : 0.8) * (1 + (tEngine - 1) * 0.15)).toFixed(2),
  );

  const maxFuel = 100 + (tEngine - 1) * 30; // 100 -> 220 Blue-Iron fuel
  const fuelBurnPerSecondDrive = Number(
    Math.max(0.8, 2.2 - (tEngine - 1) * 0.25 - (loaderCrew ? 0.18 : 0)).toFixed(2),
  );

  // Authentic weighty speed: 7.4 u/s base (faster than 5.2 u/s foot run, heavy momentum) up to 10.6 u/s
  const maxSpeedUps = Number((7.4 + (tEngine - 1) * 0.8).toFixed(2));
  const ramSpeedUps = Number((maxSpeedUps * 1.48).toFixed(2));

  const mainCannonDamageBase = Math.round(
    (115 + avgLevel * 28 + gunnerPower * 1.35) * (1 + (tCannon - 1) * 0.28),
  );
  const mainCannonRadius = Number((3.4 + (tCannon - 1) * 0.45).toFixed(2));
  const baseReloadTicks = Math.max(24, 48 - (tCannon - 1) * 4);
  const mainCannonCooldownTicks = Math.max(18, Math.round(baseReloadTicks * (1 - loaderSpeedBonus)));

  const twinTurretDamageBase = Math.round(
    (28 + avgLevel * 8 + turretPower * 0.55) * (1 + (tTurret - 1) * 0.24),
  );
  const twinTurretIntervalTicks = Math.max(6, Math.round((13 - (tTurret - 1) * 1.2) * (1 - loaderSpeedBonus * 0.4)));

  const ramDamageBase = Math.round(
    (95 + avgLevel * 24 + (tChassis - 1) * 48) * (1 + (tEngine - 1) * 0.1),
  );
  const ramKnockbackUnits = Number((3.4 + (tChassis - 1) * 0.55).toFixed(2));
  const boilerCoolPerTick = Number(
    (0.85 + (boilerCrew ? 0.55 : 0) + (tEngine - 1) * 0.22).toFixed(2),
  );

  return {
    maxHullHp,
    maxShieldHp,
    shieldRegenPerTick,
    hullRepairPerTick,
    maxFuel,
    fuelBurnPerSecondDrive,
    maxSpeedUps,
    maxSpeedPerTick: maxSpeedUps / 10,
    ramSpeedUps,
    ramDamageBase,
    ramKnockbackUnits,
    mainCannonDamageBase,
    mainCannonRadius,
    mainCannonCooldownTicks,
    twinTurretDamageBase,
    twinTurretIntervalTicks,
    boilerCoolPerTick,
    visualAttachments: {
      CHASSIS_RAM: WAR_RIG_PART_CATALOG.CHASSIS_RAM.visualTierIds[tChassis - 1],
      MAIN_CANNON: WAR_RIG_PART_CATALOG.MAIN_CANNON.visualTierIds[tCannon - 1],
      TURRET_SHIELD: WAR_RIG_PART_CATALOG.TURRET_SHIELD.visualTierIds[tTurret - 1],
      STEAM_ENGINE: WAR_RIG_PART_CATALOG.STEAM_ENGINE.visualTierIds[tEngine - 1],
    },
  };
}

// ============================================================================
// GARAGE UPGRADE ECONOMY, FUEL & HULL REPAIR FORMULAS
// ============================================================================

export function getWarRigUpgradeCost(currentTier: number): { gold: number; arcaneDust: number } | null {
  const t = Math.floor(currentTier);
  if (t >= MAX_WAR_RIG_PART_TIER) return null;
  // Progressive Classic gold + arcane dust sink: Tier 1->2 (90g/6d) ... Tier 4->5 (720g/48d)
  const gold = Math.round(90 * Math.pow(2.0, t - 1));
  const arcaneDust = Math.round(6 * Math.pow(2.0, t - 1));
  return { gold, arcaneDust };
}

export function getWarRigHullRepairCost(warRig: WarRigState): number {
  const missing = Math.max(0, warRig.maxHullHp - warRig.hullHp);
  if (missing <= 0) return 0;
  return Math.max(4, Math.ceil((missing / Math.max(1, warRig.maxHullHp)) * 45));
}

export function getWarRigFuelGoldCost(warRig: WarRigState): number {
  const missing = Math.max(0, warRig.maxFuel - warRig.fuel);
  if (missing <= 0) return 0;
  return Math.max(3, Math.ceil(missing * 0.28));
}

// ============================================================================
// MOMENTUM PHYSICS, RAMMING KNOCKBACK & HULL DAMAGE ROUTING
// ============================================================================

export interface WarRigMotionResult {
  movedDist: number;
  fuelBurned: number;
  isLowFuelLimp: boolean;
}

/**
 * Steps heavy Dwarven War-Rig inertia physics for 1 deterministic 10Hz tick (0.1s).
 * Smoothly accelerates/decelerates with real mass & turning inertia.
 */
export function stepWarRigPhysicsTick(
  warRig: WarRigState,
  specs: WarRigDerivedSpecs,
  desiredDir: { dx: number; dz: number } | null,
): WarRigMotionResult {
  const isLowFuelLimp = warRig.fuel <= 0.01;
  const isRamming = warRig.ramBurstTicks > 0 && !isLowFuelLimp;
  const targetMaxSpeed = isLowFuelLimp
    ? specs.maxSpeedUps * 0.35
    : isRamming
      ? specs.ramSpeedUps
      : specs.maxSpeedUps;

  const hasMoveIntent = Boolean(desiredDir && Math.hypot(desiredDir.dx, desiredDir.dz) > 0.05);

  if (hasMoveIntent && desiredDir) {
    const desiredHeading = Math.atan2(desiredDir.dz, desiredDir.dx);
    // Heavy vehicle turn rate (max 0.28 rad per 0.1s tick = ~160 deg/s)
    let angleDiff = desiredHeading - warRig.facingRad;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    const maxTurn = isRamming ? 0.18 : 0.28;
    warRig.facingRad += Math.max(-maxTurn, Math.min(maxTurn, angleDiff));

    // Heavy momentum acceleration (4.2 u/s^2 normal, 9.5 u/s^2 during Steam Ram)
    const accelPerTick = isRamming ? 0.95 : 0.42;
    if (warRig.speedUps < targetMaxSpeed) {
      warRig.speedUps = Math.min(targetMaxSpeed, warRig.speedUps + accelPerTick);
    } else {
      warRig.speedUps = Math.max(targetMaxSpeed, warRig.speedUps - 0.5);
    }
  } else {
    // Heavy braking / rolling deceleration
    warRig.speedUps = Math.max(0, warRig.speedUps - 0.65);
  }

  const movedDist = warRig.speedUps / 10; // 10Hz tick
  if (movedDist > 0.001) {
    warRig.pos.x = Math.max(-8.4, Math.min(8.4, warRig.pos.x + Math.cos(warRig.facingRad) * movedDist));
    warRig.pos.z = Math.max(-8.4, Math.min(8.4, warRig.pos.z + Math.sin(warRig.facingRad) * movedDist));
  }

  let fuelBurned = 0;
  if (!isLowFuelLimp && (movedDist > 0.01 || isRamming)) {
    const speedRatio = Math.min(1.5, warRig.speedUps / Math.max(1, specs.maxSpeedUps));
    fuelBurned = (specs.fuelBurnPerSecondDrive / 10) * (0.35 + speedRatio * 0.65) * (isRamming ? 1.8 : 1.0);
    warRig.fuel = Math.max(0, Number((warRig.fuel - fuelBurned).toFixed(3)));
  }

  return { movedDist, fuelBurned, isLowFuelLimp };
}

/**
 * Applies physical ramming knockback displacement to an enemy struck by the War-Rig's Spiked Plow.
 * Bosses resist 75% of knockback impulse; standard mobs get launched backwards!
 */
export function computeRamKnockbackPosition(
  warRigPos: { x: number; z: number },
  enemyPos: { x: number; z: number },
  facingRad: number,
  knockbackUnits: number,
  isBoss: boolean,
): { newX: number; newZ: number; displacedUnits: number } {
  const effKnockback = isBoss ? knockbackUnits * 0.25 : knockbackUnits;
  let dirX = enemyPos.x - warRigPos.x;
  let dirZ = enemyPos.z - warRigPos.z;
  const len = Math.hypot(dirX, dirZ);
  if (len < 0.05) {
    dirX = Math.cos(facingRad);
    dirZ = Math.sin(facingRad);
  } else {
    dirX /= len;
    dirZ /= len;
    // Blend 60% chassis forward momentum + 40% radial push so enemies scatter naturally off the plow
    dirX = dirX * 0.4 + Math.cos(facingRad) * 0.6;
    dirZ = dirZ * 0.4 + Math.sin(facingRad) * 0.6;
    const norm = Math.hypot(dirX, dirZ) || 1;
    dirX /= norm;
    dirZ /= norm;
  }

  const newX = Math.max(-8.6, Math.min(8.6, enemyPos.x + dirX * effKnockback));
  const newZ = Math.max(-8.6, Math.min(8.6, enemyPos.z + dirZ * effKnockback));
  const displacedUnits = Number(Math.hypot(newX - enemyPos.x, newZ - enemyPos.z).toFixed(2));
  return { newX, newZ, displacedUnits };
}

/**
 * Routes incoming enemy damage against the deployed War-Rig through Shield Dome -> Ironclad Hull.
 */
export function absorbWarRigDamage(
  warRig: WarRigState,
  rawDamage: number,
): { shieldAbsorbed: number; hullDamage: number; destroyed: boolean } {
  const dmg = Math.max(1, Math.round(rawDamage));
  const shieldAbsorbed = Math.min(warRig.shieldHp, dmg);
  warRig.shieldHp = Math.max(0, Math.round(warRig.shieldHp - shieldAbsorbed));
  const remaining = dmg - shieldAbsorbed;
  const hullDamage = Math.min(warRig.hullHp, remaining);
  warRig.hullHp = Math.max(0, Math.round(warRig.hullHp - hullDamage));
  warRig.totalDamageAbsorbedByHull += shieldAbsorbed + hullDamage;
  return {
    shieldAbsorbed,
    hullDamage,
    destroyed: warRig.hullHp <= 0,
  };
}

/**
 * Reassigns a hero to a chosen War-Rig crew station, swapping cleanly if another hero occupied it.
 */
export function reassignCrewStation(
  crew: Record<WarRigStationId, string | null>,
  unitId: string,
  targetStation: WarRigStationId,
): Record<WarRigStationId, string | null> {
  const next = { ...crew };
  let previousStation: WarRigStationId | null = null;
  for (const st of WAR_RIG_STATIONS) {
    if (next[st] === unitId) {
      previousStation = st;
      break;
    }
  }
  const displacedId = next[targetStation];
  next[targetStation] = unitId;
  if (previousStation && previousStation !== targetStation) {
    next[previousStation] = displacedId ?? null;
  }
  return next;
}
