import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Scissors } from 'lucide-react';
import { getDocument, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist';

function PageImage({ doc, page, small = false }: {
  doc: PDFDocumentProxy;
  page: number;
  small?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let task: RenderTask | undefined;
    async function draw() {
      const sheet = await doc.getPage(page);
      const target = canvas.current;
      if (cancelled || !target) return;
      const base = sheet.getViewport({ scale: 1 });
      const viewport = sheet.getViewport({ scale: (small ? 128 : 1200) / Math.max(base.width, base.height) });
      target.width = Math.max(1, Math.round(viewport.width));
      target.height = Math.max(1, Math.round(viewport.height));
      task = sheet.render({ canvas: target, viewport });
      try {
        await task.promise;
      } finally {
        sheet.cleanup();
      }
    }
    draw().catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; task?.cancel(); };
  }, [doc, page, small]);

  if (failed) return <span>{small ? page : 'This page could not be previewed.'}</span>;
  return <canvas ref={canvas} role="img" aria-label={`Page ${page}${small ? ' thumbnail' : ''}`} />;
}

type PreviewProps = { url: string; onExtract?: (page: number) => void; onEdit: () => void };

export default function PdfPreview({ url, onExtract, onEdit }: PreviewProps) {
  const [doc, setDoc] = useState<PDFDocumentProxy>();
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const task = getDocument({ url });
    let closed = false;
    task.promise.then(value => { if (!closed) setDoc(value); })
      .catch(() => { if (!closed) setFailed(true); });
    return () => {
      closed = true;
      void task.destroy().catch(() => {});
    };
  }, [url]);

  const count = doc?.numPages ?? 0;
  const start = Math.max(1, Math.min(page - 1, count - 2));
  return (
    <div className="pb-book">
      <div className="pb-proof-heading">
        <strong role="status">{onExtract ? 'Combined PDF' : 'Extracted PDF'}</strong>
        <button type="button" className="pb-btn-secondary" onClick={onEdit}>
          {onExtract ? 'Edit order' : 'Change pages'}
        </button>
      </div>
      <div className="pb-proof-stage">
        {doc ? <PageImage key={page} page={page} doc={doc} /> :
          <p role="status">{failed ? 'Preview unavailable. You can still download this PDF.' : 'Preparing preview…'}</p>}
      </div>
      {doc && (
        <>
          {count > 1 && (
            <div className="pb-pages" role="group" aria-label="PDF pages">
              <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft size={17} />
              </button>
              {Array.from({ length: Math.min(count, 3) }, (_, i) => start + i).map(n => (
                <button type="button" aria-label={`Show page ${n}`} aria-pressed={n === page} onClick={() => setPage(n)} key={n}>
                  <PageImage page={n} doc={doc} small />
                </button>
              ))}
              <button type="button" aria-label="Next page" disabled={page === count} onClick={() => setPage(page + 1)}>
                <ChevronRight size={17} />
              </button>
            </div>
          )}
          <div className="pb-proof-heading">
            <span aria-live="polite">Page {page} of {count}</span>
            {onExtract && <button type="button" className="pb-btn-secondary" onClick={() => onExtract(page)}>
              <Scissors size={14} /> Extract page {page}
            </button>}
          </div>
        </>
      )}
    </div>
  );
}
