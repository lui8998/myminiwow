import React, { useMemo, useState } from 'react';
import { Activity, BarChart3, Skull, X } from 'lucide-react';
import { localizeHeroName } from '../i18n/locale';
import { WCL_BRACKET_COLORS, type DawnLogsEncounterReport } from '../sim/systems/wclCombatParser';
import { useGameStore } from '../store/useGameStore';

export const DawnLogsWCLModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);

  const [selectedReportId, setSelectedReportId] = useState<string>('CURRENT');
  const [scrubIndex, setScrubIndex] = useState<number>(0);

  const report: DawnLogsEncounterReport | null = useMemo(() => {
    if (!snapshot) return null;
    if (selectedReportId === 'CURRENT') return snapshot.dawnLogs.currentReport;
    return (
      snapshot.dawnLogs.archivedReports.find((r) => r.id === selectedReportId) ??
      snapshot.dawnLogs.currentReport
    );
  }, [snapshot, selectedReportId]);

  if (activeModal !== 'DAWN_LOGS' || !snapshot || !report) return null;

  const timeline = report.timeline;
  const safeScrub = timeline.length > 0 ? Math.min(scrubIndex, timeline.length - 1) : 0;
  const activeFrame = timeline[safeScrub] ?? null;

  return (
    <div
      data-testid="dawnlogs-wcl-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="mmo-panel rounded w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden border-2 border-[#c89b3c] bg-[#0e111a]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 bg-[#151822] border-b border-[#c89b3c]/35">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f0d078] flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#f59e0b]" />
              <span>
                {lang === 'zh'
                  ? 'DawnLogs 战斗日志解析与灭团回放器 (WCL 0–100)'
                  : 'DawnLogs Combat Parser & Wipe Scrubber (WCL 0–100)'}
              </span>
            </h2>
            <p className="text-xs text-[#b4ab97] mt-0.5 font-mono-nums">
              {report.encounterName} · {report.mode} · {report.durationSeconds.toFixed(1)}s ·{' '}
              <span style={{ color: WCL_BRACKET_COLORS[report.partyParseBracket] }} className="font-bold">
                {lang === 'zh' ? '全队均分' : 'Avg Parse'} {report.partyAvgParse}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Select Encounter Report"
              value={selectedReportId}
              onChange={(e) => {
                setSelectedReportId(e.target.value);
                setScrubIndex(0);
              }}
              className="rounded bg-[#0c0f17] border border-[#c89b3c]/45 px-2.5 py-1 text-xs text-[#ece6d8] cursor-pointer max-w-[240px]"
            >
              <option value="CURRENT">
                {lang === 'zh' ? '当前实时战斗' : 'Live Encounter'} ({snapshot.dawnLogs.currentReport.encounterName})
              </option>
              {snapshot.dawnLogs.archivedReports.map((ar) => (
                <option key={ar.id} value={ar.id}>
                  [{ar.outcome}] {ar.encounterName} ({ar.partyAvgParse} WCL)
                </option>
              ))}
            </select>

            <button
              type="button"
              aria-label="Close DawnLogs"
              onClick={() => setActiveModal(null)}
              className="p-1.5 rounded bg-[#1c2130] text-[#cfc7b4] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* WCL 0-100 Parse Table */}
          <div>
            <h3 className="font-display text-sm font-bold text-[#f0d078] mb-2">
              {lang === 'zh' ? '全团 WCL 评分与硬核战斗指标' : 'Raid WCL 0–100 Parse & Hardcore Metrics'}
            </h3>
            <div className="overflow-x-auto rounded border border-white/12">
              <table className="w-full text-left border-collapse text-xs font-mono-nums">
                <thead className="bg-[#151a28] text-[#a59d8b] text-[11px]">
                  <tr>
                    <th className="py-2 px-3">{lang === 'zh' ? '评分' : 'Parse'}</th>
                    <th className="py-2 px-3">{lang === 'zh' ? '角色' : 'Hero'}</th>
                    <th className="py-2 px-3 text-right">{lang === 'zh' ? '秒伤' : 'DPS'}</th>
                    <th className="py-2 px-3 text-right">{lang === 'zh' ? '秒疗' : 'HPS'}</th>
                    <th className="py-2 px-3 text-right">{lang === 'zh' ? '暴击%' : 'Crit%'}</th>
                    <th className="py-2 px-3 text-right">{lang === 'zh' ? '打断' : 'Int'}</th>
                    <th className="py-2 px-3 text-right">{lang === 'zh' ? '偏斜/碾压' : 'Glance/Crush'}</th>
                    <th className="py-2 px-3 text-right">{lang === 'zh' ? '阵亡' : 'Deaths'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8 bg-[#10141f]">
                  {report.units.map((u) => (
                    <tr key={u.unitId} className="hover:bg-white/5">
                      <td className="py-2 px-3 font-extrabold" style={{ color: WCL_BRACKET_COLORS[u.parseBracket] }}>
                        {u.parseScore}
                      </td>
                      <td className="py-2 px-3 font-sans font-semibold text-[#f3e8d2]">
                        {localizeHeroName(lang, u.classId, u.unitName)}{' '}
                        <span className="text-[10px] text-[#94a3b8] font-mono-nums">
                          {lang === 'zh'
                            ? `${u.level}级 ${u.role === 'TANK' ? '坦克' : u.role === 'HEALER' ? '治疗' : '输出'}`
                            : `Lv.${u.level} ${u.role}`}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right text-[#fbbf24] font-bold">
                        {u.dps.toFixed(1)}
                      </td>
                      <td className="py-2 px-3 text-right text-[#4ade80]">
                        {u.hps.toFixed(1)}
                      </td>
                      <td className="py-2 px-3 text-right text-[#e2e8f0]">
                        {u.critPct.toFixed(0)}%
                      </td>
                      <td className="py-2 px-3 text-right text-[#7dd3fc]">
                        {u.interrupts}
                      </td>
                      <td className="py-2 px-3 text-right text-[#fb923c]">
                        {u.glancings} / {u.crushingBlowsTaken}
                      </td>
                      <td className="py-2 px-3 text-right text-[#f87171]">
                        {u.deaths}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Interactive 1-Second Wipe Scrubber Timeline */}
          <div className="rounded bg-[#131722] border border-white/12 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#f0d078] flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-[#38bdf8]" />
                <span>
                  {lang === 'zh' ? '秒级时间轴与灭团复盘拖动器' : 'Interactive 1-Second Encounter & Wipe Scrubber'}
                </span>
              </h3>
              <span className="text-xs font-mono-nums text-[#94a3b8]">
                {timeline.length > 0
                  ? `${lang === 'zh' ? '第' : 'T+'}${activeFrame?.second ?? 0}s / ${timeline[timeline.length - 1].second}s`
                  : lang === 'zh'
                  ? '暂无时间轴帧'
                  : 'No timeline frames yet'}
              </span>
            </div>

            {timeline.length > 0 ? (
              <>
                <input
                  type="range"
                  data-testid="dawnlogs-scrubber-slider"
                  aria-label="Encounter Timeline Scrubber"
                  min={0}
                  max={Math.max(0, timeline.length - 1)}
                  value={safeScrub}
                  onChange={(e) => setScrubIndex(Number(e.target.value))}
                  className="w-full accent-[#c89b3c] cursor-pointer"
                />
                {activeFrame && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono-nums text-xs">
                    <div className="rounded bg-[#0c0f17] border border-white/8 p-2.5">
                      <div className="text-[10px] text-[#9b9587]">
                        {lang === 'zh' ? '小队平均血量' : 'Party Avg HP'}
                      </div>
                      <div className="text-sm font-bold text-[#4ade80]">
                        {activeFrame.partyAvgHpPct.toFixed(0)}%
                      </div>
                    </div>
                    <div className="rounded bg-[#0c0f17] border border-white/8 p-2.5">
                      <div className="text-[10px] text-[#9b9587]">
                        {lang === 'zh' ? '首领血量' : 'Boss HP'}
                      </div>
                      <div className="text-sm font-bold text-[#f87171]">
                        {activeFrame.bossHpPct.toFixed(0)}%
                      </div>
                    </div>
                    <div className="rounded bg-[#0c0f17] border border-white/8 p-2.5">
                      <div className="text-[10px] text-[#9b9587]">
                        {lang === 'zh' ? '瞬时全团 DPS' : 'Instant DPS'}
                      </div>
                      <div className="text-sm font-bold text-[#fbbf24]">
                        {activeFrame.partyDpsInstant.toFixed(0)}
                      </div>
                    </div>
                    <div className="rounded bg-[#0c0f17] border border-white/8 p-2.5">
                      <div className="text-[10px] text-[#9b9587]">
                        {lang === 'zh' ? '首领读条技能' : 'Boss Cast'}
                      </div>
                      <div className="text-xs font-bold text-[#fde047] truncate">
                        {activeFrame.activeBossCast ?? (lang === 'zh' ? '无' : 'None')}
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-[#9b9587]">
                {lang === 'zh'
                  ? '战斗进行超过 1 秒后将自动记录逐秒团血、首领血量与读条轨迹。'
                  : 'Second-by-second party HP, boss HP, and cast telemetry appear once combat begins.'}
              </p>
            )}
          </div>

          {/* 5-Second Death Recaps */}
          <div>
            <h3 className="font-display text-sm font-bold text-[#f87171] mb-2 flex items-center gap-1.5">
              <Skull className="w-4 h-4" />
              <span>
                {lang === 'zh' ? '阵亡前 5 秒死亡回放记录' : 'Last-5-Seconds Death Recaps'}
              </span>
            </h3>
            {report.deathRecaps.length === 0 ? (
              <div className="rounded bg-[#131722] border border-white/10 p-3 text-xs text-[#9b9587]">
                {lang === 'zh'
                  ? '本场战斗暂无英雄阵亡记录。'
                  : 'No hero deaths recorded in this encounter.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {report.deathRecaps.map((recap, idx) => (
                  <div
                    key={`${recap.unitId}-${recap.deathTick}-${idx}`}
                    className="rounded bg-[#1a1115] border border-[#ef4444]/40 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-[#fca5a5]">
                      <span>{recap.unitName}</span>
                      <span className="font-mono-nums text-[#fef08a]">
                        {recap.killingBlowSkill} (-{Math.round(recap.killingBlowAmount)})
                      </span>
                    </div>
                    <div className="space-y-0.5 text-[11px] font-mono-nums">
                      {recap.events.slice(-6).map((ev, eIdx) => (
                        <div key={eIdx} className="flex items-center justify-between text-[#ded6c5]">
                          <span className="text-[#94a3b8]">-{ev.secondsBeforeDeath.toFixed(1)}s</span>
                          <span className="truncate flex-1 mx-2">{ev.skillName}</span>
                          <span
                            className={
                              ev.kind === 'HEAL'
                                ? 'text-[#4ade80]'
                                : ev.isCrushingBlow
                                ? 'text-[#f97316] font-bold'
                                : 'text-[#f87171]'
                            }
                          >
                            {ev.kind === 'HEAL' ? '+' : '-'}
                            {Math.round(ev.amount)}
                            {ev.isCrushingBlow ? ' CRUSH' : ev.isCrit ? '!' : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
