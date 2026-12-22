import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowDownToLine, FileArchive, FileText, FolderOpen, LoaderCircle, Play, Scissors, Workflow } from 'lucide-react';
import sample from '../assets/alpenglow.webp';
import square from '../assets/square.webp';
import { loadSamples, type StudioKind } from '../studioSamples';
import { toast } from '../toast';
import KbdShortcut from './KbdShortcut';
import './studioDropzone.css';

interface StudioDropzoneProps {
  kind: StudioKind;
  onFiles: (files: File[]) => void;
  onClick: () => void;
  fileInput: ReactNode;
  title: string;
  subtitle: string;
  formats: string[];
  detail?: string;
  aspect?: number;
  isProcessing?: boolean;
  processingMessage?: string;
}

function Illustration({ kind, detail, aspect }: Pick<StudioDropzoneProps, 'kind' | 'detail' | 'aspect'>) {
  const pdf = kind === 'merge' || kind === 'split';
  const stacked = kind === 'bulk' || kind === 'workflow' || pdf;
  const Icon = kind === 'merge' ? FileText : kind === 'split' ? Scissors :
    kind === 'bulk' ? FileArchive : kind === 'workflow' ? Workflow : null;
  const ratio = aspect && aspect > 0 ? Math.min(4, Math.max(.25, aspect)) : 1;
  return (
    <div className="pb-specimen" aria-hidden="true">
      {stacked && <><span className="pb-print pb-back" /><span className="pb-print pb-middle" /></>}
      <div className="pb-print pb-front">
        <img src={pdf ? square : sample} alt="" draggable={false} />
        {pdf && <span className="pb-sheet-lines" />}
        {kind === 'resize' && <span className="pb-framing" style={{ '--ratio': ratio } as CSSProperties} />}
      </div>
      <span className="pb-stamp">
        {Icon && <Icon size={15} />}{detail}
      </span>
    </div>
  );
}

export default function StudioDropzone({
  kind, onFiles, onClick, fileInput, title, subtitle, formats,
  detail, aspect, isProcessing = false, processingMessage = 'Processing…',
}: StudioDropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const receive = useRef(onFiles);
  const multiple = kind === 'merge' || kind === 'bulk';
  const action = multiple ? 'Choose files' : 'Choose file';
  const sampleLabel = kind === 'workflow' ? 'Try the mountain sample' :
    kind === 'merge' ? 'Try sample PDFs' : kind === 'bulk' ? 'Try 3 images' : 'Try sample';

  useLayoutEffect(() => { receive.current = onFiles; }, [onFiles]);
  useEffect(() => () => pending.current?.abort(), []);

  function cancelSample() {
    pending.current?.abort();
    pending.current = null;
    setLoading(false);
  }

  useEffect(() => {
    function paste(event: ClipboardEvent) {
      const files = event.clipboardData?.files;
      if (!files?.length || isProcessing || event.defaultPrevented || document.querySelector('dialog[open]')) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, [contenteditable]')) return;
      event.preventDefault();
      cancelSample();
      receive.current(Array.from(files));
    }
    document.addEventListener('paste', paste);
    return () => document.removeEventListener('paste', paste);
  }, [isProcessing]);

  async function trySample() {
    if (pending.current || isProcessing) return;
    const request = new AbortController();
    pending.current = request;
    setLoading(true);
    try {
      const files = await loadSamples(kind, request.signal);
      if (!request.signal.aborted) receive.current(files);
    } catch {
      if (!request.signal.aborted) toast.error('Could not load the sample. Choose a file from your device.');
    } finally {
      if (pending.current === request && !request.signal.aborted) {
        pending.current = null;
        setLoading(false);
      }
    }
  }

  return (
    <div className="pb-dropzone" data-kind={kind} data-dragging={dragging} aria-busy={isProcessing || loading}
      onDragOver={event => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        if (!isProcessing) setDragging(true);
      }}
      onDragLeave={event => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
      }}
      onDrop={event => {
        event.preventDefault();
        setDragging(false);
        if (!isProcessing && event.dataTransfer.files.length) {
          cancelSample();
          onFiles(Array.from(event.dataTransfer.files));
        }
      }}>
      {fileInput}
      <div className="pb-drop-content">
        <Illustration kind={kind} detail={detail} aspect={aspect} />
        <h2>{isProcessing ? 'Processing your file' : dragging ? 'Release to add ' + (multiple ? 'files' : 'a file') : title}</h2>
        <p>{subtitle}</p>
        {isProcessing ? <div className="pb-drop-progress" role="status">
          <LoaderCircle size={18} className="animate-spin" /> {processingMessage}
        </div> : <div className="pb-file-actions">
          <button type="button" className="pb-choose" aria-label={title + ' · ' + action}
            onClick={() => { cancelSample(); onClick(); }}>
            <span className="pb-prism-btn">{dragging ? <ArrowDownToLine size={17} /> : <FolderOpen size={17} />} {action}</span>
          </button>
          <button type="button" className="pb-example" disabled={loading} onClick={trySample}>
            {loading ? <LoaderCircle size={16} className="animate-spin" /> : <Play size={14} />}
            {loading ? 'Loading…' : sampleLabel}
          </button>
        </div>}
      </div>
      <div className="pb-drop-foot">
        <span>{formats.join('  ·  ')}</span>
        <span><KbdShortcut keys={['mod', 'V']} /> Paste</span>
      </div>
    </div>
  );
}
