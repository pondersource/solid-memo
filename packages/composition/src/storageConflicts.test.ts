// SPDX-FileCopyrightText: 2026 PonderSource contributors
//
// SPDX-License-Identifier: MIT

import { describe, expect, it, vi } from "vitest";
import type { StorageConflict } from "@solid-memo/application/storageConflicts";
import { SM } from "@solid-memo/vocab/vocab.generated";
import type { StorageConnection } from "./remoteStorageSession";
import { createStorageConflicts, type StorageChange, type StoredRecord } from "./storageConflicts";

const ROOT = "https://flashcards.storage.pondersource.invalid/solid-memo/main/";
const CATALOG = `${ROOT}catalog.ttl`;
const CARDS = `${ROOT}decks/deck-1.ttl`;
const HISTORY = `${ROOT}history/2026-12.ttl`;
const DRAFT = `${ROOT}drafts/release/v1/`;
const TITLE = "<http://purl.org/dc/terms/title>";
const TYPE = "<http://www.w3.org/1999/02/22-rdf-syntax-ns#type>";
const DATASET = "<http://www.w3.org/ns/dcat#dataset>";

const PART_OF_DECK = `<${CARDS}> <http://purl.org/dc/terms/isPartOf> <${CATALOG}#deck-1> .`;
const title = (subject: string, text: string) => `<${subject}> ${TITLE} "${text}"@en .`;
/** A deck's entry in the catalog, and the catalog's link to it. */
const entry = (id: string, text: string) => [
  `<${CATALOG}#catalog> ${DATASET} <${CATALOG}#${id}> .`,
  `<${CATALOG}#${id}> ${TYPE} <${SM.Deck}> .`,
  title(`${CATALOG}#${id}`, text),
];

const record = (url: string, triples: readonly string[] | undefined): StoredRecord | undefined =>
  triples && { url, resource: { kind: "rdf", etag: '"0"', triples } };

/** A storage that holds the documents' version of another device, and tells of the changes that gave way to it. */
function setup({ statuses = [] as number[], native = false } = {}) {
  const documents = new Map<string, { etag: string; lines: string[] }>();
  let tellChange: (change: StorageChange) => void = () => undefined;
  let syncDone: () => void = () => undefined;
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const status = statuses.shift() ?? 205;
    if (status === 205) {
      documents.set(url, { etag: '"put"', lines: String(init!.body).split("\n") });
    }
    return new Response(null, { status });
  });
  const adapter = {
    root: ROOT,
    publish: vi.fn(),
    getPublicURL: vi.fn(),
    onChange: (listener: (change: StorageChange) => void) => {
      tellChange = listener;
    },
    resources: {
      get: async (url: string) => {
        const document = documents.get(url);
        return document && { kind: "rdf", etag: document.etag, triples: document.lines };
      },
    },
  };
  const connection = {
    api: native ? { root: ROOT, nativeSolidDocuments: true as const, adapter } : adapter,
    rs: {
      on: (_event: "sync-done", listener: () => void) => {
        syncDone = listener;
      },
    },
    fetch,
  } as unknown as StorageConnection;
  const conflicts = createStorageConflicts(connection);
  const change = (
    url: string,
    versions: { before?: string[]; mine?: string[]; theirs?: string[]; origin?: string },
  ) => {
    if (versions.theirs) documents.set(url, { etag: '"theirs"', lines: versions.theirs });
    tellChange({
      origin: versions.origin ?? "conflict",
      lastCommonValue: record(url, versions.before),
      oldValue: record(url, versions.mine),
      newValue: record(url, versions.theirs),
    });
  };
  const told: (StorageConflict | null)[] = [];
  const listen = () => conflicts.watch((conflict) => told.push(conflict));
  return {
    change,
    fetch,
    listen,
    told,
    syncDone: () => syncDone(),
    lines: (url: string) => documents.get(url)?.lines,
  };
}

const settled = () => new Promise((resolve) => setTimeout(resolve));

