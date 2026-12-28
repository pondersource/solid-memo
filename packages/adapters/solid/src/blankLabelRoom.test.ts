// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { DEFAULT_PREFERENCES } from "@solid-memo/domain/preferences";
import { describe, expect, it } from "vitest";
import { datasetFromQuads } from "@solid-memo/solid-client/rdf";
import { MAX_TERM_CHARACTERS } from "@solid-memo/solid-client/readLimits";
import {
  getSolidDatasetLinear,
  parseQuads,
  solidDatasetAsTurtle,
} from "@solid-memo/solid-client/resources";
import { parseDeckFile } from "./solidDeckArchive";
import { createSolidPaletteRepository } from "./solidPaletteRepository";
import { createSolidPreferencesRepository } from "./solidPreferencesRepository";
import { SM_NS } from "./vocab";
import { refuseUnwritable } from "@solid-memo/solid-client/writableTerms";

const INSTANCE = "https://pod.example/solid-memo/a/";
const PREFERENCES = `${INSTANCE}preferences.ttl`;
const PALETTES = `${INSTANCE}palettes.ttl`;
const OTHER = "https://other.example/p";

/** Another app's statement on the app's own preferences, its object a blank node labelled `length` characters long. */
const foreign = (length: number) =>
  `<${PREFERENCES}#it> <${OTHER}> _:b${"x".repeat(length - 1)} .\n`;

const preferencesOf = (extra: string) => `@prefix sm: <${SM_NS}> .
<${PREFERENCES}#it> a sm:Preferences ; sm:formatVersion 6 ; sm:newCardsPerDay 5 ;
  sm:maxReviewsPerDay 200 ; sm:dayBoundaryHour 4 ; sm:answerScale "sm2" ;
  sm:developerMode false ; sm:invalidDataPolicy sm:warnOnly ; sm:theme sm:systemTheme ;
  sm:studyScheduler sm:sm2 ; sm:desiredRetention 0.9 ; sm:schedulerInvitationDismissed false ;
  sm:palette sm:standardPalette ; sm:textSize sm:defaultTextSize .
${extra}`;

/**
 * A pod that keeps each document as the Turtle text last put, as a server
 * that stores what it is sent does, and counts the writes it takes.
 */
function textPod(documents: Record<string, string>) {
  let writes = 0;
  let version = 0;
  const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    if (method === "PUT") {
      writes++;
      documents[url] = String(init?.body);
    }
    const text = documents[url];
    const response =
      method !== "GET" && method !== "HEAD"
        ? new Response(null, { status: 205, headers: { ETag: `"v${++version}"` } })
        : text === undefined
          ? new Response("not found", { status: 404 })
          : new Response(method === "HEAD" ? null : text, {
              headers: { "Content-Type": "text/turtle", ETag: `"v${version}"` },
            });
    Object.defineProperty(response, "url", { value: url });
    return response;
  }) as typeof globalThis.fetch;
  return { fetch, documents, writes: () => writes };
}

/** The lengths from `first` to `last`, both included. */
const lengthsFrom = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, at) => first + at);

/** "ok", or the code (or name) of the error the promise rejects with. */
const outcome = (promise: Promise<unknown>) =>
  promise.then(
    () => "ok",
    (error: { code?: string; name: string }) => error.code ?? error.name,
  );

/** The read and whole-document saves of the preferences and palettes, the statement in both, and a read after. */
async function readAndSave(length: number) {
  const pod = textPod({
    [PREFERENCES]: preferencesOf(foreign(length)),
    [PALETTES]: foreign(length),
  });
  const preferences = createSolidPreferencesRepository({ fetch: pod.fetch });
  const palettes = createSolidPaletteRepository({ fetch: pod.fetch });
  const read = await outcome(preferences.getPreferences(INSTANCE));
  const saves = [
    await outcome(preferences.savePreferences(INSTANCE, { ...DEFAULT_PREFERENCES, theme: "dark" })),
    await outcome(preferences.markConnectedScreen(INSTANCE, true, null)),
    await outcome(
      palettes.savePalette(INSTANCE, {
        url: `${PALETTES}#palette-1`,
        title: { en: "Mine" },
        basedOn: "standard",
        light: {},
        dark: {},
      }),
    ),
    // Read again, as the app wrote it.
    await outcome(preferences.getPreferences(INSTANCE)),
  ];
  return { read, saves, writes: pod.writes() };
}

