// US-39 AC5: three / React Three Fiber stay in the lazily loaded stage chunk.
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';

const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(d, e.name);
  return e.isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(e.name) ? [p] : [];
});

test('US-39 AC5: only features/avatar3d/stage imports three or @react-three', () => {
  const stage = path.join('src', 'features', 'avatar3d', 'stage') + path.sep;
  const offenders = walk('src').filter((f) => !f.startsWith(stage) && !f.endsWith('.test.ts'))
    .filter((f) => /from ['"](three|three\/[^'"]*|three-stdlib|@react-three\/[^'"]+)['"]/.test(fs.readFileSync(f, 'utf8')));
  expect(offenders).toEqual([]);
});
