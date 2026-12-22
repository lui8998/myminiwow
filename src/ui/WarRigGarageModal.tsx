import React from 'react';
import { Cog, Flame, Fuel, Shield, Users, Wrench, X } from 'lucide-react';
import { localizeHeroName } from '../i18n/locale';
import {
  getWarRigFuelGoldCost,
  getWarRigHullRepairCost,
  getWarRigUpgradeCost,
  MAX_WAR_RIG_PART_TIER,
  WAR_RIG_PART_CATALOG,
  WAR_RIG_PARTS,
  WAR_RIG_STATIONS,
  type WarRigPartId,
  type WarRigStationId,
} from '../sim/systems/siegeVehicleEngine';
import { useGameStore } from '../store/useGameStore';

const STATION_META: Record<
  WarRigStationId,
  { nameEn: string; nameZh: string; bonusEn: string; bonusZh: string }
> = {
  MAIN_CANNON: {
    nameEn: 'Driver & Main Siege Cannon',
    nameZh: '驾驶位与重型主炮',
    bonusEn: 'Scales Main Cannon blast & steering power',
    bonusZh: '强化重型主炮炮击威力与车体操控',
  },
  TWIN_TURRET: {
    nameEn: 'Dorsal Twin Turret',
    nameZh: '背部双联防空副炮',
    bonusEn: 'Auto-fires rapid anti-infantry volleys',
    bonusZh: '360° 自动扫射周围杂兵与翼侧目标',
  },
  SHIELD_CHAMBER: {
    nameEn: 'Arcane Aegis Core',
    nameZh: '奥术护盾核心舱',
    bonusEn: 'Projects & regenerates energy shield dome',
    bonusZh: '投射并持续回复能量护盾穹顶',
  },
  BOILER_REPAIR: {
    nameEn: 'Boiler & Hull Welder',
    nameZh: '蒸汽锅炉维修位',
    bonusEn: 'Passively welds hull & cools boiler heat',
    bonusZh: '战斗中自动焊接车体装甲并加速散热',
  },
  LOADER_BAY: {
    nameEn: 'Pyrite Munitions Loader',
    nameZh: '硫磺弹药装填位',
    bonusEn: 'Accelerates cannon reload & fuel efficiency',
    bonusZh: '缩短主炮装填冷却并降低蓝铁燃料消耗',
  },
};

