import React from 'react';
import {
  Backpack,
  Check,
  Compass,
  Crown,
  Flame,
  Gem,
  Hammer,
  Megaphone,
  Pickaxe,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  Wrench,
} from 'lucide-react';
import { getZone } from '../sim/data/zones';
import { calculatePartyRepairCost } from '../sim/systems/hardcorePacing';
import {
  RUN_SYNERGY_DEFS,
  SHRINE_BUFF_TO_SYNERGY,
} from '../sim/systems/playabilityEngine';
import {
  WAVE_SHRINE_BUFFS,
  type WaveRespiteInterval,
} from '../sim/systems/wavePacingEngine';
import { useGameStore } from '../store/useGameStore';

const INTERVALS: WaveRespiteInterval[] = [3, 5, 10];

export const WavePacingStrip: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const setWavePacingConfig = useGameStore((s) => s.setWavePacingConfig);
  const enterCampRespiteNow = useGameStore((s) => s.enterCampRespiteNow);

  if (!snapshot?.wavePacing) return null;
  const wp = snapshot.wavePacing;
  const activeBuff = wp.activeBlessing ? WAVE_SHRINE_BUFFS[wp.activeBlessing] : null;
  const isZh = lang === 'zh';

  return (
    <div
      data-testid="wave-pacing-strip"
      className="pointer-events-auto flex items-center gap-2 px-2.5 py-1 rounded bg-[#0e121c]/92 border border-[#c89b3c]/35 text-[11px] shadow-md"
    >
      <div className="flex items-center gap-1.5 text-[#f4d482] font-bold">
        <Flame className="w-3.5 h-3.5 text-[#f59e0b]" />
        <span className="font-mono-nums">
          {isZh
            ? `巡逻第 ${wp.currentWave} 遇 · 休整 ${wp.wavesClearedInCycle}/${wp.wavesPerRespite}`
            : `Wave ${wp.currentWave} · Camp ${wp.wavesClearedInCycle}/${wp.wavesPerRespite}`}
        </span>
      </div>

      <span className="h-3 w-px bg-[#c89b3c]/25" />

      <div className="flex items-center gap-0.5" role="group" aria-label="Respite cadence">
        {INTERVALS.map((n) => (
          <button
            key={n}
            type="button"
            data-testid={`wave-interval-${n}`}
            onClick={(e) => {
              e.currentTarget.blur();
              setWavePacingConfig({ wavesPerRespite: n });
            }}
            className={`px-1.5 py-0.5 rounded-xs text-[10px] font-bold cursor-pointer transition-colors ${
              wp.wavesPerRespite === n
                ? 'bg-[#c89b3c] text-[#0c0e14]'
                : 'bg-[#171c29] text-[#b4ab97] hover:text-[#f5efdf]'
            }`}
          >
            {isZh ? `${n}波` : `${n}W`}
          </button>
        ))}
      </div>

      <label className="flex items-center gap-1 cursor-pointer select-none text-[10px] text-[#d6ceb9] hover:text-white">
        <input
          type="checkbox"
          data-testid="wave-auto-advance-toggle"
          checked={wp.autoAdvance}
          onChange={(e) => setWavePacingConfig({ autoAdvance: e.target.checked })}
          className="accent-[#c89b3c] w-3 h-3 cursor-pointer"
        />
        <span>{isZh ? '自动连推' : 'Auto-Chain'}</span>
      </label>

      {activeBuff && (
        <span
          className="px-1.5 py-0.5 rounded-xs text-[10px] font-bold border"
          style={{
            borderColor: `${activeBuff.accentHex}80`,
            color: activeBuff.accentHex,
            backgroundColor: '#141824',
          }}
          title={isZh ? activeBuff.descZh : activeBuff.descEn}
        >
          ✦ {isZh ? activeBuff.nameZh : activeBuff.nameEn}
        </span>
      )}

      {!wp.inRespite && (
        <button
          type="button"
          data-testid="enter-camp-respite-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            enterCampRespiteNow();
          }}
          className="px-2 py-0.5 rounded-xs text-[10px] font-bold bg-[#3b2110] border border-[#f59e0b]/60 text-[#fde68a] hover:bg-[#522d14] cursor-pointer transition-colors"
        >
          {isZh ? '扎营探索整备' : 'Pitch Camp'}
        </button>
      )}
    </div>
  );
};

