import { describe, expect, it } from 'vitest';
import { compactRowNumbers, importErrorMessage, statusBreakdown } from './importResult';

describe('statusBreakdown', () => {
  it('lists non-zero statuses in dropdown order', () => {
    expect(statusBreakdown({ HOLD: 20, IN_PROGRESS: 1512, READY_FOR_PICKUP: 230, CANCELLED: 0 })).toBe(
      'In progress 1,512 · Ready 230 · Hold 20'
    );
    expect(statusBreakdown({})).toBe('');
  });
});

describe('compactRowNumbers', () => {
  it('collapses consecutive rows and sorts', () => {
    expect(compactRowNumbers([9, 3, 4, 5, 12, 4])).toBe('3–5, 9, 12');
    expect(compactRowNumbers([])).toBe('');
  });
});

describe('importErrorMessage', () => {
  it('appends the cell location from BE result', () => {
    expect(importErrorMessage('A value in the Excel file is too long or invalid.', 'WIP!D12')).toBe(
      'A value in the Excel file is too long or invalid. (WIP!D12)'
    );
    expect(importErrorMessage('The ledger already has rows.', null)).toBe('The ledger already has rows.');
  });
});
