/**
 * Chronicles of Dawnshire (v4.0 Titan Architecture)
 * 6 Classes · 18 Season of Discovery (SoD) Cross-Role Engravings
 * Strictly aligned with 20Hz (50ms/tick) deterministic combat kernel.
 * Zero DOM, React, or Three.js dependencies.
 */

export type EngravingSlot = 'CHEST' | 'HANDS' | 'CLOAK';
export type ClassId = 'PALADIN' | 'WARRIOR' | 'PRIEST' | 'MAGE' | 'ROGUE' | 'RANGER';
export type RoleId = 'TANK' | 'HEALER' | 'DPS';

export interface EngravingDef {
  id: string;
  classId: ClassId;
  slot: EngravingSlot;
  name: string;
  zhName: string;
  iconSlug: string;
  roleOverride?: RoleId;
  threatMultiplier?: number;
  armorMultiplier?: number;
  grantedSkillId?: string;
  mechanics: {
    trigger: 'PASSIVE' | 'ON_HIT' | 'ON_CRIT' | 'ON_BLOCK' | 'ON_PARRY' | 'ON_CAST' | 'ON_DAMAGE_TAKEN';
    icdTicks: number; // 20 ticks = 1.0s
    params: Record<string, number | string | boolean>;
  };
  unlockSource: string;
  description: string;
}

