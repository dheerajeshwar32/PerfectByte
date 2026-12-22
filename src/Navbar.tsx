import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Clock3, Moon, Sun } from 'lucide-react';
import CommandPalette from './components/CommandPalette';
import Logo from './Logo';
import { useTheme } from './ThemeContext';

export default function Navbar() {
  const { pathname } = useLocation();
  const { isDark, toggleTheme } = useTheme();
  const home = pathname === '/';
  return (
    <nav className="pb-navbar" aria-label={home ? 'Home' : 'Navigation'}>
      {home ? <Logo /> : (
        <Link to="/" aria-label="Back to Home" className="pb-nav-home">
          <ArrowLeft size={16} /> <span className="pb-wordmark">PB</span>
        </Link>
      )}
      <div className="pb-nav-actions">
        <CommandPalette />
        <Link to="/history" aria-label="History" title="History" aria-current={pathname === '/history' ? 'page' : undefined}
          className="group">
          <Clock3 size={16} className="pb-history-clock" /> <span>History</span>
        </Link>
        <button type="button" aria-label="Toggle Dark Mode" aria-pressed={isDark}
          title={isDark ? 'Use light theme' : 'Use dark theme'} onClick={toggleTheme}>
          {isDark ? <Sun size={17} className="text-amber-300" /> : <Moon size={17} className="text-indigo-600" />}
        </button>
      </div>
    </nav>
  );
}
