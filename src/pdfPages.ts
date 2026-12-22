import {
  PDFArray, PDFDict, PDFDocument, PDFName, PDFNull, PDFObject, PDFObjectCopier,
  PDFPage, PDFPageLeaf, PDFRef, PDFStream,
} from 'pdf-lib';

/**
 * Consumes a freshly loaded source. Filter before copying: pdf-lib also writes
 * orphaned objects, so unlinking a stream after copying can still expose it.
 */
export function appendPages(source: PDFDocument, target: PDFDocument, indices: number[], strip: boolean) {
  const pages = source.getPages();
  if (!indices.length || indices.some(i => !pages[i])) throw new Error('Choose valid pages to export.');
  const selected = new Set(indices.map(i => pages[i].ref));
  const context = source.context;
  const excluded = new Set(pages.filter(p => !selected.has(p.ref)).map(p => p.ref));
  const seen = new Set<PDFObject>();

  function outsideSelection(value?: PDFObject) {
    const dest = context.lookup(value);
    return dest instanceof PDFArray && excluded.has(dest.get(0) as PDFRef);
  }

  function clean(object: PDFObject) {
    if (object instanceof PDFRef || seen.has(object)) return;
    if (object instanceof PDFStream) return clean(object.dict);
    if (object instanceof PDFArray) {
      seen.add(object);
      for (const child of object.asArray()) clean(child);
    }
    if (!(object instanceof PDFDict)) return;
    seen.add(object);
    if (strip) object.delete(PDFName.of('Metadata'));
    if (outsideSelection(object.get(PDFName.of('Dest')))) object.delete(PDFName.of('Dest'));
    const action = object.lookup(PDFName.of('A'));
    if (action instanceof PDFDict && action.lookup(PDFName.of('S')) === PDFName.of('GoTo')
      && outsideSelection(action.get(PDFName.of('D')))) {
      object.delete(PDFName.of('A'));
    }
    for (const child of object.values()) clean(child);
  }

  // Walk inline dictionaries too. Annotations may have back-references to
  // pages, nested actions or form siblings even after a link is removed.
  for (const [, object] of context.enumerateIndirectObjects()) clean(object);
  for (const ref of excluded) {
    const page = context.lookup(ref);
    if (!(page instanceof PDFPageLeaf)) throw new Error('Invalid PDF page.');
    const annotations = page.Annots();
    for (const item of annotations?.asArray() ?? []) {
      if (item instanceof PDFRef) context.assign(item, PDFNull);
    }
    context.assign(ref, PDFNull);
  }

  // Copy the refs themselves with one mapping so links to included pages
  // resolve to the actual output pages, including when the order changes.
  const copier = PDFObjectCopier.for(context, target.context);
  for (const index of indices) {
    const ref = copier.copy(pages[index].ref);
    const node = target.context.lookup(ref);
    if (!(node instanceof PDFPageLeaf)) throw new Error('Unable to copy this PDF page.');
    target.addPage(PDFPage.of(node, ref, target));
  }
}
