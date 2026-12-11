import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Navbar from './Navbar';
import Footer from './Footer';
import { useDocumentTitle } from './useDocumentTitle';

export default function NotFound() {
  useDocumentTitle('404 - Page Not Found');

  return (
    <div className="min-h-dvh pb-canvas flex flex-col items-center justify-start pt-20 md:pt-24 relative overflow-x-hidden font-sans transition-colors duration-200">
      <Navbar />

      <main
        className="flex-1 flex flex-col items-center justify-center pb-panel p-8 md:p-14 rounded-3xl max-w-xl w-[calc(100%-2rem)] mx-auto text-center relative z-10 mt-6 mb-16 border border-[var(--pb-border)]"
        style={{ boxShadow: 'inset 0 1px 0 0 var(--pb-specular)' }}
      >
        <span className="text-7xl md:text-8xl font-black font-mono chromatic-accent leading-none mb-3">
          404
        </span>
        <h1
          className="text-xl md:text-2xl font-bold tracking-[-0.02em] mb-2"
          style={{ color: 'var(--ink-primary)' }}
        >
          Destination Unreachable
        </h1>
        <p
          className="text-xs md:text-sm max-w-sm mb-6 leading-relaxed"
          style={{ color: 'var(--ink-secondary)' }}
        >
          The requested route is not available. Precision client-side tools remain ready in the workspace.
        </p>

        <Link
          to="/"
          className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-sans text-sm font-semibold pb-btn-secondary transition-all"
        >
          <ArrowLeft
            size={14}
            strokeWidth={1.75}
            aria-hidden="true"
            className="transition-transform duration-150 group-hover:-translate-x-0.5"
            style={{ color: 'var(--brand-sapphire)' }}
          />
          <span>Return to Studio</span>
        </Link>
      </main>

      <Footer />
    </div>
  );
}
