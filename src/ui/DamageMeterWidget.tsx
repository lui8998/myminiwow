import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { localizeHeroName, t } from '../i18n/locale';
import { CLASSES } from '../sim/data/classes';
import { type MeterTab, useGameStore } from '../store/useGameStore';

export const DamageMeterWidget: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const meterTab = useGameStore((s) => s.meterTab);
  const setMeterTab = useGameStore((s) => s.setMeterTab);
  const lang = useGameStore((s) => s.lang);
  const [collapsed, setCollapsed] = useState(false);

  if (!snapshot) return null;

  const rows = [...snapshot.meter].sort((a, b) => {
    if (meterTab === 'DPS') return b.dps - a.dps;
    if (meterTab === 'HPS') return b.hps - a.hps;
    return b.threat - a.threat;
  });

  const maxVal = Math.max(
    1,
    ...rows.map((r) => (meterTab === 'DPS' ? r.dps : meterTab === 'HPS' ? r.hps : r.threat)),
  );

  const tabs: Array<{ id: MeterTab; label: string }> = [
    { id: 'DPS', label: t(lang, 'dps') },
    { id: 'HPS', label: t(lang, 'hps') },
    { id: 'THREAT', label: t(lang, 'threat') },
  ];

  return (
    <aside
      aria-label="Combat Meter"
      className="w-[222px] mmo-panel rounded pointer-events-auto overflow-hidden"
    >
      <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-[#c89b3c]/25">
        <div className="flex items-center gap-1">
          {tabs.map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setMeterTab(tabItem.id);
              }}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded-xs transition-colors cursor-pointer whitespace-nowrap ${
                meterTab === tabItem.id
                  ? 'bg-[#c89b3c] text-[#0d0f15]'
                  : 'text-[#b4ab97] hover:text-[#ece6d8]'
              }`}
            >
              {tabItem.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            setCollapsed((v) => !v);
          }}
          aria-label={collapsed ? 'Expand Combat Meter' : 'Collapse Combat Meter'}
          className="p-1 text-[#b4ab97] hover:text-[#f0d078] cursor-pointer"
        >
          {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </button>
      </div>

      {!collapsed && (
        <div className="p-2 flex flex-col gap-1.5">
          {rows.map((row) => {
            const val = meterTab === 'DPS' ? row.dps : meterTab === 'HPS' ? row.hps : row.threat;
            const pct = Math.max(4, (val / maxVal) * 100);
            const barColor = CLASSES[row.classId]?.color ?? '#c89b3c';
            const unit = snapshot.party.find((p) => p.id === row.unitId);
            const heroLabel = localizeHeroName(lang, row.classId, unit?.name ?? row.name);

            return (
              <div key={row.unitId} className="relative h-5 rounded-xs bg-[#171a24] overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 opacity-45"
                  style={{ width: `${pct.toFixed(1)}%`, backgroundColor: barColor }}
                />
                <div className="relative z-10 flex items-center justify-between px-2 h-full text-[11px]">
                  <span className="font-medium text-[#ece6d8] truncate">{heroLabel}</span>
                  <span className="font-mono-nums font-semibold text-[#f5efdf] ml-2">
                    {Math.round(val)}
                    {meterTab === 'THREAT' ? '' : '/s'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
};
