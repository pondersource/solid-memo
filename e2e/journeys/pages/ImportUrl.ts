// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { expect } from "@playwright/test";
import { escapeRegExp } from "../harness/strings.ts";
import { Screen } from "./Screen.ts";

/**
 * "Add from a link" (docs/deck-library.md, From a link): a release
 * published anywhere, its link pasted, read and shown with where it is
 * published and what it is (a deck with its version and notes), then
 * imported or, a course, started.
 */
export class ImportUrl extends Screen {
  /** Opens the screen from "Add from a link", in the deck list's Add deck menu. */
  async openFromDeckList(): Promise<void> {
    await this.intent("Open Add from a link", async () => {
      await this.app.decks.openAddDeckMenu();
      await this.page
        .getByRole("menuitem", { name: this.t("deckList.fromLink"), exact: true })
        .click();
      await expect(
        this.page.getByRole("heading", { level: 2, name: this.t("importUrl.heading") }),
      ).toBeVisible();
      await this.app.chrome.expectBreadcrumbHere("breadcrumbs.importUrl");
    });
  }

  /** Pastes the link and shows the release there: its title, the host it is on, and that it is a course. */
  async showCourse(url: string, title: string): Promise<void> {
    await this.intent(`Show the release at ${url}`, () => this.show(url, title, "kindCourse"));
  }

  /**
   * Pastes the link and shows the release there: its title, the host it
   * is on, that it is a deck, and its version with its notes.
   */
  async showDeck(
    url: string,
    title: string,
    release: { version: number; notes: string },
  ): Promise<void> {
    await this.intent(`Show the release at ${url}`, async () => {
      await this.show(url, title, "kindDeck");
      await expect(this.fact(this.t("libraryDeck.release"))).toContainText(
        this.t("libraryDeck.version", { version: release.version }),
      );
      await expect(this.fact(this.t("libraryDeck.releaseNotes"))).toHaveText(release.notes);
    });
  }

  /**
   * Opens a link to a release (`#/try?url=`) in a browser where no one is
   * logged in: no landing page, but the release shown on this screen, a
   * course, in a guest's study, in place of the link, so Back leaves the
   * app rather than returning to the link, which would go on to it again.
   */
  async followLinkToCourse(link: string, url: string, title: string): Promise<void> {
    await this.intent(`Follow the link to ${title}`, async () => {
      // The page the link was followed from; not the browser's blank
      // first page, which Firefox drops from the history.
      const from = new URL("robots.txt", link).href;
      await this.page.goto(from);
      await this.page.goto(link);
      await this.expectShown(url, title, "kindCourse");
      await this.app.chrome.expectGuest();
      await expect(this.page).toHaveURL(/#\/import-url\?/);
      await this.page.goBack();
      await expect(this.page).toHaveURL(from);
      await this.page.goForward();
      await this.expectShown(url, title, "kindCourse");
    });
  }

  /**
   * Opens a link to a release (`#/try?url=`) where the learner already
   * studies, in one instance: no guest's study started, but this screen
   * in that instance, the release shown, a deck. The link is replaced, so
   * Back goes to where the learner was and Forward to this screen again,
   * never to the link, which would go on to it once more.
   */
  async followLinkToDeck(link: string, url: string, title: string): Promise<void> {
    await this.intent(`Follow the link to ${title}`, async () => {
      const from = this.page.url();
      await this.page.goto(link);
      await this.expectShown(url, title, "kindDeck");
      await expect(this.page).toHaveURL(/#\/import-url\?/);
      await this.app.chrome.expectBreadcrumbHere("breadcrumbs.importUrl");
      await this.page.goBack();
      await expect(this.page).toHaveURL(from);
      await this.page.goForward();
      await this.expectShown(url, title, "kindDeck");
    });
  }

  private async show(url: string, title: string, kind: "kindCourse" | "kindDeck"): Promise<void> {
    await this.page.getByRole("textbox", { name: this.t("importUrl.label") }).fill(url);
    await this.page.getByRole("button", { name: this.t("importUrl.show"), exact: true }).click();
    await this.expectShown(url, title, kind);
  }

  /** The release at `url` shown: its title, the host it is on, and what it is. */
  private async expectShown(
    url: string,
    title: string,
    kind: "kindCourse" | "kindDeck",
  ): Promise<void> {
    await expect(
      this.page.getByRole("heading", { level: 2, name: title, exact: true }),
    ).toBeVisible();
    const host = new URL(url).host;
    await expect(this.page.getByText(this.t("importUrl.notLibrary", { host }))).toBeVisible();
    await expect(this.fact(this.t("libraryDeck.host"))).toHaveText(host);
    await expect(this.fact(this.t("libraryDeck.kind"))).toHaveText(this.t(`libraryDeck.${kind}`));
  }

  /** The screen says the release's pictures stay hidden until the learner chooses to show them. */
  async expectPicturesHidden(): Promise<void> {
    await expect(this.page.getByText(this.t("importUrl.picturesHidden"))).toBeVisible();
  }

  /** What the release's facts say after the term `term` (that term exactly: "Release" is not "Release notes"). */
  private fact(term: string) {
    return this.page
      .getByRole("term")
      .filter({ hasText: new RegExp(`^${escapeRegExp(term)}$`) })
      .locator("xpath=following-sibling::dd[1]");
  }

  /** Imports the deck shown: the app goes back to Decks, where it now is. */
  async importDeck(title: string): Promise<void> {
    await this.intent(`Import ${title}`, async () => {
      await this.page
        .getByRole("main")
        .getByRole("button", { name: this.t("libraryDeck.import"), exact: true })
        .click();
      await this.app.chrome.expectBreadcrumbHere("breadcrumbs.decks");
      await this.app.decks.expectDeck(title);
    });
  }

  /** Starts the course shown: it opens. */
  async startCourse(title: string): Promise<void> {
    await this.intent(`Start ${title}`, async () => {
      await this.page
        .getByRole("button", { name: this.t("libraryDeck.startCourse"), exact: true })
        .click();
      await this.app.course.expectShown(title);
    });
  }
}