export const SOD_ENGRAVINGS: readonly EngravingDef[] = [
  // ==========================================
  // 1. PALADIN (Dawnbringer 圣骑士)
  // ==========================================
  {
    id: 'ENG_PAL_AEGIS_MARTYR',
    classId: 'PALADIN',
    slot: 'CHEST',
    name: 'Aegis of the Martyr',
    zhName: '殉道者神盾',
    iconSlug: 'shield-reflect',
    roleOverride: 'TANK',
    threatMultiplier: 1.9,
    mechanics: {
      trigger: 'ON_BLOCK',
      icdTicks: 10, // 0.5s ICD
      params: { holySplashApCoeff: 0.45, radiusMeters: 6, manaRestorePct: 0.02, redoubtBlockBonusPct: 30 },
    },
    unlockSource: 'Act I 闪金镇修道院地下墓穴：净化被亵渎的骑士盾牌',
    description: '格挡任何攻击时向周围 6 码迸发神圣震波（0.45 AP 神圣伤害，附带 1.9 倍高额群拉仇恨），并恢复 2% 最大法力值。',
  },
  {
    id: 'ENG_PAL_CRUSADER_STRIKE',
    classId: 'PALADIN',
    slot: 'HANDS',
    name: 'Seal of the Zealot',
    zhName: '狂热十字军打击',
    iconSlug: 'zeus-sword',
    grantedSkillId: 'SKILL_PAL_CRUSADER_STRIKE',
    mechanics: {
      trigger: 'ON_HIT',
      icdTicks: 0,
      params: { weaponDamagePct: 1.15, refreshJudgementDuration: true, partyManaReturnPct: 0.015 },
    },
    unlockSource: 'Act II 西部荒野灯塔：击败精锐兄弟会审判官掉落圣契',
    description: '解锁瞬发【十字军打击】（4.5秒冷却）：造成 115% 武器神圣伤害，刷新目标身上所有审判持续时间，并为小队回复 1.5% 法力。',
  },
  {
    id: 'ENG_PAL_BEACON_DAWN',
    classId: 'PALADIN',
    slot: 'CLOAK',
    name: 'Beacon of Dawn',
    zhName: '黎明道标',
    iconSlug: 'sunbeams',
    roleOverride: 'HEALER',
    mechanics: {
      trigger: 'ON_CAST',
      icdTicks: 0,
      params: { transferHealRatio: 0.65, overhealToShieldRatio: 0.25, durationTicks: 1200 },
    },
    unlockSource: 'Act III 血色大教堂图书馆：拼合三页遗失的光明圣典',
    description: '将主坦克标记为【黎明道标】：你对任何小队成员施放的直接治疗，会将 65% 的治疗量无损复制给道标目标；溢出的过量治疗 25% 转化为圣光护盾。',
  },

  // ==========================================
  // 2. WARRIOR (Vanguard 战士)
  // ==========================================
  {
    id: 'ENG_WAR_GLADIATOR_STANCE',
    classId: 'WARRIOR',
    slot: 'CHEST',
    name: 'Gladiator Stance',
    zhName: '角斗士姿态',
    iconSlug: 'spartan-helmet',
    roleOverride: 'DPS',
    threatMultiplier: 0.8,
    mechanics: {
      trigger: 'PASSIVE',
      icdTicks: 0,
      params: { armorToApRatio: 0.18, shieldSlamCdResetChance: 0.30, attackSpeedBonusPct: 20 },
    },
    unlockSource: '荆棘谷竞技场世界事件：单场击败 2 波竞争佣兵小队',
    description: '持盾时可切换为【角斗士输出职责】：将盾牌护甲值的 18% 转化为攻击强度，攻速提升 20%，且毁灭打击有 30% 概率立刻重置盾牌猛击冷却并使其无怒气消耗。',
  },
  {
    id: 'ENG_WAR_WARBRINGER',
    classId: 'WARRIOR',
    slot: 'HANDS',
    name: 'Warbringer Juggernaut',
    zhName: '战神冲锋',
    iconSlug: 'charging-bull',
    mechanics: {
      trigger: 'ON_CAST',
      icdTicks: 0,
      params: { allowInCombatCharge: true, removeRootsAndSlows: true, bonusRageGenerated: 15, stunTicks: 30 },
    },
    unlockSource: 'Act II 死亡矿井熔炉车间：在不受熔岩伤害的情况下击败地精工匠',
    description: '【冲锋】与【拦截】可在战斗中无视姿态随时释放，施放时解除自身定身与减速，额外产生 15 点怒气并使路径上所有敌人昏迷 1.5 秒。',
  },
  {
    id: 'ENG_WAR_BLOOD_SURGE',
    classId: 'WARRIOR',
    slot: 'CLOAK',
    name: 'Rallying Bloodsurge',
    zhName: '血涌集结',
    iconSlug: 'battle-gear',
    grantedSkillId: 'SKILL_WAR_RALLYING_CRY',
    mechanics: {
      trigger: 'ON_CRIT',
      icdTicks: 60, // 3s ICD
      params: { instantSlamProc: true, leechOnBleedPct: 0.15, raidTempMaxHpPct: 20 },
    },
    unlockSource: 'Act III 赤脊山断桥保卫战：全员存活守住 5 波黑石兽人突袭',
    description: '解锁团队减伤大招【集结呐喊】（全团临时生命上限 +20%，持续 10 秒）；此外近战暴击使下一次猛击变为瞬发，且流血伤害的 15% 治疗自身。',
  },

  // ==========================================
  // 3. PRIEST (Cleric 牧师 —— 含暗影恶魔坦跨界!)
  // ==========================================
  {
    id: 'ENG_PRI_VOID_METAMORPHOSIS',
    classId: 'PRIEST',
    slot: 'CHEST',
    name: 'Void Metamorphosis',
    zhName: '虚空化身（暗牧法系坦）',
    iconSlug: 'evil-wings',
    roleOverride: 'TANK',
    threatMultiplier: 2.25,
    armorMultiplier: 3.8,
    grantedSkillId: 'SKILL_PRI_VOID_TAUNT',
    mechanics: {
      trigger: 'ON_DAMAGE_TAKEN',
      icdTicks: 20,
      params: { critImmunityBonusPct: 6, mindBlastSoulBarrierCoeff: 1.4, manaRestoreOnHitPct: 0.03 },
    },
    unlockSource: 'Act IV 暮色森林乌鸦岭墓穴：吸收三块暗影裂隙水晶完成虚空试炼',
    description: '【跨界职责：虚空主坦】化身暗影实体，护甲值提高 280%，免暴击率提高 6%，获得【虚空低语（嘲讽）】。心灵震爆产生巨额仇恨并生成相当于伤害量 140% 的灵魂吸收盾，受击回蓝 3%。',
  },
  {
    id: 'ENG_PRI_PENANCE',
    classId: 'PRIEST',
    slot: 'HANDS',
    name: 'Grace of Penance',
    zhName: '苦修恩典',
    iconSlug: 'angel-outfit',
    grantedSkillId: 'SKILL_PRI_PENANCE',
    mechanics: {
      trigger: 'ON_CAST',
      icdTicks: 0,
      params: { boltsCount: 3, channelTicks: 30, allyHealSpCoeff: 0.85, enemyDmgSpCoeff: 0.70 },
    },
    unlockSource: 'Act I 北郡修道院声望达到尊敬后完成神父试炼',
    description: '解锁【苦修】（9秒冷却）：在 1.5 秒内向目标连续发射 3 道神圣光辉；对友方造成巨额瞬抬治疗并叠加减伤层数，对敌方造成神圣爆发伤害。',
  },
  {
    id: 'ENG_PRI_VAMPIRIC_DOMINANCE',
    classId: 'PRIEST',
    slot: 'CLOAK',
    name: 'Vampiric Dominance',
    zhName: '吸血鬼支配',
    iconSlug: 'bleeding-heart',
    mechanics: {
      trigger: 'ON_HIT',
      icdTicks: 0,
      params: { shadowDmgToPartyHealRatio: 0.20, shadowDmgToPartyManaRatio: 0.04 },
    },
    unlockSource: '血色修道院墓地区隐藏稀有首领【永醒者】掉落',
    description: '你造成的所有暗影持续伤害（痛、精神鞭笞）会将 20% 转化为对小队全体成员的均摊治疗，并将 4% 转化为小队法力回复（真正的暗牧充电宝）。',
  },

  // ==========================================
  // 4. MAGE (Arcanist 法师 —— 含时光奥术奶跨界!)
  // ==========================================
  {
    id: 'ENG_MAG_CHRONO_HEALER',
    classId: 'MAGE',
    slot: 'CHEST',
    name: 'Chronostatic Preservation',
    zhName: '时光回溯（奥术治疗师）',
    iconSlug: 'sands-of-time',
    roleOverride: 'HEALER',
    threatMultiplier: 0.65,
    grantedSkillId: 'SKILL_MAG_TEMPORAL_BEACON',
    mechanics: {
      trigger: 'ON_HIT',
      icdTicks: 0,
      params: { arcaneDmgToHealRatio: 0.85, rewindRecentDmgWindowTicks: 100, rewindPct: 0.30 },
    },
    unlockSource: '暴风城法师塔秘藏室：解开破损的青铜龙沙漏谜题',
    description: '【跨界职责：时光治疗者】可对队友施加持续 30 秒的【时光信标】（最多同时存在 5 个）；你造成的所有奥术伤害会按 85% 比例转化为对所有信标队友的时光治疗，且大招【时间倒流】可瞬间抹除目标过去 5 秒内受到的 30% 伤害！',
  },
  {
    id: 'ENG_MAG_HOT_STREAK',
    classId: 'MAGE',
    slot: 'HANDS',
    name: 'Ignite Hot Streak',
    zhName: '炽热连击',
    iconSlug: 'fireball',
    mechanics: {
      trigger: 'ON_CRIT',
      icdTicks: 10,
      params: { consecutiveCritsRequired: 2, freeInstantSkillId: 'SKILL_MAG_PYROBLAST', igniteBurnOver4sPct: 0.40 },
    },
    unlockSource: 'Act III 黑石山外围：使用冰霜法术熄灭火焰元素领主核心',
    description: '火球术、灼烧或火焰冲击连续造成 2 次暴击后，你的下一发【炎爆术】变为瞬发且不消耗法力值；所有火焰暴击额外使目标在 4 秒内燃烧 40% 伤害。',
  },
  {
    id: 'ENG_MAG_LIVING_FROSTFIRE',
    classId: 'MAGE',
    slot: 'CLOAK',
    name: 'Spellfrost Living Bomb',
    zhName: '霜火活体炸弹',
    iconSlug: 'frostfire',
    grantedSkillId: 'SKILL_MAG_LIVING_BOMB',
    mechanics: {
      trigger: 'ON_CAST',
      icdTicks: 0,
      params: { dotDurationTicks: 160, explosionRadiusMeters: 8, triggersShatterCombo: true },
    },
    unlockSource: '死亡矿井地精铸造厂首领掉落工程学奥术图纸',
    description: '解锁【霜火炸弹】：在目标身上引燃双重元素，8 秒后剧烈爆炸对 8 码内所有敌人造成霜火伤害；享受冰冻【碎冰】双倍暴击加成！',
  },

  // ==========================================
  // 5. ROGUE (Shadowblade 盗贼 —— 含剑舞闪避坦跨界!)
  // ==========================================
  {
    id: 'ENG_ROG_BLADE_DANCE_TANK',
    classId: 'ROGUE',
    slot: 'CHEST',
    name: 'Just a Flesh Wound',
    zhName: '皮外伤（剑舞招架坦）',
    iconSlug: 'crossed-sabres',
    roleOverride: 'TANK',
    threatMultiplier: 2.1,
    armorMultiplier: 1.85,
    grantedSkillId: 'SKILL_ROG_TEASE_TAUNT',
    mechanics: {
      trigger: 'ON_PARRY',
      icdTicks: 15, // 0.75s ICD
      params: { physicalDrPct: 22, critImmunityPct: 6, parryPerComboPointPct: 6, riposteAoeApCoeff: 0.55 },
    },
    unlockSource: 'Act II 西部荒野迪菲亚藏身处：在未受任何伤害的情况下单挑击败剑术教头',
    description: '【跨界职责：闪避招架坦】物理减伤提高 22%，免暴击 +6%，获得【挑衅（嘲讽）】。终结技每消耗 1 个连击点提供 6% 招架率（最高 +30%）；每次成功闪避或招架立即自动触发【还击剑风】横扫前方敌人造成高仇恨！',
  },
  {
    id: 'ENG_ROG_SHADOWSTEP_KICK',
    classId: 'ROGUE',
    slot: 'HANDS',
    name: 'Shadowstep Executioner',
    zhName: '暗影步处决',
    iconSlug: 'ninja-heroic-stance',
    grantedSkillId: 'SKILL_ROG_SHADOWSTEP',
    mechanics: {
      trigger: 'ON_CAST',
      icdTicks: 0,
      params: { rangeMeters: 25, offGcd: true, nextSkillDmgBonusPct: 25, autoInterruptOnArrival: true },
    },
    unlockSource: '暮色森林夜色镇守夜人密探声望崇敬解锁',
    description: '解锁不占公共冷却（Off-GCD）的【暗影步】（12秒冷却）：瞬间闪现至 25 码内目标背后，若目标正在读条则自动触发一次免费打断，并使下一次背刺/毁伤伤害提高 25%。',
  },
  {
    id: 'ENG_ROG_DEADLY_BREW',
    classId: 'ROGUE',
    slot: 'CLOAK',
    name: 'Deadly Alchemical Brew',
    zhName: '致命毒药大师',
    iconSlug: 'poison-bottle',
    mechanics: {
      trigger: 'ON_HIT',
      icdTicks: 5,
      params: { applyInstantPoisonChance: 0.35, maxDeadlyStacks: 5, ruptureEnergyRefund: 15 },
    },
    unlockSource: '暴风城旧城区军情七处（SI:7）毒物试炼任务奖励',
    description: '你的武器无需涂毒即可自动附带速效与致命双重毒素；叠满 5 层致命毒药后，每次近战命中额外触发一次自然毒爆，且割裂跳完时返还 15 点能量。',
  },

  // ==========================================
  // 6. RANGER (Wildstalker 游侠/猎人 —— 含战宠副坦与双持近战跨界!)
  // ==========================================
  {
    id: 'ENG_RAN_ALPHA_BEAR_TANK',
    classId: 'RANGER',
    slot: 'CHEST',
    name: 'Alpha Pack Warden',
    zhName: '兽群首领（重装巨熊坦）',
    iconSlug: 'bear-head',
    roleOverride: 'TANK',
    threatMultiplier: 2.0,
    mechanics: {
      trigger: 'PASSIVE',
      icdTicks: 0,
      params: { petHpInheritRatio: 1.45, petArmorInheritRatio: 2.2, petCleaveSwipeTargets: 4, spiritBondHealPctPer2s: 0.03 },
    },
    unlockSource: 'Act I 艾尔文森林深处：驯服并治愈传奇银鬃巨熊【老布朗】',
    description: '【跨界职责：巨熊战宠主坦/10人本副坦】召唤披甲铁鬃战熊，继承主人 145% 生命值与 220% 护甲，普攻变为 4 目标顺劈咆哮并自带嘲讽；灵魂联结每 2 秒为你和战熊回复 3% 最大生命。',
  },
  {
    id: 'ENG_RAN_RAPTOR_MELEE',
    classId: 'RANGER',
    slot: 'HANDS',
    name: 'Dual-Wield Raptor Fury',
    zhName: '双持猛禽狂怒',
    iconSlug: 'crossed-axes',
    mechanics: {
      trigger: 'ON_HIT',
      icdTicks: 0,
      params: { dualWieldOffhandPenaltyRemoved: true, raptorStrikeCooldownSec: 3, flankingStrikePetSync: true },
    },
    unlockSource: '荆棘谷奈辛瓦里狩猎营地：猎杀猛虎、黑豹与迅猛龙王解锁',
    description: '彻底转型【近战双持游侠】：取消副手武器命中惩罚，【猛禽一击】变为双武器同时挥砍且与战宠协同发动【侧翼打击】，暴击时叠加最高 30% 近战攻速！',
  },
  {
    id: 'ENG_RAN_LONE_SNIPER',
    classId: 'RANGER',
    slot: 'CLOAK',
    name: 'Lone Wolf Marksman',
    zhName: '孤狼神射手',
    iconSlug: 'bow-arrow',
    mechanics: {
      trigger: 'PASSIVE',
      icdTicks: 0,
      params: { requireNoActivePet: true, rangedDmgMultiplier: 1.28, aimedShotPierceTargets: 3 },
    },
    unlockSource: '赤脊山峭壁狙击试炼：在 30 码极限距离一击射落黑石传令官',
    description: '不召唤宠物出战时，你的所有远程射击伤害提高 28%，且【瞄准射击】箭矢可穿透直线上最多 3 个敌人并附带破甲效果。',
  },
] as const;

export const ENGRAVING_BY_ID: Record<string, EngravingDef> = Object.fromEntries(
  SOD_ENGRAVINGS.map((e) => [e.id, e]),
);
