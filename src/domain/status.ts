import { messages } from '../i18n.js';
import type { CardLoadState, ImportProgress, TodoItem } from '../types.js';

/** Incomplete item names only — completed entries are buy-again eligible. */
export function incompleteSummaries(items: readonly TodoItem[]): string[] {
  return items.filter((i) => i.status !== 'completed').map((i) => i.summary);
}

export type BannerModel = {
  tone: 'info' | 'warn' | 'error';
  message: string;
  alert?: boolean;
} | null;

export function bannerModel(
  input: {
    loadState: CardLoadState;
    errorMessage: string;
    importProgress: ImportProgress | null;
  },
  t = messages(),
): BannerModel {
  const { loadState, errorMessage, importProgress } = input;

  if (loadState === 'loading') {
    return { tone: 'info', message: t.connecting };
  }
  if (loadState === 'offline') {
    return { tone: 'warn', message: errorMessage };
  }
  if (
    loadState === 'error' ||
    loadState === 'unavailable' ||
    loadState === 'unauthorized' ||
    errorMessage
  ) {
    return { tone: 'error', message: errorMessage, alert: true };
  }
  if (importProgress && importProgress.failed.length > 0) {
    return {
      tone: 'warn',
      message: t.remaining(importProgress.confirmed, importProgress.failed.length),
    };
  }
  return null;
}

export function retryProgress(confirmed: number, leftover: string[]): ImportProgress {
  return {
    current: confirmed,
    total: confirmed + leftover.length,
    confirmed,
    failed: leftover,
  };
}

export function failedImportProgress(
  confirmed: number,
  failed: string[],
  progressIndex: number,
  total: number,
): ImportProgress {
  return {
    ...retryProgress(confirmed, failed),
    current: progressIndex,
    total,
  };
}
