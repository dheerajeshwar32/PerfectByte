import React, { useState, useRef, useEffect } from 'react';
import { Lock, Unlock, X } from 'lucide-react';
import ToolShell from './ToolShell';
import StudioDropzone from './components/StudioDropzone';
import { resizeImage } from './compressionService';
import { useManagedObjectUrl } from './hooks/useObjectUrl';
import { useDocumentTitle } from './useDocumentTitle';
import { formatBytes, getImageMeta } from './utils';
import { toast } from 'sonner';
import { haptic } from './usePWA';

type Preset = {
  label: string;
  width: number;
  height: number;
  ratio: string;
  category?: string;
};

const PRESETS: Preset[] = [
  { label: 'Passport Photo', width: 600, height: 600, ratio: '1:1' },
  { label: 'Instagram Post', width: 1080, height: 1080, ratio: '1:1' },
  { label: 'Instagram Story', width: 1080, height: 1920, ratio: '9:16' },
  { label: 'Twitter/X Header', width: 1500, height: 500, ratio: '3:1' },
  { label: 'LinkedIn Banner', width: 1584, height: 396, ratio: '4:1' },
  { label: 'YouTube 720p', width: 1280, height: 720, ratio: '16:9' },
  { label: 'Full HD 1080p', width: 1920, height: 1080, ratio: '16:9' },
  { label: '4K UHD', width: 3840, height: 2160, ratio: '16:9' },
];

function formatAspectRatio(w: number, h: number): string {
  if (w <= 0 || h <= 0) return '1:1';
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(Math.round(w), Math.round(h));
  const rw = Math.round(w) / divisor;
  const rh = Math.round(h) / divisor;
  if (rw <= 21 && rh <= 21) {
    return `${rw}:${rh}`;
  }
  return `${(w / h).toFixed(2)}:1`;
}

function resolveResizeFormat(fileType: string): {
  kind: 'avif' | 'jpeg' | 'webp' | 'png';
  mimeType: string;
  extension: string;
} {
  const lower = fileType.toLowerCase();
  if (lower === 'image/avif') {
    return { kind: 'avif', mimeType: 'image/avif', extension: 'avif' };
  }
  if (lower === 'image/jpeg' || lower === 'image/jpg') {
    return { kind: 'jpeg', mimeType: 'image/jpeg', extension: 'jpg' };
  }
  if (lower === 'image/webp') {
    return { kind: 'webp', mimeType: 'image/webp', extension: 'webp' };
  }
  // Normalize PNG, SVG, BMP, TIFF, GIF, or empty MIME to lossless PNG
  return { kind: 'png', mimeType: 'image/png', extension: 'png' };
}

