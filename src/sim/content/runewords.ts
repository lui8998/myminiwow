/**
 * Chronicles of Dawnshire (v4.0 Titan Architecture)
 * 12 Drop Runes + 12 Diablo II x Warcraft Socketed Base Runewords.
 * Strictly pure TypeScript (zero DOM / React / Three.js imports).
 */

export type RuneId =
  | 'EL'
  | 'TIR'
  | 'TAL'
  | 'SOL'
  | 'SHAEL'
  | 'DOL'
  | 'HEL'
  | 'UM'
  | 'VEX'
  | 'OHM'
  | 'LO'
  | 'JAH';

export type RuneTier = 'LOW' | 'MID' | 'HIGH';

export interface RuneStoneDef {
  id: RuneId;
  rank: number;
  tier: RuneTier;
  nameEn: string;
  nameZh: string;
  dropSource: string;
}

export const RUNE_STONES: readonly RuneStoneDef[] = [
  { id: 'EL', rank: 1, tier: 'LOW', nameEn: 'EL Rune', nameZh: '艾尔符文 (#1)', dropSource: 'Act I–II & 普通副本' },
  { id: 'TIR', rank: 2, tier: 'LOW', nameEn: 'TIR Rune', nameZh: '提尔符文 (#2)', dropSource: 'Act I–II & 普通副本' },
  { id: 'TAL', rank: 3, tier: 'LOW', nameEn: 'TAL Rune', nameZh: '塔尔符文 (#3)', dropSource: 'Act I–II & 普通副本' },
  { id: 'SOL', rank: 4, tier: 'LOW', nameEn: 'SOL Rune', nameZh: '索尔符文 (#4)', dropSource: 'Act I–II & 普通副本' },
  { id: 'SHAEL', rank: 5, tier: 'MID', nameEn: 'SHAEL Rune', nameZh: '夏符文 (#5)', dropSource: 'Act III–IV & 英雄/+5 大秘境' },
  { id: 'DOL', rank: 6, tier: 'MID', nameEn: 'DOL Rune', nameZh: '多尔符文 (#6)', dropSource: 'Act III–IV & 英雄/+5 大秘境' },
  { id: 'HEL', rank: 7, tier: 'MID', nameEn: 'HEL Rune', nameZh: '海尔符文 (#7)', dropSource: 'Act III–IV & 英雄/+5 大秘境' },
  { id: 'UM', rank: 8, tier: 'MID', nameEn: 'UM Rune', nameZh: '乌姆符文 (#8)', dropSource: 'Act III–IV & 英雄/+5 大秘境' },
  { id: 'VEX', rank: 9, tier: 'HIGH', nameEn: 'VEX Rune', nameZh: '韦克斯符文 (#9)', dropSource: '+10 以上大秘境 / 世界Boss / 10人团本' },
  { id: 'OHM', rank: 10, tier: 'HIGH', nameEn: 'OHM Rune', nameZh: '欧姆符文 (#10)', dropSource: '+10 以上大秘境 / 世界Boss / 10人团本' },
  { id: 'LO', rank: 11, tier: 'HIGH', nameEn: 'LO Rune', nameZh: '罗符文 (#11)', dropSource: '+10 以上大秘境 / 世界Boss / 10人团本' },
  { id: 'JAH', rank: 12, tier: 'HIGH', nameEn: 'JAH Rune', nameZh: '乔符文 (#12)', dropSource: '+10 以上大秘境 / 世界Boss / 10人团本' },
] as const;

export type BaseItemCategory =
  | 'SWORD_1H'
  | 'SWORD_2H'
  | 'AXE_OR_MACE_2H'
  | 'DAGGER'
  | 'STAFF'
  | 'BOW'
  | 'SHIELD'
  | 'CHEST_ARMOR'
  | 'HELM';

export interface RunewordDef {
  id: string;
  name: string;
  zhName: string;
  allowedBases: BaseItemCategory[];
  exactSockets: 2 | 3 | 4;
  runeSequence: RuneId[];
  requiredLevel: number;
  stats: Record<string, number>;
  uniqueAuraOrProc: {
    id: string;
    name: string;
    trigger: 'AURA' | 'ON_HIT' | 'ON_CAST' | 'ON_STRUCK' | 'ON_KILL';
    chance: number;
    icdTicks: number;
    effectSummary: string;
  };
  visualEnchantTrail?: 'HOLY_GOLD' | 'ARC_LIGHTNING' | 'FROST_MIST' | 'HELLFIRE' | 'SHADOW_VOID';
}

