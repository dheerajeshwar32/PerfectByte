import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function makeSizedBuffer(size: number, fill = 1): ArrayBuffer {
  const safeSize = Math.max(16, Math.round(size));
  const bytes = new Uint8Array(safeSize);
  bytes.fill(fill);
  return bytes.buffer;
}

vi.mock('@jsquash/webp', () => ({
  encode: vi.fn(async (imageData: ImageData, opts?: { quality?: number }) => {
    const q = opts?.quality ?? 80;
    const pixels = imageData.width * imageData.height;
    return makeSizedBuffer((pixels * q) / 50, 0x57);
  }),
}));

vi.mock('@jsquash/jpeg', () => ({
  encode: vi.fn(async (imageData: ImageData, opts?: { quality?: number }) => {
    const q = opts?.quality ?? 80;
    const pixels = imageData.width * imageData.height;
    return makeSizedBuffer((pixels * q) / 40, 0x4a);
  }),
}));

vi.mock('@jsquash/png', () => ({
  encode: vi.fn(async (imageData: ImageData) => {
    const pixels = imageData.width * imageData.height;
    return makeSizedBuffer(pixels * 1.5, 0x50);
  }),
}));

vi.mock('@jsquash/avif', () => ({
  encode: vi.fn(async (imageData: ImageData, opts?: { quality?: number }) => {
    const q = opts?.quality ?? 80;
    const pixels = imageData.width * imageData.height;
    return makeSizedBuffer((pixels * q) / 60, 0x41);
  }),
}));

import { encode as encodeJpegMock } from '@jsquash/jpeg';
import { encode as encodeWebpMock } from '@jsquash/webp';
import {
  compressImageBulk,
  compressImageToTarget,
  convertImageFormat,
  resizeImage,
} from '../../src/compressionService';

interface MockBitmapConfig {
  width: number;
  height: number;
  hasAlpha?: boolean;
}

let nextBitmapConfig: MockBitmapConfig = { width: 200, height: 100, hasAlpha: false };