describe("a blank node label near the bound on a term", () => {
  // The parser puts a prefix of its own before each label it reads (`b0_`, `b12_`), longer as more
  // documents are read, so the exact edge moves by a character or two: the lengths span it, and the
  // window a read took in but a write refused (from 32 characters short of the bound).
  const lengths = Array.from({ length: 50 }, (_, at) => MAX_TERM_CHARACTERS - 45 + at);

  it("is refused on read or saved whole: a label a read keeps never blocks a save", async () => {
    const kept: number[] = [];
    const refused: number[] = [];
    for (const length of lengths) {
      const { read, saves, writes } = await readAndSave(length);
      if (read === "ok") {
        expect(saves, `label of ${length}`).toEqual(["ok", "ok", "ok", "ok"]);
        expect(writes).toBe(3);
        kept.push(length);
      } else {
        // Refused as any document with a term too long is, the palettes too; nothing is written.
        expect([read, ...saves], `label of ${length}`).toEqual(Array(5).fill("ReadLimitError"));
        expect(writes).toBe(0);
        refused.push(length);
      }
    }
    // Both sides of the edge, one after the other: up to it a label is kept, past it refused.
    expect(Math.max(...kept)).toBeLessThan(Math.min(...refused));
    // The window a read took in but a write refused is read and saved now: a Turtle read names the blank
    // node anew, short, so the label it was read with is never written back.
    expect(kept).toContain(MAX_TERM_CHARACTERS - 30);
    expect(kept).toContain(MAX_TERM_CHARACTERS - 10);
    expect(refused).toContain(MAX_TERM_CHARACTERS);
  });

  it("in a JSON-LD file is imported, written back short and read back, up to a text's bound", async () => {
    // A JSON-LD read names its blank nodes anew (the parser does), so a label near the bound is never
    // written back as it was read. Only a text past the bound, `_:` and its label, is refused.
    const base = "https://pod.example/decks/deck.ttl";
    const file = (length: number) =>
      JSON.stringify({ "@id": `${base}#a`, [OTHER]: { "@id": `_:${"x".repeat(length)}` } });
    for (const length of lengthsFrom(MAX_TERM_CHARACTERS - 40, MAX_TERM_CHARACTERS - 2)) {
      const quads = await parseDeckFile(file(length), "jsonld", base, null);
      refuseUnwritable(quads);
      const written = solidDatasetAsTurtle(datasetFromQuads(quads));
      expect(written, `label of ${length}`).toMatch(new RegExp(`<${OTHER}> _:[\\w.-]{1,40} [;.]`));
      await expect(parseQuads(written, "turtle", base), `label of ${length}`).resolves.toHaveLength(
        1,
      );
      const fetch = textPod({ [base]: written }).fetch;
      await expect(
        getSolidDatasetLinear(base, { fetch }),
        `label of ${length}`,
      ).resolves.toBeDefined();
    }
    expect(() => parseDeckFile(file(MAX_TERM_CHARACTERS - 1), "jsonld", base, null)).toThrow(
      expect.objectContaining({ code: "deckFileUnreadable" }),
    );
  });

  it("is written back short, however often the document is saved", async () => {
    const pod = textPod({ [PREFERENCES]: preferencesOf(foreign(MAX_TERM_CHARACTERS - 50)) });
    const preferences = createSolidPreferencesRepository({ fetch: pod.fetch });
    for (const theme of ["dark", "light", "dark", "light"] as const) {
      await preferences.savePreferences(INSTANCE, { ...DEFAULT_PREFERENCES, theme });
      // A read names the blank node anew, so no parser's prefix is kept to grow with each save.
      expect(pod.documents[PREFERENCES]).toMatch(new RegExp(`<${OTHER}> _:[\\w.-]{1,40} [;.]`));
    }
    expect(pod.writes()).toBe(4);
    await expect(preferences.getPreferences(INSTANCE)).resolves.not.toBeNull();
  });
});
