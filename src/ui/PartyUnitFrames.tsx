import React, { useEffect, useRef } from 'react';
import { getClassIconUrl, useGameIconsVersion } from '../art/WarcraftIconGenerator';
import {
  localizeClass,
  localizeHeroName,
  localizeSkillName,
  t,
  type Locale,
} from '../i18n/locale';
import { CLASSES } from '../sim/data/classes';
import type { UnitState } from '../sim/types';
import { useGameStore } from '../store/useGameStore';

interface HeroCardProps {
  hero: UnitState;
  lang: Locale;
  selected: boolean;
  isMainTank: boolean;
  hasAggro: boolean;
  overThreat: boolean;
  onSelect: () => void;
}

const HeroFrameCard: React.FC<HeroCardProps> = React.memo(({
  hero,
  lang,
  selected,
  isMainTank,
  hasAggro,
  overThreat,
  onSelect,
}) => {
  const ghostBarRef = useRef<HTMLDivElement>(null);
  const lastHpPctRef = useRef(100);

  const hpPct = Math.max(0, Math.min(100, (hero.hp / Math.max(1, hero.maxHp)) * 100));
  const resPct = Math.max(0, Math.min(100, (hero.resource / Math.max(1, hero.maxResource)) * 100));
  const classId = hero.classId ?? 'VANGUARD';
  const classDef = CLASSES[classId];
  const clsLoc = localizeClass(lang, classId);
  const heroDisplayName = localizeHeroName(lang, classId, hero.name);
  const portraitUrl = getClassIconUrl(classId);

  useEffect(() => {
    if (ghostBarRef.current) {
      if (hpPct < lastHpPctRef.current) {
        ghostBarRef.current.style.transition = 'width 420ms ease-out';
      } else {
        ghostBarRef.current.style.transition = 'width 120ms ease-out';
      }
      ghostBarRef.current.style.width = `${hpPct.toFixed(1)}%`;
    }
    lastHpPctRef.current = hpPct;
  }, [hpPct]);

  const resourceColor =
    hero.resourceType === 'RAGE'
      ? '#dc2626'
      : hero.resourceType === 'ENERGY'
      ? '#eab308'
      : hero.resourceType === 'FOCUS'
      ? '#f97316'
      : '#2563eb';

  const borderStyle = overThreat
    ? 'border-[#ff8c00] shadow-[0_0_12px_rgba(255,140,0,0.45)]'
    : hasAggro
    ? 'border-[#e63946] shadow-[0_0_9px_rgba(230,57,70,0.35)]'
    : selected
    ? 'border-[#f0d078] shadow-[0_0_10px_rgba(240,208,120,0.28)]'
    : 'border-[#c89b3c]/40 hover:border-[#c89b3c]/80';

  const isDead = hero.hp <= 0;

  return (
    <button
      type="button"
      data-testid={`party-frame-${hero.id}`}
      onClick={(e) => {
        e.currentTarget.blur();
        onSelect();
      }}
      aria-label={lang === 'zh' ? `查看 ${heroDisplayName} (${clsLoc.className})` : `Inspect ${heroDisplayName} (${clsLoc.className})`}
      className={`mmo-panel-subtle text-left w-[212px] shrink-0 rounded border px-2 py-1.5 transition-colors cursor-pointer flex items-center gap-2 ${borderStyle} ${
        isDead ? 'opacity-60 grayscale' : ''
      }`}
    >
      {/* Painterly Class Portrait */}
      <div className="relative shrink-0">
        <img
          src={portraitUrl}
          alt={clsLoc.className}
          className="w-8 h-8 rounded-xs border border-[#c89b3c]/70 block"
        />
        {hero.isMainCharacter && (
          <span className="absolute -top-1 -left-1 px-1 rounded-xs bg-[#c89b3c] text-[#0b0d13] text-[8px] font-black leading-tight">
            ★
          </span>
        )}
        <span className="absolute -bottom-1 -right-1 px-1 rounded-xs bg-[#0b0d13] border border-[#c89b3c]/60 text-[8px] font-mono-nums text-[#f0d078] leading-tight">
          {hero.level}
        </span>
      </div>

      {/* Right Bars Stack */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1 mb-0.5">
          <span
            className="text-[11px] font-bold truncate leading-tight flex items-center gap-1"
            style={{ color: classDef?.color ?? '#ece6d8' }}
          >
            {isMainTank && (
              <span
                title={lang === 'zh' ? '主坦 · 橙色大饼标记' : 'Main Tank · Orange Circle'}
                className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-gradient-to-br from-[#fef08a] via-[#f97316] to-[#c2410c] border border-[#431407] shrink-0 shadow-[0_0_6px_rgba(249,115,22,0.85)]"
              >
                <span className="w-1.5 h-1.5 rounded-full border border-[#fef9c3]" />
              </span>
            )}
            <span className="truncate">{heroDisplayName}</span>
          </span>
          <div className="flex items-center gap-1 shrink-0 text-[9px] font-mono-nums">
            {overThreat ? (
              <span className="text-[#ff9f1c] font-bold">{lang === 'zh' ? '失控!' : 'OT!'}</span>
            ) : hasAggro ? (
              <span className="text-[#f87171] font-semibold">{lang === 'zh' ? '仇恨' : 'AGG'}</span>
            ) : null}
            {hero.talentPointsAvailable > 0 && (
              <span className="text-[#f0d078] font-bold">+{hero.talentPointsAvailable}</span>
            )}
          </div>
        </div>

        {/* HP Bar */}
        <div className="relative h-[12px] rounded-xs bg-[#171a24] border border-black/80 overflow-hidden mb-0.5">
          <div
            ref={ghostBarRef}
            className="absolute inset-y-0 left-0 bg-[#f59e0b]/70"
            style={{ width: `${hpPct.toFixed(1)}%` }}
          />
          <div
            className="absolute inset-y-0 left-0 bg-[#2e9f46] mmo-bar-gloss"
            style={{ width: `${hpPct.toFixed(1)}%` }}
          />
          <div className="relative z-10 flex items-center justify-between px-1 h-full text-[9px] font-mono-nums font-semibold text-white mmo-text-stroke">
            <span>
              {isDead ? t(lang, 'fallen') : `${Math.round(hero.hp)}/${Math.round(hero.maxHp)}`}
            </span>
            <span>{Math.round(hpPct)}%</span>
          </div>
        </div>

        {/* Resource Bar or Active Cast Bar */}
        {hero.castState ? (
          <div className="relative h-[9px] rounded-xs bg-[#131722] border border-[#c89b3c]/50 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-[#d97706] mmo-bar-gloss"
              style={{
                width: `${Math.min(
                  100,
                  ((hero.castState.totalTicks - hero.castState.remainingTicks) /
                    Math.max(1, hero.castState.totalTicks)) *
                    100,
                ).toFixed(1)}%`,
              }}
            />
            <span className="relative z-10 block px-1 text-[8px] font-medium text-white truncate mmo-text-stroke leading-[9px]">
              {localizeSkillName(lang, hero.castState.skillId, hero.castState.skillName)}
            </span>
          </div>
        ) : (
          <div className="relative h-[6px] rounded-xs bg-[#171a24] border border-black/80 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 mmo-bar-gloss"
              style={{ width: `${resPct.toFixed(1)}%`, backgroundColor: resourceColor }}
            />
          </div>
        )}
      </div>
    </button>
  );
});

export const PartyUnitFrames: React.FC = React.memo(() => {
  useGameIconsVersion();
  const snapshot = useGameStore((s) => s.snapshot);
  const selectedHeroId = useGameStore((s) => s.selectedHeroId);
  const selectHero = useGameStore((s) => s.selectHero);
  const lang = useGameStore((s) => s.lang);

  if (!snapshot) return null;

  const targetedSet = new Set<string>();
  for (const e of snapshot.enemies) {
    if (e.hp > 0 && e.currentTargetId) targetedSet.add(e.currentTargetId);
  }

  const mainTankId =
    snapshot.party.find((p) => p.hp > 0 && p.role === 'TANK' && p.isMainCharacter)?.id ??
    snapshot.party.find((p) => p.hp > 0 && p.role === 'TANK')?.id ??
    null;

  return (
    <div
      data-testid="party-unit-frames"
      className="flex flex-col items-start gap-1 pointer-events-auto"
    >
      {snapshot.party.map((hero) => {
        const hasAggro = targetedSet.has(hero.id);
        const overThreat = hasAggro && hero.role !== 'TANK';
        return (
          <HeroFrameCard
            key={hero.id}
            hero={hero}
            lang={lang}
            selected={hero.id === selectedHeroId}
            isMainTank={hero.id === mainTankId}
            hasAggro={hasAggro}
            overThreat={overThreat}
            onSelect={() => selectHero(hero.id)}
          />
        );
      })}
    </div>
  );
});
