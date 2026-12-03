import { useState, useRef, useEffect, type ChangeEvent, type DragEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ToolShell from './ToolShell';
import StudioDropzone from './components/StudioDropzone';
import {
  compressImageBulk,
  type BulkFormat,
  type BulkProfile,
} from './compressionService';
import { addHistoryEntry, getHistoryStats } from './historyService';
import { toast } from 'sonner';
import { useDocumentTitle } from './useDocumentTitle';
import { formatBytes } from './utils';
import { haptic } from './usePWA';
import JSZip from 'jszip';
import { Settings2, Download, RefreshCw, X } from 'lucide-react';

export type BulkItemResult =
  | {
      status: 'success';
      name: string;
      url: string;
      originalSize: number;
      compressedSize: number;
    }
  | {
      status: 'error';
      error: string;
    };

export default function BulkCompressor() {
  useDocumentTitle('Bulk Compressor');
  const location = useLocation();
  const navigate = useNavigate();

  const initialIncomingFiles = (location.state as { initialFiles?: File[] } | null)?.initialFiles;
  const [files, setFiles] = useState<File[]>(() => {
    if (!initialIncomingFiles || initialIncomingFiles.length === 0) return [];
    return initialIncomingFiles.filter((f) => f.type.startsWith('image/'));
  });
  const [compressedFiles, setCompressedFiles] = useState<Array<BulkItemResult | null>>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [stats, setStats] = useState(() => getHistoryStats());
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [targetFormat, setTargetFormat] = useState<BulkFormat>('auto');
  const [optProfile, setOptProfile] = useState<BulkProfile>('max_savings');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeUrlsRef = useRef<string[]>([]);
  const consumedInitialRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const revokeAllResultUrls = () => {
    for (const url of activeUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    activeUrlsRef.current = [];
  };

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      revokeAllResultUrls();
    };
  }, []);

  useEffect(() => {
    if (consumedInitialRef.current) return;
    if (initialIncomingFiles && initialIncomingFiles.length > 0) {
      consumedInitialRef.current = true;
      if (initialIncomingFiles.some((f) => !f.type.startsWith('image/'))) {
        toast.error('Only image formats (JPEG, PNG, WebP, AVIF) are supported in batch mode');
      }
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [initialIncomingFiles, location.pathname, navigate]);

  const handleFilesAdded = (incomingFiles: FileList | File[]) => {
    const list = Array.from(incomingFiles);
    const valid = list.filter((f) => f.type.startsWith('image/'));

    if (valid.length !== list.length) {
      toast.error('Only image formats (JPEG, PNG, WebP, AVIF) are supported in batch mode');
    }

    if (valid.length > 0) {
      if (compressedFiles.length > 0) {
        revokeAllResultUrls();
        setCompressedFiles([]);
      }
      setFiles((prev) => [...prev, ...valid]);
      haptic(10);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFilesAdded(e.target.files);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  const handleCancel = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  };

  const handleCompress = async () => {
    if (files.length === 0) return;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    revokeAllResultUrls();
    setIsProcessing(true);
    setProgress({ current: 0, total: files.length });

    // Pre-allocate fixed-size result array to guarantee 1:1 index alignment across parallel workers
    const results: Array<BulkItemResult | null> = new Array(files.length).fill(null);
    const createdUrls: string[] = [];

    const concurrency = 4;
    let nextTaskIndex = 0;
    let completedCount = 0;

    const worker = async () => {
      while (nextTaskIndex < files.length) {
        if (controller.signal.aborted) break;
        const taskIndex = nextTaskIndex++;
        const file = files[taskIndex];

        try {
          const output = await compressImageBulk(file, targetFormat, optProfile, controller.signal);
          const url = URL.createObjectURL(output.blob);
          createdUrls.push(url);
          const compressedName = `${file.name.replace(/\.[^/.]+$/, '')}.${output.extension}`;

          results[taskIndex] = {
            status: 'success',
            name: compressedName,
            url,
            originalSize: file.size,
            compressedSize: output.blob.size,
          };

          addHistoryEntry({
            fileName: file.name,
            originalSize: file.size,
            compressedSize: output.blob.size,
          });
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            break;
          }
          console.error(`Failed to compress ${file.name}`, err);
          const msg = err instanceof Error ? err.message : 'Compression failed';
          results[taskIndex] = { status: 'error', error: msg };
          toast.error(`Failed: ${file.name}`);
        } finally {
          completedCount++;
          setProgress({ current: Math.min(files.length, completedCount), total: files.length });
        }
      }
    };

    const workers = Array.from({ length: Math.min(concurrency, files.length) }, () => worker());
    await Promise.all(workers);

    abortControllerRef.current = null;
    if (controller.signal.aborted) {
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
      setCompressedFiles([]);
      setIsProcessing(false);
      toast.info('Batch compression cancelled');
      return;
    }

    activeUrlsRef.current = createdUrls;
    setCompressedFiles(results);
    setIsProcessing(false);
    setStats(getHistoryStats());
    haptic([12, 40, 20]);

    const succeeded = results.filter((r) => r?.status === 'success').length;
    toast.success(`Batch complete: Processed ${succeeded} of ${files.length} files!`);
  };

  const successfulFiles = compressedFiles.filter(
    (item): item is Extract<BulkItemResult, { status: 'success' }> => item?.status === 'success'
  );

  const handleDownloadAll = async () => {
    if (successfulFiles.length === 0) return;

    if (successfulFiles.length === 1) {
      const file = successfulFiles[0];
      const a = document.createElement('a');
      a.href = file.url;
      a.download = file.name;
      a.click();
      haptic(10);
      return;
    }

    const zip = new JSZip();
    for (const file of successfulFiles) {
      const response = await fetch(file.url);
      const blob = await response.blob();
      zip.file(file.name, blob);
    }

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const zipUrl = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = zipUrl;
    a.download = `perfectbyte_batch_${new Date().toISOString().slice(0, 10)}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(zipUrl), 1000);
    haptic(10);
    toast.success('ZIP package downloaded successfully!');
  };

  const totalOriginal = successfulFiles.reduce((acc, f) => acc + f.originalSize, 0);
  const totalCompressed = successfulFiles.reduce((acc, f) => acc + f.compressedSize, 0);
  const totalReduction = Math.max(0, totalOriginal - totalCompressed);

  // ─── 7-Column Left Interactive Stage ───
  const canvasContent = (
    <div className="w-full h-full flex flex-col justify-center">
      {files.length === 0 ? (
        <StudioDropzone
          isDragging={isDragging}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          title="Drop multiple images to compress at once"
          subtitle="Shrink dozens of photos in seconds without losing visual quality."
          formats={['PNG', 'JPEG', 'WebP']}
          iconColor="text-[#5268FF]"
          fileInput={
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*"
              onChange={handleFileChange}
              aria-label="Upload multiple images to compress"
              className="hidden"
            />
          }
        />
      ) : (
        <div className="w-full flex-1 min-h-[460px] rounded-2xl border border-[#E4E7F2] dark:border-white/[0.08] bg-white dark:bg-[#131726] backdrop-blur-xl p-5 sm:p-6 flex flex-col justify-between shadow-sm">
          <div>
            {/* Header strip */}
            <div className="flex items-center justify-between pb-4 border-b border-[#E4E7F2] dark:border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center font-mono text-xs font-bold border border-teal-500/20">
                  {files.length}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#2D325A] dark:text-[#F8FAFC]">Batch Queue</h3>
                  <p className="text-[11px] font-mono text-[#5A628A] dark:text-slate-400">
                    {compressedFiles.length > 0 ? 'Batch execution completed' : 'Staged for 4x worker execution'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleFileChange}
                  aria-label="Add more images"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isProcessing}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F4F6FA] hover:bg-[#EAEFF7] dark:bg-[#191E32] dark:hover:bg-[#212842] text-[#2D325A] dark:text-[#F8FAFC] border border-[#E4E7F2] dark:border-white/[0.08] transition-all cursor-pointer"
                >
                  + Add More
                </button>
                <button
                  type="button"
                  onClick={() => {
                    revokeAllResultUrls();
                    setFiles([]);
                    setCompressedFiles([]);
                  }}
                  disabled={isProcessing}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-mono text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Progress bar during active run */}
            {isProcessing && (
              <div className="mt-4 p-4 rounded-xl bg-[#F4F6FA] dark:bg-[#191E32] border border-[#5668FF]/30 space-y-2">
                <div className="flex justify-between text-xs font-mono">
                  <span className="font-semibold text-[#2D325A] dark:text-[#F8FAFC]">
                    Executing Parallel Optimization...
                  </span>
                  <span className="font-bold text-[#5668FF] dark:text-[#00E5FF]">
                    {progress.current} / {progress.total} files ({progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#E4E7F2] dark:bg-[#0D101B] overflow-hidden">
                  <div
                    className="h-full pb-prism-bar rounded-full transition-all duration-200"
                    style={{ width: `${progress.total > 0 ? (progress.current / progress.total) * 100 : 0}%` }}
                  />
                </div>
              </div>
            )}

            {/* File Table / Queue Grid */}
            <div className="mt-4 space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {files.map((file, idx) => {
                const comp = compressedFiles[idx];
                const isSuccess = comp?.status === 'success';
                const isError = comp?.status === 'error';
                const savedBytes = isSuccess ? Math.max(0, comp.originalSize - comp.compressedSize) : 0;
                const savedPct =
                  isSuccess && comp.originalSize > 0
                    ? Math.round((savedBytes / comp.originalSize) * 100)
                    : 0;

                return (
                  <div
                    key={`${file.name}-${file.size}-${idx}`}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#191E32] hover:bg-white dark:hover:bg-[#212842] border border-[#E4E7F2] dark:border-white/[0.08] transition-all text-xs font-mono shadow-sm"
                  >
                    <div className="flex items-center gap-2.5 truncate pr-3">
                      <span className="w-5 h-5 rounded bg-white dark:bg-[#131726] text-[#2D325A] dark:text-[#818EFF] flex items-center justify-center text-[10px] shrink-0 font-bold border border-[#E4E7F2] dark:border-white/[0.08]">
                        {idx + 1}
                      </span>
                      <span className="truncate font-medium text-[#2D325A] dark:text-[#F8FAFC]">{file.name}</span>
                      <span className="text-[10px] text-[#848DB3] dark:text-slate-400 shrink-0">({formatBytes(file.size)})</span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isSuccess ? (
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold text-[10px]">
                            -{savedPct}%
                          </span>
                          <span className="font-bold text-slate-700 dark:text-slate-200">
                            {formatBytes(comp.compressedSize)}
                          </span>
                        </div>
                      ) : isError ? (
                        <span
                          className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-500 border border-rose-500/20 font-bold text-[10px]"
                          title={comp.error}
                        >
                          Failed
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Queued</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Telemetry Bar */}
          <div className="pt-4 mt-4 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
              <span>SIMD In-Memory WebAssembly</span>
            </span>
            <span>{files.length} items queued</span>
          </div>
        </div>
      )}
    </div>
  );

  // ─── Right Precision Inspector Console (5 Columns) ───
  const inspectorContent = (
    <div className="space-y-4">
      {/* Signature Dusk Navy Jewel Telemetry Card */}
      <div className="relative overflow-hidden p-5 rounded-2xl pb-jewel-card text-white space-y-3">
        <div className="absolute -top-10 -left-10 w-32 h-32 rounded-full bg-[#00E5FF]/14 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full bg-[#FF2E93]/14 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#C7D4FF] font-bold">
            TOTAL SPACE SAVED
          </span>
        </div>

        {successfulFiles.length > 0 ? (
          <div className="relative z-10 space-y-2">
            <div>
              <span className="text-4xl sm:text-5xl font-black font-mono tabular-nums text-white tracking-tight">
                {formatBytes(totalReduction).replace(/\s+\S+$/, '')}{' '}
                <span className="chromatic-accent">{formatBytes(totalReduction).split(' ').slice(-1)[0]}</span>
              </span>
            </div>
            <div className="text-xs font-mono text-[#94A3B8]">
              Reduced from {formatBytes(totalOriginal)} by{' '}
              <span className="text-[#00E5FF] font-bold">
                {totalOriginal > 0 ? ((totalReduction / totalOriginal) * 100).toFixed(0) : 0}%
              </span>
            </div>
          </div>
        ) : (
          <div className="relative z-10 space-y-3">
            <div>
              {(() => {
                const formatted = formatBytes(Math.max(0, stats.totalOriginal - stats.totalCompressed));
                const [val, unit] = formatted.split(' ');
                return (
                  <span className="text-4xl sm:text-5xl font-black font-mono tabular-nums text-white tracking-tight">
                    {val} <span className="chromatic-accent">{unit}</span>
                  </span>
                );
              })()}
            </div>

            <div className="flex items-center justify-between text-xs font-mono pt-2 border-t border-white/10">
              <span className="text-[#94A3B8]">Files Processed</span>
              <span className="font-bold text-white">{stats.count} files</span>
            </div>
          </div>
        )}
      </div>

      {/* Batch Output Configuration Card */}
      <div className="p-5 rounded-2xl border border-[#E4E7F2] dark:border-white/[0.08] bg-white dark:bg-[#131726] shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#2D325A] dark:text-[#F8FAFC] font-bold block">
            OUTPUT SETTINGS
          </span>
          <Settings2 className="w-3.5 h-3.5 text-[#5A628A] dark:text-slate-400" />
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-mono text-[#5A628A] dark:text-slate-400 font-semibold block">
            OUTPUT FORMAT
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {(['auto', 'webp', 'jpeg', 'png'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                disabled={isProcessing}
                onClick={() => { setTargetFormat(fmt); haptic(8); }}
                className={`min-h-[40px] py-2 rounded-lg text-xs font-mono font-bold transition-all border cursor-pointer flex items-center justify-center ${
                  targetFormat === fmt
                    ? 'pb-prism-btn text-white border-transparent'
                    : 'bg-[#F4F6FA] dark:bg-[#191E32] border-[#E4E7F2] dark:border-white/[0.08] text-[#5A628A] dark:text-slate-300 hover:text-[#2D325A] dark:hover:text-white'
                }`}
              >
                {fmt.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5 pt-2 border-t border-[#E4E7F2] dark:border-white/[0.08]">
          <label className="text-[11px] font-mono text-[#5A628A] dark:text-slate-400 font-semibold block">
            OPTIMIZATION PROFILE
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => { setOptProfile('max_savings'); haptic(8); }}
              className={`p-2.5 rounded-xl text-left transition-all border cursor-pointer ${
                optProfile === 'max_savings'
                  ? 'bg-[#EEF1FF] dark:bg-[#191E32] border-[#5668FF] shadow-[0_4px_12px_-4px_rgba(86,104,255,0.22)]'
                  : 'bg-[#F8FAFC] dark:bg-[#191E32] border-[#E4E7F2] dark:border-white/[0.08] text-[#5A628A] dark:text-slate-300 dark:hover:bg-[#212842]'
              }`}
            >
              <div className="text-xs font-bold font-mono text-[#2D325A] dark:text-[#F8FAFC]">Smallest File Size</div>
              <div className="text-[10px] text-[#848DB3] dark:text-slate-400 mt-0.5">Balanced q=68 compression</div>
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => { setOptProfile('visually_lossless'); haptic(8); }}
              className={`p-2.5 rounded-xl text-left transition-all border cursor-pointer ${
                optProfile === 'visually_lossless'
                  ? 'bg-[#EEF1FF] dark:bg-[#191E32] border-[#5668FF] shadow-[0_4px_12px_-4px_rgba(86,104,255,0.22)]'
                  : 'bg-[#F8FAFC] dark:bg-[#191E32] border-[#E4E7F2] dark:border-white/[0.08] text-[#5A628A] dark:text-slate-300 dark:hover:bg-[#212842]'
              }`}
            >
              <div className="text-xs font-bold font-mono text-[#2D325A] dark:text-[#F8FAFC]">Best Visual Quality</div>
              <div className="text-[10px] text-[#848DB3] dark:text-slate-400 mt-0.5">High-detail q=90 sharpness</div>
            </button>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="space-y-2 pt-1">
        {successfulFiles.length > 0 ? (
          <>
            <button
              type="button"
              onClick={() => void handleDownloadAll()}
              className="w-full h-12 md:h-11 rounded-xl font-bold text-sm transition-all pb-prism-btn active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download All ({successfulFiles.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                revokeAllResultUrls();
                setCompressedFiles([]);
                setFiles([]);
              }}
              className="w-full h-11 md:h-10 text-xs font-mono text-[#5A628A] hover:text-[#2D325A] dark:text-slate-300 dark:hover:text-white transition-colors rounded-xl bg-[#F4F6FA] hover:bg-[#EAEFF7] dark:bg-[#191E32] dark:hover:bg-[#212842] border border-[#E4E7F2] dark:border-white/[0.08] text-center cursor-pointer flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Clear &amp; Add More</span>
            </button>
          </>
        ) : (
            <button
              type="button"
              onClick={isProcessing ? handleCancel : () => void handleCompress()}
              disabled={files.length === 0 && !isProcessing}
              className={`w-full h-12 md:h-11 rounded-xl font-bold text-sm transition-all active:scale-[0.98] disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2 ${
                isProcessing
                  ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-[0_6px_20px_rgba(244,63,94,0.32)]'
                  : 'pb-prism-btn'
              }`}
            >
              {isProcessing ? (
                <>
                  <X className="w-4 h-4" />
                  <span>Cancel Batch ({progress.current}/{progress.total})</span>
                </>
              ) : (
                <span>Compress All Images ({files.length})</span>
              )}
            </button>
        )}
      </div>
    </div>
  );

  return (
    <ToolShell
      title="Bulk Compression"
      accentColor="bg-[#5268FF]"
      badgeText="MULTI-FILE BATCH"
      canvas={canvasContent}
      inspector={inspectorContent}
    />
  );
}
