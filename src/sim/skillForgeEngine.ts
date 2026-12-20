/**
 * Pure TypeScript MC Runic Skill Forge Engine.
 * Combines [Delivery Archetype] + [Damage/Effect School] + [Up to 3 of 24 Runes]
 * into balanced, deterministic executable SkillDef objects + 30s Dummy DPS estimates.
 * Zero DOM, React, or Three.js dependencies.
 */

import type {
  ClassId,
  DamageSchool,
  ForgedSkillBlueprint,
  ForgedSkillCompiled,
  ResourceType,
  SkillDef,
  SkillDelivery,
  SkillRuneDef,
  UnitState,
} from './types';

export interface DeliveryMeta {
  id: SkillDelivery;
  nameEn: string;
  nameZh: string;
  descEn: string;
  descZh: string;
  basePower: number;
  apScale: number;
  spScale: number;
  baseCost: number;
  baseCastTicks: number;
  baseCooldownTicks: number;
  range: number;
  targetType: SkillDef['targetType'];
  kind: SkillDef['kind'];
}

export const SKILL_DELIVERIES: DeliveryMeta[] = [
  {
    id: 'MELEE_STRIKE',
    nameEn: 'Melee Strike',
    nameZh: '近战猛击',
    descEn: 'Instant martial blow scaling with Attack Power & Weapon.',
    descZh: '瞬发近战打击，高额攻击强度加成。',
    basePower: 42,
    apScale: 1.25,
    spScale: 0.35,
    baseCost: 20,
    baseCastTicks: 0,
    baseCooldownTicks: 30,
    range: 3.0,
    targetType: 'ENEMY',
    kind: 'DAMAGE',
  },
  {
    id: 'PROJECTILE_BOLT',
    nameEn: 'Projectile Bolt',
    nameZh: '奥能弹矢',
    descEn: 'Focused ranged bolt with fast cast and reliable crit scaling.',
    descZh: '远程精准投射，施法迅捷、暴击收益高。',
    basePower: 46,
    apScale: 0.65,
    spScale: 1.35,
    baseCost: 22,
    baseCastTicks: 12,
    baseCooldownTicks: 25,
    range: 13.5,
    targetType: 'ENEMY',
    kind: 'DAMAGE',
  },
  {
    id: 'GROUND_NOVA_AOE',
    nameEn: 'Ground Nova AoE',
    nameZh: '秘境爆发 (范围)',
    descEn: 'Erupts across all nearby enemies, ideal for dungeon add waves.',
    descZh: '震荡全体敌军的范围爆发，清怪利器。',
    basePower: 38,
    apScale: 0.85,
    spScale: 1.05,
    baseCost: 30,
    baseCastTicks: 10,
    baseCooldownTicks: 50,
    range: 12.0,
    targetType: 'AOE_ENEMY',
    kind: 'DAMAGE',
  },
  {
    id: 'CHANNELED_BEAM',
    nameEn: 'Arcane Torrent Beam',
    nameZh: '洪流射线',
    descEn: 'High-impact concentrated barrage with heavy scaling.',
    descZh: '高倍率持续洪流冲击，单体爆发极强。',
    basePower: 64,
    apScale: 0.9,
    spScale: 1.65,
    baseCost: 28,
    baseCastTicks: 16,
    baseCooldownTicks: 45,
    range: 13.0,
    targetType: 'ENEMY',
    kind: 'DAMAGE',
  },
  {
    id: 'HOLY_MEND_OR_WARD',
    nameEn: 'Sanctified Mend',
    nameZh: '圣佑治愈',
    descEn: 'Restores ally health and bolsters party resilience.',
    descZh: '治疗友方目标并赋予守护屏障。',
    basePower: 58,
    apScale: 0.45,
    spScale: 1.4,
    baseCost: 24,
    baseCastTicks: 10,
    baseCooldownTicks: 35,
    range: 14.0,
    targetType: 'ALLY',
    kind: 'HEAL',
  },
];

export const DELIVERY_BY_ID: Record<SkillDelivery, DeliveryMeta> = Object.fromEntries(
  SKILL_DELIVERIES.map((d) => [d.id, d]),
) as Record<SkillDelivery, DeliveryMeta>;

