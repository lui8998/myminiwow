import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  ENCHANT_META,
  ICON_MANIFEST,
  RARITY_HEX,
  type IconAssetSpec,
  type IconCategory,
  type ItemRarity,
  type WeaponEnchantId,
} from '../../assets/assetManifest';
import {
  composeIconToCanvas,
  getComposedIconUrl,
  getCompositorStats,
  preloadAllIconSvgs,
} from '../../art/IconCompositor';

export interface IconCompositorPanelProps {
  lang: 'en' | 'zh';
}

const CATEGORIES: Array<{ id: 'ALL' | IconCategory; en: string; zh: string }> = [
  { id: 'ALL', en: 'All (54)', zh: '全部 (54)' },
  { id: 'CLASS', en: 'Classes (6)', zh: '职业 (6)' },
  { id: 'SKILL', en: 'Skills (18)', zh: '技能 (18)' },
  { id: 'GEAR', en: 'Gear & Mounts (12)', zh: '装备坐骑 (12)' },
  { id: 'RUNE', en: 'Runes (10)', zh: '符文 (10)' },
  { id: 'BOSS_MECHANIC', en: 'Boss Mechanics (4)', zh: '首领机制 (4)' },
  { id: 'ENGRAVING', en: 'Engravings & Meta (4)', zh: '铭文系统 (4)' },
];

const RARITIES: Array<'DEFAULT' | ItemRarity> = [
  'DEFAULT',
  'POOR',
  'COMMON',
  'UNCOMMON',
  'RARE',
  'EPIC',
  'LEGENDARY',
];

const ENCHANTS: WeaponEnchantId[] = ['NONE', 'CRUSADER', 'MONGOOSE', 'FIERY', 'LIFESTEALING'];

