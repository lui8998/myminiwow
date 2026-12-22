import { NAMED_BOSS_DROPS } from './data/zones';
import { SeededRNG } from './rng';
import type {
  AutoSalvageThreshold,
  ClassId,
  EquipSlot,
  GeneratedItem,
  PrimaryStats,
  Rarity,
} from './types';

export const RARITY_ORDER: Record<Rarity, number> = {
  POOR: 0,
  COMMON: 1,
  UNCOMMON: 2,
  RARE: 3,
  EPIC: 4,
  LEGENDARY: 5,
};

export const RARITY_COLORS: Record<Rarity, string> = {
  POOR: '#9d9d9d',
  COMMON: '#ffffff',
  UNCOMMON: '#1eff00',
  RARE: '#0070dd',
  EPIC: '#a335ee',
  LEGENDARY: '#ff8000',
};

export const ALL_EQUIP_SLOTS: EquipSlot[] = [
  'MainHand',
  'OffHand',
  'Head',
  'Shoulders',
  'Cloak',
  'Chest',
  'Hands',
  'Waist',
  'Legs',
  'Feet',
  'Ring',
  'Trinket',
];

const SLOTS: EquipSlot[] = ALL_EQUIP_SLOTS;

const UNCOMMON_SUFFIXES: Array<{
  name: string;
  stats: Array<keyof PrimaryStats>;
  preferredClasses: ClassId[];
}> = [
  { name: 'of the Bear', stats: ['stamina', 'strength'], preferredClasses: ['VANGUARD', 'DAWNBRINGER'] },
  { name: 'of the Owl', stats: ['intellect', 'spirit'], preferredClasses: ['CLERIC', 'ARCANIST', 'DAWNBRINGER'] },
  { name: 'of the Tiger', stats: ['agility', 'strength'], preferredClasses: ['SHADOWBLADE', 'WILDSTALKER', 'VANGUARD'] },
  { name: 'of the Eagle', stats: ['stamina', 'intellect'], preferredClasses: ['ARCANIST', 'CLERIC', 'DAWNBRINGER'] },
  { name: 'of the Falcon', stats: ['agility', 'stamina'], preferredClasses: ['WILDSTALKER', 'SHADOWBLADE'] },
];

const BASE_NAMES_BY_SLOT: Record<
  EquipSlot,
  Array<{ name: string; style: GeneratedItem['visualStyle']; preferredClasses: ClassId[] }>
