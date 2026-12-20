import { create } from 'zustand';
import { spatialAudio } from '../art/SpatialAudioSynth';
import { sfx } from '../audio/sfx';
import { loadSavedLocale, saveLocale, t, type Locale } from '../i18n/locale';
import type { BardingSlotId, MountId, PetSpeciesId } from '../sim/systems/mountsAndPetsEngine';
import type { WarRigPartId, WarRigStationId } from '../sim/systems/siegeVehicleEngine';
import type { EngravingSlot, RuneId } from '../sim/titanRelicsEngine';
import type {
  AutoSalvageThreshold,
  ClassId,
  ControlMode,
  EquipSlot,
  ForgedSkillBlueprint,
  GambitRule,
  GuildPerkId,
  OfflineSummary,
  SerializedGameState,
  SimEvent,
  SimSnapshot,
} from '../sim/types';
import type { WorkerCommand, WorkerMessage } from '../worker/protocol';
import {
  clearSavedState,
  decodeSaveString,
  encodeSaveString,
  loadSavedState,
  persistSavedState,
} from './persistence';

export type GameScreen = 'title' | 'playing' | 'paused';
export type HudModal =
  | null
  | 'MAP'
  | 'QUESTS'
  | 'PARCHMENT_QUEST'
  | 'SKILL_FORGE'
  | 'TITAN_RELICS'
  | 'PARTY'
  | 'SANCTUARY'
  | 'GUILD'
  | 'BAG'
  | 'GAMBITS'
  | 'TALENTS'
  | 'LOG'
  | 'SAVE'
  | 'WAR_RIG_GARAGE'
  | 'STABLES_PETS'
  | 'DAWN_LOGS'
  | 'ENDGAME_AH';
export type MeterTab = 'DPS' | 'HPS' | 'THREAT';

const initialLocale: Locale = loadSavedLocale();

/**
 * Mutable high-frequency bridge shared with the 60fps Three.js loop.
 * Reading from this object inside requestAnimationFrame avoids React re-renders.
 */
export const renderBridge = {
  snapshot: null as SimSnapshot | null,
  lastSnapshotTimeMs: 0,
  pendingEvents: [] as SimEvent[],
  screen: 'title' as GameScreen,
  selectedHeroId: 'hero-mc',
  lang: initialLocale as Locale,
  moveRipple: null as { x: number; z: number; timeMs: number } | null,
};

let workerInstance: Worker | null = null;
let initialized = false;

function postWorker(cmd: WorkerCommand): void {
  if (workerInstance) {
    workerInstance.postMessage(cmd);
  }
}

export interface GameStoreState {
  screen: GameScreen;
  lang: Locale;
  snapshot: SimSnapshot | null;
  activeModal: HudModal;
  activeParchmentQuestId: string | null;
  selectedHeroId: string;
  offlineReport: OfflineSummary | null;
  muted: boolean;
  bulletTime: boolean;
  meterTab: MeterTab;
  hudCollapsed: boolean;
  lastSavedAt: number | null;
  exportedSaveString: string;
  importError: string | null;
  toastMessage: string | null;

  boot: () => Promise<void>;
  setLang: (lang: Locale) => void;
  toggleLang: () => void;
  startGame: () => void;
  createMainCharacter: (name: string, classId: ClassId) => void;
  swapCompanion: (slotIndex: number, companionId: string) => void;
  saveForgedSkill: (blueprint: ForgedSkillBlueprint) => void;
  setControlMode: (mode: ControlMode) => void;
  queueManualSkill: (skillId: string) => void;
  toggleAutoCastSlot: (skillId: string) => void;
  setHardTarget: (enemyId: string | null) => void;
  cycleTabTarget: () => void;
  setMoveInput: (dx: number, dz: number) => void;
  setMoveTarget: (x: number, z: number) => void;
  dropRallyBanner: (x?: number, z?: number) => void;
  triggerTacticalDash: (dx?: number, dz?: number) => void;
  triggerAegisWall: () => void;
  triggerHeroismOverdrive: () => void;
  triggerEliteAmbush: () => void;
  interactBattlefieldObject: (objectId: string) => void;
  openParchmentQuest: (questId?: string | null) => void;

  setScreen: (screen: GameScreen) => void;
  togglePause: () => void;
  setSpeed: (speed: 1 | 2 | 4) => void;
  setBulletTime: (enabled: boolean) => void;
  toggleBulletTime: () => void;
  setActiveModal: (modal: HudModal) => void;
  selectHero: (heroId: string) => void;
  setMeterTab: (tab: MeterTab) => void;
  toggleHudCollapsed: () => void;
  toggleMute: () => void;
  dismissOfflineReport: () => void;

  setZone: (zoneId: string) => void;
  enterDungeon: (dungeonId?: string, forceAllow?: boolean) => void;
  leaveDungeon: () => void;
  setAutoPushDungeon: (enabled: boolean) => void;

