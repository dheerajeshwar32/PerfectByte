import { FileArchive, LoaderCircle } from 'lucide-react';
import { formatBytes } from '../utils';

interface Props {
  children: string;
  bytes?: number;
  count?: number;
  busy?: boolean;
}

export default function DownloadLabel({ children, bytes, count = 1, busy }: Props) {
  const zip = count > 1;
  const info = zip ? count + ' files · ZIP' : bytes ? formatBytes(bytes) : null;
  return (
    <span className="pb-export-body">
      <span className="pb-export-icon" aria-hidden="true">
        {busy ? <LoaderCircle className="animate-spin" /> : zip ? <FileArchive /> :
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
            strokeLinecap="round" strokeLinejoin="round">
            <path className="pb-export-arrow" d="M12 3v12m-5-5 5 5 5-5" />
            <path d="M3.5 15.5v2.25A2.75 2.75 0 0 0 6.25 20.5h11.5a2.75 2.75 0 0 0 2.75-2.75V15.5" />
          </svg>}
      </span>
      <span className="pb-export-title">{children}</span>
      {info && <span className="pb-export-meta" aria-hidden="true">{info}</span>}
    </span>
  );
}

