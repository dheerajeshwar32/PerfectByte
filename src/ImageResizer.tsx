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
        <div className="w-full flex-1 min-h-[460px] rounded-2xl border border-[#E2E8F8] dark:border-white/[0.08] bg-white/95 dark:bg-[#111524] backdrop-blur-xl p-5 sm:p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F8] dark:border-white/[0.08]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#FF2E93]/10 text-[#FF2E93] flex items-center justify-center font-bold shrink-0 border border-[#FF2E93]/20">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#2D325A] dark:text-[#F8FAFC] truncate">
                    {file.name}
                  </h3>
                  <p className="text-[11px] font-mono text-[#5A628A] dark:text-slate-400">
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
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#EEF2FF] hover:bg-[#E0E7FF] dark:bg-[#171C30] dark:hover:bg-[#1F2640] text-[#2D325A] dark:text-[#F8FAFC] border border-[#E2E8F8] dark:border-white/[0.08] transition-all cursor-pointer"
                >
                  Change Image
                </button>
              </div>
            </div>

            <div className="mt-4 relative w-full h-[320px] sm:h-[350px] rounded-xl overflow-hidden bg-[#F6F8FC] dark:bg-[#0B0E1A] border border-[#E2E8F8] dark:border-white/[0.08] flex items-center justify-center bg-checkerboard">
              {(resultUrl || previewUrl) && (
                <img
                  src={resultUrl || previewUrl}
                  alt="Image Preview"
                  className="max-w-full max-h-full object-contain p-2 transition-all duration-200"
                />
              )}

              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#2D325A]/85 dark:bg-[#0B0E1A]/90 backdrop-blur-md text-white font-mono text-[10px] font-bold border border-white/15 flex items-center gap-1.5 shadow-md">
                <span className={`w-1.5 h-1.5 rounded-full ${resultUrl ? 'bg-[#00E5FF]' : 'bg-[#5668FF]'}`} />
                <span>{resultUrl ? 'RESIZED OUTPUT' : 'LIVE PREVIEW'}</span>
              </div>

              <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#2D325A]/85 dark:bg-[#0B0E1A]/90 backdrop-blur-md text-white font-mono text-[10px] border border-white/15 shadow-md">
                {resultUrl ? `${width} × ${height} px` : `Target: ${width || '—'} × ${height || '—'} px`}
              </div>

              <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-[#2D325A]/85 dark:bg-[#0B0E1A]/90 backdrop-blur-md text-white font-mono text-[10px] border border-white/15 shadow-md">
                Ratio: {calculateCurrentRatio()}
              </div>

              {resultBlob && (
                <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg pb-prism-btn font-mono text-[10px] font-bold border border-white/20 shadow-md">
                  Size: {formatBytes(resultBlob.size)}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-[#E2E8F8] dark:border-white/[0.08] flex items-center justify-between text-xs font-mono text-[#5A628A] dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF]" />
              <span>Lanczos-3 / High Quality Resampling</span>
            </span>
            <span>
              {resultUrl ? (
                <span className="pb-prism-text font-bold">Rendered Successfully</span>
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
      <div className="p-5 rounded-2xl bg-white/95 dark:bg-[#111524] border border-[#E2E8F8] dark:border-white/[0.08] space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#2D325A] dark:text-[#F8FAFC] block font-bold">
            IMAGE DIMENSIONS
          </span>
          <button
            type="button"
            onClick={handleToggleLock}
            className={`text-xs font-mono font-semibold px-2.5 py-1 rounded-lg transition-all border flex items-center gap-1.5 cursor-pointer ${
              lockRatio
                ? 'bg-gradient-to-r from-[#EEF2FF] to-[#FCE7F3]/60 dark:bg-none dark:bg-[#171C30] border-[#5668FF]/50 text-[#5668FF] dark:text-[#00E5FF] shadow-sm'
                : 'bg-[#EEF2FF] dark:bg-[#171C30] border-[#E2E8F8] dark:border-white/[0.08] text-[#5A628A] hover:text-[#2D325A] dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {lockRatio ? (
              <>
                <Lock className="w-3.5 h-3.5 text-[#5668FF] dark:text-[#00E5FF]" />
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
            <label className="text-[11px] font-mono text-[#5A628A] dark:text-slate-400 block mb-1.5 font-semibold">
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
                className="w-full pl-3 pr-10 py-2.5 rounded-xl text-base md:text-sm font-mono font-bold bg-[#EEF2FF]/60 dark:bg-[#171C30] text-[#2D325A] dark:text-[#F8FAFC] border border-[#E2E8F8] dark:border-white/[0.08] focus:border-[#5668FF] focus:ring-2 focus:ring-[#5668FF]/20 outline-none transition-all shadow-inner"
              />
              <span className="absolute right-3 text-[10px] font-mono font-bold text-[#848DB3] dark:text-slate-400 pointer-events-none select-none">
                PX
              </span>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-mono text-[#5A628A] dark:text-slate-400 block mb-1.5 font-semibold">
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
                className="w-full pl-3 pr-10 py-2.5 rounded-xl text-base md:text-sm font-mono font-bold bg-[#EEF2FF]/60 dark:bg-[#171C30] text-[#2D325A] dark:text-[#F8FAFC] border border-[#E2E8F8] dark:border-white/[0.08] focus:border-[#5668FF] focus:ring-2 focus:ring-[#5668FF]/20 outline-none transition-all shadow-inner"
              />
              <span className="absolute right-3 text-[10px] font-mono font-bold text-[#848DB3] dark:text-slate-400 pointer-events-none select-none">
                PX
              </span>
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-[#E2E8F8] dark:border-white/[0.08] flex items-center justify-between text-xs font-mono text-[#5A628A] dark:text-slate-400">
          <span>Active Aspect Ratio</span>
          <span className="font-bold text-[#2D325A] dark:text-[#F8FAFC]">{calculateCurrentRatio()}</span>
        </div>
      </div>

      <div className="p-4 sm:p-5 rounded-2xl bg-white/95 dark:bg-[#111524] border border-[#E2E8F8] dark:border-white/[0.08] space-y-3 shadow-sm">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#848DB3] dark:text-slate-400 block font-bold">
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
                    ? 'bg-gradient-to-r from-[#EEF2FF] to-[#FCE7F3]/50 dark:bg-none dark:bg-[#171C30] border-[#5668FF] shadow-[0_4px_14px_-4px_rgba(86,104,255,0.28)]'
                    : 'bg-[#EEF2FF]/50 dark:bg-[#171C30] border-[#E2E8F8] dark:border-white/[0.08] hover:border-[#5668FF]/40 hover:bg-[#EEF2FF] dark:hover:bg-[#1F2640]'
                }`}
              >
                <div className="text-[12px] font-semibold leading-tight text-[#2D325A] dark:text-[#F8FAFC] mb-1">
                  {p.label}
                </div>
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-[#5A628A] dark:text-slate-400">
                  <span>{p.width} × {p.height} px</span>
                  <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-white/80 dark:bg-[#1F2640] text-[#5A628A] dark:text-slate-300 shrink-0 border border-[#E2E8F8] dark:border-white/[0.08]">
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
              className="w-full h-12 md:h-11 rounded-xl font-bold text-sm text-center flex items-center justify-center transition-all pb-prism-btn"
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
              className="w-full py-2.5 text-xs font-mono text-[#5A628A] hover:text-[#2D325A] dark:text-slate-300 dark:hover:text-white transition-colors rounded-xl bg-[#EEF2FF] hover:bg-[#E0E7FF] dark:bg-[#171C30] dark:hover:bg-[#1F2640] border border-[#E2E8F8] dark:border-white/[0.08] text-center cursor-pointer"
            >
              ← Resize Another Image
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={isProcessing ? handleCancel : () => void processImage()}
            disabled={!isProcessing && (!file || !width || !height)}
            className={`w-full h-12 md:h-11 rounded-xl font-bold text-sm transition-all active:scale-[0.98] disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer ${
              isProcessing
                ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-[0_6px_20px_rgba(244,63,94,0.32)]'
                : 'pb-prism-btn'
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
