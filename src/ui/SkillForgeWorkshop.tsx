import React, { useMemo, useState } from 'react';
import { Flame, Sparkles, Swords, X } from 'lucide-react';
import {
  getRuneIconUrl,
  getSkillIconUrl,
  useGameIconsVersion,
} from '../art/WarcraftIconGenerator';
import { localizeResource, t } from '../i18n/locale';
import {
  compileForgedSkill,
  SKILL_DELIVERIES,
  SKILL_RUNES,
  simulateDummyDps30s,
} from '../sim/skillForgeEngine';
import type { DamageSchool, ForgedSkillBlueprint, SkillDelivery } from '../sim/types';
import { useGameStore } from '../store/useGameStore';

const SCHOOLS: Array<{ id: DamageSchool; labelEn: string; labelZh: string; color: string }> = [
  { id: 'PHYSICAL', labelEn: 'Physical', labelZh: '物理', color: '#f5b878' },
  { id: 'FIRE', labelEn: 'Fire', labelZh: '火焰', color: '#fb923c' },
  { id: 'FROST', labelEn: 'Frost', labelZh: '冰霜', color: '#38bdf8' },
  { id: 'ARCANE', labelEn: 'Arcane', labelZh: '奥术', color: '#c084fc' },
  { id: 'HOLY', labelEn: 'Holy', labelZh: '神圣', color: '#fde047' },
  { id: 'SHADOW', labelEn: 'Shadow', labelZh: '暗影', color: '#a855f7' },
  { id: 'NATURE', labelEn: 'Nature', labelZh: '自然', color: '#4ade80' },
];