  updateGambits: (unitId: string, gambits: GambitRule[]) => void;
  applyGambitPreset: (presetId: string) => void;
  equipItem: (unitId: string, itemId: string) => void;
  equipBest: (unitId: string) => void;
  salvageItem: (itemId: string) => void;
  salvageAll: () => void;
  setAutoSalvage: (threshold: AutoSalvageThreshold) => void;
  allocateTalent: (unitId: string, talentId: string) => void;
  resetTalents: (unitId: string) => void;

  claimQuest: (questId: string, rewardChoiceIdx?: number) => void;
  upgradeItem: (unitId: string, slot: EquipSlot) => void;
  enchantWeapon: (unitId: string, enchantId: string) => void;
  activateFlask: (flaskId: string) => void;
  purchaseRelic: (relicId: string) => void;

  unlockEngraving: (engravingId: string) => void;
  equipEngraving: (unitId: string, engravingId: string) => void;
  unequipEngraving: (unitId: string, slot: EngravingSlot) => void;
  transmuteRunes: (runeId: RuneId) => void;
  craftRuneword: (baseId: string, runeSequence: RuneId[], targetUnitId?: string) => void;
  advanceLegendaryStep: (chainId: string, targetUnitId?: string) => void;
  toggleSulfuronVariant: (variant: 'PHYSICAL' | 'SPELL') => void;

  renameGuild: (name: string) => void;
  donateGuildGold: () => void;
  upgradeGuildPerk: (perkId: GuildPerkId) => void;
  recruitGuildMember: (memberId: string) => void;
  startGatheringMission: (memberId: string, missionId: string, autoRepeat: boolean) => void;
  claimGatheringMission: (assignmentId: string) => void;
  cancelGatheringMission: (assignmentId: string) => void;
  toggleMissionAutoRepeat: (assignmentId: string) => void;

  // Gate 1: Hardcore Pacing
  triggerCampRest: () => void;
  restAtTavern: (hours?: number) => void;
  repairAllEquipment: () => void;
  primeSoulstone: () => void;

  // Gate 2: Dwarven Steam Siege War-Rig Mode ([V])
  toggleWarRigMode: () => void;
  fireWarRigMainCannon: (targetPos?: { x: number; z: number }) => void;
  triggerWarRigSteamRam: () => void;
  ventWarRigBoiler: () => void;
  upgradeWarRigPart: (partId: WarRigPartId) => void;
  refuelWarRig: (useFuelCellFirst?: boolean) => void;
  repairWarRigHull: () => void;
  assignWarRigCrewSeat: (unitId: string, station: WarRigStationId) => void;

  // Gate 3: Royal Stables Mounts ([Z]) & Guardian Pets
  toggleMountMode: () => void;
  unlockMount: (mountId: MountId) => void;
  selectMount: (mountId: MountId) => void;
  upgradeMountBarding: (slot: BardingSlotId) => void;
  triggerCavalryCharge: () => void;
  unlockPet: (petId: PetSpeciesId) => void;
  selectPet: (petId: PetSpeciesId) => void;
  togglePetActive: () => void;
  feedPetTreat: () => void;
  triggerPetBeastSoul: () => void;

  // Gate 4: Siege Invasions, Mythic+, 10-Man Raid & Living Auction House
  startSiegeInvasion: (invasionId?: string) => void;
  startMythicKeystone: (dungeonId?: string, keystoneLevel?: number) => void;
  enterTenManRaid: (encounterIndex?: number) => void;
  buyAuctionListing: (listingId: string) => void;
  postPlayerAuction: (commodityId: string, buyoutGold: number) => void;
  cancelPlayerAuction: (listingId: string) => void;
  tickAuctionHouseMarket: () => void;

  // Simulated MMO Fellow Players & World Chat
  sendRealmChat: (text: string) => void;
  callFellowAssist: (fellowId?: string) => void;

