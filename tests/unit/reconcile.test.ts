import { describe, expect, it } from 'vitest';
import {
  applyOptimisticStatus,
  filterActive,
  reconcileSnapshot,
} from '../../src/domain/reconcile.js';
import type { TodoItem } from '../../src/types.js';

const items = (rows: Array<[string, string, 'needs_action' | 'completed']>): TodoItem[] =>
  rows.map(([uid, summary, status]) => ({ uid, summary, status }));

describe('reconcileSnapshot', () => {
  it('returns server items when no pending mutations', () => {
    const server = items([['1', 'Milk', 'needs_action']]);
    expect(reconcileSnapshot(server, [], 1)).toEqual(server);
  });

  it('applies optimistic completion until server confirms', () => {
    const server = items([
      ['1', 'Milk', 'needs_action'],
      ['2', 'Eggs', 'needs_action'],
    ]);
    const result = reconcileSnapshot(
      server,
      [{ uid: '1', expectedStatus: 'completed', generation: 1 }],
      1,
    );
    expect(result.find((i) => i.uid === '1')?.status).toBe('completed');
    expect(result.find((i) => i.uid === '2')?.status).toBe('needs_action');
  });

  it('ignores pending mutations from a previous generation', () => {
    const server = items([['1', 'Milk', 'needs_action']]);
    const result = reconcileSnapshot(
      server,
      [{ uid: '1', expectedStatus: 'completed', generation: 1 }],
      2,
    );
    expect(result.find((i) => i.uid === '1')?.status).toBe('needs_action');
  });
});

describe('filterActive / optimistic helpers', () => {
  it('hides completed when hide_completed is true', () => {
    const list = items([
      ['1', 'Milk', 'needs_action'],
      ['2', 'Eggs', 'completed'],
    ]);
    expect(filterActive(list, true).map((i) => i.uid)).toEqual(['1']);
  });

  it('applyOptimisticStatus updates by uid only', () => {
    const list = items([
      ['1', 'Milk', 'needs_action'],
      ['2', 'Milk', 'needs_action'],
    ]);
    const next = applyOptimisticStatus(list, '2', 'completed');
    expect(next[0]?.status).toBe('needs_action');
    expect(next[1]?.status).toBe('completed');
  });
});
