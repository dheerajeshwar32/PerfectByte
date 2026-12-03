import { type ReactNode, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTheme } from './ThemeContext';
import {
  Target,
  Zap,
  FileText,
  Maximize2,
  ArrowLeftRight,
  Sparkles,
  History as HistoryIcon,
  Sun,
  Moon,
  ArrowLeft,
  Lock,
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
  { path: '/assistant', label: 'AI Command', icon: Sparkles },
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
  '/target-size': 'radial-gradient(65% 55% at 92% 6%, rgba(86, 104, 255, 0.08) 0%, transparent 72%)',
  '/bulk-compress': 'radial-gradient(65% 55% at 92% 6%, rgba(13, 148, 136, 0.08) 0%, transparent 72%)',
  '/pdf-tools': 'radial-gradient(65% 55% at 92% 6%, rgba(234, 88, 12, 0.07) 0%, transparent 72%)',
  '/resize': 'radial-gradient(65% 55% at 92% 6%, rgba(225, 29, 72, 0.07) 0%, transparent 72%)',
  '/convert': 'radial-gradient(65% 55% at 92% 6%, rgba(2, 132, 199, 0.08) 0%, transparent 72%)',
  '/assistant': 'radial-gradient(65% 55% at 92% 6%, rgba(139, 92, 246, 0.09) 0%, transparent 72%)',
};

