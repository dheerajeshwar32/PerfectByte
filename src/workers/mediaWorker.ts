import {
  compressBulkCore,
  compressToTargetCore,
  convertFormatCore,
  resizeImageCore,
  type BulkFormat,
  type BulkProfile,
  type ConvertibleFormat,
  type ResizeImageOptions,
  type TargetOutputFormat,
} from './mediaCore';

export type WorkerJobRequest =
  | {
      jobId: number;
      type: 'compress_target';
      file: Blob;
      fileName: string;
      targetBytes: number;
      outputFormat: TargetOutputFormat;
      strictFormat: boolean;
      preserveDimensions?: boolean;
    }
  | {
      jobId: number;
      type: 'compress_bulk';
      file: Blob;
      targetFormat: BulkFormat;
      optProfile: BulkProfile;
    }
  | {
      jobId: number;
      type: 'convert_format';
      file: Blob;
      targetFormat: ConvertibleFormat;
      quality: number;
    }
  | {
      jobId: number;
      type: 'resize_image';
      file: Blob;
      options: ResizeImageOptions;
    };

export type WorkerControlMessage =
  | WorkerJobRequest
  | { jobId: number; type: 'cancel' };

export type WorkerOutboundMessage =
  | { jobId: number; kind: 'progress'; message: string; pass: number }
  | {
      jobId: number;
      kind: 'result';
      buffer: ArrayBuffer | null;
      mimeType: string;
      extension: string;
      meta: Record<string, unknown>;
    }
  | { jobId: number; kind: 'error'; message: string; name: string };

const controllers = new Map<number, AbortController>();

function workerCanvasFactory(width: number, height: number) {
  return new OffscreenCanvas(width, height);
}

self.addEventListener('message', async (event: MessageEvent<WorkerControlMessage>) => {
  const payload = event.data;

  if (payload.type === 'cancel') {
    controllers.get(payload.jobId)?.abort();
    return;
  }

  const controller = new AbortController();
  controllers.set(payload.jobId, controller);

  try {
    if (payload.type === 'compress_target') {
      const res = await compressToTargetCore(
        payload.file,
        payload.targetBytes,
        {
          outputFormat: payload.outputFormat,
          strictFormat: payload.strictFormat,
          preserveDimensions: payload.preserveDimensions,
          fileName: payload.fileName,
          signal: controller.signal,
          onProgress: (message, pass) => {
            const prog: WorkerOutboundMessage = {
              jobId: payload.jobId,
              kind: 'progress',
              message,
              pass,
            };
            self.postMessage(prog);
          },
        },
        workerCanvasFactory
      );

      const buffer = res.isAlreadyUnderTarget ? null : await res.blob.arrayBuffer();
      const msg: WorkerOutboundMessage = {
        jobId: payload.jobId,
        kind: 'result',
        buffer,
        mimeType: res.mimeType,
        extension: res.extension,
        meta: {
          outputFormat: res.outputFormat,
          isUnderTarget: res.isUnderTarget,
          isAlreadyUnderTarget: res.isAlreadyUnderTarget,
          quality: res.quality,
          scale: res.scale,
          width: res.width,
          height: res.height,
          smallestAchievedBytes: res.smallestAchievedBytes,
          iterations: res.iterations,
        },
      };
      if (buffer) {
        self.postMessage(msg, { transfer: [buffer] });
      } else {
        self.postMessage(msg);
      }
    } else if (payload.type === 'compress_bulk') {
      const res = await compressBulkCore(
        payload.file,
        payload.targetFormat,
        payload.optProfile,
        controller.signal,
        workerCanvasFactory
      );
      const buffer = await res.blob.arrayBuffer();
      const msg: WorkerOutboundMessage = {
        jobId: payload.jobId,
        kind: 'result',
        buffer,
        mimeType: res.mimeType,
        extension: res.extension,
        meta: { format: res.format },
      };
      self.postMessage(msg, { transfer: [buffer] });
    } else if (payload.type === 'convert_format') {
      const res = await convertFormatCore(
        payload.file,
        payload.targetFormat,
        payload.quality,
        controller.signal,
        workerCanvasFactory
      );
      const buffer = await res.blob.arrayBuffer();
      const msg: WorkerOutboundMessage = {
        jobId: payload.jobId,
        kind: 'result',
        buffer,
        mimeType: res.mimeType,
        extension: res.extension,
        meta: { width: res.width, height: res.height },
      };
      self.postMessage(msg, { transfer: [buffer] });
    } else if (payload.type === 'resize_image') {
      const res = await resizeImageCore(
        payload.file,
        payload.options,
        controller.signal,
        workerCanvasFactory
      );
      const buffer = await res.blob.arrayBuffer();
      const msg: WorkerOutboundMessage = {
        jobId: payload.jobId,
        kind: 'result',
        buffer,
        mimeType: res.mimeType,
        extension: res.extension,
        meta: { width: res.width, height: res.height },
      };
      self.postMessage(msg, { transfer: [buffer] });
    }
  } catch (err: unknown) {
    const errorObj = err as { message?: string; name?: string };
    const errMsg: WorkerOutboundMessage = {
      jobId: payload.jobId,
      kind: 'error',
      message: errorObj?.message || 'Worker processing failed',
      name: errorObj?.name || 'Error',
    };
    self.postMessage(errMsg);
  } finally {
    controllers.delete(payload.jobId);
  }
});