export const SCHOOL_COLORS: Record<DamageSchool, string> = {
  PHYSICAL: '#d4a373',
  FIRE: '#ff6b35',
  FROST: '#56cfe1',
  ARCANE: '#c77dff',
  HOLY: '#ffd166',
  SHADOW: '#9d4edd',
  NATURE: '#52b788',
};

/**
 * 24 Balanced Modifier Runes across 4 tactical families.
 */
export const SKILL_RUNES: SkillRuneDef[] = [
  // === POWER FAMILY (6) ===
  {
    id: 'rune_titan_force',
    nameEn: 'Titan Force',
    nameZh: '泰坦之力',
    category: 'POWER',
    descriptionEn: '+26% Power, +1.5s Cooldown, +20% Cost.',
    descriptionZh: '威力 +26%，冷却 +1.5秒，消耗 +20%。',
    powerMult: 0.26,
    costMult: 0.2,
    cooldownDeltaTicks: 15,
    iconGlyph: 'hammer',
    accentHex: '#f59e0b',
  },
  {
    id: 'rune_overcharge',
    nameEn: 'Overcharged Core',
    nameZh: '超载核心',
    category: 'POWER',
    descriptionEn: '+34% Power, +0.6s Cast Time, +25% Cost.',
    descriptionZh: '威力 +34%，施法 +0.6秒，消耗 +25%。',
    powerMult: 0.34,
    costMult: 0.25,
    castDeltaTicks: 6,
    iconGlyph: 'spark',
    accentHex: '#ef4444',
  },
  {
    id: 'rune_precision_edge',
    nameEn: 'Precision Edge',
    nameZh: '精准利刃',
    category: 'POWER',
    descriptionEn: '+18% Critical Strike chance on this skill.',
    descriptionZh: '此技能暴击率提高 +18%。',
    powerMult: 0.08,
    critBonusPct: 18,
    costMult: 0.1,
    iconGlyph: 'crosshair',
    accentHex: '#fbbf24',
  },
  {
    id: 'rune_executioner',
    nameEn: 'Executioner Seal',
    nameZh: '斩杀印记',
    category: 'POWER',
    descriptionEn: '+55% bonus damage to enemies below 35% HP.',
    descriptionZh: '对生命低于 35% 的目标造成 +55% 额外伤害。',
    powerMult: 0.06,
    addsExecuteBonusPct: 55,
    cooldownDeltaTicks: 5,
    iconGlyph: 'skull',
    accentHex: '#dc2626',
  },
  {
    id: 'rune_echo_strike',
    nameEn: 'Echoing Strike',
    nameZh: '回响连击',
    category: 'POWER',
    descriptionEn: '+22% Power via resonant aftershock, +1s CD.',
    descriptionZh: '共鸣余震使威力 +22%，冷却 +1秒。',
    powerMult: 0.22,
    cooldownDeltaTicks: 10,
    costMult: 0.12,
    iconGlyph: 'waves',
    accentHex: '#a855f7',
  },
  {
    id: 'rune_reckless_burst',
    nameEn: 'Reckless Surge',
    nameZh: '狂怒激涌',
    category: 'POWER',
    descriptionEn: '+28% Power & +10% Crit, +2.0s CD.',
    descriptionZh: '威力 +28% 且暴击 +10%，冷却 +2.0秒。',
    powerMult: 0.28,
    critBonusPct: 10,
    cooldownDeltaTicks: 20,
    costMult: 0.18,
    iconGlyph: 'flame',
    accentHex: '#f97316',
  },

  // === ELEMENTAL / STATUS FAMILY (6) ===
  {
    id: 'rune_glacial_chill',
    nameEn: 'Glacial Chill',
    nameZh: '寒冰冻结',
    category: 'ELEMENTAL',
    descriptionEn: 'Applies [Frozen] debuff (enables 2.5x Shatter combos!).',
    descriptionZh: '施加【冻结】减益，可触发 2.5 倍碎冰连携！',
    powerMult: 0.08,
    addsChillDebuff: true,
    costMult: 0.08,
    iconGlyph: 'snowflake',
    accentHex: '#38bdf8',
  },
  {
    id: 'rune_searing_burn',
    nameEn: 'Searing Ember',
    nameZh: '炽炎灼烧',
    category: 'ELEMENTAL',
    descriptionEn: 'Ignites target with a 6s Fire DoT burn.',
    descriptionZh: '点燃目标，在 6 秒内造成持续火焰伤害。',
    powerMult: 0.1,
    addsBurnDot: true,
    costMult: 0.1,
    iconGlyph: 'fire',
    accentHex: '#fb923c',
  },
  {
    id: 'rune_shadow_bleed',
    nameEn: 'Rending Hemorrhage',
    nameZh: '撕裂流血',
    category: 'ELEMENTAL',
    descriptionEn: 'Inflicts deep Bleeding DoT for 6s.',
    descriptionZh: '造成持续 6 秒的撕裂流血效果。',
    powerMult: 0.1,
    addsBleedDot: true,
    costMult: 0.08,
    iconGlyph: 'droplet',
    accentHex: '#b91c1c',
  },
  {
    id: 'rune_sunder_armor',
    nameEn: 'Armor Shatter',
    nameZh: '破甲裂痕',
    category: 'ELEMENTAL',
    descriptionEn: 'Applies [Sundered] (-18% armor, enables Bleeding Rupture combo).',
    descriptionZh: '施加【破甲】减益，可与刺骨触发流血裂伤连携。',
    powerMult: 0.06,
    addsSunderDebuff: true,
    costMult: 0.08,
    iconGlyph: 'shieldbreak',
    accentHex: '#d97706',
  },
  {
    id: 'rune_arcane_resonance',
    nameEn: 'Arcane Resonance',
    nameZh: '奥术共鸣',
    category: 'ELEMENTAL',
    descriptionEn: '+16% Power and -15% Resource Cost.',
    descriptionZh: '威力 +16%，能量/法力消耗降低 15%。',
    powerMult: 0.16,
    costMult: -0.15,
    iconGlyph: 'crystal',
    accentHex: '#c084fc',
  },
  {
    id: 'rune_venom_infusion',
    nameEn: 'Venom Infusion',
    nameZh: '剧毒浸润',
    category: 'ELEMENTAL',
    descriptionEn: '+14% Power & +8% Crit with nature toxin.',
    descriptionZh: '自然毒素使威力 +14% 且暴击 +8%。',
    powerMult: 0.14,
    critBonusPct: 8,
    costMult: 0.05,
    iconGlyph: 'leaf',
    accentHex: '#22c55e',
  },

  // === TACTICAL / SPEED FAMILY (6) ===
  {
    id: 'rune_quickened_weave',
    nameEn: 'Quickened Weave',
    nameZh: '迅捷编织',
    category: 'TACTICAL',
    descriptionEn: '-0.6s Cast Time and -0.8s Cooldown (-6% Power).',
    descriptionZh: '施法时间 -0.6秒，冷却 -0.8秒（威力 -6%）。',
    powerMult: -0.06,
    castDeltaTicks: -6,
    cooldownDeltaTicks: -8,
    iconGlyph: 'wind',
    accentHex: '#2dd4bf',
  },
  {
    id: 'rune_arcane_interrupt',
    nameEn: 'Spellbreaker Sigil',
    nameZh: '破法打断',
    category: 'TACTICAL',
    descriptionEn: 'Converts skill into an Off-GCD Spell Interrupt!',
    descriptionZh: '使技能附带无公共冷却的施法打断效果！',
    addsInterrupt: true,
    cooldownDeltaTicks: 25,
    castDeltaTicks: -16,
    iconGlyph: 'bolt',
    accentHex: '#60a5fa',
  },
  {
    id: 'rune_challenger_taunt',
    nameEn: 'Challenger Roar',
    nameZh: '挑衅战吼',
    category: 'TACTICAL',
    descriptionEn: '+140% Threat generation & forces enemy focus.',
    descriptionZh: '仇恨生成 +140% 并强制吸引目标仇恨。',
    threatMultBonus: 1.4,
    addsTaunt: true,
    cooldownDeltaTicks: 15,
    iconGlyph: 'horn',
    accentHex: '#f59e0b',
  },
  {
    id: 'rune_efficiency',
    nameEn: 'Focused Flow',
    nameZh: '专注节流',
    category: 'TACTICAL',
    descriptionEn: '-30% Resource Cost and -0.5s Cooldown.',
    descriptionZh: '资源消耗降低 30%，冷却减少 0.5秒。',
    costMult: -0.3,
    cooldownDeltaTicks: -5,
    iconGlyph: 'feather',
    accentHex: '#67e8f9',
  },
  {
    id: 'rune_swift_cycle',
    nameEn: 'Chrono Haste',
    nameZh: '时序急速',
    category: 'TACTICAL',
    descriptionEn: '-1.2s Cooldown for rapid rotation cycling.',
    descriptionZh: '冷却缩短 1.2秒，高频循环释放。',
    cooldownDeltaTicks: -12,
    costMult: 0.08,
    iconGlyph: 'clock',
    accentHex: '#818cf8',
  },
  {
    id: 'rune_vanguard_threat',
    nameEn: 'Bulwark Presence',
    nameZh: '壁垒威压',
    category: 'TACTICAL',
    descriptionEn: '+110% Threat generation & +10% Power.',
    descriptionZh: '仇恨提升 +110%，威力 +10%。',
    powerMult: 0.1,
    threatMultBonus: 1.1,
    iconGlyph: 'shield',
    accentHex: '#cbd5e1',
  },

  // === SUPPORT / SYNERGY FAMILY (6) ===
  {
    id: 'rune_vampiric_siphon',
    nameEn: 'Vampiric Siphon',
    nameZh: '吸血虹吸',
    category: 'SUPPORT',
    descriptionEn: 'Heals caster for 28% of damage dealt.',
    descriptionZh: '将造成伤害的 28% 转化为自身生命回复。',
    addsLifestealPct: 28,
    costMult: 0.1,
    iconGlyph: 'heart',
    accentHex: '#e11d48',
  },
  {
    id: 'rune_mana_conduit',
    nameEn: 'Judgement Conduit',
    nameZh: '圣光回蓝',
    category: 'SUPPORT',
    descriptionEn: 'Restores 4% Max Mana to all party casters on hit.',
    descriptionZh: '命中时为全队法系恢复 4% 最大法力值。',
    addsPartyManaRestorePct: 4,
    cooldownDeltaTicks: 10,
    iconGlyph: 'orb',
    accentHex: '#3b82f6',
  },
  {
    id: 'rune_aegis_ward',
    nameEn: 'Sanctified Ward',
    nameZh: '圣洁护盾',
    category: 'SUPPORT',
    descriptionEn: 'Grants caster/ally -20% damage taken for 5s.',
    descriptionZh: '赋予施法者/友军 5 秒内减伤 20% 护盾。',
    addsShieldWard: true,
    cooldownDeltaTicks: 15,
    costMult: 0.12,
    iconGlyph: 'ward',
    accentHex: '#fde047',
  },
  {
    id: 'rune_radiant_mend',
    nameEn: 'Radiant Surge',
    nameZh: '圣光涌动',
    category: 'SUPPORT',
    descriptionEn: '+24% Healing or Damage & +8% Crit.',
    descriptionZh: '治疗或伤害提升 +24%，暴击 +8%。',
    powerMult: 0.24,
    critBonusPct: 8,
    costMult: 0.15,
    iconGlyph: 'sun',
    accentHex: '#facc15',
  },
  {
    id: 'rune_nature_bloom',
    nameEn: 'Verdant Bloom',
    nameZh: '翠绿复苏',
    category: 'SUPPORT',
    descriptionEn: '+15% Power and restores 15% lifesteal/mend.',
    descriptionZh: '威力 +15% 并附加 15% 生命汲取。',
    powerMult: 0.15,
    addsLifestealPct: 15,
    costMult: 0.08,
    iconGlyph: 'sprout',
    accentHex: '#4ade80',
  },
  {
    id: 'rune_harmony_seal',
    nameEn: 'Harmonic Seal',
    nameZh: '协奏圣印',
    category: 'SUPPORT',
    descriptionEn: '+12% Power, -15% Cost, +2% Party Mana restore.',
    descriptionZh: '威力 +12%，消耗 -15%，回复全队 2% 法力。',
    powerMult: 0.12,
    costMult: -0.15,
    addsPartyManaRestorePct: 2,
    iconGlyph: 'star',
    accentHex: '#eab308',
  },
];

