import React, { useEffect, useState } from 'react';
import { Languages, Shield, Sparkles } from 'lucide-react';
import { getClassIconUrl, useGameIconsVersion } from '../art/WarcraftIconGenerator';
import { localizeClass, localizeRole, t } from '../i18n/locale';
import { CLASSES } from '../sim/data/classes';
import type { ClassId } from '../sim/types';
import { useGameStore } from '../store/useGameStore';

const ALL_CLASSES: ClassId[] = [
  'DAWNBRINGER',
  'VANGUARD',
  'CLERIC',
  'ARCANIST',
  'SHADOWBLADE',
  'WILDSTALKER',
];

export const TitleScreen: React.FC = () => {
  useGameIconsVersion();
  const screen = useGameStore((s) => s.screen);
  const startGame = useGameStore((s) => s.startGame);
  const createMainCharacter = useGameStore((s) => s.createMainCharacter);
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const toggleLang = useGameStore((s) => s.toggleLang);

  const [selectedClass, setSelectedClass] = useState<ClassId>('DAWNBRINGER');
  const [championName, setChampionName] = useState<string>('Aldric Dawncrest');
  const [showNewCreation, setShowNewCreation] = useState(false);

  const hasProgress = Boolean(
    snapshot &&
      snapshot.mainCharacterCreated &&
      (snapshot.totalKills > 0 || (snapshot.party[0]?.level ?? 1) > 1),
  );
  const partyLevel = snapshot?.party[0]?.level ?? 1;
  const isResumeMode = hasProgress && !showNewCreation;

  const handleEnterRealm = () => {
    if (isResumeMode) {
      startGame();
      return;
    }
    const cleanName = championName.trim() || (lang === 'zh' ? '奥德里克·黎明' : 'Aldric Dawncrest');
    createMainCharacter(cleanName, selectedClass);
  };

  useEffect(() => {
    if (screen !== 'title') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (e.key === 'Enter') {
        e.preventDefault();
        handleEnterRealm();
      } else if (e.key === ' ' && !inInput) {
        e.preventDefault();
        handleEnterRealm();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (screen !== 'title') return null;

  const activeCls = CLASSES[selectedClass];
  const activeLoc = localizeClass(lang, selectedClass);

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-none"
      style={{
        background:
          'linear-gradient(90deg, rgba(9, 11, 17, 0.94) 0%, rgba(9, 11, 17, 0.84) 40%, rgba(9, 11, 17, 0.22) 68%, rgba(9, 11, 17, 0.05) 100%)',
      }}
    >
      {/* Top-Right Language Switcher */}
      <div className="flex justify-end px-6 pt-5">
        <button
          type="button"
          data-testid="title-lang-toggle"
          onClick={(e) => {
            e.currentTarget.blur();
            toggleLang();
          }}
          className="pointer-events-auto mmo-panel-subtle rounded px-3.5 py-1.5 flex items-center gap-2 text-xs font-semibold text-[#f0d078] hover:border-[#f0d078] transition-colors cursor-pointer"
        >
          <Languages className="w-4 h-4 text-[#c89b3c]" />
          <span>{lang === 'en' ? 'EN / 中文' : '中文 / EN'}</span>
        </button>
      </div>

      {/* Left-Half Asymmetric Character Creation + Title Lockup */}
      <div className="flex-1 flex items-center px-6 md:px-12 overflow-y-auto">
        <div className="w-full max-w-[540px] pointer-events-auto py-2">
          {/* Bespoke inline SVG crest + Chronicles of Dawnshire wordmark */}
          <div className="mb-3">
            <svg
              viewBox="0 0 430 104"
              className="w-[340px] sm:w-[410px] h-auto overflow-visible"
              aria-label={lang === 'zh' ? '黎明郡编年史' : 'Chronicles of Dawnshire'}
              role="img"
            >
              <defs>
                <linearGradient id="goldCrest" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fff0b3" />
                  <stop offset="50%" stopColor="#d4a644" />
                  <stop offset="100%" stopColor="#7a5417" />
                </linearGradient>
              </defs>
              {/* Royal Lion & Sunburst Shield Emblem */}
              <g transform="translate(4, 6)">
                <path
                  d="M36 4 L66 16 L62 56 C60 72 48 84 36 92 C24 84 12 72 10 56 L6 16 Z"
                  fill="#121829"
                  stroke="url(#goldCrest)"
                  strokeWidth="2.6"
                />
                <path
                  d="M36 14 L56 22 L53 53 C51 65 43 74 36 80 C29 74 21 65 19 53 L16 22 Z"
                  fill="none"
                  stroke="#c89b3c"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                />
                <path d="M36 18 L43 52 L36 74 L29 52 Z" fill="url(#goldCrest)" />
                <path d="M21 45 L51 45 L47 50 L25 50 Z" fill="#f7e29c" />
                <polygon points="36,24 41,34 36,41 31,34" fill="#38bdf8" />
              </g>

              <text
                x="88"
                y="40"
                fill="#ece6d8"
                style={{
                  fontFamily: '"Cinzel", "Noto Serif SC", Georgia, serif',
                  fontSize: lang === 'zh' ? '18px' : '16px',
                  fontWeight: 600,
                  letterSpacing: lang === 'zh' ? '0.28em' : '0.24em',
                }}
              >
                {t(lang, 'titleChroniclesLine1')}
              </text>
              <text
                x="86"
                y="76"
                fill="url(#goldCrest)"
                style={{
                  fontFamily: '"Cinzel", "Noto Serif SC", Georgia, serif',
                  fontSize: lang === 'zh' ? '36px' : '38px',
                  fontWeight: 800,
                  letterSpacing: lang === 'zh' ? '0.14em' : '0.07em',
                }}
              >
                {t(lang, 'titleChroniclesLine2')}
              </text>
              <line x1="88" y1="88" x2="395" y2="88" stroke="#c89b3c" strokeOpacity="0.55" strokeWidth="1.2" />
              <polygon points="240,84 246,88 240,92 234,88" fill="#f7e29c" />
            </svg>
          </div>

          <p className="text-xs sm:text-sm leading-relaxed text-[#cfc7b4] mb-4 max-w-lg">
            {t(lang, 'titleChroniclesTagline')}
          </p>

          {/* Character Creation Panel (or Quick Resume Card) */}
          {!isResumeMode ? (
            <div className="mmo-panel rounded-md p-3.5 space-y-3 mb-4">
              {/* Champion Name Input */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <label
                  htmlFor="mc-name-input"
                  className="text-[11px] font-bold uppercase tracking-wider text-[#f0d078] shrink-0"
                >
                  {t(lang, 'charNameLabel')}
                </label>
                <input
                  id="mc-name-input"
                  data-testid="mc-name-input"
                  type="text"
                  maxLength={24}
                  value={championName}
                  onChange={(e) => setChampionName(e.target.value)}
                  placeholder={t(lang, 'charNamePlaceholder')}
                  className="flex-1 px-3 py-1.5 rounded bg-[#0c0f17] border border-[#c89b3c]/50 text-sm font-semibold text-[#f7f2e4] focus:outline-none focus:border-[#f0d078]"
                />
              </div>

              {/* 6-Class Selection Grid */}
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#a59d8b] mb-1.5">
                  {t(lang, 'chooseClassLabel')}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {ALL_CLASSES.map((classId) => {
                    const cls = CLASSES[classId];
                    const loc = localizeClass(lang, classId);
                    const active = selectedClass === classId;
                    const iconUrl = getClassIconUrl(classId);
                    return (
                      <button
                        key={classId}
                        type="button"
                        data-testid={`class-card-${classId}`}
                        onClick={() => setSelectedClass(classId)}
                        className={`flex items-center gap-2 p-2 rounded border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#211c12] border-[#f0d078] shadow-[0_0_12px_rgba(240,208,120,0.28)]'
                            : 'bg-[#10141f] border-white/10 hover:border-[#c89b3c]/60'
                        }`}
                      >
                        <img
                          src={iconUrl}
                          alt={loc.className}
                          className="w-9 h-9 rounded-xs shrink-0 border border-[#c89b3c]/50"
                        />
                        <div className="min-w-0">
                          <div
                            className="text-xs font-bold leading-tight truncate"
                            style={{ color: cls.color }}
                          >
                            {loc.className}
                          </div>
                          <div className="text-[10px] text-[#a59d8b] truncate">
                            {localizeRole(lang, cls.role)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Class Raid Buff & Specialty Preview */}
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded bg-[#0e121b] border border-[#c89b3c]/30 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 text-[#f0d078] shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase tracking-wider text-[#a59d8b] mr-1.5">
                      {t(lang, 'raidBuffLabel')}:
                    </span>
                    <strong className="text-[#f0d078]">
                      {lang === 'zh' ? activeCls.raidBuff.nameZh : activeCls.raidBuff.nameEn}
                    </strong>
                    <div className="text-[11px] text-[#cfc7b4] truncate">
                      {lang === 'zh' ? activeCls.raidBuff.effectZh : activeCls.raidBuff.effectEn}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-mono-nums text-[#a59d8b] shrink-0 hidden sm:inline">
                  {activeLoc.title}
                </span>
              </div>
            </div>
          ) : (
            <div className="mmo-panel rounded-md p-3.5 mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={getClassIconUrl(snapshot?.party[0]?.classId ?? 'DAWNBRINGER')}
                  alt="Champion"
                  className="w-11 h-11 rounded border border-[#c89b3c]"
                />
                <div className="min-w-0">
                  <div className="text-sm font-display font-bold text-[#f0d078] truncate">
                    {snapshot?.party[0]?.name}
                  </div>
                  <div className="text-xs text-[#cfc7b4]">
                    {localizeClass(lang, snapshot?.party[0]?.classId ?? 'DAWNBRINGER').className} · Lv{' '}
                    {partyLevel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNewCreation(true)}
                className="px-2.5 py-1.5 rounded bg-[#181d2b] hover:bg-[#23293d] border border-[#c89b3c]/40 text-xs font-semibold text-[#cfc7b4] hover:text-[#f0d078] cursor-pointer whitespace-nowrap"
              >
                {lang === 'zh' ? '新建主角' : 'New Hero'}
              </button>
            </div>
          )}

          {/* Primary Enter Realm CTA */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                handleEnterRealm();
              }}
              className="flex items-center gap-2 px-7 py-3 bg-[#c89b3c] hover:bg-[#dfb453] active:bg-[#b58a30] text-[#0c0e14] font-display font-bold text-sm tracking-wider uppercase rounded transition-colors cursor-pointer whitespace-nowrap shadow-[0_6px_22px_rgba(200,155,60,0.35)]"
            >
              <Shield className="w-4 h-4" />
              {isResumeMode
                ? t(lang, 'continueAdventureBtn', { lv: partyLevel })
                : t(lang, 'startAdventureBtn')}
            </button>
          </div>
        </div>
      </div>

      {/* Single flat control hint line along bottom safe margin */}
      <div className="px-6 md:px-12 pb-4 text-xs text-[#a9a18f] tracking-wide">
        {t(lang, 'titleControls')}
      </div>
    </div>
  );
};
