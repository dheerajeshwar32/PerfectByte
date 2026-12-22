import { expect, it } from 'vitest';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { archiveNames } from '../../src/archiveNames';
import { mergePDFs, splitPDF } from '../../src/pdfUtils';

it('reserves numbered names and allocates case-insensitive paths in input order', () => {
  expect(archiveNames(['Item.webp', 'item.webp', 'item (2).webp', 'ITEM.webp'])).toEqual([
    'Item.webp', 'item (3).webp', 'item (2).webp', 'ITEM (4).webp',
  ]);
});

const N = PDFName.of;
async function linkedPdf() {
  const doc = await PDFDocument.create();
  const [first, second, third] = [1, 2, 3].map(() => doc.addPage());
  const { context } = doc;
  const xmp = context.register(context.stream('IDENTIFYING-XMP', { Type: 'Metadata', Subtype: 'XML' }));
  first.node.set(N('Metadata'), xmp);
  const resources = context.obj({ Metadata: xmp });
  first.node.set(N('Resources'), resources);
  second.node.set(N('Contents'), context.register(context.flateStream('% EXCLUDED-CONTENT')));
  const links = [second, third].flatMap(page => {
    const destination = context.obj([page.ref, 'Fit']);
    return [{ Dest: destination }, { A: context.obj({ S: 'GoTo', D: destination }) }].map(fields =>
      context.register(context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [0, 0, 100, 20], P: first.ref, ...fields }))
    );
  });
  first.node.set(N('Annots'), context.obj(links));
  return new File([await doc.save() as BlobPart], 'linked.pdf', { type: 'application/pdf' });
}

function streams(doc: PDFDocument) {
  return doc.context.enumerateIndirectObjects().flatMap(([, obj]) =>
    obj instanceof PDFRawStream ? [new TextDecoder().decode(decodePDFRawStream(obj).decode())] : []
  ).join('\n');
}

it('drops excluded page data and remaps both direct and action links to retained output pages', async () => {
  const bytes = await splitPDF(await linkedPdf(), [2, 0]);
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  expect(doc.getPageCount()).toBe(2);
  expect(streams(doc)).not.toMatch(/IDENTIFYING-XMP|EXCLUDED-CONTENT/);
  const annotations = doc.getPage(1).node.Annots()!;
  const link = (i: number) => annotations.lookup(i, PDFDict);
  expect(link(0).get(N('Dest'))).toBeUndefined();
  expect(link(1).get(N('A'))).toBeUndefined();
  expect(link(2).lookup(N('Dest'), PDFArray).get(0)).toBe(doc.getPage(0).ref);
  expect(link(3).lookup(N('A'), PDFDict).lookup(N('D'), PDFArray).get(0)).toBe(doc.getPage(0).ref);
  expect(link(2).get(N('P'))).toBe(doc.getPage(1).ref);
});

it('strips page and resource XMP before copying with the option enabled', async () => {
  const file = await linkedPdf();
  const merge = async (stripMetadata: boolean) => PDFDocument.load(await mergePDFs([file, file], { stripMetadata }));
  expect(streams(await merge(true))).not.toContain('IDENTIFYING-XMP');
  expect(streams(await merge(false))).toContain('IDENTIFYING-XMP');
});
