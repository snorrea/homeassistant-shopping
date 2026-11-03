import { describe, expect, it, vi } from 'vitest';
import {
  addItem,
  detectCapabilities,
  listItems,
  removeCompletedItems,
  subscribeItems,
  TodoAdapterError,
  updateItemStatus,
  validateTodoEntity,
} from '../../src/ha/todo-adapter.js';
import { TodoEntityFeature } from '../../src/types.js';
import { createBackend, createFakeHass } from '../helpers/fake-hass.js';

const ENTITY = 'todo.shopping_list';

describe('todo adapter', () => {
  it('validates entity ids and missing entities', () => {
    const hass = createFakeHass(ENTITY, createBackend(), { missingEntity: true });
    expect(validateTodoEntity(hass, 'light.kitchen').ok).toBe(false);
    expect(validateTodoEntity(hass, ENTITY).ok).toBe(false);
    const okHass = createFakeHass(ENTITY, createBackend());
    expect(validateTodoEntity(okHass, ENTITY)).toEqual({ ok: true, entityId: ENTITY });
  });

  it('detects capabilities from supported_features bits', () => {
    const hass = createFakeHass(ENTITY, createBackend(), {
      supportedFeatures: TodoEntityFeature.UPDATE_TODO_ITEM,
    });
    const caps = detectCapabilities(hass, ENTITY);
    expect(caps.canCreate).toBe(false);
    expect(caps.canUpdate).toBe(true);
  });

  it('subscribes, receives snapshots, and unsubscribes', async () => {
    const backend = createBackend([
      { uid: '1', summary: 'Milk', status: 'needs_action' },
    ]);
    const hass = createFakeHass(ENTITY, backend);
    const seen: number[] = [];
    const handle = await subscribeItems(
      hass,
      ENTITY,
      (items) => {
        seen.push(items.length);
      },
      1,
    );
    expect(handle.mode).toBe('subscribe');
    expect(seen[0]).toBe(1);

    backend.items.push({ uid: '2', summary: 'Eggs', status: 'needs_action' });
    for (const sub of backend.subscribers) {
      sub({ items: backend.items });
    }
    expect(seen.at(-1)).toBe(2);

    handle.unsubscribe();
    expect(backend.subscribers).toHaveLength(0);
  });

  it('falls back to list when subscribe is unavailable', async () => {
    const backend = createBackend([
      { uid: '1', summary: 'Milk', status: 'needs_action' },
    ]);
    backend.rejectSubscribe = true;
    const hass = createFakeHass(ENTITY, backend);
    const onItems = vi.fn();
    const handle = await subscribeItems(hass, ENTITY, onItems, 3);
    expect(handle.mode).toBe('fallback');
    expect(onItems).toHaveBeenCalledOnce();
    expect(onItems.mock.calls[0]?.[0][0]?.summary).toBe('Milk');
  });

  it('lists via websocket and get_items fallback', async () => {
    const backend = createBackend([
      { uid: '1', summary: 'Bread', status: 'needs_action' },
    ]);
    const hass = createFakeHass(ENTITY, backend);
    await expect(listItems(hass, ENTITY)).resolves.toEqual([
      { uid: '1', summary: 'Bread', status: 'needs_action' },
    ]);
  });

  it('falls back to get_items with notifyOnError=false and returnResponse=true', async () => {
    const backend = createBackend([
      { uid: '1', summary: 'Butter', status: 'needs_action' },
      { uid: '2', summary: 'Done', status: 'completed' },
    ]);
    backend.rejectListWs = true;
    const hass = createFakeHass(ENTITY, backend);
    // Must request both statuses — HA defaults get_items to needs_action-only.
    await expect(listItems(hass, ENTITY)).resolves.toEqual([
      { uid: '1', summary: 'Butter', status: 'needs_action' },
      { uid: '2', summary: 'Done', status: 'completed' },
    ]);
    expect(backend.lastCallServiceArgs).toEqual([
      'todo',
      'get_items',
      { status: ['needs_action', 'completed'] },
      { entity_id: ENTITY },
      false,
      true,
    ]);
  });

  it('get_items without status filter would omit completed (HA default)', async () => {
    const backend = createBackend([
      { uid: '1', summary: 'Butter', status: 'needs_action' },
      { uid: '2', summary: 'Done', status: 'completed' },
    ]);
    const hass = createFakeHass(ENTITY, backend);
    const payload = (await hass.callService(
      'todo',
      'get_items',
      {},
      { entity_id: ENTITY },
      false,
      true,
    )) as Record<string, { items: Array<{ uid: string }> }>;
    expect(payload[ENTITY]?.items.map((i) => i.uid)).toEqual(['1']);
  });

  it('adds and updates by uid; reports permission errors', async () => {
    const backend = createBackend([{ uid: '1', summary: 'Milk', status: 'needs_action' }]);
    const hass = createFakeHass(ENTITY, backend);
    await addItem(hass, ENTITY, 'Eggs');
    expect(backend.items.some((i) => i.summary === 'Eggs')).toBe(true);

    await updateItemStatus(hass, ENTITY, '1', 'completed');
    expect(backend.items.find((i) => i.uid === '1')?.status).toBe('completed');

    backend.denyWrites = true;
    await expect(addItem(hass, ENTITY, 'Butter')).rejects.toBeInstanceOf(TodoAdapterError);
  });

  it('removes completed items and maps failures', async () => {
    const backend = createBackend([
      { uid: '1', summary: 'Milk', status: 'needs_action' },
      { uid: '2', summary: 'Eggs', status: 'completed' },
    ]);
    const hass = createFakeHass(ENTITY, backend);
    await removeCompletedItems(hass, ENTITY);
    expect(backend.items.map((i) => i.uid)).toEqual(['1']);

    backend.items.push({ uid: '3', summary: 'Done', status: 'completed' });
    backend.failNextRemoveCompleted = true;
    await expect(removeCompletedItems(hass, ENTITY)).rejects.toBeInstanceOf(TodoAdapterError);
    expect(backend.items.some((i) => i.uid === '3')).toBe(true);

    const noDelete = createFakeHass(ENTITY, createBackend(), {
      supportedFeatures:
        TodoEntityFeature.CREATE_TODO_ITEM | TodoEntityFeature.UPDATE_TODO_ITEM,
    });
    await expect(removeCompletedItems(noDelete, ENTITY)).rejects.toMatchObject({
      code: 'unsupported',
    });
  });

  it('classifies HA plain-object unauthorized and not-found rejects', async () => {
    const backend = createBackend([{ uid: '1', summary: 'Milk', status: 'needs_action' }]);
    backend.plainObjectErrors = true;
    backend.denyWrites = true;
    const hass = createFakeHass(ENTITY, backend);
    await expect(addItem(hass, ENTITY, 'Eggs')).rejects.toMatchObject({
      code: 'unauthorized',
    });

    backend.denyWrites = false;
    await expect(updateItemStatus(hass, ENTITY, 'missing', 'completed')).rejects.toMatchObject({
      code: 'mutation_failed',
      message: expect.stringMatching(/no longer on the list/i),
    });
  });

  it('ignores stale generation when caller discards results', async () => {
    const backend = createBackend();
    backend.rejectSubscribe = true;
    const hass = createFakeHass(ENTITY, backend);
    const generations: number[] = [];
    await subscribeItems(
      hass,
      ENTITY,
      (_items, generation) => {
        generations.push(generation);
      },
      42,
    );
    expect(generations).toEqual([42]);
  });

  it('surfaces concurrent-client snapshots without duplicate insertion on add', async () => {
    const backend = createBackend();
    const clientA = createFakeHass(ENTITY, backend);
    const clientB = createFakeHass(ENTITY, backend);
    const snapshotsA: string[][] = [];
    await subscribeItems(
      clientA,
      ENTITY,
      (items) => snapshotsA.push(items.map((i) => i.summary)),
      1,
    );
    await addItem(clientB, ENTITY, 'Shared milk');
    expect(snapshotsA.at(-1)).toEqual(['Shared milk']);
    expect(backend.items.filter((i) => i.summary === 'Shared milk')).toHaveLength(1);
  });
});
