import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  BarChart3,
  BookOpen,
  Castle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cog,
  Compass,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Gem,
  Hammer,
  Languages,
  Pause,
  Save,
  ScrollText,
  Skull,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { getClassIconUrl } from '../art/WarcraftIconGenerator';
import {
  localizeClass,
  localizeDungeon,
  localizeEncounterName,
  localizeEnemyName,
  localizeFlask,
  localizeHeroName,
  localizeResource,
  localizeSkillName,
  localizeZone,
  t,
} from '../i18n/locale';
import { CLASSES } from '../sim/data/classes';
import { CAMPAIGN_QUESTS } from '../sim/data/journey';
import { DUNGEONS, getZone, ZONES } from '../sim/data/zones';
import { getMcActionBarSkills } from '../sim/manualCommandQueue';
import { useGameStore } from '../store/useGameStore';
import { ActionBar10Slot } from './ActionBar10Slot';
import { DamageMeterWidget } from './DamageMeterWidget';
import { DBMAlertOverlay } from './DBMAlertOverlay';
import { FellowRealmChatWidget } from './FellowRealmChatWidget';
import { PartyUnitFrames } from './PartyUnitFrames';
import { computeQuestProgress } from './QuestJournalModal';

export const HUDLayout: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const toggleLang = useGameStore((s) => s.toggleLang);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const openParchmentQuest = useGameStore((s) => s.openParchmentQuest);
  const togglePause = useGameStore((s) => s.togglePause);
  const setSpeed = useGameStore((s) => s.setSpeed);
  const bulletTime = useGameStore((s) => s.bulletTime);
  const toggleBulletTime = useGameStore((s) => s.toggleBulletTime);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const hudCollapsed = useGameStore((s) => s.hudCollapsed);
  const toggleHudCollapsed = useGameStore((s) => s.toggleHudCollapsed);
  const setZone = useGameStore((s) => s.setZone);
  const enterDungeon = useGameStore((s) => s.enterDungeon);
  const leaveDungeon = useGameStore((s) => s.leaveDungeon);
  const setAutoPushDungeon = useGameStore((s) => s.setAutoPushDungeon);
  const queueManualSkill = useGameStore((s) => s.queueManualSkill);
  const cycleTabTarget = useGameStore((s) => s.cycleTabTarget);
  const setMoveInput = useGameStore((s) => s.setMoveInput);
  const dropRallyBanner = useGameStore((s) => s.dropRallyBanner);
  const triggerTacticalDash = useGameStore((s) => s.triggerTacticalDash);
  const triggerAegisWall = useGameStore((s) => s.triggerAegisWall);
  const triggerHeroismOverdrive = useGameStore((s) => s.triggerHeroismOverdrive);
  const triggerEliteAmbush = useGameStore((s) => s.triggerEliteAmbush);
  const toggleWarRigMode = useGameStore((s) => s.toggleWarRigMode);
  const fireWarRigMainCannon = useGameStore((s) => s.fireWarRigMainCannon);
  const triggerWarRigSteamRam = useGameStore((s) => s.triggerWarRigSteamRam);
  const ventWarRigBoiler = useGameStore((s) => s.ventWarRigBoiler);
  const toggleMountMode = useGameStore((s) => s.toggleMountMode);
  const triggerPetBeastSoul = useGameStore((s) => s.triggerPetBeastSoul);
  const toastMessage = useGameStore((s) => s.toastMessage);

  const [trackerOpen, setTrackerOpen] = useState(true);
  const heldKeysRef = useRef<Set<string>>(new Set());

  // Global Warcraft Controls: WASD Movement, 1-9 Ability Casting, Tab Targeting, G Rally Banner, & Modal Hotkeys
  useEffect(() => {
    const computeAndSendMove = () => {
      const keys = heldKeysRef.current;
      let dx = 0;
      let dz = 0;
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
      if (keys.has('d') || keys.has('arrowright')) dx += 1;
      if (keys.has('w') || keys.has('arrowup')) dz -= 1;
      if (keys.has('s') || keys.has('arrowdown')) dz += 1;
      setMoveInput(dx, dz);
    };

    const clearHeldMovement = () => {
      if (heldKeysRef.current.size > 0) {
        heldKeysRef.current.clear();
        setMoveInput(0, 0);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'playing') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }

      const keyLower = e.key.toLowerCase();

      // Escape always closes modal or toggles pause
      if (e.key === 'Escape') {
        if (activeModal) {
          setActiveModal(null);
        } else {
          togglePause();
        }
        return;
      }

      // When no modal is open, enable WASD movement, 1-9 skill casting, Tab targeting, G rally banner
      if (!activeModal) {
        if (
          keyLower === 'w' ||
          keyLower === 'a' ||
          keyLower === 's' ||
          keyLower === 'd' ||
          keyLower === 'arrowup' ||
          keyLower === 'arrowdown' ||
          keyLower === 'arrowleft' ||
          keyLower === 'arrowright'
        ) {
          if (!heldKeysRef.current.has(keyLower)) {
            heldKeysRef.current.add(keyLower);
            computeAndSendMove();
          }
          return;
        }

        if (e.key === 'Tab') {
          e.preventDefault();
          cycleTabTarget();
          return;
        }

        if (e.key >= '1' && e.key <= '9') {
          const idx = Number(e.key) - 1;
          const snap = useGameStore.getState().snapshot;
          if (snap?.warRig.deployed) {
            if (e.key === '1') fireWarRigMainCannon();
            else if (e.key === '2') triggerWarRigSteamRam();
            else if (e.key === '3') ventWarRigBoiler();
            return;
          }
          const mc = snap?.party.find((p) => p.isMainCharacter) ?? snap?.party[0];
          if (snap && mc) {
            const slots = getMcActionBarSkills(mc, snap.compiledForgedSkills ?? []);
            const sk = slots[idx];
            if (sk) queueManualSkill(sk.id);
          }
          return;
        }

        if (e.key === '0') {
          setActiveModal('SKILL_FORGE');
          return;
        }

        if (keyLower === 'v') {
          toggleWarRigMode();
          return;
        }

        if (keyLower === 'z') {
          toggleMountMode();
          return;
        }

        if (keyLower === 'f') {
          triggerPetBeastSoul();
          return;
        }

        if (keyLower === 'g') {
          dropRallyBanner();
          return;
        }

        if (e.key === 'Shift') {
          triggerTacticalDash();
          return;
        }

        if (keyLower === 'q') {
          triggerAegisWall();
          return;
        }

        if (keyLower === 'e') {
          triggerHeroismOverdrive();
          return;
        }

        if (e.code === 'Space') {
          e.preventDefault();
          toggleBulletTime();
          return;
        }
      }

      // Warcraft Micro-Menu Hotkeys
      if (keyLower === 'c' || keyLower === 'b') {
        setActiveModal(activeModal === 'BAG' ? null : 'BAG');
      } else if (keyLower === 'n' || keyLower === 't') {
        setActiveModal(activeModal === 'TALENTS' ? null : 'TALENTS');
      } else if (keyLower === 'k') {
        setActiveModal(activeModal === 'SKILL_FORGE' ? null : 'SKILL_FORGE');
      } else if (keyLower === 'r') {
        setActiveModal(activeModal === 'TITAN_RELICS' ? null : 'TITAN_RELICS');
      } else if (keyLower === 'p') {
        setActiveModal(activeModal === 'PARTY' ? null : 'PARTY');
      } else if (keyLower === 'm') {
        setActiveModal(activeModal === 'GAMBITS' ? null : 'GAMBITS');
      } else if (keyLower === 'l') {
        openParchmentQuest();
      } else if (keyLower === 'j') {
        setActiveModal(activeModal === 'QUESTS' ? null : 'QUESTS');
      } else if (keyLower === 'u') {
        setActiveModal(activeModal === 'GUILD' ? null : 'GUILD');
      } else if (keyLower === 'o') {
        setActiveModal(activeModal === 'MAP' ? null : 'MAP');
      } else if (keyLower === 'h') {
        toggleHudCollapsed();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const keyLower = e.key.toLowerCase();
      if (heldKeysRef.current.has(keyLower)) {
        heldKeysRef.current.delete(keyLower);
        computeAndSendMove();
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) clearHeldMovement();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeldMovement);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeldMovement);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [
    screen,
    activeModal,
    setActiveModal,
    openParchmentQuest,
    togglePause,
    toggleHudCollapsed,
    queueManualSkill,
    cycleTabTarget,
    setMoveInput,
    dropRallyBanner,
    triggerTacticalDash,
    triggerAegisWall,
    triggerHeroismOverdrive,
    toggleBulletTime,
    toggleWarRigMode,
    fireWarRigMainCannon,
    triggerWarRigSteamRam,
    ventWarRigBoiler,
    toggleMountMode,
    triggerPetBeastSoul,
  ]);

  if (screen !== 'playing' || !snapshot) return null;

  const zone = getZone(snapshot.zoneId);
  const zoneIdx = Math.max(0, ZONES.findIndex((z) => z.id === zone.id));
  const zoneLoc = localizeZone(lang, zone.id);
  const zoneKills = snapshot.killsInZone[zone.id] ?? 0;
  const killProgressPct = Math.min(100, (zoneKills / zone.killsRequiredForDungeon) * 100);
  const linkedDungeonId = zone.linkedDungeonId ?? 'irondeep_mines';
  const linkedDungeon = DUNGEONS[linkedDungeonId] ?? DUNGEONS.irondeep_mines;
  const linkedUnlocked = Boolean(snapshot.unlockedDungeons[linkedDungeon.id]);

  const currentDungeon = DUNGEONS[snapshot.dungeonId] ?? DUNGEONS.irondeep_mines;
  const currentDungeonLoc = localizeDungeon(lang, currentDungeon.id);
  const totalUnspentTalents = snapshot.party.reduce((s, p) => s + p.talentPointsAvailable, 0);
  const guildReadyMissions = snapshot.guild.activeMissions.filter((m) => m.completed).length;
  const guildUnspentPerks = snapshot.guild.perkPointsAvailable;

  const activeQuest =
    CAMPAIGN_QUESTS.find((q) => !snapshot.completedQuestIds.includes(q.id)) ?? null;
  const activeQuestProg = activeQuest ? computeQuestProgress(activeQuest, snapshot) : null;

  // MC Portrait Frame + Active Target Unit Frame
  const mc = snapshot.party.find((p) => p.isMainCharacter) ?? snapshot.party[0];
  const mcClassId = mc.classId ?? 'DAWNBRINGER';
  const mcClassDef = CLASSES[mcClassId];
  const mcHpPct = Math.max(0, Math.min(100, (mc.hp / Math.max(1, mc.maxHp)) * 100));
  const mcResPct = Math.max(0, Math.min(100, (mc.resource / Math.max(1, mc.maxResource)) * 100));
  const mcResColor =
    mc.resourceType === 'RAGE'
      ? '#dc2626'
      : mc.resourceType === 'ENERGY'
      ? '#eab308'
      : mc.resourceType === 'FOCUS'
      ? '#f97316'
      : '#2563eb';

  const targetEnemy =
    snapshot.enemies.find((e) => e.id === snapshot.manualControl.hardTargetId && e.hp > 0) ??
    snapshot.enemies.find((e) => e.id === mc.currentTargetId && e.hp > 0) ??
    snapshot.enemies.find((e) => e.hp > 0) ??
    null;
  const targetOfTarget = targetEnemy?.currentTargetId
    ? snapshot.party.find((p) => p.id === targetEnemy.currentTargetId) ?? null
    : null;
  const targetHpPct = targetEnemy
    ? Math.max(0, Math.min(100, (targetEnemy.hp / Math.max(1, targetEnemy.maxHp)) * 100))
    : 0;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-2.5">
      {/* TOP ROW: MC Portrait + Target Frame Left | Zone Progress Center | Recount Meter Right */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: System Utility Bar + Classic Warcraft MC & Target Unit Frames */}
        <div className="flex flex-col gap-1.5 pointer-events-auto">
          {/* Compact Economy + Speed + Lang + System Controls */}
          <div className="flex items-center gap-1 flex-wrap">
            <div className="mmo-panel-subtle rounded px-2 py-1 flex items-center gap-1.5 text-[11px] font-mono-nums">
              <span className="text-[#ffd166] font-bold whitespace-nowrap">
                {snapshot.gold}
                {t(lang, 'goldUnit')}
              </span>
              <span className="text-[#6b6558]" aria-hidden="true">·</span>
              <span className="text-[#c084fc] whitespace-nowrap">
                {snapshot.arcaneDust} {t(lang, 'dustLabel')}
              </span>
            </div>

            <div className="mmo-panel-subtle rounded p-0.5 flex items-center">
              <button
                type="button"
                data-testid="hud-bullettime-btn"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  toggleBulletTime();
                }}
                title={lang === 'zh' ? '战术子弹时间 0.15x [空格]' : 'Tactical Bullet-Time 0.15x [Space]'}
                aria-label="Toggle Tactical Bullet-Time 0.15x"
                className={`px-1.5 py-0.5 text-[10px] font-mono-nums font-semibold rounded-xs cursor-pointer flex items-center gap-0.5 ${
                  bulletTime
                    ? 'bg-[#0284c7] text-white'
                    : 'text-[#7dd3fc] hover:text-[#e0f2fe]'
                }`}
              >
                <Clock className="w-2.5 h-2.5" />
                <span>0.15x</span>
              </button>
              {([1, 2, 4] as const).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setSpeed(sp);
                  }}
                  aria-label={`Set simulation speed ${sp}x`}
                  className={`px-1.5 py-0.5 text-[10px] font-mono-nums font-semibold rounded-xs cursor-pointer ${
                    !bulletTime && snapshot.speedMultiplier === sp
                      ? 'bg-[#c89b3c] text-[#0c0e14]'
                      : 'text-[#b4ab97] hover:text-[#ece6d8]'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="hud-lang-toggle"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleLang();
              }}
              aria-label="Toggle Language"
              className="mmo-panel-subtle rounded px-2 py-1 flex items-center gap-1 text-[10px] font-bold text-[#f0d078] hover:border-[#f0d078] cursor-pointer"
            >
              <Languages className="w-3 h-3 text-[#c89b3c]" />
              <span>{lang === 'en' ? '中文' : 'EN'}</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleMute();
              }}
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
              className="mmo-panel-subtle rounded p-1 text-[#cfc7b4] hover:text-[#f0d078] cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                togglePause();
              }}
              aria-label="Pause Battle"
              className="mmo-panel-subtle rounded p-1 text-[#cfc7b4] hover:text-[#f0d078] cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleHudCollapsed();
              }}
              aria-label={hudCollapsed ? 'Show HUD' : 'Hide HUD'}
              className="mmo-panel-subtle rounded p-1 text-[#cfc7b4] hover:text-[#f0d078] cursor-pointer"
            >
              {hudCollapsed ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Warcraft MC Portrait Frame + Target Unit Frame */}
          {!hudCollapsed && (
            <div className="flex items-start gap-2">
              {/* MC Unit Frame */}
              <div
                data-testid="mc-unit-frame"
                className="mmo-panel rounded px-2 py-1.5 w-[212px] flex items-center gap-2 border-[#c89b3c]"
              >
                <div className="relative shrink-0">
                  <img
                    src={getClassIconUrl(mcClassId)}
                    alt={localizeClass(lang, mcClassId).className}
                    className="w-11 h-11 rounded-full border-2 border-[#f0d078] block"
                  />
                  <span className="absolute -bottom-1 -right-1 px-1 rounded-full bg-[#121622] border border-[#f0d078] text-[9px] font-mono-nums font-bold text-[#f0d078]">
                    {mc.level}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span
                      className="text-xs font-display font-bold truncate"
                      style={{ color: mcClassDef.color }}
                    >
                      {localizeHeroName(lang, mcClassId, mc.name)}
                    </span>
                    <span className="text-[8px] font-bold uppercase px-1 rounded bg-[#c89b3c]/25 text-[#f0d078] shrink-0">
                      {t(lang, 'mcBadge')}
                    </span>
                  </div>
                  <div className="relative h-[13px] rounded-xs bg-[#171a24] border border-black/80 overflow-hidden mb-0.5">
                    <div
                      className="absolute inset-y-0 left-0 bg-[#2e9f46]"
                      style={{ width: `${mcHpPct.toFixed(1)}%` }}
                    />
                    <div className="relative z-10 flex items-center justify-between px-1 h-full text-[9px] font-mono-nums font-bold text-white mmo-text-stroke">
                      <span>{Math.round(mc.hp)}/{Math.round(mc.maxHp)}</span>
                      <span>{Math.round(mcHpPct)}%</span>
                    </div>
                  </div>
                  <div className="relative h-[10px] rounded-xs bg-[#171a24] border border-black/80 overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0"
                      style={{ width: `${mcResPct.toFixed(1)}%`, backgroundColor: mcResColor }}
                    />
                    <div className="relative z-10 flex items-center justify-between px-1 h-full text-[8px] font-mono-nums text-white mmo-text-stroke">
                      <span>{localizeResource(lang, mc.resourceType)}</span>
                      <span>{Math.round(mc.resource)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Target Unit Frame (Golden Dragon Elite/Boss Trim + Interruptible Cast Bar) */}
              {targetEnemy && (
                <div
                  data-testid="target-unit-frame"
                  className={`mmo-panel rounded px-2.5 py-1.5 w-[205px] ${
                    targetEnemy.isBoss
                      ? 'border-2 border-[#f59e0b] shadow-[0_0_16px_rgba(245,158,11,0.35)]'
                      : 'border-[#ef4444]/65'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span className="text-[11px] font-display font-bold text-[#fca5a5] truncate">
                      {targetEnemy.isBoss ? '★ ' : ''}
                      {localizeEnemyName(lang, targetEnemy.archetypeId ?? '', targetEnemy.name)}
                    </span>
                    <span className="text-[9px] font-mono-nums text-[#f0d078] shrink-0">
                      {targetEnemy.isBoss ? 'BOSS' : `Lv${targetEnemy.level}`}
                    </span>
                  </div>

                  {/* Enemy HP Bar */}
                  <div className="relative h-[13px] rounded-xs bg-[#1b1215] border border-black/80 overflow-hidden mb-1">
                    <div
                      className="absolute inset-y-0 left-0 bg-[#dc2626]"
                      style={{ width: `${targetHpPct.toFixed(1)}%` }}
                    />
                    <div className="relative z-10 flex items-center justify-between px-1 h-full text-[9px] font-mono-nums font-bold text-white mmo-text-stroke">
                      <span>{Math.round(targetEnemy.hp)}</span>
                      <span>{Math.round(targetHpPct)}%</span>
                    </div>
                  </div>

                  {/* Enemy Interruptible Cast Bar OR Target-of-Target */}
                  {targetEnemy.castState ? (
                    <div className="relative h-[12px] rounded-xs bg-[#1c1008] border border-[#f59e0b] overflow-hidden">
                      <div
                        className="absolute inset-y-0 left-0 bg-[#f59e0b]"
                        style={{
                          width: `${Math.min(
                            100,
                            ((targetEnemy.castState.totalTicks -
                              targetEnemy.castState.remainingTicks) /
                              Math.max(1, targetEnemy.castState.totalTicks)) *
                              100,
                          ).toFixed(1)}%`,
                        }}
                      />
                      <div className="relative z-10 flex items-center justify-between px-1 h-full text-[8px] font-bold text-white mmo-text-stroke">
                        <span className="truncate">
                          {localizeSkillName(
                            lang,
                            targetEnemy.castState.skillId,
                            targetEnemy.castState.skillName,
                          )}
                        </span>
                        {targetEnemy.castState.interruptible && (
                          <span className="text-[#fef08a] shrink-0 ml-1">!</span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-[9px] text-[#a59d8b] truncate">
                      <span>{t(lang, 'targetOfTarget')}:</span>
                      <span className="text-[#ece6d8] font-semibold truncate ml-1">
                        {targetOfTarget
                          ? localizeHeroName(lang, targetOfTarget.classId, targetOfTarget.name)
                          : '—'}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Center Zone & Dungeon Progress Bar */}
        {!hudCollapsed && (
          <div className="mmo-panel rounded px-3 py-1.5 pointer-events-auto flex flex-col items-center gap-1 max-w-[540px]">
            {snapshot.mode === 'FIELD' ? (
              <>
                <div className="w-full flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      tabIndex={-1}
                      disabled={zoneIdx <= 0}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        if (zoneIdx > 0) setZone(ZONES[zoneIdx - 1].id);
                      }}
                      className="p-1 rounded bg-[#171b27] text-[#cfc7b4] hover:text-[#f0d078] disabled:opacity-35 cursor-pointer"
                      aria-label="Previous Realm"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setActiveModal('MAP');
                      }}
                      className="px-2 py-0.5 rounded bg-[#1a2030] border border-[#c89b3c]/45 hover:border-[#f0d078] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5 text-[#c89b3c]" />
                      <span className="font-display text-xs font-bold text-[#f0d078] whitespace-nowrap">
                        {zoneLoc.name}
                      </span>
                      <span className="text-[10px] font-mono-nums text-[#a59d8b]">
                        Lv {zone.levelMin}–{zone.levelMax}
                      </span>
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      disabled={zoneIdx >= ZONES.length - 1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        if (zoneIdx < ZONES.length - 1) setZone(ZONES[zoneIdx + 1].id);
                      }}
                      className="p-1 rounded bg-[#171b27] text-[#cfc7b4] hover:text-[#f0d078] disabled:opacity-35 cursor-pointer"
                      aria-label="Next Realm"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    data-testid="hud-ambush-btn"
                    tabIndex={-1}
                    disabled={(snapshot.tactical?.eliteAmbushCooldownTicks ?? 0) > 0}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      triggerEliteAmbush();
                    }}
                    className={`flex items-center gap-1 px-2 py-1 text-[10px] font-bold rounded-xs whitespace-nowrap transition-colors border ${
                      (snapshot.tactical?.eliteAmbushCooldownTicks ?? 0) > 0
                        ? 'bg-[#191d29] text-[#6d685d] border-white/10 cursor-not-allowed'
                        : 'bg-[#7c2d12] hover:bg-[#9a3412] text-[#fde68a] border-[#f59e0b]/70 cursor-pointer'
                    }`}
                  >
                    <Swords className="w-3 h-3" />
                    <span>
                      {(snapshot.tactical?.eliteAmbushCooldownTicks ?? 0) > 0
                        ? `${((snapshot.tactical?.eliteAmbushCooldownTicks ?? 0) / 10).toFixed(0)}s`
                        : lang === 'zh'
                        ? '精英突袭'
                        : 'Ambush'}
                    </span>
                  </button>

                  <button
                    type="button"
                    tabIndex={-1}
                    disabled={!linkedUnlocked}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      enterDungeon(linkedDungeon.id);
                    }}
                    title={
                      linkedUnlocked
                        ? localizeDungeon(lang, linkedDungeon.id).name
                        : t(lang, 'unlockHint', {
                            n: zone.killsRequiredForDungeon,
                            zone: zoneLoc.name,
                          })
                    }
                    className={`flex items-center gap-1 px-2 py-1 text-[10px] font-bold rounded-xs whitespace-nowrap transition-colors ${
                      linkedUnlocked
                        ? linkedDungeon.isRaid
                          ? 'bg-[#c2410c] hover:bg-[#ea580c] text-white cursor-pointer'
                          : 'bg-[#b91c1c] hover:bg-[#dc2626] text-white cursor-pointer'
                        : 'bg-[#191d29] text-[#6d685d] border border-white/10 cursor-not-allowed'
                    }`}
                  >
                    {linkedDungeon.isRaid ? (
                      <Flame className="w-3 h-3" />
                    ) : (
                      <Skull className="w-3 h-3" />
                    )}
                    {linkedDungeon.isRaid ? t(lang, 'challengeRaid') : t(lang, 'challengeDungeon')}
                  </button>

                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setAutoPushDungeon(!snapshot.autoPushDungeon);
                    }}
                    className={`px-1.5 py-1 text-[10px] font-medium rounded-xs border cursor-pointer whitespace-nowrap ${
                      snapshot.autoPushDungeon
                        ? 'bg-[#2a1f14] border-[#c89b3c] text-[#f0d078]'
                        : 'bg-[#141824] border-white/15 text-[#9f9888] hover:text-[#ece6d8]'
                    }`}
                  >
                    {snapshot.autoPushDungeon ? t(lang, 'pushBoss') : t(lang, 'autoFarm')}
                  </button>
                </div>

                <div className="w-full flex items-center gap-2 text-[10px]">
                  <span className="text-[#b4ab97] truncate flex-1">{zoneLoc.subtitle}</span>
                  {(snapshot.tactical?.comboCount ?? 0) >= 2 && (
                    <span
                      data-testid="hud-combo-counter"
                      className="font-mono-nums font-extrabold text-[#ffd75e] shrink-0"
                    >
                      {snapshot.tactical.comboCount}x {lang === 'zh' ? '连击' : 'COMBO'}
                    </span>
                  )}
                  {snapshot.tactical?.activeShrine && (
                    <span className="font-mono-nums font-bold text-[#4ade80] shrink-0">
                      ✦{' '}
                      {snapshot.tactical.activeShrine.kind === 'SHRINE_FRENZY'
                        ? lang === 'zh'
                          ? '狂怒圣坛'
                          : 'Frenzy'
                        : snapshot.tactical.activeShrine.kind === 'SHRINE_AEGIS'
                        ? lang === 'zh'
                          ? '圣盾圣坛'
                          : 'Aegis'
                        : lang === 'zh'
                        ? '寻宝圣坛'
                        : 'Fortune'}{' '}
                      {(snapshot.tactical.activeShrine.remainingTicks / 10).toFixed(0)}s
                    </span>
                  )}
                  <div className="w-20 h-1.5 bg-[#171b27] rounded-full overflow-hidden shrink-0">
                    <div
                      className="h-full bg-[#c89b3c] transition-all duration-200"
                      style={{ width: `${killProgressPct.toFixed(1)}%` }}
                    />
                  </div>
                  <span className="font-mono-nums text-[#f0d078] whitespace-nowrap shrink-0">
                    {Math.min(zoneKills, zone.killsRequiredForDungeon)}/{zone.killsRequiredForDungeon}{' '}
                    {t(lang, 'kills')}
                  </span>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-3 flex-wrap justify-center">
                <div className="flex items-center gap-2">
                  {currentDungeon.isRaid ? (
                    <Flame className="w-4 h-4 text-[#fb923c]" />
                  ) : (
                    <Skull className="w-4 h-4 text-[#f87171]" />
                  )}
                  <div>
                    <div className="font-display text-xs font-bold text-[#f0d078]">
                      {currentDungeonLoc.name}
                    </div>
                    <div className="text-[10px] text-[#e8d5b7] font-mono-nums">
                      {localizeEncounterName(lang, snapshot.dungeonEncounterName)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    leaveDungeon();
                  }}
                  className="px-2.5 py-1 text-xs font-semibold bg-[#1c2130] hover:bg-[#293045] text-[#ece6d8] border border-[#c89b3c]/35 rounded-xs cursor-pointer whitespace-nowrap"
                >
                  {t(lang, 'retreatField')}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Top-Right Recount Meter */}
        {!hudCollapsed ? <DamageMeterWidget /> : <div className="w-8" />}
      </div>

      {/* MIDDLE ROW: Left-Edge Quest Tracker + Center Notifications */}
      <div className="flex-1 flex items-start justify-between py-2 pointer-events-none">
        {!hudCollapsed ? (
          <div className="flex flex-col gap-1.5 w-[212px] pointer-events-auto">
            {/* Active Sanctuary World Buffs Strip */}
            {snapshot.activeWorldBuffs.length > 0 && (
              <div className="mmo-panel-subtle rounded px-2 py-1 flex flex-wrap gap-1">
                {snapshot.activeWorldBuffs.map((b) => (
                  <span
                    key={b.flaskId}
                    className="px-1.5 py-0.5 rounded bg-[#142538] border border-[#38bdf8]/50 text-[9px] text-[#bae6fd] font-semibold"
                  >
                    ✦ {localizeFlask(lang, b.flaskId).name} ({Math.max(1, Math.ceil(b.remainingTicks / 600))}m)
                  </span>
                ))}
              </div>
            )}

            {/* Floating Parchment Quest Tracker */}
            {activeQuest && activeQuestProg && (
              <div
                data-testid="hud-quest-tracker"
                className="mmo-panel-subtle rounded overflow-hidden border border-[#c89b3c]/45"
              >
                <div className="flex items-center justify-between px-2 py-1 bg-[#121622] border-b border-white/10">
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => openParchmentQuest(activeQuest.id)}
                    className="flex items-center gap-1 text-[10px] font-bold text-[#f0d078] hover:underline cursor-pointer"
                  >
                    <BookOpen className="w-3 h-3 text-[#c89b3c]" />
                    <span>{t(lang, 'chapterProgress', { n: activeQuest.chapter })}</span>
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setTrackerOpen((v) => !v)}
                    className="text-[10px] text-[#9b9587] hover:text-white cursor-pointer"
                  >
                    {trackerOpen ? '−' : '+'}
                  </button>
                </div>

                {trackerOpen && (
                  <div className="px-2 py-1.5 space-y-1">
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => openParchmentQuest(activeQuest.id)}
                      className="text-left text-[11px] font-bold text-[#f4efe1] hover:text-[#f0d078] leading-snug block w-full cursor-pointer"
                    >
                      {lang === 'zh' ? activeQuest.titleZh : activeQuest.titleEn}
                    </button>
                    <div className="flex items-center justify-between gap-1.5 text-[10px]">
                      <span className="text-[#b8b1a3] truncate">
                        {lang === 'zh' ? activeQuest.objectiveZh : activeQuest.objectiveEn}
                      </span>
                      <span className="font-mono-nums font-bold text-[#f0d078] shrink-0">
                        {activeQuestProg.current}/{activeQuestProg.required}
                      </span>
                    </div>
                    {activeQuestProg.canClaim && (
                      <button
                        type="button"
                        data-testid="hud-claim-quest-btn"
                        tabIndex={-1}
                        onClick={() => openParchmentQuest(activeQuest.id)}
                        className="w-full py-1 rounded bg-[#16a34a] hover:bg-[#22c55e] text-white text-[10px] font-bold cursor-pointer transition-colors"
                      >
                        ? {t(lang, 'questReady')} — {t(lang, 'claimReward')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div />
        )}

        {/* Center-Top DBM Boss Cast Warning + Endgame DBM Overlay + Bullet-Time + Wipe / Toast */}
        <div className="flex flex-col items-center gap-2 pointer-events-none">
          <DBMAlertOverlay />

          {bulletTime && (
            <div
              data-testid="hud-bullettime-banner"
              className="mmo-panel-subtle rounded px-3 py-1 border border-[#38bdf8] text-[11px] font-mono-nums font-bold text-[#bae6fd] flex items-center gap-1.5"
            >
              <Clock className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span>
                {lang === 'zh'
                  ? '战术子弹时间 0.15x — 按 [空格] 恢复正常流速'
                  : 'TACTICAL BULLET-TIME 0.15x — PRESS [SPACE] TO RESUME'}
              </span>
            </div>
          )}

          {(() => {
            const castingBoss =
              snapshot.enemies.find((e) => e.hp > 0 && e.isBoss && e.castState !== null) ?? null;
            if (!castingBoss || !castingBoss.castState) return null;
            const cs = castingBoss.castState;
            const pct = Math.min(
              100,
              ((cs.totalTicks - cs.remainingTicks) / Math.max(1, cs.totalTicks)) * 100,
            );
            const mcSlots = getMcActionBarSkills(mc, snapshot.compiledForgedSkills ?? []);
            const interruptSkill = mcSlots.find((sk) => sk.kind === 'INTERRUPT') ?? null;

            return (
              <div
                data-testid="dbm-boss-warning"
                className="mmo-panel rounded px-4 py-2 border-2 border-[#ef4444] shadow-[0_0_24px_rgba(239,68,68,0.45)] min-w-[320px] max-w-[440px]"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#fca5a5]">
                    <AlertTriangle className="w-4 h-4 text-[#f59e0b] shrink-0" />
                    <span className="truncate">
                      {localizeEnemyName(lang, castingBoss.archetypeId ?? '', castingBoss.name)}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono-nums font-bold text-[#fef08a] shrink-0">
                    {(cs.remainingTicks / 10).toFixed(1)}s
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 h-[16px] rounded-xs bg-[#1c0c0c] border border-[#f59e0b] overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#dc2626] to-[#f59e0b]"
                      style={{ width: `${pct.toFixed(1)}%` }}
                    />
                    <div className="relative z-10 flex items-center justify-between px-2 h-full text-[10px] font-bold text-white mmo-text-stroke">
                      <span className="truncate">
                        {localizeSkillName(lang, cs.skillId, cs.skillName)}
                      </span>
                      <span>
                        {cs.interruptible
                          ? lang === 'zh'
                            ? '可打断!'
                            : 'INTERRUPT!'
                          : lang === 'zh'
                          ? '高危读条'
                          : 'DANGER'}
                      </span>
                    </div>
                  </div>
                  {cs.interruptible && interruptSkill && (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        queueManualSkill(interruptSkill.id);
                      }}
                      className="pointer-events-auto px-2 py-0.5 rounded-xs bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0c0e14] text-[10px] font-extrabold cursor-pointer shrink-0"
                    >
                      {lang === 'zh' ? '立刻打断' : 'INTERRUPT'}
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {snapshot.resurrectCountdownTicks > 0 && (
            <div className="mmo-panel rounded px-5 py-2.5 text-center max-w-lg border-[#ef4444]">
              <div className="font-display text-sm font-bold text-[#f87171]">
                {t(lang, 'partyWiped', {
                  sec: (snapshot.resurrectCountdownTicks / 10).toFixed(1),
                })}
              </div>
              {snapshot.lastWipeReason && (
                <div className="text-xs text-[#ece6d8] mt-1">{snapshot.lastWipeReason}</div>
              )}
            </div>
          )}

          {toastMessage && (
            <div className="mmo-panel-subtle rounded px-4 py-1.5 text-xs font-medium text-[#f0d078]">
              {toastMessage}
            </div>
          )}
        </div>

        <div className="w-[308px] flex flex-col items-end justify-end self-end">
          {!hudCollapsed && <FellowRealmChatWidget />}
        </div>
      </div>

      {/* BOTTOM ROW: Bottom-Left 5-Man Raid Frames | Bottom-Center Gryphon 10-Slot Action Bar | Bottom-Right Micro-Menu */}
      {!hudCollapsed && (
        <div className="flex items-end justify-between gap-2">
          {/* Bottom-Left 5-Man Party Raid Frames */}
          <PartyUnitFrames />

          {/* Bottom-Center Classic Warcraft Gryphon 10-Slot Action Bar */}
          <ActionBar10Slot />

          {/* Bottom-Right Compact Warcraft Micro-Menu (symmetrical 4x4 grid, 16 features) */}
          <nav
            aria-label="Game Menus"
            className="mmo-panel rounded p-1.5 grid grid-cols-4 gap-1 pointer-events-auto shrink-0 w-[308px]"
          >
            <button
              type="button"
              data-testid="dock-bag-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('BAG');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1.5 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'BAG'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#141824] text-[#e6decb] hover:bg-[#1f2536]'
              }`}
            >
              <Backpack className="w-3 h-3 shrink-0" />
              <span>{t(lang, 'menuGear')}</span>
              <span className="font-mono-nums opacity-75">({snapshot.inventory.length})</span>
            </button>

            <button
              type="button"
              data-testid="dock-talents-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('TALENTS');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1.5 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'TALENTS'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#141824] text-[#e6decb] hover:bg-[#1f2536]'
              }`}
            >
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>{t(lang, 'menuTalents')}</span>
              {totalUnspentTalents > 0 && activeModal !== 'TALENTS' && (
                <span className="text-[#f0d078] font-mono-nums">+{totalUnspentTalents}</span>
              )}
            </button>

            <button
              type="button"
              data-testid="dock-forge-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('SKILL_FORGE');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1.5 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'SKILL_FORGE'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#1b1628] text-[#e9d5ff] border border-[#a855f7]/35 hover:bg-[#271e3a]'
              }`}
            >
              <Wand2 className="w-3 h-3 shrink-0 text-[#c084fc]" />
              <span>{t(lang, 'menuForge')}</span>
            </button>

            <button
              type="button"
              data-testid="dock-tavern-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('PARTY');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1.5 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'PARTY'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#141824] text-[#e6decb] hover:bg-[#1f2536]'
              }`}
            >
              <Users className="w-3 h-3 shrink-0 text-[#f0d078]" />
              <span>{t(lang, 'menuTavern')}</span>
            </button>

            <button
              type="button"
              data-testid="dock-gambits-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('GAMBITS');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1.5 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'GAMBITS'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#141824] text-[#e6decb] hover:bg-[#1f2536]'
              }`}
            >
              <Swords className="w-3 h-3 shrink-0" />
              <span>{t(lang, 'menuGambits')}</span>
            </button>

            <button
              type="button"
              data-testid="dock-quests-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('QUESTS');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1.5 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'QUESTS' || activeModal === 'PARCHMENT_QUEST'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#141824] text-[#e6decb] hover:bg-[#1f2536]'
              }`}
            >
              <BookOpen className="w-3 h-3 shrink-0" />
              <span>{t(lang, 'menuQuests')}</span>
              {activeQuestProg?.canClaim && (
                <span className="text-[#4ade80] font-extrabold">!</span>
              )}
            </button>

            <button
              type="button"
              data-testid="dock-guild-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('GUILD');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1.5 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'GUILD'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#141824] text-[#e6decb] hover:bg-[#1f2536]'
              }`}
            >
              <Crown className="w-3 h-3 shrink-0" />
              <span>{t(lang, 'menuGuild')}</span>
              {guildReadyMissions > 0 && activeModal !== 'GUILD' ? (
                <span className="text-[#4ade80] font-extrabold">!</span>
              ) : (
                guildUnspentPerks > 0 &&
                activeModal !== 'GUILD' && (
                  <span className="text-[#f0d078] font-mono-nums">+{guildUnspentPerks}</span>
                )
              )}
            </button>

            <button
              type="button"
              data-testid="dock-sanctuary-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('SANCTUARY');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1.5 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'SANCTUARY'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#141824] text-[#e6decb] hover:bg-[#1f2536]'
              }`}
            >
              <Hammer className="w-3 h-3 shrink-0" />
              <span>{t(lang, 'menuSanctuary')}</span>
            </button>

            <button
              type="button"
              data-testid="dock-map-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('MAP');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1.5 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'MAP'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#141824] text-[#e6decb] hover:bg-[#1f2536]'
              }`}
            >
              <Compass className="w-3 h-3 shrink-0" />
              <span>{t(lang, 'menuAtlas')}</span>
            </button>

            <button
              type="button"
              data-testid="dock-relics-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('TITAN_RELICS');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'TITAN_RELICS'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#211912] text-[#fcd34d] border border-[#f59e0b]/45 hover:bg-[#2d2217]'
              }`}
            >
              <Gem className="w-3 h-3 shrink-0 text-[#f59e0b]" />
              <span>{lang === 'zh' ? '铭文符文' : 'Relics'}</span>
            </button>

            <button
              type="button"
              data-testid="dock-warrig-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('WAR_RIG_GARAGE');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'WAR_RIG_GARAGE'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#23180f] text-[#fdba74] border border-[#f59e0b]/40 hover:bg-[#332215]'
              }`}
            >
              <Cog className="w-3 h-3 shrink-0 text-[#f59e0b]" />
              <span>{lang === 'zh' ? '战车库' : 'Garage'}</span>
            </button>

            <button
              type="button"
              data-testid="dock-stables-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('STABLES_PETS');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'STABLES_PETS'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#1a1828] text-[#ddd6fe] border border-[#a855f7]/40 hover:bg-[#27223d]'
              }`}
            >
              <Crown className="w-3 h-3 shrink-0 text-[#f0d078]" />
              <span>{lang === 'zh' ? '马厩宠' : 'Stables'}</span>
            </button>

            <button
              type="button"
              data-testid="dock-endgame-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('ENDGAME_AH');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'ENDGAME_AH'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#261215] text-[#fca5a5] border border-[#ef4444]/40 hover:bg-[#381a1f]'
              }`}
            >
              <Castle className="w-3 h-3 shrink-0 text-[#f87171]" />
              <span>{lang === 'zh' ? '攻城/AH' : 'War/AH'}</span>
            </button>

            <button
              type="button"
              data-testid="dock-dawnlogs-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('DAWN_LOGS');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'DAWN_LOGS'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#111b24] text-[#7dd3fc] border border-[#38bdf8]/35 hover:bg-[#192836]'
              }`}
            >
              <BarChart3 className="w-3 h-3 shrink-0 text-[#38bdf8]" />
              <span>{lang === 'zh' ? 'WCL日志' : 'WCL Log'}</span>
            </button>

            <button
              type="button"
              data-testid="dock-log-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('LOG');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'LOG'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#111520] text-[#b4ab97] hover:bg-[#1f2536]'
              }`}
            >
              <ScrollText className="w-3 h-3 shrink-0" />
              <span>{t(lang, 'log')}</span>
            </button>

            <button
              type="button"
              data-testid="dock-save-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('SAVE');
              }}
              className={`flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                activeModal === 'SAVE'
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'bg-[#111520] text-[#b4ab97] hover:bg-[#1f2536]'
              }`}
            >
              <Save className="w-3 h-3 shrink-0" />
              <span>{t(lang, 'save')}</span>
            </button>
          </nav>
        </div>
      )}
    </div>
  );
};
