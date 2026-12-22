import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  BarChart3,
  BookOpen,
  Castle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cog,
  Coins,
  Compass,
  Crosshair,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Gem,
  Hammer,
  Languages,
  Pause,
  PawPrint,
  RefreshCw,
  Save,
  ScrollText,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Wand2,
  Zap,
} from 'lucide-react';
import { getClassIconUrl, useGameIconsVersion } from '../art/WarcraftIconGenerator';
import {
  localizeClass,
  localizeDungeon,
  localizeEncounterName,
  localizeEnemyName,
  localizeFlask,
  localizeHeroName,
  localizeSkillName,
  localizeZone,
  t,
} from '../i18n/locale';
import { CLASSES } from '../sim/data/classes';
import { CAMPAIGN_QUESTS } from '../sim/data/journey';
import { DUNGEONS, getZone, ZONES } from '../sim/data/zones';
import { getMcActionBarSkills } from '../sim/manualCommandQueue';
import { computePartyCombatPower } from '../sim/systems/partyPower';
import { evaluatePartyReadiness } from '../sim/systems/readinessAdvisor';
import { renderBridge, useGameStore } from '../store/useGameStore';
import { ActionBar10Slot } from './ActionBar10Slot';
import { CampRespiteOverlay } from './CampRespitePanel';
import { DamageMeterWidget } from './DamageMeterWidget';
import { DBMAlertOverlay, EmergencyReactionDock } from './DBMAlertOverlay';
import { FellowRealmChatWidget } from './FellowRealmChatWidget';
import { PartyUnitFrames } from './PartyUnitFrames';
import { PlayabilityHudStrip } from './PlayabilityHudStrip';
import { computeQuestProgress } from './QuestJournalModal';

