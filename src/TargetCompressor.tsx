import { useState, useRef, useEffect, type ChangeEvent, type DragEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Sparkles, ChevronUp, ChevronDown, Search, MoveHorizontal, X } from 'lucide-react';
import ToolShell from './ToolShell';
import TargetScrubber from './TargetScrubber';
import StudioDropzone from './components/StudioDropzone';
import { compressImageToTarget, type TargetOutputFormat } from './compressionService';
import { compressPDFToTarget } from './pdfUtils';
import { addHistoryEntry } from './historyService';
import { toast } from 'sonner';
import { useDocumentTitle } from './useDocumentTitle';
import { formatBytes } from './utils';
import { haptic, shareOrDownload } from './usePWA';

interface CompressionResult {
  fileName: string;
  originalUrl: string;
  compressedUrl: string;
  originalSize: number;
  compressedSize: number;
  targetBytes: number;
  isPdf: boolean;
  outputFormat?: TargetOutputFormat;
  isAlreadyUnderTarget?: boolean;
  isOverTarget?: boolean;
  notes?: string;
  iterations: number;
}

const MIN_TARGET_KB = 10;
const MAX_TARGET_KB = 10000;

function BeforeAfterSlider({ originalUrl, compressedUrl }: { originalUrl: string; compressedUrl: string }) {
  const [position, setPosition] = useState(50);
  const [showLoupe, setShowLoupe] = useState(false);
  const [loupePos, setLoupePos] = useState({ x: 50, y: 50 });
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!showLoupe || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    setLoupePos({
      x: (x / rect.width) * 100,
      y: (y / rect.height) * 100,
    });
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className="relative w-full aspect-[4/3] max-h-[52dvh] overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-checkerboard select-none shadow-lg"
      style={{ boxShadow: 'inset 0 1px 0 0 var(--pb-specular)', touchAction: 'pan-y' }}
    >
      <img src={compressedUrl} alt="Compressed output" draggable={false} className="absolute inset-0 w-full h-full object-contain" />
      <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
        <img src={originalUrl} alt="Original input" draggable={false} className="absolute inset-0 w-full h-full object-contain" />
      </div>

      <div className="absolute top-0 bottom-0 w-0.5 bg-gradient-to-b from-[#00E5FF] via-white to-[#FF2E93] shadow-[0_0_12px_rgba(86,104,255,0.65)] pointer-events-none" style={{ left: `${position}%` }}>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 bg-white dark:bg-[#191E32] rounded-full shadow-[0_2px_10px_rgba(86,104,255,0.45)] flex items-center justify-center text-[#5668FF] dark:text-[#00E5FF] border border-[#E4E7F2] dark:border-white/15">
          <MoveHorizontal className="w-3.5 h-3.5" />
        </div>
      </div>

      <input
        type="range"
        min={0}
        max={100}
        value={position}
        onChange={(e) => setPosition(Number(e.target.value))}
        aria-label="Before and after comparison slider"
        style={{ touchAction: 'pan-y' }}
        className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
      />

      {showLoupe && (
        <div
          className="absolute w-32 h-32 rounded-full border-2 border-white shadow-2xl pointer-events-none overflow-hidden -translate-x-1/2 -translate-y-1/2 z-30 ring-2 ring-[#5668FF]"
          style={{ left: `${loupePos.x}%`, top: `${loupePos.y}%` }}
        >
          <img
            src={loupePos.x > position ? compressedUrl : originalUrl}
            alt="Magnified loupe"
            className="absolute max-w-none"
            style={{
              width: '250%',
              height: '250%',
              left: `${-loupePos.x * 2.5 + 50}%`,
              top: `${-loupePos.y * 2.5 + 50}%`,
            }}
          />
        </div>
      )}

      <button
        type="button"
        onClick={() => setShowLoupe(!showLoupe)}
        aria-label="Toggle Magnifier Loupe"
        className={`hidden sm:inline-flex items-center gap-1.5 absolute bottom-3 left-3 z-30 px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono transition-colors cursor-pointer ${
          showLoupe ? 'pb-prism-btn text-white' : 'bg-[#2D325A]/85 dark:bg-[#0D101B]/90 text-white hover:bg-[#2D325A] dark:hover:bg-[#191E32] border border-white/10'
        }`}
      >
        <Search className="w-3 h-3" />
        <span>2.5x Loupe</span>
      </button>

      <span className="absolute top-3 left-3 bg-[#2D325A]/85 dark:bg-[#0D101B]/90 backdrop-blur text-white text-[10px] px-2.5 py-1 rounded-md pointer-events-none font-mono border border-white/10">Original</span>
      <span className="absolute top-3 right-3 bg-[#2D325A]/85 dark:bg-[#0D101B]/90 backdrop-blur text-white text-[10px] px-2.5 py-1 rounded-md pointer-events-none font-mono border border-white/10">Compressed</span>
    </div>
  );
}

