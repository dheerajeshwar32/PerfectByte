import { useEffect, useRef, useState } from 'react';
import { ArrowRight, FileText, Scissors, Square, RectangleVertical, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { beginSession, currentSession, presets } from '../workflowState';
import { formatBytes, getImageMeta } from '../utils';
import { useManagedObjectUrl } from '../hooks/useObjectUrl';

type Props = {
  file: File;
  limit: string;
  onClose: () => void;
  onFit: () => void;
};

export default function FilePreview({ file, limit, onClose, onFit }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [description, describe] = useState('');
  const [error, setError] = useState(false);
  const { url, setManagedUrl } = useManagedObjectUrl();
  const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  const navigate = useNavigate();
  useEffect(() => {
    dialog.current?.showModal();
    let closed = false;
    async function read() {
      if (pdf) {
        const { getPdfPageCount } = await import('../pdfUtils');
        const count = await getPdfPageCount(file);
        if (!closed) describe(`PDF · ${count} page${count === 1 ? '' : 's'}`);
      } else {
        const info = await getImageMeta(file);
        if (closed) return;
        setManagedUrl(file);
        describe(`${file.type.split('/')[1]?.toUpperCase() || 'Image'} · ${info.width} × ${info.height} px`);
      }
    }
    read().catch(() => { if (!closed) setError(true); });
    return () => { closed = true; };
  }, [file, pdf, setManagedUrl]);

  function edit(preset: string) {
    beginSession(file, presets[preset]);
    navigate('/workflow');
  }

  return <dialog ref={dialog} className="pb-file-preview" aria-labelledby="file-name" onClose={onClose}
    onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
    <div>
      <div className="pb-file-title">
        <h2 id="file-name" title={file.name}>{file.name}</h2>
        <button type="button" aria-label="Close preview" onClick={() => dialog.current?.close()}><X size={18} /></button>
      </div>
      {error ? <p role="alert">Couldn’t open this file. Choose a readable image or an unlocked PDF.</p> :
        !description ? <p role="status">Reading the file on your device…</p> : <>
          <div className="pb-file-image">
            {pdf ? <FileText size={62} strokeWidth={1.25} /> : <img src={url} alt="Selected image" />}
          </div>
          <p>{description} · {formatBytes(file.size)}</p>
          <button type="button" className="pb-prism-btn" onClick={onFit}>Fit to {limit} <ArrowRight size={17} /></button>
          {pdf ? <button type="button" className="pb-work-link" onClick={() => navigate('/pdf-tools',
            { state: { initialSplitFile: file, homeChoice: 'Split & extract' } })}>
            <Scissors size={16} /> Extract pages
          </button> : <>
            <div className="pb-file-presets">
              <button type="button" onClick={() => edit('Square')}><Square size={17} />
                <span>Profile photo<small>600 × 600 · 100 KB</small></span></button>
              <button type="button" onClick={() => edit('Story')}><RectangleVertical size={17} />
                <span>Story<small>1080 × 1920 · 500 KB</small></span></button>
            </div>
            {currentSession() && <small>Opening a preset replaces your current workflow.</small>}
          </>}
        </>}
    </div>
  </dialog>;
}
