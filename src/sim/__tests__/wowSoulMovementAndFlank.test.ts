import { describe, expect, it } from 'vitest';
import { CombatEngine } from '../combatEngine';

describe('WoW Soul Movement, Hold-Ground & Backstab Flanking', () => {
  it('lets MC move immediately via WASD, keep attacking while circling, and hold position on release', () => {
    const engine = new CombatEngine(20260701);
    const mc = engine.party.find((u) => u.isMainCharacter)!;
    const enemy = engine.enemies[0];
    expect(mc).toBeDefined();
    expect(enemy).toBeDefined();

    // Place MC within melee range of enemy, then strafe sideways while swinging
    enemy.pos = { x: 2.0, z: 0.0 };
    mc.pos = { x: 0.5, z: 0.0 };
    mc.autoAttackTimerTicks = 0;

    // Hold 'S' (+z) strafe while staying within melee range for several ticks
    engine.setMoveInput(0, 1);
    let meleeEventsWhileMoving = 0;
    for (let i = 0; i < 6; i++) {
      const evs = engine.tick();
      meleeEventsWhileMoving += evs.filter(
        (e) => e.type === 'DAMAGE' && e.sourceId === mc.id,
      ).length;
    }

    // MC moved immediately along +Z AND kept swinging melee/instant skills while moving
    expect(mc.pos.z).toBeGreaterThan(1.2);
    expect(meleeEventsWhileMoving).toBeGreaterThanOrEqual(1);

    // Release WASD -> MC must anchor at mcHoldPos and NEVER drift back into enemy/fire!
    engine.setMoveInput(0, 0);
    const anchoredX = mc.pos.x;
    const anchoredZ = mc.pos.z;
    expect(engine.mcHoldPos).not.toBeNull();

    for (let i = 0; i < 20; i++) {
      engine.tick();
    }
    expect(Math.hypot(mc.pos.x - anchoredX, mc.pos.z - anchoredZ)).toBeLessThan(0.05);

    // Explicitly re-selecting FULL_IDLE hands steering back to auto-AI
    engine.setControlMode('FULL_IDLE');
    expect(engine.mcHoldPos).toBeNull();
  });

  it('supports expanded +-16.5 click-to-move tactical arena and holds position on arrival', () => {
    const engine = new CombatEngine(20260702);
    const mc = engine.party.find((u) => u.isMainCharacter)!;

    engine.setMoveTarget(13.2, -11.4);
    for (let i = 0; i < 60; i++) {
      engine.tick();
    }

    // Reached beyond legacy +-8.8 box and holds planted at destination
    expect(mc.pos.x).toBeGreaterThan(12.5);
    expect(mc.pos.z).toBeLessThan(-10.5);

    const settledX = mc.pos.x;
    const settledZ = mc.pos.z;
    for (let i = 0; i < 15; i++) {
      engine.tick();
    }
    expect(Math.hypot(mc.pos.x - settledX, mc.pos.z - settledZ)).toBeLessThan(0.05);
  });

  it('awards +15% physical flanking/backstab bonus when striking behind an enemy', () => {
    const measureHit = (behind: boolean): number => {
      const engine = new CombatEngine(999111);
      // Freeze companions & strip randomness variance via identical seed
      const mc = engine.party.find((u) => u.isMainCharacter)!;
      const enemy = engine.enemies[0];
      enemy.hp = 10000;
      enemy.maxHp = 10000;
      enemy.pos = { x: 0, z: 0 };
      enemy.facing = 0; // Facing +Z

      // Front = +Z (0, 1.5), Behind = -Z (0, -1.5)
      mc.pos = behind ? { x: 0, z: -1.5 } : { x: 0, z: 1.5 };
      engine.mcHoldPos = { ...mc.pos };

      // Invoke private applyDamage cleanly via deterministic single physical hit
      const events: ReturnType<CombatEngine['tick']> = [];
      (
        engine as unknown as {
          applyDamage: (
            a: typeof mc,
            v: typeof enemy,
            amt: number,
            sid: string,
            sn: string,
            sch: 'PHYSICAL',
            crit: boolean,
            tm: number,
            bt: number,
            aoe: boolean,
            ev: typeof events,
          ) => void;
        }
      ).applyDamage(mc, enemy, 100, 'test_strike', 'Test Strike', 'PHYSICAL', false, 1, 0, false, events);

      const dmgEv = events.find((e) => e.type === 'DAMAGE');
      return dmgEv && dmgEv.type === 'DAMAGE' ? dmgEv.amount : 0;
    };

    const frontDmg = measureHit(false);
    const backDmg = measureHit(true);
    expect(frontDmg).toBe(100);
    expect(backDmg).toBe(115);
  });
});
