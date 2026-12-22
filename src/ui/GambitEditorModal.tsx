import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import {
  formatLocalizedCondition,
  localizeBuffName,
  localizeConditionType,
  localizeGambitTarget,
  localizeHeroName,
  localizeSkillName,
  PRESET_ZH,
  t,
} from '../i18n/locale';
import { CLASSES, GAMBIT_PRESETS } from '../sim/data/classes';
import { SKILLS } from '../sim/data/skills';
import type { GambitCondition, GambitRule, GambitTargetSelector } from '../sim/types';
import { useGameStore } from '../store/useGameStore';
import { HeroMedallionBar } from './HeroMedallionBar';

const TARGET_KEYS: GambitTargetSelector[] = [
  'CURRENT_TARGET',
  'HIGHEST_THREAT_LOOSE_ENEMY',
  'SECONDARY_THREAT_ENEMY',
  'CC_CANDIDATE_ENEMY',
  'CASTING_ENEMY',
  'TRIAGE_ALLY',
  'LOWEST_HP_ALLY',
  'TANK_ALLY',
  'SELF',
];

const CONDITION_KEYS: Array<GambitCondition['type']> = [
  'ALWAYS',
  'TARGET_IS_CASTING',
  'HP_BELOW_PCT',
  'PARTY_INJURED_AT_LEAST',
  'THREAT_PCT_ABOVE',
  'SELF_HAS_AGGRO',
  'NO_CC_ACTIVE',
  'RESOURCE_ABOVE',
  'ENEMY_COUNT_AT_LEAST',
  'MISSING_BUFF',
];

const BUFF_OPTIONS = [
  { id: 'renew', label: 'Renew' },
  { id: 'aegis_blessing', label: 'Aegis Blessing' },
  { id: 'arcane_focus', label: 'Arcane Focus' },
  { id: 'bastion_guard', label: 'Bastion Guard' },
  { id: 'evasion', label: 'Evasion' },
];

