import type { BardingSlotId, MountId, PetSpeciesId } from '../sim/systems/mountsAndPetsEngine';
import type { WarRigPartId, WarRigStationId } from '../sim/systems/siegeVehicleEngine';
import type { WaveRespiteInterval, WaveShrineBuffId } from '../sim/systems/wavePacingEngine';
import type { WarbandStance } from '../sim/systems/playabilityEngine';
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

export type WorkerCommand =
  | { type: 'INIT'; savedState: SerializedGameState | null; nowMs: number; startPaused?: boolean }
  | { type: 'SET_PAUSED'; paused: boolean }
  | { type: 'SET_SPEED'; speed: 1 | 2 | 4 }
  | { type: 'SET_BULLET_TIME'; enabled: boolean }
  | { type: 'SET_ZONE'; zoneId: string }
  | { type: 'ENTER_DUNGEON'; dungeonId?: string; forceAllow?: boolean }
  | { type: 'LEAVE_DUNGEON' }
  | { type: 'SET_AUTO_PUSH_DUNGEON'; enabled: boolean }
  | { type: 'CREATE_MAIN_CHARACTER'; name: string; classId: ClassId }
  | { type: 'SWAP_COMPANION'; slotIndex: number; companionId: string }
  | { type: 'SAVE_FORGED_SKILL'; blueprint: ForgedSkillBlueprint }
  | { type: 'SET_CONTROL_MODE'; mode: ControlMode }
  | { type: 'QUEUE_MANUAL_SKILL'; skillId: string }
  | { type: 'TOGGLE_AUTOCAST_SLOT'; skillId: string }
  | { type: 'SET_HARD_TARGET'; enemyId: string | null }
  | { type: 'CYCLE_TAB_TARGET' }
  | { type: 'SET_MOVE_INPUT'; dx: number; dz: number }
  | { type: 'SET_MOVE_TARGET'; x: number; z: number }
  | { type: 'DROP_RALLY_BANNER'; x?: number; z?: number }
  | { type: 'UPDATE_GAMBITS'; unitId: string; gambits: GambitRule[] }
  | { type: 'APPLY_GAMBIT_PRESET'; presetId: string }
  | { type: 'EQUIP_ITEM'; unitId: string; itemId: string }
  | { type: 'EQUIP_BEST'; unitId: string }
  | { type: 'EQUIP_BEST_ALL' }
  | { type: 'CRAFT_PROFESSION_GEAR'; profession: 'BLACKSMITH' | 'JEWELCRAFT'; heroId: string }
  | {
      type: 'GATHER_ZONE_ECOLOGY';
      zoneId: string;
      nodeKind: 'ORE_HERB' | 'SIDE_QUEST' | 'HIDDEN_CHEST' | 'RARE_ELITE';
    }
  | { type: 'SALVAGE_ITEM'; itemId: string }
  | { type: 'SALVAGE_ALL' }
  | { type: 'SET_AUTO_SALVAGE'; threshold: AutoSalvageThreshold }
  | { type: 'ALLOCATE_TALENT'; unitId: string; talentId: string }
  | { type: 'RESET_TALENTS'; unitId: string }
  | { type: 'CLAIM_QUEST'; questId: string; rewardChoiceIdx?: number }
  | { type: 'UPGRADE_ITEM'; unitId: string; slot: EquipSlot }
  | { type: 'ENCHANT_WEAPON'; unitId: string; enchantId: string }
  | { type: 'ACTIVATE_FLASK'; flaskId: string }
  | { type: 'PURCHASE_RELIC'; relicId: string }
  | { type: 'UNLOCK_ENGRAVING'; engravingId: string }
  | { type: 'EQUIP_ENGRAVING'; unitId: string; engravingId: string }
  | { type: 'UNEQUIP_ENGRAVING'; unitId: string; slot: EngravingSlot }
  | { type: 'TRANSMUTE_RUNES'; runeId: RuneId }
  | { type: 'CRAFT_RUNEWORD'; baseId: string; runeSequence: RuneId[]; targetUnitId?: string }
  | { type: 'ADVANCE_LEGENDARY_STEP'; chainId: string; targetUnitId?: string }
  | { type: 'TOGGLE_SULFURON_VARIANT'; variant: 'PHYSICAL' | 'SPELL' }
  | { type: 'RENAME_GUILD'; name: string }
  | { type: 'DONATE_GUILD_GOLD' }
  | { type: 'UPGRADE_GUILD_PERK'; perkId: GuildPerkId }
  | { type: 'RECRUIT_GUILD_MEMBER'; memberId: string }
  | { type: 'START_GUILD_MISSION'; memberId: string; missionId: string; autoRepeat: boolean }
  | { type: 'CLAIM_GUILD_MISSION'; assignmentId: string }
  | { type: 'CANCEL_GUILD_MISSION'; assignmentId: string }
  | { type: 'TOGGLE_GUILD_MISSION_REPEAT'; assignmentId: string }
  | { type: 'TACTICAL_DASH'; dx?: number; dz?: number }
  | { type: 'TRIGGER_AEGIS_WALL' }
  | { type: 'TRIGGER_HEROISM_OVERDRIVE' }
  | { type: 'TRIGGER_ELITE_AMBUSH' }
  | { type: 'INTERACT_BATTLEFIELD_OBJECT'; objectId: string }
  // Gate 1: Hardcore Pacing (Camp Rest, Tavern Rested XP, Repair, Soulstone)
  | { type: 'TRIGGER_CAMP_REST' }
  | { type: 'WARHORN_REGROUP' }
  | { type: 'REST_AT_TAVERN'; hours?: number }
  | { type: 'REPAIR_ALL_EQUIPMENT' }
  | { type: 'PRIME_SOULSTONE' }
  // Gate 2: Dwarven Steam Siege War-Rig Mode ([V])
  | { type: 'TOGGLE_WAR_RIG' }
  | { type: 'FIRE_WAR_RIG_CANNON'; targetPos?: { x: number; z: number } }
  | { type: 'TRIGGER_WAR_RIG_RAM' }
  | { type: 'VENT_WAR_RIG_BOILER' }
  | { type: 'UPGRADE_WAR_RIG_PART'; partId: WarRigPartId }
  | { type: 'REFUEL_WAR_RIG'; useFuelCellFirst?: boolean }
  | { type: 'REPAIR_WAR_RIG_HULL' }
  | { type: 'ASSIGN_WAR_RIG_CREW'; unitId: string; station: WarRigStationId }
  // Gate 3: Royal Stables Mounts ([Z]) & 3-Stage Evolving Guardian Pets
  | { type: 'TOGGLE_MOUNT' }
  | { type: 'UNLOCK_MOUNT'; mountId: MountId }
  | { type: 'SELECT_MOUNT'; mountId: MountId }
  | { type: 'UPGRADE_MOUNT_BARDING'; slot: BardingSlotId }
  | { type: 'TRIGGER_CAVALRY_CHARGE' }
  | { type: 'UNLOCK_PET'; petId: PetSpeciesId }
  | { type: 'SELECT_PET'; petId: PetSpeciesId }
  | { type: 'TOGGLE_PET_ACTIVE' }
  | { type: 'FEED_PET_TREAT' }
  | { type: 'TRIGGER_PET_BEAST_SOUL' }
  // Gate 4: Siege Invasions, Mythic+ Keystones, 10-Man Raid & Living Auction House
  | { type: 'START_SIEGE_INVASION'; invasionId?: string }
  | { type: 'START_MYTHIC_KEYSTONE'; dungeonId?: string; keystoneLevel?: number }
  | { type: 'ENTER_TEN_MAN_RAID'; encounterIndex?: number }
  | { type: 'BUY_AUCTION_LISTING'; listingId: string }
  | { type: 'POST_PLAYER_AUCTION'; commodityId: string; buyoutGold: number }
  | { type: 'CANCEL_PLAYER_AUCTION'; listingId: string }
  | { type: 'TICK_AUCTION_MARKET' }
  // Simulated MMO Fellow Players & World Chat
  | { type: 'SEND_REALM_CHAT'; text: string }
  | { type: 'CALL_FELLOW_ASSIST'; fellowId?: string }
  // Wave Pacing & Safe Campfire Respite
  | { type: 'SET_WAVE_PACING_CONFIG'; wavesPerRespite?: WaveRespiteInterval; autoAdvance?: boolean }
  | { type: 'SOUND_NEXT_WAVE_HORN' }
  | { type: 'ENTER_CAMP_RESPITE_NOW' }
  | { type: 'PICK_WAVE_SHRINE_BUFF'; buffId: WaveShrineBuffId }
  // Tactical Warband Stances & Live Playability
  | { type: 'SET_WARBAND_STANCE'; stance: WarbandStance }
  | { type: 'REQUEST_SAVE'; manual?: boolean }
  | { type: 'IMPORT_SAVE'; state: SerializedGameState; nowMs: number }
  | { type: 'RESET_SAVE' };

export type WorkerMessage =
  | { type: 'SNAPSHOT'; snapshot: SimSnapshot; events: SimEvent[] }
  | { type: 'SAVE_DATA'; state: SerializedGameState; manual?: boolean }
  | { type: 'OFFLINE_REPORT'; summary: OfflineSummary };