> = {
  MainHand: [
    { name: 'Broadblade', style: 'SWORD', preferredClasses: ['VANGUARD', 'DAWNBRINGER'] },
    { name: 'Runed Stave', style: 'STAFF', preferredClasses: ['ARCANIST', 'CLERIC'] },
    { name: 'Nightsteel Dirk', style: 'DAGGER', preferredClasses: ['SHADOWBLADE'] },
    { name: 'Dawnbreaker Hammer', style: 'MACE', preferredClasses: ['DAWNBRINGER', 'CLERIC', 'VANGUARD'] },
    { name: 'Silverpine Longbow', style: 'BOW', preferredClasses: ['WILDSTALKER'] },
  ],
  OffHand: [
    { name: 'Kite Bulwark', style: 'SHIELD', preferredClasses: ['VANGUARD', 'DAWNBRINGER'] },
    { name: 'Luminous Libram', style: 'TRINKET', preferredClasses: ['DAWNBRINGER', 'CLERIC', 'ARCANIST'] },
    { name: 'Parrying Stiletto', style: 'DAGGER', preferredClasses: ['SHADOWBLADE'] },
    { name: 'Ranger Quiver', style: 'TRINKET', preferredClasses: ['WILDSTALKER'] },
  ],
  Head: [
    { name: 'Ironcrest Helm', style: 'ARMOR', preferredClasses: ['VANGUARD', 'DAWNBRINGER'] },
    { name: 'Sunweave Cowl', style: 'ARMOR', preferredClasses: ['CLERIC', 'ARCANIST'] },
    { name: 'Shadowstalker Hood', style: 'ARMOR', preferredClasses: ['SHADOWBLADE', 'WILDSTALKER'] },
  ],
  Shoulders: [
    { name: 'Lioncrest Pauldrons', style: 'ARMOR', preferredClasses: ['VANGUARD', 'DAWNBRINGER'] },
    { name: 'Mooncloth Mantle', style: 'ARMOR', preferredClasses: ['CLERIC', 'ARCANIST'] },
    { name: 'Outrider Spaulders', style: 'ARMOR', preferredClasses: ['SHADOWBLADE', 'WILDSTALKER'] },
  ],
  Cloak: [
    { name: 'Royal Guard Cloak', style: 'ARMOR', preferredClasses: ['VANGUARD', 'DAWNBRINGER'] },
    { name: 'Starweaver Drape', style: 'ARMOR', preferredClasses: ['CLERIC', 'ARCANIST'] },
    { name: 'Mistwalker Cape', style: 'ARMOR', preferredClasses: ['SHADOWBLADE', 'WILDSTALKER'] },
  ],
  Chest: [
    { name: 'Bastion Breastplate', style: 'ARMOR', preferredClasses: ['VANGUARD', 'DAWNBRINGER'] },
    { name: 'Starlight Vestments', style: 'ARMOR', preferredClasses: ['CLERIC', 'ARCANIST'] },
    { name: 'Duskhide Tunic', style: 'ARMOR', preferredClasses: ['SHADOWBLADE', 'WILDSTALKER'] },
  ],
  Hands: [
    { name: 'Steelgrip Gauntlets', style: 'ARMOR', preferredClasses: ['VANGUARD', 'DAWNBRINGER'] },
    { name: 'Spellweaver Gloves', style: 'ARMOR', preferredClasses: ['CLERIC', 'ARCANIST'] },
    { name: 'Quickstrike Grips', style: 'ARMOR', preferredClasses: ['SHADOWBLADE', 'WILDSTALKER'] },
  ],
  Waist: [
    { name: 'Ironclad Girdle', style: 'ARMOR', preferredClasses: ['VANGUARD', 'DAWNBRINGER'] },
    { name: 'Acolyte Sash', style: 'ARMOR', preferredClasses: ['CLERIC', 'ARCANIST'] },
    { name: 'Tracker Belt', style: 'ARMOR', preferredClasses: ['SHADOWBLADE', 'WILDSTALKER'] },
  ],
  Legs: [
    { name: 'Vanguard Greaves', style: 'ARMOR', preferredClasses: ['VANGUARD', 'DAWNBRINGER'] },
    { name: 'Astral Trousers', style: 'ARMOR', preferredClasses: ['CLERIC', 'ARCANIST'] },
    { name: 'Nightrunner Leggings', style: 'ARMOR', preferredClasses: ['SHADOWBLADE', 'WILDSTALKER'] },
  ],
  Feet: [
    { name: 'Citadel Sabatons', style: 'ARMOR', preferredClasses: ['VANGUARD', 'DAWNBRINGER'] },
    { name: 'Sanctum Slippers', style: 'ARMOR', preferredClasses: ['CLERIC', 'ARCANIST'] },
    { name: 'Silentstep Boots', style: 'ARMOR', preferredClasses: ['SHADOWBLADE', 'WILDSTALKER'] },
  ],
  Ring: [
    {
      name: 'Goldbrook Signet',
      style: 'TRINKET',
      preferredClasses: ['DAWNBRINGER', 'VANGUARD', 'CLERIC', 'ARCANIST', 'SHADOWBLADE', 'WILDSTALKER'],
    },
    {
      name: 'Silverband Ring',
      style: 'TRINKET',
      preferredClasses: ['DAWNBRINGER', 'VANGUARD', 'CLERIC', 'ARCANIST', 'SHADOWBLADE', 'WILDSTALKER'],
    },
  ],
  Trinket: [
    {
      name: 'Sunstone Emblem',
      style: 'TRINKET',
      preferredClasses: ['DAWNBRINGER', 'VANGUARD', 'CLERIC', 'ARCANIST', 'SHADOWBLADE', 'WILDSTALKER'],
    },
    {
      name: 'Runeforged Band',
      style: 'TRINKET',
      preferredClasses: ['DAWNBRINGER', 'VANGUARD', 'CLERIC', 'ARCANIST', 'SHADOWBLADE', 'WILDSTALKER'],
    },
  ],
};

