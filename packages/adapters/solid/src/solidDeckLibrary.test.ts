// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { buildThing, createThing, getThing, setThing } from "@solid-memo/solid-client/rdf";
import { getSolidDatasetLinear } from "@solid-memo/solid-client/resources";
import { datasetFrom } from "./testing/datasets";
import { createSolidDeckLibrary, releaseDocumentsOf } from "./solidDeckLibrary";
import { DCTERMS, RDF, SCHEMA, SM } from "./vocab";
import { integerLiteral } from "./testing/literals";

vi.mock("@solid-memo/solid-client/resources", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@solid-memo/solid-client/resources")>();
  return { ...actual, getSolidDatasetLinear: vi.fn() };
});

const INDEX = "https://solid-memo.com/decks/index.ttl";
const DOC = "https://solid-memo.com/decks/capitals/v1.ttl";
const fetch = vi.fn() as unknown as typeof globalThis.fetch;

function makeLibrary() {
  // A release from a link, checked as it is read, is releaseFromLink.test.ts's.
  return createSolidDeckLibrary({
    fetch,
    indexUrl: INDEX,
    documents: releaseDocumentsOf(() =>
      Promise.reject(new Error("A library release is not checked as it is read")),
    ),
  });
}

/** A release of one card. */
function deckDocument() {
  return setThing(
    setThing(
      datasetFrom(DOC),
      buildThing(createThing({ url: DOC }))
        .addIri(RDF.type, SM.Deck)
        .addStringNoLocale(DCTERMS.title, "Capitals")
        .build(),
    ),
    buildThing(createThing({ url: `${DOC}#sweden` }))
      .addIri(RDF.type, SM.Card)
      .addStringNoLocale(SM.front, "Sweden")
      .addStringNoLocale(SM.back, "Stockholm")
      .build(),
  );
}

beforeEach(() => {
  vi.mocked(getSolidDatasetLinear).mockReset();
});

describe("listLibraryDecks", () => {
  it("reads the decks the index's catalog lists", async () => {
    const index = setThing(
      datasetFrom(INDEX),
      buildThing(createThing({ url: INDEX }))
        .addIri(RDF.type, "http://www.w3.org/ns/dcat#Catalog")
        .addStringNoLocale(DCTERMS.title, "The library")
        .build(),
    );
    vi.mocked(getSolidDatasetLinear).mockResolvedValue(index);

    await expect(makeLibrary().listLibraryDecks()).resolves.toEqual([]);
    expect(getSolidDatasetLinear).toHaveBeenCalledWith(INDEX, expect.objectContaining({ fetch }));
  });

  it("propagates a failed index read", async () => {
    vi.mocked(getSolidDatasetLinear).mockRejectedValue(new Error("offline"));
    await expect(makeLibrary().listLibraryDecks()).rejects.toThrow("offline");
  });
});

describe("the index", () => {
  function indexDocument() {
    return setThing(
      datasetFrom(INDEX),
      buildThing(createThing({ url: INDEX }))
        .addIri(RDF.type, "http://www.w3.org/ns/dcat#Catalog")
        .build(),
    );
  }

  it("is read once, for every reader of it, concurrent or later", async () => {
    vi.mocked(getSolidDatasetLinear).mockResolvedValue(indexDocument());
    const library = makeLibrary();
    const [decks, view, sameDecks] = await Promise.all([
      library.listLibraryDecks(),
      library.readLibraryIndex(),
      library.listLibraryDecks(),
    ]);
    expect(sameDecks).toBe(decks);
    expect(await library.listLibraryDecks()).toBe(decks);
    expect(await library.readLibraryIndex()).toBe(view);
    expect(getSolidDatasetLinear).toHaveBeenCalledTimes(1);
  });

  it("is read again after a failed read", async () => {
    vi.mocked(getSolidDatasetLinear)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(indexDocument());
    const library = makeLibrary();
    await expect(library.readLibraryIndex()).rejects.toThrow("offline");
    await expect(library.listLibraryDecks()).resolves.toEqual([]);
    await expect(library.readLibraryIndex()).resolves.toMatchObject({ url: INDEX });
    expect(getSolidDatasetLinear).toHaveBeenCalledTimes(2);
  });
});

