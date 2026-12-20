/**
 * Gate 4 — Simulated Living Auction House & Dynamic Commodity Market
 * Strictly pure TypeScript — zero DOM, React, or Three.js dependencies.
 */

import type { SeededRNG } from '../rng';
import type { RuneId } from '../titanRelicsEngine';

export type AuctionCategory =
  | 'FUEL_AND_SIEGE'
  | 'STABLES_AND_PETS'
  | 'RUNES_AND_CRAFTING'
  | 'CONSUMABLES'
  | 'BOE_GEAR';

export type MarketTrend = 'SURGING' | 'RISING' | 'STABLE' | 'FALLING' | 'CRASHING';

export interface AuctionCommodityDef {
  id: string;
  name: string;
  nameZh: string;
  category: AuctionCategory;
  basePriceGold: number;
  volatility: number; // e.g., 0.14 = +-14% swing
  stackSize: number;
  rewardKind:
    | 'FUEL_CELL'
    | 'ARCANE_DUST'
    | 'PET_TREAT'
    | 'RUNE'
    | 'FLASK'
    | 'BOE_WEAPON';
  runeId?: RuneId;
  flaskId?: string;
  description: string;
  descriptionZh: string;
}

export const AUCTION_COMMODITIES: AuctionCommodityDef[] = [
  {
    id: 'ah_blue_iron_fuel',
    name: 'Blue-Iron Pyrite Fuel Cell',
    nameZh: '蓝铁硫磺燃料电池',
    category: 'FUEL_AND_SIEGE',
    basePriceGold: 32,
    volatility: 0.16,
    stackSize: 2,
    rewardKind: 'FUEL_CELL',
    description: 'Refuels Dwarven Steam War-Rig tanks (+2 Fuel Cells).',
    descriptionZh: '为矮人蒸汽攻城战车补充 2 组蓝铁燃料电池。',
  },
  {
    id: 'ah_goblin_piston_crate',
    name: 'Reinforced Arcane Dust Crate',
    nameZh: '精炼奥术微尘箱',
    category: 'FUEL_AND_SIEGE',
    basePriceGold: 48,
    volatility: 0.14,
    stackSize: 18,
    rewardKind: 'ARCANE_DUST',
    description: 'Contains 18 Arcane Dust for War-Rig garage upgrades & enchanting.',
    descriptionZh: '内含 18 份奥术微尘，用于战车改装与附魔。',
  },
  {
    id: 'ah_savory_pet_treats',
    name: 'Royal Stables Savory Treats',
    nameZh: '皇家马厩秘制战宠肉干',
    category: 'STABLES_AND_PETS',
    basePriceGold: 28,
    volatility: 0.15,
    stackSize: 1,
    rewardKind: 'PET_TREAT',
    description: 'Feeds your active Guardian Pet immediately for massive evolution XP.',
    descriptionZh: '直接喂养守护战宠，加速三阶体型进化。',
  },
  {
    id: 'ah_rune_el',
    name: 'El Rune (Low Tier)',
    nameZh: '艾尔符文 (低阶)',
    category: 'RUNES_AND_CRAFTING',
    basePriceGold: 42,
    volatility: 0.12,
    stackSize: 1,
    rewardKind: 'RUNE',
    runeId: 'EL',
    description: 'Socketable Runeword component.',
    descriptionZh: '符文之语镶嵌材料。',
  },
  {
    id: 'ah_rune_sol',
    name: 'Sol Rune (Mid Tier)',
    nameZh: '索尔符文 (中阶)',
    category: 'RUNES_AND_CRAFTING',
    basePriceGold: 135,
    volatility: 0.18,
    stackSize: 1,
    rewardKind: 'RUNE',
    runeId: 'SOL',
    description: 'Sought-after Runeword rune for Insight & Lore.',
    descriptionZh: '热门符文之语核心符文。',
  },
  {
    id: 'ah_rune_vex',
    name: 'Vex Rune (High Tier)',
    nameZh: '伐克斯符文 (高阶)',
    category: 'RUNES_AND_CRAFTING',
    basePriceGold: 480,
    volatility: 0.22,
    stackSize: 1,
    rewardKind: 'RUNE',
    runeId: 'VEX',
    description: 'Rare High Rune prized by endgame Runeword crafters.',
    descriptionZh: '终局符文之语珍稀高阶符文。',
  },
  {
    id: 'ah_flask_titans',
    name: 'Flask of the Titans',
    nameZh: '泰坦合剂',
    category: 'CONSUMABLES',
    basePriceGold: 75,
    volatility: 0.15,
    stackSize: 1,
    rewardKind: 'FLASK',
    flaskId: 'flask_titans',
    description: 'Grants party-wide +Stamina & Armor world buff immediately.',
    descriptionZh: '立即激活全队泰坦合剂世界增益。',
  },
  {
    id: 'ah_boe_epic_blade',
    name: 'BoE Forged Lionheart Blade',
    nameZh: '装备绑定·狮心锻钢剑',
    category: 'BOE_GEAR',
    basePriceGold: 220,
    volatility: 0.2,
    stackSize: 1,
    rewardKind: 'BOE_WEAPON',
    description: 'Level-scaled Rare/Epic Bind-on-Equip weapon crafted by Alliance smiths.',
    descriptionZh: '随主角等级动态缩放的精良/史诗装绑武器。',
  },
];

