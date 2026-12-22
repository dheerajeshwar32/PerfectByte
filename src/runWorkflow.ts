import { compressImageToTarget, convertImageFormat, resizeImage } from './compressionService';
import { getImageMeta } from './utils';
import { parsePlan, type EditFrame, type Plan } from './workflowState';

export async function runWorkflow(
  source: File, input: Plan, signal: AbortSignal, progress: (stage: string) => void
): Promise<EditFrame[]> {
  const plan = parsePlan(input);
  if (!plan) throw new Error('Check the dimensions, file limit and output format.');
  const { width, height, targetKB, outputFormat, mode } = plan;
  const stem = source.name.replace(/\.[^/.]+$/, '');
  const frames: EditFrame[] = [];
  async function append(name: string, blob: Blob, extension: string) {
    signal.throwIfAborted();
    const file = new File([blob], stem + '-' + name.toLowerCase() + '.' + extension, { type: blob.type });
    const meta = await getImageMeta(file);
    signal.throwIfAborted();
    frames.push({ name, file, width: meta.width, height: meta.height });
    return file;
  }
  progress('Reading dimensions');
  const meta = await getImageMeta(source);
  signal.throwIfAborted();
  frames.push({ name: 'Original', file: source, width: meta.width, height: meta.height });
  let framed = source;
  if (mode === 'crop' && meta.width * height !== meta.height * width) {
    const scale = Math.min(meta.width / width, meta.height / height);
    const cropWidth = Math.max(1, Math.round(width * scale));
    const cropHeight = Math.max(1, Math.round(height * scale));
    // For larger sources do both operations in the same canvas.
    if (cropWidth * cropHeight <= 16_000_000) {
      progress('Centering crop');
      const crop = await resizeImage(source, { width: cropWidth, height: cropHeight, mode, outputFormat: 'png' }, signal);
      framed = await append('Crop', crop.blob, 'png');
    }
  }
  progress('Resizing');
  const resized = await resizeImage(framed, { width, height, mode, outputFormat: 'png' }, signal);
  const scaled = await append('Resize', resized.blob, 'png');
  progress('Converting to ' + outputFormat.toUpperCase());
  const converted = await convertImageFormat(scaled, outputFormat, 100, signal);
  const full = await append('Convert', converted.blob, converted.extension);
  // Encode from the lossless resize to avoid compounding JPEG/WebP artifacts.
  const limit = targetKB * 1000;
  if (full.size > limit) {
    progress('Fitting the file limit');
    const out = await compressImageToTarget(scaled, limit, {
      signal, outputFormat, strictFormat: true, preserveDimensions: true,
    });
    await append('Compress', out.blob, out.extension);
  }
  progress('Checking the result');
  const last = frames[frames.length - 1];
  if (last.width !== width || last.height !== height || last.file.type !== 'image/' + outputFormat) {
    throw new Error('The output did not match the requested size or format.');
  }
  return frames;
}

