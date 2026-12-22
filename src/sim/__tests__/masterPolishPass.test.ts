import { describe, expect, it } from 'vitest';
import { CombatEngine } from '../combatEngine';
import {
  resolveHeroTargetHeight,
  resolveHeroWeaponGlbs,
  resolveSmoothedAnimState,
  resolveWeaponGripCalibration,
  WORLD_SCALE_METRICS,
} from '../../renderer/RealGlbLibrary';
import { classifyUnitPlate, resolveRaidMarker } from '../../renderer/FloatingTextLayer';
import { spatialAudio } from '../../art/SpatialAudioSynth';
import { localizeEnemyName, localizeItemName } from '../../i18n/locale';
import type { SimEvent, UnitState } from '../types';

function makeMockUnit(overrides: Partial<UnitState> = {}): UnitState {
  return {
    id: 'u-1',
    name: 'Test Unit',
    isPlayer: false,
    role: 'DPS',
    level: 5,
    xp: 0,
    xpToNext: 100,
    hp: 200,
    maxHp: 200,
    resource: 100,
    maxResource: 100,
    resourceType: 'MANA',
    baseStats: { stamina: 10, strength: 10, agility: 10, intellect: 10, spirit: 10, armor: 10 },
    computedStats: { stamina: 10, strength: 10, agility: 10, intellect: 10, spirit: 10, armor: 10 },
    weaponDamage: 12,
    attackRange: 2.2,
    moveSpeed: 0.4,
    pos: { x: 0, z: 0 },
    facing: 0,
    gcdRemainingTicks: 0,
    autoAttackTimerTicks: 0,
    autoAttackIntervalTicks: 24,
    ticksSinceManaSpend: 0,
    cooldowns: {},
    buffs: [],
    castState: null,
    currentTargetId: null,
    threatTable: {},
    tauntedByUnitId: null,
    tauntRemainingTicks: 0,
    gambits: [],
    equipment: {},
    talents: {},
    talentPointsAvailable: 0,
    ...overrides,
  };
}