export const AUCTION_COMMODITY_BY_ID: Record<string, AuctionCommodityDef> = Object.fromEntries(
  AUCTION_COMMODITIES.map((c) => [c.id, c])
);

const NPC_SELLERS = [
  'Ironforge Foundry Co.',
  'Goldbrook Trading Syndicate',
  'Steamwheedle Cartel',
  'Argent Quartermaster',
  'Sunspire Alchemists',
  'Stormwind Royal Stables',
];

export interface AuctionMarketTicker {
  commodityId: string;
  currentPrice: number;
  basePrice: number;
  changePct: number;
  trend: MarketTrend;
  supply: number;
  demandIndex: number; // 0.6..1.5
  priceHistory: number[]; // Last 12 market cycles
}

export interface AuctionListing {
  id: string;
  commodityId: string;
  sellerName: string;
  isPlayerListing: boolean;
  quantity: number;
  unitPrice: number;
  totalBuyout: number;
  expiresAtTick: number;
}

export interface AuctionTradeRecord {
  id: string;
  tick: number;
  kind: 'BOUGHT' | 'SOLD' | 'CANCELLED';
  commodityName: string;
  quantity: number;
  goldAmount: number;
}

export interface AuctionHouseState {
  marketCycle: number;
  lastMarketTick: number;
  tickers: Record<string, AuctionMarketTicker>;
  listings: AuctionListing[];
  recentTrades: AuctionTradeRecord[];
  totalGoldSpent: number;
  totalGoldEarned: number;
}

export const AUCTION_HOUSE_CUT_PCT = 0.05;
export const AUCTION_MARKET_CYCLE_TICKS = 150; // 15.0 seconds

function classifyTrend(changePct: number): MarketTrend {
  if (changePct >= 14) return 'SURGING';
  if (changePct >= 5) return 'RISING';
  if (changePct <= -14) return 'CRASHING';
  if (changePct <= -5) return 'FALLING';
  return 'STABLE';
}

