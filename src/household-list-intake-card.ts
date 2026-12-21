import { messages, type LocalizedMessage, type Messages } from './i18n.js';
import { LitElement, html, nothing, type TemplateResult } from 'lit';
import { property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { cardTitle, normalizeCardConfig, stubCardConfig } from './domain/card-config.js';
import { planIntake, toIntakePreview, type IntakePreview } from './domain/intake-plan.js';
import { normalizeForCompare } from './domain/parse-list.js';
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
  isAvailableTodoState,
  isOnline,
  listItems,
  errorText,
  loadStateFromAdapterError,
  subscribeItems,
  validateTodoEntity,
  type SubscribeHandle,
} from './ha/todo-adapter.js';
import {
  type CardLoadState,
  type HomeAssistant,
  type HouseholdListIntakeCardConfig,
  type ImportProgress,
  type TodoItem,
} from './types.js';
import { createCardEditor } from './ui/card-editor.js';
import basketIcon from './ui/paste-shop.svg?inline';
import { cardStyles } from './ui/styles.js';
import {
  addedCountMessage,
  interruptedImportMessage,
  importStoppedMessage,
} from './util/format.js';

/** Intake companion: bulk paste/add only. Native HA list owns viewing/check-off. */
export class HouseholdListIntakeCard extends LitElement {
  static override styles = cardStyles;

  @property({ attribute: false })
  set hass(hass: HomeAssistant | undefined) {
    this._hass = hass;
    this._onHassUpdate();
  }

  get hass(): HomeAssistant | undefined {
    return this._hass;
  }

  @property({ type: Boolean }) preview = false;

  @state() private _config?: HouseholdListIntakeCardConfig;
  /** Incomplete summaries for dedupe — never rendered as rows. */
  private _incomplete: string[] = [];
  private _incompleteKeys = new Set<string>();
  @state() private _loadState: CardLoadState = 'loading';
  @state() private _errorMessage?: LocalizedMessage;
  @state() private _draft = '';
  @state() private _preview: IntakePreview | null = null;
  @state() private _listChanged = false;
  @state() private _checkingItems = false;
  @state() private _importing = false;
  @state() private _importProgress: ImportProgress | null = null;
  @state() private _importResult?: LocalizedMessage;

  private _generation = 0;
  private _readSeq = 0;
  private _snapshotSeq = 0;
  private _subscription: SubscribeHandle | null = null;
  private _connection?: HomeAssistant['connection'];
  private _hass?: HomeAssistant;
  private _entityId: string | null = null;
  private _lastEntityState: string | null = null;
  private _visibilityHandler = () => void this._onVisibility();
  private _connected = false;

  static getConfigElement() {
    return createCardEditor();
  }

  static getStubConfig(hass?: HomeAssistant, entities?: string[], fallback?: string[]) {
    return stubCardConfig(hass, entities, fallback);
  }

  setConfig(config: HouseholdListIntakeCardConfig): void {
    const next = normalizeCardConfig(config);
    const entityChanged = this._config?.entity !== next.entity;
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
    this._generation++;
    this._teardownSubscription();
    this._preview = null;
  }

  private _feedback(message: LocalizedMessage, asError = true): void {
    this._importResult = asError ? undefined : message;
    this._errorMessage = asError ? message : undefined;
  }

  private _onHassUpdate(): void {
    const hass = this.hass;
    const entityId = this._config?.entity;
    if (!this._connected || !entityId) return;

    if (!isOnline(hass)) {
      this._preview = null;
      this._loadState = 'offline';
      this._errorMessage = (t) => t.offline;
      return;
    }

    const entity = hass?.states[entityId];
    const entityKey = isAvailableTodoState(entity) ? entity.state : null;
    if (
      this._connection !== hass?.connection ||
      this._loadState === 'offline' ||
      (entityKey === null) !== (this._loadState === 'unavailable')
    ) {
      void this._restartSubscription();
      return;
    }

    if (
      this._subscription?.mode === 'fallback' &&
      entityKey !== this._lastEntityState &&
      !this._checkingItems &&
      !this._importing
    ) {
      this._lastEntityState = entityKey;
      void this._refreshItems();
    }
  }

