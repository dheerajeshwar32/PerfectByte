import DownloadLabel from './components/DownloadLabel';
import WorkflowLink from './components/WorkflowLink';
import { parsePlan, type Plan } from './workflowState';
import { useHomeChoice } from './homeChoices';
import { useState, useRef, useEffect, type FormEvent, type ChangeEvent, type DragEvent } from 'react';
import { archiveNames } from './archiveNames';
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
import { formatBytes, getImageMeta, imageAccept, withImageType } from './utils';
import { useDocumentTitle } from './useDocumentTitle';
import { toast } from './toast';
import { haptic } from './usePWA';
import type {
  AssistantApiPayload,
  AssistantFileMeta,
  AssistantRequestBody,
  BulkCompressArgs,
  CompressPdfToTargetArgs,
  CompressToTargetArgs,
  ConvertFormatArgs,
  ResizeImageArgs,
} from './types/assistant';
import PerfectByteAiIcon from './components/PerfectByteAiIcon';
import {
  Workflow,
  Landmark,
  FileText,
  Scissors,
  Zap,
  Paperclip,
  Layers,
  X,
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
    title: 'Government portal · 50 KB',
    desc: 'Shrink image under 50 KB as portal-ready JPEG',
    prompt: 'compress for government portal under 50KB as JPG',
  },
  {
    icon: FileText,
    title: 'PDF · 100 KB limit',
    desc: 'Reduce the file size for an upload',
    prompt: 'compress this PDF under 100KB',
  },
  {
    icon: Workflow,
    title: 'Square JPEG · 100 KB',
    desc: 'Review a crop, resize and file limit together',
    prompt: 'Center crop to 600 × 600 pixels and export JPEG under 100 KB',
  },
  {
    icon: Scissors,
    title: 'Remove Blank PDF Pages',
    desc: 'Keep uncertain pages, including scans',
    prompt: 'remove blank pages from this PDF',
  },
  {
    icon: Zap,
    title: 'Convert to WebP',
    desc: 'Create a lightweight web image',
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

  const [proposed, setProposed] = useState<Plan | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const draft = useHomeChoice('/assistant');
  const [input, setInput] = useState<string>(draft ?? '');
  const [isBusy, setIsBusy] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [downloadUrl, setDownloadUrl] = useState<DownloadState | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [lastTargetKB, setLastTargetKB] = useState<number | null>(null);
  const [lastOutputFormat, setLastOutputFormat] = useState<'webp' | 'jpeg'>('webp');

  const threadRef = useRef<HTMLDivElement>(null);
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
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [messages, downloadUrl, isBusy]);

  const buildFilesMetadata = async (targetFiles: File[]): Promise<AssistantFileMeta[]> => {
    return Promise.all(
      targetFiles.map(async (f, i) => {
        const base: AssistantFileMeta = {
          name: `File ${i + 1}`,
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
        name: pdfRes.blob === file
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
      setInput(trimmed);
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
    setProposed(null);
    const primaryIsPdf = isPdfFile(file);

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    updateDownloadState(null);
    setLastTargetKB(null);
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
        signal: AbortSignal.timeout(30000),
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
      if (tool === 'image_workflow') {
        const plan = parsePlan(args);
        if (primaryIsPdf || currentFiles.length !== 1 || !plan) {
          throw new Error('Choose one image and specify valid dimensions, format and size limit.');
        }
        setProposed(plan);
        const summary = plan.mode + ' to ' + plan.width + ' × ' + plan.height + ' px, ' +
          plan.outputFormat.toUpperCase() + ' with a ' + plan.targetKB + ' KB limit.';
        setMessages(prev => [...prev, { role: 'assistant', text: 'Suggested edits · ' + summary +
          ' Review the settings before running the workflow on your device.' }]);
        return;
      }

      if (tool === 'compress_to_target') {
        const typedArgs = args as unknown as CompressToTargetArgs;
        const targetKB = clampTargetKB(typedArgs.targetKB, 200);
        const fmt: 'webp' | 'jpeg' = typedArgs.outputFormat === 'jpeg' ? 'jpeg' : 'webp';
        setLastTargetKB(targetKB);
        setLastOutputFormat(fmt);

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
                : `Over the ${targetKB} KB limit. Smallest available file is ${formatBytes(result.compressed)}.`,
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
            text: !result.isUnderTarget
              ? `Over the ${targetKB} KB limit. ${result.compressed === result.original ? 'Kept the original PDF.' : 'Smallest output is ' + formatBytes(result.compressed) + '.'}`
              : result.isAlreadyUnderTarget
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
          const outputs: { name: string; blob: Blob }[] = [];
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
            outputs.push({ name: outName, blob: out.blob });
          }

          const names = archiveNames(outputs.map(out => out.name));
          outputs.forEach((out, index) => zip.file(names[index], out.blob));
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          updateDownloadState({
            url: URL.createObjectURL(zipBlob),
            name: `perfectbyte_batch_${new Date().toISOString().slice(0, 10)}.zip`,
            originalSize: totalOriginal,
            compressedSize: zipBlob.size,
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
        setLastTargetKB(null);

        const { bytes, totalPages, removedPages, allBlank } = await removeBlankPages(file);
        const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
        addHistoryEntry({
          fileName: file.name,
          originalSize: file.size,
          compressedSize: blob.size,
          tool: 'PDF',
        });
        updateDownloadState({
          url: URL.createObjectURL(blob),
          name: removedPages.length ? `${file.name.replace(/\.[^/.]+$/, '')}_cleaned.pdf` : file.name,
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
                : allBlank ? 'All pages are empty. Kept the original PDF.'
                : 'No completely empty pages found. Kept the original PDF, including scans and faint marks.',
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

  const replaceFiles = (incoming: File[]) => {
    if (isBusy) return;
    const next = incoming.map(withImageType);
    if (next.some(f => !isPdfFile(f) && !f.type.startsWith('image/'))) {
      toast.error('Choose images or PDFs.');
      return;
    }
    setFiles(next);
    setProposed(null);
    setMessages([]);
    setLastTargetKB(null);
    updateDownloadState(null);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    if (picked.length) replaceFiles(picked);
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files.length) replaceFiles(Array.from(event.dataTransfer.files));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void executeCommand(input);
  };

  const handleNudgeTarget = async (rawTargetKB: number) => {
    if (files.length === 0 || isBusy) return;
    const newTargetKB = clampTargetKB(rawTargetKB);
    updateDownloadState(null);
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
        { role: 'assistant', text: `${result.isUnderTarget ? 'Within' : 'Over'} the ${newTargetKB} KB limit · ${formatBytes(result.compressed)}.` },
      ]);
    } catch (err: unknown) {
      setMessages((prev) => [...prev, { role: 'assistant', text: `Failed: ${(err as Error).message}` }]);
    } finally {
      setIsBusy(false);
    }
  };

  const examples = !files.length ? STARTER_INTENTS : STARTER_INTENTS.filter(({icon}) =>
    isPdfFile(files[0]) ? icon === FileText || icon === Scissors :
      icon !== FileText && icon !== Scissors && (icon !== Workflow || files.length === 1)
  );
  const over = downloadUrl?.targetKB && downloadUrl.compressedSize
    ? downloadUrl.compressedSize > downloadUrl.targetKB * 1000 : false;
  const suggestion = ({ title, prompt, desc, icon: Icon }: typeof STARTER_INTENTS[number]) => (
    <button type="button" key={title} disabled={isBusy} onClick={() => {
      setInput(prompt);
      commandInputRef.current?.focus();
    }} className="flex items-center gap-3 text-left rounded-xl px-3 py-3 w-full hover:bg-[var(--surface-sapphire-hover)]">
      <Icon size={18} className="shrink-0 text-[var(--brand-sapphire)]" />
      <span className="text-sm font-semibold">{title}
        <span className="block text-xs mt-0.5 text-[var(--ink-secondary)] font-normal">{desc}</span>
      </span>
    </button>
  );

  const canvasContent = (
    <div className={`rounded-2xl border border-[var(--hairline-indigo)] overflow-hidden bg-white dark:bg-[#131726] ${isDragging ? 'ring-2 ring-indigo-400' : ''}`}
      onDragOver={event => { event.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)} onDrop={handleDrop}>
      <input type="file" multiple disabled={isBusy} accept={'application/pdf,' + imageAccept} className="hidden"
        aria-label="Mount files" ref={fileInputRef} onChange={handleFileChange} />
      <div className="flex gap-2 items-center p-3 bg-[var(--surface-sapphire-tint)] border-b border-[var(--hairline-indigo)]">
        <button type="button" className="flex flex-1 items-center gap-2 text-left text-sm min-w-0 min-h-10 px-2"
          disabled={isBusy} onClick={() => fileInputRef.current?.click()} aria-label="Attach files">
          <Paperclip size={17} className="shrink-0 text-[var(--brand-sapphire)]"/>
          {files.length ? <span className="font-semibold truncate" title={files[0].name}>{files[0].name}</span> : 'Attach images or PDFs'}
          {files.length > 1 && <span className="shrink-0">+{files.length - 1}</span>}
        </button>
        {!!files.length && <button disabled={isBusy} aria-label="Clear attachments" className="p-3" onClick={() => replaceFiles([])}><X size={16} /></button>}
      </div>
      <div className="p-4 sm:p-6 flex flex-col gap-4">
        {!messages.length && <div className="pb-ai-intro py-3 sm:py-7 flex flex-col gap-3 items-center text-center">
          <span className="rounded-2xl p-3 border border-amber-300/40 bg-amber-100/50 dark:bg-amber-300/10"><PerfectByteAiIcon size={27} /></span>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">What should I do?</h2>
        </div>}
        {!!messages.length && (
          <div ref={threadRef} role="log" aria-label="Conversation" className="space-y-3 text-sm overflow-y-auto max-h-[clamp(6rem,23dvh,16rem)]">
            {messages.map((message, index) => message.role === 'user'
              ? <p key={index} className="ml-auto w-fit max-w-[90%] rounded-xl bg-[var(--surface-sapphire-tint)] p-3">{message.text}</p>
              : <div key={index} className="flex gap-2 items-start text-[var(--ink-secondary)]"><span className="shrink-0 pt-0.5"><PerfectByteAiIcon size={15} /></span><p>{message.text}</p></div>)}
            {isBusy && <p className="font-semibold text-[var(--brand-sapphire)]">Working…</p>}
          </div>
        )}
        {proposed && <WorkflowLink file={files[0]} plan={proposed} label="Review workflow" />}
        {downloadUrl && (
          <div className="pb-jewel-card rounded-2xl text-white p-4 space-y-3">
            <div className="flex flex-wrap justify-between gap-1 text-sm items-baseline">
              <strong className="min-w-0 truncate" title={downloadUrl.name}>{downloadUrl.name}</strong>
              <span className="font-mono text-lg font-bold text-amber-200">{formatBytes(downloadUrl.compressedSize ?? 0)}</span>
            </div>
            {lastTargetKB !== null &&
              <div className="flex flex-wrap gap-2 items-center justify-between text-sm">
                <span className={over ? 'text-amber-200' : 'text-teal-200'}>{over ? 'Over' : 'Within'} {lastTargetKB} KB</span>
                <div className="flex gap-2">{[-25,25].map(n =>
                  <button key={n} disabled={isBusy} onClick={() => void handleNudgeTarget(lastTargetKB+n)}
                    className="px-2.5 min-h-10 rounded-lg border border-amber-200/30 bg-white/[0.04] hover:bg-amber-200/15 transition-colors">{n > 0 ? '+' : ''}{n} KB</button>)}</div>
              </div>}
            <a className="pb-prism-btn pb-export"
              href={downloadUrl.url} download={downloadUrl.name} aria-label={'Download ' + downloadUrl.name}>
              <DownloadLabel bytes={downloadUrl.compressedSize}>Download file</DownloadLabel>
            </a>
          </div>
        )}
        <form onSubmit={handleSubmit}>
          <label htmlFor="command" className="block text-sm font-semibold mb-2">Your command</label>
          <div className="flex gap-2">
            <input id="command" ref={commandInputRef} value={input} disabled={isBusy} maxLength={2000}
              onChange={e => setInput(e.target.value)} placeholder="Make it 100 KB"
              className="rounded-xl h-12 min-w-0 flex-1 border border-[var(--hairline-sapphire-active)] bg-transparent px-3" />
            <button className="pb-prism-btn px-5 rounded-xl font-semibold" disabled={isBusy || !input.trim()}>Run</button>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
            Gemini receives your command and file details (type, size, dimensions or page count). File contents and original filenames stay here unless you type them.
          </p>
        </form>
      </div>
    </div>
  );
  const inspectorContent = (
    <div className="rounded-2xl border border-[var(--hairline-indigo)] p-3 sm:p-4 bg-[var(--surface-porcelain)]">
      <h2 className="px-3 pt-2 pb-3 font-bold">Try a command</h2>
      {examples.slice(0,3).map(suggestion)}
      {examples.length > 3 && <details>
        <summary className="text-sm text-[var(--brand-sapphire)] font-semibold p-3 cursor-pointer">More examples</summary>
        {examples.slice(3).map(suggestion)}
      </details>}
      {(!files.length || (files.length === 1 && !isPdfFile(files[0]))) && !proposed && <>
        {!isBusy && <WorkflowLink file={files[0]} label="Image workflow" />}
      </>}
      {!!files.length && <div className="mt-3 border-t border-[var(--hairline-indigo)] px-3 pt-4">
        <h3 className="text-sm font-semibold">Attached files · {files.length}</h3>
        <ul className="text-xs max-h-48 overflow-y-auto text-[var(--ink-secondary)]">
          {files.map((file,i) => <li key={i} className="py-2 flex justify-between gap-3">
            <span>{file.name}</span><span className="font-mono shrink-0">{formatBytes(file.size)}</span>
          </li>)}
        </ul>
      </div>}
    </div>
  );
  return <ToolShell title="AI Command" badgeText="Gemini" privacyText="Remote planning · Local file processing"
    canvas={canvasContent} inspector={inspectorContent} />;
}
