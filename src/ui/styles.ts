import { css } from 'lit';

/** Card chrome and the modal preview. */
export const cardStyles = css`
  :host {
    display: block;
    --hl-gap: 0.75rem;
    --hl-touch: 44px;
    --hl-radius: var(--ha-card-border-radius, 12px);
    --hl-bg: var(
      --ha-card-background,
      var(--card-background-color, var(--primary-background-color))
    );
    --hl-text: var(--primary-text-color);
    --hl-muted: var(--secondary-text-color);
    --hl-border: var(--ha-card-border-color, var(--divider-color));
    --hl-accent: var(--primary-color);
    --hl-danger: var(--error-color, #db4437);
    color: var(--hl-text);
    font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, inherit));
  }

  .card {
    background: var(--hl-bg);
    border-radius: var(--hl-radius);
    border: 1px solid var(--hl-border);
    padding: 1rem;
    box-sizing: border-box;
  }

  .header {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-bottom: var(--hl-gap);
  }

  h2 {
    overflow-wrap: anywhere;
    margin: 0;
    font-size: 1.15rem;
    font-weight: 600;
    line-height: 1.3;
  }

  .status-banner {
    margin: 0 0 var(--hl-gap);
    padding: 0.6rem 0.75rem;
    border-radius: 8px;
    background: color-mix(in srgb, var(--hl-accent) 12%, transparent);
    color: var(--hl-text);
    font-size: 0.9rem;
  }

  .status-banner[data-tone='error'] {
    background: color-mix(in srgb, var(--hl-danger) 15%, transparent);
  }

  .status-banner[data-tone='warn'] {
    background: color-mix(in srgb, var(--warning-color, #f4b400) 18%, transparent);
  }

  .status-banner button {
    display: block;
    margin-top: 0.5rem;
  }

  .composer {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-bottom: var(--hl-gap);
  }

  textarea {
    width: 100%;
    min-height: 4.5rem;
    resize: vertical;
    box-sizing: border-box;
    border: 1px solid var(--hl-border);
    border-radius: 8px;
    padding: 0.65rem 0.75rem;
    background: var(--input-fill-color, var(--secondary-background-color, transparent));
    color: var(--hl-text);
    font: inherit;
    line-height: 1.4;
  }

  textarea:focus-visible,
  button:focus-visible {
    outline: 2px solid var(--hl-accent);
    outline-offset: 2px;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
  }

  button {
    min-height: var(--hl-touch);
    min-width: var(--hl-touch);
    padding: 0.55rem 0.9rem;
    border-radius: 8px;
    border: 1px solid var(--hl-border);
    background: var(--secondary-background-color, transparent);
    color: var(--hl-text);
    font: inherit;
    cursor: pointer;
  }

  button.primary {
    background: var(--hl-accent);
    border-color: var(--hl-accent);
    color: var(--text-primary-color, #fff);
  }

  button:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .preview-layer {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    margin: 0;
    border: 0;
    align-items: flex-end;
    justify-content: center;
    padding: max(1rem, env(safe-area-inset-bottom)) 1rem;
    background: transparent;
    box-sizing: border-box;
  }

  .preview-layer[open] {
    display: flex;
  }

  .preview-layer::backdrop {
    background: rgb(0 0 0 / 45%);
  }

  .preview {
    width: min(32rem, 100%);
    max-height: min(70vh, 28rem);
    overflow: auto;
    margin: 0;
    border: 1px solid var(--hl-border);
    border-radius: var(--hl-radius);
    padding: 0.75rem;
    background: var(--hl-bg);
    color: var(--hl-text);
    box-shadow: 0 16px 48px rgb(0 0 0 / 35%);
    box-sizing: border-box;
  }

  .preview h3 {
    margin: 0 0 0.5rem;
    font-size: 0.95rem;
  }

  .preview ul {
    margin: 0 0 var(--hl-gap);
    padding-left: 1.1rem;
    max-height: 12rem;
    overflow: auto;
  }

  .preview li {
    margin: 0.2rem 0;
    word-break: break-word;
  }

  .preview-message:empty {
    margin: 0;
  }

  .import-result {
    margin: 0;
    color: var(--hl-muted);
    font-size: 0.9rem;
  }

  .checkbox-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: var(--hl-touch);
  }

  .muted {
    color: var(--hl-muted);
    font-size: 0.9rem;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  @media (max-width: 420px) {
    .card {
      padding: 0.85rem;
    }

    .actions {
      flex-direction: column;
      align-items: stretch;
    }

    button {
      width: 100%;
    }
  }
`;
