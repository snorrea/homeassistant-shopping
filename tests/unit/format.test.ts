import { describe, expect, it } from 'vitest';
import {
  addedCountMessage,
  importStoppedMessage,
  interruptedImportMessage,
  pluralize,
} from '../../src/util/format.js';

describe('format', () => {
  it('pluralizes and formats import messages', () => {
    expect(pluralize(1, 'item')).toBe('item');
    expect(pluralize(2, 'item')).toBe('items');
    expect(addedCountMessage(1)).toBe('Added 1 item.');
    expect(interruptedImportMessage(0)).toBe('Import interrupted.');
    expect(interruptedImportMessage(2)).toMatch(/2 confirmed adds/);
    expect(importStoppedMessage(1, 3, 'network')).toMatch(/1 of 3: network/);
  });
});