  requestExportSave: () => void;
  importSaveString: (str: string) => boolean;
  resetProgress: () => Promise<void>;
  showToast: (msg: string) => void;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

function syncBodyState(screen: GameScreen): void {
  if (typeof document !== 'undefined') {
    document.body.dataset.state = screen;
  }
  renderBridge.screen = screen;
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  screen: 'title',
  lang: initialLocale,
  snapshot: null,
  activeModal: null,
  activeParchmentQuestId: null,
  selectedHeroId: 'hero-mc',
  offlineReport: null,
  muted: false,
  bulletTime: false,
  meterTab: 'DPS',
  hudCollapsed: false,
  lastSavedAt: null,
  exportedSaveString: '',
  importError: null,
  toastMessage: null,

  boot: async () => {
    if (initialized) return;
    initialized = true;

    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const autoStart = params?.get('autostart') === '1';
    const langParam = params?.get('lang');
    if (langParam === 'zh' || langParam === 'en') {
      renderBridge.lang = langParam;
      saveLocale(langParam);
      set({ lang: langParam });
    }
    const initialScreen: GameScreen = autoStart ? 'playing' : 'title';
    set({ screen: initialScreen });
    syncBodyState(initialScreen);

    const saved = await loadSavedState();

    workerInstance = new Worker(new URL('../worker/sim.worker.ts', import.meta.url), {
      type: 'module',
    });

    workerInstance.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const msg = event.data;
      if (msg.type === 'SNAPSHOT') {
        renderBridge.snapshot = msg.snapshot;
        renderBridge.lastSnapshotTimeMs = performance.now();
        spatialAudio.setEnvironment(msg.snapshot.mode === 'DUNGEON' ? 'DUNGEON_CAVE' : 'OPEN_SHIRE');
        if (msg.events.length > 0) {
          renderBridge.pendingEvents.push(...msg.events);
          if (renderBridge.pendingEvents.length > 240) {
            renderBridge.pendingEvents.splice(0, renderBridge.pendingEvents.length - 240);
          }
          if (get().screen === 'playing') {
            sfx.playEvents(msg.events);
            for (const ev of msg.events) {
              if (ev.type === 'BOSS_CAST_WARNING') {
                spatialAudio.playDbmAirhorn(ev.interruptible);
              } else if (ev.type === 'INTERRUPT') {
                spatialAudio.playInterruptSnap(0.15);
              } else if (ev.type === 'LOOT_DROPPED' && !ev.autoSalvaged) {
                if (ev.item.rarity === 'LEGENDARY' || ev.item.rarity === 'EPIC' || ev.item.rarity === 'RARE') {
                  spatialAudio.playLootBeamChime(ev.item.rarity, 0.25);
                }
              } else if (ev.type === 'RUNE_DROPPED') {
                spatialAudio.playLootBeamChime(ev.isHighRune ? 'LEGENDARY' : 'RARE', 0.2);
              } else if (ev.type === 'WARBAND_ULTIMATE') {
                spatialAudio.playLootBeamChime('LEGENDARY', 0);
                const isZh = get().lang === 'zh';
                const toastMsg = isZh
                  ? ev.kind === 'HEROISM'
                    ? '嗜血狂怒超载！全队急速 +45% · 伤害 +35%'
                    : '圣盾壁垒展开！全队减伤 45% + 圣光护盾'
                  : ev.label;
                get().showToast(toastMsg);
              } else if (ev.type === 'BATTLEFIELD_INTERACT') {
                spatialAudio.playLootBeamChime(ev.kind === 'TREASURE_CHEST' ? 'EPIC' : 'RARE', 0.1);
                const isZh = get().lang === 'zh';
                const toastMsg = isZh
                  ? ev.kind === 'TREASURE_CHEST'
                    ? '开启鎏金宝箱！获得大量金币、奥术之尘与极品装备'
                    : ev.kind === 'SHRINE_FRENZY'
                    ? '狂怒圣坛赐福！全队急速与伤害大幅提升'
                    : ev.kind === 'SHRINE_AEGIS'
                    ? '圣盾圣坛赐福！全队获得高额圣光护盾'
                    : '财富圣坛赐福！金币与战利品掉率翻倍'
                  : ev.rewardText;
                get().showToast(toastMsg);
              } else if (ev.type === 'ELITE_AMBUSH') {
                spatialAudio.playDbmAirhorn(true);
                const isZh = get().lang === 'zh';
                get().showToast(isZh ? '精英突袭！高阶精英携双倍战利品与宝箱降临！' : ev.label);
              } else if (ev.type === 'TACTICAL_DASH') {
                spatialAudio.playInterruptSnap(0);
              } else if (ev.type === 'HAZARD_DETONATE' && ev.dodgedByMc) {
                spatialAudio.playInterruptSnap(0.1);
              } else if (ev.type === 'WAR_RIG_BOARDED') {
                spatialAudio.playForgeAnvil();
                get().showToast(
                  get().lang === 'zh'
                    ? '全员登车！矮人蒸汽攻城战车已展开 [V]'
                    : 'Warband boarded the Dwarven Steam War-Rig [V]!',
                );
              } else if (ev.type === 'WAR_RIG_DISMOUNTED') {
                get().showToast(
                  get().lang === 'zh'
                    ? '已退出蒸汽战车，小队恢复步行阵型'
                    : 'Disembarked from Siege War-Rig',
                );
              } else if (ev.type === 'WAR_RIG_CANNON_IMPACT' || ev.type === 'WAR_RIG_RAM_KNOCKBACK') {
                spatialAudio.playInterruptSnap(0);
              } else if (ev.type === 'CAVALRY_CHARGE') {
                spatialAudio.playLootBeamChime('RARE', 0);
                get().showToast(
                  get().lang === 'zh'
                    ? `骑乘冲锋破阵！践踏命中 ${ev.hits} 名敌人`
                    : `Cavalry Charge trampled ${ev.hits} enemies!`,
                );
              } else if (ev.type === 'PET_EVOLVED') {
                spatialAudio.playLootBeamChime('LEGENDARY', 0);
                get().showToast(
                  get().lang === 'zh'
                    ? `守护战宠进化至第 ${ev.newStage} 阶：${ev.stageName}！`
                    : `Guardian Pet evolved to Stage ${ev.newStage}: ${ev.stageName}!`,
                );
              } else if (ev.type === 'PET_BEAST_SOUL') {
                spatialAudio.playLootBeamChime('EPIC', 0);
                get().showToast(
                  get().lang === 'zh'
                    ? `战宠释放兽魂终结技：${ev.skillName}！`
                    : `Guardian Pet unleashed ${ev.skillName}!`,
                );
              } else if (ev.type === 'SIEGE_GATE_BREACHED') {
                spatialAudio.playDbmAirhorn(false);
                get().showToast(
                  get().lang === 'zh'
                    ? `城门已攻破：${ev.gateName}！首领现身！`
                    : `Siege Gate Breached: ${ev.gateName}!`,
                );
              } else if (ev.type === 'SIEGE_INVASION_CLEARED') {
                spatialAudio.playLootBeamChime('LEGENDARY', 0);
                get().showToast(
                  get().lang === 'zh'
                    ? `攻城战役凯旋！获得 +${ev.goldReward}g 与 ${ev.conquestMarks} 征服徽章`
                    : `Siege Victory! +${ev.goldReward}g & ${ev.conquestMarks} Conquest Marks`,
                );
              } else if (ev.type === 'DBM_RAID_ALERT' && ev.severity === 'CRITICAL') {
                spatialAudio.playDbmAirhorn(ev.mechanic === 'INTERRUPT');
              } else if (ev.type === 'AUCTION_TRADE') {
                spatialAudio.playLootBeamChime('RARE', 0.15);
                get().showToast(
                  get().lang === 'zh'
                    ? ev.kind === 'BOUGHT'
                      ? `拍卖行成交：购入 ${ev.commodityName} (-${ev.goldAmount}g)`
                      : `拍卖行售出：${ev.commodityName} (+${ev.goldAmount}g)`
                    : ev.kind === 'BOUGHT'
                    ? `Auction bought: ${ev.commodityName} (-${ev.goldAmount}g)`
                    : `Auction sold: ${ev.commodityName} (+${ev.goldAmount}g)`,
                );
              }
            }
          }
        }
        const curSelected = get().selectedHeroId;
        const stillExists = msg.snapshot.party.some((h) => h.id === curSelected);
        if (!stillExists && msg.snapshot.party.length > 0) {
          const fallbackId = msg.snapshot.party[0].id;
          renderBridge.selectedHeroId = fallbackId;
          set({ snapshot: msg.snapshot, selectedHeroId: fallbackId });
        } else {
          set({ snapshot: msg.snapshot });
        }
      } else if (msg.type === 'SAVE_DATA') {
        persistSavedState(msg.state);
        const update: Partial<GameStoreState> = { lastSavedAt: msg.state.savedAt };
        if (msg.manual) {
          update.exportedSaveString = encodeSaveString(msg.state);
        }
        set(update);
      } else if (msg.type === 'OFFLINE_REPORT') {
        set({ offlineReport: msg.summary });
      }
    };

    postWorker({
      type: 'INIT',
      savedState: saved,
      nowMs: Date.now(),
      startPaused: initialScreen === 'title',
    });
  },

