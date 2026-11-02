import { describe, expect, it } from 'vitest';
import { filenameFromContentDisposition } from './download';

describe('filenameFromContentDisposition', () => {
  it('reads a quoted filename with spaces (BE ContentDisposition.attachment())', () => {
    expect(
      filenameFromContentDisposition('attachment; filename="NEW_JOB UPDATE List ON 02 NOV 2026.xlsx"')
    ).toBe('NEW_JOB UPDATE List ON 02 NOV 2026.xlsx');
  });

  it('prefers RFC 5987 filename* over filename', () => {
    expect(
      filenameFromContentDisposition(
        "attachment; filename=\"fallback.xlsx\"; filename*=UTF-8''%EC%9E%A5%EB%B6%80%2002%20NOV.xlsx"
      )
    ).toBe('장부 02 NOV.xlsx');
  });

  it('reads an unquoted filename and unescapes quoted ones', () => {
    expect(filenameFromContentDisposition('attachment; filename=report.xlsx')).toBe('report.xlsx');
    expect(filenameFromContentDisposition('attachment; filename="a \\"b\\".xlsx"')).toBe('a "b".xlsx');
  });

  it('returns null without a header or name', () => {
    expect(filenameFromContentDisposition(null)).toBeNull();
    expect(filenameFromContentDisposition('attachment')).toBeNull();
  });
});
