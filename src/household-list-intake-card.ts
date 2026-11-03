import { LitElement, html, nothing } from 'lit';
import { property, state } from 'lit/decorators.js';
import { dedupeCandidates, parseGroceryList } from './domain/parse-list.js';
import {
  addItem,
  detectCapabilities,
  listItems,
  subscribeItems,
  TodoAdapterError,
  validateTodoEntity,
  type SubscribeHandle,
} from './ha/todo-adapter.js';
import {
  CARD_VERSION,
  type CardLoadState,
  type HomeAssistant,
  type HouseholdListsCardConfig,
  type ImportProgress,
  type TodoCapabilities,
  type TodoItem,
} from './types.js';
import { cardStyles } from './ui/styles.js';

interface PreviewState {
  selected: string[];
  skippedCount: number;
  skippedDuplicates: string[];
  allowDuplicates: boolean;
  raw: string;
}

/** Intake companion: bulk paste/add only. Native HA list owns viewing/check-off. */
export class HouseholdListIntakeCard extends LitElement {
  static override styles = cardStyles;

  @property({ attribute: false }) hass?: HomeAssistant;

  @state() private _config?: HouseholdListsCardConfig;
  /** Silent snapshot for dedupe against incomplete items — never rendered as rows. */
  @state() private _items: TodoItem[] = [];
  @state() private _loadState: CardLoadState = 'idle';
  @state() private _errorMessage = '';
  @state() private _draft = '';
  @state() private _preview: PreviewState | null = null;
  @state() private _importing = false;
  @state() private _importProgress: ImportProgress | null = null;
  @state() private _announce = '';
  @state() private _capabilities: TodoCapabilities | null = null;
  @state() private _subscribeMode: 'subscribe' | 'fallback' | null = null;

  private _generation = 0;
  private _readSeq = 0;
  private _subscription: SubscribeHandle | null = null;
  private _entityId: string | null = null;
  private _lastEntityState: string | null = null;
  private _visibilityHandler = () => void this._onVisibility();
  private _connected = false;

  static getStubConfig(): HouseholdListsCardConfig {
    return {
      entity: 'todo.shopping_list',
      title: 'Add to list',
    };
  }

  setConfig(config: HouseholdListsCardConfig): void {
    if (!config || typeof config !== 'object') {
      throw new Error('Invalid configuration');
    }
    if (!config.entity || typeof config.entity !== 'string') {
      throw new Error('You need to define an entity (todo.*)');
    }
    if (!config.entity.startsWith('todo.')) {
      throw new Error('entity must be a todo.* entity');
    }
    const next: HouseholdListsCardConfig = {
      entity: config.entity,
    };
    if (typeof config.title === 'string') next.title = config.title;
    if (typeof config.type === 'string') next.type = config.type;

    const entityChanged = this._entityId !== next.entity;
    this._config = next;
    if (entityChanged && this._connected) {
      void this._restartSubscription();
    }
  }

  getCardSize(): number {
    return 3;
  }

  getGridOptions(): Record<string, unknown> {
    return { columns: 12, rows: 3 };
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._connected = true;
    document.addEventListener('visibilitychange', this._visibilityHandler);
    void this._restartSubscription();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._connected = false;
    document.removeEventListener('visibilitychange', this._visibilityHandler);
    this._teardownSubscription();
  }

  private _onHassUpdate(): void {
    const hass = this.hass;
    const entityId = this._config?.entity;
    if (!hass || !entityId) return;

    const connected = hass.connection?.connected !== false;
    if (!connected) {
      this._loadState = 'offline';
      this._errorMessage = 'Home Assistant is offline. Draft is preserved; writes are disabled.';
      return;
    }

    if (this._loadState === 'offline') {
      void this._restartSubscription();
      return;
    }

    const entity = hass.states[entityId];
    const entityKey = entity ? String(entity.state) : 'missing';
    if (
      this._loadState === 'unavailable' &&
      entity &&
      entity.state !== 'unavailable' &&
      entityKey !== this._lastEntityState
    ) {
      this._lastEntityState = entityKey;
      void this._restartSubscription();
      return;
    }

    if (this._subscribeMode === 'fallback') {
      if (entityKey !== this._lastEntityState) {
        this._lastEntityState = entityKey;
        void this._refreshItems();
      }
    }
  }

  private async _onVisibility(): Promise<void> {
    if (document.visibilityState === 'visible' && this._subscribeMode === 'fallback') {
      await this._refreshItems();
    }
  }

