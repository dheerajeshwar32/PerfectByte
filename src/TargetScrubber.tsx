import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { haptic } from './usePWA';
import {
  Landmark,
  FileCheck,
  MessageCircle,
  GraduationCap,
  Briefcase,
  Mail,
  Pencil,
} from 'lucide-react';

interface TargetScrubberProps {
  value: number; // in KB
  onChange: (kb: number) => void;
  onPresetSelect?: (label: string, kb: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}

/** Real-world submission portal limits and presets */
const DETENTS = [
  { kb: 10, label: '10K' },
  { kb: 25, label: '25K' },
  { kb: 50, label: '50K' },
  { kb: 100, label: '100K' },
  { kb: 200, label: '200K' },
  { kb: 500, label: '500K' },
  { kb: 1000, label: '1M' },
  { kb: 2000, label: '2M' },
  { kb: 5000, label: '5M' },
  { kb: 10000, label: '10M' },
];

const PRESETS = [
  { label: 'Govt Portal', sub: 'Under 100 KB', icon: Landmark, kb: 100 },
  { label: 'Strict Portal', sub: 'Under 200 KB', icon: FileCheck, kb: 200 },
  { label: 'WhatsApp', sub: 'Under 50 KB', icon: MessageCircle, kb: 50 },
  { label: 'University', sub: 'Under 500 KB', icon: GraduationCap, kb: 500 },
  { label: 'LinkedIn', sub: 'Under 2 MB', icon: Briefcase, kb: 2000 },
  { label: 'Email Safe', sub: 'Under 5 MB', icon: Mail, kb: 5000 },
];

function kbToPercent(kb: number, min: number, max: number): number {
  const logMin = Math.log(Math.max(1, min));
  const logMax = Math.log(max);
  const logVal = Math.log(Math.max(min, Math.min(max, kb)));
  return Math.max(0, Math.min(100, ((logVal - logMin) / (logMax - logMin)) * 100));
}

function percentToKb(pct: number, min: number, max: number): number {
  const logMin = Math.log(Math.max(1, min));
  const logMax = Math.log(max);
  const logVal = logMin + (pct / 100) * (logMax - logMin);
  return Math.round(Math.exp(logVal));
}

export default function TargetScrubber({
  value,
  onChange,
  onPresetSelect,
  min = 10,
  max = 10000,
  disabled = false,
}: TargetScrubberProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(String(value));
  const inputRef = useRef<HTMLInputElement>(null);
  const lastDetentRef = useRef<number | null>(null);

  const sliderPercent = useMemo(() => kbToPercent(value, min, max), [value, min, max]);

  const handleSliderChange = useCallback(
    (rawPct: number) => {
      let chosenKb = percentToKb(rawPct, min, max);
      let matchedDetent: number | null = null;

      for (const d of DETENTS) {
        const detentPct = kbToPercent(d.kb, min, max);
        if (Math.abs(rawPct - detentPct) <= 2.2) {
          chosenKb = d.kb;
          matchedDetent = d.kb;
          break;
        }
      }

      if (matchedDetent !== null) {
        if (lastDetentRef.current !== matchedDetent) {
          lastDetentRef.current = matchedDetent;
          haptic(10);
        }
      } else {
        lastDetentRef.current = null;
      }

      onChange(chosenKb);
    },
    [min, max, onChange]
  );

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const commitEdit = () => {
    const parsed = Math.max(min, Math.min(max, parseInt(editValue, 10) || value));
    onChange(parsed);
    setIsEditing(false);
  };


  return (
    <div className="space-y-3 md:space-y-4 rounded-2xl p-3.5 sm:p-5 border border-[#E4E7F2] dark:border-white/[0.08] bg-white dark:bg-[#131726] backdrop-blur-xl shadow-[0_10px_30px_-12px_rgba(45,50,90,0.06)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
      {/* ─── Digital Byte Readout Hardware Card ─── */}
      <div className="relative overflow-hidden rounded-2xl p-3.5 md:p-6 pb-jewel-card text-white">
        {/* Subtle Cyan + Magenta Chromatic Corner Sparks */}
        <div className="absolute -top-12 -left-12 w-36 h-36 rounded-full bg-[#00E5FF]/15 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-12 -right-12 w-36 h-36 rounded-full bg-[#FF2E93]/15 blur-2xl pointer-events-none" />
        {/* Subtle grid mesh background */}
        <div className="absolute inset-0 pb-dot-matrix opacity-20 pointer-events-none" />

        <div className="relative z-10 flex items-center justify-between gap-2 whitespace-nowrap text-[10px] sm:text-[11px] mb-1.5">
          <span className="text-[10px] sm:text-[11px] font-mono uppercase font-bold tracking-widest text-[#C7D4FF]">
            MAXIMUM FILE SIZE
          </span>
        </div>

        {/* Center Readout (Seamless Inline Click-to-Edit) */}
        <div className="relative z-10 flex flex-col items-center justify-center py-1">
          {isEditing ? (
            <div className="min-h-[54px] flex items-baseline justify-center gap-2 px-3">
              <input
                ref={inputRef}
                type="number"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onBlur={commitEdit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitEdit();
                  if (e.key === 'Escape') {
                    setIsEditing(false);
                    setEditValue(String(value));
                  }
                }}
                min={min}
                max={max}
                aria-label="Target file size in kilobytes"
                style={{ width: `${Math.max(2, String(editValue || value).length) + 0.5}ch` }}
                className="text-4xl sm:text-5xl font-extrabold font-mono tabular-nums text-center bg-transparent border-b-2 border-[#00E5FF] outline-none text-white tracking-tight leading-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <span className="text-xl sm:text-2xl font-black font-mono chromatic-accent">KB</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (disabled) return;
                setEditValue(String(value));
                setIsEditing(true);
              }}
              disabled={disabled}
              className="group relative min-h-[54px] inline-flex items-baseline justify-center gap-2 px-5 py-0.5 rounded-xl hover:bg-white/[0.06] transition-colors cursor-text disabled:cursor-not-allowed"
              aria-label={`Target: ${value} KB. Click to directly type size.`}
              title="Click to edit target size"
            >
              <span className="text-4xl sm:text-5xl font-extrabold font-mono tabular-nums text-white tracking-tight leading-none border-b border-dashed border-transparent group-hover:border-white/40 transition-colors drop-shadow-md">
                {value.toLocaleString()}
              </span>
              <span className="text-xl sm:text-2xl font-black font-mono chromatic-accent">KB</span>
              <Pencil className="w-3.5 h-3.5 text-[#C7D4FF]/80 opacity-80 group-hover:opacity-100 transition-opacity absolute right-1 top-1/2 -translate-y-1/2 pointer-events-none" />
            </button>
          )}

          {/* Clean Sub-Text: Human sans copy with crisp tabular mono limit */}
          <div className="mt-1.5 text-xs font-sans font-medium text-[#C7D2FE]">
            Aim to fit within{' '}
            <span className="font-mono font-bold text-white tabular-nums">
              {value.toLocaleString()} KB
            </span>
          </div>
        </div>
      </div>

      {/* ─── Unified Tactile Ruler Scrubber Track ─── */}
      <div className="space-y-1.5 pt-1">
        <div className="group/slider relative py-2.5 flex items-center">
          {/* 4px Precision Slider Track with Cyan-to-Indigo Prism Fill */}
          <div className="relative h-1 w-full rounded-full bg-[#E4E7F2] dark:bg-[#191E32] overflow-hidden">
            <div
              className="absolute left-0 top-0 h-full rounded-full pb-prism-bar transition-[width] duration-75"
              style={{ width: `${sliderPercent}%` }}
            />
          </div>

          {/* Tactile 18px White Thumb */}
          <div
            className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[18px] h-[18px] rounded-full bg-white border-2 border-[#5668FF] shadow-[0_2px_10px_rgba(86,104,255,0.45),-2px_0_8px_rgba(0,229,255,0.28),2px_0_8px_rgba(255,46,147,0.22)] z-10 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/slider:scale-110 group-active/slider:scale-110"
            style={{ left: `calc(9px + (${sliderPercent} / 100) * (100% - 18px))` }}
          />

          {/* Invisible interactive range input covering the full slider */}
          <input
            type="range"
            min="0"
            max="100"
            step="0.1"
            value={sliderPercent}
            onChange={(e) => handleSliderChange(Number(e.target.value))}
            disabled={disabled}
            aria-label="Target file size scrubber"
            aria-valuetext={`${value} KB`}
            onKeyDown={(event) => {
              const steps: Record<string, number> = {
                ArrowRight: value + 1, ArrowUp: value + 1, ArrowLeft: value - 1, ArrowDown: value - 1,
                Home: min, End: max, PageUp: value + 25, PageDown: value - 25,
              };
              if (Object.hasOwn(steps, event.key)) {
                event.preventDefault();
                onChange(Math.max(min, Math.min(max, steps[event.key])));
              }
            }}
            className="absolute inset-0 w-full h-full opacity-0 cursor-grab active:cursor-grabbing z-20 touch-pan-y [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6"
          />
        </div>

        {/* SVG Ruler Tick Marks & Full-Rail Graduations */}
        <div className="pb-ruler relative w-full px-[9px] select-none">
          <svg className="w-full h-3.5 select-none overflow-visible" viewBox="0 0 1000 14" preserveAspectRatio="none" aria-hidden="true">
            {Array.from({ length: 41 }, (_, i) => {
              const x = (i / 40) * 1000;
              const pctPos = (i / 40) * 100;
              const isFilled = pctPos <= sliderPercent;
              return (
                <line
                  key={`fine-${i}`}
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={i % 4 === 0 ? 7 : 3.5}
                  stroke="currentColor"
                  strokeWidth="1"
                  className={
                    isFilled
                      ? 'text-[#5668FF]/45 dark:text-[#00E5FF]/40'
                      : 'text-[#C7D4FF] dark:text-white/15'
                  }
                />
              );
            })}

            {DETENTS.map((d) => {
              const pct = kbToPercent(d.kb, min, max);
              const x = (pct / 100) * 1000;
              const isSelected = d.kb === value;
              const isPassed = d.kb <= value;
              const isMajor = ['10K', '50K', '200K', '1M', '10M'].includes(d.label);

              return (
                <line
                  key={`tick-${d.label}`}
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={isSelected ? 14 : 9}
                  stroke="currentColor"
                  strokeWidth={isSelected ? '3' : '1.5'}
                  className={`${isMajor ? '' : 'hidden sm:block'} ${
                    isSelected
                      ? 'text-[#5668FF] dark:text-[#00E5FF]'
                      : isPassed
                        ? 'text-[#5668FF]/70 dark:text-[#00E5FF]/60'
                        : 'text-[#94A3B8] dark:text-slate-500'
                  }`}
                />
              );
            })}
          </svg>

          <div className="pb-ruler-labels relative w-full h-7 mt-1">
            {DETENTS.map((d) => {
              const pct = kbToPercent(d.kb, min, max);
              const isSelected = d.kb === value;
              const isMajor = ['10K', '50K', '200K', '1M', '10M'].includes(d.label);
              const alignClass =
                d.kb >= max ? '-translate-x-full' : d.kb <= min ? 'translate-x-0' : '-translate-x-1/2';

              return (
                <button
                  key={d.label}
                  disabled={disabled}
                  aria-label={`Set limit to ${d.kb} KB`}
                  aria-pressed={isSelected}
                  type="button"
                  onClick={() => {
                    onChange(d.kb);
                    haptic(10);
                  }}
                  style={{ left: `${pct}%` }}
                  className={`absolute top-0 ${alignClass} min-w-6 min-h-7 text-[11px] leading-none font-mono tabular-nums cursor-pointer transition-colors ${
                    isMajor ? 'block' : 'pb-ruler-minor'
                  } ${
                    isSelected
                      ? 'font-bold text-[#3F51D8] dark:text-[#00E5FF]'
                      : 'text-[#5A628A] dark:text-slate-400 hover:text-[#2D325A] dark:hover:text-white'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ─── Quick Portal Presets Grid (2-Column Bento Tiles) ─── */}
      <div className="space-y-2 pt-0.5">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#616B8D] dark:text-[#A3AECE] font-bold block">
          QUICK PORTAL LIMITS
        </span>
        <div className="grid grid-cols-2 gap-2">
          {PRESETS.map((p) => {
            const isCurrent = value === p.kb;
            const IconComp = p.icon;
            return (
              <button
                key={p.label}
                aria-pressed={isCurrent}
                type="button"
                disabled={disabled}
                onClick={() => {
                  onChange(p.kb);
                  onPresetSelect?.(p.label, p.kb);
                  haptic(10);
                }}
                className={`p-2 min-[400px]:p-2.5 rounded-xl text-left flex items-center gap-1.5 min-[400px]:gap-2.5 cursor-pointer ${
                  isCurrent ? 'pb-tile-active' : 'pb-tile-idle'
                }`}
              >
                <div
                  className={`hidden min-[360px]:flex w-8 h-8 rounded-lg items-center justify-center shrink-0 transition-colors ${
                    isCurrent
                      ? 'pb-chip-active border-transparent'
                      : 'bg-white dark:bg-[#131726] text-[#5668FF] dark:text-[#818EFF] border border-[#DCE4F2] dark:border-white/[0.08] shadow-sm'
                  }`}
                >
                  <IconComp className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-sans font-bold text-[#2D325A] dark:text-[#F8FAFC] leading-tight">
                    {p.label}
                  </div>
                  <div className="text-[11px] font-sans text-[#5A628A] dark:text-slate-400 font-medium">
                    {p.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