  private async _onVisibility(): Promise<void> {
    if (
      document.visibilityState === 'visible' &&
      this._subscription?.mode === 'fallback' &&
      !this._checkingItems &&
      !this._importing
    ) {
      await this._refreshItems();
    }
  }

  private _teardownSubscription(): void {
    this._subscription?.unsubscribe();
    this._subscription = null;
  }

  private _opSuperseded(generation: number, entityId: string): boolean {
    return (
      generation !== this._generation ||
      entityId !== this._config?.entity ||
      this.hass?.connection !== this._connection ||
      !this._connected
    );
  }

  private _isStaleOp(generation: number, entityId: string): boolean {
    return (
      this._opSuperseded(generation, entityId) ||
      !isOnline(this.hass) ||
      !isAvailableTodoState(this.hass?.states[entityId])
    );
  }

  private async _restartSubscription(): Promise<void> {
    this._teardownSubscription();
    const generation = ++this._generation;
    this._readSeq = 0;
    this._checkingItems = false;
    this._preview = null;
    this._listChanged = false;
    const entityId = this._config?.entity ?? null;
    if (this._entityId !== entityId) this._importProgress = null;
    this._entityId = entityId;
    this._incomplete = [];
    this._incompleteKeys.clear();
    this._loadState = 'loading';
    this._errorMessage = undefined;

    const hass = this.hass;
    this._connection = hass?.connection;
    const validation = validateTodoEntity(hass, entityId ?? undefined);
    if (!validation.ok) {
      this._applyAdapterError(validation.error);
      return;
    }

    const validEntityId = validation.entityId;
    this._lastEntityState = hass?.states[validEntityId]?.state ?? null;

    try {
      const handle = await subscribeItems(
        hass!,
        validEntityId,
        (items, gen) => {
          // Confirm/add recheck uses listItems as the authoritative snapshot; ignore
          // subscription noise while that fetch is in flight (including stale events).
          if (this._isStaleOp(gen, validEntityId) || this._checkingItems) return;
          this._snapshotSeq++;
          this._receiveItems(items);
        },
        generation,
      );
      if (this._isStaleOp(generation, validEntityId)) {
        handle.unsubscribe();
        return;
      }
      this._subscription = handle;
      if (!handle.receivedItems) await this._refreshItems();
    } catch (err) {
      if (!this._isStaleOp(generation, validEntityId)) this._applyAdapterError(err);
    }
  }

  private async _refreshItems(): Promise<boolean> {
    const generation = this._generation;
    const seq = ++this._readSeq;
    const snapshotSeq = this._snapshotSeq;
    const entityId = this._entityId;
    const hass = this.hass;
    if (!entityId || !hass || this._isStaleOp(generation, entityId)) return false;
    try {
      const items = await listItems(hass, entityId);
      if (this._isStaleOp(generation, entityId) || seq !== this._readSeq) return false;
      if (snapshotSeq === this._snapshotSeq) this._receiveItems(items);
      return true;
    } catch (err) {
      if (this._isStaleOp(generation, entityId) || seq !== this._readSeq) return false;
      this._preview = null;
      this._applyAdapterError(err);
      return false;
    }
  }

  private _receiveItems(items: TodoItem[]): void {
    if (this._loadState !== 'ready') this._errorMessage = undefined;
    this._incomplete = incompleteSummaries(items);
    this._incompleteKeys = new Set(this._incomplete.map(normalizeForCompare));
    this._loadState = 'ready';
  }

  private _applyAdapterError(err: unknown): void {
    this._loadState = loadStateFromAdapterError(err);
    this._errorMessage = (t) => errorText(err, t);
  }

  private _onDraftInput(event: Event): void {
    this._draft = (event.target as HTMLTextAreaElement).value;
    this._importResult = undefined;
    if (this._preview) this._preview = null;
    if (this._errorMessage && this._loadState === 'ready') {
      this._errorMessage = undefined;
    }
  }

