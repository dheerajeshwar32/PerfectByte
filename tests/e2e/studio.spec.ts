import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('home keeps keyboard focus and sends options to each tool without submitting AI', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/assistant', route => { requests++; return route.abort(); });
  for (const [steps, choice, path] of [
    [1, 'Best quality', '/bulk-compress'], [2, 'Split & extract', '/pdf-tools'],
    [3, 'Instagram Story', '/resize'], [4, 'AVIF', '/convert'],
    [-1, 'Convert to WebP', '/assistant'], [0, '25 KB', '/target-size'],
  ] as const) {
    await page.goto('/');
    const link = page.locator('a.pb-open-tool');
    await link.focus();
    for (let i = 0; i < Math.abs(steps); i++) {
      await page.keyboard.press(steps > 0 ? 'ArrowRight' : 'ArrowLeft');
      await expect(link).toBeFocused();
    }
    await page.getByRole('button', { name: choice, exact: true }).click();
    await link.press('Enter');
    await expect(page).toHaveURL(path);
    if (path === '/assistant') await expect(page.getByLabel('Your command')).toHaveValue(choice);
    if (path === '/target-size') await expect(page.getByLabel('Target file size scrubber')).toHaveAttribute('aria-valuetext', choice);
    if (path === '/bulk-compress') await expect(page.getByRole('button', { name: /Best Visual Quality/ })).toHaveAttribute('aria-pressed', 'true');
    if (path === '/pdf-tools') await expect(page.getByLabel('Upload PDF file to split')).toBeAttached();
    if (path === '/convert') await expect(page.getByRole('button', { name: choice, exact: true })).toHaveAttribute('aria-pressed', 'true');
    if (path === '/resize') {
      await page.getByLabel('Upload image to resize').setInputFiles('src/assets/alpenglow.webp');
      await expect(page.getByLabel('Target width in pixels')).toHaveValue('1080');
      await expect(page.getByLabel('Target height in pixels')).toHaveValue('1920');
      await expect(page.getByLabel('Crop position')).toBeVisible();
    }
  }
  expect(requests).toBe(0);
});

test('sample uses the real size limit, respects share cancellation and offers 2.5× and pixel views', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', { value: async () => {
      document.body.dataset.share = 'cancelled';
      throw new DOMException('Cancelled', 'AbortError');
    } });
  });
  const downloads: string[] = [];
  page.on('download', item => downloads.push(item.suggestedFilename()));
  await page.goto('/');
  await page.getByLabel('Maximum size').press('ArrowLeft');
  await expect(page.getByLabel('Maximum size')).toHaveAttribute('aria-valuetext', '50 KB');
  await page.getByText('Try sample image').click();
  // This step runs the real multi-pass JPEG encoder on the full sample.
  await expect(page.getByText('50 KB limit', { exact: true })).toBeVisible({ timeout: 90_000 });
  await page.getByLabel('Share file').click();
  await expect(page.locator('body')).toHaveAttribute('data-share', 'cancelled');
  await page.getByLabel('Toggle Magnifier Loupe').click();
  const bounds = await page.getByAltText('Original input').boundingBox();
  const lens = await page.getByAltText('Magnified loupe').boundingBox();
  expect(lens!.width / bounds!.width).toBeCloseTo(2.5);
  expect(lens!.height / bounds!.height).toBeCloseTo(2.5);
  await page.getByText('1:1 pixels').click();
  await page.getByRole('button', { name: 'Original', exact: true }).click();
  await expect(page.getByAltText('Original at actual size')).toHaveCSS('width', '1600px');
  expect(downloads).toEqual([]);
  const [download] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('link', { name: 'Download JPEG' }).click(),
  ]);
  const jpeg = await readFile(await download.path());
  expect(jpeg.length).toBeLessThanOrEqual(50_000);
  expect(jpeg.readUInt16BE(0)).toBe(0xffd8);
});

async function resizePixels(page: Page) {
  await page.getByRole('button', { name: 'Resize Image', exact: true }).click();
  const link = page.locator('a[download]');
  await expect(link).toBeVisible();
  return link.evaluate(async anchor => {
    const img = await createImageBitmap(await (await fetch(anchor.getAttribute('href')!)).blob());
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    img.close();
    const pixel = (x: number, y: number) => Array.from(ctx.getImageData(x, y, 1, 1).data);
    return { size: [canvas.width, canvas.height], top: pixel(15,15), right: pixel(580,300) };
  });
}

