import { appendPages } from './pdfPages';
import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, PDFName } from 'pdf-lib';

// Initialize the PDF.js worker for Vite (guard for non-browser / test environments)
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url';
if (typeof pdfjsLib !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;
}

export interface PdfSaveOptions {
  stripMetadata?: boolean;
  linearize?: boolean;
  preserveVectors?: boolean;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Operation cancelled by user.', 'AbortError');
  }
}

async function destroyPdfJsDoc(doc: pdfjsLib.PDFDocumentProxy | null): Promise<void> {
  if (!doc) return;
  try {
    await doc.cleanup();
  } catch {
    // ignore cleanup failure
  }
  try {
    await doc.loadingTask.destroy();
  } catch {
    // ignore destroy failure
  }
}

function formatPdfError(err: unknown): Error {
  if (err instanceof DOMException && err.name === 'AbortError') {
    return err;
  }
  const error = err as { name?: string; message?: string };
  if (
    error?.name === 'PasswordException' ||
    error?.name === 'EncryptedPDFError' ||
    (error?.message && /encrypted|password/i.test(error.message))
  ) {
    return new Error('This PDF is password-protected or encrypted. Please unlock or remove the password before processing.');
  }
  if (error?.name === 'InvalidPDFException') {
    return new Error('The PDF file is corrupted or not a valid PDF document.');
  }
  return new Error(error?.message || 'Failed to process PDF document.');
}

async function loadReadablePdfDocument(arrayBuffer: ArrayBuffer, updateMetadata: boolean): Promise<PDFDocument> {
  const doc = await PDFDocument.load(arrayBuffer, { updateMetadata });
  if (doc.isEncrypted) {
    throw new Error('This PDF is password-protected or encrypted. Please unlock or remove the password before processing.');
  }
  return doc;
}

export function stripPdfMetadata(doc: PDFDocument): void {
  try {
    doc.catalog.delete(PDFName.of('Metadata'));
  } catch {
    // ignore if catalog metadata entry does not exist
  }
  if ('Info' in doc.context.trailerInfo) {
    delete doc.context.trailerInfo.Info;
  }
}

function copyBasicMetadata(source: PDFDocument, target: PDFDocument): void {
  const title = source.getTitle();
  const author = source.getAuthor();
  const subject = source.getSubject();
  const keywords = source.getKeywords();
  const creator = source.getCreator();
  const producer = source.getProducer();

  if (title) target.setTitle(title);
  if (author) target.setAuthor(author);
  if (subject) target.setSubject(subject);
  if (keywords) {
    target.setKeywords(keywords.split(',').map((k) => k.trim()).filter(Boolean));
  }
  if (creator) target.setCreator(creator);
  if (producer) target.setProducer(producer);
}

async function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<ArrayBuffer> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to rasterize PDF page to JPEG.'));
      },
      'image/jpeg',
      quality
    );
  });
  return blob.arrayBuffer();
}

async function renderPdfPagesRasterized(
  pdfJsDoc: pdfjsLib.PDFDocumentProxy,
  pageNumbers1Based: number[],
  scale: number,
  quality: number,
  options: { stripMetadata: boolean; useObjectStreams: boolean; signal?: AbortSignal }
): Promise<Uint8Array> {
  const newPdf = await PDFDocument.create({ updateMetadata: !options.stripMetadata });
  const clampedQuality = Math.max(0.15, Math.min(0.95, quality));

  for (const pageNum of pageNumbers1Based) {
    throwIfAborted(options.signal);
    const page = await pdfJsDoc.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1.0 });
    const renderViewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(renderViewport.width));
    canvas.height = Math.max(1, Math.ceil(renderViewport.height));
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      canvas.width = 0;
      canvas.height = 0;
      throw new Error('Canvas 2D context unavailable');
    }

    let jpegBytes: ArrayBuffer;
    try {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: renderViewport, canvas }).promise;
      throwIfAborted(options.signal);
      jpegBytes = await canvasToJpegBytes(canvas, clampedQuality);
    } finally {
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup?.();
    }

    const embeddedImage = await newPdf.embedJpg(jpegBytes);
    const newPage = newPdf.addPage([baseViewport.width, baseViewport.height]);
    newPage.drawImage(embeddedImage, {
      x: 0,
      y: 0,
      width: baseViewport.width,
      height: baseViewport.height,
    });
  }

  if (options.stripMetadata) {
    stripPdfMetadata(newPdf);
  }

  return newPdf.save({ useObjectStreams: options.useObjectStreams });
}