export const RUNE_BY_ID: Record<string, SkillRuneDef> = Object.fromEntries(
  SKILL_RUNES.map((r) => [r.id, r]),
);

const CLASS_RESOURCE_TYPE: Record<ClassId, ResourceType> = {
  DAWNBRINGER: 'MANA',
  VANGUARD: 'RAGE',
  CLERIC: 'MANA',
  ARCANIST: 'MANA',
  SHADOWBLADE: 'ENERGY',
  WILDSTALKER: 'FOCUS',
};

export function createDefaultForgedBlueprints(classId: ClassId): ForgedSkillBlueprint[] {
  const defaultsByClass: Record<ClassId, ForgedSkillBlueprint> = {
    DAWNBRINGER: {
      slotIndex: 0,
      name: 'Sunfire Judgement',
      delivery: 'MELEE_STRIKE',
      school: 'HOLY',
      runeIds: ['rune_radiant_mend', 'rune_mana_conduit'],
      enabled: true,
    },
    VANGUARD: {
      slotIndex: 0,
      name: 'Seismic Cleave',
      delivery: 'GROUND_NOVA_AOE',
      school: 'PHYSICAL',
      runeIds: ['rune_sunder_armor', 'rune_vanguard_threat'],
      enabled: true,
    },
    CLERIC: {
      slotIndex: 0,
      name: 'Dawnlight Nova',
      delivery: 'HOLY_MEND_OR_WARD',
      school: 'HOLY',
      runeIds: ['rune_aegis_ward', 'rune_efficiency'],
      enabled: true,
    },
    ARCANIST: {
      slotIndex: 0,
      name: 'Glacial Lance',
      delivery: 'PROJECTILE_BOLT',
      school: 'FROST',
      runeIds: ['rune_glacial_chill', 'rune_precision_edge'],
      enabled: true,
    },
    SHADOWBLADE: {
      slotIndex: 0,
      name: 'Crimson Rupture',
      delivery: 'MELEE_STRIKE',
      school: 'SHADOW',
      runeIds: ['rune_shadow_bleed', 'rune_executioner'],
      enabled: true,
    },
    WILDSTALKER: {
      slotIndex: 0,
      name: 'Frostfang Volley',
      delivery: 'GROUND_NOVA_AOE',
      school: 'FROST',
      runeIds: ['rune_glacial_chill', 'rune_quickened_weave'],
      enabled: true,
    },
  };

  return [
    defaultsByClass[classId],
    {
      slotIndex: 1,
      name: 'Arcane Breaker',
      delivery: 'PROJECTILE_BOLT',
      school: 'ARCANE',
      runeIds: ['rune_arcane_resonance'],
      enabled: false,
    },
    {
      slotIndex: 2,
      name: 'Titan Tempest',
      delivery: 'CHANNELED_BEAM',
      school: 'FIRE',
      runeIds: ['rune_searing_burn'],
      enabled: false,
    },
  ];
}

