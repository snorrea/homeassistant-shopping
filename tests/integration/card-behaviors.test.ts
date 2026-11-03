import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HouseholdListIntakeCard } from '../../src/household-list-intake-card.js';
import { ELEMENT_NAME } from '../../src/types.js';
import { createBackend, createFakeHass } from '../helpers/fake-hass.js';
import '../../src/index.js';

const ENTITY = 'todo.shopping_list';

async function settle(ms = 0): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

function previewRoot(): ParentNode {
  const hosts = document.querySelectorAll('[data-hl-intake-preview]');
  const host = hosts[hosts.length - 1];
  return host?.shadowRoot ?? document.body;
}

describe('intake card mandatory behaviors', () => {
  let card: HouseholdListIntakeCard;

  beforeEach(() => {
    card = document.createElement(ELEMENT_NAME) as HouseholdListIntakeCard;
    document.body.appendChild(card);
  });

  afterEach(() => {
    card.remove();
    document.querySelectorAll('[data-hl-intake-preview]').forEach((node) => node.remove());
  });

  async function mount(
    backend = createBackend([{ uid: '1', summary: 'Milk', status: 'needs_action' }]),
  ) {
    const hass = createFakeHass(ENTITY, backend);
    card.setConfig({ entity: ENTITY, title: 'Add to list' });
    card.hass = hass;
    await settle();
    await card.updateComplete;
    return { backend, hass };
  }

  it('does not render list rows for existing items', async () => {
    await mount(
      createBackend([
        { uid: '1', summary: 'Milk', status: 'needs_action' },
        { uid: '2', summary: 'Eggs', status: 'completed' },
      ]),
    );
    expect(card.shadowRoot!.querySelectorAll('.item-row')).toHaveLength(0);
    expect(card.shadowRoot!.querySelector('[aria-label="More options"]')).toBeNull();
    expect(card.shadowRoot!.querySelector('#hl-draft')).toBeTruthy();
  });

  it('disables add when silent list snapshot fails', async () => {
    const backend = createBackend([{ uid: '1', summary: 'Milk', status: 'needs_action' }]);
    backend.rejectSubscribe = true;
    backend.rejectListWs = true;
    backend.denyReads = true;
    const hass = createFakeHass(ENTITY, backend);
    card.setConfig({ entity: ENTITY });
    card.hass = hass;
    await settle(20);
    await card.updateComplete;

    const draft = card.shadowRoot!.querySelector('#hl-draft') as HTMLTextAreaElement;
    draft.value = 'Bread';
    draft.dispatchEvent(new Event('input'));
    await card.updateComplete;
    const add = card.shadowRoot!.querySelector('button.primary') as HTMLButtonElement;
    expect(add.disabled).toBe(true);
  });

  it('imports items via add_item and never removes completed', async () => {
    const { backend, hass } = await mount();
    const services: string[] = [];
    const original = hass.callService.bind(hass);
    hass.callService = async (...args) => {
      services.push(String(args[1]));
      return original(...args);
    };

    const draft = card.shadowRoot!.querySelector('#hl-draft') as HTMLTextAreaElement;
    draft.value = 'Bread\nButter';
    draft.dispatchEvent(new Event('input'));
    await card.updateComplete;
    (card.shadowRoot!.querySelector('button.primary') as HTMLButtonElement).click();
    await settle();
    await card.updateComplete;
    (previewRoot().querySelector('.preview button.primary') as HTMLButtonElement).click();
    await settle(20);
    await card.updateComplete;

    expect(backend.items.some((i) => i.summary === 'Bread')).toBe(true);
    expect(backend.items.some((i) => i.summary === 'Butter')).toBe(true);
    expect(services).toContain('add_item');
    expect(services).not.toContain('remove_completed_items');
    expect(services).not.toContain('update_item');
  });

  it('dedupes against incomplete only (completed can buy again)', async () => {
    await mount(
      createBackend([
        { uid: '1', summary: 'Milk', status: 'completed' },
        { uid: '2', summary: 'Eggs', status: 'needs_action' },
      ]),
    );
    const draft = card.shadowRoot!.querySelector('#hl-draft') as HTMLTextAreaElement;
    draft.value = 'Milk\nEggs';
    draft.dispatchEvent(new Event('input'));
    await card.updateComplete;
    (card.shadowRoot!.querySelector('button.primary') as HTMLButtonElement).click();
    await settle();
    await card.updateComplete;

    const preview = previewRoot().querySelector('.preview');
    expect(preview).toBeTruthy();
    expect(preview!.textContent).toMatch(/Milk/);
    expect(preview!.textContent).toMatch(/duplicates skipped/i);
  });

  it('renders untrusted preview text without HTML execution', async () => {
    await mount();
    const draft = card.shadowRoot!.querySelector('#hl-draft') as HTMLTextAreaElement;
    draft.value = '<img src=x onerror=alert(1)>\nEggs';
    draft.dispatchEvent(new Event('input'));
    await card.updateComplete;
    (card.shadowRoot!.querySelector('button.primary') as HTMLButtonElement).click();
    await settle();
    await card.updateComplete;
    const preview = previewRoot().querySelector('.preview');
    expect(preview?.querySelector('img')).toBeNull();
    expect(preview?.textContent).toContain('<img src=x onerror=alert(1)>');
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

    const preview = previewRoot().querySelector('.preview');
    expect(preview).toBeTruthy();
    expect(preview!.textContent).toMatch(/duplicates skipped/i);
    expect(preview!.querySelector('input[type="checkbox"]')).toBeTruthy();
  });
});
