import { compressImageToTarget, type TargetOutputFormat } from './compressionService';
import { limits } from './preferences';

export type Sample = {
  kb: number;
  file: File;
  iterations: number;
  preserved: boolean;
  score: number;
  width: number;
  height: number;
};

// Compare a common preview size, including when compression reduced dimensions.
// Composite on white just as in the displayed previews.
async function decode(file: File, reference?: ImageData) {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const ratio = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
    canvas.width = reference?.width ?? Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = reference?.height ?? Math.max(1, Math.round(bitmap.height * ratio));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image previews are unavailable.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { pixels: context.getImageData(0, 0, canvas.width, canvas.height), width: bitmap.width, height: bitmap.height };
  } finally {
    bitmap.close();
  }
}

export function previewPSNR(original: Uint8ClampedArray, output: Uint8ClampedArray) {
  let sum = 0;
  for (let i = 0; i < original.length; i += 4) {
    for (let c = i; c < i + 3; c++) sum += (original[c] - output[c]) ** 2;
  }
  const mse = sum / (original.length * 0.75);
  return mse === 0 ? Infinity : 10 * Math.log10(255 ** 2 / mse);
}

export const threshold = 34;

export function suggestedSample(samples: Sample[]) {
  return samples.filter(s => s.file.size <= s.kb * 1000 && s.score >= threshold)
    .sort((a,b) => a.file.size - b.file.size || b.score - a.score)[0];
}

export interface ComparisonInput {
  file: File;
  output: File;
  targetBytes: number;
  format: TargetOutputFormat;
}

export async function compareLimits(
  { file, output, targetBytes, format }: ComparisonInput,
  signal: AbortSignal, progress: (kb: number) => void
) {
  const { pixels: original, width, height } = await decode(file);
  const samples: Sample[] = [];
  for (const kb of limits) {
    signal.throwIfAborted();
    progress(kb);
    let version = output;
    let iterations = 0;
    let preserved = file === output;
    if (kb * 1000 !== targetBytes) {
      const result = await compressImageToTarget(file, kb * 1000, { outputFormat: format, strictFormat: true, signal });
      iterations = result.iterations;
      preserved = result.isAlreadyUnderTarget;
      const stem = file.name.replace(/\.[^/.]+$/, '');
      version = new File([result.blob], stem + '-' + kb + 'KB.' + result.extension, { type: result.mimeType });
    }
    signal.throwIfAborted();
    const preview = await decode(version, original);
    signal.throwIfAborted();
    samples.push({ kb, file: version, iterations, preserved, width: preview.width, height: preview.height, score: previewPSNR(original.data, preview.pixels.data) });
  }
  return { width, height, samples };
}


export type DetailArea = { x: number; y: number; width: number; height: number };

// Round on the source grid. All versions show the same area even if an encoder resized one.
export function detailArea(point: {x: number; y: number}, width: number, height: number, tileWidth: number): DetailArea {
  const w = Math.min(width, tileWidth);
  const h = Math.min(height, 44);
  return {
    x: Math.max(0, Math.min(width - w, Math.round(point.x * width - w / 2))),
    y: Math.max(0, Math.min(height - h, Math.round(point.y * height - h / 2))),
    width: w, height: h,
  };
}

export async function readDetails(source: File, data: Awaited<ReturnType<typeof compareLimits>>,
  area: DetailArea, signal: AbortSignal) {
  const canvas = document.createElement('canvas');
  canvas.width = area.width;
  canvas.height = area.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Image previews are unavailable.');
  const regions: ImageData[] = [];
  for (const file of [source, ...data.samples.map(sample => sample.file)]) {
    signal.throwIfAborted();
    const bitmap = await createImageBitmap(file);
    try {
      signal.throwIfAborted();
      const sx = bitmap.width / data.width;
      const sy = bitmap.height / data.height;
      context.fillStyle = '#fff';
      context.fillRect(0, 0, area.width, area.height);
      context.drawImage(bitmap, area.x * sx, area.y * sy, area.width * sx, area.height * sy,
        0, 0, area.width, area.height);
      regions.push(context.getImageData(0, 0, area.width, area.height));
    } finally {
      bitmap.close();
    }
  }
  return regions;
}
