import { defineWorkspace } from 'vitest/config';

// unit: pure logic · db: integration against DATABASE_URL_TEST (SA_BLUEPRINT §7)
export default defineWorkspace([
  { extends: './vitest.config.ts', test: { name: 'unit', include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'], exclude: ['src/**/*.db.test.ts'] } },
  { extends: './vitest.config.ts', test: { name: 'db', include: ['src/**/*.db.test.ts'], setupFiles: ['src/test/db-setup.ts'], testTimeout: 20000, hookTimeout: 60000 } },
]);
