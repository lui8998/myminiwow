import { CombatEngine, TICK_MS } from '../sim/combatEngine';
import { runOfflineCatchup } from '../sim/offlineCatchup';
import type { SimEvent } from '../sim/types';
import type { WorkerCommand, WorkerMessage } from './protocol';

let engine = new CombatEngine(20260519);
let loopTimer: ReturnType<typeof setInterval> | null = null;
let lastTickTimestamp = performance.now();
let accumulatorMs = 0;
let ticksSinceSave = 0;
let bulletTime = false;

function postMsg(msg: WorkerMessage): void {
  self.postMessage(msg);
}

function emitSnapshot(events: SimEvent[] = []): void {
  postMsg({
    type: 'SNAPSHOT',
    snapshot: engine.getSnapshot(),
    events,
  });
}

function startLoop(): void {
  if (loopTimer !== null) return;
  lastTickTimestamp = performance.now();
  accumulatorMs = 0;

  loopTimer = setInterval(() => {
    const now = performance.now();
    const rawDelta = now - lastTickTimestamp;
    lastTickTimestamp = now;

    if (engine.paused) {
      return;
    }

    // Detect background tab hibernation > 10 seconds -> run catch-up engine cleanly
    if (rawDelta > 10_000) {
      const summary = runOfflineCatchup(engine, rawDelta);
      if (summary.kills > 0 || summary.elapsedMs >= 10_000) {
        postMsg({ type: 'OFFLINE_REPORT', summary });
      }
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      return;
    }

    const effectiveScale = bulletTime ? 0.15 : engine.speedMultiplier;
    accumulatorMs += Math.min(rawDelta, 1000) * effectiveScale;
    const batchEvents: SimEvent[] = [];
    let steps = 0;
    const maxStepsPerFrame = 8;

    while (accumulatorMs >= TICK_MS && steps < maxStepsPerFrame) {
      accumulatorMs -= TICK_MS;
      const evs = engine.tick();
      if (evs.length > 0) batchEvents.push(...evs);
      steps++;
      ticksSinceSave++;
    }

    if (steps > 0) {
      emitSnapshot(batchEvents);
    }

    // Auto-save every 5 seconds of game ticks (~50 ticks at 1x)
    if (ticksSinceSave >= 50) {
      ticksSinceSave = 0;
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
    }
  }, TICK_MS);
}

