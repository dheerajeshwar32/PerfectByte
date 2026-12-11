import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function Navbar() {
  return (
    <nav aria-label="Navigation">
      <Link
        to="/"
        aria-label="Back to Home"
        title="Back to Studio"
        className="group fixed top-3 left-3 sm:top-4 sm:left-4 md:top-6 md:left-10 z-[60] inline-flex items-center gap-2 px-3 py-1.5 rounded-full pb-btn-secondary backdrop-blur-xl shadow-sm shrink-0"
      >
        <ArrowLeft className="w-3.5 h-3.5 text-[#5A628A] dark:text-slate-300 transition-transform duration-200 group-hover:-translate-x-0.5" />
        <span
          className="text-sm font-extrabold tracking-tighter leading-none text-[#5668FF] dark:text-[#818EFF]"
          style={{
            fontFamily: "'Montserrat', var(--font-sans)",
            textShadow: '-1px 0px 0px #00FFFF, 1px 0px 0px #FF00FF',
          }}
        >
          PB
        </span>
      </Link>
    </nav>
  );
}
