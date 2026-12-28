// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { expect, type Locator } from "@playwright/test";
import { Screen } from "./Screen.ts";

/**
 * "Choose a Solid Memo instance": the user's instances, each a button
 * that opens it, a link to its folder ("Open in your Pod"), "Remove from
 * my list: {name}" and, for one in the user's own storages,
 * "Delete instance {name}"; a guest's own has only the last. Under them,
 * New instance… and attaching one by URL. Reached from the instance
 * bar's "Switch instance", or on arriving with more than one instance.
 * An instance is attached by its address. A deletion that kept the
 * instance's folder says so, and why, in a notice that links the folder,
 * and says how many documents it kept because they also hold another
 * app's data.
 */
export class InstancePicker extends Screen {
  get heading(): Locator {
    return this.page.getByRole("heading", { name: this.t("instancePicker.heading"), level: 2 });
  }

  /** The list of instances: the main list whose items have a Remove or a Delete button. */
  private get list(): Locator {
    return this.page
      .getByRole("main")
      .getByRole("list")
      .filter({
        has: this.page
          .getByRole("button", { name: this.tp("instancePicker.removeLabel") })
          .or(this.page.getByRole("button", { name: this.tp("instancePicker.deleteLabel") })),
      });
  }

  /** The button that opens the instance named `name`. */
  private openButton(name: string): Locator {
    return this.list.getByRole("button", { name, exact: true });
  }

  async expectShown(): Promise<void> {
    await expect(this.heading).toBeVisible();
    await this.app.chrome.expectBreadcrumbHere("breadcrumbs.instances");
  }

  /** The instances listed are those named, and no others. */
  async expectInstances(names: readonly string[]): Promise<void> {
    await this.intent(`Check the instances listed: ${names.join(", ")}`, async () => {
      await this.expectShown();
      await expect(this.list.getByRole("listitem")).toHaveCount(names.length);
      for (const name of names) await expect(this.openButton(name)).toBeVisible();
    });
  }

  /** Opens the instance named `name`: its decks, its name in the masthead's menu. */
  async open(name: string): Promise<void> {
    await this.intent(`Open the instance ${name}`, async () => {
      await this.openButton(name).click();
      await this.app.chrome.expectBreadcrumbHere("breadcrumbs.decks");
      await this.app.chrome.expectInstance(name);
    });
  }

  /** Follows "New instance…": the pod's one storage is taken, so on to the instance creator. */
  async openInstanceCreator(): Promise<void> {
    await this.intent("Start a new instance", async () => {
      await this.page
        .getByRole("main")
        .getByRole("link", { name: this.t("instancePicker.newInstance"), exact: true })
        .click();
      await expect(
        this.page.getByRole("heading", { name: this.t("instanceCreator.heading") }),
      ).toBeVisible();
    });
  }

  /**
   * Attaches the instance at `url` by its address ("Attach an existing
   * instance by URL"), registered privately: it opens, by its name.
   */
  async attach(url: string, name: string): Promise<void> {
    await this.intent(`Attach the instance at ${url}`, async () => {
      const main = this.page.getByRole("main");
      await main.getByText(this.t("instancePicker.attachSummary"), { exact: true }).click();
      await main.getByRole("textbox", { name: this.t("instancePicker.attachUrl") }).fill(url);
      await main
        .getByRole("button", { name: this.t("instancePicker.attach"), exact: true })
        .click();
      await this.app.chrome.expectBreadcrumbHere("breadcrumbs.decks");
      await this.app.chrome.expectInstance(name);
    });
  }

  /**
   * Deletes the instance named `name`, confirmed when the app asks: its
   * row goes, and the status line says it is gone.
   */
  async delete(name: string): Promise<void> {
    await this.intent(`Delete the instance ${name}`, async () => {
      this.app.expectDialog(this.tp("instancePicker.deleteConfirm", { name }));
      await this.list
        .getByRole("button", { name: this.t("instancePicker.deleteLabel", { name }), exact: true })
        .click();
      await expect(
        this.page
          .getByRole("status")
          .filter({ hasText: this.t("instancePicker.deleted", { name }) }),
      ).toBeAttached();
      await expect(this.openButton(name)).toBeHidden();
    });
  }

  /**
   * Removes the instance named `name` from the list, confirmed when the
   * app asks: its row goes, and the status line says it is gone. No delete
   * is offered for it when `outsideStorages`.
   */
  async remove(name: string, { outsideStorages = false } = {}): Promise<void> {
    await this.intent(`Remove the instance ${name} from the list`, async () => {
      if (outsideStorages)
        await expect(
          this.list.getByRole("button", {
            name: this.t("instancePicker.deleteLabel", { name }),
            exact: true,
          }),
        ).toHaveCount(0);
      this.app.expectDialog(this.tp("instancePicker.removeConfirm", { name }));
      await this.list
        .getByRole("button", { name: this.t("instancePicker.removeLabel", { name }), exact: true })
        .click();
      await expect(
        this.page
          .getByRole("status")
          .filter({ hasText: this.t("instancePicker.removed", { name }) }),
      ).toBeAttached();
      await expect(this.openButton(name)).toBeHidden();
    });
  }

  /**
   * The notice that the last deletion kept `folder`, and why: another app
   * put files there. Its link leads to the folder.
   */
  async expectKeptFolder(folder: string): Promise<void> {
    await this.intent("Check which folder was kept, and why", async () => {
      const link = this.page.getByRole("link", { name: this.t("keptFolder.folder") });
      const notice = this.page.getByRole("main").getByRole("status").filter({ has: link });
      // The reason around the link, whatever the link's own text.
      await expect(notice).toHaveText(this.tp("keptFolder.text"));
      await expect(notice.getByRole("link")).toHaveAttribute("href", folder);
    });
  }

  /** The notice of the last deletion says it kept `count` documents, as they also hold another app's data. */
  async expectKeptDocuments(count: number): Promise<void> {
    await this.intent(`Check that ${count} documents were kept, and why`, async () => {
      await expect(
        this.page
          .getByRole("main")
          .getByRole("status")
          .filter({ hasText: this.t("keptFolder.documents", { count }) }),
      ).toBeVisible();
    });
  }
}
