import { Link, useLocation } from 'react-router-dom';
import { Target, Zap, FileText, Maximize2, ArrowLeftRight, Sparkles } from 'lucide-react';

interface DockTab {
  path: string;
  label: string;
  icon: typeof Target;
}

const TABS: DockTab[] = [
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

/**
 * Native iOS Mobile Bottom Tab Dock (< 768px only).
 * Maps over 6 tools: Target Size, Bulk, PDF Studio, Resizer, Convert, AI Command.
 */
export default function BottomDock() {
  const location = useLocation();
  const normalizedPath = ROUTE_ALIASES[location.pathname] ?? location.pathname;

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-50 flex md:hidden items-center justify-around bg-white/90 dark:bg-[#11152B]/92 backdrop-blur-2xl backdrop-saturate-150 border-t border-[#DCE6FA] dark:border-[#252D58] px-1 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(45,50,90,0.08)]"
      aria-label="Mobile Studio Dock"
    >
      {TABS.map((tab) => {
        const isActive = normalizedPath === tab.path;
        const Icon = tab.icon;
        return (
          <Link
            key={tab.path}
            to={tab.path}
            className={`flex flex-col items-center justify-center gap-1 py-1 px-0.5 transition-transform active:scale-95 ${
              isActive
                ? 'text-[#5268FF] font-bold'
                : 'text-[#848DB3] dark:text-[#6E78A3] font-medium hover:text-[#5268FF]'
            }`}
            aria-label={tab.label}
            aria-current={isActive ? 'page' : undefined}
          >
            <div
              className={`flex items-center justify-center transition-colors ${
                isActive
                  ? 'bg-[#EEF2FF] dark:bg-[#1E264D] px-2.5 py-0.5 rounded-full text-[#5268FF]'
                  : 'p-0.5'
              }`}
            >
              <Icon className="w-4 h-4" />
            </div>
            <span className="text-[9.5px] sm:text-[10px] tracking-tight truncate max-w-[54px]">
              {tab.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
