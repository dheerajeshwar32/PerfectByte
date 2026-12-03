import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function Navbar() {
  return (
    <nav aria-label="Navigation">
      <Link
        to="/"
        aria-label="Back to Tools"
        className="group fixed top-5 left-5 md:top-6 md:left-6 z-50 flex items-center gap-2 pb-btn-secondary backdrop-blur-md px-4 py-2 rounded-full text-xs font-semibold"
      >
        <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
        <span className="tracking-wide">BACK TO TOOLS</span>
      </Link>
    </nav>
  );
}