describe("readLibraryIndex", () => {
  it("reads what the index says that places a release", async () => {
    const index = setThing(
      datasetFrom(INDEX),
      buildThing(createThing({ url: INDEX }))
        .addIri(RDF.type, "http://www.w3.org/ns/dcat#Catalog")
        .addIri(DCTERMS.publisher, `${INDEX}#me`)
        .build(),
    );
    vi.mocked(getSolidDatasetLinear).mockResolvedValue(index);
    await expect(makeLibrary().readLibraryIndex()).resolves.toEqual({
      url: INDEX,
      publisher: `${INDEX}#me`,
      releases: [],
    });
    expect(getSolidDatasetLinear).toHaveBeenCalledWith(INDEX, expect.objectContaining({ fetch }));
  });
});

describe("fetchLibraryDeck", () => {
  it("fetches the document and maps its content", async () => {
    vi.mocked(getSolidDatasetLinear).mockResolvedValue(deckDocument());

    await expect(makeLibrary().fetchLibraryDeck(DOC)).resolves.toEqual({
      url: DOC,
      title: { en: "Capitals" },
      formatVersion: 1,
      authors: [],
      description: { en: "Flashcards: Capitals.", sv: "Kortlek: Capitals." },
      direction: "front-to-back",
      version: "1",
      seriesUrl: expect.any(String),
      themes: ["http://publications.europa.eu/resource/authority/data-theme/EDUC"],
      keywords: {},
      cards: [
        { id: "sweden", front: { "": "Sweden" }, back: { "": "Stockholm" }, formatVersion: 1 },
      ],
    });
    // Through the fetch given, under the limits of a release and within the time a read may take.
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 404 }));
    await vi.mocked(getSolidDatasetLinear).mock.calls[0]![1].fetch(DOC);
    expect(fetch).toHaveBeenCalledWith(DOC, { signal: expect.any(AbortSignal) });
  });

  it("reads the library's own releases with the reads given for them, apart from those from a link", async () => {
    vi.mocked(getSolidDatasetLinear).mockResolvedValue(deckDocument());
    const own = releaseDocumentsOf(() => Promise.reject(new Error("not checked")));
    const fromLink = { ...own, release: vi.fn(own.release) };
    const libraryReads = { ...own, release: vi.fn(own.release) };
    const library = createSolidDeckLibrary({
      fetch,
      indexUrl: INDEX,
      documents: fromLink,
      libraryDocuments: libraryReads,
    });
    await expect(library.fetchLibraryDeck(DOC)).resolves.toMatchObject({ url: DOC });
    await expect(library.fetchCourseOutline(DOC)).resolves.toBeDefined();
    expect(libraryReads.release).toHaveBeenCalledOnce();
    expect(fromLink.release).not.toHaveBeenCalled();
  });

  it("gives up a read not done in two minutes, its body read too, and reads the release again later", async () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    let signal: AbortSignal | undefined;
    // The server answered, but the read of its body never ends.
    vi.mocked(getSolidDatasetLinear).mockImplementationOnce(async (_url, options) => {
      vi.mocked(fetch).mockImplementationOnce(async (_input, init) => {
        signal = init?.signal ?? undefined;
        return new Response("");
      });
      await options.fetch(DOC);
      return new Promise<never>(() => {});
    });
    const library = makeLibrary();
    const read = library.fetchLibraryDeck(DOC);
    const outline = library.fetchCourseOutline(DOC);
    const given = expect(Promise.all([read, outline])).rejects.toMatchObject({
      code: "podNoAnswer",
      vars: { url: DOC, seconds: 120 },
    });
    await vi.advanceTimersByTimeAsync(119_999);
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await given;
    await expect(outline).rejects.toMatchObject({ code: "podNoAnswer" });
    // Its requests are aborted, and nothing of it kept.
    expect(signal?.aborted).toBe(true);
    vi.mocked(getSolidDatasetLinear).mockResolvedValue(deckDocument());
    await expect(library.fetchLibraryDeck(DOC)).resolves.toMatchObject({ url: DOC });
  });

  it("reads a release once, for every reader of it, concurrent or later", async () => {
    vi.mocked(getSolidDatasetLinear).mockResolvedValue(deckDocument());
    const library = makeLibrary();
    const [first, second] = await Promise.all([
      library.fetchLibraryDeck(DOC),
      library.fetchLibraryDeck(DOC),
    ]);
    expect(await library.fetchLibraryDeck(DOC)).toBe(first);
    expect(second).toBe(first);
    expect(getSolidDatasetLinear).toHaveBeenCalledTimes(1);
  });

  it("reads a release again after a failed read", async () => {
    vi.mocked(getSolidDatasetLinear)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(deckDocument());
    const library = makeLibrary();
    await expect(library.fetchLibraryDeck(DOC)).rejects.toThrow("offline");
    await expect(library.fetchLibraryDeck(DOC)).resolves.toMatchObject({ url: DOC });
    expect(getSolidDatasetLinear).toHaveBeenCalledTimes(2);
  });
});

