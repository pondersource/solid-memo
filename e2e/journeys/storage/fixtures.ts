// SPDX-FileCopyrightText: 2026 PonderSource contributors
//
// SPDX-License-Identifier: MIT

import { createRequire } from "node:module";
import type { Fixtures, Route } from "@playwright/test";
import { expect, instrument, type Page, test as journeys, watch } from "../fixtures.ts";
import { App } from "../pages/App.ts";

/** The account's storage in the test process, as far as these tests use it (rs-stub/README.md). */
interface FakeStorage {
  offline: boolean;
  readonly userAddress: string;
  readonly href: string;
  paths(folder?: string): string[];
  json(path: string): unknown;
  read(path: string): string | Buffer | undefined;
  notify(): Promise<void>;
  serve(route: Route): Promise<void>;
}

interface StubFixtures {
  connected: boolean;
  rsScript: string;
  storage: FakeStorage;
  stubDevice: () => Promise<Page>;
}

const stub = createRequire(import.meta.url)("./rs-stub/playwright.cjs") as {
  fixtures: Record<string, unknown>;
};
const { newDevice: stubDevice, ...fixtures } = stub.fixtures;

/** The address of the flashcards module's documents, whichever storage they are in. */
export const MODULE_ROOT = "https://flashcards.storage.pondersource.invalid/";

/** What the journeys get (../fixtures.ts), in browsers that run the stand-in for rs.js, connected to `storage`. */
export const test = journeys
  .extend<StubFixtures>({ ...fixtures, stubDevice } as Fixtures<StubFixtures>)
  .extend({
    rsScript: "**/storage/rs.js",
    app: async ({ app, storage }, use) => {
      await routeStorage(app.page, storage);
      await use(app);
    },
    newDevice: async ({ stubDevice, storage, diagnostics }, use, testInfo) => {
      let devices = 0;
      await use(async () => {
        const page = await stubDevice();
        devices += 1;
        await instrument(page.context(), diagnostics);
        watch(page, diagnostics, `device ${devices}`);
        await routeStorage(page, storage);
        return new App(page, testInfo, diagnostics);
      });
    },
  });

/** Answers for the hosts of the storage, which a journey would refuse as not on this computer. */
async function routeStorage(page: Page, storage: FakeStorage): Promise<void> {
  await page.route(`${storage.href}/**`, (route) => storage.serve(route));
  await noServerAtModule(page);
}

/**
 * The flashcards module gives the app's documents addresses on a host that
 * does not exist. The app asks there, without logging in, whether anyone can
 * read the list of its instances, and gets no answer, as outside a test.
 */
export async function noServerAtModule(page: Page): Promise<void> {
  await page.route(`${MODULE_ROOT}**`, (route) => route.abort("namenotresolved"));
}

interface StubGlobals {
  __rsStubCall?: (action: string, args: unknown) => Promise<unknown>;
}

/** Takes one device off the network; the others stay on it. Resolves to what puts it back and syncs it. */
export async function disconnect(page: Page, storage: FakeStorage): Promise<() => Promise<void>> {
  const call = await page.evaluateHandle(() => {
    const stub = globalThis as StubGlobals;
    const before = stub.__rsStubCall;
    stub.__rsStubCall = async () => ({ error: "Offline", message: "Network request failed." });
    return before;
  });
  return async () => {
    await call.evaluate((before) => {
      (globalThis as StubGlobals).__rsStubCall = before;
    });
    await storage.notify();
  };
}

/** Where the flashcards module keeps each document of the app's, as a record with its address and its statements. */
const RECORDS = "/flashcards/_rs/resources/";

interface StoredDocument {
  url: string;
  resource: { kind: string; triples?: string[] };
}

/** The statements saved in the storage that hold `text`, in every document whose address holds `address`. */
export function saved(storage: FakeStorage, address: string, text: string): string[] {
  return storage
    .paths(RECORDS)
    .map((path) => storage.json(path) as StoredDocument)
    .filter(({ url }) => url.includes(address))
    .flatMap(({ resource }) => resource.triples ?? [])
    .filter((statement) => statement.includes(text));
}

export { expect };
