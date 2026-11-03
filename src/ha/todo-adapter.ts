import { isTodoEntityId } from '../domain/todo-id.js';
import {
  type CardLoadState,
  type HomeAssistant,
  type TodoItem,
  type TodoItemStatus,
  TodoEntityFeature,
} from '../types.js';

export type TodoAdapterErrorCode =
  | 'invalid_entity'
  | 'unavailable'
  | 'unauthorized'
  | 'unsupported'
  | 'subscribe_failed'
  | 'mutation_failed'
  | 'offline';

export class TodoAdapterError extends Error {
  constructor(
    message: string,
    readonly code: TodoAdapterErrorCode,
  ) {
    super(message);
    this.name = 'TodoAdapterError';
  }
}

export interface SubscribeHandle {
  unsubscribe: () => void;
  mode: 'subscribe' | 'fallback';
}

export type ItemsListener = (items: TodoItem[], generation: number) => void;

function hasFeature(supported: number, feature: number): boolean {
  return (supported & feature) === feature;
}

/** HA WebSocket rejects often arrive as plain `{ code, message }` objects. */
function extractHaError(err: unknown): { message: string; code?: string } {
  if (err instanceof Error) {
    return { message: err.message };
  }
  if (err && typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    const message =
      typeof obj.message === 'string' && obj.message ? obj.message : 'Request failed.';
    const code = typeof obj.code === 'string' ? obj.code : undefined;
    return code ? { message, code } : { message };
  }
  return { message: 'Request failed.' };
}

function isUnauthorized(info: { message: string; code?: string }): boolean {
  if (info.code === 'unauthorized' || info.code === 'not_allowed') return true;
  return /auth|permission|unauthorized|not allowed/i.test(info.message);
}

function throwMappedMutationError(err: unknown, unauthorizedMessage: string): never {
  const info = extractHaError(err);
  if (isUnauthorized(info)) {
    throw new TodoAdapterError(unauthorizedMessage, 'unauthorized');
  }
  throw new TodoAdapterError(info.message, 'mutation_failed');
}

export function loadStateFromAdapterError(err: unknown): {
  loadState: CardLoadState;
  message: string;
} {
  if (err instanceof TodoAdapterError) {
    if (err.code === 'offline') return { loadState: 'offline', message: err.message };
    if (err.code === 'unauthorized') return { loadState: 'unauthorized', message: err.message };
    if (err.code === 'unavailable' || err.code === 'invalid_entity') {
      return { loadState: 'unavailable', message: err.message };
    }
    return { loadState: 'error', message: err.message };
  }
  return {
    loadState: 'error',
    message: err instanceof Error ? err.message : 'Something went wrong.',
  };
}

export function validateTodoEntity(
  hass: HomeAssistant | undefined,
  entityId: string | undefined,
): { ok: true; entityId: string } | { ok: false; error: TodoAdapterError } {
  if (!entityId || typeof entityId !== 'string') {
    return {
      ok: false,
      error: new TodoAdapterError(
        'Configure a to-do entity (entity: todo.your_list).',
        'invalid_entity',
      ),
    };
  }
  if (!isTodoEntityId(entityId)) {
    return {
      ok: false,
      error: new TodoAdapterError(
        `Entity "${entityId}" is not a to-do list. Use an entity id starting with todo.`,
        'invalid_entity',
      ),
    };
  }
  if (!hass) {
    return {
      ok: false,
      error: new TodoAdapterError('Waiting for Home Assistant connection…', 'offline'),
    };
  }
  const state = hass.states[entityId];
  if (!state) {
    return {
      ok: false,
      error: new TodoAdapterError(
        `Entity ${entityId} is unavailable. Check Developer Tools → States.`,
        'unavailable',
      ),
    };
  }
  if (state.state === 'unavailable') {
    return {
      ok: false,
      error: new TodoAdapterError(`Entity ${entityId} reports unavailable.`, 'unavailable'),
    };
  }
  return { ok: true, entityId };
}

export function canCreateItems(hass: HomeAssistant, entityId: string): boolean {
  const supportedFeatures = Number(
    hass.states[entityId]?.attributes.supported_features ?? 0,
  );
  return hasFeature(supportedFeatures, TodoEntityFeature.CREATE_TODO_ITEM);
}

