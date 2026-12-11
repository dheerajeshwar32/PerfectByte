import { beforeEach, describe, expect, it } from 'vitest';
import {
  addHistoryEntry,
  clearHistory,
  getHistory,
  getHistoryStats,
  removeHistoryEntry,
} from '../../src/historyService';

const HISTORY_KEY = 'perfectbyte:history';

describe('historyService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns empty list and zero stats when storage is empty', () => {
    expect(getHistory()).toEqual([]);
    expect(getHistoryStats()).toEqual({
      totalOriginal: 0,
      totalCompressed: 0,
      count: 0,
    });
  });

  it('adds entries most-recent-first and computes aggregate stats', () => {
    addHistoryEntry({ fileName: 'first.png', originalSize: 5000, compressedSize: 1200 });
    addHistoryEntry({ fileName: 'second.jpg', originalSize: 8000, compressedSize: 2000 });

    const history = getHistory();
    expect(history).toHaveLength(2);
    expect(history[0].fileName).toBe('second.jpg');
    expect(history[1].fileName).toBe('first.png');
    expect(typeof history[0].id).toBe('string');
    expect(typeof history[0].timestamp).toBe('number');

    expect(getHistoryStats()).toEqual({
      totalOriginal: 13000,
      totalCompressed: 3200,
      count: 2,
    });
  });

  it('caps stored entries at 50', () => {
    for (let i = 1; i <= 55; i++) {
      addHistoryEntry({ fileName: `file-${i}.webp`, originalSize: 1000, compressedSize: 400 });
    }

    const history = getHistory();
    expect(history).toHaveLength(50);
    expect(history[0].fileName).toBe('file-55.webp');
    expect(history[49].fileName).toBe('file-6.webp');
  });

  it('clears saved entries and tolerates malformed storage JSON', () => {
    localStorage.setItem(HISTORY_KEY, '{not-valid-json');
    expect(getHistory()).toEqual([]);

    addHistoryEntry({ fileName: 'keep.webp', originalSize: 2000, compressedSize: 500, tool: 'Convert' });
    addHistoryEntry({ fileName: 'drop.png', originalSize: 4000, compressedSize: 1000, tool: 'Bulk' });
    const list = getHistory();
    expect(list).toHaveLength(2);
    expect(list[1].tool).toBe('Convert');

    removeHistoryEntry(list[0].id);
    expect(getHistory()).toHaveLength(1);
    expect(getHistory()[0].fileName).toBe('keep.webp');

    clearHistory();
    expect(getHistory()).toEqual([]);
  });
});
