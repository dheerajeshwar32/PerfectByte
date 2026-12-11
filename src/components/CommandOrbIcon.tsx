import type { SVGProps } from 'react';

interface CommandOrbIconProps extends SVGProps<SVGSVGElement> {
  /** Renders a calibrated 3px precision center core accent dot for the hero emblem */
  showCoreAccent?: boolean;
}

/**
 * Architectural precision reticle / concentric command node (1.5px stroke).
 * Monochrome instrument glyph replacing generic cartoon sparkles across AI & Security chrome.
 */
export default function CommandOrbIcon({
  showCoreAccent = false,
  className = 'w-4 h-4',
  ...props
}: CommandOrbIconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Calibrated 4-way precision crosshair axes */}
      <path d="M8 1.5V4.25" />
      <path d="M8 11.75V14.5" />
      <path d="M1.5 8H4.25" />
      <path d="M11.75 8H14.5" />
      {/* Precision octagonal/circular optical node */}
      <circle cx="8" cy="8" r="2.75" />
      {showCoreAccent ? (
        <circle cx="8" cy="8" r="1.15" fill="#10B981" stroke="none" />
      ) : null}
    </svg>
  );
}
