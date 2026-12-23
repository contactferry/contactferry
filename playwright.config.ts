import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  // Every test starts its own browser, so they do not share state.
  fullyParallel: true,
  workers: 4,
});
