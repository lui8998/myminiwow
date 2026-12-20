import React, { useState } from 'react';
import { Bell, Flame, Hammer, ShieldAlert, Sparkles, Swords, Volume2, VolumeX } from 'lucide-react';
import type { ItemRarity, MagicSchool } from '../../assets/assetManifest';
import {
  computeBulletTimePitchFactor,
  spatialAudio,
  type AcousticEnvironment,
} from '../../art/SpatialAudioSynth';

export interface SpatialAudioPanelProps {
  lang: 'en' | 'zh';
}

const SCHOOLS: Array<{ id: MagicSchool; en: string; zh: string; color: string }> = [
  { id: 'FIRE', en: 'Fire Detonation', zh: '火焰爆裂', color: '#f97316' },
  { id: 'FROST', en: 'Frost Shatter', zh: '寒冰碎裂', color: '#38bdf8' },
  { id: 'ARCANE', en: 'Arcane Surge', zh: '奥术洪流', color: '#c084fc' },
  { id: 'HOLY', en: 'Holy Cathedral', zh: '神圣颂歌', color: '#fde047' },
  { id: 'SHADOW', en: 'Shadow Void', zh: '暗影虚空', color: '#a855f7' },
  { id: 'NATURE', en: 'Nature Wind', zh: '自然之风', color: '#4ade80' },
  { id: 'PHYSICAL', en: 'Physical Parry', zh: '物理格挡', color: '#f5b878' },
];

