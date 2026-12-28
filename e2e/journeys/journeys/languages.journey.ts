// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { expect, test } from "../fixtures.ts";
import { logInAndCreateInstance } from "../flows/logIn.ts";

/**
 * The app in the languages it speaks (docs/i18n.md), as the journey's
 * spec numbers it: a browser that prefers Swedish (`sv-SE`) opens the
 * landing page in Swedish; Korean, chosen from the language list above
 * the masthead, holds through the login at the identity provider and a
 * reload; a deck is made and studied in Korean; German, chosen in
 * Preferences, switches the screen at once, and the Studio, whose
 * messages are a file of their own, opens in German too. French, its
 * messages out of reach, is said to be unavailable, and the app stays in
 * German, after a reload too.
 *
 * Every language but English is a chunk of its own, fetched when it is
 * needed, and the unit tests fetch them all before they run: this is
 * where the built app's chunks are fetched, chosen and kept on the
 * device (`solid-memo:language`). Each step's screen is checked as every
 * journey's is, in its language, its reflow at 320px with the largest
 * text too: Korean's script and German's longer words.
 */
test.use({ locale: "sv-SE" });

test("the app in the languages it speaks @languages", async ({ app, account, runId }) => {
  const instance = `Journey ${runId}`;
  const deck = `Deck ${runId}`;
  const cards = 2;

  await app.step(
    "01 · Visit Solid Memo with the browser preferring Swedish: the landing page is in Swedish",
    async () => {
      app.locale = "sv";
      await app.onboarding.visit();
      await app.chrome.expectLanguage("sv");
    },
    { screen: "onboarding" },
  );

  await app.step(
    "02 · Choose 한국어 from the language list",
    async () => {
      await app.chrome.switchLanguage("ko");
      await app.onboarding.expectStart();
    },
    { screen: "onboarding" },
  );

  await app.step(
    "03 · Log in at the identity provider and create an instance: still Korean",
    async () => {
      await logInAndCreateInstance(app, account, instance);
      await app.chrome.expectLanguage("ko");
    },
    { screen: "decks.empty" },
  );

  await app.step(
    "04 · Make a deck of two cards and study it, in Korean",
    async () => {
      await app.decks.openDeckCreator();
      await app.deckCreator.create(deck);
      await app.deckBrowser.openFor(deck);
      await app.deckBrowser.openCardCreator();
      await app.cardCreator.addCards(
        [
          [`Sun ${runId}`, "해"],
          [`Moon ${runId}`, "달"],
        ],
        { front: "en", back: "ko" },
      );
      await app.cardCreator.back();
      await app.chrome.breadcrumb("breadcrumbs.decks");
      await app.decks.study(deck);
      expect(await app.study.studyAll({ grade: "good" })).toEqual({
        studied: cards,
        total: cards,
      });
      await app.study.endSession();
      await app.decks.expectAnsweredToday(cards);
    },
    { screen: "decks" },
  );

  await app.step(
    "05 · Reload: still Korean, kept on this device",
    async () => {
      await app.chrome.reload();
      await app.chrome.expectLanguage("ko");
      await app.decks.expectDoneForToday(deck);
    },
    { screen: "decks" },
  );

  await app.step(
    "06 · In Preferences, choose Deutsch: the screen switches at once, nothing saved",
    async () => {
      await app.preferences.open();
      await app.preferences.chooseLanguage("de");
    },
    { screen: "preferences" },
  );

  await app.step(
    "07 · Open the Studio: its screens are in German too",
    async () => {
      await app.studio.openFromApp();
      await app.chrome.expectLanguage("de");
      await app.studio.expectDeck(instance, deck, { cards, due: 0 });
    },
    { screen: "studio.home" },
  );

  await app.step(
    "08 · With French's messages out of reach, choose Français: it is unavailable, and the app stays in German",
    async () => {
      await app.studio.backToApp();
      // Solid Memo's French messages and the Studio's, each a chunk of its own.
      const french = /\/assets\/fr-[^/]+\.js$/;
      await app.page.route(french, (route) => route.abort("internetdisconnected"));
      await app.chrome.switchLanguageUnavailable("fr");
      await app.page.unroute(french);
      await app.chrome.reload();
      await app.chrome.expectLanguage("de");
      await app.decks.expectDoneForToday(deck);
    },
    { screen: "decks" },
  );
});
