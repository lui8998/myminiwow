import React, { useState } from 'react';
import { Crown, Heart, Shield, Sparkles, Swords, X, Zap } from 'lucide-react';
import {
  BARDING_SLOTS,
  getBardingUpgradeCost,
  MAX_BARDING_TIER,
  MOUNT_LIST,
  PET_CATALOG,
  PET_LIST,
  type BardingSlotId,
} from '../sim/systems/mountsAndPetsEngine';
import { useGameStore } from '../store/useGameStore';

const BARDING_LABELS: Record<
  BardingSlotId,
  { nameEn: string; nameZh: string; descEn: string; descZh: string }
> = {
  SADDLE: {
    nameEn: 'Reinforced War Saddle',
    nameZh: '强化战鞍',
    descEn: 'Reduces Daze chance on hit & Cavalry Charge CD',
    descZh: '降低受击晕眩落马概率并缩短骑乘冲锋冷却',
  },
  BARDING_ARMOR: {
    nameEn: 'Plated Horse Barding',
    nameZh: '重铸板甲马铠',
    descEn: 'Adds mounted damage reduction & 3D armor plates',
    descZh: '提供骑乘减伤并在坐骑模型上挂载 3D 马铠',
  },
  HORSESHOES: {
    nameEn: 'Mithril Spurs & Horseshoes',
    nameZh: '秘银蹄铁与马刺',
    descEn: 'Boosts gallop speed & Cavalry Trample knockback',
    descZh: '提升冲刺移速与骑乘破阵践踏伤害与击退',
  },
};