const POOR_PREFIXES = ['Worn', 'Cracked', 'Rusted', 'Tattered'];
const COMMON_PREFIXES = ['Sturdy', 'Tempered', 'Woven', 'Forged'];
const UNCOMMON_PREFIXES = ['Goldbrook', 'Ironcove', 'Gilded', 'Dawnshire'];
const RARE_PREFIXES = ['Highlord’s', 'Runebound', 'Radiant', 'Obsidian'];

let itemCounter = 1;

export function resetItemCounter(start: number = 1): void {
  itemCounter = start;
}

export function shouldAutoSalvage(item: GeneratedItem, threshold: AutoSalvageThreshold): boolean {
  if (threshold === 'NONE') return false;
  return RARITY_ORDER[item.rarity] <= RARITY_ORDER[threshold];
}

export function generateLootItem(
  rng: SeededRNG,
  enemyLevel: number,
  options: { isBoss?: boolean; forcedRarity?: Rarity } = {},
): GeneratedItem {
  const ilvl = Math.max(1, enemyLevel);

  let rarity: Rarity;
  if (options.forcedRarity) {
    rarity = options.forcedRarity;
  } else if (options.isBoss) {
    rarity = rng.chance(0.45) ? 'EPIC' : 'RARE';
  } else {
    const roll = rng.next();
    if (roll < 0.03) rarity = 'EPIC';
    else if (roll < 0.14) rarity = 'RARE';
    else if (roll < 0.48) rarity = 'UNCOMMON';
    else if (roll < 0.78) rarity = 'COMMON';
    else rarity = 'POOR';
  }

  if ((options.isBoss || rarity === 'EPIC') && (rarity === 'RARE' || rarity === 'EPIC') && rng.chance(options.isBoss ? 0.9 : 0.45)) {
    const matching = NAMED_BOSS_DROPS.filter((d) => d.rarity === rarity);
    const template = rng.pick(matching.length > 0 ? matching : NAMED_BOSS_DROPS);
    const mult = rarity === 'EPIC' ? 1.55 : 1.25;
    const stats: Partial<PrimaryStats> = {};
    for (const [k, scale] of Object.entries(template.statsScale)) {
      const key = k as keyof PrimaryStats;
      if (key === 'armor') {
        stats.armor = Math.round((14 + ilvl * (scale ?? 1)) * mult);
      } else {
        stats[key] = Math.max(2, Math.round((2 + ilvl * 1.15) * (scale ?? 1) * mult));
      }
    }
    return {
      id: `item-${ilvl}-${itemCounter++}-${rng.int(100, 999)}`,
      name: template.name,
      slot: template.slot,
      rarity: template.rarity,
      itemLevel: ilvl + (rarity === 'EPIC' ? 2 : 1),
      stats,
      weaponDamage: template.baseWeaponDamage
        ? Math.round((template.baseWeaponDamage + ilvl * 3.4) * mult)
        : undefined,
      preferredClasses: template.preferredClasses,
      proc: template.proc,
      goldValue: Math.round((18 + ilvl * 7) * mult),
      dustValue: rarity === 'EPIC' ? 12 + ilvl : 6 + Math.floor(ilvl * 0.7),
      visualStyle: template.visualStyle,
    };
  }

  const slot = rng.pick(SLOTS);
  const baseDef = rng.pick(BASE_NAMES_BY_SLOT[slot]);
  const rarityMult: Record<Rarity, number> = {
    POOR: 0.55,
    COMMON: 0.8,
    UNCOMMON: 1.05,
    RARE: 1.32,
    EPIC: 1.6,
    LEGENDARY: 2.35,
  };

  const budget = Math.max(2, Math.round((2.2 + ilvl * 1.1) * rarityMult[rarity]));
  const stats: Partial<PrimaryStats> = {};
  let name = baseDef.name;
  let suffix: string | undefined;
  let preferredClasses = baseDef.preferredClasses;

  if (rarity === 'POOR') {
    name = `${rng.pick(POOR_PREFIXES)} ${baseDef.name}`;
    stats.stamina = Math.max(1, Math.floor(budget * 0.6));
  } else if (rarity === 'COMMON') {
    name = `${rng.pick(COMMON_PREFIXES)} ${baseDef.name}`;
    stats.stamina = Math.max(1, Math.round(budget * 0.7));
    if (baseDef.preferredClasses.includes('ARCANIST') || baseDef.preferredClasses.includes('CLERIC')) {
      stats.intellect = Math.max(1, Math.round(budget * 0.6));
    } else if (baseDef.preferredClasses.includes('SHADOWBLADE') || baseDef.preferredClasses.includes('WILDSTALKER')) {
      stats.agility = Math.max(1, Math.round(budget * 0.6));
    } else {
      stats.strength = Math.max(1, Math.round(budget * 0.6));
    }
  } else if (rarity === 'UNCOMMON') {
    const suf = rng.pick(UNCOMMON_SUFFIXES);
    suffix = suf.name;
    preferredClasses = suf.preferredClasses;
    name = `${rng.pick(UNCOMMON_PREFIXES)} ${baseDef.name} ${suf.name}`;
    for (const st of suf.stats) {
      stats[st] = Math.max(2, Math.round(budget * 0.82));
    }
  } else {
    const suf = rng.pick(UNCOMMON_SUFFIXES);
    preferredClasses = suf.preferredClasses;
    name = `${rng.pick(RARE_PREFIXES)} ${baseDef.name}`;
    for (const st of suf.stats) {
      stats[st] = Math.max(3, Math.round(budget * 0.92));
    }
    stats.stamina = Math.max(stats.stamina ?? 0, Math.round(budget * 0.75));
  }

  if (
    slot === 'Head' ||
    slot === 'Shoulders' ||
    slot === 'Cloak' ||
    slot === 'Chest' ||
    slot === 'Hands' ||
    slot === 'Waist' ||
    slot === 'Legs' ||
    slot === 'Feet' ||
    slot === 'OffHand'
  ) {
    const armorBase =
      slot === 'OffHand' && baseDef.style === 'SHIELD'
        ? 38
        : slot === 'Chest' || slot === 'Legs'
        ? 22
        : 14;
    stats.armor = Math.round((armorBase + ilvl * 6.5) * rarityMult[rarity]);
  }

  const weaponDamage =
    slot === 'MainHand' ? Math.round((10 + ilvl * 3.1) * rarityMult[rarity]) : undefined;

  return {
    id: `item-${ilvl}-${itemCounter++}-${rng.int(100, 999)}`,
    name,
    slot,
    rarity,
    itemLevel: ilvl,
    stats,
    weaponDamage,
    preferredClasses,
    suffix,
    goldValue: Math.max(2, Math.round((6 + ilvl * 3.5) * rarityMult[rarity])),
    dustValue:
      rarity === 'POOR'
        ? 1
        : rarity === 'COMMON'
        ? 2
        : rarity === 'UNCOMMON'
        ? 4
        : rarity === 'RARE'
        ? 8
        : 14,
    visualStyle: baseDef.style,
  };
}