describe("fetchCourseOutline", () => {
  /** The release, a course of one chapter of one step. */
  function courseDocument() {
    const chapter = buildThing(createThing({ url: `${DOC}#ch-1` }))
      .addIri(RDF.type, SM.Chapter)
      .addStringWithLocale(DCTERMS.title, "Nordic capitals", "en")
      .addIri("https://schema.org/isPartOf", DOC)
      .addLiteral("https://schema.org/position", integerLiteral(0))
      .build();
    const step = buildThing(createThing({ url: `${DOC}#ch-1-1` }))
      .addIri(RDF.type, SM.Step)
      .addStringWithLocale(SM.theory, "Stockholm is the capital of Sweden.", "en")
      .addIri(SM.checkedBy, `${DOC}#sweden`)
      .addIri("https://schema.org/isPartOf", `${DOC}#ch-1`)
      .addLiteral("https://schema.org/position", integerLiteral(0))
      .build();
    const document = deckDocument();
    const deck = buildThing(getThing(document, DOC)!).addIri(RDF.type, SCHEMA.Course).build();
    return setThing(setThing(setThing(document, chapter), step), deck);
  }

  it("reads the outline from the same read of the release as its content", async () => {
    vi.mocked(getSolidDatasetLinear).mockResolvedValue(courseDocument());
    const library = makeLibrary();
    const [outline, content] = await Promise.all([
      library.fetchCourseOutline(DOC),
      library.fetchLibraryDeck(DOC),
    ]);
    expect(outline).toEqual({
      releaseUrl: DOC,
      chapters: [
        {
          id: "ch-1",
          url: `${DOC}#ch-1`,
          position: 0,
          title: { en: "Nordic capitals" },
          steps: [
            {
              id: "ch-1-1",
              url: `${DOC}#ch-1-1`,
              position: 0,
              theory: { en: "Stockholm is the capital of Sweden." },
              questionIds: ["sweden"],
            },
          ],
          reviewQuestionIds: [],
        },
      ],
    });
    expect(content.isCourse).toBe(true);
    expect(await library.fetchCourseOutline(DOC)).toBe(outline);
    expect(getSolidDatasetLinear).toHaveBeenCalledTimes(1);
  });

  it("reads the release again after a failed read", async () => {
    vi.mocked(getSolidDatasetLinear)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(deckDocument());
    const library = makeLibrary();
    await expect(library.fetchCourseOutline(DOC)).rejects.toThrow("offline");
    await expect(library.fetchCourseOutline(DOC)).resolves.toEqual({
      releaseUrl: DOC,
      chapters: [],
    });
  });
});
