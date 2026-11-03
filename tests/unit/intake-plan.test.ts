import { describe, expect, it } from 'vitest';
import { planIntake } from '../../src/domain/intake-plan.js';

describe('planIntake', () => {
  it('imports a single new item immediately', () => {
    const plan = planIntake('Eggs', ['Milk']);
    expect(plan).toEqual({ kind: 'import', items: ['Eggs'] });
  });

  it('previews multi-item pastes', () => {
    const plan = planIntake('Eggs\nBread', []);
    expect(plan.kind).toBe('preview');
    if (plan.kind === 'preview') {
      expect(plan.preview.selected).toEqual(['Eggs', 'Bread']);
    }
  });

  it('previews when the only candidate is a duplicate', () => {
    const plan = planIntake('Milk', ['Milk']);
    expect(plan.kind).toBe('preview');
    if (plan.kind === 'preview') {
      expect(plan.preview.selected).toEqual([]);
      expect(plan.preview.skippedCount).toBeGreaterThan(0);
    }
  });

  it('surfaces parse errors', () => {
    const plan = planIntake('', []);
    expect(plan.kind).toBe('error');
  });
});