export function createStarterWeapon(classId: ClassId): GeneratedItem {
  switch (classId) {
    case 'DAWNBRINGER':
      return {
        id: 'starter-db-mh',
        name: 'Squire’s Dawn-Hammer',
        slot: 'MainHand',
        rarity: 'COMMON',
        itemLevel: 1,
        stats: { strength: 3, stamina: 3, intellect: 2 },
        weaponDamage: 12,
        preferredClasses: ['DAWNBRINGER'],
        goldValue: 4,
        dustValue: 1,
        visualStyle: 'MACE',
      };
    case 'VANGUARD':
      return {
        id: 'starter-vg-mh',
        name: 'Recruit’s Broadblade',
        slot: 'MainHand',
        rarity: 'COMMON',
        itemLevel: 1,
        stats: { strength: 3, stamina: 3 },
        weaponDamage: 12,
        preferredClasses: ['VANGUARD'],
        goldValue: 4,
        dustValue: 1,
        visualStyle: 'SWORD',
      };
    case 'CLERIC':
      return {
        id: 'starter-cl-mh',
        name: 'Acolyte’s Dawnmace',
        slot: 'MainHand',
        rarity: 'COMMON',
        itemLevel: 1,
        stats: { intellect: 3, spirit: 3 },
        weaponDamage: 10,
        preferredClasses: ['CLERIC'],
        goldValue: 4,
        dustValue: 1,
        visualStyle: 'MACE',
      };
    case 'ARCANIST':
      return {
        id: 'starter-ar-mh',
        name: 'Apprentice’s Oak Staff',
        slot: 'MainHand',
        rarity: 'COMMON',
        itemLevel: 1,
        stats: { intellect: 4, spirit: 2 },
        weaponDamage: 11,
        preferredClasses: ['ARCANIST'],
        goldValue: 4,
        dustValue: 1,
        visualStyle: 'STAFF',
      };
    case 'SHADOWBLADE':
      return {
        id: 'starter-sb-mh',
        name: 'Initiate’s Twin Dirk',
        slot: 'MainHand',
        rarity: 'COMMON',
        itemLevel: 1,
        stats: { agility: 4, strength: 2 },
        weaponDamage: 12,
        preferredClasses: ['SHADOWBLADE'],
        goldValue: 4,
        dustValue: 1,
        visualStyle: 'DAGGER',
      };
    case 'WILDSTALKER':
      return {
        id: 'starter-ws-mh',
        name: 'Goldbrook Ashwood Bow',
        slot: 'MainHand',
        rarity: 'COMMON',
        itemLevel: 1,
        stats: { agility: 4, stamina: 2 },
        weaponDamage: 12,
        preferredClasses: ['WILDSTALKER'],
        goldValue: 4,
        dustValue: 1,
        visualStyle: 'BOW',
      };
  }
}

