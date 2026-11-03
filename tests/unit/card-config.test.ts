import { describe, expect, it } from 'vitest';
import {
  cardTitle,
  isTodoEntityId,
  normalizeCardConfig,
  stubCardConfig,
} from '../../src/domain/card-config.js';

describe('card-config', () => {
  it('normalizes a valid config', () => {
    expect(normalizeCardConfig({ entity: 'todo.shopping_list', title: 'Groceries' })).toEqual({
      entity: 'todo.shopping_list',
      title: 'Groceries',
    });
  });

  it('recognizes todo entity ids', () => {
    expect(isTodoEntityId('todo.shopping_list')).toBe(true);
    expect(isTodoEntityId('sensor.temp')).toBe(false);
  });

  it('rejects non-todo entities', () => {
    expect(() => normalizeCardConfig({ entity: 'sensor.temp' })).toThrow(/todo/i);
  });

  it('uses default title for stub and empty title', () => {
    expect(stubCardConfig().title).toBe('Add to list');
    expect(cardTitle({ entity: 'todo.x', title: '  ' })).toBe('Add to list');
    expect(cardTitle({ entity: 'todo.x', title: 'Shop' })).toBe('Shop');
  });
});
