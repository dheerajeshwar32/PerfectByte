import { useState, useRef, useEffect } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from './toast';
import {
  getHistory,
  getHistoryStats,
  clearHistory,
  removeHistoryEntry,
  type HistoryEntry,
} from './historyService';
import { formatBytes } from './utils';
import Navbar from './Navbar';
import Footer from './Footer';
import { useDocumentTitle } from './useDocumentTitle';
import { haptic } from './usePWA';

export default function History() {
  useDocumentTitle('History');

  const [entries, setEntries] = useState<HistoryEntry[]>(() => getHistory());
  const [stats, setStats] = useState(() => getHistoryStats());
  const [confirmClear, setConfirmClear] = useState(false);
  const confirmTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  const loadHistory = () => {
    setEntries(getHistory());
    setStats(getHistoryStats());
  };

  const handleClear = () => {
    if (confirmClear) {
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
        confirmTimerRef.current = null;
      }
      clearHistory();
      loadHistory();
      setConfirmClear(false);
      toast.success('History purged from device');
      haptic(10);
    } else {
      setConfirmClear(true);
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
      confirmTimerRef.current = window.setTimeout(() => {
        setConfirmClear(false);
        confirmTimerRef.current = null;
      }, 3500);
    }
  };

  const handleDeleteEntry = (id: string) => {
    removeHistoryEntry(id);
    loadHistory();
    haptic(8);
  };

  const totalSaved = stats.totalOriginal - stats.totalCompressed;

  return (
    <div className="min-h-dvh bg-[#F7F8FC] dark:bg-[#080A12] flex flex-col items-center justify-start pt-20 md:pt-24 relative overflow-x-hidden font-sans transition-colors duration-300">
      <Navbar />

      <main className="flex-1 bg-white dark:bg-[#0D101B]/95 p-6 md:p-10 rounded-3xl max-w-4xl w-[calc(100%-2rem)] mx-auto text-center relative z-10 mt-2 mb-16 border border-[#E4E7F2] dark:border-white/[0.08] shadow-[0_12px_40px_-14px_rgba(45,50,90,0.08)] dark:shadow-[0_24px_80px_-15px_rgba(4,6,18,0.68),inset_0_1px_0_0_rgba(255,255,255,0.07)]">
        <div className="inline-flex items-center gap-2 mb-2.5">
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ background: 'var(--brand-sapphire)' }}
            aria-hidden="true"
          />
          <span
            className="text-[11px] font-semibold uppercase tracking-[0.12em]"
            style={{ color: 'var(--ink-tertiary)' }}
          >
            Local Activity Ledger
          </span>
        </div>

        <h1
          className="text-3xl md:text-5xl font-black tracking-[-0.03em] mb-6"
          style={{ color: 'var(--ink-primary)' }}
        >
          Storage History
        </h1>

        <div className="relative overflow-hidden pb-jewel-card p-6 rounded-2xl mb-8 max-w-md mx-auto text-white">
          <div className="absolute -top-10 -left-10 w-32 h-32 rounded-full bg-[#00E5FF]/15 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full bg-[#FF2E93]/15 blur-2xl pointer-events-none" />
          <span className="relative z-10 text-xs font-mono text-[#C7D4FF] uppercase tracking-wider block mb-1">
            Total Space Reclaimed
          </span>
          <div className="relative z-10 text-5xl md:text-6xl font-black font-mono tabular-nums text-white mb-2">
            {(() => {
              const formatted = formatBytes(totalSaved > 0 ? totalSaved : 0);
              const [val, unit] = formatted.split(' ');
              return (
                <>
                  {val} <span className="chromatic-accent">{unit}</span>
                </>
              );
            })()}
          </div>
          <p className="relative z-10 text-xs font-sans text-[#C7D2FE]">
            Across{' '}
            <span className="font-mono tabular-nums font-bold text-white">
              {stats.count.toLocaleString()}
            </span>{' '}
            file{stats.count === 1 ? '' : 's'} processed
          </p>
        </div>

        {/* Summary / Purge Header Strip */}
        {entries.length > 0 && (
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-3 pb-3 mb-3 border-b border-[#E4E7F2] dark:border-white/[0.08]">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#848DB3] dark:text-slate-400 font-bold">
              LOCAL LEDGER ({entries.length})
            </span>

            <button
              type="button"
              onClick={handleClear}
              className={`px-3.5 py-1.5 rounded-full font-sans text-xs font-semibold transition-all cursor-pointer ${
                confirmClear
                  ? 'bg-gradient-to-b from-rose-500 to-rose-600 text-white border border-rose-400/50 shadow-[0_6px_16px_-4px_rgba(244,63,94,0.45)]'
                  : 'pb-btn-danger'
              }`}
            >
              {confirmClear ? 'Confirm Purge?' : 'Clear History'}
            </button>
          </div>
        )}

        {entries.length === 0 ? (
          <div className="text-[#848DB3] dark:text-slate-400 py-12 font-sans text-sm">
            <svg className="w-12 h-12 mx-auto mb-3 text-[#C7D4FF] dark:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p>No compression entries recorded yet.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 text-left max-w-2xl mx-auto">
            {entries.map((entry) => {
              const reduction = entry.originalSize > 0
                ? ((entry.originalSize - entry.compressedSize) / entry.originalSize * 100).toFixed(0)
                : 0;
              const date = new Date(entry.timestamp).toLocaleDateString(undefined, {
                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
              });

              return (
                <div
                  key={entry.id}
                  className="group bg-[#F8FAFC] dark:bg-[#131726] border border-[#E4E7F2] dark:border-white/[0.08] hover:border-[#5668FF]/35 dark:hover:border-white/15 p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs transition-colors"
                >
                  <div className="min-w-0 flex-1 pr-3">
                    <span className="truncate block text-xs sm:text-sm font-sans font-semibold text-[#2D325A] dark:text-[#F8FAFC]" title={entry.fileName}>
                      {entry.fileName}
                    </span>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[11px] font-mono tabular-nums text-[#848DB3] dark:text-slate-400">
                        {date}
                      </span>
                      {entry.tool && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-sans font-medium bg-white dark:bg-[#191E32] text-[#5A628A] dark:text-slate-300 border border-[#E4E7F2] dark:border-white/[0.08]">
                          {entry.tool}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-2 text-xs font-mono tabular-nums">
                    <span className="text-[#848DB3] dark:text-slate-400 line-through">{formatBytes(entry.originalSize)}</span>
                    <span className="text-[#5668FF] dark:text-[#00E5FF] font-bold">→ {formatBytes(entry.compressedSize)}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold text-[10px]">
                      -{reduction}%
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteEntry(entry.id)}
                      aria-label={`Delete ${entry.fileName}`}
                      title="Delete entry"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-[#848DB3] hover:text-rose-500 hover:bg-rose-500/10 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
