import { useState } from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  const [showAbout, setShowAbout] = useState(false);

  return (
    <footer className="w-full mt-auto z-40 relative">
      {/* Gradient fade from page → footer */}
      <div className="h-24 md:h-32 bg-gradient-to-b from-transparent to-[#F7F8FC] dark:to-[#080A12] pointer-events-none"></div>

      {/* Main footer body */}
      <div className="bg-[#F7F8FC] dark:bg-[#080A12] border-t border-[#E4E7F2] dark:border-white/[0.06] relative overflow-hidden transition-colors duration-300">
        {/* Subtle ambient prism glow */}
        <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full bg-[#00E5FF]/[0.05] dark:bg-[#00E5FF]/[0.06] blur-[120px] pointer-events-none"></div>
        <div className="absolute bottom-0 right-1/4 w-64 h-64 rounded-full bg-[#FF2E93]/[0.05] dark:bg-[#FF2E93]/[0.06] blur-[100px] pointer-events-none"></div>

        <div className="max-w-7xl mx-auto px-6 md:px-12 py-12 md:py-16 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-8">

            {/* Column 1: Brand Summary + About Me Toggle */}
            <div className="md:col-span-5 flex flex-col">
              <div className="mb-5 space-y-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="text-xl font-extrabold tracking-tight text-[#5668FF] dark:text-[#818EFF] leading-none"
                    style={{
                      fontFamily: "'Montserrat', var(--font-sans)",
                      textShadow: '-1px 0px 0px #00FFFF, 1px 0px 0px #FF00FF',
                    }}
                  >
                    PB
                  </span>
                  <span className="text-sm font-bold tracking-tight text-[#2D325A] dark:text-[#F8FAFC] font-sans">
                    PerfectByte
                  </span>
                </div>
                <p className="text-sm text-slate-500 dark:text-slate-400 font-light leading-relaxed max-w-sm">
                  Client-side precision workbench for strict file limits, lossless PDF operations, and on-device transcoding.
                </p>
              </div>

              <button
                onClick={() => setShowAbout(!showAbout)}
                aria-expanded={showAbout}
                aria-controls="about-me-panel"
                className="group flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-white/90 mb-2 tracking-tight hover:text-[#5668FF] dark:hover:text-[#7888FF] transition-colors duration-200 w-fit text-left focus:outline-none cursor-pointer"
              >
                About Me
                <svg
                  className={`w-4 h-4 transition-transform duration-300 ease-out ${showAbout ? 'rotate-180 text-[#5668FF] dark:text-[#7888FF]' : 'text-slate-400 dark:text-slate-500 group-hover:text-[#5668FF] dark:group-hover:text-[#7888FF]'}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
                </svg>
              </button>

              <div
                id="about-me-panel"
                className={`grid transition-all duration-500 ease-in-out ${showAbout ? 'grid-rows-[1fr] opacity-100 mt-2' : 'grid-rows-[0fr] opacity-0 mt-0'}`}
              >
                <div className="overflow-hidden">
                  <div className="bg-white/70 dark:bg-white/[0.04] backdrop-blur-sm rounded-2xl p-5 border border-slate-200/60 dark:border-white/[0.06] shadow-sm">
                    <h3 className="text-base font-semibold text-[#1E2448] dark:text-white/90 mb-1">
                      Nagula Dheeraj Eshwar Prudhvi
                    </h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400/80 mb-3">
                      B.Tech Computer Science &amp; Engineering (Core) &apos;28
                      <br />
                      Vellore Institute of Technology (VIT), Vellore
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-400 font-light leading-relaxed max-w-sm">
                      Engineering high-performance web systems and writing efficient algorithms. I care about speed, architecture, and zero-compromise code.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Column 2: Connect */}
            <div className="md:col-span-3 md:col-start-7 flex flex-col">
              <h2 className="text-[11px] font-semibold text-slate-400 dark:text-white/70 mb-5 uppercase tracking-[0.2em]">
                Connect
              </h2>
              <ul className="flex flex-col gap-3.5">
                <li>
                  <a
                    href="https://www.linkedin.com/in/nagula-dheeraj-eshwar-b297a2320"
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center gap-3 text-sm text-slate-600 dark:text-slate-400 hover:text-[#5668FF] dark:hover:text-[#7888FF] transition-colors duration-200"
                  >
                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.06] shadow-sm flex items-center justify-center group-hover:bg-[#5668FF]/10 group-hover:border-[#5668FF]/20 group-hover:text-[#5668FF] transition-colors duration-200 text-slate-600 dark:text-slate-300">
                      <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                      </svg>
                    </div>
                    <span>LinkedIn</span>
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/dheerajeshwar32"
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center gap-3 text-sm text-slate-600 dark:text-slate-400 hover:text-[#1E2448] dark:hover:text-white transition-colors duration-200"
                  >
                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.06] shadow-sm flex items-center justify-center group-hover:bg-[#2D325A]/10 dark:group-hover:bg-white/10 group-hover:border-[#2D325A]/20 dark:group-hover:border-white/15 transition-colors duration-200 text-slate-600 dark:text-slate-300">
                      <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                        <path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <span>GitHub</span>
                  </a>
                </li>
                <li>
                  <a
                    href="mailto:dheerajeshwarnagula@gmail.com"
                    className="group flex items-center gap-3 text-sm text-slate-600 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors duration-200"
                  >
                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.06] shadow-sm flex items-center justify-center group-hover:bg-rose-500/10 group-hover:border-rose-500/20 group-hover:text-rose-500 transition-colors duration-200 text-slate-600 dark:text-slate-300">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
                      </svg>
                    </div>
                    <span>Email</span>
                  </a>
                </li>
              </ul>
            </div>

            {/* Column 3: Feedback */}
            <div className="md:col-span-3 md:col-start-10 flex flex-col">
              <h2 className="text-[11px] font-semibold text-slate-400 dark:text-white/70 mb-5 uppercase tracking-[0.2em]">
                Feedback
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 font-light leading-relaxed mb-5">
                Found a bug or need custom limits? Open a ticket on GitHub.
              </p>

              <a
                href="https://github.com/dheerajeshwar32/PerfectByte/issues"
                target="_blank"
                rel="noreferrer"
                className="group inline-flex items-center justify-center gap-2.5 px-5 py-2.5 bg-white/80 dark:bg-white/[0.06] backdrop-blur-sm text-slate-800 dark:text-white/80 text-sm font-semibold rounded-xl border border-slate-200/80 dark:border-white/[0.08] hover:bg-[#5668FF]/10 dark:hover:bg-[#5668FF]/20 hover:border-[#5668FF]/30 hover:text-[#5668FF] dark:hover:text-white transition-colors duration-200 w-fit shadow-sm"
              >
                <span>Report Issue</span>
                <svg className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path>
                </svg>
              </a>
            </div>

          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="border-t border-slate-200/60 dark:border-white/[0.04]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-center">
            <div className="flex items-center gap-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span
                className="text-base font-semibold text-[#5668FF] dark:text-[#7888FF] leading-none"
                style={{
                  fontFamily: "'Montserrat', sans-serif",
                  textShadow: '-1px 0px 0px rgba(0,255,255,0.4), 1px 0px 0px rgba(255,0,255,0.4)'
                }}
              >
                PB
              </span>
              <span>PerfectByte © {new Date().getFullYear()}</span>
            </div>
            <div className="text-[11px] font-medium text-[#848DB3] whitespace-nowrap">
              <Link to="/privacy" className="hover:text-[#5668FF] dark:hover:text-[#7888FF] transition-colors">
                100% Private On-Device Processing • Privacy Policy
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