function normalizeItems(raw: unknown): TodoItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry): TodoItem | null => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as Record<string, unknown>;
      const summary = typeof obj.summary === 'string' ? obj.summary : '';
      if (!summary) return null;
      const status: TodoItemStatus =
        obj.status === 'completed' ? 'completed' : 'needs_action';
      const item: TodoItem = { summary, status };
      if (typeof obj.uid === 'string' && obj.uid) item.uid = obj.uid;
      return item;
    })
    .filter((item): item is TodoItem => item !== null);
}

/** Explicit statuses — HA defaults `todo.get_items` to needs_action-only. */
const GET_ITEMS_STATUSES = ['needs_action', 'completed'] as const;

const MISSING_ITEMS = 'Home Assistant did not return to-do items for this list.';

function itemsFromServiceResponse(
  response: Record<string, { items?: unknown }> | undefined,
  entityId: string,
): TodoItem[] {
  const bucket = response?.[entityId];
  if (!bucket) {
    throw new TodoAdapterError(MISSING_ITEMS, 'subscribe_failed');
  }
  return normalizeItems(bucket.items);
}

async function listItemsViaService(
  hass: HomeAssistant,
  entityId: string,
): Promise<TodoItem[]> {
  // HA signature: (domain, service, data?, target?, notifyOnError?, returnResponse?)
  // Always request both statuses; omitting `status` returns incomplete items only.
  const response = (await hass.callService(
    'todo',
    'get_items',
    { status: [...GET_ITEMS_STATUSES] },
    { entity_id: entityId },
    false,
    true,
  )) as Record<string, { items?: unknown }> | undefined;

  return itemsFromServiceResponse(response, entityId);
}

export async function listItems(
  hass: HomeAssistant,
  entityId: string,
): Promise<TodoItem[]> {
  try {
    const response = await hass.callWS<{ items?: unknown }>({
      type: 'todo/item/list',
      entity_id: entityId,
    });
    return normalizeItems(response?.items);
  } catch (wsErr) {
    try {
      return await listItemsViaService(hass, entityId);
    } catch (err) {
      if (err instanceof TodoAdapterError) throw err;
      const info = extractHaError(err);
      if (isUnauthorized(info)) {
        throw new TodoAdapterError(
          'You do not have permission to read this list.',
          'unauthorized',
        );
      }
      throw new TodoAdapterError(info.message || extractHaError(wsErr).message, 'subscribe_failed');
    }
  }
}

/**
 * Prefer todo/item/subscribe; fall back to one-shot list + refresh hooks managed by the card.
 */
export async function subscribeItems(
  hass: HomeAssistant,
  entityId: string,
  onItems: ItemsListener,
  generation: number,
): Promise<SubscribeHandle> {
  if (!hass.connection?.connected) {
    throw new TodoAdapterError('Home Assistant is offline.', 'offline');
  }

  try {
    const unsubscribe = await hass.connection.subscribeMessage<{ items?: unknown }>(
      (event) => {
        onItems(normalizeItems(event?.items), generation);
      },
      { type: 'todo/item/subscribe', entity_id: entityId },
    );
    return {
      mode: 'subscribe',
      unsubscribe: () => {
        try {
          unsubscribe();
        } catch {
          /* ignore double-unsubscribe */
        }
      },
    };
  } catch {
    const items = await listItems(hass, entityId);
    onItems(items, generation);
    return {
      mode: 'fallback',
      unsubscribe: () => {
        /* no-op; card refreshes on focus/state */
      },
    };
  }
}

export async function addItem(
  hass: HomeAssistant,
  entityId: string,
  summary: string,
): Promise<void> {
  if (!canCreateItems(hass, entityId)) {
    throw new TodoAdapterError('This list does not support creating items.', 'unsupported');
  }
  try {
    await hass.callService('todo', 'add_item', { item: summary }, { entity_id: entityId });
  } catch (err) {
    throwMappedMutationError(err, 'You do not have permission to add items.');
  }
}