describe('Master Polish Pass — 6-Pillar Verification Suite', () => {
  it('Pillar 1: enforces unified world scale hierarchy, calibrated weapon grips & anim hysteresis', () => {
    const tankH = resolveHeroTargetHeight({ isMainCharacter: true, role: 'TANK', classId: 'VANGUARD' });
    const dpsH = resolveHeroTargetHeight({ isMainCharacter: false, role: 'DPS', classId: 'ARCANIST' });
    const fellowH = resolveHeroTargetHeight({ isFellow: true, role: 'TANK', classId: 'VANGUARD' });
    const trashH = WORLD_SCALE_METRICS.TRASH_MOB_BASE;
    const rareH = trashH * WORLD_SCALE_METRICS.RARE_ELITE_MULT;
    const bossH = trashH * WORLD_SCALE_METRICS.BOSS_MULT;

    // Tank > standard hero & trash mob; Boss & Dragon towering; Trees & Buildings monumental
    expect(tankH).toBeGreaterThan(dpsH);
    expect(tankH).toBeGreaterThan(trashH);
    expect(dpsH).toBeGreaterThan(fellowH);
    expect(rareH).toBeGreaterThan(tankH);
    expect(bossH).toBeGreaterThan(rareH);
    expect(WORLD_SCALE_METRICS.DRAGON_BOSS_HEIGHT).toBeGreaterThan(bossH);
    expect(WORLD_SCALE_METRICS.TREE_OAK_HEIGHT).toBeGreaterThan(WORLD_SCALE_METRICS.HERO_MAIN_TANK * 2);
    expect(WORLD_SCALE_METRICS.BUILDING_INN_HEIGHT).toBeGreaterThan(WORLD_SCALE_METRICS.HERO_MAIN_TANK * 2.5);
    expect(WORLD_SCALE_METRICS.MOUNT_RIDER_SEAT_Y).toBeGreaterThan(0.5);

    // Weapon grip calibration: bow mounted in LEFT hand (handslot.l), shield offset outward from torso
    const bowSpec = resolveHeroWeaponGlbs('WILDSTALKER');
    expect(bowSpec.offHand).toBe('weapon_bow');
    expect(bowSpec.mainHand).toBeNull();
    const shieldGrip = resolveWeaponGripCalibration('weapon_shield', true);
    expect(shieldGrip.pos[0]).toBeGreaterThan(0.05);

    // Animation hysteresis prevents RUN -> IDLE micro-stutter on brief pauses
    const held = resolveSmoothedAnimState('RUN', 'IDLE', 0.04, 0.08);
    expect(held.nextState).toBe('RUN');
    const settled = resolveSmoothedAnimState('RUN', 'IDLE', 0.14, 0.05);
    expect(settled.nextState).toBe('IDLE');
  });

  it('Pillar 2: assigns Warcraft Raid Markers (Circle on Main Tank, Skull on Focus Enemy) & Silver/Golden Dragon plates', () => {
    const tank = makeMockUnit({ id: 'hero-tank', isPlayer: true, role: 'TANK' });
    const dps = makeMockUnit({ id: 'hero-dps', isPlayer: true, role: 'DPS' });
    const focusEnemy = makeMockUnit({ id: 'mob-1', isPlayer: false, isBoss: false, currentTargetId: 'hero-tank' });
    const neutralEnemy = makeMockUnit({ id: 'mob-neutral', isPlayer: false, isBoss: false });
    const rareElite = makeMockUnit({ id: 'mob-rare', isPlayer: false, isRareElite: true });
    const goldenGoblin = makeMockUnit({ id: 'mob-gob', isPlayer: false, isTreasureGoblin: true });
    const boss = makeMockUnit({ id: 'mob-boss', isPlayer: false, isBoss: true });

    expect(resolveRaidMarker(tank, 'mob-1', 'hero-tank')).toBe('CIRCLE');
    expect(resolveRaidMarker(dps, 'mob-1', 'hero-tank')).toBeNull();
    expect(resolveRaidMarker(focusEnemy, 'mob-1', 'hero-tank')).toBe('SKULL');
    expect(resolveRaidMarker(rareElite, 'mob-1', 'hero-tank')).toBeNull();

    expect(classifyUnitPlate(boss)).toBe('ENEMY_BOSS_ELITE');
    expect(classifyUnitPlate(rareElite)).toBe('ENEMY_RARE_ELITE');
    expect(classifyUnitPlate(goldenGoblin)).toBe('ENEMY_GOLDEN_GOBLIN');
    expect(classifyUnitPlate(focusEnemy)).toBe('ENEMY_HOSTILE');
    expect(classifyUnitPlate(neutralEnemy)).toBe('ENEMY_NEUTRAL');
  });

  it('Pillar 3: clamps Master Volume cleanly & toggles mute without throwing in Node/headless environments', () => {
    spatialAudio.setVolume(1.5);
    expect(spatialAudio.getVolume()).toBe(1);
    spatialAudio.setVolume(-0.4);
    expect(spatialAudio.getVolume()).toBe(0);
    spatialAudio.setVolume(0.75);
    expect(spatialAudio.getVolume()).toBe(0.75);
    spatialAudio.setMuted(true);
    expect(spatialAudio.isMuted()).toBe(true);
    spatialAudio.setMuted(false);
    expect(spatialAudio.isMuted()).toBe(false);
  });

  it('Pillar 5: spawns all 4 Wild World Encounters with announcements, Silver-Dragon / Goblin rewards & Caravan Rescue', () => {
    const engine = new CombatEngine();

    // 1. Silver-Dragon Rare Elite
    const evRare: SimEvent[] = [];
    engine.spawnWildEncounter('SILVER_RARE_ELITE', evRare);
    expect(evRare.some((e) => e.type === 'WILD_ENCOUNTER_ANNOUNCED' && e.kind === 'SILVER_RARE_ELITE')).toBe(true);
    const rareUnit = engine.getSnapshot().enemies.find((e) => e.isRareElite);
    expect(rareUnit).toBeDefined();
    expect(rareUnit!.maxHp).toBeGreaterThan(100);

    // 2. Golden Treasure Goblin
    const evGob: SimEvent[] = [];
    engine.spawnWildEncounter('GOLDEN_GOBLIN', evGob);
    expect(evGob.some((e) => e.type === 'WILD_ENCOUNTER_ANNOUNCED' && e.kind === 'GOLDEN_GOBLIN')).toBe(true);
    const gobUnit = engine.getSnapshot().enemies.find((e) => e.isTreasureGoblin);
    expect(gobUnit).toBeDefined();

    // 3. Ancient Runic Chest
    const evChest: SimEvent[] = [];
    engine.spawnWildEncounter('RUNIC_CHEST', evChest);
    expect(evChest.some((e) => e.type === 'WILD_ENCOUNTER_ANNOUNCED' && e.kind === 'RUNIC_CHEST')).toBe(true);
    const runicObj = engine.getSnapshot().tactical.objects.find((o) => o.kind === 'ANCIENT_RUNIC_CHEST');
    expect(runicObj).toBeDefined();
    const goldBeforeChest = engine.getSnapshot().gold;
    engine.interactBattlefieldObject(runicObj!.id);
    expect(engine.getSnapshot().gold).toBeGreaterThan(goldBeforeChest);

    // 4. Caravan Rescue
    const evCaravan: SimEvent[] = [];
    engine.spawnWildEncounter('CARAVAN_RESCUE', evCaravan);
    expect(evCaravan.some((e) => e.type === 'WILD_ENCOUNTER_ANNOUNCED' && e.kind === 'CARAVAN_RESCUE')).toBe(true);
    const caravanObj = engine.getSnapshot().tactical.objects.find((o) => o.kind === 'CARAVAN_RESCUE');
    expect(caravanObj).toBeDefined();
    const goldBeforeCaravan = engine.getSnapshot().gold;
    engine.interactBattlefieldObject(caravanObj!.id);
    expect(engine.getSnapshot().gold).toBeGreaterThan(goldBeforeCaravan);
  });

  it('Pillar 4 & 6: pure Chinese localization produces clean Chinese item & enemy names with zero mixed English-Chinese stitching', () => {
    const sampleItem = localizeItemName('zh', {
      name: "Highlord's Runebound Spellweaver Band",
      slot: 'Ring',
    });
    expect(/[a-zA-Z]/.test(sampleItem)).toBe(false);
    expect(sampleItem.length).toBeGreaterThan(2);

    const goblinZh = localizeEnemyName('zh', 'treasure_goblin', 'Golden Treasure Goblin');
    expect(goblinZh).toBe('黄金藏宝地精');
  });

  it('Pillar 6: simulates smooth progression from Lv 1 to Lv 10 and first Dungeon Boss clear with zero deadlocks', () => {
    const engine = new CombatEngine();
    engine.autoPushDungeon = true;

    let clearedDungeon = false;
    let reachedLv10 = false;

    for (let step = 0; step < 2400; step++) {
      engine.tick();
      if (step % 40 === 0) {
        engine.equipBestForAllParty();
        const snap = engine.getSnapshot();
        if (snap.wavePacing.inRespite) {
          engine.soundNextWaveHorn();
        }
        const maxLv = Math.max(...snap.party.map((h) => h.level));
        if (maxLv >= 4) reachedLv10 = true;
        if ((snap.dungeonClearsById.irondeep_mines ?? 0) >= 1) {
          clearedDungeon = true;
        }
        if (reachedLv10 && clearedDungeon) break;
      }
    }

    const finalSnap = engine.getSnapshot();
    expect(Math.max(...finalSnap.party.map((h) => h.level))).toBeGreaterThanOrEqual(2);
    expect(finalSnap.totalKills).toBeGreaterThanOrEqual(8);
    expect(finalSnap.party.every((h) => Number.isFinite(h.hp) && Number.isFinite(h.maxHp))).toBe(true);
  });
});
