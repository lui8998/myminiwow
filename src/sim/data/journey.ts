import type { EquipSlot, FactionId, PrimaryStats, Rarity, ClassId } from '../types';

export interface QuestRewardItemDef {
  name: string;
  slot: EquipSlot;
  rarity: Rarity;
  itemLevel: number;
  weaponDamage?: number;
  stats: Partial<PrimaryStats>;
  preferredClasses?: ClassId[];
  visualStyle?: 'SWORD' | 'SHIELD' | 'STAFF' | 'DAGGER' | 'MACE' | 'BOW' | 'ARMOR' | 'TRINKET';
}

export interface QuestDef {
  id: string;
  actNumber?: 1 | 2 | 3 | 4;
  chapter: number;
  titleEn: string;
  titleZh: string;
  giverEn: string;
  giverZh: string;
  loreEn: string;
  loreZh: string;
  objectiveEn: string;
  objectiveZh: string;
  kind: 'KILL_IN_ZONE' | 'CLEAR_DUNGEON' | 'REACH_LEVEL' | 'EQUIP_UPGRADE';
  targetZoneId?: string;
  targetDungeonId?: string;
  requiredCount: number;
  rewardXp: number;
  rewardGold: number;
  rewardDust: number;
  rewardFactionId: FactionId;
  rewardRep: number;
  rewardItem?: QuestRewardItemDef;
  rewardChoices?: QuestRewardItemDef[];
}

export interface EnchantDef {
  id: string;
  goldCost: number;
  dustCost: number;
  glowHex: string;
  stats: Partial<PrimaryStats>;
}

export interface FlaskDef {
  id: string;
  goldCost: number;
  dustCost: number;
  durationTicks: number; // 6000 ticks = 10 minutes
  maxHpPct?: number;
  armorPct?: number;
  damagePct?: number;
  healPct?: number;
  critPct?: number;
  xpGoldPct?: number;
}

export interface FactionDef {
  id: FactionId;
  zones: string[];
  dungeons: string[];
  color: string;
}

export interface FactionRelicDef {
  id: string;
  factionId: FactionId;
  requiredRep: number;
  goldCost: number;
  dustCost: number;
  name: string;
  slot: EquipSlot;
  rarity: Rarity;
  itemLevel: number;
  weaponDamage?: number;
  stats: Partial<PrimaryStats>;
  preferredClasses?: ClassId[];
  visualStyle: 'SWORD' | 'SHIELD' | 'STAFF' | 'DAGGER' | 'MACE' | 'BOW' | 'ARMOR' | 'TRINKET';
  proc: {
    id: string;
    chance: number;
    description: string;
    triggerSkillId?: string;
    bonusSkillId?: string;
    threatBonusPct?: number;
    critBonusPct?: number;
  };
}

export const FACTIONS: FactionDef[] = [
  {
    id: 'sunspire_vanguard',
    zones: ['sunspire_woods', 'westfall_plains'],
    dungeons: ['irondeep_mines'],
    color: '#f0d078',
  },
  {
    id: 'emerald_expedition',
    zones: ['stranglethorn_wilds'],
    dungeons: ['sunken_ziggurat'],
    color: '#4ade80',
  },
  {
    id: 'ironforge_hearthguard',
    zones: ['frostpeak_crags'],
    dungeons: ['frostcrown_sanctum'],
    color: '#60a5fa',
  },
  {
    id: 'argent_dawnblade',
    zones: ['ashen_wastes', 'dragonspine_citadel'],
    dungeons: ['molten_sanctum'],
    color: '#c084fc',
  },
];

export interface StandingInfo {
  standing: 'Neutral' | 'Friendly' | 'Honored' | 'Revered' | 'Exalted';
  current: number;
  nextThreshold: number;
  pct: number;
}

export function getStandingFromRep(rep: number): StandingInfo {
  if (rep >= 1500) {
    return { standing: 'Exalted', current: rep, nextThreshold: 1500, pct: 100 };
  }
  if (rep >= 800) {
    return { standing: 'Revered', current: rep - 800, nextThreshold: 700, pct: ((rep - 800) / 700) * 100 };
  }
  if (rep >= 350) {
    return { standing: 'Honored', current: rep - 350, nextThreshold: 450, pct: ((rep - 350) / 450) * 100 };
  }
  if (rep >= 100) {
    return { standing: 'Friendly', current: rep - 100, nextThreshold: 250, pct: ((rep - 100) / 250) * 100 };
  }
  return { standing: 'Neutral', current: rep, nextThreshold: 100, pct: (rep / 100) * 100 };
}

