import React, { useState } from 'react';
import { Check, Copy, Download, RotateCcw, Upload, X } from 'lucide-react';
import { t } from '../i18n/locale';
import type { CombatLogEntry } from '../sim/types';
import { useGameStore } from '../store/useGameStore';

export const CombatLogModal: React.FC = () => {
  const lang = useGameStore((s) => s.lang);
  const snapshot = useGameStore((s) => s.snapshot);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const [filter, setFilter] = useState<'ALL' | CombatLogEntry['category']>('ALL');

  if (activeModal !== 'LOG' || !snapshot) return null;

  const entries =
    filter === 'ALL'
      ? snapshot.combatLog
      : snapshot.combatLog.filter((e) => e.category === filter);

  const colorByCat: Record<CombatLogEntry['category'], string> = {
    COMBAT: '#ece6d8',
    HEAL: '#4ade80',
    LOOT: '#60a5fa',
    SYSTEM: '#f0d078',
    ALERT: '#f87171',
  };

  const filterLabels: Record<'ALL' | 'ALERT' | 'LOOT' | 'COMBAT' | 'SYSTEM', string> = {
    ALL: t(lang, 'filterAll'),
    ALERT: t(lang, 'filterAlert'),
    LOOT: t(lang, 'filterLoot'),
    COMBAT: t(lang, 'filterCombat'),
    SYSTEM: t(lang, 'filterSystem'),
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(lang, 'combatLogTitle')}
        className="w-full max-w-2xl max-h-[80vh] mmo-panel rounded-md flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#c89b3c]/35">
          <h2 className="font-display text-lg font-bold text-[#f0d078]">{t(lang, 'combatLogTitle')}</h2>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            aria-label="Close Combat Log"
            className="p-1.5 text-[#a59d8b] hover:text-[#ece6d8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 px-5 py-2 border-b border-[#c89b3c]/20 bg-[#12151f]">
          {(['ALL', 'ALERT', 'LOOT', 'COMBAT', 'SYSTEM'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-2.5 py-1 text-xs font-medium rounded-xs cursor-pointer ${
                filter === cat
                  ? 'bg-[#c89b3c] text-[#0c0e14]'
                  : 'text-[#b4ab97] hover:text-[#ece6d8]'
              }`}
            >
              {filterLabels[cat]}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto mmo-scroll p-4 space-y-1.5 font-mono-nums text-xs">
          {entries.length === 0 ? (
            <div className="text-center py-8 text-[#9f9888]">{t(lang, 'noLogEntries')}</div>
          ) : (
            entries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start gap-2.5 px-2.5 py-1.5 rounded bg-[#11141e] border border-white/5"
              >
                <span className="text-[10px] text-[#7c7669] shrink-0 pt-0.5">
                  T{entry.tick}
                </span>
                <span style={{ color: colorByCat[entry.category] }}>{entry.text}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const SaveDataModal: React.FC = () => {
  const lang = useGameStore((s) => s.lang);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const exportedSaveString = useGameStore((s) => s.exportedSaveString);
  const lastSavedAt = useGameStore((s) => s.lastSavedAt);
  const importError = useGameStore((s) => s.importError);
  const requestExportSave = useGameStore((s) => s.requestExportSave);
  const importSaveString = useGameStore((s) => s.importSaveString);
  const resetProgress = useGameStore((s) => s.resetProgress);

  const [importInput, setImportInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  if (activeModal !== 'SAVE') return null;

  const handleCopy = async () => {
    if (!exportedSaveString) return;
    try {
      await navigator.clipboard.writeText(exportedSaveString);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(lang, 'saveTitle')}
        className="w-full max-w-xl mmo-panel rounded-md overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#c89b3c]/35">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f0d078]">
              {t(lang, 'saveTitle')}
            </h2>
            <p className="text-xs text-[#a59d8b]">
              {t(lang, 'saveSub')}
              {lastSavedAt
                ? ` ${t(lang, 'lastSavedAt', { time: new Date(lastSavedAt).toLocaleTimeString() })}`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            aria-label="Close Save Menu"
            className="p-1.5 text-[#a59d8b] hover:text-[#ece6d8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Export */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#f0d078]">{t(lang, 'exportSave')}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={requestExportSave}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs bg-[#1a1e2b] hover:bg-[#252b3d] text-[#ece6d8] border border-[#c89b3c]/30 rounded-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t(lang, 'refresh')}
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#c89b3c] hover:bg-[#dfb453] text-[#0c0e14] rounded-xs cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? t(lang, 'copied') : t(lang, 'copy')}
                </button>
              </div>
            </div>
            <textarea
              readOnly
              value={exportedSaveString}
              rows={3}
              aria-label={t(lang, 'exportSave')}
              className="w-full bg-[#0c0f16] border border-white/12 rounded-xs p-2 text-[11px] font-mono-nums text-[#b4ab97] resize-none"
            />
          </div>

          {/* Import */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#f0d078]">
              {t(lang, 'importSave')}
              <textarea
                value={importInput}
                onChange={(e) => setImportInput(e.target.value)}
                rows={3}
                placeholder={t(lang, 'importPlaceholder')}
                className="mt-1.5 w-full bg-[#0c0f16] border border-[#c89b3c]/35 rounded-xs p-2 text-[11px] font-mono-nums text-[#ece6d8] resize-none"
              />
            </label>
            {importError && <div className="text-xs text-[#f87171]">{importError}</div>}
            <div className="flex items-center justify-between pt-1">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#fca5a5] hover:text-white bg-[#24161b] border border-[#f87171]/30 rounded-xs cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t(lang, 'resetProgress')}
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#fca5a5]">{t(lang, 'eraseConfirm')}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      resetProgress();
                    }}
                    className="px-2.5 py-1 text-xs font-bold bg-[#dc2626] text-white rounded-xs cursor-pointer"
                  >
                    {t(lang, 'confirmReset')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2.5 py-1 text-xs bg-[#1a1e2b] text-[#cfc7b4] rounded-xs cursor-pointer"
                  >
                    {t(lang, 'cancel')}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  if (importSaveString(importInput)) {
                    setImportInput('');
                    setActiveModal(null);
                  }
                }}
                className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold bg-[#c89b3c] hover:bg-[#dfb453] text-[#0c0e14] rounded-xs cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                {t(lang, 'loadSave')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const PauseModal: React.FC = () => {
  const lang = useGameStore((s) => s.lang);
  const screen = useGameStore((s) => s.screen);
  const snapshot = useGameStore((s) => s.snapshot);
  const setScreen = useGameStore((s) => s.setScreen);

  if (screen !== 'paused') return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(lang, 'pauseTitle')}
        className="w-full max-w-sm mmo-panel rounded-md p-6 text-center space-y-5"
      >
        <div>
          <h2 className="font-display text-2xl font-bold text-[#f0d078] tracking-wide">
            {t(lang, 'pauseTitle')}
          </h2>
          <p className="text-xs text-[#a59d8b] mt-1">{t(lang, 'pauseSub')}</p>
        </div>

        {snapshot && (
          <div className="grid grid-cols-3 gap-2 text-center font-mono-nums">
            <div className="p-2.5 rounded bg-[#12151f] border border-white/10">
              <div className="text-[10px] text-[#9f9888]">{t(lang, 'kills')}</div>
              <div className="text-sm font-bold text-[#ece6d8]">{snapshot.totalKills}</div>
            </div>
            <div className="p-2.5 rounded bg-[#12151f] border border-white/10">
              <div className="text-[10px] text-[#9f9888]">{t(lang, 'clearsLabel')}</div>
              <div className="text-sm font-bold text-[#f0d078]">{snapshot.dungeonsCleared}</div>
            </div>
            <div className="p-2.5 rounded bg-[#12151f] border border-white/10">
              <div className="text-[10px] text-[#9f9888]">{t(lang, 'gold')}</div>
              <div className="text-sm font-bold text-[#ffd166]">
                {snapshot.gold}
                {t(lang, 'goldUnit')}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setScreen('playing')}
            className="w-full py-2.5 bg-[#c89b3c] hover:bg-[#dfb453] text-[#0c0e14] font-display font-bold text-sm tracking-wider uppercase rounded-xs cursor-pointer"
          >
            {t(lang, 'resumeBattle')}
          </button>
          <button
            type="button"
            onClick={() => setScreen('title')}
            className="w-full py-2 bg-[#171b27] hover:bg-[#23293b] text-[#d4ccb8] border border-[#c89b3c]/30 text-xs font-semibold rounded-xs cursor-pointer"
          >
            {t(lang, 'returnTitle')}
          </button>
        </div>
      </div>
    </div>
  );
};
