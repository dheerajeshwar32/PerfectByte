import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PDFDocument, rgb } from 'pdf-lib';
import JSZip from 'jszip';

async function picture(page: Page, name: string, width = 96) {
  const data = await page.evaluate(w => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = 56;
    const context = canvas.getContext('2d')!;
    context.fillStyle = w === 96 ? 'blue' : 'red';
    context.fillRect(0, 0, w, 56);
    return canvas.toDataURL().split(',')[1];
  }, width);
  return { name, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
}

async function mockPlanner(page: Page, tool: string, args: object = {}) {
  const requests: string[] = [];
  await page.route('**/api/assistant', async route => {
    requests.push(route.request().postData() ?? '');
    await route.fulfill({ json: { type: 'function_call', tool, args } });
  });
  await page.goto('/assistant');
  return requests;
}

async function run(page: Page) {
  await page.getByLabel('Your command').fill('process these files');
  await page.getByRole('button', { name: 'Run', exact: true }).click();
}

async function readOutput(page: Page) {
  const link = page.locator('a[download]').first();
  await expect(link).toBeVisible();
  return Buffer.from(await link.evaluate(async a =>
    Array.from(new Uint8Array(await (await fetch(a.getAttribute('href')!)).arrayBuffer()))
  ));
}

test('retains short text, tiny marks and a faint signature, handles all or no blank pages', async ({ page }) => {
  await mockPlanner(page, 'remove_blank_pages');
  for (const mode of ['mixed', 'blank', 'marked']) {
    const pdf = await PDFDocument.create();
    if (mode !== 'blank') {
      pdf.addPage().drawText('Approved by Alice', { size: 12, x: 50, y: 50 });
      pdf.addPage().drawRectangle({ x: 10, y: 20, width: 1, height: 1 });
      pdf.addPage().drawLine({ start: { x: 55, y: 55 }, end: { x: 90, y: 68 }, thickness: 0.2, color: rgb(.99,.99,.99) });
    }
    if (mode !== 'marked') pdf.addPage();
    const buffer = Buffer.from(await pdf.save());
    await page.getByLabel('Mount files').setInputFiles({ name: mode + '.pdf', mimeType: 'application/pdf', buffer });
    await run(page);
    const output = await readOutput(page);
    if (mode === 'mixed') expect((await PDFDocument.load(output)).getPageCount()).toBe(3);
    else expect(output.equals(buffer)).toBe(true);
  }
});

test('both ZIP paths keep duplicate stems and produce two decodable images', async ({ page }) => {
  const files = [await picture(page, 'Item.png'), await picture(page, 'item.png', 135)];
  for (const ai of [false, true]) {
    if (ai) {
      await mockPlanner(page, 'bulk_compress');
      await page.getByLabel('Mount files').setInputFiles(files);
      await run(page);
    } else {
      await page.goto('/bulk-compress');
      await page.getByLabel('Upload multiple images to compress').setInputFiles(files);
      await page.getByRole('button', { name: /Compress All Images/ }).click();
    }
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      (ai ? page.locator('a[download]') : page.getByRole('button', { name: /Download All/ })).click(),
    ]);
    const zip = await JSZip.loadAsync(await readFile(await download.path()));
    expect(Object.keys(zip.files)).toHaveLength(2);
    const widths = [];
    for (const item of Object.values(zip.files)) {
      widths.push(await page.evaluate(async bytes => {
        const image = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
        return image.width;
      }, Array.from(await item.async('uint8array'))));
    }
    expect(widths).toEqual([96,135]);
  }
});

test('switches invalidate exported PDFs, and invalid ranges stay visible', async ({ page }) => {
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText('Page one');
  const buffer = Buffer.from(await pdf.save());
  const file = { name: 'report.pdf', mimeType: 'application/pdf', buffer };
  await page.goto('/pdf-tools');
  await page.getByLabel('Upload PDF files to merge').setInputFiles([file, file]);
  await page.getByRole('button', { name: 'Combine 2 PDFs' }).click();
  await expect(page.getByText('Download Combined PDF')).toBeVisible();
  await page.getByRole('switch', {name: /Remove PDF metadata/}).click();
  await expect(page.locator('a[download]')).toHaveCount(0);
  await page.getByRole('button', {name: /Split & Extract/}).click();
  await page.getByLabel('Upload PDF file to split').setInputFiles(file);
  const range = page.getByLabel(/Pages to extract/);
  await expect(range).toHaveValue('1-1');
  await range.fill('9');
  await expect(page.locator('#range-error')).toBeVisible();
  await range.fill('1');
  await page.getByRole('button', {name: 'Extract Pages'}).click();
  await expect(page.locator('a[download]').first()).toBeVisible();
  await page.getByRole('switch', {name: /Keep Sharp/}).click();
  await expect(page.locator('a[download]')).toHaveCount(0);
});

