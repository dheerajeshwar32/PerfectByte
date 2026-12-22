import type { ComponentType } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Target, Zap, FileText, Maximize2, ArrowLeftRight } from 'lucide-react';
import PerfectByteAiIcon from './components/PerfectByteAiIcon';

interface DockTab {
  path: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

const TABS: DockTab[] = [
  { path: '/target-size', label: 'Target Size', icon: Target },
  { path: '/bulk-compress', label: 'Bulk', icon: Zap },
  { path: '/pdf-tools', label: 'PDF Studio', icon: FileText },
  { path: '/resize', label: 'Resizer', icon: Maximize2 },
  { path: '/convert', label: 'Convert', icon: ArrowLeftRight },
  { path: '/assistant', label: 'AI', icon: PerfectByteAiIcon },
];

const ROUTE_ALIASES: Record<string, string> = {
  '/compress': '/target-size',
  '/bulk': '/bulk-compress',
  '/pdf': '/pdf-tools',
};

/**
 * Compact tool navigation below 1024px.
 * Maps over 6 tools: Target Size, Bulk, PDF Studio, Resizer, Convert, AI Command.
 */
export default function BottomDock() {
  const location = useLocation();
  const normalizedPath = ROUTE_ALIASES[location.pathname] ?? location.pathname;

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-50 grid grid-cols-6 lg:hidden items-center bg-white/95 dark:bg-[#0D101B]/95 backdrop-blur-2xl backdrop-saturate-150 border-t border-[#E4E7F2] dark:border-white/[0.08] px-1 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(45,50,90,0.06)]"
      aria-label="Mobile Studio Dock"
    >
      {TABS.map((tab) => {
        const isActive = normalizedPath === tab.path;
        const Icon = tab.icon;
        return (
          <Link
            key={tab.path}
            to={tab.path}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 py-1 transition-transform active:scale-95 ${
              isActive
                ? 'text-[#3F51D8] dark:text-[#A9B5FF] font-bold'
                : 'text-[#616B8D] dark:text-slate-400 font-medium hover:text-[#2D325A] dark:hover:text-white'
            }`}
            aria-label={tab.label}
            aria-current={isActive ? 'page' : undefined}
          >
            <div
              className={`flex items-center justify-center transition-colors ${
                isActive
                  ? 'bg-[#EEF1FF] dark:bg-[#191E32] border border-[#5668FF]/25 px-2.5 py-0.5 rounded-full text-[#5668FF] dark:text-[#818EFF]'
                  : 'p-0.5'
              }`}
            >
              <Icon className="w-4 h-4" />
            </div>
            <span className="text-[10px] min-[380px]:text-[11px] sm:text-xs tracking-tight text-center">
              <span className="min-[380px]:hidden">{tab.label === 'Target Size' ? 'Target' : tab.label === 'PDF Studio' ? 'PDF' : tab.label}</span>
              <span className="hidden min-[380px]:inline">{tab.label}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
