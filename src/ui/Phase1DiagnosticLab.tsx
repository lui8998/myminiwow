import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Box,
  ChevronDown,
  ChevronUp,
  Grid,
  Languages,
  RotateCw,
  Skull,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  ENCHANT_META,
  HERO_RIG_MANIFEST,
  MOUNT_MANIFEST,
  WEAPON_MANIFEST,
  type ItemRarity,
  type MountId,
  type RigAnimState,
  type TitanClassId,
  type WeaponEnchantId,
  type WeaponKind,
} from '../assets/assetManifest';
import { spatialAudio } from '../art/SpatialAudioSynth';
import {
  Phase1RiggingStage,
  type RiggingStageReport,
  type TerrainWeights,
} from '../renderer/Phase1RiggingStage';
import { ContentAddendumPanel } from './phase1/ContentAddendumPanel';
import { IconCompositorPanel } from './phase1/IconCompositorPanel';
import { SpatialAudioPanel } from './phase1/SpatialAudioPanel';

type LabTab = 'RIGGING' | 'ICONS' | 'AUDIO' | 'CONTENT';

const CLASS_IDS: TitanClassId[] = [
  'DAWNBRINGER',
  'VANGUARD',
  'CLERIC',
  'ARCANIST',
  'SHADOWBLADE',
  'WILDSTALKER',
];

const MAIN_HAND_WEAPONS: WeaponKind[] = [
  'LEGENDARY_THUNDERBLADE',
  'LEGENDARY_SULFURON_HAMMER',
  'GREATSWORD',
  'WARHAMMER',
  'STAFF',
  'DAGGER',
  'RECURVE_BOW',
];

const OFF_HAND_OPTIONS: Array<WeaponKind | 'NONE'> = ['NONE', 'TOWER_SHIELD', 'DAGGER'];
const ENCHANT_OPTIONS: WeaponEnchantId[] = ['NONE', 'CRUSADER', 'MONGOOSE', 'FIERY', 'LIFESTEALING'];
const MOUNT_OPTIONS: MountId[] = ['NONE', 'CHESTNUT_WARHORSE', 'PALADIN_CHARGER', 'OBSIDIAN_DRAKE'];
const ANIM_STATES: RigAnimState[] = ['Idle', 'Walk', 'Attack', 'Cast', 'MountedGallop'];
const LOOT_RARITIES: ItemRarity[] = ['UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'];

const BIOME_PRESETS: Array<{ id: string; en: string; zh: string; weights: TerrainWeights }> = [
  {
    id: 'meadow',
    en: 'Goldbrook Shire',
    zh: '闪金林地',
    weights: { grass: 1.0, dirt: 0.72, cobble: 0.95, volcanic: 0.48 },
  },
  {
    id: 'dungeon',
    en: 'Ironcove Cobble',
    zh: '铁湾地牢',
    weights: { grass: 0.1, dirt: 0.35, cobble: 1.5, volcanic: 0.15 },
  },
  {
    id: 'volcanic',
    en: 'Blackcrag Magma',
    zh: '黑石熔岩',
    weights: { grass: 0.05, dirt: 0.15, cobble: 0.35, volcanic: 1.85 },
  },
];

