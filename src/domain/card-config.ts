import type { HouseholdListIntakeCardConfig } from '../types.js';
import { isTodoEntityId } from './todo-id.js';

export { isTodoEntityId };

const DEFAULT_TITLE = 'Add to list';

/** Validate and normalize Lovelace YAML into a typed config. */
export function normalizeCardConfig(config: unknown): HouseholdListIntakeCardConfig {
  if (!config || typeof config !== 'object') {
    throw new Error('Invalid configuration');
  }
  const raw = config as Record<string, unknown>;
  if (!raw.entity || typeof raw.entity !== 'string') {
    throw new Error('You need to define an entity (todo.*)');
  }
  if (!isTodoEntityId(raw.entity)) {
    throw new Error('entity must be a todo.* entity');
  }

  const next: HouseholdListIntakeCardConfig = { entity: raw.entity };
  if (typeof raw.title === 'string') next.title = raw.title;
  if (typeof raw.type === 'string') next.type = raw.type;
  return next;
}

export function cardTitle(config: HouseholdListIntakeCardConfig | undefined): string {
  return config?.title?.trim() || DEFAULT_TITLE;
}

export function stubCardConfig(): HouseholdListIntakeCardConfig {
  return {
    entity: 'todo.shopping_list',
    title: DEFAULT_TITLE,
  };
}
