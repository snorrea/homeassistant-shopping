import type { LocalizedMessage } from '../i18n.js';
import { dedupeCandidates, parseGroceryList } from './parse-list.js';

export interface IntakePreview {
  selected: string[];
  skippedCount: number;
  allowDuplicates: boolean;
}

export type IntakePlan =
  | { kind: 'error'; message: LocalizedMessage }
  | { kind: 'import'; items: string[] }
  | { kind: 'preview'; preview: IntakePreview };

/**
 * Decide whether to import immediately or show a preview.
 * Single-item unique adds go straight to import; multi-item / duplicates need preview.
 */
export function planIntake(
  draft: string,
  existingIncomplete: readonly string[],
  allowDuplicates = false,
): IntakePlan {
  const parsed = parseGroceryList(draft);
  if (!parsed.ok) {
    return { kind: 'error', message: (t) => parsed.errors.map((e) => e.message(t)).join(' ') };
  }

  const deduped = dedupeCandidates(parsed.items, {
    existingIncomplete,
    allowDuplicates,
  });

  if (deduped.selected.length === 0 && deduped.skippedCount === 0) {
    return { kind: 'error', message: (t) => t.empty };
  }

  const preview: IntakePreview = {
    selected: deduped.selected,
    skippedCount: deduped.skippedCount,
    allowDuplicates,
  };

  // Fast path: one new unique item — no dialog.
  if (!allowDuplicates && parsed.items.length <= 1 && deduped.selected.length === 1) {
    return { kind: 'import', items: deduped.selected };
  }

  return { kind: 'preview', preview };
}

/** Normalize any non-error plan into preview shape (e.g. when rebuilding the dialog). */
export function toIntakePreview(
  plan: Exclude<IntakePlan, { kind: 'error' }>,
  allowDuplicates: boolean,
): IntakePreview {
  if (plan.kind === 'preview') return plan.preview;
  return {
    selected: plan.items,
    skippedCount: 0,
    allowDuplicates,
  };
}
