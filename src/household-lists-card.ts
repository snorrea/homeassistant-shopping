import { LitElement, html, nothing } from 'lit';
import { property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { dedupeCandidates, parseGroceryList } from './domain/parse-list.js';
import {
  applyOptimisticStatus,
  filterActive,
  findByUid,
  itemKey,
  reconcileSnapshot,
  type PendingMutation,
} from './domain/reconcile.js';
import {
  addItem,
  detectCapabilities,
  listItems,
  subscribeItems,
  TodoAdapterError,
  updateItemStatus,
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
  type UndoState,
  UNDO_WINDOW_MS,
} from './types.js';
import { cardStyles } from './ui/styles.js';

interface PreviewState {
  selected: string[];
  skippedCount: number;
  skippedDuplicates: string[];
  allowDuplicates: boolean;
  raw: string;
}

export class HouseholdListsCard extends LitElement {
  static override styles = cardStyles;

  @property({ attribute: false }) hass?: HomeAssistant;

  @state() private _config?: HouseholdListsCardConfig;
  @state() private _items: TodoItem[] = [];
  @state() private _loadState: CardLoadState = 'idle';
  @state() private _errorMessage = '';
  @state() private _draft = '';
  @state() private _preview: PreviewState | null = null;
  @state() private _importing = false;
  @state() private _importProgress: ImportProgress | null = null;
  @state() private _undo: UndoState | null = null;
  @state() private _busyUids: string[] = [];
  @state() private _announce = '';
  @state() private _capabilities: TodoCapabilities | null = null;
  @state() private _subscribeMode: 'subscribe' | 'fallback' | null = null;
  @state() private _missingUids = false;

  private _generation = 0;
  private _readSeq = 0;
  private _pending: PendingMutation[] = [];
  private _subscription: SubscribeHandle | null = null;
  private _entityId: string | null = null;
  private _lastEntityState: string | null = null;
  private _undoTimer: ReturnType<typeof setTimeout> | null = null;
  private _visibilityHandler = () => void this._onVisibility();
  private _connected = false;

  static getStubConfig(): HouseholdListsCardConfig {
    return {
      entity: 'todo.shopping_list',
      title: 'Shopping',
      hide_completed: true,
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
      hide_completed: config.hide_completed !== false,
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
    return 6;
  }

  getGridOptions(): Record<string, unknown> {
    return { columns: 12, rows: 6 };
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
    this._clearUndoTimer();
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

  /** True when this card instance/entity no longer owns the in-flight work. */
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
    this._pending = [];
    this._items = [];
    this._busyUids = [];
    this._importing = false;
    this._preview = null;
    this._importProgress = null;
    this._missingUids = false;
    this._entityId = null;
    this._clearUndoTimer();
    this._undo = null;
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
      if (handle.mode === 'fallback') {
        // Initial snapshot already delivered by subscribeItems fallback path.
      }
    } catch (err) {
      if (generation !== this._generation) return;
      this._applyAdapterError(err);
    }
  }

  /** @returns true when an authoritative snapshot was applied for this request. */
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
    const reconciled = reconcileSnapshot(items, this._pending, generation);
    this._items = reconciled;
    // Drop pending mutations confirmed by server, or removed remotely.
    this._pending = this._pending.filter((p) => {
      const server = findByUid(items, p.uid);
      if (!server) return false;
      return server.status !== p.expectedStatus;
    });
    const active = filterActive(reconciled, this._config?.hide_completed !== false);
    this._missingUids = active.some((item) => !item.uid);
    this._loadState = active.length === 0 ? 'empty' : 'ready';
    // Do not clear _errorMessage here — import/mutation errors must survive refresh.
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

  private _activeItems(): TodoItem[] {
    return filterActive(this._items, this._config?.hide_completed !== false);
  }

  private _onDraftInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this._draft = target.value;
    if (this._preview) this._preview = null;
  }

  /**
   * Keep the native textarea value in sync without resetting selection/focus
   * when remote list updates re-render the card. Pass force=true after
   * programmatic draft changes (import success / partial failure rewrite).
   */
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

    // Always show preview when duplicates were skipped so Allow duplicates is reachable.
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
    if (this._importing || this._loadState === 'offline') return;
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
      // Single duplicate — show preview so Allow duplicates is available.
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
    // Entity/config supersession: do not paint UI for the old list.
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
        remaining[i] = ''; // mark done
        if (this._isStaleOp(generation, entityId)) {
          await this._abortImport(generation, entityId, confirmed, remaining.slice(i + 1));
          return;
        }
      } catch (err) {
        if (this._isStaleOp(generation, entityId)) {
          await this._abortImport(generation, entityId, confirmed, remaining.slice(i));
          return;
        }
        // Ambiguous network: refresh and stop without blind retry.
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

  private _setBusy(uid: string, busy: boolean): void {
    if (busy) {
      if (!this._busyUids.includes(uid)) this._busyUids = [...this._busyUids, uid];
      return;
    }
    this._busyUids = this._busyUids.filter((id) => id !== uid);
  }

  private async _completeItem(item: TodoItem): Promise<void> {
    if (
      !item.uid ||
      this._busyUids.includes(item.uid) ||
      this._importing ||
      this._loadState === 'offline' ||
      this._loadState === 'loading' ||
      this.hass?.connection?.connected === false
    ) {
      return;
    }
    if (!this._capabilities?.canUpdate) {
      this._errorMessage = 'This list does not support updating items.';
      this._announce = this._errorMessage;
      return;
    }

    const hass = this.hass;
    const entityId = this._entityId;
    if (!hass || !entityId) return;

    const uid = item.uid;
    const generation = this._generation;
    this._setBusy(uid, true);
    this._pending = [
      ...this._pending,
      { uid, expectedStatus: 'completed', generation },
    ];
    this._items = applyOptimisticStatus(this._items, uid, 'completed');
    const active = this._activeItems();
    this._loadState = active.length === 0 ? 'empty' : 'ready';

    try {
      await updateItemStatus(hass, entityId, uid, 'completed');
      if (this._isStaleOp(generation, entityId)) {
        this._setBusy(uid, false);
        return;
      }
      this._showUndo({ uid, summary: item.summary, expiresAt: Date.now() + UNDO_WINDOW_MS });
      this._announce = `Completed ${item.summary}. Undo available.`;
      this._setBusy(uid, false);
      await this._refreshItems();
    } catch (err) {
      if (this._isStaleOp(generation, entityId)) {
        this._setBusy(uid, false);
        return;
      }
      this._pending = this._pending.filter(
        (p) => !(p.uid === uid && p.generation === generation),
      );
      const refreshed = await this._refreshItems();
      if (this._isStaleOp(generation, entityId)) {
        this._setBusy(uid, false);
        return;
      }
      const serverItem = findByUid(this._items, uid);
      if (refreshed && serverItem?.status === 'completed') {
        // Ambiguous write error but server shows completed — treat as success.
        this._showUndo({
          uid,
          summary: item.summary,
          expiresAt: Date.now() + UNDO_WINDOW_MS,
        });
        this._errorMessage = '';
        this._announce = `Completed ${item.summary}. Undo available.`;
        this._setBusy(uid, false);
        return;
      }
      if (!refreshed) {
        // Avoid a false completed UI when the authoritative refresh did not apply.
        this._items = applyOptimisticStatus(this._items, uid, 'needs_action');
        const activeAfter = this._activeItems();
        this._loadState = activeAfter.length === 0 ? 'empty' : 'ready';
      }
      const msg =
        err instanceof TodoAdapterError ? err.message : 'Could not complete the item.';
      this._errorMessage = msg;
      this._announce = msg;
      this._setBusy(uid, false);
    }
  }

  private _showUndo(undo: UndoState): void {
    this._clearUndoTimer();
    this._undo = undo;
    this._undoTimer = setTimeout(() => {
      this._undo = null;
      this._undoTimer = null;
    }, Math.max(0, undo.expiresAt - Date.now()));
  }

  private _clearUndoTimer(): void {
    if (this._undoTimer) {
      clearTimeout(this._undoTimer);
      this._undoTimer = null;
    }
  }

  private async _undoComplete(): Promise<void> {
    const undo = this._undo;
    if (
      !undo ||
      this._busyUids.includes(undo.uid) ||
      this._loadState === 'offline' ||
      this._loadState === 'loading' ||
      this._importing ||
      this.hass?.connection?.connected === false
    ) {
      return;
    }
    const hass = this.hass;
    const entityId = this._entityId;
    if (!hass || !entityId) return;

    const savedUndo = undo;
    this._setBusy(undo.uid, true);
    this._clearUndoTimer();
    this._undo = null;
    const generation = this._generation;
    this._pending = [
      ...this._pending,
      { uid: undo.uid, expectedStatus: 'needs_action', generation },
    ];
    this._items = applyOptimisticStatus(this._items, undo.uid, 'needs_action');

    try {
      await updateItemStatus(hass, entityId, undo.uid, 'needs_action');
      if (this._isStaleOp(generation, entityId)) {
        this._setBusy(undo.uid, false);
        return;
      }
      this._announce = `Restored ${undo.summary}.`;
      this._setBusy(undo.uid, false);
      await this._refreshItems();
    } catch (err) {
      if (this._isStaleOp(generation, entityId)) {
        this._setBusy(undo.uid, false);
        return;
      }
      this._pending = this._pending.filter(
        (p) => !(p.uid === undo.uid && p.generation === generation),
      );
      const refreshed = await this._refreshItems();
      if (this._isStaleOp(generation, entityId)) {
        this._setBusy(undo.uid, false);
        return;
      }
      if (!refreshed) {
        // Undo failed and we lack a server snapshot: keep the item completed locally.
        this._items = applyOptimisticStatus(this._items, undo.uid, 'completed');
        const activeAfter = this._activeItems();
        this._loadState = activeAfter.length === 0 ? 'empty' : 'ready';
      }
      const msg =
        err instanceof TodoAdapterError
          ? err.message
          : 'Could not undo. The item was not recreated.';
      this._errorMessage = msg;
      this._announce = msg;
      // Restore Undo affordance so the user can retry if the item still exists.
      if (!(err instanceof TodoAdapterError && /no longer on the list/i.test(err.message))) {
        this._showUndo(savedUndo);
      }
      this._setBusy(undo.uid, false);
    }
  }

  private _title(): string {
    return this._config?.title?.trim() || 'Shopping list';
  }

  private _mutationsDisabled(): boolean {
    return (
      this._importing ||
      this._loadState === 'loading' ||
      this._loadState === 'idle' ||
      this._loadState === 'offline' ||
      this._loadState === 'unavailable' ||
      this._loadState === 'unauthorized' ||
      this._isDisconnected() ||
      !this._entityId ||
      !this._capabilities?.canCreate
    );
  }

  override render() {
    const active = this._activeItems();
    const canUpdate = this._capabilities?.canUpdate ?? false;

    return html`
      <div class="card" role="region" aria-label=${this._title()}>
        <div class="header">
          <h2>${this._title()}</h2>
          <span class="count" aria-live="polite">${active.length} items</span>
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
        ${this._renderList(active, canUpdate)}
        ${this._renderUndo()}

        <div class="sr-only" role="status" aria-live="polite">${this._announce}</div>
        <span class="sr-only">Household Lists v${CARD_VERSION}</span>
      </div>
    `;
  }

  private _renderBanner() {
    if (this._loadState === 'loading') {
      return html`<p class="status-banner" data-tone="info">Loading list…</p>`;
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
    if (this._missingUids) {
      return html`<p class="status-banner" data-tone="warn" role="status">
        Some items lack a backend identifier (uid), so they cannot be checked off from this card.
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

  private _renderList(active: TodoItem[], canUpdate: boolean) {
    if (this._loadState === 'loading') return nothing;
    if (
      this._loadState === 'unavailable' ||
      this._loadState === 'unauthorized' ||
      this._loadState === 'error'
    ) {
      return nothing;
    }
    if (active.length === 0) {
      return html`<p class="empty">List is empty. Paste groceries above to get started.</p>`;
    }
    return html`
      <ul class="item-list" aria-label="Active shopping items">
        ${repeat(
          active,
          (item, index) => itemKey(item, index),
          (item) => html`
            <li>
              <button
                class="item-row"
                type="button"
                ?disabled=${!canUpdate ||
                !item.uid ||
                this._busyUids.includes(item.uid) ||
                this._loadState === 'offline'}
                aria-label=${`Mark ${item.summary} complete`}
                @click=${() => void this._completeItem(item)}
              >
                <span class="check" aria-hidden="true"></span>
                <span class="item-text">${item.summary}</span>
              </button>
            </li>
          `,
        )}
      </ul>
    `;
  }

  private _renderUndo() {
    if (!this._undo) return nothing;
    return html`
      <div class="undo-bar" role="status">
        <span>Completed “${this._undo.summary}”</span>
        <button type="button" @click=${() => void this._undoComplete()}>Undo</button>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'household-lists-card': HouseholdListsCard;
  }
}
