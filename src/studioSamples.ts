import mountain from './assets/alpenglow.webp';
import story from './assets/story.webp';
import banner from './assets/banner.webp';
import fieldnotes from './assets/fieldnotes.pdf?url';

export type StudioKind = 'size' | 'bulk' | 'merge' | 'split' | 'resize' | 'convert' | 'workflow';

export async function loadSamples(kind: StudioKind, signal: AbortSignal): Promise<File[]> {
  async function local(url: string, name: string, type = 'image/webp') {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error('Sample unavailable');
    return new File([await response.blob()], name, { type });
  }

  if (kind === 'merge' || kind === 'split') {
    const pdf = await local(fieldnotes, 'Fieldnotes.pdf', 'application/pdf');
    if (kind === 'split') return [pdf];
    // Use the same three-page booklet in both tools. In Merge, each page is a separate file.
    const { splitPDF } = await import('./pdfUtils');
    signal.throwIfAborted();
    const part = async (name: string, pages: number[]) => {
      const bytes = await splitPDF(pdf, pages);
      return new File([bytes as BlobPart], name, { type: pdf.type });
    };
    return Promise.all([part('Cover.pdf', [0]), part('Palette.pdf', [1]), part('After sunset.pdf', [2])]);
  }
  const original = local(mountain, kind === 'bulk' ? 'Landscape.webp' : 'Alpenglow.webp');
  if (kind === 'bulk') {
    return Promise.all([original, local(story, 'Portrait.webp'), local(banner, 'Wide.webp')]);
  }
  return [await original];
}

