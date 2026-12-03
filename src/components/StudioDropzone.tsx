import { type ReactNode, type DragEvent } from 'react';
import { Lock } from 'lucide-react';

interface StudioDropzoneProps {
  isDragging: boolean;
  onDrop: (e: DragEvent<HTMLDivElement>) => void;
  onDragOver: (e: DragEvent<HTMLDivElement>) => void;
  onDragLeave: (e: DragEvent<HTMLDivElement>) => void;
  onClick?: () => void;
  fileInput?: ReactNode;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  iconColor?: string;
  formats?: string[];
  isProcessing?: boolean;
  processingMessage?: string;
  className?: string;
}

export default function StudioDropzone({
  isDragging,
  onDrop,
  onDragOver,
  onDragLeave,
  onClick,
  fileInput,
  title,
  subtitle = 'Drag & drop anywhere, or click to browse files from device',
  icon,
  iconColor = 'text-blue-500',
  formats = ['PNG', 'JPEG', 'WebP', 'PDF'],
  isProcessing = false,
  processingMessage = 'Optimizing and converging...',
  className = '',
}: StudioDropzoneProps) {
  return (
    <div
      onDrop={onDrop}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onClick={(e) => {
        if ((e.target as HTMLElement).tagName === 'INPUT') return;
        onClick?.();
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).tagName === 'INPUT') return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.();
        }
      }}
      aria-label={title}
      className={`group relative w-full min-h-0 py-5 px-4 md:min-h-[480px] md:py-12 md:px-8 md:flex-1 rounded-2xl md:rounded-3xl border-2 border-dashed transition-all duration-300 flex flex-col items-center justify-center cursor-pointer overflow-hidden ${
        isDragging
          ? 'border-[#5668FF] bg-[#EEF2FF] dark:bg-[#171C30] scale-[1.008] shadow-[0_0_35px_rgba(86,104,255,0.28),0_0_25px_rgba(0,229,255,0.16)]'
          : 'bg-[radial-gradient(circle_at_50%_45%,#EBF0FF_0%,#F6F8FC_55%,#FFFFFF_100%)] dark:bg-[radial-gradient(circle_at_50%_45%,#171C30_0%,#111524_62%,#0B0E1A_100%)] border-[#C7D4FF] dark:border-white/[0.14] hover:border-[#5668FF] dark:hover:border-[#5668FF]/70 hover:shadow-[0_12px_40px_-15px_rgba(86,104,255,0.22)]'
      } ${className}`}
      style={{
        boxShadow: 'inset 0 1px 0 0 var(--pb-specular)',
        touchAction: 'pan-y',
      }}
    >
      {/* Background ambient center dual-prism spotlight */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-[#5668FF]/[0.06] pointer-events-none blur-3xl" />

      {fileInput}

      {/* Top formats badge strip (hidden on mobile to preserve vertical space) */}
      <div className="relative z-10 w-full hidden md:flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {formats.map((fmt) => (
            <span
              key={fmt}
              className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-white/90 dark:bg-[#171C30] text-[#5A628A] dark:text-slate-300 border border-[#E2E8F8] dark:border-white/[0.08] shadow-sm"
            >
              {fmt}
            </span>
          ))}
        </div>
      </div>

      {/* Center 3D-Style Floating Icon & Callout */}
      <div className="relative z-10 flex flex-col items-center text-center my-auto py-2 md:py-6 max-w-md">
        <div className="relative mb-2.5 md:mb-5">
          {/* Logo Chromatic Split Glitter Glow behind squircle (Cyan Left + Magenta Right) */}
          <div className="absolute -inset-2 -left-4 rounded-2xl bg-[#00E5FF]/20 dark:bg-[#00E5FF]/25 blur-xl scale-110 group-hover:scale-125 transition-transform duration-500" />
          <div className="absolute -inset-2 -right-4 rounded-2xl bg-[#FF2E93]/18 dark:bg-[#FF2E93]/22 blur-xl scale-110 group-hover:scale-125 transition-transform duration-500" />

          {/* Squircle icon card */}
          <div className="relative w-12 h-12 md:w-16 md:h-16 rounded-2xl bg-white dark:bg-[#171C30] shadow-[0_8px_24px_rgba(86,104,255,0.20),-4px_0_16px_rgba(0,229,255,0.16),4px_0_16px_rgba(255,46,147,0.14)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.55),-4px_0_18px_rgba(0,229,255,0.18),4px_0_18px_rgba(255,46,147,0.18)] border border-[#E2E8F8] dark:border-white/[0.12] flex items-center justify-center group-hover:scale-105 group-hover:-translate-y-1 transition-all duration-300 text-[#5668FF] dark:text-[#7D8BFF]">
            {icon || (
              <svg className={`w-6 h-6 md:w-8 md:h-8 ${iconColor}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
            )}
          </div>
        </div>

        <h3 className="text-base md:text-xl font-bold tracking-tight text-[#2D325A] dark:text-[#F8FAFC] mb-1 md:mb-2 text-center">
          {isProcessing ? processingMessage : title}
        </h3>

        <p className="text-xs md:text-sm text-[#5A628A] dark:text-slate-400 leading-relaxed mb-3 md:mb-5 text-center max-w-xs md:max-w-md">
          {subtitle}
        </p>

        {/* Action pills: native button on mobile, keycaps on desktop */}
        <div className="flex items-center gap-2">
          {/* ⌘V Paste (desktop only) */}
          <div className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/90 dark:bg-[#171C30] border border-[#E2E8F8] dark:border-white/[0.08] shadow-sm text-xs font-mono text-[#5A628A] dark:text-slate-300">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[#EEF2FF] dark:bg-[#1F2640] text-[10px] font-bold text-[#2D325A] dark:text-[#F8FAFC]">⌘V</kbd>
              <span className="text-[11px]">Paste</span>
            </span>
            <span className="text-[#C7D4FF] dark:text-white/20">·</span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[#EEF2FF] dark:bg-[#1F2640] text-[10px] font-bold text-[#2D325A] dark:text-[#F8FAFC]">↵</kbd>
              <span className="text-[11px]">Browse</span>
            </span>
          </div>

          {/* Mobile Tap Trigger */}
          <span className="inline-flex md:hidden pb-prism-btn px-4 py-2 rounded-full text-xs font-semibold active:scale-95 transition">
            Choose File
          </span>
        </div>
      </div>

      {/* Bottom Micro-Trust Bar (hidden on mobile to eliminate clutter) */}
      <div className="relative z-10 w-full pt-4 border-t border-[#E2E8F8] dark:border-white/[0.08] hidden md:flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-mono text-[#5A628A] dark:text-slate-400">
        <div className="flex items-center">
          <Lock className="w-3.5 h-3.5 text-[#5668FF] dark:text-[#00E5FF] inline-block mr-1.5 -mt-0.5" />
          <span className="font-semibold text-[#5A628A] dark:text-slate-300">Files never leave your device</span>
        </div>

        <div className="flex items-center gap-1 text-[10px] text-[#848DB3] dark:text-slate-400">
          <span>Instant &amp; Lossless</span>
        </div>
      </div>
    </div>
  );
}
