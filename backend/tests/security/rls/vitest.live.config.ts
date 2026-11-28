import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('../../../src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/security/rls/live-rls.integration.ts'],
    testTimeout: 20_000,
  },
});