export const StablesAndPetsModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);

  const toggleMountMode = useGameStore((s) => s.toggleMountMode);
  const unlockMount = useGameStore((s) => s.unlockMount);
  const selectMount = useGameStore((s) => s.selectMount);
  const upgradeMountBarding = useGameStore((s) => s.upgradeMountBarding);
  const triggerCavalryCharge = useGameStore((s) => s.triggerCavalryCharge);

  const unlockPet = useGameStore((s) => s.unlockPet);
  const selectPet = useGameStore((s) => s.selectPet);
  const togglePetActive = useGameStore((s) => s.togglePetActive);
  const feedPetTreat = useGameStore((s) => s.feedPetTreat);
  const triggerPetBeastSoul = useGameStore((s) => s.triggerPetBeastSoul);

  const [tab, setTab] = useState<'STABLES' | 'PETS'>('STABLES');

  if (activeModal !== 'STABLES_PETS' || !snapshot) return null;

  const { stables, pet } = snapshot.mountsAndPets;
  const { mountSpecs, petSpecs } = snapshot;
  const mc = snapshot.party.find((p) => p.isMainCharacter) ?? snapshot.party[0];
  const activePetDef = PET_CATALOG[pet.activePetId];
  const petXpPct = Math.max(0, Math.min(100, (pet.xp / Math.max(1, pet.xpToNext)) * 100));

  return (
    <div
      data-testid="stables-pets-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="mmo-panel rounded w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden border-2 border-[#c89b3c] bg-[#0e111a]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 bg-[#151822] border-b border-[#c89b3c]/35">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f0d078] flex items-center gap-2">
              <Crown className="w-5 h-5 text-[#f0d078]" />
              <span>
                {lang === 'zh'
                  ? '皇家马厩与全职业守护战宠'
                  : 'Royal Stables & Guardian Pet Menagerie'}
              </span>
            </h2>
            <p className="text-xs text-[#b4ab97] mt-0.5 font-mono-nums">
              {lang === 'zh'
                ? `主角 ${mc.level}级 · 金币 ${snapshot.gold}金 · 奥术之尘 ${snapshot.arcaneDust} · 快捷键 [Z] 上下马`
                : `Hero Lv.${mc.level} · ${snapshot.gold}g · ${snapshot.arcaneDust} Dust · Hotkey [Z] Mount`}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 bg-[#0c0f17] p-1 rounded border border-white/10">
              <button
                type="button"
                data-testid="stables-tab-mounts"
                onClick={() => setTab('STABLES')}
                className={`px-3 py-1 rounded-xs text-xs font-bold whitespace-nowrap cursor-pointer ${
                  tab === 'STABLES'
                    ? 'bg-[#c89b3c] text-[#0c0e14]'
                    : 'text-[#cfc7b4] hover:text-white'
                }`}
              >
                {lang === 'zh' ? '皇家马厩与马铠' : 'Mounts & Barding'}
              </button>
              <button
                type="button"
                data-testid="stables-tab-pets"
                onClick={() => setTab('PETS')}
                className={`px-3 py-1 rounded-xs text-xs font-bold whitespace-nowrap cursor-pointer ${
                  tab === 'PETS'
                    ? 'bg-[#c89b3c] text-[#0c0e14]'
                    : 'text-[#cfc7b4] hover:text-white'
                }`}
              >
                {lang === 'zh' ? '三阶守护战宠' : 'Guardian Pets'}
              </button>
            </div>
            <button
              type="button"
              aria-label="Close Royal Stables"
              onClick={() => setActiveModal(null)}
              className="p-1.5 rounded bg-[#1c2130] text-[#cfc7b4] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'STABLES' ? (
            <>
              {/* Mounted Telemetry & Quick Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#131722] border border-white/10 rounded p-3.5">
                <div className="flex items-center gap-5 font-mono-nums text-xs text-[#e6decb]">
                  <div>
                    <div className="text-[10px] text-[#9b9587]">
                      {lang === 'zh' ? '骑乘速度' : 'Gallop Speed'}
                    </div>
                    <div className="text-sm font-bold text-[#7dd3fc]">
                      {mountSpecs.mountedSpeedUps.toFixed(1)} u/s
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#9b9587]">
                      {lang === 'zh' ? '马铠减伤' : 'Mounted DR'}
                    </div>
                    <div className="text-sm font-bold text-[#4ade80]">
                      {Math.round(mountSpecs.mountedDamageReductionPct * 100)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#9b9587]">
                      {lang === 'zh' ? '冲锋破阵伤害' : 'Cavalry Trample'}
                    </div>
                    <div className="text-sm font-bold text-[#fbbf24]">
                      {mountSpecs.trampleDamageBase} ({mountSpecs.trampleKnockbackUnits.toFixed(1)}u)
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="stables-toggle-mount-btn"
                    onClick={() => toggleMountMode()}
                    className={`px-3.5 py-1.5 rounded text-xs font-bold whitespace-nowrap cursor-pointer ${
                      stables.mounted
                        ? 'bg-[#7c2d12] text-[#fef08a] border border-[#f97316]'
                        : 'bg-[#c89b3c] text-[#0c0e14]'
                    }`}
                  >
                    {stables.mounted
                      ? lang === 'zh'
                        ? '立即下马 [Z]'
                        : 'Dismount [Z]'
                      : lang === 'zh'
                      ? '召唤坐骑 [Z]'
                      : 'Summon Mount [Z]'}
                  </button>
                  <button
                    type="button"
                    data-testid="stables-charge-btn"
                    disabled={!stables.mounted || stables.chargeCooldownTicks > 0}
                    onClick={() => triggerCavalryCharge()}
                    className="px-3.5 py-1.5 rounded text-xs font-bold bg-[#b45309] hover:bg-[#d97706] text-white disabled:opacity-40 cursor-pointer whitespace-nowrap flex items-center gap-1"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>
                      {stables.chargeCooldownTicks > 0
                        ? `${(stables.chargeCooldownTicks / 10).toFixed(1)}s`
                        : lang === 'zh'
                        ? '骑乘冲锋破阵'
                        : 'Cavalry Charge'}
                    </span>
                  </button>
                </div>
              </div>

              {/* 3 Barding Armor Slots */}
              <div>
                <h3 className="font-display text-sm font-bold text-[#f0d078] mb-2.5 flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-[#c89b3c]" />
                  <span>
                    {lang === 'zh' ? '战马马铠与鞍具锻造（T0 → T4）' : 'Mount Barding & Tack Upgrades (T0 → T4)'}
                  </span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {BARDING_SLOTS.map((slot) => {
                    const tier = stables.barding[slot];
                    const cost = getBardingUpgradeCost(tier);
                    const meta = BARDING_LABELS[slot];
                    const canAfford =
                      cost !== null &&
                      snapshot.gold >= cost.gold &&
                      snapshot.arcaneDust >= cost.arcaneDust;
                    return (
                      <div
                        key={slot}
                        className="rounded bg-[#141824] border border-white/12 p-3 flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#f5e7c4]">
                              {lang === 'zh' ? meta.nameZh : meta.nameEn}
                            </span>
                            <span className="font-mono-nums text-xs font-bold text-[#f0d078]">
                              T{tier}/{MAX_BARDING_TIER}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#a59d8b] mt-1 leading-snug">
                            {lang === 'zh' ? meta.descZh : meta.descEn}
                          </p>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-white/10">
                          <span className="text-[10px] font-mono-nums text-[#94a3b8]">
                            {cost ? `${cost.gold}g · ${cost.arcaneDust} Dust` : 'MAX'}
                          </span>
                          <button
                            type="button"
                            data-testid={`upgrade-barding-${slot}`}
                            disabled={!canAfford}
                            onClick={() => upgradeMountBarding(slot)}
                            className="px-2.5 py-1 rounded text-[11px] font-bold bg-[#c89b3c] hover:bg-[#e0b352] text-[#0c0e14] disabled:opacity-35 cursor-pointer whitespace-nowrap"
                          >
                            {cost
                              ? lang === 'zh'
                                ? `锻造 T${tier + 1}`
                                : `Forge T${tier + 1}`
                              : 'MAX'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 6 Collectible Mounts (Tier 1..3) */}
              <div>
                <h3 className="font-display text-sm font-bold text-[#f0d078] mb-2.5">
                  {lang === 'zh' ? '皇家坐骑收藏（3 阶速度体系）' : 'Royal Mount Collection (3 Speed Tiers)'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {MOUNT_LIST.map((m) => {
                    const unlocked = stables.unlockedMountIds.includes(m.id);
                    const isSelected = stables.activeMountId === m.id;
                    const meetsReq = mc.level >= m.minLevel && snapshot.gold >= m.goldCost;

                    return (
                      <div
                        key={m.id}
                        className={`rounded p-3.5 border flex flex-col justify-between gap-2.5 ${
                          isSelected
                            ? 'bg-[#201a11] border-[#f0d078]'
                            : 'bg-[#131722] border-white/12'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="font-display text-sm font-bold"
                              style={{ color: m.accentHex }}
                            >
                              {lang === 'zh' ? m.nameZh : m.nameEn}
                            </span>
                            <span className="font-mono-nums text-[11px] text-[#e6decb]">
                              T{m.tier} · +{m.speedBonusPct}% {lang === 'zh' ? '移速' : 'Speed'}
                            </span>
                          </div>
                          <p className="text-xs text-[#b4ab97] mt-1">
                            {lang === 'zh' ? m.descriptionZh : m.descriptionEn}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-white/10">
                          <span className="text-[11px] font-mono-nums text-[#94a3b8]">
                            {unlocked
                              ? lang === 'zh'
                                ? '已收录马厩'
                                : 'In Stables'
                              : lang === 'zh'
                              ? `${m.minLevel}级 · ${m.goldCost}金`
                              : `Lv.${m.minLevel} · ${m.goldCost}g`}
                          </span>
                          {unlocked ? (
                            <button
                              type="button"
                              data-testid={`select-mount-${m.id}`}
                              disabled={isSelected}
                              onClick={() => selectMount(m.id)}
                              className={`px-3 py-1 rounded text-xs font-bold cursor-pointer whitespace-nowrap ${
                                isSelected
                                  ? 'bg-[#2b2416] text-[#f0d078] cursor-default'
                                  : 'bg-[#1e293b] hover:bg-[#334155] text-white'
                              }`}
                            >
                              {isSelected
                                ? lang === 'zh'
                                  ? '当前出战'
                                  : 'Active'
                                : lang === 'zh'
                                ? '设为坐骑'
                                : 'Equip Mount'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              data-testid={`unlock-mount-${m.id}`}
                              disabled={!meetsReq}
                              onClick={() => unlockMount(m.id)}
                              className="px-3 py-1 rounded text-xs font-bold bg-[#c89b3c] hover:bg-[#e0b352] text-[#0c0e14] disabled:opacity-35 cursor-pointer whitespace-nowrap"
                            >
                              {lang === 'zh' ? `驯服购买 (${m.goldCost}金)` : `Purchase (${m.goldCost}g)`}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Active Guardian Pet Showcase */}
              <div className="rounded bg-[#131722] border border-[#c89b3c]/45 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-display text-base font-bold"
                      style={{ color: activePetDef.accentHex }}
                    >
                      {lang === 'zh'
                        ? activePetDef.stageNamesZh[pet.stage - 1]
                        : activePetDef.stageNamesEn[pet.stage - 1]}
                    </span>
                    <span className="font-mono-nums text-xs text-[#f0d078]">
                      {lang === 'zh' ? `${pet.level}级 · 第 ${pet.stage} 阶` : `Lv.${pet.level} · Stage ${pet.stage}/3`} ({petSpecs.visualScale.toFixed(2)}x)
                    </span>
                  </div>
                  <div className="text-xs text-[#cbd5e1] flex flex-wrap gap-x-4 gap-y-1 font-mono-nums">
                    <span>
                      {lang === 'zh' ? '兽魂技' : 'Beast Soul'}:{' '}
                      <strong className="text-[#fde047]">
                        {lang === 'zh' ? activePetDef.beastSoulNameZh : activePetDef.beastSoulNameEn}
                      </strong>
                    </span>
                    <span>
                      {lang === 'zh' ? '攻击力' : 'ATK'}: {petSpecs.attackDamage}
                    </span>
                    <span>
                      {lang === 'zh' ? '自动拾取战利品' : 'Auto-Looted'}: {pet.totalLootFetched}
                    </span>
                  </div>
                  {/* Pet Evolution XP Bar */}
                  <div className="relative h-3.5 w-full max-w-md rounded-xs bg-[#0c0f17] border border-white/15 overflow-hidden mt-1">
                    <div
                      className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#0284c7] to-[#38bdf8]"
                      style={{ width: `${petXpPct.toFixed(1)}%` }}
                    />
                    <div className="relative z-10 flex items-center justify-center h-full text-[9px] font-mono-nums font-bold text-white mmo-text-stroke">
                      XP {pet.xp} / {pet.xpToNext} ({Math.round(petXpPct)}%)
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="pet-feed-treat-btn"
                    disabled={snapshot.gold < 25}
                    onClick={() => feedPetTreat()}
                    className="px-3 py-1.5 rounded text-xs font-bold bg-[#15803d] hover:bg-[#16a34a] text-white disabled:opacity-40 cursor-pointer flex items-center gap-1 whitespace-nowrap"
                  >
                    <Heart className="w-3.5 h-3.5" />
                    <span>{lang === 'zh' ? '喂食秘制肉干 (25g)' : 'Feed Treat (25g)'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="pet-beast-soul-btn"
                    disabled={!pet.active || pet.beastSoulCooldownTicks > 0}
                    onClick={() => triggerPetBeastSoul()}
                    className="px-3 py-1.5 rounded text-xs font-bold bg-[#9333ea] hover:bg-[#a855f7] text-white disabled:opacity-40 cursor-pointer flex items-center gap-1 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {pet.beastSoulCooldownTicks > 0
                        ? `${(pet.beastSoulCooldownTicks / 10).toFixed(0)}s`
                        : lang === 'zh'
                        ? '释放兽魂技'
                        : 'Cast Beast Soul'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePetActive()}
                    className="px-3 py-1.5 rounded text-xs font-semibold bg-[#1e293b] hover:bg-[#334155] text-[#e2e8f0] cursor-pointer whitespace-nowrap"
                  >
                    {pet.active
                      ? lang === 'zh'
                        ? '收回战宠'
                        : 'Dismiss'
                      : lang === 'zh'
                      ? '召唤出战'
                      : 'Summon'}
                  </button>
                </div>
              </div>

              {/* 6 Guardian Pet Species */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {PET_LIST.map((pDef) => {
                  const unlocked = pet.unlockedPetIds.includes(pDef.id);
                  const isSelected = pet.activePetId === pDef.id;
                  const canAfford = snapshot.gold >= pDef.goldCost;

                  return (
                    <div
                      key={pDef.id}
                      className={`rounded p-3.5 border flex flex-col justify-between gap-2.5 ${
                        isSelected
                          ? 'bg-[#1a1829] border-[#c084fc]'
                          : 'bg-[#131722] border-white/12'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="font-display text-sm font-bold"
                            style={{ color: pDef.accentHex }}
                          >
                            {lang === 'zh' ? pDef.nameZh : pDef.nameEn}
                          </span>
                          <span className="font-mono-nums text-[11px] text-[#cbd5e1] flex items-center gap-1">
                            <Swords className="w-3 h-3 text-[#f59e0b]" />
                            {pDef.baseAttackPower} AP
                          </span>
                        </div>
                        <div className="text-[11px] text-[#d8b4fe] mt-1">
                          {lang === 'zh' ? '兽魂终结技：' : 'Beast Soul: '}
                          {lang === 'zh' ? pDef.beastSoulNameZh : pDef.beastSoulNameEn}
                        </div>
                        <div className="text-[10px] text-[#9b9587] mt-1">
                          {lang === 'zh'
                            ? `进化路线：${pDef.stageNamesZh.join(' → ')}`
                            : `Evolution: ${pDef.stageNamesEn.join(' → ')}`}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-white/10">
                        <span className="text-[11px] font-mono-nums text-[#94a3b8]">
                          {unlocked
                            ? lang === 'zh'
                              ? '已契约守护'
                              : 'Bonded'
                            : `${pDef.goldCost}g`}
                        </span>
                        {unlocked ? (
                          <button
                            type="button"
                            data-testid={`select-pet-${pDef.id}`}
                            disabled={isSelected}
                            onClick={() => selectPet(pDef.id)}
                            className={`px-3 py-1 rounded text-xs font-bold cursor-pointer whitespace-nowrap ${
                              isSelected
                                ? 'bg-[#2e1f47] text-[#e9d5ff] cursor-default'
                                : 'bg-[#1e293b] hover:bg-[#334155] text-white'
                            }`}
                          >
                            {isSelected
                              ? lang === 'zh'
                                ? '当前出战'
                                : 'Active'
                              : lang === 'zh'
                              ? '切换出战'
                              : 'Summon Pet'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            data-testid={`unlock-pet-${pDef.id}`}
                            disabled={!canAfford}
                            onClick={() => unlockPet(pDef.id)}
                            className="px-3 py-1 rounded text-xs font-bold bg-[#c89b3c] hover:bg-[#e0b352] text-[#0c0e14] disabled:opacity-35 cursor-pointer whitespace-nowrap"
                          >
                            {lang === 'zh' ? `缔结契约 (${pDef.goldCost}g)` : `Adopt (${pDef.goldCost}g)`}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
