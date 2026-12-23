import { defineConfig } from '@playwright/test';

/** Takes the Chrome Web Store pictures. Not a test run: `npm run test:e2e` does that. */
export default defineConfig({ testDir: 'tests/store', outputDir: 'test-results/store', timeout: 60_000, fullyParallel: true, workers: 3 });
