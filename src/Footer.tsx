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
              <svg viewBox="17 3 175 78" role="img" aria-label="N. Dh. j" fill="currentColor">
                <path d="M22.5 59.9L24.1 56.2L25.3 52.2L26.5 47.9L27.9 43.5L29.3 38.9L30.8 34.3L32.4 29.7L34.1 25.1L35.6 20.5L36.8 15.9Q36.7 15.5 36.4 15.7L34.1 19.9L32.3 24.4L30.7 29L29.1 33.7L27.5 38.3L26.1 42.9L24.7 47.4L23.4 51.7L22.4 55.8L21.9 59.7Q22.1 60.2 22.5 59.9ZM32.1 20L32.1 21L32.2 21.9L32.6 22.6L33 23.3L33.5 24.1L34 25L34.4 26L35 27.2L35.5 28.5L36.1 29.9L37.1 32.7L38.2 35.5L39.3 38.3L40.3 41.2L41.4 44L42.4 46.8L43.5 49.6L44.5 52.4L45.7 55.1L47.3 57.7Q48.9 58.5 49.5 56.7L48.9 53.8L48 51.1L46.9 48.3L45.9 45.5L44.8 42.7L43.8 39.9L42.7 37L41.7 34.2L40.6 31.4L39.5 28.5L38.9 27.1L38.4 25.7L37.8 24.5L37.3 23.4L36.7 22.3L36.2 21.4L35.6 20.5L35 19.7L34 19.3L32.9 19.2Q32.1 19.2 32.1 20ZM48.5 57.2L50.3 53.3L52 49.1L53.7 44.8L55.5 40.4L57.3 36L59.1 31.6L60.9 27.2L62.6 22.8L64 18.4L65.1 14.1Q65 13.8 64.7 13.9L62.9 18L61.1 22.2L59.4 26.6L57.6 31L55.8 35.4L54 39.8L52.2 44.2L50.5 48.5L48.8 52.7L47.5 56.8Q47.8 57.6 48.5 57.2ZM96.8 15.7L94.8 18.9L93.7 22.7L92.4 26.8L91.1 31.1L89.6 35.5L88.1 39.9L86.6 44.3L85.1 48.6L83.7 52.8L82.9 57.1Q83 57.6 83.5 57.3L85.9 53.7L87.6 49.6L89.2 45.2L90.8 40.8L92.3 36.3L93.7 31.9L95.1 27.6L96.4 23.5L97.5 19.7L97.6 15.9Q97.3 15.3 96.8 15.7ZM79.1 22.1L79.6 21.2L80.4 20.4L81.3 19.6L82.4 18.8L83.9 18.4L85.5 18L87.3 17.9L89.2 17.9L91.1 18.1L93.2 18.6L95.2 19.2L97.2 20.1L99.6 21.5L101.9 23L103.9 24.7L105.8 26.6L107.5 28.6L108.8 30.7L110 32.9L110.8 35.1L111.4 37.4L111.7 39.7L111.6 42L111.3 44.3L110.7 46.4L109.7 48.5L108.5 50.5L107 52.5L105.1 54.4L103 56.1L100.6 57.7L98 59L95.1 60L92 60.8L88.7 61.3L85.3 61.6L83.5 61.7L81.9 61.5L80.6 61.2L79.7 60.8L79.1 60.4L78.8 60.1L78.6 59.7L78.5 59L78.6 58L79.2 56.7L80.2 55.3L81.7 53.7Q81.7 53.5 81.5 53.5L79.8 54.9L78.5 56.2L77.4 57.4L76.7 58.6L76.3 59.9L76.6 61.2L77.5 62.3L78.7 63L80.1 63.4L81.7 63.6L83.5 63.7L85.5 63.6L89 63.1L92.4 62.4L95.5 61.4L98.5 60.2L101.3 58.9L103.9 57.5L106.4 55.9L108.5 54.1L110.5 52.1L112.2 50L113.6 47.7L114.7 45.3L115.4 42.4L115.6 39.5L115.4 36.7L114.7 33.9L113.6 31.2L112.2 28.7L110.4 26.3L108.4 24.1L106.2 22.1L103.8 20.3L101.2 18.8L98.4 17.5L96 16.7L93.7 16.2L91.4 15.9L89.2 15.9L87.1 16.2L85.2 16.6L83.5 17.2L82 18L80.6 18.7L79.5 19.6L78.8 20.7L78.5 21.9Q78.7 22.3 79.1 22.1ZM128 16.1L126.3 19.7L125.4 23.6L124.6 27.6L123.7 31.8L122.8 36L121.9 40.3L120.9 44.6L119.9 49L119.1 53.3L118.9 57.7Q119.2 58.2 119.7 57.9L121.5 53.8L122.6 49.6L123.6 45.2L124.6 40.9L125.5 36.6L126.4 32.4L127.3 28.2L128.2 24.2L129 20.2L128.8 16.3Q128.5 15.7 128 16.1ZM121.7 50.9L122.6 49.1L123.6 47.4L124.5 45.8L125.3 44.3L126.1 42.9L127 41.6L127.9 40.5L128.7 39.6L129.5 38.9L130.4 38.5L131.2 38.5L131.7 38.8L132.2 39.1L132.8 39.6L133.5 40.2L134.2 40.9L135.1 41.8L136 42.7L137.1 43.6L138.3 44.4L139.7 45.1L141.2 45.6L142.9 45.9L144.8 46L147.5 45.5L150.3 44.5L153.1 43.2L156 41.5L159 39.4L162.1 37L165.1 34.5L168.1 31.7L171.1 28.8L174 25.9L176.8 23L179.6 20.2Q179.6 19.8 179.2 19.8L176.4 22.5L173.4 25.3L170.4 28.1L167.4 31L164.4 33.7L161.4 36.3L158.4 38.6L155.5 40.7L152.7 42.4L149.9 43.6L147.2 44.3L144.8 44.4L143.2 44.2L141.8 43.8L140.6 43.2L139.5 42.5L138.5 41.8L137.6 40.9L136.8 40.1L136 39.2L135.2 38.4L134.3 37.7L133.3 37.1L132.3 36.8L131 36.9L130 37.4L128.9 37.9L127.8 38.6L126.8 39.5L125.8 40.7L124.8 42L123.9 43.5L123 45.1L122.2 46.8L121.6 48.7L121.1 50.7Q121.3 51.1 121.7 50.9ZM178.6 20L178.1 23.3L177.6 26.8L177.2 30.4L176.8 34L176.4 37.8L175.9 41.5L175.4 45.2L174.7 48.8L174 52.4L173.2 55.8L172.4 59.2L171.4 62.3L170.8 64.4L170.1 66.2L169.3 67.8L168.5 69.1L167.7 70.2L166.9 71.1L166.1 71.6L165.3 71.4L164.7 71.1L164.3 70.7L163.9 70.2L163.4 69.5L162.9 68.5L162.6 67.4L162.5 66.1L162.5 64.7L162.8 63.2L163.2 61.6L163.8 59.9L164.7 58.2L165.7 56.5L166.9 54.9L168.3 53.2L169.8 51.7L171.1 50.5L172.5 49.4L173.8 48.3L175.2 47.3L176.6 46.3L177.9 45.3L179.4 44.4L180.8 43.6L182.2 42.7L183.7 41.9L185.1 41.2L186.6 40.4Q186.6 40.4 186.6 40.4L185.1 41L183.6 41.7L182.1 42.5L180.6 43.2L179.1 44L177.6 44.8L176.1 45.6L174.7 46.5L173.2 47.5L171.8 48.5L170.4 49.6L169 50.7L167.3 52.2L165.7 53.9L164.3 55.5L163.1 57.2L162 59L161.1 60.7L160.5 62.5L160 64.3L159.7 66L159.7 67.7L160 69.4L160.6 70.9L161.5 72.3L162.7 73.2L164.1 73.6L165.4 73.5L166.6 72.9L167.8 72.4L169 71.7L170.3 70.6L171.5 69.2L172.6 67.5L173.6 65.6L174.6 63.3L175.6 60.1L176.5 56.6L177.3 53.1L178 49.4L178.6 45.7L179.2 41.9L179.7 38.1L180.1 34.4L180.4 30.6L180.6 27L180.5 23.4L180.2 20Q179.4 19.1 178.6 20ZM66.1 42.4C66.6 39.2 69.5 36.8 71.1 38C72.2 39.2 69.9 43.5 67.8 44.1C66.7 44.3 65.9 43.5 66.1 42.4ZM141.6 54.8C142.1 51.8 145 49.6 146.6 50.8C147.6 52 145.4 56.1 143.3 56.6C142.2 56.8 141.4 55.9 141.6 54.8ZM179.6 12.6C180.2 8.8 183.6 6.2 185.4 7.6C186.6 9 183.9 14 181.5 14.6C180.2 14.9 179.3 13.9 179.6 12.6Z" />
              </svg>
            </div>
            <ContactLinks />
          </div>
        </div>}
      </dialog>
    </footer>
  );
}