  setLang: (lang) => {
    renderBridge.lang = lang;
    saveLocale(lang);
    set({ lang });
  },

  toggleLang: () => {
    const next: Locale = get().lang === 'en' ? 'zh' : 'en';
    get().setLang(next);
  },

  startGame: () => {
    sfx.unlock();
    set({ screen: 'playing' });
    syncBodyState('playing');
    postWorker({ type: 'SET_PAUSED', paused: false });
  },

  createMainCharacter: (name, classId) => {
    sfx.unlock();
    postWorker({ type: 'CREATE_MAIN_CHARACTER', name, classId });
    renderBridge.selectedHeroId = 'hero-mc';
    set({ selectedHeroId: 'hero-mc', screen: 'playing' });
    syncBodyState('playing');
    postWorker({ type: 'SET_PAUSED', paused: false });
  },

  swapCompanion: (slotIndex, companionId) => {
    postWorker({ type: 'SWAP_COMPANION', slotIndex, companionId });
    get().showToast(t(get().lang, 'toastCompanionSwapped'));
  },

  saveForgedSkill: (blueprint) => {
    postWorker({ type: 'SAVE_FORGED_SKILL', blueprint });
    get().showToast(t(get().lang, 'toastSkillForged'));
  },

  setControlMode: (mode) => {
    postWorker({ type: 'SET_CONTROL_MODE', mode });
  },

