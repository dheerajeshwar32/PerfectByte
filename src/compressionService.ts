import {
  bitmapToImageData,
  encodeImageData,
  hasAlphaChannel,
  type BulkCompressionOutput,
  type BulkFormat,
  type BulkProfile,
  type ConvertibleFormat,
  type ResizeImageOptions,
  type TargetCompressionOptions,
  type TargetCompressionResult,
  type TargetOutputFormat,
} from './workers/mediaCore';
import {
  runBulkCompressionWorker,
  runConvertFormatWorker,
  runResizeImageWorker,
  runTargetCompressionWorker,
} from './workers/mediaClient';

export type {
  TargetOutputFormat,
  ConvertibleFormat,
  BulkFormat,
  BulkProfile,
  BulkCompressionOutput,
  ResizeImageOptions,
  TargetCompressionOptions,
  TargetCompressionResult,
};

export { hasAlphaChannel, encodeImageData };

export async function getImageData(file: File): Promise<ImageData> {
  const bitmap = await createImageBitmap(file);
  try {
    return bitmapToImageData(bitmap);
  } finally {
    bitmap.close();
  }
}

export async function convertImageFormat(
  file: File,
  targetFormat: ConvertibleFormat,
  quality = 80,
  signal?: AbortSignal
): Promise<{ blob: Blob; width: number; height: number; mimeType: string; extension: string }> {
  return runConvertFormatWorker(file, targetFormat, quality, signal);
}

export async function compressImageBulk(
  file: File,
  targetFormat: BulkFormat = 'auto',
  optProfile: BulkProfile = 'max_savings',
  signal?: AbortSignal
): Promise<BulkCompressionOutput> {
  return runBulkCompressionWorker(file, targetFormat, optProfile, signal);
}

export async function compressToWebp(file: File): Promise<Blob> {
  const { blob } = await compressImageBulk(file, 'webp', 'max_savings');
  return blob;
}

export async function resizeImage(
  file: File,
  options: ResizeImageOptions,
  signal?: AbortSignal
): Promise<{ blob: Blob; width: number; height: number; mimeType: string; extension: string }> {
  return runResizeImageWorker(file, options, signal);
}

export async function compressImageToTarget(
  file: File,
  targetBytes: number,
  optionsOrProgress?: TargetCompressionOptions | ((message: string) => void)
): Promise<TargetCompressionResult> {
  const options: TargetCompressionOptions =
    typeof optionsOrProgress === 'function'
      ? { onProgress: (msg) => optionsOrProgress(msg) }
      : (optionsOrProgress ?? {});

  return runTargetCompressionWorker(file, targetBytes, options);
}

export async function compressToTarget(
  imageData: ImageData,
  targetBytes: number,
  outputFormat: TargetOutputFormat = 'webp'
): Promise<ArrayBuffer> {
  let minQ = 15;
  let maxQ = 90;
  let bestBuffer: ArrayBuffer | null = null;

  for (let i = 0; i < 7; i++) {
    if (minQ > maxQ) break;
    const midQ = Math.floor((minQ + maxQ) / 2);
    const { buffer } = await encodeImageData(imageData, outputFormat, midQ);
    const size = buffer.byteLength;

    if (size <= targetBytes) {
      if (!bestBuffer || size > bestBuffer.byteLength) {
        bestBuffer = buffer;
      }
      minQ = midQ + 1;
    } else {
      maxQ = midQ - 1;
    }
  }

  if (!bestBuffer) {
    const { buffer } = await encodeImageData(imageData, outputFormat, 15);
    bestBuffer = buffer;
  }

  return bestBuffer;
}
