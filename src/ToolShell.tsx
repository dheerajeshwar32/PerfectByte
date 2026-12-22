import CommandPalette from './components/CommandPalette';
import { type ReactNode, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTheme } from './ThemeContext';
import PerfectByteAiIcon from './components/PerfectByteAiIcon';
import StudioWorkspaceHeader from './components/StudioWorkspaceHeader';
import {
  Target,
  Zap,
  FileText,
  Maximize2,
  ArrowLeftRight,
  Clock3,
  Sun,
  Moon,
  ArrowLeft,
} from 'lucide-react';

interface ToolShellProps {
  /** Content for the interactive left stage (7 columns on desktop) */
  canvas: ReactNode;
  /** Content for the precision inspector console (5 columns on desktop) */
  inspector: ReactNode;
  /** Tool title shown in the header */
  title: string;
  /** Optional accent color class for the title dot */
  accentColor?: string;
  /** Optional badge in the header (e.g. EXACT SIZE LIMIT) */
  badgeText?: string;
  /** Optional privacy notice shown on the right of the studio breadcrumb */
  privacyText?: string;
  /** Optional bottom drawer for AI Assistant in inspector */
  aiDrawer?: ReactNode;
  /** Optional callback to toggle inline AI drawer */
  onToggleAiDrawer?: () => void;
  /** Optional boolean for whether AI drawer is open */
  isAiDrawerOpen?: boolean;
}

const TOOL_TABS = [
  { path: '/target-size', label: 'Target Size', icon: Target },
  { path: '/bulk-compress', label: 'Bulk', icon: Zap },
  { path: '/pdf-tools', label: 'PDF Studio', icon: FileText },
  { path: '/resize', label: 'Resizer', icon: Maximize2 },
  { path: '/convert', label: 'Convert', icon: ArrowLeftRight },
  { path: '/assistant', label: 'AI Command', icon: PerfectByteAiIcon },
];

const ROUTE_ALIASES: Record<string, string> = {
  '/compress': '/target-size',
  '/bulk': '/bulk-compress',
  '/pdf': '/pdf-tools',
};

function normalizeToolRoute(pathname: string): string {
  return ROUTE_ALIASES[pathname] ?? pathname;
}

const TOOL_AMBIENT_TINTS: Record<string, string> = {
  '/target-size': 'radial-gradient(65% 55% at 92% 6%, rgba(86, 104, 255, 0.11) 0%, transparent 72%)',
  '/bulk-compress': 'radial-gradient(65% 55% at 92% 6%, rgba(16, 201, 162, 0.11) 0%, transparent 72%)',
  '/pdf-tools': 'radial-gradient(65% 55% at 92% 6%, rgba(255, 128, 103, 0.10) 0%, transparent 72%)',
  '/resize': 'radial-gradient(65% 55% at 92% 6%, rgba(165, 121, 250, 0.13) 0%, transparent 72%)',
  '/convert': 'radial-gradient(65% 55% at 92% 6%, rgba(35, 190, 233, 0.11) 0%, transparent 72%)',
  '/assistant': 'radial-gradient(65% 55% at 92% 6%, rgba(236, 185, 72, 0.18) 0%, transparent 72%)',
  '/workflow': 'radial-gradient(65% 55% at 92% 6%, rgba(117, 113, 253, 0.12) 0%, transparent 72%)',
};

