import { nothing, render, type CSSResult, type TemplateResult } from 'lit';

/**
 * Renders the import preview on document.body so a sections-view grid cell
 * cannot clip it under the card below.
 */
export class PreviewPortal {
  private host?: HTMLDivElement;
  private readonly onKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    this.onDismiss();
  };

  constructor(
    private readonly styles: CSSResult,
    private readonly onDismiss: () => void,
  ) {}

  show(template: TemplateResult): void {
    const opening = !this.host;
    const root = this.ensure();
    render(template, root);
    if (!opening) return;
    document.addEventListener('keydown', this.onKeydown);
    root.querySelector<HTMLElement>('[role="dialog"]')?.focus();
  }

  close(): void {
    const host = this.host;
    if (!host) return;
    document.removeEventListener('keydown', this.onKeydown);
    const root = host.shadowRoot;
    if (root) render(nothing, root);
    host.remove();
    this.host = undefined;
  }

  private ensure(): ShadowRoot {
    if (this.host?.shadowRoot) return this.host.shadowRoot;
    const host = document.createElement('div');
    host.setAttribute('data-hl-intake-preview', '');
    const root = host.attachShadow({ mode: 'open' });
    const sheet = this.styles.styleSheet;
    if (sheet) {
      root.adoptedStyleSheets = [sheet];
    } else {
      const style = document.createElement('style');
      style.textContent = this.styles.cssText;
      root.appendChild(style);
    }
    document.body.appendChild(host);
    this.host = host;
    return root;
  }
}
