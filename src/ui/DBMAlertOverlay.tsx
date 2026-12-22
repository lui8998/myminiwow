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
import { spatialAudio } from '../art/SpatialAudioSynth';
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
/**
 * Lower-Center Prominent Tactical Reaction Dock (sits right above the bottom action bar so it
 * NEVER blocks the central 3D battlefield or Main Tank's orange 大饼 raid marker!):
 * - [Shift] Evade / [Q] Aegis Wall when a ground hazard telegraph is active
 * - [Interrupt] Snap Kick button when a mob casts an interruptible spell
 */
export const EmergencyReactionDock: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const hudCollapsed = useGameStore((s) => s.hudCollapsed);
  const triggerTacticalDash = useGameStore((s) => s.triggerTacticalDash);
  const triggerAegisWall = useGameStore((s) => s.triggerAegisWall);
  const queueManualSkill = useGameStore((s) => s.queueManualSkill);
  const [flashBtn, setFlashBtn] = React.useState<'DASH' | 'AEGIS' | 'INTERRUPT' | null>(null);

  const triggerFlash = (kind: 'DASH' | 'AEGIS' | 'INTERRUPT') => {
    setFlashBtn(kind);
    window.setTimeout(() => {
      setFlashBtn((prev) => (prev === kind ? null : prev));
    }, 240);
  };

  if (!snapshot || hudCollapsed) return null;

  const activeHazard = snapshot.tactical?.hazards?.[0] ?? null;
  const interruptibleMob =
    snapshot.enemies.find(
      (e) => e.hp > 0 && !e.isBoss && e.castState !== null && e.castState.interruptible,
    ) ?? null;

  if (!activeHazard && !interruptibleMob) return null;

  const dashReady = (snapshot.tactical?.dashCooldownTicks ?? 0) <= 0;
  const aegisReady = (snapshot.tactical?.aegisCooldownTicks ?? 0) <= 0;
  const mc = snapshot.party.find((p) => p.isMainCharacter) ?? snapshot.party[0];
  const interruptSkill = mc
    ? getMcActionBarSkills(mc, snapshot.compiledForgedSkills ?? []).find(
        (sk) => sk.kind === 'INTERRUPT',
      ) ?? null
    : null;

  const hazardSec = activeHazard ? activeHazard.remainingTicks / 10 : 99;
  const hazardUrgent = hazardSec < 2.0;
  const interruptSec = interruptibleMob?.castState
    ? interruptibleMob.castState.remainingTicks / 10
    : 99;
  const interruptUrgent = interruptSec < 2.0;

  return (
    <div
      data-testid="emergency-reaction-dock"
      className="flex flex-col items-center gap-1.5 pointer-events-none mb-1.5"
    >
      {activeHazard && (
        <div
          data-testid="tactical-hazard-alert"
          className={`mmo-panel relative overflow-hidden rounded-md px-4 py-2 border-2 border-[#ef4444] shadow-[0_0_30px_rgba(239,68,68,0.58)] flex items-center gap-3 pointer-events-auto ${
            hazardUrgent ? 'mmo-heartbeat-urgent' : ''
          }`}
          style={{
            background:
              'linear-gradient(180deg, rgba(68,14,18,0.97) 0%, rgba(28,8,10,0.98) 100%)',
          }}
        >
          <div
            className="absolute bottom-0 left-0 h-1.5 bg-gradient-to-r from-[#facc15] via-[#f97316] to-[#ef4444] transition-all duration-100"
            style={{
              width: `${Math.max(4, Math.min(100, (activeHazard.remainingTicks / Math.max(1, activeHazard.totalTicks)) * 100)).toFixed(1)}%`,
            }}
          />
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="w-5 h-5 text-[#fde047] shrink-0" />
            <span className="text-xs font-display font-extrabold text-[#fecaca] whitespace-nowrap">
              {lang === 'zh' ? '危险红圈' : 'HAZARD'}
            </span>
            <span className="text-sm font-mono-nums font-black text-[#fef08a]">
              {hazardSec.toFixed(1)}
              {lang === 'zh' ? '秒' : 's'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              disabled={!dashReady}
              title={lang === 'zh' ? '按下翻滚闪避红圈 [Shift]' : '[Shift] Tactical Evade'}
              onClick={(e) => {
                e.currentTarget.blur();
                triggerFlash('DASH');
                spatialAudio.playSpellImpact('ARCANE', 0);
                triggerTacticalDash();
              }}
              className={`mmo-slot-bevel px-4 py-2 rounded bg-gradient-to-b from-[#38bdf8] via-[#0284c7] to-[#0369a1] hover:brightness-115 disabled:opacity-45 border-2 border-[#e0f2fe] text-white text-[14px] font-display font-black tracking-wide flex items-center gap-1.5 cursor-pointer shadow-[0_0_18px_rgba(56,189,248,0.65)] transition-transform active:scale-95 ${
                flashBtn === 'DASH' ? 'mmo-press-flash' : ''
              }`}
            >
              <Wind className="w-4 h-4" />
              <span>{lang === 'zh' ? '【翻滚闪避 Shift】' : '[Shift] Evade'}</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              disabled={!aegisReady}
              title={lang === 'zh' ? '全队举盾圣盾减伤 [Q]' : '[Q] Party Aegis Wall'}
              onClick={(e) => {
                e.currentTarget.blur();
                triggerFlash('AEGIS');
                spatialAudio.playShieldBlock(0);
                triggerAegisWall();
              }}
              className={`mmo-slot-bevel px-4 py-2 rounded bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#b45309] hover:brightness-115 disabled:opacity-45 border-2 border-[#fef9c3] text-[#140e04] text-[14px] font-display font-black tracking-wide flex items-center gap-1.5 cursor-pointer shadow-[0_0_18px_rgba(250,204,21,0.65)] transition-transform active:scale-95 ${
                flashBtn === 'AEGIS' ? 'mmo-press-flash' : ''
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>{lang === 'zh' ? '【举盾格挡 Q】' : '[Q] Guard'}</span>
            </button>
          </div>
        </div>
      )}

      {interruptibleMob && interruptibleMob.castState && (
        <div
          data-testid="tactical-interrupt-alert"
          className={`mmo-panel relative overflow-hidden rounded-md px-4 py-2 border-2 border-[#f59e0b] shadow-[0_0_28px_rgba(245,158,11,0.58)] flex items-center gap-3 pointer-events-auto ${
            interruptUrgent ? 'mmo-heartbeat-urgent' : ''
          }`}
          style={{
            background:
              'linear-gradient(180deg, rgba(62,32,8,0.97) 0%, rgba(28,15,5,0.98) 100%)',
          }}
        >
          <div
            className="absolute bottom-0 left-0 h-1.5 bg-gradient-to-r from-[#fef08a] to-[#f59e0b] transition-all duration-100"
            style={{
              width: `${Math.max(4, Math.min(100, (interruptibleMob.castState.remainingTicks / Math.max(1, interruptibleMob.castState.totalTicks)) * 100)).toFixed(1)}%`,
            }}
          />
          <Zap className="w-5 h-5 text-[#fde047] shrink-0" />
          <span className="text-xs font-display font-extrabold text-[#fde68a] whitespace-nowrap">
            {lang === 'zh' ? '敌方致命读条' : 'CASTING'}
          </span>
          <span className="text-sm font-mono-nums font-black text-[#fffbeb]">
            {interruptSec.toFixed(1)}
            {lang === 'zh' ? '秒' : 's'}
          </span>
          {interruptSkill && (
            <button
              type="button"
              tabIndex={-1}
              title={lang === 'zh' ? '立即脚踢打断敌方施法' : 'Interrupt Cast'}
              onClick={(e) => {
                e.currentTarget.blur();
                triggerFlash('INTERRUPT');
                spatialAudio.playInterruptSnap(0);
                queueManualSkill(interruptSkill.id);
              }}
              className={`mmo-slot-bevel px-4 py-2 rounded bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#d97706] hover:brightness-115 border-2 border-[#fffbeb] text-[#140e04] text-[14px] font-display font-black tracking-wide cursor-pointer shrink-0 flex items-center gap-1.5 shadow-[0_0_18px_rgba(250,204,21,0.68)] transition-transform active:scale-95 ${
                flashBtn === 'INTERRUPT' ? 'mmo-press-flash' : ''
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>{lang === 'zh' ? '【脚踢打断】' : '[Interrupt]'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export const DBMAlertOverlay: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const hudCollapsed = useGameStore((s) => s.hudCollapsed);

  if (!snapshot || hudCollapsed) return null;

  const { activeSiege: siege, mythic, raid } = snapshot.endgame;
  const hasSiege = Boolean(siege && !siege.completed && !siege.failed);
  const hasMythic = Boolean(mythic.active);
  const hasRaid = Boolean(raid.isTenManRaidActive);
  const auxWingDps = raid.auxiliaryWing.reduce((s, m) => s + m.dpsContribution, 0);

  if (!hasSiege && !hasMythic && !hasRaid) return null;

  return (
    <div
      data-testid="dbm-endgame-overlay"
      className="flex flex-col items-center gap-1.5 pointer-events-none w-full max-w-[520px]"
    >

      {/* Active Siege Gate Assault Status Bar */}
      {hasSiege && siege && (
        <div
          data-testid="hud-siege-gate-bar"
          className="w-full mmo-panel rounded px-3 py-1.5 shadow-lg"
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
              <span className="text-[#fbbf24] font-bold">
                {lang === 'zh'
                  ? siege.gateStage === 'BREACHED'
                    ? '城门已破'
                    : siege.gateStage === 'CRACKED'
                      ? '摇摇欲坠'
                      : '城门完好'
                  : siege.gateStage}
              </span>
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
                {Math.round(siege.gateHp)} / {Math.round(siege.gateMaxHp)} {lang === 'zh' ? '耐久' : 'HP'}
              </span>
              <span>
                {lang === 'zh'
                  ? `攻城余时 ${Math.max(0, Math.ceil((siege.timeLimitTicks - siege.elapsedTicks) / 10))}秒`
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
                  ? `副团秒伤 ${Math.round(auxWingDps)}`
                  : `Wing DPS ${Math.round(auxWingDps)}`}
              </span>
              <span aria-hidden="true">·</span>
              <span className={raid.isEnraged ? 'text-[#ef4444] font-extrabold' : 'text-[#fde68a]'}>
                {raid.isEnraged
                  ? lang === 'zh'
                    ? '狂暴中!'
                    : 'ENRAGED!'
                  : `${lang === 'zh' ? '狂暴' : 'Enrage'} ${Math.ceil(raid.enrageRemainingTicks / 10)}${lang === 'zh' ? '秒' : 's'}`}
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
                      <span>
                        {(timer.remainingTicks / 10).toFixed(1)}
                        {lang === 'zh' ? '秒' : 's'}
                      </span>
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
