import { HouseholdListIntakeCard } from './household-list-intake-card.js';
import { CARD_VERSION, ELEMENT_NAME } from './types.js';

if (!customElements.get(ELEMENT_NAME)) {
  customElements.define(ELEMENT_NAME, HouseholdListIntakeCard);
}

const win = window as Window & {
  customCards?: Array<Record<string, unknown>>;
};
win.customCards = win.customCards || [];
win.customCards.push({
  type: ELEMENT_NAME,
  name: 'Household List Intake',
  description:
    'Bulk paste import companion for a Home Assistant to-do / shopping list (use beside the native list card).',
  preview: true,
  documentationURL: 'https://github.com/snorre/homeassistant-shopping',
});

console.info(
  `%c Household List Intake %c v${CARD_VERSION} `,
  'color:#fff;background:#03a9f4;font-weight:700',
  'color:#03a9f4;background:transparent',
);

export { HouseholdListIntakeCard, CARD_VERSION, ELEMENT_NAME };
