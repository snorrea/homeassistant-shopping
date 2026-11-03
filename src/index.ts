import { HouseholdListsCard } from './household-lists-card.js';
import { CARD_VERSION, ELEMENT_NAME } from './types.js';

if (!customElements.get(ELEMENT_NAME)) {
  customElements.define(ELEMENT_NAME, HouseholdListsCard);
}

// Lovelace custom card registry (best-effort; safe if window is plain).
const win = window as Window & {
  customCards?: Array<Record<string, unknown>>;
};
win.customCards = win.customCards || [];
win.customCards.push({
  type: ELEMENT_NAME,
  name: 'Household Lists',
  description: 'Shared shopping list with bulk paste import for Home Assistant to-do entities.',
  preview: true,
  documentationURL: 'https://github.com/snorre/homeassistant-shopping',
});

console.info(
  `%c Household Lists %c v${CARD_VERSION} `,
  'color:#fff;background:#03a9f4;font-weight:700',
  'color:#03a9f4;background:transparent',
);

export { HouseholdListsCard, CARD_VERSION, ELEMENT_NAME };
