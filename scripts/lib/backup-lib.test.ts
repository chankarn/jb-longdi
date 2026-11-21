import { describe, expect, it } from 'vitest';
import { backupName, includeUpload, toPrune } from './backup-lib';

describe('backup helpers', () => {
  it('US-33 AC1: file name is backups/longdi-YYYYMMDD-HHmm.zip', () => {
    expect(backupName(new Date(2026, 10, 22, 9, 5))).toBe('longdi-20261122-0905.zip');
  });
  it('US-33 AC1: keeps the newest 8 backups, ignores other files', () => {
    const names = Array.from({ length: 10 }, (_, i) => `longdi-202611${String(10 + i)}-0900.zip`).concat(['notes.txt']);
    expect(toPrune(names)).toEqual(['longdi-20261111-0900.zip', 'longdi-20261110-0900.zip']);
  });
  it('US-33 AC1: uploads/tmp is never backed up', () => {
    expect(includeUpload('items/3/a.webp')).toBe(true);
    expect(includeUpload('tmp/x.webp')).toBe(false);
  });
});
