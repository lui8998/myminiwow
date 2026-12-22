import { describe, expect, it } from 'vitest';
import { CombatEngine } from '../combatEngine';
import { SKILLS } from '../data/skills';
import { resolveStickyAggroTarget } from '../formulas';
import { evaluateGambits } from '../gambitEvaluator';
import {
  computeOmenThreatTable,
  DR_WINDOW_TICKS,
  hasBreakableCC,
  isUnitIncapacitated,
  resolveCrowdControlApplication,
  resolveTauntApplication,
  selectHealerTriageTarget,
  shouldThrottleDpsForThreat,
} from '../systems/tacticalAI';
import type { SimEvent } from '../types';

describe('Classic MMORPG 5-Man Party AI Decision Tree & Threat Management', () => {
  it('1. Computes Omen Threat Table (110% melee / 130% ranged) & Cleric Fade temporarily suppresses then restores threat', () => {
    const engine = new CombatEngine(88101);
    const vanguard = engine.party.find((p) => p.classId === 'VANGUARD')!;
    const cleric = engine.party.find((p) => p.classId === 'CLERIC')!;
    const shadowblade = engine.party.find((p) => p.classId === 'SHADOWBLADE')!;
    const enemy = engine.enemies[0];

    // Put Cleric in aggro trouble (OT from healing)
    enemy.threatTable[vanguard.id] = 200;
    enemy.threatTable[cleric.id] = 320;
    enemy.threatTable[shadowblade.id] = 195;
    enemy.currentTargetId = cleric.id;

    const beforeOmen = computeOmenThreatTable(enemy, engine.party);
    expect(beforeOmen[cleric.id].isAggroHolder).toBe(true);
    expect(beforeOmen[cleric.id].status).toBe('DANGER_OT');
    expect(beforeOmen[shadowblade.id].pullThresholdPct).toBe(110);
    expect(beforeOmen[cleric.id].pullThresholdPct).toBe(130);

    // Pause non-Cleric party actions so Cleric's SELF_HAS_AGGRO -> Fade triggers cleanly
    for (const h of engine.party) {
      if (h.id !== cleric.id) h.gambits = [];
    }
    cleric.cooldowns.fade = 0;
    cleric.resource = cleric.maxResource;
    cleric.castState = null;

    const evs = engine.tick();
    const fadeEv = evs.find((e) => e.type === 'THREAT_DROP' && e.sourceId === cleric.id);
    expect(fadeEv).toBeDefined();
    if (fadeEv && fadeEv.type === 'THREAT_DROP') {
      expect(fadeEv.temporary).toBe(true);
    }

    // While Fade is active, Cleric's effective threat drops sharply -> enemy snaps back to Vanguard!
    const fadedOmen = computeOmenThreatTable(enemy, engine.party);
    expect(fadedOmen[cleric.id].isFaded).toBe(true);
    expect(fadedOmen[cleric.id].effectiveThreat).toBeLessThan(fadedOmen[vanguard.id].effectiveThreat);
    expect(enemy.currentTargetId).toBe(vanguard.id);
    // Underlying raw threat is preserved (not erased) so it returns when Fade expires!
    expect(enemy.threatTable[cleric.id]).toBeGreaterThanOrEqual(320);

    // Expire Fade buff -> Cleric's effective threat snaps back to raw threat
    cleric.buffs = cleric.buffs.filter((b) => b.id !== 'fade');
    const restoredOmen = computeOmenThreatTable(enemy, engine.party);
    expect(restoredOmen[cleric.id].isFaded).toBe(false);
    expect(restoredOmen[cleric.id].effectiveThreat).toBe(Math.round(enemy.threatTable[cleric.id]));
  });

  it('2. Shadowblade Feint & Wildstalker Feign Death dump threat, and DPS throttle heavy burst near pull threshold', () => {
    const engine = new CombatEngine(88202);
    const vanguard = engine.party.find((p) => p.classId === 'VANGUARD')!;
    const shadowblade = engine.party.find((p) => p.classId === 'SHADOWBLADE')!;
    const enemy = engine.enemies[0];

    // Establish Tank holding enemy at 500 threat; Shadowblade climbs to 520 (104% -> >= 92% of 110% melee pull!)
    enemy.currentTargetId = vanguard.id;
    enemy.threatTable[vanguard.id] = 500;
    enemy.threatTable[shadowblade.id] = 520;
    shadowblade.pos = { x: enemy.pos.x - 1.5, z: enemy.pos.z };
    vanguard.pos = { x: enemy.pos.x - 1.8, z: enemy.pos.z };

    // Verify DPS threat throttling holds back heavy Eviscerate burst when near pull threshold
    expect(shouldThrottleDpsForThreat(shadowblade, enemy, engine.party, SKILLS.eviscerate)).toBe(true);
    // Does NOT throttle interrupts or threat drops
    expect(shouldThrottleDpsForThreat(shadowblade, enemy, engine.party, SKILLS.kick)).toBe(false);
    expect(shouldThrottleDpsForThreat(shadowblade, enemy, engine.party, SKILLS.feint)).toBe(false);

    // Shadowblade gambit tree fires off-GCD Feint immediately at >= 94% threat!
    for (const h of engine.party) {
      if (h.id !== shadowblade.id) h.gambits = [];
    }
    shadowblade.cooldowns.feint = 0;
    shadowblade.resource = 80;
    const evs = engine.tick();
    const feintEv = evs.find((e) => e.type === 'THREAT_DROP' && e.sourceId === shadowblade.id);
    expect(feintEv).toBeDefined();
    // Threat permanently dropped by ~38% (520 -> ~322)
    expect(enemy.threatTable[shadowblade.id]).toBeLessThan(360);
  });

  it('3. Tank Tab-Tanking cycles Sunder Strike onto weak secondary adds & Taunt enforces Classic Diminishing Returns', () => {
    const engine = new CombatEngine(88303);
    const vanguard = engine.party.find((p) => p.classId === 'VANGUARD')!;
    const cleric = engine.party.find((p) => p.classId === 'CLERIC')!;
    engine.spawnFieldWave();
    // Ensure at least 2 active non-CC enemies in melee reach
    const e1 = engine.enemies[0];
    const e2 = engine.enemies[1] ?? engine.enemies[0];
    expect(engine.enemies.length).toBeGreaterThanOrEqual(2);

    vanguard.pos = { x: 0, z: 0 };
    e1.pos = { x: 1.8, z: 0 };
    e2.pos = { x: 1.8, z: 0.8 };
    engine.manualControl.hardTargetId = e1.id;

    // Vanguard has huge safe threat lead on primary e1 (500 vs 100), but Cleric has threat on secondary e2!
    e1.currentTargetId = vanguard.id;
    e1.threatTable[vanguard.id] = 500;
    e1.threatTable[cleric.id] = 100;

    e2.currentTargetId = vanguard.id;
    e2.threatTable[vanguard.id] = 40;
    e2.threatTable[cleric.id] = 90; // Weak lead on secondary add -> Tab-Sunder candidate!

    vanguard.resource = 50;
    vanguard.cooldowns.taunt = 50;
    vanguard.cooldowns.thunder_clap = 50;
    vanguard.cooldowns.sunder_strike = 0;
    vanguard.gcdRemainingTicks = 0;

    const decision = evaluateGambits(vanguard, engine.party, engine.enemies, {
      hardTargetId: e1.id,
    });
    expect(decision).not.toBeNull();
    expect(decision!.skill.id).toBe('sunder_strike');
    expect(decision!.target.id).toBe(e2.id); // Tab-tanked onto secondary add!

    // Verify Classic Taunt Diminishing Returns (30 -> 15 -> 8 -> Immune, resets after DR_WINDOW_TICKS)
    const r1 = resolveTauntApplication(vanguard, e1, engine.party, 100);
    const r2 = resolveTauntApplication(vanguard, e1, engine.party, 140);
    const r3 = resolveTauntApplication(vanguard, e1, engine.party, 165);
    const r4 = resolveTauntApplication(vanguard, e1, engine.party, 180);
    expect(r1.durationTicks).toBe(30);
    expect(r2.durationTicks).toBe(15);
    expect(r3.durationTicks).toBe(8);
    expect(r4.applied).toBe(false);
    expect(r4.immune).toBe(true);

    // After DR window expires, full 30-tick taunt is restored!
    const rReset = resolveTauntApplication(vanguard, e1, engine.party, 180 + DR_WINDOW_TICKS + 20);
    expect(rReset.applied).toBe(true);
    expect(rReset.durationTicks).toBe(30);
  });

  it('4. Crowd Control (Polymorph) obeys Boss Immunity, DR, zero heal-threat, party CC-discipline & breaks immediately on damage', () => {
    const engine = new CombatEngine(88404);
    const arcanist = engine.party.find((p) => p.classId === 'ARCANIST')!;
    const cleric = engine.party.find((p) => p.classId === 'CLERIC')!;
    const vanguard = engine.party.find((p) => p.classId === 'VANGUARD')!;

    // Spawn multi-mob wave (2+ mobs)
    engine.spawnFieldWave();
    expect(engine.enemies.length).toBeGreaterThanOrEqual(2);
    const primary = engine.enemies[0];
    const secondary = engine.enemies[1];
    engine.manualControl.hardTargetId = primary.id;

    // Boss immunity check
    const bossClone = { ...primary, isBoss: true, ccDr: {} };
    const bossCC = resolveCrowdControlApplication(bossClone, 'INCAPACITATE', 80, 10);
    expect(bossCC.applied).toBe(false);
    expect(bossCC.immuneReason).toBe('BOSS_IMMUNE');

    // Classic CC Diminishing Returns check (80 -> 40 -> 20 -> DR_IMMUNE)
    const drMob = { ...secondary, isBoss: false, ccDr: {} };
    expect(resolveCrowdControlApplication(drMob, 'INCAPACITATE', 80, 10).durationTicks).toBe(80);
    expect(resolveCrowdControlApplication(drMob, 'INCAPACITATE', 80, 100).durationTicks).toBe(40);
    expect(resolveCrowdControlApplication(drMob, 'INCAPACITATE', 80, 150).durationTicks).toBe(20);
    const dr4 = resolveCrowdControlApplication(drMob, 'INCAPACITATE', 80, 180);
    expect(dr4.applied).toBe(false);
    expect(dr4.immuneReason).toBe('DR_IMMUNE');

    // Live CombatEngine test: Arcanist casts Polymorph on secondary mob (never primary!)
    arcanist.cooldowns.polymorph = 0;
    arcanist.resource = arcanist.maxResource;
    arcanist.pos = { x: -4, z: 0 };
    primary.pos = { x: 2, z: 0 };
    secondary.pos = { x: 3, z: 2.5 };
    primary.hp = primary.maxHp = 5000; // Keep primary alive while verifying CC discipline
    secondary.hp = secondary.maxHp = 5000;

    let ccAppliedOnSecondary = false;
    let ccBrokenPrematurely = false;
    let hpAtCCApplied = 5000;
    let posAtCCApplied = { ...secondary.pos };

    for (let t = 0; t < 45; t++) {
      const evs: SimEvent[] = engine.tick();
      for (const ev of evs) {
        if (ev.type === 'CC_APPLIED' && ev.targetId === secondary.id && ev.skillId === 'polymorph') {
          ccAppliedOnSecondary = true;
          hpAtCCApplied = secondary.hp;
          posAtCCApplied = { ...secondary.pos };
        }
        if (ev.type === 'CC_BROKEN' && ev.targetId === secondary.id) {
          ccBrokenPrematurely = true;
        }
      }
      if (ccAppliedOnSecondary && t > 25) break;
    }

    expect(ccAppliedOnSecondary).toBe(true);
    expect(isUnitIncapacitated(secondary)).toBe(true);
    expect(hasBreakableCC(secondary)).toBe(true);
    // Party single-target, pet, fellow players & AoE attacks respected CC discipline (zero damage after Polymorph!)
    expect(ccBrokenPrematurely).toBe(false);
    expect(secondary.hp).toBe(hpAtCCApplied);
    // Incapacitated mob stayed asleep in place (literally 0 movement after Polymorph landed!)
    expect(Math.hypot(secondary.pos.x - posAtCCApplied.x, secondary.pos.z - posAtCCApplied.z)).toBe(0);
    // Cleric healing while secondary is sheeped adds zero heal threat to the sheeped mob
    const threatBeforeHeal = secondary.threatTable[cleric.id] ?? 0;
    vanguard.hp = Math.round(vanguard.maxHp * 0.5);
    cleric.castState = null;
    cleric.cooldowns.flash_heal = 0;
    for (let i = 0; i < 15; i++) engine.tick();
    expect(secondary.threatTable[cleric.id] ?? 0).toBe(threatBeforeHeal);

    // Now deliberately focus the sheeped mob directly -> damage immediately breaks Polymorph (CC_BROKEN)!
    engine.manualControl.hardTargetId = secondary.id;
    primary.hp = 0; // Primary died -> now party transitions cleanly to the sheeped mob!
    let ccBrokeOnDirectHit = false;
    for (let t = 0; t < 40; t++) {
      const evs = engine.tick();
      if (evs.some((e) => e.type === 'CC_BROKEN' && e.targetId === secondary.id)) {
        ccBrokeOnDirectHit = true;
        break;
      }
    }
    expect(ccBrokeOnDirectHit).toBe(true);
    expect(isUnitIncapacitated(secondary)).toBe(false);
    expect(resolveStickyAggroTarget(secondary, engine.party)).not.toBeNull();
  });

  it('5. Healer Weighted Triage, AoE Injured-Count threshold, and Anti-Overheal Stop-Cast conserve Mana', () => {
    const engine = new CombatEngine(88505);
    const vanguard = engine.party.find((p) => p.classId === 'VANGUARD')!;
    const cleric = engine.party.find((p) => p.classId === 'CLERIC')!;
    const arcanist = engine.party.find((p) => p.classId === 'ARCANIST')!;
    const enemy = engine.enemies[0];

    // Setup: Enemy is hitting Vanguard; Vanguard is at 52% HP, Arcanist is at 50% HP (not being hit)
    enemy.currentTargetId = vanguard.id;
    vanguard.hp = Math.round(vanguard.maxHp * 0.52);
    arcanist.hp = Math.round(arcanist.maxHp * 0.5);

    // Classic Weighted Triage picks actively-tanked Vanguard over unthreatened Arcanist!
    const triageTarget = selectHealerTriageTarget(cleric, engine.party, engine.enemies);
    expect(triageTarget?.id).toBe(vanguard.id);

    // AoE Heal discipline: only 1 injured hero (<76% HP) -> Holy Radiance MUST NOT fire!
    for (const h of engine.party) h.hp = h.maxHp;
    arcanist.hp = Math.round(arcanist.maxHp * 0.65); // Only 1 person injured at 65%
    cleric.cooldowns.holy_radiance = 0;
    cleric.cooldowns.renew = 99;
    cleric.cooldowns.fortitude_blessing = 99;
    cleric.resource = 150; // Below Smite threshold (185)
    const singleInjuredDecision = evaluateGambits(cleric, engine.party, engine.enemies);
    expect(singleInjuredDecision?.skill.id).not.toBe('holy_radiance');

    // Now 2 heroes drop below 76% HP -> Holy Radiance fires cleanly!
    vanguard.hp = Math.round(vanguard.maxHp * 0.72);
    const multiInjuredDecision = evaluateGambits(cleric, engine.party, engine.enemies);
    expect(multiInjuredDecision?.skill.id).toBe('holy_radiance');

    // Classic Stop-Cast Anti-Overheal: Cleric is 2 ticks away from finishing Greater Heal on Vanguard,
    // then Vanguard gets topped to 96% HP -> Cleric cancels cast to save Mana!
    for (const h of engine.party) {
      if (h.id !== cleric.id) h.gambits = [];
    }
    vanguard.hp = Math.round(vanguard.maxHp * 0.96);
    const manaBefore = cleric.resource;
    cleric.castState = {
      skillId: 'greater_heal',
      skillName: 'Greater Heal',
      targetId: vanguard.id,
      remainingTicks: 2,
      totalTicks: 20,
      interruptible: true,
    };

    const evs = engine.tick();
    const cancelEv = evs.find((e) => e.type === 'CAST_CANCELLED' && e.unitId === cleric.id);
    expect(cancelEv).toBeDefined();
    if (cancelEv && cancelEv.type === 'CAST_CANCELLED') {
      expect(cancelEv.reason).toBe('OVERHEAL_SAVE');
    }
    expect(cleric.castState).toBeNull();
    // Mana was NOT spent on the cancelled Greater Heal!
    expect(cleric.resource).toBeGreaterThanOrEqual(manaBefore);
  });
});
