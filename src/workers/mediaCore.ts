import { encode as encodeWebp } from '@jsquash/webp';
import { encode as encodeJpeg } from '@jsquash/jpeg';
import { imagePlacement, type ResizeMode } from '../resizeGeometry';

export type TargetOutputFormat = 'webp' | 'jpeg';
export type ConvertibleFormat = 'webp' | 'jpeg' | 'png' | 'avif';
export type BulkFormat = 'auto' | 'webp' | 'jpeg' | 'png';
export type BulkProfile = 'max_savings' | 'visually_lossless';

export const FORMAT_META: Record<ConvertibleFormat, { mimeType: string; extension: string }> = {
  webp: { mimeType: 'image/webp', extension: 'webp' },
  jpeg: { mimeType: 'image/jpeg', extension: 'jpg' },
  png: { mimeType: 'image/png', extension: 'png' },
  avif: { mimeType: 'image/avif', extension: 'avif' },
};

export interface CanvasLike {
  width: number;
  height: number;
  getContext(contextId: '2d'): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
}

export type CanvasFactory = (width: number, height: number) => CanvasLike;

export const defaultCanvasFactory: CanvasFactory = (width, height) => {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(width, height);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Operation cancelled by user.', 'AbortError');
  }
}

export function hasAlphaChannel(imageData: ImageData): boolean {
  const { data } = imageData;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 255) return true;
  }
  return false;
}