describe('compressionService', () => {
  beforeEach(() => {
    nextBitmapConfig = { width: 200, height: 100, hasAlpha: false };

    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({
        width: nextBitmapConfig.width,
        height: nextBitmapConfig.height,
        close: vi.fn(),
      }))
    );

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement
    ) {
      let lastFillStyle = '';
      let filledRect = false;

      return {
        imageSmoothingEnabled: true,
        imageSmoothingQuality: 'high',
        set fillStyle(val: string) {
          lastFillStyle = val;
        },
        get fillStyle() {
          return lastFillStyle;
        },
        fillRect: vi.fn(() => {
          filledRect = true;
        }),
        drawImage: vi.fn(),
        getImageData: vi.fn((_x: number, _y: number, w: number, h: number) => {
          const data = new Uint8ClampedArray(w * h * 4);
          data.fill(255);
          if (nextBitmapConfig.hasAlpha && !filledRect) {
            data[3] = 120;
          }
          return { width: w, height: h, data } as unknown as ImageData;
        }),
      } as unknown as CanvasRenderingContext2D;
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('preserves a file untouched when already under target and strictFormat is false', async () => {
    const file = new File([new Uint8Array(1200)], 'photo.png', { type: 'image/png' });
    const result = await compressImageToTarget(file, 5000, {
      outputFormat: 'webp',
      strictFormat: false,
    });

    expect(result.isAlreadyUnderTarget).toBe(true);
    expect(result.isUnderTarget).toBe(true);
    expect(result.iterations).toBe(0);
    expect(result.blob).toBe(file);
    expect(result.extension).toBe('png');
    expect(encodeWebpMock).not.toHaveBeenCalled();
  });

  it('re-encodes when strictFormat is true and source format differs (Exam/Portal .JPG mode)', async () => {
    nextBitmapConfig = { width: 100, height: 100, hasAlpha: true };
    const file = new File([new Uint8Array(1500)], 'signature.png', { type: 'image/png' });

    const result = await compressImageToTarget(file, 10_000, {
      outputFormat: 'jpeg',
      strictFormat: true,
    });

    expect(result.isAlreadyUnderTarget).toBe(false);
    expect(result.outputFormat).toBe('jpeg');
    expect(result.mimeType).toBe('image/jpeg');
    expect(result.extension).toBe('jpg');
    expect(result.isUnderTarget).toBe(true);
    expect(result.iterations).toBeGreaterThanOrEqual(1);
    expect(encodeJpegMock).toHaveBeenCalled();
  });

  it('converges under target in Stage 1 quality search when achievable at full scale', async () => {
    nextBitmapConfig = { width: 100, height: 100 }; // 10,000 pixels -> q=55 => 11,000 B; q=20 => 4,000 B
    const bigFile = new File([new Uint8Array(30_000)], 'large.png', { type: 'image/png' });

    const progressMessages: string[] = [];
    const result = await compressImageToTarget(bigFile, 8000, {
      outputFormat: 'webp',
      onProgress: (msg) => progressMessages.push(msg),
    });

    expect(result.isUnderTarget).toBe(true);
    expect(result.blob.size).toBeLessThanOrEqual(8000);
    expect(result.scale).toBe(1.0);
    expect(result.width).toBe(100);
    expect(result.height).toBe(100);
    expect(progressMessages.length).toBeGreaterThan(0);
  });

  it('falls back to Stage 2 proportional downscaling when q=15 full-res exceeds target', async () => {
    nextBitmapConfig = { width: 400, height: 200 }; // 80,000 px -> q=15 full res = 24,000 B > 12,000 B
    const bigFile = new File([new Uint8Array(50_000)], 'huge.jpg', { type: 'image/jpeg' });

    const result = await compressImageToTarget(bigFile, 12_000, {
      outputFormat: 'webp',
    });

    expect(result.isUnderTarget).toBe(true);
    expect(result.blob.size).toBeLessThanOrEqual(12_000);
    expect(result.scale).toBeLessThan(1.0);
    expect(result.width).toBeLessThan(400);
    expect(result.height).toBeLessThan(200);
  });

  it('rejects with AbortError when passed an aborted AbortSignal', async () => {
    const controller = new AbortController();
    controller.abort();
    const file = new File([new Uint8Array(20_000)], 'abort.png', { type: 'image/png' });

    await expect(
      compressImageToTarget(file, 5000, { signal: controller.signal })
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('honors targetFormat and optProfile in compressImageBulk', async () => {
    nextBitmapConfig = { width: 120, height: 80, hasAlpha: true };
    const pngFile = new File([new Uint8Array(5000)], 'graphic.png', { type: 'image/png' });

    const autoAlpha = await compressImageBulk(pngFile, 'auto', 'visually_lossless');
    expect(autoAlpha.format).toBe('webp');
    expect(autoAlpha.mimeType).toBe('image/webp');
    expect(autoAlpha.extension).toBe('webp');

    const forcedJpeg = await compressImageBulk(pngFile, 'jpeg', 'max_savings');
    expect(forcedJpeg.format).toBe('jpeg');
    expect(forcedJpeg.mimeType).toBe('image/jpeg');
    expect(forcedJpeg.extension).toBe('jpg');
    expect(encodeJpegMock).toHaveBeenLastCalledWith(expect.anything(), { quality: 68 });
  });

  it('converts across webp, jpeg, png, and avif with accurate metadata', async () => {
    const src = new File([new Uint8Array(2000)], 'sample.png', { type: 'image/png' });

    const webp = await convertImageFormat(src, 'webp', 85);
    expect(webp.mimeType).toBe('image/webp');
    expect(webp.extension).toBe('webp');
    expect(webp.width).toBe(200);
    expect(webp.height).toBe(100);

    const png = await convertImageFormat(src, 'png', 100);
    expect(png.mimeType).toBe('image/png');
    expect(png.extension).toBe('png');

    const avif = await convertImageFormat(src, 'avif', 75);
    expect(avif.mimeType).toBe('image/avif');
    expect(avif.extension).toBe('avif');
  });

  it('resizes proportionally when maintainAspect is enabled and clamps bounds', async () => {
    nextBitmapConfig = { width: 800, height: 400 };
    const src = new File([new Uint8Array(2000)], 'banner.jpg', { type: 'image/jpeg' });

    const proportional = await resizeImage(src, { width: 400, maintainAspect: true });
    expect(proportional.width).toBe(400);
    expect(proportional.height).toBe(200);
    expect(proportional.extension).toBe('jpg');

    const stretched = await resizeImage(src, {
      width: 300,
      height: 300,
      maintainAspect: false,
      outputFormat: 'png',
    });
    expect(stretched.width).toBe(300);
    expect(stretched.height).toBe(300);
    expect(stretched.extension).toBe('png');

    const clamped = await resizeImage(src, { width: 50_000, height: 100 });
    expect(clamped.width).toBe(16_000);
  });
});
