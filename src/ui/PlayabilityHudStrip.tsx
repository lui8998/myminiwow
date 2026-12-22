import React from 'react';
import { Flame, Shield, Sparkles, Swords, Target, Tent, Wind, Zap } from 'lucide-react';
import {
  getBountyStreakMultiplier,
  getFeverModifiers,
  RUN_SYNERGY_DEFS,
  WARBAND_STANCES,
  type RunSynergyTag,
  type WarbandStance,
} from '../sim/systems/playabilityEngine';
import { useGameStore } from '../store/useGameStore';

const STANCE_ORDER: readonly { id: WarbandStance; keyHint: string }[] = [
  { id: 'SPEARHEAD', keyHint: 'F1' },
  { id: 'PHALANX', keyHint: 'F2' },
  { id: 'SKIRMISH', keyHint: 'F3' },
];

const SYNERGY_ORDER: readonly RunSynergyTag[] = [
  'EXECUTIONER',
  'ARCANE_ECHO',
  'VANGUARD',
  'GOLDEN_CRUSADE',
];

/**
 * Integrated Minimal-Text Iconic Tactical Lip (docks seamlessly inside the Top-Center Crest):
 * - Wave Pips + 1-click Camp Respite Icon
 * - 3 Iconic Warband Stance Buttons ([F1]/[F2]/[F3]) — icons only, rich tooltips
 * - Killstreak Fever / Counter Gauge (Flame + counter + bar)
 * - Live Bounty Progress Gauge (Target + progress + bar + streak multiplier + gold)
 * - Empowered Proc Indicator (⚡ +65% when active)
 */
