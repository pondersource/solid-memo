// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { expect, type Locator } from "@playwright/test";
import { escapeRegExp, type Locale } from "../harness/strings.ts";
import type { App } from "./App.ts";

/** Each of the app's languages by its name in itself, as its language lists name it. */
export const APP_LANGUAGES: Record<Locale, string> = {
  en: "English",
  sv: "Svenska",
  ko: "한국어",
  de: "Deutsch",
  es: "Español",
  fr: "Français",
};

/** A language's name as the app shows it in its current locale ("English", "svenska"). */
export function languageName(app: App, tag: string): string {
  return new Intl.DisplayNames(app.locale, { type: "language" }).of(tag) ?? tag;
}

/**
 * Says which language a text is in with its language picker (the button
 * named "Language: …" at the text's end): left as it is when it already
 * says `tag` (the app pre-fills the last language used), else opened, the
 * language chosen and closed with Done. What it says is read from its
 * text that names it whole, the one fields are described by: beside a
 * text the button shows the language's name alone.
 */
export async function chooseLanguage(app: App, picker: Locator, tag: string): Promise<void> {
  const name = languageName(app, tag);
  const chosen = app.t("language.button", { language: name });
  const id = await picker.getAttribute("id");
  const said = picker.locator(`[id="${id}-text"]`);
  if ((await said.textContent())?.trim() === chosen) return;
  await picker.click();
  const panel = app.page.locator(`#${id}-panel`);
  // "English — English (en)": the name, then the tag, which tells a language from its regions'.
  // Not \b after the name, which only Latin letters end a word for.
  const option = new RegExp(
    `^${escapeRegExp(name)}(?![\\p{L}\\p{N}]).*\\(${escapeRegExp(tag)}\\)$`,
    "u",
  );
  await panel.getByRole("radio", { name: option }).check();
  await panel.getByRole("button", { name: app.t("language.done"), exact: true }).click();
  await expect(said).toHaveText(chosen);
}

/**
 * Says which language a field's text is in (`field`, found by its role
 * and label), with the picker that states it: the button whose text the
 * field is described by, first among what describes it (LangTextField).
 */
export async function chooseLanguageOf(app: App, field: Locator, tag: string): Promise<void> {
  const [said] = (await field.getAttribute("aria-describedby"))!.split(" ");
  await chooseLanguage(
    app,
    app.page.getByRole("button").filter({ has: app.page.locator(`[id="${said}"]`) }),
    tag,
  );
}
