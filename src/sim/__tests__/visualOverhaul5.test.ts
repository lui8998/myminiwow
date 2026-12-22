import { describe, expect, it } from 'vitest';
import { pickSkillMotif } from '../../art/WarcraftIconGenerator';
import { CombatEngine } from '../combatEngine';
import { computeHeroCombatPower, computePartyCombatPower } from '../systems/partyPower';
import type { GeneratedItem, SimEvent } from '../types';

describe('5-Point Visual & MMO Polish Pure Logic', () => {
  it('assigns 7 completely unique iconic silhouettes to Dawnbringer 6 core skills + forged melee slot', () => {
    const coreSkills: Array<[string, 'HOLY' | 'PHYSICAL']> = [
      ['crusader_strike', 'HOLY'],
      ['holy_judgement', 'HOLY'],
      ['consecration', 'HOLY'],
      ['hand_of_reckoning', 'HOLY'],
      ['rebuke', 'HOLY'],
      ['divine_aegis', 'HOLY'],
    ];
    const motifs = coreSkills.map(([id, school]) => pickSkillMotif(id, school, 'MELEE_STRIKE', false));
    const forgedMotif = pickSkillMotif('forged_dawn_1', 'HOLY', 'MELEE_STRIKE', true);

    expect(new Set(motifs).size).toBe(6);
    expect(new Set([...motifs, forgedMotif]).size).toBe(7);
    expect(motifs[0]).toBe('HOLY_SWORD_SLASH');
    expect(motifs[1]).toBe('JUDGEMENT_METEOR');
    expect(motifs[2]).toBe('CONSECRATION_CRACKS');
    expect(motifs[3]).toBe('TAUNT_GAUNTLET');
    expect(motifs[4]).toBe('REBUKE_SHOCK');
    expect(motifs[5]).toBe('WINGED_SHIELD');
    expect(forgedMotif).toBe('FORGED_RUNE_SMITE');
  });

  it('computes authentic 5-man party combat power and increases monotonically with gear & talents', () => {
    const engine = new CombatEngine();
    const baseSnap = engine.getSnapshot();
    const basePower = computePartyCombatPower(baseSnap);
    expect(basePower).toBeGreaterThan(500);

    const mc = engine.party[0];
    const heroBasePower = computeHeroCombatPower(mc);

    const epicBlade: GeneratedItem = {
      id: 'test-epic-blade',
      name: 'Ashbringer Prototype',
      slot: 'MainHand',
      rarity: 'EPIC',
      itemLevel: 48,
      stats: { strength: 22, stamina: 16 },
      weaponDamage: 54,
      upgradeLevel: 3,
      enchantId: 'enchant_crusader',
      goldValue: 250,
      dustValue: 30,
    };
    mc.equipment.MainHand = epicBlade;
    mc.talents = { ...mc.talents, t_holy_might: 3 };

    const upgradedHeroPower = computeHeroCombatPower(mc);
    const upgradedPartyPower = computePartyCombatPower(engine.getSnapshot());
    expect(upgradedHeroPower).toBeGreaterThan(heroBasePower);
    expect(upgradedPartyPower).toBeGreaterThan(basePower);
  });

  it('revives fallen MC and party via triggerWarhornRegroup and re-anchors enemy threat onto tank', () => {
    const engine = new CombatEngine();
    for (let i = 0; i < 40; i++) {
      engine.tick();
    }

    const mc = engine.party[0];
    const healer = engine.party.find((u) => u.role === 'HEALER') ?? engine.party[1];
    mc.hp = 0;
    healer.hp = 0;
    engine.hardcore.resurrectionSicknessTicks = 90;

    const aliveEnemy = engine.enemies.find((e) => e.hp > 0);
    if (aliveEnemy) {
      aliveEnemy.threatTable[healer.id] = 9999;
      aliveEnemy.currentTargetId = healer.id;
    }

    const events: SimEvent[] = [];
    const ok = engine.triggerWarhornRegroup(events);
    expect(ok).toBe(true);
    expect(mc.hp).toBeGreaterThanOrEqual(Math.round(mc.maxHp * 0.85) - 1);
    expect(healer.hp).toBeGreaterThanOrEqual(Math.round(healer.maxHp * 0.85) - 1);
    expect(engine.hardcore.resurrectionSicknessTicks).toBe(0);
    expect(events.some((e) => e.type === 'HEAL' && e.targetId === mc.id)).toBe(true);

    if (aliveEnemy) {
      const tank = engine.party.find((u) => u.role === 'TANK') ?? mc;
      expect(aliveEnemy.currentTargetId).toBe(tank.id);
      expect(aliveEnemy.threatTable[tank.id]).toBeGreaterThanOrEqual(500);
    }
  });
});