  private _teardownSubscription(): void {
    this._subscription?.unsubscribe();
    this._subscription = null;
    this._subscribeMode = null;
  }

  private _opSuperseded(generation: number, entityId: string): boolean {
    return generation !== this._generation || entityId !== this._entityId || !this._connected;
  }

  private _isDisconnected(): boolean {
    return this.hass?.connection?.connected === false;
  }

  private _isStaleOp(generation: number, entityId: string): boolean {
    return this._opSuperseded(generation, entityId) || this._isDisconnected();
  }

  private async _restartSubscription(): Promise<void> {
    this._teardownSubscription();
    const generation = ++this._generation;
    this._readSeq = 0;
    this._items = [];
    this._importing = false;
    this._preview = null;
    this._importProgress = null;
    this._entityId = null;
    this._loadState = 'loading';
    this._errorMessage = '';

    const validation = validateTodoEntity(this.hass, this._config?.entity);
    if (!validation.ok) {
      this._applyAdapterError(validation.error);
      return;
    }

    const { entityId } = validation;
    this._entityId = entityId;
    const hass = this.hass!;
    this._capabilities = detectCapabilities(hass, entityId);
    this._lastEntityState = hass.states[entityId]?.state ?? null;

    try {
      const handle = await subscribeItems(
        hass,
        entityId,
        (items, gen) => this._receiveItems(items, gen),
        generation,
      );
      if (generation !== this._generation || !this._connected) {
        handle.unsubscribe();
        return;
      }
      this._subscription = handle;
      this._subscribeMode = handle.mode;
    } catch (err) {
      if (generation !== this._generation) return;
      this._applyAdapterError(err);
    }
  }

  private async _refreshItems(): Promise<boolean> {
    const generation = this._generation;
    const seq = ++this._readSeq;
    const entityId = this._entityId;
    const hass = this.hass;
    if (!entityId || !hass) return false;
    try {
      const items = await listItems(hass, entityId);
      if (generation !== this._generation || seq !== this._readSeq) return false;
      this._receiveItems(items, generation);
      return true;
    } catch (err) {
      if (generation !== this._generation || seq !== this._readSeq) return false;
      this._applyAdapterError(err);
      return false;
    }
  }

  private _receiveItems(items: TodoItem[], generation: number): void {
    if (generation !== this._generation || !this._connected) return;
    this._items = items.map((item) => ({ ...item }));
    this._loadState = 'ready';
  }

  private _applyAdapterError(err: unknown): void {
    if (err instanceof TodoAdapterError) {
      this._errorMessage = err.message;
      if (err.code === 'offline') this._loadState = 'offline';
      else if (err.code === 'unauthorized') this._loadState = 'unauthorized';
      else if (err.code === 'unavailable' || err.code === 'invalid_entity')
        this._loadState = 'unavailable';
      else this._loadState = 'error';
      return;
    }
    this._loadState = 'error';
    this._errorMessage = err instanceof Error ? err.message : 'Something went wrong.';
  }

