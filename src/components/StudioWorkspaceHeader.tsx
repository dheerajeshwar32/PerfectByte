import { Lock, ChevronRight } from 'lucide-react';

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
  privacyText = '100% Private · Processed on your device',
}: StudioWorkspaceHeaderProps) {
  return (
    <header
      className="relative z-10 hidden md:flex items-center justify-between font-sans select-none"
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

        <span
          className="text-[14px] font-[650] tracking-[-0.02em] truncate"
          style={{ color: 'var(--ink-primary)' }}
        >
          {title}
        </span>

        <span
          className="text-[11.5px] font-[550] tracking-[-0.005em] rounded-full truncate"
          style={{
            background: 'var(--surface-sapphire-tint)',
            border: '1px solid rgba(75, 94, 255, 0.14)',
            color: 'var(--brand-sapphire)',
            padding: '2px 9px',
          }}
        >
          {descriptor}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Lock
          size={13}
          strokeWidth={1.6}
          aria-hidden="true"
          className="shrink-0"
          style={{ color: 'var(--brand-sapphire)', opacity: 0.78 }}
        />
        <span
          className="text-[12.5px] font-medium"
          style={{ color: 'var(--ink-secondary)' }}
        >
          {privacyText}
        </span>
      </div>
    </header>
  );
}