export const PlayabilityHudStrip: React.FC = React.memo(() => {
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const setWarbandStance = useGameStore((s) => s.setWarbandStance);
  const enterCampRespiteNow = useGameStore((s) => s.enterCampRespiteNow);

  const pl = snapshot?.playability;
  if (!snapshot || !pl) return null;

  const wp = snapshot.wavePacing;
  const isZh = lang === 'zh';
  const feverDef = getFeverModifiers(pl);
  const feverPct = Math.max(0, Math.min(100, (pl.feverTimerTicks / 110) * 100));
  const counterActive = pl.counterWindowTicks > 0;
  const empoweredActive = (pl.empoweredProcTicks ?? 0) > 0 && Boolean(pl.empoweredSkillId);
  const bounty = pl.bounty;
  const bountyStreak = pl.bountyStreak ?? 0;
  const streakMult = getBountyStreakMultiplier(bountyStreak);
  const effectiveBountyGold = Math.round(bounty.rewardGold * streakMult);
  const bountyPct = Math.max(0, Math.min(100, (bounty.progress / Math.max(1, bounty.target)) * 100));

  const visibleSynergies = SYNERGY_ORDER.filter((tag) => (pl.synergyCounts[tag] ?? 0) > 0);

  return (
    <div
      data-testid="playability-hud-strip"
      className="w-full pt-1 mt-0.5 border-t border-[#c89b3c]/25 flex items-center justify-between gap-2 text-[10px]"
    >
      {/* 1. Compact Wave Pips + Camp Icon */}
      {wp && (
        <div
          data-testid="wave-pacing-strip"
          className="flex items-center gap-1.5 shrink-0"
          title={
            isZh
              ? `第 ${wp.currentWave} 波 · 距扎营休整 ${wp.wavesClearedInCycle}/${wp.wavesPerRespite}`
              : `Wave ${wp.currentWave} · Camp ${wp.wavesClearedInCycle}/${wp.wavesPerRespite}`
          }
        >
          <span className="font-mono-nums font-bold text-[#f4d482]">
            {isZh ? `第${wp.currentWave}波` : `W${wp.currentWave}`}
          </span>
          <div className="flex items-center gap-0.5">
            {Array.from({ length: Math.min(wp.wavesPerRespite, 5) }).map((_, i) => {
              const filled =
                i < Math.round((wp.wavesClearedInCycle / Math.max(1, wp.wavesPerRespite)) * Math.min(wp.wavesPerRespite, 5));
              return (
                <span
                  key={i}
                  className={`w-1.5 h-1.5 rounded-full ${
                    filled ? 'bg-[#f59e0b]' : 'bg-[#2a3042]'
                  }`}
                />
              );
            })}
          </div>
          {!wp.inRespite && (
            <button
              type="button"
              data-testid="enter-camp-respite-btn"
              tabIndex={-1}
              title={isZh ? '立即扎营休整（回血/挑神殿祝福）' : 'Pitch Camp & Pick Shrine Boon'}
              onClick={(e) => {
                e.currentTarget.blur();
                enterCampRespiteNow();
              }}
              className="p-0.5 rounded-xs bg-[#2c1a0c] border border-[#f59e0b]/50 text-[#fde68a] hover:bg-[#422610] cursor-pointer"
            >
              <Tent className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {/* 2. Iconic 3-Stance Switcher (Zero Prose) */}
      <div
        role="group"
        aria-label={isZh ? '小队战术姿态' : 'Warband Tactical Stance'}
        className="flex items-center gap-0.5 bg-[#0c0f17] rounded-xs p-0.5 border border-[#c89b3c]/25 shrink-0"
      >
        {STANCE_ORDER.map(({ id, keyHint }) => {
          const def = WARBAND_STANCES[id];
          const active = pl.stance === id;
          const Icon = id === 'SPEARHEAD' ? Swords : id === 'PHALANX' ? Shield : Wind;
          return (
            <button
              key={id}
              type="button"
              data-testid={`stance-btn-${id}`}
              aria-pressed={active}
              tabIndex={-1}
              title={`[${keyHint}] ${isZh ? def.nameZh : def.nameEn} — ${isZh ? def.descZh : def.descEn}`}
              onClick={(e) => {
                e.currentTarget.blur();
                setWarbandStance(id);
              }}
              className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-xs text-[9px] font-mono-nums font-bold transition-colors cursor-pointer ${
                active
                  ? 'text-[#0c0e14]'
                  : 'text-[#a59d8b] hover:text-white hover:bg-[#1a2030]'
              }`}
              style={active ? { backgroundColor: def.accentHex } : undefined}
            >
              <Icon className="w-3 h-3 shrink-0" />
              <span>{keyHint}</span>
            </button>
          );
        })}
      </div>

      {/* 3. Iconic Fever / Counter Gauge */}
      <div
        data-testid="fever-tier-badge"
        className={`flex items-center gap-1 px-1.5 py-0.5 rounded-xs border shrink-0 ${
          counterActive
            ? 'bg-[#3b2509] border-[#fde047] text-[#fef08a]'
            : 'bg-[#0c0f17] border-[#c89b3c]/25 text-[#e7dec9]'
        }`}
        title={
          counterActive
            ? isZh
              ? '极限闪反：下一次攻击 2.5 倍必爆！'
              : 'Perfect Counter Ready: Next strike deals 2.5x Crit!'
            : isZh
            ? `连斩狂热 ${pl.feverKills}x：急速 +${Math.round(feverDef.hasteBonus * 100)}% · 暴击 +${Math.round(feverDef.critBonus * 100)}%`
            : `Fever ${pl.feverKills}x: +${Math.round(feverDef.hasteBonus * 100)}% Haste · +${Math.round(feverDef.critBonus * 100)}% Crit`
        }
      >
        {counterActive ? (
          <>
            <Zap className="w-3 h-3 text-[#fde047] shrink-0" />
            <span className="font-mono-nums font-extrabold">2.5x</span>
          </>
        ) : (
          <>
            <Flame className="w-3 h-3 shrink-0" style={{ color: feverDef.accentHex }} />
            <span className="font-mono-nums font-bold" style={{ color: feverDef.accentHex }}>
              {pl.feverKills}x
            </span>
            <div className="w-8 h-1.5 rounded-full bg-[#1a2030] overflow-hidden">
              <div
                className="h-full transition-all duration-150"
                style={{ width: `${feverPct.toFixed(0)}%`, backgroundColor: feverDef.accentHex }}
              />
            </div>
          </>
        )}
      </div>

      {/* 4. Iconic Mini-Bounty Gauge (Icon + Bar + Multiplier + Gold Only) */}
      <div
        data-testid="live-bounty-tracker"
        className="flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-[#0c0f17] border border-[#c89b3c]/25 shrink-0"
        title={`${isZh ? bounty.titleZh : bounty.titleEn} (${bounty.progress}/${bounty.target})`}
      >
        <Target className="w-3 h-3 text-[#f59e0b] shrink-0" />
        <span className="font-mono-nums font-bold text-[#f4d482]">
          {bounty.progress}/{bounty.target}
        </span>
        <div className="w-8 h-1.5 rounded-full bg-[#1a2030] overflow-hidden">
          <div
            className="h-full bg-[#f59e0b] mmo-bar-gloss transition-all duration-150"
            style={{ width: `${bountyPct.toFixed(0)}%` }}
          />
        </div>
        {bountyStreak > 0 && (
          <span
            data-testid="bounty-streak-badge"
            className="font-mono-nums font-extrabold text-[#fbbf24]"
          >
            x{streakMult.toFixed(streakMult % 1 === 0 ? 1 : 2)}
          </span>
        )}
        <span className="font-mono-nums text-[#ffd166] font-bold">
          +{effectiveBountyGold}
          {isZh ? '金' : 'g'}
        </span>
      </div>

      {/* 5. Empowered Proc Cue OR Synergy Counters (Compact Icons Only) */}
      {empoweredActive && (
        <div
          data-testid="hud-empowered-proc"
          title={isZh ? '瞬发强化技能已触发（0 消耗 +65% 伤害）' : 'Empowered Instant Proc Ready (0 Cost, +65% DMG)'}
          className="mmo-proc-ready flex items-center gap-0.5 px-1.5 py-0.5 rounded-xs bg-[#2b1d08] border font-mono-nums font-extrabold text-[#fef08a] shrink-0"
        >
          <Sparkles className="w-3 h-3 text-[#fde047] shrink-0" />
          <span>+65%</span>
        </div>
      )}

      {visibleSynergies.length > 0 && (
        <div
          data-testid="synergy-badges-strip"
          className="flex items-center gap-0.5 shrink-0"
        >
          {visibleSynergies.map((tag) => {
            const def = RUN_SYNERGY_DEFS[tag];
            const count = pl.synergyCounts[tag] ?? 0;
            const active = count >= def.threshold;
            return (
              <span
                key={tag}
                data-testid={`synergy-pill-${tag}`}
                title={`${isZh ? def.nameZh : def.nameEn}: ${isZh ? def.bonusZh : def.bonusEn}`}
                className="flex items-center gap-0.5 px-1 py-0.5 rounded-xs font-mono-nums font-bold border text-[9px]"
                style={{
                  borderColor: active ? def.accentHex : `${def.accentHex}55`,
                  color: active ? def.accentHex : '#c7bfa8',
                  backgroundColor: active ? '#1e1924' : '#141824',
                }}
              >
                <Sparkles className="w-2.5 h-2.5 shrink-0" />
                <span>
                  {count}/{def.threshold}
                </span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
});