/**
 * Deterministically compiles a ForgedSkillBlueprint into a balanced SkillDef.
 * Enforces strict cost, cast time, and cooldown floors to prevent infinite-spam exploits.
 */
export function compileForgedSkill(
  blueprint: ForgedSkillBlueprint,
  mcClassId: ClassId,
): ForgedSkillCompiled {
  const delivery = DELIVERY_BY_ID[blueprint.delivery] ?? SKILL_DELIVERIES[0];
  const uniqueRuneIds = Array.from(new Set(blueprint.runeIds))
    .filter((id) => Boolean(RUNE_BY_ID[id]))
    .slice(0, 3);
  const runes = uniqueRuneIds.map((id) => RUNE_BY_ID[id]);

  let powerMult = 1.0;
  let costMult = 1.0;
  let castTicks = delivery.baseCastTicks;
  let cooldownTicks = delivery.baseCooldownTicks;
  let bonusCritPct = 0;
  let threatMult = 1.0;
  let lifestealPct = 0;
  let executeBonusPct = 0;
  let partyManaRestorePct = 0;
  let addsInterrupt = false;
  let addsTaunt = false;
  let buffApplied: SkillDef['buffApplied'] | undefined;

  for (const r of runes) {
    if (r.powerMult) powerMult += r.powerMult;
    if (r.costMult) costMult += r.costMult;
    if (r.castDeltaTicks) castTicks += r.castDeltaTicks;
    if (r.cooldownDeltaTicks) cooldownTicks += r.cooldownDeltaTicks;
    if (r.critBonusPct) bonusCritPct += r.critBonusPct;
    if (r.threatMultBonus) threatMult += r.threatMultBonus;
    if (r.addsLifestealPct) lifestealPct += r.addsLifestealPct;
    if (r.addsExecuteBonusPct) executeBonusPct += r.addsExecuteBonusPct;
    if (r.addsPartyManaRestorePct) partyManaRestorePct += r.addsPartyManaRestorePct;
    if (r.addsInterrupt) addsInterrupt = true;
    if (r.addsTaunt) addsTaunt = true;

    if (r.addsChillDebuff) {
      buffApplied = {
        id: 'frozen_chill',
        name: 'Frozen',
        durationTicks: 60,
        isDebuff: true,
      };
    } else if (r.addsSunderDebuff) {
      buffApplied = {
        id: 'sundered_armor',
        name: 'Sundered Armor',
        durationTicks: 80,
        isDebuff: true,
        damageTakenMult: 1.15,
      };
    } else if (r.addsBurnDot) {
      buffApplied = {
        id: 'searing_burn',
        name: 'Searing Burn',
        durationTicks: 60,
        isDebuff: true,
        dotPower: Math.round(14 * Math.max(0.8, powerMult)),
      };
    } else if (r.addsBleedDot) {
      buffApplied = {
        id: 'bleeding_rupture',
        name: 'Bleeding Rupture',
        durationTicks: 60,
        isDebuff: true,
        dotPower: Math.round(15 * Math.max(0.8, powerMult)),
      };
    } else if (r.addsShieldWard) {
      buffApplied = {
        id: 'sanctified_ward',
        name: 'Sanctified Ward',
        durationTicks: 50,
        damageTakenMult: 0.8,
      };
    }
  }

  // Strict deterministic balance clamping (prevents infinite spam or negative costs)
  powerMult = Math.max(0.65, Math.min(2.15, powerMult));
  costMult = Math.max(0.55, Math.min(2.0, costMult));
  castTicks = Math.max(0, Math.min(25, Math.round(castTicks)));
  const minCd = delivery.targetType === 'AOE_ENEMY' ? 30 : 15;
  cooldownTicks = Math.max(minCd, Math.min(140, Math.round(cooldownTicks)));
  lifestealPct = Math.min(45, lifestealPct);
  bonusCritPct = Math.min(35, bonusCritPct);
  executeBonusPct = Math.min(75, executeBonusPct);
  partyManaRestorePct = Math.min(8, partyManaRestorePct);

  const resourceType = CLASS_RESOURCE_TYPE[mcClassId];
  const resourceScale = resourceType === 'RAGE' ? 0.72 : resourceType === 'ENERGY' ? 1.4 : resourceType === 'FOCUS' ? 1.15 : 1.0;
  const resourceCost = Math.max(8, Math.min(60, Math.round(delivery.baseCost * costMult * resourceScale)));

  let kind: SkillDef['kind'] = delivery.kind;
  let offGcd = false;
  if (addsInterrupt && delivery.kind !== 'HEAL') {
    kind = 'INTERRUPT';
    offGcd = true;
    castTicks = 0;
    cooldownTicks = Math.max(60, cooldownTicks);
  } else if (addsTaunt && delivery.kind !== 'HEAL') {
    threatMult = Math.max(2.4, threatMult);
  }

  const skillId = `forged_slot_${blueprint.slotIndex}`;
  const cleanName = blueprint.name.trim().slice(0, 26) || `Forged Art ${blueprint.slotIndex + 1}`;
  const runeLabels = runes.map((r) => r.nameEn).join(', ');

  const skillDef: SkillDef = {
    id: skillId,
    name: cleanName,
    description: runeLabels
      ? `Forged ${blueprint.school} ${delivery.nameEn} infused with ${runeLabels}.`
      : `Forged ${blueprint.school} ${delivery.nameEn}.`,
    school: blueprint.school,
    kind,
    targetType: delivery.targetType,
    resourceCost,
    resourceType,
    castTicks,
    cooldownTicks,
    range: delivery.range,
    offGcd,
    basePower: Math.round(delivery.basePower * powerMult),
    apScale: Number((delivery.apScale * powerMult).toFixed(2)),
    spScale: Number((delivery.spScale * powerMult).toFixed(2)),
    threatMult: Number(threatMult.toFixed(2)),
    flatBonusThreat: addsTaunt ? 160 : 0,
    isForged: true,
    forgedSlotIndex: blueprint.slotIndex,
    delivery: blueprint.delivery,
    bonusCritPct,
    lifestealPct,
    executeBonusPct,
    partyManaRestorePct,
    buffApplied,
  };

  const powerBudgetScore = Math.round(
    (skillDef.basePower * (1 + bonusCritPct / 100) * (delivery.targetType === 'AOE_ENEMY' ? 1.6 : 1.0)) /
      Math.max(1.5, (cooldownTicks + castTicks) / 10),
  );

  return {
    blueprint: { ...blueprint, name: cleanName, runeIds: uniqueRuneIds },
    skillDef,
    powerBudgetScore,
    lifestealPct,
    executeBonusPct,
    bonusCritPct,
    partyManaRestorePct,
  };
}