export const HUDLayout: React.FC = () => {
  useGameIconsVersion();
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
  const masterVolume = useGameStore((s) => s.masterVolume);
  const setMasterVolume = useGameStore((s) => s.setMasterVolume);
  const realmBanner = useGameStore((s) => s.realmBanner);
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
  const setWarbandStance = useGameStore((s) => s.setWarbandStance);
  const triggerWarhornRegroup = useGameStore((s) => s.triggerWarhornRegroup);
  const equipBestAll = useGameStore((s) => s.equipBestAll);
  const toastMessage = useGameStore((s) => s.toastMessage);

  const heldKeysRef = useRef<Set<string>>(new Set());

  // Dopamine Combat Power Rolling Counter & Surge +Δ Badge
  const liveCombatPower = snapshot ? computePartyCombatPower(snapshot) : 0;
  const [displayedPower, setDisplayedPower] = useState<number>(liveCombatPower);
  const [powerDelta, setPowerDelta] = useState<number>(0);
  const prevPowerRef = useRef<number>(liveCombatPower);

  useEffect(() => {
    if (liveCombatPower <= 0) return;
    const prev = prevPowerRef.current;
    if (prev > 0 && liveCombatPower > prev) {
      const diff = liveCombatPower - prev;
      setPowerDelta(diff);
      const startVal = prev;
      const startAt = performance.now();
      const durationMs = 460;
      let rafId = 0;
      const tickRoll = (now: number) => {
        const p = Math.min(1, (now - startAt) / durationMs);
        const eased = 1 - Math.pow(1 - p, 3);
        setDisplayedPower(Math.round(startVal + diff * eased));
        if (p < 1) {
          rafId = requestAnimationFrame(tickRoll);
        }
      };
      rafId = requestAnimationFrame(tickRoll);
      const clearTimer = window.setTimeout(() => setPowerDelta(0), 2200);
      prevPowerRef.current = liveCombatPower;
      return () => {
        cancelAnimationFrame(rafId);
        window.clearTimeout(clearTimer);
      };
    } else {
      setDisplayedPower(liveCombatPower);
      prevPowerRef.current = liveCombatPower;
    }
  }, [liveCombatPower]);

  // Global Warcraft Controls: WASD Movement, 1-9 Ability Casting, Tab Targeting, G Rally Banner, & Modal Hotkeys
  useEffect(() => {
    const computeAndSendMove = () => {
      const keys = heldKeysRef.current;
      let screenRight = 0;
      let screenForward = 0;
      if (keys.has('a') || keys.has('arrowleft')) screenRight -= 1;
      if (keys.has('d') || keys.has('arrowright')) screenRight += 1;
      if (keys.has('w') || keys.has('arrowup')) screenForward += 1;
      if (keys.has('s') || keys.has('arrowdown')) screenForward -= 1;
      if (screenRight === 0 && screenForward === 0) {
        setMoveInput(0, 0);
        return;
      }
      const az = renderBridge.cameraAzimuth;
      const dx = screenRight * Math.sin(az) - screenForward * Math.cos(az);
      const dz = -screenRight * Math.cos(az) - screenForward * Math.sin(az);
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

        if (e.key === 'Home') {
          e.preventDefault();
          renderBridge.resetCameraPanToken += 1;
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

        if (e.key === 'F1') {
          e.preventDefault();
          setWarbandStance('SPEARHEAD');
          return;
        }
        if (e.key === 'F2') {
          e.preventDefault();
          setWarbandStance('PHALANX');
          return;
        }
        if (e.key === 'F3') {
          e.preventDefault();
          setWarbandStance('SKIRMISH');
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
      } else if (keyLower === 'm' || keyLower === 'o') {
        setActiveModal(activeModal === 'MAP' ? null : 'MAP');
      } else if (keyLower === 'y') {
        setActiveModal(activeModal === 'GAMBITS' ? null : 'GAMBITS');
      } else if (keyLower === 'l') {
        openParchmentQuest();
      } else if (keyLower === 'j') {
        setActiveModal(activeModal === 'QUESTS' ? null : 'QUESTS');
      } else if (keyLower === 'u') {
        setActiveModal(activeModal === 'GUILD' ? null : 'GUILD');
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
    setWarbandStance,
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

  const partyCombatPower = computePartyCombatPower(snapshot);
  const mcFallen = mc.hp <= 0;
  const fallenCount = snapshot.party.filter((p) => p.hp <= 0).length;
  const healerAlive = snapshot.party.some((p) => p.role === 'HEALER' && p.hp > 0);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-2.5">
      {/* MC Fallen Spectral Blue Edge Vignette (non-blocking atmospheric ghost border when MC is down!) */}
      {mcFallen && (
        <div
          data-testid="mc-spectral-vignette"
          className="fixed inset-0 pointer-events-none z-10"
          style={{
            background:
              'radial-gradient(ellipse at center, transparent 52%, rgba(29, 78, 216, 0.34) 84%, rgba(12, 22, 46, 0.72) 100%)',
          }}
        />
      )}

      {/* TOP ROW: MC Portrait + Target Frame Left | Gilded Power Plaque + Zone Progress Center | Recount Meter Right */}
      <div className="relative z-20 flex items-start justify-between gap-2">
        {/* Top-Left: System Utility Bar + Classic Warcraft MC & Target Unit Frames */}
        <div className="flex flex-col gap-1.5 pointer-events-auto">
          {/* Compact Iconic Economy + Speed + System Controls */}
          <div className="flex items-center gap-1 flex-wrap">
            <div
              className="mmo-panel-subtle rounded px-2 py-1 flex items-center gap-2 text-[11px] font-mono-nums"
              title={`${snapshot.gold} ${t(lang, 'goldUnit')} · ${snapshot.arcaneDust} ${t(lang, 'dustLabel')}`}
            >
              <span className="flex items-center gap-1 text-[#ffd166] font-bold whitespace-nowrap">
                <Coins className="w-3 h-3 text-[#f59e0b]" />
                {snapshot.gold}
              </span>
              <span className="flex items-center gap-0.5 text-[#c084fc] font-semibold whitespace-nowrap">
                <Gem className="w-3 h-3 text-[#a855f7]" />
                {snapshot.arcaneDust}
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
                title={lang === 'zh' ? '战术子弹时间 0.15倍速 [空格]' : 'Tactical Bullet-Time 0.15x [Space]'}
                aria-label={lang === 'zh' ? '切换战术子弹时间' : 'Toggle Tactical Bullet-Time 0.15x'}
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
                  aria-label={lang === 'zh' ? `战斗速度 ${sp}倍` : `Set simulation speed ${sp}x`}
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
              title={lang === 'en' ? '切换中文' : '切换语言 / English'}
              aria-label={lang === 'zh' ? '切换语言' : 'Toggle Language'}
              className="mmo-panel-subtle rounded p-1 text-[#f0d078] hover:border-[#f0d078] cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-[#c89b3c]" />
            </button>

            <div className="mmo-panel-subtle rounded px-1.5 py-1 flex items-center gap-1.5">
              <button
                type="button"
                data-testid="hud-mute-btn"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  toggleMute();
                }}
                title={
                  muted
                    ? lang === 'zh'
                      ? '取消静音'
                      : 'Unmute Audio'
                    : lang === 'zh'
                      ? '静音音效'
                      : 'Mute Audio'
                }
                aria-label={muted ? (lang === 'zh' ? '取消静音' : 'Unmute Audio') : (lang === 'zh' ? '静音' : 'Mute Audio')}
                className="text-[#cfc7b4] hover:text-[#f0d078] cursor-pointer"
              >
                {muted || masterVolume <= 0.01 ? (
                  <VolumeX className="w-3.5 h-3.5 text-[#f87171]" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#f0d078]" />
                )}
              </button>
              <input
                type="range"
                data-testid="hud-volume-slider"
                min={0}
                max={100}
                value={muted ? 0 : Math.round(masterVolume * 100)}
                onChange={(e) => setMasterVolume(Number(e.target.value) / 100)}
                title={lang === 'zh' ? `主音量 ${muted ? 0 : Math.round(masterVolume * 100)}%` : `Master Volume ${muted ? 0 : Math.round(masterVolume * 100)}%`}
                aria-label={lang === 'zh' ? '主音量调节' : 'Master Volume'}
                className="mmo-volume-slider w-14"
              />
            </div>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                togglePause();
              }}
              title={lang === 'zh' ? '暂停/继续战斗 [Esc]' : 'Pause Battle'}
              aria-label={lang === 'zh' ? '暂停战斗' : 'Pause Battle'}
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
              title={
                hudCollapsed
                  ? lang === 'zh'
                    ? '显示界面 [H]'
                    : 'Show HUD [H]'
                  : lang === 'zh'
                    ? '隐藏界面 [H]'
                    : 'Hide HUD [H]'
              }
              aria-label={hudCollapsed ? (lang === 'zh' ? '显示界面' : 'Show HUD') : (lang === 'zh' ? '隐藏界面' : 'Hide HUD')}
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
                className="mmo-panel rounded px-2 py-1.5 w-[204px] flex items-center gap-2 border-[#c89b3c]"
              >
                <div className="relative shrink-0">
                  <img
                    src={getClassIconUrl(mcClassId)}
                    alt={localizeClass(lang, mcClassId).className}
                    className="w-11 h-11 rounded-full border-2 border-[#f0d078] block"
                  />
                  <Crown className="w-3 h-3 text-[#facc15] absolute -top-1 -left-0.5 drop-shadow" />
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
                      {localizeHeroName(lang, mcClassId, mc.name).split(' ')[0]}
                    </span>
                    <span className="text-[9px] font-mono-nums font-bold text-[#86efac] shrink-0">
                      {Math.round(mcHpPct)}%
                    </span>
                  </div>
                  <div className="relative h-[13px] rounded-xs bg-[#171a24] border border-black/85 overflow-hidden mb-0.5">
                    <div
                      className="absolute inset-y-0 left-0 bg-[#2e9f46] mmo-bar-gloss"
                      style={{ width: `${mcHpPct.toFixed(1)}%` }}
                    />
                    <div className="relative z-10 flex items-center justify-center px-1 h-full text-[9px] font-mono-nums font-bold text-white mmo-text-stroke">
                      {Math.round(mc.hp)} / {Math.round(mc.maxHp)}
                    </div>
                  </div>
                  <div className="relative h-[9px] rounded-xs bg-[#171a24] border border-black/85 overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 mmo-bar-gloss"
                      style={{ width: `${mcResPct.toFixed(1)}%`, backgroundColor: mcResColor }}
                    />
                    <div className="relative z-10 flex items-center justify-center px-1 h-full text-[7.5px] font-mono-nums font-bold text-white mmo-text-stroke">
                      {Math.round(mc.resource)} / {Math.round(mc.maxResource)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Golden Pre-Battle Readiness Bubble ("防裸奔智能整备提示") */}
              {(() => {
                const readiness = evaluatePartyReadiness(snapshot);
                if (!readiness.hasAdvisory || activeModal) return null;
                return (
                  <div
                    data-testid="readiness-advisor-bubble"
                    className="pointer-events-auto mmo-panel rounded px-2.5 py-1.5 border-[#f5c542]/70 bg-[#1a150b]/94 flex items-center gap-2 max-w-[304px] shadow-[0_0_16px_rgba(245,197,66,0.25)]"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#ffd86b] shrink-0" />
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="text-[10px] font-bold text-[#ffe492]">
                        {lang === 'zh' ? readiness.headlineZh : readiness.headlineEn}
                      </div>
                      <div className="text-[9px] text-[#c7bfa8]">
                        {lang === 'zh' ? readiness.detailZh : readiness.detailEn}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="readiness-advisor-cta"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        if (readiness.primaryAction === 'EQUIP_ALL') {
                          equipBestAll();
                        } else if (readiness.primaryAction === 'OPEN_TALENTS') {
                          setActiveModal('TALENTS');
                        } else {
                          setActiveModal('SANCTUARY');
                        }
                      }}
                      className="px-2 py-1 rounded-xs bg-gradient-to-b from-[#e4b852] to-[#986d1c] border border-[#ffe38a] text-[9.5px] font-black text-[#120e07] hover:brightness-110 shrink-0 cursor-pointer"
                    >
                      {lang === 'zh' ? readiness.ctaLabelZh : readiness.ctaLabelEn}
                    </button>
                  </div>
                );
              })()}

              {/* Target Unit Frame (Golden Dragon Boss Trim + Guard Stagger Gauge + Cast Bar) */}
              {targetEnemy && (
                <div
                  data-testid="target-unit-frame"
                  className={`mmo-panel rounded px-2.5 py-1.5 w-[204px] ${
                    targetEnemy.isBoss
                      ? 'border-2 border-[#f59e0b] shadow-[0_0_16px_rgba(245,158,11,0.35)]'
                      : 'border-[#ef4444]/65'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span className="flex items-center gap-1 text-[11px] font-display font-bold text-[#fca5a5] truncate">
                      {targetEnemy.isBoss && <Skull className="w-3 h-3 text-[#facc15] shrink-0" />}
                      <span className="truncate">
                        {localizeEnemyName(lang, targetEnemy.archetypeId ?? '', targetEnemy.name)}
                      </span>
                    </span>
                    <span className="text-[9px] font-mono-nums font-bold text-[#f0d078] shrink-0">
                      {lang === 'zh' ? `${targetEnemy.level}级` : `Lv${targetEnemy.level}`}
                    </span>
                  </div>

                  {/* Enemy HP Bar */}
                  <div className="relative h-[13px] rounded-xs bg-[#1b1215] border border-black/85 overflow-hidden mb-1">
                    <div
                      className="absolute inset-y-0 left-0 bg-[#dc2626] mmo-bar-gloss"
                      style={{ width: `${targetHpPct.toFixed(1)}%` }}
                    />
                    <div className="relative z-10 flex items-center justify-between px-1 h-full text-[9px] font-mono-nums font-bold text-white mmo-text-stroke">
                      <span>{Math.round(targetEnemy.hp)}</span>
                      <span>{Math.round(targetHpPct)}%</span>
                    </div>
                  </div>

                  {/* Boss / Elite Guard Stagger Gauge (strictly > 0 check prevents JSX stray 0!) */}
                  {(targetEnemy.maxStagger ?? 0) > 0 && (() => {
                    const maxStg = targetEnemy.maxStagger ?? 1;
                    const staggeredTicks = targetEnemy.staggeredTicks ?? 0;
                    const isStaggered = staggeredTicks > 0;
                    const curStagger = Math.max(0, targetEnemy.stagger ?? 0);
                    const staggerPct = isStaggered
                      ? Math.min(100, (staggeredTicks / 40) * 100)
                      : Math.min(100, (curStagger / Math.max(1, maxStg)) * 100);
                    return (
                      <div
                        data-testid="target-stagger-bar"
                        title={
                          isStaggered
                            ? lang === 'zh'
                              ? '破防易伤：受到伤害 +50%'
                              : 'Staggered: +50% Damage Taken'
                            : lang === 'zh'
                            ? '首领架势条：打空后眩晕并易伤 +50%'
                            : 'Boss Guard Stagger Gauge'
                        }
                        className={`relative h-[11px] rounded-xs overflow-hidden mb-1 border ${
                          isStaggered
                            ? 'bg-[#2a0f0a] border-[#fde047]'
                            : 'bg-[#1a1610] border-[#b4832c]/65'
                        }`}
                      >
                        <div
                          className={`absolute inset-y-0 left-0 mmo-bar-gloss transition-all duration-150 ${
                            isStaggered
                              ? 'bg-gradient-to-r from-[#dc2626] via-[#f97316] to-[#facc15]'
                              : 'bg-gradient-to-r from-[#b45309] to-[#f59e0b]'
                          }`}
                          style={{ width: `${staggerPct.toFixed(1)}%` }}
                        />
                        <div className="relative z-10 flex items-center justify-between px-1 h-full text-[8px] font-mono-nums font-bold text-white mmo-text-stroke">
                          <span className="flex items-center gap-0.5">
                            {isStaggered ? (
                              <>
                                <Zap className="w-2.5 h-2.5 text-[#fef08a]" />
                                <span>+50%</span>
                              </>
                            ) : (
                              <Shield className="w-2.5 h-2.5 text-[#fde68a]" />
                            )}
                          </span>
                          <span>
                            {isStaggered
                              ? `${(staggeredTicks / 10).toFixed(1)}${lang === 'zh' ? '秒' : 's'}`
                              : `${Math.round(curStagger)}/${Math.round(maxStg)}`}
                          </span>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Enemy Cast Bar OR Iconic Target-of-Target */}
                  {targetEnemy.castState ? (
                    <div className="relative h-[11px] rounded-xs bg-[#1c1008] border border-[#f59e0b] overflow-hidden">
                      <div
                        className="absolute inset-y-0 left-0 bg-[#f59e0b] mmo-bar-gloss"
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
                      <div className="relative z-10 flex items-center justify-between px-1 h-full text-[8px] font-mono-nums font-bold text-white mmo-text-stroke">
                        <span className="truncate">
                          {localizeSkillName(
                            lang,
                            targetEnemy.castState.skillId,
                            targetEnemy.castState.skillName,
                          )}
                        </span>
                        {targetEnemy.castState.interruptible && (
                          <span className="text-[#fef08a] shrink-0 ml-1">⚡</span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-[9px] text-[#a59d8b] truncate">
                      <Crosshair className="w-2.5 h-2.5 text-[#f87171] shrink-0" />
                      <span className="text-[#ece6d8] font-semibold truncate ml-1">
                        {targetOfTarget
                          ? localizeHeroName(lang, targetOfTarget.classId, targetOfTarget.name).split(' ')[0]
                          : '—'}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Center: Gilded 5-Man Combat Power Plaque + ONE Unified Forged-Bronze Realm Crest */}
        {!hudCollapsed && (
          <div className="pointer-events-auto flex flex-col items-center gap-1.5 max-w-[540px]">
            {/* Classic MMO Gilded Total Combat Power Plaque (总战力滚轮 + 暴涨金字 + 强化共鸣) */}
            {(() => {
              const totalForgeStars = snapshot.party.reduce((sum, h) => {
                return (
                  sum +
                  Object.values(h.equipment).reduce(
                    (s, item) => s + (item?.upgradeLevel ?? 0),
                    0,
                  )
                );
              }, 0);
              return (
                <div
                  data-testid="party-power-plaque"
                  title={
                    lang === 'zh'
                      ? '5 人小队实时综合战力（等级、装备评分、强化共鸣、天赋、战车与坐骑加成）'
                      : '5-Man Warband Total Combat Power (Level, Gear, Enhancement Resonance, Talents, War-Rig & Mounts)'
                  }
                  className={`px-3.5 py-0.5 rounded-sm border flex items-center gap-2 transition-all ${
                    powerDelta > 0
                      ? 'border-[#fef08a] shadow-[0_0_22px_rgba(250,204,21,0.75)] scale-[1.03]'
                      : 'border-[#f5c542] shadow-[0_2px_10px_rgba(245,158,11,0.35)]'
                  }`}
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(66,42,10,0.96) 0%, rgba(30,20,9,0.96) 52%, rgba(52,32,8,0.96) 100%)',
                  }}
                >
                  <Swords className="w-3.5 h-3.5 text-[#fde047] shrink-0" />
                  <span className="text-[10px] font-display font-bold tracking-wider text-[#fcd34d] uppercase">
                    {lang === 'zh' ? '总战力' : 'POWER'}
                  </span>
                  <span
                    data-testid="party-power-value"
                    className="text-sm font-mono-nums font-black tracking-tight text-[#fffbeb] mmo-text-stroke"
                  >
                    {(displayedPower || partyCombatPower).toLocaleString()}
                  </span>
                  {powerDelta > 0 && (
                    <span
                      data-testid="party-power-surge"
                      className="px-1.5 py-0.2 rounded-xs bg-[#16a34a]/90 border border-[#86efac] text-[10px] font-mono-nums font-black text-[#fef08a] animate-pulse"
                    >
                      +{powerDelta.toLocaleString()} ↑
                    </span>
                  )}
                  {totalForgeStars > 0 && (
                    <span
                      title={
                        lang === 'zh'
                          ? `全队锻造强化共鸣 ${totalForgeStars} 星`
                          : `Party Forge Resonance +${totalForgeStars} Stars`
                      }
                      className="px-1.5 py-0.2 rounded-xs bg-[#2c1f09] border border-[#f5c542]/60 text-[9.5px] font-mono-nums font-bold text-[#fde047]"
                    >
                      ✦ {totalForgeStars}{lang === 'zh' ? '星共鸣' : '★'}
                    </span>
                  )}
                </div>
              );
            })()}

            <div className="mmo-panel rounded px-2.5 py-1.5 w-full flex flex-col items-center gap-1">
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
                      aria-label={lang === 'zh' ? '上一区域' : 'Previous Realm'}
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
                      title={zoneLoc.subtitle}
                      className="px-2 py-0.5 rounded bg-[#1a2030] border border-[#c89b3c]/45 hover:border-[#f0d078] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5 text-[#c89b3c]" />
                      <span className="font-display text-xs font-bold text-[#f0d078] whitespace-nowrap">
                        {zoneLoc.name}
                      </span>
                      <span className="text-[9.5px] font-mono-nums text-[#a59d8b]">
                        {zone.levelMin}–{zone.levelMax}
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
                      aria-label={lang === 'zh' ? '下一区域' : 'Next Realm'}
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Prominent Visual Kill Progress Gauge */}
                  <div
                    className="flex-1 min-w-[96px] flex items-center gap-1.5"
                    title={`${Math.min(zoneKills, zone.killsRequiredForDungeon)} / ${zone.killsRequiredForDungeon} ${t(lang, 'kills')}`}
                  >
                    <div className="relative flex-1 h-3 rounded-xs bg-[#141824] border border-[#c89b3c]/40 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#92400e] via-[#c89b3c] to-[#facc15] mmo-bar-gloss transition-all duration-200"
                        style={{ width: `${killProgressPct.toFixed(1)}%` }}
                      />
                      <span className="absolute inset-0 flex items-center justify-center text-[8.5px] font-mono-nums font-extrabold text-white mmo-text-stroke">
                        {Math.min(zoneKills, zone.killsRequiredForDungeon)}/{zone.killsRequiredForDungeon}
                      </span>
                    </div>
                  </div>

                  {/* Iconic Realm Action Buttons: Ambush | Dungeon/Raid | Auto-Push */}
                  <div className="flex items-center gap-1 shrink-0">
                    {(snapshot.tactical?.comboCount ?? 0) >= 2 && (
                      <span
                        data-testid="hud-combo-counter"
                        className="px-1 py-0.5 rounded-xs bg-[#2a1c08] border border-[#f59e0b]/60 text-[9px] font-mono-nums font-extrabold text-[#ffd75e]"
                      >
                        {snapshot.tactical.comboCount}连
                      </span>
                    )}

                    {snapshot.tactical?.activeShrine && (
                      <span
                        title={lang === 'zh' ? '圣坛增益激活中' : snapshot.tactical.activeShrine.kind}
                        className="px-1 py-0.5 rounded-xs bg-[#0d2618] border border-[#4ade80]/50 text-[9px] font-mono-nums font-bold text-[#4ade80]"
                      >
                        ✦{(snapshot.tactical.activeShrine.remainingTicks / 10).toFixed(0)}
                        {lang === 'zh' ? '秒' : 's'}
                      </span>
                    )}

                    <button
                      type="button"
                      data-testid="hud-ambush-btn"
                      tabIndex={-1}
                      disabled={(snapshot.tactical?.eliteAmbushCooldownTicks ?? 0) > 0}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        triggerEliteAmbush();
                      }}
                      title={lang === 'zh' ? '主动召唤精英突袭（高掉率/架势首领）' : 'Trigger Elite Ambush'}
                      aria-label={lang === 'zh' ? '召唤精英突袭' : 'Trigger Elite Ambush'}
                      className={`flex items-center gap-0.5 px-1.5 py-1 text-[10px] font-mono-nums font-bold rounded-xs transition-colors border ${
                        (snapshot.tactical?.eliteAmbushCooldownTicks ?? 0) > 0
                          ? 'bg-[#191d29] text-[#6d685d] border-white/10 cursor-not-allowed'
                          : 'bg-[#7c2d12] hover:bg-[#9a3412] text-[#fde68a] border-[#f59e0b]/70 cursor-pointer'
                      }`}
                    >
                      <Swords className="w-3.5 h-3.5" />
                      {(snapshot.tactical?.eliteAmbushCooldownTicks ?? 0) > 0 && (
                        <span>
                          {((snapshot.tactical?.eliteAmbushCooldownTicks ?? 0) / 10).toFixed(0)}
                          {lang === 'zh' ? '秒' : 's'}
                        </span>
                      )}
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
                          ? `${linkedDungeon.isRaid ? t(lang, 'challengeRaid') : t(lang, 'challengeDungeon')}: ${localizeDungeon(lang, linkedDungeon.id).name}`
                          : t(lang, 'unlockHint', {
                              n: zone.killsRequiredForDungeon,
                              zone: zoneLoc.name,
                            })
                      }
                      aria-label={
                        linkedDungeon.isRaid
                          ? lang === 'zh'
                            ? '挑战团队副本'
                            : 'Challenge Raid'
                          : lang === 'zh'
                            ? '挑战地下城副本'
                            : 'Challenge Dungeon'
                      }
                      className={`p-1 rounded-xs transition-colors ${
                        linkedUnlocked
                          ? linkedDungeon.isRaid
                            ? 'bg-[#c2410c] hover:bg-[#ea580c] text-white cursor-pointer'
                            : 'bg-[#b91c1c] hover:bg-[#dc2626] text-white cursor-pointer'
                          : 'bg-[#191d29] text-[#6d685d] border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      {linkedDungeon.isRaid ? (
                        <Flame className="w-3.5 h-3.5" />
                      ) : (
                        <Skull className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setAutoPushDungeon(!snapshot.autoPushDungeon);
                      }}
                      title={snapshot.autoPushDungeon ? t(lang, 'pushBoss') : t(lang, 'autoFarm')}
                      aria-label={lang === 'zh' ? '切换自动推进副本' : 'Toggle Auto-Push Dungeon'}
                      className={`p-1 rounded-xs border cursor-pointer ${
                        snapshot.autoPushDungeon
                          ? 'bg-[#2a1f14] border-[#c89b3c] text-[#f0d078]'
                          : 'bg-[#141824] border-white/15 text-[#9f9888] hover:text-[#ece6d8]'
                      }`}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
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
                  className="px-2 py-0.5 text-[10px] font-bold bg-[#1c2130] hover:bg-[#293045] text-[#ece6d8] border border-[#c89b3c]/35 rounded-xs cursor-pointer whitespace-nowrap"
                >
                  {t(lang, 'retreatField')}
                </button>
              </div>
            )}

            {/* Integrated Bottom Lip: Wave Pips + Icon Stances + Fever Gauge + Bounty Gauge */}
            <PlayabilityHudStrip />
            </div>
          </div>
        )}

        {/* Top-Right Recount Meter (Quality preset toggle is now embedded cleanly inside meter header) */}
        {!hudCollapsed ? (
          <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
            <DamageMeterWidget />
          </div>
        ) : (
          <div className="w-8" />
        )}
      </div>

      {/* MIDDLE ROW: Compact Iconic Quest Gauge Left + Center Tactical Alerts + Collapsed Realm Chat Right */}
      <div className="flex-1 flex items-start justify-between py-2 pointer-events-none">
        {!hudCollapsed ? (
          <div className="flex flex-col gap-1.5 w-[204px] pointer-events-auto">
            {/* Active Sanctuary World Buffs Icons */}
            {snapshot.activeWorldBuffs.length > 0 && (
              <div className="mmo-panel-subtle rounded px-1.5 py-1 flex flex-wrap gap-1">
                {snapshot.activeWorldBuffs.map((b) => (
                  <span
                    key={b.flaskId}
                    title={localizeFlask(lang, b.flaskId).name}
                    className="px-1 py-0.5 rounded bg-[#142538] border border-[#38bdf8]/50 text-[9px] font-mono-nums text-[#bae6fd] font-bold"
                  >
                    ✦{Math.max(1, Math.ceil(b.remainingTicks / 600))}{lang === 'zh' ? '分' : 'm'}
                  </span>
                ))}
              </div>
            )}

            {/* Ultra-Compact Iconic Quest Progress Bar (zero multi-line text paragraph) */}
            {activeQuest && activeQuestProg && (
              <div
                data-testid="hud-quest-tracker"
                title={`${lang === 'zh' ? activeQuest.titleZh : activeQuest.titleEn} — ${
                  lang === 'zh' ? activeQuest.objectiveZh : activeQuest.objectiveEn
                } (${activeQuestProg.current}/${activeQuestProg.required})`}
                className="mmo-panel-subtle rounded px-2 py-1 border border-[#c89b3c]/45 flex items-center gap-1.5"
              >
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => openParchmentQuest(activeQuest.id)}
                  className="shrink-0 text-[#f0d078] hover:text-white cursor-pointer"
                  aria-label={lang === 'zh' ? '查看主线任务' : 'Open Quest'}
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#c89b3c]" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => openParchmentQuest(activeQuest.id)}
                  className="flex-1 min-w-0 cursor-pointer"
                >
                  <div className="relative h-3.5 rounded-xs bg-[#141824] border border-[#c89b3c]/35 overflow-hidden">
                    <div
                      className={`h-full mmo-bar-gloss transition-all duration-200 ${
                        activeQuestProg.canClaim
                          ? 'bg-gradient-to-r from-[#16a34a] to-[#4ade80]'
                          : 'bg-gradient-to-r from-[#a16207] to-[#eab308]'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          (activeQuestProg.current / Math.max(1, activeQuestProg.required)) * 100,
                        ).toFixed(1)}%`,
                      }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-[8.5px] font-mono-nums font-extrabold text-white mmo-text-stroke">
                      {lang === 'zh'
                        ? `第${activeQuest.chapter}章 · ${activeQuestProg.current}/${activeQuestProg.required}`
                        : `Ch.${activeQuest.chapter} · ${activeQuestProg.current}/${activeQuestProg.required}`}
                    </span>
                  </div>
                </button>
                {activeQuestProg.canClaim && (
                  <button
                    type="button"
                    data-testid="hud-claim-quest-btn"
                    tabIndex={-1}
                    title={`${t(lang, 'questReady')} — ${t(lang, 'claimReward')}`}
                    aria-label={lang === 'zh' ? '领取任务奖励' : 'Claim Quest Reward'}
                    onClick={() => openParchmentQuest(activeQuest.id)}
                    className="p-0.5 rounded-xs bg-[#16a34a] hover:bg-[#22c55e] text-white cursor-pointer shrink-0"
                  >
                    <Check className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}

            {/* Next Short-Term Dopamine Suspense Hook (下一步爽点悬念钩子) */}
            {(() => {
              const killsRemaining = Math.max(0, zone.killsRequiredForDungeon - zoneKills);
              const firstClears = snapshot.dungeonClearsById[linkedDungeon.id] ?? 0;
              const petStage = snapshot.mountsAndPets?.pet?.stage ?? 1;
              const petLevel = snapshot.mountsAndPets?.pet?.level ?? 1;
              const mcLv = mc?.level ?? 1;
              const warRigTier = Math.max(1, ...Object.values(snapshot.warRig?.upgrades ?? {}));
              const hook =
                warRigTier < 2 && mcLv >= 4 && mcLv < 6
                  ? {
                      textZh: `再升 ${6 - mcLv} 级升级【二阶蒸汽战车】火炮碾压全场！`,
                      textEn: `${6 - mcLv} levels to upgrade [Tier 2 Steam War-Rig]!`,
                      targetModal: 'WAR_RIG_GARAGE' as const,
                    }
                  : killsRemaining > 0
                    ? {
                        textZh: `再斩 ${killsRemaining} 怪开启【${localizeDungeon(lang, linkedDungeon.id).name}】必掉紫装！`,
                        textEn: `${killsRemaining} kills to unlock [${localizeDungeon(lang, linkedDungeon.id).name}]`,
                        targetModal: 'MAP' as const,
                      }
                    : firstClears === 0
                      ? {
                          textZh: `首通【${localizeDungeon(lang, linkedDungeon.id).name}】必爆橙武碎片与紫装！`,
                          textEn: `First Clear [${localizeDungeon(lang, linkedDungeon.id).name}] guarantees Epic+Shards!`,
                          targetModal: 'MAP' as const,
                        }
                      : petStage < 2
                        ? {
                            textZh: `战宠再升 ${Math.max(1, 5 - petLevel)} 级进化【二阶巨狼】外观霸气翻倍！`,
                            textEn: `Pet ${Math.max(1, 5 - petLevel)} levels to Stage 2 Evolution!`,
                            targetModal: 'STABLES_PETS' as const,
                          }
                        : {
                            textZh: `前往车库升级【蒸汽战车】炮塔与撞角，碾压史诗秘境！`,
                            textEn: `Upgrade War-Rig Turrets & Plow for Mythic+!`,
                            targetModal: 'WAR_RIG_GARAGE' as const,
                          };
              return (
                <button
                  type="button"
                  data-testid="hud-next-hook-btn"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setActiveModal(hook.targetModal);
                  }}
                  className="pointer-events-auto mmo-panel-subtle rounded px-2.5 py-1.5 border border-[#f5c542]/60 hover:border-[#fef08a] flex items-start gap-1.5 text-left w-[248px] cursor-pointer transition-colors shadow-[0_0_14px_rgba(245,197,66,0.18)]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#fde047] shrink-0 mt-0.5" />
                  <span className="text-[10px] font-semibold text-[#fef08a] leading-snug">
                    {lang === 'zh' ? hook.textZh : hook.textEn}
                  </span>
                </button>
              );
            })()}
          </div>
        ) : (
          <div />
        )}

        {/* Center-Top Realm Wild Encounter & Gilded Loot Broadcast Banner + DBM Boss Cast Warning + MC Fallen Warhorn Regroup */}
        <div className="relative z-20 self-start flex flex-col items-center gap-1.5 pointer-events-none">
          {realmBanner && (
            <div
              data-testid="realm-wild-encounter-banner"
              className={`mmo-panel rounded px-4 py-1.5 border-2 shadow-2xl flex items-center gap-2 text-xs font-display font-bold tracking-wide ${
                realmBanner.kind === 'LEGENDARY_LOOT'
                  ? 'border-[#fb923c] text-[#ffedd5] shadow-[0_0_28px_rgba(249,115,22,0.7)]'
                  : realmBanner.kind === 'EPIC_LOOT'
                    ? 'border-[#c084fc] text-[#f3e8ff] shadow-[0_0_26px_rgba(192,132,252,0.65)]'
                    : realmBanner.kind === 'GOLDEN_GOBLIN'
                      ? 'border-[#facc15] text-[#fef08a] shadow-[0_0_24px_rgba(250,204,21,0.55)]'
                      : realmBanner.kind === 'SILVER_RARE_ELITE'
                        ? 'border-[#cbd5e1] text-[#f1f5f9] shadow-[0_0_22px_rgba(203,213,225,0.45)]'
                        : realmBanner.kind === 'RUNIC_CHEST'
                          ? 'border-[#38bdf8] text-[#bae6fd] shadow-[0_0_22px_rgba(56,189,248,0.45)]'
                          : 'border-[#4ade80] text-[#dcfce7] shadow-[0_0_22px_rgba(74,222,128,0.45)]'
              }`}
            >
              <Sparkles className="w-4 h-4 text-[#fde047] shrink-0" />
              <span>{realmBanner.text}</span>
            </div>
          )}

          <DBMAlertOverlay />

          {/* MC Fallen Tactical Banner: Sister Elara Battle-Rez Status + Clickable Warhorn Regroup Button! */}
          {mcFallen && (
            <div
              data-testid="mc-fallen-overlay"
              className="pointer-events-auto mmo-panel rounded px-3.5 py-2 border-2 border-[#38bdf8] shadow-[0_0_24px_rgba(56,189,248,0.45)] flex items-center gap-3"
              style={{
                background: 'linear-gradient(180deg, rgba(12,26,52,0.95) 0%, rgba(9,16,32,0.96) 100%)',
              }}
            >
              <Skull className="w-4 h-4 text-[#7dd3fc] shrink-0" />
              <div className="flex flex-col">
                <span className="text-xs font-display font-bold text-[#e0f2fe]">
                  {lang === 'zh'
                    ? `主角已阵亡 · 灵魂墓碑守护中 (${fallenCount}/5)`
                    : `Hero Fallen · Soul Tombstone Active (${fallenCount}/5)`}
                </span>
                <span className="text-[10px] font-mono-nums text-[#93c5fd]">
                  {snapshot.resurrectCountdownTicks > 0
                    ? lang === 'zh'
                      ? `全队灵魂重整倒计时 ${(snapshot.resurrectCountdownTicks / 10).toFixed(1)}秒`
                      : `Auto Party Regroup in ${(snapshot.resurrectCountdownTicks / 10).toFixed(1)}s`
                    : healerAlive
                    ? lang === 'zh'
                      ? '等待艾拉拉修女圣光战复，或立刻吹响重整号角'
                      : 'Awaiting Sister Elara resurrection or sound Warhorn now'
                    : lang === 'zh'
                    ? '治疗已倒下 — 立即吹响号角重整全队！'
                    : 'Healer fallen — Blow Warhorn to regroup immediately!'}
                </span>
              </div>
              <button
                type="button"
                data-testid="warhorn-regroup-btn"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  triggerWarhornRegroup();
                }}
                className="px-3 py-1.5 rounded border border-[#fde047] bg-gradient-to-b from-[#d97706] to-[#92400e] hover:from-[#f59e0b] hover:to-[#b45309] text-[#fffbeb] text-xs font-display font-bold shadow cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#fef08a]" />
                <span>{lang === 'zh' ? '吹响号角·全队重整' : 'Warhorn · Regroup'}</span>
              </button>
            </div>
          )}

          {bulletTime && (
            <div
              data-testid="hud-bullettime-banner"
              className="mmo-panel-subtle rounded px-2.5 py-0.5 border border-[#38bdf8] text-[10.5px] font-mono-nums font-bold text-[#bae6fd] flex items-center gap-1.5"
            >
              <Clock className="w-3 h-3 text-[#38bdf8]" />
              <span>{lang === 'zh' ? '战术子弹时间 0.15倍 · [空格]' : '0.15x · [Space]'}</span>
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
                className="mmo-panel rounded px-3 py-1.5 border-2 border-[#ef4444] shadow-[0_0_20px_rgba(239,68,68,0.45)] min-w-[260px] max-w-[340px]"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#f59e0b] shrink-0" />
                  <div className="relative flex-1 h-[15px] rounded-xs bg-[#1c0c0c] border border-[#f59e0b] overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#dc2626] to-[#f59e0b] mmo-bar-gloss"
                      style={{ width: `${pct.toFixed(1)}%` }}
                    />
                    <div className="relative z-10 flex items-center justify-between px-1.5 h-full text-[9.5px] font-mono-nums font-bold text-white mmo-text-stroke">
                      <span className="truncate">
                        {localizeSkillName(lang, cs.skillId, cs.skillName)}
                      </span>
                      <span className="shrink-0 ml-1">{(cs.remainingTicks / 10).toFixed(1)}s</span>
                    </div>
                  </div>
                  {cs.interruptible && interruptSkill && (
                    <button
                      type="button"
                      tabIndex={-1}
                      title={lang === 'zh' ? '立刻打断施法' : 'Interrupt Cast'}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        queueManualSkill(interruptSkill.id);
                      }}
                      className="pointer-events-auto p-1 rounded-xs bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0c0e14] font-extrabold cursor-pointer shrink-0"
                    >
                      <Zap className="w-3.5 h-3.5" />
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

          <CampRespiteOverlay />

          {toastMessage && (
            <div className="mmo-panel-subtle rounded px-4 py-1.5 text-xs font-medium text-[#f0d078]">
              {toastMessage}
            </div>
          )}
        </div>

        <div className="w-[228px] flex flex-col items-end justify-end self-end">
          {!hudCollapsed && <FellowRealmChatWidget />}
        </div>
      </div>

      {/* BOTTOM ROW: Bottom-Left 5-Man Raid Frames | Bottom-Center Gryphon Action Bar | Bottom-Right 8x2 Iconic WoW Micro-Menu */}
      {!hudCollapsed && (
        <div className="flex items-end justify-between gap-1.5">
          {/* Bottom-Left 5-Man Party Raid Frames */}
          <PartyUnitFrames />

          {/* Bottom-Center Lower Tactical Reaction Buttons + Classic Warcraft Gryphon Action Bar */}
          <div className="flex flex-col items-center">
            <EmergencyReactionDock />
            <ActionBar10Slot />
          </div>

          {/* Bottom-Right Authentic 8x2 Forged-Bronze WoW Iconic Micro-Menu */}
          <nav
            aria-label="Game Menus"
            className="mmo-panel rounded p-1 grid grid-cols-8 gap-0.5 pointer-events-auto shrink-0 w-[228px]"
          >
            <button
              type="button"
              data-testid="dock-bag-btn"
              tabIndex={-1}
              title={`${t(lang, 'menuGear')} [B] (${snapshot.inventory.length})`}
              aria-label={t(lang, 'menuGear')}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('BAG');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'BAG'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#141824] text-[#e6decb] border-[#c89b3c]/30 hover:border-[#f0d078] hover:bg-[#1f2536]'
              }`}
            >
              <Backpack className="w-4 h-4" />
              {snapshot.inventory.length > 0 && (
                <span className="absolute -top-1 -right-1 px-1 rounded-xs bg-[#0c0f17] border border-[#c89b3c]/60 text-[8px] font-mono-nums font-bold text-[#f0d078] leading-tight">
                  {snapshot.inventory.length}
                </span>
              )}
            </button>

            <button
              type="button"
              data-testid="dock-talents-btn"
              tabIndex={-1}
              title={`${t(lang, 'menuTalents')} [N]`}
              aria-label={t(lang, 'menuTalents')}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('TALENTS');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'TALENTS'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#141824] text-[#e6decb] border-[#c89b3c]/30 hover:border-[#f0d078] hover:bg-[#1f2536]'
              }`}
            >
              <Sparkles className="w-4 h-4 text-[#facc15]" />
              {totalUnspentTalents > 0 && activeModal !== 'TALENTS' && (
                <span className="absolute -top-1 -right-1 px-1 rounded-xs bg-[#16a34a] text-[8px] font-mono-nums font-extrabold text-white leading-tight">
                  +{totalUnspentTalents}
                </span>
              )}
            </button>

            <button
              type="button"
              data-testid="dock-forge-btn"
              tabIndex={-1}
              title={`${t(lang, 'menuForge')} [K]`}
              aria-label={t(lang, 'menuForge')}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('SKILL_FORGE');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'SKILL_FORGE'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#1b1628] text-[#c084fc] border-[#a855f7]/45 hover:border-[#d8b4fe] hover:bg-[#271e3a]'
              }`}
            >
              <Wand2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="dock-tavern-btn"
              tabIndex={-1}
              title={`${t(lang, 'menuTavern')} [P]`}
              aria-label={t(lang, 'menuTavern')}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('PARTY');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'PARTY'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#141824] text-[#f0d078] border-[#c89b3c]/30 hover:border-[#f0d078] hover:bg-[#1f2536]'
              }`}
            >
              <Users className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="dock-gambits-btn"
              tabIndex={-1}
              title={`${t(lang, 'menuGambits')} [M]`}
              aria-label={t(lang, 'menuGambits')}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('GAMBITS');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'GAMBITS'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#141824] text-[#e6decb] border-[#c89b3c]/30 hover:border-[#f0d078] hover:bg-[#1f2536]'
              }`}
            >
              <Swords className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="dock-quests-btn"
              tabIndex={-1}
              title={`${t(lang, 'menuQuests')} [J]`}
              aria-label={t(lang, 'menuQuests')}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('QUESTS');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'QUESTS' || activeModal === 'PARCHMENT_QUEST'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#141824] text-[#e6decb] border-[#c89b3c]/30 hover:border-[#f0d078] hover:bg-[#1f2536]'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              {activeQuestProg?.canClaim && (
                <span className="absolute -top-1 -right-1 px-1 rounded-xs bg-[#16a34a] text-[8px] font-extrabold text-white leading-tight">
                  !
                </span>
              )}
            </button>

            <button
              type="button"
              data-testid="dock-guild-btn"
              tabIndex={-1}
              title={`${t(lang, 'menuGuild')} [U]`}
              aria-label={t(lang, 'menuGuild')}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('GUILD');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'GUILD'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#141824] text-[#f0d078] border-[#c89b3c]/30 hover:border-[#f0d078] hover:bg-[#1f2536]'
              }`}
            >
              <Crown className="w-4 h-4" />
              {guildReadyMissions > 0 && activeModal !== 'GUILD' ? (
                <span className="absolute -top-1 -right-1 px-1 rounded-xs bg-[#16a34a] text-[8px] font-extrabold text-white leading-tight">
                  !
                </span>
              ) : (
                guildUnspentPerks > 0 &&
                activeModal !== 'GUILD' && (
                  <span className="absolute -top-1 -right-1 px-1 rounded-xs bg-[#b45309] text-[8px] font-mono-nums font-bold text-[#fef08a] leading-tight">
                    +{guildUnspentPerks}
                  </span>
                )
              )}
            </button>

            <button
              type="button"
              data-testid="dock-sanctuary-btn"
              tabIndex={-1}
              title={t(lang, 'menuSanctuary')}
              aria-label={t(lang, 'menuSanctuary')}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('SANCTUARY');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'SANCTUARY'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#141824] text-[#e6decb] border-[#c89b3c]/30 hover:border-[#f0d078] hover:bg-[#1f2536]'
              }`}
            >
              <Hammer className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="dock-map-btn"
              tabIndex={-1}
              title={`${t(lang, 'menuAtlas')} [O]`}
              aria-label={t(lang, 'menuAtlas')}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('MAP');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'MAP'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#141824] text-[#e6decb] border-[#c89b3c]/30 hover:border-[#f0d078] hover:bg-[#1f2536]'
              }`}
            >
              <Compass className="w-4 h-4 text-[#f0d078]" />
            </button>

            <button
              type="button"
              data-testid="dock-relics-btn"
              tabIndex={-1}
              title={lang === 'zh' ? '铭文符文 [R]' : 'Titan Relics [R]'}
              aria-label={lang === 'zh' ? '铭文符文' : 'Titan Relics'}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('TITAN_RELICS');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'TITAN_RELICS'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#211912] text-[#f59e0b] border-[#f59e0b]/45 hover:border-[#fde68a] hover:bg-[#2d2217]'
              }`}
            >
              <Gem className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="dock-warrig-btn"
              tabIndex={-1}
              title={lang === 'zh' ? '矮人蒸汽战车库' : 'Steam War-Rig Garage'}
              aria-label={lang === 'zh' ? '矮人蒸汽战车库' : 'War-Rig Garage'}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('WAR_RIG_GARAGE');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'WAR_RIG_GARAGE'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#23180f] text-[#fb923c] border-[#f59e0b]/45 hover:border-[#fde68a] hover:bg-[#332215]'
              }`}
            >
              <Cog className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="dock-stables-btn"
              tabIndex={-1}
              title={lang === 'zh' ? '皇家马厩与战宠' : 'Royal Stables & Pets'}
              aria-label={lang === 'zh' ? '皇家马厩与战宠' : 'Stables & Pets'}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('STABLES_PETS');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'STABLES_PETS'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#1a1828] text-[#c084fc] border-[#a855f7]/45 hover:border-[#e9d5ff] hover:bg-[#27223d]'
              }`}
            >
              <PawPrint className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="dock-endgame-btn"
              tabIndex={-1}
              title={lang === 'zh' ? '要塞攻城与拍卖行' : 'Siege War & Auction House'}
              aria-label={lang === 'zh' ? '要塞攻城与拍卖行' : 'Siege War & Auction House'}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('ENDGAME_AH');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'ENDGAME_AH'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#261215] text-[#f87171] border-[#ef4444]/45 hover:border-[#fca5a5] hover:bg-[#381a1f]'
              }`}
            >
              <Castle className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="dock-dawnlogs-btn"
              tabIndex={-1}
              title={lang === 'zh' ? '战斗数据深度分析' : 'DawnLogs Analytics'}
              aria-label={lang === 'zh' ? '战斗数据深度分析' : 'DawnLogs Analytics'}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('DAWN_LOGS');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'DAWN_LOGS'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#111b24] text-[#38bdf8] border-[#38bdf8]/40 hover:border-[#bae6fd] hover:bg-[#192836]'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="dock-log-btn"
              tabIndex={-1}
              title={t(lang, 'log')}
              aria-label={t(lang, 'log')}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('LOG');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'LOG'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#111520] text-[#b4ab97] border-[#c89b3c]/25 hover:border-[#f0d078] hover:bg-[#1f2536]'
              }`}
            >
              <ScrollText className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="dock-save-btn"
              tabIndex={-1}
              title={t(lang, 'save')}
              aria-label={t(lang, 'save')}
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveModal('SAVE');
              }}
              className={`mmo-slot-bevel relative h-8 rounded-xs flex items-center justify-center border cursor-pointer ${
                activeModal === 'SAVE'
                  ? 'bg-[#c89b3c] text-[#0c0e14] border-[#fde68a]'
                  : 'bg-[#111520] text-[#b4ab97] border-[#c89b3c]/25 hover:border-[#f0d078] hover:bg-[#1f2536]'
              }`}
            >
              <Save className="w-4 h-4" />
            </button>
          </nav>
        </div>
      )}
    </div>
  );
};
