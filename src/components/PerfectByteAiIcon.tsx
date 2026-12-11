import { useId, type SVGProps } from 'react';

interface PerfectByteAiIconProps extends SVGProps<SVGSVGElement> {
  /** Pixel size for width and height (defaults to inheriting CSS size when omitted) */
  size?: number;
}

/**
 * Bespoke Sapphire-to-Cyan Prism Aperture SVG.
 * Continuous 4-arc curved optical diamond with central calibration ring matching PB brand DNA.
 */
export default function PerfectByteAiIcon({
  size,
  className = '',
  style,
  ...props
}: PerfectByteAiIconProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `pb-ai-grad-${uid}`;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      width={size}
      height={size}
      aria-hidden="true"
      className={size ? `shrink-0 ${className}` : `w-4 h-4 shrink-0 ${className}`}
      style={style}
      {...props}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--brand-cyan, #06B6D4)" />
          <stop offset="100%" stopColor="var(--brand-sapphire, #4B5EFF)" />
        </linearGradient>
      </defs>
      <path
        d="M 12 2.5 C 13.1 8.2, 15.8 10.9, 21.5 12 C 15.8 13.1, 13.1 15.8, 12 21.5 C 10.9 15.8, 8.2 13.1, 2.5 12 C 8.2 10.9, 10.9 8.2, 12 2.5 Z"
        stroke={`url(#${gradId})`}
        strokeWidth="1.75"
        strokeLinejoin="round"
        fill={`url(#${gradId})`}
        fillOpacity="0.14"
      />
      <circle
        cx="12"
        cy="12"
        r="1.6"
        stroke={`url(#${gradId})`}
        strokeWidth="1.5"
        fill="none"
      />
    </svg>
  );
}