export const GambitEditorModal: React.FC = () => {
  const lang = useGameStore((s) => s.lang);
  const snapshot = useGameStore((s) => s.snapshot);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const selectedHeroId = useGameStore((s) => s.selectedHeroId);
  const selectHero = useGameStore((s) => s.selectHero);
  const updateGambits = useGameStore((s) => s.updateGambits);
  const applyGambitPreset = useGameStore((s) => s.applyGambitPreset);

  const [targetSelector, setTargetSelector] = useState<GambitTargetSelector>('CASTING_ENEMY');
  const [condType, setCondType] = useState<GambitCondition['type']>('TARGET_IS_CASTING');
  const [threshold, setThreshold] = useState<number>(50);
  const [injuredHpPct, setInjuredHpPct] = useState<number>(75);
  const [buffId, setBuffId] = useState<string>('renew');
  const [skillId, setSkillId] = useState<string>('');

  if (activeModal !== 'GAMBITS' || !snapshot) return null;

  const hero = snapshot.party.find((p) => p.id === selectedHeroId) ?? snapshot.party[0];
  const classDef = hero.classId ? CLASSES[hero.classId] : CLASSES.VANGUARD;
  const heroDisplayName = localizeHeroName(lang, hero.classId, hero.name);
  const availableSkillIds = classDef.skillIds;
  const activeSkillId = availableSkillIds.includes(skillId) ? skillId : availableSkillIds[0];

  const moveRule = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= hero.gambits.length) return;
    const copy = [...hero.gambits];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    updateGambits(hero.id, copy);
  };

  const toggleRule = (index: number) => {
    const copy = hero.gambits.map((g, i) => (i === index ? { ...g, enabled: !g.enabled } : g));
    updateGambits(hero.id, copy);
  };

  const deleteRule = (index: number) => {
    const copy = hero.gambits.filter((_, i) => i !== index);
    updateGambits(hero.id, copy);
  };

  const addRule = () => {
    let condition: GambitCondition;
    if (condType === 'HP_BELOW_PCT') {
      condition = { type: 'HP_BELOW_PCT', threshold: Math.max(5, Math.min(99, threshold)) };
    } else if (condType === 'THREAT_PCT_ABOVE') {
      condition = { type: 'THREAT_PCT_ABOVE', threshold: Math.max(20, Math.min(130, threshold)) };
    } else if (condType === 'RESOURCE_ABOVE') {
      condition = { type: 'RESOURCE_ABOVE', threshold: Math.max(0, Math.min(250, threshold)) };
    } else if (condType === 'ENEMY_COUNT_AT_LEAST') {
      condition = { type: 'ENEMY_COUNT_AT_LEAST', count: Math.max(1, Math.min(6, threshold)) };
    } else if (condType === 'PARTY_INJURED_AT_LEAST') {
      condition = {
        type: 'PARTY_INJURED_AT_LEAST',
        count: Math.max(2, Math.min(5, threshold > 5 ? 2 : threshold)),
        hpPct: Math.max(25, Math.min(95, injuredHpPct)),
      };
    } else if (condType === 'SELF_HAS_AGGRO') {
      condition = { type: 'SELF_HAS_AGGRO' };
    } else if (condType === 'NO_CC_ACTIVE') {
      condition = { type: 'NO_CC_ACTIVE' };
    } else if (condType === 'MISSING_BUFF') {
      condition = { type: 'MISSING_BUFF', buffId };
    } else if (condType === 'TARGET_IS_CASTING') {
      condition = { type: 'TARGET_IS_CASTING' };
    } else {
      condition = { type: 'ALWAYS' };
    }

    const newRule: GambitRule = {
      id: `custom-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      enabled: true,
      targetSelector,
      condition,
      skillId: activeSkillId,
    };
    updateGambits(hero.id, [newRule, ...hero.gambits]);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(lang, 'gambitTitle')}
        className="w-full max-w-4xl max-h-[86vh] mmo-panel rounded-md flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#c89b3c]/35">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f0d078] tracking-wide">
              {t(lang, 'gambitTitle')}
            </h2>
            <p className="text-xs text-[#a59d8b]">{t(lang, 'gambitSub')}</p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            aria-label="Close Gambit Editor"
            className="p-1.5 text-[#a59d8b] hover:text-[#ece6d8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hero Medallion Bar + Quick Presets */}
        <HeroMedallionBar
          party={snapshot.party}
          selectedHeroId={hero.id}
          onSelect={selectHero}
          lang={lang}
          rightSlot={
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-[#9f9888] mr-1">{t(lang, 'partyPresets')}</span>
              {GAMBIT_PRESETS.map((preset) => {
                const presetName = lang === 'zh' ? (PRESET_ZH[preset.id]?.name ?? preset.name) : preset.name;
                const presetDesc =
                  lang === 'zh' ? (PRESET_ZH[preset.id]?.desc ?? preset.description) : preset.description;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    title={presetDesc}
                    onClick={() => applyGambitPreset(preset.id)}
                    className="px-2.5 py-1 text-[11px] font-medium bg-[#1a1e2b] hover:bg-[#272d40] text-[#e6decb] border border-[#c89b3c]/30 rounded-xs cursor-pointer whitespace-nowrap"
                  >
                    {presetName}
                  </button>
                );
              })}
            </div>
          }
        />

        {/* Body */}
        <div className="flex-1 overflow-y-auto mmo-scroll p-5 space-y-5">
          {/* Add New Rule Builder */}
          <div className="p-3.5 rounded bg-[#141824] border border-[#c89b3c]/25">
            <div className="text-xs font-semibold text-[#f0d078] mb-2.5">
              {t(lang, 'addRuleFor', { name: heroDisplayName })}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-end">
              <label className="flex flex-col gap-1 text-[11px] text-[#b4ab97]">
                {t(lang, 'targetLabel')}
                <select
                  value={targetSelector}
                  onChange={(e) => setTargetSelector(e.target.value as GambitTargetSelector)}
                  className="bg-[#0d1018] border border-[#c89b3c]/35 rounded-xs px-2 py-1.5 text-xs text-[#ece6d8]"
                >
                  {TARGET_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {localizeGambitTarget(lang, k)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-[#b4ab97]">
                {t(lang, 'conditionLabel')}
                <select
                  value={condType}
                  onChange={(e) => setCondType(e.target.value as GambitCondition['type'])}
                  className="bg-[#0d1018] border border-[#c89b3c]/35 rounded-xs px-2 py-1.5 text-xs text-[#ece6d8]"
                >
                  {CONDITION_KEYS.map((c) => (
                    <option key={c} value={c}>
                      {localizeConditionType(lang, c)}
                    </option>
                  ))}
                </select>
              </label>

              {(condType === 'HP_BELOW_PCT' ||
                condType === 'THREAT_PCT_ABOVE' ||
                condType === 'RESOURCE_ABOVE' ||
                condType === 'ENEMY_COUNT_AT_LEAST' ||
                condType === 'PARTY_INJURED_AT_LEAST') && (
                <label className="flex flex-col gap-1 text-[11px] text-[#b4ab97]">
                  {condType === 'ENEMY_COUNT_AT_LEAST'
                    ? t(lang, 'enemyCountLabel')
                    : condType === 'PARTY_INJURED_AT_LEAST'
                    ? lang === 'zh'
                      ? '受伤人数 (2-5)'
                      : 'Injured Count (2-5)'
                    : condType === 'THREAT_PCT_ABOVE'
                    ? lang === 'zh'
                      ? '仇恨阈值 (%)'
                      : 'Threat % Threshold'
                    : t(lang, 'thresholdLabel')}
                  <input
                    type="number"
                    min={1}
                    max={250}
                    value={threshold}
                    onChange={(e) => setThreshold(Number(e.target.value))}
                    className="bg-[#0d1018] border border-[#c89b3c]/35 rounded-xs px-2 py-1.5 text-xs text-[#ece6d8] font-mono-nums"
                  />
                </label>
              )}

              {condType === 'PARTY_INJURED_AT_LEAST' && (
                <label className="flex flex-col gap-1 text-[11px] text-[#b4ab97]">
                  {lang === 'zh' ? '残血线 (%)' : 'HP Below (%)'}
                  <input
                    type="number"
                    min={25}
                    max={95}
                    value={injuredHpPct}
                    onChange={(e) => setInjuredHpPct(Number(e.target.value))}
                    className="bg-[#0d1018] border border-[#c89b3c]/35 rounded-xs px-2 py-1.5 text-xs text-[#ece6d8] font-mono-nums"
                  />
                </label>
              )}

              {condType === 'MISSING_BUFF' && (
                <label className="flex flex-col gap-1 text-[11px] text-[#b4ab97]">
                  {t(lang, 'buffLabel')}
                  <select
                    value={buffId}
                    onChange={(e) => setBuffId(e.target.value)}
                    className="bg-[#0d1018] border border-[#c89b3c]/35 rounded-xs px-2 py-1.5 text-xs text-[#ece6d8]"
                  >
                    {BUFF_OPTIONS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {localizeBuffName(lang, b.id, b.label)}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="flex flex-col gap-1 text-[11px] text-[#b4ab97]">
                {t(lang, 'castSkillLabel')}
                <select
                  value={activeSkillId}
                  onChange={(e) => setSkillId(e.target.value)}
                  className="bg-[#0d1018] border border-[#c89b3c]/35 rounded-xs px-2 py-1.5 text-xs text-[#ece6d8]"
                >
                  {availableSkillIds.map((sid) => (
                    <option key={sid} value={sid}>
                      {localizeSkillName(lang, sid, SKILLS[sid]?.name ?? sid)}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={addRule}
                className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#c89b3c] hover:bg-[#dfb453] text-[#0c0e14] font-semibold text-xs rounded-xs cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {t(lang, 'addRuleTop')}
              </button>
            </div>
          </div>

          {/* Active Priority List */}
          <div className="space-y-2">
            {hero.gambits.length === 0 ? (
              <div className="text-center py-8 text-xs text-[#9f9888]">
                {t(lang, 'noGambits', { name: heroDisplayName })}
              </div>
            ) : (
              hero.gambits.map((rule, idx) => {
                const sk = SKILLS[rule.skillId];
                const forgedMatch = rule.skillId.match(/^forged_slot_(\d+)$/);
                const forgedSlotIdx = forgedMatch ? Number(forgedMatch[1]) : -1;
                const forgedDef = forgedSlotIdx >= 0 ? snapshot.forgedSkills[forgedSlotIdx] : null;
                const fallbackName = forgedDef
                  ? forgedDef.name
                  : forgedSlotIdx >= 0
                    ? lang === 'zh'
                      ? `符文锻造技 #${forgedSlotIdx + 1}`
                      : `Forged Spell #${forgedSlotIdx + 1}`
                    : rule.skillId;
                const skillLabel = sk
                  ? localizeSkillName(lang, rule.skillId, sk.name)
                  : fallbackName;
                return (
                  <div
                    key={rule.id}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded border transition-colors ${
                      rule.enabled
                        ? 'bg-[#151925] border-[#c89b3c]/30'
                        : 'bg-[#10121a] border-white/10 opacity-55'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono-nums text-xs text-[#9f9888] w-5 text-right shrink-0">
                        {idx + 1}.
                      </span>
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={() => toggleRule(idx)}
                        aria-label={`Toggle rule ${idx + 1} ${skillLabel}`}
                        className="accent-[#c89b3c] w-4 h-4 cursor-pointer shrink-0"
                      />
                      <div className="text-xs text-[#ece6d8] min-w-0">
                        <span className="text-[#a59d8b]">{t(lang, 'ifWord')} </span>
                        <span className="font-semibold text-[#e6decb]">
                          {localizeGambitTarget(lang, rule.targetSelector)}
                        </span>
                        <span className="text-[#a59d8b]"> · </span>
                        <span className="text-[#93c5fd]">
                          {formatLocalizedCondition(lang, rule.condition)}
                        </span>
                        <span className="text-[#a59d8b]"> {t(lang, 'castWord')} </span>
                        <span className="font-bold text-[#f0d078]">{skillLabel}</span>
                        {sk?.offGcd && (
                          <span className="ml-2 text-[10px] text-[#38bdf8] font-mono-nums">
                            {t(lang, 'offGcd')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveRule(idx, -1)}
                        aria-label={`Move rule ${idx + 1} up`}
                        className="p-1 text-[#b4ab97] hover:text-[#f0d078] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === hero.gambits.length - 1}
                        onClick={() => moveRule(idx, 1)}
                        aria-label={`Move rule ${idx + 1} down`}
                        className="p-1 text-[#b4ab97] hover:text-[#f0d078] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteRule(idx)}
                        aria-label={`Delete rule ${idx + 1}`}
                        className="p-1 text-[#b4ab97] hover:text-[#f87171] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
