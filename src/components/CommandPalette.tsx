import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, ArrowUpRight, FileText, Folder, History, Home, Layers, Maximize2, Moon, Search, ShieldCheck, Sparkles, Sun, Workflow, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../ThemeContext';

const tools = [
  { path: '/target-size', title: 'Target File Size', terms: 'compress kb', Icon: Folder },
  { path: '/workflow', title: 'Image workflow', terms: 'crop resize compress convert edit history', Icon: Workflow },
  { path: '/bulk-compress', title: 'Bulk Compression', terms: 'batch images zip', Icon: Layers },
  { path: '/pdf-tools', title: 'PDF Studio', terms: 'merge split pages', Icon: FileText },
  { path: '/resize', title: 'Image Resizer', terms: 'crop stretch dimensions', Icon: Maximize2 },
  { path: '/convert', title: 'Format Converter', terms: 'jpeg jpg png webp', Icon: ArrowLeftRight },
  { path: '/assistant', title: 'AI Command', terms: 'assistant', Icon: Sparkles },
  { path: '/history', title: 'History', terms: 'activity', Icon: History },
  { path: '/privacy', title: 'Privacy', terms: 'storage', Icon: ShieldCheck },
  { path: '/', title: 'Home', terms: 'carousel', Icon: Home },
];

export default function CommandPalette() {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const rows = [...tools, {
    path: 'theme', title: isDark ? 'Use light theme' : 'Use dark theme', terms: 'mode', Icon: isDark ? Sun : Moon,
  }].filter(row => (row.title + ' ' + row.terms).toLowerCase().includes(query.trim().toLowerCase()));

  function open() {
    if (document.querySelector('dialog[open]')) return;
    setQuery('');
    setIndex(0);
    dialog.current?.showModal();
    search.current?.focus();
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        open();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  function choose(path: string) {
    dialog.current?.close();
    if (path === 'theme') toggleTheme();
    else navigate(path);
  }

  const shortcutHint = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform) ? '⌘ K' : 'Ctrl K';

  return <>
    <button type="button" className="pb-search" aria-label="Search tools" aria-haspopup="dialog" title="Search tools (Ctrl / ⌘ K)" onClick={open}>
      <Search size={14} aria-hidden="true" />
      <kbd className="pb-search-kbd" aria-hidden="true">{shortcutHint}</kbd>
    </button>
    <dialog ref={dialog} className="pb-palette" aria-label="Quick commands" onClick={e => {
      if (e.target === e.currentTarget) dialog.current?.close();
    }}>
      <div>
        <div className="pb-query">
          <Search size={18} />
          <input ref={search} value={query} role="combobox" aria-expanded="true" aria-controls="pb-tools"
            aria-activedescendant={rows.length ? 'pb-option-' + index : undefined} aria-label="Find tools and actions"
            placeholder="Find tools and actions" onChange={e => { setQuery(e.target.value); setIndex(0); }}
            onKeyDown={e => {
              if (!rows.length || e.nativeEvent.isComposing) return;
              if (e.key === 'Enter') choose(rows[index].path);
              if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
              e.preventDefault();
              const next = (index + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length;
              setIndex(next);
              document.getElementById('pb-option-' + next)?.scrollIntoView({ block: 'nearest' });
            }} />
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close commands"><X size={17} /></button>
        </div>
        <div role="listbox" id="pb-tools" aria-label="Tools and actions">
          {rows.map(({ Icon, path, title }, i) =>
            <button key={path} id={'pb-option-' + i} role="option" type="button" tabIndex={-1} aria-selected={index === i}
              onPointerMove={e => { if (e.pointerType === 'mouse') setIndex(i); }} onClick={() => choose(path)}>
              <Icon size={17} /> {title} <ArrowUpRight size={15} />
            </button>)}
        </div>
        {!rows.length && <p role="status">No matches. Try “image” or “PDF”.</p>}
      </div>
    </dialog>
  </>;
}