export function createStarterShield(): GeneratedItem {
  return {
    id: 'starter-vg-oh',
    name: 'Oaken Kite Shield',
    slot: 'OffHand',
    rarity: 'COMMON',
    itemLevel: 1,
    stats: { stamina: 3, armor: 55 },
    preferredClasses: ['VANGUARD', 'DAWNBRINGER'],
    goldValue: 4,
    dustValue: 1,
    visualStyle: 'SHIELD',
  };
}

/**
 * Equips every newly enlisted hero in a complete, dignified 12-slot Goldbrook Guard
 * Starter Uniform so heroes NEVER enter combat bare-chested or naked, while keeping
 * Lv 1 offensive TTK strictly authentic.
 */
export function createStarterUniform(classId: ClassId): Partial<Record<EquipSlot, GeneratedItem>> {
  const isPlate = classId === 'DAWNBRINGER' || classId === 'VANGUARD';
  const isCloth = classId === 'CLERIC' || classId === 'ARCANIST';
  const armorTier = isPlate ? 12 : isCloth ? 5 : 8;

  const offHand: GeneratedItem = isPlate
    ? createStarterShield()
    : isCloth
    ? {
        id: `starter-${classId}-oh`,
        name: 'Novice Luminous Libram',
        slot: 'OffHand',
        rarity: 'COMMON',
        itemLevel: 1,
        stats: { spirit: 2, stamina: 1 },
        preferredClasses: [classId],
        goldValue: 3,
        dustValue: 1,
        visualStyle: 'TRINKET',
      }
    : {
        id: `starter-${classId}-oh`,
        name: classId === 'WILDSTALKER' ? 'Recruit Ranger Quiver' : 'Recruit Parrying Stiletto',
        slot: 'OffHand',
        rarity: 'COMMON',
        itemLevel: 1,
        stats: { stamina: 1, armor: 8 },
        preferredClasses: [classId],
        goldValue: 3,
        dustValue: 1,
        visualStyle: classId === 'WILDSTALKER' ? 'TRINKET' : 'DAGGER',
      };

  const makePiece = (
    slot: EquipSlot,
    name: string,
    stats: Partial<PrimaryStats>,
    visualStyle: GeneratedItem['visualStyle'] = 'ARMOR',
  ): GeneratedItem => ({
    id: `starter-${classId.toLowerCase()}-${slot.toLowerCase()}`,
    name,
    slot,
    rarity: 'COMMON',
    itemLevel: 1,
    stats,
    preferredClasses: [classId],
    goldValue: 3,
    dustValue: 1,
    visualStyle,
  });

  return {
    MainHand: createStarterWeapon(classId),
    OffHand: offHand,
    Head: makePiece(
      'Head',
      isPlate ? 'Recruit Ironcrest Helm' : isCloth ? 'Apprentice Sunweave Cowl' : 'Recruit Shadowstalker Hood',
      { stamina: 1, armor: armorTier },
    ),
    Shoulders: makePiece(
      'Shoulders',
      isPlate ? 'Recruit Lioncrest Pauldrons' : isCloth ? 'Apprentice Mooncloth Mantle' : 'Recruit Outrider Spaulders',
      { stamina: 1, armor: armorTier },
    ),
    Cloak: makePiece(
      'Cloak',
      isPlate ? 'Recruit Royal Guard Cloak' : isCloth ? 'Apprentice Starweaver Drape' : 'Recruit Mistwalker Cape',
      { stamina: 1, armor: Math.round(armorTier * 0.7) },
    ),
    Chest: makePiece(
      'Chest',
      isPlate ? 'Recruit Bastion Breastplate' : isCloth ? 'Apprentice Starlight Vestments' : 'Recruit Duskhide Tunic',
      { stamina: 2, armor: Math.round(armorTier * 1.5) },
    ),
    Hands: makePiece(
      'Hands',
      isPlate ? 'Recruit Steelgrip Gauntlets' : isCloth ? 'Apprentice Spellweaver Gloves' : 'Recruit Quickstrike Grips',
      { stamina: 1, armor: Math.round(armorTier * 0.85) },
    ),
    Waist: makePiece(
      'Waist',
      isPlate ? 'Recruit Ironclad Girdle' : isCloth ? 'Apprentice Acolyte Sash' : 'Recruit Tracker Belt',
      { stamina: 1, armor: Math.round(armorTier * 0.8) },
    ),
    Legs: makePiece(
      'Legs',
      isPlate ? 'Recruit Vanguard Greaves' : isCloth ? 'Apprentice Astral Trousers' : 'Recruit Nightrunner Leggings',
      { stamina: 2, armor: Math.round(armorTier * 1.3) },
    ),
    Feet: makePiece(
      'Feet',
      isPlate ? 'Recruit Citadel Sabatons' : isCloth ? 'Apprentice Sanctum Slippers' : 'Recruit Silentstep Boots',
      { stamina: 1, armor: Math.round(armorTier * 0.9) },
    ),
    Ring: makePiece('Ring', 'Recruit Goldbrook Signet', { stamina: 1, spirit: 1 }, 'TRINKET'),
    Trinket: makePiece('Trinket', 'Novice Sunstone Emblem', { stamina: 1, armor: 8 }, 'TRINKET'),
  };
}
