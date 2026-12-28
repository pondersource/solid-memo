// SPDX-FileCopyrightText: 2026 PonderSource contributors
//
// SPDX-License-Identifier: MIT

import { expect, MODULE_ROOT, saved, test } from "./fixtures.ts";
import { connect, createDeck, createInstance, DECK, openWidget } from "./flows.ts";

test("a deck and its cards are saved, edited and removed", async ({ app, storage }) => {
  await app.page.goto("./");
  await createInstance(app);
  await createDeck(app);
  await expect.poll(() => saved(storage, "/catalog.ttl", `"${DECK}"@en`)).not.toEqual([]);
  await expect.poll(() => saved(storage, "/decks/", '"Sun"@en')).toHaveLength(1);
  await expect.poll(() => saved(storage, "/decks/", '"Sol"@sv')).toHaveLength(1);

  await app.cardEditor.open("Sun");
  await app.cardEditor.saveFront("The sun");
  await expect.poll(() => saved(storage, "/decks/", '"The sun"@en')).toHaveLength(1);
  expect(saved(storage, "/decks/", '"Sun"@en')).toEqual([]);

  await app.cardEditor.remove(DECK, "The sun", ["Moon"]);
  await expect.poll(() => saved(storage, "/decks/", '"The sun"@en')).toEqual([]);
  expect(saved(storage, "/decks/", '"Moon"@en')).toHaveLength(1);
});

test("a second device has the deck and what was studied", async ({ app, newDevice, storage }) => {
  await app.page.goto("./");
  await createInstance(app);
  await createDeck(app);
  await app.chrome.breadcrumb("breadcrumbs.decks");
  await app.decks.study(DECK);
  await app.study.studyAll({ grade: "good" });
  await app.study.endSession();
  await expect.poll(() => saved(storage, "/history/", "#answeredCard>")).toHaveLength(2);

  const other = await newDevice();
  await other.page.goto("./");
  await other.decks.expectDoneForToday(DECK);
  await other.decks.expectAnsweredToday(2);
  await other.deckBrowser.openFor(DECK);
  await other.deckBrowser.expectBack("Sun", "Sol", "sv");
});

test("cards changed on one device show on the other", async ({ app, newDevice, storage }) => {
  await app.page.goto("./");
  await createInstance(app);
  await createDeck(app);
  const other = await newDevice();
  await other.page.goto("./");
  await other.deckBrowser.openFor(DECK);
  await other.deckBrowser.expectFronts(["Sun", "Moon"]);

  await app.deckBrowser.removeCard("Moon", ["Sun"]);
  await app.cardEditor.open("Sun");
  await app.cardEditor.saveFront("The sun");
  await expect.poll(() => saved(storage, "/decks/", '"The sun"@en')).toHaveLength(1);
  await storage.notify();
  // A screen already open keeps its cards; the next one reads them from the storage again.
  await other.chrome.breadcrumb("breadcrumbs.decks");
  await other.deckBrowser.openFor(DECK);
  await other.deckBrowser.expectFronts(["The sun"]);
});

test("a card added offline is saved once the network is back", async ({ app, storage }) => {
  await app.page.goto("./");
  await createInstance(app);
  await createDeck(app);
  await expect.poll(() => saved(storage, "/decks/", '"Moon"@en')).toHaveLength(1);

  storage.offline = true;
  await app.deckBrowser.openCardCreator();
  await app.cardCreator.addCard("Star", "Stjärna");
  await app.cardCreator.back();
  await app.deckBrowser.expectFronts(["Sun", "Moon", "Star"]);
  expect(saved(storage, "/decks/", '"Star"@en')).toEqual([]);

  storage.offline = false;
  await storage.notify();
  await expect.poll(() => saved(storage, "/decks/", '"Star"@en')).toHaveLength(1);
});

test("publishing a deck puts a copy of it in the public folder", async ({ app, storage }) => {
  await app.page.goto("./");
  await createInstance(app);
  await createDeck(app);
  await app.chrome.breadcrumb("breadcrumbs.decks");
  await app.studio.openFromApp();
  await app.studio.expectDeck("Study", DECK, { cards: 2, due: 0 });
  await app.studio.openDrafts("Study");
  await app.studio.draftDeck("Study", DECK);
  await app.draftEditor.openDraft(DECK, { course: false });
  await app.draftEditor.openRelease();
  await app.draftEditor.addAuthor("Test author");
  await app.draftEditor.chooseReleaseLicense("CC0 1.0");
  await app.draftEditor.choosePublisher("Test author");
  expect(storage.paths("/public/")).toEqual([]);

  const publishing = app.page.getByRole("region", {
    name: app.t("studio.publish.heading"),
    exact: true,
  });
  await publishing.getByRole("checkbox", { name: app.t("studio.publish.confirm") }).check();
  await publishing
    .getByRole("button", { name: app.t("studio.publish.publish"), exact: true })
    .click();
  const link = publishing.locator(`a[href^="${storage.href}/public/"]`);
  await expect(link).toBeVisible();
  const [published, ...others] = storage.paths("/public/flashcards/");
  expect(others).toEqual([]);
  await expect(link).toHaveAttribute("href", storage.href + published);
  expect(String(storage.read(published!))).toContain(DECK);
});

test.describe("before connecting", () => {
  test.use({ connected: false });

  // The storage widget is open from the start and lies over the form's language choice and its button.
  test.fixme("a guest makes a deck in a window of 1280 pixels wide", async ({ app }) => {
    await app.page.goto("./");
    await app.onboarding.tryAsGuest();
    await createDeck(app);
  });

  test.describe("in a window wide enough for the open storage widget", () => {
    test.use({ viewport: { width: 1600, height: 900 } });

    test("a guest connects a storage and moves the study into it", async ({ app, storage }) => {
      await app.page.goto("./");
      await app.onboarding.tryAsGuest();
      await createDeck(app);
      expect(storage.paths()).toEqual([]);

      await app.page
        .getByRole("banner")
        .getByRole("button", { name: app.t("app.keepStudy"), exact: true })
        .click();
      await app.page.getByRole("button", { name: "Connect storage", exact: true }).click();
      await connect(app.page, storage.userAddress);
      await app.guestOffer.expectOffered(app.t("guest.instanceName"), 1);
      await app.guestOffer.moveIntoPod(`${MODULE_ROOT}solid-memo/main/`);
      await app.decks.expectDeck(DECK);
      await expect.poll(() => saved(storage, "/decks/", '"Moon"@en')).toHaveLength(1);
    });
  });

  test("logging out leaves the deck in the storage only", async ({ app, storage }) => {
    await openWidget(app.page);
    await connect(app.page, storage.userAddress);
    await createInstance(app);
    await createDeck(app);
    await expect.poll(() => saved(storage, "/decks/", '"Moon"@en')).toHaveLength(1);

    await app.page
      .getByRole("banner")
      .getByRole("button", { name: app.t("masthead.menu"), exact: true })
      .click();
    await app.chrome.menu.getByRole("menuitem", { name: app.t("app.logOut"), exact: true }).click();
    await expect(
      app.page.getByRole("button", { name: "Connect storage", exact: true }),
    ).toBeVisible();
    await expect(app.page.getByText(DECK)).toHaveCount(0);
    expect(saved(storage, "/decks/", '"Moon"@en')).toHaveLength(1);
  });
});