test('old conversions and resizes cannot be saved after edits or replacement', async ({ page }) => {
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (...args: Parameters<typeof post>) {
      setTimeout(() => post.apply(this, args), 600);
    };
  });
  const first = await picture(page,'first.png');
  const second = await picture(page,'second.png',135);
  await page.goto('/convert');
  await page.getByLabel('Upload image to convert').setInputFiles(first);
  const start = page.getByRole('button', {name: 'Convert to WEBP'});
  await start.click();
  await page.getByLabel('Change image file').setInputFiles(second);
  await start.click();
  const download = page.getByRole('button', {name: 'Download WEBP'});
  await expect(download).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
  expect(file.suggestedFilename()).toContain('second');
  expect(await page.evaluate(async bytes => (await createImageBitmap(new Blob([new Uint8Array(bytes)]))).width,
    Array.from(await readFile(await file.path())))).toBe(135);
  await page.getByRole('button', {name:'JPEG', exact:true}).click();
  await expect(download).toHaveCount(0);
  await page.goto('/resize');
  await page.getByLabel('Upload image to resize').setInputFiles(first);
  const width = page.getByLabel('Target width in pixels');
  await expect(width).toHaveValue('96');
  await width.fill('48');
  await page.getByRole('button', {name:'Resize Image',exact:true}).click();
  await expect(page.locator('a[download]')).toBeVisible();
  await width.fill('24');
  await expect(page.locator('a[download]')).toHaveCount(0);
});

test('mobile AI waits for explicit Run, hides filenames from the planner and keeps results visible', async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  const requests = await mockPlanner(page, 'convert_format', {targetFormat:'webp'});
  await run(page);
  const picker = page.getByLabel('Mount files');
  await picker.dispatchEvent('cancel');
  await page.getByLabel('Your command').fill('');
  await picker.setInputFiles(await picture(page,'private.png'));
  await expect(page.getByText('private.png').first()).toBeVisible();
  expect(requests).toHaveLength(0);
  for (let i = 1; i <= 2; i++) {
    await run(page);
    await expect(page.locator('a[download]')).toBeInViewport({ratio:1});
    await expect(page.getByText('Working…')).toHaveCount(0);
    expect(requests).toHaveLength(i);
    expect(requests[i-1]).not.toContain('private.png');
  }
  await picker.setInputFiles(await picture(page,'next.png'));
  await expect(page.locator('a[download]')).toHaveCount(0);
});

test('blocked storage, responsive controls, keyboard size and explicit WebP format', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(window,'localStorage',{ get() { throw new DOMException('blocked','SecurityError'); } }));
  await page.goto('/');
  await page.getByLabel('Toggle Dark Mode').click();
  await expect(page.getByRole('heading',{level:1})).toBeVisible();
  await page.goto('/target-size');
  for (const width of [320,390,767,768,820,900,1023,1024,1366]) {
    await page.setViewportSize({width,height:844});
    await expect(page.getByLabel('Toggle Theme')).toBeInViewport({ratio:1});
    await expect(page.getByRole('navigation',{name:width<1024?'Mobile Studio Dock':'Studio Tools Dock'})).toBeVisible();
  }
  await page.setViewportSize({width:390,height:844});
  const range = page.getByLabel('Target file size scrubber');
  await range.press('ArrowRight');
  await expect(range).toHaveAttribute('aria-valuetext','201 KB');
  await page.getByRole('button',{name:'.WEBP',exact:true}).click();
  await page.getByLabel('Upload file to compress').setInputFiles(await picture(page,'small.png'));
  await expect(page.getByText('small.webp')).toBeVisible();
  await page.getByRole('button', {name: 'Compress Another File'}).click();
  await page.getByLabel('Upload file to compress').setInputFiles({
    name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(250_000),
  });
  const toast = page.locator('.pb-toast-card[data-variant="error"]').last();
  await expect(toast).toBeVisible();
  const dock = await page.getByLabel('Mobile Studio Dock').boundingBox();
  const box = await toast.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(dock!.y);
});

test('a missed PDF limit keeps the original if rasterizing makes it larger', async ({page}) => {
  const doc = await PDFDocument.create();
  // An uncompressed page tree clears 10 KB with fewer canvas renders on CI.
  for (let i = 0; i < 32; i++) doc.addPage([100, 100]).drawRectangle({width:5,height:5});
  const buffer = Buffer.from(await doc.save({useObjectStreams:false}));
  expect(buffer.length).toBeGreaterThan(10000);
  await mockPlanner(page, 'compress_pdf_to_target', {targetKB:10});
  await page.getByLabel('Mount files').setInputFiles({name:'compact.pdf', mimeType:'application/pdf',buffer});
  await run(page);
  await expect(page.getByText(/Over the 10 KB limit/)).toBeVisible({timeout:45_000});
  expect((await readOutput(page)).equals(buffer)).toBe(true);
});

test('offline conversion and file paste work with cached fonts and codecs', async ({page, context}) => {
  await page.goto('/convert');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const cached = await page.evaluate(async () => {
    const resources = await Promise.all((await caches.keys()).map(async key => (await caches.open(key)).keys()));
    return resources.flat().map(r => r.url);
  });
  expect(cached.some(url => /inter-latin-400-.*woff2/.test(url))).toBe(true);
  expect(cached.some(url => /avif_enc-.*wasm/.test(url))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  const zone = page.getByRole('button', { name: 'Drop an image to convert' });
  await zone.focus();
  await zone.evaluate(async element => {
    const canvas = document.createElement('canvas');
    const blob = await new Promise<Blob>(resolve => canvas.toBlob(b => resolve(b!)));
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File([blob], 'paste.png', {type:'image/png'}));
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles:true, cancelable:true }));
  });
  await page.getByRole('button', {name:'AVIF', exact:true}).click();
  await page.getByRole('button', {name:'Convert to AVIF'}).click();
  await expect(page.getByRole('button', {name:'Download AVIF'})).toBeVisible();
});