export function parsePageRange(rangeStr: string, maxPages: number): number[] {
  const pages = new Set<number>();
  const parts = rangeStr
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const segments = part.split('-').map((s) => s.trim());
      if (segments.length !== 2) {
        throw new Error(`Invalid range "${part}". Valid pages are 1 to ${maxPages}.`);
      }
      const start = Number(segments[0]);
      const end = Number(segments[1]);
      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start > end ||
        start < 1 ||
        end > maxPages
      ) {
        throw new Error(`Invalid range "${part}". Valid pages are 1 to ${maxPages}.`);
      }
      for (let i = start; i <= end; i++) {
        pages.add(i - 1);
      }
    } else {
      const page = Number(part);
      if (!Number.isInteger(page) || page < 1 || page > maxPages) {
        throw new Error(`Invalid page "${part}". Valid pages are 1 to ${maxPages}.`);
      }
      pages.add(page - 1);
    }
  }

  return Array.from(pages).sort((a, b) => a - b);
}

// Only discard pages with no drawing operations. A faint mark, a scanned
// signature or a form field can be meaningful at any pixel coverage.
async function isPageBlank(pdf: pdfjsLib.PDFDocumentProxy, pageNumber: number) {
  const page = await pdf.getPage(pageNumber);
  try {
    if ((await page.getAnnotations()).length) return false;
    const text = await page.getTextContent();
    if (text.items.some(item => 'str' in item && item.str.trim())) return false;
    const ops = await page.getOperatorList();
    return ops.fnArray.length === 0;
  } finally {
    page.cleanup();
  }
}

export interface RemoveBlankPagesResult {
  bytes: Uint8Array;
  totalPages: number;
  removedPages: number[];
  allBlank: boolean;
}

export async function removeBlankPages(file: File): Promise<RemoveBlankPagesResult> {
  let pdfJsDoc: pdfjsLib.PDFDocumentProxy | null = null;

  try {
    const arrayBuffer = await file.arrayBuffer();
    const sourceDoc = await loadReadablePdfDocument(arrayBuffer, false);
    pdfJsDoc = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
    const totalPages = pdfJsDoc.numPages;

    const blankPages: number[] = [];
    for (let i = 1; i <= totalPages; i++) {
      if (!sourceDoc.getPage(i - 1).node.Annots()?.size() && await isPageBlank(pdfJsDoc, i)) {
        blankPages.push(i);
      }
    }

    if (blankPages.length === 0 || blankPages.length === totalPages) {
      return { bytes: new Uint8Array(await file.arrayBuffer()), totalPages, removedPages: [], allBlank: blankPages.length === totalPages };
    }

    const newDoc = await PDFDocument.create({ updateMetadata: false });
    const keepIndexes = Array.from({ length: totalPages }, (_, i) => i).filter(
      (index) => !blankPages.includes(index + 1)
    );

    appendPages(sourceDoc, newDoc, keepIndexes, true);
    stripPdfMetadata(newDoc);

    const bytes = await newDoc.save({ useObjectStreams: true });
    return { bytes, totalPages, removedPages: blankPages, allBlank: false };
  } catch (err) {
    throw formatPdfError(err);
  } finally {
    await destroyPdfJsDoc(pdfJsDoc);
  }
}

export async function compressPDF(file: File, quality = 0.5): Promise<Blob> {
  let pdfJsDoc: pdfjsLib.PDFDocumentProxy | null = null;
  try {
    const arrayBuffer = await file.arrayBuffer();
    await loadReadablePdfDocument(arrayBuffer, false);
    pdfJsDoc = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
    const allPages = Array.from({ length: pdfJsDoc.numPages }, (_, i) => i + 1);
    const renderScale = quality > 0.5 ? 1.25 : 1.0;

    const bytes = await renderPdfPagesRasterized(pdfJsDoc, allPages, renderScale, quality, {
      stripMetadata: true,
      useObjectStreams: true,
    });
    return new Blob([bytes as BlobPart], { type: 'application/pdf' });
  } catch (err) {
    throw formatPdfError(err);
  } finally {
    await destroyPdfJsDoc(pdfJsDoc);
  }
}

export interface PdfTargetCompressionResult {
  blob: Blob;
  isUnderTarget: boolean;
  isAlreadyUnderTarget: boolean;
  passes: number;
  quality: number;
  scale: number;
}

/**
 * Bounded binary search across render scale and JPEG quality (up to 8 passes)
 * to converge a PDF below `targetKB * 1000` bytes.
 */
