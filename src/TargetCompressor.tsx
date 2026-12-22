import DownloadLabel from './components/DownloadLabel';
import WorkflowLink from './components/WorkflowLink';
import type { Sample } from './detailSamples';
import { useManagedObjectUrl } from './hooks/useObjectUrl';
import DetailCheck from './components/DetailCheck';
import { favoriteLimit } from './preferences';
import { useHomeChoice } from './homeChoices';
import { useState, useRef, useEffect, type ChangeEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { RefreshCw, SlidersHorizontal, ArrowRight, Share2, X } from 'lucide-react';
import PerfectByteAiIcon from './components/PerfectByteAiIcon';
import ToolShell from './ToolShell';
import TargetScrubber from './TargetScrubber';
import StudioDropzone from './components/StudioDropzone';
import { compressImageToTarget, type TargetOutputFormat } from './compressionService';
import { compressPDFToTarget } from './pdfUtils';
import { addHistoryEntry } from './historyService';
import { toast } from './toast';
import { useDocumentTitle } from './useDocumentTitle';
import { getImageMeta, formatBytes, imageAccept, withImageType } from './utils';
import { haptic } from './usePWA';
import ImageComparison from './components/ImageComparison';

interface CompressionResult {
  source?: File;
  fileName: string;
  file: File;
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
  width?: number;
  height?: number;
}

export default function TargetCompressor() {
  useDocumentTitle('Target Compressor');
  const location = useLocation();
  const navigate = useNavigate();

  const choice = useHomeChoice('/target-size');
  const [targetKB, setTargetKB] = useState(() => choice ? parseInt(choice, 10) : favoriteLimit() ?? 200);
  const [outputFormat, setOutputFormat] = useState<TargetOutputFormat>('jpeg');
  const [isProcessing, setIsProcessing] = useState(false);
  const [base, setBase] = useState<CompressionResult | null>(null);
  const [variant, setVariant] = useState<CompressionResult | null>(null);
  const { setManagedUrl, clearManagedUrl } = useManagedObjectUrl();
  const result = variant ?? base;

  function setResult(next: CompressionResult | null) {
    clearManagedUrl();
    setVariant(null);
    setBase(next);
  }

  function chooseVersion(sample: Sample) {
    if (!base) return;
    setTargetKB(sample.kb);
    if (sample.file === base.file) {
      clearManagedUrl();
      setVariant(null);
      return;
    }
    const file = new File([sample.file], base.fileName, { type: sample.file.type });
    setVariant({
      ...base, file, compressedUrl: setManagedUrl(file), compressedSize: file.size,
      targetBytes: sample.kb * 1000, isOverTarget: file.size > sample.kb * 1000,
      width: sample.width, height: sample.height, isAlreadyUnderTarget: sample.preserved,
      iterations: sample.iterations, notes: sample.preserved ? 'Kept original file untouched' : 'Selected in Detail check',
    });
  }
  const [progressMsg, setProgressMsg] = useState('');
  const [passCount, setPassCount] = useState<number>(0);

  const [retryFile, setRetryFile] = useState<File | null>(null);
  const sourceRef = useRef<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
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
  };

  const processFile = async (input: File) => {
    const file = withImageType(input);
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    sourceRef.current = file;
    setRetryFile(null);
    revokeResultUrls();
    setIsProcessing(true);
    setResult(null);
    setProgressMsg('');
    setPassCount(0);

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const rawTargetBytes = Math.max(1000, targetKB * 1000);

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

        controller.signal.throwIfAborted();
        const fileUrl = URL.createObjectURL(file);
        const compressedUrl = pdfRes.blob === file
          ? fileUrl
          : URL.createObjectURL(pdfRes.blob);

        activeUrlsRef.current = pdfRes.blob === file
          ? [fileUrl]
          : [fileUrl, compressedUrl];

        const isOver = pdfRes.blob.size > rawTargetBytes;
        const compResult: CompressionResult = {
          fileName: file.name,
          file: pdfRes.blob === file ? file : new File([pdfRes.blob], file.name, { type: 'application/pdf' }),
          originalUrl: fileUrl,
          compressedUrl,
          originalSize: file.size,
          compressedSize: pdfRes.blob.size,
          targetBytes: rawTargetBytes,
          isPdf: true,
          isAlreadyUnderTarget: pdfRes.isAlreadyUnderTarget,
          isOverTarget: isOver,
          notes: pdfRes.blob === file
            ? 'Kept original file untouched'
            : `Scale: ${Math.round(pdfRes.scale * 100)}% • Quality: ${Math.round(pdfRes.quality * 100)}%`,
          iterations: pdfRes.passes,
        };

        setResult(compResult);

        if (pdfRes.blob !== file) {
          addHistoryEntry({
            fileName: file.name,
            originalSize: file.size,
            compressedSize: pdfRes.blob.size,
            tool: 'PDF',
          });
        }

        haptic([12, 40, 20]);
      } else {
        const compRes = await compressImageToTarget(file, rawTargetBytes, {
          outputFormat,
          strictFormat: true,
          signal: controller.signal,
          onProgress: (message, pass) => {
            setProgressMsg(message);
            setPassCount(pass);
          },
        });

        controller.signal.throwIfAborted();
        const outFileName = compRes.isAlreadyUnderTarget
          ? file.name
          : `${file.name.replace(/\.[^/.]+$/, '')}.${compRes.extension}`;
        const output = compRes.isAlreadyUnderTarget ? file : new File([compRes.blob], outFileName, { type: compRes.mimeType });
        setProgressMsg('Checking output dimensions and format…');
        const { width, height } = await getImageMeta(output);
        controller.signal.throwIfAborted();
        if ((compRes.width && compRes.width !== width) || (compRes.height && compRes.height !== height) ||
          (output.type !== 'image/' + outputFormat && !(outputFormat === 'jpeg' && output.type === 'image/jpg'))) {
          throw new Error('The exported image does not match the expected dimensions or format.');
        }
        const originalUrl = URL.createObjectURL(file);
        const isOver = compRes.blob.size > rawTargetBytes;
        const compressedUrl = compRes.isAlreadyUnderTarget
          ? originalUrl
          : URL.createObjectURL(compRes.blob);

        activeUrlsRef.current = compRes.isAlreadyUnderTarget
          ? [originalUrl]
          : [originalUrl, compressedUrl];

        const compResult: CompressionResult = {
          fileName: outFileName,
          source: file,
          file: output, width, height,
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

        if (!compRes.isAlreadyUnderTarget) {
          addHistoryEntry({
            fileName: file.name,
            originalSize: file.size,
            compressedSize: compRes.blob.size,
            tool: 'Target Size',
          });
        }

        haptic([12, 40, 20]);
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        toast.info('Compression cancelled');
      } else {
        console.error(err);
        toast.error(err instanceof Error ? err.message : 'Compression failed');
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setIsProcessing(false);
        setProgressMsg('');
      }
    }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
    e.target.value = '';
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

  // ─── Left Canvas Stage (7 Columns) ───
  const canvasContent = (
    <div className={'flex flex-col w-full lg:min-h-[410px] items-center gap-4 ' +
      (result ? 'lg:sticky lg:top-20' : 'lg:h-full justify-center')}>
      {!result && !isProcessing && (
        <button type="button" className="lg:hidden text-sm w-full pb-btn-secondary py-3 rounded-xl font-semibold"
          onClick={() => document.querySelector<HTMLInputElement>('[aria-label="Target file size scrubber"]')?.focus()}>
          {targetKB} KB limit · {outputFormat === 'jpeg' ? 'JPG' : 'WebP'} or PDF · Edit
        </button>
      )}
      {retryFile ? (
        <div className="w-full text-center p-5 rounded-2xl border border-[var(--hairline-indigo)]">
          <p className="font-semibold">{retryFile.name}</p>
          <p className="text-sm my-3">Adjust the limit, then try again with the original file.</p>
          <button className="pb-prism-btn rounded-xl px-6" onClick={() => void processFile(retryFile)}>Apply {targetKB} KB limit</button>
          <button className="block mx-auto mt-4 text-sm" onClick={() => setRetryFile(null)}>Choose a different file</button>
        </div>
      ) : !result ? (
        <StudioDropzone
          kind="size" detail={targetKB + ' KB'} onFiles={files => void processFile(files[0])}
          onClick={() => fileInputRef.current?.click()}
          title="Drop an image or PDF to shrink"
          subtitle={isProcessing ? "Keep this tab open while the file is processed." : "Choose a file to start compression. PDFs keep their format."}
          formats={['PNG', 'JPEG', 'WebP', 'PDF']}
          isProcessing={isProcessing}
          processingMessage={progressMsg || `Optimizing file · Pass ${passCount || 1}`}
          fileInput={
            <input
              type="file"
              accept={'.pdf,' + imageAccept}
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
          {base?.source && base.outputFormat ? (
            <DetailCheck file={base.source} format={base.outputFormat} output={base.file} targetBytes={base.targetBytes}
              activeBytes={result.targetBytes} activeUrl={result.compressedUrl} onSelect={chooseVersion}>
              <ImageComparison originalUrl={result.originalUrl} compressedUrl={result.compressedUrl} />
            </DetailCheck>
          ) : (
            <div className="w-full aspect-[4/3] max-h-[46dvh] rounded-2xl p-6 flex flex-col items-center justify-center text-center bg-[#F7F8FC] dark:bg-[#131726] border border-[#E4E7F2] dark:border-white/[0.08] shadow-sm">
              <div className="w-16 h-16 rounded-2xl bg-orange-500/10 text-orange-500 border border-orange-500/20 flex items-center justify-center mb-3 shadow-sm">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="font-sans font-bold text-sm text-[#2D325A] dark:text-[#F8FAFC] mb-1">{result.fileName}</h3>
              <p className="font-sans text-xs text-[#5A628A] dark:text-slate-400 max-w-sm">
                {result.originalUrl === result.compressedUrl && result.isOverTarget
                  ? 'The original PDF was smaller than every compressed version. Its metadata is unchanged.'
                  : result.isAlreadyUnderTarget
                  ? `Already under ${Math.round(result.targetBytes / 1000)} KB — original PDF preserved untouched without rasterization.`
                  : `Pages converted to images. Text selection and links are lost.`}
              </p>
            </div>
          )}
        </div>
      )}

      {isProcessing && (
        <div
          className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full text-xs font-sans font-medium"
          style={{
            background: 'var(--surface-porcelain)',
            border: '1px solid var(--hairline-sapphire)',
            boxShadow: 'var(--shadow-porcelain)',
            color: 'var(--ink-primary)',
          }}
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="animate-spin shrink-0"
            style={{ color: 'var(--brand-sapphire)' }}
            aria-hidden="true"
          >
            <path d="M21 12a9 9 0 1 1-6.219-8.56" />
          </svg>
          <span role="status">{passCount ? `Pass ${passCount}` : "Processing"}</span>
          <button
            type="button"
            onClick={handleCancel}
            className="ml-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold pb-btn-danger cursor-pointer"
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
              if (label === 'Photo / Sign' || label === 'Govt Portal' || label === 'ID / Scanned Doc') {
                setOutputFormat('jpeg');
              }
            }}
            disabled={isProcessing}
          />

          {/* Image Portal Output Format Selector & Integrated AI Shortcut */}
          <div className="p-4 rounded-2xl border border-[#E4E7F2] dark:border-white/[0.08] bg-white dark:bg-[#131726] shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#2D325A] dark:text-[#F8FAFC] font-bold block">
                  IMAGE OUTPUT FORMAT
                </span>
                <span className="text-xs font-sans font-medium text-[#5A628A] dark:text-slate-400">
                  {outputFormat === 'jpeg' ? 'Best for Govt & Exam Portals' : 'WebP for the web'}
                </span>
              </div>
              <div className="flex p-1 rounded-xl bg-[#F4F6FA] dark:bg-[#191E32] border border-[#E4E7F2] dark:border-white/[0.08] shrink-0">
                <button
                  type="button"
                  disabled={isProcessing}
                  aria-pressed={outputFormat === 'jpeg'}
                  onClick={() => { setOutputFormat('jpeg'); haptic(8); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                    outputFormat === 'jpeg'
                      ? 'pb-chip-active'
                      : 'text-[#5A628A] dark:text-slate-300 hover:text-[#2D325A] dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  .JPG
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  aria-pressed={outputFormat === 'webp'}
                  onClick={() => { setOutputFormat('webp'); haptic(8); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                    outputFormat === 'webp'
                      ? 'pb-chip-active'
                      : 'text-[#5A628A] dark:text-slate-300 hover:text-[#2D325A] dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  .WEBP
                </button>
              </div>
            </div>

            <div
              className="pt-2.5 flex items-center justify-between gap-2"
              style={{ borderTop: '1px solid var(--hairline-indigo)' }}
            >
              <span className="text-xs font-sans" style={{ color: 'var(--ink-tertiary)' }}>
                Need natural-language sizing?
              </span>
              <button
                type="button"
                onClick={() => navigate('/assistant')}
                className="group inline-flex items-center font-sans pb-ai-chip cursor-pointer shrink-0"
              >
                <PerfectByteAiIcon size={14} />
                <span className="text-[12.5px] font-[550] tracking-[-0.01em]">
                  Ask AI to optimize
                </span>
                <ArrowRight
                  size={13}
                  strokeWidth={1.75}
                  className="transition-transform duration-150 group-hover:translate-x-[2px]"
                  style={{ color: 'var(--brand-sapphire)' }}
                />
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="pb-jewel-card rounded-2xl text-white p-5 sm:p-6" role="region" aria-label="Compression result" aria-live="polite">
            <div className="flex flex-wrap gap-2 justify-between items-center font-mono text-xs text-[#C7D4FF]">
              <span>OUTPUT SIZE</span>
              <strong key={result.compressedUrl} className={result.isOverTarget ? 'text-amber-200' : 'pb-limit-met text-teal-200'}>
                {result.isOverTarget ? 'Over limit' : result.isAlreadyUnderTarget ? 'Original fits' : '✓ Within limit'}
              </strong>
            </div>
            <div className="font-mono text-4xl sm:text-[42px] font-bold tracking-tight mt-4">{formatBytes(result.compressedSize)}</div>
            <div className="h-1.5 mt-5 mb-3 rounded-full bg-white/15 p-[1px]">
              <div className={result.isOverTarget ? 'pb-meter relative h-full rounded-full bg-amber-300' : 'pb-meter relative h-full rounded-full pb-prism-bar'}
                style={{width: Math.min(100, result.compressedSize / result.targetBytes * 100) + '%'}}>
                <span className="pb-meter-cap" aria-hidden="true" />
              </div>
            </div>
            <div className="flex justify-between flex-wrap gap-1 text-sm">
              <span>{result.targetBytes / 1000} KB limit</span>
              <strong>{formatBytes(Math.abs(result.targetBytes - result.compressedSize))} {result.isOverTarget ? 'over' : 'spare'}</strong>
            </div>
          </div>
          <div className="px-1 space-y-2 text-sm">
            <div className="pb-between">
              <p className="font-semibold truncate" title={result.fileName}>{result.fileName}</p>
              <button type="button" className="shrink-0" aria-label="New file · Compress Another File"
                onClick={() => {
                  sourceRef.current = null;
                  revokeResultUrls();
                  setResult(null);
                }}>
                <RefreshCw size={14} /> New file
              </button>
            </div>
            {result.width && result.height && <p className="text-xs text-[var(--ink-secondary)]">
              {result.width} × {result.height} px · {result.outputFormat?.toUpperCase()} · Dimensions checked
            </p>}
            <p className="flex justify-between flex-wrap gap-1 text-[var(--ink-secondary)]">
              <span>Original · {formatBytes(result.originalSize)}</span>
              <span>{result.originalSize === result.compressedSize ? 'Same size' :
                formatBytes(Math.abs(result.originalSize - result.compressedSize)) + (result.originalSize > result.compressedSize ? ' saved' : ' larger') +
                (result.originalSize ? ' (' + Math.round(Math.abs(result.originalSize - result.compressedSize) / result.originalSize * 100) + '%)' : '')}</span>
            </p>
          </div>

          <div className="space-y-2">
            <div className="pb-task pb-save-row flex gap-2">
              <a href={result.compressedUrl} download={result.fileName}
                className="flex-1 pb-prism-btn pb-export">
                <DownloadLabel bytes={result.compressedSize}>{'Download ' + (result.isPdf ? 'PDF' : result.outputFormat?.toUpperCase())}</DownloadLabel>
              </a>
              {navigator.canShare?.({ files: [result.file] }) && typeof navigator.share === 'function' && (
                <button type="button" aria-label="Share file" title="Share file"
                  className="w-12 pb-btn-secondary grid place-items-center rounded-xl"
                  onClick={async () => {
                    try {
                      await navigator.share({ files: [result.file], title: result.file.name });
                    } catch (error) {
                      if (!(error instanceof DOMException && error.name === 'AbortError')) {
                        toast.error('Could not share this file. You can still download it.');
                      }
                    }
                  }}>
                  <Share2 size={18} />
                </button>
              )}
            </div>
            <div className="pb-result-actions">
              <button type="button" className="pb-work-link"
                onClick={() => {
                  setRetryFile(sourceRef.current);
                  revokeResultUrls();
                  setResult(null);
                }}><SlidersHorizontal size={16} /> Adjust limit</button>
              {!result.isPdf && <WorkflowLink file={result.file} />}
            </div>
            <details className="mt-4 border-t border-[var(--hairline-indigo)] py-3 text-sm">
              <summary className="cursor-pointer font-medium">Encoding details</summary>
              <p className="mt-3 font-mono text-xs">{result.compressedSize.toLocaleString()} / {result.targetBytes.toLocaleString()} B</p>
              <p className="mt-2 text-[var(--ink-secondary)]">{result.notes} · {result.iterations} passes</p>
            </details>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <ToolShell
      title="Target File Size"
      badgeText="Exact size limit"
      canvas={canvasContent}
      inspector={inspectorContent}
    />
  );
}