export const IconCompositorPanel: React.FC<IconCompositorPanelProps> = ({ lang }) => {
  const [category, setCategory] = useState<'ALL' | IconCategory>('ALL');
  const [rarityOverride, setRarityOverride] = useState<'DEFAULT' | ItemRarity>('DEFAULT');
  const [enchantOverride, setEnchantOverride] = useState<WeaponEnchantId>('NONE');
  const [cooldownPct, setCooldownPct] = useState<number>(0);
  const [procAnts, setProcAnts] = useState<boolean>(false);
  const [showBadges, setShowBadges] = useState<boolean>(true);
  const [svgLoadedCount, setSvgLoadedCount] = useState<number>(0);
  const [selectedId, setSelectedId] = useState<string>('gear_thunderblade');

  const inspectorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const animPhaseRef = useRef<number>(0);

  useEffect(() => {
    let active = true;
    void preloadAllIconSvgs().then((count) => {
      if (active) setSvgLoadedCount(count);
    });
    return () => {
      active = false;
    };
  }, []);

  const filteredIcons = useMemo(() => {
    if (category === 'ALL') return ICON_MANIFEST;
    return ICON_MANIFEST.filter((ic) => ic.category === category);
  }, [category]);

  const selectedSpec: IconAssetSpec = useMemo(() => {
    return ICON_MANIFEST.find((ic) => ic.id === selectedId) ?? ICON_MANIFEST[0]!;
  }, [selectedId]);

  // Live 256px magnified canvas preview (animates proc marching-ants & enchant sheen smoothly)
  useEffect(() => {
    const canvas = inspectorCanvasRef.current;
    if (!canvas) return;
    let rafId: number | null = null;
    let lastTs = performance.now();

    const drawOnce = (phase: number) => {
      composeIconToCanvas(canvas, {
        iconId: selectedSpec.id,
        size: 128,
        hiDpiScale: 2,
        rarityOverride: rarityOverride === 'DEFAULT' ? undefined : rarityOverride,
        enchant: enchantOverride !== 'NONE' ? enchantOverride : selectedSpec.defaultEnchant ?? 'NONE',
        cooldownProgress: cooldownPct / 100,
        isProcced: procAnts,
        animPhase: phase,
        keybind: showBadges ? '1' : undefined,
        stackCount: showBadges ? 5 : undefined,
      });
    };

    drawOnce(animPhaseRef.current);

    const activeEnchant = enchantOverride !== 'NONE' ? enchantOverride : selectedSpec.defaultEnchant ?? 'NONE';
    if (procAnts || activeEnchant !== 'NONE') {
      const loop = (now: number) => {
        const dt = Math.min(0.1, (now - lastTs) / 1000);
        lastTs = now;
        animPhaseRef.current += dt;
        drawOnce(animPhaseRef.current);
        rafId = window.setTimeout(() => {
          rafId = requestAnimationFrame(loop);
        }, 60);
      };
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        clearTimeout(rafId);
      }
    };
  }, [selectedSpec, rarityOverride, enchantOverride, cooldownPct, procAnts, showBadges, svgLoadedCount]);

  const stats = getCompositorStats();

  return (
    <div
      data-testid="icon-compositor-panel"
      className="h-full flex flex-col bg-[#0b0e16] text-[#ece6d8] overflow-hidden"
    >
      {/* Top Filter & Pass Control Bar */}
      <div className="shrink-0 border-b border-[#c89b3c]/25 bg-[#101420] px-4 py-2.5 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Icon category filter">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-xs border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#c89b3c] text-[#0c0e14] border-[#f0d078]'
                    : 'bg-[#171c2b] text-[#c7c0b0] border-white/10 hover:border-[#c89b3c]/60'
                }`}
              >
                {lang === 'zh' ? cat.zh : cat.en}
              </button>
            );
          })}
        </div>

        <div className="h-5 w-px bg-white/10 hidden lg:block" />

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 text-[#a8a08e]">
            <span>{lang === 'zh' ? '品质边框' : 'Rarity'}</span>
            <select
              aria-label="Rarity border override"
              value={rarityOverride}
              onChange={(e) => setRarityOverride(e.target.value as 'DEFAULT' | ItemRarity)}
              className="bg-[#0b0e16] border border-[#c89b3c]/40 rounded-xs px-2 py-1 text-xs text-[#f4efe1]"
            >
              {RARITIES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-[#a8a08e]">
            <span>{lang === 'zh' ? '附魔流光' : 'Enchant'}</span>
            <select
              aria-label="Enchant sheen override"
              value={enchantOverride}
              onChange={(e) => setEnchantOverride(e.target.value as WeaponEnchantId)}
              className="bg-[#0b0e16] border border-[#c89b3c]/40 rounded-xs px-2 py-1 text-xs text-[#f4efe1]"
            >
              {ENCHANTS.map((enc) => (
                <option key={enc} value={enc}>
                  {lang === 'zh' ? ENCHANT_META[enc].nameZh : ENCHANT_META[enc].nameEn}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-[#a8a08e]">
            <span>{lang === 'zh' ? '冷却扇面' : 'CD Sweep'}</span>
            <input
              type="range"
              aria-label="Cooldown radial sweep percentage"
              min={0}
              max={100}
              value={cooldownPct}
              onChange={(e) => setCooldownPct(Number(e.target.value))}
              className="w-24 accent-[#c89b3c]"
            />
            <span className="font-mono-nums text-[#f0d078] w-8">{cooldownPct}%</span>
          </label>

          <button
            type="button"
            onClick={() => setProcAnts((v) => !v)}
            className={`px-2.5 py-1 text-xs font-semibold rounded-xs border cursor-pointer flex items-center gap-1 ${
              procAnts
                ? 'bg-[#36260b] text-[#fde047] border-[#fde047]'
                : 'bg-[#171c2b] text-[#c7c0b0] border-white/10 hover:border-[#c89b3c]/50'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {lang === 'zh' ? '触发蚂蚁线' : 'Proc Ants'}
          </button>

          <button
            type="button"
            onClick={() => setShowBadges((v) => !v)}
            className={`px-2.5 py-1 text-xs font-semibold rounded-xs border cursor-pointer ${
              showBadges
                ? 'bg-[#1e293b] text-[#93c5fd] border-[#60a5fa]/60'
                : 'bg-[#171c2b] text-[#c7c0b0] border-white/10'
            }`}
          >
            {lang === 'zh' ? '键位与层数' : 'Badges'}
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Left 54-Icon Grid, Right 256px Magnified Inspector */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Scrollable Grid */}
        <div className="flex-1 overflow-y-auto mmo-scroll p-4">
          <div className="mb-3 flex items-center justify-between text-xs text-[#9f9888]">
            <span>
              {lang === 'zh'
                ? `显示 ${filteredIcons.length} / ${ICON_MANIFEST.length} 枚 128px @2x 厚涂浮雕合成图标（已载入 SVG: ${svgLoadedCount}/54）`
                : `Showing ${filteredIcons.length} / ${ICON_MANIFEST.length} HiDPI 128px Painterly Icons (SVGs loaded: ${svgLoadedCount}/54)`}
            </span>
            <span className="font-mono-nums text-[#c89b3c]">
              Cache: {stats.cachedUrls} PNGs · {stats.totalCacheHits} hits
            </span>
          </div>

          <div
            data-testid="icon-grid"
            className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8 gap-2.5"
          >
            {filteredIcons.map((spec, idx) => {
              const effRarity = rarityOverride === 'DEFAULT' ? spec.rarity : rarityOverride;
              const effEnchant = enchantOverride !== 'NONE' ? enchantOverride : spec.defaultEnchant ?? 'NONE';
              const src = getComposedIconUrl({
                iconId: spec.id,
                size: 128,
                hiDpiScale: 1,
                rarityOverride: rarityOverride === 'DEFAULT' ? undefined : rarityOverride,
                enchant: effEnchant,
                cooldownProgress: cooldownPct / 100,
                isProcced: procAnts,
                animPhase: 0.25,
                keybind: showBadges && spec.category === 'SKILL' ? String((idx % 9) + 1) : undefined,
                stackCount: showBadges && spec.category === 'RUNE' ? 3 : undefined,
              });
              const isSelected = spec.id === selectedSpec.id;

              return (
                <button
                  key={`${spec.id}_${svgLoadedCount}`}
                  type="button"
                  onClick={() => setSelectedId(spec.id)}
                  className={`group p-2 rounded-xs border text-left flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#1c2233] border-[#f0d078]'
                      : 'bg-[#111521] border-white/10 hover:border-[#c89b3c]/60'
                  }`}
                >
                  <img
                    src={src}
                    alt={lang === 'zh' ? spec.labelZh : spec.labelEn}
                    className="w-16 h-16 rounded-xs shadow-md"
                  />
                  <div className="w-full text-center">
                    <div
                      className="text-[11px] font-bold truncate leading-tight"
                      style={{ color: RARITY_HEX[effRarity] }}
                    >
                      {lang === 'zh' ? spec.labelZh : spec.labelEn}
                    </div>
                    <div className="text-[10px] text-[#8f8878] truncate">
                      {lang === 'zh' ? spec.sublabelZh : spec.sublabelEn}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Sticky 256px HiDPI Magnified Inspector */}
        <aside className="w-full lg:w-80 shrink-0 border-t lg:border-t-0 lg:border-l border-[#c89b3c]/25 bg-[#0f131f] p-4 flex flex-col gap-3 overflow-y-auto mmo-scroll">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-[#c89b3c]">
            {lang === 'zh' ? '256px 实时多通道合成检视器' : '256px Live Multi-Pass Inspector'}
          </div>

          <div className="flex flex-col items-center p-4 rounded-xs bg-[#090c13] border border-[#c89b3c]/30">
            <canvas
              ref={inspectorCanvasRef}
              width={256}
              height={256}
              data-testid="icon-magnified-canvas"
              className="w-44 h-44 rounded-xs shadow-2xl"
            />
            <div
              className="mt-3 font-display text-base font-bold text-center"
              style={{
                color: RARITY_HEX[rarityOverride === 'DEFAULT' ? selectedSpec.rarity : rarityOverride],
              }}
            >
              {lang === 'zh' ? selectedSpec.labelZh : selectedSpec.labelEn}
            </div>
            <div className="text-xs text-[#a59d8b]">
              {lang === 'zh' ? selectedSpec.sublabelZh : selectedSpec.sublabelEn} · {selectedSpec.school}
            </div>
          </div>

          <div className="space-y-1.5 text-xs bg-[#131826] border border-white/10 rounded-xs p-3">
            <div className="font-semibold text-[#f0d078] mb-1">
              {lang === 'zh' ? '4-Pass 魔兽厚涂浮雕管线' : '4-Pass Painterly Bevel Pipeline'}
            </div>
            <div className="text-[#c5beae]">1. {lang === 'zh' ? '确定性油画笔触 + 法术学派星火底图' : 'Seeded oil brushwork + magic school motes'}</div>
            <div className="text-[#c5beae]">2. {lang === 'zh' ? 'CC0 SVG 矢量雕纹 + 金属渐变浮雕阴影' : 'CC0 SVG glyph + metallic embossed sheen'}</div>
            <div className="text-[#c5beae]">3. {lang === 'zh' ? '6 阶品质金属斜切画框 + 四角锻造铆钉' : '6-tier metallic bevel frame + corner rivets'}</div>
            <div className="text-[#c5beae]">4. {lang === 'zh' ? '附魔流光 / 冷却扇面 / 触发金色蚂蚁线' : 'Enchant sheen / Radial CD / Proc marching-ants'}</div>
          </div>

          <div className="text-[11px] font-mono-nums text-[#8f8878] space-y-1">
            <div>ID: <span className="text-[#ece6d8]">{selectedSpec.id}</span></div>
            <div>SVG: <span className="text-[#ece6d8]">{selectedSpec.svgUrl}</span></div>
            <div>Category: <span className="text-[#ece6d8]">{selectedSpec.category}</span></div>
          </div>
        </aside>
      </div>
    </div>
  );
};
