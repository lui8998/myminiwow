import type { Rarity, SimSnapshot, UnitState } from '../types';

const RARITY_POWER_WEIGHT: Record<Rarity, number> = {
  POOR: 0.9,
  COMMON: 1.05,
  UNCOMMON: 1.32,
  RARE: 1.72,
  EPIC: 2.3,
  LEGENDARY: 3.15,
};

export function computeHeroCombatPower(hero: UnitState): number {
  const cs = hero.computedStats ?? hero.baseStats;
  const baseStats =
    hero.level * 125 +
    hero.maxHp * 0.48 +
    (cs.strength + cs.agility + cs.intellect + cs.stamina + cs.spirit) * 14 +
    cs.armor * 2.2 +
    (hero.weaponDamage ?? 0) * 6.5;

  let gearScore = 0;
  for (const item of Object.values(hero.equipment)) {
    if (!item) continue;
    const rarityMul = RARITY_POWER_WEIGHT[item.rarity] ?? 1;
    const upgradeMul = 1 + (item.upgradeLevel ?? 0) * 0.14;
    const enchantBonus = item.enchantId ? 140 : 0;
    gearScore += item.itemLevel * 18 * rarityMul * upgradeMul + enchantBonus;
  }

  const talentRanks = Object.values(hero.talents ?? {}).reduce((sum, r) => sum + (r || 0), 0);
  const talentScore = talentRanks * 115;

  return Math.max(100, Math.round(baseStats + gearScore + talentScore));
}

/**
 * Computes the authentic 5-Man Warband Total Combat Power ("总战力") from all 5 heroes'
 * stats, gear item levels & rarities, talents, Dwarven Steam War-Rig upgrades, and Royal Stables/Pets.
 */
export function computePartyCombatPower(
  snapshot: Pick<SimSnapshot, 'party' | 'warRig' | 'mountsAndPets' | 'guild'>,
): number {
  let total = 0;
  for (const hero of snapshot.party) {
    total += computeHeroCombatPower(hero);
  }

  // Dwarven Steam War-Rig chassis & cannon tier contribution
  if (snapshot.warRig?.upgrades) {
    const rigTierSum = Object.values(snapshot.warRig.upgrades).reduce(
      (s: number, v: number) => s + (v || 0),
      0,
    );
    total += rigTierSum * 240;
  }

  // Royal Stables mount barding & Guardian Pet evolution contribution
  if (snapshot.mountsAndPets) {
    const bardingSum = Object.values(snapshot.mountsAndPets.stables.barding ?? {}).reduce(
      (s: number, v: number) => s + (v || 0),
      0,
    );
    const petStage = snapshot.mountsAndPets.pet.stage ?? 1;
    const petLevel = snapshot.mountsAndPets.pet.level ?? 1;
    total += bardingSum * 195 + petStage * 320 + petLevel * 45;
  }

  // Guild level & perks bonus
  if (snapshot.guild) {
    total += (snapshot.guild.level ?? 1) * 180;
  }

  return Math.max(500, Math.round(total));
}
