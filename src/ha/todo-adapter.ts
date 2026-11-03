import {
  type HomeAssistant,
  type TodoCapabilities,
  type TodoItem,
  type TodoItemStatus,
  TodoEntityFeature,
} from '../types.js';

export class TodoAdapterError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'invalid_entity'
      | 'unavailable'
      | 'unauthorized'
      | 'unsupported'
      | 'subscribe_failed'
      | 'mutation_failed'
      | 'offline',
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
export function extractHaError(err: unknown): { message: string; code?: string } {
  if (err instanceof Error) {
    return { message: err.message };
  }
  if (err && typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    const message =
      typeof obj.message === 'string' && obj.message
        ? obj.message
        : 'Request failed.';
    const code = typeof obj.code === 'string' ? obj.code : undefined;
    return code ? { message, code } : { message };
  }
  return { message: 'Request failed.' };
}

function isUnauthorized(info: { message: string; code?: string }): boolean {
  if (info.code === 'unauthorized' || info.code === 'not_allowed') return true;
  return /auth|permission|unauthorized|not allowed/i.test(info.message);
}

function isNotFound(info: { message: string; code?: string }): boolean {
  return /not found|unknown|does not exist|unable to find/i.test(info.message);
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
  if (!entityId.startsWith('todo.')) {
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
      error: new TodoAdapterError(
        `Entity ${entityId} reports unavailable.`,
        'unavailable',
      ),
    };
  }
  return { ok: true, entityId };
}

export function detectCapabilities(hass: HomeAssistant, entityId: string): TodoCapabilities {
  const state = hass.states[entityId];
  const supportedFeatures = Number(state?.attributes.supported_features ?? 0);
  return {
    supportedFeatures,
    canCreate: hasFeature(supportedFeatures, TodoEntityFeature.CREATE_TODO_ITEM),
    canUpdate: hasFeature(supportedFeatures, TodoEntityFeature.UPDATE_TODO_ITEM),
    canDelete: hasFeature(supportedFeatures, TodoEntityFeature.DELETE_TODO_ITEM),
  };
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
      if (typeof obj.description === 'string') item.description = obj.description;
      if (typeof obj.due === 'string') item.due = obj.due;
      return item;
    })
    .filter((item): item is TodoItem => item !== null);
}

/** Explicit statuses — HA defaults `todo.get_items` to needs_action-only. */
export const GET_ITEMS_STATUSES = ['needs_action', 'completed'] as const;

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

  if (!response || typeof response !== 'object') {
    throw new TodoAdapterError(
      'Home Assistant did not return to-do items for this list.',
      'subscribe_failed',
    );
  }
  const bucket = response[entityId];
  if (!bucket) {
    throw new TodoAdapterError(
      'Home Assistant did not return to-do items for this list.',
      'subscribe_failed',
    );
  }
  return normalizeItems(bucket.items);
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
      const info = extractHaError(err);
      if (isUnauthorized(info)) {
        throw new TodoAdapterError(
          'You do not have permission to read this list.',
          'unauthorized',
        );
      }
      if (err instanceof TodoAdapterError) throw err;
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
  const caps = detectCapabilities(hass, entityId);
  if (!caps.canCreate) {
    throw new TodoAdapterError(
      'This list does not support creating items.',
      'unsupported',
    );
  }
  try {
    await hass.callService('todo', 'add_item', { item: summary }, { entity_id: entityId });
  } catch (err) {
    const info = extractHaError(err);
    if (isUnauthorized(info)) {
      throw new TodoAdapterError('You do not have permission to add items.', 'unauthorized');
    }
    throw new TodoAdapterError(info.message, 'mutation_failed');
  }
}

export async function updateItemStatus(
  hass: HomeAssistant,
  entityId: string,
  uid: string,
  status: TodoItemStatus,
): Promise<void> {
  const caps = detectCapabilities(hass, entityId);
  if (!caps.canUpdate) {
    throw new TodoAdapterError(
      'This list does not support updating items.',
      'unsupported',
    );
  }
  if (!uid) {
    throw new TodoAdapterError(
      'Cannot update an item without a backend identifier (uid).',
      'mutation_failed',
    );
  }
  try {
    await hass.callService(
      'todo',
      'update_item',
      { item: uid, status },
      { entity_id: entityId },
    );
  } catch (err) {
    const info = extractHaError(err);
    if (isUnauthorized(info)) {
      throw new TodoAdapterError('You do not have permission to update items.', 'unauthorized');
    }
    if (isNotFound(info)) {
      throw new TodoAdapterError(
        'That item is no longer on the list. It was not recreated.',
        'mutation_failed',
      );
    }
    throw new TodoAdapterError(info.message, 'mutation_failed');
  }
}

/** Explicit user action only — never call from check-off. */
export async function removeCompletedItems(
  hass: HomeAssistant,
  entityId: string,
): Promise<void> {
  const caps = detectCapabilities(hass, entityId);
  if (!caps.canDelete) {
    throw new TodoAdapterError(
      'This list does not support removing completed items.',
      'unsupported',
    );
  }
  try {
    await hass.callService('todo', 'remove_completed_items', {}, { entity_id: entityId });
  } catch (err) {
    const info = extractHaError(err);
    if (isUnauthorized(info)) {
      throw new TodoAdapterError(
        'You do not have permission to remove completed items.',
        'unauthorized',
      );
    }
    throw new TodoAdapterError(info.message, 'mutation_failed');
  }
}
