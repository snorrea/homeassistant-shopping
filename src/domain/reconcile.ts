import type { TodoItem, TodoItemStatus } from '../types.js';

export interface PendingMutation {
  uid: string;
  expectedStatus: TodoItemStatus;
  generation: number;
}

export interface ListViewModel {
  items: TodoItem[];
  generation: number;
}

/** Prefer UID identity; fall back to summary+index only for display keys. */
export function itemKey(item: TodoItem, index: number): string {
  return item.uid ?? `summary:${item.summary}:${index}`;
}

export function isActive(item: TodoItem): boolean {
  return item.status !== 'completed';
}

/** Incomplete first, then completed; preserve relative order within each group. */
export function orderVisible(items: TodoItem[]): TodoItem[] {
  const incomplete: TodoItem[] = [];
  const completed: TodoItem[] = [];
  for (const item of items) {
    if (item.status === 'completed') completed.push(item);
    else incomplete.push(item);
  }
  return [...incomplete, ...completed];
}

export function filterActive(items: TodoItem[], hideCompleted = false): TodoItem[] {
  const filtered = hideCompleted ? items.filter(isActive) : [...items];
  return orderVisible(filtered);
}

/**
 * Apply an authoritative server snapshot while honouring in-flight optimistic hides.
 * Once mutations settle (or generation advances past them), server state wins.
 */
export function reconcileSnapshot(
  serverItems: TodoItem[],
  pending: PendingMutation[],
  generation: number,
): TodoItem[] {
  // Strict equality: prior-generation pending must not affect a new entity/load.
  const activePending = pending.filter((p) => p.generation === generation);
  if (activePending.length === 0) {
    return serverItems.map((item) => ({ ...item }));
  }

  const byUid = new Map(
    activePending.filter((p) => p.uid).map((p) => [p.uid, p] as const),
  );

  return serverItems.map((item) => {
    if (!item.uid) return { ...item };
    const pendingMut = byUid.get(item.uid);
    if (!pendingMut) return { ...item };
    // Optimistic completion: treat as completed locally until server confirms or fails.
    if (pendingMut.expectedStatus === 'completed' && item.status === 'needs_action') {
      return { ...item, status: 'completed' };
    }
    if (pendingMut.expectedStatus === 'needs_action' && item.status === 'completed') {
      return { ...item, status: 'needs_action' };
    }
    return { ...item };
  });
}

export function applyOptimisticStatus(
  items: TodoItem[],
  uid: string,
  status: TodoItemStatus,
): TodoItem[] {
  return items.map((item) => (item.uid === uid ? { ...item, status } : item));
}

export function findByUid(items: TodoItem[], uid: string): TodoItem | undefined {
  return items.find((item) => item.uid === uid);
}