export interface DummyDpsPreview {
  dps: number;
  hps: number;
  avgHit: number;
  castsIn30s: number;
  efficiencyRating: 'S' | 'A' | 'B' | 'C';
}

/**
 * Deterministic 30-second Target Dummy throughput simulator for the Skill Forge Workshop.
 */
export function simulateDummyDps30s(
  compiled: ForgedSkillCompiled,
  hero: UnitState,
): DummyDpsPreview {
  const skill = compiled.skillDef;
  const ap = hero.computedStats.strength * 2.0 + hero.computedStats.agility * 1.4;
  const sp = hero.computedStats.intellect * 1.9 + hero.computedStats.spirit * 0.4;
  const baseHit =
    skill.basePower +
    (skill.apScale ?? 0) * ap +
    (skill.spScale ?? 0) * sp;

  const baseCrit =
    skill.school === 'PHYSICAL'
      ? Math.min(0.75, 0.08 + hero.computedStats.agility * 0.0045 + compiled.bonusCritPct / 100)
      : Math.min(0.75, 0.07 + hero.computedStats.intellect * 0.004 + compiled.bonusCritPct / 100);

  const critMult = 1 + baseCrit * 0.75;
  const executeAvgMult = 1 + (compiled.executeBonusPct / 100) * 0.35;
  const aoeTargetMult = skill.targetType === 'AOE_ENEMY' ? 2.4 : 1.0;
  const dotExtra = skill.buffApplied?.dotPower ? skill.buffApplied.dotPower * 6 : 0;

  const avgHit = Math.max(1, Math.round((baseHit * critMult * executeAvgMult + dotExtra) * aoeTargetMult));

  const cycleTicks = Math.max(15, skill.cooldownTicks + skill.castTicks);
  const castsIn30s = Math.max(1, Math.floor(300 / cycleTicks));

  const isHeal = skill.kind === 'HEAL';
  const total30s = avgHit * castsIn30s;
  const dps = isHeal ? 0 : Math.round(total30s / 30);
  const hps = isHeal
    ? Math.round(total30s / 30)
    : Math.round((total30s * (compiled.lifestealPct / 100)) / 30);

  const score = Math.max(dps, hps);
  const scaleFloor = Math.max(15, hero.level * 12);
  let efficiencyRating: DummyDpsPreview['efficiencyRating'] = 'C';
  if (score >= scaleFloor * 2.1) efficiencyRating = 'S';
  else if (score >= scaleFloor * 1.45) efficiencyRating = 'A';
  else if (score >= scaleFloor * 0.95) efficiencyRating = 'B';

  return {
    dps,
    hps,
    avgHit,
    castsIn30s,
    efficiencyRating,
  };
}
