import { describe, expect, it } from 'vitest';
import { formatBytes } from '../../src/utils';

describe('formatBytes', () => {
  it('returns "0 B" for zero, negative, and non-finite inputs', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(-128)).toBe('0 B');
    expect(formatBytes(Number.NaN)).toBe('0 B');
    expect(formatBytes(Number.POSITIVE_INFINITY)).toBe('0 B');
    expect(formatBytes(Number.NEGATIVE_INFINITY)).toBe('0 B');
  });

  it('returns "< 1 B" for fractional positive byte counts below 1', () => {
    expect(formatBytes(0.01)).toBe('< 1 B');
    expect(formatBytes(0.5)).toBe('< 1 B');
    expect(formatBytes(0.99)).toBe('< 1 B');
  });

  it('formats using decimal 1000-byte units consistently', () => {
    expect(formatBytes(1)).toBe('1 B');
    expect(formatBytes(999)).toBe('999 B');
    expect(formatBytes(1000)).toBe('1 KB');
    expect(formatBytes(1500)).toBe('1.5 KB');
    expect(formatBytes(1_000_000)).toBe('1 MB');
    expect(formatBytes(2_550_000)).toBe('2.55 MB');
    expect(formatBytes(1_000_000_000)).toBe('1 GB');
    expect(formatBytes(1_000_000_000_000)).toBe('1 TB');
  });
});
