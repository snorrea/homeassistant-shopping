import { LitElement, css, html, nothing } from 'lit';
import { property, state } from 'lit/decorators.js';
import { cardTitle, isTodoEntityId } from '../domain/card-config.js';
import { canCreateItems, isAvailableTodoState } from '../ha/todo-adapter.js';
import { ELEMENT_NAME, LEGACY_ELEMENT_NAME } from '../types.js';
import type { HomeAssistant, LegacyHouseholdListsCardConfig } from '../types.js';

const EDITOR_NAME = 'household-list-intake-card-editor';
type EditorConfig = Partial<LegacyHouseholdListsCardConfig> & Record<string, unknown>;

class HouseholdListCardEditor extends LitElement {
  static override styles = css`
    :host {
      display: grid;
      gap: 1rem;
    }

    label {
      display: grid;
      gap: 0.35rem;
    }

    select,
    input:not([type='checkbox']) {
      box-sizing: border-box;
      width: 100%;
      min-height: 44px;
      padding-inline: 0.6rem;
      border: 1px solid var(--divider-color);
      border-radius: 6px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
      font: inherit;
    }

    .checkbox {
      display: flex;
      align-items: center;
      min-height: 44px;
      gap: 0.5rem;
    }
  `;

  @property({ attribute: false }) hass?: HomeAssistant;
  @state() private _config: EditorConfig = {};

  setConfig(config: EditorConfig): void {
    this._config = config;
  }

  private _change(changes: Partial<LegacyHouseholdListsCardConfig>): void {
    this._config = { ...this._config, ...changes };
    this.dispatchEvent(
      new CustomEvent('config-changed', {
        detail: { config: this._config },
        bubbles: true,
        composed: true,
      }),
    );
  }

  override render() {
    const { entity, title, type, hide_completed: hideCompleted } = this._config;
    const entities = Object.keys(this.hass?.states ?? {})
      .filter(isTodoEntityId)
      .sort();
    if (entity && !entities.includes(entity)) entities.unshift(entity);
    const legacy = type === `custom:${LEGACY_ELEMENT_NAME}`;

    return html`
      <label>
        <span id="todo-label">To-do list</span>
        <select
          aria-labelledby="todo-label"
          required
          @change=${(event: Event) =>
            this._change({ entity: (event.target as HTMLSelectElement).value })}
        >
          <option value="" disabled .selected=${!entity}>Select a to-do list</option>
          ${entities.map((id) => {
            const state = this.hass?.states[id];
            const name = state?.attributes.friendly_name;
            const hint = !isAvailableTodoState(state)
              ? ' — unavailable'
              : this.hass && !canCreateItems(this.hass, id)
                ? ' — read-only'
                : '';
            return html`<option value=${id} .selected=${entity === id}>
              ${name ? `${name} (${id})` : id}${hint}
            </option>`;
          })}
        </select>
      </label>
      ${
        entities.length === 0
          ? html`<span role="status">Add a to-do list in Home Assistant first.</span>`
          : nothing
      }
      <label>
        Title (optional)
        <input
          type="text"
          placeholder=${legacy ? 'Shopping' : cardTitle(undefined)}
          .value=${title ?? ''}
          @change=${(event: Event) =>
            this._change({ title: (event.target as HTMLInputElement).value })}
        />
      </label>
      ${
        legacy
          ? html`<label class="checkbox">
              <input
                type="checkbox"
                .checked=${hideCompleted !== false}
                @change=${(event: Event) =>
                  this._change({ hide_completed: (event.target as HTMLInputElement).checked })}
              />
              Hide completed items
            </label>`
          : nothing
      }
    `;
  }
}

export function createCardEditor(legacy = false): HouseholdListCardEditor {
  if (!customElements.get(EDITOR_NAME)) {
    customElements.define(EDITOR_NAME, HouseholdListCardEditor);
  }
  const editor = document.createElement(EDITOR_NAME) as HouseholdListCardEditor;
  editor.setConfig({ type: `custom:${legacy ? LEGACY_ELEMENT_NAME : ELEMENT_NAME}` });
  return editor;
}
