import { afterEach, describe, expect, it, vi } from 'vitest';
import { parsePlan, presets, readRecipe, storeRecipe } from '../../src/workflowState';
import { favoriteLimit, saveLimit } from '../../src/preferences';
import { detailArea, previewPSNR, suggestedSample, type Sample } from '../../src/detailSamples';

afterEach(() => vi.unstubAllGlobals());

describe('image workflow settings', () => {
  it('bounds local and AI plans by pixel count and rejects invalid fields', () => {
    for (const preset of Object.values(presets)) expect(parsePlan(preset)).toEqual(preset);
    for (const value of [
      { width: 0 }, { width: '500' }, { height: 300.1 }, { width: 16001, height: 10 },
      { width: 8000, height: 3000 }, { targetKB: -1 }, { targetKB: 10001 }, { targetKB: Infinity },
      { targetKB: 1.2 }, { mode: 'unknown' }, { outputFormat: 'gif' },
    ]) expect(parsePlan({ ...presets.Square, ...value })).toBeNull();
    expect(parsePlan({})).toBeNull();
    expect(parsePlan(null)).toBeNull();
  });
  it('persists only known settings and tolerates unavailable storage', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });
    const extra = { ...presets.Banner, file: 'private.png', source: 'data:abc' };
    expect(storeRecipe(extra)).toBe(true);
    expect(readRecipe()).toEqual(presets.Banner);
    expect(storage.get('perfectbyte:workflow')).toEqual(JSON.stringify(presets.Banner));
    saveLimit(50);
    expect(favoriteLimit()).toBe(50);
    saveLimit(undefined);
    expect(favoriteLimit()).toBeUndefined();
    storage.set('perfectbyte:workflow', 'bad json');
    expect(readRecipe()).toBeNull();
    storeRecipe(null);
    expect(storage.size).toBe(0);
    vi.stubGlobal('localStorage', undefined);
    expect(storeRecipe(presets.Square)).toBe(false);
    expect(favoriteLimit()).toBeUndefined();
  });
});

describe('preview quality guide', () => {
  it('measures RGB error in decibels', () => {
    const black = new Uint8ClampedArray([0,0,0,255]);
    expect(previewPSNR(black, black)).toBe(Infinity);
    expect(previewPSNR(black, new Uint8ClampedArray([255,255,255,255]))).toBe(0);
    expect(previewPSNR(black, new Uint8ClampedArray([1,1,1,255]))).toBeCloseTo(48.13);
  });
  it('requires both the actual size limit and the quality threshold', () => {
    const version = (kb: number, size: number, score: number) => ({ kb, file: { size }, score }) as Sample;
    const misses = [version(25, 23000, 33), version(50, 50001, 40)];
    expect(suggestedSample(misses)).toBeUndefined();
    const best = version(200, 82000, 36);
    expect(suggestedSample([...misses, version(100, 99000, 34), best])).toBe(best);
  });
});


it('keeps linked detail crops in bounds at the edges and for tiny images', () => {
  expect(detailArea({x:1, y:0}, 1600, 1000, 80)).toEqual({x:1520, y:0, width:80, height:44});
  expect(detailArea({x:0, y:1}, 5, 2, 80)).toEqual({x:0, y:0, width:5, height:2});
});
