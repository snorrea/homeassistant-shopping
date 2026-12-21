import { messages, resolveLanguage } from '../i18n.js';
import type { HouseholdListIntakeCardConfig, HomeAssistant } from '../types.js';
import { canCreateItems, isAvailableTodoState } from '../ha/todo-adapter.js';
import { isTodoEntityId } from './todo-id.js';

export { isTodoEntityId };

/** Validate and normalize Lovelace YAML into a typed config. */
export function normalizeCardConfig(config: unknown): HouseholdListIntakeCardConfig {
  if (!config || typeof config !== 'object') {
    throw new Error('Invalid configuration');
  }
  const raw = config as Record<string, unknown>;
  const language = resolveLanguage(raw.language);
  if (!raw.entity || typeof raw.entity !== 'string') {
    throw new Error(messages(language).entityRequired);
  }
  if (!isTodoEntityId(raw.entity)) {
    throw new Error(messages(language).invalidEntity);
  }

  const next: HouseholdListIntakeCardConfig = { entity: raw.entity };
  if (raw.language !== undefined) next.language = language;
  if (typeof raw.title === 'string') next.title = raw.title;
  if (typeof raw.type === 'string') next.type = raw.type;
  return next;
}

export function cardTitle(config: HouseholdListIntakeCardConfig | undefined): string {
  return config?.title?.trim() || messages(config?.language).add;
}

export function stubCardConfig(
  hass?: HomeAssistant,
  suggested: readonly string[] = [],
  fallback: readonly string[] = [],
): Partial<HouseholdListIntakeCardConfig> {
  const candidates = new Set([...suggested, ...fallback, ...Object.keys(hass?.states ?? {})]);
  const entity = hass
    ? [...candidates].find(
        (id) =>
          isTodoEntityId(id) && isAvailableTodoState(hass.states[id]) && canCreateItems(hass, id),
      )
    : [...candidates].find(isTodoEntityId);
  return entity ? { entity } : {};
}
