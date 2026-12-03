import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function Navbar() {
  return (
    <nav aria-label="Navigation">
      <Link
        to="/"
        aria-label="Back to Tools"
        className="group fixed top-5 left-5 md:top-6 md:left-6 z-50 flex items-center gap-2 text-[#2D325A] dark:text-[#F8FAFC] bg-white/95 dark:bg-[#131726]/90 backdrop-blur-md border border-[#E4E7F2] dark:border-white/10 hover:border-[#5668FF] px-4 py-2 rounded-full text-xs font-semibold shadow-sm transition active:scale-95"
      >
        <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
        <span className="tracking-wide">BACK TO TOOLS</span>
      </Link>
    </nav>
  );
}
