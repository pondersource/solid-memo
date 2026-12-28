// SPDX-FileCopyrightText: 2026 PonderSource contributors
//
// SPDX-License-Identifier: MIT

import { createRequire } from "node:module";
import type { APIRequestContext, Page } from "@playwright/test";
import { test } from "../fixtures.ts";
import { noServerAtModule } from "./fixtures.ts";
import { createDeck, createInstance, DECK, openWidget } from "./flows.ts";

interface Account {
  username: string;
  password: string;
  address: string;
}

const { signUp, connect } = createRequire(import.meta.url)("./rs-stub/real.cjs") as {
  signUp(request: APIRequestContext, origin: string): Promise<Account>;
  connect(page: Page, account: Account): Promise<void>;
};

test("with the real rs.js, a second device logs in to the storage server and has the deck", async ({
  app,
  newDevice,
  request,
}, testInfo) => {
  const storageServer = String(testInfo.config.metadata.storageServer);
  const account = await signUp(request, storageServer);
  await noServerAtModule(app.page);
  await openWidget(app.page);
  await connect(app.page, account);
  await createInstance(app);
  await createDeck(app);
  await app.page.reload();
  await app.deckBrowser.expectFronts(["Sun", "Moon"]);

  const other = await newDevice();
  await noServerAtModule(other.page);
  await openWidget(other.page);
  await connect(other.page, account);
  await other.decks.expectDeck(DECK);
  await other.deckBrowser.openFor(DECK);
  await other.deckBrowser.expectBack("Moon", "Måne", "sv");
});
