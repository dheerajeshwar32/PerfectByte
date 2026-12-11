import { type ReactNode, type DragEvent } from 'react';
import { Lock } from 'lucide-react';
import KbdShortcut from './KbdShortcut';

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
  footerRightText?: string;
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
  footerRightText = 'Instant • Zero-Upload Engine',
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
      className={`group relative w-full min-h-0 py-6 px-4 md:min-h-[480px] md:py-12 md:px-8 md:flex-1 rounded-2xl md:rounded-3xl border-2 border-dashed transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] flex flex-col items-center justify-center cursor-pointer overflow-hidden ${
        isDragging
          ? 'border-[#5668FF] bg-[#F1F5FF] dark:bg-[#191E32] scale-[1.01] shadow-[0_0_40px_rgba(86,104,255,0.24)]'
          : 'bg-[radial-gradient(circle_at_50%_45%,#F3F6FF_0%,#FAFBFE_58%,#FFFFFF_100%)] dark:bg-[radial-gradient(circle_at_50%_45%,#191E32_0%,#131726_62%,#0D101B_100%)] border-[#DCE2F2] dark:border-white/[0.12] hover:border-[#5668FF]/70 dark:hover:border-[#5668FF]/70 hover:shadow-[0_12px_36px_-15px_rgba(86,104,255,0.16)]'
      } ${className}`}
      style={{
        boxShadow: 'inset 0 1px 0 0 var(--pb-specular)',
        touchAction: 'pan-y',
      }}
    >
      {/* Background ambient center spotlight */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-[#5668FF]/[0.05] pointer-events-none blur-3xl" />

      {fileInput}

      {/* Center 3D-Style Floating Icon & Callout */}
      <div className="relative z-10 flex flex-col items-center text-center my-auto py-3 md:py-6 max-w-md">
        <div className="relative mb-3 md:mb-5">
          {/* Optical Cyan & Magenta Split Halo behind upload squircle */}
          <div className="absolute -inset-2 -left-4 rounded-2xl bg-[#00E5FF]/15 dark:bg-[#00E5FF]/20 blur-xl scale-105 group-hover:scale-120 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]" />
          <div className="absolute -inset-2 -right-4 rounded-2xl bg-[#FF2E93]/12 dark:bg-[#FF2E93]/18 blur-xl scale-105 group-hover:scale-120 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]" />

          {/* Squircle icon card */}
          <div
            className={`relative w-12 h-12 md:w-16 md:h-16 rounded-2xl bg-white dark:bg-[#191E32] shadow-[0_8px_22px_rgba(45,50,90,0.08),-3px_0_12px_rgba(0,229,255,0.12),3px_0_12px_rgba(255,46,147,0.10)] dark:shadow-[0_10px_28px_rgba(4,6,18,0.58),-3px_0_16px_rgba(0,229,255,0.16),3px_0_16px_rgba(255,46,147,0.16)] border border-[#E4E7F2] dark:border-white/[0.12] flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] text-[#5668FF] dark:text-[#818EFF] ${
              isDragging
                ? 'scale-110 -translate-y-1.5 border-[#5668FF]/60 shadow-[0_14px_30px_rgba(86,104,255,0.24)]'
                : 'group-hover:scale-105 group-hover:-translate-y-1'
            }`}
          >
            {icon || (
              <svg className={`w-6 h-6 md:w-8 md:h-8 ${iconColor}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
            )}
          </div>
        </div>

        <h3 className="text-base md:text-xl font-bold font-sans tracking-tight text-[#2D325A] dark:text-[#F8FAFC] mb-1.5 md:mb-2 text-center">
          {isProcessing ? processingMessage : title}
        </h3>

        <p className="text-xs md:text-sm font-sans text-[#5A628A] dark:text-slate-400 leading-relaxed mb-4 md:mb-5 text-center max-w-xs md:max-w-md">
          {subtitle}
        </p>

        {/* Action pills */}
        <div className="flex flex-col items-center gap-3">
          <div className="hidden md:inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#191E32] border border-[#E4E7F2] dark:border-white/[0.08] shadow-sm text-xs font-sans text-[#5A628A] dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <KbdShortcut keys={['mod', 'V']} />
              <span className="text-[11px] font-medium">Paste</span>
            </span>
            <span className="text-[#DCE2F2] dark:text-white/20">·</span>
            <span className="inline-flex items-center gap-1.5">
              <KbdShortcut keys={['↵']} />
              <span className="text-[11px] font-medium">Browse</span>
            </span>
          </div>

          <span className="inline-flex md:hidden pb-prism-btn px-4 py-2 rounded-full text-xs font-semibold active:scale-95 transition">
            Choose File
          </span>

          {/* Centered Format Pills Row */}
          {formats.length > 0 && (
            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              {formats.map((fmt) => (
                <span
                  key={fmt}
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider bg-white/90 dark:bg-[#191E32] text-[#5A628A] dark:text-slate-300 border border-[#E4E7F2] dark:border-white/[0.08] shadow-sm"
                >
                  {fmt}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Micro-Trust Bar */}
      <div className="relative z-10 w-full pt-4 border-t border-[#E4E7F2] dark:border-white/[0.08] hidden md:flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-sans text-[#5A628A] dark:text-slate-400">
        <div className="flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-[#5668FF] dark:text-[#00E5FF] shrink-0" />
          <span className="font-medium text-[#5A628A] dark:text-slate-300">Files never leave your device</span>
        </div>

        <div className="flex items-center gap-1 text-[11px] font-sans font-medium text-[#848DB3] dark:text-slate-400">
          <span>{footerRightText}</span>
        </div>
      </div>
    </div>
  );
}