export function getFactionForZone(zoneId: string): FactionId {
  const f = FACTIONS.find((fac) => fac.zones.includes(zoneId));
  return f ? f.id : 'sunspire_vanguard';
}

export function getFactionForDungeon(dungeonId: string): FactionId {
  const f = FACTIONS.find((fac) => fac.dungeons.includes(dungeonId));
  return f ? f.id : 'sunspire_vanguard';
}

export const WEAPON_ENCHANTS: EnchantDef[] = [
  {
    id: 'enchant_crusader',
    goldCost: 85,
    dustCost: 15,
    glowHex: '#f59e0b',
    stats: { strength: 18, stamina: 12 },
  },
  {
    id: 'enchant_spellpower',
    goldCost: 85,
    dustCost: 15,
    glowHex: '#38bdf8',
    stats: { intellect: 22, spirit: 12 },
  },
  {
    id: 'enchant_mongoose',
    goldCost: 95,
    dustCost: 18,
    glowHex: '#4ade80',
    stats: { agility: 22, stamina: 10 },
  },
  {
    id: 'enchant_titan_guard',
    goldCost: 110,
    dustCost: 20,
    glowHex: '#c084fc',
    stats: { stamina: 24, armor: 180 },
  },
];

export const SANCTUARY_FLASKS: FlaskDef[] = [
  {
    id: 'flask_titans',
    goldCost: 60,
    dustCost: 8,
    durationTicks: 6000,
    maxHpPct: 18,
    armorPct: 12,
  },
  {
    id: 'flask_supreme_power',
    goldCost: 75,
    dustCost: 10,
    durationTicks: 6000,
    damagePct: 20,
    healPct: 20,
  },
  {
    id: 'elixir_mongoose',
    goldCost: 65,
    dustCost: 8,
    durationTicks: 6000,
    critPct: 10,
  },
  {
    id: 'inn_feast',
    goldCost: 50,
    dustCost: 4,
    durationTicks: 6000,
    xpGoldPct: 30,
  },
];

export const FACTION_RELICS: FactionRelicDef[] = [
  {
    id: 'relic_sunspire_signet',
    factionId: 'sunspire_vanguard',
    requiredRep: 100,
    goldCost: 180,
    dustCost: 20,
    name: 'Dawnshire Marshal Signet',
    slot: 'Trinket',
    rarity: 'EPIC',
    itemLevel: 18,
    stats: { stamina: 16, strength: 14, armor: 120 },
    preferredClasses: ['VANGUARD', 'DAWNBRINGER'],
    visualStyle: 'TRINKET',
    proc: {
      id: 'proc_sunspire_threat',
      chance: 1.0,
      threatBonusPct: 18,
      description: 'Passive: Increases all threat generated by 18%.',
    },
  },
  {
    id: 'relic_hakkaris_idol',
    factionId: 'emerald_expedition',
    requiredRep: 350,
    goldCost: 420,
    dustCost: 45,
    name: 'Hakkaris Soul-Idol',
    slot: 'Trinket',
    rarity: 'EPIC',
    itemLevel: 32,
    stats: { agility: 24, intellect: 24, stamina: 18 },
    preferredClasses: ['SHADOWBLADE', 'WILDSTALKER', 'ARCANIST', 'CLERIC'],
    visualStyle: 'TRINKET',
    proc: {
      id: 'proc_soul_idol',
      chance: 1.0,
      critBonusPct: 7,
      description: 'Passive: +7% Critical Strike chance across all attacks and spells.',
    },
  },
  {
    id: 'relic_ironforge_aegis',
    factionId: 'ironforge_hearthguard',
    requiredRep: 350,
    goldCost: 680,
    dustCost: 65,
    name: 'Ironforge Runed Aegis',
    slot: 'OffHand',
    rarity: 'EPIC',
    itemLevel: 44,
    stats: { stamina: 38, strength: 22, armor: 460 },
    preferredClasses: ['VANGUARD', 'DAWNBRINGER'],
    visualStyle: 'SHIELD',
    proc: {
      id: 'proc_ironforge_threat',
      chance: 1.0,
      threatBonusPct: 20,
      description: 'Passive: Increases all threat generated by 20%.',
    },
  },
  {
    id: 'relic_dawnblade_staff',
    factionId: 'argent_dawnblade',
    requiredRep: 800,
    goldCost: 1200,
    dustCost: 110,
    name: 'Argent Dawnblade Greatstaff',
    slot: 'MainHand',
    rarity: 'EPIC',
    itemLevel: 60,
    weaponDamage: 88,
    stats: { intellect: 56, spirit: 34, stamina: 32 },
    preferredClasses: ['ARCANIST', 'CLERIC'],
    visualStyle: 'STAFF',
    proc: {
      id: 'proc_dawnblade_pyro',
      triggerSkillId: 'fireball',
      chance: 0.22,
      bonusSkillId: 'pyroblast',
      description: '22% chance on Fireball cast to hurl an instant free Pyroblast.',
    },
  },
];

