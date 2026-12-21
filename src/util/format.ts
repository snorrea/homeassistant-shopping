import { messages } from '../i18n.js';

export function addedCountMessage(count: number, skipped = 0, t = messages()): string {
  const added = t.added(count);
  if (skipped === 0) return added;
  return `${added} ${t.alreadyListed(skipped)}`;
}

export function interruptedImportMessage(confirmed: number, t = messages()): string {
  if (confirmed <= 0) return t.interrupted;
  return `${t.interruptedAfter(confirmed)} ${t.refresh}`;
}

export function importStoppedMessage(
  confirmed: number,
  total: number,
  detail?: string,
  t = messages(),
): string {
  if (detail) return `${t.stopped(confirmed, total)}: ${detail}`;
  return `${t.stopped(confirmed, total)}. ${t.refresh}`;
}
