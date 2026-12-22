import {
  Anchor,
  Castle,
  Compass,
  Crown,
  Feather,
  Flame,
  Gem,
  Lock,
  MapPin,
  Pickaxe,
  ScrollText,
  Shield,
  Skull,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { spatialAudio } from '../art/SpatialAudioSynth';
import continentParchmentImg from '../assets/images/azeroth_parchment_continent_1797895394454.jpg';
import {
  localizeDungeon,
  localizeEncounterName,
  localizeFaction,
  localizeStanding,
  localizeZone,
  t,
} from '../i18n/locale';
import { getFactionForDungeon, getFactionForZone, getStandingFromRep } from '../sim/data/journey';
import { DUNGEON_LIST, ZONES } from '../sim/data/zones';
import type { DungeonDifficulty, DungeonRouteId, KingdomId, ZoneRegionKind } from '../sim/types';
import { useGameStore } from '../store/useGameStore';

type SelectedNode =
  | { kind: 'ZONE'; id: string }
  | { kind: 'DUNGEON'; id: string };

interface FlightAnimState {
  from: { x: number; y: number };
  to: { x: number; y: number };
  targetZoneId: string;
  progress: number;
}

const KINGDOM_BANNERS: Array<{ id: KingdomId; x: number; y: number; nameZh: string; nameEn: string; color: string }> = [
  { id: 'EASTERN_CROWN', x: 24, y: 82, nameZh: '圣光王国 · 黎明领', nameEn: 'Dawn Kingdom', color: '#f5c542' },
  { id: 'SOUTHERN_FRONTIER', x: 46, y: 92, nameZh: '南海自由港 · 荆棘群岛', nameEn: 'Southern Seas', color: '#38bdf8' },
  { id: 'FROST_VOLCANIC', x: 68, y: 14, nameZh: '北境龙脊 · 霜巅黑曜域', nameEn: 'Dragonspine Peaks', color: '#fb923c' },
];

const REGION_KIND_LABEL_ZH: Record<string, string> = {
  CAPITAL: '主城枢纽',
  CAPITAL_HUB: '主城枢纽',
  HARBOR: '海盗自由港',
  PIRATE_HARBOR: '海盗自由港',
  VALLEY: '富矿峡谷',
  ORE_VALLEY: '富矿峡谷',
  STRONGHOLD: '阵营要塞',
  FACTION_STRONGHOLD: '阵营要塞',
  FACTION_FORTRESS: '阵营要塞',
  ARENA: '血环竞技场',
  ARENA_ISLE: '血环竞技场',
  WORLD_BOSS: '世界首领裂谷',
  WORLD_BOSS_LAIR: '世界首领裂谷',
  WILD: '野外疆域',
  WILD_FRONTIER: '野外疆域',
  WILD_OUTPOST: '野外前哨',
};

const DIFFICULTY_OPTIONS: Array<{
  id: DungeonDifficulty;
  zh: string;
  en: string;
  lootMult: string;
  color: string;
}> = [
  { id: 'NORMAL', zh: '普通', en: 'Normal', lootMult: '1.0x 掉率', color: '#4ade80' },
  { id: 'HEROIC', zh: '英雄', en: 'Heroic', lootMult: '1.6x 掉率 · 蓝紫装', color: '#38bdf8' },
  { id: 'MYTHIC', zh: '史诗', en: 'Mythic', lootMult: '2.4x 掉率 · 秘宝词缀', color: '#c084fc' },
];

const ROUTE_OPTIONS: Array<{
  id: DungeonRouteId;
  zh: string;
  en: string;
  tagZh: string;
}> = [
  { id: 'STANDARD', zh: '标准推进', en: 'Standard Clear', tagZh: '稳扎稳打 · 完整首领战' },
  { id: 'STEALTH_SKIP', zh: '潜行绕怪', en: 'Stealth Skip', tagZh: '直取尾王 · 速刷节奏' },
  { id: 'TREASURE_VAULT', zh: '强攻宝库', en: 'Vault Assault', tagZh: '额外精英守卫 · 宝箱翻倍' },
  { id: 'SECRET_ALTAR', zh: '隐藏祭坛', en: 'Hidden Altar', tagZh: '激活古老祭坛 · 隐藏事件' },
];

function renderRegionIcon(kind?: ZoneRegionKind) {
  switch (kind) {
    case 'CAPITAL':
    case 'CAPITAL_HUB':
      return <Castle className="w-3.5 h-3.5" />;
    case 'HARBOR':
    case 'PIRATE_HARBOR':
      return <Anchor className="w-3.5 h-3.5" />;
    case 'VALLEY':
    case 'ORE_VALLEY':
      return <Pickaxe className="w-3.5 h-3.5" />;
    case 'STRONGHOLD':
    case 'FACTION_STRONGHOLD':
    case 'FACTION_FORTRESS':
      return <Shield className="w-3.5 h-3.5" />;
    case 'ARENA':
    case 'ARENA_ISLE':
      return <Swords className="w-3.5 h-3.5" />;
    case 'WORLD_BOSS':
    case 'WORLD_BOSS_LAIR':
      return <Flame className="w-3.5 h-3.5" />;
    default:
      return <MapPin className="w-3.5 h-3.5" />;
  }
}

export function WorldMapModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const setZone = useGameStore((s) => s.setZone);
  const enterDungeon = useGameStore((s) => s.enterDungeon);
  const startMythicKeystone = useGameStore((s) => s.startMythicKeystone);
  const gatherZoneEcology = useGameStore((s) => s.gatherZoneEcology);

  const [selected, setSelected] = useState<SelectedNode>({ kind: 'ZONE', id: 'sunspire_woods' });
  const [difficulty, setDifficulty] = useState<DungeonDifficulty>('NORMAL');
  const [routeId, setRouteId] = useState<DungeonRouteId>('STANDARD');
  const [flightAnim, setFlightAnim] = useState<FlightAnimState | null>(null);
  const [ecoToast, setEcoToast] = useState<string | null>(null);
  const [exploredSet, setExploredSet] = useState<Record<string, boolean>>({
    stormwind_citadel: true,
    sunspire_woods: true,
    irondeep_ore_valley: true,
  });
  const rafRef = useRef<number>(0);

  const handleEcoExplore = (
    zoneId: string,
    kind: 'ORE_HERB' | 'SIDE_QUEST' | 'HIDDEN_CHEST' | 'RARE_ELITE',
    label: string,
  ) => {
    gatherZoneEcology(zoneId, kind);
    if (kind === 'RARE_ELITE' || kind === 'HIDDEN_CHEST') {
      spatialAudio.playLootBeamChime('EPIC', 0);
    } else {
      spatialAudio.playCoinJingle(0);
    }
    setEcoToast(
      lang === 'zh'
        ? `✦ 已完成区域探索【${label}】！战利品、金币与阵营声望已入账！`
        : `✦ Explored [${label}]! Gold, dust & reputation awarded!`,
    );
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Build deduplicated curved flight links across all 12 zones
  const flightPaths = useMemo(() => {
    const seen = new Set<string>();
    const paths: Array<{ key: string; from: { x: number; y: number }; to: { x: number; y: number } }> = [];
    for (const z of ZONES) {
      for (const targetId of z.flightLinks ?? []) {
        const pairKey = [z.id, targetId].sort().join('--');
        if (seen.has(pairKey)) continue;
        const target = ZONES.find((tZone) => tZone.id === targetId);
        if (!target) continue;
        seen.add(pairKey);
        paths.push({ key: pairKey, from: z.mapCoords, to: target.mapCoords });
      }
    }
    return paths;
  }, []);

  if (activeModal !== 'MAP' || !snapshot) return null;

  const activeNode: SelectedNode =
    selected.kind === 'ZONE' && ZONES.some((z) => z.id === selected.id)
      ? selected
      : selected.kind === 'DUNGEON' && DUNGEON_LIST.some((d) => d.id === selected.id)
      ? selected
      : { kind: 'ZONE', id: snapshot.zoneId };

  const selectedZone =
    activeNode.kind === 'ZONE' ? ZONES.find((z) => z.id === activeNode.id) ?? ZONES[0] : null;
  const selectedDungeon =
    activeNode.kind === 'DUNGEON'
      ? DUNGEON_LIST.find((d) => d.id === activeNode.id) ?? DUNGEON_LIST[0]
      : null;

  const currentZoneObj = ZONES.find((z) => z.id === snapshot.zoneId) ?? ZONES[1];

  const isZoneDiscovered = (zoneId: string): boolean => {
    if (zoneId === snapshot.zoneId) return true;
    if (exploredSet[zoneId]) return true;
    if ((snapshot.killsInZone[zoneId] ?? 0) > 0) return true;
    const partyLv = Math.max(1, ...snapshot.party.map((p) => p.level));
    const z = ZONES.find((item) => item.id === zoneId);
    return z ? partyLv >= z.levelMin - 2 : false;
  };

  const launchGryphonFlight = (targetZoneId: string) => {
    const dest = ZONES.find((z) => z.id === targetZoneId);
    if (!dest) return;
    if (snapshot.mode === 'FIELD' && snapshot.zoneId === targetZoneId) {
      setActiveModal(null);
      return;
    }

    const from = currentZoneObj.mapCoords;
    const to = dest.mapCoords;
    const startMs = performance.now();
    const durationMs = 420;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const step = (now: number) => {
      const p = Math.min(1, (now - startMs) / durationMs);
      setFlightAnim({ from, to, targetZoneId, progress: p });
      if (p < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setExploredSet((prev) => ({ ...prev, [targetZoneId]: true }));
        setZone(targetZoneId);
        setFlightAnim(null);
        setActiveModal(null);
      }
    };
    rafRef.current = requestAnimationFrame(step);
  };

  // Compute gryphon quadratic curve position when flying
  let gryphonPos: { x: number; y: number } | null = null;
  if (flightAnim) {
    const tVal = flightAnim.progress;
    const cx = (flightAnim.from.x + flightAnim.to.x) / 2;
    const cy = (flightAnim.from.y + flightAnim.to.y) / 2 - 9;
    const inv = 1 - tVal;
    gryphonPos = {
      x: inv * inv * flightAnim.from.x + 2 * inv * tVal * cx + tVal * tVal * flightAnim.to.x,
      y: inv * inv * flightAnim.from.y + 2 * inv * tVal * cy + tVal * tVal * flightAnim.to.y,
    };
  }

  return (
    <div
      data-testid="world-map-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-3 sm:p-4 pointer-events-auto"
    >
      <div className="mmo-panel w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden rounded-md">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#c89b3c]/35 bg-[#10141e]">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="font-display text-lg font-bold text-[#f0d078] flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#c89b3c]" />
              {lang === 'zh' ? '艾泽拉斯 · 羊皮纸大陆全景舆图' : t(lang, 'atlasTitle')}
            </h2>
            <span className="text-xs text-[#a59d8b] hidden md:inline">
              {lang === 'zh'
                ? '三大王国 · 12 座无缝连通疆域 · 6 座史诗副本与团队首领 · 狮鹫航线实时飞行'
                : '3 Great Kingdoms · 12 Connected Realms · 6 Dungeons & Raids · Live Gryphon Flight'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            className="p-1.5 rounded text-[#9b9587] hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body: Parchment Continent Atlas (Left) + Region Ecology / Dungeon Tactics (Right) */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 overflow-y-auto mmo-scroll">
          {/* Left: Hand-Painted 16:9 Vintage Parchment Continent Map */}
          <div className="lg:col-span-8 flex flex-col gap-3">
            <div
              data-testid="parchment-atlas-canvas"
              className="relative w-full aspect-[16/9] rounded-lg border-2 border-[#c89b3c]/65 overflow-hidden bg-[#1a150f] shadow-[inset_0_0_40px_rgba(0,0,0,0.75)]"
            >
              {/* Hand-Painted Vintage Parchment Azeroth Map Image */}
              <img
                src={continentParchmentImg}
                alt={lang === 'zh' ? '艾泽拉斯羊皮纸世界地图' : 'Azeroth Parchment Continent Map'}
                className="w-full h-full object-cover select-none pointer-events-none"
              />

              {/* Subtle warm antique vignette for crisp pin readability */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(16,12,8,0.06) 42%, rgba(10,8,5,0.52) 100%)',
                }}
              />

              {/* Curved Golden Flight-Path Network + Unexplored Fog-of-War Veil SVG */}
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
                {/* Soft Parchment Fog-of-War Clouds over undiscovered realms */}
                {ZONES.filter((z) => !isZoneDiscovered(z.id)).map((z) => (
                  <g key={`fog-${z.id}`} opacity="0.52">
                    <ellipse cx={z.mapCoords.x} cy={z.mapCoords.y} rx="9.5" ry="7.5" fill="#1b1712" />
                    <ellipse cx={z.mapCoords.x + 2.5} cy={z.mapCoords.y - 2} rx="6.5" ry="5" fill="#2c2419" />
                  </g>
                ))}

                {/* Golden Flight Path Arcs */}
                {flightPaths.map((fp) => {
                  const mx = (fp.from.x + fp.to.x) / 2;
                  const my = (fp.from.y + fp.to.y) / 2 - 5;
                  return (
                    <path
                      key={fp.key}
                      d={`M ${fp.from.x},${fp.from.y} Q ${mx},${my} ${fp.to.x},${fp.to.y}`}
                      fill="none"
                      stroke="#ffe07d"
                      strokeWidth="0.55"
                      strokeDasharray="1.6 1.1"
                      opacity="0.82"
                    />
                  );
                })}

                {/* Active Flight Trail Highlight */}
                {flightAnim && (
                  <path
                    d={`M ${flightAnim.from.x},${flightAnim.from.y} Q ${(flightAnim.from.x + flightAnim.to.x) / 2},${(flightAnim.from.y + flightAnim.to.y) / 2 - 9} ${flightAnim.to.x},${flightAnim.to.y}`}
                    fill="none"
                    stroke="#fff3b0"
                    strokeWidth="1.15"
                    opacity="0.95"
                  />
                )}
              </svg>

              {/* 3 Great Kingdom Parchment Banners */}
              {KINGDOM_BANNERS.map((kb) => (
                <div
                  key={kb.id}
                  style={{ left: `${kb.x}%`, top: `${kb.y}%`, borderColor: `${kb.color}88` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-0.5 rounded bg-[#15100a]/85 border text-[10px] font-display font-bold tracking-wider pointer-events-none whitespace-nowrap shadow-md"
                >
                  <span style={{ color: kb.color }}>{lang === 'zh' ? kb.nameZh : kb.nameEn}</span>
                </div>
              ))}

              {/* 12 Interactive Realm Pins */}
              {ZONES.map((z) => {
                const isHere = snapshot.mode === 'FIELD' && snapshot.zoneId === z.id;
                const isSel = activeNode.kind === 'ZONE' && activeNode.id === z.id;
                const discovered = isZoneDiscovered(z.id);
                const loc = localizeZone(lang, z.id);
                return (
                  <button
                    key={z.id}
                    type="button"
                    data-testid={`map-zone-${z.id}`}
                    onClick={() => setSelected({ kind: 'ZONE', id: z.id })}
                    style={{ left: `${z.mapCoords.x}%`, top: `${z.mapCoords.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-transform cursor-pointer ${
                      isSel ? 'scale-115 z-30' : isHere ? 'z-25' : 'hover:scale-110 z-15'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center border-2 shadow-[0_2px_10px_rgba(0,0,0,0.85)] ${
                        isHere
                          ? 'bg-[#f5c542] border-white text-[#120e07] ring-2 ring-[#ffe07d]/70'
                          : isSel
                          ? 'bg-[#251d10] border-[#ffe07d] text-[#ffe07d]'
                          : discovered
                          ? 'bg-[#171c29]/95 border-[#c89b3c] text-[#f4efe1]'
                          : 'bg-[#1a1714]/90 border-[#78716c] text-[#a8a29e]'
                      }`}
                    >
                      {renderRegionIcon(z.regionKind)}
                    </span>
                    <span className="mt-0.5 px-1.5 py-0.5 rounded bg-[#0e0c09]/92 border border-[#c89b3c]/55 text-[9px] font-bold text-[#f7f0df] whitespace-nowrap shadow">
                      {loc.name}
                    </span>
                  </button>
                );
              })}

              {/* 6 Interactive Dungeon & Raid Portal Pins */}
              {DUNGEON_LIST.map((d) => {
                const isHere = snapshot.mode === 'DUNGEON' && snapshot.dungeonId === d.id;
                const isSel = activeNode.kind === 'DUNGEON' && activeNode.id === d.id;
                const unlocked = Boolean(snapshot.unlockedDungeons[d.id]);
                const loc = localizeDungeon(lang, d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    data-testid={`map-dungeon-${d.id}`}
                    onClick={() => setSelected({ kind: 'DUNGEON', id: d.id })}
                    style={{ left: `${d.mapCoords.x}%`, top: `${d.mapCoords.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-transform cursor-pointer ${
                      isSel ? 'scale-115 z-30' : 'hover:scale-110 z-20'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-sm rotate-45 flex items-center justify-center border-2 shadow-[0_2px_10px_rgba(0,0,0,0.85)] ${
                        isHere
                          ? 'bg-[#dc2626] border-white text-white'
                          : d.isRaid
                          ? 'bg-[#451313] border-[#fb923c] text-[#fdba74]'
                          : unlocked
                          ? 'bg-[#122645] border-[#38bdf8] text-[#7dd3fc]'
                          : 'bg-[#1d1c24] border-[#6b7280] text-[#9ca3af]'
                      }`}
                    >
                      <span className="-rotate-45">
                        {d.isRaid ? <Flame className="w-3 h-3" /> : <Skull className="w-3 h-3" />}
                      </span>
                    </span>
                    <span
                      className={`mt-1 px-1.5 py-0.5 rounded bg-[#0d0f17]/92 border text-[9px] font-bold whitespace-nowrap ${
                        d.isRaid
                          ? 'border-[#fb923c]/70 text-[#fdba74]'
                          : 'border-[#38bdf8]/60 text-[#bae6fd]'
                      }`}
                    >
                      {loc.name}
                    </span>
                  </button>
                );
              })}

              {/* Animated Flying Gryphon Rider */}
              {gryphonPos && (
                <div
                  data-testid="gryphon-flight-marker"
                  style={{ left: `${gryphonPos.x}%`, top: `${gryphonPos.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-40 pointer-events-none flex flex-col items-center"
                >
                  <span className="w-9 h-9 rounded-full bg-gradient-to-br from-[#fef08a] to-[#d97706] border-2 border-white text-[#1a1103] flex items-center justify-center shadow-[0_0_24px_rgba(255,216,107,0.95)]">
                    <Feather className="w-5 h-5" />
                  </span>
                  <span className="mt-0.5 px-2 py-0.5 rounded bg-black/85 border border-[#ffd86b] text-[9px] font-bold text-[#ffe492] whitespace-nowrap">
                    {lang === 'zh' ? '狮鹫疾飞中…' : 'Gryphon in flight...'}
                  </span>
                </div>
              )}
            </div>

            {/* Compact Quick Navigation Index (12 Realms & 6 Dungeons) */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <div className="md:col-span-7 p-2.5 rounded border border-[#c89b3c]/25 bg-[#0e111a]">
                <div className="text-[10px] font-bold tracking-wider text-[#f0d078] mb-1.5 flex items-center justify-between">
                  <span>{lang === 'zh' ? '十二大无缝连通疆域' : t(lang, 'fieldRealmsHeader')}</span>
                  <span className="text-[#8d877a] font-mono-nums">12/12</span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1">
                  {ZONES.map((z) => {
                    const isHere = snapshot.mode === 'FIELD' && snapshot.zoneId === z.id;
                    const loc = localizeZone(lang, z.id);
                    return (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => setSelected({ kind: 'ZONE', id: z.id })}
                        className={`px-2 py-1 rounded text-left text-[10px] border transition-colors cursor-pointer ${
                          activeNode.kind === 'ZONE' && activeNode.id === z.id
                            ? 'bg-[#2a2216] border-[#f0d078] text-[#ffe492]'
                            : isHere
                            ? 'bg-[#1c2333] border-[#c89b3c]/60 text-[#e8e3d5]'
                            : 'bg-[#141722] border-white/10 text-[#9b9587] hover:text-white'
                        }`}
                      >
                        <div className="font-semibold truncate">{loc.name}</div>
                        <div className="text-[9px] text-[#8d877a] tabular-nums">
                          {lang === 'zh' ? `${z.levelMin}–${z.levelMax}级` : `Lv.${z.levelMin}–${z.levelMax}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="md:col-span-5 p-2.5 rounded border border-[#c89b3c]/25 bg-[#0e111a]">
                <div className="text-[10px] font-bold tracking-wider text-[#7dd3fc] mb-1.5 flex items-center justify-between">
                  <span>{lang === 'zh' ? '史诗地下城与团本' : t(lang, 'instancesHeader')}</span>
                  <span className="text-[#8d877a] font-mono-nums">6/6</span>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {DUNGEON_LIST.map((d) => {
                    const unlocked = Boolean(snapshot.unlockedDungeons[d.id]);
                    const clears = snapshot.dungeonClearsById[d.id] ?? 0;
                    const loc = localizeDungeon(lang, d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setSelected({ kind: 'DUNGEON', id: d.id })}
                        className={`px-2 py-1 rounded text-left text-[10px] border transition-colors cursor-pointer ${
                          activeNode.kind === 'DUNGEON' && activeNode.id === d.id
                            ? 'bg-[#251a2e] border-[#f0d078] text-[#ffe492]'
                            : 'bg-[#141722] border-white/10 text-[#b8b1a3] hover:text-white'
                        }`}
                      >
                        <div className="font-semibold truncate flex items-center gap-1">
                          {d.isRaid ? (
                            <Flame className="w-3 h-3 text-[#f97316] shrink-0" />
                          ) : (
                            <Skull className="w-3 h-3 text-[#38bdf8] shrink-0" />
                          )}
                          <span className="truncate">{loc.name}</span>
                        </div>
                        <div className="text-[9px] tabular-nums text-[#8d877a]">
                          {unlocked
                            ? lang === 'zh'
                              ? `${d.recommendedLevel}级 · ${clears}胜`
                              : `Lv.${d.recommendedLevel} · ${clears}W`
                            : t(lang, 'locked')}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Selected Region Ecology / Multi-Difficulty Dungeon Tactics Dossier */}
          <div className="lg:col-span-4 flex flex-col justify-between p-4 rounded-lg border border-[#c89b3c]/35 bg-[#0e111a]">
            {selectedZone && (() => {
              const loc = localizeZone(lang, selectedZone.id);
              const kills = snapshot.killsInZone[selectedZone.id] ?? 0;
              const pct = Math.min(100, (kills / Math.max(1, selectedZone.killsRequiredForDungeon)) * 100);
              const factionId = getFactionForZone(selectedZone.id);
              const factionLoc = localizeFaction(lang, factionId);
              const standing = getStandingFromRep(snapshot.reputation[factionId] ?? 0);
              const isHere = snapshot.mode === 'FIELD' && snapshot.zoneId === selectedZone.id;
              const linked = selectedZone.linkedDungeonId
                ? DUNGEON_LIST.find((d) => d.id === selectedZone.linkedDungeonId)
                : null;
              const eco = selectedZone.ecology;

              return (
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#18261b] border border-[#4ade80]/40 text-[10px] font-bold text-[#86efac]">
                        {lang === 'zh'
                          ? REGION_KIND_LABEL_ZH[selectedZone.regionKind ?? 'WILD_FRONTIER'] ?? '野外疆域'
                          : t(lang, 'fieldZoneTag')}
                      </span>
                      <span className="text-xs font-mono-nums font-bold text-[#f0d078]">
                        {lang === 'zh'
                          ? `${selectedZone.levelMin}–${selectedZone.levelMax}级`
                          : `Lv.${selectedZone.levelMin}–${selectedZone.levelMax}`}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#ffe492] mt-1.5">
                      {loc.name}
                    </h3>
                    <p className="text-xs text-[#b8b1a3] mt-1 leading-relaxed">{loc.subtitle}</p>
                  </div>

                  {/* Regional Ecology Exploration Panel */}
                  <div className="p-3 rounded border border-[#c89b3c]/25 bg-[#131826] space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#f0d078]">
                      <span className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#ffd86b]" />
                        {lang === 'zh' ? '区域生态与野外探索' : 'Regional Ecology'}
                      </span>
                      <span className="text-[10px] font-normal text-[#9f9888]">
                        {eco?.outpostName ?? eco?.outpostZh ?? '前哨营地'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        data-testid="eco-gather-ore"
                        onClick={() =>
                          handleEcoExplore(
                            selectedZone.id,
                            'ORE_HERB',
                            eco?.oreHerbNode ?? eco?.gatheringNodeZh ?? '富矿脉与灵草',
                          )
                        }
                        className="p-2 rounded bg-[#0d111a] hover:bg-[#1a2233] border border-[#38bdf8]/30 text-left cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-1 text-[11px] font-bold text-[#7dd3fc]">
                          <Pickaxe className="w-3 h-3 shrink-0" />
                          <span>{lang === 'zh' ? '采矿与采药' : 'Gather Nodes'}</span>
                        </div>
                        <div className="text-[9px] text-[#9b9587] truncate mt-0.5">
                          {eco?.oreHerbNode ?? eco?.gatheringNodeZh ?? '富矿脉与灵草'}
                        </div>
                      </button>

                      <button
                        type="button"
                        data-testid="eco-side-quest"
                        onClick={() =>
                          handleEcoExplore(
                            selectedZone.id,
                            'SIDE_QUEST',
                            eco?.sideQuestTitle ?? eco?.sideQuestZh ?? '守备官区域悬赏',
                          )
                        }
                        className="p-2 rounded bg-[#0d111a] hover:bg-[#231d10] border border-[#f5c542]/40 text-left cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-1 text-[11px] font-bold text-[#ffe07d]">
                          <ScrollText className="w-3 h-3 shrink-0" />
                          <span>{lang === 'zh' ? '金色感叹号支线' : 'Side Quest'}</span>
                        </div>
                        <div className="text-[9px] text-[#9b9587] truncate mt-0.5">
                          {eco?.sideQuestTitle ?? eco?.sideQuestZh ?? '守备官区域悬赏'}
                        </div>
                      </button>

                      <button
                        type="button"
                        data-testid="eco-hidden-chest"
                        onClick={() =>
                          handleEcoExplore(
                            selectedZone.id,
                            'HIDDEN_CHEST',
                            eco?.hiddenChestName ?? eco?.hiddenTreasureZh ?? '密道黄金宝箱',
                          )
                        }
                        className="p-2 rounded bg-[#0d111a] hover:bg-[#1f162b] border border-[#c084fc]/40 text-left cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-1 text-[11px] font-bold text-[#d8b4fe]">
                          <Gem className="w-3 h-3 shrink-0" />
                          <span>{lang === 'zh' ? '隐藏洞窟秘匣' : 'Hidden Chest'}</span>
                        </div>
                        <div className="text-[9px] text-[#9b9587] truncate mt-0.5">
                          {eco?.hiddenChestName ?? eco?.hiddenTreasureZh ?? '密道黄金宝箱'}
                        </div>
                      </button>

                      <button
                        type="button"
                        data-testid="eco-rare-elite"
                        onClick={() =>
                          handleEcoExplore(
                            selectedZone.id,
                            'RARE_ELITE',
                            eco?.rareEliteName ?? eco?.rareEliteZh ?? '稀有游荡首领',
                          )
                        }
                        className="p-2 rounded bg-[#0d111a] hover:bg-[#2b1515] border border-[#f97316]/40 text-left cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-1 text-[11px] font-bold text-[#fdba74]">
                          <Crown className="w-3 h-3 shrink-0" />
                          <span>{lang === 'zh' ? '银龙稀有精英' : 'Rare Elite'}</span>
                        </div>
                        <div className="text-[9px] text-[#9b9587] truncate mt-0.5">
                          {eco?.rareEliteName ?? eco?.rareEliteZh ?? '稀有游荡首领'}
                        </div>
                      </button>
                    </div>
                    {ecoToast && (
                      <div className="px-2.5 py-1.5 rounded bg-[#221a0c] border border-[#f5c542]/55 text-[10.5px] font-semibold text-[#fef08a]">
                        {ecoToast}
                      </div>
                    )}
                  </div>

                  {/* Zone Kill Mastery + Faction */}
                  <div className="p-3 rounded border border-white/10 bg-[#141824] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#9b9587]">{t(lang, 'kills')}</span>
                      <span className="font-mono-nums font-bold text-[#f0d078]">
                        {kills} / {selectedZone.killsRequiredForDungeon}
                      </span>
                    </div>
                    <div className="h-2 rounded bg-black/70 overflow-hidden border border-white/10">
                      <div
                        className="h-full bg-gradient-to-r from-[#c89b3c] to-[#ffe07d]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-white/8 text-[11px]">
                      <span className="text-[#cfc7b4]">{factionLoc.name}</span>
                      <span className="px-2 py-0.5 rounded bg-[#2a2216] border border-[#c89b3c]/40 text-[10px] font-bold text-[#f0d078]">
                        {localizeStanding(lang, standing.standing)}
                      </span>
                    </div>
                    {linked && (
                      <div className="text-[10px] text-[#7dd3fc]">
                        {lang === 'zh'
                          ? `连通副本入口：${localizeDungeon(lang, linked.id).name}`
                          : `Linked Instance: ${localizeDungeon(lang, linked.id).name}`}
                      </div>
                    )}
                  </div>

                  {/* Gryphon Flight Travel Button */}
                  <button
                    type="button"
                    data-testid="map-travel-btn"
                    disabled={Boolean(flightAnim)}
                    onClick={() => launchGryphonFlight(selectedZone.id)}
                    className={`w-full py-2.5 rounded-md font-display font-bold text-sm tracking-wider flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                      isHere
                        ? 'bg-[#1c2333] border-[#c89b3c]/50 text-[#f0d078]'
                        : 'bg-gradient-to-b from-[#e4b852] to-[#986d1c] border-[#ffe38a] text-[#120e07] hover:brightness-110 shadow-[0_0_16px_rgba(240,199,94,0.35)]'
                    }`}
                  >
                    <Feather className="w-4 h-4" />
                    {flightAnim
                      ? lang === 'zh'
                        ? '狮鹫起飞前往中…'
                        : 'Gryphon Taking Flight...'
                      : isHere
                      ? t(lang, 'currentLocation')
                      : lang === 'zh'
                      ? '乘狮鹫飞往此疆域'
                      : 'Fly Here via Gryphon'}
                  </button>
                </div>
              );
            })()}

            {selectedDungeon && (() => {
              const loc = localizeDungeon(lang, selectedDungeon.id);
              const unlocked = Boolean(snapshot.unlockedDungeons[selectedDungeon.id]);
              const clears = snapshot.dungeonClearsById[selectedDungeon.id] ?? 0;
              const unlockZone = ZONES.find((z) => z.id === selectedDungeon.unlockZoneId);
              const factionId = getFactionForDungeon(selectedDungeon.id);
              const factionLoc = localizeFaction(lang, factionId);

              return (
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[10px] font-bold tracking-wider ${
                          selectedDungeon.isRaid ? 'text-[#fb923c]' : 'text-[#38bdf8]'
                        }`}
                      >
                        {selectedDungeon.isRaid ? t(lang, 'raidTag') : t(lang, 'dungeonTag')}
                      </span>
                      <span className="text-xs font-mono-nums text-[#f0d078]">
                        {t(lang, 'recommendedLv', { lv: selectedDungeon.recommendedLevel })}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#ffe492] mt-1">
                      {loc.name}
                    </h3>
                    <p className="text-xs text-[#b8b1a3] mt-1 leading-relaxed">{loc.subtitle}</p>
                  </div>

                  {/* Multi-Difficulty Selector (普通 / 英雄 / 史诗) */}
                  <div className="p-2.5 rounded border border-white/10 bg-[#141824] space-y-1.5">
                    <div className="text-[10px] font-bold text-[#f0d078]">
                      {lang === 'zh' ? '副本难度选择' : 'Instance Difficulty'}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {DIFFICULTY_OPTIONS.map((opt) => {
                        const active = difficulty === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setDifficulty(opt.id)}
                            className={`p-1.5 rounded border text-center cursor-pointer transition-all ${
                              active
                                ? 'bg-[#211c11] border-[#ffe07d]'
                                : 'bg-[#0d1018] border-white/10 hover:border-white/25'
                            }`}
                          >
                            <div className="text-xs font-bold" style={{ color: opt.color }}>
                              {lang === 'zh' ? opt.zh : opt.en}
                            </div>
                            <div className="text-[9px] text-[#9b9587] truncate">{opt.lootMult}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Tactical Route Choice */}
                  <div className="p-2.5 rounded border border-white/10 bg-[#141824] space-y-1.5">
                    <div className="text-[10px] font-bold text-[#7dd3fc]">
                      {lang === 'zh' ? '副本战术路线选择' : 'Tactical Dungeon Route'}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {ROUTE_OPTIONS.map((rt) => {
                        const active = routeId === rt.id;
                        return (
                          <button
                            key={rt.id}
                            type="button"
                            onClick={() => setRouteId(rt.id)}
                            className={`px-2 py-1.5 rounded border text-left cursor-pointer ${
                              active
                                ? 'bg-[#192438] border-[#38bdf8] text-[#e0f2fe]'
                                : 'bg-[#0d1018] border-white/10 text-[#9b9587] hover:text-white'
                            }`}
                          >
                            <div className="text-[11px] font-bold">
                              {lang === 'zh' ? rt.zh : rt.en}
                            </div>
                            <div className="text-[9px] text-[#8d877a] truncate">{rt.tagZh}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Boss Encounters Roster */}
                  <div className="p-2.5 rounded border border-white/10 bg-[#141824] space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-[#9b9587]">
                      <span>{factionLoc.name}</span>
                      <span className="text-[#4ade80] font-semibold">
                        {t(lang, 'clearedTimes', { n: clears })}
                      </span>
                    </div>
                    {selectedDungeon.encounters.map((enc, idx) => (
                      <div
                        key={enc.id}
                        className="flex items-center justify-between text-xs py-0.5 border-t border-white/5"
                      >
                        <span className="text-[#e8e3d5] flex items-center gap-1.5 truncate">
                          {enc.isBoss ? (
                            <Skull className="w-3.5 h-3.5 text-[#f97316] shrink-0" />
                          ) : (
                            <Shield className="w-3.5 h-3.5 text-[#9b9587] shrink-0" />
                          )}
                          <span className="truncate">
                            {idx + 1}. {localizeEncounterName(lang, enc.name)}
                          </span>
                        </span>
                        <span className="text-[10px] font-mono-nums text-[#9b9587] shrink-0">
                          Lv.{enc.enemies[0]?.level ?? selectedDungeon.recommendedLevel}
                        </span>
                      </div>
                    ))}
                  </div>

                  {!unlocked && unlockZone && (
                    <div className="p-2 rounded border border-[#f59e0b]/40 bg-[#2a1f10] text-[11px] text-[#fcd34d] flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {t(lang, 'unlockHint', {
                          n: unlockZone.killsRequiredForDungeon,
                          zone: localizeZone(lang, unlockZone.id).name,
                        })}
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    data-testid="map-enter-dungeon-btn"
                    disabled={!unlocked}
                    onClick={() => {
                      if (difficulty === 'MYTHIC') {
                        startMythicKeystone(selectedDungeon.id, 3);
                      } else {
                        enterDungeon(selectedDungeon.id, difficulty === 'HEROIC');
                      }
                      setActiveModal(null);
                    }}
                    className={`w-full py-2.5 rounded-md font-display font-bold text-sm tracking-wider flex items-center justify-center gap-2 border transition-all ${
                      unlocked
                        ? selectedDungeon.isRaid
                          ? 'bg-gradient-to-b from-[#ea580c] to-[#991b1b] border-[#fb923c] text-white hover:brightness-110 cursor-pointer'
                          : 'bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] border-[#93c5fd] text-white hover:brightness-110 cursor-pointer'
                        : 'bg-[#1a1d27] border-white/10 text-[#68645c] cursor-not-allowed'
                    }`}
                  >
                    {selectedDungeon.isRaid ? <Flame className="w-4 h-4" /> : <Skull className="w-4 h-4" />}
                    {lang === 'zh'
                      ? `进入副本（${DIFFICULTY_OPTIONS.find((o) => o.id === difficulty)?.zh} · ${ROUTE_OPTIONS.find((r) => r.id === routeId)?.zh}）`
                      : t(lang, 'enterInstance')}
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
