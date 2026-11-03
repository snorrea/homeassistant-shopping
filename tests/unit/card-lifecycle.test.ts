import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { HouseholdListsCard } from '../../src/household-lists-card.js';
import { ELEMENT_NAME } from '../../src/types.js';
import { createBackend, createFakeHass } from '../helpers/fake-hass.js';
import '../../src/index.js';

const ENTITY = 'todo.shopping_list';

describe('HouseholdListsCard lifecycle', () => {
  let card: HouseholdListsCard;

  beforeEach(() => {
    card = document.createElement(ELEMENT_NAME) as HouseholdListsCard;
    document.body.appendChild(card);
  });

  afterEach(() => {
    card.remove();
  });

  it('registers as a custom element ES module', () => {
    expect(customElements.get(ELEMENT_NAME)).toBe(HouseholdListsCard);
  });

  it('validates setConfig and loads items from hass', async () => {
    const backend = createBackend([
      { uid: '1', summary: 'Milk', status: 'needs_action' },
    ]);
    const hass = createFakeHass(ENTITY, backend);
    card.setConfig({ entity: ENTITY, title: 'Groceries' });
    card.hass = hass;
    await card.updateComplete;
    // Allow subscription microtasks
    await new Promise((r) => setTimeout(r, 0));
    await card.updateComplete;
    expect(card.shadowRoot?.textContent).toContain('Groceries');
    expect(card.shadowRoot?.textContent).toContain('Milk');
  });

  it('rejects non-todo entities in setConfig', () => {
    expect(() => card.setConfig({ entity: 'sensor.temp' })).toThrow(/todo/i);
  });

  it('releases subscription on disconnect', async () => {
    const backend = createBackend([
      { uid: '1', summary: 'Milk', status: 'needs_action' },
    ]);
    const hass = createFakeHass(ENTITY, backend);
    card.setConfig({ entity: ENTITY });
    card.hass = hass;
    await new Promise((r) => setTimeout(r, 0));
    expect(backend.subscribers.length).toBeGreaterThan(0);
    card.remove();
    expect(backend.subscribers).toHaveLength(0);
  });
});
