import { css } from 'lit';

export const cardStyles = css`
  :host {
    display: block;
    --hl-gap: 0.75rem;
    --hl-touch: 44px;
    --hl-radius: var(--ha-card-border-radius, 12px);
    --hl-bg: var(--ha-card-background, var(--card-background-color, var(--primary-background-color)));
    --hl-text: var(--primary-text-color);
    --hl-muted: var(--secondary-text-color);
    --hl-border: var(--ha-card-border-color, var(--divider-color));
    --hl-accent: var(--primary-color);
    --hl-danger: var(--error-color, #db4437);
    --hl-ok: var(--success-color, var(--primary-color));
    color: var(--hl-text);
    font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, inherit));
  }

  ha-card,
  .card {
    background: var(--hl-bg);
    border-radius: var(--hl-radius);
    border: 1px solid var(--hl-border);
    padding: 1rem;
    box-sizing: border-box;
  }

  .header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--hl-gap);
    margin-bottom: 0.75rem;
  }

  h2 {
    margin: 0;
    font-size: 1.15rem;
    font-weight: 600;
    line-height: 1.3;
  }

  .count {
    color: var(--hl-muted);
    font-size: 0.9rem;
    white-space: nowrap;
  }

  .status-banner {
    margin: 0 0 0.75rem;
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

  .composer {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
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
  button:focus-visible,
  .item-row:focus-visible {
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

  .preview {
    border: 1px dashed var(--hl-border);
    border-radius: 8px;
    padding: 0.75rem;
    margin-bottom: 0.75rem;
  }

  .preview h3 {
    margin: 0 0 0.5rem;
    font-size: 0.95rem;
  }

  .preview ul {
    margin: 0 0 0.75rem;
    padding-left: 1.1rem;
    max-height: 12rem;
    overflow: auto;
  }

  .preview li {
    margin: 0.2rem 0;
    word-break: break-word;
  }

  .checkbox-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: var(--hl-touch);
  }

  .item-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .item-row {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    min-height: var(--hl-touch);
    width: 100%;
    text-align: left;
    background: transparent;
    border: none;
    border-radius: 8px;
    padding: 0.35rem 0.4rem;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  .item-row:hover {
    background: color-mix(in srgb, var(--hl-accent) 8%, transparent);
  }

  .check {
    flex: 0 0 auto;
    width: 1.35rem;
    height: 1.35rem;
    border: 2px solid var(--hl-muted);
    border-radius: 4px;
    display: inline-block;
  }

  .item-text {
    flex: 1 1 auto;
    word-break: break-word;
    line-height: 1.35;
  }

  .empty,
  .muted {
    color: var(--hl-muted);
    font-size: 0.95rem;
  }

  .undo-bar {
    position: sticky;
    bottom: 0;
    margin-top: 0.75rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.65rem 0.75rem;
    border-radius: 8px;
    background: color-mix(in srgb, var(--hl-ok) 16%, var(--hl-bg));
    border: 1px solid var(--hl-border);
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

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      transition: none !important;
      animation: none !important;
    }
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
