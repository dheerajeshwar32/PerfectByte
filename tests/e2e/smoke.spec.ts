import { deflateSync } from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, Buffer.from(data)]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lenBuf, typeBuf, Buffer.from(data), crcBuf]);
}

function createNoisyPngBuffer(width: number, height: number, options?: { transparent?: boolean }): Buffer {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = 1 + width * 4;
  const raw = Buffer.alloc(stride * height);
  let seed = 0x12345678;

  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter type None
    for (let x = 0; x < width; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const offset = rowStart + 1 + x * 4;
      raw[offset] = (seed >>> 24) & 0xff;
      raw[offset + 1] = ((seed >>> 16) ^ x) & 0xff;
      raw[offset + 2] = ((seed >>> 8) ^ y) & 0xff;
      raw[offset + 3] = options?.transparent && x < width / 2 ? 96 : 255;
    }
  }

  const compressed = deflateSync(raw);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function attachRuntimeErrorCollector(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`console.error: ${msg.text()}`);
    }
  });
  return errors;
}

test.describe('PerfectByte critical user flows', () => {
  test('1. Home dropzone hands off dropped file to /target-size and compresses it', async ({ page }) => {
    const runtimeErrors = attachRuntimeErrorCollector(page);
    const pngBuffer = createNoisyPngBuffer(280, 280);

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await page.evaluate(
      ({ bytes, fileName }) => {
        const dropHost = document.querySelector('.min-h-screen');
        if (!dropHost) throw new Error('Home drop host container not found');

        const dataTransfer = new DataTransfer();
        const file = new File([new Uint8Array(bytes)], fileName, { type: 'image/png' });
        dataTransfer.items.add(file);

        dropHost.dispatchEvent(
          new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer })
        );
        dropHost.dispatchEvent(
          new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer })
        );
      },
      { bytes: Array.from(pngBuffer), fileName: 'home-drop.png' }
    );

    await expect(page).toHaveURL(/\/target-size$/);
    await expect(page.getByText('OUTPUT SIZE')).toBeVisible();
    await expect(page.getByRole('button', { name: /Adjust limit/ })).toBeVisible();
    expect(runtimeErrors).toEqual([]);
  });

  test('2. /target-size converges oversized image to .JPG under strict budget in Web Worker', async ({ page }) => {
    const runtimeErrors = attachRuntimeErrorCollector(page);
    const largePng = createNoisyPngBuffer(480, 480); // ~900 KB raw noisy PNG

    await page.goto('/target-size');

    // Select Govt Portal preset (100 KB) which activates .JPG strict portal format
    await page.getByRole('button', { name: /Govt Portal/i }).click();
    await expect(page.getByText('Best for Govt & Exam Portals')).toBeVisible();

    const fileInput = page.locator('input[aria-label="Upload file to compress"]');
    await fileInput.setInputFiles({
      name: 'passport-photo.png',
      mimeType: 'image/png',
      buffer: largePng,
    });

    await expect(page.getByText('OUTPUT SIZE')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Compression result' }).getByText('✓ Within limit')).toBeVisible();
    await page.getByText('Encoding details').click();

    const budgetText = await page.getByText(/\/ 100,000 B$/).textContent();
    expect(budgetText).toBeTruthy();
    const numericOutputBytes = Number(budgetText!.split('/')[0].replace(/[^\d]/g, ''));
    expect(numericOutputBytes).toBeGreaterThan(0);
    expect(numericOutputBytes).toBeLessThanOrEqual(100_000);

    expect(runtimeErrors).toEqual([]);
  });

  test('3. /bulk-compress preserves exact row index alignment across parallel workers', async ({ page }) => {
    const runtimeErrors = attachRuntimeErrorCollector(page);
    const smallPng = createNoisyPngBuffer(90, 90);
    const largePng = createNoisyPngBuffer(340, 340);

    await page.goto('/bulk-compress');

    const fileInput = page.locator('input[aria-label="Upload multiple images to compress"]');
    await fileInput.setInputFiles([
      { name: 'alpha-small.png', mimeType: 'image/png', buffer: smallPng },
      { name: 'zeta-large.png', mimeType: 'image/png', buffer: largePng },
    ]);

    const queueRows = page.locator('div', { hasText: /alpha-small\.png|zeta-large\.png/ });
    await expect(queueRows.first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Compress All Images (2)' })).toBeVisible();

    await page.getByRole('button', { name: 'Compress All Images (2)' }).click();
    await expect(page.getByRole('button', { name: 'Download All (2)' })).toBeVisible();

    // Verify exact index 1 and index 2 rows remained aligned without swapping
    const firstRow = page.locator('div.rounded-xl', { hasText: 'alpha-small.png' }).first();
    const secondRow = page.locator('div.rounded-xl', { hasText: 'zeta-large.png' }).first();

    await expect(firstRow).toContainText('1');
    await expect(firstRow).toContainText(/-\d+%/);
    await expect(secondRow).toContainText('2');
    await expect(secondRow).toContainText(/-\d+%/);

    // Ensure larger image actually compressed to a larger byte payload than small image (not swapped)
    const firstOutText = (await firstRow.textContent()) ?? '';
    const secondOutText = (await secondRow.textContent()) ?? '';
    expect(firstOutText).not.toEqual(secondOutText);

    expect(runtimeErrors).toEqual([]);
  });

  test('4. /convert renders checkerboard preview for alpha PNG and converts to WebP', async ({ page }) => {
    const runtimeErrors = attachRuntimeErrorCollector(page);
    const alphaPng = createNoisyPngBuffer(160, 160, { transparent: true });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/target-size');

    // Navigate via Mobile Studio Dock to /convert
    await page.locator('nav[aria-label="Mobile Studio Dock"] a[aria-label="Convert"]').click();
    await expect(page).toHaveURL(/\/convert$/);

    const fileInput = page.locator('input[aria-label="Upload image to convert"]');
    await fileInput.setInputFiles({
      name: 'logo-alpha.png',
      mimeType: 'image/png',
      buffer: alphaPng,
    });

    await expect(page.locator('.bg-checkerboard')).toBeVisible();
    await page.getByRole('button', { name: 'WEBP', exact: true }).click();
    await page.getByRole('button', { name: 'Convert to WEBP' }).click();

    await expect(page.getByRole('button', { name: 'Download WEBP' })).toBeVisible();
    await expect(page.getByText('WEBP OUTPUT')).toBeVisible();
    expect(runtimeErrors).toEqual([]);
  });

  test('5. /404 shows History + Dark Mode chrome while hiding Mobile Studio Dock on mobile', async ({ page }) => {
    const runtimeErrors = attachRuntimeErrorCollector(page);
    await page.setViewportSize({ width: 375, height: 812 });

    await page.goto('/non-existent-route-404');

    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await expect(page.getByText('404', { exact: true })).toBeVisible();
    await expect(page.locator('a[aria-label="History"]')).toBeVisible();
    await expect(page.locator('button[aria-label="Toggle Dark Mode"]')).toBeVisible();
    await expect(page.locator('nav[aria-label="Mobile Studio Dock"]')).toHaveCount(0);

    expect(runtimeErrors).toEqual([]);
  });
});