export function createInitialAuctionHouseState(rng?: SeededRNG): AuctionHouseState {
  const tickers: Record<string, AuctionMarketTicker> = {};
  const listings: AuctionListing[] = [];

  for (let i = 0; i < AUCTION_COMMODITIES.length; i++) {
    const def = AUCTION_COMMODITIES[i];
    const jitter = rng ? 0.92 + rng.next() * 0.16 : 1.0;
    const price = Math.max(5, Math.round(def.basePriceGold * jitter));
    tickers[def.id] = {
      commodityId: def.id,
      currentPrice: price,
      basePrice: def.basePriceGold,
      changePct: Math.round(((price - def.basePriceGold) / def.basePriceGold) * 100),
      trend: 'STABLE',
      supply: 4 + (i % 5),
      demandIndex: 1.0,
      priceHistory: [def.basePriceGold, price],
    };

    // Populate 2 initial NPC buyout listings per commodity
    for (let j = 0; j < 2; j++) {
      const seller = NPC_SELLERS[(i + j) % NPC_SELLERS.length];
      const unitPrice = Math.max(5, Math.round(price * (0.95 + j * 0.08)));
      listings.push({
        id: `ah_init_${def.id}_${j}`,
        commodityId: def.id,
        sellerName: seller,
        isPlayerListing: false,
        quantity: def.stackSize,
        unitPrice,
        totalBuyout: unitPrice,
        expiresAtTick: 36000,
      });
    }
  }

  return {
    marketCycle: 1,
    lastMarketTick: 0,
    tickers,
    listings,
    recentTrades: [],
    totalGoldSpent: 0,
    totalGoldEarned: 0,
  };
}

export function normalizeAuctionHouseState(
  raw?: Partial<AuctionHouseState> | null
): AuctionHouseState {
  const base = createInitialAuctionHouseState();
  if (!raw) return base;
  const tickers: Record<string, AuctionMarketTicker> = { ...base.tickers };
  if (raw.tickers) {
    for (const def of AUCTION_COMMODITIES) {
      if (raw.tickers[def.id]) {
        tickers[def.id] = {
          ...base.tickers[def.id],
          ...raw.tickers[def.id],
          priceHistory: Array.isArray(raw.tickers[def.id].priceHistory)
            ? [...raw.tickers[def.id].priceHistory]
            : [...base.tickers[def.id].priceHistory],
        };
      }
    }
  }
  return {
    marketCycle: Math.max(1, Math.floor(raw.marketCycle ?? 1)),
    lastMarketTick: Math.max(0, Math.floor(raw.lastMarketTick ?? 0)),
    tickers,
    listings: Array.isArray(raw.listings) ? raw.listings.map((l) => ({ ...l })) : base.listings,
    recentTrades: Array.isArray(raw.recentTrades)
      ? raw.recentTrades.slice(0, 12).map((t) => ({ ...t }))
      : [],
    totalGoldSpent: Math.max(0, Math.floor(raw.totalGoldSpent ?? 0)),
    totalGoldEarned: Math.max(0, Math.floor(raw.totalGoldEarned ?? 0)),
  };
}

export interface MarketCycleOutcome {
  playerSalesCompleted: Array<{
    listingId: string;
    commodityId: string;
    commodityName: string;
    quantity: number;
    netGoldEarned: number;
  }>;
  marketShiftSummary: string;
}

/**
 * Advances living Auction House economy: updates supply/demand & prices,
 * refreshes NPC listings, and evaluates NPC buyouts of player-posted auctions.
 */
