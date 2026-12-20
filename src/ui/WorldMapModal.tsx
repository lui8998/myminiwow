import { Compass, Flame, Lock, MapPin, Shield, Skull, Swords, X } from 'lucide-react';
import { useState } from 'react';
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
import { useGameStore } from '../store/useGameStore';

type SelectedNode =
  | { kind: 'ZONE'; id: string }
  | { kind: 'DUNGEON'; id: string };

export function WorldMapModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const setZone = useGameStore((s) => s.setZone);
  const enterDungeon = useGameStore((s) => s.enterDungeon);

  const [selected, setSelected] = useState<SelectedNode>({ kind: 'ZONE', id: 'sunspire_woods' });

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

  // Build flight-path lines connecting sequential Field Realms
  const flightPaths = ZONES.slice(0, -1).map((z, i) => ({
    from: z.mapCoords,
    to: ZONES[i + 1].mapCoords,
    key: `${z.id}-${ZONES[i + 1].id}`,
  }));

  return (
    <div
      data-testid="world-map-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="mmo-panel w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#c89b3c]/30 bg-[#0d1018]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f0d078] flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#c89b3c]" />
              {t(lang, 'atlasTitle')}
            </h2>
            <p className="text-[11px] text-[#9b9587]">{t(lang, 'atlasSub')}</p>
          </div>
          <button
            onClick={() => setActiveModal(null)}
            className="p-1.5 rounded text-[#9b9587] hover:text-white hover:bg-white/10"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body: Parchment Continent Atlas (Left) + Region/Instance Dossier (Right) */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 overflow-y-auto">
          {/* Left: Interactive Continent Map */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="relative w-full aspect-[16/10] rounded-lg border-2 border-[#c89b3c]/45 overflow-hidden bg-[#121622] shadow-inner">
              {/* Stylized Azerothian Parchment / Ocean Map SVG */}
              <svg viewBox="0 0 100 66" className="w-full h-full select-none">
                <defs>
                  <radialGradient id="mapOcean" cx="50%" cy="50%" r="70%">
                    <stop offset="0%" stopColor="#1c273a" />
                    <stop offset="100%" stopColor="#0d131f" />
                  </radialGradient>
                  <linearGradient id="landmass" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#2e3b2e" />
                    <stop offset="45%" stopColor="#3c372a" />
                    <stop offset="75%" stopColor="#2d3c4d" />
                    <stop offset="100%" stopColor="#3b2323" />
                  </linearGradient>
                </defs>
                <rect x="0" y="0" width="100" height="66" fill="url(#mapOcean)" />

                {/* Subtle compass grid lines */}
                <g stroke="rgba(200,155,60,0.09)" strokeWidth="0.2">
                  <line x1="0" y1="22" x2="100" y2="22" />
                  <line x1="0" y1="44" x2="100" y2="44" />
                  <line x1="25" y1="0" x2="25" y2="66" />
                  <line x1="50" y1="0" x2="50" y2="66" />
                  <line x1="75" y1="0" x2="75" y2="66" />
                </g>

                {/* Stylized Eastern Sunspire Continent Silhouette */}
                <path
                  d="M 10,48 C 12,35 18,22 28,26 C 35,28 42,15 55,14 C 66,13 78,10 88,16 C 95,21 94,35 88,45 C 82,54 70,58 58,56 C 46,54 38,59 26,56 C 16,54 8,55 10,48 Z"
                  fill="url(#landmass)"
                  stroke="#c89b3c"
                  strokeOpacity="0.45"
                  strokeWidth="0.55"
                />

                {/* Biome Tint Halos */}
                <circle cx="18" cy="48" r="10" fill="#3a6b35" opacity="0.28" />
                <circle cx="34" cy="39" r="9" fill="#b48332" opacity="0.26" />
                <circle cx="48" cy="48" r="10" fill="#1e754a" opacity="0.28" />
                <circle cx="56" cy="21" r="10" fill="#7dd3fc" opacity="0.26" />
                <circle cx="72" cy="36" r="10" fill="#ea580c" opacity="0.26" />
                <circle cx="84" cy="23" r="9" fill="#9333ea" opacity="0.28" />

                {/* Dashed Golden Flight-Path Arcs */}
                {flightPaths.map((fp) => {
                  const y1 = fp.from.y * 0.66;
                  const y2 = fp.to.y * 0.66;
                  const mx = (fp.from.x + fp.to.x) / 2;
                  const my = (y1 + y2) / 2 - 4;
                  return (
                    <path
                      key={fp.key}
                      d={`M ${fp.from.x},${y1} Q ${mx},${my} ${fp.to.x},${y2}`}
                      fill="none"
                      stroke="#f0d078"
                      strokeWidth="0.45"
                      strokeDasharray="1.4 1.1"
                      opacity="0.65"
                    />
                  );
                })}

                {/* Dungeon Link Lines */}
                {ZONES.filter((z) => z.linkedDungeonId).map((z) => {
                  const d = DUNGEON_LIST.find((dn) => dn.id === z.linkedDungeonId);
                  if (!d) return null;
                  return (
                    <line
                      key={`link-${z.id}-${d.id}`}
                      x1={z.mapCoords.x}
                      y1={z.mapCoords.y * 0.66}
                      x2={d.mapCoords.x}
                      y2={d.mapCoords.y * 0.66}
                      stroke={d.isRaid ? '#f97316' : '#60a5fa'}
                      strokeWidth="0.4"
                      strokeDasharray="0.9 0.9"
                      opacity="0.7"
                    />
                  );
                })}
              </svg>

              {/* Interactive Zone Pins */}
              {ZONES.map((z) => {
                const isHere = snapshot.mode === 'FIELD' && snapshot.zoneId === z.id;
                const isSel = activeNode.kind === 'ZONE' && activeNode.id === z.id;
                const loc = localizeZone(lang, z.id);
                return (
                  <button
                    key={z.id}
                    data-testid={`map-zone-${z.id}`}
                    onClick={() => setSelected({ kind: 'ZONE', id: z.id })}
                    style={{ left: `${z.mapCoords.x}%`, top: `${z.mapCoords.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 group flex flex-col items-center transition-transform ${
                      isSel ? 'scale-110 z-20' : 'hover:scale-105 z-10'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center border-2 shadow-lg ${
                        isHere
                          ? 'bg-[#c89b3c] border-white text-[#12100d]'
                          : isSel
                          ? 'bg-[#1f293d] border-[#f0d078] text-[#f0d078]'
                          : 'bg-[#121622]/95 border-[#c89b3c]/70 text-[#e8e3d5]'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5" />
                    </span>
                    <span className="mt-0.5 px-1.5 py-0.5 rounded bg-black/85 border border-[#c89b3c]/35 text-[9px] font-bold text-[#f4efe1] whitespace-nowrap">
                      {loc.name}
                    </span>
                  </button>
                );
              })}

              {/* Interactive Dungeon & Raid Portal Pins */}
              {DUNGEON_LIST.map((d) => {
                const isHere = snapshot.mode === 'DUNGEON' && snapshot.dungeonId === d.id;
                const isSel = activeNode.kind === 'DUNGEON' && activeNode.id === d.id;
                const unlocked = Boolean(snapshot.unlockedDungeons[d.id]);
                const loc = localizeDungeon(lang, d.id);
                return (
                  <button
                    key={d.id}
                    data-testid={`map-dungeon-${d.id}`}
                    onClick={() => setSelected({ kind: 'DUNGEON', id: d.id })}
                    style={{ left: `${d.mapCoords.x}%`, top: `${d.mapCoords.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-transform ${
                      isSel ? 'scale-110 z-20' : 'hover:scale-105 z-10'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-md rotate-45 flex items-center justify-center border-2 shadow-lg ${
                        isHere
                          ? 'bg-[#dc2626] border-white text-white'
                          : d.isRaid
                          ? 'bg-[#3b1212] border-[#f97316] text-[#fb923c]'
                          : unlocked
                          ? 'bg-[#162742] border-[#38bdf8] text-[#7dd3fc]'
                          : 'bg-[#181a24] border-[#52525b] text-[#71717a]'
                      }`}
                    >
                      <span className="-rotate-45">
                        {d.isRaid ? <Flame className="w-3.5 h-3.5" /> : <Skull className="w-3.5 h-3.5" />}
                      </span>
                    </span>
                    <span
                      className={`mt-1 px-1.5 py-0.5 rounded bg-black/85 border text-[9px] font-bold whitespace-nowrap ${
                        d.isRaid
                          ? 'border-[#f97316]/60 text-[#fdba74]'
                          : 'border-[#38bdf8]/45 text-[#bae6fd]'
                      }`}
                    >
                      {loc.name}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Compact Quick List below Map */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded border border-[#c89b3c]/25 bg-[#0e111a]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#c89b3c] mb-1.5">
                  {t(lang, 'fieldRealmsHeader')}
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {ZONES.map((z) => {
                    const isHere = snapshot.mode === 'FIELD' && snapshot.zoneId === z.id;
                    const loc = localizeZone(lang, z.id);
                    return (
                      <button
                        key={z.id}
                        onClick={() => setSelected({ kind: 'ZONE', id: z.id })}
                        className={`px-2 py-1 rounded text-left text-[10px] border transition-colors ${
                          activeNode.kind === 'ZONE' && activeNode.id === z.id
                            ? 'bg-[#2a2216] border-[#f0d078] text-[#f0d078]'
                            : isHere
                            ? 'bg-[#1c2333] border-[#c89b3c]/60 text-[#e8e3d5]'
                            : 'bg-[#141722] border-white/10 text-[#9b9587] hover:text-white'
                        }`}
                      >
                        <div className="font-semibold truncate">{loc.name}</div>
                        <div className="text-[9px] text-[#8d877a] tabular-nums">
                          Lv {z.levelMin}–{z.levelMax}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-2.5 rounded border border-[#c89b3c]/25 bg-[#0e111a]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#60a5fa] mb-1.5">
                  {t(lang, 'instancesHeader')}
                </div>
                <div className="space-y-1">
                  {DUNGEON_LIST.map((d) => {
                    const unlocked = Boolean(snapshot.unlockedDungeons[d.id]);
                    const clears = snapshot.dungeonClearsById[d.id] ?? 0;
                    const loc = localizeDungeon(lang, d.id);
                    return (
                      <button
                        key={d.id}
                        onClick={() => setSelected({ kind: 'DUNGEON', id: d.id })}
                        className={`w-full px-2 py-1 rounded text-left text-[10px] border flex items-center justify-between ${
                          activeNode.kind === 'DUNGEON' && activeNode.id === d.id
                            ? 'bg-[#251a2e] border-[#f0d078] text-[#f0d078]'
                            : 'bg-[#141722] border-white/10 text-[#b8b1a3] hover:text-white'
                        }`}
                      >
                        <span className="font-semibold truncate flex items-center gap-1">
                          {d.isRaid ? (
                            <Flame className="w-3 h-3 text-[#f97316]" />
                          ) : (
                            <Skull className="w-3 h-3 text-[#38bdf8]" />
                          )}
                          {loc.name}
                        </span>
                        <span className="text-[9px] tabular-nums text-[#8d877a]">
                          {unlocked ? `Lv ${d.recommendedLevel} · ${clears}x` : t(lang, 'locked')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Selected Region / Instance Dossier */}
          <div className="lg:col-span-5 flex flex-col justify-between p-4 rounded-lg border border-[#c89b3c]/35 bg-[#0e111a]">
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

              return (
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold tracking-wider uppercase text-[#4ade80]">
                        {t(lang, 'fieldZoneTag')}
                      </span>
                      <span className="text-xs font-mono text-[#f0d078]">
                        Lv {selectedZone.levelMin}–{selectedZone.levelMax}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#f4efe1] mt-1">
                      {loc.name}
                    </h3>
                    <p className="text-xs text-[#b8b1a3] mt-1.5 leading-relaxed">{loc.subtitle}</p>
                  </div>

                  {/* Zone Kill Mastery Bar */}
                  <div className="p-3 rounded border border-white/10 bg-[#141824]">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-[#9b9587]">{t(lang, 'kills')}</span>
                      <span className="font-mono font-bold text-[#f0d078] tabular-nums">
                        {kills} / {selectedZone.killsRequiredForDungeon}
                      </span>
                    </div>
                    <div className="h-2 rounded bg-black/70 overflow-hidden border border-white/10">
                      <div
                        className="h-full bg-gradient-to-r from-[#c89b3c] to-[#f0d078]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {linked && (
                      <div className="text-[10px] text-[#9b9587] mt-1.5">
                        {t(lang, 'unlockHint', {
                          n: selectedZone.killsRequiredForDungeon,
                          zone: loc.name,
                        })}{' '}
                        → <span className="text-[#7dd3fc] font-semibold">{localizeDungeon(lang, linked.id).name}</span>
                      </div>
                    )}
                  </div>

                  {/* Regional Faction */}
                  <div className="p-3 rounded border border-white/10 bg-[#141824] flex items-center justify-between">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-[#9b9587]">
                        {t(lang, 'factionStanding')}
                      </div>
                      <div className="text-xs font-bold text-[#e8e3d5]">{factionLoc.name}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#2a2216] border border-[#c89b3c]/40 text-xs font-bold text-[#f0d078]">
                      {localizeStanding(lang, standing.standing)}
                    </span>
                  </div>

                  <button
                    data-testid="map-travel-btn"
                    onClick={() => {
                      setZone(selectedZone.id);
                      setActiveModal(null);
                    }}
                    className={`w-full py-2.5 rounded-md font-display font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 border transition-all ${
                      isHere
                        ? 'bg-[#1c2333] border-[#c89b3c]/50 text-[#f0d078]'
                        : 'bg-gradient-to-b from-[#d8ad4b] to-[#8c661c] border-[#f4d47c] text-[#120e07] hover:brightness-110'
                    }`}
                  >
                    <Swords className="w-4 h-4" />
                    {isHere ? t(lang, 'currentLocation') : t(lang, 'travelHere')}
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
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[10px] font-bold tracking-wider uppercase ${
                          selectedDungeon.isRaid ? 'text-[#fb923c]' : 'text-[#38bdf8]'
                        }`}
                      >
                        {selectedDungeon.isRaid ? t(lang, 'raidTag') : t(lang, 'dungeonTag')}
                      </span>
                      <span className="text-xs font-mono text-[#f0d078]">
                        {t(lang, 'recommendedLv', { lv: selectedDungeon.recommendedLevel })}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#f4efe1] mt-1">
                      {loc.name}
                    </h3>
                    <p className="text-xs text-[#b8b1a3] mt-1.5 leading-relaxed">{loc.subtitle}</p>
                  </div>

                  {/* Boss Encounters Roster */}
                  <div className="p-3 rounded border border-white/10 bg-[#141824] space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] text-[#9b9587] uppercase tracking-wider">
                      <span>{factionLoc.name}</span>
                      <span className="text-[#4ade80] font-semibold">
                        {t(lang, 'clearedTimes', { n: clears })}
                      </span>
                    </div>
                    {selectedDungeon.encounters.map((enc, idx) => (
                      <div
                        key={enc.id}
                        className="flex items-center justify-between text-xs py-1 border-t border-white/5"
                      >
                        <span className="text-[#e8e3d5] flex items-center gap-1.5">
                          {enc.isBoss ? (
                            <Skull className="w-3.5 h-3.5 text-[#f97316]" />
                          ) : (
                            <Shield className="w-3.5 h-3.5 text-[#9b9587]" />
                          )}
                          {idx + 1}. {localizeEncounterName(lang, enc.name)}
                        </span>
                        <span className="text-[10px] font-mono text-[#9b9587]">
                          Lv {enc.enemies[0]?.level ?? selectedDungeon.recommendedLevel}
                        </span>
                      </div>
                    ))}
                  </div>

                  {!unlocked && unlockZone && (
                    <div className="p-2.5 rounded border border-[#f59e0b]/40 bg-[#2a1f10] text-xs text-[#fcd34d] flex items-center gap-2">
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>
                        {t(lang, 'unlockHint', {
                          n: unlockZone.killsRequiredForDungeon,
                          zone: localizeZone(lang, unlockZone.id).name,
                        })}
                      </span>
                    </div>
                  )}

                  <button
                    data-testid="map-enter-dungeon-btn"
                    disabled={!unlocked}
                    onClick={() => {
                      enterDungeon(selectedDungeon.id);
                      setActiveModal(null);
                    }}
                    className={`w-full py-2.5 rounded-md font-display font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 border transition-all ${
                      unlocked
                        ? selectedDungeon.isRaid
                          ? 'bg-gradient-to-b from-[#ea580c] to-[#991b1b] border-[#fb923c] text-white hover:brightness-110'
                          : 'bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] border-[#93c5fd] text-white hover:brightness-110'
                        : 'bg-[#1a1d27] border-white/10 text-[#68645c] cursor-not-allowed'
                    }`}
                  >
                    {selectedDungeon.isRaid ? <Flame className="w-4 h-4" /> : <Skull className="w-4 h-4" />}
                    {t(lang, 'enterInstance')}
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
