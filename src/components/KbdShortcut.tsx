import { useMemo } from 'react';

interface KbdShortcutProps {
  /** Key sequence to render; use 'mod' for platform Command/Ctrl modifier */
  keys: readonly string[];
  /** Visual variant retained for API compatibility */
  variant?: 'default' | 'tactile';
  /** Optional class override on the wrapper */
  className?: string;
}

function isAppleDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {
    userAgentData?: { platform?: string };
  };
  const platform = nav.userAgentData?.platform || navigator.platform || navigator.userAgent || '';
  return /mac|iphone|ipad|ipod/i.test(platform);
}

/**
 * OS-aware keyboard shortcut keycap group.
 * Renders crisp separated micro-keycaps using tactile ceramic/obsidian hairline tokens.
 */
export default function KbdShortcut({
  keys,
  className = '',
}: KbdShortcutProps) {
  const isApple = useMemo(() => isAppleDevice(), []);

  const resolvedKeys = keys.map((key) => {
    if (key.toLowerCase() === 'mod') {
      return isApple ? '⌘' : 'Ctrl';
    }
    return key;
  });

  return (
    <span
      className={`inline-flex items-center gap-[3px] select-none ${className}`}
      aria-label={resolvedKeys.join(' + ')}
    >
      {resolvedKeys.map((label, idx) => (
        <kbd
          key={`${label}-${idx}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2px 5px',
            borderRadius: '5px',
            fontFamily: 'var(--font-mono)',
            fontSize: '11px',
            lineHeight: 1,
            fontVariantNumeric: 'tabular-nums',
            background: 'var(--surface-whisper)',
            border: '1px solid var(--hairline-subtle)',
            boxShadow: '0 1px 0 var(--hairline-subtle)',
            color: 'var(--ink-secondary)',
          }}
          className="font-medium tracking-tight"
        >
          {label}
        </kbd>
      ))}
    </span>
  );
}