export const SkillForgeWorkshop: React.FC = () => {
  useGameIconsVersion();
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const saveForgedSkill = useGameStore((s) => s.saveForgedSkill);

  const [slotIdx, setSlotIdx] = useState<0 | 1 | 2>(0);
  const [drafts, setDrafts] = useState<Record<number, ForgedSkillBlueprint>>({});

  const mc = snapshot?.party.find((p) => p.isMainCharacter) ?? snapshot?.party[0];
  const baseBlueprint: ForgedSkillBlueprint = useMemo(() => {
    const existing = snapshot?.forgedSkills?.find((f) => f.slotIndex === slotIdx);
    return (
      drafts[slotIdx] ??
      existing ?? {
        slotIndex: slotIdx,
        name: lang === 'zh' ? '圣光震击' : 'Dawnfire Strike',
        delivery: 'MELEE_STRIKE',
        school: 'HOLY',
        runeIds: ['rune_overpower'],
        enabled: true,
      }
    );
  }, [drafts, snapshot?.forgedSkills, slotIdx, lang]);

  const compiled = useMemo(() => {
    if (!mc) return null;
    return compileForgedSkill(baseBlueprint, mc.classId ?? 'DAWNBRINGER');
  }, [baseBlueprint, mc]);

  const dummyStats = useMemo(() => {
    if (!compiled || !mc) return null;
    return simulateDummyDps30s(compiled, mc);
  }, [compiled, mc]);

  if (activeModal !== 'SKILL_FORGE' || !snapshot || !mc || !compiled || !dummyStats) return null;

  const updateDraft = (patch: Partial<ForgedSkillBlueprint>) => {
    setDrafts((prev) => ({
      ...prev,
      [slotIdx]: { ...baseBlueprint, ...patch, slotIndex: slotIdx },
    }));
  };

  const toggleRune = (runeId: string) => {
    const cur = baseBlueprint.runeIds;
    if (cur.includes(runeId)) {
      updateDraft({ runeIds: cur.filter((id) => id !== runeId) });
    } else if (cur.length < 3) {
      updateDraft({ runeIds: [...cur, runeId] });
    }
  };

  const previewIcon = getSkillIconUrl(
    `forged_preview_${slotIdx}_${baseBlueprint.delivery}_${baseBlueprint.school}`,
    baseBlueprint.school,
    baseBlueprint.delivery,
    true,
  );

  return (
    <div
      data-testid="skill-forge-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(lang, 'skillForgeTitle')}
        className="w-full max-w-5xl max-h-[90vh] mmo-panel rounded-md flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#c89b3c]/35 bg-[#10131e]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f0d078] flex items-center gap-2">
              <Flame className="w-5 h-5 text-[#f59e0b]" />
              {t(lang, 'skillForgeTitle')}
            </h2>
            <p className="text-[11px] text-[#a59d8b]">{t(lang, 'skillForgeSub')}</p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            aria-label="Close Skill Forge"
            className="p-1.5 text-[#a59d8b] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 Forged Slot Tabs */}
        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-[#c89b3c]/20 bg-[#121623]">
          {([0, 1, 2] as const).map((idx) => {
            const saved = snapshot.forgedSkills?.find((f) => f.slotIndex === idx);
            const active = slotIdx === idx;
            return (
              <button
                key={idx}
                type="button"
                data-testid={`forge-slot-tab-${idx}`}
                onClick={() => setSlotIdx(idx)}
                className={`px-3 py-1.5 rounded-xs text-xs font-bold cursor-pointer border transition-colors ${
                  active
                    ? 'bg-[#c89b3c] text-[#0c0e14] border-[#f0d078]'
                    : 'bg-[#1a1f2e] text-[#d6cebc] border-white/10 hover:border-[#c89b3c]/60'
                }`}
              >
                {t(lang, 'forgedSlotTab', { n: idx + 1, key: idx + 7 })}
                {saved ? ` · ${saved.name}` : ''}
              </button>
            );
          })}
        </div>

        {/* Main Workshop Body */}
        <div className="flex-1 overflow-y-auto mmo-scroll p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Builder Column */}
          <div className="lg:col-span-8 space-y-4">
            {/* Name & School Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#f0d078] mb-1">
                  {t(lang, 'skillNameLabel')}
                </label>
                <input
                  type="text"
                  data-testid="forge-name-input"
                  maxLength={28}
                  value={baseBlueprint.name}
                  onChange={(e) => updateDraft({ name: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-xs bg-[#0d1018] border border-[#c89b3c]/45 text-sm text-[#f4efe1] focus:outline-none focus:border-[#f0d078]"
                />
              </div>

              <div>
                <div className="text-[11px] font-semibold text-[#f0d078] mb-1">
                  {t(lang, 'magicSchool')}
                </div>
                <div className="flex flex-wrap gap-1">
                  {SCHOOLS.map((sc) => {
                    const selected = baseBlueprint.school === sc.id;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => updateDraft({ school: sc.id })}
                        className={`px-2 py-1 rounded-xs text-[11px] font-bold border cursor-pointer ${
                          selected
                            ? 'bg-[#23293d] border-[#f0d078]'
                            : 'bg-[#111420] border-white/10 opacity-75 hover:opacity-100'
                        }`}
                        style={{ color: sc.color }}
                      >
                        {lang === 'zh' ? sc.labelZh : sc.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Delivery Archetype Picker (5) */}
            <div>
              <div className="text-[11px] font-semibold text-[#f0d078] mb-1.5">
                {t(lang, 'deliveryArchetype')}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {SKILL_DELIVERIES.map((d) => {
                  const selected = baseBlueprint.delivery === d.id;
                  const icon = getSkillIconUrl(`deliv_${d.id}_${baseBlueprint.school}`, baseBlueprint.school, d.id, true);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      data-testid={`forge-delivery-${d.id}`}
                      onClick={() => updateDraft({ delivery: d.id as SkillDelivery })}
                      className={`p-2 rounded border text-left flex flex-col items-center text-center gap-1 cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#261f12] border-[#f0d078]'
                          : 'bg-[#121622] border-white/10 hover:border-[#c89b3c]/50'
                      }`}
                    >
                      <img src={icon} alt={d.nameEn} className="w-9 h-9 rounded-xs" />
                      <span className="text-[11px] font-bold text-[#f4efe1] leading-tight">
                        {lang === 'zh' ? d.nameZh : d.nameEn}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 24 Modifier Runes Library */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-semibold text-[#f0d078]">
                  {t(lang, 'selectRunesHint', { cur: baseBlueprint.runeIds.length })}
                </span>
                {baseBlueprint.runeIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => updateDraft({ runeIds: [] })}
                    className="text-[10px] text-[#f87171] hover:underline cursor-pointer"
                  >
                    {t(lang, 'resetBtn')}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 max-h-[260px] overflow-y-auto mmo-scroll pr-1">
                {SKILL_RUNES.map((rune) => {
                  const selected = baseBlueprint.runeIds.includes(rune.id);
                  const disabled = !selected && baseBlueprint.runeIds.length >= 3;
                  const rIcon = getRuneIconUrl(rune);
                  return (
                    <button
                      key={rune.id}
                      type="button"
                      data-testid={`forge-rune-${rune.id}`}
                      disabled={disabled}
                      onClick={() => toggleRune(rune.id)}
                      className={`p-1.5 rounded border text-left flex items-start gap-2 cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#251a38] border-[#c084fc]'
                          : disabled
                          ? 'bg-[#0e111a] border-white/5 opacity-45 cursor-not-allowed'
                          : 'bg-[#121622] border-white/10 hover:border-[#c89b3c]/50'
                      }`}
                    >
                      <img src={rIcon} alt={rune.nameEn} className="w-8 h-8 rounded-xs shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-[#f4efe1] truncate">
                          {lang === 'zh' ? rune.nameZh : rune.nameEn}
                        </div>
                        <div className="text-[9px] text-[#a59d8b] leading-tight line-clamp-2">
                          {lang === 'zh' ? rune.descriptionZh : rune.descriptionEn}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Live Preview & 30s Target Dummy Column */}
          <div className="lg:col-span-4 space-y-3">
            {/* Live Forged Spell Tooltip Card */}
            <div className="p-3.5 rounded bg-[#0c0f17] border-2 border-[#a855f7]/70 space-y-2.5">
              <div className="flex items-center gap-3">
                <img src={previewIcon} alt={baseBlueprint.name} className="w-14 h-14 rounded-xs shrink-0" />
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-[#f5d782] truncate">
                    {baseBlueprint.name || 'Forged Ability'}
                  </div>
                  <div className="text-[11px] text-[#c084fc] font-semibold">
                    {compiled.skillDef.school} · {compiled.skillDef.kind}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono-nums border-y border-white/10 py-2">
                <div className="text-[#a59d8b]">
                  {lang === 'zh' ? '消耗' : 'Cost'}:{' '}
                  <span className="text-white">
                    {compiled.skillDef.resourceCost} {localizeResource(lang, mc.resourceType)}
                  </span>
                </div>
                <div className="text-[#a59d8b]">
                  {lang === 'zh' ? '冷却' : 'CD'}:{' '}
                  <span className="text-white">{(compiled.skillDef.cooldownTicks / 10).toFixed(1)}s</span>
                </div>
                <div className="text-[#a59d8b]">
                  {lang === 'zh' ? '施法' : 'Cast'}:{' '}
                  <span className="text-white">
                    {compiled.skillDef.castTicks === 0
                      ? lang === 'zh'
                        ? '瞬发'
                        : 'Instant'
                      : `${(compiled.skillDef.castTicks / 10).toFixed(1)}s`}
                  </span>
                </div>
                <div className="text-[#a59d8b]">
                  {lang === 'zh' ? '基础威力' : 'Power'}:{' '}
                  <span className="text-[#ffd166]">{compiled.skillDef.basePower}</span>
                </div>
              </div>

              <p className="text-[11px] text-[#d6cebc] leading-relaxed">
                {compiled.skillDef.description}
              </p>
            </div>

            {/* 30-Second Target Dummy Simulation Preview */}
            <div className="p-3.5 rounded bg-[#121622] border border-[#c89b3c]/35 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#f0d078] flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5" />
                  {t(lang, 'dummyPreviewTitle')}
                </span>
                <span className="px-2 py-0.5 rounded bg-[#2a1f10] border border-[#f0d078] text-xs font-display font-extrabold text-[#ffd100]">
                  {dummyStats.efficiencyRating}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono-nums">
                <div className="p-2 rounded bg-[#0c0f17] border border-white/10">
                  <div className="text-[10px] text-[#a59d8b]">{t(lang, 'estDps')}</div>
                  <div className="text-base font-bold text-[#fb923c]">{dummyStats.dps}</div>
                </div>
                <div className="p-2 rounded bg-[#0c0f17] border border-white/10">
                  <div className="text-[10px] text-[#a59d8b]">{t(lang, 'estHps')}</div>
                  <div className="text-base font-bold text-[#4ade80]">{dummyStats.hps}</div>
                </div>
                <div className="p-2 rounded bg-[#0c0f17] border border-white/10">
                  <div className="text-[10px] text-[#a59d8b]">{t(lang, 'powerBudget')}</div>
                  <div className="text-sm font-bold text-[#c084fc]">{compiled.powerBudgetScore} / 180</div>
                </div>
                <div className="p-2 rounded bg-[#0c0f17] border border-white/10">
                  <div className="text-[10px] text-[#a59d8b]">{lang === 'zh' ? '30秒施放' : '30s Casts'}</div>
                  <div className="text-sm font-bold text-[#93c5fd]">{dummyStats.castsIn30s}x</div>
                </div>
              </div>
            </div>

            {/* Bind CTA */}
            <button
              type="button"
              data-testid="forge-save-btn"
              onClick={() => {
                saveForgedSkill({
                  ...baseBlueprint,
                  name: baseBlueprint.name.trim() || 'Runic Strike',
                  enabled: true,
                });
              }}
              className="w-full py-2.5 rounded bg-gradient-to-b from-[#dfb453] to-[#b58428] hover:brightness-110 text-[#0c0e14] font-display font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg"
            >
              <Sparkles className="w-4 h-4" />
              {t(lang, 'forgeAndBindBtn')} (Key {slotIdx + 7})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