export const SpatialAudioPanel: React.FC<SpatialAudioPanelProps> = ({ lang }) => {
  const [pan, setPan] = useState<number>(0);
  const [env, setEnv] = useState<AcousticEnvironment>(spatialAudio.getEnvironment());
  const [bulletTime, setBulletTime] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [lastTrigger, setLastTrigger] = useState<string>(
    lang === 'zh' ? '就绪 — 点击任意下方合成器按键试听' : 'Ready — trigger any procedural synth patch below',
  );

  const handleEnvChange = (nextEnv: AcousticEnvironment) => {
    setEnv(nextEnv);
    spatialAudio.setEnvironment(nextEnv);
  };

  const handleBulletTimeToggle = () => {
    const next = !bulletTime;
    setBulletTime(next);
    spatialAudio.setBulletTimeScale(next ? 0.15 : 1.0);
  };

  const handleMuteToggle = () => {
    const next = !muted;
    setMuted(next);
    spatialAudio.setMuted(next);
  };

  const fire = (label: string, fn: () => void) => {
    fn();
    setLastTrigger(`${label} · Pan ${pan >= 0 ? `+${pan.toFixed(2)}` : pan.toFixed(2)} · ${env}`);
  };

  const pitchFactor = computeBulletTimePitchFactor(bulletTime ? 0.15 : 1.0);

  return (
    <div
      data-testid="spatial-audio-panel"
      className="h-full overflow-y-auto mmo-scroll bg-[#0b0e16] text-[#ece6d8] p-5"
    >
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Global Acoustic & Spatial DSP Console */}
        <section className="mmo-panel rounded-xs p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#f0d078]">
                {lang === 'zh'
                  ? 'WebAudio 程序化空间音效与地牢洞穴混响引擎'
                  : 'Procedural WebAudio Spatial SFX & Dungeon Cave Reverb'}
              </h2>
              <p className="text-xs text-[#a59d8b]">
                {lang === 'zh'
                  ? '零外部音频文件 — 实时 FM 金属建模、7 学派粒子滤波、StereoPanner 立体声定位与 ConvolverNode 脉冲混响。'
                  : 'Zero external audio assets — real-time FM metallic synthesis, 7 magic schools, StereoPanner & ConvolverNode cave IR.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleMuteToggle}
              className={`px-3 py-1.5 rounded-xs text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
                muted
                  ? 'bg-[#3b1515] border-[#ef4444] text-[#fca5a5]'
                  : 'bg-[#171c2b] border-[#c89b3c]/50 text-[#f0d078]'
              }`}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              {muted ? (lang === 'zh' ? '已静音' : 'Muted') : lang === 'zh' ? '音频开启' : 'Audio Live'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-white/10">
            {/* Stereo Spatial Pan */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="spatial-pan-slider" className="text-[#c5beae] font-semibold">
                  {lang === 'zh' ? '立体声空间定位 (Pan)' : 'Stereo Spatial Pan'}
                </label>
                <span className="font-mono-nums text-[#f0d078]">
                  {pan < -0.05 ? 'L ' : pan > 0.05 ? 'R ' : 'C '}
                  {pan.toFixed(2)}
                </span>
              </div>
              <input
                id="spatial-pan-slider"
                type="range"
                min={-1}
                max={1}
                step={0.05}
                value={pan}
                onChange={(e) => setPan(Number(e.target.value))}
                className="w-full accent-[#c89b3c]"
              />
              <div className="flex justify-between text-[10px] text-[#8f8878] font-mono-nums">
                <span>-1.0 Left</span>
                <button
                  type="button"
                  onClick={() => setPan(0)}
                  className="text-[#c89b3c] hover:underline cursor-pointer"
                >
                  Center (0.0)
                </button>
                <span>+1.0 Right</span>
              </div>
            </div>

            {/* Acoustic Reverb Environment */}
            <div className="space-y-1.5">
              <div className="text-xs text-[#c5beae] font-semibold">
                {lang === 'zh' ? '声学混响环境 (Convolver IR)' : 'Acoustic Reverb (Convolver IR)'}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleEnvChange('DUNGEON_CAVE')}
                  className={`py-1.5 px-2 text-xs font-semibold rounded-xs border cursor-pointer ${
                    env === 'DUNGEON_CAVE'
                      ? 'bg-[#2a2210] border-[#f0d078] text-[#f0d078]'
                      : 'bg-[#141824] border-white/10 text-[#a59d8b]'
                  }`}
                >
                  {lang === 'zh' ? '地牢洞穴混响' : 'Dungeon Cave'}
                </button>
                <button
                  type="button"
                  onClick={() => handleEnvChange('OPEN_SHIRE')}
                  className={`py-1.5 px-2 text-xs font-semibold rounded-xs border cursor-pointer ${
                    env === 'OPEN_SHIRE'
                      ? 'bg-[#2a2210] border-[#f0d078] text-[#f0d078]'
                      : 'bg-[#141824] border-white/10 text-[#a59d8b]'
                  }`}
                >
                  {lang === 'zh' ? '野外林地干声' : 'Open Shire Dry'}
                </button>
              </div>
            </div>

            {/* Bullet-Time 0.15x Pitch Shift */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#c5beae] font-semibold">
                  {lang === 'zh' ? '战术子弹时间变频' : 'Tactical Bullet-Time Pitch'}
                </span>
                <span className="font-mono-nums text-[#38bdf8]">x{pitchFactor.toFixed(2)}</span>
              </div>
              <button
                type="button"
                onClick={handleBulletTimeToggle}
                className={`w-full py-1.5 px-3 text-xs font-semibold rounded-xs border cursor-pointer ${
                  bulletTime
                    ? 'bg-[#10293d] border-[#38bdf8] text-[#7dd3fc]'
                    : 'bg-[#141824] border-white/10 text-[#c5beae] hover:border-[#c89b3c]/50'
                }`}
              >
                {bulletTime
                  ? lang === 'zh'
                    ? '0.15x 子弹时间开启（低频沉重音效）'
                    : 'Bullet-Time 0.15x Active (Pitch Shifted)'
                  : lang === 'zh'
                  ? '1.00x 标准战速（点击切换 0.15x）'
                  : '1.00x Normal Speed (Toggle 0.15x)'}
              </button>
            </div>
          </div>

          <div
            data-testid="audio-last-trigger"
            className="px-3 py-1.5 bg-[#090c13] border border-white/10 rounded-xs text-xs font-mono-nums text-[#d6cebc]"
          >
            {lastTrigger}
          </div>
        </section>

        {/* Soundboard Categories */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Melee, Interrupt & Forge */}
          <section className="mmo-panel-subtle rounded-xs p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#f0d078] flex items-center gap-1.5">
              <Swords className="w-4 h-4" />
              {lang === 'zh' ? '近战斩击、打断与铁砧锻造' : 'Melee Clangs, Interrupt & Forge'}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fire('Steel Hit', () => spatialAudio.playSteelClang(pan, false))}
                className="p-2.5 rounded-xs bg-[#171c2b] hover:bg-[#22293e] border border-white/10 hover:border-[#c89b3c]/60 text-left text-xs font-semibold cursor-pointer"
              >
                {lang === 'zh' ? '钢铁交锋（普攻）' : 'Steel Clang (Hit)'}
              </button>
              <button
                type="button"
                onClick={() => fire('Heavy 2H Crit', () => spatialAudio.playSteelClang(pan, true))}
                className="p-2.5 rounded-xs bg-[#261a12] hover:bg-[#352316] border border-[#f59e0b]/40 text-left text-xs font-semibold text-[#fde047] cursor-pointer"
              >
                {lang === 'zh' ? '重型双手暴击 (Sub-Bass)' : 'Heavy 2H Crit (Sub-Bass)'}
              </button>
              <button
                type="button"
                onClick={() => fire('Spell Interrupt Snap', () => spatialAudio.playInterruptSnap(pan))}
                className="p-2.5 rounded-xs bg-[#171c2b] hover:bg-[#22293e] border border-white/10 hover:border-[#38bdf8]/60 text-left text-xs font-semibold text-[#7dd3fc] cursor-pointer"
              >
                {lang === 'zh' ? '脚踢/法反打断清脆音' : 'Spell Interrupt Snap'}
              </button>
              <button
                type="button"
                onClick={() => fire('Runic Forge Anvil', () => spatialAudio.playForgeAnvil())}
                className="p-2.5 rounded-xs bg-[#171c2b] hover:bg-[#22293e] border border-white/10 hover:border-[#c89b3c]/60 text-left text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Hammer className="w-3.5 h-3.5 text-[#f0d078]" />
                {lang === 'zh' ? '大师铁砧锤击' : 'Runic Forge Anvil'}
              </button>
            </div>
          </section>

          {/* DBM Boss Warnings & Loot Sky-Beam Chimes */}
          <section className="mmo-panel-subtle rounded-xs p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#f0d078] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-[#f97316]" />
              {lang === 'zh' ? 'DBM 团本号角 & 掉落光柱音效' : 'DBM Raid Alerts & Loot Sky-Beam Chimes'}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fire('DBM Urgent Brass Airhorn', () => spatialAudio.playDbmAirhorn(true))}
                className="p-2.5 rounded-xs bg-[#2c1215] hover:bg-[#3d171c] border border-[#ef4444]/60 text-left text-xs font-bold text-[#fca5a5] flex items-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                {lang === 'zh' ? 'DBM 紧急铜管号角' : 'DBM Urgent Airhorn'}
              </button>
              <button
                type="button"
                onClick={() => fire('DBM Subtle Horn', () => spatialAudio.playDbmAirhorn(false))}
                className="p-2.5 rounded-xs bg-[#171c2b] hover:bg-[#22293e] border border-white/10 text-left text-xs font-semibold cursor-pointer"
              >
                {lang === 'zh' ? 'DBM 阶段预警低号' : 'DBM Phase Warning'}
              </button>
              {(['RARE', 'EPIC', 'LEGENDARY'] as ItemRarity[]).map((rar) => (
                <button
                  key={rar}
                  type="button"
                  onClick={() => fire(`${rar} Loot Chime`, () => spatialAudio.playLootBeamChime(rar, pan))}
                  className="p-2.5 rounded-xs bg-[#151926] hover:bg-[#1f2538] border border-white/10 text-left text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  style={{
                    color: rar === 'LEGENDARY' ? '#ff8000' : rar === 'EPIC' ? '#c084fc' : '#60a5fa',
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {rar} {lang === 'zh' ? '光柱钟声' : 'Loot Chime'}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* 7 Magic School Impacts */}
        <section className="mmo-panel-subtle rounded-xs p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#f0d078] flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-[#f97316]" />
            {lang === 'zh' ? '7 大魔法学派程序化命中音效' : '7 Magic School Procedural Impact Patches'}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {SCHOOLS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => fire(`${sc.id} Impact`, () => spatialAudio.playSpellImpact(sc.id, pan))}
                className="p-3 rounded-xs bg-[#121622] hover:bg-[#1c2235] border border-white/10 hover:border-[#c89b3c]/60 text-center text-xs font-bold cursor-pointer transition-colors"
                style={{ color: sc.color }}
              >
                {lang === 'zh' ? sc.zh : sc.en}
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
