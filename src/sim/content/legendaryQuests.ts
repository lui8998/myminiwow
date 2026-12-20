/**
 * Chronicles of Dawnshire (v4.0 Titan Architecture)
 * 2 Legendary Weapon Cross-Dungeon Epic Quest Chains.
 * Pure TypeScript (zero DOM / React / Three.js imports).
 */

import type { ClassId } from './engravings';

export interface LegendaryQuestChainDef {
  id: string;
  weaponId: string;
  weaponName: string;
  zhWeaponName: string;
  eligibleClasses: ClassId[];
  weaponSlot: 'MAIN_HAND_1H' | 'TWO_HAND';
  glbModelAssetKey: string;
  steps: Array<{
    stepIndex: number;
    title: string;
    requirementType:
      | 'RARE_BOSS_DROP'
      | 'CRAFT_AND_AUCTION_MATS'
      | 'BOSS_MECHANIC_INFUSION'
      | 'SUMMONED_BOSS_DUEL';
    details: string;
    requiredItems?: Array<{
      itemId: string;
      count: number;
      dropSource: string;
      dropRate: number;
    }>;
  }>;
  finalWeaponStats: {
    itemLevel: number;
    dps: number;
    swingSpeedSec: number;
    primaryStats: Record<string, number>;
    legendaryProc: {
      name: string;
      procChanceOnHit: number;
      icdTicks: number;
      vfxKey: string;
      mechanicsDescription: string;
    };
  };
}

