import React from 'react';
import { Clock, Coins, Sparkles, Swords, X } from 'lucide-react';
import { localizeItemName, localizeSlot, t } from '../i18n/locale';
import type { Locale } from '../i18n/locale';
import { RARITY_COLORS } from '../sim/lootGenerator';
import { useGameStore } from '../store/useGameStore';

function formatDuration(ms: number, lang: Locale): string {
  const sec = Math.floor(ms / 1000);
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;
  if (lang === 'zh') {
    if (hours > 0) return `${hours}小时 ${mins}分`;
    if (mins > 0) return `${mins}分 ${remSec}秒`;
    return `${remSec}秒`;
  }
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${remSec}s`;
  return `${remSec}s`;
}

export const OfflineReportModal: React.FC = () => {
  const lang = useGameStore((s) => s.lang);
  const report = useGameStore((s) => s.offlineReport);
  const dismiss = useGameStore((s) => s.dismissOfflineReport);

  if (!report) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(lang, 'offlineTitle')}
        className="w-full max-w-lg mmo-panel rounded-md overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#c89b3c]/35">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f0d078]">
              {t(lang, 'offlineTitle')}
            </h2>
            <p className="text-xs text-[#a59d8b] flex items-center gap-1.5 mt-0.5">
              <Clock className="w-3.5 h-3.5" />
              {t(lang, 'offlineAway', { dur: formatDuration(report.elapsedMs, lang) })} ·{' '}
              {report.mode === 'EXACT_SIM'
                ? t(lang, 'offlineExact', { n: report.ticksSimulated.toLocaleString() })
                : t(lang, 'offlineBench', {
                    kpm: report.kpm ?? 0,
                    rate: report.survivalRate ?? 100,
                  })}
            </p>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close Offline Report"
            className="p-1 text-[#a59d8b] hover:text-[#ece6d8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded bg-[#131723] border border-white/10">
              <div className="text-[10px] text-[#9f9888] flex items-center gap-1">
                <Swords className="w-3 h-3" /> {t(lang, 'kills')}
              </div>
              <div className="font-mono-nums text-lg font-bold text-[#ece6d8] mt-0.5">
                {report.kills.toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded bg-[#131723] border border-white/10">
              <div className="text-[10px] text-[#9f9888]">{t(lang, 'partyXp')}</div>
              <div className="font-mono-nums text-lg font-bold text-[#c084fc] mt-0.5">
                +{report.xpGained.toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded bg-[#131723] border border-white/10">
              <div className="text-[10px] text-[#9f9888] flex items-center gap-1">
                <Coins className="w-3 h-3 text-[#ffd166]" /> {t(lang, 'gold')}
              </div>
              <div className="font-mono-nums text-lg font-bold text-[#ffd166] mt-0.5">
                +{report.goldGained.toLocaleString()}
                {t(lang, 'goldUnit')}
              </div>
            </div>
            <div className="p-3 rounded bg-[#131723] border border-white/10">
              <div className="text-[10px] text-[#9f9888] flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#c084fc]" /> {t(lang, 'dustLabel')}
              </div>
              <div className="font-mono-nums text-lg font-bold text-[#e2c6ff] mt-0.5">
                +{report.dustGained.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded bg-[#12151f] border border-[#c89b3c]/25 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#f0d078]">
                {t(lang, 'lootKept', { n: report.itemsKept.length })}
              </span>
              <span className="text-[#9f9888] font-mono-nums">
                {t(lang, 'autoSalvagedCount', { n: report.itemsAutoSalvaged })}
              </span>
            </div>
            {report.itemsKept.length === 0 ? (
              <p className="text-xs text-[#9f9888]">{t(lang, 'allSalvagedHint')}</p>
            ) : (
              <div className="max-h-36 overflow-y-auto mmo-scroll space-y-1">
                {report.itemsKept.slice(0, 12).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between text-xs px-2 py-1 rounded bg-[#0d1018]"
                  >
                    <span className="font-medium truncate" style={{ color: RARITY_COLORS[item.rarity] }}>
                      {localizeItemName(lang, item)}
                    </span>
                    <span className="text-[10px] font-mono-nums text-[#9f9888] ml-2 shrink-0">
                      {localizeSlot(lang, item.slot)} · iLvl {item.itemLevel}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={dismiss}
            className="w-full py-2.5 bg-[#c89b3c] hover:bg-[#dfb453] text-[#0c0e14] font-display font-bold text-sm tracking-wider uppercase rounded-xs cursor-pointer"
          >
            {t(lang, 'claimSpoils')}
          </button>
        </div>
      </div>
    </div>
  );
};
