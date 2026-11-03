/** Narrow Home Assistant / todo types used by the card. */

export type TodoItemStatus = 'needs_action' | 'completed';

export interface TodoItem {
  summary: string;
  uid?: string;
  status: TodoItemStatus;
  description?: string;
  due?: string;
}

/** Verified against HA Core `TodoListEntityFeature` (homeassistant/components/todo/const.py). */
export const TodoEntityFeature = {
  CREATE_TODO_ITEM: 1,
  DELETE_TODO_ITEM: 2,
  UPDATE_TODO_ITEM: 4,
  MOVE_TODO_ITEM: 8,
  SET_DUE_DATE_ON_ITEM: 16,
  SET_DUE_DATETIME_ON_ITEM: 32,
  SET_DESCRIPTION_ON_ITEM: 64,
} as const;

export interface HouseholdListsCardConfig {
  type?: string;
  entity: string;
  title?: string;
}

export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: {
    friendly_name?: string;
    supported_features?: number;
    [key: string]: unknown;
  };
}

export interface HassConnection {
  connected: boolean;
  subscribeMessage: <T>(
    callback: (message: T) => void,
    subscribeMessage: Record<string, unknown>,
  ) => Promise<() => void>;
}

/**
 * Mirrors Home Assistant frontend hass.callService:
 * (domain, service, data?, target?, notifyOnError?, returnResponse?)
 */
export interface HomeAssistant {
  states: Record<string, HassEntity | undefined>;
  connection: HassConnection;
  callService: (
    domain: string,
    service: string,
    serviceData?: Record<string, unknown>,
    target?: { entity_id?: string | string[] },
    notifyOnError?: boolean,
    returnResponse?: boolean,
  ) => Promise<unknown>;
  callWS: <T = unknown>(message: Record<string, unknown>) => Promise<T>;
  language?: string;
  locale?: unknown;
  themes?: unknown;
}

export interface TodoCapabilities {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  supportedFeatures: number;
}

export type CardLoadState =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'error'
  | 'offline'
  | 'unavailable'
  | 'unauthorized';

export interface ImportProgress {
  current: number;
  total: number;
  confirmed: number;
  failed: string[];
  remaining: string[];
}

export const CARD_VERSION = '0.3.0';
export const ELEMENT_NAME = 'household-list-intake-card';
export const MAX_IMPORT_ITEMS = 100;
export const MAX_PASTE_CHARS = 20_000;
export const MAX_ITEM_CHARS = 200;