export async function compressPDFToTarget(
  file: File,
  targetKB: number,
  onPass?: (pass: number, message?: string) => void,
  signal?: AbortSignal
): Promise<PdfTargetCompressionResult> {
  const targetBytes = Math.max(1000, Math.round(targetKB * 1000));
  throwIfAborted(signal);

  if (file.size <= targetBytes) {
    return {
      blob: file,
      isUnderTarget: true,
      isAlreadyUnderTarget: true,
      passes: 0,
      quality: 1.0,
      scale: 1.0,
    };
  }

  let pdfJsDoc: pdfjsLib.PDFDocumentProxy | null = null;
  const safetyTargetBytes = Math.floor(targetBytes * 0.988);
  const MAX_PASSES = 8;

  try {
    const arrayBuffer = await file.arrayBuffer();
    await loadReadablePdfDocument(arrayBuffer, false);
    pdfJsDoc = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
    const totalPages = pdfJsDoc.numPages;
    const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1);

    let passes = 0;
    let bestValidBytes: Uint8Array | null = null;
    let bestQuality = 0.5;
    let bestScale = 1.0;

    let smallestBytes: Uint8Array | null = null;
    let smallestSize = Infinity;
    let smallestQuality = 0.15;
    let smallestScale = 1.0;

    const tryCandidate = async (scale: number, quality: number, msg: string) => {
      throwIfAborted(signal);
      passes += 1;
      onPass?.(passes, msg);
      const bytes = await renderPdfPagesRasterized(pdfJsDoc!, pageNumbers, scale, quality, {
        stripMetadata: true,
        useObjectStreams: true,
        signal,
      });

      if (bytes.byteLength < smallestSize) {
        smallestSize = bytes.byteLength;
        smallestBytes = bytes;
        smallestQuality = quality;
        smallestScale = scale;
      }

      if (bytes.byteLength <= safetyTargetBytes || (bytes.byteLength <= targetBytes && !bestValidBytes)) {
        if (!bestValidBytes || bytes.byteLength > bestValidBytes.byteLength) {
          bestValidBytes = bytes;
          bestQuality = quality;
          bestScale = scale;
        }
      }

      return bytes;
    };

    // Stage 1: Binary search JPEG quality at primary scale (up to 4 passes)
    const primaryScale = totalPages > 12 ? 0.95 : 1.15;
    let minQ = 0.20;
    let maxQ = 0.88;

    for (let i = 0; i < 4 && passes < MAX_PASSES; i++) {
      const midQ = Number(((minQ + maxQ) / 2).toFixed(2));
      const candidate = await tryCandidate(
        primaryScale,
        midQ,
        `PDF Pass ${passes + 1}/${MAX_PASSES}: Quality ${Math.round(midQ * 100)}% at ${Math.round(primaryScale * 100)}% scale...`
      );

      if (candidate.byteLength <= safetyTargetBytes) {
        minQ = Math.min(maxQ, Number((midQ + 0.06).toFixed(2)));
        if (candidate.byteLength >= safetyTargetBytes * 0.85) break;
      } else {
        maxQ = Math.max(minQ, Number((midQ - 0.06).toFixed(2)));
      }
      if (maxQ - minQ < 0.06) break;
    }

    // Stage 2: Downscale steps if full/primary scale could not meet target
    if (!bestValidBytes && passes < MAX_PASSES) {
      const scaleSteps = [0.75, 0.55, 0.40, 0.28];
      for (const scale of scaleSteps) {
        if (passes >= MAX_PASSES) break;
        const candidate = await tryCandidate(
          scale,
          0.35,
          `PDF Pass ${passes + 1}/${MAX_PASSES}: Scaling pages to ${Math.round(scale * 100)}%...`
        );

        if (candidate.byteLength <= safetyTargetBytes) {
          // One refinement pass upward if budget remains and heavily under budget
          if (passes < MAX_PASSES && candidate.byteLength < safetyTargetBytes * 0.65) {
            await tryCandidate(
              scale,
              0.62,
              `PDF Pass ${passes + 1}/${MAX_PASSES}: Refining crispness under target...`
            );
          }
          break;
        }
      }
    }

    if (bestValidBytes) {
      return {
        blob: new Blob([bestValidBytes as BlobPart], { type: 'application/pdf' }),
        isUnderTarget: true,
        isAlreadyUnderTarget: false,
        passes,
        quality: bestQuality,
        scale: bestScale,
      };
    }

    if (!smallestBytes || smallestSize >= file.size) {
      return { blob: file, isUnderTarget: false, isAlreadyUnderTarget: false, passes, quality: 1, scale: 1 };
    }
    const fallback: Uint8Array = smallestBytes;
    return {
      blob: new Blob([fallback as BlobPart], { type: 'application/pdf' }),
      isUnderTarget: fallback.byteLength <= targetBytes,
      isAlreadyUnderTarget: false,
      passes,
      quality: smallestQuality,
      scale: smallestScale,
    };
  } catch (err) {
    throw formatPdfError(err);
  } finally {
    await destroyPdfJsDoc(pdfJsDoc);
  }
}

