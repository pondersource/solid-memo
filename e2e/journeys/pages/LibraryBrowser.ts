// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { expect, type Locator } from "@playwright/test";
import { Screen } from "./Screen.ts";

/** How many cards a page of a deck's cards lists (CARDS_PER_PAGE, packages/ui BrowserScreen.tsx). */
const CARDS_PER_PAGE = 10;

/**
 * A library deck's cards before it is imported (docs/deck-library.md):
 * "Cards: {deck}", a page of them at a time, read-only, each opening on
 * a page of its own with both its sides, "Card", which says to import
 * the deck to study or edit it.
 */
export class LibraryBrowser extends Screen {
  private get main(): Locator {
    return this.page.getByRole("main");
  }

  private get pager(): Locator {
    return this.main.getByRole("navigation", { name: this.t("pager.label"), exact: true });
  }

  /** The rows of the page of cards shown, each a card's front linking to its page. */
  private get rows(): Locator {
    return this.main
      .getByRole("table")
      .getByRole("row")
      .filter({ has: this.page.getByRole("link") });
  }

  /**
   * Opens the deck's cards from its page ("Browse cards"): its first page,
   * which says which of how many cards it lists. How many cards the deck
   * has, as the screen says.
   */
  async open(deck: string): Promise<number> {
    return this.intent(`Browse the cards of ${deck}`, async () => {
      await this.main
        .getByRole("link", { name: this.t("libraryDeck.browseCards"), exact: true })
        .click();
      await expect(
        this.main.getByRole("heading", {
          level: 2,
          name: this.t("libraryBrowser.heading", { deck }),
        }),
      ).toBeVisible();
      await this.app.chrome.expectBreadcrumbHere("breadcrumbs.cards");
      // "Cards 1–10 of 52." begins the hint under the heading, the rest of it after.
      const range = new RegExp(
        this.tp("libraryBrowser.range").source.slice(1, -1).replaceAll(".+)", "\\d+)"),
      );
      const said = this.main.locator("p.hint").filter({ hasText: range });
      const total = Number(range.exec((await said.textContent()) ?? "")?.groups?.total);
      expect(total, "the cards the deck has, as the screen says").toBeGreaterThan(CARDS_PER_PAGE);
      await this.expectPage(1, total);
      return total;
    });
  }

  /** Goes to the next page of cards, or back to the one before it, and waits for it. */
  async turnPage(to: "next" | "previous", page: number, total: number): Promise<void> {
    await this.intent(`Go to page ${page} of the cards`, async () => {
      await this.pager.getByRole("button", { name: this.t(`pager.${to}`), exact: true }).click();
      await this.expectPage(page, total);
    });
  }

  /** Page `page` of the `total` cards is shown: its range said, ten rows at most, the pager's place. */
  private async expectPage(page: number, total: number): Promise<void> {
    const first = (page - 1) * CARDS_PER_PAGE + 1;
    const last = Math.min(page * CARDS_PER_PAGE, total);
    await expect(this.main).toContainText(this.t("libraryBrowser.range", { first, last, total }));
    await expect(this.rows).toHaveCount(last - first + 1);
    await expect(this.pager.getByRole("status")).toHaveText(
      this.t("pager.page", { page, pageCount: Math.ceil(total / CARDS_PER_PAGE) }),
    );
  }

  /**
   * Opens the first card listed on the page: its own page, read-only,
   * named after its front in the breadcrumbs, with both its sides and the
   * deck it is from, and no way to edit it. Its front.
   */
  async openFirstCard(deck: string): Promise<string> {
    return this.intent("Open the first card listed", async () => {
      const link = this.rows.first().getByRole("link");
      const front = ((await link.textContent()) ?? "").trim();
      await link.click();
      await expect(
        this.main.getByRole("heading", {
          level: 2,
          name: this.t("libraryCard.heading"),
          exact: true,
        }),
      ).toBeVisible();
      await expect(this.app.chrome.breadcrumbs.locator('[aria-current="page"]')).toHaveText(front);
      await expect(this.main).toContainText(front);
      // "From {deck}. Import the deck to study or edit its cards.", the deck's page linked.
      await expect(
        this.main
          .getByText(this.t("libraryCard.from", { deck }), { exact: true })
          .getByRole("link", { name: deck, exact: true }),
      ).toBeVisible();
      await expect(this.main.getByRole("textbox")).toHaveCount(0);
      await expect(
        this.main.getByRole("button", { name: this.t("libraryDeck.import"), exact: true }),
      ).toHaveCount(0);
      return front;
    });
  }

  /** Follows the breadcrumb back to the deck's cards: their first page. */
  async backToCards(total: number): Promise<void> {
    await this.intent("Back to the deck's cards", async () => {
      await this.app.chrome.breadcrumb("breadcrumbs.cards");
      await this.expectPage(1, total);
    });
  }
}
