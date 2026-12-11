import { useState, useRef, useEffect, type FormEvent, type ChangeEvent, type DragEvent } from 'react';
import JSZip from 'jszip';
import ToolShell from './ToolShell';
import {
  compressImageBulk,
  compressImageToTarget,
  convertImageFormat,
  resizeImage,
} from './compressionService';
import { compressPDFToTarget, getPdfPageCount, removeBlankPages } from './pdfUtils';
import { addHistoryEntry } from './historyService';
import { formatBytes, getImageMeta } from './utils';
import { useDocumentTitle } from './useDocumentTitle';
import { toast } from './toast';
import { motion, AnimatePresence } from 'framer-motion';
import { haptic } from './usePWA';
import type {
  AssistantApiPayload,
  AssistantFileMeta,
  AssistantRequestBody,
  BulkCompressArgs,
  CompressPdfToTargetArgs,
  CompressToTargetArgs,
  ConvertFormatArgs,
  RemoveBlankPagesArgs,
  ResizeImageArgs,
} from './types/assistant';
import PerfectByteAiIcon from './components/PerfectByteAiIcon';
import {
  Landmark,
  FileText,
  Scissors,
  Zap,
  Terminal,
  Upload,
  Paperclip,
  Layers,
  X,
  ArrowRight,
  Maximize2,
} from 'lucide-react';

interface Message {
  role: 'user' | 'assistant';
  text: string;
}

interface DownloadState {
  url: string;
  name: string;
  originalSize?: number;
  compressedSize?: number;
  targetKB?: number;
}

const STARTER_INTENTS = [
  {
    icon: Landmark,
    title: 'Compress for Govt Portal (50KB)',
    desc: 'Shrink image under 50 KB as portal-ready JPEG',
    prompt: 'compress for government portal under 50KB as JPG',
  },
  {
    icon: FileText,
    title: 'Shrink PDF under 100KB',
    desc: 'Converge any PDF cleanly under 100 KB',
    prompt: 'compress this PDF under 100KB',
  },
  {
    icon: Scissors,
    title: 'Remove Blank PDF Pages',
    desc: 'Automatically scan and delete empty pages',
    prompt: 'remove blank pages from this PDF',
  },
  {
    icon: Zap,
    title: 'Convert to WebP Format',
    desc: 'Transcode image directly to lightweight WebP',
    prompt: 'convert to webp',
  },
  {
    icon: Maximize2,
    title: 'Resize to 1080×1080',
    desc: 'Scale image cleanly to square social dimensions',
    prompt: 'resize to 1080x1080',
  },
  {
    icon: Layers,
    title: 'Bulk Compress Images',
    desc: 'Optimize multiple images into a ZIP archive',
    prompt: 'bulk compress all images',
  },
];

const CHEAT_SHEET_COMMANDS = [
  { label: 'compress to 85KB', desc: 'Shrinks image or PDF to exact target KB' },
  { label: 'strip blank pages', desc: 'Deletes empty pages from PDF' },
  { label: 'resize to 1080x1080', desc: 'Changes pixel width and height' },
  { label: 'convert to jpeg', desc: 'Transcodes image directly to JPEG' },
  { label: 'bulk compress all images', desc: 'Optimizes multiple images as ZIP' },
];

function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

function clampTargetKB(raw: unknown, fallback = 200): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.max(10, Math.min(10000, Math.round(num)));
}

