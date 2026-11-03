import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  dedupeCandidates,
  normalizeForCompare,
  parseGroceryList,
} from '../../src/domain/parse-list.js';

const fixtureDir = resolve(import.meta.dirname, '../../fixtures');

describe('parseGroceryList', () => {
  it('parses the ChatGPT groceries fixture contract', () => {
    const input = readFileSync(resolve(fixtureDir, 'chatgpt-groceries.md'), 'utf8');
    const expected = JSON.parse(
      readFileSync(resolve(fixtureDir, 'expected-parser-output.json'), 'utf8'),
    ) as { expectedItems: string[] };

    const result = parseGroceryList(input);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.items).toEqual(expected.expectedItems);
    }
  });

  it('parses plain newlines', () => {
    const result = parseGroceryList('Milk\nEggs\nBread');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.items).toEqual(['Milk', 'Eggs', 'Bread']);
  });

  it('strips bullets, checkboxes and numbered markers', () => {
    const result = parseGroceryList(
      '- [ ] 2 liters milk\n* Eggs\n• Apples\n- [x] Bread\n1. Olive oil\n2) 400 g beans',
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.items).toEqual([
        '2 liters milk',
        'Eggs',
        'Apples',
        'Bread',
        'Olive oil',
        '400 g beans',
      ]);
    }
  });

  it('ignores headings, fences and blanks; preserves commas and accents', () => {
    const result = parseGroceryList(
      '## Groceries\n\n```\n```\n1 tin tomatoes, chopped\nSalt and pepper\nCrème fraîche\n',
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.items).toEqual([
        '1 tin tomatoes, chopped',
        'Salt and pepper',
        'Crème fraîche',
      ]);
    }
  });

  it('normalizes CRLF and trims without rewriting display text', () => {
    const result = parseGroceryList('  Milk  \r\n\tEggs\rBread  ');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.items).toEqual(['Milk', 'Eggs', 'Bread']);
  });

  it('strips indented and tab-prefixed list markers', () => {
    const result = parseGroceryList('  - Milk\n\t* Eggs\n    1. Bread\n-\n1.\n');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.items).toEqual(['Milk', 'Eggs', 'Bread']);
  });

  it('rejects empty input', () => {
    const result = parseGroceryList('## Only heading\n\n```\n```\n');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]?.code).toBe('empty');
  });

  it('rejects oversized paste', () => {
    const result = parseGroceryList('x'.repeat(20_001));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]?.code).toBe('too_large');
  });

  it('rejects more than 100 candidates', () => {
    const result = parseGroceryList(
      Array.from({ length: 101 }, (_, i) => `Item ${i}`).join('\n'),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]?.code).toBe('too_many_items');
  });

  it('flags items over 200 characters', () => {
    const long = 'a'.repeat(201);
    const result = parseGroceryList(`Milk\n${long}`);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((e) => e.code === 'item_too_long')).toBe(true);
  });
});

describe('dedupeCandidates', () => {
  it('skips existing incomplete duplicates case-insensitively', () => {
    const result = dedupeCandidates(['tomatoes', 'Bread'], {
      existingIncomplete: ['Tomatoes'],
    });
    expect(result.selected).toEqual(['Bread']);
    expect(result.skippedCount).toBe(1);
  });

  it('skips repeats inside the paste', () => {
    const result = dedupeCandidates(['Milk', ' milk ', 'MILK'], {
      existingIncomplete: [],
    });
    expect(result.selected).toEqual(['Milk']);
    expect(result.skippedCount).toBe(2);
  });

  it('allows buy-again when only completed exists', () => {
    // Deduper only receives incomplete summaries by design.
    const result = dedupeCandidates(['Milk'], { existingIncomplete: [] });
    expect(result.selected).toEqual(['Milk']);
  });

  it('honours allowDuplicates override', () => {
    const result = dedupeCandidates(['Milk', 'Milk'], {
      existingIncomplete: ['Milk'],
      allowDuplicates: true,
    });
    expect(result.selected).toEqual(['Milk', 'Milk']);
    expect(result.skippedCount).toBe(0);
  });

  it('normalizes unicode for comparison only', () => {
    expect(normalizeForCompare('  Crème   FRAÎCHE ')).toBe(
      normalizeForCompare('crème fraîche'),
    );
  });
});
