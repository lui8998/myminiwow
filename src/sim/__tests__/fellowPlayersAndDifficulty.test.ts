import { describe, expect, it } from 'vitest';
import { CombatEngine } from '../combatEngine';
import type { SimEvent } from '../types';

describe('Simulated Fellow Players & Tactical Combat Threat Pressure', () => {
  it('defaults to SEMI_AUTO control mode and populates 5 live fellow adventurers with guild tags', () => {
    const engine = new CombatEngine(101);
    const snap = engine.getSnapshot();

    expect(snap.manualControl.controlMode).toBe('SEMI_AUTO');
    expect(snap.fellowRealm.players.length).toBe(5);
    expect(snap.fellowRealm.onlineCount).toBeGreaterThanOrEqual(30);
    expect(snap.fellowRealm.chat.length).toBeGreaterThan(0);
    for (const fp of snap.fellowRealm.players) {
      expect(fp.name.length).toBeGreaterThan(0);
      expect(fp.guild.length).toBeGreaterThan(0);
    }
  });

  it('fellow adventurers respond to realm chat heal calls and immediately assist injured party members', () => {
    const engine = new CombatEngine(202);
    const tank = engine.party[0];
    tank.hp = Math.round(tank.maxHp * 0.5);
    const hpBefore = tank.hp;

    const events: SimEvent[] = [];
    const initialChatLen = engine.getSnapshot().fellowRealm.chat.length;

    engine.sendRealmChat('残血求奶! 快来帮忙抬血!', events);

    const snapAfter = engine.getSnapshot();
    expect(snapAfter.fellowRealm.chat.length).toBeGreaterThanOrEqual(initialChatLen + 2);
    expect(tank.hp).toBeGreaterThan(hpBefore);
    expect(events.some((e) => e.type === 'FELLOW_ASSIST')).toBe(true);
  });

  it('calling a fellow adventurer for assist deals damage to active enemies or restores allies', () => {
    const engine = new CombatEngine(303);
    for (let i = 0; i < 15; i++) engine.tick();

    const events: SimEvent[] = [];
    engine.callFellowAssist(undefined, events);

    expect(events.some((e) => e.type === 'FELLOW_ASSIST')).toBe(true);
    const snap = engine.getSnapshot();
    const assisting = snap.fellowRealm.players.some((p) => p.activity === 'ASSISTING');
    expect(assisting).toBe(true);
  });

  it('5-man combat applies meaningful incoming damage and spawns dodgeable hazards within 15 seconds', () => {
    const engine = new CombatEngine(404);
    let minPartyHpRatio = 1;
    let sawHazard = false;

    for (let t = 0; t < 150; t++) {
      engine.tick();
      const snap = engine.getSnapshot();
      if (snap.tactical.hazards.length > 0) {
        sawHazard = true;
      }
      for (const h of snap.party) {
        const ratio = h.hp / Math.max(1, h.maxHp);
        if (ratio < minPartyHpRatio) minPartyHpRatio = ratio;
      }
    }

    expect(sawHazard).toBe(true);
    expect(minPartyHpRatio).toBeLessThan(0.85);
  });
});