  queueManualSkill: (skillId) => {
    sfx.unlock();
    postWorker({ type: 'QUEUE_MANUAL_SKILL', skillId });
  },

  toggleAutoCastSlot: (skillId) => {
    postWorker({ type: 'TOGGLE_AUTOCAST_SLOT', skillId });
  },

  setHardTarget: (enemyId) => {
    postWorker({ type: 'SET_HARD_TARGET', enemyId });
  },

  cycleTabTarget: () => {
    postWorker({ type: 'CYCLE_TAB_TARGET' });
  },

  setMoveInput: (dx, dz) => {
    postWorker({ type: 'SET_MOVE_INPUT', dx, dz });
  },

  setMoveTarget: (x, z) => {
    renderBridge.moveRipple = { x, z, timeMs: performance.now() };
    postWorker({ type: 'SET_MOVE_TARGET', x, z });
  },

  dropRallyBanner: (x, z) => {
    sfx.unlock();
    postWorker({ type: 'DROP_RALLY_BANNER', x, z });
    get().showToast(t(get().lang, 'toastRallyBanner'));
  },

  triggerTacticalDash: (dx, dz) => {
    sfx.unlock();
    postWorker({ type: 'TACTICAL_DASH', dx, dz });
  },

  triggerAegisWall: () => {
    sfx.unlock();
    postWorker({ type: 'TRIGGER_AEGIS_WALL' });
  },

  triggerHeroismOverdrive: () => {
    sfx.unlock();
    postWorker({ type: 'TRIGGER_HEROISM_OVERDRIVE' });
  },

  triggerEliteAmbush: () => {
    sfx.unlock();
    postWorker({ type: 'TRIGGER_ELITE_AMBUSH' });
  },

  interactBattlefieldObject: (objectId) => {
    sfx.unlock();
    postWorker({ type: 'INTERACT_BATTLEFIELD_OBJECT', objectId });
  },

  openParchmentQuest: (questId = null) => {
    set({ activeModal: 'PARCHMENT_QUEST', activeParchmentQuestId: questId ?? null, importError: null });
  },

  setScreen: (screen) => {
    set({ screen, activeModal: screen === 'playing' ? get().activeModal : null });
    syncBodyState(screen);
    if (screen === 'paused') {
      postWorker({ type: 'SET_PAUSED', paused: true });
    } else if (screen === 'playing') {
      postWorker({ type: 'SET_PAUSED', paused: false });
    }
  },

  togglePause: () => {
    const cur = get().screen;
    if (cur === 'playing') {
      set({ screen: 'paused', activeModal: null });
      syncBodyState('paused');
      postWorker({ type: 'SET_PAUSED', paused: true });
    } else if (cur === 'paused') {
      set({ screen: 'playing' });
      syncBodyState('playing');
      postWorker({ type: 'SET_PAUSED', paused: false });
    }
  },

  setSpeed: (speed) => {
    postWorker({ type: 'SET_SPEED', speed });
  },

  setBulletTime: (enabled) => {
    set({ bulletTime: enabled });
    spatialAudio.setBulletTimeScale(enabled ? 0.15 : 1.0);
    postWorker({ type: 'SET_BULLET_TIME', enabled });
  },

  toggleBulletTime: () => {
    const next = !get().bulletTime;
    get().setBulletTime(next);
  },

  setActiveModal: (modal) => {
    set((s) => ({ activeModal: s.activeModal === modal ? null : modal, importError: null }));
    if (modal === 'SAVE') {
      postWorker({ type: 'REQUEST_SAVE', manual: true });
    }
  },

  selectHero: (heroId) => {
    renderBridge.selectedHeroId = heroId;
    set({ selectedHeroId: heroId });
  },

  setMeterTab: (tab) => set({ meterTab: tab }),

  toggleHudCollapsed: () => set((s) => ({ hudCollapsed: !s.hudCollapsed })),

  toggleMute: () => {
    const next = !get().muted;
    sfx.setMuted(next);
    spatialAudio.setMuted(next);
    if (!next) sfx.unlock();
    set({ muted: next });
  },

  dismissOfflineReport: () => set({ offlineReport: null }),

  setZone: (zoneId) => {
    postWorker({ type: 'SET_ZONE', zoneId });
  },

  enterDungeon: (dungeonId, forceAllow) => {
    postWorker({ type: 'ENTER_DUNGEON', dungeonId, forceAllow });
  },

  leaveDungeon: () => {
    postWorker({ type: 'LEAVE_DUNGEON' });
  },

