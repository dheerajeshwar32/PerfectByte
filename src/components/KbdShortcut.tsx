import { useMemo } from 'react';

interface KbdShortcutProps {
  /** Key sequence to render; use 'mod' for platform Command/Ctrl modifier */
  keys: readonly string[];
  /** Visual variant for neutral chrome vs AI accent chrome */
  variant?: 'default' | 'ai';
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
 * Renders each key as an isolated micro-keycap so modifier + letter glyphs never collide.
 */
export default function KbdShortcut({
  keys,
  variant = 'default',
  className = '',
}: KbdShortcutProps) {
  const isApple = useMemo(() => isAppleDevice(), []);

  const resolvedKeys = keys.map((key) => {
    if (key.toLowerCase() === 'mod') {
      return isApple ? '⌘' : 'Ctrl';
    }
    return key;
  });

  const capClasses =
    variant === 'ai'
      ? 'bg-[#7C3AED]/10 dark:bg-[#A855F7]/20 text-[#6D28D9] dark:text-[#DDD6FE] border border-[#DDD6FE]/80 dark:border-[#A855F7]/30'
      : 'bg-[#F4F6FA] dark:bg-[#212842] text-[#2D325A] dark:text-[#F8FAFC] border border-[#DCE2F2]/90 dark:border-white/[0.10] shadow-[inset_0_-1px_0_rgba(45,50,90,0.06)] dark:shadow-[inset_0_-1px_0_rgba(0,0,0,0.28)]';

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
            gap: '3px',
            padding: '2px 5px',
            borderRadius: '5px',
            fontFamily: 'var(--font-mono)',
            fontSize: '11px',
            lineHeight: 1,
          }}
          className={`font-semibold tracking-tight ${capClasses}`}
        >
          {label}
        </kbd>
      ))}
    </span>
  );
}
