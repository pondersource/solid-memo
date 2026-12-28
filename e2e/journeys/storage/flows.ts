// SPDX-FileCopyrightText: 2026 PonderSource contributors
//
// SPDX-License-Identifier: MIT

import { expect, type Page } from "@playwright/test";
import type { App } from "../pages/App.ts";

export const DECK = "Swedish words";
export const CARDS = [
  ["Sun", "Sol"],
  ["Moon", "Måne"],
] as const;

/** Makes the first instance on an empty storage, whose name a user is asked for. */
export async function createInstance(app: App): Promise<void> {
  await app.instanceCreator.create("Study");
}

/** From Decks: makes a deck with the two cards, and shows them in its Browser. */
export async function createDeck(app: App): Promise<void> {
  await app.decks.openDeckCreator();
  await app.deckCreator.create(DECK);
  await app.deckBrowser.openFor(DECK);
  await app.deckBrowser.openCardCreator();
  await app.cardCreator.addCards(CARDS, { front: "en", back: "sv" });
  await app.cardCreator.back();
  await app.deckBrowser.expectFronts(["Sun", "Moon"]);
}

/** Opens the storage widget from the landing page, at its choice of storages. */
export async function openWidget(page: Page): Promise<void> {
  await page.goto("./");
  await page.getByRole("button", { name: "Connect storage", exact: true }).click();
  await expect(page.locator("button.rs-choose-rs")).toBeVisible();
}

/** Connects the stand-in for rs.js with the open widget: it needs no login. */
export async function connect(page: Page, userAddress: string): Promise<void> {
  await page.locator("button.rs-choose-rs").click();
  await page.locator("input[name=rs-user-address]").fill(userAddress);
  await page.locator("button.rs-connect").click();
}