  setAutoPushDungeon: (enabled) => {
    postWorker({ type: 'SET_AUTO_PUSH_DUNGEON', enabled });
  },

  updateGambits: (unitId, gambits) => {
    postWorker({ type: 'UPDATE_GAMBITS', unitId, gambits });
  },

  applyGambitPreset: (presetId) => {
    postWorker({ type: 'APPLY_GAMBIT_PRESET', presetId });
    get().showToast(t(get().lang, 'toastPreset'));
  },

  equipItem: (unitId, itemId) => {
    postWorker({ type: 'EQUIP_ITEM', unitId, itemId });
  },

  equipBest: (unitId) => {
    postWorker({ type: 'EQUIP_BEST', unitId });
    get().showToast(t(get().lang, 'toastEquipBest'));
  },

  salvageItem: (itemId) => {
    postWorker({ type: 'SALVAGE_ITEM', itemId });
  },

  salvageAll: () => {
    postWorker({ type: 'SALVAGE_ALL' });
    get().showToast(t(get().lang, 'toastSalvaged'));
  },

  setAutoSalvage: (threshold) => {
    postWorker({ type: 'SET_AUTO_SALVAGE', threshold });
  },

  allocateTalent: (unitId, talentId) => {
    postWorker({ type: 'ALLOCATE_TALENT', unitId, talentId });
  },

  resetTalents: (unitId) => {
    postWorker({ type: 'RESET_TALENTS', unitId });
  },

  claimQuest: (questId, rewardChoiceIdx = 0) => {
    postWorker({ type: 'CLAIM_QUEST', questId, rewardChoiceIdx });
    get().showToast(t(get().lang, 'toastQuestClaimed'));
  },

  upgradeItem: (unitId, slot) => {
    postWorker({ type: 'UPGRADE_ITEM', unitId, slot });
    get().showToast(t(get().lang, 'toastUpgraded'));
  },

  enchantWeapon: (unitId, enchantId) => {
    postWorker({ type: 'ENCHANT_WEAPON', unitId, enchantId });
    get().showToast(t(get().lang, 'toastEnchanted'));
  },

  activateFlask: (flaskId) => {
    postWorker({ type: 'ACTIVATE_FLASK', flaskId });
    get().showToast(t(get().lang, 'toastFlaskActive'));
  },

  purchaseRelic: (relicId) => {
    postWorker({ type: 'PURCHASE_RELIC', relicId });
    get().showToast(t(get().lang, 'toastRelicPurchased'));
  },

  unlockEngraving: (engravingId) => {
    postWorker({ type: 'UNLOCK_ENGRAVING', engravingId });
    spatialAudio.playForgeAnvil();
    get().showToast(get().lang === 'zh' ? '已解锁新跨界符文铭文！' : 'Cross-Role Engraving unlocked!');
  },

  equipEngraving: (unitId, engravingId) => {
    postWorker({ type: 'EQUIP_ENGRAVING', unitId, engravingId });
    spatialAudio.playForgeAnvil();
    get().showToast(get().lang === 'zh' ? '已刻录铭文并刷新职业职责！' : 'Engraving inscribed & role updated!');
  },

  unequipEngraving: (unitId, slot) => {
    postWorker({ type: 'UNEQUIP_ENGRAVING', unitId, slot });
  },

  transmuteRunes: (runeId) => {
    postWorker({ type: 'TRANSMUTE_RUNES', runeId });
    spatialAudio.playForgeAnvil();
    get().showToast(get().lang === 'zh' ? '赫拉迪克合成成功！高阶符文 +1' : 'Runes transmuted to next tier!');
  },

  craftRuneword: (baseId, runeSequence, targetUnitId) => {
    postWorker({ type: 'CRAFT_RUNEWORD', baseId, runeSequence, targetUnitId });
    spatialAudio.playLootBeamChime('EPIC', 0);
    get().showToast(get().lang === 'zh' ? '符文之语神兵铸造完成！' : 'Runeword Forged & Activated!');
  },

  advanceLegendaryStep: (chainId, targetUnitId) => {
    postWorker({ type: 'ADVANCE_LEGENDARY_STEP', chainId, targetUnitId });
    spatialAudio.playLootBeamChime('LEGENDARY', 0);
    get().showToast(get().lang === 'zh' ? '传说武器任务线已推进！' : 'Legendary Quest Chain advanced!');
  },

  toggleSulfuronVariant: (variant) => {
    postWorker({ type: 'TOGGLE_SULFURON_VARIANT', variant });
  },

  renameGuild: (name) => {
    postWorker({ type: 'RENAME_GUILD', name });
    get().showToast(t(get().lang, 'toastGuildRenamed'));
  },

  donateGuildGold: () => {
    postWorker({ type: 'DONATE_GUILD_GOLD' });
    get().showToast(t(get().lang, 'toastGuildDonated'));
  },

