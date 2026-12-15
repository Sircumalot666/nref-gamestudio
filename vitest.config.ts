import { defineConfig } from 'vitest/config';

// @req REQ-REI-01 — Vitest unit-only; E2E gehört zu Playwright (tests/e2e).
export default defineConfig({
  test: {
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['node_modules', 'tests/e2e'],
    environment: 'node',
  },
});
