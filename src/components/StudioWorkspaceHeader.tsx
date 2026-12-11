import { Lock } from 'lucide-react';

interface StudioWorkspaceHeaderProps {
  /** Active tool name (e.g. Target File Size) */
  title: string;
  /** Quiet sentence/title-case capability descriptor */
  descriptor: string;
  /** Calm privacy whisper shown on the right */
  privacyText?: string;
}

/**
 * Editorial workspace breadcrumb strip shared across all 6 studio tabs.
 * Pure optical sans-serif typography with hairline divider — zero gradient text or pill boxes.
 */
export default function StudioWorkspaceHeader({
  title,
  descriptor,
  privacyText = '100% Private · Processed on your device',
}: StudioWorkspaceHeaderProps) {
  return (
    <header
      className="relative z-10 hidden md:flex items-center justify-between font-sans select-none"
      style={{
        padding: '14px 24px',
        borderBottom: '1px solid var(--hairline-subtle)',
      }}
    >
      <div className="flex items-center min-w-0">
        <span
          className="text-[13px] font-medium tracking-[-0.01em]"
          style={{ color: 'var(--ink-tertiary)' }}
        >
          Studio
        </span>
        <span
          aria-hidden="true"
          className="text-[13px] font-normal mx-[8px]"
          style={{ color: 'var(--hairline-hover)' }}
        >
          /
        </span>
        <span
          className="text-[13.5px] font-semibold tracking-[-0.02em] truncate"
          style={{ color: 'var(--ink-primary)' }}
        >
          {title}
        </span>
        <span
          aria-hidden="true"
          className="w-px h-3 mx-[12px] shrink-0"
          style={{ background: 'var(--hairline-subtle)' }}
        />
        <span
          className="text-[12.5px] font-[450] truncate"
          style={{ color: 'var(--ink-tertiary)' }}
        >
          {descriptor}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Lock
          strokeWidth={1.5}
          className="w-[13px] h-[13px] shrink-0"
          style={{ color: 'var(--ink-tertiary)' }}
          aria-hidden="true"
        />
        <span
          className="text-[12.5px] font-normal"
          style={{ color: 'var(--ink-secondary)' }}
        >
          {privacyText}
        </span>
      </div>
    </header>
  );
}