test('square crop, fit and stretch export the selected framing and reject invalid dimensions', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/resize');
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 100;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'red';
    ctx.fillRect(0,0,100,100);
    ctx.fillStyle = 'blue';
    ctx.fillRect(100,0,100,100);
    return canvas.toDataURL().split(',')[1];
  });
  await page.getByLabel('Upload image to resize').setInputFiles({
    name: 'framing.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64'),
  });
  const width = page.getByLabel('Target width in pixels');
  await expect(width).toHaveValue('200');
  for (const value of ['-5','16001','1.5','']) {
    await width.fill(value);
    await expect(page.getByRole('button', { name: 'Resize Image', exact: true })).toBeDisabled();
    await expect(page.locator('#dimension-error')).toBeVisible();
  }
  await page.getByRole('button', { name: /Passport Photo/ }).click();
  await page.getByLabel('Crop position').press('Home');
  const frame = await page.locator('.pb-resize-frame').boundingBox();
  expect(frame!.height).toBeCloseTo(frame!.width);
  const red = [255,0,0,255];
  const blue = [0,0,255,255];
  expect(await resizePixels(page)).toEqual({ size:[600,600], top:red, right:red });
  await page.evaluate(() => window.scrollTo(0, 0));
  const dock = await page.getByLabel('Mobile Studio Dock').boundingBox();
  const download = await page.locator('a[download]').boundingBox();
  expect(download!.y + download!.height).toBeLessThan(dock!.y);
  await page.getByLabel('Crop position').press('End');
  expect((await resizePixels(page)).top).toEqual(blue);
  await page.getByRole('button', { name: 'Fit', exact: true }).click();
  expect(await resizePixels(page)).toEqual({ size:[600,600], top:[0,0,0,0], right:blue });
  await page.getByRole('button', { name: 'Stretch', exact: true }).click();
  expect(await resizePixels(page)).toEqual({ size:[600,600], top:red, right:blue });
  // Desktop engines may reserve part of the emulated viewport for a scrollbar.
  const viewport = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth, visible: document.documentElement.clientWidth,
  }));
  expect(viewport.content).toBeLessThanOrEqual(viewport.visible);
});

test('ruler labels have independent hit areas and landscape uploads clear the dock', async ({ page }) => {
  await page.goto('/target-size');
  await expect(page.getByLabel('Target file size scrubber')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 768, 1024, 1200, 1440]) {
    await page.setViewportSize({ width, height: 768 });
    const labels = await page.locator('.pb-ruler-labels button:visible').evaluateAll(nodes =>
      nodes.map(node => { const {left,right} = node.getBoundingClientRect(); return {left,right}; }));
    expect(labels.length).toBeGreaterThanOrEqual(5);
    for (let i = 1; i < labels.length; i++) expect(labels[i].left).toBeGreaterThanOrEqual(labels[i-1].right);
  }
  await page.setViewportSize({ width: 844, height: 390 });
  const button = await page.getByText('Choose file', { exact:true }).boundingBox();
  const dock = await page.getByLabel('Mobile Studio Dock').boundingBox();
  expect(button!.y + button!.height).toBeLessThan(dock!.y);
});

test('converter separates transparent pixels and keeps preview backgrounds out of the JPEG', async ({ page }) => {
  await page.goto('/convert');
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 120;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#5668ff';
    ctx.fillRect(60, 30, 120, 60);
    return canvas.toDataURL().split(',')[1];
  });
  await page.getByLabel('Upload image to convert').setInputFiles({
    name: 'clear.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64'),
  });
  await page.getByRole('button', { name:'JPEG', exact:true }).click();
  await expect(page.getByText('JPEG fills transparent areas with white.')).toBeVisible();
  await page.getByRole('button', { name: 'Convert to JPEG' }).click();
  const result = page.getByAltText('JPEG output');
  await expect(result).toBeVisible();
  await page.mouse.move(0, 0);
  await page.setViewportSize({ width:320, height:568 });
  await page.evaluate(() => window.scrollTo(0, 0));
  const preview = await result.boundingBox();
  const downloadButton = page.getByRole('button', { name:'Download JPEG' });
  const reset = page.getByRole('button', { name:'Start over' });
  const downloadBox = await downloadButton.boundingBox();
  const resetBox = await reset.boundingBox();
  const dock = await page.getByLabel('Mobile Studio Dock').boundingBox();
  expect(preview!.y + preview!.height).toBeLessThan(downloadBox!.y);
  // Measure the row before hover transforms, which may still be settling on resize.
  const row = (el: HTMLElement) => [el.offsetTop, el.offsetHeight];
  expect(await reset.evaluate(row)).toEqual(await downloadButton.evaluate(row));
  expect(resetBox!.y + resetBox!.height).toBeLessThan(dock!.y);
  await page.setViewportSize({ width:1280, height:800 });
  const url = await result.getAttribute('src');
  await page.getByLabel('Dark preview background').click();
  await expect(page.getByLabel('Dark preview background')).toHaveAttribute('aria-pressed','true');
  await expect(result).toHaveCSS('clip-path', /50%/);
  await page.getByText('1:1 pixels').click();
  await expect(page.getByAltText('JPEG at actual size')).toHaveAttribute('src',url!);
  await page.getByRole('button', { name: 'Original', exact:true }).click();
  const alpha = await page.getByAltText('Original at actual size').evaluate(async el => {
    const img = el as HTMLImageElement;
    await img.decode();
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.drawImage(img,0,0);
    return ctx.getImageData(3,3,1,1).data[3];
  });
  expect(alpha).toBe(0);
  const [download] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button', { name: 'Download JPEG' }).click(),
  ]);
  const bytes = await readFile(await download.path());
  const white = await page.evaluate(async base64 => {
    const image = new Image();
    image.src = 'data:image/jpeg;base64,' + base64;
    await image.decode();
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.drawImage(image,0,0);
    return Array.from(ctx.getImageData(3,3,1,1).data);
  }, bytes.toString('base64'));
  expect(white.every(channel => channel >= 250)).toBe(true);
  await page.getByLabel('Quality slider').press('ArrowLeft');
  await expect(page.getByRole('button', { name: 'Download JPEG' })).toHaveCount(0);
});

