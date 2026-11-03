/** Pluralize a counted noun: `item` / `items`. */
export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return count === 1 ? singular : plural;
}

export function addedCountMessage(count: number): string {
  return `Added ${count} ${pluralize(count, 'item')}.`;
}

export function interruptedImportMessage(confirmed: number): string {
  if (confirmed <= 0) return 'Import interrupted.';
  return `Import interrupted after ${confirmed} confirmed ${pluralize(confirmed, 'add')}. Refresh may show items that already saved.`;
}

export function importStoppedMessage(confirmed: number, total: number, detail?: string): string {
  if (detail) return `Import stopped after ${confirmed} of ${total}: ${detail}`;
  return `Import stopped after ${confirmed} of ${total}. Refresh may show items that already saved.`;
}
