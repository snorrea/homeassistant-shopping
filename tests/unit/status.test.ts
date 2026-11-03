import { describe, expect, it } from 'vitest';
import { bannerModel, incompleteSummaries } from '../../src/domain/status.js';

describe('status helpers', () => {
  it('lists incomplete summaries only', () => {
    expect(
      incompleteSummaries([
        { summary: 'Milk', status: 'needs_action' },
        { summary: 'Eggs', status: 'completed' },
      ]),
    ).toEqual(['Milk']);
  });

  it('builds banner models by load state', () => {
    expect(
      bannerModel({ loadState: 'loading', errorMessage: '', importProgress: null }),
    ).toEqual({ tone: 'info', message: 'Connecting to list…' });

    expect(
      bannerModel({
        loadState: 'ready',
        errorMessage: 'Parse failed',
        importProgress: null,
      }),
    ).toMatchObject({ tone: 'error', alert: true });

    expect(
      bannerModel({
        loadState: 'ready',
        errorMessage: '',
        importProgress: {
          current: 1,
          total: 2,
          confirmed: 1,
          failed: ['Butter'],
        },
      }),
    ).toMatchObject({ tone: 'warn' });
  });
});