  protected override updated(): void {
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog && this._preview && !dialog.open) {
      dialog.showModal();
    } else if (dialog?.open && !this._preview) {
      dialog.close();
      this._focusComposer();
    }
  }

  private _plan(allowDuplicates = false) {
    return planIntake(this._draft, this._incomplete, allowDuplicates);
  }

  private _showPlanError(message: LocalizedMessage): void {
    this._feedback(message);
    this._preview = null;
  }

  private async _checkLatestItems(): Promise<boolean> {
    const generation = this._generation;
    this._checkingItems = true;
    try {
      return await this._refreshItems();
    } finally {
      if (this._generation === generation) this._checkingItems = false;
    }
  }

  private async _onPrimaryAdd(): Promise<void> {
    if (this._mutationsDisabled()) return;
    const draft = this._draft;
    if (!(await this._checkLatestItems()) || draft !== this._draft || this._mutationsDisabled()) {
      return;
    }

    const plan = this._plan(false);
    if (plan.kind === 'error') {
      this._showPlanError(plan.message);
      return;
    }
    this._errorMessage = undefined;
    if (plan.kind === 'import') {
      void this._runImport(plan.items);
      return;
    }
    this._listChanged = false;
    this._preview = plan.preview;
  }

  private _toggleAllowDuplicates(event: Event): void {
    const allowDuplicates = (event.target as HTMLInputElement).checked;
    const plan = this._plan(allowDuplicates);
    if (plan.kind === 'error') {
      this._showPlanError(plan.message);
      return;
    }
    this._errorMessage = undefined;
    this._listChanged = false;
    this._preview = toIntakePreview(plan, allowDuplicates);
  }

  private _cancelPreview(): void {
    this._preview = null;
  }

  private async _confirmPreview(): Promise<void> {
    const previous = this._preview;
    if (!previous?.selected.length || this._mutationsDisabled()) return;
    if (
      !(await this._checkLatestItems()) ||
      previous !== this._preview ||
      this._mutationsDisabled()
    ) {
      return;
    }

    const plan = this._plan(previous.allowDuplicates);
    if (plan.kind === 'error') {
      this._showPlanError(plan.message);
      return;
    }
    const next = toIntakePreview(plan, previous.allowDuplicates);
    if (
      next.skippedCount !== previous.skippedCount ||
      next.selected.some((item, index) => item !== previous.selected[index]) ||
      next.selected.length !== previous.selected.length
    ) {
      this._listChanged = true;
      this._preview = next;
      return;
    }
    void this._runImport(next.selected, next.allowDuplicates);
  }

  private async _runImport(candidates: string[], allowDuplicates = false): Promise<void> {
    if (this._mutationsDisabled()) return;
    const hass = this.hass;
    const entityId = this._entityId;
    if (!hass || !entityId || candidates.length === 0) return;

    const generation = this._generation;
    this._importing = true;
    this._preview = null;
    this._errorMessage = undefined;
    this._importResult = undefined;

    try {
      const result = await runSequentialImport(candidates, {
        addItem: (summary) => addItem(this.hass ?? hass, entityId, summary),
        hasDuplicate: allowDuplicates
          ? undefined
          : (summary) => this._incompleteKeys.has(normalizeForCompare(summary)),
        isStale: () => this._isStaleOp(generation, entityId),
        onProgress: (progress) => {
          this._importProgress = progress;
        },
      });
      if (entityId !== this._config?.entity) return;

      if (result.status === 'failed') {
        this._draft = result.failed.join('\n');
        this._importProgress = failedImportProgress(
          result.confirmed,
          result.failed,
          result.progressIndex,
          result.total,
        );
        this._feedback((t) =>
          importStoppedMessage(result.confirmed, result.total, errorText(result.error, t), t),
        );
      } else if (result.status === 'stale' && result.remaining.length > 0) {
        this._draft = result.remaining.join('\n');
        this._importProgress = retryProgress(result.confirmed, result.remaining);
        if (this._loadState === 'ready' && isOnline(this.hass)) {
          this._feedback((t) => interruptedImportMessage(result.confirmed, t));
        }
      } else {
        this._draft = '';
        this._importProgress = null;
        this._feedback(
          (t) =>
            addedCountMessage(result.confirmed, result.status === 'ok' ? result.skipped : 0, t),
          false,
        );
      }

      if (!this._isStaleOp(generation, entityId)) await this._refreshItems();
    } finally {
      this._importing = false;
      await this.updateComplete;
      if (document.activeElement === document.body) this._focusComposer();
    }
  }

  private _focusComposer(): void {
    if (!this._connected) return;
    const button = this.renderRoot.querySelector<HTMLElement>('button.primary:enabled');
    const draft = this.renderRoot.querySelector<HTMLElement>('#hl-draft:enabled');
    (button ?? draft)?.focus();
  }

  private _canCreate(): boolean {
    return !!this.hass && !!this._entityId && canCreateItems(this.hass, this._entityId);
  }

  private _mutationsDisabled(): boolean {
    // Require a successful silent snapshot (`ready`) so dedupe is not empty-by-accident.
    return (
      this._importing ||
      this._checkingItems ||
      this.preview ||
      this._loadState !== 'ready' ||
      !isOnline(this.hass) ||
      !this._entityId ||
      !isAvailableTodoState(this.hass?.states[this._entityId]) ||
      !this._canCreate()
    );
  }

  override render() {
    const t = messages(this._config?.language);
    const title = cardTitle(this._config);
    const progress = this._importProgress;
    const result =
      this._loadState === 'ready' && !this._errorMessage ? this._importResult?.(t) : '';
    return html`
      <div lang=${this._config?.language ?? 'en'} class="card" role="region" aria-label=${title}>
        <div class="header">
          <img src=${basketIcon} alt="" width="32" height="32" />
          <h2>${title}</h2>
        </div>

        ${this._renderBanner(t)}

        <div class="composer">
          <label class="sr-only" for="hl-draft">${t.addItems}</label>
          <textarea
            id="hl-draft"
            placeholder=${t.placeholder}
            dir="auto"
            rows="3"
            .value=${live(this._draft)}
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
              ${
                this._importing
                  ? `${t.adding} ${progress?.current ?? 0}/${progress?.total ?? 0}`
                  : t.add
              }
            </button>
          </div>
        </div>

        <p class="import-result" role="status">${result}</p>
      </div>
      ${this._previewTemplate(t)}
    `;
  }

  private _renderBanner(t: Messages) {
    const model = bannerModel(
      {
        loadState: this._loadState,
        errorMessage:
          this._errorMessage?.(t) ||
          (this._loadState === 'ready' && !this._canCreate() ? t.locked : ''),
        importProgress: this._importProgress,
      },
      t,
    );
    if (!model) return nothing;
    return html`<p
      class="status-banner"
      data-tone=${model.tone}
      role=${model.alert ? 'alert' : 'status'}
    >
      ${model.message}
      ${
        this._loadState === 'error' || this._loadState === 'unauthorized'
          ? html`<button type="button" @click=${this._restartSubscription}>${t.retry}</button>`
          : nothing
      }
    </p>`;
  }

  private _previewTemplate(t: Messages): TemplateResult {
    const preview = this._preview;
    return html`
      <dialog
        class="preview-layer"
        lang=${this._config?.language ?? 'en'}
        aria-label=${t.preview}
        @cancel=${(event: Event) => {
          event.preventDefault();
          this._cancelPreview();
        }}
        @click=${(event: Event) => {
          if (event.target === event.currentTarget) this._cancelPreview();
        }}
      >
        ${preview ? this._previewContents(preview, t) : nothing}
      </dialog>
    `;
  }

  private _previewContents(preview: IntakePreview, t: Messages): TemplateResult {
    const count = preview.selected.length;
    const canConfirm = count > 0;
    return html`
      <div class="preview">
        <h3>
          ${canConfirm ? t.selection(count) : t.none}
          ${
            preview.skippedCount
              ? html`<span class="muted"> (${t.skipped(preview.skippedCount)}) </span>`
              : nothing
          }
        </h3>
        <p class="muted preview-message" role="status">${this._listChanged ? t.changed : ''}</p>
        ${
          canConfirm
            ? html`<ul>
                ${preview.selected.map((name) => html`<li dir="auto">${name}</li>`)}
              </ul>`
            : html`<p class="muted">${t.hint}</p>`
        }
        <label class="checkbox-row">
          <input
            type="checkbox"
            ?disabled=${this._checkingItems}
            .checked=${preview.allowDuplicates}
            @change=${(event: Event) => this._toggleAllowDuplicates(event)}
          />
          ${t.allow}
        </label>
        <div class="actions">
          <button
            class="primary"
            type="button"
            ?disabled=${!canConfirm || this._mutationsDisabled()}
            @click=${() => this._confirmPreview()}
          >
            ${t.confirm}
          </button>
          <button type="button" autofocus @click=${this._cancelPreview}>${t.cancel}</button>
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
