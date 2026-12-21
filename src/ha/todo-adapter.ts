import { messages, type LocalizedMessage } from '../i18n.js';
import { isTodoEntityId } from '../domain/todo-id.js';
import {
  type CardLoadState,
  type HassEntity,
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
    readonly description: string | LocalizedMessage,
    readonly code: TodoAdapterErrorCode,
  ) {
    super(typeof description === 'string' ? description : description(messages()));
    this.name = 'TodoAdapterError';
  }
}

export function errorText(err: unknown, t = messages()): string {
  if (err instanceof TodoAdapterError && typeof err.description === 'function')
    return err.description(t);
  return err instanceof Error ? err.message : t.failed;
}

export interface SubscribeHandle {
  unsubscribe: () => void;
  mode: 'subscribe' | 'fallback';
  readonly receivedItems: boolean;
}

export type ItemsListener = (items: TodoItem[], generation: number) => void;

function hasFeature(supported: number, feature: number): boolean {
  return (supported & feature) === feature;
}

/** HA WebSocket rejects often arrive as plain `{ code, message }` objects. */
function extractHaError(err: unknown): { message: string; code?: string } {
  if (err && typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    const message = typeof obj.message === 'string' && obj.message ? obj.message : '';
    const code = typeof obj.code === 'string' ? obj.code : undefined;
    return code ? { message, code } : { message };
  }
  return { message: '' };
}

function isUnauthorized(info: { message: string; code?: string }): boolean {
  if (info.code === 'unauthorized' || info.code === 'not_allowed') return true;
  return /auth|permission|unauthorized|not allowed/i.test(info.message);
}

function throwMappedMutationError(err: unknown, unauthorizedMessage: LocalizedMessage): never {
  const info = extractHaError(err);
  if (isUnauthorized(info)) {
    throw new TodoAdapterError(unauthorizedMessage, 'unauthorized');
  }
  throw new TodoAdapterError(info.message || ((t) => t.failed), 'mutation_failed');
}

export function loadStateFromAdapterError(err: unknown): CardLoadState {
  if (err instanceof TodoAdapterError) {
    if (err.code === 'offline' || err.code === 'unauthorized') return err.code;
    if (err.code === 'unavailable' || err.code === 'invalid_entity') return 'unavailable';
  }
  return 'error';
}

export function validateTodoEntity(
  hass: HomeAssistant | undefined,
  entityId: string | undefined,
): { ok: true; entityId: string } | { ok: false; error: TodoAdapterError } {
  if (!entityId || typeof entityId !== 'string') {
    return {
      ok: false,
      error: new TodoAdapterError((t) => t.entityRequired, 'invalid_entity'),
    };
  }
  if (!isTodoEntityId(entityId)) {
    return {
      ok: false,
      error: new TodoAdapterError((t) => t.invalidEntity, 'invalid_entity'),
    };
  }
  if (!hass) {
    return {
      ok: false,
      error: new TodoAdapterError((t) => t.waiting, 'offline'),
    };
  }
  if (!isOnline(hass)) {
    return {
      ok: false,
      error: new TodoAdapterError((t) => t.offline, 'offline'),
    };
  }
  const state = hass.states[entityId];
  if (!state) {
    return {
      ok: false,
      error: new TodoAdapterError((t) => t.missing(entityId), 'unavailable'),
    };
  }
  if (!isAvailableTodoState(state)) {
    return {
      ok: false,
      error: new TodoAdapterError((t) => t.notReady(entityId), 'unavailable'),
    };
  }
  return { ok: true, entityId };
}

export function isOnline(hass: HomeAssistant | undefined): boolean {
  return hass?.connected !== false && hass?.connection?.connected === true;
}

export function isAvailableTodoState(state: HassEntity | undefined): state is HassEntity {
  return !!state && state.state !== 'unavailable' && state.state !== 'unknown';
}

