import type { HomeAssistant, HassEntity, TodoItem } from '../../src/types.js';
import { TodoEntityFeature } from '../../src/types.js';

export interface FakeTodoBackend {
  items: TodoItem[];
  failNextAdd?: boolean;
  denyWrites?: boolean;
  denyReads?: boolean;
  rejectSubscribe?: boolean;
  /** When true, write denials throw HA-style plain objects instead of Error. */
  plainObjectErrors?: boolean;
  /** Force callWS list to fail so get_items fallback is exercised. */
  rejectListWs?: boolean;
  subscribers: Array<(payload: { items: TodoItem[] }) => void>;
  lastCallServiceArgs?: unknown[];
}

export function createBackend(initial: TodoItem[] = []): FakeTodoBackend {
  return {
    items: initial.map((i) => ({ ...i })),
    subscribers: [],
  };
}

export function createFakeHass(
  entityId: string,
  backend: FakeTodoBackend,
  options?: {
    connected?: boolean;
    supportedFeatures?: number;
    missingEntity?: boolean;
  },
): HomeAssistant {
  const features = options?.supportedFeatures ?? TodoEntityFeature.CREATE_TODO_ITEM;

  const entity: HassEntity = {
    entity_id: entityId,
    state: String(backend.items.filter((i) => i.status !== 'completed').length),
    attributes: {
      supported_features: features,
    },
  };

  const states: Record<string, HassEntity | undefined> = options?.missingEntity
    ? {}
    : { [entityId]: entity };

  const emit = () => {
    const snapshot = { items: backend.items.map((i) => ({ ...i })) };
    for (const sub of backend.subscribers) sub(snapshot);
    entity.state = String(backend.items.filter((i) => i.status !== 'completed').length);
  };

  let uidCounter = 100;

  const deny = (message: string, code = 'unauthorized') => {
    if (backend.plainObjectErrors) {
      throw { code, message };
    }
    throw new Error(message);
  };

  const hass: HomeAssistant = {
    states,
    connection: {
      connected: options?.connected !== false,
      subscribeMessage: async (callback, message) => {
        if (backend.rejectSubscribe || message.type !== 'todo/item/subscribe') {
          throw new Error('subscribe unavailable');
        }
        const listener = callback as (payload: { items: TodoItem[] }) => void;
        backend.subscribers.push(listener);
        listener({ items: backend.items.map((i) => ({ ...i })) });
        return () => {
          backend.subscribers = backend.subscribers.filter((s) => s !== listener);
        };
      },
    },
    callWS: async <T>(message: Record<string, unknown>): Promise<T> => {
      if (backend.denyReads) deny('unauthorized');
      if (backend.rejectListWs || message.type !== 'todo/item/list') {
        throw new Error(`unknown ws ${String(message.type)}`);
      }
      return { items: backend.items.map((i) => ({ ...i })) } as T;
    },
    callService: async (
      domain,
      service,
      data = {},
      _target,
      _notifyOnError?,
      returnResponse?,
    ) => {
      backend.lastCallServiceArgs = [
        domain,
        service,
        data,
        _target,
        _notifyOnError,
        returnResponse,
      ];
      if (domain !== 'todo') throw new Error('bad domain');
      if (backend.denyReads && service === 'get_items') deny('unauthorized');
      if (backend.denyWrites && service === 'add_item') {
        deny('not allowed');
      }
      if (service === 'get_items') {
        // Mirror HA: status omitted → needs_action only; otherwise filter by list.
        const rawStatus = data.status;
        const statuses: string[] = Array.isArray(rawStatus)
          ? rawStatus.map(String)
          : rawStatus != null
            ? [String(rawStatus)]
            : ['needs_action'];
        const filtered = backend.items.filter((i) => statuses.includes(i.status));
        const payload = { [entityId]: { items: filtered.map((i) => ({ ...i })) } };
        return returnResponse ? payload : undefined;
      }
      if (service === 'add_item') {
        if (backend.failNextAdd) {
          backend.failNextAdd = false;
          throw new Error('network failure');
        }
        const summary = String(data.item ?? '');
        backend.items.push({
          uid: `uid-${uidCounter++}`,
          summary,
          status: 'needs_action',
        });
        emit();
        return undefined;
      }
      throw new Error(`unknown service ${service}`);
    },
  };

  return hass;
}
