import { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Link } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { motion, MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import Home from './Home';
import BottomDock from './BottomDock';
import { useIsMobile } from './usePWA';
import { ThemeProvider, useTheme } from './ThemeContext';

const TargetCompressor = lazy(() => import('./TargetCompressor'));
const BulkCompressor = lazy(() => import('./BulkCompressor'));
const Assistant = lazy(() => import('./Assistant'));
const History = lazy(() => import('./History'));
const FormatConverter = lazy(() => import('./FormatConverter'));
const ImageResizer = lazy(() => import('./ImageResizer'));
const PdfTools = lazy(() => import('./PdfTools'));
const Privacy = lazy(() => import('./Privacy'));
const NotFound = lazy(() => import('./NotFound'));

function LoadingSpinner() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#F7F8FC] dark:bg-[#080A12] transition-colors">
      <div className="w-8 h-8 border-4 border-slate-300 dark:border-white/10 border-t-[#5668FF] rounded-full animate-spin" />
    </div>
  );
}

const TOOL_ROUTE_PATHS = new Set([
  '/target-size',
  '/compress',
  '/bulk-compress',
  '/bulk',
  '/pdf-tools',
  '/pdf',
  '/resize',
  '/convert',
  '/assistant',
]);

function MainLayout() {
  const location = useLocation();
  const isMobile = useIsMobile();
  const { isDark, toggleTheme } = useTheme();
  const isToolRoute = TOOL_ROUTE_PATHS.has(location.pathname);
  const isHistoryRoute = location.pathname === '/history';

  return (
    <>
      <Toaster position="bottom-right" theme={isDark ? 'dark' : 'light'} richColors />

      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.15, ease: 'easeInOut' }}
      >
        <Suspense fallback={<LoadingSpinner />}>
          <Routes location={location}>
            <Route path="/" element={<Home />} />
            <Route path="/target-size" element={<TargetCompressor />} />
            <Route path="/compress" element={<TargetCompressor />} />
            <Route path="/bulk-compress" element={<BulkCompressor />} />
            <Route path="/bulk" element={<BulkCompressor />} />
            <Route path="/assistant" element={<Assistant />} />
            <Route path="/history" element={<History />} />
            <Route path="/convert" element={<FormatConverter />} />
            <Route path="/resize" element={<ImageResizer />} />
            <Route path="/pdf-tools" element={<PdfTools />} />
            <Route path="/pdf" element={<PdfTools />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </motion.div>

      {/* Floating Dark Mode Switcher & History Shortcut ONLY on landing / static pages.
          On tool pages, ToolShell provides a unified, collision-free top bar. */}
      {!isToolRoute && (
        <div className="fixed top-3 right-3 sm:top-4 sm:right-4 md:top-6 md:right-10 flex items-center gap-2 z-[60]">
          <Link
            to="/history"
            aria-label="History"
            aria-current={isHistoryRoute ? 'page' : undefined}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-full backdrop-blur-xl border shadow-sm flex items-center gap-1.5 text-xs transition-all ${
              isHistoryRoute
                ? 'bg-white dark:bg-[#191E32] text-[#2D325A] dark:text-white font-semibold border-[#5668FF]/45 dark:border-white/20 shadow-[0_2px_8px_rgba(45,50,90,0.08)]'
                : 'bg-white/85 dark:bg-[#131726]/85 border-[#E4E7F2] dark:border-white/10 font-semibold text-[#2D325A] dark:text-slate-200 hover:border-[#5668FF]/50 hover:scale-105 active:scale-95'
            }`}
          >
            <svg
              className={`w-3.5 h-3.5 ${
                isHistoryRoute ? 'text-[#5668FF] dark:text-[#818EFF]' : 'text-slate-500 dark:text-slate-400'
              }`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="hidden sm:inline">History</span>
          </Link>
          <button
            onClick={toggleTheme}
            className="p-1.5 sm:p-2 rounded-full bg-white/85 dark:bg-[#131726]/85 backdrop-blur-xl border border-[#E4E7F2] dark:border-white/10 shadow-sm text-[#2D325A] dark:text-slate-200 hover:border-[#5668FF]/50 hover:scale-105 active:scale-95 transition-all"
            aria-label="Toggle Dark Mode"
          >
            {isDark ? (
              <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            ) : (
              <svg className="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            )}
          </button>
        </div>
      )}

      {/* 4-Tab Bottom Dock: active on mobile during workbench sessions */}
      {isMobile && isToolRoute && <BottomDock />}
    </>
  );
}

const isLocalPreviewHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

export default function App() {
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <Router>
          <MainLayout />
          {!isLocalPreviewHost && <Analytics />}
        </Router>
      </MotionConfig>
    </ThemeProvider>
  );
}