/** Merge multiple PDF files into a single document with configurable save options. */
export async function mergePDFs(files: File[], options: PdfSaveOptions = {}): Promise<Uint8Array> {
  const stripMeta = options.stripMetadata ?? true;
  const useObjectStreams = options.linearize ?? true;
  const preserveVectors = options.preserveVectors ?? true;

  try {
    if (preserveVectors) {
      const mergedPdf = await PDFDocument.create({ updateMetadata: !stripMeta });
      let metadataCopied = false;

      for (const file of files) {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await loadReadablePdfDocument(arrayBuffer, false);
        if (!stripMeta && !metadataCopied) {
          copyBasicMetadata(pdf, mergedPdf);
          metadataCopied = true;
        }
        appendPages(pdf, mergedPdf, pdf.getPageIndices(), stripMeta);
      }

      if (stripMeta) {
        stripPdfMetadata(mergedPdf);
      }
      return await mergedPdf.save({ useObjectStreams });
    }

    // Flattened/rasterized merge path when preserveVectors === false
    const flattenedPdf = await PDFDocument.create({ updateMetadata: !stripMeta });
    for (const file of files) {
      const arrayBuffer = await file.arrayBuffer();
      const source = await loadReadablePdfDocument(arrayBuffer, false);
      if (!stripMeta && flattenedPdf.getPageCount() === 0) {
        copyBasicMetadata(source, flattenedPdf);
      }

      const pdfJsDoc = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
      try {
        const pageNums = Array.from({ length: pdfJsDoc.numPages }, (_, i) => i + 1);
        const rasterBytes = await renderPdfPagesRasterized(pdfJsDoc, pageNums, 1.4, 0.85, {
          stripMetadata: stripMeta,
          useObjectStreams,
        });
        const rasterDoc = await PDFDocument.load(rasterBytes, { updateMetadata: false });
        const copied = await flattenedPdf.copyPages(rasterDoc, rasterDoc.getPageIndices());
        copied.forEach((p) => flattenedPdf.addPage(p));
      } finally {
        await destroyPdfJsDoc(pdfJsDoc);
      }
    }

    if (stripMeta) {
      stripPdfMetadata(flattenedPdf);
    }
    return await flattenedPdf.save({ useObjectStreams });
  } catch (err) {
    throw formatPdfError(err);
  }
}

/** Split a PDF by extracting specific pages (0-based indices) with configurable save options. */
export async function splitPDF(
  file: File,
  pageIndices: number[],
  options: PdfSaveOptions = {}
): Promise<Uint8Array> {
  const stripMeta = options.stripMetadata ?? true;
  const useObjectStreams = options.linearize ?? true;
  const preserveVectors = options.preserveVectors ?? true;

  try {
    const arrayBuffer = await file.arrayBuffer();
    const sourcePdf = await loadReadablePdfDocument(arrayBuffer, false);

    if (preserveVectors) {
      const newPdf = await PDFDocument.create({ updateMetadata: !stripMeta });
      if (!stripMeta) {
        copyBasicMetadata(sourcePdf, newPdf);
      }
      appendPages(sourcePdf, newPdf, pageIndices, stripMeta);
      if (stripMeta) {
        stripPdfMetadata(newPdf);
      }
      return await newPdf.save({ useObjectStreams });
    }

    const pdfJsDoc = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
    try {
      const pageNums1Based = pageIndices.map((idx) => idx + 1);
      return await renderPdfPagesRasterized(pdfJsDoc, pageNums1Based, 1.4, 0.85, {
        stripMetadata: stripMeta,
        useObjectStreams,
      });
    } finally {
      await destroyPdfJsDoc(pdfJsDoc);
    }
  } catch (err) {
    throw formatPdfError(err);
  }
}

/** Get the total number of pages in a readable (unencrypted) PDF. */
export async function getPdfPageCount(file: File): Promise<number> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await loadReadablePdfDocument(arrayBuffer, false);
    return pdf.getPageCount();
  } catch (err) {
    throw formatPdfError(err);
  }
}
