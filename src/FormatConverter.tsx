import React, { useState, useRef, useCallback, useEffect } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import ToolShell from './ToolShell';
import StudioDropzone from './components/StudioDropzone';
import { convertImageFormat, type ConvertibleFormat } from './compressionService';
import { getImageMeta, formatBytes, type ImageMeta } from './utils';
import { useManagedObjectUrl } from './hooks/useObjectUrl';
import { useDocumentTitle } from './useDocumentTitle';
import { toast } from 'sonner';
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
        toast.error('Failed to read image metadata.');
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
          toast.error('Please drop an image file.');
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
        toast.info('Encoding AVIF (this may take a moment)...');
      }

      const converted = await convertImageFormat(file, targetFormat, quality, controller.signal);
      setResultUrl(converted.blob);
      setResult({
        size: converted.blob.size,
        format: targetFormat.toUpperCase(),
        extension: converted.extension,
      });

      haptic([12, 40, 20]);
      toast.success('Conversion complete!');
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
              : 'Failed to convert image.';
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
        <div className="w-full flex-1 min-h-[460px] rounded-2xl border border-[#E2E8F8] dark:border-[#252D58] bg-white/95 dark:bg-[#151A36] backdrop-blur-xl p-5 sm:p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F8] dark:border-[#252D58]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#EEF2FF] dark:bg-[#1B2244] text-[#5268FF] border border-[#C7D4FF] dark:border-[#2B3566] flex items-center justify-center shrink-0">
                  <ArrowLeftRight className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#2D325A] dark:text-[#F0F4FF] truncate">
                    {file.name}
                  </h3>
                  <p className="text-[11px] font-mono text-[#5A628A] dark:text-[#9BA6D1]">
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
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#EEF2FF] hover:bg-[#E0E7FF] dark:bg-[#1B2244] dark:hover:bg-[#232C56] text-[#2D325A] dark:text-[#F0F4FF] border border-[#E2E8F8] dark:border-[#2B3566] transition-all cursor-pointer"
                >
                  Change Image
                </button>
              </div>
            </div>

            <div className="mt-4 relative w-full h-[320px] sm:h-[350px] rounded-xl overflow-hidden bg-[#F6F8FC] dark:bg-[#0E1229] border border-[#E2E8F8] dark:border-[#252D58] flex items-center justify-center bg-checkerboard">
              {(resultUrl || previewUrl) && (
                <img
                  src={resultUrl || previewUrl}
                  alt="Image Preview"
                  className="max-w-full max-h-full object-contain p-2 transition-opacity duration-200"
                />
              )}

              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#2D325A]/85 backdrop-blur-md text-white font-mono text-[10px] font-bold border border-white/15 flex items-center gap-1.5 shadow-md">
                <span className={`w-1.5 h-1.5 rounded-full ${result ? 'bg-emerald-400' : 'bg-[#5268FF]'}`} />
                <span>{result ? `${result.format} OUTPUT` : 'SOURCE IMAGE'}</span>
              </div>

              {meta && (
                <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-[#2D325A]/85 backdrop-blur-md text-white font-mono text-[10px] border border-white/15 shadow-md">
                  {meta.width} × {meta.height} px
                </div>
              )}

              {result && (
                <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-[#5268FF]/90 backdrop-blur-md text-white font-mono text-[10px] font-bold border border-[#C7D4FF]/30 shadow-md">
                  Size: {formatBytes(result.size)}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-[#E2E8F8] dark:border-[#252D58] flex items-center justify-between text-xs font-mono text-[#5A628A] dark:text-[#9BA6D1]">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#5268FF]" />
              <span>@jsquash SIMD WebAssembly Codecs</span>
            </span>
            <span>Target: {targetFormat.toUpperCase()}</span>
          </div>
        </div>
      )}
    </div>
  );

  // ─── 5-Column Right Inspector Console ───
  const inspectorContent = (
    <div className="flex flex-col gap-4">
      <div className="p-5 rounded-2xl bg-white/95 dark:bg-[#151A36] border border-[#E2E8F8] dark:border-[#252D58] space-y-4 shadow-sm">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#2D325A] dark:text-[#F0F4FF] block font-bold">
          TARGET CODEC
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
                className={`py-3 px-4 rounded-xl text-xs font-mono font-bold transition-all border cursor-pointer ${
                  isSelected
                    ? 'bg-[#5268FF]/15 dark:bg-[#5268FF]/25 border-[#5268FF] text-[#5268FF] dark:text-[#7888FF] shadow-sm'
                    : 'bg-[#EEF2FF]/50 dark:bg-[#1B2244] border-[#E2E8F8] dark:border-[#2B3566] text-[#5A628A] dark:text-[#9BA6D1] hover:text-[#2D325A] dark:hover:text-[#F0F4FF]'
                }`}
              >
                {fmt.toUpperCase()}
              </button>
            );
          })}
        </div>

        {targetFormat !== 'png' && (
          <div className="space-y-2 pt-3 border-t border-[#E2E8F8] dark:border-[#252D58]">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-[#5A628A] dark:text-[#9BA6D1]">Quality Factor</span>
              <span className="font-bold text-[#5268FF] dark:text-[#7888FF]">{quality}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              aria-label="Quality slider"
              className="w-full accent-[#5268FF] cursor-pointer"
            />
          </div>
        )}
      </div>

      {file && (
        <div className="p-5 rounded-2xl bg-white/95 dark:bg-[#151A36] border border-[#E2E8F8] dark:border-[#252D58] space-y-2.5 text-xs font-mono shadow-sm">
          <div className="flex justify-between items-center text-[#5A628A] dark:text-[#9BA6D1]">
            <span>Source Payload</span>
            <span className="font-semibold text-[#2D325A] dark:text-[#F0F4FF]">{formatBytes(file.size)}</span>
          </div>
          {result && (
            <>
              <div className="flex justify-between items-center text-[#5A628A] dark:text-[#9BA6D1]">
                <span>Output Payload</span>
                <span className="font-semibold text-[#5268FF]">{formatBytes(result.size)}</span>
              </div>
              <div className="flex justify-between items-center border-t border-[#E2E8F8] dark:border-[#252D58] pt-2 text-[#5A628A] dark:text-[#9BA6D1]">
                <span>Ratio Delta</span>
                <span className="font-bold text-[#5268FF]">
                  {result.size <= file.size
                    ? `-${Math.round((1 - result.size / file.size) * 100)}%`
                    : `+${Math.round((result.size / file.size - 1) * 100)}%`}
                </span>
              </div>
            </>
          )}
        </div>
      )}

      <div className="space-y-2">
        {result && resultUrl ? (
          <>
            <button
              type="button"
              onClick={downloadResult}
              className="w-full py-3.5 rounded-xl font-bold text-sm text-center block transition-all bg-[#5268FF] hover:bg-[#4256E8] text-white shadow-[0_6px_20px_rgba(82,104,255,0.28)] cursor-pointer"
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
              className="w-full py-2.5 text-xs font-mono text-[#5A628A] hover:text-[#2D325A] dark:text-[#9BA6D1] dark:hover:text-[#F0F4FF] transition-colors rounded-xl bg-[#EEF2FF] hover:bg-[#E0E7FF] dark:bg-[#1B2244] dark:hover:bg-[#232C56] border border-[#E2E8F8] dark:border-[#2B3566] text-center cursor-pointer"
            >
              ← Convert Another File
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={isConverting ? handleCancel : () => void handleConvert()}
            disabled={!isConverting && !file}
            className={`w-full h-12 md:h-11 rounded-xl font-bold text-sm transition-all active:scale-[0.98] disabled:bg-[#E8EEFF] disabled:text-[#5268FF]/70 disabled:border disabled:border-[#C7D4FF] disabled:shadow-none dark:disabled:bg-[#1E264D] dark:disabled:text-[#7C8EE8] dark:disabled:border-[#2E3B75] disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer ${
              isConverting
                ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-[0_6px_20px_rgba(244,63,94,0.28)]'
                : 'bg-[#5268FF] hover:bg-[#4256E8] text-white shadow-[0_6px_20px_rgba(82,104,255,0.3)]'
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

      <div className="p-4 rounded-2xl bg-white/95 dark:bg-[#151A36] border border-[#E2E8F8] dark:border-[#252D58] space-y-2 text-xs font-mono text-[#5A628A] dark:text-[#9BA6D1] shadow-sm">
        <div className="flex items-center justify-between">
          <span>Encoder</span>
          <span className="text-[#2D325A] dark:text-[#F0F4FF] font-semibold">@jsquash WebAssembly</span>
        </div>
        <div className="flex items-center justify-between">
          <span>Processing</span>
          <span className="text-[#5268FF] font-semibold">100% On-Device</span>
        </div>
        <div className="flex items-center justify-between">
          <span>Telemetry</span>
          <span className="text-[#5268FF] font-semibold">Zero Server Contact</span>
        </div>
      </div>
    </div>
  );

  return (
    <ToolShell
      title="Format Converter"
      accentColor="bg-[#5268FF]"
      badgeText="SIMD WASM CODECS"
      canvas={canvasContent}
      inspector={inspectorContent}
    />
  );
}
