import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent, type PointerEvent } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowRight, ArrowLeftRight, ChevronLeft, ChevronRight, FileArchive, FileText,
  Maximize2, Folder, Copy, Upload, Play,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { favoriteLimit } from './preferences';
import FilePreview from './components/FilePreview';
import { imageAccept, withImageType } from './utils';
import Footer from './Footer';
import Navbar from './Navbar';
import PerfectByteAiIcon from './components/PerfectByteAiIcon';
import { useDocumentTitle } from './useDocumentTitle';
import { homeChoices, type StudioPath } from './homeChoices';
import sample from './assets/alpenglow.webp';
import { toast } from './toast';
import './home.css';

const tools = [
  { path: '/target-size', title: 'Target File Size', name: 'Target Size', icon: Folder,
    description: 'Choose a limit for an image or PDF and fit your file to it.', initial: 2 },
  { path: '/bulk-compress', title: 'Bulk Compression', name: 'Bulk', icon: Copy,
    description: 'Compress several images and save them together in one ZIP.', initial: 0 },
  { path: '/pdf-tools', title: 'PDF Studio', name: 'PDF Studio', icon: FileText,
    description: 'Combine PDFs or extract just the pages you need.', initial: 0 },
  { path: '/resize', title: 'Image Resizer', name: 'Resize', icon: Maximize2,
    description: 'Set exact dimensions or start with a preset.', initial: 0 },
  { path: '/convert', title: 'Format Converter', name: 'Convert', icon: ArrowLeftRight,
    description: 'Convert an image and compare the result with the original.', initial: 0 },
  { path: '/assistant', title: 'AI Command', name: 'AI', icon: PerfectByteAiIcon,
    description: 'Choose a draft. Press Run to ask Gemini.', initial: 0 },
] as const;

type Tool = (typeof tools)[number];

function lightCard(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse' || !window.matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches) return;
  const card = event.currentTarget;
  const rect = card.getBoundingClientRect();
  card.style.setProperty('--light-x', (event.clientX - rect.left) + 'px');
  card.style.setProperty('--light-y', (event.clientY - rect.top) + 'px');
}

function CardIcon({ tool }: { tool: Tool }) {
  const Icon = tool.icon;
  return <span className="pb-card-icon"><Icon aria-hidden="true" size={27} /></span>;
}

function Miniature({ path, choice, index }: { path: StudioPath; choice: string; index: number }) {
  if (path === '/pdf-tools') return (
    <div className="pb-mini-pages" data-split={index === 1}>
      {[1, 2, 3].map(i => <i key={i}>{i}</i>)}
    </div>
  );
  if (path === '/assistant') return <span className="pb-ai-signal">{[1, 2, 3, 4, 5, 6, 7].map(i => <i key={i} />)}</span>;
  if (path === '/bulk-compress') return (
    <div className="pb-mini-batch">
      <img src={sample} alt="" /><img src={sample} alt="" /><FileArchive size={20} />
    </div>
  );
  return <div className="pb-mini-picture">
    <img src={sample} alt="" />
    {path === '/resize' ? <i data-frame={index} /> : <span>{choice}</span>}
  </div>;
}

