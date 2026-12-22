import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Flame, Heart, Sparkles, Swords, Zap } from 'lucide-react';
import { getClassIconUrl, useGameIconsVersion } from '../art/WarcraftIconGenerator';
import { localizeBuffName, localizeEnemyName, localizeHeroName, t } from '../i18n/locale';
import { CLASSES } from '../sim/data/classes';
import { type MeterTab, useGameStore } from '../store/useGameStore';

export const DamageMeterWidget: React.FC = React.memo(() => {
  useGameIconsVersion();
  const snapshot = useGameStore((s) => s.snapshot);
  const meterTab = useGameStore((s) => s.meterTab);
  const setMeterTab = useGameStore((s) => s.setMeterTab);
  const qualityPreset = useGameStore((s) => s.qualityPreset);
  const toggleQualityPreset = useGameStore((s) => s.toggleQualityPreset);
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

  // Identify primary enemy and any active Crowd-Controlled secondary enemies for Classic Threat/CC telemetry
  const primaryEnemy =
    (snapshot.manualControl.hardTargetId
      ? snapshot.enemies.find((e) => e.id === snapshot.manualControl.hardTargetId && e.hp > 0)
      : undefined) ??
    snapshot.enemies.find((e) => e.hp > 0 && e.isBoss) ??
    snapshot.enemies.find((e) => e.hp > 0 && !e.buffs.some((b) => b.ccKind)) ??
    snapshot.enemies.find((e) => e.hp > 0);

  const ccEntries: Array<{ enemyName: string; ccLabel: string; secLeft: string }> = [];
  for (const e of snapshot.enemies) {
    if (e.hp <= 0) continue;
    const ccBuff = e.buffs.find((b) => b.ccKind);
    if (ccBuff) {
      ccEntries.push({
        enemyName: localizeEnemyName(lang, e.archetypeId, e.name),
        ccLabel: localizeBuffName(lang, ccBuff.id, ccBuff.name),
        secLeft: (ccBuff.remainingTicks / 10).toFixed(1),
      });
    }
  }

  const tabs: Array<{ id: MeterTab; label: string; icon: React.ReactNode }> = [
    { id: 'DPS', label: t(lang, 'dps'), icon: <Swords className="w-3 h-3" /> },
    { id: 'HPS', label: t(lang, 'hps'), icon: <Heart className="w-3 h-3" /> },
    { id: 'THREAT', label: t(lang, 'threat'), icon: <Flame className="w-3 h-3" /> },
  ];

  return (
    <aside
      aria-label={lang === 'zh' ? '战斗数据统计' : 'Combat Meter'}
      data-testid="combat-meter-widget"
      className="w-[216px] mmo-panel rounded pointer-events-auto overflow-hidden"
    >
      <div className="flex items-center justify-between px-2 py-1 border-b border-[#c89b3c]/25">
        <div className="flex items-center gap-1">
          {tabs.map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              title={tabItem.label}
              onClick={(e) => {
                e.currentTarget.blur();
                setMeterTab(tabItem.id);
              }}
              className={`px-1.5 py-0.5 text-[10px] font-bold rounded-xs transition-colors cursor-pointer flex items-center gap-1 ${
                meterTab === tabItem.id
                  ? 'bg-[#c89b3c] text-[#0d0f15]'
                  : 'text-[#b4ab97] hover:text-[#ece6d8]'
              }`}
            >
              {tabItem.icon}
              <span>
                {lang === 'zh'
                  ? tabItem.id === 'DPS'
                    ? '输出'
                    : tabItem.id === 'HPS'
                      ? '治疗'
                      : '仇恨'
                  : tabItem.id === 'THREAT'
                    ? 'TPS'
                    : tabItem.id}
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            data-testid="hud-quality-toggle"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              toggleQualityPreset();
            }}
            title={
              qualityPreset === 'ULTRA'
                ? lang === 'zh'
                  ? '当前：极致画质（点击切换电竞流畅）'
                  : 'Ultra Quality (Click for Esports Smooth)'
                : lang === 'zh'
                ? '当前：电竞流畅（点击切换极致画质）'
                : 'Esports Smooth (Click for Ultra Quality)'
            }
            className={`p-1 rounded-xs cursor-pointer transition-colors ${
              qualityPreset === 'ULTRA'
                ? 'text-[#f59e0b] hover:text-[#fde68a]'
                : 'text-[#22d3ee] hover:text-[#a5f3fc]'
            }`}
          >
            {qualityPreset === 'ULTRA' ? (
              <Sparkles className="w-3.5 h-3.5" />
            ) : (
              <Zap className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setCollapsed((v) => !v);
            }}
            aria-label={
              collapsed
                ? lang === 'zh'
                  ? '展开战斗统计'
                  : 'Expand Combat Meter'
                : lang === 'zh'
                  ? '收起战斗统计'
                  : 'Collapse Combat Meter'
            }
            className="p-1 text-[#b4ab97] hover:text-[#f0d078] cursor-pointer"
          >
            {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-2 flex flex-col gap-1.5">
          {meterTab === 'THREAT' && primaryEnemy && (
            <div className="flex items-center justify-between text-[10px] px-1 pb-1 border-b border-[#c89b3c]/20 text-[#b4ab97]">
              <span className="truncate font-semibold text-[#e6decb]">
                {localizeEnemyName(lang, primaryEnemy.archetypeId, primaryEnemy.name)}
              </span>
              <span className="font-mono-nums text-[9px] text-[#9f9888] shrink-0 ml-1">
                {lang === 'zh' ? '仇恨线 110/130%' : 'Pull 110/130%'}
              </span>
            </div>
          )}

          {rows.map((row) => {
            const val = meterTab === 'DPS' ? row.dps : meterTab === 'HPS' ? row.hps : row.threat;
            const pct =
              meterTab === 'THREAT'
                ? Math.max(4, Math.min(100, ((row.threatPct ?? 0) / Math.max(110, row.pullThresholdPct ?? 110)) * 100))
                : Math.max(4, (val / maxVal) * 100);
            const classColor = CLASSES[row.classId]?.color ?? '#c89b3c';
            const barColor =
              meterTab === 'THREAT'
                ? row.threatStatus === 'DANGER_OT'
                  ? '#dc2626'
                  : row.threatStatus === 'WARNING'
                  ? '#d97706'
                  : row.isAggroHolder
                  ? '#c89b3c'
                  : classColor
                : classColor;
            const unit = snapshot.party.find((p) => p.id === row.unitId);
            const heroLabel = localizeHeroName(lang, row.classId, unit?.name ?? row.name);
            const shortHero = heroLabel.split(/\s+/)[0] ?? heroLabel;
            const iconUrl = getClassIconUrl(row.classId);

            return (
              <div
                key={row.unitId}
                title={`${heroLabel}: ${Math.round(val)}`}
                className={`relative h-[22px] rounded-xs bg-[#171a24] overflow-hidden ${
                  meterTab === 'THREAT' && row.isAggroHolder ? 'ring-1 ring-[#c89b3c]/75' : ''
                }`}
              >
                <div
                  className="absolute inset-y-0 left-0 opacity-70 mmo-bar-gloss"
                  style={{ width: `${pct.toFixed(1)}%`, backgroundColor: barColor }}
                />
                <div className="relative z-10 flex items-center justify-between px-1 h-full text-[10.5px]">
                  <div className="flex items-center gap-1 min-w-0">
                    <img
                      src={iconUrl}
                      alt=""
                      className="w-4 h-4 rounded-xs border border-black/70 shrink-0"
                    />
                    {meterTab === 'THREAT' && row.isAggroHolder && (
                      <span
                        className={`px-1 text-[8px] font-black rounded-xs leading-tight shrink-0 ${
                          row.threatStatus === 'DANGER_OT'
                            ? 'bg-[#dc2626] text-white'
                            : 'bg-[#c89b3c] text-[#0c0e14]'
                        }`}
                      >
                        {lang === 'zh'
                          ? row.threatStatus === 'DANGER_OT'
                            ? '失控'
                            : '主坦'
                          : row.threatStatus === 'DANGER_OT'
                            ? 'OT'
                            : 'MT'}
                      </span>
                    )}
                    <span className="font-semibold text-[#f3eee2] truncate mmo-text-stroke">
                      {shortHero}
                    </span>
                  </div>
                  <span className="font-mono-nums font-bold text-white ml-1 shrink-0 text-[10px] mmo-text-stroke">
                    {meterTab === 'THREAT'
                      ? `${row.threatPct ?? 0}%`
                      : `${Math.round(val)}${lang === 'zh' ? '/秒' : '/s'}`}
                  </span>
                </div>
              </div>
            );
          })}

          {ccEntries.length > 0 && (
            <div className="mt-0.5 pt-1 border-t border-[#c89b3c]/20 flex flex-col gap-0.5">
              {ccEntries.map((cc, idx) => (
                <div
                  key={`${cc.enemyName}-${idx}`}
                  className="flex items-center justify-between px-1.5 py-0.5 rounded-xs bg-[#1e1b33] border border-[#8b5cf6]/45 text-[10px]"
                >
                  <span className="text-[#c4b5fd] font-semibold truncate">
                    {lang === 'zh' ? '控场' : 'CC'} · {cc.ccLabel} ({cc.enemyName})
                  </span>
                  <span className="font-mono-nums text-[#ddd6fe] ml-1 shrink-0">
                    {cc.secLeft}
                    {lang === 'zh' ? '秒' : 's'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </aside>
  );
});
