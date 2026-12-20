import React from 'react';
import {
  AlertTriangle,
  Castle,
  Clock,
  Flame,
  Shield,
  ShieldAlert,
  Skull,
  Wind,
  Zap,
} from 'lucide-react';
import { getMcActionBarSkills } from '../sim/manualCommandQueue';
import { MYTHIC_AFFIX_CATALOG } from '../sim/systems/siegeAndRaidEngine';
import { useGameStore } from '../store/useGameStore';

/**
 * Live Tactical Decision & Endgame DBM Overlay (Zero backdrop-blur):
 * - Active Ground Telegraph Warning with 1-click [Shift] Evade / [Q] Aegis Wall decision buttons
 * - Enemy Interruptible Spell Alert with 1-click Interrupt trigger
 * - Active Siege Invasion Gate HP & Breach Stage bar
 * - Active Mythic+ Keystone Timer, Affixes & Death Penalty counter
 * - 10-Man Raid Phase, Enrage Timer & DBM Countdown Bars / Urgent Banners
 */
export const DBMAlertOverlay: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const hudCollapsed = useGameStore((s) => s.hudCollapsed);
  const triggerTacticalDash = useGameStore((s) => s.triggerTacticalDash);
  const triggerAegisWall = useGameStore((s) => s.triggerAegisWall);
  const queueManualSkill = useGameStore((s) => s.queueManualSkill);

  if (!snapshot || hudCollapsed) return null;

  const { activeSiege: siege, mythic, raid } = snapshot.endgame;
  const hasSiege = Boolean(siege && !siege.completed && !siege.failed);
  const hasMythic = Boolean(mythic.active);
  const hasRaid = Boolean(raid.isTenManRaidActive);
  const auxWingDps = raid.auxiliaryWing.reduce((s, m) => s + m.dpsContribution, 0);

  const activeHazard = snapshot.tactical?.hazards?.[0] ?? null;
  const interruptibleMob =
    snapshot.enemies.find(
      (e) => e.hp > 0 && !e.isBoss && e.castState !== null && e.castState.interruptible,
    ) ?? null;

  if (!hasSiege && !hasMythic && !hasRaid && !activeHazard && !interruptibleMob) return null;

  const dashReady = (snapshot.tactical?.dashCooldownTicks ?? 0) <= 0;
  const aegisReady = (snapshot.tactical?.aegisCooldownTicks ?? 0) <= 0;
  const mc = snapshot.party.find((p) => p.isMainCharacter) ?? snapshot.party[0];
  const interruptSkill = mc
    ? getMcActionBarSkills(mc, snapshot.compiledForgedSkills ?? []).find(
        (sk) => sk.kind === 'INTERRUPT',
      ) ?? null
    : null;

  return (
    <div
      data-testid="dbm-endgame-overlay"
      className="flex flex-col items-center gap-1.5 pointer-events-none w-full max-w-[460px]"
    >
      {/* Active Ground Hazard Tactical Decision Alert */}
      {activeHazard && (
        <div
          data-testid="tactical-hazard-alert"
          className="w-full rounded bg-[#2a0c0e]/96 border-2 border-[#ef4444] px-3 py-1.5 shadow-xl flex items-center justify-between gap-2 pointer-events-auto"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <AlertTriangle className="w-4 h-4 text-[#facc15] shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-display font-bold text-[#fef08a] truncate">
                {lang === 'zh'
                  ? `致命红圈预警！(${(activeHazard.remainingTicks / 10).toFixed(1)}s)`
                  : `LETHAL TELEGRAPH! (${(activeHazard.remainingTicks / 10).toFixed(1)}s)`}
              </div>
              <div className="text-[9px] text-[#fecaca] truncate">
                {lang === 'zh'
                  ? '按 [Shift] 翻滚躲避 或 [Q] 全队圣盾减伤'
                  : 'Press [Shift] Evade or [Q] Aegis Wall'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              disabled={!dashReady}
              onClick={(e) => {
                e.currentTarget.blur();
                triggerTacticalDash();
              }}
              className="px-2 py-1 rounded-xs bg-[#0284c7] hover:bg-[#0ea5e9] disabled:opacity-45 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Wind className="w-3 h-3" />
              <span>{lang === 'zh' ? '闪避' : 'Dash'}</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              disabled={!aegisReady}
              onClick={(e) => {
                e.currentTarget.blur();
                triggerAegisWall();
              }}
              className="px-2 py-1 rounded-xs bg-[#d97706] hover:bg-[#f59e0b] disabled:opacity-45 text-[#0c0e14] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Shield className="w-3 h-3" />
              <span>{lang === 'zh' ? '圣盾' : 'Aegis'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Non-Boss Enemy Interruptible Spell Alert */}
      {interruptibleMob && interruptibleMob.castState && (
        <div
          data-testid="tactical-interrupt-alert"
          className="w-full rounded bg-[#291708]/96 border border-[#f59e0b] px-3 py-1 shadow-xl flex items-center justify-between gap-2 pointer-events-auto"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#fde68a] min-w-0">
            <Zap className="w-3.5 h-3.5 text-[#f59e0b] shrink-0" />
            <span className="truncate">
              {lang === 'zh'
                ? `敌方读条可打断：${interruptibleMob.castState.skillName} (${(interruptibleMob.castState.remainingTicks / 10).toFixed(1)}s)`
                : `INTERRUPTIBLE: ${interruptibleMob.castState.skillName} (${(interruptibleMob.castState.remainingTicks / 10).toFixed(1)}s)`}
            </span>
          </div>
          {interruptSkill && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                queueManualSkill(interruptSkill.id);
              }}
              className="px-2 py-0.5 rounded-xs bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0c0e14] text-[10px] font-extrabold cursor-pointer shrink-0"
            >
              {lang === 'zh' ? '立即打断' : 'INTERRUPT'}
            </button>
          )}
        </div>
      )}

      {/* Active Siege Gate Assault Status Bar */}
      {hasSiege && siege && (
        <div
          data-testid="hud-siege-gate-bar"
          className="w-full rounded bg-[#141118]/94 border border-[#c89b3c] px-3 py-1.5 shadow-lg"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
            <div className="flex items-center gap-1.5 font-display font-bold text-[#f0d078] min-w-0">
              <Castle className="w-3.5 h-3.5 text-[#f59e0b] shrink-0" />
              <span className="truncate">{lang === 'zh' ? siege.gateNameZh : siege.gateName}</span>
            </div>
            <div className="flex items-center gap-2 font-mono-nums text-[10px] text-[#e6decb] shrink-0">
              <span>
                {lang === 'zh'
                  ? `波次 ${siege.currentWave}/${siege.wavesTotal}`
                  : `Wave ${siege.currentWave}/${siege.wavesTotal}`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#fbbf24] font-bold">{siege.gateStage}</span>
            </div>
          </div>
          <div className="relative h-3.5 rounded-xs bg-[#1c1317] border border-black/80 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#b45309] to-[#f59e0b]"
              style={{
                width: `${Math.max(
                  0,
                  Math.min(100, (siege.gateHp / Math.max(1, siege.gateMaxHp)) * 100),
                ).toFixed(1)}%`,
              }}
            />
            <div className="relative z-10 flex items-center justify-between px-2 h-full text-[9px] font-mono-nums font-bold text-white mmo-text-stroke">
              <span>
                {Math.round(siege.gateHp)} / {Math.round(siege.gateMaxHp)} HP
              </span>
              <span>
                {lang === 'zh'
                  ? `攻城余时 ${Math.max(0, Math.ceil((siege.timeLimitTicks - siege.elapsedTicks) / 10))}s`
                  : `${Math.max(0, Math.ceil((siege.timeLimitTicks - siege.elapsedTicks) / 10))}s left`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Active Mythic+ Keystone Timer & Affixes */}
      {hasMythic && (
        <div
          data-testid="hud-mythic-keystone-bar"
          className="w-full rounded bg-[#111521]/94 border border-[#a855f7] px-3 py-1.5 shadow-lg"
        >
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 font-display font-bold text-[#e9d5ff]">
              <Skull className="w-3.5 h-3.5 text-[#c084fc] shrink-0" />
              <span>
                {lang === 'zh'
                  ? `史诗钥石 +${mythic.keystoneLevel}`
                  : `Mythic+ +${mythic.keystoneLevel}`}
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono-nums text-[10px] text-[#e2e8f0]">
              <span className="flex items-center gap-0.5 text-[#fde047] font-bold">
                <Clock className="w-3 h-3" />
                {Math.floor(mythic.remainingTicks / 600)}:
                {String(Math.floor((mythic.remainingTicks % 600) / 10)).padStart(2, '0')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#fca5a5]">
                {lang === 'zh' ? `阵亡 ${mythic.deathsCount}` : `Deaths ${mythic.deathsCount}`}
              </span>
            </div>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[10px] text-[#cbd5e1] truncate">
            {mythic.activeAffixes.map((aff, idx) => (
              <React.Fragment key={aff}>
                {idx > 0 && (
                  <span className="text-[#64748b]" aria-hidden="true">
                    ·
                  </span>
                )}
                <span>
                  {lang === 'zh'
                    ? MYTHIC_AFFIX_CATALOG[aff].nameZh
                    : MYTHIC_AFFIX_CATALOG[aff].name}
                </span>
              </React.Fragment>
            ))}
          </div>
        </div>
      )}

      {/* Active 10-Man Mini-Raid Phase, Enrage & DBM Countdown Bars */}
      {hasRaid && (
        <div
          data-testid="hud-raid-dbm-panel"
          className="w-full rounded bg-[#181014]/94 border border-[#dc2626] px-3 py-1.5 shadow-lg space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 font-display font-bold text-[#fca5a5]">
              <Flame className="w-3.5 h-3.5 text-[#f97316] shrink-0" />
              <span className="truncate">
                {lang === 'zh'
                  ? `10人团本 · 阶段 P${raid.bossPhase}`
                  : `10-Man Raid · Phase ${raid.bossPhase}`}
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono-nums text-[10px] text-[#f3e8d2] shrink-0">
              <span>
                {lang === 'zh'
                  ? `副团DPS ${Math.round(auxWingDps)}`
                  : `Wing DPS ${Math.round(auxWingDps)}`}
              </span>
              <span aria-hidden="true">·</span>
              <span className={raid.isEnraged ? 'text-[#ef4444] font-extrabold' : 'text-[#fde68a]'}>
                {raid.isEnraged
                  ? lang === 'zh'
                    ? '狂暴中!'
                    : 'ENRAGED!'
                  : `${lang === 'zh' ? '狂暴' : 'Enrage'} ${Math.ceil(raid.enrageRemainingTicks / 10)}s`}
              </span>
            </div>
          </div>

          {raid.dbmTimers.length > 0 && (
            <div className="space-y-1">
              {raid.dbmTimers.slice(0, 3).map((timer) => {
                const pct = Math.max(
                  0,
                  Math.min(100, (1 - timer.remainingTicks / Math.max(1, timer.totalTicks)) * 100),
                );
                const barFill =
                  timer.severity === 'CRITICAL'
                    ? 'bg-[#dc2626]'
                    : timer.severity === 'WARNING'
                    ? 'bg-[#d97706]'
                    : 'bg-[#2563eb]';
                return (
                  <div
                    key={timer.id}
                    className="relative h-3.5 rounded-xs bg-[#0f0c12] border border-white/15 overflow-hidden"
                  >
                    <div
                      className={`absolute inset-y-0 left-0 ${barFill}`}
                      style={{ width: `${pct.toFixed(1)}%` }}
                    />
                    <div className="relative z-10 flex items-center justify-between px-1.5 h-full text-[9px] font-mono-nums font-bold text-white mmo-text-stroke">
                      <span className="truncate">
                        {lang === 'zh' ? timer.labelZh : timer.label}
                      </span>
                      <span>{(timer.remainingTicks / 10).toFixed(1)}s</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Urgent DBM Top-Center Warning Banners */}
      {raid.dbmBanners.slice(0, 2).map((banner) => (
        <div
          key={banner.id}
          className={`w-full rounded px-3 py-1.5 border flex items-center justify-center gap-2 text-xs font-display font-bold shadow-xl ${
            banner.severity === 'CRITICAL'
              ? 'bg-[#3b0b0b]/96 border-[#ef4444] text-[#fef08a]'
              : 'bg-[#2b1a09]/96 border-[#f59e0b] text-[#fde68a]'
          }`}
        >
          {banner.severity === 'CRITICAL' ? (
            <ShieldAlert className="w-4 h-4 text-[#f87171] shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-[#fbbf24] shrink-0" />
          )}
          <span className="truncate">{lang === 'zh' ? banner.labelZh : banner.label}</span>
        </div>
      ))}
    </div>
  );
};
