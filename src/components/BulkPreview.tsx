import { useState } from 'react';
import { Download, Layers } from 'lucide-react';
import type { BulkItemResult } from '../BulkCompressor';
import { formatBytes } from '../utils';

type Result = Extract<BulkItemResult, { status: 'success' }>;

export default function BulkPreview({ files, results }: { files: File[]; results: (BulkItemResult | null)[] }) {
  const ready = results.filter((r): r is Result => r?.status === 'success');
  const [selected, select] = useState<Result | null>(null);
  const active = ready.length === 1 ? ready[0] : selected;
  return <>
    {ready.length > 0 && (
      <div className="pb-proof-stage pb-batch-stage">
        {active ? <>
          <img src={active.url} alt={`Compressed ${active.name}`} />
          {ready.length > 1 && <button type="button" className="pb-show-stack" onClick={() => select(null)}>
            <Layers size={14} /> All files
          </button>}
        </> : ready.slice(0, 3).map(item => (
          <button type="button" key={item.url} className="pb-shot" aria-label={`Inspect image ${results.indexOf(item) + 1}`}
            onClick={() => select(item)}>
            <img src={item.url} alt="" />
          </button>
        ))}
      </div>
    )}
    <div className="pb-batch-list">
      {files.map((file, index) => {
        const output = results[index];
        const item = output?.status === 'success' ? output : null;
        const pct = item && file.size ? Math.round(100 * (item.compressedSize - file.size) / file.size) : 0;
        return <div className="rounded-xl pb-batch-row" key={index} data-selected={!!item && active === item}>
          <span>{index + 1}</span>
          {item ? <>
            <button type="button" aria-pressed={active === item} aria-label={`Preview ${item.name}`}
              onClick={() => select(item)}>
              <img src={item.url} alt="" loading="lazy" />
              <span><strong title={item.name}>{file.name}</strong>
                {formatBytes(file.size)} → {formatBytes(item.compressedSize)} <b data-growth={item.compressedSize > file.size}>{pct > 0 ? '+' : ''}{pct}%</b>
              </span>
            </button>
            <a href={item.url} download={item.name} aria-label={`Download ${item.name}`} title={`Download ${item.name}`}>
              <Download size={17} />
            </a>
          </> : <span><strong>{file.name}</strong>{formatBytes(file.size)} · {output?.status === 'error' ? output.error : 'Queued'}</span>}
        </div>;
      })}
    </div>
  </>;
}
