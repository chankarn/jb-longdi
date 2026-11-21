import { describe, expect, it } from 'vitest';
import path from 'node:path';
import { safeJoin, sniff, uploadRoot } from './images';

describe('image helpers', () => {
  it('US-05 AC2: type comes from magic bytes, not the extension', () => {
    expect(sniff(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe('jpeg');
    expect(sniff(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(8)]))).toBe('png');
    expect(sniff(Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'binary'))).toBe('webp');
    expect(sniff(Buffer.from('\0\0\0\x18ftypheic\0\0\0\0', 'binary'))).toBe('heic');
    expect(sniff(Buffer.from('GIF89a\0\0\0\0\0\0'))).toBeNull();
  });
  it('US-05 AC5: upload paths cannot escape UPLOAD_DIR', () => {
    expect(safeJoin('items/1/a.webp')).toBe(path.join(uploadRoot(), 'items', '1', 'a.webp'));
    expect(safeJoin('../.env')).toBeNull();
    expect(safeJoin('items/../../secret')).toBeNull();
  });
});