export const CampRespiteOverlay: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const equipBestAll = useGameStore((s) => s.equipBestAll);
  const repairAllEquipment = useGameStore((s) => s.repairAllEquipment);
  const pickWaveShrineBuff = useGameStore((s) => s.pickWaveShrineBuff);
  const soundNextWaveHorn = useGameStore((s) => s.soundNextWaveHorn);
  const setWavePacingConfig = useGameStore((s) => s.setWavePacingConfig);
  const gatherZoneEcology = useGameStore((s) => s.gatherZoneEcology);

  if (!snapshot?.wavePacing?.inRespite || activeModal) return null;

  const wp = snapshot.wavePacing;
  const isZh = lang === 'zh';
  const repairCost = calculatePartyRepairCost(snapshot.party);
  const zone = getZone(snapshot.zoneId);
  const eco = zone.ecology;

  return (
    <section
      data-testid="camp-respite-panel"
      aria-label="Campfire Safe Respite"
      className="pointer-events-auto w-[min(700px,calc(100vw-32px))] rounded-md bg-[#111521]/96 border-2 border-[#d4a548] shadow-[0_12px_36px_rgba(0,0,0,0.78)] overflow-hidden"
    >
      {/* Top Outpost Camp Banner */}
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#1c1610] border-b border-[#d4a548]/40">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded bg-[#4a260e] border border-[#f59e0b]/70 flex items-center justify-center shrink-0">
            <Flame className="w-4 h-4 text-[#fbbf24]" />
          </div>
          <div>
            <div className="text-[12px] font-black tracking-wide text-[#fde68a]">
              {isZh
                ? `【${eco?.outpostName ?? eco?.outpostZh ?? '前哨安全营地'}】区域探索 · 铁匠整备 · 营地休整`
                : 'OUTPOST SAFE CAMP · EXPLORE, FORGE & PREPARE'}
            </div>
            <div className="text-[10.5px] text-[#c7bfa8]">
              {isZh
                ? '全队状态已回满 · 可采集矿草、完成支线、开启秘匣或前往主城强化后再出发'
                : 'Party restored · Gather, explore hidden chests, forge gear, or travel the continent'}
            </div>
          </div>
        </div>
        <div className="text-[11px] font-mono-nums font-bold px-2 py-0.5 rounded bg-[#272017] border border-[#c89b3c]/45 text-[#f4d482] shrink-0">
          {snapshot.gold}金 · {snapshot.arcaneDust}尘
        </div>
      </div>

      {/* Regional Outpost Exploration Actions (Breaking monotonous wave loop!) */}
      <div className="px-4 py-2.5 border-b border-[#c89b3c]/20 bg-[#131826] space-y-2">
        <div className="text-[10.5px] font-bold text-[#ffe07d]">
          {isZh ? '✦ 当前疆域生态交互（探索富矿、支线任务、秘匣与银龙精英）' : '✦ Regional Outpost Exploration'}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => gatherZoneEcology(snapshot.zoneId, 'ORE_HERB')}
            className="p-2 rounded bg-[#0d111a] hover:bg-[#192233] border border-[#38bdf8]/35 text-left cursor-pointer"
          >
            <div className="flex items-center gap-1 text-[11px] font-bold text-[#7dd3fc]">
              <Pickaxe className="w-3.5 h-3.5 shrink-0" />
              <span>{isZh ? '采集矿草' : 'Gather'}</span>
            </div>
            <div className="text-[9.5px] text-[#9b9587] truncate">{eco?.oreHerbNode ?? eco?.gatheringNodeZh ?? '富矿脉与灵草'}</div>
          </button>

          <button
            type="button"
            onClick={() => gatherZoneEcology(snapshot.zoneId, 'SIDE_QUEST')}
            className="p-2 rounded bg-[#0d111a] hover:bg-[#241d10] border border-[#f5c542]/45 text-left cursor-pointer"
          >
            <div className="flex items-center gap-1 text-[11px] font-bold text-[#ffe07d]">
              <ScrollText className="w-3.5 h-3.5 shrink-0" />
              <span>{isZh ? '支线悬赏' : 'Side Quest'}</span>
            </div>
            <div className="text-[9.5px] text-[#9b9587] truncate">{eco?.sideQuestTitle ?? eco?.sideQuestZh ?? '守备官委托'}</div>
          </button>

          <button
            type="button"
            onClick={() => gatherZoneEcology(snapshot.zoneId, 'HIDDEN_CHEST')}
            className="p-2 rounded bg-[#0d111a] hover:bg-[#1f152c] border border-[#c084fc]/45 text-left cursor-pointer"
          >
            <div className="flex items-center gap-1 text-[11px] font-bold text-[#d8b4fe]">
              <Gem className="w-3.5 h-3.5 shrink-0" />
              <span>{isZh ? '洞窟秘匣' : 'Chest'}</span>
            </div>
            <div className="text-[9.5px] text-[#9b9587] truncate">{eco?.hiddenChestName ?? eco?.hiddenTreasureZh ?? '隐藏宝箱'}</div>
          </button>

          <button
            type="button"
            onClick={() => gatherZoneEcology(snapshot.zoneId, 'RARE_ELITE')}
            className="p-2 rounded bg-[#0d111a] hover:bg-[#2b1515] border border-[#f97316]/45 text-left cursor-pointer"
          >
            <div className="flex items-center gap-1 text-[11px] font-bold text-[#fdba74]">
              <Crown className="w-3.5 h-3.5 shrink-0" />
              <span>{isZh ? '银龙精英' : 'Rare Elite'}</span>
            </div>
            <div className="text-[9.5px] text-[#9b9587] truncate">{eco?.rareEliteName ?? eco?.rareEliteZh ?? '稀有首领'}</div>
          </button>
        </div>
      </div>

      {/* Town Services Quick Actions */}
      <div className="px-4 py-2 flex flex-wrap items-center gap-1.5 border-b border-[#c89b3c]/20 bg-[#141926]">
        <button
          type="button"
          onClick={() => equipBestAll()}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-bold bg-[#1d283a] border border-[#38bdf8]/45 text-[#bae6fd] hover:bg-[#25344d] cursor-pointer"
        >
          <Swords className="w-3.5 h-3.5" />
          <span>{isZh ? '一键全队换装' : 'Auto-Equip All'}</span>
        </button>

        <button
          type="button"
          onClick={() => repairAllEquipment()}
          disabled={repairCost <= 0}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-bold border ${
            repairCost > 0
              ? 'bg-[#362312] border-[#f59e0b]/60 text-[#fde68a] hover:bg-[#4a3017] cursor-pointer'
              : 'bg-[#191e2b] border-[#334155]/50 text-[#64748b] cursor-default'
          }`}
        >
          <Wrench className="w-3.5 h-3.5" />
          <span>{repairCost > 0 ? `修理 (${repairCost}金)` : '耐久 100%'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('BAG')}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-bold bg-[#1d2230] border border-[#c89b3c]/40 text-[#e7dec9] hover:bg-[#272e40] cursor-pointer"
        >
          <Backpack className="w-3.5 h-3.5 text-[#eab308]" />
          <span>{isZh ? `3D 角色与背包 (${snapshot.inventory.length})` : `Armory (${snapshot.inventory.length})`}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('SANCTUARY')}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-bold bg-[#1d2230] border border-[#c89b3c]/40 text-[#e7dec9] hover:bg-[#272e40] cursor-pointer"
        >
          <Hammer className="w-3.5 h-3.5 text-[#f97316]" />
          <span>{isZh ? '主城铁匠与专业' : 'Town Forge'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('MAP')}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-bold bg-[#1d2230] border border-[#c89b3c]/40 text-[#e7dec9] hover:bg-[#272e40] cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5 text-[#38bdf8]" />
          <span>{isZh ? '羊皮纸大地图' : 'Continent Map'}</span>
        </button>
      </div>

      {/* Optional Campfire Shrine Blessing */}
      <div className="px-4 py-2">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#f4d482]">
            <Sparkles className="w-3.5 h-3.5 text-[#fbbf24]" />
            <span>{isZh ? '营地圣坛赐福（可选）' : 'Optional Campfire Blessing'}</span>
          </div>
          {wp.shrinePickedThisRespite && wp.activeBlessing && (
            <span className="text-[10px] font-bold text-[#4ade80]">
              {isZh ? '✓ 赐福已生效' : '✓ Active'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {wp.shrineChoices.map((buffId) => {
            const def = WAVE_SHRINE_BUFFS[buffId];
            if (!def) return null;
            const selected = wp.activeBlessing === buffId && wp.shrinePickedThisRespite;
            const synTag = SHRINE_BUFF_TO_SYNERGY[buffId];
            const synDef = RUN_SYNERGY_DEFS[synTag];
            const synCount = snapshot.playability?.synergyCounts[synTag] ?? 0;
            return (
              <button
                key={buffId}
                type="button"
                data-testid={`wave-shrine-choice-${buffId}`}
                onClick={() => pickWaveShrineBuff(buffId)}
                className={`text-left p-2 rounded border transition-all cursor-pointer ${
                  selected
                    ? 'bg-[#21293b] border-[#fbbf24] ring-1 ring-[#fbbf24]/80'
                    : 'bg-[#171c29] border-[#c89b3c]/30 hover:border-[#f4d482]/70'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-black" style={{ color: def.accentHex }}>
                    {isZh ? def.nameZh : def.nameEn}
                  </span>
                  {selected ? (
                    <Check className="w-3.5 h-3.5 text-[#4ade80]" />
                  ) : (
                    <Shield className="w-3 h-3 text-[#64748b]" />
                  )}
                </div>
                <div className="text-[10px] text-[#d1cab8] mt-0.5 line-clamp-1">
                  {isZh ? def.descZh : def.descEn}
                </div>
                <div className="text-[9px] font-bold mt-1" style={{ color: synDef.accentHex }}>
                  ◆ {isZh ? synDef.nameZh : synDef.nameEn} ({synCount}/{synDef.threshold})
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer CTA */}
      <div className="px-4 py-2 bg-[#0e121b] border-t border-[#c89b3c]/30 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 cursor-pointer select-none text-[11px] text-[#d6ceb9] hover:text-white">
          <input
            type="checkbox"
            data-testid="camp-auto-advance-checkbox"
            checked={wp.autoAdvance}
            onChange={(e) => setWavePacingConfig({ autoAdvance: e.target.checked })}
            className="accent-[#d4a548] w-3.5 h-3.5 cursor-pointer"
          />
          <span>{isZh ? '自动巡逻推进' : 'Auto-Advance'}</span>
        </label>

        <button
          type="button"
          data-testid="sound-wave-horn-btn"
          onClick={() => soundNextWaveHorn()}
          className="flex items-center gap-2 px-4 py-1.5 rounded font-black text-[12px] tracking-wide bg-gradient-to-b from-[#e8b948] to-[#b87b1e] text-[#120e07] border border-[#fde68a] shadow-[0_0_16px_rgba(232,185,72,0.4)] hover:brightness-110 cursor-pointer"
        >
          <Megaphone className="w-4 h-4" />
          <span>
            {wp.nextIsBossWave
              ? isZh
                ? '整备完毕 · 挑战区域首领！'
                : 'Ready · Challenge Area Boss!'
              : isZh
              ? '整备完毕 · 继续探索前方战区'
              : 'Ready · Continue Adventure'}
          </span>
        </button>
      </div>
    </section>
  );
};
