import { MAX_IMPORT_ITEMS, MAX_ITEM_CHARS, MAX_PASTE_CHARS } from '../types.js';

export interface ParseLimits {
  maxItems?: number;
  maxChars?: number;
  maxItemChars?: number;
}

export interface ParseError {
  code: 'empty' | 'too_large' | 'too_many_items' | 'item_too_long';
  message: string;
  details?: { index?: number; length?: number; limit?: number };
}

export interface ParseSuccess {
  ok: true;
  items: string[];
  errors: ParseError[];
}

export interface ParseFailure {
  ok: false;
  items: string[];
  errors: ParseError[];
}

export type ParseResult = ParseSuccess | ParseFailure;

export interface DedupeOptions {
  existingIncomplete: Iterable<string>;
  allowDuplicates?: boolean;
}

export interface DedupeResult {
  selected: string[];
  skippedDuplicates: string[];
  skippedCount: number;
}

const LIST_MARKER =
  /^(?:[-*•]\s+(?:\[[ xX]\]\s+)?|\d+[.)]\s+)/u;

/** Bare markers with no item text (e.g. `-` or `1.`) are ignored. */
const MARKER_ONLY = /^(?:[-*•](?:\s*\[[ xX]\])?|\d+[.)])\s*$/u;

const HEADING = /^#{1,6}\s+/u;
const FENCE = /^```/;

/** Normalize newlines and split into lines preserving order. */
export function splitLines(raw: string): string[] {
  return raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
}

/** Strip one leading list marker; leave quantity/text intact. Trim leading whitespace/tabs first. */
export function stripListMarker(line: string): string {
  return line.trimStart().replace(LIST_MARKER, '');
}

export function isIgnorableLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (HEADING.test(trimmed)) return true;
  if (FENCE.test(trimmed)) return true;
  if (MARKER_ONLY.test(trimmed)) return true;
  return false;
}

/** Comparison key: NFKC + lowercase + collapse whitespace. Display text is never altered. */
export function normalizeForCompare(value: string): string {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Pure multiline grocery parser.
 * Preserves display spelling; does not split on commas/and; ignores headings/fences/blanks.
 */
export function parseGroceryList(raw: string, limits: ParseLimits = {}): ParseResult {
  const maxChars = limits.maxChars ?? MAX_PASTE_CHARS;
  const maxItems = limits.maxItems ?? MAX_IMPORT_ITEMS;
  const maxItemChars = limits.maxItemChars ?? MAX_ITEM_CHARS;
  const errors: ParseError[] = [];

  if (raw.length > maxChars) {
    return {
      ok: false,
      items: [],
      errors: [
        {
          code: 'too_large',
          message: `Paste exceeds the ${maxChars.toLocaleString()}-character limit.`,
          details: { length: raw.length, limit: maxChars },
        },
      ],
    };
  }

  const items: string[] = [];
  for (const line of splitLines(raw)) {
    if (isIgnorableLine(line)) continue;
    const candidate = stripListMarker(line).trim();
    if (!candidate) continue;
    items.push(candidate);
  }

  if (items.length === 0) {
    return {
      ok: false,
      items: [],
      errors: [
        {
          code: 'empty',
          message: 'No shopping items found. Paste one item per line.',
        },
      ],
    };
  }

  if (items.length > maxItems) {
    return {
      ok: false,
      items,
      errors: [
        {
          code: 'too_many_items',
          message: `Too many items (${items.length}). Maximum is ${maxItems} per import.`,
          details: { length: items.length, limit: maxItems },
        },
      ],
    };
  }

  items.forEach((item, index) => {
    if (item.length > maxItemChars) {
      errors.push({
        code: 'item_too_long',
        message: `Item ${index + 1} exceeds ${maxItemChars} characters.`,
        details: { index, length: item.length, limit: maxItemChars },
      });
    }
  });

  if (errors.length > 0) {
    return { ok: false, items, errors };
  }

  return { ok: true, items, errors: [] };
}

/**
 * Deduplicate against incomplete list items and within the paste.
 * Completed items are intentionally not treated as duplicates (buy-again).
 */
export function dedupeCandidates(
  candidates: string[],
  options: DedupeOptions,
): DedupeResult {
  if (options.allowDuplicates) {
    return { selected: [...candidates], skippedDuplicates: [], skippedCount: 0 };
  }

  const existing = new Set(
    [...options.existingIncomplete].map((s) => normalizeForCompare(s)),
  );
  const seen = new Set<string>();
  const selected: string[] = [];
  const skippedDuplicates: string[] = [];

  for (const candidate of candidates) {
    const key = normalizeForCompare(candidate);
    if (existing.has(key) || seen.has(key)) {
      skippedDuplicates.push(candidate);
      continue;
    }
    seen.add(key);
    selected.push(candidate);
  }

  return {
    selected,
    skippedDuplicates,
    skippedCount: skippedDuplicates.length,
  };
}