describe("createStorageConflicts", () => {
  it("tells of a deck whose cards gave way, and puts back only the cards changed here", async () => {
    const { change, fetch, listen, told, lines } = setup();
    listen();
    change(CARDS, {
      before: [PART_OF_DECK, title(`${CARDS}#a`, "Sun"), title(`${CARDS}#b`, "Moon")],
      mine: [PART_OF_DECK, title(`${CARDS}#a`, "My sun"), title(`${CARDS}#b`, "Moon")],
      theirs: [PART_OF_DECK, title(`${CARDS}#a`, "Their sun"), title(`${CARDS}#b`, "Their moon")],
    });
    expect(told).toEqual([
      expect.objectContaining({ url: `${CATALOG}#deck-1`, kind: "deck", deleted: false }),
    ]);
    await told[0]!.restore();
    expect(fetch).toHaveBeenCalledWith(
      CARDS,
      expect.objectContaining({
        method: "PUT",
        headers: { "Content-Type": "text/turtle", "If-Match": '"theirs"' },
      }),
    );
    expect(lines(CARDS)).toEqual([
      PART_OF_DECK,
      title(`${CARDS}#b`, "Their moon"),
      title(`${CARDS}#a`, "My sun"),
    ]);
  });

  it("keeps what came before anyone listens, and stops telling who left", () => {
    const { change, listen, told } = setup({ native: true });
    const versions = { before: [PART_OF_DECK], theirs: [PART_OF_DECK] };
    change(CARDS, { ...versions, mine: [PART_OF_DECK, title(`${CARDS}#a`, "Mine")] });
    expect(told).toEqual([]);
    const stop = listen();
    expect(told).toHaveLength(1);
    stop();
    change(CARDS, { ...versions, mine: [PART_OF_DECK, title(`${CARDS}#a`, "Mine again")] });
    expect(told).toHaveLength(1);
  });

  it("says when the sync a conflict came in is over, and nothing of a sync without one", () => {
    const { change, listen, told, syncDone } = setup();
    listen();
    syncDone();
    change(CARDS, { origin: "remote", mine: [PART_OF_DECK], theirs: [PART_OF_DECK] });
    expect(told).toEqual([]);
    change(`${ROOT}digest.ttl`, { mine: [title(ROOT, "A")], theirs: [title(ROOT, "B")] });
    expect(told).toEqual([null]);
    syncDone();
    syncDone();
    expect(told).toEqual([null, null]);
  });

  it("says nothing of a version equal to the one replaced, nor of cards deleted here", () => {
    const { change, listen, told } = setup();
    listen();
    change(CARDS, { mine: [PART_OF_DECK], theirs: [PART_OF_DECK] });
    change(CARDS, { before: [PART_OF_DECK], theirs: [PART_OF_DECK, title(`${CARDS}#a`, "Sun")] });
    expect(told).toEqual([null, null]);
  });

  it("says a deck was deleted elsewhere, by its cards and by its entry", () => {
    const { change, listen, told } = setup();
    listen();
    change(CARDS, {
      before: [PART_OF_DECK],
      mine: [PART_OF_DECK, title(`${CARDS}#a`, "Mine")],
    });
    change(CATALOG, { before: entry("deck-1", "Old"), mine: entry("deck-1", "Mine"), theirs: [] });
    expect(told).toEqual([
      expect.objectContaining({ url: `${CATALOG}#deck-1`, deleted: true }),
      expect.objectContaining({ url: `${CATALOG}#deck-1`, deleted: true }),
    ]);
  });

  it("puts back a deck's own entry of the catalog, and no other deck's", async () => {
    const { change, listen, told, lines } = setup();
    listen();
    change(CATALOG, {
      before: [...entry("deck-1", "One"), ...entry("deck-2", "Two")],
      mine: [...entry("deck-1", "My one"), ...entry("deck-2", "My two")],
      theirs: [...entry("deck-1", "Their one"), ...entry("deck-2", "Their two")],
    });
    expect(told).toHaveLength(2);
    await told[0]!.restore();
    expect(lines(CATALOG)).toEqual(
      expect.arrayContaining([...entry("deck-1", "My one"), ...entry("deck-2", "Their two")]),
    );
    expect(lines(CATALOG)).toHaveLength(6);
  });

  it("adds a deck made here to the decks of the other device, without a word", async () => {
    const { change, listen, told, lines } = setup();
    const both = [
      ...entry("deck-1", "One"),
      ...entry("deck-2", "Theirs"),
      ...entry("deck-3", "Mine"),
    ];
    listen();
    change(CATALOG, {
      before: entry("deck-1", "One"),
      mine: [...entry("deck-1", "One"), ...entry("deck-3", "Mine")],
      theirs: [...entry("deck-1", "One"), ...entry("deck-2", "Theirs")],
    });
    await settled();
    expect(told).toEqual([null, null]);
    expect(new Set(lines(CATALOG))).toEqual(new Set(both));
  });

  it("tells of a deck made here that could not be added", async () => {
    const { change, listen, told } = setup({ statuses: [500] });
    listen();
    change(CATALOG, {
      before: [],
      mine: entry("deck-1", "Mine"),
      theirs: entry("deck-2", "Theirs"),
    });
    await settled();
    expect(told).toEqual([
      null,
      expect.objectContaining({ url: `${CATALOG}#deck-1`, deleted: false }),
    ]);
  });

  it("drops a link removed here, and keeps one added elsewhere", async () => {
    const { change, listen, told, lines } = setup();
    listen();
    change(CATALOG, {
      before: entry("deck-1", "One"),
      mine: [],
      theirs: [...entry("deck-1", "Their one"), ...entry("deck-2", "Two")],
    });
    expect(told).toEqual([expect.objectContaining({ url: `${CATALOG}#deck-1`, deleted: false })]);
    await told[0]!.restore();
    expect(lines(CATALOG)).toEqual(entry("deck-2", "Two"));
  });

  it("adds the answers given here to the log of the other device, without a word", async () => {
    const { change, listen, told, lines } = setup();
    listen();
    change(HISTORY, {
      before: [title(`${HISTORY}#1`, "1")],
      mine: [title(`${HISTORY}#1`, "1"), title(`${HISTORY}#2`, "2")],
      theirs: [title(`${HISTORY}#1`, "1"), title(`${HISTORY}#3`, "3")],
    });
    await settled();
    expect(told).toEqual([null, null]);
    expect(lines(HISTORY)).toEqual(["1", "3", "2"].map((id) => title(`${HISTORY}#${id}`, id)));
  });

  it("leaves a log deleted elsewhere, or that can't be saved, as it is", async () => {
    const { change, fetch, listen, told } = setup({ statuses: [500] });
    listen();
    change(HISTORY, { mine: [title(`${HISTORY}#1`, "1")] });
    expect(fetch).not.toHaveBeenCalled();
    change(HISTORY, { mine: [title(`${HISTORY}#1`, "1")], theirs: [] });
    await settled();
    expect(fetch).toHaveBeenCalledOnce();
    expect(told).toEqual([null, null]);
  });

  it("tells of a draft, whichever of its documents gave way", () => {
    const { change, listen, told } = setup();
    listen();
    change(`${DRAFT}cards.ttl`, { mine: [title(DRAFT, "Mine")], theirs: [title(DRAFT, "Theirs")] });
    expect(told).toEqual([expect.objectContaining({ url: DRAFT, kind: "draft", deleted: false })]);
  });

  it("is quiet about cards that name no deck", () => {
    const { change, listen, told } = setup();
    listen();
    change(CARDS, { mine: [title(CARDS, "Mine")], theirs: [title(CARDS, "Theirs")] });
    expect(told).toEqual([null]);
  });

  it("tries again over a version that changes meanwhile, and gives up after three times", async () => {
    const versions = { mine: [PART_OF_DECK, title(CARDS, "Mine")], theirs: [PART_OF_DECK] };
    const passing = setup({ statuses: [412, 205] });
    passing.listen();
    passing.change(CARDS, versions);
    await passing.told[0]!.restore();
    expect(passing.fetch).toHaveBeenCalledTimes(2);

    const refused = setup({ statuses: [412, 412, 412] });
    refused.listen();
    refused.change(CARDS, versions);
    await expect(refused.told[0]!.restore()).rejects.toMatchObject({ code: "changedElsewhere" });
    expect(refused.fetch).toHaveBeenCalledTimes(3);
  });

  it("puts nothing back in a document that is gone", async () => {
    const { change, fetch, listen, told } = setup();
    listen();
    change(CARDS, { mine: [PART_OF_DECK, title(CARDS, "Mine")] });
    await expect(told[0]!.restore()).rejects.toMatchObject({ code: "changedElsewhere" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("has nothing to tell without rs.js", () => {
    const told = vi.fn();
    createStorageConflicts({ fetch: vi.fn() } as unknown as StorageConnection).watch(told);
    expect(told).not.toHaveBeenCalled();
  });
});
