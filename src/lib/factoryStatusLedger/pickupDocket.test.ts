import { describe, expect, it } from 'vitest';
import type { FactoryStatusLedgerRow } from '@/types/factoryStatusLedger';
import { NO_CLIENT_KEY, docketFileName, formatDocketDate, groupDocketRows } from './pickupDocket';

function row(rowId: number, orderNo: string, clientCode: string | null, clientName: string | null, note = false): FactoryStatusLedgerRow {
  return {
    rowId,
    orderDate: '2026-09-30',
    orderNo,
    jobNo: `W09-${rowId}`,
    details: 'SINGLE*1EA',
    bayNo: null,
    clientCode,
    clientName,
    status: 'READY_FOR_PICKUP',
    pickedUpDate: null,
    hasInquiry: false,
    extraValues: {},
    version: 0,
    note,
  };
}

describe('groupDocketRows', () => {
  it('groups by client in first-seen order, keeps row order, skips client notes', () => {
    const { groups, notesSkipped } = groupDocketRows([
      row(1, 'IBAS-SULTAN', 'IBAS', 'Interior Blinds and Shutters'),
      row(2, 'SB-ALI', 'SB', 'Shade Blinds'),
      row(3, 'IBAS-INV TONY WILL SEND', 'IBAS', 'Interior Blinds and Shutters', true),
      row(4, 'IBAS-VARSHA', 'IBAS', 'Interior Blinds and Shutters'),
    ]);
    expect(notesSkipped).toBe(1);
    expect(groups.map((g) => g.key)).toEqual(['IBAS', 'SB']);
    expect(groups[0].rows.map((r) => r.rowId)).toEqual([1, 4]);
    expect(groups[0]).toMatchObject({ customer: 'Interior Blinds and Shutters', registered: true });
  });

  it('prints the code for unregistered clients and gathers rows without a code', () => {
    const { groups } = groupDocketRows([row(1, 'ZZ-1', 'ZZ', null), row(2, 'cash', null, null), row(3, 'misc', null, null)]);
    expect(groups[0]).toMatchObject({ customer: 'ZZ', registered: false });
    expect(groups[1]).toMatchObject({ key: NO_CLIENT_KEY, customer: '', clientCode: null });
    expect(groups[1].rows).toHaveLength(2);
  });
});

describe('formatDocketDate', () => {
  it('formats ISO dates like the docket sample and keeps other text', () => {
    expect(formatDocketDate('2026-09-30')).toBe('30/09/26');
    expect(formatDocketDate('TBA')).toBe('TBA');
    expect(formatDocketDate(null)).toBe('');
  });
});

describe('docketFileName', () => {
  const group = (code: string | null) => ({ key: code ?? NO_CLIENT_KEY, clientCode: code, customer: '', registered: true, rows: [] });

  it('lists up to three client codes', () => {
    expect(docketFileName([group('IBAS')], '2026-10-21')).toBe('Pickup docket (IBAS) 21 OCT 2026.pdf');
    expect(docketFileName([group('IBAS'), group('SB'), group(null)], '2026-11-02')).toBe(
      'Pickup docket (IBAS, SB, NO CODE) 02 NOV 2026.pdf'
    );
  });

  it('shortens four or more clients', () => {
    expect(docketFileName([group('IBAS'), group('SB'), group('PB'), group('SV')], '2026-01-05')).toBe(
      'Pickup docket (IBAS +3) 05 JAN 2026.pdf'
    );
  });
});