  upgradeGuildPerk: (perkId) => {
    postWorker({ type: 'UPGRADE_GUILD_PERK', perkId });
    get().showToast(t(get().lang, 'toastGuildPerkUpgraded'));
  },

  recruitGuildMember: (memberId) => {
    postWorker({ type: 'RECRUIT_GUILD_MEMBER', memberId });
    get().showToast(t(get().lang, 'toastGuildMemberRecruited'));
  },

  startGatheringMission: (memberId, missionId, autoRepeat) => {
    postWorker({ type: 'START_GUILD_MISSION', memberId, missionId, autoRepeat });
    get().showToast(t(get().lang, 'toastGuildMissionDispatched'));
  },

  claimGatheringMission: (assignmentId) => {
    postWorker({ type: 'CLAIM_GUILD_MISSION', assignmentId });
    get().showToast(t(get().lang, 'toastGuildMissionClaimed'));
  },

  cancelGatheringMission: (assignmentId) => {
    postWorker({ type: 'CANCEL_GUILD_MISSION', assignmentId });
  },

  toggleMissionAutoRepeat: (assignmentId) => {
    postWorker({ type: 'TOGGLE_GUILD_MISSION_REPEAT', assignmentId });
  },

  // Gate 1: Hardcore Pacing
  triggerCampRest: () => {
    sfx.unlock();
    postWorker({ type: 'TRIGGER_CAMP_REST' });
    get().showToast(
      get().lang === 'zh'
        ? '小队围坐篝火吃面包喝泉水回复生命与法力…'
        : 'Party sitting by camp brazier to eat bread & drink water...',
    );
  },

  restAtTavern: (hours = 2) => {
    sfx.unlock();
    postWorker({ type: 'REST_AT_TAVERN', hours });
    get().showToast(
      get().lang === 'zh'
        ? '已在金溪狮王旅店休整，双倍经验池已充能！'
        : 'Rested at Goldbrook Tavern — Rested XP pool charged!',
    );
  },

  repairAllEquipment: () => {
    sfx.unlock();
    postWorker({ type: 'REPAIR_ALL_EQUIPMENT' });
    spatialAudio.playForgeAnvil();
    get().showToast(
      get().lang === 'zh' ? '全队装备耐久已修复至 100/100！' : 'All party equipment repaired to 100/100!',
    );
  },

  primeSoulstone: () => {
    sfx.unlock();
    postWorker({ type: 'PRIME_SOULSTONE' });
    get().showToast(
      get().lang === 'zh' ? '圣光灵魂石已就绪（免疫下一次团灭复活虚弱）' : 'Soulstone primed (prevents Resurrection Sickness)',
    );
  },

  // Gate 2: Dwarven Steam Siege War-Rig Mode ([V])
  toggleWarRigMode: () => {
    sfx.unlock();
    postWorker({ type: 'TOGGLE_WAR_RIG' });
  },

  fireWarRigMainCannon: (targetPos) => {
    sfx.unlock();
    postWorker({ type: 'FIRE_WAR_RIG_CANNON', targetPos });
  },

  triggerWarRigSteamRam: () => {
    sfx.unlock();
    postWorker({ type: 'TRIGGER_WAR_RIG_RAM' });
  },

  ventWarRigBoiler: () => {
    sfx.unlock();
    postWorker({ type: 'VENT_WAR_RIG_BOILER' });
  },

  upgradeWarRigPart: (partId) => {
    sfx.unlock();
    postWorker({ type: 'UPGRADE_WAR_RIG_PART', partId });
    spatialAudio.playForgeAnvil();
  },

  refuelWarRig: (useFuelCellFirst = true) => {
    sfx.unlock();
    postWorker({ type: 'REFUEL_WAR_RIG', useFuelCellFirst });
    get().showToast(get().lang === 'zh' ? '已为蒸汽战车加注蓝铁燃料！' : 'War-Rig refueled with Blue-Iron Pyrite!');
  },

  repairWarRigHull: () => {
    sfx.unlock();
    postWorker({ type: 'REPAIR_WAR_RIG_HULL' });
    spatialAudio.playForgeAnvil();
    get().showToast(get().lang === 'zh' ? '战车车体装甲已焊接修复！' : 'War-Rig hull plating welded!');
  },

  assignWarRigCrewSeat: (unitId, station) => {
    postWorker({ type: 'ASSIGN_WAR_RIG_CREW', unitId, station });
  },

  // Gate 3: Royal Stables Mounts ([Z]) & Guardian Pets
  toggleMountMode: () => {
    sfx.unlock();
    postWorker({ type: 'TOGGLE_MOUNT' });
  },

  unlockMount: (mountId) => {
    sfx.unlock();
    postWorker({ type: 'UNLOCK_MOUNT', mountId });
    spatialAudio.playLootBeamChime('EPIC', 0);
  },