export function bitmapToImageData(
  bitmap: ImageBitmap,
  width = bitmap.width,
  height = bitmap.height,
  flattenBackground?: string,
  createCanvas: CanvasFactory = defaultCanvasFactory,
  framing?: { mode: ResizeMode; position?: number },
): ImageData {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const canvas = createCanvas(safeW, safeH);
  canvas.width = safeW;
  canvas.height = safeH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.width = 0;
    canvas.height = 0;
    throw new Error('Canvas 2D context unavailable');
  }

  try {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (flattenBackground) {
      ctx.fillStyle = flattenBackground;
      ctx.fillRect(0, 0, safeW, safeH);
    }
    const rect = imagePlacement(bitmap.width, bitmap.height, safeW, safeH,
      framing?.mode ?? 'stretch', framing?.position);
    ctx.drawImage(bitmap, rect.x, rect.y, rect.width, rect.height);
    return ctx.getImageData(0, 0, safeW, safeH);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function encodeImageData(
  imageData: ImageData,
  format: ConvertibleFormat,
  quality = 80
): Promise<{ buffer: ArrayBuffer; mimeType: string; extension: string }> {
  const clampedQ = Math.max(1, Math.min(100, Math.round(quality)));
  const meta = FORMAT_META[format];

  let buffer: ArrayBuffer;
  if (format === 'webp') {
    buffer = await encodeWebp(imageData, { quality: clampedQ });
  } else if (format === 'jpeg') {
    buffer = await encodeJpeg(imageData, { quality: clampedQ });
  } else if (format === 'png') {
    const { encode: encodePng } = await import('@jsquash/png');
    buffer = await encodePng(imageData);
  } else {
    const { encode: encodeAvif } = await import('@jsquash/avif');
    buffer = await encodeAvif(imageData, { quality: clampedQ });
  }

  return {
    buffer,
    mimeType: meta.mimeType,
    extension: meta.extension,
  };
}

export interface TargetCompressionOptions {
  outputFormat?: TargetOutputFormat;
  strictFormat?: boolean;
  preserveDimensions?: boolean;
  fileName?: string;
  onProgress?: (message: string, pass: number) => void;
  signal?: AbortSignal;
}

export interface TargetCompressionResult {
  blob: Blob;
  outputFormat: TargetOutputFormat;
  mimeType: string;
  extension: string;
  isUnderTarget: boolean;
  isAlreadyUnderTarget: boolean;
  quality: number;
  scale: number;
  width: number;
  height: number;
  smallestAchievedBytes: number;
  iterations: number;
}

export async function compressToTargetCore(
  file: Blob & { name?: string },
  targetBytes: number,
  options: TargetCompressionOptions = {},
  createCanvas: CanvasFactory = defaultCanvasFactory
): Promise<TargetCompressionResult> {
  const outputFormat: TargetOutputFormat = options.outputFormat ?? 'webp';
  const meta = FORMAT_META[outputFormat];
  const { onProgress, signal, strictFormat = false, fileName } = options;

  throwIfAborted(signal);

  const alreadySameFormat =
    file.type === meta.mimeType ||
    (outputFormat === 'jpeg' && file.type === 'image/jpg');

  if (file.size <= targetBytes && (!strictFormat || alreadySameFormat)) {
    const resolvedName = fileName ?? file.name;
    const ext = resolvedName?.split('.').pop()?.toLowerCase() || meta.extension;
    return {
      blob: file,
      outputFormat,
      mimeType: file.type || meta.mimeType,
      extension: ext,
      isUnderTarget: true,
      isAlreadyUnderTarget: true,
      quality: 100,
      scale: 1.0,
      width: 0,
      height: 0,
      smallestAchievedBytes: file.size,
      iterations: 0,
    };
  }

  const bitmap = await createImageBitmap(file);
  const origWidth = bitmap.width;
  const origHeight = bitmap.height;
  const safetyTargetBytes = Math.floor(targetBytes * 0.988);

  let bestValidBuffer: ArrayBuffer | null = null;
  let bestQuality = 0;
  let bestScale = 1.0;
  let bestWidth = origWidth;
  let bestHeight = origHeight;

  let smallestBuffer: ArrayBuffer | null = null;
  let smallestAchievedBytes = Infinity;
  let totalPasses = 0;

  const encodeCandidate = async (data: ImageData, quality: number) => {
    totalPasses += 1;
    const { buffer } = await encodeImageData(data, outputFormat, quality);
    return buffer;
  };

  try {
    throwIfAborted(signal);
    const flattenBg = outputFormat === 'jpeg' ? '#FFFFFF' : undefined;

    onProgress?.('Stage 1/2: Optimizing quality at full resolution...', totalPasses);
    const fullResImageData = bitmapToImageData(bitmap, origWidth, origHeight, flattenBg, createCanvas);

    let minQ = 15;
    let maxQ = 95;

    for (let i = 0; i < 7; i++) {
      if (minQ > maxQ) break;
      throwIfAborted(signal);
      const midQ = Math.floor((minQ + maxQ) / 2);
      onProgress?.(
        `Stage 1/2: ${outputFormat.toUpperCase()} pass ${totalPasses + 1} (q=${midQ})...`,
        totalPasses + 1
      );

      const buffer = await encodeCandidate(fullResImageData, midQ);
      const size = buffer.byteLength;

      if (size < smallestAchievedBytes) {
        smallestAchievedBytes = size;
        smallestBuffer = buffer;
      }

      if (size <= safetyTargetBytes || (size <= targetBytes && !bestValidBuffer)) {
        if (!bestValidBuffer || size > bestValidBuffer.byteLength) {
          bestValidBuffer = buffer;
          bestQuality = midQ;
          bestScale = 1.0;
          bestWidth = origWidth;
          bestHeight = origHeight;
        }
        minQ = midQ + 1;
      } else {
        maxQ = midQ - 1;
      }
    }

    if (bestValidBuffer) {
      return {
        blob: new Blob([bestValidBuffer], { type: meta.mimeType }),
        outputFormat,
        mimeType: meta.mimeType,
        extension: meta.extension,
        isUnderTarget: true,
        isAlreadyUnderTarget: false,
        quality: bestQuality,
        scale: bestScale,
        width: bestWidth,
        height: bestHeight,
        smallestAchievedBytes: bestValidBuffer.byteLength,
        iterations: totalPasses,
      };
    }

    const scaleSteps = options.preserveDimensions ? [] : [0.85, 0.70, 0.55, 0.40, 0.25, 0.15];

    for (let sIdx = 0; sIdx < scaleSteps.length; sIdx++) {
      throwIfAborted(signal);
      const scale = scaleSteps[sIdx];
      const curWidth = Math.max(1, Math.round(origWidth * scale));
      const curHeight = Math.max(1, Math.round(origHeight * scale));

      const scaledImageData = bitmapToImageData(bitmap, curWidth, curHeight, flattenBg, createCanvas);

      let sMinQ = 15;
      let sMaxQ = 90;

      for (let pass = 0; pass < 5; pass++) {
        if (sMinQ > sMaxQ) break;
        throwIfAborted(signal);
        const midQ = Math.floor((sMinQ + sMaxQ) / 2);
        onProgress?.(
          `Stage 2/2: Downscaling to ${Math.round(scale * 100)}% (${curWidth}×${curHeight}, q=${midQ})...`,
          totalPasses + 1
        );

        const buffer = await encodeCandidate(scaledImageData, midQ);
        const size = buffer.byteLength;

        if (size < smallestAchievedBytes) {
          smallestAchievedBytes = size;
          smallestBuffer = buffer;
          bestScale = scale;
          bestWidth = curWidth;
          bestHeight = curHeight;
        }

        if (size <= safetyTargetBytes || (size <= targetBytes && !bestValidBuffer)) {
          if (!bestValidBuffer || size > bestValidBuffer.byteLength) {
            bestValidBuffer = buffer;
            bestQuality = midQ;
            bestScale = scale;
            bestWidth = curWidth;
            bestHeight = curHeight;
          }
          sMinQ = midQ + 1;
        } else {
          sMaxQ = midQ - 1;
        }
      }

      if (bestValidBuffer) {
        break;
      }
    }

    if (bestValidBuffer) {
      return {
        blob: new Blob([bestValidBuffer], { type: meta.mimeType }),
        outputFormat,
        mimeType: meta.mimeType,
        extension: meta.extension,
        isUnderTarget: true,
        isAlreadyUnderTarget: false,
        quality: bestQuality,
        scale: bestScale,
        width: bestWidth,
        height: bestHeight,
        smallestAchievedBytes: bestValidBuffer.byteLength,
        iterations: totalPasses,
      };
    }

    const fallbackBuffer = smallestBuffer || (await encodeCandidate(fullResImageData, 15));
    return {
      blob: new Blob([fallbackBuffer], { type: meta.mimeType }),
      outputFormat,
      mimeType: meta.mimeType,
      extension: meta.extension,
      isUnderTarget: false,
      isAlreadyUnderTarget: false,
      quality: 15,
      scale: bestScale,
      width: bestWidth,
      height: bestHeight,
      smallestAchievedBytes: fallbackBuffer.byteLength,
      iterations: totalPasses,
    };
  } finally {
    bitmap.close();
  }
}

export interface BulkCompressionOutput {
  blob: Blob;
  format: Exclude<BulkFormat, 'auto'>;
  mimeType: string;
  extension: string;
}

export async function compressBulkCore(
  file: Blob,
  targetFormat: BulkFormat = 'auto',
  optProfile: BulkProfile = 'max_savings',
  signal?: AbortSignal,
  createCanvas: CanvasFactory = defaultCanvasFactory
): Promise<BulkCompressionOutput> {
  throwIfAborted(signal);
  const bitmap = await createImageBitmap(file);
  try {
    throwIfAborted(signal);
    const rawData = bitmapToImageData(bitmap, bitmap.width, bitmap.height, undefined, createCanvas);
    const alpha = hasAlphaChannel(rawData);

    const resolvedFormat: Exclude<BulkFormat, 'auto'> =
      targetFormat === 'auto'
        ? optProfile === 'visually_lossless'
          ? alpha
            ? 'webp'
            : file.type === 'image/jpeg'
              ? 'jpeg'
              : 'webp'
          : 'webp'
        : targetFormat;

    const quality = optProfile === 'max_savings' ? 68 : 90;
    const encodeData =
      resolvedFormat === 'jpeg' && alpha
        ? bitmapToImageData(bitmap, bitmap.width, bitmap.height, '#FFFFFF', createCanvas)
        : rawData;

    const { buffer, mimeType, extension } = await encodeImageData(encodeData, resolvedFormat, quality);
    throwIfAborted(signal);

    return {
      blob: new Blob([buffer], { type: mimeType }),
      format: resolvedFormat,
      mimeType,
      extension,
    };
  } finally {
    bitmap.close();
  }
}

export async function convertFormatCore(
  file: Blob,
  targetFormat: ConvertibleFormat,
  quality = 80,
  signal?: AbortSignal,
  createCanvas: CanvasFactory = defaultCanvasFactory
): Promise<{ blob: Blob; width: number; height: number; mimeType: string; extension: string }> {
  throwIfAborted(signal);
  const bitmap = await createImageBitmap(file);
  try {
    throwIfAborted(signal);
    const flatten = targetFormat === 'jpeg' ? '#FFFFFF' : undefined;
    const imageData = bitmapToImageData(bitmap, bitmap.width, bitmap.height, flatten, createCanvas);
    const { buffer, mimeType, extension } = await encodeImageData(imageData, targetFormat, quality);
    throwIfAborted(signal);
    return {
      blob: new Blob([buffer], { type: mimeType }),
      width: imageData.width,
      height: imageData.height,
      mimeType,
      extension,
    };
  } finally {
    bitmap.close();
  }
}

export interface ResizeImageOptions {
  width?: number;
  height?: number;
  maintainAspect?: boolean;
  mode?: ResizeMode;
  position?: number;
  outputFormat?: ConvertibleFormat;
  quality?: number;
}

export async function resizeImageCore(
  file: Blob,
  options: ResizeImageOptions,
  signal?: AbortSignal,
  createCanvas: CanvasFactory = defaultCanvasFactory
): Promise<{ blob: Blob; width: number; height: number; mimeType: string; extension: string }> {
  throwIfAborted(signal);
  const bitmap = await createImageBitmap(file);
  try {
    throwIfAborted(signal);
    const origW = bitmap.width;
    const origH = bitmap.height;
    const maintainAspect = options.maintainAspect ?? true;

    let targetW = options.width && options.width > 0 ? Math.round(options.width) : undefined;
    let targetH = options.height && options.height > 0 ? Math.round(options.height) : undefined;

    if (targetW && !targetH) {
      targetH = maintainAspect ? Math.max(1, Math.round(targetW * (origH / origW))) : origH;
    } else if (!targetW && targetH) {
      targetW = maintainAspect ? Math.max(1, Math.round(targetH * (origW / origH))) : origW;
    } else if (!targetW && !targetH) {
      targetW = origW;
      targetH = origH;
    }

    targetW = Math.max(1, Math.min(16000, targetW!));
    targetH = Math.max(1, Math.min(16000, targetH!));

    const inferredFormat: ConvertibleFormat =
      options.outputFormat ??
      (file.type === 'image/jpeg' || file.type === 'image/jpg'
        ? 'jpeg'
        : file.type === 'image/webp'
          ? 'webp'
          : file.type === 'image/avif'
            ? 'avif'
            : 'png');

    const mode = options.mode ?? (maintainAspect ? 'fit' : 'stretch');
    const flatten = inferredFormat === 'jpeg' ? '#FFFFFF' : undefined;
    const resizedData = bitmapToImageData(bitmap, targetW, targetH, flatten, createCanvas, {
      mode, position: options.position,
    });
    const { buffer, mimeType, extension } = await encodeImageData(
      resizedData,
      inferredFormat,
      options.quality ?? 92
    );
    throwIfAborted(signal);

    return {
      blob: new Blob([buffer], { type: mimeType }),
      width: targetW,
      height: targetH,
      mimeType,
      extension,
    };
  } finally {
    bitmap.close();
  }
}
