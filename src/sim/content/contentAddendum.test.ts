import { describe, expect, it } from 'vitest';
import { SOD_ENGRAVINGS } from './engravings';
import { matchRuneword, RUNE_STONES, RUNEWORDS } from './runewords';
import { LEGENDARY_WEAPON_CHAINS } from './legendaryQuests';

describe('SPEC_CONTENT_ADDENDUM — Engravings, Runewords & Legendary Chains', () => {
  it('18 SoD cross-role engravings cover all 6 classes across 3 slots', () => {
    expect(SOD_ENGRAVINGS.length).toBe(18);
    const byClass = new Map<string, Set<string>>();
    for (const e of SOD_ENGRAVINGS) {
      const slots = byClass.get(e.classId) ?? new Set<string>();
      slots.add(e.slot);
      byClass.set(e.classId, slots);
    }
    expect(byClass.size).toBe(6);
    for (const [, slots] of byClass.entries()) {
      expect(slots.size).toBe(3);
    }
  });

  it('12 Runewords enforce Diablo II strict white/superior base + exact rune order', () => {
    expect(RUNE_STONES.length).toBe(12);
    expect(RUNEWORDS.length).toBe(12);

    // Valid Enigma on 3-socket Superior Chest
    const enigma = matchRuneword('SUPERIOR', 'CHEST_ARMOR', 3, ['JAH', 'TIR', 'UM']);
    expect(enigma?.id).toBe('RW_ENIGMA_ARCHMAGE_PLATE');

    // Epic chest cannot trigger Enigma
    expect(matchRuneword('EPIC', 'CHEST_ARMOR', 3, ['JAH', 'TIR', 'UM'])).toBeNull();

    // Wrong slot (Shield) cannot trigger Enigma
    expect(matchRuneword('COMMON', 'SHIELD', 3, ['JAH', 'TIR', 'UM'])).toBeNull();

    // Valid Faith on 4-socket Bow
    const faith = matchRuneword('COMMON', 'BOW', 4, ['OHM', 'JAH', 'UM', 'SOL']);
    expect(faith?.id).toBe('RW_FAITH_WIND_BOW');
  });

  it('2 Legendary Weapon quest chains have complete 3-step progression and procs', () => {
    expect(LEGENDARY_WEAPON_CHAINS.length).toBe(2);
    for (const chain of LEGENDARY_WEAPON_CHAINS) {
      expect(chain.steps.length).toBe(3);
      expect(chain.finalWeaponStats.dps).toBeGreaterThan(100);
      expect(chain.finalWeaponStats.legendaryProc.procChanceOnHit).toBeGreaterThan(0.15);
    }
  });
});
