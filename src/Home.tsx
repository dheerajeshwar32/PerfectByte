import { useState, useEffect, useCallback, type DragEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Logo from './Logo';
import Footer from './Footer';
import PerfectByteAiIcon from './components/PerfectByteAiIcon';
import { useDocumentTitle } from './useDocumentTitle';

export default function Home() {
  useDocumentTitle('Home');
  const [activeIndex, setActiveIndex] = useState(0);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Record that the user has visited for smart PWA mobile bypass
    if (typeof window !== 'undefined') {
      localStorage.setItem('has_visited', 'true');
    }
  }, []);

  interface HomeToolCard {
    id: string;
    title: string;
    desc: string;
    path: string;
    cardBg: string;
    cardBorder: string;
    iconColor: string;
    glowColor: string;
    badge: {
      icon: ReactNode;
      label: ReactNode;
    };
    svg?: ReactNode;
    customIcon?: ReactNode;
  }

  const tools: HomeToolCard[] = [
    {
      id: 'target-compress',
      title: 'Target File Size',
      desc: 'Shrink any image or PDF to fit under strict portal and form upload limits.',
      path: '/target-size',
      cardBg: 'bg-[radial-gradient(120%_100%_at_85%_15%,#DDE7FF_0%,#F4F7FF_48%,#FFFFFF_100%)] dark:bg-[radial-gradient(120%_100%_at_85%_15%,#1B2552_0%,#131726_58%,#0D101B_100%)]',
      cardBorder: 'border-[#C7D7FE] dark:border-[#2B3B80]',
      iconColor: 'text-[#4F67FF]',
      glowColor: 'bg-[#4F67FF]',
      badge: {
        icon: (
          <svg className="w-3.5 h-3.5 text-[#4F67FF]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        ),
        label: <span className="text-[11px] font-mono font-semibold tracking-wider text-[#2D325A] dark:text-[#F0F4FF] uppercase">100% PRIVATE • ON-DEVICE</span>
      },
      svg: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path>
    },
    {
      id: 'bulk-compress',
      title: 'Bulk Compression',
      desc: 'Compress dozens of photos at once in seconds without losing visual quality.',
      path: '/bulk-compress',
      cardBg: 'bg-[radial-gradient(120%_100%_at_85%_15%,#CCFBF1_0%,#F0FDFA_48%,#FFFFFF_100%)] dark:bg-[radial-gradient(120%_100%_at_85%_15%,#0F3234_0%,#131726_58%,#0D101B_100%)]',
      cardBorder: 'border-[#A7F3D0] dark:border-[#1E4E4A]',
      iconColor: 'text-[#0D9488] dark:text-[#2DD4BF]',
      glowColor: 'bg-[#0D9488]',
      badge: {
        icon: (
          <svg className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#2DD4BF]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
          </svg>
        ),
        label: <span className="text-[11px] font-mono font-semibold tracking-wider text-[#2D325A] dark:text-[#F0F4FF] uppercase">100% PRIVATE • ON-DEVICE</span>
      },
      svg: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
    },
    {
      id: 'pdf-tools',
      title: 'PDF Studio',
      desc: 'Combine multiple PDFs or extract specific pages into a single clean document.',
      path: '/pdf-tools',
      cardBg: 'bg-[radial-gradient(120%_100%_at_85%_15%,#FFEDD5_0%,#FFF8F1_48%,#FFFFFF_100%)] dark:bg-[radial-gradient(120%_100%_at_85%_15%,#3B1E14_0%,#131726_58%,#0D101B_100%)]',
      cardBorder: 'border-[#FED7AA] dark:border-[#5C3120]',
      iconColor: 'text-[#EA580C] dark:text-[#FB923C]',
      glowColor: 'bg-[#EA580C]',
      badge: {
        icon: (
          <svg className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        ),
        label: <span className="text-[11px] font-mono font-semibold tracking-wider text-[#2D325A] dark:text-[#F0F4FF] uppercase">LOCAL PDF MANIPULATION</span>
      },
      svg: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
    },
    {
      id: 'image-resizer',
      title: 'Image Resizer',
      desc: 'Resize images to exact pixel dimensions or ready-made social media presets.',
      path: '/resize',
      cardBg: 'bg-[radial-gradient(120%_100%_at_85%_15%,#FFE4E6_0%,#FFF5F6_48%,#FFFFFF_100%)] dark:bg-[radial-gradient(120%_100%_at_85%_15%,#3D1628_0%,#131726_58%,#0D101B_100%)]',
      cardBorder: 'border-[#FECDD3] dark:border-[#5E253A]',
      iconColor: 'text-[#E11D48] dark:text-[#FB7185]',
      glowColor: 'bg-[#E11D48]',
      badge: {
        icon: (
          <svg className="w-3.5 h-3.5 text-[#E11D48] dark:text-[#FB7185]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
          </svg>
        ),
        label: <span className="text-[11px] font-mono font-semibold tracking-wider text-[#2D325A] dark:text-[#F0F4FF] uppercase">PIXEL-PERFECT SCALING</span>
      },
      svg: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"></path>
    },
    {
      id: 'format-converter',
      title: 'Format Converter',
      desc: 'Convert images cleanly between WebP, JPEG, PNG, and AVIF on your device.',
      path: '/convert',
      cardBg: 'bg-[radial-gradient(120%_100%_at_85%_15%,#E0F2FE_0%,#F0F9FF_48%,#FFFFFF_100%)] dark:bg-[radial-gradient(120%_100%_at_85%_15%,#0F2C45_0%,#131726_58%,#0D101B_100%)]',
      cardBorder: 'border-[#BAE6FD] dark:border-[#1E4A70]',
      iconColor: 'text-[#0284C7] dark:text-[#38BDF8]',
      glowColor: 'bg-[#0284C7]',
      badge: {
        icon: (
          <svg className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
          </svg>
        ),
        label: <span className="text-[11px] font-mono font-semibold tracking-wider text-[#2D325A] dark:text-[#F0F4FF] uppercase">MULTI-FORMAT CODECS</span>
      },
      svg: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"></path>
    },
    {
      id: 'ai-assistant',
      title: 'AI Command Center',
      desc: 'Type what you want to do in plain English and let the planner handle the settings.',
      path: '/assistant',
      cardBg: 'bg-[radial-gradient(120%_100%_at_85%_15%,#E0F7FF_0%,#EEF2FF_48%,#FFFFFF_100%)] dark:bg-[radial-gradient(120%_100%_at_85%_15%,#0F2942_0%,#141B38_58%,#0D101B_100%)]',
      cardBorder: 'border-[#BFE3FF] dark:border-[#24417A]',
      iconColor: 'text-[#4B5EFF] dark:text-[#6B7BFF]',
      glowColor: 'bg-[#4B5EFF]',
      badge: {
        icon: <PerfectByteAiIcon size={14} />,
        label: (
          <span className="text-[11px] font-mono font-semibold tracking-wider text-[#1E2448] dark:text-[#F1F5FF] uppercase">
            ON-DEVICE PLANNER
          </span>
        ),
      },
      customIcon: <PerfectByteAiIcon className="w-6 h-6 md:w-8 md:h-8" />,
    }
  ];

  const handleNext = useCallback(() => setActiveIndex((prev) => (prev + 1) % tools.length), [tools.length]);
  const handlePrev = useCallback(() => setActiveIndex((prev) => (prev - 1 + tools.length) % tools.length), [tools.length]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNext, handlePrev]);

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
        const dropped = e.dataTransfer.files;
        if (!dropped || dropped.length === 0) return;
        const fileList = Array.from(dropped);
        if (fileList.length === 1) {
          navigate('/target-size', { state: { initialFiles: fileList } });
        } else {
          navigate('/bulk-compress', { state: { initialFiles: fileList } });
        }
      }}
      className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-50 via-[#F7F8FC] to-white dark:from-[#080A12] dark:via-[#0D101B] dark:to-[#080A12] flex flex-col items-center justify-start pt-20 md:pt-24 relative overflow-x-hidden font-sans transition-colors duration-300 pb-20"
    >
      {/* ─── Background Ambient Logo Prism Glows (Seamless Full-Viewport Glows) ─── */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10">
        <div className="absolute -top-[15%] left-[10%] w-[45vw] h-[45vw] max-w-[650px] max-h-[650px] rounded-full bg-[#00E5FF]/12 dark:bg-[#00E5FF]/[0.07] blur-[140px]"></div>
        <div className="absolute top-[10%] -right-[5%] w-[40vw] h-[40vw] max-w-[550px] max-h-[550px] rounded-full bg-[#5668FF]/14 dark:bg-[#5668FF]/12 blur-[130px]"></div>
        <div className="absolute top-[35%] left-[15%] w-[40vw] h-[40vw] max-w-[550px] max-h-[550px] rounded-full bg-indigo-400/12 dark:bg-indigo-600/[0.08] blur-[150px]"></div>
        <div className="absolute top-[30%] right-[5%] w-[45vw] h-[45vw] max-w-[600px] max-h-[600px] rounded-full bg-[#FF2E93]/10 dark:bg-[#FF2E93]/[0.07] blur-[140px]"></div>
      </div>

      {/* ─── Drag Overlay ─── */}
      <AnimatePresence>
        {isDragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 backdrop-blur-md bg-[#080A12]/85 border-2 border-dashed border-[#5668FF] shadow-[inset_0_0_60px_rgba(86,104,255,0.2)] flex flex-col items-center justify-center gap-4 text-center p-6"
          >
            <div className="w-16 h-16 rounded-2xl bg-[#4B5EFF]/15 text-[#4B5EFF] dark:text-[#6B7BFF] border border-[#4B5EFF]/30 flex items-center justify-center transition-transform duration-300 scale-105">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <p className="text-2xl font-black text-white tracking-tight">Drop Files to Launch Tool</p>
            <p className="text-xs font-mono text-[#9CA6C4]">
              1 file opens <span className="text-[#5668FF] font-bold">Target Compressor</span> · Multiple files open <span className="text-teal-400 font-bold">Bulk Processor</span>
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Top Navigation ─── */}
      <nav className="absolute top-0 left-0 w-full p-4 md:px-10 flex justify-between items-center z-50">
        <Logo />
      </nav>

      {/* ─── Hero Heading (Exact Original with Chromatic 3D Cyan/Magenta Shadow) ─── */}
      <main className="max-w-4xl mx-auto text-center relative z-10 flex flex-col items-center mb-8 md:mb-14 px-4">
        <div className="h-10 flex items-center justify-center mb-4 md:mb-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeIndex}
              initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
              transition={{ duration: 0.25 }}
              className="inline-flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-1.5 rounded-full bg-white/70 dark:bg-white/10 backdrop-blur-xl border border-slate-200/60 dark:border-white/10 shadow-sm cursor-default"
            >
              {tools[activeIndex]?.badge && (
                <>
                  {tools[activeIndex].badge.icon}
                  {tools[activeIndex].badge.label}
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <h1 className="text-[34px] leading-[1.08] sm:text-5xl md:text-6xl font-extrabold tracking-tight text-[#1E2448] dark:text-[#F1F5FF] mb-2 md:mb-4 transition-colors px-3 pb-2 text-center">
          Flawless files. <br className="hidden sm:block" />
          <span
            className="text-[#5668FF] drop-shadow-sm inline-block"
            style={{ textShadow: '-2px 0px 0px rgba(0,255,255,0.8), 2px 0px 0px rgba(255,0,255,0.8)' }}
          >
            Zero compromises.
          </span>
        </h1>
        <p className="text-sm md:text-base text-slate-500 dark:text-slate-400 max-w-xl mt-3 font-normal">
          Professional client-side precision tools engineered for absolute privacy and strict upload limits.
        </p>
      </main>

      {/* ─── Apple-Inspired Glassmorphic Carousel ─── */}
      <div
        onTouchStart={(e) => setTouchStart(e.targetTouches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchStart === null) return;
          const touchEnd = e.changedTouches[0].clientX;
          if (touchStart - touchEnd > 50) handleNext();
          if (touchStart - touchEnd < -50) handlePrev();
          setTouchStart(null);
        }}
        style={{ touchAction: 'pan-y' }}
        className="relative w-full max-w-7xl h-[320px] md:h-[360px] mx-auto flex items-center justify-center z-20 touch-pan-y"
      >
        {tools.map((tool, index) => {
          const isActive = index === activeIndex;
          const isLeft = index === (activeIndex - 1 + tools.length) % tools.length;
          const isRight = index === (activeIndex + 1) % tools.length;

          let xOffset: string;
          let scale: number;
          let zIndex: number;
          let blur: string;
          let opacity: number;

          if (isActive) {
            xOffset = "0%"; scale = 1; zIndex = 30; opacity = 1; blur = "blur(0px)";
          } else if (isLeft) {
            xOffset = "-75%"; scale = 0.92; zIndex = 10; opacity = 0.55; blur = "blur(1.5px)";
          } else if (isRight) {
            xOffset = "75%"; scale = 0.92; zIndex = 10; opacity = 0.55; blur = "blur(1.5px)";
          } else {
            xOffset = "0%"; scale = 0.7; zIndex = 0; opacity = 0; blur = "none";
          }

          return (
            <motion.div
              key={tool.id}
              animate={{ x: xOffset, scale, zIndex, opacity, filter: blur }}
              transition={{ type: "spring", stiffness: 260, damping: 25 }}
              className={`absolute w-full max-w-[345px] sm:max-w-[390px] md:max-w-[460px] mx-auto ${
                isActive ? 'block' : 'hidden md:block'
              } ${opacity === 0 ? 'pointer-events-none' : ''}`}
            >
              <div
                onClick={() => {
                  if (!isActive) setActiveIndex(index);
                }}
                className={`relative overflow-hidden ${tool.cardBg} border ${tool.cardBorder} backdrop-blur-3xl p-5 sm:p-6 md:p-8 rounded-3xl md:rounded-[2.25rem] ${
                  isActive
                    ? 'shadow-[0_30px_60px_-15px_rgba(82,104,255,0.18)] dark:shadow-[0_30px_60px_-15px_rgba(4,6,18,0.65)] ring-1 ring-[#5268FF]/30 cursor-default'
                    : 'cursor-pointer shadow-none'
                } flex flex-col items-start text-left transition-[transform,opacity] duration-500 will-change-[transform,opacity] h-[320px] md:h-[360px] group`}
              >
                {/* Soft ambient corner glow (Apple Frosted Glass Highlight) */}
                <div
                  className={`absolute -top-24 -right-24 w-64 h-64 rounded-full blur-[75px] pointer-events-none transition-opacity duration-700 ${tool.glowColor} ${
                    isActive ? 'opacity-25 dark:opacity-20' : 'opacity-0'
                  }`}
                />
                <div
                  className={`absolute -top-12 -left-12 w-48 h-48 rounded-full blur-[50px] pointer-events-none transition-opacity duration-700 ${tool.glowColor} ${
                    isActive ? 'opacity-15 dark:opacity-10' : 'opacity-0'
                  }`}
                />

                <div className="relative z-10 w-full flex flex-col flex-grow">
                  <div
                    className={`w-12 h-12 md:w-14 md:h-14 rounded-xl md:rounded-2xl flex items-center justify-center mb-4 md:mb-6 bg-white dark:bg-[#191E32] ${tool.iconColor} shadow-sm border border-[#E4E7F2] dark:border-white/10 transition-transform duration-500 ${
                      isActive ? 'scale-100' : 'scale-95'
                    }`}
                  >
                    {tool.customIcon ?? (
                      <svg className="w-6 h-6 md:w-8 md:h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        {tool.svg}
                      </svg>
                    )}
                  </div>

                  <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[#1E2448] dark:text-[#F1F5FF] mb-2 md:mb-3">
                    {tool.title}
                  </h2>

                  <p className="text-[#525B7A] dark:text-[#9CA6C4] text-sm md:text-base font-normal leading-relaxed line-clamp-3 md:line-clamp-none">
                    {tool.desc}
                  </p>
                </div>

                {isActive ? (
                  <motion.button
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className="relative z-10 w-full flex items-center justify-between mt-auto pt-4 md:pt-5 border-t border-[#E4E7F2] dark:border-white/[0.08] group/btn cursor-pointer bg-transparent"
                    aria-label={`Open ${tool.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(tool.path);
                    }}
                  >
                    <span className="text-xs font-bold tracking-wider text-[#1E2448] dark:text-[#F1F5FF] uppercase group-hover/btn:text-[#4B5EFF] transition-colors">
                      OPEN TOOL
                    </span>
                    <div className="w-8 h-8 md:w-10 md:h-10 rounded-full pb-prism-btn flex items-center justify-center transition-transform duration-300 group-hover/btn:scale-105 group-hover/btn:translate-x-1">
                      <svg className="w-3.5 h-3.5 md:w-4 md:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path>
                      </svg>
                    </div>
                  </motion.button>
                ) : (
                  <div
                    aria-hidden="true"
                    className="relative z-10 w-full flex items-center justify-between mt-auto pt-4 md:pt-5 border-t border-[#E4E7F2]/70 dark:border-white/[0.06] opacity-50"
                  >
                    <span className="text-xs font-bold tracking-wider text-[#525B7A] dark:text-[#9CA6C4] uppercase">
                      OPEN TOOL
                    </span>
                    <div className="w-8 h-8 md:w-10 md:h-10 rounded-full pb-btn-secondary flex items-center justify-center">
                      <svg className="w-3.5 h-3.5 md:w-4 md:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path>
                      </svg>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* ─── Apple-Inspired Circular Carousel Controls ─── */}
      <div className="flex items-center gap-4 md:gap-6 mt-8 md:mt-12 z-30 mb-12">
        <button
          onClick={handlePrev}
          aria-label="Previous tool"
          className="w-10 h-10 md:w-12 md:h-12 rounded-full pb-btn-secondary flex items-center justify-center cursor-pointer"
        >
          <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path>
          </svg>
        </button>

        <div className="flex items-center gap-2" role="tablist" aria-label="Tool selection">
          {tools.map((tool, idx) => (
            <button
              key={tool.id}
              type="button"
              role="tab"
              aria-selected={idx === activeIndex}
              aria-label={`Jump to ${tool.title}`}
              onClick={() => setActiveIndex(idx)}
              className="min-w-[28px] min-h-[28px] p-1.5 flex items-center justify-center rounded-full cursor-pointer focus:outline-none"
            >
              <span
                className={`h-2.5 rounded-full transition-transform duration-300 ${
                  idx === activeIndex
                    ? 'w-8 pb-prism-bar'
                    : 'w-2.5 bg-slate-300/80 dark:bg-white/20 hover:bg-slate-400 dark:hover:bg-white/35'
                }`}
              />
            </button>
          ))}
        </div>

        <button
          onClick={handleNext}
          aria-label="Next tool"
          className="w-10 h-10 md:w-12 md:h-12 rounded-full pb-btn-secondary flex items-center justify-center cursor-pointer"
        >
          <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path>
          </svg>
        </button>
      </div>

      <Footer />
    </div>
  );
}
