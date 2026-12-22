import './studio.css';
import { Suspense, lazy, useLayoutEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { motion, MotionConfig } from 'framer-motion';
import ToastViewport from './ToastViewport';
import Home from './Home';
import BottomDock from './BottomDock';
import { ThemeProvider } from './ThemeContext';

const TargetCompressor = lazy(() => import('./TargetCompressor'));
const BulkCompressor = lazy(() => import('./BulkCompressor'));
const Assistant = lazy(() => import('./Assistant'));
const Workflow = lazy(() => import('./Workflow'));
const History = lazy(() => import('./History'));
const FormatConverter = lazy(() => import('./FormatConverter'));
const ImageResizer = lazy(() => import('./ImageResizer'));
const PdfTools = lazy(() => import('./PdfTools'));
const Privacy = lazy(() => import('./Privacy'));
const NotFound = lazy(() => import('./NotFound'));

function LoadingSpinner() {
  return (
    <div className="pb-loading" role="status">
      <span className="pb-wordmark" aria-hidden="true">PB</span>
      <span className="sr-only">Loading PerfectByte</span>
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
  '/workflow',
]);

function MainLayout() {
  const location = useLocation();
  const isToolRoute = TOOL_ROUTE_PATHS.has(location.pathname);
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);

  return (
    <>
      <ToastViewport />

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
            <Route path="/workflow" element={<Workflow />} />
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

      {/* CSS switches between the compact dock and desktop tool links */}
      {isToolRoute && <BottomDock />}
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
