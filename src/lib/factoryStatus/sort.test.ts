import { describe, expect, it } from 'vitest';
import { canSortByPickedUp, effectiveSortKey, sortFactoryStatusItems } from './sort';

const row = (id: number, orderDate: string | null, pickedUpDate: string | null) => ({ id, orderDate, pickedUpDate });

describe('sortFactoryStatusItems', () => {
  // BE 순서 = orderDate desc
  const items = [
    row(1, '2026-11-10', null),
    row(2, '2026-11-01', '2026-11-05'),
    row(3, '2026-10-20', '2026-11-12'),
    row(4, '2026-10-15', '2026-11-05'),
    row(5, null, null),
  ];

  it('ORDERED keeps the BE order as-is', () => {
    expect(sortFactoryStatusItems(items, 'ORDERED')).toBe(items);
  });

  it('PICKED_UP puts latest pickups first, rows without a pickup date last, ties by order date desc', () => {
    expect(sortFactoryStatusItems(items, 'PICKED_UP').map((r) => r.id)).toEqual([3, 2, 4, 1, 5]);
  });

  it('PICKED_UP keeps BE order when both dates tie', () => {
    const tied = [row(1, '2026-11-01', '2026-11-05'), row(2, '2026-11-01', '2026-11-05')];
    expect(sortFactoryStatusItems(tied, 'PICKED_UP').map((r) => r.id)).toEqual([1, 2]);
  });

  it('PICKED_UP does not mutate the input', () => {
    const before = items.map((r) => r.id);
    sortFactoryStatusItems(items, 'PICKED_UP');
    expect(items.map((r) => r.id)).toEqual(before);
  });
});

describe('effectiveSortKey', () => {
  it('only All and Picked up chips can sort by pickup date', () => {
    expect(canSortByPickedUp('ALL')).toBe(true);
    expect(canSortByPickedUp('PICKED_UP')).toBe(true);
    expect(canSortByPickedUp('READY')).toBe(false);
    expect(effectiveSortKey('READY', 'PICKED_UP')).toBe('ORDERED');
    expect(effectiveSortKey('ALL', 'PICKED_UP')).toBe('PICKED_UP');
  });
});