export default function ImageResizer() {
  useDocumentTitle('Image Resizer');

  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [originalWidth, setOriginalWidth] = useState(0);
  const [originalHeight, setOriginalHeight] = useState(0);

  const [width, setWidth] = useState<number | ''>('');
  const [height, setHeight] = useState<number | ''>('');
  const [lockRatio, setLockRatio] = useState(true);

  const [isProcessing, setIsProcessing] = useState(false);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultExt, setResultExt] = useState<string>('png');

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

  const handleFile = async (selectedFile: File) => {
    if (!selectedFile.type.startsWith('image/')) {
      toast.error('Please select a valid image file');
      return;
    }

    setFile(selectedFile);
    setPreviewUrl(selectedFile);
    setResultBlob(null);
    clearResultUrl();

    try {
      const meta = await getImageMeta(selectedFile);
      setOriginalWidth(meta.width);
      setOriginalHeight(meta.height);
      setWidth(meta.width);
      setHeight(meta.height);
      haptic(10);
    } catch {
      toast.error('Failed to decode image dimensions');
      clearPreviewUrl();
      setFile(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      void handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      void handleFile(e.target.files[0]);
    }
    e.target.value = '';
  };

  const handleWidthChange = (val: string) => {
    const num = parseInt(val, 10);
    setWidth(val === '' ? '' : num);
    if (lockRatio && originalWidth && originalHeight && !isNaN(num)) {
      setHeight(Math.max(1, Math.round(num * (originalHeight / originalWidth))));
    }
  };

  const handleHeightChange = (val: string) => {
    const num = parseInt(val, 10);
    setHeight(val === '' ? '' : num);
    if (lockRatio && originalWidth && originalHeight && !isNaN(num)) {
      setWidth(Math.max(1, Math.round(num * (originalWidth / originalHeight))));
    }
  };

  const handleToggleLock = () => {
    const nextLocked = !lockRatio;
    setLockRatio(nextLocked);
    if (nextLocked && originalWidth && originalHeight && typeof width === 'number' && width > 0) {
      setHeight(Math.max(1, Math.round(width * (originalHeight / originalWidth))));
    }
    haptic(8);
  };

  const handlePresetClick = (preset: Preset) => {
    setWidth(preset.width);
    setHeight(preset.height);
    if (lockRatio) setLockRatio(false);
    haptic(10);
  };

  const processImage = async () => {
    if (!file || typeof width !== 'number' || typeof height !== 'number' || width <= 0 || height <= 0) {
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsProcessing(true);

    try {
      const targetSpec = resolveResizeFormat(file.type);
      const resized = await resizeImage(
        file,
        {
          width,
          height,
          maintainAspect: lockRatio,
          outputFormat: targetSpec.kind,
          quality: 92,
        },
        controller.signal
      );

      setResultBlob(resized.blob);
      setResultExt(resized.extension);
      setResultUrl(resized.blob);
      haptic([12, 40, 20]);
      toast.success(`Image resized to ${resized.width} × ${resized.height} px!`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        toast.info('Image resize cancelled');
      } else {
        console.error(err);
        toast.error(err instanceof Error ? err.message : 'Error resizing image');
      }
    } finally {
      abortControllerRef.current = null;
      setIsProcessing(false);
    }
  };

  const calculateCurrentRatio = () => {
    if (typeof width === 'number' && typeof height === 'number' && width > 0 && height > 0) {
      return formatAspectRatio(width, height);
    }
    return '1:1';
  };

  const sourceAspectRatio =
    originalWidth > 0 && originalHeight > 0
      ? formatAspectRatio(originalWidth, originalHeight)
      : '1:1';

  const downloadFileName = file
    ? `resized_${file.name.replace(/\.[^/.]+$/, '')}.${resultExt}`
    : `resized_image.${resultExt}`;

  // ─── 7-Column Left Interactive Stage ───
  const canvasContent = (
    <div className="w-full h-full flex flex-col justify-center">
      {!file ? (
        <StudioDropzone
          isDragging={isDragging}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          title="Drop an image to resize"
          subtitle="Enter custom pixel dimensions or pick a ready-made social media size."
          formats={['PNG', 'JPEG', 'WebP', 'AVIF']}
          iconColor="text-[#5268FF]"
          fileInput={
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              aria-label="Upload image to resize"
              className="hidden"
            />
          }
        />
      ) : (
        <div className="w-full flex-1 min-h-[460px] rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white/70 dark:bg-[#10131C]/80 backdrop-blur-xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-200/80 dark:border-white/10">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-500 flex items-center justify-center font-bold shrink-0">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {file.name}
                  </h3>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Source: {originalWidth} × {originalHeight} px • {formatBytes(file.size)}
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
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.1] text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-white/10 transition-all cursor-pointer"
                >
                  Change Image
                </button>
              </div>
            </div>

            <div className="mt-4 relative w-full h-[320px] sm:h-[350px] rounded-xl overflow-hidden bg-slate-100 dark:bg-[#0A0C14] border border-slate-200/80 dark:border-white/10 flex items-center justify-center bg-checkerboard">
              {(resultUrl || previewUrl) && (
                <img
                  src={resultUrl || previewUrl}
                  alt="Image Preview"
                  className="max-w-full max-h-full object-contain p-2 transition-all duration-200"
                />
              )}

              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#2D325A]/80 backdrop-blur-md text-white font-mono text-[10px] font-bold border border-white/15 flex items-center gap-1.5 shadow-md">
                <span className={`w-1.5 h-1.5 rounded-full ${resultUrl ? 'bg-emerald-400' : 'bg-[#5268FF]'}`} />
                <span>{resultUrl ? 'RESIZED OUTPUT' : 'LIVE PREVIEW'}</span>
              </div>

              <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#2D325A]/80 backdrop-blur-md text-white font-mono text-[10px] border border-white/15 shadow-md">
                {resultUrl ? `${width} × ${height} px` : `Target: ${width || '—'} × ${height || '—'} px`}
              </div>

              <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-[#2D325A]/80 backdrop-blur-md text-white font-mono text-[10px] border border-white/15 shadow-md">
                Ratio: {calculateCurrentRatio()}
              </div>

              {resultBlob && (
                <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-emerald-500/80 backdrop-blur-md text-white font-mono text-[10px] font-bold border border-emerald-400/30 shadow-md">
                  Size: {formatBytes(resultBlob.size)}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Lanczos-3 / High Quality Resampling</span>
            </span>
            <span>
              {resultUrl ? (
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">Rendered Successfully</span>
              ) : (
                'Awaiting Dimension Confirmation'
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  );

  // ─── 5-Column Right Inspector Console ───
  const inspectorContent = (
    <div className="flex flex-col gap-4">
      <div className="p-5 rounded-2xl bg-white/95 dark:bg-[#151A36] border border-[#E2E8F8] dark:border-[#252D58] space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#2D325A] dark:text-[#F0F4FF] block font-bold">
            IMAGE DIMENSIONS
          </span>
          <button
            type="button"
            onClick={handleToggleLock}
            className={`text-xs font-mono font-semibold px-2.5 py-1 rounded-lg transition-all border flex items-center gap-1.5 cursor-pointer ${
              lockRatio
                ? 'bg-[#5268FF]/15 border-[#5268FF]/40 text-[#5268FF] shadow-sm'
                : 'bg-[#EEF2FF] dark:bg-[#1B2244] border-[#E2E8F8] dark:border-[#2B3566] text-[#5A628A] hover:text-[#2D325A] dark:text-[#9BA6D1] dark:hover:text-[#F0F4FF]'
            }`}
          >
            {lockRatio ? (
              <>
                <Lock className="w-3.5 h-3.5 text-[#5268FF]" />
                <span>Locked {sourceAspectRatio}</span>
              </>
            ) : (
              <>
                <Unlock className="w-3.5 h-3.5" />
                <span>Freeform Mode</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-mono text-[#5A628A] dark:text-[#9BA6D1] block mb-1.5 font-semibold">
              WIDTH
            </label>
            <div className="relative flex items-center">
              <input
                type="number"
                min="1"
                max="16000"
                value={width}
                onChange={(e) => handleWidthChange(e.target.value)}
                placeholder="Width"
                aria-label="Target width in pixels"
                className="w-full pl-3 pr-10 py-2.5 rounded-xl text-base md:text-sm font-mono font-bold bg-[#EEF2FF]/60 dark:bg-[#1B2244] text-[#2D325A] dark:text-[#F0F4FF] border border-[#E2E8F8] dark:border-[#2B3566] focus:border-[#5268FF] focus:ring-2 focus:ring-[#5268FF]/20 outline-none transition-all shadow-inner"
              />
              <span className="absolute right-3 text-[10px] font-mono font-bold text-[#848DB3] dark:text-[#6E78A3] pointer-events-none select-none">
                PX
              </span>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-mono text-[#5A628A] dark:text-[#9BA6D1] block mb-1.5 font-semibold">
              HEIGHT
            </label>
            <div className="relative flex items-center">
              <input
                type="number"
                min="1"
                max="16000"
                value={height}
                onChange={(e) => handleHeightChange(e.target.value)}
                placeholder="Height"
                aria-label="Target height in pixels"
                className="w-full pl-3 pr-10 py-2.5 rounded-xl text-base md:text-sm font-mono font-bold bg-[#EEF2FF]/60 dark:bg-[#1B2244] text-[#2D325A] dark:text-[#F0F4FF] border border-[#E2E8F8] dark:border-[#2B3566] focus:border-[#5268FF] focus:ring-2 focus:ring-[#5268FF]/20 outline-none transition-all shadow-inner"
              />
              <span className="absolute right-3 text-[10px] font-mono font-bold text-[#848DB3] dark:text-[#6E78A3] pointer-events-none select-none">
                PX
              </span>
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-[#E2E8F8] dark:border-[#252D58] flex items-center justify-between text-xs font-mono text-[#5A628A] dark:text-[#9BA6D1]">
          <span>Active Aspect Ratio</span>
          <span className="font-bold text-[#2D325A] dark:text-[#F0F4FF]">{calculateCurrentRatio()}</span>
        </div>
      </div>

      <div className="p-4 sm:p-5 rounded-2xl bg-white/95 dark:bg-[#151A36] border border-[#E2E8F8] dark:border-[#252D58] space-y-3 shadow-sm">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#848DB3] block font-bold">
          STANDARD PRESETS
        </span>

        <div className="grid grid-cols-2 gap-2">
          {PRESETS.map((p) => {
            const isSelected = width === p.width && height === p.height;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => handlePresetClick(p)}
                className={`p-2.5 md:p-3 rounded-xl text-left transition-all border flex flex-col justify-between cursor-pointer ${
                  isSelected
                    ? 'bg-[#5268FF]/10 dark:bg-[#5268FF]/25 border-[#5268FF]/60 shadow-sm'
                    : 'bg-[#EEF2FF]/50 dark:bg-[#1B2244] border-[#E2E8F8] dark:border-[#2B3566] hover:border-[#5268FF]/40 hover:bg-[#EEF2FF] dark:hover:bg-[#232C56]'
                }`}
              >
                <div className="text-[12px] font-semibold leading-tight text-[#2D325A] dark:text-[#F0F4FF] mb-1">
                  {p.label}
                </div>
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-[#5A628A] dark:text-[#9BA6D1]">
                  <span>{p.width} × {p.height} px</span>
                  <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-white/80 dark:bg-[#232C56] text-[#5A628A] dark:text-[#9BA6D1] shrink-0 border border-[#E2E8F8] dark:border-[#2B3566]">
                    {p.ratio}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2 pt-1">
        {resultUrl ? (
          <>
            <a
              href={resultUrl}
              download={downloadFileName}
              className="w-full h-12 md:h-11 rounded-xl font-bold text-sm text-center flex items-center justify-center transition-all bg-[#5268FF] hover:bg-[#4256E8] text-white shadow-[0_6px_20px_rgba(82,104,255,0.28)]"
            >
              Download Resized Image
            </a>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                clearPreviewUrl();
                clearResultUrl();
                setResultBlob(null);
              }}
              className="w-full py-2.5 text-xs font-mono text-[#5A628A] hover:text-[#2D325A] dark:hover:text-white transition-colors text-center cursor-pointer"
            >
              ← Resize Another Image
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={isProcessing ? handleCancel : () => void processImage()}
            disabled={!isProcessing && (!file || !width || !height)}
            className={`w-full h-12 md:h-11 rounded-xl font-bold text-sm transition-all active:scale-[0.98] disabled:bg-[#E8EEFF] disabled:text-[#5268FF]/70 disabled:border disabled:border-[#C7D4FF] disabled:shadow-none dark:disabled:bg-[#1E264D] dark:disabled:text-[#7C8EE8] dark:disabled:border-[#2E3B75] disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer ${
              isProcessing
                ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-[0_6px_20px_rgba(244,63,94,0.28)]'
                : 'bg-[#5268FF] hover:bg-[#4256E8] text-white shadow-[0_6px_20px_rgba(82,104,255,0.3)]'
            }`}
          >
            {isProcessing ? (
              <>
                <X className="w-4 h-4" />
                <span>Cancel Resize</span>
              </>
            ) : (
              <span>Resize Image</span>
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <ToolShell
      title="Image Resizer"
      accentColor="bg-[#5268FF]"
      badgeText="PIXEL PRECISION"
      canvas={canvasContent}
      inspector={inspectorContent}
    />
  );
}