export default function Assistant() {
  useDocumentTitle('AI Command Center');

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [downloadUrl, setDownloadUrl] = useState<DownloadState | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [queuedIntent, setQueuedIntent] = useState<string | null>(null);
  const [lastTargetKB, setLastTargetKB] = useState<number | null>(null);
  const [lastOutputFormat, setLastOutputFormat] = useState<'webp' | 'jpeg'>('webp');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const commandInputRef = useRef<HTMLInputElement>(null);
  const downloadUrlRef = useRef<string | null>(null);

  const updateDownloadState = (next: DownloadState | null) => {
    if (downloadUrlRef.current && downloadUrlRef.current !== next?.url) {
      URL.revokeObjectURL(downloadUrlRef.current);
    }
    downloadUrlRef.current = next?.url ?? null;
    setDownloadUrl(next);
  };

  useEffect(() => {
    return () => {
      if (downloadUrlRef.current) {
        URL.revokeObjectURL(downloadUrlRef.current);
        downloadUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, downloadUrl, isBusy]);

  const buildFilesMetadata = async (targetFiles: File[]): Promise<AssistantFileMeta[]> => {
    return Promise.all(
      targetFiles.map(async (f) => {
        const base: AssistantFileMeta = {
          name: f.name,
          size: f.size,
          type: f.type || (isPdfFile(f) ? 'application/pdf' : 'application/octet-stream'),
        };
        try {
          if (isPdfFile(f)) {
            base.pageCount = await getPdfPageCount(f);
          } else if (f.type.startsWith('image/')) {
            const meta = await getImageMeta(f);
            base.width = meta.width;
            base.height = meta.height;
          }
        } catch {
          // Non-fatal metadata enrichment failure
        }
        return base;
      })
    );
  };

  const runCompressToTarget = async (
    targetKB: number,
    targetFiles = files,
    outputFormat: 'webp' | 'jpeg' = 'webp'
  ) => {
    const file = targetFiles[0];
    if (!file) throw new Error('No file mounted');

    if (isPdfFile(file)) {
      const pdfRes = await compressPDFToTarget(file, targetKB);
      addHistoryEntry({
        fileName: file.name,
        originalSize: file.size,
        compressedSize: pdfRes.blob.size,
        tool: 'PDF',
      });
      return {
        url: URL.createObjectURL(pdfRes.blob),
        name: pdfRes.isAlreadyUnderTarget
          ? file.name
          : file.name.replace(/\.[^/.]+$/, '') + '_compressed.pdf',
        original: file.size,
        compressed: pdfRes.blob.size,
        targetKB,
        isUnderTarget: pdfRes.isUnderTarget,
        isAlreadyUnderTarget: pdfRes.isAlreadyUnderTarget,
        passes: pdfRes.passes,
      };
    }

    const outcome = await compressImageToTarget(file, targetKB * 1000, {
      outputFormat,
      strictFormat: true,
    });
    addHistoryEntry({
      fileName: file.name,
      originalSize: file.size,
      compressedSize: outcome.blob.size,
      tool: 'Target Size',
    });
    return {
      url: URL.createObjectURL(outcome.blob),
      name: outcome.isAlreadyUnderTarget
        ? file.name
        : `${file.name.replace(/\.[^/.]+$/, '')}_compressed.${outcome.extension}`,
      original: file.size,
      compressed: outcome.blob.size,
      targetKB,
      isUnderTarget: outcome.isUnderTarget,
      isAlreadyUnderTarget: outcome.isAlreadyUnderTarget,
      passes: outcome.iterations,
    };
  };

  const executeCommand = async (commandText: string, currentFiles = files) => {
    const trimmed = commandText.trim();
    if (!trimmed || isBusy) return;

    if (currentFiles.length === 0) {
      setQueuedIntent(trimmed);
      fileInputRef.current?.click();
      toast.info('Attach a file to run this command', {
        action: {
          label: 'Attach',
          onClick: () => fileInputRef.current?.click(),
        },
      });
      return;
    }

    const file = currentFiles[0];
    const primaryIsPdf = isPdfFile(file);

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setIsBusy(true);

    try {
      const metadata = await buildFilesMetadata(currentFiles);
      const requestBody: AssistantRequestBody = {
        message: trimmed,
        files: metadata,
      };

      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      const rawText = await res.text();
      let payload: AssistantApiPayload | null = null;
      try {
        payload = rawText ? (JSON.parse(rawText) as AssistantApiPayload) : null;
      } catch {
        payload = null;
      }

      if (!res.ok) {
        const errorMessage =
          payload && 'error' in payload && typeof payload.error === 'string'
            ? payload.error
            : `Request failed with status ${res.status}.`;
        setMessages((prev) => [...prev, { role: 'assistant', text: errorMessage }]);
        if (res.status === 429) {
          toast.warning(errorMessage);
        } else {
          toast.error(errorMessage);
        }
        return;
      }

      if (!payload || 'error' in payload) {
        const msg =
          payload && 'error' in payload
            ? payload.error
            : 'Received an unexpected response from the AI service.';
        setMessages((prev) => [...prev, { role: 'assistant', text: msg }]);
        return;
      }

      if (payload.type === 'text') {
        setMessages((prev) => [...prev, { role: 'assistant', text: payload.text }]);
        return;
      }

      // Discriminated function_call execution across all 6 shared tools
      const { tool, args } = payload;

      if (tool === 'compress_to_target') {
        const typedArgs = args as unknown as CompressToTargetArgs;
        const targetKB = clampTargetKB(typedArgs.targetKB, 200);
        const fmt: 'webp' | 'jpeg' = typedArgs.outputFormat === 'jpeg' ? 'jpeg' : 'webp';
        setLastTargetKB(targetKB);
        setLastOutputFormat(fmt);

        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: `Compressing ${file.name} under ${targetKB} KB (${primaryIsPdf ? 'PDF' : fmt.toUpperCase()}) locally...`,
          },
        ]);

        const result = await runCompressToTarget(targetKB, currentFiles, fmt);
        updateDownloadState({
          url: result.url,
          name: result.name,
          originalSize: result.original,
          compressedSize: result.compressed,
          targetKB,
        });

        haptic([12, 40, 20]);
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: result.isAlreadyUnderTarget
              ? `${file.name} is already ${formatBytes(result.compressed)} (under ${targetKB} KB) — kept untouched.`
              : result.isUnderTarget
                ? `Target reached in ${result.passes} pass${result.passes === 1 ? '' : 'es'}: ${formatBytes(result.compressed)} (Cap: ${targetKB} KB).`
                : `Minimum safety floor reached at ${formatBytes(result.compressed)} (Target was ${targetKB} KB).`,
          },
        ]);
      } else if (tool === 'compress_pdf_to_target') {
        if (!primaryIsPdf) {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', text: 'Target PDF compression requires a PDF file to be attached.' },
          ]);
          return;
        }
        const typedArgs = args as unknown as CompressPdfToTargetArgs;
        const targetKB = clampTargetKB(typedArgs.targetKB, 200);
        setLastTargetKB(targetKB);

        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: `Running multi-pass PDF convergence on ${file.name} under ${targetKB} KB...` },
        ]);

        const result = await runCompressToTarget(targetKB, currentFiles);
        updateDownloadState({
          url: result.url,
          name: result.name,
          originalSize: result.original,
          compressedSize: result.compressed,
          targetKB,
        });

        haptic([12, 40, 20]);
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: result.isAlreadyUnderTarget
              ? `${file.name} is already ${formatBytes(result.compressed)} — kept untouched without rasterizing.`
              : `PDF compressed across ${result.passes} pass${result.passes === 1 ? '' : 'es'} to ${formatBytes(result.compressed)}.`,
          },
        ]);
      } else if (tool === 'bulk_compress') {
        const imageFiles = currentFiles.filter((f) => f.type.startsWith('image/'));
        if (imageFiles.length === 0) {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', text: 'Bulk compression requires one or more image files.' },
          ]);
          return;
        }
        const typedArgs = args as unknown as BulkCompressArgs;
        const fmt = typedArgs.targetFormat ?? 'auto';
        const profile = typedArgs.optProfile ?? 'max_savings';
        setLastTargetKB(null);

        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: `Compressing ${imageFiles.length} image${imageFiles.length === 1 ? '' : 's'} (${fmt.toUpperCase()} / ${profile}) locally...`,
          },
        ]);

        const totalOriginal = imageFiles.reduce((acc, f) => acc + f.size, 0);

        if (imageFiles.length === 1) {
          const out = await compressImageBulk(imageFiles[0], fmt, profile);
          addHistoryEntry({
            fileName: imageFiles[0].name,
            originalSize: imageFiles[0].size,
            compressedSize: out.blob.size,
            tool: 'Bulk',
          });
          updateDownloadState({
            url: URL.createObjectURL(out.blob),
            name: `${imageFiles[0].name.replace(/\.[^/.]+$/, '')}_compressed.${out.extension}`,
            originalSize: imageFiles[0].size,
            compressedSize: out.blob.size,
          });
          haptic([12, 40, 20]);
          setMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              text: `Compressed to ${out.format.toUpperCase()} (${formatBytes(out.blob.size)}).`,
            },
          ]);
        } else {
          const zip = new JSZip();
          let totalCompressed = 0;

          for (const imgFile of imageFiles) {
            const out = await compressImageBulk(imgFile, fmt, profile);
            totalCompressed += out.blob.size;
            addHistoryEntry({
              fileName: imgFile.name,
              originalSize: imgFile.size,
              compressedSize: out.blob.size,
              tool: 'Bulk',
            });
            const outName = `${imgFile.name.replace(/\.[^/.]+$/, '')}.${out.extension}`;
            zip.file(outName, out.blob);
          }

          const zipBlob = await zip.generateAsync({ type: 'blob' });
          updateDownloadState({
            url: URL.createObjectURL(zipBlob),
            name: `perfectbyte_batch_${new Date().toISOString().slice(0, 10)}.zip`,
            originalSize: totalOriginal,
            compressedSize: totalCompressed,
          });
          haptic([12, 40, 20]);
          setMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              text: `Batch complete: compressed ${imageFiles.length} images (${formatBytes(totalOriginal)} -> ${formatBytes(totalCompressed)}). ZIP ready below.`,
            },
          ]);
        }
      } else if (tool === 'convert_format') {
        if (primaryIsPdf) {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', text: 'Format conversion applies to image files (PNG, JPEG, WebP, AVIF).' },
          ]);
          return;
        }
        const typedArgs = args as unknown as ConvertFormatArgs;
        const targetFormat: 'webp' | 'jpeg' | 'png' =
          typedArgs.targetFormat === 'jpeg' || typedArgs.targetFormat === 'png'
            ? typedArgs.targetFormat
            : 'webp';
        setLastTargetKB(null);

        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: `Transcoding ${file.name} directly to ${targetFormat.toUpperCase()} via WebAssembly...` },
        ]);

        const converted = await convertImageFormat(file, targetFormat, 85);
        addHistoryEntry({
          fileName: file.name,
          originalSize: file.size,
          compressedSize: converted.blob.size,
          tool: 'Convert',
        });
        updateDownloadState({
          url: URL.createObjectURL(converted.blob),
          name: `${file.name.replace(/\.[^/.]+$/, '')}.${converted.extension}`,
          originalSize: file.size,
          compressedSize: converted.blob.size,
        });
        haptic([12, 40, 20]);
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: `Converted cleanly to ${targetFormat.toUpperCase()} (${converted.width}×${converted.height}, ${formatBytes(converted.blob.size)}).`,
          },
        ]);
      } else if (tool === 'resize_image') {
        if (primaryIsPdf) {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', text: 'Image resizing applies to image files rather than PDF documents.' },
          ]);
          return;
        }
        const typedArgs = args as unknown as ResizeImageArgs;
        const width =
          typeof typedArgs.width === 'number' && Number.isFinite(typedArgs.width)
            ? typedArgs.width
            : undefined;
        const height =
          typeof typedArgs.height === 'number' && Number.isFinite(typedArgs.height)
            ? typedArgs.height
            : undefined;

        if (!width && !height) {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', text: 'Please specify target pixel dimensions (e.g. "resize to 1080x1080" or "width 800").' },
          ]);
          return;
        }

        setLastTargetKB(null);
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: `Resizing ${file.name} locally to ${width ?? 'auto'} × ${height ?? 'auto'} px...`,
          },
        ]);

        const resized = await resizeImage(file, {
          width,
          height,
          maintainAspect: typedArgs.maintainAspect ?? true,
        });
        addHistoryEntry({
          fileName: file.name,
          originalSize: file.size,
          compressedSize: resized.blob.size,
          tool: 'Resizer',
        });
        updateDownloadState({
          url: URL.createObjectURL(resized.blob),
          name: `resized_${file.name.replace(/\.[^/.]+$/, '')}.${resized.extension}`,
          originalSize: file.size,
          compressedSize: resized.blob.size,
        });
        haptic([12, 40, 20]);
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: `Resized image to ${resized.width}×${resized.height} px (${formatBytes(resized.blob.size)}).`,
          },
        ]);
      } else if (tool === 'remove_blank_pages') {
        if (!primaryIsPdf) {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', text: 'Blank page removal is only available for PDF documents.' },
          ]);
          return;
        }
        const typedArgs = args as unknown as RemoveBlankPagesArgs;
        setLastTargetKB(null);
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: `Scanning ${file.name} for blank pages via local PDF engine...` },
        ]);
        const { bytes, totalPages, removedPages } = await removeBlankPages(file, typedArgs.threshold);
        const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
        addHistoryEntry({
          fileName: file.name,
          originalSize: file.size,
          compressedSize: blob.size,
          tool: 'PDF',
        });
        updateDownloadState({
          url: URL.createObjectURL(blob),
          name: `${file.name.replace(/\.[^/.]+$/, '')}_cleaned.pdf`,
          originalSize: file.size,
          compressedSize: blob.size,
        });
        haptic([12, 40, 20]);
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text:
              removedPages.length > 0
                ? `Removed ${removedPages.length} blank page${removedPages.length === 1 ? '' : 's'} (pages ${removedPages.join(', ')} of ${totalPages}).`
                : `Scanned all ${totalPages} page${totalPages === 1 ? '' : 's'} — no blank pages found.`,
          },
        ]);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Something went wrong executing that command.';
      setMessages((prev) => [...prev, { role: 'assistant', text: msg }]);
    } finally {
      setIsBusy(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selected = Array.from(e.target.files);
      setFiles(selected);
      if (queuedIntent) {
        const intent = queuedIntent;
        setQueuedIntent(null);
        void executeCommand(intent, selected);
      }
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const dropped = Array.from(e.dataTransfer.files);
      setFiles(dropped);
      if (queuedIntent) {
        const intent = queuedIntent;
        setQueuedIntent(null);
        void executeCommand(intent, dropped);
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void executeCommand(input);
  };

  const handleNudgeTarget = async (rawTargetKB: number) => {
    if (files.length === 0 || isBusy) return;
    const newTargetKB = clampTargetKB(rawTargetKB);
    setLastTargetKB(newTargetKB);
    setIsBusy(true);
    setMessages((prev) => [...prev, { role: 'user', text: `Adjust target to ${newTargetKB} KB` }]);
    try {
      const result = await runCompressToTarget(newTargetKB, files, lastOutputFormat);
      updateDownloadState({
        url: result.url,
        name: result.name,
        originalSize: result.original,
        compressedSize: result.compressed,
        targetKB: newTargetKB,
      });
      haptic([12, 40, 20]);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Adjusted target to ${newTargetKB} KB (${formatBytes(result.compressed)}).` },
      ]);
    } catch (err: unknown) {
      setMessages((prev) => [...prev, { role: 'assistant', text: `Failed: ${(err as Error).message}` }]);
    } finally {
      setIsBusy(false);
    }
  };

  const hasSizes = Boolean(downloadUrl?.originalSize && downloadUrl?.compressedSize);
  const reductionPercent = hasSizes
    ? Math.max(0, Math.round((1 - downloadUrl!.compressedSize! / downloadUrl!.originalSize!) * 100))
    : 0;

  // ─── Left Command Console (7 Columns) ───
  const canvasContent = (
    <div
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`flex flex-col min-h-[520px] md:h-[636px] w-full rounded-2xl border transition-all overflow-hidden relative shadow-sm ${
        isDragging
          ? 'border-[var(--brand-sapphire)] bg-[var(--surface-sapphire-tint)] ring-2 ring-[rgba(75,94,255,0.14)]'
          : 'border-[#E4E7F2] dark:border-white/[0.08] bg-white/95 dark:bg-[#131726]/95 backdrop-blur-md'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.png,.jpg,.jpeg,.webp,.avif"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Mount files"
      />

      {/* ─── Integrated Context Bar at Top of Console ─── */}
      <div className="px-4 py-3 border-b border-[#E4E7F2] dark:border-white/[0.08] bg-[#F8FAFC] dark:bg-[#0D101B]/95 flex items-center justify-between gap-3 text-xs">
        {files.length > 0 ? (
          <div className="flex items-center gap-2 truncate">
            <span className="w-2 h-2 rounded-full bg-[#00E5FF] shrink-0" />
            <span className="font-mono font-bold text-[#2D325A] dark:text-[#F8FAFC] truncate">
              {files.length === 1 ? files[0].name : `${files.length} files mounted (${files[0].name}...)`}
            </span>
            <span className="font-mono tabular-nums text-[11px] text-[#5A628A] dark:text-slate-400">
              ({formatBytes(files.reduce((acc, f) => acc + f.size, 0))})
            </span>
            <button
              type="button"
              onClick={() => { setFiles([]); updateDownloadState(null); }}
              className="text-[#5A628A] hover:text-rose-500 ml-1 font-bold text-xs cursor-pointer"
              title="Clear attached files"
              aria-label="Clear attached files"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 font-sans text-[#5A628A] dark:text-slate-400 truncate">
            <span className="w-2 h-2 rounded-full bg-[#CBD5E1] dark:bg-slate-600 shrink-0" />
            <span>Drop files here or use the clip icon below</span>
          </div>
        )}

        <div
          className="hidden sm:inline-flex items-center gap-[7px] rounded-full font-sans shrink-0"
          style={{
            background: 'var(--surface-porcelain)',
            border: '1px solid var(--hairline-indigo)',
            padding: '4px 11px',
          }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full bg-[#10B981] dark:bg-[#30D158] shrink-0"
            style={{ boxShadow: '0 0 0 3px rgba(16, 185, 129, 0.14)' }}
          />
          <span
            className="text-[12px] font-medium tracking-[-0.01em]"
            style={{ color: 'var(--ink-secondary)' }}
          >
            On-Device Planner
          </span>
        </div>
      </div>

      {/* ─── Main Console Stage ─── */}
      <div className="flex-1 overflow-y-auto p-4 sm:px-5 sm:py-4 space-y-4 font-sans">
        {messages.length === 0 ? (
          <div className="flex flex-col py-1 px-2 sm:px-3 gap-3">
            <div className="text-center">
              <div className="pb-ai-emblem flex items-center justify-center mx-auto mb-3">
                <PerfectByteAiIcon size={24} />
              </div>
              <h4
                className="text-lg md:text-xl font-bold tracking-[-0.025em] text-center mb-1"
                style={{ color: 'var(--ink-primary)' }}
              >
                Tell PerfectByte what you need
              </h4>
              <p
                className="text-xs md:text-sm text-center max-w-sm mx-auto"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Pick a quick action below or type what you want in plain English.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-xl mx-auto w-full">
              {STARTER_INTENTS.map((intent) => {
                const IconComp = intent.icon;
                return (
                  <button
                    key={intent.title}
                    type="button"
                    onClick={() => void executeCommand(intent.prompt)}
                    className="p-3 rounded-xl pb-ai-card text-left flex flex-col justify-between group cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div
                        className="w-[30px] h-[30px] rounded-lg flex items-center justify-center shrink-0"
                        style={{
                          background: 'var(--surface-sapphire-tint)',
                          border: '1px solid rgba(75, 94, 255, 0.14)',
                        }}
                      >
                        <IconComp
                          className="w-3.5 h-3.5"
                          style={{ color: 'var(--brand-sapphire)' }}
                        />
                      </div>
                      <span
                        className="text-[11px] font-medium opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1"
                        style={{ color: 'var(--brand-sapphire)' }}
                      >
                        <span>Run</span>
                        <ArrowRight className="w-3 h-3" style={{ color: 'var(--brand-sapphire)' }} />
                      </span>
                    </div>
                    <div
                      className="font-sans font-semibold text-xs mb-0.5"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {intent.title}
                    </div>
                    <div
                      className="text-[11px] font-sans leading-snug"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {intent.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((msg, i) =>
              msg.role === 'user' ? (
                <motion.div key={i} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
                  <div className="max-w-[80%] pb-chip-active rounded-2xl rounded-tr-sm px-4 py-2.5 text-xs sm:text-sm font-medium leading-relaxed">
                    {msg.text}
                  </div>
                </motion.div>
              ) : (
                <motion.div key={i} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3 items-start max-w-[85%]">
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                    style={{
                      background: 'var(--surface-sapphire-tint)',
                      border: '1px solid rgba(75, 94, 255, 0.16)',
                    }}
                  >
                    <PerfectByteAiIcon size={15} />
                  </div>
                  <div className="text-xs sm:text-sm font-medium leading-relaxed text-[#2D325A] dark:text-slate-200 pt-0.5">
                    {msg.text}
                  </div>
                </motion.div>
              )
            )}

            {isBusy && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3 items-center">
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    background: 'var(--surface-sapphire-tint)',
                    border: '1px solid rgba(75, 94, 255, 0.16)',
                  }}
                >
                  <PerfectByteAiIcon size={15} className="animate-spin" />
                </div>
                <div
                  className="px-3.5 py-2 rounded-2xl rounded-tl-sm text-xs font-medium inline-flex items-center gap-2"
                  style={{
                    background: 'var(--surface-porcelain)',
                    border: '1px solid var(--hairline-indigo)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full animate-pulse"
                    style={{ background: 'var(--brand-sapphire)' }}
                  />
                  <span>Planning action...</span>
                </div>
              </motion.div>
            )}

            {downloadUrl && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="ml-10 my-2">
                <div className="p-4 rounded-xl border border-[#E4E7F2] dark:border-white/[0.08] bg-[#F8FAFC] dark:bg-[#191E32] space-y-3 max-w-sm shadow-sm">
                  {hasSizes && (
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="text-[10px] font-mono text-[#848DB3] dark:text-slate-400 font-bold">REDUCTION</span>
                        <span className="text-3xl font-black font-mono tabular-nums chromatic-accent block">
                          -{reductionPercent}%
                        </span>
                      </div>
                      <div className="text-right font-mono text-xs">
                        <span className="text-[#848DB3] dark:text-slate-400 line-through block">{formatBytes(downloadUrl.originalSize!)}</span>
                        <span className="font-bold text-[#5668FF] dark:text-[#00E5FF]">{formatBytes(downloadUrl.compressedSize!)}</span>
                      </div>
                    </div>
                  )}

                  {lastTargetKB !== null && (
                    <div className="flex items-center justify-between text-xs font-mono pt-2 border-t border-[#E4E7F2] dark:border-white/10">
                      <span className="text-[#848DB3] dark:text-slate-400">Stepper:</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleNudgeTarget(Math.max(10, lastTargetKB - 25))}
                          disabled={isBusy}
                          className="px-2.5 py-1 rounded-md pb-chip-idle text-xs font-bold cursor-pointer"
                        >
                          -25K
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleNudgeTarget(Math.min(10000, lastTargetKB + 25))}
                          disabled={isBusy}
                          className="px-2.5 py-1 rounded-md pb-chip-idle text-xs font-bold cursor-pointer"
                        >
                          +25K
                        </button>
                      </div>
                    </div>
                  )}

                  <a
                    href={downloadUrl.url}
                    download={downloadUrl.name}
                    className="w-full py-2.5 pb-prism-btn font-mono font-bold text-xs rounded-lg text-center block transition-all"
                  >
                    Download {downloadUrl.name}
                  </a>
                </div>
              </motion.div>
            )}

            <div ref={messagesEndRef} />
          </AnimatePresence>
        )}
      </div>

      {/* ─── Floating Command Input Dock ─── */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-[#E4E7F2] dark:border-white/[0.08] bg-[#F8FAFC] dark:bg-[#0D101B]/95 w-full shrink-0">
        <div className="flex items-center gap-2 w-full">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
            aria-label="Attach files"
            title="Attach files (synced with tray)"
            className="relative h-11 w-11 shrink-0 rounded-xl pb-btn-secondary flex items-center justify-center cursor-pointer disabled:opacity-50"
          >
            <Paperclip className="w-4 h-4" />
            {files.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#5668FF] text-white text-[9px] font-mono tabular-nums font-bold flex items-center justify-center shadow-sm">
                {files.length}
              </span>
            )}
          </button>
          <input
            ref={commandInputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isBusy}
            placeholder='Type a command (e.g. "compress to 100KB")...'
            className="flex-1 min-w-0 h-11 px-3.5 text-base md:text-sm font-sans rounded-xl border border-[#E4E7F2] dark:border-white/[0.1] bg-white dark:bg-[#191E32] text-[#1E2448] dark:text-[#F1F5FF] placeholder:text-[#848DA8] dark:placeholder:text-[#6C7696] focus:border-[var(--hairline-sapphire-active)] focus:shadow-[0_0_0_3px_rgba(75,94,255,0.10)] outline-none transition-all shadow-inner"
          />
          <button
            type="submit"
            disabled={isBusy || !input.trim()}
            className="h-11 px-4 shrink-0 rounded-xl pb-run-btn font-sans font-semibold text-sm disabled:cursor-not-allowed cursor-pointer flex items-center justify-center"
          >
            Run ↵
          </button>
        </div>
      </form>
    </div>
  );

  // ─── Right Precision Inspector ───
  const inspectorContent = (
    <div className="flex flex-col justify-start content-start gap-4">
      <div className="p-5 rounded-2xl border border-[#E4E7F2] dark:border-white/[0.08] bg-white/95 dark:bg-[#131726] backdrop-blur-md shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#848DB3] dark:text-slate-400 font-bold block">
            ATTACHED FILES
          </span>
          {files.length > 0 && (
            <span className="flex items-center gap-1 text-[10px] font-mono font-semibold text-[#00B4D8] dark:text-[#00E5FF]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF] animate-pulse" />
              READY
            </span>
          )}
        </div>

        {files.length > 0 ? (
          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#191E32] border border-[#E4E7F2] dark:border-white/[0.08] space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="font-sans text-[#848DB3] dark:text-slate-400">File{files.length > 1 ? 's' : ''}</span>
                <span className="font-mono font-bold text-[#2D325A] dark:text-[#F8FAFC] truncate max-w-[150px]">
                  {files.length === 1 ? files[0].name : `${files.length} items`}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-sans text-[#848DB3] dark:text-slate-400">Total Size</span>
                <span className="font-mono tabular-nums font-semibold text-[#5A628A] dark:text-slate-300">
                  {formatBytes(files.reduce((acc, f) => acc + f.size, 0))}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-sans text-[#848DB3] dark:text-slate-400">Primary Format</span>
                <span className="font-mono font-semibold text-[#5A628A] dark:text-slate-300">
                  {files[0].type || 'Binary Document'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => { setFiles([]); updateDownloadState(null); }}
              className="w-full py-2 text-xs font-sans font-semibold pb-btn-danger rounded-xl text-center cursor-pointer"
            >
              Remove File{files.length > 1 ? 's' : ''}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`w-full py-6 px-4 rounded-xl pb-attach-dropzone flex flex-col items-center justify-center gap-2 cursor-pointer ${
              isDragging ? 'is-dragging' : ''
            }`}
          >
            <div
              className="w-9 h-9 rounded-[10px] flex items-center justify-center"
              style={{
                background: 'var(--surface-sapphire-tint)',
                border: '1px solid rgba(75, 94, 255, 0.16)',
              }}
            >
              <Upload className="w-4 h-4" style={{ color: 'var(--brand-sapphire)' }} />
            </div>
            <span
              className="font-sans text-[13.5px] font-semibold"
              style={{ color: 'var(--ink-primary)' }}
            >
              Drop or click to attach files
            </span>
            <span
              className="text-[11.5px] font-mono"
              style={{ color: 'var(--ink-tertiary)' }}
            >
              PDF, PNG, JPEG, WebP, AVIF
            </span>
          </button>
        )}
      </div>

      <div className="p-5 rounded-2xl border border-[#E4E7F2] dark:border-white/[0.08] bg-white/95 dark:bg-[#131726] shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <span
            className="text-[10px] font-mono uppercase tracking-wider font-bold block"
            style={{ color: 'var(--ink-primary)' }}
          >
            EXAMPLE COMMANDS
          </span>
          <Terminal className="w-3.5 h-3.5" style={{ color: 'var(--ink-secondary)' }} />
        </div>

        <div className="space-y-1.5">
          {CHEAT_SHEET_COMMANDS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setInput(item.label);
                commandInputRef.current?.focus();
                haptic(8);
              }}
              className="w-full text-left p-2.5 rounded-xl pb-ai-card text-xs flex items-center justify-between gap-2 group cursor-pointer"
            >
              <div>
                <span
                  className="font-mono font-bold block"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  &quot;{item.label}&quot;
                </span>
                <span
                  className="text-[11px] font-sans block"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {item.desc}
                </span>
              </div>
              <span
                className="text-[11px] font-sans font-medium opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                style={{ color: 'var(--brand-sapphire)' }}
              >
                + Fill
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <ToolShell
      title="AI Command Center"
      accentColor="bg-[#5268FF]"
      badgeText="Natural-language planner"
      privacyText="Files stay on-device · AI plans actions only"
      canvas={canvasContent}
      inspector={inspectorContent}
    />
  );
}