export default function Home() {
  useDocumentTitle('Home');
  const { state } = useLocation();
  const [activeIndex, setActiveIndex] = useState(() => Math.max(0, tools.findIndex(t => t.path === state?.returnCard)));
  const [selections, setSelections] = useState<number[]>(() => tools.map(tool => {
    if (tool.path !== '/target-size') return tool.initial;
    const limit = favoriteLimit();
    const index = limit ? homeChoices[tool.path].findIndex(v => parseInt(v, 10) === limit) : -1;
    return index >= 0 ? index : tool.initial;
  }));
  const [preview, setPreview] = useState<File>();
  const picker = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const swipe = useRef<React.Touch | null>(null);
  const pendingSample = useRef<AbortController | null>(null);
  const navigate = useNavigate();
  const tool = tools[activeIndex];
  const choices = homeChoices[tool.path];
  const selected = selections[activeIndex];
  const choice = choices[selected];
  const previous = tools[(activeIndex + tools.length - 1) % tools.length];
  const next = tools[(activeIndex + 1) % tools.length];
  const target = tool.path === '/target-size';

  useEffect(() => {
    try { localStorage.setItem('has_visited', 'true'); } catch { /* Storage is optional. */ }
    function paste(event: ClipboardEvent) {
      const files = event.clipboardData?.files;
      if (!files?.length || files.length > 1 || document.querySelector('dialog[open]') ||
        (event.target instanceof Element && event.target.closest('textarea, [contenteditable], input:not([type="range"])'))) return;
      event.preventDefault();
      pendingSample.current?.abort();
      setPreview(withImageType(files[0]));
    }
    document.addEventListener('paste', paste);
    return () => {
      document.removeEventListener('paste', paste);
      pendingSample.current?.abort();
    };
  }, []);

  function move(direction: number) {
    pendingSample.current?.abort();
    setActiveIndex(previous => (previous + direction + tools.length) % tools.length);
  }

  function handleKey(event: KeyboardEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest('input, nav') || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    // The primary link stays mounted as its destination changes.
    if ((event.target as HTMLElement).closest('.pb-choices, .pb-sample, .pb-file-picker, .pb-flank')) {
      event.currentTarget.querySelector<HTMLAnchorElement>('.pb-open-tool')?.focus();
    }
    move(event.key === 'ArrowLeft' ? -1 : 1);
  }

  function select(index: number) {
    setSelections(previous => previous.map((value, i) => i === activeIndex ? index : value));
  }

  function launch(files: File[]) {
    if (!files.length) return;
    const pdfCount = files.filter(file => file.type === 'application/pdf' || /\.pdf$/i.test(file.name)).length;
    if (pdfCount && pdfCount !== files.length) {
      toast.info('Drop PDFs together to merge, or drop images together for bulk compression.');
      return;
    }
    const path = files.length === 1 ? '/target-size' : pdfCount ? '/pdf-tools' : '/bulk-compress';
    navigate(path, {
      state: { initialFiles: files, homeChoice: path === '/target-size' ? homeChoices[path][selections[0]] :
        path === '/bulk-compress' ? homeChoices[path][selections[1]] : undefined },
    });
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    pendingSample.current?.abort();
    launch(Array.from(event.dataTransfer.files));
  }

  async function trySample() {
    const controller = new AbortController();
    pendingSample.current = controller;
    setLoadingSample(true);
    try {
      const response = await fetch(sample, { signal: controller.signal });
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      controller.signal.throwIfAborted();
      launch([new File([blob], 'Alpenglow.webp', { type: 'image/webp' })]);
    } catch {
      if (!controller.signal.aborted) toast.error('Could not load the sample. Choose an image to try the tool.');
    } finally {
      pendingSample.current = null;
      setLoadingSample(false);
    }
  }

  return (
    <div className="pb-home min-h-screen" onDragOver={event => {
      if (!event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      setDragging(true);
    }} onDragLeave={event => {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
    }} onDrop={drop}>
      <Navbar />
      {dragging && <div className="pb-drop-overlay">
        <Upload size={38} />
        <strong>Drop files to get started</strong>
        <span>One file for Target Size · Images for Bulk · PDFs to merge</span>
      </div>}
      <input type="file" className="hidden" ref={picker} accept={imageAccept + ',application/pdf,.pdf'}
        aria-label="Choose a file to inspect" onChange={event => {
          const file = event.target.files?.[0];
          if (file) setPreview(withImageType(file));
          event.target.value = '';
        }} />
      {preview && <FilePreview file={preview} limit={homeChoices['/target-size'][selections[0]]}
        onClose={() => setPreview(undefined)} onFit={() => launch([preview])} />}
      <main>
        <div className="pb-intro">
          <Link className="pb-local" to="/privacy" aria-label="On-device processing · How your files are handled">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2 21 5.8v5.6c0 5.6-4.9 9.1-9 10.6-4.1-1.5-9-5-9-10.6V5.8Z" fill="currentColor" fillOpacity=".10" stroke="currentColor" strokeWidth="1.7" />
              <path d="m8.3 11.9 2.6 2.6 5-5.3" stroke="currentColor" strokeWidth="2.1" />
            </svg>
            On-device processing
          </Link>
          <h1>Flawless files. <span className="pb-headline">Zero compromises.</span></h1>
          <p>Fit a file to an upload limit, edit a PDF or convert an image in your browser.</p>
        </div>

        <section aria-label="Featured tools" aria-roledescription="carousel" onKeyDown={handleKey}>
          <div className="pb-deck"
            onTouchStart={event => {
              swipe.current = (event.target as HTMLElement).closest('input') ? null : event.touches[0];
            }}
            onTouchCancel={() => { swipe.current = null; }}
            onTouchEnd={event => {
              const start = swipe.current;
              swipe.current = null;
              if (!start) return;
              const end = event.changedTouches[0];
              const dx = start.clientX - end.clientX;
              if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(start.clientY - end.clientY) * 1.5) {
                move(dx > 0 ? 1 : -1);
              }
            }}>
            {[previous, next].map((side, i) => (
              <button key={i} type="button" className="pb-flank" onPointerMove={lightCard} data-side={i ? 'right' : 'left'}
                data-tool={side.path} onClick={() => move(i ? 1 : -1)} aria-label={'Preview ' + side.title}>
                <motion.span key={'tint-' + side.path} className="pb-tint" layoutId={'surface' + side.path} transition={{ duration: 0.32 }} />
                <span key={side.path} className="pb-side-label">
                  <CardIcon tool={side} /><strong>{side.title}</strong>
                </span>
              </button>
            ))}
            <article className="pb-feature" onPointerMove={lightCard} data-tool={tool.path}>
              <motion.div key={tool.path} className="pb-tint" layoutId={'surface' + tool.path} transition={{ duration: 0.32 }} />
              <div className="pb-card-top">
                {target ? <button type="button" className="pb-file-picker" aria-label="Open file" title="Open an image or PDF"
                  onClick={() => { pendingSample.current?.abort(); picker.current?.click(); }}>
                  <CardIcon tool={tool} /><span>Open file</span>
                </button> : <CardIcon tool={tool} />}
                {target ? (
                  <button className="pb-sample" type="button" disabled={loadingSample} onClick={trySample}>
                    <span className="pb-sample-thumb"><img src={sample} alt="" /><Play size={13} fill="currentColor" /></span>
                    {loadingSample ? 'Loading…' : 'Try sample image'}
                  </button>
                ) : (
                  <div className="pb-art" aria-hidden="true" key={tool.path}>
                    <Miniature path={tool.path} index={selected} choice={choice} />
                  </div>
                )}
              </div>
              <div className="pb-card-copy">
                <h2 aria-live="polite" aria-atomic="true">{tool.title}</h2>
                <p>{tool.description}</p>
              </div>
              <div className="pb-settings">
                {target && (
                  <div className="pb-mini-scale" style={{ '--stop': (12.5 + selected * 25) + '%' } as React.CSSProperties}>
                    <input type="range" aria-label="Maximum size" aria-valuetext={choice} min={0}
                      max={choices.length - 1} step={1} value={selected} onChange={event => select(Number(event.target.value))} />
                  </div>
                )}
                <div className="pb-choices" role="group" aria-label={tool.title + ' options'}>
                  {choices.map((label, index) => <button key={label} aria-pressed={selected === index}
                    onClick={() => select(index)}>{label}</button>)}
                </div>
              </div>
              <Link className="pb-open-tool" to={tool.path} state={{ homeChoice: choice }}
                aria-label={'Open ' + tool.title}>Open {tool.title} <span><ArrowRight size={20} /></span></Link>
            </article>
          </div>
          <div className="pb-home-chooser">
            <button onClick={() => move(-1)} aria-label="Previous tool"><ChevronLeft size={19} /></button>
            <nav aria-label="Open a tool">
              {tools.map(({ path, name }, index) => (
                <Link key={path} to={path} data-active={activeIndex === index}
                  state={activeIndex === index ? { homeChoice: choice } : undefined}>
                  {name}
                </Link>
              ))}
            </nav>
            <button onClick={() => move(1)} aria-label="Next tool"><ChevronRight size={19} /></button>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
