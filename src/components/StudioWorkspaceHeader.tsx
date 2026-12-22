import { ShieldCheck, ChevronRight } from 'lucide-react';

interface StudioWorkspaceHeaderProps {
  /** Active tool name (e.g. Target File Size) */
  title: string;
  /** Feather-light sentence/title-case capability whisper */
  descriptor: string;
  /** Calm privacy whisper shown on the right */
  privacyText?: string;
}

/**
 * Refined editorial workspace breadcrumb strip shared across all 6 studio tabs.
 * Harmonized midnight-indigo typography, ChevronRight divider, and sapphire whisper pill.
 */
export default function StudioWorkspaceHeader({
  title,
  descriptor,
  privacyText = 'Files processed on this device',
}: StudioWorkspaceHeaderProps) {
  return (
    <header
      className="relative z-10 hidden lg:flex items-center justify-between font-sans select-none"
      style={{
        padding: '14px 24px',
        borderBottom: '1px solid var(--hairline-indigo)',
      }}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="text-[13px] font-medium tracking-[-0.01em]"
          style={{ color: 'var(--ink-tertiary)' }}
        >
          Studio
        </span>

        <ChevronRight
          size={12}
          strokeWidth={1.75}
          aria-hidden="true"
          className="shrink-0"
          style={{ color: 'var(--ink-tertiary)', opacity: 0.55 }}
        />

        <h1
          className="text-[14px] font-[650] tracking-[-0.02em] truncate"
          style={{ color: 'var(--ink-primary)' }}
        >
          {title}
        </h1>

        <span
          className="pb-header-pill text-[11.5px] font-[600] tracking-[-0.005em] rounded-full truncate"
          style={{ padding: '2.5px 10px' }}
        >
          {descriptor}
        </span>
      </div>

      <div className="pb-header-privacy flex items-center gap-1.5 shrink-0 rounded-full px-3 py-1">
        <ShieldCheck
          size={13}
          strokeWidth={1.9}
          aria-hidden="true"
          className="shrink-0"
        />
        <span className="text-[12px] font-medium">
          {privacyText}
        </span>
      </div>
    </header>
  );
}
