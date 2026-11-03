import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HouseholdListsCard } from '../../src/household-lists-card.js';
import { ELEMENT_NAME } from '../../src/types.js';
import { createBackend, createFakeHass } from '../helpers/fake-hass.js';
import '../../src/index.js';

const ENTITY = 'todo.shopping_list';

async function settle(ms = 0): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

describe('card mandatory behaviors', () => {
  let card: HouseholdListsCard;

  beforeEach(() => {
    card = document.createElement(ELEMENT_NAME) as HouseholdListsCard;
    document.body.appendChild(card);
  });

  afterEach(() => {
    card.remove();
  });

  async function mount(backend = createBackend([
    { uid: '1', summary: 'Milk', status: 'needs_action' },
    { uid: '2', summary: 'Milk', status: 'needs_action' },
  ])) {
    const hass = createFakeHass(ENTITY, backend);
    card.setConfig({ entity: ENTITY, title: 'Shopping' });
    card.hass = hass;
    await settle();
    await card.updateComplete;
    return { backend, hass };
  }

  it('completes only the selected duplicate-summary item by uid and never removes', async () => {
    const { backend, hass } = await mount();
    const services: string[] = [];
    const original = hass.callService.bind(hass);
    hass.callService = async (...args) => {
      services.push(String(args[1]));
      return original(...args);
    };

    const buttons = card.shadowRoot!.querySelectorAll('.item-row');
    expect(buttons).toHaveLength(2);
    (buttons[1] as HTMLButtonElement).click();
    await settle(10);
    await card.updateComplete;

    expect(backend.items.find((i) => i.uid === '1')?.status).toBe('needs_action');
    expect(backend.items.find((i) => i.uid === '2')?.status).toBe('completed');
    expect(services).toContain('update_item');
    expect(services).not.toContain('remove_completed_items');
    expect(services).not.toContain('remove_item');
  });

  it('restores item and shows error when completion fails', async () => {
    const backend = createBackend([{ uid: '1', summary: 'Eggs', status: 'needs_action' }]);
    backend.failNextUpdate = true;
    const hass = createFakeHass(ENTITY, backend);
    card.setConfig({ entity: ENTITY });
    card.hass = hass;
    await settle();

    (card.shadowRoot!.querySelector('.item-row') as HTMLButtonElement).click();
    await settle(20);
    await card.updateComplete;

    expect(backend.items[0]?.status).toBe('needs_action');
    expect(card.shadowRoot!.textContent).toMatch(/network failure|Could not complete|Failed/i);
    expect(card.shadowRoot!.querySelectorAll('.item-row')).toHaveLength(1);
  });

  it('supports Undo after completion', async () => {
    const { backend } = await mount(
      createBackend([{ uid: '1', summary: 'Bread', status: 'needs_action' }]),
    );
    (card.shadowRoot!.querySelector('.item-row') as HTMLButtonElement).click();
    await settle(10);
    await card.updateComplete;
    expect(backend.items[0]?.status).toBe('completed');

    const undo = card.shadowRoot!.querySelector('.undo-bar button') as HTMLButtonElement;
    expect(undo).toBeTruthy();
    undo.click();
    await settle(10);
    await card.updateComplete;
    expect(backend.items[0]?.status).toBe('needs_action');
    expect(card.shadowRoot!.textContent).toContain('Bread');
  });

  it('renders untrusted item text without HTML execution', async () => {
    await mount(
      createBackend([
        {
          uid: '1',
          summary: '<img src=x onerror=alert(1)>',
          status: 'needs_action',
        },
      ]),
    );
    expect(card.shadowRoot!.querySelector('img')).toBeNull();
    expect(card.shadowRoot!.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('preserves draft text across remote snapshots', async () => {
    const { backend } = await mount();
    const draft = card.shadowRoot!.querySelector('#hl-draft') as HTMLTextAreaElement;
    draft.value = 'Apples\nBananas';
    draft.dispatchEvent(new Event('input'));
    await card.updateComplete;

    backend.items.push({ uid: '9', summary: 'Remote', status: 'needs_action' });
    for (const sub of backend.subscribers) {
      sub({ items: backend.items });
    }
    await settle();
    await card.updateComplete;

    expect((card.shadowRoot!.querySelector('#hl-draft') as HTMLTextAreaElement).value).toBe(
      'Apples\nBananas',
    );
  });

  it('shows Allow duplicates when every candidate is already on the list', async () => {
    await mount(createBackend([{ uid: '1', summary: 'Milk', status: 'needs_action' }]));
    const draft = card.shadowRoot!.querySelector('#hl-draft') as HTMLTextAreaElement;
    draft.focus();
    draft.value = 'Milk\nmilk\nEggs';
    draft.dispatchEvent(new Event('input', { bubbles: true }));
    await card.updateComplete;

    const add = card.shadowRoot!.querySelector('button.primary') as HTMLButtonElement;
    expect(add.disabled).toBe(false);
    add.click();
    await settle();
    await card.updateComplete;

    const preview = card.shadowRoot!.querySelector('.preview');
    expect(preview).toBeTruthy();
    expect(preview!.textContent).toMatch(/duplicates skipped/i);
    expect(preview!.querySelector('input[type="checkbox"]')).toBeTruthy();
  });
});