export function canCreateItems(hass: HomeAssistant, entityId: string): boolean {
  const supportedFeatures = Number(hass.states[entityId]?.attributes.supported_features ?? 0);
  return hasFeature(supportedFeatures, TodoEntityFeature.CREATE_TODO_ITEM);
}

function normalizeItems(raw: unknown[]): TodoItem[] {
  return raw
    .map((entry): TodoItem | null => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as Record<string, unknown>;
      const summary = typeof obj.summary === 'string' ? obj.summary : '';
      if (!summary) return null;
      const status: TodoItemStatus = obj.status === 'completed' ? 'completed' : 'needs_action';
      const item: TodoItem = { summary, status };
      if (typeof obj.uid === 'string' && obj.uid) item.uid = obj.uid;
      return item;
    })
    .filter((item): item is TodoItem => item !== null);
}

/** Explicit statuses — HA defaults `todo.get_items` to needs_action-only. */
const GET_ITEMS_STATUSES = ['needs_action', 'completed'] as const;

const MISSING_ITEMS: LocalizedMessage = (t) => t.missingItems;

function itemsFromServiceResponse(result: unknown, entityId: string): TodoItem[] {
  type ItemsByEntity = Record<string, { items?: unknown }>;
  // The frontend returns the service-call envelope. Some clients unwrap it.
  const envelope = result as (ItemsByEntity & { response?: ItemsByEntity }) | undefined;
  const items = (envelope?.response ?? envelope)?.[entityId]?.items;
  if (!Array.isArray(items)) {
    throw new TodoAdapterError(MISSING_ITEMS, 'subscribe_failed');
  }
  return normalizeItems(items);
}

async function listItemsViaService(hass: HomeAssistant, entityId: string): Promise<TodoItem[]> {
  // HA signature: (domain, service, data?, target?, notifyOnError?, returnResponse?)
  // Always request both statuses; omitting `status` returns incomplete items only.
  const response = await hass.callService(
    'todo',
    'get_items',
    { status: [...GET_ITEMS_STATUSES] },
    { entity_id: entityId },
    false,
    true,
  );

  return itemsFromServiceResponse(response, entityId);
}

export async function listItems(hass: HomeAssistant, entityId: string): Promise<TodoItem[]> {
  try {
    const response = await hass.callWS<{ items?: unknown }>({
      type: 'todo/item/list',
      entity_id: entityId,
    });
    if (!Array.isArray(response?.items)) {
      throw new TodoAdapterError(MISSING_ITEMS, 'subscribe_failed');
    }
    return normalizeItems(response.items);
  } catch {
    try {
      return await listItemsViaService(hass, entityId);
    } catch (err) {
      if (err instanceof TodoAdapterError) throw err;
      const info = extractHaError(err);
      if (isUnauthorized(info)) {
        throw new TodoAdapterError((t) => t.deniedRead, 'unauthorized');
      }
      throw new TodoAdapterError(info.message || ((t) => t.failed), 'subscribe_failed');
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
  if (!isOnline(hass)) {
    throw new TodoAdapterError((t) => t.offline, 'offline');
  }

  try {
    let receivedItems = false;
    const unsubscribe = await hass.connection.subscribeMessage<{ items?: unknown }>(
      (event) => {
        if (!Array.isArray(event?.items)) return;
        receivedItems = true;
        onItems(normalizeItems(event.items), generation);
      },
      { type: 'todo/item/subscribe', entity_id: entityId },
    );
    return {
      mode: 'subscribe',
      get receivedItems() {
        return receivedItems;
      },
      unsubscribe: () => {
        try {
          void Promise.resolve(unsubscribe()).catch(() => undefined);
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
      receivedItems: true,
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
    throw new TodoAdapterError((t) => t.locked, 'unsupported');
  }
  try {
    await hass.callService('todo', 'add_item', { item: summary }, { entity_id: entityId }, false);
  } catch (err) {
    throwMappedMutationError(err, (t) => t.deniedWrite);
  }
}