export const LEGENDARY_WEAPON_CHAINS: readonly LegendaryQuestChainDef[] = [
  // =========================================================================
  // 传说武器 1：逐风者的雷霆圣剑 (Stormseeker)
  // =========================================================================
  {
    id: 'LEG_CHAIN_STORMSEEKER',
    weaponId: 'ITEM_LEG_STORMSEEKER_BLADE',
    weaponName: 'Stormseeker, Blessed Blade of the Windlord',
    zhWeaponName: '逐风者·风暴领主的祝福圣剑',
    eligibleClasses: ['WARRIOR', 'PALADIN', 'ROGUE', 'RANGER'],
    weaponSlot: 'MAIN_HAND_1H',
    glbModelAssetKey: 'weapon_legendary_twin_prong_thunderblade',
    steps: [
      {
        stepIndex: 1,
        title: '沉睡的风领主左右镣铐（刷“左右脸”）',
        requirementType: 'RARE_BOSS_DROP',
        details:
          '在大秘境 +8 层以上的【黑石尖塔（Blackcrag Spire）】与【死亡矿井英雄重制首领】处分别集齐左、右两半风领主禁锢腕轮。拾取任一半脸即自动触发隐藏史诗任务卷轴！',
        requiredItems: [
          {
            itemId: 'MAT_WINDLORD_BINDING_LEFT',
            count: 1,
            dropSource: '大秘境 +8 以上：黑石尖塔【缚龙者萨洛克斯】',
            dropRate: 0.06,
          },
          {
            itemId: 'MAT_WINDLORD_BINDING_RIGHT',
            count: 1,
            dropSource: '大秘境 +8 以上：铁湾死矿【大工匠哈兰】或世界Boss',
            dropRate: 0.06,
          },
        ],
      },
      {
        stepIndex: 2,
        title: '十块源质奥金锭的淬炼（联动采集与模拟拍卖行）',
        requirementType: 'CRAFT_AND_AUCTION_MATS',
        details:
          '前往黑石深处寻找失踪的高阶铁匠幽灵，提交 10 块【源质镀金锭】与 1 颗【火焰领主精华】（可通过野外挂机挖矿熔炼，或在动态拍卖行趁低价扫货囤积合成）。',
        requiredItems: [
          {
            itemId: 'MAT_ELEMENTIUM_BAR',
            count: 10,
            dropSource: '铁匠铺熔炼（奥金锭 x3 + 元素助熔剂）或拍卖行竞拍',
            dropRate: 1.0,
          },
          {
            itemId: 'MAT_ESSENCE_OF_THE_FIRELORD',
            count: 1,
            dropSource: '10人微缩团本【黑曜圣殿】一号首领必掉',
            dropRate: 1.0,
          },
        ],
      },
      {
        stepIndex: 3,
        title: '唤醒桑德兰风王子（专属 5 人战术试炼 Boss）',
        requirementType: 'SUMMONED_BOSS_DUEL',
        details:
          '在赤脊山风暴祭坛捏碎左右禁锢腕轮，召唤隐藏首领【风王子桑德拉尔】！该 Boss 每 12 秒释放全屏飓风牵引与闪电链，必须在 3 分钟狂暴前将其击败并拾取【风暴之吻剑柄】，当场全屏降下金色光柱铸成神剑！',
      },
    ],
    finalWeaponStats: {
      itemLevel: 65,
      dps: 148.5,
      swingSpeedSec: 1.9,
      primaryStats: { agility: 32, stamina: 40, natureResist: 30, fireResist: 20 },
      legendaryProc: {
        name: '雷霆飓风连锁（Cyclone Chain）',
        procChanceOnHit: 0.28,
        icdTicks: 20,
        vfxKey: 'VFX_GIANT_LIGHTNING_TORNADO_AND_5_CHAIN_ARC',
        mechanicsDescription:
          '近战命中时有 28% 概率召唤一道擎天雷霆龙卷风轰击主目标造成 450 (+0.6 AP) 自然伤害，并弹射周围最多 5 个敌人：使所有被电弧击中的怪物攻击速度降低 25%、自然抗性降低 30%，且产生相当于伤害量 260% 的恐怖群体仇恨（全游戏最强防战/防骑/闪避贼群拉与菜刀神器）！',
      },
    },
  },

  // =========================================================================
  // 传说武器 2：萨弗隆·黑曜炎魔之手 (Sulfuron)
  // =========================================================================
  {
    id: 'LEG_CHAIN_SULFURON_CATACLYSM',
    weaponId: 'ITEM_LEG_SULFURON_WARHAMMER',
    weaponName: 'Sulfuron, Hammer of the Obsidian Flame',
    zhWeaponName: '萨弗隆·黑曜炎魔之手',
    eligibleClasses: ['PALADIN', 'WARRIOR', 'PRIEST', 'MAGE'],
    weaponSlot: 'TWO_HAND',
    glbModelAssetKey: 'weapon_legendary_molten_spiked_greatmace',
    steps: [
      {
        stepIndex: 1,
        title: '锻造紫装底材【萨弗隆战锤】',
        requirementType: 'CRAFT_AND_AUCTION_MATS',
        details:
          '先从血色修道院或黑石尖塔军需官处取得锻造图纸，收集 8 块【萨弗隆铁锭】与 20 颗【山脉之血】，在闪金镇大师铁砧上率先打造出史诗级紫装底材锤。',
        requiredItems: [
          {
            itemId: 'MAT_SULFURON_INGOT',
            count: 8,
            dropSource: '世界入侵事件首领 / 黑石尖塔巨人掉落 / 拍卖行',
            dropRate: 0.35,
          },
          {
            itemId: 'MAT_BLOOD_OF_MOUNTAIN',
            count: 20,
            dropSource: '野外黑铁矿脉暴击伴生（4%概率）',
            dropRate: 0.04,
          },
        ],
      },
      {
        stepIndex: 2,
        title: '黑曜龙息灌注（高难度副本机制成就）',
        requirementType: 'BOSS_MECHANIC_INFUSION',
        details:
          '主角色必须亲自装备紫装底材【萨弗隆战锤】进入 10 人微缩团本【黑曜圣殿】，在最终首领【黑龙主母奈克萨莉亚】释放 P2 深呼吸烈焰时开启减伤硬吃一次吐息使锤身融化充能，并在该场战斗中不死通关！',
      },
      {
        stepIndex: 3,
        title: '镶嵌【炎魔之眼】晋升传说',
        requirementType: 'RARE_BOSS_DROP',
        details:
          '取得黑曜圣殿史诗难度（或 +15 大秘境限时三箱）低概率掉落的传说核心【炎魔之眼】，将其按入充能完毕的战锤之中，可在【碎星物理巨锤】与【焚天法伤权杖】两种终极形态间自由切换！',
        requiredItems: [
          {
            itemId: 'MAT_EYE_OF_RAGNAROK',
            count: 1,
            dropSource: '10人团本【黑曜圣殿】最终首领 或 +15 大秘境周常宝库',
            dropRate: 0.08,
          },
        ],
      },
    ],
    finalWeaponStats: {
      itemLevel: 65,
      dps: 215.0,
      swingSpeedSec: 3.7,
      primaryStats: { strength: 52, intellect: 52, stamina: 58, critChancePct: 10, spellPower: 185 },
      legendaryProc: {
        name: '净世陨石火球（Meteor Cataclysm）',
        procChanceOnHit: 0.22,
        icdTicks: 50,
        vfxKey: 'VFX_SKY_METEOR_IMPACT_AND_MAGMA_CRATER',
        mechanicsDescription:
          '近战挥击命中或直接法术/治疗暴击时，有 22% 概率从天穹召唤一颗直径 8 码的熔岩陨石砸向目标区域：造成 920 (+0.85 AP 或 +1.1 SP) 巨额火焰范围伤害并击倒非首领敌人 1.5 秒；留下的熔岩火坑在 6 秒内灼烧敌人，并为站在火坑内的友方英雄提供 +15% 急速与每秒火焰回血！',
      },
    },
  },
] as const;
