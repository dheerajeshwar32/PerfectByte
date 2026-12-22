import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

// Opt in to browser-specific UI checks without changing the standard Chrome run.
export default defineConfig({
  ...base,
  testMatch: /studio\.spec\.ts$/,
  outputDir: './test-results/studio',
  timeout: 180_000,
  expect: { timeout: 25_000 },
  use: { baseURL: base.use?.baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'edge', use: { ...devices['Desktop Edge'], channel: 'msedge' } },
  ],
});