  private _onDraftInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this._draft = target.value;
    if (this._preview) this._preview = null;
    // Clear parse/import banners once the user edits (retry with fresh draft).
    if (this._errorMessage && this._loadState === 'ready') {
      this._errorMessage = '';
    }
  }

  private _syncDraftDom(force = false): void {
    const el = this.renderRoot?.querySelector('#hl-draft') as HTMLTextAreaElement | null;
    if (!el) return;
    if (el.value === this._draft) return;
    if (!force && document.activeElement === el) return;
    el.value = this._draft;
  }

  protected override updated(changed: Map<string, unknown>): void {
    if (changed.has('hass') && this._connected && this._config) {
      this._onHassUpdate();
    }
    this._syncDraftDom();
  }

  private _incompleteSummaries(): string[] {
    return this._items.filter((i) => i.status !== 'completed').map((i) => i.summary);
  }

  private _buildPreview(allowDuplicates = false): void {
    const parsed = parseGroceryList(this._draft);
    if (!parsed.ok) {
      this._errorMessage = parsed.errors.map((e) => e.message).join(' ');
      this._announce = this._errorMessage;
      this._preview = null;
      return;
    }

    const deduped = dedupeCandidates(parsed.items, {
      existingIncomplete: this._incompleteSummaries(),
      allowDuplicates,
    });

    if (deduped.selected.length === 0 && deduped.skippedCount === 0) {
      this._errorMessage = 'No items to import.';
      this._announce = this._errorMessage;
      this._preview = null;
      return;
    }

    this._errorMessage = '';
    this._preview = {
      selected: deduped.selected,
      skippedCount: deduped.skippedCount,
      skippedDuplicates: deduped.skippedDuplicates,
      allowDuplicates,
      raw: this._draft,
    };
  }

  private _onPrimaryAdd(): void {
    if (this._mutationsDisabled()) return;
    if (!this._capabilities?.canCreate) {
      this._errorMessage = 'This list does not support creating items.';
      this._announce = this._errorMessage;
      return;
    }

    const parsed = parseGroceryList(this._draft);
    if (!parsed.ok) {
      this._errorMessage = parsed.errors.map((e) => e.message).join(' ');
      this._announce = this._errorMessage;
      return;
    }

    if (parsed.items.length <= 1) {
      const deduped = dedupeCandidates(parsed.items, {
        existingIncomplete: this._incompleteSummaries(),
        allowDuplicates: false,
      });
      if (deduped.selected.length === 1) {
        void this._runImport(deduped.selected);
        return;
      }
      this._buildPreview(false);
      return;
    }

    this._buildPreview(false);
  }

  private _toggleAllowDuplicates(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this._buildPreview(checked);
  }

  private _cancelPreview(): void {
    this._preview = null;
  }

  private _confirmPreview(): void {
    if (!this._preview || this._importing || this._mutationsDisabled()) return;
    if (this._preview.selected.length === 0) return;
    void this._runImport(this._preview.selected);
  }

  private async _abortImport(
    generation: number,
    entityId: string,
    confirmed: number,
    remainingLines: string[],
  ): Promise<void> {
    this._importing = false;
    if (this._opSuperseded(generation, entityId)) return;

    const leftover = remainingLines.filter(Boolean);
    if (leftover.length > 0) {
      this._draft = leftover.join('\n');
      await this.updateComplete;
      this._syncDraftDom(true);
    } else if (confirmed > 0) {
      this._draft = '';
      await this.updateComplete;
      this._syncDraftDom(true);
    }
    this._importProgress =
      leftover.length > 0
        ? {
            current: confirmed,
            total: confirmed + leftover.length,
            confirmed,
            failed: leftover,
            remaining: leftover,
          }
        : null;
    const msg =
      leftover.length === 0 && confirmed > 0
        ? `Added ${confirmed} item${confirmed === 1 ? '' : 's'}.`
        : confirmed > 0
          ? `Import interrupted after ${confirmed} confirmed add${confirmed === 1 ? '' : 's'}. Refresh may show items that already saved.`
          : 'Import interrupted.';
    if (leftover.length === 0 && confirmed > 0) {
      this._errorMessage = '';
      this._announce = msg;
    } else {
      this._errorMessage = msg;
      this._announce = msg;
    }
    await this._refreshItems();
  }

  private async _runImport(candidates: string[]): Promise<void> {
    if (this._importing || this._mutationsDisabled()) return;
    const hass = this.hass;
    const entityId = this._entityId;
    if (!hass || !entityId) return;
    if (candidates.length === 0) return;

    const generation = this._generation;
    this._importing = true;
    this._preview = null;
    this._errorMessage = '';
    const remaining = [...candidates];
    const failed: string[] = [];
    let confirmed = 0;
    this._importProgress = {
      current: 0,
      total: candidates.length,
      confirmed: 0,
      failed: [],
      remaining: [...remaining],
    };

    for (let i = 0; i < candidates.length; i++) {
      if (this._isStaleOp(generation, entityId)) {
        await this._abortImport(generation, entityId, confirmed, remaining.slice(i));
        return;
      }
      const item = candidates[i]!;
      this._importProgress = {
        current: i + 1,
        total: candidates.length,
        confirmed,
        failed: [...failed],
        remaining: remaining.slice(i),
      };
      try {
        await addItem(hass, entityId, item);
        confirmed += 1;
        remaining[i] = '';
        if (this._isStaleOp(generation, entityId)) {
          await this._abortImport(generation, entityId, confirmed, remaining.slice(i + 1));
          return;
        }
      } catch (err) {
        if (this._isStaleOp(generation, entityId)) {
          await this._abortImport(generation, entityId, confirmed, remaining.slice(i));
          return;
        }
        failed.push(...remaining.slice(i).filter(Boolean));
        const msg =
          err instanceof TodoAdapterError
            ? `Import stopped after ${confirmed} of ${candidates.length}: ${err.message}`
            : `Import stopped after ${confirmed} of ${candidates.length}. Refresh may show items that already saved.`;
        await this._refreshItems();
        if (this._opSuperseded(generation, entityId)) {
          this._importing = false;
          return;
        }
        this._draft = failed.join('\n');
        this._importProgress = {
          current: i + 1,
          total: candidates.length,
          confirmed,
          failed: [...failed],
          remaining: failed,
        };
        this._errorMessage = msg;
        this._announce = msg;
        this._importing = false;
        await this.updateComplete;
        this._syncDraftDom(true);
        return;
      }
    }

    if (this._opSuperseded(generation, entityId)) {
      this._importing = false;
      return;
    }

    this._draft = '';
    this._importProgress = null;
    this._importing = false;
    this._announce = `Added ${confirmed} item${confirmed === 1 ? '' : 's'}.`;
    await this.updateComplete;
    this._syncDraftDom(true);
    await this._refreshItems();
  }

  private _title(): string {
    return this._config?.title?.trim() || 'Add to list';
  }

  private _mutationsDisabled(): boolean {
    // Require a successful silent snapshot (`ready`) so dedupe is not empty-by-accident.
    return (
      this._importing ||
      this._loadState !== 'ready' ||
      this._isDisconnected() ||
      !this._entityId ||
      !this._capabilities?.canCreate
    );
  }

  override render() {
    return html`
      <div class="card" role="region" aria-label=${this._title()}>
        <div class="header">
          <h2>${this._title()}</h2>
        </div>

        ${this._renderBanner()}

        <div class="composer">
          <label class="sr-only" for="hl-draft">Add items</label>
          <textarea
            id="hl-draft"
            placeholder="Paste a grocery list or type an item"
            rows="3"
            ?disabled=${this._importing}
            @input=${this._onDraftInput}
          ></textarea>
          <div class="actions">
            <button
              class="primary"
              type="button"
              ?disabled=${this._mutationsDisabled() || !this._draft.trim()}
              @click=${this._onPrimaryAdd}
            >
              ${this._importing
                ? `Adding ${this._importProgress?.current ?? 0}/${this._importProgress?.total ?? 0}`
                : 'Add to list'}
            </button>
          </div>
        </div>

        ${this._renderPreview()}

        <div class="sr-only" role="status" aria-live="polite">${this._announce}</div>
        <span class="sr-only">Household List Intake v${CARD_VERSION}</span>
      </div>
    `;
  }

  private _renderBanner() {
    if (this._loadState === 'loading') {
      return html`<p class="status-banner" data-tone="info">Connecting to list…</p>`;
    }
    if (this._loadState === 'offline') {
      return html`<p class="status-banner" data-tone="warn">${this._errorMessage}</p>`;
    }
    if (
      this._loadState === 'error' ||
      this._loadState === 'unavailable' ||
      this._loadState === 'unauthorized'
    ) {
      return html`<p class="status-banner" data-tone="error" role="alert">${this._errorMessage}</p>`;
    }
    if (this._errorMessage) {
      return html`<p class="status-banner" data-tone="error" role="alert">${this._errorMessage}</p>`;
    }
    if (this._importProgress && this._importProgress.failed.length > 0) {
      return html`<p class="status-banner" data-tone="warn" role="status">
        Added ${this._importProgress.confirmed}; ${this._importProgress.failed.length} remaining for
        retry.
      </p>`;
    }
    return nothing;
  }

  private _renderPreview() {
    const preview = this._preview;
    if (!preview) return nothing;
    const canConfirm = preview.selected.length > 0;
    return html`
      <div class="preview" role="dialog" aria-label="Import preview">
        <h3>
          ${canConfirm
            ? html`Add ${preview.selected.length} item${preview.selected.length === 1 ? '' : 's'}`
            : html`No new items selected`}
          ${preview.skippedCount
            ? html`<span class="muted">(${preview.skippedCount} duplicates skipped)</span>`
            : nothing}
        </h3>
        ${canConfirm
          ? html`<ul>
              ${preview.selected.map((name) => html`<li>${name}</li>`)}
            </ul>`
          : html`<p class="muted">
              Enable Allow duplicates to include skipped items, or edit the paste.
            </p>`}
        <label class="checkbox-row">
          <input
            type="checkbox"
            .checked=${preview.allowDuplicates}
            @change=${this._toggleAllowDuplicates}
          />
          Allow duplicates
        </label>
        <div class="actions">
          <button
            class="primary"
            type="button"
            ?disabled=${!canConfirm || this._mutationsDisabled()}
            @click=${this._confirmPreview}
          >
            Confirm import
          </button>
          <button type="button" @click=${this._cancelPreview}>Cancel</button>
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'household-list-intake-card': HouseholdListIntakeCard;
  }
}