export const WarRigGarageModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const toggleWarRigMode = useGameStore((s) => s.toggleWarRigMode);
  const upgradeWarRigPart = useGameStore((s) => s.upgradeWarRigPart);
  const refuelWarRig = useGameStore((s) => s.refuelWarRig);
  const repairWarRigHull = useGameStore((s) => s.repairWarRigHull);
  const assignWarRigCrewSeat = useGameStore((s) => s.assignWarRigCrewSeat);

  if (activeModal !== 'WAR_RIG_GARAGE' || !snapshot) return null;

  const { warRig, warRigSpecs, party } = snapshot;
  const hullRepairCost = getWarRigHullRepairCost(warRig);
  const fuelGoldCost = getWarRigFuelGoldCost(warRig);
  const avgTier = (
    (warRig.upgrades.CHASSIS_RAM +
      warRig.upgrades.MAIN_CANNON +
      warRig.upgrades.TURRET_SHIELD +
      warRig.upgrades.STEAM_ENGINE) /
    4
  ).toFixed(1);

  return (
    <div
      data-testid="war-rig-garage-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="mmo-panel rounded w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden border-2 border-[#c89b3c] bg-[#0e111a]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 bg-[#151822] border-b border-[#c89b3c]/35">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f0d078] flex items-center gap-2">
              <Cog className="w-5 h-5 text-[#f59e0b]" />
              <span>
                {lang === 'zh'
                  ? '矮人蒸汽攻城战车改装车库'
                  : 'Ironforge Steam War-Rig Garage'}
              </span>
            </h2>
            <p className="text-xs text-[#b4ab97] mt-0.5 font-mono-nums">
              {lang === 'zh'
                ? `${avgTier}阶 攻城战车 · 蓝铁燃料电池 ${warRig.blueIronFuelCells} · 金币 ${snapshot.gold}金 · 奥术之尘 ${snapshot.arcaneDust}`
                : `Mk.${avgTier} Siege Juggernaut · Fuel Cells ${warRig.blueIronFuelCells} · ${snapshot.gold}g · ${snapshot.arcaneDust} Dust`}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="garage-deploy-rig-btn"
              onClick={() => toggleWarRigMode()}
              className={`px-3.5 py-1.5 rounded text-xs font-bold whitespace-nowrap cursor-pointer border ${
                warRig.deployed
                  ? 'bg-[#7c2d12] border-[#f97316] text-[#fef08a] hover:bg-[#9a3412]'
                  : 'bg-[#c89b3c] border-[#f0d078] text-[#0c0e14] hover:bg-[#ddb14d]'
              }`}
            >
              {warRig.deployed
                ? lang === 'zh'
                  ? '退出战车 [V]'
                  : 'Disembark [V]'
                : lang === 'zh'
                ? '全员登车 [V]'
                : 'Board War-Rig [V]'}
            </button>
            <button
              type="button"
              aria-label="Close War-Rig Garage"
              onClick={() => setActiveModal(null)}
              className="p-1.5 rounded bg-[#1c2130] text-[#cfc7b4] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Telemetry & Field Maintenance Strip */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-[#131722] border border-white/10 rounded p-3.5">
            <div>
              <div className="text-[11px] text-[#a59d8b]">
                {lang === 'zh' ? '车体装甲' : 'Hull Integrity'}
              </div>
              <div className="font-mono-nums text-base font-bold text-[#4ade80]">
                {Math.round(warRig.hullHp)} / {Math.round(warRig.maxHullHp)}
              </div>
              <button
                type="button"
                data-testid="garage-repair-hull-btn"
                disabled={hullRepairCost <= 0 || snapshot.gold < hullRepairCost}
                onClick={() => repairWarRigHull()}
                className="mt-1.5 px-2.5 py-1 rounded text-[11px] font-semibold bg-[#1e293b] hover:bg-[#334155] text-[#e2e8f0] disabled:opacity-40 cursor-pointer flex items-center gap-1 whitespace-nowrap"
              >
                <Wrench className="w-3 h-3" />
                <span>
                  {hullRepairCost <= 0
                    ? lang === 'zh'
                      ? '满耐久'
                      : 'Full Hull'
                    : lang === 'zh'
                    ? `焊接修复 (${hullRepairCost}金)`
                    : `Weld Hull (${hullRepairCost}g)`}
                </span>
              </button>
            </div>

            <div>
              <div className="text-[11px] text-[#a59d8b]">
                {lang === 'zh' ? '奥术能量护盾' : 'Arcane Aegis Shield'}
              </div>
              <div className="font-mono-nums text-base font-bold text-[#38bdf8]">
                {Math.round(warRig.shieldHp)} / {Math.round(warRig.maxShieldHp)}
              </div>
              <div className="text-[11px] text-[#94a3b8] font-mono-nums mt-1">
                +{(warRigSpecs.shieldRegenPerTick * 10).toFixed(0)} {lang === 'zh' ? '/ 秒' : '/ s'}
              </div>
            </div>

            <div>
              <div className="text-[11px] text-[#a59d8b]">
                {lang === 'zh' ? '蓝铁燃料槽' : 'Blue-Iron Fuel'}
              </div>
              <div className="font-mono-nums text-base font-bold text-[#60a5fa]">
                {Math.round(warRig.fuel)} / {Math.round(warRig.maxFuel)}
              </div>
              <button
                type="button"
                data-testid="garage-refuel-btn"
                disabled={warRig.fuel >= warRig.maxFuel || (warRig.blueIronFuelCells <= 0 && snapshot.gold < fuelGoldCost)}
                onClick={() => refuelWarRig(true)}
                className="mt-1.5 px-2.5 py-1 rounded text-[11px] font-semibold bg-[#172554] hover:bg-[#1e3a8a] text-[#bfdbfe] disabled:opacity-40 cursor-pointer flex items-center gap-1 whitespace-nowrap"
              >
                <Fuel className="w-3 h-3" />
                <span>
                  {warRig.fuel >= warRig.maxFuel
                    ? lang === 'zh'
                      ? '燃料已满'
                      : 'Tank Full'
                    : warRig.blueIronFuelCells > 0
                    ? lang === 'zh'
                      ? `使用电池 (${warRig.blueIronFuelCells})`
                      : `Use Cell (${warRig.blueIronFuelCells})`
                    : lang === 'zh'
                    ? `加注 (${fuelGoldCost}g)`
                    : `Refuel (${fuelGoldCost}g)`}
                </span>
              </button>
            </div>

            <div>
              <div className="text-[11px] text-[#a59d8b]">
                {lang === 'zh' ? '火力与碾压规格' : 'Siege Spec Sheet'}
              </div>
              <div className="font-mono-nums text-xs text-[#ece6d8] space-y-0.5 mt-0.5">
                <div>
                  {lang === 'zh' ? '主炮伤害' : 'Cannon'}:{' '}
                  <span className="text-[#fbbf24] font-bold">{warRigSpecs.mainCannonDamageBase}</span>
                </div>
                <div>
                  {lang === 'zh' ? '撞角碾压' : 'Ram Crush'}:{' '}
                  <span className="text-[#fb923c] font-bold">{warRigSpecs.ramDamageBase}</span>
                </div>
                <div>
                  {lang === 'zh' ? '最高航速' : 'Top Speed'}:{' '}
                  <span className="text-[#7dd3fc] font-bold">{warRigSpecs.maxSpeedUps.toFixed(1)} u/s</span>
                </div>
              </div>
            </div>
          </div>

          {/* 4 Modular 3D Upgrade Branches */}
          <div>
            <h3 className="font-display text-sm font-bold text-[#f0d078] mb-2.5 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#f59e0b]" />
              <span>
                {lang === 'zh'
                  ? '四大 3D 可视化改装槽位（改装即时改变战场战车造型）'
                  : '4 Modular 3D Chassis Upgrades (Live 3D Battlefield Geometry)'}
              </span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {WAR_RIG_PARTS.map((partId: WarRigPartId) => {
                const meta = WAR_RIG_PART_CATALOG[partId];
                const tier = warRig.upgrades[partId];
                const cost = getWarRigUpgradeCost(tier);
                const canAfford =
                  cost !== null &&
                  snapshot.gold >= cost.gold &&
                  snapshot.arcaneDust >= cost.arcaneDust;

                return (
                  <div
                    key={partId}
                    className="rounded bg-[#141824] border border-[#c89b3c]/30 p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[#f5e7c4]">
                          {lang === 'zh' ? meta.nameZh : meta.nameEn}
                        </span>
                        <span className="font-mono-nums text-xs font-bold text-[#f0d078]">
                          T{tier} / T{MAX_WAR_RIG_PART_TIER}
                        </span>
                      </div>
                      <p className="text-xs text-[#b4ab97] mt-1 leading-relaxed">
                        {lang === 'zh' ? meta.descriptionZh : meta.descriptionEn}
                      </p>
                      {/* Visual Tier Progress Bar */}
                      <div className="grid grid-cols-5 gap-1 mt-2.5">
                        {[1, 2, 3, 4, 5].map((step) => (
                          <div
                            key={step}
                            className={`h-1.5 rounded-xs ${
                              step <= tier ? 'bg-[#f59e0b]' : 'bg-[#262c3d]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                      <span className="text-[11px] font-mono-nums text-[#94a3b8]">
                        {cost
                          ? `${cost.gold}g · ${cost.arcaneDust} ${lang === 'zh' ? '奥术之尘' : 'Dust'}`
                          : lang === 'zh'
                          ? '已达泰坦满阶'
                          : 'Max Tier Reached'}
                      </span>
                      <button
                        type="button"
                        data-testid={`upgrade-part-${partId}`}
                        disabled={!canAfford}
                        onClick={() => upgradeWarRigPart(partId)}
                        className="px-3 py-1 rounded text-xs font-bold bg-[#c89b3c] hover:bg-[#e0b352] text-[#0c0e14] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                      >
                        {cost
                          ? lang === 'zh'
                            ? `改装至 T${tier + 1}`
                            : `Upgrade T${tier + 1}`
                          : lang === 'zh'
                          ? '已满级'
                          : 'MAX'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 5-Hero Crew Station Assignment */}
          <div>
            <h3 className="font-display text-sm font-bold text-[#f0d078] mb-2.5 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#38bdf8]" />
              <span>
                {lang === 'zh'
                  ? '5 人小队乘员战位分配（按英雄属性实时加成战车子系统）'
                  : '5-Hero Crew Station Assignments (Hero Stats Scale Subsystems)'}
              </span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
              {WAR_RIG_STATIONS.map((station) => {
                const stMeta = STATION_META[station];
                const assignedId = warRig.crewAssignments[station] ?? '';
                return (
                  <div
                    key={station}
                    className="rounded bg-[#131722] border border-white/12 p-2.5 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#f0d078] flex items-center gap-1">
                        <Shield className="w-3 h-3 text-[#c89b3c] shrink-0" />
                        <span className="truncate">
                          {lang === 'zh' ? stMeta.nameZh : stMeta.nameEn}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#9b9587] mt-1 leading-snug">
                        {lang === 'zh' ? stMeta.bonusZh : stMeta.bonusEn}
                      </p>
                    </div>
                    <select
                      aria-label={stMeta.nameEn}
                      value={assignedId}
                      onChange={(e) => assignWarRigCrewSeat(e.target.value, station)}
                      className="w-full rounded bg-[#0c0f17] border border-[#c89b3c]/40 px-2 py-1 text-[11px] text-[#ece6d8] cursor-pointer"
                    >
                      {party.map((hero) => (
                        <option key={hero.id} value={hero.id}>
                          {localizeHeroName(lang, hero.classId, hero.name)} (Lv{hero.level})
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