export default function ToolShell({
  canvas,
  inspector,
  title,
  accentColor = 'bg-[#5668FF]',
  badgeText = 'EXACT SIZE LIMIT',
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
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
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
    <div className="min-h-screen pb-24 md:pb-8 relative flex flex-col bg-[#F7F8FC] dark:bg-[#080A12] text-[#2D325A] dark:text-[#F8FAFC] selection:bg-[#5668FF] selection:text-white transition-colors duration-300 w-full max-w-[100vw] overflow-x-hidden mx-auto box-border">
      {/* ─── Subtle Ambient Spectrum & Architectural Dot Matrix ─── */}
      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[95vw] max-w-[1400px] h-[520px] bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(86,104,255,0.08),transparent)] dark:bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(86,104,255,0.16),transparent)]" />
        <div className="absolute top-12 left-[12%] w-[36vw] h-[280px] rounded-full bg-[#00E5FF]/[0.04] dark:bg-[#00E5FF]/[0.05] blur-[120px]" />
        <div className="absolute top-24 right-[10%] w-[36vw] h-[280px] rounded-full bg-[#FF2E93]/[0.03] dark:bg-[#FF2E93]/[0.05] blur-[120px]" />
        <div className="absolute inset-0 pb-dot-matrix opacity-45 dark:opacity-30" />
      </div>

      {/* ─── Unified Collision-Free Top Navigation Header ─── */}
      <header
        className="pwa-header sticky top-0 z-40 w-full h-14 bg-[#FFFFFF]/88 dark:bg-[#0D101B]/92 backdrop-blur-2xl border-b border-[#E4E7F2] dark:border-white/[0.08] transition-colors box-border"
        style={{ boxShadow: 'inset 0 1px 0 0 var(--pb-specular)' }}
      >
        <div className="max-w-[1360px] h-full mx-auto px-3.5 sm:px-6 flex items-center justify-between gap-2 box-border">
          {/* Left: Home Pill + Title + Status */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
            <Link
              to="/"
              aria-label="Back to Home"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F4F6FA] hover:bg-[#EAEFF7] dark:bg-[#191E32] dark:hover:bg-[#212842] text-xs font-semibold text-[#2D325A] dark:text-[#F8FAFC] transition-all border border-[#E4E7F2] dark:border-white/[0.08] shadow-sm shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#5A628A] dark:text-slate-400" />
              <span>Home</span>
            </Link>

            <div className="h-4 w-px bg-[#E4E7F2] dark:bg-white/[0.08] hidden sm:block" />

            <div className="flex items-center gap-1.5 min-w-0">
              <div className={`w-2 h-2 rounded-full ${accentColor} shadow-[0_0_8px_rgba(86,104,255,0.45)] shrink-0`} />
              <span className="text-xs sm:text-sm font-bold text-[#2D325A] dark:text-[#F8FAFC] tracking-tight uppercase font-mono truncate max-w-[115px] lg:max-w-none">
                {title}
              </span>
            </div>
          </div>

          {/* Center: Apple/Raycast Segmented Tool Switcher Pill Dock */}
          <nav
            aria-label="Studio Tools Dock"
            className="hidden md:flex items-center p-1 rounded-full bg-[#F4F6FA] dark:bg-[#131726] border border-[#E4E7F2] dark:border-white/[0.08] backdrop-blur-xl shadow-inner shrink-0"
          >
            {TOOL_TABS.map((tab) => {
              const isActive = normalizedRoute === tab.path;
              const IconComp = tab.icon;
              return (
                <Link
                  key={tab.path}
                  to={tab.path}
                  className={`relative px-2 lg:px-3 py-1.5 rounded-full text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                    isActive
                      ? 'text-[#2D325A] dark:text-white font-semibold'
                      : 'text-[#5A628A] dark:text-slate-400 hover:text-[#2D325A] dark:hover:text-white'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="activeToolPill"
                      className="absolute inset-0 rounded-full bg-white dark:bg-[#191E32] shadow-[0_2px_8px_rgba(45,50,90,0.08)] border border-[#E4E7F2] dark:border-white/15"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    />
                  )}
                  <span className="relative z-10 flex items-center">
                    <IconComp className={`w-3.5 h-3.5 ${isActive ? 'text-[#5668FF] dark:text-[#818EFF]' : ''}`} />
                  </span>
                  <span className="relative z-10">{tab.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: AI Drawer Trigger + History + Theme Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* ⌘J AI Trigger (hidden on mobile, present in bottom dock) */}
            <button
              onClick={() => {
                if (onToggleAiDrawer) {
                  onToggleAiDrawer();
                } else if (location.pathname !== '/assistant') {
                  navigate('/assistant');
                }
              }}
              title="AI Command (⌘J)"
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#F5F3FF] hover:bg-[#EDE9FE] dark:bg-[#191E32] dark:hover:bg-[#212842] text-[#6D28D9] dark:text-[#C4B5FD] border border-[#DDD6FE] dark:border-[#A855F7]/30 text-xs font-semibold font-mono transition-all shadow-sm cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
              <span>AI</span>
              <kbd className="hidden sm:inline-block text-[10px] bg-[#7C3AED]/10 dark:bg-[#A855F7]/20 px-1 rounded font-bold text-[#6D28D9] dark:text-[#DDD6FE]">⌘J</kbd>
            </button>

            {/* History Shortcut */}
            <Link
              to="/history"
              aria-label="View History"
              className="w-8 h-8 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 rounded-full bg-[#F4F6FA] hover:bg-[#EAEFF7] dark:bg-[#191E32] dark:hover:bg-[#212842] text-xs font-semibold text-[#2D325A] dark:text-[#F8FAFC] border border-[#E4E7F2] dark:border-white/[0.08] flex items-center justify-center gap-1.5 transition-all shadow-sm shrink-0"
            >
              <HistoryIcon className="w-3.5 h-3.5 text-[#5A628A] dark:text-slate-400" />
              <span className="hidden sm:inline">History</span>
            </Link>

            {/* Dark Mode Switcher */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              className="w-8 h-8 rounded-full bg-[#F4F6FA] hover:bg-[#EAEFF7] dark:bg-[#191E32] dark:hover:bg-[#212842] text-[#2D325A] dark:text-[#F8FAFC] border border-[#E4E7F2] dark:border-white/[0.08] flex items-center justify-center transition-all shadow-sm cursor-pointer shrink-0"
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
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-3.5 sm:px-5 md:px-8 py-3 sm:py-6 flex flex-col pb-28 md:pb-8 box-border overflow-x-hidden">
        <div
          className="w-full flex-1 p-3 sm:p-4 md:p-8 rounded-2xl md:rounded-3xl border-0 md:border border-[#E4E7F2] dark:border-white/[0.08] bg-transparent md:bg-white/95 md:dark:bg-[#0D101B]/95 shadow-none md:shadow-[0_12px_40px_-14px_rgba(45,50,90,0.08)] dark:md:shadow-[0_24px_80px_-15px_rgba(0,0,0,0.65),inset_0_1px_0_0_rgba(255,255,255,0.07)] backdrop-blur-2xl relative overflow-hidden flex flex-col"
        >
          {/* Subtle Per-Tool Pastel Wash Matching Homepage Card Identity */}
          <div className="hidden md:block absolute inset-0 pointer-events-none" style={{ background: ambientBackground }} />
          {/* Optical Prism Top Specular Hairline */}
          <div className="hidden md:block absolute top-0 inset-x-12 h-[1px] bg-gradient-to-r from-transparent via-[#00E5FF]/45 to-transparent opacity-55 dark:opacity-75 pointer-events-none" />
          <div className="hidden md:block absolute top-0 right-12 left-1/2 h-[1px] bg-gradient-to-r from-[#5668FF]/35 via-[#FF2E93]/40 to-transparent opacity-55 dark:opacity-75 pointer-events-none" />

          {/* Studio Top Sub-Header Bar */}
          <div className="relative z-10 hidden md:flex items-center justify-between pb-4 mb-5 border-b border-[#E4E7F2] dark:border-white/[0.07] text-xs font-mono text-[#5A628A] dark:text-slate-400">
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline pb-prism-text font-bold">PERFECTBYTE STUDIO / </span>
              <span className="text-[#2D325A] dark:text-[#F8FAFC] font-semibold">{title}</span>
              {badgeText && (
                <span className="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full bg-[#F4F6FA] dark:bg-[#191E32] text-[#5668FF] dark:text-[#818EFF] border border-[#E4E7F2] dark:border-white/10">
                  {badgeText}
                </span>
              )}
            </div>
            <div className="hidden sm:flex items-center gap-3 text-[11px] text-[#5A628A] dark:text-slate-400">
              <span className="flex items-center">
                <Lock className="w-3.5 h-3.5 text-[#5668FF] dark:text-[#00E5FF] inline-block mr-1.5 -mt-0.5 shrink-0" />
                100% Private • Processed on your device
              </span>
            </div>
          </div>

          {/* 12-Column Studio Bento Grid */}
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 flex-1 items-stretch">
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
