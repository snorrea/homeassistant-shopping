import type { ImportProgress } from '../types.js';
import { importStoppedMessage } from '../util/format.js';

export interface RunImportHooks {
  addItem: (summary: string) => Promise<void>;
  /** Return true when the card instance / generation / connection is no longer valid. */
  isStale: () => boolean;
  onProgress: (progress: ImportProgress) => void;
}

export type RunImportResult =
  | { status: 'ok'; confirmed: number }
  | { status: 'stale'; confirmed: number; remaining: string[] }
  | {
      status: 'failed';
      confirmed: number;
      failed: string[];
      message: string;
      progressIndex: number;
      total: number;
    };

function progress(current: number, total: number, confirmed: number): ImportProgress {
  return { current, total, confirmed, failed: [] };
}

/**
 * Sequentially add items. Pure control flow — UI owns draft/banner side effects.
 */
export async function runSequentialImport(
  candidates: readonly string[],
  hooks: RunImportHooks,
): Promise<RunImportResult> {
  if (candidates.length === 0) {
    return { status: 'ok', confirmed: 0 };
  }

  const remaining = [...candidates];
  let confirmed = 0;
  const total = candidates.length;
  const stale = (fromIndex: number): RunImportResult => ({
    status: 'stale',
    confirmed,
    remaining: remaining.slice(fromIndex).filter(Boolean),
  });

  hooks.onProgress(progress(0, total, 0));

  for (let i = 0; i < candidates.length; i++) {
    if (hooks.isStale()) return stale(i);

    hooks.onProgress(progress(i + 1, total, confirmed));

    try {
      await hooks.addItem(candidates[i]!);
      confirmed += 1;
      remaining[i] = '';
      if (hooks.isStale()) return stale(i + 1);
    } catch (err) {
      if (hooks.isStale()) return stale(i);
      const failed = remaining.slice(i).filter(Boolean);
      const detail = err instanceof Error ? err.message : '';
      return {
        status: 'failed',
        confirmed,
        failed,
        message: importStoppedMessage(confirmed, total, detail || undefined),
        progressIndex: i + 1,
        total,
      };
    }
  }

  if (hooks.isStale()) return stale(candidates.length);
  return { status: 'ok', confirmed };
}
