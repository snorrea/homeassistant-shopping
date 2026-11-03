import { LitElement, html, nothing, render, type TemplateResult } from 'lit';
import { property, state } from 'lit/decorators.js';
import { cardTitle, normalizeCardConfig, stubCardConfig } from './domain/card-config.js';
import { planIntake, toIntakePreview, type IntakePreview } from './domain/intake-plan.js';
import { runSequentialImport } from './domain/run-import.js';
import {
  bannerModel,
  failedImportProgress,
  incompleteSummaries,
  retryProgress,
} from './domain/status.js';
import {
  addItem,
  canCreateItems,
  listItems,
  loadStateFromAdapterError,
  subscribeItems,
  validateTodoEntity,
  type SubscribeHandle,
} from './ha/todo-adapter.js';
import {
  CARD_VERSION,
  type CardLoadState,
  type HomeAssistant,
  type HouseholdListIntakeCardConfig,
  type ImportProgress,
  type TodoItem,
} from './types.js';
import { cardStyles } from './ui/styles.js';
import {
  addedCountMessage,
  interruptedImportMessage,
  pluralize,
} from './util/format.js';

/** Intake companion: bulk paste/add only. Native HA list owns viewing/check-off. */
export class HouseholdListIntakeCard extends LitElement {
  static override styles = cardStyles;

  @property({ attribute: false }) hass?: HomeAssistant;

  @state() private _config?: HouseholdListIntakeCardConfig;
  /** Incomplete summaries for dedupe — never rendered as rows. */
  @state() private _incomplete: string[] = [];
  @state() private _loadState: CardLoadState = 'loading';
  @state() private _errorMessage = '';
  @state() private _draft = '';
  @state() private _preview: IntakePreview | null = null;
  @state() private _importing = false;
  @state() private _importProgress: ImportProgress | null = null;
  @state() private _announce = '';
  @state() private _canCreate = false;
  @state() private _subscribeMode: 'subscribe' | 'fallback' | null = null;

  private _generation = 0;
  private _readSeq = 0;
  private _subscription: SubscribeHandle | null = null;
  private _entityId: string | null = null;
  private _lastEntityState: string | null = null;
  private _visibilityHandler = () => void this._onVisibility();
  private _connected = false;
  /** Body host so the import prompt is not clipped by the section grid cell. */
  private _previewHost?: HTMLDivElement;

  static getStubConfig(): HouseholdListIntakeCardConfig {
    return stubCardConfig();
  }

  setConfig(config: HouseholdListIntakeCardConfig): void {
    const next = normalizeCardConfig(config);
    const entityChanged = this._entityId !== next.entity;
    this._config = next;
    if (entityChanged && this._connected) {
      void this._restartSubscription();
    }
  }

  getCardSize(): number {
    return 3;
  }

  /** `rows: "auto"` so a sections layout follows content instead of a fixed cell. */
  getGridOptions(): Record<string, unknown> {
    return { columns: 12, rows: 'auto', min_rows: 2 };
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
    this._closePreviewPortal();
  }

  private _feedback(message: string, asError = true): void {
    this._announce = message;
    this._errorMessage = asError ? message : '';
  }

  private async _setDraft(value: string): Promise<void> {
    this._draft = value;
    await this.updateComplete;
    this._syncDraftDom(true);
  }

