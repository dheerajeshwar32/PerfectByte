import BulkPreview from './components/BulkPreview';
import DownloadLabel from './components/DownloadLabel';
import { useHomeChoice } from './homeChoices';
import { useState, useRef, useEffect, type ChangeEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ToolShell from './ToolShell';
import StudioDropzone from './components/StudioDropzone';
import {
  compressImageBulk,
  type BulkFormat,
  type BulkProfile,
} from './compressionService';
import { addHistoryEntry, getHistoryStats } from './historyService';
import { toast } from './toast';
import { useDocumentTitle } from './useDocumentTitle';
import { formatBytes, imageAccept, withImageType } from './utils';
import { haptic } from './usePWA';
import { archiveNames } from './archiveNames';
import JSZip from 'jszip';
import { Settings2, RefreshCw, X } from 'lucide-react';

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
    return initialIncomingFiles.map(withImageType).filter((f) => f.type.startsWith('image/'));
  });
  const [compressedFiles, setCompressedFiles] = useState<Array<BulkItemResult | null>>([]);
  const [packaging, setPackaging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [stats, setStats] = useState(() => getHistoryStats());
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [targetFormat, setTargetFormat] = useState<BulkFormat>('auto');
  const choice = useHomeChoice('/bulk-compress');
  const [optProfile, setOptProfile] = useState<BulkProfile>(choice === 'Best quality' ? 'visually_lossless' : 'max_savings');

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
      if (initialIncomingFiles.length !== files.length) {
        toast.error('Only image formats (JPEG, PNG, WebP, AVIF) are supported in batch mode');
      }
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [initialIncomingFiles, files.length, location.pathname, navigate]);

  const handleFilesAdded = (incomingFiles: FileList | File[]) => {
    if (isProcessing || packaging) return;
    const list = Array.from(incomingFiles, withImageType);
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

  const changeSettings = (format: BulkFormat, profile: BulkProfile) => {
    if (packaging || isProcessing) return;
    if (format === targetFormat && profile === optProfile) return;
    revokeAllResultUrls();
    setCompressedFiles([]);
    setTargetFormat(format);
    setOptProfile(profile);
    haptic(8);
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
            tool: 'Bulk',
          });
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            break;
          }
          console.error(`Failed to compress ${file.name}`, err);
          const msg = err instanceof Error ? err.message : 'Compression failed';
          results[taskIndex] = { status: 'error', error: msg };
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
    if (succeeded === files.length) return;
    if (succeeded) toast.warning(`${succeeded} ready · ${files.length - succeeded} failed. Only ready files will download.`);
    else toast.error('No files could be compressed. Check the queue.');
  };

  const successfulFiles = compressedFiles.filter(
    (item): item is Extract<BulkItemResult, { status: 'success' }> => item?.status === 'success'
  );

  const handleDownloadAll = async () => {
    if (packaging || successfulFiles.length === 0) return;

    if (successfulFiles.length === 1) {
      const file = successfulFiles[0];
      const a = document.createElement('a');
      a.href = file.url;
      a.download = file.name;
      a.click();
      haptic(10);
      return;
    }

    setPackaging(true);
    try {
      const zip = new JSZip();
      const names = archiveNames(successfulFiles.map(file => file.name));
      for (const [index, file] of successfulFiles.entries()) {
        const response = await fetch(file.url);
        const blob = await response.blob();
        zip.file(names[index], blob);
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const zipUrl = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = zipUrl;
      a.download = `perfectbyte_batch_${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(zipUrl), 1000);
      haptic(10);
      toast.success('ZIP package downloaded');
    } catch {
      toast.error('Could not package the files. Please try downloading again.');
    } finally {
      setPackaging(false);
    }
  };

  const totalOriginal = successfulFiles.reduce((acc, f) => acc + f.originalSize, 0);
  const totalCompressed = successfulFiles.reduce((acc, f) => acc + f.compressedSize, 0);
  const totalReduction = Math.abs(totalOriginal - totalCompressed);

  // ─── 7-Column Left Interactive Stage ───
  const canvasContent = (
    <div className="w-full h-full flex flex-col justify-center">
      {files.length === 0 ? (
        <StudioDropzone
          kind="bulk" detail="ZIP" onFiles={handleFilesAdded}
          onClick={() => fileInputRef.current?.click()}
          title="Drop images to compress"
          subtitle="Choose a quality setting, then save the results in one ZIP."
          formats={['PNG', 'JPEG', 'WebP']}
          fileInput={
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={imageAccept}
              onChange={handleFileChange}
              aria-label="Upload multiple images to compress"
              className="hidden"
            />
          }
        />
      ) : (
        <div className="pb-queue w-full flex-1 lg:min-h-[380px] rounded-2xl border border-[#E4E7F2] dark:border-white/[0.08] bg-white dark:bg-[#131726] backdrop-blur-xl p-5 sm:p-6 flex flex-col justify-between shadow-sm">
          <div>
            {/* Header strip */}
            <div className="flex flex-wrap gap-3 items-center justify-between pb-4 border-b border-[#E4E7F2] dark:border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center font-mono text-xs font-bold border border-teal-500/20">
                  {files.length}
                </div>
                <div>
                  <h3 className="text-sm font-sans font-bold text-[#2D325A] dark:text-[#F8FAFC]">{successfulFiles.length ? 'Batch results' : 'Batch Queue'}</h3>
                  <p role="status" className="text-xs font-sans text-[#5A628A] dark:text-slate-400">
                    {compressedFiles.length > 0 ? `${successfulFiles.length} of ${files.length} files ready` : 'Check your files before starting'}
                  </p>
                </div>
              </div>

              <div className="pb-queue-actions flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={imageAccept}
                  onChange={handleFileChange}
                  aria-label="Add more images"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isProcessing || packaging}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold pb-btn-secondary cursor-pointer"
                >
                  + Add
                </button>
                <button
                  type="button"
                  onClick={() => {
                    revokeAllResultUrls();
                    setFiles([]);
                    setCompressedFiles([]);
                  }}
                  disabled={isProcessing || packaging}
                  className="px-3 py-1.5 rounded-lg text-xs font-mono font-semibold pb-btn-danger cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Progress bar during active run */}
            {isProcessing && (
              <div className="mt-4 p-4 rounded-xl bg-[#F4F6FA] dark:bg-[#191E32] border border-[#5668FF]/30 space-y-2">
                <div className="flex flex-wrap gap-1 justify-between text-xs">
                  <span className="font-sans font-semibold text-[#2D325A] dark:text-[#F8FAFC]">
                    Compressing images…
                  </span>
                  <span className="font-mono tabular-nums font-bold text-[#5668FF] dark:text-[#00E5FF]">
                    {progress.current} / {progress.total} files ({progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0}%)
                  </span>
                </div>
                <div role="progressbar" aria-label="Images processed" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.current} className="w-full h-2 rounded-full bg-[#E4E7F2] dark:bg-[#0D101B] overflow-hidden">
                  <div
                    className="h-full pb-prism-bar rounded-full transition-all duration-200"
                    style={{ width: `${progress.total > 0 ? (progress.current / progress.total) * 100 : 0}%` }}
                  />
                </div>
              </div>
            )}

            <BulkPreview key={successfulFiles[0]?.url ?? 'queue'} files={files} results={compressedFiles} />
          </div>

          {/* Bottom Telemetry Bar */}
          <div className="pt-4 mt-4 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5 font-sans">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
              <span>Processed locally</span>
            </span>
            <span className="font-mono tabular-nums">{files.length} files</span>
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
            {successfulFiles.length ? (totalCompressed > totalOriginal ? 'BATCH SIZE INCREASE' : 'SAVED THIS BATCH') : 'SAVED IN RECENT ACTIVITY'}
          </span>
        </div>

        {successfulFiles.length > 0 ? (
          <div className="relative z-10 space-y-2">
            <strong className="text-4xl sm:text-[42px] font-bold font-mono tabular-nums tracking-tight">
              {formatBytes(totalReduction)}
            </strong>
            <div className="flex flex-wrap items-center justify-between gap-1 text-sm text-indigo-100">
              <span>{formatBytes(totalOriginal)} → {formatBytes(totalCompressed)}</span>
              <strong className={totalCompressed > totalOriginal ? 'text-amber-200' : 'text-teal-200'}>
                {totalCompressed > totalOriginal ? '+' : totalCompressed < totalOriginal ? '−' : ''}
                {totalOriginal > 0 ? Math.round(totalReduction / totalOriginal * 100) : 0}%
              </strong>
            </div>
          </div>
        ) : (
          <div className="relative z-10 space-y-3">
            <strong className="text-4xl sm:text-[42px] font-bold font-mono tabular-nums tracking-tight">
              {formatBytes(Math.max(0, stats.totalOriginal - stats.totalCompressed))}
            </strong>
            <div className="flex items-center justify-between text-xs pt-2 border-t border-white/10">
              <span className="font-sans text-[#94A3B8]">Files Processed</span>
              <span className="font-mono tabular-nums font-bold text-white">{stats.count} files</span>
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
                disabled={isProcessing || packaging}
                aria-pressed={targetFormat === fmt}
                onClick={() => changeSettings(fmt, optProfile)}
                className={`min-h-[40px] py-2 rounded-lg text-xs font-mono font-bold cursor-pointer flex items-center justify-center ${
                  targetFormat === fmt ? 'pb-chip-active' : 'pb-chip-idle'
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
              disabled={isProcessing || packaging}
              aria-pressed={optProfile === 'max_savings'}
              onClick={() => changeSettings(targetFormat, 'max_savings')}
              className={`p-2.5 rounded-xl text-left cursor-pointer ${
                optProfile === 'max_savings' ? 'pb-tile-active' : 'pb-tile-idle'
              }`}
            >
              <div className="text-xs font-sans font-bold text-[#2D325A] dark:text-[#F8FAFC]">Smallest File Size</div>
              <div className="text-[11px] font-sans text-[#5A628A] dark:text-slate-400 mt-0.5">Prioritise smaller downloads</div>
            </button>
            <button
              type="button"
              disabled={isProcessing || packaging}
              aria-pressed={optProfile === 'visually_lossless'}
              onClick={() => changeSettings(targetFormat, 'visually_lossless')}
              className={`p-2.5 rounded-xl text-left cursor-pointer ${
                optProfile === 'visually_lossless' ? 'pb-tile-active' : 'pb-tile-idle'
              }`}
            >
              <div className="text-xs font-sans font-bold text-[#2D325A] dark:text-[#F8FAFC]">Best Visual Quality</div>
              <div className="text-[11px] font-sans text-[#5A628A] dark:text-slate-400 mt-0.5">Preserve more detail</div>
            </button>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className={files.length ? "pb-task lg:space-y-2" : "space-y-2 pt-1"}>
        {successfulFiles.length > 0 ? (
          <>
            <button
              type="button"
              onClick={() => void handleDownloadAll()}
              className="pb-prism-btn pb-export"
              aria-label={packaging ? 'Preparing ZIP' : successfulFiles.length === 1 ? 'Download file' : 'Download All (' + successfulFiles.length + ')'}
              disabled={packaging} aria-busy={packaging}
            >
              <DownloadLabel bytes={totalCompressed} count={successfulFiles.length} busy={packaging}>
                {packaging ? 'Preparing ZIP' : successfulFiles.length > 1 ? 'Download all' : 'Download file'}
              </DownloadLabel>
            </button>

            <button
              type="button"
              disabled={packaging}
              onClick={() => {
                revokeAllResultUrls();
                setCompressedFiles([]);
                setFiles([]);
              }}
              className="w-full h-11 md:h-10 text-xs font-sans font-semibold rounded-xl pb-btn-secondary text-center cursor-pointer flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Start over</span>
            </button>
          </>
        ) : (
            <button
              type="button"
              onClick={isProcessing ? handleCancel : () => void handleCompress()}
              disabled={files.length === 0 && !isProcessing}
              className={`w-full h-12 md:h-11 rounded-xl font-bold text-sm disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2 ${
                isProcessing
                  ? 'bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 text-white border border-rose-400/50 shadow-[0_8px_22px_-4px_rgba(244,63,94,0.45),inset_0_1px_0_rgba(255,255,255,0.28)] transition-all'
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
      badgeText="Multi-file batch"
      canvas={canvasContent}
      inspector={inspectorContent}
    />
  );
}
