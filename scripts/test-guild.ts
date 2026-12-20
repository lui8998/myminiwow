import assert from 'node:assert/strict';
import test from 'node:test';
import { CombatEngine } from '../src/sim/combatEngine';
import {
  computeGuildBonuses,
  computeMissionDurationTicks,
  computeMissionRewards,
  GATHERING_MISSION_BY_ID,
  GUILD_MEMBER_BY_ID,
} from '../src/sim/data/guild';
import { runOfflineCatchup } from '../src/sim/offlineCatchup';

test('Guild War Banner and economy perks apply live bonuses to heroes and salvage', () => {
  const engine = new CombatEngine(9001);
  const startHp = engine.party[0].maxHp;
  assert.equal(engine.upgradeGuildPerk('guild_war_banner'), true);
  assert.ok(engine.party[0].maxHp > startHp, 'Guild War Banner must increase hero Max HP');
  assert.equal(computeGuildBonuses(engine.guild).combatPowerPct, 4);

  assert.equal(engine.upgradeGuildPerk('cash_flow'), true);
  assert.equal(engine.guild.perkPointsAvailable, 0);
  // Cannot spend when 0 perk points left
  assert.equal(engine.upgradeGuildPerk('fast_track'), false);
});

test('Auxiliary member gathering mission honors specialty matching, completion, claim, and offline catchup', () => {
  const engine = new CombatEngine(9002);
  const bramwell = engine.guild.members.find((m) => m.id === 'mem_bramwell')!;
  const missionDef = GATHERING_MISSION_BY_ID.mis_copper_vein;

  const rMatch = computeMissionRewards(
    missionDef,
    GUILD_MEMBER_BY_ID.mem_bramwell,
    bramwell,
    engine.getGuildBonuses(),
    1,
  );
  assert.equal(rMatch.specialtyMatched, true);

  const ticks = computeMissionDurationTicks(missionDef, bramwell, engine.getGuildBonuses());
  assert.equal(engine.startGatheringMission('mem_bramwell', 'mis_copper_vein', false), true);
  for (let i = 0; i < ticks; i++) {
    engine.tick();
  }
  const active = engine.guild.activeMissions[0];
  assert.equal(active.completed, true);

  const goldBefore = engine.gold;
  assert.equal(engine.claimGatheringMission(active.id), true);
  assert.ok(engine.gold > goldBefore);
  assert.equal(engine.guild.totalMissionsCompleted, 1);

  // Offline catchup auto-repeat test
  assert.equal(engine.startGatheringMission('mem_bramwell', 'mis_copper_vein', true), true);
  runOfflineCatchup(engine, 60 * 60 * 1000);
  assert.ok(engine.guild.totalMissionsCompleted > 1);
});
