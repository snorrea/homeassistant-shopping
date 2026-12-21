import manifest from '../hacs.json';
import { HouseholdListIntakeCard } from './household-list-intake-card.js';
import { LegacyHouseholdListsCard } from './legacy-household-lists-card.js';
import { CARD_VERSION, ELEMENT_NAME, LEGACY_ELEMENT_NAME } from './types.js';

if (!customElements.get(ELEMENT_NAME)) {
  customElements.define(ELEMENT_NAME, HouseholdListIntakeCard);
}
if (!customElements.get(LEGACY_ELEMENT_NAME)) {
  customElements.define(LEGACY_ELEMENT_NAME, LegacyHouseholdListsCard);
}

const win = window as Window & {
  customCards?: Array<Record<string, unknown>>;
};
win.customCards ??= [];
if (!win.customCards.some((card) => card.type === ELEMENT_NAME)) {
  win.customCards.push({
    type: ELEMENT_NAME,
    name: manifest.name,
    description:
      'Type or paste your shopping list. Each line becomes a separate item you can check off.',
    preview: true,
    documentationURL: 'https://github.com/snorrea/homeassistant-shopping',
  });

  console.info(
    `%c ${manifest.name} %c v${CARD_VERSION} `,
    'color:#fff;background:#03a9f4;font-weight:700',
    'color:#03a9f4;background:transparent',
  );
}

export { HouseholdListIntakeCard, CARD_VERSION, ELEMENT_NAME };
