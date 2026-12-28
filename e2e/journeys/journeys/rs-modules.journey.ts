// SPDX-FileCopyrightText: 2026 PonderSource contributors
//
// SPDX-License-Identifier: MIT

import { expect } from "@playwright/test";
import { test } from "../fixtures.ts";
import type { CssAccount } from "../harness/cssAccount.ts";
import type { App } from "../pages/App.ts";

async function connect(app: App, server: string, account: CssAccount) {
  const { page } = app;
  if (process.env.JOURNEY_APP_URL)
    await page.context().grantPermissions(["local-network-access"], {
      origin: new URL(process.env.JOURNEY_APP_URL).origin,
    });
  await page.goto("./");
  // The widget is folded up until it is asked for.
  await page.locator(".rs-box-initial").click();
  await page.locator(".rs-choose-solid").click();
  await page.locator("[name=rs-provider-address]").fill(server);
  await page.locator(".rs-solid-connect").click();
  await app.cssLogin.logIn(account);
  await app.cssLogin.authorize(account.webId);
  const banner = page.getByRole("banner");
  await expect(banner).toContainText("Logged in as");
  await expect(banner.locator(`a[href="${account.webId}"]`)).toBeVisible();
}

test("@reload @rs-modules widget and flashcards module retain native Solid documents on a fresh device", async ({
  app,
  account,
  server,
  newDevice,
  playwright,
}) => {
  await connect(app, server, account);
  await app.instanceCreator.create("Module study");
  await app.decks.openDeckCreator();
  await app.deckCreator.create("Module vocabulary");
  await app.deckBrowser.openFor("Module vocabulary");
  await app.deckBrowser.openCardCreator();
  await app.cardCreator.addCards(
    [
      ["Sun", "Sol"],
      ["Moon", "Måne"],
    ],
    { front: "en", back: "sv" },
  );
  await app.cardCreator.back();
  await app.chrome.breadcrumb("breadcrumbs.decks");
  const saved = app.page.waitForResponse(
    (response) =>
      response.ok() &&
      ["PUT", "PATCH"].includes(response.request().method()) &&
      response.url().startsWith(account.pod) &&
      /\/history\/\d{4}-\d{2}\.ttl$/.test(response.url()) &&
      (response.request().postData() || "").includes("Answer"),
  );
  await app.decks.study("Module vocabulary");
  await app.study.studyAll({ grade: "good" });
  await app.study.endSession();
  const privateWrite = await saved;
  const anonymous = await playwright.request.newContext();
  try {
    expect([401, 403, 404]).toContain((await anonymous.get(privateWrite.url())).status());
  } finally {
    await anonymous.dispose();
  }
  const fresh = await newDevice();
  await connect(fresh, server, account);
  await fresh.decks.expectDeck("Module vocabulary");
  await fresh.studio.openFromApp();
  await fresh.studio.expectDeck("Module study", "Module vocabulary", { cards: 2, due: 0 });
  const route = fresh.page.url();
  await fresh.page.reload();
  await expect(fresh.page).toHaveURL(route);
  await fresh.studio.expectDeck("Module study", "Module vocabulary", { cards: 2, due: 0 });
  await fresh.studio.openDrafts("Module study");
  await fresh.studio.draftDeck("Module study", "Module vocabulary");
  await fresh.draftEditor.openDraft("Module vocabulary", { course: false });
  await fresh.draftEditor.openRelease();
  await fresh.draftEditor.addAuthor("Module test author");
  await fresh.draftEditor.chooseReleaseLicense("CC0 1.0");
  await fresh.draftEditor.choosePublisher("Module test author");
  const publishing = fresh.page.getByRole("region", {
    name: fresh.t("studio.publish.heading"),
    exact: true,
  });
  await expect(publishing.getByText(fresh.t("studio.publish.noErrors"))).toBeVisible();
  await publishing.getByRole("checkbox", { name: fresh.t("studio.publish.confirm") }).check();
  await publishing
    .getByRole("button", { name: fresh.t("studio.publish.publish"), exact: true })
    .click();
  const publicLink = publishing.locator(`a[href^="${account.pod}"][href*="/releases/"]`);
  await expect(publicLink).toBeVisible({ timeout: 30000 });
  const publicUrl = (await publicLink.getAttribute("href"))!;
  const anyone = await playwright.request.newContext();
  try {
    const release = await anyone.get(publicUrl);
    expect(release.status()).toBe(200);
    expect(await release.text()).toContain("Module vocabulary");
  } finally {
    await anyone.dispose();
  }
  // Folded up again by the clicks on the page since it connected.
  await fresh.page.locator(".rs-widget.rs-closed .rs-main-logo:visible").click();
  await fresh.page.locator(".rs-box-connected .rs-disconnect").click();
  await expect(
    fresh.page.getByRole("button", { name: "Connect storage", exact: true }),
  ).toBeVisible();
});
