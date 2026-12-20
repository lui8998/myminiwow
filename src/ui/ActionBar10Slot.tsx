import React, { useMemo, useState } from 'react';
import {
  Cog,
  Crown,
  Flag,
  Flame,
  Fuel,
  Shield,
  Sparkles,
  Tent,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import { getSkillIconUrl } from '../art/WarcraftIconGenerator';
import { localizeResource, localizeSkillName, t } from '../i18n/locale';
import { getMcActionBarSkills } from '../sim/manualCommandQueue';
import { PET_CATALOG } from '../sim/systems/mountsAndPetsEngine';
import type { ControlMode, SkillDef } from '../sim/types';
import { useGameStore } from '../store/useGameStore';

function GryphonEndcap({ flipped = false }: { flipped?: boolean }) {
  return (
    <svg
      viewBox="0 0 56 68"
      className={`hidden xl:block w-10 h-14 shrink-0 select-none ${flipped ? '-scale-x-100' : ''}`}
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

const CONTROL_MODES: Array<{ id: ControlMode; shortZh: string; shortEn: string }> = [
  { id: 'FULL_IDLE', shortZh: '自动', shortEn: 'Auto' },
  { id: 'SEMI_AUTO', shortZh: '半手', shortEn: 'Semi' },
  { id: 'FULL_MANUAL', shortZh: '手动', shortEn: 'Manual' },
];

interface UtilitySlotButtonProps {
  testId: string;
  hotkey: string;
  label: string;
  subText?: string;
  title?: string;
  icon: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  cooldownSec?: number;
  maxCooldownSec?: number;
  accentClass: string;
  activeClass: string;
  onClick: () => void;
  onRightClick?: () => void;
}

const UtilitySlotButton: React.FC<UtilitySlotButtonProps> = ({
  testId,
  hotkey,
  label,
  subText,
  title,
  icon,
  active = false,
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
      onClick={(e) => {
        e.currentTarget.blur();
        onClick();
      }}
      onContextMenu={(e) => {
        if (!onRightClick) return;
        e.preventDefault();
        onRightClick();
      }}
      className={`relative w-10 h-10 rounded-xs overflow-hidden border-2 flex flex-col items-center justify-center transition-transform active:scale-95 select-none ${
        active
          ? activeClass
          : disabled
          ? 'border-[#3f3d47] bg-[#131620] text-[#73788a] opacity-65 cursor-not-allowed'
          : `${accentClass} cursor-pointer`
      }`}
    >
      <span className="absolute top-0 left-0.5 text-[8px] font-mono-nums font-bold text-[#f8f4e6] mmo-text-stroke leading-none z-20">
        {hotkey}
      </span>

      <div className="mb-0.5">{icon}</div>

      <span className="text-[8px] font-bold leading-none tracking-tight truncate max-w-[36px] z-10">
        {subText ?? label}
      </span>

      {sweepDeg > 0 && (
        <div
          className="absolute inset-0 pointer-events-none z-10"
          style={{
            background: `conic-gradient(rgba(5, 7, 12, 0.78) ${sweepDeg}deg, transparent ${sweepDeg}deg)`,
          }}
        />
      )}

      {cooldownSec > 0 && (
        <span className="absolute inset-0 z-20 flex items-center justify-center text-[11px] font-mono-nums font-extrabold text-[#ffd100] mmo-text-stroke">
          {cooldownSec >= 10 ? Math.ceil(cooldownSec) : cooldownSec.toFixed(1)}
        </span>
      )}
    </button>
  );
};

export const ActionBar10Slot: React.FC = () => {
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
      {/* Floating WoW-Style Ability Tooltip */}
      {hoveredSkill && !warRig.deployed && (
        <div className="absolute bottom-full mb-2 w-72 rounded bg-[#0c0f17] border border-[#c89b3c] px-3 py-2 text-left shadow-2xl pointer-events-none z-50">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-xs font-bold text-[#f5d782]">
              {hoveredSkill.isForged
                ? hoveredSkill.name
                : localizeSkillName(lang, hoveredSkill.id, hoveredSkill.name)}
            </span>
            <span className="text-[10px] font-mono-nums text-[#9ec5fe]">
              {hoveredSkill.school}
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
                : `${(hoveredSkill.castTicks / 10).toFixed(1)}s`}
              {hoveredSkill.cooldownTicks > 0
                ? ` · ${(hoveredSkill.cooldownTicks / 10).toFixed(1)}s CD`
                : ''}
            </span>
          </div>
          <p className="text-[11px] text-[#ded6c5] leading-snug mt-1">
            {hoveredSkill.description}
          </p>
          <div className="text-[9px] text-[#a59d8b] mt-1 border-t border-white/10 pt-1">
            {lang === 'zh'
              ? '左键/数字键：立即施放 · 右键：切换自动施放'
              : 'L-Click / Hotkey: Queue Cast · R-Click: Toggle Auto-Cast'}
          </div>
        </div>
      )}

      {/* ONE Unified Gryphon-Flanked Brass & Obsidian Command Console */}
      <div className="flex items-end gap-0.5">
        <GryphonEndcap />

        <div
          className={`mmo-panel rounded px-2 pt-1.5 pb-1.5 flex flex-col gap-1.5 bg-[#0d1018]/98 border-2 shadow-2xl ${
            warRig.deployed ? 'border-[#f59e0b]' : 'border-[#c89b3c]/85'
          }`}
        >
          {/* INTEGRATED CONSOLE HEADER STRIP: Mode Switch | XP or War-Rig Telemetry | Camp/Repair/World Obj */}
          <div className="flex items-center gap-2 border-b border-[#c89b3c]/25 pb-1">
            {/* Compact 3-Way Control Mode Toggle */}
            <div className="rounded-xs bg-[#131722] border border-[#c89b3c]/35 p-0.5 flex items-center gap-0.5 shrink-0">
              {CONTROL_MODES.map((m) => {
                const active = manual.controlMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`control-mode-${m.id}`}
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setControlMode(m.id);
                    }}
                    className={`px-1.5 py-0.5 text-[9px] font-bold rounded-xs cursor-pointer transition-colors whitespace-nowrap ${
                      active
                        ? m.id === 'FULL_MANUAL'
                          ? 'bg-[#dc2626] text-white'
                          : m.id === 'SEMI_AUTO'
                          ? 'bg-[#c89b3c] text-[#0c0e14]'
                          : 'bg-[#2563eb] text-white'
                        : 'text-[#a39b89] hover:text-white'
                    }`}
                  >
                    {lang === 'zh' ? m.shortZh : m.shortEn}
                  </button>
                );
              })}
            </div>

            {/* Center Telemetry: War-Rig 4-Gauge Strip OR 20-Bubble Classic XP Bar */}
            {warRig.deployed ? (
              <div className="flex-1 flex items-center gap-2 text-[9px] font-mono-nums min-w-[260px]">
                <div className="flex-1">
                  <div className="flex justify-between text-[#86efac]">
                    <span>{lang === 'zh' ? '装甲' : 'HULL'}</span>
                    <span>{Math.round(warRig.hullHp)}</span>
                  </div>
                  <div className="h-1.5 rounded-xs bg-[#1c1917] overflow-hidden">
                    <div className="h-full bg-[#22c55e]" style={{ width: `${hullPct.toFixed(1)}%` }} />
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex justify-between text-[#7dd3fc]">
                    <span>{lang === 'zh' ? '护盾' : 'SHD'}</span>
                    <span>{Math.round(warRig.shieldHp)}</span>
                  </div>
                  <div className="h-1.5 rounded-xs bg-[#1c1917] overflow-hidden">
                    <div className="h-full bg-[#38bdf8]" style={{ width: `${shieldPct.toFixed(1)}%` }} />
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex justify-between text-[#93c5fd]">
                    <span className="flex items-center gap-0.5">
                      <Fuel className="w-2.5 h-2.5" />
                      {lang === 'zh' ? '蓝铁' : 'FUEL'}
                    </span>
                    <span>{Math.round(fuelPct)}%</span>
                  </div>
                  <div className="h-1.5 rounded-xs bg-[#1c1917] overflow-hidden">
                    <div className="h-full bg-[#3b82f6]" style={{ width: `${fuelPct.toFixed(1)}%` }} />
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex justify-between text-[#fdba74]">
                    <span>{warRig.overheatedTicks > 0 ? '!' : lang === 'zh' ? '炉压' : 'HEAT'}</span>
                    <span>{Math.round(heatPct)}%</span>
                  </div>
                  <div className="h-1.5 rounded-xs bg-[#1c1917] overflow-hidden">
                    <div
                      className={`h-full ${heatPct >= 80 ? 'bg-[#ef4444]' : 'bg-[#f97316]'}`}
                      style={{ width: `${heatPct.toFixed(1)}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div
                className="relative flex-1 min-w-[200px] h-3.5 rounded-xs bg-[#11131d] border border-[#c89b3c]/45 overflow-hidden"
                title={`Lv ${mc.level} · ${Math.round(mc.xp)}/${Math.round(mc.xpToNext)} XP`}
              >
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#6d28d9] via-[#9333ea] to-[#c084fc] transition-all duration-200"
                  style={{ width: `${xpPct.toFixed(1)}%` }}
                />
                <div className="relative z-10 grid grid-cols-20 h-full w-full">
                  {Array.from({ length: 20 }).map((_, idx) => (
                    <div key={idx} className="h-full border-r border-black/60 last:border-r-0" />
                  ))}
                </div>
                <div className="absolute inset-0 z-20 flex items-center justify-center text-[8px] font-mono-nums font-bold text-white mmo-text-stroke">
                  Lv {mc.level} · {Math.round(mc.xp)}/{Math.round(mc.xpToNext)} XP ({Math.round(xpPct)}%)
                </div>
              </div>
            )}

            {/* Right Integrated Field Utilities: Camp Rest, Durability Repair, Battlefield Shrine/Chest */}
            <div className="flex items-center gap-1 shrink-0">
              {firstWorldObj && (
                <button
                  type="button"
                  data-testid="world-object-claim-btn"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    interactBattlefieldObject(firstWorldObj.id);
                  }}
                  className="rounded-xs px-1.5 py-0.5 text-[9px] font-bold flex items-center gap-1 border border-[#ffd75e] bg-[#3b2908] text-[#ffe48a] hover:bg-[#52390b] cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-2.5 h-2.5 text-[#ffd75e]" />
                  <span>{lang === 'zh' ? firstWorldObj.zhName : firstWorldObj.name}</span>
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
                title={lang === 'zh' ? '脱战坐火堆吃面包喝水恢复' : 'Campfire Rest & Recovery'}
                className={`rounded-xs px-1.5 py-0.5 text-[9px] font-bold flex items-center gap-1 border cursor-pointer whitespace-nowrap ${
                  hardcore.campRestActive
                    ? 'border-[#fb923c] bg-[#361a08] text-[#fdba74]'
                    : 'border-white/15 bg-[#151924] text-[#cfc7b4] hover:border-[#fb923c] hover:text-white'
                }`}
              >
                <Tent className="w-2.5 h-2.5 text-[#fb923c]" />
                <span>
                  {hardcore.campRestActive
                    ? `${(hardcore.campRestRemainingTicks / 10).toFixed(1)}s`
                    : lang === 'zh'
                    ? '篝火'
                    : 'Camp'}
                </span>
              </button>

              <button
                type="button"
                data-testid="hud-repair-gear-btn"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  repairAllEquipment();
                }}
                title={lang === 'zh' ? '修理全队耐久度' : 'Repair Party Durability'}
                className={`rounded-xs px-1.5 py-0.5 text-[9px] font-bold flex items-center gap-1 border cursor-pointer whitespace-nowrap ${
                  lowestDurability < 90
                    ? 'border-[#f59e0b] bg-[#36220a] text-[#fde047]'
                    : 'border-white/15 bg-[#151924] text-[#b4ab97] hover:border-[#c89b3c]'
                }`}
              >
                <Wrench className="w-2.5 h-2.5" />
                <span className="font-mono-nums">{Math.round(lowestDurability)}%</span>
              </button>
            </div>
          </div>

          {/* SINGLE UNIFIED DECK: Bay A (Skills / War-Rig Weapons) | Bay B (Tactics) | Bay C (War-Rig, Mount, Pet) */}
          <div className="flex items-end gap-2">
            {/* BAY A: CLASS SKILLS (1-7 + 0 Forge) OR WAR-RIG WEAPONS */}
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center justify-between px-0.5 text-[8px] font-bold tracking-wider uppercase text-[#b8a57a]">
                <span>
                  {warRig.deployed
                    ? lang === 'zh'
                      ? '攻城武器站'
                      : 'SIEGE ARMS'
                    : lang === 'zh'
                    ? '核心技能'
                    : 'ABILITIES'}
                </span>
                {!warRig.deployed && (
                  <span className="text-[#7c7669] font-normal">
                    {lang === 'zh' ? '右键自动' : 'R-Auto'}
                  </span>
                )}
              </div>

              {warRig.deployed ? (
                <div className="flex items-center gap-1">
                  <UtilitySlotButton
                    testId="warrig-cannon-btn"
                    hotkey="1"
                    label={lang === 'zh' ? '主炮' : 'Cannon'}
                    title={lang === 'zh' ? '[1] 主炮重轰' : '[1] Siege Main Cannon'}
                    icon={<Flame className="w-4 h-4 text-[#fb923c]" />}
                    disabled={warRig.mainCannonCooldownTicks > 0 || warRig.overheatedTicks > 0}
                    cooldownSec={warRig.mainCannonCooldownTicks / 10}
                    maxCooldownSec={4}
                    accentClass="border-[#f59e0b] bg-[#3a1804] hover:bg-[#592607] text-[#fef08a]"
                    activeClass="border-[#ffd100] bg-[#592607] text-[#fef08a]"
                    onClick={fireWarRigMainCannon}
                  />
                  <UtilitySlotButton
                    testId="warrig-ram-btn"
                    hotkey="2"
                    label={lang === 'zh' ? '冲撞' : 'Ram'}
                    title={lang === 'zh' ? '[2] 蒸汽冲撞碾压' : '[2] Steam Ram'}
                    icon={<Zap className="w-4 h-4 text-[#fb923c]" />}
                    disabled={warRig.ramCooldownTicks > 0 || warRig.overheatedTicks > 0}
                    cooldownSec={warRig.ramCooldownTicks / 10}
                    maxCooldownSec={8}
                    accentClass="border-[#ea580c] bg-[#361408] hover:bg-[#521e0c] text-[#fed7aa]"
                    activeClass="border-[#fb923c] bg-[#521e0c] text-[#fed7aa]"
                    onClick={triggerWarRigSteamRam}
                  />
                  <UtilitySlotButton
                    testId="warrig-vent-btn"
                    hotkey="3"
                    label={lang === 'zh' ? '泄压' : 'Vent'}
                    title={lang === 'zh' ? '[3] 锅炉泄压散热' : '[3] Vent Boiler Heat'}
                    icon={<Wind className="w-4 h-4 text-[#7dd3fc]" />}
                    disabled={warRig.steamVentCooldownTicks > 0}
                    cooldownSec={warRig.steamVentCooldownTicks / 10}
                    maxCooldownSec={10}
                    accentClass="border-[#38bdf8] bg-[#0c2438] hover:bg-[#143754] text-[#bae6fd]"
                    activeClass="border-[#7dd3fc] bg-[#143754] text-[#bae6fd]"
                    onClick={ventWarRigBoiler}
                  />
                  <UtilitySlotButton
                    testId="warrig-open-garage-btn"
                    hotkey="G"
                    label={lang === 'zh' ? '车库' : 'Garage'}
                    title={lang === 'zh' ? '打开矮人战车改装车库' : 'Open War-Rig Garage'}
                    icon={<Cog className="w-4 h-4 text-[#f0d078]" />}
                    accentClass="border-[#c89b3c] bg-[#1e1b18] hover:bg-[#2c2722] text-[#f0d078]"
                    activeClass="border-[#ffd100] bg-[#362c18] text-[#ffd100]"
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
                          onClick={() => isForgedSlot && setActiveModal('SKILL_FORGE')}
                          className="relative w-10 h-10 rounded-xs bg-[#121622] border border-[#c89b3c]/30 flex flex-col items-center justify-center text-[9px] text-[#78716c] hover:border-[#f0d078] cursor-pointer"
                        >
                          <span className="absolute top-0 left-0.5 text-[8px] font-mono-nums text-[#a59d8b]">
                            {hotkey}
                          </span>
                          <Flame className="w-3.5 h-3.5 text-[#c89b3c]/50" />
                        </button>
                      );
                    }

                    const cdTicks = mc.cooldowns[skill.id] ?? 0;
                    const gcdTicks = skill.offGcd ? 0 : mc.gcdRemainingTicks;
                    const effTicks = Math.max(cdTicks, gcdTicks);
                    const maxSweep = Math.max(1, cdTicks > 0 ? skill.cooldownTicks : 15);
                    const sweepDeg = effTicks > 0 ? Math.min(360, (effTicks / maxSweep) * 360) : 0;
                    const isQueued = manual.queuedSkill?.skillId === skill.id;
                    const autoEnabled = manual.autoCastSlots[skill.id] !== false;
                    const enoughRes =
                      skill.resourceCost <= 0 || mc.resource >= skill.resourceCost;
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
                        className={`relative w-10 h-10 rounded-xs overflow-hidden border-2 cursor-pointer transition-transform active:scale-95 ${
                          isQueued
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
                          <span className="absolute inset-0 flex items-center justify-center text-[11px] font-mono-nums font-extrabold text-[#ffd100] mmo-text-stroke">
                            {(cdTicks / 10).toFixed(cdTicks >= 100 ? 0 : 1)}
                          </span>
                        )}

                        <span className="absolute top-0 left-0.5 text-[8px] font-mono-nums font-bold text-[#f8f4e6] mmo-text-stroke leading-none">
                          {hotkey}
                        </span>

                        <span
                          className={`absolute bottom-0 right-0.5 text-[7px] font-bold tracking-tight leading-none px-0.5 rounded-xs ${
                            autoEnabled
                              ? 'bg-black/75 text-[#facc15]'
                              : 'bg-black/75 text-[#9ca3af]'
                          }`}
                        >
                          {autoEnabled ? t(lang, 'autoCastOn') : t(lang, 'autoCastOff')}
                        </span>
                      </button>
                    );
                  })}

                  {/* Slot 0: Runic Skill Forge */}
                  <button
                    type="button"
                    data-testid="action-slot-0-forge"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setActiveModal('SKILL_FORGE');
                    }}
                    title={t(lang, 'skillForgeTitle')}
                    className="relative w-10 h-10 rounded-xs bg-gradient-to-b from-[#2e1a47] to-[#140d21] border-2 border-[#a855f7]/80 hover:border-[#ffd100] flex flex-col items-center justify-center cursor-pointer"
                  >
                    <span className="absolute top-0 left-0.5 text-[8px] font-mono-nums font-bold text-[#f8f4e6] mmo-text-stroke leading-none">
                      0
                    </span>
                    <Flame className="w-3.5 h-3.5 text-[#f0d078]" />
                    <span className="text-[8px] font-bold text-[#f0d078] leading-none mt-0.5">
                      {t(lang, 'menuForge')}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Vertical Brass Divider */}
            <div className="w-px h-11 bg-[#c89b3c]/35 shrink-0" aria-hidden="true" />

            {/* BAY B: ACTIVE TACTICAL COMBAT DECK ([Shift], [Q], [E], [G]) */}
            <div className="flex flex-col gap-0.5">
              <div className="px-0.5 text-[8px] font-bold tracking-wider uppercase text-[#7dd3fc]">
                {lang === 'zh' ? '战术反制' : 'TACTICS'}
              </div>
              <div className="flex items-center gap-1">
                <UtilitySlotButton
                  testId="tactical-dash-btn"
                  hotkey="Shf"
                  label={lang === 'zh' ? '闪避' : 'Dash'}
                  title={lang === 'zh' ? '[Shift] 战术翻滚躲避红圈' : '[Shift] Tactical Evade'}
                  icon={<Wind className="w-4 h-4 text-[#7dd3fc]" />}
                  disabled={dashCd > 0}
                  cooldownSec={dashCd / 10}
                  maxCooldownSec={5}
                  accentClass="border-[#0284c7] bg-[#0c2236] hover:border-[#7dd3fc] text-[#bae6fd]"
                  activeClass="border-[#38bdf8] bg-[#0e3452] text-white"
                  onClick={triggerTacticalDash}
                />

                <UtilitySlotButton
                  testId="tactical-aegis-btn"
                  hotkey="Q"
                  label={lang === 'zh' ? '圣盾' : 'Aegis'}
                  subText={aegisUp ? `${((tac?.aegisWallTicks ?? 0) / 10).toFixed(1)}s` : undefined}
                  title={lang === 'zh' ? '[Q] 全队圣盾壁垒 (-50% 受伤)' : '[Q] Party Aegis Wall'}
                  icon={<Shield className="w-4 h-4 text-[#fde68a]" />}
                  active={aegisUp}
                  disabled={!aegisUp && aegisCd > 0}
                  cooldownSec={aegisUp ? 0 : aegisCd / 10}
                  maxCooldownSec={18}
                  accentClass="border-[#b4832c] bg-[#2a200a] hover:border-[#ffd75e] text-[#fde68a]"
                  activeClass="border-[#ffd75e] bg-[#4a3609] text-[#fffbeb] shadow-[0_0_10px_rgba(255,215,94,0.65)]"
                  onClick={triggerAegisWall}
                />

                <div className="relative">
                  <UtilitySlotButton
                    testId="tactical-heroism-btn"
                    hotkey="E"
                    label={lang === 'zh' ? '嗜血' : 'Hero'}
                    subText={
                      heroUp
                        ? `${((tac?.heroismTicks ?? 0) / 10).toFixed(1)}s`
                        : `${Math.round(overdrivePct)}%`
                    }
                    title={lang === 'zh' ? '[E] 嗜血过载 (+急速/暴击)' : '[E] Heroism Overdrive'}
                    icon={<Zap className="w-4 h-4 text-[#fb923c]" />}
                    active={heroUp}
                    disabled={!heroReady && !heroUp}
                    accentClass="border-[#ea580c] bg-[#381408] hover:border-[#ffd75e] text-[#ffba6b]"
                    activeClass="border-[#ff8a4c] bg-[#661d09] text-[#ffe08a] shadow-[0_0_10px_rgba(249,115,22,0.7)]"
                    onClick={triggerHeroismOverdrive}
                  />
                  <span data-testid="overdrive-gauge" className="sr-only">
                    {Math.round(overdrivePct)}%
                  </span>
                </div>

                <UtilitySlotButton
                  testId="rally-banner-btn"
                  hotkey="G"
                  label={lang === 'zh' ? '战旗' : 'Flag'}
                  subText={
                    bannerActive && manual.rallyBanner
                      ? `${(manual.rallyBanner.remainingTicks / 10).toFixed(0)}s`
                      : undefined
                  }
                  title={t(lang, 'rallyBannerBtn')}
                  icon={<Flag className="w-4 h-4 text-[#f0d078]" />}
                  active={bannerActive}
                  accentClass="border-[#8a6d2f] bg-[#1e1b12] hover:border-[#f0d078] text-[#f0d078]"
                  activeClass="border-[#ffd100] bg-[#3b2d0c] text-[#ffd100]"
                  onClick={dropRallyBanner}
                />
              </div>
            </div>

            {/* Vertical Brass Divider */}
            <div className="w-px h-11 bg-[#c89b3c]/35 shrink-0" aria-hidden="true" />

            {/* BAY C: WAR-RIG, ROYAL MOUNT & GUARDIAN PET ([V], [Z], [F]) */}
            <div className="flex flex-col gap-0.5">
              <div className="px-0.5 text-[8px] font-bold tracking-wider uppercase text-[#fbbf24]">
                {lang === 'zh' ? '载具与召唤' : 'RIG & MOUNT'}
              </div>
              <div className="flex items-center gap-1">
                <UtilitySlotButton
                  testId="hud-toggle-warrig-btn"
                  hotkey="V"
                  label={warRig.deployed ? (lang === 'zh' ? '离车' : 'Exit') : lang === 'zh' ? '战车' : 'Rig'}
                  title={
                    lang === 'zh'
                      ? '[V] 登乘/退出矮人蒸汽战车 · 右键打开改装车库'
                      : '[V] Toggle Steam War-Rig · R-Click Garage'
                  }
                  icon={<Cog className="w-4 h-4 text-[#f59e0b]" />}
                  active={warRig.deployed}
                  accentClass="border-[#d97706] bg-[#2e1807] hover:border-[#fbbf24] text-[#fde68a]"
                  activeClass="border-[#fbbf24] bg-[#5c2b09] text-[#fef08a] shadow-[0_0_10px_rgba(245,158,11,0.7)]"
                  onClick={toggleWarRigMode}
                  onRightClick={() => setActiveModal('WAR_RIG_GARAGE')}
                />

                {!warRig.deployed && (
                  <UtilitySlotButton
                    testId="hud-toggle-mount-btn"
                    hotkey="Z"
                    label={stables.mounted ? (lang === 'zh' ? '下马' : 'Off') : lang === 'zh' ? '坐骑' : 'Mount'}
                    title={
                      lang === 'zh'
                        ? '[Z] 召唤/下马皇家坐骑 · 右键打开马厩'
                        : '[Z] Toggle Royal Mount · R-Click Stables'
                    }
                    icon={<Crown className="w-4 h-4 text-[#f0d078]" />}
                    active={stables.mounted}
                    accentClass="border-[#9a7b34] bg-[#1e1a12] hover:border-[#f0d078] text-[#e6decb]"
                    activeClass="border-[#f0d078] bg-[#3b2d0c] text-[#ffd100]"
                    onClick={toggleMountMode}
                    onRightClick={() => setActiveModal('STABLES_PETS')}
                  />
                )}

                {!warRig.deployed && stables.mounted && (
                  <UtilitySlotButton
                    testId="hud-cavalry-charge-btn"
                    hotkey="⚡"
                    label={lang === 'zh' ? '冲锋' : 'Chg'}
                    title={lang === 'zh' ? '骑乘破阵冲锋' : 'Cavalry Charge'}
                    icon={<Zap className="w-4 h-4 text-[#fb923c]" />}
                    disabled={stables.chargeCooldownTicks > 0}
                    cooldownSec={stables.chargeCooldownTicks / 10}
                    maxCooldownSec={15}
                    accentClass="border-[#f97316] bg-[#431407] hover:border-[#fdba74] text-[#fed7aa]"
                    activeClass="border-[#fb923c] bg-[#66200b] text-white"
                    onClick={triggerCavalryCharge}
                  />
                )}

                {pet.active && (
                  <UtilitySlotButton
                    testId="hud-pet-soul-btn"
                    hotkey="F"
                    label={lang === 'zh' ? `兽魂S${pet.stage}` : `PetS${pet.stage}`}
                    title={lang === 'zh' ? `[F] ${activePetDef.beastSoulNameZh}` : `[F] ${activePetDef.beastSoulNameEn}`}
                    icon={<Sparkles className="w-4 h-4 text-[#c084fc]" />}
                    disabled={pet.beastSoulCooldownTicks > 0}
                    cooldownSec={pet.beastSoulCooldownTicks / 10}
                    maxCooldownSec={25}
                    accentClass="border-[#9333ea] bg-[#241338] hover:border-[#d8b4fe] text-[#e9d5ff]"
                    activeClass="border-[#c084fc] bg-[#3c1b5e] text-white"
                    onClick={triggerPetBeastSoul}
                    onRightClick={() => setActiveModal('STABLES_PETS')}
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        <GryphonEndcap flipped />
      </div>
    </div>
  );
};
