import React from 'react';
import { Shield, Sparkles, Sword, Cross } from 'lucide-react';
import { getClassIconUrl, useGameIconsVersion } from '../art/WarcraftIconGenerator';
import { localizeClass, localizeHeroName, type Locale } from '../i18n/locale';
import type { UnitState } from '../sim/types';

export interface HeroMedallionBarProps {
  party: UnitState[];
  selectedHeroId: string;
  onSelect: (heroId: string) => void;
  lang: Locale;
  showTalentBadge?: boolean;
  rightSlot?: React.ReactNode;
}

const ROLE_ICON_COLOR: Record<string, { border: string; bg: string }> = {
  TANK: { border: '#38bdf8', bg: '#0c2338' },
  HEALER: { border: '#4ade80', bg: '#0b2919' },
  DPS: { border: '#f97316', bg: '#2f140a' },
};

export const HeroMedallionBar: React.FC<HeroMedallionBarProps> = ({
  party,
  selectedHeroId,
  onSelect,
  lang,
  showTalentBadge = true,
  rightSlot,
}) => {
  useGameIconsVersion();
  return (
    <div
      data-testid="hero-medallion-bar"
      className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-[#c89b3c]/25 bg-gradient-to-r from-[#111520] via-[#151a28] to-[#111520]"
    >
      <div className="flex items-center gap-2.5 flex-wrap">
        {party.map((hero) => {
          const isSelected = hero.id === selectedHeroId;
          const classId = hero.classId ?? 'VANGUARD';
          const cls = localizeClass(lang, classId);
          const heroName = localizeHeroName(lang, hero.classId, hero.name);
          const roleMeta = ROLE_ICON_COLOR[hero.role] ?? ROLE_ICON_COLOR.DPS;
          const unspent = hero.talentPointsAvailable ?? 0;

          return (
            <button
              key={hero.id}
              type="button"
              data-testid={`hero-medallion-${hero.id}`}
              onClick={() => onSelect(hero.id)}
              title={`${heroName} · ${cls.className} Lv.${hero.level}`}
              className={`group relative flex items-center gap-2 pr-3 pl-1 py-1 rounded-full transition-all cursor-pointer border ${
                isSelected
                  ? 'bg-gradient-to-r from-[#3a2a0f] to-[#231b0e] border-[#f0c75e] shadow-[0_0_16px_rgba(240,199,94,0.38)] scale-[1.02]'
                  : 'bg-[#161b29] border-[#c89b3c]/25 hover:border-[#c89b3c]/60 hover:bg-[#1d2334]'
              }`}
            >
              {/* Circular Portrait Medallion */}
              <div className="relative shrink-0">
                <div
                  className={`w-10 h-10 rounded-full overflow-hidden border-2 transition-all ${
                    isSelected ? 'border-[#ffd86b]' : 'border-[#806534] group-hover:border-[#c89b3c]'
                  }`}
                >
                  <img
                    src={getClassIconUrl(classId)}
                    alt={heroName}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Level Corner Badge */}
                <span className="absolute -bottom-1 -left-1 min-w-[20px] h-4 px-1 rounded-full bg-[#0c0f17] border border-[#c89b3c] text-[9px] font-mono-nums font-bold text-[#ffd86b] flex items-center justify-center leading-none">
                  {hero.level}
                </span>

                {/* Role Micro Emblem */}
                <span
                  className="absolute -bottom-1 -right-0.5 w-4 h-4 rounded-full border flex items-center justify-center"
                  style={{ borderColor: roleMeta.border, backgroundColor: roleMeta.bg }}
                >
                  {hero.role === 'TANK' ? (
                    <Shield className="w-2.5 h-2.5 text-[#38bdf8]" />
                  ) : hero.role === 'HEALER' ? (
                    <Cross className="w-2.5 h-2.5 text-[#4ade80]" />
                  ) : (
                    <Sword className="w-2.5 h-2.5 text-[#fb923c]" />
                  )}
                </span>

                {/* Unspent Talent Golden Dot */}
                {showTalentBadge && unspent > 0 && (
                  <span
                    data-testid={`talent-dot-${hero.id}`}
                    className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#f59e0b] border border-[#fef08a] text-[9px] font-mono-nums font-black text-[#120d04] flex items-center justify-center shadow-[0_0_8px_rgba(245,158,11,0.9)]"
                  >
                    +{unspent}
                  </span>
                )}
              </div>

              {/* Compact Label */}
              <div className="text-left leading-tight">
                <div
                  className={`text-xs font-bold flex items-center gap-1 ${
                    isSelected ? 'text-[#ffe492]' : 'text-[#e5decb]'
                  }`}
                >
                  <span className="truncate max-w-[74px]">{heroName}</span>
                  {hero.isMainCharacter && (
                    <Sparkles className="w-3 h-3 text-[#f5c542] shrink-0" />
                  )}
                </div>
                <div className="text-[10px] text-[#9f9785] truncate max-w-[82px]">
                  {cls.className}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {rightSlot && <div className="flex items-center gap-2 shrink-0">{rightSlot}</div>}
    </div>
  );
};
