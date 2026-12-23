import { File, FileCode, FileSpreadsheet, FileText } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { getFileKindIcon } from './FileKindIcon';

describe('getFileKindIcon', () => {
  it('picks the icon by extension, ignoring case', () => {
    expect(getFileKindIcon('refund policy.PDF')).toBe(FileText);
    expect(getFileKindIcon('orders.2026.xlsx')).toBe(FileSpreadsheet);
    expect(getFileKindIcon('index.ts')).toBe(FileCode);
  });

  it('draws a plain file without a known extension or a name', () => {
    expect(getFileKindIcon('LICENSE')).toBe(File);
    expect(getFileKindIcon('data.xyz')).toBe(File);
    expect(getFileKindIcon('')).toBe(File);
  });
});