export const CAMPAIGN_QUESTS: QuestDef[] = [
  {
    id: 'q_01_sunspire_patrol',
    actNumber: 1,
    chapter: 1,
    titleEn: 'A Threat to Goldbrook Abbey',
    titleZh: '金溪修道院之危',
    giverEn: 'Marshal Rowan',
    giverZh: '罗文元帅',
    loreEn:
      'Greetings, Champion. Timber wolves and crimson-scarfed briar raiders have grown bold along the Goldbrook cobblestone road, cutting off supply wagons bound for the Abbey.\n\nTake your five-hero warband into the sunlit glade, drive back twelve raiders, and return to me. Our quartermaster has set aside three forged arms—choose whichever best suits your calling.',
    loreZh:
      '向你致敬，勇士。森林恶狼与荆棘掠夺者正沿着金溪镇的石板路逼近修道院，劫掠了多支补给车队。\n\n率领你的五人战团肃清林间要道上的十二名敌人，然后回到此处复命。军需官已备好三件精良武装，任君挑选其一。',
    objectiveEn: 'Defeat 12 foes in Goldbrook Shire',
    objectiveZh: '在金溪镇林地击败 12 名敌人',
    kind: 'KILL_IN_ZONE',
    targetZoneId: 'sunspire_woods',
    requiredCount: 12,
    rewardXp: 360,
    rewardGold: 90,
    rewardDust: 12,
    rewardFactionId: 'sunspire_vanguard',
    rewardRep: 80,
    rewardItem: {
      name: 'Goldbrook Marshal Broadsword',
      slot: 'MainHand',
      rarity: 'RARE',
      itemLevel: 8,
      weaponDamage: 22,
      stats: { strength: 8, stamina: 9 },
      preferredClasses: ['VANGUARD', 'DAWNBRINGER'],
      visualStyle: 'SWORD',
    },
    rewardChoices: [
      {
        name: 'Goldbrook Marshal Broadsword',
        slot: 'MainHand',
        rarity: 'RARE',
        itemLevel: 8,
        weaponDamage: 22,
        stats: { strength: 8, stamina: 9 },
        preferredClasses: ['VANGUARD', 'DAWNBRINGER'],
        visualStyle: 'SWORD',
      },
      {
        name: 'Abbey Lantern Greatstaff',
        slot: 'MainHand',
        rarity: 'RARE',
        itemLevel: 8,
        weaponDamage: 18,
        stats: { intellect: 9, spirit: 8, stamina: 6 },
        preferredClasses: ['ARCANIST', 'CLERIC'],
        visualStyle: 'STAFF',
      },
      {
        name: 'Shire-Watcher Recurve Bow',
        slot: 'MainHand',
        rarity: 'RARE',
        itemLevel: 8,
        weaponDamage: 23,
        stats: { agility: 10, stamina: 7 },
        preferredClasses: ['WILDSTALKER', 'SHADOWBLADE'],
        visualStyle: 'BOW',
      },
    ],
  },
  {
    id: 'q_02_irondeep_key',
    actNumber: 1,
    chapter: 2,
    titleEn: 'Breaching the Ironcove Drydock',
    titleZh: '强攻铁湾船坞矿井',
    giverEn: 'Marshal Rowan',
    giverZh: '罗文元帅',
    loreEn:
      'Our scouts traced the stolen shipments straight into the subterranean Ironcove Mines, where Foreman Kragg and the rogue Archmage Vaelen are building an armored juggernaut.\n\nEnsure your Interrupt Gambits—or your manual Rebuke/Kick—are ready when Kragg roars. Clear the dungeon and shatter their syndicate!',
    loreZh:
      '斥候顺着失窃矿石的踪迹找到了地下的铁湾矿井，工头克拉格与堕落大法师维伦正在那里秘密建造重装铁甲舰。\n\n务必在克拉格施放碎颅怒吼时准备打断技能。攻克地下城，彻底粉碎阴谋！',
    objectiveEn: 'Clear The Ironcove Drydock & Mines (1x)',
    objectiveZh: '通关五人地下城【铁湾船坞矿井】1 次',
    kind: 'CLEAR_DUNGEON',
    targetDungeonId: 'irondeep_mines',
    requiredCount: 1,
    rewardXp: 850,
    rewardGold: 220,
    rewardDust: 28,
    rewardFactionId: 'sunspire_vanguard',
    rewardRep: 160,
    rewardItem: {
      name: 'Runed Astral Staff',
      slot: 'MainHand',
      rarity: 'EPIC',
      itemLevel: 14,
      weaponDamage: 30,
      stats: { intellect: 14, spirit: 10, stamina: 9 },
      preferredClasses: ['ARCANIST', 'CLERIC'],
      visualStyle: 'STAFF',
    },
    rewardChoices: [
      {
        name: 'Runed Astral Staff',
        slot: 'MainHand',
        rarity: 'EPIC',
        itemLevel: 14,
        weaponDamage: 30,
        stats: { intellect: 14, spirit: 10, stamina: 9 },
        preferredClasses: ['ARCANIST', 'CLERIC'],
        visualStyle: 'STAFF',
      },
      {
        name: 'Dawncrest Crusader Maul',
        slot: 'MainHand',
        rarity: 'EPIC',
        itemLevel: 14,
        weaponDamage: 32,
        stats: { strength: 13, stamina: 12, intellect: 8 },
        preferredClasses: ['DAWNBRINGER', 'VANGUARD'],
        visualStyle: 'MACE',
      },
      {
        name: 'Ironcove Twin Fang',
        slot: 'MainHand',
        rarity: 'EPIC',
        itemLevel: 14,
        weaponDamage: 33,
        stats: { agility: 15, strength: 8, stamina: 9 },
        preferredClasses: ['SHADOWBLADE', 'WILDSTALKER'],
        visualStyle: 'DAGGER',
      },
    ],
  },
  {
    id: 'q_03_blacksmith_craft',
    chapter: 3,
    titleEn: 'Tempered in the Forge',
    titleZh: '圣所铁匠的淬炼',
    giverEn: 'Master Smith Gorm',
    giverZh: '锻造大师戈姆',
    loreEn: 'Before marching onto Westfall Plains, visit the Sanctuary Camp and upgrade or enchant a hero’s weapon.',
    loreZh: '在进军西荒原野之前，请前往【圣所营地】铁匠铺为英雄强化或附魔任意一件装备。',
    objectiveEn: 'Upgrade or Enchant 1 item at Sanctuary',
    objectiveZh: '在圣所营地强化或附魔 1 次装备',
    kind: 'EQUIP_UPGRADE',
    requiredCount: 1,
    rewardXp: 680,
    rewardGold: 160,
    rewardDust: 35,
    rewardFactionId: 'sunspire_vanguard',
    rewardRep: 100,
  },
  {
    id: 'q_04_westfall_harvest',
    chapter: 4,
    titleEn: 'Reaping the Frontier',
    titleZh: '西荒麦田的收割者',
    giverEn: 'Scout Captain Hale',
    giverZh: '斥候队长黑尔',
    loreEn: 'Runaway Harvest Golems and Redband Cutthroats hold the golden farms of Westfall Plains. Drive them back.',
    loreZh: '失控的收割傀儡与赤带强盗霸占了西荒原野的金色农场，将他们逐出边疆！',
    objectiveEn: 'Defeat 25 foes in Westfall Plains',
    objectiveZh: '在西荒原野击败 25 名敌人',
    kind: 'KILL_IN_ZONE',
    targetZoneId: 'westfall_plains',
    requiredCount: 25,
    rewardXp: 1650,
    rewardGold: 340,
    rewardDust: 40,
    rewardFactionId: 'sunspire_vanguard',
    rewardRep: 180,
    rewardItem: {
      name: 'Gilded Dirk',
      slot: 'MainHand',
      rarity: 'EPIC',
      itemLevel: 20,
      weaponDamage: 38,
      stats: { agility: 18, strength: 10, stamina: 12 },
      preferredClasses: ['SHADOWBLADE'],
      visualStyle: 'DAGGER',
    },
  },
  {
    id: 'q_05_jungle_expedition',
    chapter: 5,
    titleEn: 'Into the Emerald Canopy',
    titleZh: '深入荆棘密林',
    giverEn: 'Archdruid Lyra',
    giverZh: '大德鲁伊莱拉',
    loreEn: 'Ancient Bloodscale trolls have awakened beneath the canopy of Stranglethorn Wilds. Establish our foothold.',
    loreZh: '古老的血鳞巨魔已在荆棘荒野密林深处苏醒，请开辟我们的前线据点。',
    objectiveEn: 'Defeat 25 foes in Stranglethorn Wilds',
    objectiveZh: '在荆棘荒野击败 25 名敌人',
    kind: 'KILL_IN_ZONE',
    targetZoneId: 'stranglethorn_wilds',
    requiredCount: 25,
    rewardXp: 3400,
    rewardGold: 520,
    rewardDust: 55,
    rewardFactionId: 'emerald_expedition',
    rewardRep: 220,
  },
  {
    id: 'q_06_sunken_ziggurat',
    chapter: 6,
    titleEn: 'Fall of the Serpent Lord',
    titleZh: '蛇神殿的陨落',
    giverEn: 'Archdruid Lyra',
    giverZh: '大德鲁伊莱拉',
    loreEn: 'Enter the Sunken Ziggurat and interrupt Venom Nova before Serpent Lord Hakkaris poisons the entire continent.',
    loreZh: '踏入沉没神庙，及时打断【剧毒新星】，彻底终结蛇神哈卡里斯的邪恶仪式！',
    objectiveEn: 'Clear Sunken Ziggurat (1x)',
    objectiveZh: '通关地下城【沉没神庙】1 次',
    kind: 'CLEAR_DUNGEON',
    targetDungeonId: 'sunken_ziggurat',
    requiredCount: 1,
    rewardXp: 5200,
    rewardGold: 780,
    rewardDust: 75,
    rewardFactionId: 'emerald_expedition',
    rewardRep: 300,
    rewardItem: {
      name: 'Sunforged Chestplate',
      slot: 'Chest',
      rarity: 'EPIC',
      itemLevel: 28,
      stats: { stamina: 26, strength: 16, armor: 290 },
      preferredClasses: ['VANGUARD'],
      visualStyle: 'ARMOR',
    },
  },
  {
    id: 'q_07_frostpeak_ascent',
    chapter: 7,
    titleEn: 'March Across Frostpeak',
    titleZh: '攀登霜峰雪岭',
    giverEn: 'Thane Borin',
    giverZh: '领主博林',
    loreEn: 'The dwarven beacon fires are dying on Frostpeak Crags. Clear the frost giants and ice callers from the mountain pass.',
    loreZh: '霜峰雪岭的矮人烽火即将熄灭，肃清雪道上的霜峰巨人与寒冰唤潮者！',
    objectiveEn: 'Defeat 25 foes in Frostpeak Crags',
    objectiveZh: '在霜峰雪岭击败 25 名敌人',
    kind: 'KILL_IN_ZONE',
    targetZoneId: 'frostpeak_crags',
    requiredCount: 25,
    rewardXp: 7800,
    rewardGold: 1050,
    rewardDust: 90,
    rewardFactionId: 'ironforge_hearthguard',
    rewardRep: 260,
  },
  {
    id: 'q_08_frostcrown_wyrm',
    chapter: 8,
    titleEn: 'Silence the Glacier Wyrm',
    titleZh: '斩断冰川龙息',
    giverEn: 'Thane Borin',
    giverZh: '领主博林',
    loreEn: 'Assault Frostcrown Sanctum and slay Frostmaw the Wyrm. Interrupt its Frost Breath to survive the frozen peak.',
    loreZh: '攻入霜冠圣殿，击杀冰川巨龙霜喉。务必安排打断链破解极寒龙息！',
    objectiveEn: 'Clear Frostcrown Sanctum (1x)',
    objectiveZh: '通关地下城【霜冠圣殿】1 次',
    kind: 'CLEAR_DUNGEON',
    targetDungeonId: 'frostcrown_sanctum',
    requiredCount: 1,
    rewardXp: 11500,
    rewardGold: 1450,
    rewardDust: 120,
    rewardFactionId: 'ironforge_hearthguard',
    rewardRep: 350,
    rewardItem: {
      name: 'Frostmaw Scaleblade',
      slot: 'MainHand',
      rarity: 'EPIC',
      itemLevel: 40,
      weaponDamage: 62,
      stats: { strength: 28, agility: 24, stamina: 26 },
      preferredClasses: ['VANGUARD', 'SHADOWBLADE'],
      visualStyle: 'SWORD',
    },
  },
  {
    id: 'q_09_ashen_vanguard',
    chapter: 9,
    titleEn: 'Through Fire and Ash',
    titleZh: '踏过余烬与灰烬',
    giverEn: 'Highlord Tirion',
    giverZh: '大领主提里奥',
    loreEn: 'Volcanic rifts have torn open the Ashen Wastes. Shatter the Obsidian Golems and prepare for the Molten Sanctum.',
    loreZh: '火山裂谷撕裂了灰烬焦土。粉碎黑曜魔像与炎术师，为进军熔火圣殿开辟通路。',
    objectiveEn: 'Defeat 25 foes in Ashen Wastes',
    objectiveZh: '在灰烬焦土击败 25 名敌人',
    kind: 'KILL_IN_ZONE',
    targetZoneId: 'ashen_wastes',
    requiredCount: 25,
    rewardXp: 15500,
    rewardGold: 1850,
    rewardDust: 145,
    rewardFactionId: 'argent_dawnblade',
    rewardRep: 300,
  },
  {
    id: 'q_10_dragonspine_summit',
    chapter: 10,
    titleEn: 'Crown of Dragonspine',
    titleZh: '登临龙脊之巅',
    giverEn: 'Highlord Tirion',
    giverZh: '大领主提里奥',
    loreEn: 'Only heroes forged in the twilight winds of Dragonspine Citadel can withstand the Firelord’s wrath.',
    loreZh: '唯有在龙脊堡垒的暮光风暴中百战不殆的英雄，方有资格直面炎魔之怒。',
    objectiveEn: 'Defeat 25 foes in Dragonspine Citadel',
    objectiveZh: '在龙脊堡垒击败 25 名敌人',
    kind: 'KILL_IN_ZONE',
    targetZoneId: 'dragonspine_citadel',
    requiredCount: 25,
    rewardXp: 22000,
    rewardGold: 2600,
    rewardDust: 180,
    rewardFactionId: 'argent_dawnblade',
    rewardRep: 360,
  },
  {
    id: 'q_11_level_50_champions',
    chapter: 11,
    titleEn: 'Attunement of Champions',
    titleZh: '传奇团本门任务',
    giverEn: 'Highlord Tirion',
    giverZh: '大领主提里奥',
    loreEn: 'Hone your party to Level 30+ and stock up on Sanctuary Flasks before facing Emberlord Ragnok.',
    loreZh: '在踏入熔火圣殿直面炎魔领主之前，将你的小队磨砺至 30 级以上并备齐合剂。',
    objectiveEn: 'Reach Party Level 30',
    objectiveZh: '小队等级达到 Lv 30',
    kind: 'REACH_LEVEL',
    requiredCount: 30,
    rewardXp: 28000,
    rewardGold: 3200,
    rewardDust: 220,
    rewardFactionId: 'argent_dawnblade',
    rewardRep: 400,
  },
  {
    id: 'q_12_molten_sanctum_raid',
    chapter: 12,
    titleEn: 'By Fire Be Purged',
    titleZh: '烈焰净化一切',
    giverEn: 'Highlord Tirion',
    giverZh: '大领主提里奥',
    loreEn: 'Enter the Molten Sanctum Raid, defeat all four volcanic lords, and topple Emberlord Ragnok to claim the Sulfuras Emberhammer!',
    loreZh: '进军终局团队副本【熔火圣殿】，连克四大熔火首领，击败炎魔领主拉格诺克，铸就艾泽拉斯不朽传奇！',
    objectiveEn: 'Clear Molten Sanctum Raid (1x)',
    objectiveZh: '通关终局团队副本【熔火圣殿】1 次',
    kind: 'CLEAR_DUNGEON',
    targetDungeonId: 'molten_sanctum',
    requiredCount: 1,
    rewardXp: 50000,
    rewardGold: 8000,
    rewardDust: 500,
    rewardFactionId: 'argent_dawnblade',
    rewardRep: 650,
    rewardItem: {
      name: 'Sulfuras Emberhammer',
      slot: 'MainHand',
      rarity: 'EPIC',
      itemLevel: 65,
      weaponDamage: 108,
      stats: { strength: 62, stamina: 54, agility: 26, armor: 220 },
      preferredClasses: ['VANGUARD'],
      visualStyle: 'MACE',
    },
  },
];
