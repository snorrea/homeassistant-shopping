import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HouseholdListIntakeCard } from '../../src/household-list-intake-card.js';
import { ELEMENT_NAME } from '../../src/types.js';
import { createBackend, createFakeHass } from '../helpers/fake-hass.js';
import '../../src/index.js';

const ENTITY = 'todo.pantry';

async function settle(ms = 0): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

describe('intake card mandatory behaviors', () => {
  let card: HouseholdListIntakeCard;

  beforeEach(() => {
    HTMLDialogElement.prototype.showModal ??= function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function () {
      this.open = false;
    };
    card = document.createElement(ELEMENT_NAME) as HouseholdListIntakeCard;
    document.body.appendChild(card);
  });

  afterEach(() => {
    card.remove();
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

  async function enterDraft(text: string) {
    const draft = card.shadowRoot!.querySelector('textarea')!;
    draft.value = text;
    draft.dispatchEvent(new Event('input'));
    await card.updateComplete;
    return draft;
  }

  function addButton() {
    return card.shadowRoot!.querySelector<HTMLButtonElement>('.composer button')!;
  }

  function confirmButton() {
    return card.shadowRoot!.querySelector<HTMLButtonElement>('dialog button.primary')!;
  }

  it.each([
    ['en', 'Add to list', 'Confirm import', 'Added 1 item.'],
    ['fr', 'Ajouter à la liste', 'Confirmer l’importation', '1 article ajouté.'],
    ['de', 'Zur Liste hinzufügen', 'Import bestätigen', '1 Eintrag hinzugefügt.'],
    ['nb', 'Legg til i listen', 'Bekreft import', 'La til 1 vare.'],
    ['is', 'Bæta við lista', 'Staðfesta innflutning', 'Bætti við 1 vöru.'],
    ['fo', 'Legg afturat listanum', 'Vátta innlestur', 'Legði 1 vøru afturat.'],
  ] as const)(
    'uses %s throughout the import without translating items',
    async (language, add, confirm, result) => {
      const { backend } = await mount();
      card.setConfig({ entity: ENTITY, language });
      await enterDraft('Milk\nSmør 🧈');
      const root = card.shadowRoot!;
      expect(root.querySelector('h2')?.textContent).toBe(add);
      expect(addButton().textContent?.trim()).toBe(add);
      addButton().click();
      await settle();
      expect(root.querySelector('dialog')?.lang).toBe(language);
      expect(root.querySelector('li')?.textContent).toBe('Smør 🧈');
      expect(confirmButton().textContent?.trim()).toBe(confirm);
      confirmButton().click();
      await settle();
      expect(root.querySelector('.import-result')?.textContent).toBe(result);
      expect(backend.items.map((item) => item.summary)).toEqual(['Milk', 'Smør 🧈']);
    },
  );

  it('updates a visible error and preview in place and keeps the title and draft', async () => {
    await mount();
    const config = { entity: ENTITY, title: 'Hjemme' };
    const draft = await enterDraft('-');
    addButton().click();
    await settle();
    card.setConfig({ ...config, language: 'nb' });
    await card.updateComplete;
    expect(card.shadowRoot!.querySelector('[role=alert]')?.textContent).toContain(
      'Fant ingen varer',
    );
    await enterDraft('Milk\nPære');
    addButton().click();
    await settle();
    card.setConfig({ ...config, language: 'de' });
    await card.updateComplete;
    expect(card.shadowRoot!.querySelector('h2')?.textContent).toBe('Hjemme');
    expect(draft.value).toBe('Milk\nPære');
    expect(card.shadowRoot!.querySelector('dialog[open]')?.textContent).toContain(
      '1 Duplikat übersprungen',
    );
    expect(confirmButton().textContent?.trim()).toBe('Import bestätigen');
  });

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
    confirmButton().click();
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

    const preview = card.shadowRoot!.querySelector('.preview');
    expect(preview).toBeTruthy();
    expect(preview!.textContent).toMatch(/Milk/);
    expect(preview!.textContent).toMatch(/duplicate skipped/i);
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
    const preview = card.shadowRoot!.querySelector('.preview');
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
    draft.value = 'Milk\nmilk';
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
    expect(preview!.textContent).toMatch(/no new items selected/i);
    expect(preview!.querySelector('input[type="checkbox"]')).toBeTruthy();
  });

  it('keeps the draft while the entity is missing, read-only, or unavailable', async () => {
    const backend = createBackend();
    card.setConfig({ entity: ENTITY });
    card.hass = createFakeHass(ENTITY, backend, { missingEntity: true });
    const draft = await enterDraft('Brød');
    expect(card.shadowRoot?.textContent).toMatch(/is unavailable/i);
    expect(addButton().disabled).toBe(true);

    const hass = createFakeHass(ENTITY, backend, { supportedFeatures: 0 });
    card.hass = hass;
    await settle();
    expect(card.shadowRoot?.textContent).toMatch(/read-only/i);
    expect(addButton().disabled).toBe(true);

    hass.states[ENTITY]!.attributes.supported_features = 1;
    card.hass = { ...hass };
    await card.updateComplete;
    expect(addButton().disabled).toBe(false);

    hass.states[ENTITY]!.state = 'unavailable';
    card.hass = { ...hass };
    await card.updateComplete;
    expect(addButton().disabled).toBe(true);
    expect(draft.value).toBe('Brød');
    expect(backend.subscribers).toHaveLength(0);

    hass.states[ENTITY]!.state = '0';
    card.hass = { ...hass };
    await settle();
    expect(addButton().disabled).toBe(false);
    expect(backend.subscribers).toHaveLength(1);
  });

  it('requires another confirmation when a remote client changes the preview', async () => {
    const { backend } = await mount();
    await enterDraft('Bread\nButter');
    addButton().click();
    await settle();

    // No subscription event yet. Confirmation must still read the latest list.
    backend.items.push({ uid: '2', summary: 'Bread', status: 'needs_action' });
    confirmButton().click();
    await settle();
    expect(card.shadowRoot?.querySelector('dialog')?.textContent).toMatch(/list changed/i);
    expect(card.shadowRoot?.querySelector('.preview li')?.textContent).toBe('Butter');
    expect(backend.items.map((item) => item.summary)).toEqual(['Milk', 'Bread']);

    confirmButton().click();
    await settle();
    expect(backend.items.map((item) => item.summary)).toEqual(['Milk', 'Bread', 'Butter']);
  });

  it('uses the fresh list response if an older subscription event arrives during confirmation', async () => {
    const { backend, hass } = await mount();
    await enterDraft('Bread\nButter');
    addButton().click();
    await settle();

    const previous = [...backend.items];
    backend.items.push({ uid: '2', summary: 'Bread', status: 'needs_action' });
    const list = hass.callWS;
    hass.callWS = async (message) => {
      // Stale subscribe payloads during the confirm recheck must not win over listItems.
      for (const sub of backend.subscribers) sub({ items: previous });
      return list(message);
    };
    confirmButton().click();
    await settle();
    expect(card.shadowRoot?.querySelector('dialog')?.textContent).toMatch(/list changed/i);
    expect(card.shadowRoot?.querySelector('.preview li')?.textContent).toBe('Butter');
    expect(backend.items.map((item) => item.summary)).toEqual(['Milk', 'Bread']);
  });

  it('skips a later item when another client adds it during a batch', async () => {
    const { backend, hass } = await mount();
    const add = hass.callService;
    hass.callService = async (...args: Parameters<typeof add>) => {
      await add(...args);
      if (args[2]?.item === 'Bread') {
        await add('todo', 'add_item', { item: 'Butter' }, { entity_id: ENTITY });
      }
    };
    await enterDraft('Bread\nButter');
    addButton().click();
    await settle();
    confirmButton().click();
    await settle();
    expect(backend.items.map((item) => item.summary)).toEqual(['Milk', 'Bread', 'Butter']);
    expect(card.shadowRoot?.textContent).toMatch(/added 1 item.*skipped 1 duplicate/i);
  });

  it('uses a one-shot read if the initial subscription event has no item payload', async () => {
    const backend = createBackend();
    const hass = createFakeHass(ENTITY, backend);
    hass.connection.subscribeMessage = async (callback) => {
      callback({} as Parameters<typeof callback>[0]);
      return () => undefined;
    };
    card.setConfig({ entity: ENTITY });
    card.hass = hass;
    await enterDraft('Bread');
    await settle();
    expect(addButton().disabled).toBe(false);
  });

  it('keeps only unfinished items for retry after a failed service call', async () => {
    const { backend, hass } = await mount();
    const add = hass.callService;
    hass.callService = vi.fn(async (...args: Parameters<typeof add>) => {
      if (args[2]?.item === 'Butter') throw new Error('Provider is busy');
      return add(...args);
    });
    const draft = await enterDraft('Bread\nButter\nEggs');
    addButton().click();
    await settle();
    confirmButton().click();
    await settle();
    expect(backend.items.map((item) => item.summary)).toEqual(['Milk', 'Bread']);
    expect(draft.value).toBe('Butter\nEggs');
    expect(card.shadowRoot?.textContent).toMatch(/provider is busy/i);

    hass.callService = add;
    addButton().click();
    await settle();
    confirmButton().click();
    await settle();
    expect(backend.items.map((item) => item.summary)).toEqual(['Milk', 'Bread', 'Butter', 'Eggs']);
    expect(draft.value).toBe('');
  });

  it('stops a running import when the list changes and ignores the old subscription', async () => {
    const { backend, hass } = await mount();
    const add = hass.callService;
    let finishWrite!: () => void;
    const pendingWrite = new Promise<void>((resolve) => {
      finishWrite = resolve;
    });
    hass.callService = async (...args: Parameters<typeof add>) => {
      await pendingWrite;
      return add(...args);
    };
    const draft = await enterDraft('Bread\nButter');
    addButton().click();
    await settle();
    confirmButton().click();
    await settle();

    const next = createBackend();
    card.setConfig({ entity: 'todo.weekend' });
    card.hass = createFakeHass('todo.weekend', next);
    finishWrite();
    await settle();
    expect(backend.items.map((item) => item.summary)).toEqual(['Milk', 'Bread']);
    expect(backend.subscribers).toHaveLength(0);
    expect(next.items).toEqual([]);
    expect(draft.value).toBe('Bread\nButter');
    expect(addButton().disabled).toBe(false);
  });

  it('keeps remaining items when the connection drops during an import', async () => {
    const { backend, hass } = await mount();
    const add = hass.callService;
    hass.callService = async (...args: Parameters<typeof add>) => {
      const result = await add(...args);
      hass.connection.connected = false;
      card.hass = { ...hass };
      return result;
    };
    const draft = await enterDraft('Bread\nButter');
    addButton().click();
    await settle();
    confirmButton().click();
    await settle();
    expect(draft.value).toBe('Butter');
    expect(addButton().disabled).toBe(true);

    hass.connection.connected = true;
    hass.callService = add;
    card.hass = { ...hass };
    await settle();
    addButton().click();
    await settle();
    expect(backend.items.map((item) => item.summary)).toEqual(['Milk', 'Bread', 'Butter']);
  });
});
