import { messages } from './i18n.js';
import { LitElement, html, nothing } from 'lit';
import { property, state } from 'lit/decorators.js';
import { normalizeCardConfig, stubCardConfig } from './domain/card-config.js';
import { ELEMENT_NAME } from './types.js';
import type { HomeAssistant, LegacyHouseholdListsCardConfig } from './types.js';
import { createCardEditor } from './ui/card-editor.js';

type NativeCard = HTMLElement & { hass?: HomeAssistant; preview?: boolean };
type CardHelpers = { createCardElement(config: Record<string, unknown>): NativeCard };

/** The original YAML type uses the native list and the current intake card. */
export class LegacyHouseholdListsCard extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @property({ type: Boolean }) preview = false;
  @state() private _stack?: NativeCard;
  @state() private _loadFailed = false;
  private _config?: LegacyHouseholdListsCardConfig;

  static getConfigElement() {
    return createCardEditor(true);
  }

  static getStubConfig(hass?: HomeAssistant, entities?: string[], fallback?: string[]) {
    return { ...stubCardConfig(hass, entities, fallback), hide_completed: true };
  }

  setConfig(config: LegacyHouseholdListsCardConfig): void {
    const next = {
      ...normalizeCardConfig(config),
      hide_completed: config.hide_completed !== false,
    };
    if (
      this._stack &&
      next.entity === this._config?.entity &&
      next.language === this._config.language &&
      next.title === this._config.title &&
      next.hide_completed === this._config.hide_completed
    ) {
      return;
    }
    this._config = next;
    this._stack = undefined;
    this._loadFailed = false;
    void this._loadStack(next);
  }

  getCardSize(): number {
    return 6;
  }

  getGridOptions(): Record<string, unknown> {
    return { columns: 12, rows: 'auto', min_rows: 2 };
  }

  private async _loadStack(config: LegacyHouseholdListsCardConfig): Promise<void> {
    try {
      const { loadCardHelpers } = window as Window & {
        loadCardHelpers?: () => Promise<CardHelpers>;
      };
      const helpers = await loadCardHelpers?.();
      if (config !== this._config) return;
      if (!helpers) {
        this._loadFailed = true;
        return;
      }
      const stack = helpers.createCardElement({
        type: 'vertical-stack',
        cards: [
          {
            type: 'todo-list',
            entity: config.entity,
            title: config.title?.trim() || messages(config.language).shopping,
            hide_completed: config.hide_completed,
            hide_create: true,
          },
          { type: `custom:${ELEMENT_NAME}`, entity: config.entity, language: config.language },
        ],
      });
      // Older frontend versions may return a native stack before its class is loaded.
      stack.addEventListener('ll-upgrade', () => this._updateStack(stack), { once: true });
      this._stack = stack;
    } catch {
      if (config === this._config) this._loadFailed = true;
    }
  }

  protected override willUpdate(): void {
    if (this._stack) this._updateStack(this._stack);
  }

  private _updateStack(stack: NativeCard): void {
    if (stack !== this._stack) return;
    stack.hass = this.hass;
    stack.preview = this.preview;
  }

  override render() {
    if (this._loadFailed) {
      return html`<ha-card>
        <p role="alert" lang=${this._config?.language ?? 'en'}>
          ${messages(this._config?.language).stackFailed}
        </p>
      </ha-card>`;
    }
    return this._stack ?? nothing;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'household-lists-card': LegacyHouseholdListsCard;
  }
}