export default function TargetCompressor() {
  useDocumentTitle('Target Compressor');
  const location = useLocation();
  const navigate = useNavigate();

  const [targetKB, setTargetKB] = useState<number>(200);
  const [outputFormat, setOutputFormat] = useState<TargetOutputFormat>('jpeg');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [result, setResult] = useState<CompressionResult | null>(null);
  const [progressMsg, setProgressMsg] = useState('');
  const [passCount, setPassCount] = useState<number>(0);
  const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const compressedFileRef = useRef<File | null>(null);
  const activeUrlsRef = useRef<string[]>([]);
  const consumedInitialRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const revokeResultUrls = () => {
    for (const url of activeUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    activeUrlsRef.current = [];
  };

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      revokeResultUrls();
    };
  }, []);

  const handleCancel = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  };

  const processFile = async (file: File) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    revokeResultUrls();
    setIsProcessing(true);
    setResult(null);
    setProgressMsg('');
    setPassCount(0);

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const rawTargetBytes = Math.max(1000, targetKB * 1000);
    const toastId = toast.loading(
      isPdf
        ? 'Converging PDF under target ceiling...'
        : `Executing two-stage ${outputFormat.toUpperCase()} target compression...`
    );

    try {
      if (isPdf) {
        setProgressMsg('Analyzing PDF size & pages locally...');
        const pdfRes = await compressPDFToTarget(
          file,
          targetKB,
          (pass, msg) => {
            setPassCount(pass);
            if (msg) setProgressMsg(msg);
          },
          controller.signal
        );

        const fileUrl = URL.createObjectURL(file);
        const compressedUrl = pdfRes.isAlreadyUnderTarget
          ? fileUrl
          : URL.createObjectURL(pdfRes.blob);

        activeUrlsRef.current = pdfRes.isAlreadyUnderTarget
          ? [fileUrl]
          : [fileUrl, compressedUrl];

        const isOver = pdfRes.blob.size > rawTargetBytes;
        const compResult: CompressionResult = {
          fileName: file.name,
          originalUrl: fileUrl,
          compressedUrl,
          originalSize: file.size,
          compressedSize: pdfRes.blob.size,
          targetBytes: rawTargetBytes,
          isPdf: true,
          isAlreadyUnderTarget: pdfRes.isAlreadyUnderTarget,
          isOverTarget: isOver,
          notes: pdfRes.isAlreadyUnderTarget
            ? 'Kept original file untouched'
            : `Scale: ${Math.round(pdfRes.scale * 100)}% • Quality: ${Math.round(pdfRes.quality * 100)}%`,
          iterations: pdfRes.passes,
        };

        setResult(compResult);
        compressedFileRef.current = pdfRes.isAlreadyUnderTarget
          ? file
          : new File([pdfRes.blob], file.name, { type: 'application/pdf' });

        if (!pdfRes.isAlreadyUnderTarget) {
          addHistoryEntry({
            fileName: file.name,
            originalSize: file.size,
            compressedSize: pdfRes.blob.size,
          });
        }

        toast.dismiss(toastId);
        if (pdfRes.isAlreadyUnderTarget) {
          toast.success(`PDF is already ${formatBytes(file.size)}, strictly under ${targetKB} KB!`);
        } else if (isOver) {
          toast.warning(`Best effort after ${pdfRes.passes} passes: ${formatBytes(pdfRes.blob.size)} (Target: ${targetKB}KB)`);
        } else {
          toast.success(`PDF converged in ${pdfRes.passes} pass${pdfRes.passes === 1 ? '' : 'es'}: ${formatBytes(pdfRes.blob.size)}`);
        }
        haptic([12, 40, 20]);
      } else {
        const originalUrl = URL.createObjectURL(file);

        const compRes = await compressImageToTarget(file, rawTargetBytes, {
          outputFormat,
          strictFormat: outputFormat === 'jpeg',
          signal: controller.signal,
          onProgress: (message, pass) => {
            setProgressMsg(message);
            setPassCount(pass);
          },
        });

        const isOver = compRes.blob.size > rawTargetBytes;
        const compressedUrl = compRes.isAlreadyUnderTarget
          ? originalUrl
          : URL.createObjectURL(compRes.blob);

        activeUrlsRef.current = compRes.isAlreadyUnderTarget
          ? [originalUrl]
          : [originalUrl, compressedUrl];

        const outFileName = compRes.isAlreadyUnderTarget
          ? file.name
          : `${file.name.replace(/\.[^/.]+$/, '')}.${compRes.extension}`;

        const compResult: CompressionResult = {
          fileName: outFileName,
          originalUrl,
          compressedUrl,
          originalSize: file.size,
          compressedSize: compRes.blob.size,
          targetBytes: rawTargetBytes,
          isPdf: false,
          outputFormat,
          isAlreadyUnderTarget: compRes.isAlreadyUnderTarget,
          isOverTarget: isOver,
          notes: compRes.isAlreadyUnderTarget
            ? 'Kept original file untouched'
            : `${outputFormat.toUpperCase()} • Quality: ${compRes.quality}% • Scale: ${Math.round(compRes.scale * 100)}%`,
          iterations: compRes.iterations,
        };

        setResult(compResult);
        compressedFileRef.current = compRes.isAlreadyUnderTarget
          ? file
          : new File([compRes.blob], outFileName, { type: compRes.mimeType });

        if (!compRes.isAlreadyUnderTarget) {
          addHistoryEntry({
            fileName: file.name,
            originalSize: file.size,
            compressedSize: compRes.blob.size,
          });
        }

        toast.dismiss(toastId);
        if (compRes.isAlreadyUnderTarget) {
          toast.success(`File is already ${formatBytes(file.size)}, strictly under ${targetKB} KB!`);
        } else if (isOver) {
          toast.warning(`Safety floor reached (${compRes.iterations} passes): ${formatBytes(compRes.blob.size)}`);
        } else {
          toast.success(`Converged in ${compRes.iterations} passes: ${formatBytes(compRes.blob.size)} (Cap: ${targetKB}KB)`);
        }
        haptic([12, 40, 20]);
      }
    } catch (err: unknown) {
      toast.dismiss(toastId);
      if (err instanceof DOMException && err.name === 'AbortError') {
        toast.info('Compression cancelled');
      } else {
        console.error(err);
        toast.error(err instanceof Error ? err.message : 'Compression failed');
      }
    } finally {
      abortControllerRef.current = null;
      setIsProcessing(false);
      setProgressMsg('');
    }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  useEffect(() => {
    const state = location.state as { initialFiles?: File[] } | null;
    const initialFile = state?.initialFiles?.[0];
    if (!initialFile || consumedInitialRef.current) return;

    const timer = window.setTimeout(() => {
      if (consumedInitialRef.current) return;
      consumedInitialRef.current = true;
      navigate(location.pathname, { replace: true, state: null });
      void processFile(initialFile);
    }, 0);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state, location.pathname, navigate]);

  // Retrieve file intercepted via PWA share_target POST (/target-size?shared=1)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('shared') !== '1' || consumedInitialRef.current || typeof caches === 'undefined') {
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const cache = await caches.open('perfectbyte-share-target-v1');
        const response = await cache.match('/_shared_target_file');
        if (!response || cancelled) return;

        await cache.delete('/_shared_target_file');
        const blob = await response.blob();
        const encodedName = response.headers.get('X-Shared-Filename');
        const filename = encodedName ? decodeURIComponent(encodedName) : 'shared-file';
        const sharedFile = new File([blob], filename, {
          type: response.headers.get('Content-Type') || blob.type || 'application/octet-stream',
        });

        consumedInitialRef.current = true;
        navigate(location.pathname, { replace: true });
        void processFile(sharedFile);
      } catch (err) {
        console.warn('Unable to read shared PWA payload:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search, location.pathname, navigate]);

  const handleAiCommandSubmit = () => {
    if (!aiPrompt.trim()) return;
    const match = aiPrompt.match(/(\d+(?:\.\d+)?)\s*(kb|mb|k|m)?/i);
    if (match) {
      let num = parseFloat(match[1]);
      const unit = (match[2] || 'kb').toLowerCase();
      if (unit.startsWith('m')) num *= 1000;
      const rounded = Math.round(num);
      const clamped = Math.max(MIN_TARGET_KB, Math.min(MAX_TARGET_KB, rounded));

      if (/ssc|upsc|govt|government|exam|passport|jpg|jpeg/i.test(aiPrompt)) {
        setOutputFormat('jpeg');
      } else if (/webp/i.test(aiPrompt)) {
        setOutputFormat('webp');
      }

      setTargetKB(clamped);
      if (clamped !== rounded) {
        toast.info(
          `Adjusted ${rounded.toLocaleString()} KB to ${clamped.toLocaleString()} KB (valid range ${MIN_TARGET_KB}–${MAX_TARGET_KB.toLocaleString()} KB)`
        );
      } else {
        toast.success(`AI Command: Set target ceiling to ${clamped} KB`);
      }
      setAiPrompt('');
      haptic(10);
    } else {
      toast.info('Specify a target size like "50KB" or "1MB"');
    }
  };

  // ─── Left Canvas Stage (7 Columns) ───
  const canvasContent = (
    <div className="flex flex-col w-full h-auto md:h-full md:min-h-[460px] justify-center items-center gap-4">
      {result && (
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#191E32] font-mono text-xs border border-[#E4E7F2] dark:border-white/10 shadow-sm animate-fade-in">
          <span className="text-[#848DB3] dark:text-slate-400 line-through">{formatBytes(result.originalSize)}</span>
          <span className="text-[#5668FF] dark:text-[#00E5FF] font-bold">→</span>
          <span className="text-emerald-600 dark:text-[#00E5FF] font-bold">{formatBytes(result.compressedSize)}</span>
          <span className="text-[#5A628A] dark:text-slate-400 text-[10px]">
            (-{result.originalSize > 0 ? Math.max(0, ((result.originalSize - result.compressedSize) / result.originalSize) * 100).toFixed(0) : 0}%)
          </span>
        </div>
      )}

      {!result ? (
        <StudioDropzone
          isDragging={isDragging}
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onClick={() => fileInputRef.current?.click()}
          title="Drop an image or PDF to shrink"
          subtitle="Automatically compresses your file to fit under your exact size limit."
          formats={['PNG', 'JPEG', 'WebP', 'PDF']}
          isProcessing={isProcessing}
          processingMessage={progressMsg || `Running convergence search (Pass ${passCount})...`}
          fileInput={
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              onChange={handleFileUpload}
              disabled={isProcessing}
              aria-label="Upload file to compress"
              ref={fileInputRef}
              className="hidden"
            />
          }
        />
      ) : (
        <div className="w-full space-y-3">
          {!result.isPdf ? (
            <BeforeAfterSlider originalUrl={result.originalUrl} compressedUrl={result.compressedUrl} />
          ) : (
            <div className="w-full aspect-[4/3] max-h-[46dvh] rounded-2xl p-6 flex flex-col items-center justify-center text-center bg-[#F7F8FC] dark:bg-[#131726] border border-[#E4E7F2] dark:border-white/[0.08] shadow-sm">
              <div className="w-16 h-16 rounded-2xl bg-orange-500/10 text-orange-500 border border-orange-500/20 flex items-center justify-center mb-3 shadow-sm">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="font-bold text-sm text-[#2D325A] dark:text-[#F8FAFC] mb-1">{result.fileName}</h3>
              <p className="text-xs text-[#5A628A] dark:text-slate-400 max-w-sm">
                {result.isAlreadyUnderTarget
                  ? `Already under ${Math.round(result.targetBytes / 1000)} KB — original PDF preserved untouched without rasterization.`
                  : `PDF rasterized & recompressed across ${result.iterations} pass${result.iterations === 1 ? '' : 'es'} with metadata stripped.`}
              </p>
            </div>
          )}
        </div>
      )}

      {isProcessing && (
        <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs font-mono text-blue-500">
          <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
          <span>{progressMsg || `Running convergence search (Pass ${passCount})...`}</span>
          <button
            type="button"
            onClick={handleCancel}
            className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 font-bold cursor-pointer transition-colors"
            aria-label="Cancel compression"
          >
            <X className="w-3 h-3" />
            <span>Cancel</span>
          </button>
        </div>
      )}
    </div>
  );

  // ─── Right Precision Inspector Console (5 Columns) ───
  const inspectorContent = (
    <div className="space-y-4">
      {!result ? (
        <>
          <TargetScrubber
            value={targetKB}
            onChange={setTargetKB}
            onPresetSelect={(label) => {
              if (label === 'Govt Portal' || label === 'Strict Portal') {
                setOutputFormat('jpeg');
              }
            }}
            disabled={isProcessing}
          />

          {/* Image Portal Output Format Selector */}
          <div className="p-3.5 rounded-2xl border border-[#E4E7F2] dark:border-white/[0.08] bg-white dark:bg-[#131726] flex items-center justify-between gap-3 shadow-sm">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#2D325A] dark:text-[#F8FAFC] font-bold block">
                IMAGE OUTPUT FORMAT
              </span>
              <span className="text-[11px] font-mono text-[#5A628A] dark:text-slate-400">
                {outputFormat === 'jpeg' ? 'Best for Govt & Exam Portals' : 'Smallest WebP encoding'}
              </span>
            </div>
            <div className="flex p-1 rounded-xl bg-[#F4F6FA] dark:bg-[#191E32] border border-[#E4E7F2] dark:border-white/[0.08] shrink-0">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => { setOutputFormat('jpeg'); haptic(8); }}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                  outputFormat === 'jpeg'
                    ? 'pb-prism-btn text-white'
                    : 'text-[#5A628A] dark:text-slate-400 hover:text-[#2D325A] dark:hover:text-white'
                }`}
              >
                .JPG
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => { setOutputFormat('webp'); haptic(8); }}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                  outputFormat === 'webp'
                    ? 'pb-prism-btn text-white'
                    : 'text-[#5A628A] dark:text-slate-400 hover:text-[#2D325A] dark:hover:text-white'
                }`}
              >
                .WEBP
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          {/* Signature Dusk Navy Jewel Telemetry Card */}
          <div className="relative overflow-hidden p-5 rounded-2xl border border-[#E4E7F2] dark:border-white/[0.08] bg-white dark:bg-[#131726] shadow-sm space-y-4">
            <div className="relative overflow-hidden rounded-xl p-4 sm:p-5 pb-jewel-card text-white">
              <div className="absolute -top-10 -left-10 w-32 h-32 rounded-full bg-[#00E5FF]/15 blur-2xl pointer-events-none" />
              <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full bg-[#FF2E93]/15 blur-2xl pointer-events-none" />

              <div className="relative z-10 flex items-center justify-between mb-3">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#C7D4FF] font-bold">
                  CONVERGENCE TELEMETRY
                </span>
                {result.isAlreadyUnderTarget ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[#00E5FF] border border-[#00E5FF]/30 text-[9px] font-mono font-bold">
                    UNTOUCHED
                  </span>
                ) : result.isOverTarget ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 text-[9px] font-mono font-bold">
                    {result.iterations} PASSES • FLOOR
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[#C7D4FF] border border-white/15 text-[9px] font-mono font-bold">
                    {result.iterations} {result.iterations === 1 ? 'PASS' : 'PASSES'} CONVERGED
                  </span>
                )}
              </div>

              <div className="relative z-10 flex items-baseline justify-between">
                <div>
                  <span className="text-[10px] font-mono text-[#94A3B8] block font-bold">REDUCTION</span>
                  <span className="text-4xl sm:text-5xl font-black font-mono tabular-nums text-white drop-shadow-sm">
                    {result.originalSize > 0
                      ? `-${Math.max(0, ((result.originalSize - result.compressedSize) / result.originalSize) * 100).toFixed(0)}`
                      : '0'}
                    <span className="chromatic-accent">%</span>
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-mono text-[#94A3B8] block font-bold">SPACE FREED</span>
                  <span className="text-xl font-bold font-mono text-[#00E5FF]">
                    {formatBytes(Math.max(0, result.originalSize - result.compressedSize))}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
              <div className="p-3 rounded-xl bg-[#F4F6FA] dark:bg-[#191E32] border border-[#E4E7F2] dark:border-white/[0.08]">
                <span className="text-[#848DB3] dark:text-slate-400 text-[10px] block font-bold">ORIGINAL</span>
                <span className="font-bold text-[#2D325A] dark:text-[#F8FAFC]">{formatBytes(result.originalSize)}</span>
                <span className="text-[10px] text-[#848DB3] dark:text-slate-400 block">{result.originalSize.toLocaleString()} B</span>
              </div>
              <div className="p-3 rounded-xl bg-[#F4F6FA] dark:bg-[#191E32] border border-[#E4E7F2] dark:border-white/[0.08] text-right">
                <span className="text-[#848DB3] dark:text-slate-400 text-[10px] block font-bold">OUTPUT</span>
                <span className="font-bold text-[#5668FF] dark:text-[#00E5FF]">{formatBytes(result.compressedSize)}</span>
                <span className="text-[10px] text-[#848DB3] dark:text-slate-400 block">{result.compressedSize.toLocaleString()} B</span>
              </div>
            </div>

            {result.notes && (
              <div className="text-[11px] font-mono text-[#5A628A] dark:text-slate-300 bg-[#F4F6FA] dark:bg-[#191E32] px-3 py-1.5 rounded-lg border border-[#E4E7F2] dark:border-white/[0.08]">
                {result.notes}
              </div>
            )}

            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-[11px] font-mono">
                <span className="text-[#848DB3] dark:text-slate-400 font-semibold">Target Ceiling</span>
                <span className="font-bold text-[#2D325A] dark:text-[#F8FAFC]">
                  {result.compressedSize.toLocaleString()} / {result.targetBytes.toLocaleString()} B
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#E4E7F2] dark:bg-[#191E32] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500 pb-prism-bar"
                  style={{ width: `${Math.min(100, (result.compressedSize / result.targetBytes) * 100)}%` }}
                />
              </div>
              <div className="text-[10px] font-mono text-right text-[#848DB3] dark:text-slate-400">
                {((result.compressedSize / result.targetBytes) * 100).toFixed(1)}% of maximum budget used
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={async () => {
                if (compressedFileRef.current && result) {
                  await shareOrDownload(compressedFileRef.current, result.compressedUrl);
                } else if (result) {
                  const a = document.createElement('a');
                  a.href = result.compressedUrl;
                  a.download = result.fileName;
                  a.click();
                }
              }}
              className="w-full py-3.5 rounded-xl font-bold text-sm transition-all pb-prism-btn active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              <span>{typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' ? 'Share / Save to Files' : 'Download Output File'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                revokeResultUrls();
                compressedFileRef.current = null;
                setResult(null);
              }}
              className="w-full py-2.5 text-xs font-mono text-[#5A628A] hover:text-[#2D325A] dark:text-slate-300 dark:hover:text-white transition-colors rounded-xl bg-[#F4F6FA] hover:bg-[#EAEFF7] dark:bg-[#191E32] dark:hover:bg-[#212842] border border-[#E4E7F2] dark:border-white/[0.08] text-center cursor-pointer"
            >
              ← Compress Another File
            </button>
          </div>
        </div>
      )}
    </div>
  );

  // ─── Collapsible AI Assistant Command Drawer ───
  const aiDrawerContent = (
    <div className="space-y-2 rounded-xl p-3 bg-[#F5F3FF]/80 dark:bg-[#131726] border border-[#DDD6FE] dark:border-[#A855F7]/25 mb-4 md:mb-0">
      <button
        type="button"
        onClick={() => setIsAiDrawerOpen(!isAiDrawerOpen)}
        className="w-full flex items-center justify-between text-xs font-mono font-bold text-[#2D325A] dark:text-[#F8FAFC] hover:text-[#6D28D9] dark:hover:text-[#C4B5FD] transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
          <span>AI ASSISTANT COMMAND DRAWER</span>
        </span>
        <span className="text-[10px] text-[#848DB3] flex items-center gap-1">
          {isAiDrawerOpen ? (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>Close</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>Expand</span>
            </>
          )}
        </span>
      </button>

      {isAiDrawerOpen && (
        <div className="pt-2 space-y-2.5">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAiCommandSubmit(); }}
              placeholder="e.g. Fit SSC photo 50KB or 1MB"
              className="flex-1 px-3 py-1.5 text-xs font-mono rounded-lg outline-none border border-[#DDD6FE] dark:border-white/[0.12] bg-white dark:bg-[#191E32] focus:border-[#7C3AED] text-[#2D325A] dark:text-[#F8FAFC]"
            />
            <button
              type="button"
              onClick={handleAiCommandSubmit}
              className="px-3 py-1.5 text-xs font-mono font-bold pb-prism-btn rounded-lg transition-colors"
            >
              Set
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'SSC Signature (20KB)', kb: 20, fmt: 'jpeg' as TargetOutputFormat },
              { label: 'UPSC Photo (50KB)', kb: 50, fmt: 'jpeg' as TargetOutputFormat },
              { label: 'Email Safe (1MB)', kb: 1000, fmt: 'webp' as TargetOutputFormat },
            ].map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => {
                  setTargetKB(c.kb);
                  setOutputFormat(c.fmt);
                  toast.success(`Loaded ${c.label}`);
                }}
                className="px-2 py-1 text-[10px] font-mono bg-white dark:bg-[#191E32] text-[#5A628A] dark:text-slate-300 hover:text-[#2D325A] dark:hover:text-white dark:hover:bg-[#212842] rounded-md border border-[#E4E7F2] dark:border-white/[0.08] hover:border-[#7C3AED] transition-colors"
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <ToolShell
      title="Target File Size"
      accentColor="bg-blue-500"
      badgeText="EXACT SIZE LIMIT"
      canvas={canvasContent}
      inspector={inspectorContent}
      aiDrawer={aiDrawerContent}
      onToggleAiDrawer={() => setIsAiDrawerOpen(!isAiDrawerOpen)}
      isAiDrawerOpen={isAiDrawerOpen}
    />
  );
}
