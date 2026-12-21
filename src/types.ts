import type { Language } from './i18n.js';
import packageJson from '../package.json';

/** Narrow Home Assistant / todo types used by the card. */

export type TodoItemStatus = 'needs_action' | 'completed';

/** Minimal item shape — intake only needs summary + status for dedupe. */
export interface TodoItem {
  summary: string;
  status: TodoItemStatus;
  uid?: string;
}

/** Verified against HA Core `TodoListEntityFeature` (homeassistant/components/todo/const.py). */
export const TodoEntityFeature = {
  CREATE_TODO_ITEM: 1,
} as const;

/** Lovelace YAML config for the intake companion card. */
export interface HouseholdListIntakeCardConfig {
  type?: string;
  entity: string;
  title?: string;
  language?: Language;
}

export interface LegacyHouseholdListsCardConfig extends HouseholdListIntakeCardConfig {
  hide_completed?: boolean;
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
  ) => Promise<() => void | Promise<void>>;
}

/**
 * Mirrors Home Assistant frontend hass.callService:
 * (domain, service, data?, target?, notifyOnError?, returnResponse?)
 */
export interface HomeAssistant {
  connected?: boolean;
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
}

export type CardLoadState =
  'loading' | 'ready' | 'error' | 'offline' | 'unavailable' | 'unauthorized';

export interface ImportProgress {
  current: number;
  total: number;
  confirmed: number;
  failed: string[];
}

export const CARD_VERSION = packageJson.version;
export const ELEMENT_NAME = 'household-list-intake-card';
export const LEGACY_ELEMENT_NAME = 'household-lists-card';
export const MAX_IMPORT_ITEMS = 100;
export const MAX_PASTE_CHARS = 20_000;
export const MAX_ITEM_CHARS = 200;