export const RUNEWORDS: readonly RunewordDef[] = [
  // 1. 开荒法系回蓝神杖（致敬：眼光 Insight）
  {
    id: 'RW_INSIGHT_OF_NORTHVALE',
    name: 'Insight of Northvale',
    zhName: '北郡眼光（法系永动神杖）',
    allowedBases: ['STAFF', 'AXE_OR_MACE_2H'],
    exactSockets: 4,
    runeSequence: ['TIR', 'TAL', 'SOL', 'TIR'],
    requiredLevel: 14,
    stats: { intellect: 22, spirit: 28, spellCritPct: 5, castHastePct: 12 },
    uniqueAuraOrProc: {
      id: 'AURA_MEDITATION',
      name: '冥想光环 Lv.6',
      trigger: 'AURA',
      chance: 1.0,
      icdTicks: 0,
      effectSummary: '装备者为全队提供【冥想光环】：小队所有成员无视 5 秒回蓝规则，每秒额外恢复 1.8% 最大法力值（可装备在酒馆随从身上解放治疗蓝量！）。',
    },
    visualEnchantTrail: 'ARC_LIGHTNING',
  },

  // 2. 开荒通用法剑/盾（致敬：精神 Spirit）
  {
    id: 'RW_SPIRIT_OF_STORMWIND',
    name: 'Spirit of Valenhold',
    zhName: '王城精神',
    allowedBases: ['SWORD_1H', 'SHIELD'],
    exactSockets: 4,
    runeSequence: ['TAL', 'SOL', 'DOL', 'HEL'],
    requiredLevel: 18,
    stats: { stamina: 24, intellect: 20, castHastePct: 18, allResist: 25 },
    uniqueAuraOrProc: {
      id: 'PROC_SPIRIT_SURGE',
      name: '奥术顺畅',
      trigger: 'ON_CAST',
      chance: 0.20,
      icdTicks: 100, // 5s ICD
      effectSummary: '施放任何读条法术或治疗时有 20% 概率使所有基础技能剩余冷却时间缩短 1.5 秒，并免疫下一次打断或击退。',
    },
  },

  // 3. 早期坦克免冰冻神盾（致敬：韵律 Rhyme）
  {
    id: 'RW_RHYME_BASTION',
    name: 'Rhyme of the Ironclad',
    zhName: '铁壁韵律',
    allowedBases: ['SHIELD'],
    exactSockets: 2,
    runeSequence: ['SHAEL', 'EL'],
    requiredLevel: 12,
    stats: { armor: 260, blockChancePct: 20, blockValue: 45, allResist: 20, magicFindPct: 25 },
    uniqueAuraOrProc: {
      id: 'PASSIVE_CANNOT_BE_FROZEN',
      name: '自由壁垒',
      trigger: 'AURA',
      chance: 1.0,
      icdTicks: 0,
      effectSummary: '绝对免疫冰冻、减速与攻速降低效果（大秘境冰霜词缀与水元素副本开荒神盾），且装备寻宝率（MF）提高 25%。',
    },
    visualEnchantTrail: 'FROST_MIST',
  },

  // 4. 近战开荒流血快刀（致敬：钢铁 Steel / 怨恨 Malice）
  {
    id: 'RW_CRIMSON_MALICE',
    name: 'Crimson Malice',
    zhName: '猩红怨恨',
    allowedBases: ['SWORD_1H', 'DAGGER'],
    exactSockets: 3,
    runeSequence: ['TIR', 'EL', 'SOL'],
    requiredLevel: 10,
    stats: { agility: 16, strength: 14, attackSpeedPct: 25, armorPenetration: 120 },
    uniqueAuraOrProc: {
      id: 'PROC_OPEN_WOUNDS',
      name: '撕裂重伤',
      trigger: 'ON_HIT',
      chance: 0.40,
      icdTicks: 20,
      effectSummary: '命中时有 40% 概率撕开伤口，在 6 秒内造成无视护甲的流血伤害并使目标受到的敌方治疗效果降低 50%（专克血色修道院加血怪！）。',
    },
  },

  // 5. 物理菜刀毕业单手剑（致敬：悔恨 Grief）
  {
    id: 'RW_GRIEF_OF_THE_FALLEN',
    name: 'Grief of the Fallen King',
    zhName: '陨王之悔恨',
    allowedBases: ['SWORD_1H'],
    exactSockets: 4,
    runeSequence: ['EL', 'TIR', 'LO', 'DOL'],
    requiredLevel: 36,
    stats: { flatWeaponDamageBonus: 95, attackSpeedPct: 35, critChancePct: 15, deadlyStrikeDoubleDmgPct: 20 },
    uniqueAuraOrProc: {
      id: 'PROC_VENOM_EXECUTION',
      name: '王者蔑视',
      trigger: 'ON_HIT',
      chance: 0.25,
      icdTicks: 40,
      effectSummary: '直接附加 +95 点原始武器面板上下限伤害！命中时 25% 概率触发淬毒横扫，无视目标 25% 护甲，且击杀任何怪物立即恢复 8% 生命值。',
    },
    visualEnchantTrail: 'HELLFIRE',
  },

  // 6. 全职业机动性神话胸甲（致敬：谜团 Enigma）
  {
    id: 'RW_ENIGMA_ARCHMAGE_PLATE',
    name: 'Enigma of the Voidwalker',
    zhName: '虚空行者之谜团',
    allowedBases: ['CHEST_ARMOR'],
    exactSockets: 3,
    runeSequence: ['JAH', 'TIR', 'UM'],
    requiredLevel: 38,
    stats: { stamina: 55, allPrimaryStatsPct: 10, moveSpeedPct: 35, damageTakenToResourcePct: 15, magicFindPct: 40 },
    uniqueAuraOrProc: {
      id: 'GRANT_BLINK_STRIKE',
      name: '空间折跃（跨职业闪现）',
      trigger: 'AURA',
      chance: 1.0,
      icdTicks: 0,
      effectSummary: '无论穿戴者是什么职业，额外赋予不占 GCD 的【虚空闪现】（10秒冷却）：圣骑士或防战穿戴后可直接瞬移跳怪、躲红圈或瞬间贴脸开怪！',
    },
    visualEnchantTrail: 'SHADOW_VOID',
  },

  // 7. 团本副坦/治疗战吼武器（致敬：战争召唤 Call to Arms）
  {
    id: 'RW_CALL_TO_ARMS',
    name: 'Call to Valenhold Arms',
    zhName: '王城战争召唤',
    allowedBases: ['SWORD_1H', 'STAFF'],
    exactSockets: 4,
    runeSequence: ['SOL', 'UM', 'OHM', 'SHAEL'],
    requiredLevel: 35,
    stats: { stamina: 45, hastePct: 20, allSkillPowerPct: 12 },
    uniqueAuraOrProc: {
      id: 'AURA_BATTLE_ORDERS',
      name: '战斗号令光环',
      trigger: 'AURA',
      chance: 1.0,
      icdTicks: 0,
      effectSummary: '进本开战时自动吹响号角，使全队 5 人（团本 10 人）的最大生命值与最大法力值上限常驻提高 18%（不与战士集结呐喊冲突）。',
    },
    visualEnchantTrail: 'HOLY_GOLD',
  },

  // 8. 终极元素破抗法杖/长柄（致敬：无限 Infinity）
  {
    id: 'RW_INFINITY_CONVICTION',
    name: 'Infinity of the Storm',
    zhName: '风暴无限（破抗神兵）',
    allowedBases: ['STAFF', 'AXE_OR_MACE_2H'],
    exactSockets: 4,
    runeSequence: ['VEX', 'HEL', 'JAH', 'LO'],
    requiredLevel: 40,
    stats: { spellPower: 145, critChancePct: 12, moveSpeedPct: 25 },
    uniqueAuraOrProc: {
      id: 'AURA_CONVICTION_BREAK',
      name: '信念审判光环 Lv.10',
      trigger: 'AURA',
      chance: 1.0,
      icdTicks: 0,
      effectSummary: '削弱周围 15 码内所有敌人的火焰、冰霜、奥术、神圣与暗影抗性 45%，并降低敌人护甲 25%！攻击时 30% 概率劈落连锁雷暴。',
    },
    visualEnchantTrail: 'ARC_LIGHTNING',
  },

  // 9. 重装坦克反伤冰甲（致敬：刚毅 Fortitude）
  {
    id: 'RW_FORTITUDE_GLACIER',
    name: 'Fortitude of the Glacier',
    zhName: '冰川刚毅',
    allowedBases: ['CHEST_ARMOR'],
    exactSockets: 4,
    runeSequence: ['EL', 'SOL', 'DOL', 'LO'],
    requiredLevel: 34,
    stats: { armor: 650, stamina: 60, physicalDamageBonusPct: 25, maxAllResistCapBonus: 5, allResist: 30 },
    uniqueAuraOrProc: {
      id: 'PROC_CHILLING_ARMOR',
      name: '寒冰装甲',
      trigger: 'ON_STRUCK',
      chance: 0.35,
      icdTicks: 60,
      effectSummary: '受击时自动披挂【寒冰重甲】：护甲再额外提升 25%，偏转 15% 远程投射物，并向攻击者反射冰锥使其攻速降低 30%。',
    },
    visualEnchantTrail: 'FROST_MIST',
  },

  // 10. 圣骑/防战流放神盾（致敬：流亡 Exile）
  {
    id: 'RW_EXILE_AEGIS',
    name: 'Exile of the Silver Hand',
    zhName: '白银流亡圣盾',
    allowedBases: ['SHIELD'],
    exactSockets: 4,
    runeSequence: ['VEX', 'OHM', 'UM', 'DOL'],
    requiredLevel: 37,
    stats: { armor: 520, blockChancePct: 28, blockValue: 110, threatBonusPct: 25 },
    uniqueAuraOrProc: {
      id: 'PROC_LIFE_TAP_CURSE',
      name: '偷取生命诅咒 & 虔诚光环',
      trigger: 'ON_HIT',
      chance: 0.18,
      icdTicks: 120,
      effectSummary: '常驻为全队提供【虔诚护甲光环（+20% 护甲）】；攻击或盾击时 18% 概率给 Boss 挂上【生命偷取印记】——全队任何物理攻击命中该 Boss 时直接按伤害量的 30% 瞬间回满血！',
    },
    visualEnchantTrail: 'HOLY_GOLD',
  },

  // 11. 猎人/近战极速狂热弓（致敬：信心 Faith）
  {
    id: 'RW_FAITH_WIND_BOW',
    name: 'Faith of the Windrunner',
    zhName: '风行者之信心',
    allowedBases: ['BOW'],
    exactSockets: 4,
    runeSequence: ['OHM', 'JAH', 'UM', 'SOL'],
    requiredLevel: 38,
    stats: { agility: 58, rangedAttackPower: 140, critDamagePct: 35, ignoreTargetDefense: 1 },
    uniqueAuraOrProc: {
      id: 'AURA_FANATICISM',
      name: '狂热光环 Lv.12',
      trigger: 'AURA',
      chance: 1.0,
      icdTicks: 0,
      effectSummary: '赋予全队与所有召唤战宠【狂热光环】：全体攻击速度提高 22%、近战与远程物理伤害提高 18%，且击杀小怪有 15% 概率召唤一具幽灵骷髅弓手助战 20 秒！',
    },
    visualEnchantTrail: 'HOLY_GOLD',
  },

  // 12. 治疗与法系全抗橡树之心（致敬：橡树之心 Heart of the Oak）
  {
    id: 'RW_HEART_OF_ELWYN',
    name: 'Heart of the Ancient Oak',
    zhName: '远古橡树之心',
    allowedBases: ['STAFF', 'SWORD_1H'],
    exactSockets: 4,
    runeSequence: ['HEL', 'VEX', 'UM', 'TAL'],
    requiredLevel: 33,
    stats: { intellect: 48, spirit: 42, castHastePct: 25, maxManaPct: 15, allResist: 38 },
    uniqueAuraOrProc: {
      id: 'AURA_OAK_SAGE',
      name: '橡木智者之灵',
      trigger: 'ON_CAST',
      chance: 0.25,
      icdTicks: 200,
      effectSummary: '治疗或施法时自动维持一团悬浮的翡翠林精，使全队受到的所有魔法与火焰龙息伤害降低 12%，并每 5 秒自动驱散全队 1 个中毒或诅咒效果。',
    },
  },
] as const;

/**
 * Pure Diablo II-style exact-socket runeword resolver.
 * Only COMMON or SUPERIOR bases with exact socket count and exact rune sequence activate a runeword.
 */
export function matchRuneword(
  baseRarity: 'COMMON' | 'SUPERIOR' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY',
  baseCategory: BaseItemCategory,
  maxSockets: number,
  socketedRunes: readonly RuneId[],
): RunewordDef | null {
  if (baseRarity !== 'COMMON' && baseRarity !== 'SUPERIOR') return null;
  if (socketedRunes.length !== maxSockets) return null;

  for (const rw of RUNEWORDS) {
    if (rw.exactSockets !== maxSockets) continue;
    if (!rw.allowedBases.includes(baseCategory)) continue;
    if (rw.runeSequence.every((rune, idx) => socketedRunes[idx] === rune)) {
      return rw;
    }
  }
  return null;
}
