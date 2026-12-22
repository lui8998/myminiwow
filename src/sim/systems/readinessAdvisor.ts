import { scoreItemForClass } from '../formulas';
import { ALL_EQUIP_SLOTS } from '../lootGenerator';
import type { GeneratedItem, SimSnapshot } from '../types';

export type ReadinessActionKind = 'EQUIP_ALL' | 'OPEN_TALENTS' | 'OPEN_FORGE' | 'READY';

export interface PartyReadinessReport {
  hasAdvisory: boolean;
  emptySlotCount: number;
  bagUpgradeCount: number;
  unspentTalentPoints: number;
  affordableWeaponUpgrades: number;
  primaryAction: ReadinessActionKind;
  headlineZh: string;
  headlineEn: string;
  detailZh: string;
  detailEn: string;
  ctaLabelZh: string;
  ctaLabelEn: string;
}

export function getForgeUpgradeCost(item: GeneratedItem): { gold: number; dust: number } {
  const lvl = item.upgradeLevel ?? 0;
  return {
    gold: Math.round(35 + item.itemLevel * 5 + lvl * 45),
    dust: Math.round(5 + Math.floor(item.itemLevel / 4) + lvl * 8),
  };
}

/**
 * Pure deterministic pre-battle readiness evaluator ("防裸奔智能整备检测").
 * Scans all 5 party heroes across all 12 equipment slots, bag upgrades,
 * unspent talent points, and affordable MainHand blacksmith upgrades.
 */
export function evaluatePartyReadiness(snapshot: SimSnapshot): PartyReadinessReport {
  let emptySlotCount = 0;
  let bagUpgradeCount = 0;
  let unspentTalentPoints = 0;
  let affordableWeaponUpgrades = 0;

  for (const hero of snapshot.party) {
    unspentTalentPoints += Math.max(0, hero.talentPointsAvailable ?? 0);

    const classId = hero.classId;
    if (!classId) continue;

    for (const slot of ALL_EQUIP_SLOTS) {
      const current = hero.equipment[slot];
      if (!current) {
        emptySlotCount += 1;
      }
      const curScore = current ? scoreItemForClass(current, classId) : -1;
      const hasBetterInBag = snapshot.inventory.some(
        (cand) => cand.slot === slot && scoreItemForClass(cand, classId) > curScore + 0.05,
      );
      if (hasBetterInBag) {
        bagUpgradeCount += 1;
      }
    }

    const mh = hero.equipment.MainHand;
    if (mh && (mh.upgradeLevel ?? 0) < 5) {
      const cost = getForgeUpgradeCost(mh);
      if (snapshot.gold >= cost.gold && snapshot.arcaneDust >= cost.dust) {
        affordableWeaponUpgrades += 1;
      }
    }
  }

  if (bagUpgradeCount > 0) {
    return {
      hasAdvisory: true,
      emptySlotCount,
      bagUpgradeCount,
      unspentTalentPoints,
      affordableWeaponUpgrades,
      primaryAction: 'EQUIP_ALL',
      headlineZh: `战前整备：发现 ${bagUpgradeCount} 处高阶装备可换装`,
      headlineEn: `Readiness: ${bagUpgradeCount} gear upgrades in pack`,
      detailZh:
        unspentTalentPoints > 0
          ? `背包有更强装备且尚有 ${unspentTalentPoints} 点天赋未分配`
          : '一键即可为 5 人小队穿戴最优战利品，战力立涨！',
      detailEn:
        unspentTalentPoints > 0
          ? `Better gear in pack + ${unspentTalentPoints} unspent talent pts.`
          : 'Auto-equip best gear across all 5 party members.',
      ctaLabelZh: '一键智能整备',
      ctaLabelEn: 'Auto-Equip All',
    };
  }

  if (unspentTalentPoints > 0) {
    return {
      hasAdvisory: true,
      emptySlotCount,
      bagUpgradeCount,
      unspentTalentPoints,
      affordableWeaponUpgrades,
      primaryAction: 'OPEN_TALENTS',
      headlineZh: `战前整备：小队有 ${unspentTalentPoints} 点天赋待点亮`,
      headlineEn: `Readiness: ${unspentTalentPoints} unspent talent pts`,
      detailZh: '点亮 5 层专精树金色连线，提前解锁终极奥义！',
      detailEn: 'Unlock 5-tier spec nodes and capstone ultimates.',
      ctaLabelZh: '点亮天赋树',
      ctaLabelEn: 'Open Talents',
    };
  }

  if (affordableWeaponUpgrades > 0) {
    return {
      hasAdvisory: true,
      emptySlotCount,
      bagUpgradeCount,
      unspentTalentPoints,
      affordableWeaponUpgrades,
      primaryAction: 'OPEN_FORGE',
      headlineZh: `铁匠提醒：${affordableWeaponUpgrades} 把主手神兵可升星`,
      headlineEn: `Forge Ready: ${affordableWeaponUpgrades} MainHand upgrades`,
      detailZh: '金币与奥术之尘充裕，前往铁匠炉强化升星或武器附魔！',
      detailEn: 'Upgrade weapon stars or apply enchants at the Forge.',
      ctaLabelZh: '前往铁匠炉',
      ctaLabelEn: 'Open Forge',
    };
  }

  if (emptySlotCount > 0) {
    return {
      hasAdvisory: true,
      emptySlotCount,
      bagUpgradeCount,
      unspentTalentPoints,
      affordableWeaponUpgrades,
      primaryAction: 'OPEN_FORGE',
      headlineZh: `防裸奔提醒：尚有 ${emptySlotCount} 个装备槽位空缺`,
      headlineEn: `Warning: ${emptySlotCount} empty gear slots`,
      detailZh: '前往专业工坊锻造神兵或探索区域秘匣补齐装备！',
      detailEn: 'Craft gear in Professions or open regional chests.',
      ctaLabelZh: '前往打造补齐',
      ctaLabelEn: 'Craft Gear',
    };
  }

  return {
    hasAdvisory: false,
    emptySlotCount: 0,
    bagUpgradeCount: 0,
    unspentTalentPoints: 0,
    affordableWeaponUpgrades: 0,
    primaryAction: 'READY',
    headlineZh: '全队整备完好',
    headlineEn: 'Warband Combat Ready',
    detailZh: '全员 12 槽装备齐全、状态满载！',
    detailEn: 'All 12 slots equipped and ready.',
    ctaLabelZh: '状态良好',
    ctaLabelEn: 'Ready',
  };
}
