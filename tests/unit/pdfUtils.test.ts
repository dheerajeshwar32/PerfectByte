import { describe, expect, it, vi } from 'vitest';
import { PDFDocument, PDFName } from 'pdf-lib';
import {
  compressPDFToTarget,
  getPdfPageCount,
  mergePDFs,
  parsePageRange,
  splitPDF,
} from '../../src/pdfUtils';

async function createSamplePdfFile(
  name: string,
  pageCount: number,
  options?: { title?: string; author?: string; withCatalogXmp?: boolean }
): Promise<File> {
  const doc = await PDFDocument.create();
  if (options?.title) doc.setTitle(options.title);
  if (options?.author) doc.setAuthor(options.author);
  if (options?.withCatalogXmp) {
    doc.catalog.set(PDFName.of('Metadata'), doc.context.obj({ Type: 'Metadata' }));
  }

  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([400, 400]);
    page.drawText(`${name} - Page ${i + 1}`, { x: 40, y: 200, size: 18 });
  }

  const bytes = await doc.save();
  return new File([bytes as BlobPart], name, { type: 'application/pdf' });
}

describe('pdfUtils', () => {
  describe('parsePageRange', () => {
    it('parses single pages, ranges, duplicates, and sorts 0-based indices', () => {
      expect(parsePageRange('3, 1-2, 2, 5', 6)).toEqual([0, 1, 2, 4]);
      expect(parsePageRange('1-3', 3)).toEqual([0, 1, 2]);
      expect(parsePageRange('  ', 5)).toEqual([]);
    });

    it('rejects invalid page tokens, out-of-bounds numbers, and reversed ranges', () => {
      expect(() => parsePageRange('0', 5)).toThrow(/Invalid page "0"/);
      expect(() => parsePageRange('6', 5)).toThrow(/Invalid page "6"/);
      expect(() => parsePageRange('4-2', 5)).toThrow(/Invalid range "4-2"/);
      expect(() => parsePageRange('1-2-3', 5)).toThrow(/Invalid range "1-2-3"/);
      expect(() => parsePageRange('abc', 5)).toThrow(/Invalid page "abc"/);
    });
  });

  describe('PDF document operations', () => {
    it('counts pages accurately and throws user-friendly errors on corrupt bytes', async () => {
      const pdfFile = await createSamplePdfFile('report.pdf', 3);
      await expect(getPdfPageCount(pdfFile)).resolves.toBe(3);

      const corruptFile = new File([new TextEncoder().encode('not-a-pdf')], 'bad.pdf', {
        type: 'application/pdf',
      });
      await expect(getPdfPageCount(corruptFile)).rejects.toThrow();
    });

    it('merges PDFs with preserveVectors=true and honors stripMetadata toggle', async () => {
      const pdfA = await createSamplePdfFile('a.pdf', 2, {
        title: 'Confidential A',
        author: 'Alice',
        withCatalogXmp: true,
      });
      const pdfB = await createSamplePdfFile('b.pdf', 1, {
        title: 'Part B',
        author: 'Bob',
      });

      const strippedBytes = await mergePDFs([pdfA, pdfB], {
        stripMetadata: true,
        linearize: true,
        preserveVectors: true,
      });
      const strippedDoc = await PDFDocument.load(strippedBytes);
      expect(strippedDoc.getPageCount()).toBe(3);
      expect(strippedDoc.getTitle()).toBeUndefined();
      expect(strippedDoc.getAuthor()).toBeUndefined();
      expect(strippedDoc.catalog.get(PDFName.of('Metadata'))).toBeUndefined();

      const keptBytes = await mergePDFs([pdfA, pdfB], {
        stripMetadata: false,
        linearize: false,
        preserveVectors: true,
      });
      const keptDoc = await PDFDocument.load(keptBytes);
      expect(keptDoc.getPageCount()).toBe(3);
      expect(keptDoc.getTitle()).toBe('Confidential A');
      expect(keptDoc.getAuthor()).toBe('Alice');
    });

    it('splits selected page indices cleanly while honoring stripMetadata', async () => {
      const pdf = await createSamplePdfFile('deck.pdf', 4, {
        title: 'Original Deck',
        author: 'Team',
        withCatalogXmp: true,
      });

      const splitBytes = await splitPDF(pdf, [0, 3], {
        stripMetadata: true,
        linearize: true,
        preserveVectors: true,
      });
      const splitDoc = await PDFDocument.load(splitBytes);
      expect(splitDoc.getPageCount()).toBe(2);
      expect(splitDoc.getTitle()).toBeUndefined();
      expect(splitDoc.catalog.get(PDFName.of('Metadata'))).toBeUndefined();
    });

    it('returns original PDF untouched when already under target KB', async () => {
      const smallPdf = await createSamplePdfFile('small.pdf', 1);
      const targetKB = Math.ceil(smallPdf.size / 1000) + 10;

      const result = await compressPDFToTarget(smallPdf, targetKB);
      expect(result.isAlreadyUnderTarget).toBe(true);
      expect(result.isUnderTarget).toBe(true);
      expect(result.passes).toBe(0);
      expect(result.blob).toBe(smallPdf);
    });

    it('fast-fails encrypted PDFs with a clear unlock error', async () => {
      const loadSpy = vi.spyOn(PDFDocument, 'load').mockResolvedValueOnce({
        isEncrypted: true,
      } as unknown as PDFDocument);

      const file = new File([new Uint8Array([37, 80, 68, 70])], 'locked.pdf', {
        type: 'application/pdf',
      });
      await expect(getPdfPageCount(file)).rejects.toThrow(/password-protected or encrypted/i);

      loadSpy.mockRestore();
    });
  });
});