self.onmessage = (event: MessageEvent<WorkerCommand>) => {
  const cmd = event.data;

  switch (cmd.type) {
    case 'INIT': {
      if (cmd.savedState) {
        engine = CombatEngine.deserialize(cmd.savedState);
        const elapsedMs = Math.max(0, cmd.nowMs - (cmd.savedState.savedAt || cmd.nowMs));
        if (elapsedMs >= 15_000) {
          const summary = runOfflineCatchup(engine, elapsedMs);
          postMsg({ type: 'OFFLINE_REPORT', summary });
        }
      } else {
        engine = new CombatEngine(20260519);
      }
      engine.paused = Boolean(cmd.startPaused);
      emitSnapshot([]);
      startLoop();
      break;
    }

    case 'SET_PAUSED':
      engine.paused = cmd.paused;
      lastTickTimestamp = performance.now();
      emitSnapshot([]);
      break;

    case 'SET_SPEED':
      engine.speedMultiplier = cmd.speed;
      emitSnapshot([]);
      break;

    case 'SET_BULLET_TIME':
      bulletTime = cmd.enabled;
      lastTickTimestamp = performance.now();
      break;

    case 'SET_ZONE':
      engine.setZone(cmd.zoneId);
      emitSnapshot([]);
      break;

    case 'ENTER_DUNGEON':
      engine.enterDungeon(cmd.dungeonId ?? 'irondeep_mines', cmd.forceAllow ?? false);
      emitSnapshot([]);
      break;

    case 'LEAVE_DUNGEON':
      engine.leaveDungeonToField();
      emitSnapshot([]);
      break;

    case 'SET_AUTO_PUSH_DUNGEON':
      engine.autoPushDungeon = cmd.enabled;
      emitSnapshot([]);
      break;

    case 'CREATE_MAIN_CHARACTER':
      engine.createMainCharacter(cmd.name, cmd.classId);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'SWAP_COMPANION':
      engine.swapCompanion(cmd.slotIndex, cmd.companionId);
      emitSnapshot([]);
      break;

    case 'SAVE_FORGED_SKILL':
      engine.saveForgedSkill(cmd.blueprint);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'SET_CONTROL_MODE':
      engine.setControlMode(cmd.mode);
      emitSnapshot([]);
      break;

    case 'QUEUE_MANUAL_SKILL':
      engine.queueManualSkill(cmd.skillId);
      emitSnapshot([]);
      break;

    case 'TOGGLE_AUTOCAST_SLOT':
      engine.toggleAutoCastSlot(cmd.skillId);
      emitSnapshot([]);
      break;

    case 'SET_HARD_TARGET':
      engine.setHardTarget(cmd.enemyId);
      emitSnapshot([]);
      break;

    case 'CYCLE_TAB_TARGET':
      engine.cycleTarget();
      emitSnapshot([]);
      break;

    case 'SET_MOVE_INPUT':
      engine.setMoveInput(cmd.dx, cmd.dz);
      break;

    case 'SET_MOVE_TARGET':
      engine.setMoveTarget(cmd.x, cmd.z);
      emitSnapshot([]);
      break;

    case 'DROP_RALLY_BANNER': {
      const evs: SimEvent[] = [];
      engine.dropRallyBanner(cmd.x, cmd.z, evs);
      emitSnapshot(evs);
      break;
    }

    case 'TACTICAL_DASH': {
      const evs: SimEvent[] = [];
      engine.triggerTacticalDash(cmd.dx, cmd.dz, evs);
      emitSnapshot(evs);
      break;
    }

    case 'TRIGGER_AEGIS_WALL': {
      const evs: SimEvent[] = [];
      engine.triggerAegisWall(evs);
      emitSnapshot(evs);
      break;
    }

    case 'TRIGGER_HEROISM_OVERDRIVE': {
      const evs: SimEvent[] = [];
      engine.triggerHeroismOverdrive(evs);
      emitSnapshot(evs);
      break;
    }

    case 'TRIGGER_ELITE_AMBUSH': {
      const evs: SimEvent[] = [];
      engine.triggerEliteAmbush(evs);
      emitSnapshot(evs);
      break;
    }

    case 'INTERACT_BATTLEFIELD_OBJECT': {
      const evs: SimEvent[] = [];
      engine.interactBattlefieldObject(cmd.objectId, evs);
      emitSnapshot(evs);
      break;
    }

    case 'WARHORN_REGROUP': {
      const evs: SimEvent[] = [];
      engine.triggerWarhornRegroup(evs);
      emitSnapshot(evs);
      break;
    }

    case 'UPDATE_GAMBITS':
      engine.updateGambits(cmd.unitId, cmd.gambits);
      emitSnapshot([]);
      break;

    case 'APPLY_GAMBIT_PRESET':
      engine.applyGambitPreset(cmd.presetId);
      emitSnapshot([]);
      break;

    case 'EQUIP_ITEM':
      engine.equipItem(cmd.unitId, cmd.itemId);
      emitSnapshot([]);
      break;

    case 'EQUIP_BEST':
      engine.equipBestForHero(cmd.unitId);
      emitSnapshot([]);
      break;

    case 'EQUIP_BEST_ALL':
      engine.equipBestForAllParty();
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'CRAFT_PROFESSION_GEAR':
      engine.craftProfessionGear(cmd.profession, cmd.heroId);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'GATHER_ZONE_ECOLOGY': {
      const evs: SimEvent[] = [];
      engine.gatherZoneEcologyNode(cmd.zoneId, cmd.nodeKind, evs);
      emitSnapshot(evs);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;
    }

    case 'SALVAGE_ITEM':
      engine.salvageItem(cmd.itemId);
      emitSnapshot([]);
      break;

    case 'SALVAGE_ALL':
      engine.salvageAllMatchingThreshold();
      emitSnapshot([]);
      break;

    case 'SET_AUTO_SALVAGE':
      engine.autoSalvageThreshold = cmd.threshold;
      emitSnapshot([]);
      break;

    case 'ALLOCATE_TALENT':
      engine.allocateTalent(cmd.unitId, cmd.talentId);
      emitSnapshot([]);
      break;

    case 'RESET_TALENTS':
      engine.resetTalents(cmd.unitId);
      emitSnapshot([]);
      break;

    case 'CLAIM_QUEST': {
      const evs: SimEvent[] = [];
      engine.claimQuest(cmd.questId, evs, cmd.rewardChoiceIdx ?? 0);
      emitSnapshot(evs);
      break;
    }

    case 'UPGRADE_ITEM':
      engine.upgradeEquippedItem(cmd.unitId, cmd.slot);
      emitSnapshot([]);
      break;

    case 'ENCHANT_WEAPON':
      engine.enchantHeroWeapon(cmd.unitId, cmd.enchantId);
      emitSnapshot([]);
      break;

    case 'ACTIVATE_FLASK':
      engine.activateFlask(cmd.flaskId);
      emitSnapshot([]);
      break;

    case 'PURCHASE_RELIC':
      engine.purchaseFactionRelic(cmd.relicId);
      emitSnapshot([]);
      break;

    case 'UNLOCK_ENGRAVING':
      engine.unlockEngraving(cmd.engravingId);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'EQUIP_ENGRAVING':
      engine.equipEngraving(cmd.unitId, cmd.engravingId);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'UNEQUIP_ENGRAVING':
      engine.unequipEngraving(cmd.unitId, cmd.slot);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'TRANSMUTE_RUNES':
      engine.transmuteRunes(cmd.runeId);
      emitSnapshot([]);
      break;

    case 'CRAFT_RUNEWORD':
      engine.craftRuneword(cmd.baseId, cmd.runeSequence, cmd.targetUnitId);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'ADVANCE_LEGENDARY_STEP': {
      const evs: SimEvent[] = [];
      engine.advanceLegendaryStep(cmd.chainId, cmd.targetUnitId, evs);
      emitSnapshot(evs);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;
    }

    case 'TOGGLE_SULFURON_VARIANT':
      engine.toggleSulfuronVariant(cmd.variant);
      emitSnapshot([]);
      break;

    case 'RENAME_GUILD':
      engine.renameGuild(cmd.name);
      emitSnapshot([]);
      break;

    case 'DONATE_GUILD_GOLD': {
      const evs: SimEvent[] = [];
      engine.donateGuildGold(evs);
      emitSnapshot(evs);
      break;
    }

    case 'UPGRADE_GUILD_PERK':
      engine.upgradeGuildPerk(cmd.perkId);
      emitSnapshot([]);
      break;

    case 'RECRUIT_GUILD_MEMBER':
      engine.recruitGuildMember(cmd.memberId);
      emitSnapshot([]);
      break;

    case 'START_GUILD_MISSION':
      engine.startGatheringMission(cmd.memberId, cmd.missionId, cmd.autoRepeat);
      emitSnapshot([]);
      break;

    case 'CLAIM_GUILD_MISSION': {
      const evs: SimEvent[] = [];
      engine.claimGatheringMission(cmd.assignmentId, evs);
      emitSnapshot(evs);
      break;
    }

    case 'CANCEL_GUILD_MISSION':
      engine.cancelGatheringMission(cmd.assignmentId);
      emitSnapshot([]);
      break;

    case 'TOGGLE_GUILD_MISSION_REPEAT':
      engine.toggleMissionAutoRepeat(cmd.assignmentId);
      emitSnapshot([]);
      break;

    // Gate 1: Hardcore Pacing
    case 'TRIGGER_CAMP_REST': {
      const evs: SimEvent[] = [];
      engine.triggerCampRest(evs);
      emitSnapshot(evs);
      break;
    }

    case 'REST_AT_TAVERN':
      engine.restAtGoldbrookTavern(cmd.hours ?? 1);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'REPAIR_ALL_EQUIPMENT': {
      const evs: SimEvent[] = [];
      engine.repairAllEquipment(evs);
      emitSnapshot(evs);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;
    }

    case 'PRIME_SOULSTONE':
      engine.primeSoulstone();
      emitSnapshot([]);
      break;

    // Gate 2: Dwarven Steam Siege War-Rig
    case 'TOGGLE_WAR_RIG': {
      const evs: SimEvent[] = [];
      engine.toggleWarRigMode(evs);
      emitSnapshot(evs);
      break;
    }

    case 'FIRE_WAR_RIG_CANNON': {
      const evs: SimEvent[] = [];
      engine.fireWarRigMainCannon(cmd.targetPos, evs);
      emitSnapshot(evs);
      break;
    }

    case 'TRIGGER_WAR_RIG_RAM': {
      const evs: SimEvent[] = [];
      engine.triggerWarRigSteamRam(evs);
      emitSnapshot(evs);
      break;
    }

    case 'VENT_WAR_RIG_BOILER': {
      const evs: SimEvent[] = [];
      engine.ventWarRigBoiler(evs);
      emitSnapshot(evs);
      break;
    }

    case 'UPGRADE_WAR_RIG_PART': {
      const evs: SimEvent[] = [];
      engine.upgradeWarRigPart(cmd.partId, evs);
      emitSnapshot(evs);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;
    }

    case 'REFUEL_WAR_RIG':
      engine.refuelWarRig(cmd.useFuelCellFirst ?? true);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'REPAIR_WAR_RIG_HULL':
      engine.repairWarRigHull();
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'ASSIGN_WAR_RIG_CREW':
      engine.assignWarRigCrewSeat(cmd.unitId, cmd.station);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    // Gate 3: Royal Stables Mounts & Guardian Pets
    case 'TOGGLE_MOUNT': {
      const evs: SimEvent[] = [];
      engine.toggleMountMode(evs);
      emitSnapshot(evs);
      break;
    }

    case 'UNLOCK_MOUNT':
      engine.unlockMount(cmd.mountId);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'SELECT_MOUNT':
      engine.selectMount(cmd.mountId);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'UPGRADE_MOUNT_BARDING':
      engine.upgradeMountBarding(cmd.slot);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'TRIGGER_CAVALRY_CHARGE': {
      const evs: SimEvent[] = [];
      engine.triggerCavalryCharge(evs);
      emitSnapshot(evs);
      break;
    }

    case 'UNLOCK_PET':
      engine.unlockPet(cmd.petId);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'SELECT_PET':
      engine.selectPet(cmd.petId);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'TOGGLE_PET_ACTIVE':
      engine.togglePetActive();
      emitSnapshot([]);
      break;

    case 'FEED_PET_TREAT': {
      const evs: SimEvent[] = [];
      engine.feedPetTreat(evs);
      emitSnapshot(evs);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;
    }

    case 'TRIGGER_PET_BEAST_SOUL': {
      const evs: SimEvent[] = [];
      engine.triggerPetBeastSoul(evs);
      emitSnapshot(evs);
      break;
    }

    // Gate 4: Siege Invasions, Mythic+ Keystones, 10-Man Raid & Auction House
    case 'START_SIEGE_INVASION':
      engine.startSiegeInvasion(cmd.invasionId);
      emitSnapshot([]);
      break;

    case 'START_MYTHIC_KEYSTONE':
      engine.startMythicKeystone(cmd.dungeonId, cmd.keystoneLevel);
      emitSnapshot([]);
      break;

    case 'ENTER_TEN_MAN_RAID':
      engine.enterTenManRaid(cmd.encounterIndex ?? 0);
      emitSnapshot([]);
      break;

    case 'BUY_AUCTION_LISTING': {
      const evs: SimEvent[] = [];
      engine.buyAuctionListing(cmd.listingId, evs);
      emitSnapshot(evs);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;
    }

    case 'POST_PLAYER_AUCTION':
      engine.postPlayerAuction(cmd.commodityId, cmd.buyoutGold);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'CANCEL_PLAYER_AUCTION':
      engine.cancelPlayerAuction(cmd.listingId);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;

    case 'TICK_AUCTION_MARKET': {
      const evs: SimEvent[] = [];
      engine.tickAuctionHouseMarket(evs);
      emitSnapshot(evs);
      break;
    }

    case 'SEND_REALM_CHAT': {
      const evs: SimEvent[] = [];
      engine.sendRealmChat(cmd.text, evs);
      emitSnapshot(evs);
      break;
    }

    case 'CALL_FELLOW_ASSIST': {
      const evs: SimEvent[] = [];
      engine.callFellowAssist(cmd.fellowId, evs);
      emitSnapshot(evs);
      break;
    }

    case 'SET_WAVE_PACING_CONFIG': {
      const evs: SimEvent[] = [];
      engine.setWavePacingConfig(
        { wavesPerRespite: cmd.wavesPerRespite, autoAdvance: cmd.autoAdvance },
        evs,
      );
      emitSnapshot(evs);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;
    }

    case 'SOUND_NEXT_WAVE_HORN': {
      const evs: SimEvent[] = [];
      engine.soundNextWaveHorn(evs);
      emitSnapshot(evs);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;
    }

    case 'ENTER_CAMP_RESPITE_NOW': {
      const evs: SimEvent[] = [];
      engine.enterCampRespiteNow(evs);
      emitSnapshot(evs);
      break;
    }

    case 'PICK_WAVE_SHRINE_BUFF': {
      const evs: SimEvent[] = [];
      engine.pickWaveShrineBuff(cmd.buffId, evs);
      emitSnapshot(evs);
      break;
    }

    case 'SET_WARBAND_STANCE': {
      const evs: SimEvent[] = [];
      engine.setWarbandStance(cmd.stance, evs);
      emitSnapshot(evs);
      break;
    }

    case 'REQUEST_SAVE':
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()), manual: cmd.manual });
      break;

    case 'IMPORT_SAVE': {
      engine = CombatEngine.deserialize(cmd.state);
      const elapsedMs = Math.max(0, cmd.nowMs - (cmd.state.savedAt || cmd.nowMs));
      if (elapsedMs >= 15_000) {
        const summary = runOfflineCatchup(engine, elapsedMs);
        postMsg({ type: 'OFFLINE_REPORT', summary });
      }
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;
    }

    case 'RESET_SAVE':
      engine = new CombatEngine(20260519);
      emitSnapshot([]);
      postMsg({ type: 'SAVE_DATA', state: engine.serialize(Date.now()) });
      break;
  }
};
