import { afterEach, expect, it, vi } from 'vitest';
import { LEGACY_ELEMENT_NAME } from '../../src/types.js';
import { createBackend, createFakeHass } from '../helpers/fake-hass.js';
import '../../src/index.js';

const entity = 'todo.pantry';

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it('maps the original YAML to native list and intake cards on the same entity', async () => {
  const stack = document.createElement('div');
  const createCardElement = vi.fn().mockReturnValue(stack);
  vi.stubGlobal('loadCardHelpers', async () => ({ createCardElement }));
  const card = document.createElement(LEGACY_ELEMENT_NAME);
  card.setConfig({ type: `custom:${LEGACY_ELEMENT_NAME}`, entity, title: 'Groceries' });
  card.hass = createFakeHass(entity, createBackend());
  document.body.appendChild(card);
  await card.updateComplete;
  await card.updateComplete;

  expect(createCardElement).toHaveBeenCalledWith({
    type: 'vertical-stack',
    cards: [
      { type: 'todo-list', entity, title: 'Groceries', hide_completed: true, hide_create: true },
      { type: 'custom:household-list-intake-card', entity },
    ],
  });
  expect(card.shadowRoot?.contains(stack)).toBe(true);
  expect(Reflect.get(stack, 'hass')).toBe(card.hass);

  Reflect.set(stack, 'hass', undefined);
  stack.dispatchEvent(new Event('ll-upgrade'));
  expect(Reflect.get(stack, 'hass')).toBe(card.hass);

  card.setConfig({ entity, title: 'Groceries', language: 'fr' });
  await Promise.resolve();
  expect(createCardElement.mock.lastCall?.[0].cards[1].language).toBe('fr');

  card.setConfig({ entity, hide_completed: false });
  await Promise.resolve();
  expect(createCardElement.mock.lastCall?.[0].cards[0].hide_completed).toBe(false);
});

it('shows a visual editor for legacy hide_completed without changing the other YAML keys', async () => {
  const card = document.createElement(LEGACY_ELEMENT_NAME);
  const editor = (
    card.constructor as typeof import('../../src/legacy-household-lists-card.js').LegacyHouseholdListsCard
  ).getConfigElement();
  const listener = vi.fn();
  editor.addEventListener('config-changed', listener);
  editor.setConfig({
    type: `custom:${LEGACY_ELEMENT_NAME}`,
    entity,
    title: 'Groceries',
    theme: 'test',
  });
  document.body.appendChild(editor);
  await editor.updateComplete;

  const checkbox = editor.shadowRoot?.querySelector<HTMLInputElement>('input[type=checkbox]');
  expect(checkbox?.checked).toBe(true);
  checkbox?.click();
  expect(listener.mock.lastCall?.[0].detail.config).toEqual({
    type: `custom:${LEGACY_ELEMENT_NAME}`,
    entity,
    title: 'Groceries',
    theme: 'test',
    hide_completed: false,
  });
});