export const Phase1DiagnosticLab: React.FC = () => {
  const [lang, setLang] = useState<'en' | 'zh'>('zh');
  const [activeTab, setActiveTab] = useState<LabTab>('RIGGING');
  const [dockOpen, setDockOpen] = useState<boolean>(true);

  // 3D Stage Controls State
  const [selectedClass, setSelectedClass] = useState<TitanClassId>('DAWNBRINGER');
  const [mainHand, setMainHand] = useState<WeaponKind>('LEGENDARY_THUNDERBLADE');
  const [offHand, setOffHand] = useState<WeaponKind | 'NONE'>('TOWER_SHIELD');
  const [enchant, setEnchant] = useState<WeaponEnchantId>('MONGOOSE');
  const [mount, setMount] = useState<MountId>('NONE');
  const [animState, setAnimState] = useState<RigAnimState>('Idle');
  const [showSkeleton, setShowSkeleton] = useState<boolean>(false);
  const [turntable, setTurntable] = useState<boolean>(false);
  const [rimEnabled, setRimEnabled] = useState<boolean>(true);
  const [rimStrength, setRimStrength] = useState<number>(0.62);
  const [lootRarity, setLootRarity] = useState<ItemRarity>('LEGENDARY');
  const [activeBiome, setActiveBiome] = useState<string>('meadow');
  const [stageReport, setStageReport] = useState<RiggingStageReport | null>(null);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Phase1RiggingStage | null>(null);

  // Mount Three.js Stage ONCE (isolated from React HUD state updates)
  useEffect(() => {
    const host = canvasMountRef.current;
    if (!host) return;
    const stage = new Phase1RiggingStage(host, (report) => {
      setStageReport(report);
    });
    stageRef.current = stage;
    return () => {
      stage.dispose();
      stageRef.current = null;
    };
  }, []);

  const handleClassChange = (cid: TitanClassId) => {
    setSelectedClass(cid);
    const spec = HERO_RIG_MANIFEST[cid];
    setMainHand(spec.defaultMainHand);
    setOffHand(spec.defaultOffHand ?? 'NONE');
    setEnchant(WEAPON_MANIFEST[spec.defaultMainHand].defaultEnchant);
    void stageRef.current?.setClass(cid, true);
  };

  const handleMainHandChange = (w: WeaponKind) => {
    setMainHand(w);
    const defEnc = WEAPON_MANIFEST[w].defaultEnchant;
    setEnchant(defEnc);
    stageRef.current?.setMainHandWeapon(w);
    stageRef.current?.setEnchant(defEnc);
  };

  const handleOffHandChange = (w: WeaponKind | 'NONE') => {
    setOffHand(w);
    stageRef.current?.setOffHandWeapon(w === 'NONE' ? null : w);
  };

  const handleEnchantChange = (enc: WeaponEnchantId) => {
    setEnchant(enc);
    stageRef.current?.setEnchant(enc);
  };

  const handleMountChange = (m: MountId) => {
    setMount(m);
    stageRef.current?.setMount(m);
    if (m !== 'NONE') {
      setAnimState('MountedGallop');
      stageRef.current?.setAnimState('MountedGallop');
    } else if (animState === 'MountedGallop') {
      setAnimState('Idle');
      stageRef.current?.setAnimState('Idle');
    }
  };

  const handleAnimChange = (a: RigAnimState) => {
    setAnimState(a);
    stageRef.current?.setAnimState(a);
  };

  const handleSkeletonToggle = () => {
    const next = !showSkeleton;
    setShowSkeleton(next);
    stageRef.current?.setShowSkeleton(next);
  };

  const handleTurntableToggle = () => {
    const next = !turntable;
    setTurntable(next);
    stageRef.current?.setAutoTurntable(next);
  };

  const handleRimToggle = () => {
    const next = !rimEnabled;
    setRimEnabled(next);
    stageRef.current?.setPainterlyRim(next, rimStrength);
  };

  const handleRimStrengthChange = (val: number) => {
    setRimStrength(val);
    stageRef.current?.setPainterlyRim(rimEnabled, val);
  };

  const handleBiomePreset = (preset: (typeof BIOME_PRESETS)[number]) => {
    setActiveBiome(preset.id);
    stageRef.current?.setTerrainWeights(preset.weights);
  };

  const handleLootRarity = (r: ItemRarity) => {
    setLootRarity(r);
    stageRef.current?.setLootPillarRarity(r);
    spatialAudio.playLootBeamChime(r, 0.35);
  };

  const handleHitFlash = () => {
    stageRef.current?.triggerHitFlash();
    spatialAudio.playSteelClang(0, true);
  };

  const handlePreviewWeaponFromContent = (weapon: WeaponKind) => {
    setActiveTab('RIGGING');
    handleMainHandChange(weapon);
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#0b0e16] text-[#ece6d8] overflow-hidden select-none">
      {/* Compact Top Navigation Header */}
      <header className="h-12 shrink-0 border-b border-[#c89b3c]/35 bg-[#0e121d] px-4 flex items-center justify-between gap-3 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="font-display text-sm sm:text-base font-bold tracking-wide text-[#f0d078] truncate">
            {lang === 'zh'
              ? '黎明郡编年史 · Phase 1 工业资产与骨骼诊断台'
              : 'Chronicles of Dawnshire · Phase 1 Asset & Rigging Lab'}
          </h1>
        </div>

        <nav role="tablist" aria-label="Phase 1 Diagnostic Modules" className="flex items-center gap-1">
          {(
            [
              { id: 'RIGGING', icon: Box, en: '3D Rigging & Shaders', zh: '3D 骨骼与着色器' },
              { id: 'ICONS', icon: Grid, en: '128px Icons (54)', zh: '128px 图标合成 (54)' },
              { id: 'AUDIO', icon: Volume2, en: 'Spatial Audio', zh: '空间音效混响' },
              { id: 'CONTENT', icon: BookOpen, en: 'Addendum (18/12/2)', zh: '符文与橙武表' },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-xs text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#c89b3c] text-[#0b0d13] border-[#f0d078]'
                    : 'bg-[#151a28] text-[#c7c0b0] border-white/10 hover:border-[#c89b3c]/55'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">{lang === 'zh' ? tab.zh : tab.en}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setLang((l) => (l === 'zh' ? 'en' : 'zh'))}
          aria-label="Switch language"
          className="px-2.5 py-1 rounded-xs bg-[#151a28] hover:bg-[#1e2438] border border-[#c89b3c]/40 text-xs font-semibold text-[#f0d078] flex items-center gap-1 cursor-pointer shrink-0"
        >
          <Languages className="w-3.5 h-3.5" />
          {lang === 'zh' ? 'EN' : '中文'}
        </button>
      </header>

      {/* Main Content Stage */}
      <main className="flex-1 min-h-0 relative overflow-hidden">
        {/* Persistent Three.js WebGL Stage (mounted once; hidden via CSS when viewing other tabs so WebGL context never drops) */}
        <section
          aria-label="3D Rigging and Shader Viewport"
          className={`absolute inset-0 ${activeTab === 'RIGGING' ? 'block' : 'hidden'}`}
        >
          {/* Isolated WebGL Canvas Host */}
          <div
            ref={canvasMountRef}
            data-testid="phase1-webgl-stage"
            className="absolute inset-0"
          />

          {/* Quiet Unboxed Top-Left Rig Telemetry Line */}
          <div className="pointer-events-none absolute top-3 left-4 z-10 mmo-text-stroke">
            <div className="font-display text-sm font-bold text-[#f0d078]">
              {lang === 'zh'
                ? HERO_RIG_MANIFEST[selectedClass].nameZh
                : HERO_RIG_MANIFEST[selectedClass].nameEn}{' '}
              <span className="font-sans text-xs font-normal text-[#d6cebc]">
                ·{' '}
                {lang === 'zh'
                  ? HERO_RIG_MANIFEST[selectedClass].roleZh
                  : HERO_RIG_MANIFEST[selectedClass].roleEn}
              </span>
            </div>
            <div className="text-[11px] font-mono-nums text-[#b8b1a2]">
              {stageReport
                ? `${stageReport.boneCount} Bones · ${stageReport.sockets.length} Sockets · ${stageReport.assetSource === 'glb_loaded' ? 'glTF 2.0 Verified' : 'Procedural Rig'} · ${animState}`
                : 'Initializing Rig...'}
            </div>
          </div>

          {/* Collapsible Bottom Control Dock (Opaque obsidian — zero backdrop-blur over WebGL) */}
          <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-col items-center pointer-events-none">
            <div className="w-full max-w-6xl pointer-events-auto">
              <div className="flex justify-end mb-1.5">
                <button
                  type="button"
                  aria-expanded={dockOpen}
                  onClick={() => setDockOpen((v) => !v)}
                  className="px-3 py-1 rounded-xs bg-[#0f131f] border border-[#c89b3c]/45 text-xs font-semibold text-[#f0d078] flex items-center gap-1.5 cursor-pointer hover:bg-[#192033]"
                >
                  {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                  {dockOpen
                    ? lang === 'zh'
                      ? '收起骨骼与着色器面板'
                      : 'Hide Controls'
                    : lang === 'zh'
                    ? '展开骨骼与着色器面板'
                    : 'Show Controls'}
                </button>
              </div>

              {dockOpen && (
                <div
                  data-testid="rigging-control-dock"
                  className="bg-[#0e121d]/96 border border-[#c89b3c]/40 rounded-xs p-3 grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs shadow-2xl"
                >
                  {/* Column 1: Hero Class, Weapons & 3D Enchant */}
                  <div className="space-y-2">
                    <div className="text-[10px] uppercase tracking-wider font-bold text-[#c89b3c]">
                      {lang === 'zh' ? '1. 英雄骨骼 & 武器挂点 (Sockets)' : '1. Hero Rig & Weapon Sockets'}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {CLASS_IDS.map((cid) => (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => handleClassChange(cid)}
                          className={`py-1 px-1.5 rounded-xs border text-[11px] font-semibold truncate cursor-pointer ${
                            selectedClass === cid
                              ? 'bg-[#c89b3c] text-[#0b0e16] border-[#f0d078]'
                              : 'bg-[#151a28] text-[#d6cebc] border-white/10 hover:border-[#c89b3c]/50'
                          }`}
                        >
                          {lang === 'zh' ? HERO_RIG_MANIFEST[cid].nameZh : HERO_RIG_MANIFEST[cid].nameEn}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="flex flex-col gap-0.5 text-[10px] text-[#9f9888]">
                        <span>{lang === 'zh' ? '主手武器 (RightHand)' : 'Main Hand Socket'}</span>
                        <select
                          aria-label="Main hand weapon"
                          value={mainHand}
                          onChange={(e) => handleMainHandChange(e.target.value as WeaponKind)}
                          className="bg-[#090c13] border border-[#c89b3c]/35 rounded-xs px-1.5 py-1 text-[11px] text-[#f4efe1]"
                        >
                          {MAIN_HAND_WEAPONS.map((w) => (
                            <option key={w} value={w}>
                              {lang === 'zh' ? WEAPON_MANIFEST[w].nameZh : WEAPON_MANIFEST[w].nameEn}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-0.5 text-[10px] text-[#9f9888]">
                        <span>{lang === 'zh' ? '副手挂点 (LeftHand)' : 'Off Hand Socket'}</span>
                        <select
                          aria-label="Off hand weapon"
                          value={offHand}
                          onChange={(e) => handleOffHandChange(e.target.value as WeaponKind | 'NONE')}
                          className="bg-[#090c13] border border-[#c89b3c]/35 rounded-xs px-1.5 py-1 text-[11px] text-[#f4efe1]"
                        >
                          {OFF_HAND_OPTIONS.map((w) => (
                            <option key={w} value={w}>
                              {w === 'NONE'
                                ? lang === 'zh'
                                  ? '无副手'
                                  : 'None'
                                : lang === 'zh'
                                ? WEAPON_MANIFEST[w].nameZh
                                : WEAPON_MANIFEST[w].nameEn}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <label className="flex items-center justify-between gap-2 text-[10px] text-[#9f9888]">
                      <span>{lang === 'zh' ? '3D 武器附魔粒子' : '3D Weapon Enchant'}</span>
                      <select
                        aria-label="3D weapon enchant particles"
                        value={enchant}
                        onChange={(e) => handleEnchantChange(e.target.value as WeaponEnchantId)}
                        className="bg-[#090c13] border border-[#c89b3c]/35 rounded-xs px-2 py-1 text-[11px] text-[#f4efe1]"
                      >
                        {ENCHANT_OPTIONS.map((enc) => (
                          <option key={enc} value={enc}>
                            {lang === 'zh' ? ENCHANT_META[enc].nameZh : ENCHANT_META[enc].nameEn}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Column 2: Mount, Skeletal Animation & Hit-Flash */}
                  <div className="space-y-2 lg:border-x lg:border-white/10 lg:px-3">
                    <div className="text-[10px] uppercase tracking-wider font-bold text-[#c89b3c]">
                      {lang === 'zh' ? '2. 坐骑、骨骼动画与受击测试' : '2. Mount, Rig Animation & Hit-Flash'}
                    </div>

                    <label className="flex items-center justify-between gap-2 text-[10px] text-[#9f9888]">
                      <span>{lang === 'zh' ? '坐骑鞍座 (Saddle)' : 'Mount Saddle'}</span>
                      <select
                        aria-label="Hero mount selector"
                        value={mount}
                        onChange={(e) => handleMountChange(e.target.value as MountId)}
                        className="bg-[#090c13] border border-[#c89b3c]/35 rounded-xs px-2 py-1 text-[11px] text-[#f4efe1] flex-1 max-w-[200px]"
                      >
                        {MOUNT_OPTIONS.map((m) => (
                          <option key={m} value={m}>
                            {m === 'NONE'
                              ? lang === 'zh'
                                ? '徒步状态'
                                : 'Unmounted (On Foot)'
                              : lang === 'zh'
                              ? MOUNT_MANIFEST[m].nameZh
                              : MOUNT_MANIFEST[m].nameEn}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="flex flex-wrap gap-1">
                      {ANIM_STATES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleAnimChange(st)}
                          className={`px-2 py-1 rounded-xs border text-[11px] font-semibold cursor-pointer ${
                            animState === st
                              ? 'bg-[#2a2210] border-[#f0d078] text-[#f0d078]'
                              : 'bg-[#151a28] border-white/10 text-[#c7c0b0]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleSkeletonToggle}
                        className={`px-2.5 py-1 rounded-xs border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                          showSkeleton
                            ? 'bg-[#12332c] border-[#4ade80] text-[#86efac]'
                            : 'bg-[#151a28] border-white/10 text-[#c7c0b0]'
                        }`}
                      >
                        <Skull className="w-3 h-3" />
                        {lang === 'zh' ? '骨骼线框' : 'Skeleton'}
                      </button>
                      <button
                        type="button"
                        onClick={handleTurntableToggle}
                        className={`px-2.5 py-1 rounded-xs border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                          turntable
                            ? 'bg-[#1c2842] border-[#60a5fa] text-[#93c5fd]'
                            : 'bg-[#151a28] border-white/10 text-[#c7c0b0]'
                        }`}
                      >
                        <RotateCw className="w-3 h-3" />
                        {lang === 'zh' ? '转台' : 'Spin'}
                      </button>
                      <button
                        type="button"
                        onClick={handleHitFlash}
                        className="px-2.5 py-1 rounded-xs bg-[#7f1d1d] hover:bg-[#991b1b] border border-[#f87171]/60 text-[11px] font-bold text-[#fef2f2] flex items-center gap-1 cursor-pointer"
                      >
                        <Zap className="w-3 h-3 text-[#fde047]" />
                        {lang === 'zh' ? '受击闪红 + 暴击音' : 'Hit-Flash + Crit'}
                      </button>
                    </div>
                  </div>

                  {/* Column 3: Painterly Rim-Light, 4-Layer Terrain & Loot Beam */}
                  <div className="space-y-2">
                    <div className="text-[10px] uppercase tracking-wider font-bold text-[#c89b3c]">
                      {lang === 'zh' ? '3. 手绘边缘光、4层地表与掉落光柱' : '3. Painterly Shaders & Loot Pillar'}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRimToggle}
                        className={`px-2 py-1 rounded-xs border text-[11px] font-semibold cursor-pointer shrink-0 ${
                          rimEnabled
                            ? 'bg-[#2a2210] border-[#f0d078] text-[#f0d078]'
                            : 'bg-[#151a28] border-white/10 text-[#8f8878]'
                        }`}
                      >
                        {lang === 'zh' ? '边缘光' : 'Rim-Light'} {rimEnabled ? 'ON' : 'OFF'}
                      </button>
                      <input
                        type="range"
                        aria-label="Painterly rim light strength"
                        min={0}
                        max={1.2}
                        step={0.05}
                        value={rimStrength}
                        onChange={(e) => handleRimStrengthChange(Number(e.target.value))}
                        className="flex-1 accent-[#c89b3c]"
                      />
                      <span className="font-mono-nums text-[11px] text-[#f0d078] w-8 text-right">
                        {rimStrength.toFixed(2)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-[#9f9888] shrink-0">
                        {lang === 'zh' ? '地表混合:' : 'Terrain:'}
                      </span>
                      {BIOME_PRESETS.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => handleBiomePreset(b)}
                          className={`px-2 py-0.5 rounded-xs border text-[10px] font-semibold cursor-pointer ${
                            activeBiome === b.id
                              ? 'bg-[#1e2d24] border-[#4ade80] text-[#86efac]'
                              : 'bg-[#151a28] border-white/10 text-[#c7c0b0]'
                          }`}
                        >
                          {lang === 'zh' ? b.zh : b.en}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-[#9f9888] shrink-0">
                        {lang === 'zh' ? '光柱品质:' : 'Loot Beam:'}
                      </span>
                      {LOOT_RARITIES.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => handleLootRarity(r)}
                          className={`px-2 py-0.5 rounded-xs border text-[10px] font-bold cursor-pointer ${
                            lootRarity === r
                              ? 'bg-[#2a1f10] border-[#ff8000] text-[#ffd266]'
                              : 'bg-[#151a28] border-white/10 text-[#a59d8b]'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {activeTab === 'ICONS' && <IconCompositorPanel lang={lang} />}
        {activeTab === 'AUDIO' && <SpatialAudioPanel lang={lang} />}
        {activeTab === 'CONTENT' && (
          <ContentAddendumPanel lang={lang} onPreviewWeaponIn3D={handlePreviewWeaponFromContent} />
        )}
      </main>
    </div>
  );
};