test('the privacy badge links to details and bulk downloads fit both dock widths', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByLabel('Toggle Dark Mode').click();
  await page.getByRole('link', { name: /On-device processing/ }).click();
  await expect(page).toHaveURL('/privacy');
  await page.goto('/bulk-compress');
  const png = Buffer.from(await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#4954dc';
    context.fillRect(0,0,48,48);
    return canvas.toDataURL().split(',')[1];
  }), 'base64');
  await page.getByLabel('Upload multiple images to compress').setInputFiles(
    ['sky.png', 'land.png'].map(name => ({ name, mimeType: 'image/png', buffer: png }))
  );
  await page.getByRole('button', { name: 'Compress All Images (2)' }).click();
  const save = page.getByRole('button', { name: 'Download All (2)' });
  await expect(save).toBeVisible();
  for (const width of [320,390,1024,1366]) {
    await page.setViewportSize({ width, height: 800 });
    const icon = save.locator('svg');
    await expect(icon).toBeVisible();
    expect(await save.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.clientHeight >= 44)).toBe(true);
    if (width >= 1024) await expect(save.getByText('2 files · ZIP')).toBeVisible();
    else {
      const bounds = await save.boundingBox();
      const dock = await page.getByLabel('Mobile Studio Dock').boundingBox();
      expect(bounds!.y + bounds!.height).toBeLessThan(dock!.y);
    }
  }
});

test('footer reveals the creator only on request and returns keyboard focus', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  const about = footer.getByRole('button', { name: /About me/i });
  const profile = page.getByRole('dialog', { name: 'Nagula Dheeraj Eshwar Prudhvi' });

  for (const [width, height] of [[1366, 820], [390, 844], [320, 660]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(page.getByRole('button', { name: 'Search tools' })).not.toBeInViewport();
    await expect(footer).not.toContainText(/Nagula|Dheeraj|Prudhvi|Designed & built by/i);
    await expect(about).toHaveAccessibleName('About me');
    await expect(footer.locator('a[href^="mailto:"], a[href*="linkedin.com"], .pb-monogram')).toHaveCount(0);
    const before = await footer.boundingBox();
    expect(before!.height).toBeLessThan(width < 800 ? 360 : 260);
    await about.focus();
    await page.keyboard.press('Enter');
    await expect(profile).toBeVisible();
    await expect(profile.getByRole('link', {name: 'LinkedIn'})).toHaveAttribute('href', /^https:\/\/www.linkedin.com\//);
    await expect(profile.getByRole('link', {name: 'GitHub'})).toHaveAttribute('href', 'https://github.com/dheerajeshwar32');
    await expect(profile.getByRole('link', {name: 'Email'})).toHaveAttribute('href', /^mailto:/);
    await expect(profile.getByRole('link', {name: 'Email'})).toBeInViewport({ratio: 0.98});
    expect(await profile.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog', {name:'Quick commands'})).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(about).toBeFocused();
    await expect(footer).not.toContainText(/Nagula|Dheeraj|Prudhvi/i);
    await expect(footer.locator('.pb-contacts')).toHaveCount(0);
    expect((await footer.boundingBox())!.height).toBeCloseTo(before!.height, 0);
    await footer.getByRole('button', {name:'Back to top'}).click();
    await expect(page.getByLabel('PerfectByte home')).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test('theme, footer navigation and empty history work together on a phone', async ({page}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', {name:'Toggle Dark Mode'}).click();
  await expect(page.getByRole('button', {name:'Toggle Dark Mode'})).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.locator('meta[name="theme-color"]').evaluateAll(elements =>
    elements.every(meta => meta.getAttribute('content') === '#080A12'))).toBe(true);
  const footer = page.getByRole('contentinfo');
  await footer.getByRole('button',{ name:/About me/i }).click();
  await page.getByRole('button', {name:'Close About me'}).click();
  await footer.getByRole('link',{name:/Privacy/}).click();
  await expect(page).toHaveURL('/privacy');
  await page.getByRole('link',{name:'History', exact:true}).click();
  await expect(page.getByRole('heading', {name:'No recent files'})).toBeVisible();
  await expect(page.getByText('Net space saved')).toHaveCount(0);
  await expect(page.getByText('Start an image workflow')).toBeVisible();
  await expect(footer.getByRole('link', {name:'Report an issue'})).toHaveAttribute('href', /PerfectByte\/issues$/);
  await page.getByRole('link',{name:'Open Target Size'}).click();
  await expect(page).toHaveURL('/target-size');
});
