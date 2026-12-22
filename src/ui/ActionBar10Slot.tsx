import React, { useMemo, useState } from 'react';
import {
  Crosshair,
  Flame,
  Fuel,
  Heart,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Tent,
  Wrench,
} from 'lucide-react';
import {
  getSkillIconUrl,
  getUtilityIconUrl,
  useGameIconsVersion,
} from '../art/WarcraftIconGenerator';
import { localizeResource, localizeSkillName, t } from '../i18n/locale';
import { getMcActionBarSkills } from '../sim/manualCommandQueue';
import { PET_CATALOG } from '../sim/systems/mountsAndPetsEngine';
import type { ControlMode, DamageSchool, SkillDef } from '../sim/types';
import { useGameStore } from '../store/useGameStore';

const SCHOOL_ZH: Record<DamageSchool, string> = {
  PHYSICAL: '物理',
  FIRE: '火焰',
  FROST: '冰霜',
  ARCANE: '奥术',
  HOLY: '神圣',
  SHADOW: '暗影',
  NATURE: '自然',
};

function GryphonEndcap({ flipped = false }: { flipped?: boolean }) {
  return (
    <svg
      viewBox="0 0 56 68"
      className={`hidden xl:block w-11 h-16 shrink-0 select-none ${flipped ? '-scale-x-100' : ''}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="gryphonGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f3d689" />
          <stop offset="50%" stopColor="#b88930" />
          <stop offset="100%" stopColor="#5e4012" />
        </linearGradient>
      </defs>
      <path d="M8 62 L52 62 L50 50 L14 50 Z" fill="#2c2a30" stroke="#c89b3c" strokeWidth="1.5" />
      <path
        d="M16 50 C14 34 20 20 34 12 C28 18 30 24 38 22 C44 20 48 14 50 8 C52 18 47 28 40 33 C46 34 50 40 48 50 Z"
        fill="url(#gryphonGold)"
        stroke="#1b1409"
        strokeWidth="1.6"
      />
      <path d="M33 14 L22 18 L31 23 Z" fill="#f7e29c" stroke="#1b1409" strokeWidth="1.2" />
      <circle cx="34" cy="17" r="2.2" fill="#38bdf8" />
    </svg>
  );
}

const CONTROL_MODES: Array<{
  id: ControlMode;
  zhTip: string;
  enTip: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'FULL_IDLE', zhTip: '全自动挂机', enTip: 'Full Auto Combat', Icon: Sparkles },
  { id: 'SEMI_AUTO', zhTip: '半手动微操', enTip: 'Semi-Auto Control', Icon: SlidersHorizontal },
  { id: 'FULL_MANUAL', zhTip: '纯手动掌控', enTip: 'Full Manual Control', Icon: Crosshair },
];

interface UtilitySlotButtonProps {
  testId: string;
  hotkey: string;
  label: string;
  subText?: string;
  title?: string;
  iconUrl: string;
  active?: boolean;
  procGlow?: boolean;
  disabled?: boolean;
  cooldownSec?: number;
  maxCooldownSec?: number;
  accentClass: string;
  activeClass: string;
  onClick: () => void;
  onRightClick?: () => void;
}

const UtilitySlotButton: React.FC<UtilitySlotButtonProps> = React.memo(({
  testId,
  hotkey,
  label,
  subText,
  title,
  iconUrl,
  active = false,
  procGlow = false,
  disabled = false,
  cooldownSec = 0,
  maxCooldownSec = 10,
  accentClass,
  activeClass,
  onClick,
  onRightClick,
}) => {
  const sweepDeg =
    cooldownSec > 0 ? Math.min(360, (cooldownSec / Math.max(0.5, maxCooldownSec)) * 360) : 0;

  return (
    <button
      type="button"
      data-testid={testId}
      tabIndex={-1}
      disabled={disabled}
      title={title ?? label}
      aria-label={title ?? label}
      onClick={(e) => {
        e.currentTarget.blur();
        onClick();
      }}
      onContextMenu={(e) => {
        if (!onRightClick) return;
        e.preventDefault();
        onRightClick();
      }}
      className={`mmo-slot-bevel relative w-11 h-11 rounded-xs overflow-hidden border-2 flex items-center justify-center transition-transform active:scale-95 select-none ${
        procGlow
          ? 'mmo-proc-ready cursor-pointer'
          : active
          ? `${activeClass} cursor-pointer`
          : disabled
          ? 'border-[#3f3d47] bg-[#131620] brightness-60 cursor-not-allowed'
          : `${accentClass} cursor-pointer`
      }`}
    >
      {iconUrl && (
        <img
          src={iconUrl}
          alt={label}
          draggable={false}
          className="w-full h-full object-cover"
        />
      )}

      <span className="absolute top-0.5 left-1 text-[8.5px] font-mono-nums font-bold text-[#f8f4e6] mmo-text-stroke leading-none z-20">
        {hotkey}
      </span>

      {subText && (
        <span className="absolute bottom-0 inset-x-0 bg-black/75 text-[8px] font-mono-nums font-extrabold leading-tight text-[#fef08a] text-center truncate px-0.5 z-10">
          {subText}
        </span>
      )}

      {sweepDeg > 0 && (
        <div
          className="absolute inset-0 pointer-events-none z-10"
          style={{
            background: `conic-gradient(rgba(5, 7, 12, 0.78) ${sweepDeg}deg, transparent ${sweepDeg}deg)`,
          }}
        />
      )}

      {cooldownSec > 0 && (
        <span className="absolute inset-0 z-20 flex items-center justify-center text-[12px] font-mono-nums font-extrabold text-[#ffd100] mmo-text-stroke">
          {cooldownSec >= 10 ? Math.ceil(cooldownSec) : cooldownSec.toFixed(1)}
        </span>
      )}
    </button>
  );
});

export const ActionBar10Slot: React.FC = React.memo(() => {
  useGameIconsVersion();
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const setControlMode = useGameStore((s) => s.setControlMode);
  const queueManualSkill = useGameStore((s) => s.queueManualSkill);
  const toggleAutoCastSlot = useGameStore((s) => s.toggleAutoCastSlot);
  const dropRallyBanner = useGameStore((s) => s.dropRallyBanner);
  const triggerTacticalDash = useGameStore((s) => s.triggerTacticalDash);
  const triggerAegisWall = useGameStore((s) => s.triggerAegisWall);
  const triggerHeroismOverdrive = useGameStore((s) => s.triggerHeroismOverdrive);
  const interactBattlefieldObject = useGameStore((s) => s.interactBattlefieldObject);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const triggerCampRest = useGameStore((s) => s.triggerCampRest);
  const repairAllEquipment = useGameStore((s) => s.repairAllEquipment);
  const toggleWarRigMode = useGameStore((s) => s.toggleWarRigMode);
  const fireWarRigMainCannon = useGameStore((s) => s.fireWarRigMainCannon);
  const triggerWarRigSteamRam = useGameStore((s) => s.triggerWarRigSteamRam);
  const ventWarRigBoiler = useGameStore((s) => s.ventWarRigBoiler);
  const toggleMountMode = useGameStore((s) => s.toggleMountMode);
  const triggerCavalryCharge = useGameStore((s) => s.triggerCavalryCharge);
  const triggerPetBeastSoul = useGameStore((s) => s.triggerPetBeastSoul);

  const [hoveredSkill, setHoveredSkill] = useState<SkillDef | null>(null);

  const mc = snapshot?.party.find((p) => p.isMainCharacter) ?? snapshot?.party[0];
  const slots = useMemo(() => {
    if (!mc || !snapshot) return [];
    return getMcActionBarSkills(mc, snapshot.compiledForgedSkills ?? []);
  }, [mc, snapshot]);

  if (!snapshot || !mc) return null;

  const manual = snapshot.manualControl;
  const tac = snapshot.tactical;
  const warRig = snapshot.warRig;
  const stables = snapshot.mountsAndPets.stables;
  const pet = snapshot.mountsAndPets.pet;
  const activePetDef = PET_CATALOG[pet.activePetId];
  const hardcore = snapshot.hardcore;
  const playability = snapshot.playability;
  const empoweredSkillId =
    playability && playability.empoweredProcTicks > 0 ? playability.empoweredSkillId : null;

  const xpPct = Math.max(0, Math.min(100, (mc.xp / Math.max(1, mc.xpToNext)) * 100));
  const bannerActive = Boolean(manual.rallyBanner && manual.rallyBanner.remainingTicks > 0);
  const overdrivePct = Math.max(0, Math.min(100, tac?.overdrivePct ?? 0));
  const dashCd = tac?.dashCooldownTicks ?? 0;
  const aegisCd = tac?.aegisCooldownTicks ?? 0;
  const aegisUp = (tac?.aegisWallTicks ?? 0) > 0;
  const heroUp = (tac?.heroismTicks ?? 0) > 0;
  const heroReady = overdrivePct >= 100 || (tac?.heroismCooldownTicks ?? 0) <= 0;
  const firstWorldObj = tac?.objects?.[0] ?? null;

  const lowestDurability = snapshot.party.reduce((min, h) => {
    let localMin = min;
    for (const item of Object.values(h.equipment)) {
      if (item && typeof item.durability === 'number') {
        localMin = Math.min(localMin, item.durability);
      }
    }
    return localMin;
  }, 100);

  const hullPct = Math.max(0, Math.min(100, (warRig.hullHp / Math.max(1, warRig.maxHullHp)) * 100));
  const shieldPct = Math.max(
    0,
    Math.min(100, (warRig.shieldHp / Math.max(1, warRig.maxShieldHp)) * 100),
  );
  const fuelPct = Math.max(0, Math.min(100, (warRig.fuel / Math.max(1, warRig.maxFuel)) * 100));
  const heatPct = Math.max(0, Math.min(100, warRig.boilerHeat));

  const visibleSkillCount = 7;

  return (
    <div
      data-testid={warRig.deployed ? 'war-rig-brass-console' : 'action-bar-10slot'}
      className="relative flex flex-col items-center pointer-events-auto select-none"
    >
      {/* Floating WoW-Style Ability Tooltip (only on hover) */}
      {hoveredSkill && !warRig.deployed && (
        <div className="mmo-panel absolute bottom-full mb-2 w-72 rounded px-3 py-2 text-left shadow-2xl pointer-events-none z-50">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-xs font-bold text-[#f5d782]">
              {hoveredSkill.isForged
                ? hoveredSkill.name
                : localizeSkillName(lang, hoveredSkill.id, hoveredSkill.name)}
            </span>
            <span className="text-[10px] font-mono-nums text-[#9ec5fe]">
              {lang === 'zh' ? SCHOOL_ZH[hoveredSkill.school] ?? hoveredSkill.school : hoveredSkill.school}
            </span>
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono-nums text-[#cfc7b4] mt-0.5">
            <span>
              {hoveredSkill.resourceCost > 0
                ? `${hoveredSkill.resourceCost} ${localizeResource(lang, hoveredSkill.resourceType ?? mc.resourceType)}`
                : lang === 'zh'
                ? '无消耗'
                : 'No Cost'}
            </span>
            <span>
              {hoveredSkill.castTicks === 0
                ? lang === 'zh'
                  ? '瞬发'
                  : 'Instant'
                : `${(hoveredSkill.castTicks / 10).toFixed(1)}${lang === 'zh' ? '秒' : 's'}`}
              {hoveredSkill.cooldownTicks > 0
                ? ` · ${(hoveredSkill.cooldownTicks / 10).toFixed(1)}${lang === 'zh' ? '秒冷却' : 's CD'}`
                : ''}
            </span>
          </div>
          <p className="text-[11px] text-[#ded6c5] leading-snug mt-1">
            {hoveredSkill.description}
          </p>
          <div className="text-[9px] text-[#a59d8b] mt-1 border-t border-white/10 pt-1">
            {lang === 'zh'
              ? '左键/数字键：立即施放 · 右键：切换自动施放'
              : 'L-Click / Hotkey: Cast · R-Click: Toggle Auto-Cast'}
          </div>
        </div>
      )}

      {/* ONE Unified Gryphon-Flanked Brass & Obsidian WoW Action Bar */}
      <div className="flex items-end gap-0.5">
        <GryphonEndcap />

        <div
          className={`mmo-panel rounded px-2 pt-1.5 pb-1.5 flex flex-col gap-1.5 bg-[#0d1018]/98 border-2 shadow-2xl ${
            warRig.deployed ? 'border-[#f59e0b]' : 'border-[#c89b3c]/85'
          }`}
        >
          {/* INTEGRATED HEADER STRIP: Icon Mode Switch | XP or War-Rig Telemetry | Icon Utilities */}
          <div className="flex items-center gap-2 pb-0.5">
            {/* Iconic 3-Way Control Mode Toggle */}
            <div className="rounded-xs bg-[#131722] border border-[#c89b3c]/35 p-0.5 flex items-center gap-0.5 shrink-0">
              {CONTROL_MODES.map(({ id, zhTip, enTip, Icon }) => {
                const active = manual.controlMode === id;
                const tip = lang === 'zh' ? zhTip : enTip;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`control-mode-${id}`}
                    tabIndex={-1}
                    title={tip}
                    aria-label={tip}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setControlMode(id);
                    }}
                    className={`p-1 rounded-xs cursor-pointer transition-colors ${
                      active
                        ? id === 'FULL_MANUAL'
                          ? 'bg-[#dc2626] text-white'
                          : id === 'SEMI_AUTO'
                          ? 'bg-[#c89b3c] text-[#0c0e14]'
                          : 'bg-[#2563eb] text-white'
                        : 'text-[#9a9382] hover:text-white'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                  </button>
                );
              })}
            </div>

            {/* Center Telemetry: Iconic War-Rig 4-Gauge Strip OR 20-Bubble Classic XP Bar */}
            {warRig.deployed ? (
              <div className="flex-1 flex items-center gap-2 text-[9px] font-mono-nums min-w-[260px]">
                <div className="flex-1" title={lang === 'zh' ? '战车装甲' : 'War-Rig Hull'}>
                  <div className="flex items-center justify-between text-[#86efac]">
                    <Heart className="w-2.5 h-2.5" />
                    <span>{Math.round(warRig.hullHp)}</span>
                  </div>
                  <div className="h-1.5 rounded-xs bg-[#1c1917] overflow-hidden">
                    <div className="h-full bg-[#22c55e] mmo-bar-gloss" style={{ width: `${hullPct.toFixed(1)}%` }} />
                  </div>
                </div>
                <div className="flex-1" title={lang === 'zh' ? '蒸汽护盾' : 'Steam Shield'}>
                  <div className="flex items-center justify-between text-[#7dd3fc]">
                    <Shield className="w-2.5 h-2.5" />
                    <span>{Math.round(warRig.shieldHp)}</span>
                  </div>
                  <div className="h-1.5 rounded-xs bg-[#1c1917] overflow-hidden">
                    <div className="h-full bg-[#38bdf8] mmo-bar-gloss" style={{ width: `${shieldPct.toFixed(1)}%` }} />
                  </div>
                </div>
                <div className="flex-1" title={lang === 'zh' ? '蓝铁燃料' : 'Fuel'}>
                  <div className="flex items-center justify-between text-[#93c5fd]">
                    <Fuel className="w-2.5 h-2.5" />
                    <span>{Math.round(fuelPct)}%</span>
                  </div>
                  <div className="h-1.5 rounded-xs bg-[#1c1917] overflow-hidden">
                    <div className="h-full bg-[#3b82f6] mmo-bar-gloss" style={{ width: `${fuelPct.toFixed(1)}%` }} />
                  </div>
                </div>
                <div className="flex-1" title={lang === 'zh' ? '锅炉热压' : 'Boiler Heat'}>
                  <div className="flex items-center justify-between text-[#fdba74]">
                    <Flame className="w-2.5 h-2.5" />
                    <span>{Math.round(heatPct)}%</span>
                  </div>
                  <div className="h-1.5 rounded-xs bg-[#1c1917] overflow-hidden">
                    <div
                      className={`h-full mmo-bar-gloss ${heatPct >= 80 ? 'bg-[#ef4444]' : 'bg-[#f97316]'}`}
                      style={{ width: `${heatPct.toFixed(1)}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div
                className="relative flex-1 min-w-[240px] h-3.5 rounded-xs bg-[#11131d] border border-[#c89b3c]/45 overflow-hidden"
                title={
                  lang === 'zh'
                    ? `${mc.level}级 · 经验 ${Math.round(mc.xp)}/${Math.round(mc.xpToNext)}`
                    : `Lv ${mc.level} · ${Math.round(mc.xp)}/${Math.round(mc.xpToNext)} XP`
                }
              >
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#6d28d9] via-[#9333ea] to-[#c084fc] mmo-bar-gloss transition-all duration-200"
                  style={{ width: `${xpPct.toFixed(1)}%` }}
                />
                <div className="relative z-10 grid grid-cols-20 h-full w-full">
                  {Array.from({ length: 20 }).map((_, idx) => (
                    <div key={idx} className="h-full border-r border-black/60 last:border-r-0" />
                  ))}
                </div>
                <div className="absolute inset-0 z-20 flex items-center justify-center text-[8.5px] font-mono-nums font-bold text-white mmo-text-stroke">
                  {lang === 'zh'
                    ? `${mc.level}级 · ${Math.round(mc.xp)}/${Math.round(mc.xpToNext)} (${Math.round(xpPct)}%)`
                    : `Lv ${mc.level} · ${Math.round(mc.xp)}/${Math.round(mc.xpToNext)} (${Math.round(xpPct)}%)`}
                </div>
              </div>
            )}

            {/* Right Iconic Field Utilities: World Shrine/Chest, Campfire Rest, Durability % */}
            <div className="flex items-center gap-1 shrink-0">
              {firstWorldObj && (
                <button
                  type="button"
                  data-testid="world-object-claim-btn"
                  tabIndex={-1}
                  title={lang === 'zh' ? firstWorldObj.zhName : firstWorldObj.name}
                  aria-label={lang === 'zh' ? firstWorldObj.zhName : firstWorldObj.name}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    interactBattlefieldObject(firstWorldObj.id);
                  }}
                  className="rounded-xs px-1.5 py-0.5 text-[9.5px] font-bold flex items-center gap-0.5 border border-[#ffd75e] bg-[#3b2908] text-[#ffe48a] hover:bg-[#52390b] cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-[#ffd75e]" />
                  <span>!</span>
                </button>
              )}

              <button
                type="button"
                data-testid="hud-camp-rest-btn"
                tabIndex={-1}
                disabled={hardcore.campRestActive}
                onClick={(e) => {
                  e.currentTarget.blur();
                  triggerCampRest();
                }}
                title={lang === 'zh' ? '坐火堆恢复生命与法力' : 'Campfire Rest & Recovery'}
                aria-label={lang === 'zh' ? '坐火堆休息' : 'Campfire Rest'}
                className={`rounded-xs px-1.5 py-0.5 text-[9.5px] font-mono-nums font-bold flex items-center gap-1 border cursor-pointer ${
                  hardcore.campRestActive
                    ? 'border-[#fb923c] bg-[#361a08] text-[#fdba74]'
                    : 'border-white/15 bg-[#151924] text-[#cfc7b4] hover:border-[#fb923c] hover:text-white'
                }`}
              >
                <Tent className="w-3 h-3 text-[#fb923c]" />
                {hardcore.campRestActive && (
                  <span>
                    {(hardcore.campRestRemainingTicks / 10).toFixed(1)}
                    {lang === 'zh' ? '秒' : 's'}
                  </span>
                )}
              </button>

              <button
                type="button"
                data-testid="hud-repair-gear-btn"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  repairAllEquipment();
                }}
                title={lang === 'zh' ? '一键修理全队装备耐久' : 'Repair Party Durability'}
                aria-label={lang === 'zh' ? '修理全队装备耐久' : 'Repair Party Durability'}
                className={`rounded-xs px-1.5 py-0.5 text-[9.5px] font-mono-nums font-bold flex items-center gap-0.5 border cursor-pointer ${
                  lowestDurability < 90
                    ? 'border-[#f59e0b] bg-[#36220a] text-[#fde047]'
                    : 'border-white/15 bg-[#151924] text-[#b4ab97] hover:border-[#c89b3c]'
                }`}
              >
                <Wrench className="w-2.5 h-2.5" />
                <span>{Math.round(lowestDurability)}%</span>
              </button>
            </div>
          </div>

          {/* SINGLE UNIFIED ICONIC DECK: Skills (1-7 + 0) | Tactics (Shf, Q, E, G) | Rig, Mount, Pet (V, Z, F) */}
          <div className="flex items-center gap-1.5">
            {/* BAY A: CLASS SKILLS OR WAR-RIG WEAPONS */}
            {warRig.deployed ? (
              <div className="flex items-center gap-1">
                <UtilitySlotButton
                  testId="warrig-cannon-btn"
                  hotkey="1"
                  label="Cannon"
                  title={lang === 'zh' ? '[1] 主炮重轰' : '[1] Siege Main Cannon'}
                  iconUrl={getUtilityIconUrl('WAR_RIG_CANNON')}
                  procGlow={warRig.mainCannonCooldownTicks === 0 && warRig.overheatedTicks === 0}
                  disabled={warRig.mainCannonCooldownTicks > 0 || warRig.overheatedTicks > 0}
                  cooldownSec={warRig.mainCannonCooldownTicks / 10}
                  maxCooldownSec={4}
                  accentClass="border-[#f59e0b] hover:border-[#ffd100]"
                  activeClass="border-[#ffd100]"
                  onClick={fireWarRigMainCannon}
                />
                <UtilitySlotButton
                  testId="warrig-ram-btn"
                  hotkey="2"
                  label="Ram"
                  title={lang === 'zh' ? '[2] 蒸汽冲撞碾压' : '[2] Steam Ram'}
                  iconUrl={getUtilityIconUrl('WAR_RIG_RAM')}
                  disabled={warRig.ramCooldownTicks > 0 || warRig.overheatedTicks > 0}
                  cooldownSec={warRig.ramCooldownTicks / 10}
                  maxCooldownSec={8}
                  accentClass="border-[#ea580c] hover:border-[#ffd100]"
                  activeClass="border-[#fb923c]"
                  onClick={triggerWarRigSteamRam}
                />
                <UtilitySlotButton
                  testId="warrig-vent-btn"
                  hotkey="3"
                  label="Vent"
                  title={lang === 'zh' ? '[3] 锅炉泄压散热' : '[3] Vent Boiler Heat'}
                  iconUrl={getUtilityIconUrl('WAR_RIG_VENT')}
                  procGlow={heatPct >= 75 && warRig.steamVentCooldownTicks === 0}
                  disabled={warRig.steamVentCooldownTicks > 0}
                  cooldownSec={warRig.steamVentCooldownTicks / 10}
                  maxCooldownSec={10}
                  accentClass="border-[#38bdf8] hover:border-[#bae6fd]"
                  activeClass="border-[#7dd3fc]"
                  onClick={ventWarRigBoiler}
                />
                <UtilitySlotButton
                  testId="warrig-open-garage-btn"
                  hotkey="G"
                  label="Garage"
                  title={lang === 'zh' ? '打开矮人战车改装车库' : 'Open War-Rig Garage'}
                  iconUrl={getUtilityIconUrl('WAR_RIG_GARAGE')}
                  accentClass="border-[#c89b3c] hover:border-[#ffd100]"
                  activeClass="border-[#ffd100]"
                  onClick={() => setActiveModal('WAR_RIG_GARAGE')}
                />
              </div>
            ) : (
              <div className="flex items-center gap-1">
                {Array.from({ length: visibleSkillCount }).map((_, idx) => {
                  const skill = slots[idx] ?? null;
                  const hotkey = String(idx + 1);
                  const isForgedSlot = idx >= 6;
                  if (!skill) {
                    return (
                      <button
                        key={`empty-${idx}`}
                        type="button"
                        tabIndex={-1}
                        title={t(lang, 'skillForgeTitle')}
                        onClick={() => isForgedSlot && setActiveModal('SKILL_FORGE')}
                        className="relative w-11 h-11 rounded-xs bg-[#121622] border border-[#c89b3c]/30 flex flex-col items-center justify-center text-[9px] text-[#78716c] hover:border-[#f0d078] cursor-pointer"
                      >
                        <span className="absolute top-0.5 left-1 text-[8.5px] font-mono-nums text-[#a59d8b]">
                          {hotkey}
                        </span>
                        <Flame className="w-4 h-4 text-[#c89b3c]/50" />
                      </button>
                    );
                  }

                  const cdTicks = mc.cooldowns[skill.id] ?? 0;
                  const gcdTicks = skill.offGcd ? 0 : mc.gcdRemainingTicks;
                  const effTicks = Math.max(cdTicks, gcdTicks);
                  const maxSweep = Math.max(1, cdTicks > 0 ? skill.cooldownTicks : 15);
                  const sweepDeg = effTicks > 0 ? Math.min(360, (effTicks / maxSweep) * 360) : 0;
                  const isQueued = manual.queuedSkill?.skillId === skill.id;
                  const isEmpowered = empoweredSkillId === skill.id;
                  const autoEnabled = manual.autoCastSlots[skill.id] !== false;
                  const enoughRes =
                    isEmpowered || skill.resourceCost <= 0 || mc.resource >= skill.resourceCost;
                  const iconUrl = getSkillIconUrl(
                    skill.id,
                    skill.school,
                    skill.delivery,
                    Boolean(skill.isForged),
                  );

                  return (
                    <button
                      key={`${skill.id}-${idx}`}
                      type="button"
                      data-testid={`action-slot-${hotkey}`}
                      tabIndex={-1}
                      onMouseEnter={() => setHoveredSkill(skill)}
                      onMouseLeave={() => setHoveredSkill(null)}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        queueManualSkill(skill.id);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        toggleAutoCastSlot(skill.id);
                      }}
                      className={`mmo-slot-bevel relative w-11 h-11 rounded-xs overflow-hidden border-2 cursor-pointer transition-transform active:scale-95 ${
                        isEmpowered
                          ? 'mmo-proc-ready'
                          : isQueued
                          ? 'border-[#ffd100] shadow-[0_0_10px_rgba(255,209,0,0.85)]'
                          : isForgedSlot
                          ? 'border-[#a855f7] hover:border-[#f0d078]'
                          : 'border-[#7a602b] hover:border-[#f0d078]'
                      } ${!enoughRes ? 'brightness-60' : ''}`}
                    >
                      {iconUrl && (
                        <img
                          src={iconUrl}
                          alt={skill.name}
                          draggable={false}
                          className="w-full h-full object-cover"
                        />
                      )}

                      {sweepDeg > 0 && (
                        <div
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            background: `conic-gradient(rgba(5, 7, 12, 0.78) ${sweepDeg}deg, transparent ${sweepDeg}deg)`,
                          }}
                        />
                      )}

                      {cdTicks > 0 && (
                        <span className="absolute inset-0 flex items-center justify-center text-[12px] font-mono-nums font-extrabold text-[#ffd100] mmo-text-stroke">
                          {(cdTicks / 10).toFixed(cdTicks >= 100 ? 0 : 1)}
                        </span>
                      )}

                      <span className="absolute top-0.5 left-1 text-[8.5px] font-mono-nums font-bold text-[#f8f4e6] mmo-text-stroke leading-none">
                        {hotkey}
                      </span>

                      {isEmpowered && (
                        <span
                          data-testid="empowered-proc-badge"
                          className="absolute top-0 right-0 px-0.5 bg-[#b45309]/95 text-[#fef08a] text-[7.5px] font-mono-nums font-black leading-tight"
                        >
                          +65%
                        </span>
                      )}

                      {/* Crisp Auto-Cast Status Jewel (replaces text stamp) */}
                      <span
                        title={
                          autoEnabled
                            ? lang === 'zh'
                              ? '自动施放：开启（右键切换）'
                              : 'Auto-Cast ON (R-Click toggle)'
                            : lang === 'zh'
                              ? '自动施放：关闭（右键切换）'
                              : 'Auto-Cast OFF (R-Click toggle)'
                        }
                        className={`absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full border border-black/80 ${
                          autoEnabled ? 'bg-[#facc15]' : 'bg-[#52525b]'
                        }`}
                      />
                    </button>
                  );
                })}

                {/* Slot 0: Runic Skill Forge */}
                <UtilitySlotButton
                  testId="action-slot-0-forge"
                  hotkey="0"
                  label={t(lang, 'menuForge')}
                  title={t(lang, 'skillForgeTitle')}
                  iconUrl={getUtilityIconUrl('FORGE')}
                  accentClass="border-[#a855f7]/85 hover:border-[#ffd100]"
                  activeClass="border-[#ffd100]"
                  onClick={() => setActiveModal('SKILL_FORGE')}
                />
              </div>
            )}

            {/* Vertical Brass Divider */}
            <div className="w-px h-10 bg-[#c89b3c]/40 shrink-0" aria-hidden="true" />

            {/* BAY B: ACTIVE TACTICAL COMBAT DECK ([Shift], [Q], [E], [G]) */}
            <div className="flex items-center gap-1">
              <UtilitySlotButton
                testId="tactical-dash-btn"
                hotkey="Shf"
                label={lang === 'zh' ? '翻滚闪避' : 'Dash'}
                title={lang === 'zh' ? '[Shift] 战术翻滚躲避红圈' : '[Shift] Tactical Evade'}
                iconUrl={getUtilityIconUrl('DASH')}
                disabled={dashCd > 0}
                cooldownSec={dashCd / 10}
                maxCooldownSec={5}
                accentClass="border-[#0284c7] hover:border-[#7dd3fc]"
                activeClass="border-[#38bdf8]"
                onClick={triggerTacticalDash}
              />

              <UtilitySlotButton
                testId="tactical-aegis-btn"
                hotkey="Q"
                label={lang === 'zh' ? '圣盾壁垒' : 'Aegis'}
                subText={aegisUp ? `${((tac?.aegisWallTicks ?? 0) / 10).toFixed(1)}${lang === 'zh' ? '秒' : 's'}` : undefined}
                title={lang === 'zh' ? '[Q] 全队圣盾壁垒 (-50% 受伤)' : '[Q] Party Aegis Wall (-50% DMG)'}
                iconUrl={getUtilityIconUrl('AEGIS')}
                active={aegisUp}
                procGlow={aegisUp}
                disabled={!aegisUp && aegisCd > 0}
                cooldownSec={aegisUp ? 0 : aegisCd / 10}
                maxCooldownSec={18}
                accentClass="border-[#b4832c] hover:border-[#ffd75e]"
                activeClass="border-[#ffd75e]"
                onClick={triggerAegisWall}
              />

              <div className="relative">
                <UtilitySlotButton
                  testId="tactical-heroism-btn"
                  hotkey="E"
                  label={lang === 'zh' ? '嗜血过载' : 'Heroism'}
                  subText={
                    heroUp
                      ? `${((tac?.heroismTicks ?? 0) / 10).toFixed(1)}${lang === 'zh' ? '秒' : 's'}`
                      : `${Math.round(overdrivePct)}%`
                  }
                  title={lang === 'zh' ? '[E] 嗜血过载 (+急速/暴击)' : '[E] Heroism Overdrive (+Haste/Crit)'}
                  iconUrl={getUtilityIconUrl('HEROISM')}
                  active={heroUp}
                  procGlow={heroUp || overdrivePct >= 100}
                  disabled={!heroReady && !heroUp}
                  accentClass="border-[#ea580c] hover:border-[#ffd75e]"
                  activeClass="border-[#ff8a4c]"
                  onClick={triggerHeroismOverdrive}
                />
                <span data-testid="overdrive-gauge" className="sr-only">
                  {Math.round(overdrivePct)}%
                </span>
              </div>

              <UtilitySlotButton
                testId="rally-banner-btn"
                hotkey="G"
                label={lang === 'zh' ? '集结战旗' : 'Banner'}
                subText={
                  bannerActive && manual.rallyBanner
                    ? `${(manual.rallyBanner.remainingTicks / 10).toFixed(0)}${lang === 'zh' ? '秒' : 's'}`
                    : undefined
                }
                title={t(lang, 'rallyBannerBtn')}
                iconUrl={getUtilityIconUrl('BANNER')}
                active={bannerActive}
                procGlow={bannerActive}
                accentClass="border-[#8a6d2f] hover:border-[#f0d078]"
                activeClass="border-[#ffd100]"
                onClick={dropRallyBanner}
              />
            </div>

            {/* Vertical Brass Divider */}
            <div className="w-px h-10 bg-[#c89b3c]/40 shrink-0" aria-hidden="true" />

            {/* BAY C: WAR-RIG, ROYAL MOUNT & GUARDIAN PET ([V], [Z], [F]) */}
            <div className="flex items-center gap-1">
              <UtilitySlotButton
                testId="hud-toggle-warrig-btn"
                hotkey="V"
                label={lang === 'zh' ? '蒸汽战车' : 'War-Rig'}
                title={
                  lang === 'zh'
                    ? '[V] 登乘/退出矮人蒸汽战车 · 右键打开改装车库'
                    : '[V] Toggle Steam War-Rig · R-Click Garage'
                }
                iconUrl={getUtilityIconUrl('WAR_RIG')}
                active={warRig.deployed}
                procGlow={warRig.deployed}
                accentClass="border-[#d97706] hover:border-[#fbbf24]"
                activeClass="border-[#fbbf24]"
                onClick={toggleWarRigMode}
                onRightClick={() => setActiveModal('WAR_RIG_GARAGE')}
              />

              {!warRig.deployed && (
                <UtilitySlotButton
                  testId="hud-toggle-mount-btn"
                  hotkey="Z"
                  label={lang === 'zh' ? '皇家坐骑' : 'Mount'}
                  title={
                    lang === 'zh'
                      ? '[Z] 召唤/下马皇家坐骑 · 右键打开马厩'
                      : '[Z] Toggle Royal Mount · R-Click Stables'
                  }
                  iconUrl={getUtilityIconUrl('MOUNT')}
                  active={stables.mounted}
                  procGlow={stables.mounted}
                  accentClass="border-[#9a7b34] hover:border-[#f0d078]"
                  activeClass="border-[#f0d078]"
                  onClick={toggleMountMode}
                  onRightClick={() => setActiveModal('STABLES_PETS')}
                />
              )}

              {!warRig.deployed && stables.mounted && (
                <UtilitySlotButton
                  testId="hud-cavalry-charge-btn"
                  hotkey="⚡"
                  label={lang === 'zh' ? '骑兵冲锋' : 'Charge'}
                  title={lang === 'zh' ? '骑乘破阵冲锋' : 'Cavalry Charge'}
                  iconUrl={getUtilityIconUrl('CAVALRY_CHARGE')}
                  procGlow={stables.chargeCooldownTicks === 0}
                  disabled={stables.chargeCooldownTicks > 0}
                  cooldownSec={stables.chargeCooldownTicks / 10}
                  maxCooldownSec={15}
                  accentClass="border-[#f97316] hover:border-[#fdba74]"
                  activeClass="border-[#fb923c]"
                  onClick={triggerCavalryCharge}
                />
              )}

              {pet.active && (
                <UtilitySlotButton
                  testId="hud-pet-soul-btn"
                  hotkey="F"
                  label={lang === 'zh' ? `战宠 ${pet.stage}阶` : `Pet S${pet.stage}`}
                  subText={lang === 'zh' ? `${pet.stage}阶` : `S${pet.stage}`}
                  title={lang === 'zh' ? `[F] ${activePetDef.beastSoulNameZh}` : `[F] ${activePetDef.beastSoulNameEn}`}
                  iconUrl={getUtilityIconUrl('PET_SOUL')}
                  procGlow={pet.beastSoulCooldownTicks === 0}
                  disabled={pet.beastSoulCooldownTicks > 0}
                  cooldownSec={pet.beastSoulCooldownTicks / 10}
                  maxCooldownSec={25}
                  accentClass="border-[#9333ea] hover:border-[#d8b4fe]"
                  activeClass="border-[#c084fc]"
                  onClick={triggerPetBeastSoul}
                  onRightClick={() => setActiveModal('STABLES_PETS')}
                />
              )}
            </div>
          </div>
        </div>

        <GryphonEndcap flipped />
      </div>
    </div>
  );
});

