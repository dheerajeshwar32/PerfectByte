import React, { useState, useRef, useCallback, useEffect } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import ToolShell from './ToolShell';
import StudioDropzone from './components/StudioDropzone';
import { convertImageFormat, type ConvertibleFormat } from './compressionService';
import { addHistoryEntry } from './historyService';
import { getImageMeta, formatBytes, type ImageMeta } from './utils';
import { useManagedObjectUrl } from './hooks/useObjectUrl';
import { useDocumentTitle } from './useDocumentTitle';
import { toast } from './toast';
import { haptic } from './usePWA';

export default function FormatConverter() {
  useDocumentTitle('Format Converter');

  const [file, setFile] = useState<File | null>(null);
  const [meta, setMeta] = useState<ImageMeta | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [targetFormat, setTargetFormat] = useState<ConvertibleFormat>('webp');
  const [quality, setQuality] = useState(80);
  const [isConverting, setIsConverting] = useState(false);
  const [result, setResult] = useState<{ size: number; format: string; extension: string } | null>(null);

  const { url: previewUrl, setManagedUrl: setPreviewUrl, clearManagedUrl: clearPreviewUrl } = useManagedObjectUrl();
  const { url: resultUrl, setManagedUrl: setResultUrl, clearManagedUrl: clearResultUrl } = useManagedObjectUrl();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleCancel = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  };

  const processFile = useCallback(
    async (f: File) => {
      setFile(f);
      setPreviewUrl(f);
      setResult(null);
      clearResultUrl();
      try {
        const m = await getImageMeta(f);
        setMeta(m);
        haptic(10);
      } catch {
        toast.error('Unable to read image metadata');
      }
    },
    [setPreviewUrl, clearResultUrl]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        const droppedFile = e.dataTransfer.files[0];
        if (droppedFile.type.startsWith('image/')) {
          await processFile(droppedFile);
        } else {
          toast.error('Drop an image file to convert');
        }
      }
    },
    [processFile]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processFile(e.target.files[0]);
    }
    e.target.value = '';
  };

  const handleConvert = async () => {
    if (!file) return;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsConverting(true);
    setResult(null);
    clearResultUrl();

    try {
      if (targetFormat === 'avif') {
        toast.info('Encoding AVIF — this may take a moment...');
      }

      const converted = await convertImageFormat(file, targetFormat, quality, controller.signal);
      setResultUrl(converted.blob);
      setResult({
        size: converted.blob.size,
        format: targetFormat.toUpperCase(),
        extension: converted.extension,
      });
      addHistoryEntry({
        fileName: file.name,
        originalSize: file.size,
        compressedSize: converted.blob.size,
        tool: 'Convert',
      });

      haptic([12, 40, 20]);
      toast.success(`Converted to ${targetFormat.toUpperCase()} (${formatBytes(converted.blob.size)})`);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        toast.info('Format conversion cancelled');
      } else {
        console.error(err);
        const message =
          targetFormat === 'avif'
            ? 'AVIF encoding failed or is unsupported in this browser'
            : err instanceof Error
              ? err.message
              : 'Unable to convert image';
        toast.error(message);
      }
    } finally {
      abortControllerRef.current = null;
      setIsConverting(false);
    }
  };

  const downloadResult = () => {
    if (!result || !resultUrl || !file) return;
    const a = document.createElement('a');
    a.href = resultUrl;
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    a.download = `${baseName}_converted.${result.extension}`;
    a.click();
    haptic(10);
  };

  // ─── 7-Column Left Interactive Stage ───
  const canvasContent = (
    <div className="w-full h-full flex flex-col justify-center">
      {!file ? (
        <StudioDropzone
          isDragging={isDragging}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          title="Drop an image to convert"
          subtitle="Instant client-side transcoding between WebP, JPEG, PNG, and AVIF"
          formats={['WebP', 'JPEG', 'PNG', 'AVIF']}
          iconColor="text-[#5268FF]"
          fileInput={
            <input
              type="file"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/*"
              aria-label="Upload image to convert"
            />
          }
        />
      ) : (
        <div className="w-full flex-1 min-h-[460px] rounded-2xl border border-[#E4E7F2] dark:border-white/[0.08] bg-white dark:bg-[#131726] backdrop-blur-xl p-5 sm:p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-[#E4E7F2] dark:border-white/[0.08]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#F4F6FA] dark:bg-[#191E32] text-[#0284C7] dark:text-[#38BDF8] border border-[#E4E7F2] dark:border-white/[0.08] flex items-center justify-center shrink-0">
                  <ArrowLeftRight className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#2D325A] dark:text-[#F8FAFC] truncate">
                    {file.name}
                  </h3>
                  <p className="text-[11px] font-mono text-[#5A628A] dark:text-slate-400">
                    {meta ? `${meta.width} × ${meta.height} px • ` : ''}{formatBytes(file.size)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  aria-label="Change image file"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold pb-btn-secondary cursor-pointer"
                >
                  Change Image
                </button>
              </div>
            </div>

            <div className="mt-4 relative w-full h-[320px] sm:h-[350px] rounded-xl overflow-hidden bg-[#F7F8FC] dark:bg-[#0D101B] border border-[#E4E7F2] dark:border-white/[0.08] flex items-center justify-center bg-checkerboard">
              {(resultUrl || previewUrl) && (
                <img
                  src={resultUrl || previewUrl}
                  alt="Image Preview"
                  className="max-w-full max-h-full object-contain p-2 transition-opacity duration-200"
                />
              )}

              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#2D325A]/85 dark:bg-[#0D101B]/90 backdrop-blur-md text-white font-mono text-[10px] font-bold border border-white/15 flex items-center gap-1.5 shadow-md">
                <span className={`w-1.5 h-1.5 rounded-full ${result ? 'bg-[#00E5FF]' : 'bg-[#5668FF]'}`} />
                <span>{result ? `${result.format} OUTPUT` : 'SOURCE IMAGE'}</span>
              </div>

              {meta && (
                <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-[#2D325A]/85 dark:bg-[#0D101B]/90 backdrop-blur-md text-white font-mono text-[10px] border border-white/15 shadow-md">
                  {meta.width} × {meta.height} px
                </div>
              )}

              {result && (
                <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg pb-chip-active font-mono text-[10px] font-bold pointer-events-none shadow-md">
                  Size: {formatBytes(result.size)}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-[#E4E7F2] dark:border-white/[0.08] flex items-center justify-between text-xs text-[#5A628A] dark:text-slate-400">
            <span className="flex items-center gap-1.5 font-sans">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF]" />
              <span>SIMD WebAssembly (WASM) Codecs</span>
            </span>
            <span className="font-mono tabular-nums">Target: {targetFormat.toUpperCase()}</span>
          </div>
        </div>
      )}
    </div>
  );

  const qualityPercent = ((quality - 10) / 90) * 100;

  // ─── 5-Column Right Inspector Console ───
  const inspectorContent = (
    <div className="flex flex-col gap-4">
      {/* Signature Dark Pitch-Navy Transcode Readout Card */}
      <div className="relative overflow-hidden p-5 rounded-2xl pb-jewel-card text-white space-y-3">
        <div className="absolute -top-10 -left-10 w-32 h-32 rounded-full bg-[#00E5FF]/14 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full bg-[#A855F7]/20 blur-2xl pointer-events-none" />
        <div className="absolute inset-0 pb-dot-matrix opacity-20 pointer-events-none" />

        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#C7D4FF] font-bold">
            TARGET CODEC
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[#00E5FF] border border-[#00E5FF]/30 text-[10px] font-mono font-bold">
            SIMD WASM
          </span>
        </div>

        <div className="relative z-10 flex items-baseline justify-between gap-3">
          <span className="text-3xl sm:text-4xl font-black font-mono text-white tracking-tight">
            {targetFormat.toUpperCase()}
          </span>
          {targetFormat === 'png' ? (
            <span className="text-xl sm:text-2xl font-bold font-mono text-white tracking-tight">
              Lossless
            </span>
          ) : (
            <span className="text-3xl sm:text-4xl font-black font-mono tabular-nums text-white tracking-tight">
              {quality}
              <span className="text-xl sm:text-2xl font-black font-mono chromatic-accent ml-0.5">%</span>
            </span>
          )}
        </div>

        {file && (
          <div className="relative z-10 space-y-1.5 pt-2.5 border-t border-white/10 text-xs">
            <div className="flex justify-between items-center text-[#94A3B8]">
              <span className="font-sans">Source Payload</span>
              <span className="font-mono tabular-nums font-semibold text-white">
                {formatBytes(file.size)}
              </span>
            </div>
            {result && (
              <>
                <div className="flex justify-between items-center text-[#94A3B8]">
                  <span className="font-sans">Output Payload</span>
                  <span className="font-mono tabular-nums font-semibold text-[#00E5FF]">
                    {formatBytes(result.size)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-[#94A3B8]">
                  <span className="font-sans">Ratio Delta</span>
                  <span className="font-mono tabular-nums font-bold chromatic-accent">
                    {result.size <= file.size
                      ? `-${Math.round((1 - result.size / file.size) * 100)}%`
                      : `+${Math.round((result.size / file.size - 1) * 100)}%`}
                  </span>
                </div>
              </>
            )}
          </div>
        )}

        <div className="relative z-10 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px]">
          <span className="font-sans text-[#94A3B8]">SIMD WebAssembly Engine</span>
          <span className="font-sans font-medium text-[#C7D2FE]">Zero Server Contact • On-Device</span>
        </div>
      </div>

      {/* Codec & Quality Selector Card */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#131726] border border-[#E4E7F2] dark:border-white/[0.08] space-y-4 shadow-sm">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#2D325A] dark:text-[#F8FAFC] block font-bold">
          OUTPUT FORMAT
        </span>

        <div className="grid grid-cols-2 gap-2">
          {(['webp', 'jpeg', 'png', 'avif'] as ConvertibleFormat[]).map((fmt) => {
            const isSelected = targetFormat === fmt;
            return (
              <button
                key={fmt}
                type="button"
                onClick={() => {
                  setTargetFormat(fmt);
                  haptic(10);
                }}
                className={`py-3 px-4 rounded-xl text-xs font-mono font-bold cursor-pointer ${
                  isSelected ? 'pb-chip-active' : 'pb-chip-idle'
                }`}
              >
                {fmt.toUpperCase()}
              </button>
            );
          })}
        </div>

        {targetFormat !== 'png' && (
          <div className="space-y-2 pt-3 border-t border-[#E4E7F2] dark:border-white/[0.08]">
            <div className="flex justify-between items-center text-xs">
              <span className="font-sans font-medium text-[#5A628A] dark:text-slate-400">
                Quality Factor
              </span>
              <span className="font-mono tabular-nums font-bold pb-prism-text">{quality}%</span>
            </div>
            <div className="group/slider relative py-2 flex items-center">
              <div className="relative h-1 w-full rounded-full bg-[#E4E7F2] dark:bg-[#191E32] overflow-hidden">
                <div
                  className="absolute left-0 top-0 h-full rounded-full pb-prism-bar transition-[width] duration-75"
                  style={{ width: `${qualityPercent}%` }}
                />
              </div>
              <div
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[18px] h-[18px] rounded-full bg-white border-2 border-[#5668FF] shadow-[0_2px_10px_rgba(86,104,255,0.45),-2px_0_8px_rgba(0,229,255,0.28),2px_0_8px_rgba(255,46,147,0.22)] z-10 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/slider:scale-110 group-active/slider:scale-110"
                style={{ left: `calc(9px + (${qualityPercent} / 100) * (100% - 18px))` }}
              />
              <input
                type="range"
                min="10"
                max="100"
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                aria-label="Quality slider"
                className="absolute inset-0 w-full h-full opacity-0 cursor-grab active:cursor-grabbing z-20 touch-pan-y"
              />
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2">
        {result && resultUrl ? (
          <>
            <button
              type="button"
              onClick={downloadResult}
              className="w-full h-12 md:h-11 rounded-xl font-bold text-sm text-center flex items-center justify-center pb-prism-btn cursor-pointer"
            >
              Download {result.format}
            </button>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setMeta(null);
                setResult(null);
                clearPreviewUrl();
                clearResultUrl();
              }}
              className="w-full h-11 md:h-10 text-xs font-sans font-semibold rounded-xl pb-btn-secondary text-center cursor-pointer flex items-center justify-center"
            >
              ← Convert Another File
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={isConverting ? handleCancel : () => void handleConvert()}
            disabled={!isConverting && !file}
            className={`w-full h-12 md:h-11 rounded-xl font-bold text-sm disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer ${
              isConverting
                ? 'bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 text-white border border-rose-400/50 shadow-[0_8px_22px_-4px_rgba(244,63,94,0.45),inset_0_1px_0_rgba(255,255,255,0.28)] transition-all'
                : 'pb-prism-btn'
            }`}
          >
            {isConverting ? (
              <>
                <X className="w-4 h-4" />
                <span>Cancel {targetFormat.toUpperCase()}</span>
              </>
            ) : (
              <span>Convert to {targetFormat.toUpperCase()}</span>
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <ToolShell
      title="Format Converter"
      accentColor="bg-[#5268FF]"
      badgeText="SIMD WebAssembly"
      canvas={canvasContent}
      inspector={inspectorContent}
    />
  );
}