export function stepAuctionMarketCycle(
  state: AuctionHouseState,
  tick: number,
  rng: SeededRNG
): MarketCycleOutcome {
  state.marketCycle += 1;
  state.lastMarketTick = tick;

  const playerSalesCompleted: MarketCycleOutcome['playerSalesCompleted'] = [];
  let biggestMoverName = '';
  let biggestAbsMove = 0;
  let biggestMovePct = 0;

  // 1. Update mean-reverting commodity prices with supply/demand shocks
  for (const def of AUCTION_COMMODITIES) {
    const ticker = state.tickers[def.id];
    if (!ticker) continue;
    const prevPrice = ticker.currentPrice;

    const demandShock = (rng.next() - 0.5) * 0.28;
    ticker.demandIndex = Number(
      Math.max(0.65, Math.min(1.48, ticker.demandIndex * 0.8 + 0.2 + demandShock)).toFixed(2)
    );
    const supplyDelta = Math.round((rng.next() - 0.5) * 4);
    ticker.supply = Math.max(1, Math.min(16, ticker.supply + supplyDelta));

    // Mean reversion toward basePrice * demandIndex
    const targetPrice = def.basePriceGold * ticker.demandIndex * (1.12 - ticker.supply * 0.015);
    const randomStep = 1 + (rng.next() - 0.5) * def.volatility * 1.4;
    const blended = prevPrice * 0.55 + targetPrice * 0.45;
    const nextPrice = Math.max(
      Math.round(def.basePriceGold * 0.55),
      Math.min(Math.round(def.basePriceGold * 1.85), Math.round(blended * randomStep))
    );

    ticker.currentPrice = nextPrice;
    ticker.changePct = Math.round(((nextPrice - def.basePriceGold) / def.basePriceGold) * 100);
    ticker.trend = classifyTrend(ticker.changePct);
    ticker.priceHistory.push(nextPrice);
    if (ticker.priceHistory.length > 12) ticker.priceHistory.shift();

    if (Math.abs(ticker.changePct) > biggestAbsMove) {
      biggestAbsMove = Math.abs(ticker.changePct);
      biggestMoverName = def.name;
      biggestMovePct = ticker.changePct;
    }
  }

  // 2. Evaluate NPC buyouts of player-posted listings (high chance if priced <= 115% of market)
  const remainingListings: AuctionListing[] = [];
  for (const listing of state.listings) {
    if (listing.expiresAtTick <= tick) continue;

    if (listing.isPlayerListing) {
      const ticker = state.tickers[listing.commodityId];
      const def = AUCTION_COMMODITY_BY_ID[listing.commodityId];
      const marketPrice = ticker?.currentPrice ?? def?.basePriceGold ?? listing.unitPrice;
      const priceRatio = listing.totalBuyout / Math.max(1, marketPrice);

      // Priced at or below market -> 82% sell chance per cycle; up to 1.25x -> 35%; overpriced -> 5%
      const sellChance =
        priceRatio <= 1.0 ? 0.85 : priceRatio <= 1.2 ? 0.45 : priceRatio <= 1.4 ? 0.15 : 0.03;

      if (rng.next() < sellChance) {
        const netGold = Math.max(1, Math.round(listing.totalBuyout * (1 - AUCTION_HOUSE_CUT_PCT)));
        state.totalGoldEarned += netGold;
        const commodityName = def?.name ?? listing.commodityId;
        state.recentTrades.unshift({
          id: `tr_sold_${tick}_${listing.id}`,
          tick,
          kind: 'SOLD',
          commodityName,
          quantity: listing.quantity,
          goldAmount: netGold,
        });
        if (state.recentTrades.length > 12) state.recentTrades.pop();
        playerSalesCompleted.push({
          listingId: listing.id,
          commodityId: listing.commodityId,
          commodityName,
          quantity: listing.quantity,
          netGoldEarned: netGold,
        });
        continue;
      }
      remainingListings.push(listing);
    } else {
      // Keep non-expired NPC listings that aren't stale
      if (rng.next() > 0.25) {
        remainingListings.push(listing);
      }
    }
  }

  // 3. Replenish NPC listings so every commodity has 2–3 fresh buyouts
  for (const def of AUCTION_COMMODITIES) {
    const ticker = state.tickers[def.id];
    const npcCount = remainingListings.filter(
      (l) => !l.isPlayerListing && l.commodityId === def.id
    ).length;
    for (let k = npcCount; k < 2; k++) {
      const spread = 0.92 + rng.next() * 0.18;
      const price = Math.max(5, Math.round((ticker?.currentPrice ?? def.basePriceGold) * spread));
      remainingListings.push({
        id: `ah_c${state.marketCycle}_${def.id}_${k}_${tick}`,
        commodityId: def.id,
        sellerName: NPC_SELLERS[Math.floor(rng.next() * NPC_SELLERS.length)],
        isPlayerListing: false,
        quantity: def.stackSize,
        unitPrice: price,
        totalBuyout: price,
        expiresAtTick: tick + 12000,
      });
    }
  }

  state.listings = remainingListings;
  const sign = biggestMovePct >= 0 ? '+' : '';
  return {
    playerSalesCompleted,
    marketShiftSummary: biggestMoverName
      ? `Market Cycle #${state.marketCycle}: ${biggestMoverName} (${sign}${biggestMovePct}%)`
      : `Market Cycle #${state.marketCycle} updated`,
  };
}