  selectMount: (mountId) => {
    postWorker({ type: 'SELECT_MOUNT', mountId });
  },

  upgradeMountBarding: (slot) => {
    sfx.unlock();
    postWorker({ type: 'UPGRADE_MOUNT_BARDING', slot });
    spatialAudio.playForgeAnvil();
  },

  triggerCavalryCharge: () => {
    sfx.unlock();
    postWorker({ type: 'TRIGGER_CAVALRY_CHARGE' });
  },

  unlockPet: (petId) => {
    sfx.unlock();
    postWorker({ type: 'UNLOCK_PET', petId });
    spatialAudio.playLootBeamChime('EPIC', 0);
  },

  selectPet: (petId) => {
    postWorker({ type: 'SELECT_PET', petId });
  },

  togglePetActive: () => {
    postWorker({ type: 'TOGGLE_PET_ACTIVE' });
  },

  feedPetTreat: () => {
    sfx.unlock();
    postWorker({ type: 'FEED_PET_TREAT' });
  },

  triggerPetBeastSoul: () => {
    sfx.unlock();
    postWorker({ type: 'TRIGGER_PET_BEAST_SOUL' });
  },

  // Gate 4: Siege Invasions, Mythic+, 10-Man Raid & Auction House
  startSiegeInvasion: (invasionId) => {
    sfx.unlock();
    postWorker({ type: 'START_SIEGE_INVASION', invasionId });
    set({ activeModal: null });
    get().showToast(get().lang === 'zh' ? '攻城突围战役已开启！召唤 [V] 蒸汽战车轰击城门！' : 'Siege Invasion started! Deploy [V] War-Rig to breach the gate!');
  },

  startMythicKeystone: (dungeonId, keystoneLevel) => {
    sfx.unlock();
    postWorker({ type: 'START_MYTHIC_KEYSTONE', dungeonId, keystoneLevel });
    set({ activeModal: null });
    get().showToast(
      get().lang === 'zh'
        ? `史诗钥石 +${keystoneLevel ?? 2} 已激活！`
        : `Mythic+ Keystone +${keystoneLevel ?? 2} activated!`,
    );
  },

  enterTenManRaid: (encounterIndex = 0) => {
    sfx.unlock();
    postWorker({ type: 'ENTER_TEN_MAN_RAID', encounterIndex });
    set({ activeModal: null });
    get().showToast(
      get().lang === 'zh'
        ? '已进入 10 人小型团本【熔火圣殿】！副团小队就位！'
        : 'Entered 10-Man Mini-Raid: Molten Sanctum! Auxiliary Wing engaged!',
    );
  },

  buyAuctionListing: (listingId) => {
    sfx.unlock();
    postWorker({ type: 'BUY_AUCTION_LISTING', listingId });
  },

  postPlayerAuction: (commodityId, buyoutGold) => {
    sfx.unlock();
    postWorker({ type: 'POST_PLAYER_AUCTION', commodityId, buyoutGold });
    get().showToast(get().lang === 'zh' ? '商品已上架拍卖行！' : 'Auction listing posted!');
  },

  cancelPlayerAuction: (listingId) => {
    postWorker({ type: 'CANCEL_PLAYER_AUCTION', listingId });
  },

  tickAuctionHouseMarket: () => {
    postWorker({ type: 'TICK_AUCTION_MARKET' });
  },

  sendRealmChat: (text) => {
    const clean = text.trim();
    if (!clean) return;
    sfx.unlock();
    postWorker({ type: 'SEND_REALM_CHAT', text: clean });
  },

  callFellowAssist: (fellowId) => {
    sfx.unlock();
    postWorker({ type: 'CALL_FELLOW_ASSIST', fellowId });
    get().showToast(
      get().lang === 'zh'
        ? '已向附近同服玩家发送支援信号！路人正在赶来协助！'
        : 'Signal sent to nearby fellow players — reinforcements inbound!',
    );
  },

  requestExportSave: () => {
    postWorker({ type: 'REQUEST_SAVE', manual: true });
  },

  importSaveString: (str) => {
    const decoded: SerializedGameState | null = decodeSaveString(str);
    if (!decoded) {
      set({ importError: t(get().lang, 'toastSaveInvalid') });
      return false;
    }
    set({ importError: null });
    postWorker({ type: 'IMPORT_SAVE', state: decoded, nowMs: Date.now() });
    get().showToast(t(get().lang, 'toastSaveImported'));
    return true;
  },

  resetProgress: async () => {
    await clearSavedState();
    postWorker({ type: 'RESET_SAVE' });
    set({ offlineReport: null, activeModal: null });
    get().showToast(t(get().lang, 'toastReset'));
  },

  showToast: (msg) => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toastMessage: msg });
    toastTimer = setTimeout(() => {
      set({ toastMessage: null });
    }, 2600);
  },
}));
