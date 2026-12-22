import DownloadLabel from './components/DownloadLabel';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bookmark, BookmarkCheck, Play, Pause, Redo2, Undo2, Workflow as Flow, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ToolShell from './ToolShell';
import StudioDropzone from './components/StudioDropzone';
import { useManagedObjectUrl } from './hooks/useObjectUrl';
import { useDocumentTitle } from './useDocumentTitle';
import { formatBytes, getImageMeta, imageAccept, withImageType } from './utils';
import { addHistoryEntry } from './historyService';
import { beginSession, currentSession, parsePlan, presets, readRecipe, setSession, storeRecipe, type EditFrame, type Plan } from './workflowState';
import { runWorkflow } from './runWorkflow';
import { toast } from './toast';

function FrameImage({ file, alt }: { file: File; alt: string }) {
  const { url, setManagedUrl, clearManagedUrl } = useManagedObjectUrl();
  useEffect(() => {
    setManagedUrl(file);
    return clearManagedUrl;
  }, [file, setManagedUrl, clearManagedUrl]);
  return url ? <img src={url} alt={alt} /> : null;
}

export default function Workflow() {
  useDocumentTitle('Image workflow');
  const navigate = useNavigate();
  const [session, update] = useState(currentSession);
  const [recipe, setRecipe] = useState(readRecipe);
  const [plan, setPlan] = useState<Plan>(() => session?.plan ?? recipe ?? presets.Square);
  const [running, setRunning] = useState('');
  const [error, setError] = useState('');
  const controller = useRef<AbortController | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const source = session?.source;
  const frames = session?.frames ?? [];
  const [replay, setReplay] = useState<number | null>(null);
  const cursor = replay === null ? session?.cursor ?? 0 : Math.min(replay, frames.length - 1);
  const verifying = replay === frames.length;
  const current = frames[cursor];
  const valid = !!parsePlan(plan);
  const saved = JSON.stringify(plan) === JSON.stringify(recipe);
  const { url, setManagedUrl, clearManagedUrl } = useManagedObjectUrl();

  useEffect(() => {
    if (current) setManagedUrl(current.file);
    return clearManagedUrl;
  }, [current, setManagedUrl, clearManagedUrl]);
  useEffect(() => () => controller.current?.abort(), []);

  const select = useCallback((index: number) => {
    if (!session || running || index < 0 || index >= session.frames.length) return;
    setReplay(null);
    const next = { ...session, cursor: index };
    setSession(next);
    update(next);
  }, [session, running]);

  useEffect(() => {
    if (replay === null || !frames.length) return;
    const timer = window.setTimeout(() => {
      if (verifying) select(frames.length - 1);
      else setReplay(replay + 1);
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [replay, frames.length, select, verifying]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z' || !frames.length ||
          document.querySelector('dialog[open]') || (event.target as HTMLElement).closest('input,textarea,[contenteditable]')) return;
      event.preventDefault();
      select(cursor + (event.shiftKey ? 1 : -1));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [cursor, select, frames.length]);

  async function load(input?: File) {
    if (!input || running) return;
    setReplay(null);
    const file = withImageType(input);
    if (!file.type.startsWith('image/')) { setError('Choose an image to start a workflow.'); return; }
    const abort = new AbortController();
    controller.current?.abort();
    controller.current = abort;
    setRunning('Reading image');
    setError('');
    try {
      await getImageMeta(file);
      if (!abort.signal.aborted) update(beginSession(file, plan));
    } catch {
      if (!abort.signal.aborted) setError('This image could not be opened. Choose another file.');
    } finally {
      if (controller.current === abort) setRunning('');
    }
  }

  async function run() {
    if (!source || !valid || running) return;
    const abort = new AbortController();
    controller.current = abort;
    setError('');
    try {
      const edits = await runWorkflow(source, plan, abort.signal, setRunning);
      abort.signal.throwIfAborted();
      const done = { source, plan, cursor: edits.length - 1, frames: edits, suggested: false };
      setSession(done);
      update(done);
      addHistoryEntry({ fileName: source.name, originalSize: source.size, compressedSize: edits[done.cursor].file.size, tool: 'Workflow' });
    } catch (err) {
      if (!abort.signal.aborted) setError(err instanceof Error ? err.message : 'Could not finish this workflow.');
    } finally {
      if (controller.current === abort) setRunning('');
    }
  }

  function configure(next: Plan) {
    if (JSON.stringify(next) === JSON.stringify(plan)) return;
    setReplay(null);
    setPlan(next);
    setError('');
    if (session) {
      const draft = { ...session, plan: next, frames: [], cursor: 0 };
      setSession(draft);
      update(draft);
    }
  }

  function bookmark() {
    const next = saved ? null : plan;
    if (!storeRecipe(next)) { toast.error('Could not save settings in this browser.'); return; }
    setRecipe(next);
    toast.success(next ? 'Saved these settings for future workflows' : 'Removed saved settings');
  }

  const input = <input type="file" aria-label="Choose workflow image" ref={picker} className="hidden"
    accept={imageAccept} disabled={!!running} onChange={e => { void load(e.target.files?.[0]); e.target.value = ''; }} />;
  const canvas = !source ? (
    <StudioDropzone kind="workflow" title="Drop an image to start"
      subtitle="Frame, resize, convert and check a file limit in one workflow."
      detail={plan.outputFormat.toUpperCase()} onFiles={files => void load(files[0])}
      onClick={() => picker.current?.click()} fileInput={input} isProcessing={!!running} processingMessage={running}
      formats={['JPEG', 'PNG', 'WebP', 'AVIF']} />
  ) : (
    <div className="pb-surface pb-flow-stage">
      {input}
      <div className="pb-between">
        <div className="min-w-0"><h2 className="truncate font-semibold">{current?.file.name ?? source.name}</h2>
          <p>{current && current.width + ' × ' + current.height + ' px · '}{formatBytes(current?.file.size ?? source.size)}</p>
        </div>
        <button type="button" aria-label="End workflow" disabled={!!running} onClick={() => {
          setReplay(null); setSession(null); update(null); setError('');
        }}><X size={18} /></button>
      </div>
      <div className="pb-flow-image bg-checkerboard">
        <FrameImage file={current?.file ?? source} alt={current ? current.name + ' preview' : 'Workflow input'} />
        {verifying && <div className="pb-verification" role="status">
          {current.width} × {current.height} · {formatBytes(current.file.size)} · {current.file.size <= plan.targetKB * 1000 ? 'Limit met' : 'Over limit'}
        </div>}
        {running && <div role="status" className="pb-progress"><b>PB</b>{running}</div>}
      </div>
      {frames.length > 0 && <>
        <div className="pb-between">
          <button type="button" disabled={!!running || cursor === 0} onClick={() => select(cursor - 1)}><Undo2 size={15} /> Undo</button>
          <span className="text-sm" aria-live="polite">{verifying ? 'Verify' : current.name} · {replay === null ? `${cursor + 1} / ${frames.length}` : `${replay + 1} / ${frames.length + 1}`}</span>
          <button type="button" disabled={!!running || cursor === frames.length - 1} onClick={() => select(cursor + 1)}>Redo <Redo2 size={15} /></button>
        </div>
        <div className="pb-frames" role="group" aria-label="Workflow stages">
          {frames.map((frame: EditFrame, index) => (
            <button type="button" key={frame.name} data-done={index < cursor} aria-pressed={index === cursor} disabled={!!running} onClick={() => select(index)}>
              <FrameImage file={frame.file} alt="" />{frame.name}
            </button>
          ))}
        </div>
        <button type="button" className="pb-work-link" disabled={!!running}
          onClick={() => replay === null ? setReplay(0) : select(cursor)}>
          {replay === null ? <><Play size={14} /> Replay edits</> : <><Pause size={14} /> Stop replay</>}
        </button>
      </>}
      <div className="pb-between">
        <button disabled={!!running} onClick={() => picker.current?.click()}>Replace image</button>
        {current && cursor > 0 && <button disabled={!!running} onClick={() => void load(current.file)}>Use as new source</button>}
      </div>
    </div>
  );

  const final = !!current && cursor === frames.length - 1;
  const within = final && current.file.size <= plan.targetKB * 1000;
  const inspector = (
    <div className="pb-flow-controls">
      <div className="pb-jewel-card rounded-2xl text-white p-5">
        <div className="pb-between text-xs font-semibold">
          <span>{current ? final ? 'OUTPUT SIZE' : current.name.toUpperCase() + ' SIZE' : session?.suggested ? 'REVIEW AI PLAN' : 'IMAGE WORKFLOW'}</span>
          {final && <strong className={within ? 'pb-limit-met text-teal-200' : 'text-amber-200'}>{within ? '✓ Verified' : 'Over limit'}</strong>}
        </div>
        <div className="mt-3 font-mono text-[clamp(24px,3vw,37px)] font-bold tracking-tight">
          {current ? formatBytes(current.file.size) : plan.width + ' × ' + plan.height}
        </div>
        <p className="text-xs mt-2 text-indigo-100">
          {current ? current.width + ' × ' + current.height + ' px · ' + current.file.type.split('/')[1].toUpperCase() : plan.outputFormat.toUpperCase()}
          {' · '}{plan.targetKB} KB limit
        </p>
        {final && !within && <p className="text-sm text-amber-200 mt-3">The image keeps your dimensions but exceeds the limit. Raise the limit or reduce the dimensions.</p>}
      </div>
      {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">{error}</p>}
      <fieldset disabled={!!running} className="pb-surface pb-flow-fields">
        <div className="pb-between"><strong>Destinations</strong>
          <button disabled={!valid} aria-pressed={saved} onClick={bookmark}>
            {saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}{saved ? 'Saved' : 'Save settings'}
          </button>
        </div>
        <div className="pb-segmented">{Object.entries(presets).map(([name, value]) =>
          <button key={name} aria-pressed={JSON.stringify(value) === JSON.stringify(plan)} onClick={() => configure(value)}>{name}</button>)}</div>
        {recipe && !saved && <button onClick={() => configure(recipe)}>Use saved settings</button>}
        <div className="pb-flow-numbers">
          {(['width','height','targetKB'] as const).map(key => <label key={key}>
            {key === 'width' ? 'Width (px)' : key === 'height' ? 'Height (px)' : 'Limit (KB)'}
            <input type="number" min={1} max={key === 'targetKB' ? 10000 : 16000} step={1}
              value={plan[key] || ''} onChange={e => configure({ ...plan, [key]: Number(e.target.value) })} />
          </label>)}
        </div>
        {!valid && <p role="alert">Enter whole dimensions up to 16,000 px and 16 megapixels total. Choose a limit of 1–10,000 KB.</p>}
        <div className="pb-segmented" role="group" aria-label="Framing">
          {(['crop','fit','stretch'] as const).map(mode =>
            <button key={mode} aria-pressed={plan.mode === mode} onClick={() => configure({ ...plan, mode })}>{mode === 'crop' ? 'Crop' : mode === 'fit' ? 'Fit' : 'Stretch'}</button>)}
        </div>
        <div className="pb-segmented" role="group" aria-label="Output format">
          {(['jpeg','webp'] as const).map(outputFormat =>
            <button key={outputFormat} aria-pressed={plan.outputFormat === outputFormat} onClick={() => configure({ ...plan, outputFormat })}>{outputFormat.toUpperCase()}</button>)}
        </div>
        <p>{plan.mode === 'crop' ? 'Center crop fills the frame.' : plan.mode === 'fit' ? 'Fit adds padding to keep the full image.' : 'Stretch changes the proportions.'}
          {plan.outputFormat === 'jpeg' && ' Transparent areas become white.'}</p>
      </fieldset>
      {(source || running) && <div className={source ? 'pb-task' : undefined}>
        {running ? <button className="pb-flow-run pb-btn-secondary" onClick={() => controller.current?.abort()}>Cancel workflow</button>
          : current && url ? <a className="pb-prism-btn pb-export" href={url} onClick={() => { if (replay !== null) select(cursor); }} download={current.file.name}>
            <DownloadLabel bytes={current.file.size}>{'Download ' + (current.name === 'Original' ? 'original' : current.file.type.split('/')[1].toUpperCase())}</DownloadLabel>
          </a> : <button className="pb-flow-run pb-prism-btn" disabled={!valid} onClick={() => void run()}>
            <Flow size={18} /> Run workflow
          </button>}
      </div>}
      <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">Edits stay in this tab until you replace the image, end the workflow or reload. Only settings and activity details can persist.</p>
      <button className="pb-work-link" onClick={() => navigate('/history')}>View activity</button>
    </div>
  );
  return <ToolShell title="Image workflow" badgeText="Local workflow" canvas={canvas} inspector={inspector} />;
}

