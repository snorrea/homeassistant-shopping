import { messages } from '../../src/i18n.js';
import { describe, expect, it } from 'vitest';
import {
  addedCountMessage,
  importStoppedMessage,
  interruptedImportMessage,
} from '../../src/util/format.js';

describe('format', () => {
  it('uses Icelandic singular forms for 21 but not 11', () => {
    const t = messages('is');
    expect(t.selection(11)).toBe('Bæta við 11 vörum');
    expect(t.selection(21)).toBe('Bæta við 21 vöru');
    expect(addedCountMessage(21, 11, t)).toBe(
      'Bætti við 21 vöru. Sleppti 11 vörum sem voru þegar á listanum.',
    );
  });

  it('pluralizes and formats import messages', () => {
    expect(addedCountMessage(2, 1)).toBe('Added 2 items. Skipped 1 duplicate already on the list.');
    expect(addedCountMessage(1)).toBe('Added 1 item.');
    expect(interruptedImportMessage(0)).toBe('Import interrupted.');
    expect(interruptedImportMessage(2)).toMatch(/2 confirmed adds/);
    expect(importStoppedMessage(1, 3, 'network')).toMatch(/1 of 3: network/);
  });
});
