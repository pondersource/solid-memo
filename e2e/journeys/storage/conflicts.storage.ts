// SPDX-FileCopyrightText: 2026 PonderSource contributors
//
// SPDX-License-Identifier: MIT

import type { App } from "../pages/App.ts";
import { disconnect, expect, saved, test } from "./fixtures.ts";
import { createDeck, createInstance, DECK } from "./flows.ts";

/** What the app says of a change that gave way to another device's, and its button to put it back. */
function notice(app: App) {
  return {
    changed: app.page.getByText(app.t("storageConflict.changed", { title: DECK })),
    deleted: app.page.getByText(app.t("storageConflict.deleted", { title: DECK })),
    restored: app.page.getByText(app.t("storageConflict.restored", { title: DECK })),
    useMine: app.page.getByRole("button", { name: app.t("storageConflict.useMine"), exact: true }),
  };
}

test("a card changed offline gives way to another device's version, and can be put back", async ({
  app,
  newDevice,
  storage,
}) => {
  await app.page.goto("./");
  await createInstance(app);
  await createDeck(app);
  const other = await newDevice();
  await other.page.goto("./");
  await other.deckBrowser.openFor(DECK);

  const reconnect = await disconnect(app.page, storage);
  await app.cardEditor.open("Sun");
  await app.cardEditor.saveFront("My sun");

  await other.cardEditor.open("Moon");
  await other.cardEditor.saveFront("Their moon");
  await other.chrome.breadcrumb("breadcrumbs.browser");
  await other.cardEditor.open("Sun");
  await other.cardEditor.saveFront("Their sun");
  await expect.poll(() => saved(storage, "/decks/", '"Their sun"@en')).toHaveLength(1);
  await expect(notice(app).changed).toHaveCount(0);
  await reconnect();

  // The editor is still open, on the version in the storage now.
  await expect(notice(app).changed).toBeVisible();
  await expect(app.cardEditor.front).toHaveValue("Their sun");
  await app.chrome.breadcrumb("breadcrumbs.browser");
  await app.deckBrowser.expectFronts(["Their sun", "Their moon"]);
  expect(saved(storage, "/decks/", '"My sun"@en')).toEqual([]);

  // Only the card changed here goes back; the other one stays as the other device has it.
  await notice(app).useMine.click();
  await expect(notice(app).restored).toBeVisible();
  await app.deckBrowser.expectFronts(["My sun", "Their moon"]);
  await expect.poll(() => saved(storage, "/decks/", '"My sun"@en')).toHaveLength(1);
  expect(saved(storage, "/decks/", '"Their moon"@en')).toHaveLength(1);
  await app.page.reload();
  await app.deckBrowser.expectFronts(["My sun", "Their moon"]);
});

test("a deck made offline is added to the decks another device made", async ({
  app,
  newDevice,
  storage,
}) => {
  await app.page.goto("./");
  await createInstance(app);
  await createDeck(app);
  const other = await newDevice();
  await other.page.goto("./");
  await app.chrome.breadcrumb("breadcrumbs.decks");

  const reconnect = await disconnect(app.page, storage);
  await app.decks.openDeckCreator();
  await app.deckCreator.create("Offline deck");
  await app.chrome.breadcrumb("breadcrumbs.decks");
  await other.decks.openDeckCreator();
  await other.deckCreator.create("Online deck");
  await expect.poll(() => saved(storage, "/catalog.ttl", '"Online deck"@en')).not.toEqual([]);
  await reconnect();

  for (const deck of [DECK, "Offline deck", "Online deck"]) await app.decks.expectDeck(deck);
  await expect(notice(app).useMine).toHaveCount(0);
  await expect.poll(() => saved(storage, "/catalog.ttl", '"Offline deck"@en')).not.toEqual([]);
  expect(saved(storage, "/catalog.ttl", '"Online deck"@en')).not.toEqual([]);
  await app.page.reload();
  for (const deck of [DECK, "Offline deck", "Online deck"]) await app.decks.expectDeck(deck);
});

test("a deck deleted on another device is gone, and says so", async ({
  app,
  newDevice,
  storage,
}) => {
  await app.page.goto("./");
  await createInstance(app);
  await createDeck(app);
  const other = await newDevice();
  await other.page.goto("./");

  const reconnect = await disconnect(app.page, storage);
  await app.cardEditor.open("Sun");
  await app.cardEditor.saveFront("My sun");
  await other.studio.openFromApp();
  await other.studio.select([DECK]);
  await other.studio.deleteSelected("Study", [DECK]);
  await expect.poll(() => saved(storage, "/decks/", '"Sun"@en')).toEqual([]);
  await reconnect();

  await expect(notice(app).deleted).toBeVisible();
  await expect(notice(app).useMine).toHaveCount(0);
  await app.page.goto("./");
  await expect(app.page.getByRole("link", { name: DECK })).toHaveCount(0);
  expect(saved(storage, "/decks/", '"My sun"@en')).toEqual([]);
});

test("answers given offline are kept beside those of another device", async ({
  app,
  newDevice,
  storage,
}) => {
  await app.page.goto("./");
  await createInstance(app);
  await createDeck(app);
  const other = await newDevice();
  await other.page.goto("./");
  await app.chrome.breadcrumb("breadcrumbs.decks");

  const reconnect = await disconnect(app.page, storage);
  for (const device of [app, other]) {
    await device.decks.study(DECK);
    await device.study.studyAll({ grade: "good" });
    await device.study.endSession();
  }
  await expect.poll(() => saved(storage, "/history/", "#answeredCard>")).toHaveLength(2);
  await reconnect();
  await expect.poll(() => saved(storage, "/history/", "#answeredCard>")).toHaveLength(4);
});
