import WorkflowLink from './components/WorkflowLink';
import { currentSession, setSession } from './workflowState';
import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock3, FileImage, FileText, Trash2 } from 'lucide-react';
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
import './history.css';

export default function History() {
  useDocumentTitle('History');

  const [active, setActive] = useState(currentSession);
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
      setSession(null);
      setActive(null);
      clearHistory();
      loadHistory();
      setConfirmClear(false);
      toast.success('History cleared in this browser');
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
    <div className="min-h-dvh bg-[#F7F8FC] dark:bg-[#080A12] flex flex-col items-center justify-start relative overflow-x-hidden font-sans transition-colors duration-300">
      <Navbar />

      <main className="pb-history flex-1 bg-white dark:bg-[#0D101B]/95 p-6 md:p-10 rounded-3xl max-w-4xl w-[calc(100%-2rem)] mx-auto text-center relative z-10 mt-2 mb-16 border border-[#E4E7F2] dark:border-white/[0.08] shadow-[0_12px_40px_-14px_rgba(45,50,90,0.08)] dark:shadow-[0_24px_80px_-15px_rgba(4,6,18,0.68),inset_0_1px_0_0_rgba(255,255,255,0.07)]">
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
            Saved in this browser
          </span>
        </div>

        <h1 className="text-3xl md:text-5xl font-black tracking-tight text-[#2D325A] dark:text-[#F8FAFC] mb-6">
          Recent activity
        </h1>

        {entries.length > 0 && <div className="relative overflow-hidden pb-jewel-card p-6 rounded-2xl mb-8 max-w-md mx-auto text-white">
          <div className="absolute -top-10 -left-10 w-32 h-32 rounded-full bg-[#00E5FF]/15 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full bg-[#FF2E93]/15 blur-2xl pointer-events-none" />
          <span className="relative z-10 text-xs font-mono text-[#C7D4FF] uppercase tracking-wider block mb-1">
            {totalSaved < 0 ? 'Net size increase' : 'Net space saved'}
          </span>
          <div className="relative z-10 text-4xl md:text-5xl font-bold font-mono tabular-nums text-white mb-2 tracking-tight">
            {formatBytes(Math.abs(totalSaved))}
          </div>
          <p className="relative z-10 text-xs font-sans text-[#C7D2FE]">
            Across{' '}
            <span className="font-mono tabular-nums font-bold text-white">
              {stats.count.toLocaleString()}
            </span>{' '}
            file{stats.count === 1 ? '' : 's'} processed
          </p>
        </div>}

        {active ? <section className="pb-live-session">
          <div className="pb-between">
            <div className="min-w-0">
              <h2 className="font-bold">Image workflow · This tab</h2>
              <p className="truncate">{active.source.name}</p>
            </div>
            <Link to="/workflow" className="pb-work-link">Resume workflow</Link>
          </div>
          {active.frames.length > 0 && <div className="pb-frames">
            {active.frames.map((frame, i) =>
              <Link key={frame.name} to="/workflow" aria-current={active.cursor === i ? 'step' : undefined}
                onClick={() => setSession({ ...active, cursor: i })}>{frame.name}<span>{formatBytes(frame.file.size)}</span></Link>)}
          </div>}
          <p>{confirmClear ? 'Clearing history also ends this workflow.' : 'Edits expire when this tab is reloaded or closed.'}</p>
        </section> : entries.length > 0 && <div className="mb-6"><WorkflowLink label="Start an image workflow" /></div>}
        {(entries.length > 0 || active) && (
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-3 pb-3 mb-3 border-b border-[#E4E7F2] dark:border-white/[0.08]">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#616B8D] dark:text-slate-400 font-bold">
              RECENT FILES ({entries.length})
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
              {confirmClear ? 'Confirm clear?' : 'Clear History'}
            </button>
          </div>
        )}

        {entries.length === 0 ? (
          <section className="pb-empty-history">
            {!active && <div className="pb-records" aria-hidden="true">
              <span><FileText size={28} strokeWidth={1.6} /></span>
              <span><FileImage size={28} strokeWidth={1.6} /></span>
              <span><Clock3 size={34} strokeWidth={1.7} /></span>
            </div>}
            <h2>No recent files</h2>
            <p>After you process a file, its name, size and date appear here.
              This browser keeps up to 50 entries. Your files stay on your device.</p>
            {!active && <div className="pb-history-start">
              <Link to="/target-size" className="pb-prism-btn">Open Target Size <ArrowRight size={16} /></Link>
              <WorkflowLink label="Start an image workflow" />
            </div>}
          </section>
        ) : (
          <div className="flex flex-col gap-2.5 text-left max-w-2xl mx-auto">
            {entries.map((entry) => {
              const growth = entry.compressedSize - entry.originalSize;
              const date = new Date(entry.timestamp).toLocaleDateString(undefined, {
                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
              });

              return (
                <div
                  key={entry.id}
                  className="group bg-[#F8FAFC] dark:bg-[#131726] border border-[#E4E7F2] dark:border-white/[0.08] hover:border-[#5668FF]/35 dark:hover:border-white/15 p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs transition-colors"
                >
                  <div className="min-w-0 flex-1 pr-3">
                    <span className="[overflow-wrap:anywhere] block text-xs sm:text-sm font-sans font-semibold text-[#2D325A] dark:text-[#F8FAFC]" title={entry.fileName}>
                      {entry.fileName}
                    </span>
                    <div className="flex items-center flex-wrap gap-2 mt-1">
                      <span className="text-xs font-sans tabular-nums text-[#616B8D] dark:text-slate-400">
                        {date}
                      </span>
                      {entry.tool && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-sans font-medium bg-white dark:bg-[#191E32] text-[#5A628A] dark:text-slate-300 border border-[#E4E7F2] dark:border-white/[0.08]">
                          {entry.tool}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                    <span className="text-[#616B8D] dark:text-slate-400 line-through">{formatBytes(entry.originalSize)}</span>
                    <span className="text-[var(--brand-sapphire)] dark:text-[#b8c5ff] font-bold">→ {formatBytes(entry.compressedSize)}</span>
                    <span className={`px-2 py-1 rounded-lg text-xs font-semibold ${growth > 0
                      ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300'
                      : 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'}`}>
                      {growth === 0 ? 'Same size' : growth > 0 ? '+' + formatBytes(growth) + ' larger' : formatBytes(-growth) + ' saved'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteEntry(entry.id)}
                      aria-label={`Delete ${entry.fileName}`}
                      title="Delete entry"
                      className="w-10 h-10 rounded-lg flex items-center justify-center text-[#616B8D] hover:text-rose-500 hover:bg-rose-500/10  transition-all cursor-pointer"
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
