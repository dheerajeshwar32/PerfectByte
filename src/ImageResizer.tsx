import DownloadLabel from './components/DownloadLabel';
import WorkflowLink from './components/WorkflowLink';
import { addHistoryEntry } from './historyService';
import { useHomeChoice } from './homeChoices';
import React, { useState, useRef, useEffect } from 'react';
import { Lock, Unlock, Link2, Unlink, X } from 'lucide-react';
import ToolShell from './ToolShell';
import StudioDropzone from './components/StudioDropzone';
import { imagePlacement, validDimension, type ResizeMode } from './resizeGeometry';
import { resizeImage } from './compressionService';
import { useManagedObjectUrl } from './hooks/useObjectUrl';
import { useDocumentTitle } from './useDocumentTitle';
import { formatBytes, getImageMeta, imageAccept, withImageType } from './utils';
import { toast } from './toast';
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

  const [file, setFile] = useState<File | null>(null);
  const [originalWidth, setOriginalWidth] = useState(0);
  const [originalHeight, setOriginalHeight] = useState(0);

  const choice = useHomeChoice('/resize');
  const preset = PRESETS.find(item => item.label === choice);
  const [width, setWidth] = useState<number | ''>(preset?.width ?? '');
  const [height, setHeight] = useState<number | ''>(preset?.height ?? '');
  const [lockRatio, setLockRatio] = useState(!preset);

  const [mode, setMode] = useState<ResizeMode>('crop');
  const [position, setPosition] = useState(50);
  const stageRef = useRef<HTMLDivElement>(null);
  const ready = originalWidth > 0 && originalHeight > 0;
  const valid = validDimension(width) && validDimension(height);
  const changedRatio = valid && ready && !lockRatio && originalWidth * height !== originalHeight * width;
  const framing = changedRatio ? mode : 'crop';
  const placement = valid && ready
    ? imagePlacement(originalWidth, originalHeight, width, height, framing, position)
    : null;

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

  const sourceRef = useRef<File | null>(null);
  const invalidate = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsProcessing(false);
    setResultBlob(null);
    clearResultUrl();
  };

  const handleCancel = () => {
    invalidate();
    toast.info('Resize cancelled');
  };

  const handleFile = async (input: File) => {
    const selectedFile = withImageType(input);
    if (!selectedFile.type.startsWith('image/')) {
      toast.error('Select a valid image file');
      return;
    }

    invalidate();
    sourceRef.current = selectedFile;
    const keepDimensions = !file && !lockRatio && valid;
    setLockRatio(!keepDimensions);
    setMode('crop');
    setPosition(50);
    setOriginalWidth(0);
    setOriginalHeight(0);
    if (!keepDimensions) {
      setWidth('');
      setHeight('');
    }
    setFile(selectedFile);
    setPreviewUrl(selectedFile);

    try {
      const meta = await getImageMeta(selectedFile);
      if (sourceRef.current !== selectedFile) return;
      setOriginalWidth(meta.width);
      setOriginalHeight(meta.height);
      if (!keepDimensions) {
        setWidth(meta.width);
        setHeight(meta.height);
      }
      haptic(10);
    } catch {
      if (sourceRef.current !== selectedFile) return;
      toast.error('Failed to decode image dimensions');
      clearPreviewUrl();
      setFile(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      void handleFile(e.target.files[0]);
    }
    e.target.value = '';
  };

  const handleWidthChange = (val: string) => {
    invalidate();
    const num = Number(val);
    setWidth(val === '' ? '' : num);
    if (lockRatio && ready && validDimension(num)) {
      setHeight(Math.max(1, Math.round(num * (originalHeight / originalWidth))));
    }
  };

  const handleHeightChange = (val: string) => {
    invalidate();
    const num = Number(val);
    setHeight(val === '' ? '' : num);
    if (lockRatio && ready && validDimension(num)) {
      setWidth(Math.max(1, Math.round(num * (originalWidth / originalHeight))));
    }
  };

  const handleToggleLock = () => {
    invalidate();
    const nextLocked = !lockRatio;
    setLockRatio(nextLocked);
    setMode('crop');
    setPosition(50);
    if (nextLocked && originalWidth && originalHeight && typeof width === 'number' && width > 0) {
      setHeight(Math.max(1, Math.round(width * (originalHeight / originalWidth))));
    }
    haptic(8);
  };

  const handlePresetClick = (preset: Preset) => {
    invalidate();
    setWidth(preset.width);
    setHeight(preset.height);
    setMode('crop');
    setPosition(50);
    setLockRatio(false);
    if (file) stageRef.current?.scrollIntoView({ block: 'nearest' });
    haptic(10);
  };

  const processImage = async () => {
    if (!file || !ready || !valid) {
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
          mode: framing,
          position,
          outputFormat: targetSpec.kind,
          quality: 92,
        },
        controller.signal
      );

      if (controller.signal.aborted) return;
      setWidth(resized.width);
      setHeight(resized.height);
      setResultBlob(resized.blob);
      setResultExt(resized.extension);
      setResultUrl(resized.blob);
      addHistoryEntry({ fileName: file.name, originalSize: file.size, compressedSize: resized.blob.size, tool: 'Resizer' });
      haptic([12, 40, 20]);
      stageRef.current?.scrollIntoView({ block: 'nearest' });
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof DOMException && err.name === 'AbortError') {
        toast.info('Image resize cancelled');
      } else {
        console.error(err);
        toast.error(err instanceof Error ? err.message : 'Error resizing image');
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setIsProcessing(false);
      }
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
          kind="resize" aspect={width && height ? width / height : undefined}
          detail={width && height ? width + ' × ' + height : 'PX'} onFiles={files => void handleFile(files[0])}
          onClick={() => fileInputRef.current?.click()}
          title="Drop an image to resize"
          subtitle="Set the dimensions or choose a preset to preview the crop."
          formats={['PNG', 'JPEG', 'WebP', 'AVIF']}
          fileInput={
            <input
              ref={fileInputRef}
              type="file"
              accept={imageAccept}
              onChange={handleFileChange}
              aria-label="Upload image to resize"
              className="hidden"
            />
          }
        />
      ) : (
        <div className="w-full flex-1 lg:min-h-[420px] rounded-2xl border border-[#E4E7F2] dark:border-white/[0.08] bg-white dark:bg-[#131726] backdrop-blur-xl p-5 sm:p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="pb-source-header flex items-center justify-between gap-2 pb-4 border-b border-[#E4E7F2] dark:border-white/[0.08]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-500 flex items-center justify-center font-bold shrink-0 border border-rose-500/20">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#2D325A] dark:text-[#F8FAFC] truncate">
                    {file.name}
                  </h3>
                  <p className="text-[11px] font-mono text-[#5A628A] dark:text-slate-400">
                    <span>{originalWidth} × {originalHeight} px</span>
                    <span>{formatBytes(file.size)}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={imageAccept}
                  onChange={handleFileChange}
                  aria-label="Change image file"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 min-h-10 whitespace-nowrap rounded-lg text-xs font-semibold pb-btn-secondary cursor-pointer"
                >
                  Replace
                </button>
              </div>
            </div>


            <div ref={stageRef} className="pb-resize-stage">
              <div className="pb-stage-meta" role="status">
                <span>{resultUrl ? 'Resized output' : 'Live preview'}</span>
                {valid && <span>{width} × {height} px · {resultBlob ? formatBytes(resultBlob.size) : calculateCurrentRatio()}</span>}
              </div>
              <div className="pb-resize-mat">
                {valid && placement && previewUrl ? (
                  <div className="pb-resize-frame bg-checkerboard" style={{
                    width: 'min(100cqw, ' + (100 * width / height) + 'cqh)',
                    aspectRatio: width + ' / ' + height,
                    ...(file.type === 'image/jpeg' || file.type === 'image/jpg'
                      ? { background: 'white' } : {}),
                  }}>
                    <img src={resultUrl || previewUrl} alt="Image Preview" draggable={false}
                      style={resultUrl ? { width: '100%', height: '100%' } : {
                        left: placement.x / width * 100 + '%', top: placement.y / height * 100 + '%',
                        width: placement.width / width * 100 + '%', height: placement.height / height * 100 + '%',
                      }} />
                  </div>
                ) : <span>{ready ? 'Enter valid dimensions' : 'Reading image…'}</span>}
              </div>
              {changedRatio && (
                <>
                  <div className="pb-segmented" role="group" aria-label="Image framing">
                    {(['crop', 'fit', 'stretch'] as const).map(choice => (
                      <button type="button" key={choice} aria-pressed={mode === choice}
                        onClick={() => { if (mode !== choice) { invalidate(); setMode(choice); } }}>
                        {choice === 'crop' ? 'Crop' : choice === 'fit' ? 'Fit' : 'Stretch'}
                      </button>
                    ))}
                  </div>
                  {mode === 'crop' ? (
                    <label className="flex items-center gap-3 text-sm font-medium">
                      {originalWidth * height > originalHeight * width ? 'Left' : 'Top'}
                      <input className="min-w-0 flex-1 h-8 accent-[#5268FF]" aria-label="Crop position"
                        type="range" value={position} onChange={event => {
                          invalidate(); setPosition(Number(event.target.value));
                        }} />
                      {originalWidth * height > originalHeight * width ? 'Right' : 'Bottom'}
                    </label>
                  ) : (
                    <p className="text-sm text-[var(--ink-secondary)]">{mode === 'fit'
                      ? 'Keeps the entire image with ' + (resolveResizeFormat(file.type).kind === 'jpeg' ? 'white' : 'transparent') + ' padding.'
                      : 'Stretch changes the proportions of your image.'}</p>
                  )}
                </>
              )}
              {resultBlob && <WorkflowLink file={resultBlob} name={downloadFileName} />}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // ─── 5-Column Right Inspector Console ───
  const activeRatioDisplay = file ? sourceAspectRatio : calculateCurrentRatio();

  const inspectorContent = (
    <div className="pb-dimensions flex flex-col gap-4">
      {/* Signature Dark Pitch-Navy Dimension Readout Card */}
      <div className="relative overflow-hidden p-5 rounded-2xl pb-jewel-card text-white space-y-2.5">
        <div className="absolute -top-10 -left-10 w-32 h-32 rounded-full bg-[#00E5FF]/14 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full bg-[#A855F7]/20 blur-2xl pointer-events-none" />
        <div className="absolute inset-0 pb-dot-matrix opacity-20 pointer-events-none" />

        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#C7D4FF] font-bold">
            TARGET DIMENSIONS
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 text-[#C7D4FF] border border-white/15 text-[10px] font-mono font-semibold shrink-0">
            {lockRatio ? (
              <Lock className="w-3 h-3 text-[#00E5FF]" />
            ) : (
              <Unlock className="w-3 h-3 text-[#C7D2FE]" />
            )}
            <span>{lockRatio ? `Locked ${activeRatioDisplay}` : 'Unlocked'}</span>
          </span>
        </div>

        <div className="relative z-10 flex items-baseline gap-2.5 pt-0.5">
          <span className="text-3xl sm:text-4xl font-black font-mono tabular-nums text-white tracking-tight">
            {width === '' ? 'Auto' : validDimension(width) ? width : '—'} <span className="text-white/50 font-bold">×</span> {height === '' ? 'Auto' : validDimension(height) ? height : '—'}
          </span>
          <span className="text-lg sm:text-xl font-black font-mono chromatic-accent">PX</span>
        </div>

        <div className="relative z-10 pt-2 border-t border-white/10 flex items-center justify-between text-[11px]">
          <span className="font-sans text-[#94A3B8]">Resampling</span>
          <span className="font-sans font-medium text-[#C7D2FE]">High quality</span>
        </div>
      </div>

      {/* Width & Height Inputs with Centered Interactive Chain-Link Toggle */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#131726] border border-[#E4E7F2] dark:border-white/[0.08] space-y-3 shadow-sm">
        <div className="pb-inputs flex items-end gap-2">
          <div className="flex-1 min-w-0">
            <label className="text-[11px] font-sans font-semibold text-[#5A628A] dark:text-slate-400 block mb-1.5">
              Width
            </label>
            <div className="relative flex items-center">
              <input
                type="number"
                min="1"
                max="16000"
                aria-describedby={ready && !valid ? "dimension-error" : undefined}
                value={width}
                aria-invalid={ready && !validDimension(width)}
                onChange={(e) => handleWidthChange(e.target.value)}
                placeholder="Auto"
                aria-label="Target width in pixels"
                className="w-full h-11 pl-3 pr-9 rounded-xl text-base md:text-sm font-mono tabular-nums font-bold bg-[#F4F6FA] dark:bg-[#191E32] text-[#2D325A] dark:text-[#F8FAFC] border border-[#E4E7F2] dark:border-white/[0.08] focus:border-[#5668FF] focus:ring-2 focus:ring-[#5668FF]/20 outline-none transition-all shadow-inner [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <span className="absolute right-2.5 text-[10px] font-mono font-bold text-[#616B8D] dark:text-slate-400 pointer-events-none select-none">
                PX
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleLock}
            aria-label={lockRatio ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
            aria-pressed={lockRatio}
            title={lockRatio ? 'Aspect ratio locked — click to unlock' : 'Aspect ratio unlocked — click to lock'}
            className={`h-11 w-10 shrink-0 rounded-xl flex items-center justify-center cursor-pointer transition-all ${
              lockRatio ? 'pb-chip-active text-[#3F51D8] dark:text-[#00E5FF]' : 'pb-chip-idle text-[#5A628A] dark:text-slate-400'
            }`}
          >
            {lockRatio ? <Link2 className="w-4 h-4" /> : <Unlink className="w-4 h-4" />}
          </button>

          <div className="flex-1 min-w-0">
            <label className="text-[11px] font-sans font-semibold text-[#5A628A] dark:text-slate-400 block mb-1.5">
              Height
            </label>
            <div className="relative flex items-center">
              <input
                type="number"
                min="1"
                max="16000"
                aria-describedby={ready && !valid ? "dimension-error" : undefined}
                value={height}
                aria-invalid={ready && !validDimension(height)}
                onChange={(e) => handleHeightChange(e.target.value)}
                placeholder="Auto"
                aria-label="Target height in pixels"
                className="w-full h-11 pl-3 pr-9 rounded-xl text-base md:text-sm font-mono tabular-nums font-bold bg-[#F4F6FA] dark:bg-[#191E32] text-[#2D325A] dark:text-[#F8FAFC] border border-[#E4E7F2] dark:border-white/[0.08] focus:border-[#5668FF] focus:ring-2 focus:ring-[#5668FF]/20 outline-none transition-all shadow-inner [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <span className="absolute right-2.5 text-[10px] font-mono font-bold text-[#616B8D] dark:text-slate-400 pointer-events-none select-none">
                PX
              </span>
            </div>
          </div>
        </div>
        {ready && !valid && (
          <p id="dimension-error" role="alert" className="text-sm text-rose-700 dark:text-rose-300">
            Enter whole numbers from 1 to 16,000 px for both dimensions.
          </p>
        )}
      </div>

      <div className="pb-presets p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#131726] border border-[#E4E7F2] dark:border-white/[0.08] space-y-3 shadow-sm">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#616B8D] dark:text-slate-400 block font-bold">
          STANDARD PRESETS
        </span>

        <div className="grid grid-cols-2 gap-2">
          {PRESETS.map((p) => {
            const isSelected = width === p.width && height === p.height;
            return (
              <button
                key={p.label}
                aria-pressed={isSelected}
                type="button"
                onClick={() => handlePresetClick(p)}
                className={`p-2.5 md:p-3 rounded-xl text-left flex flex-col justify-between cursor-pointer ${
                  isSelected ? 'pb-tile-active' : 'pb-tile-idle'
                }`}
              >
                <div className="text-[12px] font-sans font-semibold leading-tight text-[#2D325A] dark:text-[#F8FAFC] mb-1">
                  {p.label}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono tabular-nums text-[#5A628A] dark:text-slate-400">
                  <span>{p.width} × {p.height} px</span>
                  <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-white dark:bg-[#212842] text-[#5A628A] dark:text-slate-300 shrink-0 border border-[#E4E7F2] dark:border-white/[0.08]">
                    {p.ratio}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className={file ? "pb-task lg:space-y-2" : "space-y-2 pt-1"}>
        {resultUrl ? (
          <>
            <a
              href={resultUrl}
              download={downloadFileName}
              className="pb-prism-btn pb-export"
            >
              <DownloadLabel bytes={resultBlob?.size}>Download Image</DownloadLabel>
            </a>
            <button
              type="button"
              onClick={() => {
                sourceRef.current = null;
                setFile(null);
                setOriginalHeight(0);
                setOriginalWidth(0);
                setWidth('');
                setHeight('');
                setLockRatio(true);
                clearPreviewUrl();
                clearResultUrl();
                setResultBlob(null);
              }}
              className="w-full h-11 md:h-10 text-xs font-sans font-semibold rounded-xl pb-btn-secondary text-center cursor-pointer flex items-center justify-center"
            >
              Start over
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={isProcessing ? handleCancel : () => void processImage()}
            disabled={!isProcessing && (!file || !ready || !valid)}
            className={`w-full h-12 md:h-11 rounded-xl font-bold text-sm disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer ${
              isProcessing
                ? 'bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 text-white border border-rose-400/50 shadow-[0_8px_22px_-4px_rgba(244,63,94,0.45),inset_0_1px_0_rgba(255,255,255,0.28)] transition-all'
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
      badgeText="Pixel precision"
      canvas={canvasContent}
      inspector={inspectorContent}
    />
  );
}
