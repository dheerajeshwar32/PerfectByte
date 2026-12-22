import { test, expect } from '@playwright/test';

test('flank previews, card navigation and command search retain keyboard control', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Preview Bulk Compression' }).click();
  await expect(page.locator('.pb-tint')).toHaveCount(3);
  await expect.poll(() => page.evaluate(() =>
    [...document.querySelectorAll('.pb-tint')].every(el => {
      const r = el.getBoundingClientRect();
      const pr = el.parentElement!.getBoundingClientRect();
      return Math.abs(r.left - pr.left) <= 2 && Math.abs(r.width - pr.width) <= 2 &&
        Number(getComputedStyle(el).opacity) >= 0.5 && (el as HTMLElement).style.opacity !== '0';
    })
  )).toBe(true);
  await page.getByRole('link', { name: 'Open Bulk Compression' }).click();
  await page.getByLabel('Back to Home').click();
  await expect(page.getByRole('link', { name: 'Open Bulk Compression' })).toBeVisible();
  await page.getByLabel('Search tools').click();
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Search tools')).toBeFocused();
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('workflow');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/workflow');
});

test('the real sample exports matching pixels, supports undo and keeps one tab session', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/workflow');
  await page.getByText('Try the mountain sample').click();
  await page.getByText('Save settings').click();
  await page.getByText('Run workflow').click();
  const download = page.getByRole('link', { name: 'Download JPEG' });
  await expect(download).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('✓ Verified')).toBeVisible();
  const output = await download.evaluate(async (a: HTMLAnchorElement) => {
    const blob = await (await fetch(a.href)).blob();
    const bitmap = await createImageBitmap(blob);
    return { width: bitmap.width, height: bitmap.height, size: blob.size, type: blob.type };
  });
  expect(output).toMatchObject({ width: 600, height: 600, type: 'image/jpeg' });
  expect(output.size).toBeLessThanOrEqual(100000);
  const steps = page.getByLabel('Workflow stages');
  const offsets = await steps.locator('button').evaluateAll(items => items.map(item => item.offsetTop));
  expect(new Set(offsets).size).toBe(1);
  await page.getByRole('button', { name: 'Replay edits' }).click();
  await expect(steps.getByText('Original')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/Verify · 6/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Replay edits' })).toBeVisible();
  await expect(download).toBeVisible();
  await page.getByText('Undo', { exact: true }).click();
  await expect(steps.getByText('Convert')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Control+Shift+z');
  await expect(steps.getByText('Compress')).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('View History').click();
  await page.getByRole('link', { name: /^Crop/ }).click();
  await expect(steps.getByText('Crop')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('link', { name: 'Download PNG' })).toBeVisible();
  await page.getByLabel('View History').click();
  await page.getByText('Clear History').click();
  await page.getByText('Confirm clear?').click();
  await expect(page.getByText('Resume workflow')).toHaveCount(0);
  await page.getByText('Start an image workflow').click();
  await expect(page.getByText('Try the mountain sample')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toBeVisible();
});

test('detail check compares real files, saves a limit and continues with the exported file', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/target-size');
  const buffer = Buffer.from(await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 360; canvas.height = 240;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#1c2267'; ctx.fillRect(0,0,360,240);
    ctx.fillStyle = '#00f0ca'; ctx.fillRect(120,60,120,120);
    return canvas.toDataURL().split(',')[1];
  }), 'base64');
  await page.getByLabel('Upload file to compress').setInputFiles({ name: 'demo.png', mimeType: 'image/png', buffer });
  await page.getByText('Detail check').click();
  const limits = page.getByLabel('Compare size limits');
  await expect(limits.getByRole('button')).toHaveCount(4, { timeout: 45000 });
  await limits.getByText('50 KB', { exact: true }).click();
  const focus = page.getByRole('button', { name: 'Choose detail on image' });
  const marker = focus.locator('span');
  const start = await marker.getAttribute('style');
  await focus.press('ArrowLeft');
  await expect(marker).not.toHaveAttribute('style', start!);
  await expect(limits.locator('canvas')).toHaveCount(4);
  await page.getByRole('button', { name: 'Next detail' }).click();
  await expect(page.getByLabel('Compression result')).toContainText('50 KB limit');
  await page.getByText('Changes', { exact: true }).click();
  await expect(page.locator('canvas[aria-label=Changes]')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(limits).toHaveAttribute('aria-busy', 'false');
  await expect(limits.locator('canvas')).toHaveCount(4);
  const top = await page.getByText('Changes', { exact: true }).evaluate(button => button.offsetTop);
  expect(await page.getByText('Next detail').evaluate(button => button.offsetTop)).toEqual(top);
  const blobSize = await page.getByText('Save 50 KB version').evaluate(async (link: HTMLAnchorElement) =>
    (await (await fetch(link.href)).blob()).size);
  await expect(page.getByText('Save 50 KB version')).toHaveAttribute('href',
    (await page.getByRole('link', { name: 'Download JPEG' }).getAttribute('href'))!);
  expect(blobSize).toBeGreaterThan(0);
  expect(blobSize).toBeLessThanOrEqual(50000);
  await page.getByText('Set as default').click();
  await page.getByText('Continue editing').click();
  await expect(page.getByText('demo.jpg')).toBeVisible();
  await page.getByLabel('Back to Home').click();
  await expect(page.getByLabel('Maximum size')).toHaveAttribute('aria-valuetext','50 KB');
});

