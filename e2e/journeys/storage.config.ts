// SPDX-FileCopyrightText: 2026 PonderSource contributors
//
// SPDX-License-Identifier: MIT

import { defineConfig, devices } from "@playwright/test";
import journeys from "./playwright.config.ts";

/**
 * The storage tests (`npm run test:storage`): the built app on the
 * stand-in for rs.js in storage/rs-stub, which needs no server, and one
 * test on the real rs.js with a remoteStorage server on this computer,
 * which `npm ci --prefix e2e/journeys/storage` installs.
 */
const APP_PORT = 8270;
const STORAGE_PORT = 8271;

export default defineConfig({
  testDir: "storage",
  testMatch: "**/*.storage.ts",
  outputDir: "test-results/storage",
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  forbidOnly: Boolean(process.env.CI),
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ...(process.env.CI ? ([["github"]] as const) : [])],
  use: {
    ...journeys.use,
    ...devices["Desktop Chrome"],
    baseURL: `http://127.0.0.1:${APP_PORT}/`,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    serviceWorkers: "block",
    video: "off",
  },
  metadata: { storageServer: `http://localhost:${STORAGE_PORT}` },
  webServer: [
    {
      // Without Vite's lock, which outlives a stopped server for a moment and refuses the next one.
      command: `npm run preview -w @solid-memo/web -- --host 127.0.0.1 --port ${APP_PORT} --strictPort --bypass-lock`,
      cwd: "../..",
      url: `http://127.0.0.1:${APP_PORT}/`,
      timeout: 60_000,
    },
    {
      command: `node storage/rs-stub/storage-server.cjs ${STORAGE_PORT}`,
      url: `http://localhost:${STORAGE_PORT}/`,
      timeout: 60_000,
    },
  ],
});
