import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, ArrowUpRight, Mail, X } from 'lucide-react';
import mountain from './assets/alpenglow.webp';
import panorama from './assets/banner.webp';
import './footer.css';

const creator = 'Nagula Dheeraj Eshwar Prudhvi';

function Monogram() {
  return (
    <span className="pb-monogram" aria-hidden="true">
      <svg viewBox="0 0 50 34" fill="none" stroke="currentColor" strokeWidth="4.4">
        <path d="M5 29V5h7a12 12 0 0 1 0 24H5Z" />
        <path d="M28 5h17M28 29h17" />
        <path d="M32 17h11" stroke="#8df4dc" />
      </svg>
    </span>
  );
}

function ContactLinks() {
  return (
    <div className="pb-contacts" role="group" aria-label="Contact Dheeraj">
      <a href="https://www.linkedin.com/in/nagula-dheeraj-eshwar-b297a2320" target="_blank" rel="noopener noreferrer">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
        </svg>
        LinkedIn
      </a>
      <a href="https://github.com/dheerajeshwar32" target="_blank" rel="noopener noreferrer">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" />
        </svg>
        GitHub
      </a>
      <a href="mailto:dheerajeshwarnagula@gmail.com"><Mail aria-hidden="true" /> Email</a>
    </div>
  );
}

function backToTop() {
  document.querySelector<HTMLElement>('.pb-navbar a')?.focus({ preventScroll: true });
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' });
}

export default function Footer() {
  const profile = useRef<HTMLDialogElement>(null);
  const [showProfile, setShowProfile] = useState(false);

  useLayoutEffect(() => {
    if (showProfile) profile.current?.showModal();
  }, [showProfile]);

  return (
    <footer className="pb-footer">
      <div className="pb-footer-inner">
        <div className="pb-horizon">
          <div className="pb-landscape" aria-hidden="true">
            <img src={panorama} width={1500} height={500} alt="" draggable={false} />
            <span /><span /><span />
          </div>
          <span className="pb-footer-brand">Perfect<span>Byte</span></span>
          <button className="pb-maker" type="button" aria-haspopup="dialog" aria-controls="about-me-panel"
            onClick={() => setShowProfile(true)}>
            About me <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="pb-colophon">
          <span className="pb-copyright">© {new Date().getFullYear()} PerfectByte</span>
          <div className="pb-foot-links">
            <Link to="/privacy">Privacy &amp; file processing</Link>
            <a href="https://github.com/dheerajeshwar32/PerfectByte/issues" target="_blank" rel="noopener noreferrer">
              Report an issue <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
          <button className="pb-return" type="button" onClick={backToTop} aria-label="Back to top" title="Back to top">
            <ArrowUp size={17} />
          </button>
        </div>
      </div>

      <dialog className="pb-about" id="about-me-panel" ref={profile} aria-labelledby={showProfile ? 'pb-about-name' : undefined}
        onClose={() => setShowProfile(false)}
        onClick={event => { if (event.target === event.currentTarget) profile.current?.close(); }}>
        {showProfile && <div className="pb-about-sheet">
          <div className="pb-about-cover">
            <img src={mountain} alt="" loading="lazy" />
            <button type="button" aria-label="Close About me" onClick={() => profile.current?.close()}><X size={19} /></button>
          </div>
          <div className="pb-about-content">
            <Monogram />
            <h2 id="pb-about-name">{creator}</h2>
            <p className="pb-education">B.Tech in Computer Science &amp; Engineering (Core)<br />
              <span className="pb-college">Vellore Institute of Technology, </span><span className="pb-college-short">VIT </span>Vellore · Class of 2028</p>
            <p className="pb-note">I built PerfectByte to take the guesswork out of upload limits. You can compare the details at different sizes and keep the original on your device.</p>
            <p className="pb-note">I care as much about how a button feels as I do about the algorithm behind it.</p>
            <div className="pb-signoff">
              <svg viewBox="0 0 130 42" role="img" aria-label="Dheeraj" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 8 9 30M3 16C9 3 33 1 32 12S14 33 5 28C3 25 16 20 24 20M24 30C27 19 39-2 40 4S31 19 28 21C29 21 35 16 34 22S34 29 40 24C49 18 43 15 40 21S39 33 52 23C63 14 51 16 50 24S60 28 65 18L62 27C70 14 69 22 76 18M86 20C83 12 71 23 75 27 78 30 84 20 85 18 76 37 95 20 98 17L91 34C86 45 78 38 89 31 101 24 108 22 117 20M101 11l1-1" />
                <path d="M20 36Q71 29 125 30" strokeWidth="1.1" />
              </svg>
            </div>
            <ContactLinks />
          </div>
        </div>}
      </dialog>
    </footer>
  );
}
