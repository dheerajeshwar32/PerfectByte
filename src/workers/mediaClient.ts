import {
  compressBulkCore,
  compressToTargetCore,
  convertFormatCore,
  resizeImageCore,
  throwIfAborted,
  type BulkCompressionOutput,
  type BulkFormat,
  type BulkProfile,
  type ConvertibleFormat,
  type ResizeImageOptions,
  type TargetCompressionOptions,
  type TargetCompressionResult,
  type TargetOutputFormat,
} from './mediaCore';
import type { WorkerOutboundMessage } from './mediaWorker';

let nextJobId = 1;

function canUseMediaWorker(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined'
  );
}

interface WorkerExecResult {
  buffer: ArrayBuffer | null;
  mimeType: string;
  extension: string;
  meta: Record<string, unknown>;
}

function executeInDedicatedWorker(
  buildPayload: (jobId: number) => Record<string, unknown>,
  signal?: AbortSignal,
  onProgress?: (message: string, pass: number) => void
): Promise<WorkerExecResult> {
  throwIfAborted(signal);
  const jobId = nextJobId++;

  return new Promise<WorkerExecResult>((resolve, reject) => {
    const worker = new Worker(new URL('./mediaWorker.ts', import.meta.url), {
      type: 'module',
    });

    let settled = false;

    const cleanup = () => {
      signal?.removeEventListener('abort', handleAbort);
      worker.terminate();
    };

    const handleAbort = () => {
      if (settled) return;
      settled = true;
      try {
        worker.postMessage({ jobId, type: 'cancel' });
      } catch {
        // ignore postMessage failure during teardown
      }
      cleanup();
      reject(new DOMException('Operation cancelled by user.', 'AbortError'));
    };

    if (signal) {
      signal.addEventListener('abort', handleAbort, { once: true });
    }

    worker.onmessage = (event: MessageEvent<WorkerOutboundMessage>) => {
      const msg = event.data;
      if (!msg || msg.jobId !== jobId) return;

      if (msg.kind === 'progress') {
        onProgress?.(msg.message, msg.pass);
        return;
      }

      if (settled) return;
      settled = true;
      cleanup();

      if (msg.kind === 'error') {
        if (msg.name === 'AbortError') {
          reject(new DOMException(msg.message, 'AbortError'));
        } else {
          reject(new Error(msg.message));
        }
        return;
      }

      resolve({
        buffer: msg.buffer,
        mimeType: msg.mimeType,
        extension: msg.extension,
        meta: msg.meta,
      });
    };

    worker.onerror = (event) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(event.message || 'Media worker execution error'));
    };

    worker.postMessage(buildPayload(jobId));
  });
}

export async function runTargetCompressionWorker(
  file: File,
  targetBytes: number,
  options: TargetCompressionOptions
): Promise<TargetCompressionResult> {
  if (!canUseMediaWorker()) {
    return compressToTargetCore(file, targetBytes, options);
  }

  const outputFormat: TargetOutputFormat = options.outputFormat ?? 'webp';
  const strictFormat = Boolean(options.strictFormat);

  const raw = await executeInDedicatedWorker(
    (jobId) => ({
      jobId,
      type: 'compress_target',
      file,
      fileName: file.name,
      targetBytes,
      outputFormat,
      strictFormat,
      preserveDimensions: options.preserveDimensions,
    }),
    options.signal,
    options.onProgress
  );

  const isAlreadyUnderTarget = Boolean(raw.meta.isAlreadyUnderTarget);
  const blob = isAlreadyUnderTarget || !raw.buffer
    ? file
    : new Blob([raw.buffer], { type: raw.mimeType });

  return {
    blob,
    outputFormat: (raw.meta.outputFormat as TargetOutputFormat) ?? outputFormat,
    mimeType: raw.mimeType,
    extension: raw.extension,
    isUnderTarget: Boolean(raw.meta.isUnderTarget),
    isAlreadyUnderTarget,
    quality: Number(raw.meta.quality ?? 80),
    scale: Number(raw.meta.scale ?? 1.0),
    width: Number(raw.meta.width ?? 0),
    height: Number(raw.meta.height ?? 0),
    smallestAchievedBytes: Number(raw.meta.smallestAchievedBytes ?? blob.size),
    iterations: Number(raw.meta.iterations ?? 0),
  };
}

export async function runBulkCompressionWorker(
  file: File,
  targetFormat: BulkFormat,
  optProfile: BulkProfile,
  signal?: AbortSignal
): Promise<BulkCompressionOutput> {
  if (!canUseMediaWorker()) {
    return compressBulkCore(file, targetFormat, optProfile, signal);
  }

  const raw = await executeInDedicatedWorker(
    (jobId) => ({
      jobId,
      type: 'compress_bulk',
      file,
      targetFormat,
      optProfile,
    }),
    signal
  );

  return {
    blob: new Blob([raw.buffer ?? new ArrayBuffer(0)], { type: raw.mimeType }),
    format: raw.meta.format as Exclude<BulkFormat, 'auto'>,
    mimeType: raw.mimeType,
    extension: raw.extension,
  };
}

export async function runConvertFormatWorker(
  file: File,
  targetFormat: ConvertibleFormat,
  quality: number,
  signal?: AbortSignal
): Promise<{ blob: Blob; width: number; height: number; mimeType: string; extension: string }> {
  if (!canUseMediaWorker()) {
    return convertFormatCore(file, targetFormat, quality, signal);
  }

  const raw = await executeInDedicatedWorker(
    (jobId) => ({
      jobId,
      type: 'convert_format',
      file,
      targetFormat,
      quality,
    }),
    signal
  );

  return {
    blob: new Blob([raw.buffer ?? new ArrayBuffer(0)], { type: raw.mimeType }),
    width: Number(raw.meta.width ?? 0),
    height: Number(raw.meta.height ?? 0),
    mimeType: raw.mimeType,
    extension: raw.extension,
  };
}

export async function runResizeImageWorker(
  file: File,
  options: ResizeImageOptions,
  signal?: AbortSignal
): Promise<{ blob: Blob; width: number; height: number; mimeType: string; extension: string }> {
  if (!canUseMediaWorker()) {
    return resizeImageCore(file, options, signal);
  }

  const raw = await executeInDedicatedWorker(
    (jobId) => ({
      jobId,
      type: 'resize_image',
      file,
      options,
    }),
    signal
  );

  return {
    blob: new Blob([raw.buffer ?? new ArrayBuffer(0)], { type: raw.mimeType }),
    width: Number(raw.meta.width ?? 0),
    height: Number(raw.meta.height ?? 0),
    mimeType: raw.mimeType,
    extension: raw.extension,
  };
}
