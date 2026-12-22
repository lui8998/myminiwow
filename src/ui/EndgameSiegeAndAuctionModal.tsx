import React, { useState } from 'react';
import { Castle, Coins, Flame, RefreshCw, Skull, TrendingDown, TrendingUp, X } from 'lucide-react';
import {
  AUCTION_COMMODITIES,
  AUCTION_COMMODITY_BY_ID,
} from '../sim/systems/auctionHouseSim';
import {
  MYTHIC_AFFIX_CATALOG,
  resolveMythicAffixesForLevel,
  SIEGE_INVASION_CATALOG,
} from '../sim/systems/siegeAndRaidEngine';
import { useGameStore } from '../store/useGameStore';

type WarRoomTab = 'SIEGE' | 'MYTHIC' | 'RAID' | 'AUCTION';

export const EndgameSiegeAndAuctionModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);

  const startSiegeInvasion = useGameStore((s) => s.startSiegeInvasion);
  const startMythicKeystone = useGameStore((s) => s.startMythicKeystone);
  const enterTenManRaid = useGameStore((s) => s.enterTenManRaid);
  const buyAuctionListing = useGameStore((s) => s.buyAuctionListing);
  const postPlayerAuction = useGameStore((s) => s.postPlayerAuction);
  const cancelPlayerAuction = useGameStore((s) => s.cancelPlayerAuction);
  const tickAuctionHouseMarket = useGameStore((s) => s.tickAuctionHouseMarket);

  const [tab, setTab] = useState<WarRoomTab>('SIEGE');
  const [keystoneLevel, setKeystoneLevel] = useState<number>(2);
  const [postCommodityId, setPostCommodityId] = useState<string>('ah_blue_iron_fuel');
  const [postPrice, setPostPrice] = useState<number>(36);

  if (activeModal !== 'ENDGAME_AH' || !snapshot) return null;

  const { endgame, auctionHouse } = snapshot;
  const previewAffixes = resolveMythicAffixesForLevel(keystoneLevel);

  return (
    <div
      data-testid="endgame-ah-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="mmo-panel rounded w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden border-2 border-[#c89b3c] bg-[#0e111a]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#151822] border-b border-[#c89b3c]/35">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f0d078]">
              {lang === 'zh'
                ? '终局战争大厅：攻城突围 · 大秘境 · 10人团本 · 拍卖行'
                : 'Endgame War Room: Siege · Mythic+ · 10-Man Raid · Auction House'}
            </h2>
            <p className="text-xs text-[#b4ab97] mt-0.5 font-mono-nums">
              {lang === 'zh'
                ? `征服徽章 ${endgame.conquestMarks} · 秘境评分 ${endgame.mythic.mythicRating} · 金币 ${snapshot.gold}g · 蓝铁电池 ${snapshot.warRig.blueIronFuelCells}`
                : `Conquest Marks ${endgame.conquestMarks} · M+ Rating ${endgame.mythic.mythicRating} · ${snapshot.gold}g · ${snapshot.warRig.blueIronFuelCells} Fuel Cells`}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 bg-[#0c0f17] p-1 rounded border border-white/10">
              {(
                [
                  ['SIEGE', lang === 'zh' ? '攻城突围' : 'Siege'],
                  ['MYTHIC', lang === 'zh' ? '史诗钥石' : 'Mythic+'],
                  ['RAID', lang === 'zh' ? '10人团本' : '10-Man Raid'],
                  ['AUCTION', lang === 'zh' ? '动态拍卖行' : 'Auction House'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  data-testid={`endgame-tab-${id}`}
                  onClick={() => setTab(id)}
                  className={`px-2.5 py-1 rounded-xs text-xs font-bold whitespace-nowrap cursor-pointer ${
                    tab === id
                      ? 'bg-[#c89b3c] text-[#0c0e14]'
                      : 'text-[#cfc7b4] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="Close War Room"
              onClick={() => setActiveModal(null)}
              className="p-1.5 rounded bg-[#1c2130] text-[#cfc7b4] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'SIEGE' && (
            <div className="space-y-4">
              <div className="rounded bg-[#131722] border border-[#f59e0b]/35 p-3.5 text-xs text-[#e6decb] leading-relaxed">
                {lang === 'zh'
                  ? '攻城破门机制：矮人蒸汽攻城战车 [V] 对加固城门造成 3.2x 攻城伤害并附带 55% 破甲（步兵仅 0.65x）。攻破 3 波防线并击碎城门即可赢取大量金币、蓝铁燃料电池与征服徽章。'
                  : 'Siege Gate Rules: Dwarven Steam War-Rig [V] deals 3.2x structural damage with 55% armor pierce vs 0.65x infantry damage. Breach all 3 waves and shatter the Fortified Gate for Conquest Marks & Fuel Cells.'}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {SIEGE_INVASION_CATALOG.map((inv) => (
                  <div
                    key={inv.id}
                    className="rounded bg-[#141824] border border-white/12 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[#f0d078] flex items-center gap-1.5">
                          <Castle className="w-4 h-4 text-[#f59e0b] shrink-0" />
                          <span>{lang === 'zh' ? inv.nameZh : inv.name}</span>
                        </span>
                      </div>
                      <div className="text-xs text-[#cbd5e1] mt-1">
                        {lang === 'zh' ? inv.gateNameZh : inv.gateName}
                      </div>
                      <div className="mt-2.5 space-y-1 text-[11px] font-mono-nums text-[#a59d8b]">
                        <div>
                          {lang === 'zh'
                            ? `推荐等级：${inv.recommendedLevel}级`
                            : `Rec. Level: Lv.${inv.recommendedLevel}`}
                        </div>
                        <div>
                          {lang === 'zh'
                            ? `城门耐久：${inv.gateMaxHp.toLocaleString()}（护甲 ${inv.gateArmor}）`
                            : `Gate HP: ${inv.gateMaxHp.toLocaleString()} (Armor ${inv.gateArmor})`}
                        </div>
                        <div className="text-[#fde047]">
                          {lang === 'zh'
                            ? `+${inv.rewardGold}金 · +${inv.rewardDust}奥术之尘 · +${inv.rewardFuelCells}蓝铁燃料`
                            : `+${inv.rewardGold}g · +${inv.rewardDust} Dust · +${inv.rewardFuelCells} Fuel`}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`launch-siege-${inv.id}`}
                      onClick={() => startSiegeInvasion(inv.id)}
                      className="w-full py-2 rounded text-xs font-bold bg-[#b45309] hover:bg-[#d97706] text-white cursor-pointer whitespace-nowrap"
                    >
                      {lang === 'zh' ? '发起攻城突围' : 'Launch Siege Assault'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'MYTHIC' && (
            <div className="space-y-4">
              <div className="rounded bg-[#141824] border border-[#a855f7]/45 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="font-display text-base font-bold text-[#e9d5ff] flex items-center gap-2">
                    <Skull className="w-4 h-4 text-[#c084fc]" />
                    <span>
                      {lang === 'zh'
                        ? `史诗钥石插槽：+${keystoneLevel}`
                        : `Mythic+ Keystone Pedestal: +${keystoneLevel}`}
                    </span>
                  </div>
                  <div className="text-xs text-[#cbd5e1] font-mono-nums">
                    {lang === 'zh'
                      ? `历史最高通关 +${endgame.mythic.highestClearedLevel} · 当前评分 ${endgame.mythic.mythicRating} · 每次阵亡 -5.0s 计时惩罚`
                      : `Best Clear +${endgame.mythic.highestClearedLevel} · Rating ${endgame.mythic.mythicRating} · -5.0s Penalty per Death`}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <input
                    type="range"
                    aria-label="Keystone Level"
                    min={2}
                    max={20}
                    value={keystoneLevel}
                    onChange={(e) => setKeystoneLevel(Number(e.target.value))}
                    className="w-36 accent-[#a855f7] cursor-pointer"
                  />
                  <button
                    type="button"
                    data-testid="launch-mythic-btn"
                    onClick={() => startMythicKeystone('irondeep_mines', keystoneLevel)}
                    className="px-4 py-2 rounded text-xs font-bold bg-[#9333ea] hover:bg-[#a855f7] text-white cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'zh' ? `激活 +${keystoneLevel} 钥石` : `Insert +${keystoneLevel} Key`}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {previewAffixes.map((affId) => {
                  const def = MYTHIC_AFFIX_CATALOG[affId];
                  return (
                    <div
                      key={affId}
                      className="rounded bg-[#131722] border border-white/12 p-3"
                    >
                      <div className="text-xs font-bold text-[#e9d5ff]">
                        {lang === 'zh'
                          ? `${def.nameZh} (+${def.minKeystoneLevel}层激活)`
                          : `${def.name} (Lv.+${def.minKeystoneLevel})`}
                      </div>
                      <p className="text-[11px] text-[#b4ab97] mt-1">
                        {lang === 'zh' ? def.descriptionZh : def.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'RAID' && (
            <div className="space-y-4">
              <div className="rounded bg-[#1a1115] border border-[#dc2626]/50 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-bold text-[#fca5a5] flex items-center gap-2">
                    <Flame className="w-4 h-4 text-[#f97316]" />
                    <span>
                      {lang === 'zh'
                        ? '10 人小型团本：熔火圣殿（含 5 人联盟副团与 DBM 实时警报）'
                        : '10-Man Mini-Raid: Molten Sanctum (5-Hero Auxiliary Wing + Live DBM)'}
                    </span>
                  </h3>
                  <p className="text-xs text-[#d6cfc2] mt-1">
                    {lang === 'zh'
                      ? '70% 血量转 P2 召唤火焰使者，35% 血量转 P3 熔岩风暴，全程启用内置 DBM 倒计时与硬狂暴计时器。'
                      : '70% HP Phase 2 Ember Adds, 35% HP Phase 3 Magma Storm, built-in DBM countdowns & hard Enrage timer.'}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="launch-raid-btn"
                  onClick={() => enterTenManRaid(0)}
                  className="px-4 py-2 rounded text-xs font-bold bg-[#dc2626] hover:bg-[#ef4444] text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  {lang === 'zh' ? '开启 10 人团本开荒' : 'Enter 10-Man Raid'}
                </button>
              </div>

              <div>
                <div className="text-xs font-bold text-[#f0d078] mb-2">
                  {lang === 'zh' ? '联盟 5 人副团协战名单' : 'Auxiliary 5-Hero Raid Wing'}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
                  {endgame.raid.auxiliaryWing.map((m) => (
                    <div
                      key={m.id}
                      className="rounded bg-[#131722] border border-white/12 p-2.5 text-xs"
                    >
                      <div className="font-bold text-[#f3e8d2] truncate">
                        {m.name}
                      </div>
                      <div className="text-[10px] text-[#94a3b8] font-mono-nums mt-0.5">
                        {m.classLabel} · {m.role}
                      </div>
                      <div className="text-[11px] font-mono-nums text-[#fbbf24] mt-1.5">
                        DPS {m.dpsContribution} / HPS {m.hpsContribution}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'AUCTION' && (
            <div className="space-y-4">
              {/* Top Market Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#131722] border border-white/12 rounded p-3">
                <div className="text-xs text-[#e6decb] font-mono-nums flex items-center gap-3">
                  <span className="flex items-center gap-1 text-[#ffd166] font-bold">
                    <Coins className="w-3.5 h-3.5" />
                    {snapshot.gold}g
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {lang === 'zh'
                      ? `第 ${auctionHouse.marketCycle} 轮行情 · 累计交易 ${auctionHouse.totalGoldSpent + auctionHouse.totalGoldEarned}g`
                      : `Cycle #${auctionHouse.marketCycle} · Volume ${auctionHouse.totalGoldSpent + auctionHouse.totalGoldEarned}g`}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="ah-cycle-market-btn"
                  onClick={() => tickAuctionHouseMarket()}
                  className="px-3 py-1 rounded text-xs font-semibold bg-[#1e293b] hover:bg-[#334155] text-[#e2e8f0] cursor-pointer flex items-center gap-1 whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{lang === 'zh' ? '刷新行情周期' : 'Refresh Market'}</span>
                </button>
              </div>

              {/* Post Player Auction Row */}
              <div className="rounded bg-[#141824] border border-[#c89b3c]/35 p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-[#f0d078]">
                    {lang === 'zh' ? '寄售商品：' : 'Sell Item:'}
                  </span>
                  <select
                    aria-label="Commodity to sell"
                    value={postCommodityId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setPostCommodityId(nextId);
                      const tkr = auctionHouse.tickers[nextId];
                      if (tkr) setPostPrice(tkr.currentPrice);
                    }}
                    className="rounded bg-[#0c0f17] border border-white/15 px-2 py-1 text-xs text-[#ece6d8]"
                  >
                    {AUCTION_COMMODITIES.filter((c) => c.rewardKind === 'FUEL_CELL' || c.rewardKind === 'ARCANE_DUST' || c.rewardKind === 'RUNE').map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'zh' ? c.nameZh : c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    aria-label="Buyout Price Gold"
                    min={5}
                    max={9999}
                    value={postPrice}
                    onChange={(e) => setPostPrice(Math.max(5, Number(e.target.value) || 10))}
                    className="w-20 rounded bg-[#0c0f17] border border-white/15 px-2 py-1 text-xs font-mono-nums text-[#ffd166]"
                  />
                  <span className="text-[#94a3b8] text-[11px]">g (5% AH fee)</span>
                </div>
                <button
                  type="button"
                  data-testid="ah-post-auction-btn"
                  onClick={() => postPlayerAuction(postCommodityId, postPrice)}
                  className="px-3 py-1 rounded text-xs font-bold bg-[#c89b3c] hover:bg-[#e0b352] text-[#0c0e14] cursor-pointer whitespace-nowrap"
                >
                  {lang === 'zh' ? '上架拍卖' : 'Post Auction'}
                </button>
              </div>

              {/* Active Listings Table */}
              <div className="overflow-x-auto rounded border border-white/12">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#151a28] text-[#a59d8b] text-[11px]">
                    <tr>
                      <th className="py-2 px-3">{lang === 'zh' ? '商品' : 'Commodity'}</th>
                      <th className="py-2 px-3">{lang === 'zh' ? '卖家' : 'Seller'}</th>
                      <th className="py-2 px-3 text-right">{lang === 'zh' ? '市场涨跌' : 'Trend'}</th>
                      <th className="py-2 px-3 text-right">{lang === 'zh' ? '一口价' : 'Buyout'}</th>
                      <th className="py-2 px-3 text-right">{lang === 'zh' ? '操作' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8 bg-[#10141f]">
                    {auctionHouse.listings.slice(0, 14).map((l) => {
                      const def = AUCTION_COMMODITY_BY_ID[l.commodityId];
                      const ticker = auctionHouse.tickers[l.commodityId];
                      if (!def || !ticker) return null;
                      const canBuy = !l.isPlayerListing && snapshot.gold >= l.totalBuyout;

                      return (
                        <tr key={l.id} className="hover:bg-white/5">
                          <td className="py-2 px-3">
                            <div className="font-semibold text-[#f3e8d2]">
                              {lang === 'zh' ? def.nameZh : def.name}{' '}
                              <span className="font-mono-nums text-[10px] text-[#94a3b8]">
                                x{l.quantity}
                              </span>
                            </div>
                            <div className="text-[10px] text-[#9b9587]">
                              {lang === 'zh' ? def.descriptionZh : def.description}
                            </div>
                          </td>
                          <td className="py-2 px-3 text-[#cbd5e1] whitespace-nowrap">
                            {l.isPlayerListing
                              ? lang === 'zh'
                                ? '我的寄售'
                                : 'Your Listing'
                              : l.sellerName}
                          </td>
                          <td className="py-2 px-3 text-right font-mono-nums whitespace-nowrap">
                            <span
                              className={
                                ticker.changePct > 0
                                  ? 'text-[#4ade80]'
                                  : ticker.changePct < 0
                                  ? 'text-[#f87171]'
                                  : 'text-[#94a3b8]'
                              }
                            >
                              {ticker.changePct >= 0 ? (
                                <TrendingUp className="w-3 h-3 inline mr-0.5" />
                              ) : (
                                <TrendingDown className="w-3 h-3 inline mr-0.5" />
                              )}
                              {ticker.changePct >= 0 ? '+' : ''}
                              {ticker.changePct.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono-nums font-bold text-[#ffd166] whitespace-nowrap">
                            {l.totalBuyout}g
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            {l.isPlayerListing ? (
                              <button
                                type="button"
                                onClick={() => cancelPlayerAuction(l.id)}
                                className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[#7f1d1d] hover:bg-[#991b1b] text-white cursor-pointer"
                              >
                                {lang === 'zh' ? '下架' : 'Cancel'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                data-testid={`ah-buy-${l.id}`}
                                disabled={!canBuy}
                                onClick={() => buyAuctionListing(l.id)}
                                className="px-2.5 py-1 rounded text-[11px] font-bold bg-[#c89b3c] hover:bg-[#e0b352] text-[#0c0e14] disabled:opacity-35 cursor-pointer"
                              >
                                {lang === 'zh' ? '一口价购入' : 'Buyout'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
