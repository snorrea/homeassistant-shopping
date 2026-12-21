import { describe, expect, it, vi } from 'vitest';
import { runSequentialImport } from '../../src/domain/run-import.js';

describe('runSequentialImport', () => {
  it('adds all items when nothing is stale', async () => {
    const addItem = vi.fn(async () => undefined);
    const onProgress = vi.fn();
    const result = await runSequentialImport(['A', 'B'], {
      addItem,
      isStale: () => false,
      onProgress,
    });
    expect(result).toEqual({ status: 'ok', confirmed: 2, skipped: 0 });
    expect(addItem).toHaveBeenCalledTimes(2);
  });

  it('stops with failed remaining on error', async () => {
    const addItem = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('network'));
    const result = await runSequentialImport(['A', 'B', 'C'], {
      addItem,
      isStale: () => false,
      onProgress: () => undefined,
    });
    expect(result.status).toBe('failed');
    if (result.status === 'failed') {
      expect(result.confirmed).toBe(1);
      expect(result.failed).toEqual(['B', 'C']);
      expect(result.error).toEqual(new Error('network'));
    }
  });

  it('reports stale mid-run', async () => {
    let calls = 0;
    const result = await runSequentialImport(['A', 'B'], {
      addItem: async () => {
        calls += 1;
      },
      isStale: () => calls >= 1,
      onProgress: () => undefined,
    });
    expect(result.status).toBe('stale');
    if (result.status === 'stale') {
      expect(result.confirmed).toBe(1);
      expect(result.remaining).toEqual(['B']);
    }
  });
});
