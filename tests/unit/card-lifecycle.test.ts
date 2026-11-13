import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { HouseholdListIntakeCard } from '../../src/household-list-intake-card.js';
import { ELEMENT_NAME } from '../../src/types.js';
import { createBackend, createFakeHass } from '../helpers/fake-hass.js';
import '../../src/index.js';

const ENTITY = 'todo.shopping_list';

describe('HouseholdListIntakeCard lifecycle', () => {
  let card: HouseholdListIntakeCard;

  beforeEach(() => {
    card = document.createElement(ELEMENT_NAME) as HouseholdListIntakeCard;
    document.body.appendChild(card);
  });

  afterEach(() => {
    card.remove();
  });

  it('registers as a custom element ES module', () => {
    expect(customElements.get(ELEMENT_NAME)).toBe(HouseholdListIntakeCard);
  });

  it('validates setConfig and loads without rendering list rows', async () => {
    const backend = createBackend([{ uid: '1', summary: 'Milk', status: 'needs_action' }]);
    const hass = createFakeHass(ENTITY, backend);
    card.setConfig({ entity: ENTITY, title: 'Add groceries' });
    card.hass = hass;
    await card.updateComplete;
    await new Promise((r) => setTimeout(r, 0));
    await card.updateComplete;
    expect(card.shadowRoot?.textContent).toContain('Add groceries');
    expect(card.shadowRoot?.querySelector('.item-row')).toBeNull();
    expect(card.shadowRoot?.querySelector('#hl-draft')).toBeTruthy();
  });

  it('rejects non-todo entities in setConfig', () => {
    expect(() => card.setConfig({ entity: 'sensor.temp' })).toThrow(/todo/i);
  });

  it('suggests a writable to-do list without assuming a shopping list', () => {
    const hass = createFakeHass('todo.pantry', createBackend());
    hass.states['todo.read_only'] = {
      entity_id: 'todo.read_only',
      state: '0',
      attributes: { supported_features: 0 },
    };
    const stub = HouseholdListIntakeCard.getStubConfig(hass, ['todo.read_only', 'sensor.temp']);
    expect(stub.entity).toBe('todo.pantry');
    expect('hide_completed' in stub).toBe(false);
  });

  it('releases subscription on disconnect', async () => {
    const backend = createBackend([{ uid: '1', summary: 'Milk', status: 'needs_action' }]);
    const hass = createFakeHass(ENTITY, backend);
    card.setConfig({ entity: ENTITY });
    card.hass = hass;
    await new Promise((r) => setTimeout(r, 0));
    expect(backend.subscribers.length).toBeGreaterThan(0);
    card.remove();
    expect(backend.subscribers).toHaveLength(0);
  });
});