  private _onHassUpdate(): void {
    const hass = this.hass;
    const entityId = this._config?.entity;
    if (!hass || !entityId) return;

    if (hass.connection?.connected === false) {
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

    if (this._subscribeMode === 'fallback' && entityKey !== this._lastEntityState) {
      this._lastEntityState = entityKey;
      void this._refreshItems();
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
    this._incomplete = [];
    this._importing = false;
    this._preview = null;
    this._importProgress = null;
    this._entityId = null;
    this._canCreate = false;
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
    this._canCreate = canCreateItems(hass, entityId);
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
    this._incomplete = incompleteSummaries(items);
    this._loadState = 'ready';
  }

  private _applyAdapterError(err: unknown): void {
    const mapped = loadStateFromAdapterError(err);
    this._loadState = mapped.loadState;
    this._errorMessage = mapped.message;
  }

  private _onDraftInput(event: Event): void {
    this._draft = (event.target as HTMLTextAreaElement).value;
    if (this._preview) this._preview = null;
    if (this._errorMessage && this._loadState === 'ready') {
      this._errorMessage = '';
    }
  }

  private _syncDraftDom(force = false): void {
    const el = this.renderRoot?.querySelector('#hl-draft') as HTMLTextAreaElement | null;
    if (!el || el.value === this._draft) return;
    if (!force && document.activeElement === el) return;
    el.value = this._draft;
  }

  protected override updated(changed: Map<string, unknown>): void {
    // Defer hass reactions so we never mutate reactive state inside updated().
    if (changed.has('hass') && this._connected && this._config) {
      queueMicrotask(() => {
        if (this._connected && this._config) this._onHassUpdate();
      });
    }
    this._syncDraftDom();
    this._syncPreviewPortal();
  }

  private _plan(allowDuplicates = false) {
    return planIntake(this._draft, this._incomplete, allowDuplicates);
  }

  private _showPlanError(message: string): void {
    this._feedback(message);
    this._preview = null;
  }

  private _onPrimaryAdd(): void {
    if (this._mutationsDisabled()) return;

    const plan = this._plan(false);
    if (plan.kind === 'error') {
      this._showPlanError(plan.message);
      return;
    }
    this._errorMessage = '';
    if (plan.kind === 'import') {
      void this._runImport(plan.items);
      return;
    }
    this._preview = plan.preview;
  }

  private _toggleAllowDuplicates(event: Event): void {
    const allowDuplicates = (event.target as HTMLInputElement).checked;
    const plan = this._plan(allowDuplicates);
    if (plan.kind === 'error') {
      this._showPlanError(plan.message);
      return;
    }
    this._errorMessage = '';
    this._preview = toIntakePreview(plan, allowDuplicates);
  }

  private _cancelPreview(): void {
    this._preview = null;
  }

  private _confirmPreview(): void {
    if (!this._preview?.selected.length || this._mutationsDisabled()) return;
    void this._runImport(this._preview.selected);
  }

  private async _finishInterruptedImport(
    generation: number,
    entityId: string,
    confirmed: number,
    remainingLines: string[],
  ): Promise<void> {
    this._importing = false;
    if (this._opSuperseded(generation, entityId)) return;

    const leftover = remainingLines.filter(Boolean);
    await this._setDraft(
      leftover.length > 0 ? leftover.join('\n') : confirmed > 0 ? '' : this._draft,
    );

    this._importProgress = leftover.length > 0 ? retryProgress(confirmed, leftover) : null;

    if (leftover.length === 0 && confirmed > 0) {
      this._feedback(addedCountMessage(confirmed), false);
    } else {
      this._feedback(interruptedImportMessage(confirmed));
    }
    await this._refreshItems();
  }

  private async _runImport(candidates: string[]): Promise<void> {
    if (this._importing || this._mutationsDisabled()) return;
    const hass = this.hass;
    const entityId = this._entityId;
    if (!hass || !entityId || candidates.length === 0) return;

    const generation = this._generation;
    this._importing = true;
    this._preview = null;
    this._errorMessage = '';

    const result = await runSequentialImport(candidates, {
      addItem: (summary) => addItem(hass, entityId, summary),
      isStale: () => this._isStaleOp(generation, entityId),
      onProgress: (progress) => {
        this._importProgress = progress;
      },
    });

    if (result.status === 'stale') {
      await this._finishInterruptedImport(
        generation,
        entityId,
        result.confirmed,
        result.remaining,
      );
      return;
    }

    if (this._opSuperseded(generation, entityId)) {
      this._importing = false;
      return;
    }

    if (result.status === 'failed') {
      await this._refreshItems();
      if (this._opSuperseded(generation, entityId)) {
        this._importing = false;
        return;
      }
      await this._setDraft(result.failed.join('\n'));
      this._importProgress = failedImportProgress(
        result.confirmed,
        result.failed,
        result.progressIndex,
        result.total,
      );
      this._feedback(result.message);
      this._importing = false;
      return;
    }

    await this._setDraft('');
    this._importProgress = null;
    this._importing = false;
    this._feedback(addedCountMessage(result.confirmed), false);
    await this._refreshItems();
  }

  private _mutationsDisabled(): boolean {
    // Require a successful silent snapshot (`ready`) so dedupe is not empty-by-accident.
    return (
      this._importing ||
      this._loadState !== 'ready' ||
      this._isDisconnected() ||
      !this._entityId ||
      !this._canCreate
    );
  }

  override render() {
    const title = cardTitle(this._config);
    const progress = this._importProgress;
    return html`
      <div class="card" role="region" aria-label=${title}>
        <div class="header">
          <h2>${title}</h2>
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
                ? `Adding ${progress?.current ?? 0}/${progress?.total ?? 0}`
                : 'Add to list'}
            </button>
          </div>
        </div>

        <div class="sr-only" role="status" aria-live="polite">${this._announce}</div>
        <span class="sr-only">Household List Intake v${CARD_VERSION}</span>
      </div>
    `;
  }

  private _renderBanner() {
    const model = bannerModel({
      loadState: this._loadState,
      errorMessage: this._errorMessage,
      importProgress: this._importProgress,
    });
    if (!model) return nothing;
    return html`<p
      class="status-banner"
      data-tone=${model.tone}
      role=${model.alert ? 'alert' : 'status'}
    >
      ${model.message}
    </p>`;
  }

  private _previewTemplate(): TemplateResult {
    const preview = this._preview!;
    const canConfirm = preview.selected.length > 0;
    const count = preview.selected.length;
    return html`
      <div
        class="preview-layer"
        @click=${() => this._cancelPreview()}
        @keydown=${(event: KeyboardEvent) => this._onPreviewKeydown(event)}
      >
        <div
          class="preview"
          role="dialog"
          aria-modal="true"
          aria-label="Import preview"
          @click=${(event: Event) => event.stopPropagation()}
        >
          <h3>
            ${canConfirm
              ? html`Add ${count} ${pluralize(count, 'item')}`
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
              @change=${(event: Event) => this._toggleAllowDuplicates(event)}
            />
            Allow duplicates
          </label>
          <div class="actions">
            <button
              class="primary"
              type="button"
              ?disabled=${!canConfirm || this._mutationsDisabled()}
              @click=${() => this._confirmPreview()}
            >
              Confirm import
            </button>
            <button type="button" @click=${() => this._cancelPreview()}>Cancel</button>
          </div>
        </div>
      </div>
    `;
  }

  private _onPreviewKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') this._cancelPreview();
  }

  private _syncPreviewPortal(): void {
    if (!this._preview) {
      this._closePreviewPortal();
      return;
    }
    if (!this._previewHost) {
      const host = document.createElement('div');
      host.setAttribute('data-hl-intake-preview', '');
      const root = host.attachShadow({ mode: 'open' });
      const sheet = cardStyles.styleSheet;
      if (sheet) {
        root.adoptedStyleSheets = [sheet];
      } else {
        const style = document.createElement('style');
        style.textContent = cardStyles.cssText;
        root.appendChild(style);
      }
      document.body.appendChild(host);
      this._previewHost = host;
    }
    render(this._previewTemplate(), this._previewHost.shadowRoot!);
  }

  private _closePreviewPortal(): void {
    const host = this._previewHost;
    if (!host) return;
    const root = host.shadowRoot;
    if (root) render(nothing, root);
    host.remove();
    this._previewHost = undefined;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'household-list-intake-card': HouseholdListIntakeCard;
  }
}