export default function ToolShell({
  canvas,
  inspector,
  title,
  badgeText = 'Exact size limit',
  privacyText = 'Files processed on this device',
  aiDrawer,
  onToggleAiDrawer,
}: ToolShellProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const normalizedRoute = normalizeToolRoute(location.pathname);
  const ambientBackground = TOOL_AMBIENT_TINTS[normalizedRoute] ?? TOOL_AMBIENT_TINTS['/target-size'];

  // Global ⌘J shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!document.querySelector('dialog[open]') && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        if (onToggleAiDrawer) {
          onToggleAiDrawer();
        } else if (location.pathname !== '/assistant') {
          navigate('/assistant');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onToggleAiDrawer, navigate, location.pathname]);

  return (
    <div data-tool={normalizedRoute} className="pb-studio min-h-screen relative flex flex-col bg-[#F7F8FC] dark:bg-[#080A12] text-[#2D325A] dark:text-[#F8FAFC] selection:bg-[#5668FF] selection:text-white transition-colors duration-300 w-full max-w-[100vw] overflow-x-clip mx-auto box-border">
      {/* ─── Subtle Ambient Spectrum & Architectural Dot Matrix ─── */}
      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[95vw] max-w-[1400px] h-[520px] bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(86,104,255,0.08),transparent)] dark:bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(86,104,255,0.16),transparent)]" />
        <div className="absolute top-12 left-[12%] w-[36vw] h-[280px] rounded-full bg-[#00E5FF]/[0.04] dark:bg-[#00E5FF]/[0.05] blur-[120px]" />
        <div className="absolute top-24 right-[10%] w-[36vw] h-[280px] rounded-full bg-[#FF2E93]/[0.03] dark:bg-[#FF2E93]/[0.05] blur-[120px]" />
        <div className="absolute inset-0 pb-dot-matrix opacity-45 dark:opacity-30" />
      </div>

      {/* ─── Unified Collision-Free Top Navigation Header ─── */}
      <header
        className="pwa-header sticky top-0 z-40 w-full h-14 bg-white/[.94] dark:bg-[#0D101B]/[.94] backdrop-blur-2xl border-b border-[#E4E7F2] dark:border-white/[0.08] transition-colors box-border"
        style={{ boxShadow: 'inset 0 1px 0 0 var(--pb-specular)' }}
      >
        <div className="max-w-[1360px] h-full mx-auto px-3 sm:px-6 grid grid-cols-[auto_minmax(0,1fr)_auto] lg:grid-cols-[1fr_auto_1fr] items-center gap-2 box-border">
          {/* Left: Compact Chromatic PB Anchor + Back Chevron */}
          <div className="flex items-center gap-2 shrink-0 min-w-0">
            <Link
              to="/"
              state={{ returnCard: normalizedRoute }}
              aria-label="Back to Home"
              title="Back to Home"
              className="group inline-flex h-10 items-center justify-center gap-2 px-4 rounded-full bg-[var(--pb-surface)] border border-[var(--pb-border)] shadow-[0_2px_6px_#16224208] hover:bg-[var(--pb-control)] hover:border-[var(--hairline-sapphire)] hover:shadow-[0_6px_18px_-6px_rgba(86,104,255,0.20)] active:scale-[0.96] transition-all duration-200 shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--ink-secondary)] group-hover:text-[var(--brand-sapphire)] transition-all duration-200 group-hover:-translate-x-0.5" />
              <span
                className="text-[15px] font-extrabold tracking-tighter leading-none text-[#5668FF] dark:text-[#818EFF]"
                style={{
                  fontFamily: "'Montserrat', var(--font-sans)",
                  textShadow: '-1px 0px 0px #00FFFF, 1px 0px 0px #FF00FF',
                }}
              >
                PB
              </span>
            </Link>
          </div>

          <h1 className="text-center text-[13px] sm:text-base font-bold tracking-tight leading-tight lg:hidden">{title}</h1>
          <nav
            aria-label="Studio Tools Dock"
            className="hidden lg:flex items-center p-1 rounded-full bg-[#F4F6FA] dark:bg-[#131726] border border-[#E4E7F2] dark:border-white/[0.08] backdrop-blur-xl shadow-inner shrink-0"
          >
            {TOOL_TABS.map((tab) => {
              const isActive = normalizedRoute === tab.path;
              const IconComp = tab.icon;
              return (
                <Link
                  key={tab.path}
                  to={tab.path}
                  aria-current={isActive ? 'page' : undefined}
                  title={tab.path === '/assistant' ? 'AI Command (Ctrl / ⌘ J)' : undefined}
                  className={`relative px-2 lg:px-3 py-1.5 rounded-full text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                    isActive
                      ? 'text-[#2D325A] dark:text-white font-semibold'
                      : 'text-[#5A628A] dark:text-slate-400 hover:text-[#2D325A] dark:hover:text-white'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="activeToolPill"
                      className="pb-active-tab-pill absolute inset-0 rounded-full bg-white dark:bg-[#191E32] shadow-[0_2px_10px_rgba(45,50,90,0.09)] border border-[#E4E7F2] dark:border-white/15 overflow-hidden"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    >
                      <span className="pb-active-tab-edge" aria-hidden="true" />
                    </motion.div>
                  )}
                  <span className="relative z-10 flex items-center">
                    <IconComp
                      className={`w-3.5 h-3.5 transition-colors ${
                        isActive ? 'pb-active-tab-icon' : tab.path === '/assistant' ? 'text-amber-600/80 dark:text-amber-300/80' : ''
                      }`}
                    />
                  </span>
                  <span className="relative z-10">{tab.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center justify-end gap-1.5 sm:gap-2">
            <CommandPalette />
            <Link
              to="/history"
              aria-label="View History"
              className="group h-10 w-10 sm:w-auto sm:px-3.5 rounded-full bg-[var(--pb-surface)] border border-[var(--pb-border)] text-[var(--ink-primary)] text-[13px] font-semibold flex items-center justify-center gap-1.5 shrink-0 shadow-[0_2px_6px_#16224208] hover:bg-[var(--pb-control)] hover:text-[var(--brand-sapphire)] hover:border-[var(--hairline-sapphire)] hover:shadow-[0_6px_18px_-6px_rgba(86,104,255,0.20)] active:scale-[0.96] transition-all duration-200"
            >
              <Clock3 className="w-4 h-4 text-[var(--ink-secondary)] group-hover:text-[var(--brand-sapphire)] transition-transform duration-700 ease-in-out group-hover:rotate-[360deg] group-focus-visible:rotate-[360deg] motion-reduce:transition-none motion-reduce:group-hover:rotate-0" />
              <span className="hidden sm:inline">History</span>
            </Link>

            {/* Dark Mode Switcher */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              aria-pressed={isDark}
              className="w-10 h-10 rounded-full bg-[var(--pb-surface)] border border-[var(--pb-border)] flex items-center justify-center cursor-pointer shrink-0 shadow-[0_2px_6px_#16224208] hover:bg-[var(--pb-control)] hover:border-[var(--hairline-sapphire)] hover:shadow-[0_6px_18px_-6px_rgba(86,104,255,0.20)] active:scale-[0.96] transition-all duration-200"
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-[#5668FF]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* ─── Main Studio Stage (Centered 12-Column Glassmorphic Bento Frame) ─── */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-4 lg:py-6 flex flex-col pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-8 box-border">
        <div
          className="w-full rounded-2xl md:rounded-3xl border-0 md:border border-[#E4E7F2] dark:border-white/[0.08] bg-transparent md:bg-white/95 md:dark:bg-[#0D101B]/95 shadow-none md:shadow-[0_12px_40px_-14px_rgba(45,50,90,0.08)] dark:md:shadow-[0_24px_80px_-15px_rgba(4,6,18,0.68),inset_0_1px_0_0_rgba(255,255,255,0.07)] backdrop-blur-2xl relative overflow-clip flex flex-col"
        >
          {/* Subtle Per-Tool Pastel Wash Matching Homepage Card Identity */}
          <div className="hidden md:block absolute inset-0 pointer-events-none" style={{ background: ambientBackground }} />
          {/* Optical Prism Top Specular Hairline */}
          <div className="hidden md:block pb-frame-hairline absolute top-0 inset-x-10 h-[1px] pointer-events-none" />

          <StudioWorkspaceHeader
            title={title}
            descriptor={badgeText}
            privacyText={privacyText}
          />

          {/* 12-Column Studio Bento Grid */}
          <div className="relative z-10 md:p-5 lg:p-6 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-7 flex-1 items-stretch">
            {/* Left 7 Columns: Interactive Canvas / Stage */}
            <section className="lg:col-span-7 flex flex-col w-full min-w-0" aria-label="Interactive Canvas">
              {canvas}
            </section>

            {/* Right 5 Columns: Precision Inspector Console */}
            <aside className="lg:col-span-5 flex flex-col justify-between w-full min-w-0 space-y-4" aria-label="Inspector Controls">
              <div className="space-y-4 flex-1">
                {inspector}
              </div>
              {aiDrawer && (
                <div className="pt-2 shrink-0">
                  {aiDrawer}
                </div>
              )}
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}