test('AI multi-step settings are reviewed before running and the request omits original filenames', async ({ page }) => {
  const bodies: string[] = [];
  await page.route('**/api/assistant', route => {
    bodies.push(route.request().postData() ?? '');
    return route.fulfill({ json: { type: 'function_call', tool: 'image_workflow',
      args: { mode: 'fit', width: 480, height: 320, targetKB: 60, outputFormat: 'webp' } } });
  });
  await page.goto('/assistant');
  await page.getByLabel('Mount files').setInputFiles('src/assets/alpenglow.webp');
  await page.getByLabel('Your command').fill('Fit to 480x320 and save under 60 KB in WebP');
  expect(bodies).toHaveLength(0);
  await page.getByRole('button', { name:'Run', exact:true }).click();
  await page.getByText('Review workflow').click();
  expect(bodies).toHaveLength(1);
  expect(bodies[0]).not.toMatch(/alpenglow|base64|blob:/i);
  await expect(page.getByText('REVIEW AI PLAN')).toBeVisible();
  await expect(page.getByLabel('Limit (KB)')).toHaveValue('60');
  await expect(page.getByRole('button', { name: 'Fit', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Run workflow')).toBeVisible();
  await expect(page.getByLabel('Workflow stages')).toHaveCount(0);
});

test('a group of PDFs dropped on Home opens a merge queue', async ({ page }) => {
  await page.goto('/');
  await page.locator('.pb-home').evaluate(home => {
    const dataTransfer = new DataTransfer();
    for (const name of ['first.pdf','second.pdf']) dataTransfer.items.add(new File(['%PDF'],name,{type:'application/pdf'}));
    home.dispatchEvent(new DragEvent('drop', { bubbles:true, cancelable:true, dataTransfer }));
  });
  await expect(page).toHaveURL('/pdf-tools');
  await expect(page.getByText('first.pdf')).toBeVisible();
  await expect(page.getByText('second.pdf')).toBeVisible();
});


test('PDF sample previews are navigable and the selected page can be extracted', async ({page}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/pdf-tools');
  await page.getByRole('button', {name: 'Try sample PDFs'}).click();
  await page.getByRole('button', {name: 'Combine 3 PDFs'}).click();
  await page.getByRole('button', {name: 'Show page 2'}).click();
  const preview = page.getByRole('img', { name: 'Page 2', exact: true });
  await expect(preview).toBeVisible();
  await expect.poll(() => preview.evaluate((canvas: HTMLCanvasElement) => {
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
    return data.some((c, i) => i % 4 === 0 && c > 0 && c < 240);
  })).toBe(true);
  await page.getByRole('button', {name: 'Extract page 2'}).click();
  await expect(page.getByLabel(/Pages to extract/)).toHaveValue('2');
  await page.getByRole('button', { name: 'Extract Pages' }).click();
  await expect(page.getByText('Page 1 of 1')).toBeVisible();
  await expect(page.getByRole('link', {name: 'Download Extracted PDF'})).toBeVisible();
  await page.getByRole('button', {name: 'Change pages'}).click();
  await expect(page.getByLabel(/Pages to extract/)).toHaveValue('2');
});

test('the bulk sample offers full previews, individual files and an archive', async ({page}) => {
  await page.goto('/bulk-compress');
  await page.getByRole('button', {name: 'Try 3 images'}).click();
  await page.getByRole('button', {name: 'Compress All Images (3)'}).click();
  await page.getByRole('button', {name: /Preview Portrait/}).click();
  const photo = page.getByRole('img', {name: /Compressed Portrait/});
  await expect(photo).toBeVisible();
  await expect(page.getByRole('link', {name: /Download Portrait/})).toHaveAttribute('href', (await photo.getAttribute('src'))!);
  await page.getByRole('button', {name: 'All files'}).click();
  await expect(page.getByRole('button', {name: /Inspect image/})).toHaveCount(3);
  await expect(page.getByRole('button', {name: 'Download All (3)'})).toBeEnabled();
});

test('Open file recognizes photos and documents and preserves the source in the chosen tool', async ({page}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const input = page.getByLabel('Choose a file to inspect');
  await input.setInputFiles('src/assets/alpenglow.webp');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('1600 × 1000 px');
  await dialog.getByRole('button', {name: /Profile photo/}).click();
  await expect(page.getByRole('heading', {name: 'alpenglow.webp'})).toBeVisible();
  await expect(page.getByLabel('Limit (KB)')).toHaveValue('100');
  await page.getByLabel('Back to Home').click();
  await input.setInputFiles('src/assets/fieldnotes.pdf');
  await expect(dialog).toContainText('PDF · 3 pages');
  await dialog.getByRole('button', {name: 'Extract pages'}).click();
  await expect(page.getByLabel(/Pages to extract/)).toHaveValue('1-3');
});
