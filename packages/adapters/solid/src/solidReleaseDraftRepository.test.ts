// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Quad } from "@rdfjs/types";
import { describe, expect, it, vi } from "vitest";
import { createReleaseDraftUseCases } from "@solid-memo/application/releaseDrafts";
import { createReadScope } from "@solid-memo/application/readScope";
import { createReleasePublishingUseCases } from "@solid-memo/application/releasePublishing";
import type { Card, Deck } from "@solid-memo/domain/deck";
import { newestRelease } from "@solid-memo/domain/library";
import { courseProblems } from "@solid-memo/domain/release/courseRules";
import { draftUrlOf } from "@solid-memo/domain/release/draftLayout";
import { draftReleaseModel, strayPartsOf } from "@solid-memo/domain/release/draftModel";
import { ruleProblems } from "@solid-memo/domain/release/releaseCheck";
import {
  applyDraftChanges,
  blankDraft,
  contactOf,
  iriIn,
  isRefusal,
  type DraftChange,
  type DraftNode,
  type ReleaseDraft,
} from "@solid-memo/domain/release/releaseDraft";
import { rebaseDraft, releaseToDraft } from "@solid-memo/domain/release/releaseToDraft";
import { nextVersionDraft } from "@solid-memo/domain/release/releaseVersion";
import { growthAsync } from "@solid-memo/domain/testing/growth";
import { namesOf } from "@solid-memo/domain/testing/longAgents";
import { courseDraft, NOW } from "@solid-memo/domain/testing/releaseDraft";
import { turtleFetch } from "@solid-memo/shacl/testing/turtle";
import { DECKS_ROOT } from "@solid-memo/vocab/tooling/root";
import { READS_AT_ONCE } from "@solid-memo/application/atOnce";
import { MAX_CATALOG_LINKS } from "./catalogLinks";
import { RELEASE_LIMITS } from "@solid-memo/solid-client/readLimits";
import { datasetFromQuads } from "@solid-memo/solid-client/rdf";
import { turtleAt } from "./testing/contract/rdf";
import {
  toLibraryCards,
  toLibraryDeckContent,
  toStandaloneLibraryDeck,
} from "./mappers/libraryMapper";
import { draftQuads } from "./mappers/releaseDraftMapper";
import { createSolidReleasePublisher } from "./solidReleasePublisher";
import {
  DECKS,
  draftPod,
  INSTANCE,
  POD,
  quadsOfTurtle,
  roundTrip,
  siteFetch,
} from "./testing/releaseDrafts";
import {
  createSolidReleaseDraftRepository,
  deleteDraftResources,
  draftDocumentsIn,
  MAX_DRAFT_DOCUMENTS,
  MAX_DRAFT_DOCUMENTS_IN_ALL,
  releaseQuadsOf,
} from "./solidReleaseDraftRepository";

const DRAFT = draftUrlOf(INSTANCE, "solid", 1);
const CONTAINER = `${INSTANCE}drafts/solid/v1/`;
const CHAPTER_A = `${CONTAINER}chapter-ch-a.ttl`;
const CHAPTER_B = `${CONTAINER}chapter-ch-b.ttl`;
const CARDS = `${CONTAINER}cards.ttl`;
const CATALOG = `${INSTANCE}catalog.ttl`;
const SM = "https://solid-memo.com/ns/vocab/v1.ttl#";
const RDF = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";

/** The course fixture as a draft of the instance. */
const course = (): ReleaseDraft => rebaseDraft(courseDraft(), DRAFT);

/**
 * The pod's reads as a server answers them that gives no ETag (null), or
 * always the same one, and ignores If-None-Match: every read a 200.
 */
function withEtag(fetch: typeof globalThis.fetch, etag: string | null): typeof globalThis.fetch {
  return (async (input, init) => {
    if ((init?.method ?? "GET") !== "GET") return fetch(input, init);
    const asked = new Headers(init?.headers);
    asked.delete("If-None-Match");
    const response = await fetch(input, { ...init, headers: asked });
    const headers = new Headers(response.headers);
    if (etag === null) headers.delete("ETag");
    else headers.set("ETag", etag);
    const answer = new Response(await response.text(), { status: response.status, headers });
    Object.defineProperty(answer, "url", { value: response.url || String(input) });
    return answer;
  }) as typeof globalThis.fetch;
}

/** The draft with the changes made, which must be. */
function changed(draft: ReleaseDraft, ...changes: DraftChange[]): ReleaseDraft {
  const result = applyDraftChanges(draft, changes);
  if (isRefusal(result)) throw new Error(JSON.stringify(result));
  return result;
}

/** A draft whatever order its subjects were read in. */
function sorted(draft: ReleaseDraft) {
  const by = <T>(nodes: readonly DraftNode<T>[]) =>
    [...nodes].sort((a, b) => (a.id < b.id ? -1 : 1));
  return {
    ...draft,
    agents: by(draft.agents),
    distributions: by(draft.distributions),
    chapters: by(draft.chapters),
    steps: by(draft.steps),
    cards: by(draft.cards),
    distractors: by(draft.distractors),
    triples: [...draft.triples].sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)),
  };
}

/** The writes made since `from`, as method and URL with the precondition sent. */
function writes(pod: Awaited<ReturnType<typeof draftPod>>, from = 0) {
  return pod.requests
    .slice(from)
    .filter((request) => request.method !== "GET" && request.method !== "HEAD")
    .map(
      (request) =>
        `${request.method} ${request.url}${request.ifMatch !== null ? " If-Match" : ""}${request.ifNoneMatch === "*" ? " If-None-Match" : ""}`,
    );
}

/** The draft with its chapter `ch-a` named `id` instead, as no draft can name one. */
function chapterNamed(draft: ReleaseDraft, id: string): ReleaseDraft {
  return {
    ...draft,
    chapters: draft.chapters.map((node) => (node.id === "ch-a" ? { ...node, id } : node)),
  };
}

/** The course fixture with more chapters, each in its own document, for `total` documents in all (its release, cards and two chapters' among them). */
function courseOfDocuments(total: number): ReleaseDraft {
  const draft = course();
  const [chapter] = draft.chapters;
  return {
    ...draft,
    chapters: [
      ...draft.chapters,
      ...Array.from({ length: total - 4 }, (_, at) => ({
        ...chapter!,
        id: `extra-${at}`,
        data: { ...chapter!.data, reviewQuestion: [] },
      })),
    ],
  };
}

/** Writes, as another app or an earlier version might have, a draft of the catalog's whose folder lists more than MAX_DRAFT_DOCUMENTS documents. */
async function seedOverLimitDraft(pod: Awaited<ReturnType<typeof draftPod>>): Promise<string[]> {
  await pod.put(
    CATALOG,
    `<#catalog> a <http://www.w3.org/ns/dcat#Catalog> ; <${SM}releaseDraft> <${DRAFT}> .`,
  );
  await pod.put(DRAFT, `<> a <${SM}Deck> .`);
  const chapters = Array.from({ length: MAX_DRAFT_DOCUMENTS }, (_, at) => `chapter-c${at}`);
  await Promise.all(
    chapters.map((name) => pod.put(`${CONTAINER}${name}.ttl`, `<#${name}> a <${SM}Chapter> .`)),
  );
  return [DRAFT, ...chapters.map((name) => `${CONTAINER}${name}.ttl`)];
}

/** A repository over a catalog linking `count` drafts whose folders each list `documents` documents, its pod, and the folders it has read so far. */
async function podOfListedDrafts(count: number, documents: number) {
  const pod = await draftPod();
  const drafts = Array.from({ length: count }, (_, at) => draftUrlOf(INSTANCE, `d${at}`, 1));
  await pod.put(
    CATALOG,
    `<#catalog> a <http://www.w3.org/ns/dcat#Catalog> ; <${SM}releaseDraft> ${drafts
      .map((url) => `<${url}>`)
      .join(" , ")} .`,
  );
  const listing = turtleAt(
    `<> <http://www.w3.org/ns/ldp#contains> <release.ttl> ${Array.from(
      { length: documents - 1 },
      (_, at) => `, <chapter-c${at}.ttl>`,
    ).join(" ")} .`,
  );
  const listed: string[] = [];
  const listingDrafts = (async (input, init) => {
    const url = String(input);
    if (!drafts.some((draft) => url === new URL(".", draft).href)) return pod.fetch(input, init);
    listed.push(url);
    return listing(input, init);
  }) as typeof globalThis.fetch;
  const repository = createSolidReleaseDraftRepository({
    fetch: listingDrafts,
    releaseFetch: siteFetch,
  });
  return { pod, repository, drafts, listed };
}

/** An id that names, as a chapter's document, one outside the draft's container. */
const ESCAPING_ID = "a/../../../../../../elsewhere/x";

describe("create", () => {
  it("writes each document only where none is, the release document first, then links the draft from the catalog", async () => {
    const pod = await draftPod({ checked: true });
    const summary = await pod.repository.create(INSTANCE, course());
    expect(summary).toEqual({
      url: DRAFT,
      instanceUrl: INSTANCE,
      name: "solid",
      version: 1,
      readable: true,
      title: { en: "Solid" },
      course: true,
    });
    expect(writes(pod)).toEqual([
      `PUT ${DRAFT} If-None-Match`,
      `PUT ${CHAPTER_A} If-None-Match`,
      `PUT ${CHAPTER_B} If-None-Match`,
      `PUT ${CARDS} If-None-Match`,
      `PATCH ${CATALOG} If-Match`,
    ]);
    await expect(pod.repository.list(INSTANCE)).resolves.toEqual([summary]);
    await expect(pod.repository.documents(INSTANCE)).resolves.toEqual([
      CARDS,
      CHAPTER_A,
      CHAPTER_B,
      DRAFT,
    ]);
    const { draft } = await pod.repository.read(DRAFT);
    expect(sorted(draft)).toEqual(sorted(course()));
  });

  it("refuses a draft of more than MAX_DRAFT_DOCUMENTS documents before writing anything, which no read could take back", async () => {
    const pod = await draftPod();
    await expect(
      pod.repository.create(INSTANCE, courseOfDocuments(MAX_DRAFT_DOCUMENTS + 1)),
    ).rejects.toMatchObject({
      code: "draftTooManyDocuments",
      vars: { limit: MAX_DRAFT_DOCUMENTS },
    });
    expect(writes(pod)).toEqual([]);
    await expect(pod.repository.list(INSTANCE)).resolves.toEqual([]);
  });

  it("refuses a draft that would take the instance's drafts past MAX_DRAFT_DOCUMENTS_IN_ALL together before writing anything, so they can all still be read (GHSA-wv72-2w72-m4gp)", async () => {
    const { pod, repository } = await podOfListedDrafts(
      MAX_DRAFT_DOCUMENTS_IN_ALL / MAX_DRAFT_DOCUMENTS - 1,
      MAX_DRAFT_DOCUMENTS,
    );
    // One more draft as large as a draft may be fits in all.
    await repository.create(INSTANCE, courseOfDocuments(MAX_DRAFT_DOCUMENTS));
    const from = pod.requests.length;
    const other = rebaseDraft(courseDraft(), draftUrlOf(INSTANCE, "other", 1));
    await expect(repository.create(INSTANCE, other)).rejects.toMatchObject({
      code: "draftTooManyDocuments",
      vars: { limit: MAX_DRAFT_DOCUMENTS_IN_ALL },
    });
    expect(writes(pod, from)).toEqual([]);
    await expect(repository.documents(INSTANCE)).resolves.toHaveLength(MAX_DRAFT_DOCUMENTS_IN_ALL);
  });

  it("makes a draft that takes the instance's drafts to MAX_DRAFT_DOCUMENTS_IN_ALL together, and none past it, a draft past its own limit counted as that limit", async () => {
    const drafts = MAX_DRAFT_DOCUMENTS_IN_ALL / MAX_DRAFT_DOCUMENTS;
    const below = await podOfListedDrafts(drafts, MAX_DRAFT_DOCUMENTS - 1);
    await expect(
      below.repository.create(INSTANCE, courseOfDocuments(drafts + 1)),
    ).rejects.toMatchObject({
      code: "draftTooManyDocuments",
      vars: { limit: MAX_DRAFT_DOCUMENTS_IN_ALL },
    });
    await below.repository.create(INSTANCE, courseOfDocuments(drafts));
    await expect(below.repository.documents(INSTANCE)).resolves.toHaveLength(
      MAX_DRAFT_DOCUMENTS_IN_ALL,
    );
    const past = await podOfListedDrafts(drafts, MAX_DRAFT_DOCUMENTS + 1);
    await expect(past.repository.create(INSTANCE, course())).rejects.toMatchObject({
      code: "draftTooManyDocuments",
      vars: { limit: MAX_DRAFT_DOCUMENTS_IN_ALL },
    });
    expect(writes(past.pod)).toEqual([]);
  });

  it("refuses a release file of too many chapters before writing anything, its draft being one no read could take", async () => {
    const text = readFileSync(join(DECKS_ROOT, "academy-award-best-picture/v1.ttl"), "utf8");
    const chapters = Array.from(
      { length: MAX_DRAFT_DOCUMENTS + 1 },
      (_, at) => `<#c${at}> a <${SM}Chapter> .`,
    ).join("\n");
    const pod = await draftPod({ checked: true });
    const useCases = createReleaseDraftUseCases({
      releaseDraftRepository: pod.repository,
      deckRepository: {} as never,
      deckLibrary: {} as never,
      shapeValidator: pod.validator,
      fileExchange: {
        open: async () => ({ name: "release.ttl", text: `${text}\n${chapters}\n` }),
        save: () => undefined,
      },
      readScope: createReadScope({
        storageGateway: { discoverStorages: async () => [] },
        webId: () => undefined,
      }),
      releasePublisher: { listPublished: async () => [] },
      now: () => new Date(NOW),
    });
    await expect(useCases.createReleaseDraft(INSTANCE, { kind: "fromFile" })).rejects.toMatchObject(
      {
        code: "draftTooManyDocuments",
        vars: { limit: MAX_DRAFT_DOCUMENTS },
      },
    );
    expect(writes(pod)).toEqual([]);
  });

  it("refuses the next version of a release of too many chapters before writing anything", async () => {
    const other = "https://elsewhere.example/public/releases/x/v1.ttl";
    const text = readFileSync(
      join(DECKS_ROOT, "academy-award-best-picture/v1.ttl"),
      "utf8",
    ).replace(
      "@base <https://solid-memo.com/decks/academy-award-best-picture/v1.ttl>",
      `@base <${other}>`,
    );
    const chapters = Array.from(
      { length: MAX_DRAFT_DOCUMENTS + 1 },
      (_, at) => `<#c${at}> a <${SM}Chapter> .`,
    ).join("\n");
    const pod = await draftPod();
    const useCases = createReleaseDraftUseCases({
      releaseDraftRepository: createSolidReleaseDraftRepository({
        fetch: pod.fetch,
        releaseFetch: turtleFetch(`${text}\n${chapters}\n`),
      }),
      deckRepository: {} as never,
      deckLibrary: {} as never,
      shapeValidator: pod.validator,
      fileExchange: {} as never,
      readScope: createReadScope({
        storageGateway: { discoverStorages: async () => [] },
        webId: () => undefined,
      }),
      releasePublisher: { listPublished: async () => [] },
      now: () => new Date(NOW),
    });
    await expect(
      useCases.createReleaseDraft(INSTANCE, { kind: "nextVersionOf", url: other }),
    ).rejects.toMatchObject({
      code: "draftTooManyDocuments",
      vars: { limit: MAX_DRAFT_DOCUMENTS },
    });
    expect(writes(pod)).toEqual([]);
  });

  describe("a release naming an IRI that looks like a prefixed name (GHSA-ffq6-vh8g-98vw)", () => {
    const OTHER = "https://elsewhere.example/public/releases/git/v1.ttl";
    const LOOKALIKES = [
      "<> <dc:license> <https://licenses.example/l> .",
      "<> <rdf:type> <https://example.org/C> .",
      `<> a <dcat:Catalog> .`,
      `<> <${SM}p> "x"^^<xsd:string> .`,
      "<> <https://example.org/p> <solid-memo:Deck> .",
      "<> <https://example.org/p> <current:x> .",
    ];
    const release = (base: string) =>
      readFileSync(join(DECKS_ROOT, "git-commands/v1.ttl"), "utf8").replace(
        "@base <https://solid-memo.com/decks/git-commands/v1.ttl>",
        `@base <${base}>`,
      );

    /** The use cases over the pod, the release file `file`, and `linked` served at OTHER. */
    function useCasesOf(pod: Awaited<ReturnType<typeof draftPod>>, file: string, linked: string) {
      return createReleaseDraftUseCases({
        releaseDraftRepository: createSolidReleaseDraftRepository({
          fetch: pod.fetch,
          releaseFetch: turtleFetch(linked),
        }),
        deckRepository: {} as never,
        deckLibrary: {} as never,
        shapeValidator: pod.validator,
        fileExchange: {
          open: async () => ({ name: "release.ttl", text: file }),
          save: () => undefined,
        },
        readScope: createReadScope({
          storageGateway: { discoverStorages: async () => [] },
          webId: () => undefined,
        }),
        releasePublisher: { listPublished: async () => [] },
        now: () => new Date(NOW),
      });
    }

    it.each(LOOKALIKES)(
      "refuses it from a file and as a next version, writing nothing: %s",
      async (extra) => {
        const pod = await draftPod();
        const useCases = useCasesOf(
          pod,
          `${release("https://solid-memo.com/decks/git-commands/v1.ttl")}\n${extra}\n`,
          `${release(OTHER)}\n${extra}\n`,
        );
        for (const from of [{ kind: "fromFile" }, { kind: "nextVersionOf", url: OTHER }] as const) {
          await expect(useCases.createReleaseDraft(INSTANCE, from)).rejects.toMatchObject({
            code: "unwritableTerm",
          });
        }
        expect(writes(pod)).toEqual([]);
      },
    );

    it("makes a draft of the release without them, which an edit saves and a read takes again", async () => {
      const pod = await draftPod();
      const useCases = useCasesOf(
        pod,
        release("https://solid-memo.com/decks/git-commands/v1.ttl"),
        release(OTHER),
      );
      for (const from of [{ kind: "fromFile" }, { kind: "nextVersionOf", url: OTHER }] as const) {
        const made = await useCases.createReleaseDraft(INSTANCE, from);
        const url = made!.draft.url;
        const edited = await useCases.editReleaseDraft(url, [
          { kind: "setMakingNotes", notes: { en: "Edited." } },
        ]);
        expect(edited.ok).toBe(true);
        await expect(pod.repository.read(url)).resolves.toBeDefined();
      }
    });

    it("refuses a copy of a draft that names one, as documentCountOf counts it", async () => {
      const pod = await draftPod();
      const draft = {
        ...course(),
        triples: [
          ...course().triples,
          {
            subject: DRAFT,
            predicate: "dc:license",
            object: { kind: "iri", value: "https://l.example/" },
          },
        ],
      } as ReleaseDraft;
      expect(() => pod.repository.documentCountOf(draft)).toThrow(
        expect.objectContaining({ code: "unwritableTerm" }),
      );
      await expect(pod.repository.create(INSTANCE, draft)).rejects.toMatchObject({
        code: "unwritableTerm",
      });
      expect(writes(pod)).toEqual([]);
    });
  });

  it("keeps a chapter with its steps, questions and their distractors, and the cards asked nowhere in the cards document", async () => {
    const pod = await draftPod();
    await pod.repository.create(INSTANCE, course());
    expect(await pod.text(CHAPTER_A)).toContain(`<${CHAPTER_A}#q-a-1a-d2>`);
    expect(await pod.text(CARDS)).toContain(`<${CARDS}#q-loose>`);
    expect(await pod.text(CHAPTER_A)).toContain(`<${DRAFT}>`);
  });

  it("refuses a draft with an id no draft can have, writing nothing", async () => {
    const pod = await draftPod();
    await expect(
      pod.repository.create(INSTANCE, chapterNamed(course(), ESCAPING_ID)),
    ).rejects.toMatchObject({ code: "draftIdUnsupported", vars: { id: ESCAPING_ID } });
    expect(writes(pod)).toEqual([]);
  });

  it("refuses a draft with an IRI longer than a term may be, writing nothing (GHSA-4mgg-5xpp-3jx5)", async () => {
    const pod = await draftPod();
    const agents = [{ id: "a".repeat(16_383), data: { name: "Name" } }];
    await expect(pod.repository.create(INSTANCE, { ...course(), agents })).rejects.toMatchObject({
      code: "termTooLong",
    });
    expect(writes(pod)).toEqual([]);
  });

  it("refuses a draft at an address no draft has, writing nothing", async () => {
    const pod = await draftPod();
    const url = `${INSTANCE}drafts/solid/v1e+21/release.ttl`;
    await expect(pod.repository.create(INSTANCE, rebaseDraft(courseDraft(), url))).rejects.toThrow(
      url,
    );
    expect(writes(pod)).toEqual([]);
  });

  it("refuses an instance with no catalog, writing nothing", async () => {
    const pod = await draftPod();
    await pod.put(CATALOG, `<#other> a <http://www.w3.org/ns/dcat#Catalog> .`);
    await expect(pod.repository.create(INSTANCE, course())).rejects.toMatchObject({
      code: "noCatalogToUpdate",
    });
    expect(writes(pod)).toEqual([]);
  });

  it("stops at a draft's place taken, having written nothing", async () => {
    const pod = await draftPod();
    await pod.put(DRAFT, `<#x> <${SM}y> "z" .`);
    await expect(pod.repository.create(INSTANCE, course())).rejects.toMatchObject({
      code: "createdElsewhere",
    });
    expect(writes(pod)).toEqual([`PUT ${DRAFT} If-None-Match`]);
  });

  it("links the draft again when the catalog changed meanwhile, a few times, and once only", async () => {
    const pod = await draftPod();
    pod.failNext("PATCH", CATALOG, 412);
    await pod.repository.create(
      INSTANCE,
      blankDraft({ url: DRAFT, course: false, title: { en: "A" }, now: NOW }),
    );
    await expect(pod.repository.list(INSTANCE)).resolves.toHaveLength(1);
    const again = draftUrlOf(INSTANCE, "b", 1);
    for (let i = 0; i < 3; i++) pod.failNext("PATCH", CATALOG, 412);
    await expect(
      pod.repository.create(
        INSTANCE,
        blankDraft({ url: again, course: false, title: {}, now: NOW }),
      ),
    ).rejects.toMatchObject({
      code: "changedElsewhere",
    });
    const text = await pod.text(CATALOG);
    expect(text.match(/releaseDraft/g)).toHaveLength(1);
    // The draft no catalog links is taken back, its containers with it: nothing is left that nothing would delete.
    expect((await pod.urls()).filter((url) => url.startsWith(`${INSTANCE}drafts/b/`))).toEqual([]);
  });

  it("takes back what it wrote when a later document's place is taken, keeping that document", async () => {
    const pod = await draftPod();
    await pod.put(CHAPTER_B, `<#x> <${SM}y> "z" .`);
    await expect(pod.repository.create(INSTANCE, course())).rejects.toMatchObject({
      code: "createdElsewhere",
      vars: { url: CHAPTER_B },
    });
    expect(writes(pod)).toEqual([
      `PUT ${DRAFT} If-None-Match`,
      `PUT ${CHAPTER_A} If-None-Match`,
      `PUT ${CHAPTER_B} If-None-Match`,
      // Each read first, then deleted only as it was read.
      `DELETE ${CHAPTER_A} If-Match`,
      `DELETE ${DRAFT} If-Match`,
    ]);
    expect(await pod.text(CHAPTER_B)).toContain(`<${SM}y>`);
  });

  it("throws the failure that stopped it even when what it wrote cannot be taken back", async () => {
    const pod = await draftPod();
    for (let i = 0; i < 3; i++) pod.failNext("PATCH", CATALOG, 412);
    pod.failNext("DELETE", CARDS, 500);
    await expect(pod.repository.create(INSTANCE, course())).rejects.toMatchObject({
      code: "changedElsewhere",
    });
  });

  it("adds no second link to a draft the catalog links already", async () => {
    const pod = await draftPod();
    await pod.put(
      CATALOG,
      `<#catalog> a <http://www.w3.org/ns/dcat#Catalog> ; <${SM}releaseDraft> <${DRAFT}> .`,
    );
    await pod.repository.create(INSTANCE, course());
    expect(writes(pod).filter((write) => write.includes(CATALOG))).toEqual([]);
  });

  it("refuses to link a draft once the catalog is gone", async () => {
    const pod = await draftPod();
    pod.failNext("PUT", DRAFT, null, async () => {
      await pod.local(CATALOG, { method: "DELETE" });
    });
    await expect(pod.repository.create(INSTANCE, course())).rejects.toMatchObject({
      code: "noCatalogToUpdate",
    });
  });

  it("refuses a draft the catalog has no room to link, as catalogFull, taking back what it wrote", async () => {
    const pod = await draftPod();
    await pod.put(
      CATALOG,
      `<#catalog> a <http://www.w3.org/ns/dcat#Catalog> ; <${SM}releaseDraft> ${Array.from(
        { length: MAX_CATALOG_LINKS },
        (_, at) => `<${draftUrlOf(INSTANCE, `d${at}`, 1)}>`,
      ).join(" , ")} .`,
    );
    await expect(pod.repository.create(INSTANCE, course())).rejects.toMatchObject({
      code: "catalogFull",
      vars: { limit: MAX_CATALOG_LINKS },
    });
    expect((await pod.local(DRAFT)).status).toBe(404);
  });

  it("checks what the draft shapes describe before it is written", async () => {
    const pod = await draftPod({ checked: true });
    const draft = course();
    const broken = {
      ...draft,
      chapters: draft.chapters.map((node) => ({ ...node, data: { ...node.data, position: -1 } })),
    };
    await expect(pod.repository.create(INSTANCE, broken)).rejects.toMatchObject({
      code: "dataNotConforming",
    });
  });
});

describe("documentCountOf and refuseTooManyInAll", () => {
  it("count the documents create would write a draft in, refusing what it would refuse, with nothing written", async () => {
    const pod = await draftPod();
    expect(pod.repository.documentCountOf(course())).toBe(4);
    expect(() =>
      pod.repository.documentCountOf(courseOfDocuments(MAX_DRAFT_DOCUMENTS + 1)),
    ).toThrow(expect.objectContaining({ code: "draftTooManyDocuments" }));
    expect(() => pod.repository.documentCountOf(chapterNamed(course(), ESCAPING_ID))).toThrow(
      expect.objectContaining({ code: "draftIdUnsupported" }),
    );
    expect(writes(pod)).toEqual([]);
  });

  it("refuse a copy whose subject fits under the draft's address but not under the copy's", async () => {
    const pod = await draftPod();
    const guest = draftUrlOf("https://guest.solid-memo.invalid/solid-memo/", "solid", 1);
    const copy = draftUrlOf("https://alice.solidcommunity.example/apps/solid-memo/", "solid", 1);
    const id = "a".repeat(16_383 - 2 - `${guest}#`.length);
    const draft = { ...rebaseDraft(courseDraft(), guest), agents: [{ id, data: { name: "N" } }] };
    expect(pod.repository.documentCountOf(draft)).toBe(4);
    expect(() => pod.repository.documentCountOf(rebaseDraft(draft, copy))).toThrow(
      expect.objectContaining({ code: "termTooLong" }),
    );
  });

  it("refuse documents that would take the instance's drafts past MAX_DRAFT_DOCUMENTS_IN_ALL together", async () => {
    const { pod, repository } = await podOfListedDrafts(
      MAX_DRAFT_DOCUMENTS_IN_ALL / MAX_DRAFT_DOCUMENTS - 1,
      MAX_DRAFT_DOCUMENTS,
    );
    await expect(repository.refuseTooManyInAll(INSTANCE, MAX_DRAFT_DOCUMENTS)).resolves.toBe(
      undefined,
    );
    await expect(
      repository.refuseTooManyInAll(INSTANCE, MAX_DRAFT_DOCUMENTS + 1),
    ).rejects.toMatchObject({
      code: "draftTooManyDocuments",
      vars: { limit: MAX_DRAFT_DOCUMENTS_IN_ALL },
    });
    expect(writes(pod)).toEqual([]);
  });
});

describe("list and documents", () => {
  it("follow only the catalog's links to drafts of the instance, and list one that cannot be read as such", async () => {
    const pod = await draftPod();
    const gone = draftUrlOf(INSTANCE, "gone", 3);
    const empty = draftUrlOf(INSTANCE, "empty", 1);
    await pod.put(empty, `<#x> <${SM}y> "z" .`);
    await pod.put(
      CATALOG,
      `<#catalog> a <http://www.w3.org/ns/dcat#Catalog> ;
        <${SM}releaseDraft> <${gone}> , <${empty}> , <https://elsewhere.example/drafts/x/v1/release.ttl> , <decks/deck-1.ttl> .`,
    );
    expect(await pod.repository.list(INSTANCE)).toEqual([
      {
        url: gone,
        instanceUrl: INSTANCE,
        name: "gone",
        version: 3,
        readable: false,
        title: {},
        course: false,
      },
      {
        url: empty,
        instanceUrl: INSTANCE,
        name: "empty",
        version: 1,
        readable: false,
        title: {},
        course: false,
      },
    ]);
    await expect(pod.repository.documents(INSTANCE)).resolves.toEqual([empty]);
  });

  it("fail when a draft's folder cannot be read", async () => {
    const pod = await draftPod();
    await pod.repository.create(INSTANCE, course());
    pod.failNext("GET", CONTAINER, 500);
    await expect(pod.repository.documents(INSTANCE)).rejects.toThrow();
  });

  it("refuse a draft's folder whose listing declares more bases than a read takes in", async () => {
    const listing = `${"@base <a/> .\n".repeat(1_000)}<> <http://www.w3.org/ns/ldp#contains> <cards.ttl> .`;
    await expect(draftDocumentsIn(DRAFT, turtleAt(listing))).rejects.toMatchObject({
      name: "ReadLimitError",
      url: CONTAINER,
    });
  });

  it("refuse a draft's folder that lists more documents than MAX_DRAFT_DOCUMENTS, as draftTooManyDocuments", async () => {
    const listing = (count: number) =>
      `<> <http://www.w3.org/ns/ldp#contains> <release.ttl> ${Array.from(
        { length: count - 1 },
        (_, at) => `, <chapter-c${at}.ttl>`,
      ).join(" ")} .`;
    await expect(
      draftDocumentsIn(DRAFT, turtleAt(listing(MAX_DRAFT_DOCUMENTS))),
    ).resolves.toHaveLength(MAX_DRAFT_DOCUMENTS);
    await expect(
      draftDocumentsIn(DRAFT, turtleAt(listing(MAX_DRAFT_DOCUMENTS + 1))),
    ).rejects.toMatchObject({
      code: "draftTooManyDocuments",
      vars: { limit: MAX_DRAFT_DOCUMENTS },
    });
  });

  it("reads a draft past MAX_DRAFT_DOCUMENTS as its release document alone, the other drafts' documents still found", async () => {
    const pod = await draftPod();
    await seedOverLimitDraft(pod);
    const other = rebaseDraft(courseDraft(), draftUrlOf(INSTANCE, "other", 1));
    await pod.repository.create(INSTANCE, other);
    const documents = await pod.repository.documents(INSTANCE);
    expect(documents).toContain(DRAFT);
    expect(documents).toContain(other.url);
    expect(documents.filter((url) => url.startsWith(CONTAINER))).toEqual([DRAFT]);
  });

  it("refuse drafts that list more documents than MAX_DRAFT_DOCUMENTS_IN_ALL together, reading no more of them", async () => {
    const { repository, drafts, listed } = await podOfListedDrafts(20, MAX_DRAFT_DOCUMENTS);
    await expect(repository.documents(INSTANCE)).rejects.toMatchObject({
      code: "draftTooManyDocuments",
      vars: { limit: MAX_DRAFT_DOCUMENTS_IN_ALL },
    });
    expect(listed.length).toBeLessThan(drafts.length);
  });

  it("count a draft past MAX_DRAFT_DOCUMENTS as that many towards MAX_DRAFT_DOCUMENTS_IN_ALL, reading no more drafts past it", async () => {
    const fitting = MAX_DRAFT_DOCUMENTS_IN_ALL / MAX_DRAFT_DOCUMENTS;
    const few = await podOfListedDrafts(fitting, MAX_DRAFT_DOCUMENTS + 1);
    await expect(few.repository.documents(INSTANCE)).resolves.toEqual(few.drafts);
    const many = await podOfListedDrafts(20, MAX_DRAFT_DOCUMENTS + 1);
    await expect(many.repository.documents(INSTANCE)).rejects.toMatchObject({
      code: "draftTooManyDocuments",
      vars: { limit: MAX_DRAFT_DOCUMENTS_IN_ALL },
    });
    expect(many.listed.length).toBeLessThan(many.drafts.length);
  });

  it("read a few drafts at a time, however many the catalog links", async () => {
    const pod = await draftPod();
    const drafts = Array.from({ length: 20 }, (_, at) => draftUrlOf(INSTANCE, `d${at}`, 1));
    await pod.put(
      CATALOG,
      `<#catalog> a <http://www.w3.org/ns/dcat#Catalog> ; <${SM}releaseDraft> ${drafts
        .map((url) => `<${url}>`)
        .join(" , ")} .`,
    );
    let reading = 0;
    let most = 0;
    const counted = (async (input, init) => {
      const url = String(input);
      if (!drafts.includes(url) && !drafts.some((draft) => url === new URL(".", draft).href))
        return pod.fetch(input, init);
      most = Math.max(most, ++reading);
      await new Promise((resolve) => setTimeout(resolve, 0));
      reading--;
      return pod.fetch(input, init);
    }) as typeof globalThis.fetch;
    const repository = createSolidReleaseDraftRepository({
      fetch: counted,
      releaseFetch: siteFetch,
    });
    await expect(repository.list(INSTANCE)).resolves.toHaveLength(drafts.length);
    expect(most).toBe(READS_AT_ONCE);
    most = 0;
    await expect(repository.documents(INSTANCE)).resolves.toEqual([]);
    expect(most).toBe(READS_AT_ONCE);
  });

  it("refuse a catalog that links more drafts than MAX_CATALOG_LINKS, as catalogTooManyLinks", async () => {
    const pod = await draftPod();
    await pod.put(
      CATALOG,
      `<#catalog> a <http://www.w3.org/ns/dcat#Catalog> ; <${SM}releaseDraft> ${Array.from(
        { length: MAX_CATALOG_LINKS + 1 },
        (_, at) => `<${draftUrlOf(INSTANCE, `d${at}`, 1)}>`,
      ).join(" , ")} .`,
    );
    const refused = { code: "catalogTooManyLinks", vars: { limit: MAX_CATALOG_LINKS } };
    await expect(pod.repository.list(INSTANCE)).rejects.toMatchObject(refused);
    await expect(pod.repository.documents(INSTANCE)).rejects.toMatchObject(refused);
    expect(pod.requests.map(({ url }) => url)).toEqual([CATALOG, CATALOG]);
  });

  it("are none without a catalog", async () => {
    const pod = await draftPod();
    await pod.local(CATALOG, { method: "DELETE" });
    await expect(pod.repository.list(INSTANCE)).resolves.toEqual([]);
    await pod.put(CATALOG, "");
    await expect(pod.repository.list(INSTANCE)).resolves.toEqual([]);
    await expect(pod.repository.documents(INSTANCE.slice(0, -1))).resolves.toEqual([]);
  });
});

describe("read", () => {
  it("is draftGone for a draft without its documents, or its root", async () => {
    const pod = await draftPod();
    await expect(pod.repository.read(DRAFT)).rejects.toMatchObject({ code: "draftGone" });
    await pod.put(CARDS, `<#x> <${SM}y> "z" .`);
    await expect(pod.repository.read(DRAFT)).rejects.toMatchObject({ code: "draftGone" });
    await pod.put(DRAFT, `<#x> <${SM}y> "z" .`);
    await expect(pod.repository.read(DRAFT)).rejects.toMatchObject({ code: "draftGone" });
  });

  it("reads a few of a draft's documents at a time, however many its folder lists", async () => {
    const pod = await draftPod();
    await pod.repository.create(INSTANCE, course());
    const extra = Array.from({ length: 20 }, (_, at) => `${CONTAINER}chapter-x${at}.ttl`);
    for (const url of extra) await pod.put(url, "");
    let reading = 0;
    let most = 0;
    const counted = (async (input, init) => {
      if (!extra.includes(String(input))) return pod.fetch(input, init);
      most = Math.max(most, ++reading);
      await new Promise((resolve) => setTimeout(resolve, 0));
      reading--;
      return pod.fetch(input, init);
    }) as typeof globalThis.fetch;
    const repository = createSolidReleaseDraftRepository({
      fetch: counted,
      releaseFetch: siteFetch,
    });
    await expect(repository.read(DRAFT)).resolves.toMatchObject({ draft: { url: DRAFT } });
    expect(most).toBe(READS_AT_ONCE);
  });

  it("refuses a draft whose documents name a subject by an id no draft can have", async () => {
    const pod = await draftPod();
    await pod.repository.create(INSTANCE, course());
    for (const url of [DRAFT, CHAPTER_A, CHAPTER_B, CARDS])
      await pod.put(
        url,
        (await pod.text(url)).replaceAll(`${CHAPTER_A}#ch-a>`, `${CHAPTER_A}#${ESCAPING_ID}>`),
      );
    const from = pod.requests.length;
    await expect(pod.repository.read(DRAFT)).rejects.toMatchObject({
      code: "draftIdUnsupported",
      vars: { id: ESCAPING_ID },
    });
    expect(writes(pod, from)).toEqual([]);
  });

  it("writes and reads back a draft whose names and texts start with one of its IRIs", async () => {
    const pod = await draftPod();
    const base = course();
    const named = `${DRAFT}#Jane Doe`;
    const draft: ReleaseDraft = {
      ...base,
      root: { ...base.root, versionNotes: named },
      agents: [...base.agents, { id: "jane", data: { name: named } }],
    };
    await pod.repository.create(INSTANCE, draft);
    const { draft: read } = await pod.repository.read(DRAFT);
    expect(read.root.versionNotes).toBe(named);
    expect(read.agents.find((agent) => agent.id === "jane")!.data.name).toBe(named);
  });

  it("tells blank nodes of one document from another's", async () => {
    const pod = await draftPod();
    await pod.repository.create(INSTANCE, course());
    await pod.put(
      `${CHAPTER_A}`,
      `${await pod.text(CHAPTER_A)}\n<#q-a-1a> <https://p.example/sum> [ <https://p.example/v> "a" ] .`,
    );
    await pod.put(
      `${CARDS}`,
      `${await pod.text(CARDS)}\n<#q-loose> <https://p.example/sum> [ <https://p.example/v> "b" ] .`,
    );
    const { draft } = await pod.repository.read(DRAFT);
    const blanks = draft.triples.filter((triple) => triple.subject.startsWith("_:"));
    expect(new Set(blanks.map((triple) => triple.subject)).size).toBe(2);
  });
});

describe("applyChanges", () => {
  async function opened(options: { checked?: boolean } = {}) {
    const pod = await draftPod(options);
    await pod.repository.create(INSTANCE, course());
    const { draft, version } = await pod.repository.read(DRAFT);
    return { pod, draft, version, from: pod.requests.length };
  }

  it("refuses a change that would take the draft past MAX_DRAFT_DOCUMENTS documents, writing nothing", async () => {
    const pod = await draftPod();
    await pod.repository.create(INSTANCE, courseOfDocuments(MAX_DRAFT_DOCUMENTS));
    const { draft, version } = await pod.repository.read(DRAFT);
    const from = pod.requests.length;
    const after = changed(draft, { kind: "addChapter", id: "ch-c", text: { title: { en: "C" } } });
    await expect(pod.repository.applyChanges(draft, after, version)).rejects.toMatchObject({
      code: "draftTooManyDocuments",
      vars: { limit: MAX_DRAFT_DOCUMENTS },
    });
    expect(writes(pod, from)).toEqual([]);
  });

  it("refuses a change that adds documents past MAX_DRAFT_DOCUMENTS_IN_ALL for the instance's drafts together, writing nothing, and makes one that adds none without counting them", async () => {
    const drafts = MAX_DRAFT_DOCUMENTS_IN_ALL / MAX_DRAFT_DOCUMENTS;
    const { pod, repository, listed } = await podOfListedDrafts(drafts, MAX_DRAFT_DOCUMENTS - 1);
    await repository.create(INSTANCE, courseOfDocuments(drafts));
    const { draft, version } = await repository.read(DRAFT);
    const from = pod.requests.length;
    const counted = listed.length;
    const added = changed(draft, { kind: "addChapter", id: "ch-c", text: { title: { en: "C" } } });
    await expect(repository.applyChanges(draft, added, version)).rejects.toMatchObject({
      code: "draftTooManyDocuments",
      vars: { limit: MAX_DRAFT_DOCUMENTS_IN_ALL },
    });
    expect(writes(pod, from)).toEqual([]);
    expect(listed.length).toBeGreaterThan(counted);
    const before = listed.length;
    await repository.applyChanges(
      draft,
      changed(
        draft,
        { kind: "addChapter", id: "ch-c", text: { title: { en: "C" } } },
        { kind: "delete", of: "chapter", id: "extra-0" },
      ),
      version,
    );
    expect(listed.length).toBe(before);
    await expect(repository.documents(INSTANCE)).resolves.toHaveLength(MAX_DRAFT_DOCUMENTS_IN_ALL);
  });

  it("makes a change that brings as many documents as it takes away, at MAX_DRAFT_DOCUMENTS documents", async () => {
    const pod = await draftPod();
    await pod.repository.create(INSTANCE, courseOfDocuments(MAX_DRAFT_DOCUMENTS));
    const { draft, version } = await pod.repository.read(DRAFT);
    await pod.repository.applyChanges(
      draft,
      changed(
        draft,
        { kind: "addChapter", id: "ch-c", text: { title: { en: "C" } } },
        { kind: "delete", of: "chapter", id: "extra-0" },
      ),
      version,
    );
    const documents = await draftDocumentsIn(DRAFT, pod.fetch);
    expect(documents).toHaveLength(MAX_DRAFT_DOCUMENTS);
    expect(documents).toContain(`${CONTAINER}chapter-ch-c.ttl`);
    expect(documents).not.toContain(`${CONTAINER}chapter-extra-0.ttl`);
  });

  it("refuses a change to an id no draft can have, writing nothing", async () => {
    const { pod, draft, version, from } = await opened();
    await expect(
      pod.repository.applyChanges(draft, chapterNamed(draft, ESCAPING_ID), version),
    ).rejects.toMatchObject({ code: "draftIdUnsupported", vars: { id: ESCAPING_ID } });
    expect(writes(pod, from)).toEqual([]);
  });

  it("writes one document for a change in it, whole, only if it is as it was read", async () => {
    const { pod, draft, version, from } = await opened({ checked: true });
    await pod.repository.applyChanges(
      draft,
      changed(draft, {
        kind: "editCard",
        id: "q-a-2a",
        card: { front: { en: "New?" }, back: { en: "Yes" } },
      }),
      version,
    );
    expect(writes(pod, from)).toEqual([`PUT ${CHAPTER_A} If-Match`]);
    const { draft: read } = await pod.repository.read(DRAFT);
    expect(read.cards.find((node) => node.id === "q-a-2a")!.data).toEqual({
      front: { en: "New?" },
      back: { en: "Yes" },
      distractor: [],
      subject: [],
    });
  });

  it("moves a question and its distractors to the document of where it is asked now", async () => {
    const { pod, draft, version, from } = await opened({ checked: true });
    const after = changed(draft, {
      kind: "moveQuestion",
      card: "q-a-1a",
      place: { kind: "review", chapter: "ch-b" },
    });
    await pod.repository.applyChanges(draft, after, version);
    expect(writes(pod, from).sort()).toEqual([
      `PUT ${CHAPTER_A} If-Match`,
      `PUT ${CHAPTER_B} If-Match`,
    ]);
    expect(await pod.text(CHAPTER_B)).toContain(`<${CHAPTER_B}#q-a-1a-d1>`);
    expect(await pod.text(CHAPTER_A)).not.toContain("q-a-1a-d1");
    const { draft: read } = await pod.repository.read(DRAFT);
    expect(sorted(read)).toEqual(sorted(after));
  });

  it("writes a new chapter's document only where none is, and deletes one with nothing left, as it was read", async () => {
    const { pod, draft, version, from } = await opened();
    const after = changed(
      draft,
      { kind: "addChapter", id: "ch-c", text: { title: { en: "C" } } },
      { kind: "delete", of: "chapter", id: "ch-b" },
    );
    await pod.repository.applyChanges(draft, after, version);
    expect(writes(pod, from)).toEqual([
      `PUT ${CONTAINER}chapter-ch-c.ttl If-None-Match`,
      `DELETE ${CHAPTER_B} If-Match`,
    ]);
    expect(await pod.repository.documents(INSTANCE)).toEqual([
      CARDS,
      CHAPTER_A,
      `${CONTAINER}chapter-ch-c.ttl`,
      DRAFT,
    ]);
  });

  it("writes how the release was made as it is, beside the root's record", async () => {
    const { pod, draft, version, from } = await opened();
    const after = changed(
      draft,
      { kind: "setSource", iri: "https://source.example/", source: null },
      { kind: "setMeta", meta: { course: false } },
      {
        kind: "addCheckActivity",
        id: "review-1",
        activity: {
          check: "machine",
          label: "Checks",
          scope: "all",
          outcome: "fine",
          endedAt: NOW,
          language: "en",
        },
      },
    );
    await pod.repository.applyChanges(draft, after, version);
    expect(writes(pod, from)).toEqual([`PUT ${DRAFT} If-Match`]);
    const { draft: read } = await pod.repository.read(DRAFT);
    expect(sorted(read)).toEqual(sorted(after));
  });

  it("keeps a literal with a base direction another app wrote, through an edit beside it and publishing (GHSA-vgv2-vh37-7c34)", async () => {
    const { pod } = await opened();
    await pod.put(
      CARDS,
      `${await pod.text(CARDS)}\n<#q-loose> <https://other.example/label> "مرحبا"@ar--rtl, "مرحبا"@ar ; <https://other.example/v> "a" .`,
    );
    const { draft, version } = await pod.repository.read(DRAFT);
    const label = draft.triples.filter(
      (triple) => triple.predicate === "https://other.example/label",
    );
    expect(label.map((triple) => triple.object)).toEqual(
      expect.arrayContaining([
        { kind: "literal", value: "مرحبا", language: "ar", datatype: `${RDF}langString` },
        {
          kind: "literal",
          value: "مرحبا",
          language: "ar",
          direction: "rtl",
          datatype: `${RDF}dirLangString`,
        },
      ]),
    );
    const after = {
      ...draft,
      triples: draft.triples.map((triple) =>
        triple.object.kind === "literal" && triple.object.value === "a"
          ? { ...triple, object: { ...triple.object, value: "b" } }
          : triple,
      ),
    };
    await pod.repository.applyChanges(draft, after, version);
    const text = await pod.text(CARDS);
    expect(text).toContain('"b"');
    expect(text).toContain('"مرحبا"@ar--rtl');
    expect(text).toMatch(/"مرحبا"@ar[^-]/);
    const { draft: read } = await pod.repository.read(DRAFT);
    expect(sorted(read)).toEqual(sorted(after));
    const turtle = await pod.repository.assemble(DRAFT, `${INSTANCE}releases/solid/v1.ttl`, NOW);
    expect(turtle).toContain('"مرحبا"@ar--rtl');
    expect(turtle).toMatch(/"مرحبا"@ar[^-]/);
  });

  it("keeps what another app said in a document of the draft", async () => {
    const { pod } = await opened();
    await pod.put(
      CHAPTER_A,
      `${await pod.text(CHAPTER_A)}\n<#other> <https://other.example/says> "kept" .`,
    );
    const { draft, version } = await pod.repository.read(DRAFT);
    await pod.repository.applyChanges(
      draft,
      changed(draft, { kind: "retire", of: "card", id: "q-a-2a" }),
      version,
    );
    expect(await pod.text(CHAPTER_A)).toContain('"kept"');
  });

  it("writes a document whose blank nodes change whole", async () => {
    const { pod } = await opened();
    await pod.put(
      DRAFT,
      `${await pod.text(DRAFT)}\n<https://source.example/> <https://p.example/sum> [ <https://p.example/v> "a" ] .`,
    );
    const { draft, version } = await pod.repository.read(DRAFT);
    const from = pod.requests.length;
    await pod.repository.applyChanges(
      draft,
      changed(draft, { kind: "setSource", iri: "https://source.example/", source: null }),
      version,
    );
    expect(writes(pod, from)).toEqual([`PUT ${DRAFT} If-Match`]);
    expect(await pod.text(DRAFT)).not.toContain("https://p.example/v");
    const { draft: read } = await pod.repository.read(DRAFT);
    expect(read.triples.some((triple) => triple.subject.startsWith("_:"))).toBe(false);
  });

  it("puts blank nodes a changed subject names back in place", async () => {
    const { pod } = await opened();
    await pod.put(
      CARDS,
      `${await pod.text(CARDS)}\n<#q-loose> <https://p.example/sum> [ <https://p.example/v> "a" ] .`,
    );
    const { draft, version } = await pod.repository.read(DRAFT);
    const blank = draft.triples.find((triple) => triple.subject.startsWith("_:"))!;
    const after = {
      ...draft,
      triples: draft.triples.map((triple) =>
        triple === blank ? { ...triple, object: { ...triple.object, value: "b" } } : triple,
      ),
    };
    await pod.repository.applyChanges(draft, after, version);
    const text = await pod.text(CARDS);
    expect(text).toContain('"b"');
    expect(text).not.toContain('"a"');
    expect(
      (await pod.repository.read(DRAFT)).draft.triples.filter((triple) =>
        triple.subject.startsWith("_:"),
      ),
    ).toHaveLength(1);
  });

  it("writes a blank node new to a document", async () => {
    const { pod, draft, version } = await opened();
    const after = {
      ...draft,
      triples: [
        ...draft.triples,
        {
          subject: "https://source.example/",
          predicate: "https://p.example/sum",
          object: { kind: "blank" as const, value: "new" },
        },
        {
          subject: "_:new",
          predicate: "https://p.example/v",
          object: { kind: "iri" as const, value: "https://p.example/x" },
        },
      ],
    };
    await pod.repository.applyChanges(draft, after, version);
    const { draft: read } = await pod.repository.read(DRAFT);
    expect(
      read.triples
        .filter((triple) => triple.subject.startsWith("_:"))
        .map((triple) => triple.object),
    ).toEqual([{ kind: "iri", value: "https://p.example/x" }]);
  });

  it("writes nothing more once a document changed elsewhere since it was read", async () => {
    const { pod, draft, version, from } = await opened();
    pod.failNext("PUT", CARDS, 412);
    await expect(
      pod.repository.applyChanges(
        draft,
        changed(
          draft,
          { kind: "retire", of: "card", id: "q-a-2a" },
          { kind: "retire", of: "card", id: "q-loose" },
        ),
        version,
      ),
    ).rejects.toMatchObject({ code: "changedElsewhere" });
    expect(writes(pod, from)).toEqual([`PUT ${CARDS} If-Match`]);
  });

  it("neither opens nor writes over a draft with a subject a newer app wrote", async () => {
    const { pod } = await opened();
    await pod.put(
      CARDS,
      (await pod.text(CARDS)).replace(
        /(<[^>]*#q-loose>[^.]*?)<https:\/\/solid-memo.com\/ns\/vocab\/v1.ttl#formatVersion> "7"/,
        '$1<https://solid-memo.com/ns/vocab/v1.ttl#formatVersion> "9"',
      ),
    );
    const text = await pod.text(CARDS);
    expect(text).toContain('"9"');
    // Read in the latest format this app knows, it would be published in its own (GHSA-32jq-jh7h-r7v4): the reload message says so.
    const newer = {
      code: "writtenByNewerApp",
      vars: { url: `${DRAFT}#q-loose`, version: 9, writes: 7 },
    };
    await expect(pod.repository.read(DRAFT)).rejects.toMatchObject(newer);
    await expect(
      pod.repository.assemble(DRAFT, `${INSTANCE}releases/solid/v1.ttl`, NOW),
    ).rejects.toMatchObject(newer);
  });

  it("refuses a draft not read, or read since at another version", async () => {
    const { pod, draft, version } = await opened();
    const after = changed(draft, { kind: "retire", of: "card", id: "q-loose" });
    await expect(pod.repository.applyChanges(draft, after, "another")).rejects.toMatchObject({
      code: "changedElsewhere",
    });
    const { createSolidReleaseDraftRepository } = await import("./solidReleaseDraftRepository");
    await expect(
      createSolidReleaseDraftRepository({ fetch: pod.fetch }).applyChanges(draft, after, version),
    ).rejects.toMatchObject({ code: "changedElsewhere" });
    await pod.repository.applyChanges(draft, after, version);
    await expect(pod.repository.applyChanges(draft, after, version)).rejects.toMatchObject({
      code: "changedElsewhere",
    });
  });

  it("refuses an edit made from a read an edit made since overtook", async () => {
    const { pod, draft, version } = await opened();
    const second = await pod.repository.read(DRAFT);
    await pod.repository.applyChanges(
      second.draft,
      changed(second.draft, { kind: "retire", of: "card", id: "q-a-2a" }),
      second.version,
    );
    const third = await pod.repository.read(DRAFT);
    await expect(
      pod.repository.applyChanges(
        draft,
        changed(draft, { kind: "retire", of: "card", id: "q-loose" }),
        version,
      ),
    ).rejects.toMatchObject({
      code: "changedElsewhere",
    });
    // The newer read stays remembered: an edit made from it is written.
    await pod.repository.applyChanges(
      third.draft,
      changed(third.draft, { kind: "retire", of: "card", id: "q-loose" }),
      third.version,
    );
    expect(
      (await pod.repository.read(DRAFT)).draft.cards
        .filter((node) => node.data.deprecated === true)
        .map((node) => node.id)
        .sort(),
    ).toEqual(["q-a-2a", "q-loose"]);
  });
});

describe("assemble with an IRI its move takes past the bound (GHSA-4mgg-5xpp-3jx5)", () => {
  /** A release's address that is `longer` characters longer than the draft's. */
  const targetLongerBy = (longer: number) =>
    `${DECKS}${"y".repeat(DRAFT.length - DECKS.length - ".ttl".length + longer)}.ttl`;

  /** A pod with a draft of `count` agents, each at the longest IRI a document holds. */
  async function podWithAgents(count: number) {
    const pod = await draftPod();
    const blank = blankDraft({ url: DRAFT, course: false, title: { en: "t" }, now: NOW });
    const ids = namesOf(count, 16_381 - `${DRAFT}#`.length);
    await pod.repository.create(INSTANCE, {
      ...blank,
      root: { ...blank.root, creator: ids.map((id) => `${DRAFT}#${id}`) },
      agents: ids.map((id) => ({ id, data: { name: "Name" } })),
    });
    return pod;
  }
  const refused = { code: "termTooLong", vars: { limit: 16_383 } };

  it("writes one that stays in bound, and refuses it one character further", async () => {
    const pod = await podWithAgents(1);
    const turtle = await pod.repository.assemble(DRAFT, targetLongerBy(0), NOW);
    expect(turtle.startsWith(`@base <${targetLongerBy(0)}> .`)).toBe(true);
    await expect(pod.repository.assemble(DRAFT, targetLongerBy(1), NOW)).rejects.toMatchObject(
      refused,
    );
  });

  it("refuses it in time that grows with the agents, not their square", {
    timeout: 180_000,
  }, async () => {
    const SIZE = 250;
    const TIMES = 8;
    const pods = new Map([
      [SIZE, await podWithAgents(SIZE)],
      [SIZE * TIMES, await podWithAgents(SIZE * TIMES)],
    ]);
    /** A release's address that takes the agents' IRIs past what V8 hashes all of. */
    const target = targetLongerBy(8);
    await expect(pods.get(SIZE)!.repository.assemble(DRAFT, target, NOW)).rejects.toMatchObject(
      refused,
    );
    const ratio = await growthAsync(
      (count) => () =>
        pods
          .get(count)!
          .repository.assemble(DRAFT, target, NOW)
          .catch(() => undefined),
      SIZE,
      TIMES,
      4,
    );
    expect(ratio).toBeLessThan(4);
  });
});

describe("assemble", () => {
  it("writes a first release at its address, starting its series, at library deck format 6", async () => {
    const pod = await draftPod();
    const draft = {
      ...course(),
      root: { ...course().root, releasedAs: "https://never.example/", modified: NOW },
    };
    await pod.repository.create(INSTANCE, draft);
    const target = `${INSTANCE}releases/solid/v1.ttl`;
    const turtle = await pod.repository.assemble(DRAFT, target, "2026-10-11T00:00:00.000Z");
    expect(turtle.startsWith(`@base <${target}> .`)).toBe(true);
    expect(turtle).toContain("solid-memo:formatVersion 6");
    expect(turtle).not.toContain("releasedAs");
    expect(turtle).not.toContain(CONTAINER);
    const quads = await quadsOfTurtle(turtle, target);
    const of = (subject: string, predicate: string) =>
      quads
        .filter(
          (quad) => quad.subject.value === subject && quad.predicate.value.endsWith(predicate),
        )
        .map((quad) => quad.object.value);
    expect(of(target, "issued")).toEqual(["2026-10-11T00:00:00.000Z"]);
    expect(of(target, "modified")).toEqual(["2026-10-11T00:00:00.000Z"]);
    expect(of(`${target}#series`, "#first")).toEqual([target]);
    expect(of(`${target}#series`, "#hasVersion")).toEqual([target]);
    expect(of(`${target}#series`, "title")).toEqual(["Solid"]);
    expect(of(`${target}#ch-a-1`, "isPartOf")).toEqual([`${target}#ch-a`]);
  });

  it("reads the release a draft follows, and what it names, with `releaseReads` when it is given", async () => {
    const pod = await draftPod();
    const v1 = `${INSTANCE}releases/solid/v1.ttl`;
    await pod.repository.create(INSTANCE, course());
    await pod.put(v1, await pod.repository.assemble(DRAFT, v1, NOW));
    const release = await createdRelease(pod, v1);
    const next = draftUrlOf(INSTANCE, "solid", 2);
    await pod.repository.create(INSTANCE, nextVersionDraft(release, next));
    const v2 = `${INSTANCE}releases/solid/v2.ttl`;
    const readRelease = vi.fn(pod.repository.readRelease);
    const readLinked = vi.fn(pod.repository.readLinked);
    const elsewhere = createSolidReleaseDraftRepository({
      fetch: pod.fetch,
      releaseReads: () => ({ readRelease, readLinked }),
    });
    expect(await elsewhere.assemble(next, v2, NOW)).toBe(
      await pod.repository.assemble(next, v2, NOW),
    );
    expect(readRelease).toHaveBeenCalledWith(v1, { asNoOne: true });
    expect(readLinked).toHaveBeenCalledOnce();
  });

  it("reads the release a draft follows as no one unless told it may be read as the user (GHSA-hcwc-432r-hgxx)", async () => {
    const pod = await draftPod();
    const v1 = `${INSTANCE}releases/solid/v1.ttl`;
    await pod.repository.create(INSTANCE, course());
    await pod.put(v1, await pod.repository.assemble(DRAFT, v1, NOW));
    const next = draftUrlOf(INSTANCE, "solid", 2);
    await pod.repository.create(INSTANCE, nextVersionDraft(await createdRelease(pod, v1), next));
    const v2 = `${INSTANCE}releases/solid/v2.ttl`;
    const readRelease = vi.fn(pod.repository.readRelease);
    const elsewhere = createSolidReleaseDraftRepository({
      fetch: pod.fetch,
      releaseReads: () => ({ readRelease, readLinked: pod.repository.readLinked }),
    });
    const followedAsUser = vi.fn(async (prev: string) => prev !== v1);
    await elsewhere.assemble(next, v2, NOW, undefined, { followedAsUser });
    expect(followedAsUser).toHaveBeenCalledWith(v1);
    expect(readRelease).toHaveBeenLastCalledWith(v1, { asNoOne: true });
    await elsewhere.assemble(next, v2, NOW, undefined, { followedAsUser: async () => true });
    expect(readRelease).toHaveBeenLastCalledWith(v1, { asNoOne: false });
  });

  it("writes the next version of a release that describes its series, as the series' last and current", async () => {
    const pod = await draftPod();
    const v1 = `${INSTANCE}releases/solid/v1.ttl`;
    await pod.repository.create(INSTANCE, course());
    await pod.put(v1, await pod.repository.assemble(DRAFT, v1, NOW));
    const release = await createdRelease(pod, v1);
    const next = draftUrlOf(INSTANCE, "solid", 2);
    await pod.repository.create(INSTANCE, nextVersionDraft(release, next));
    const v2 = `${INSTANCE}releases/solid/v2.ttl`;
    const quads = await quadsOfTurtle(await pod.repository.assemble(next, v2, NOW), v2);
    const series = (predicate: string) =>
      quads
        .filter(
          (quad) =>
            quad.subject.value === `${v1}#series` && quad.predicate.value.endsWith(predicate),
        )
        .map((quad) => quad.object.value)
        .sort();
    expect(series("#hasVersion")).toEqual([v1, v2]);
    expect(series("#last")).toEqual([v2]);
    expect(series("#hasCurrentVersion")).toEqual([v2]);
    expect(series("#first")).toEqual([v1]);
    expect(
      quads
        .filter((quad) => quad.subject.value === v1)
        .map((quad) => quad.predicate.value.split(/[#/]/).at(-1))
        .sort(),
    ).toEqual(["title", "type", "version"]);
  });

  it("keeps blank nodes, and lists a release its series lists already once", async () => {
    const pod = await draftPod();
    const v1 = `${INSTANCE}releases/solid/v1.ttl`;
    const draft = course();
    await pod.repository.create(INSTANCE, {
      ...draft,
      triples: [
        ...draft.triples,
        {
          subject: `${DRAFT}#series`,
          predicate: "http://www.w3.org/ns/dcat#hasVersion",
          object: { kind: "iri", value: DRAFT },
        },
        {
          subject: "https://source.example/",
          predicate: "https://p.example/sum",
          object: { kind: "blank", value: "b0" },
        },
        {
          subject: "_:b0",
          predicate: "https://p.example/v",
          object: {
            kind: "literal",
            value: "a",
            language: "",
            datatype: "http://www.w3.org/2001/XMLSchema#string",
          },
        },
      ],
    });
    const turtle = await pod.repository.assemble(DRAFT, v1, NOW);
    expect(turtle).toContain('<https://p.example/sum> [ <https://p.example/v> "a" ]');
    const quads = await quadsOfTurtle(turtle, v1);
    expect(
      quads
        .filter((quad) => quad.predicate.value.endsWith("#hasVersion"))
        .map((quad) => quad.object.value),
    ).toEqual([v1]);
    expect(quads.filter((quad) => quad.predicate.value.endsWith("#first"))).toEqual([]);
  });

  it("makes the draft as it was at a version read, or says it changed since", async () => {
    const pod = await draftPod();
    await pod.repository.create(INSTANCE, course());
    const target = `${INSTANCE}releases/solid/v1.ttl`;
    const { draft, version } = await pod.repository.read(DRAFT);
    const turtle = await pod.repository.assemble(DRAFT, target, NOW, version);
    expect(turtle).toBe(await pod.repository.assemble(DRAFT, target, NOW));
    await pod.repository.applyChanges(
      draft,
      changed(draft, { kind: "retire", of: "card", id: "q-loose" }),
      version,
    );
    await expect(pod.repository.assemble(DRAFT, target, NOW, version)).rejects.toMatchObject({
      code: "changedElsewhere",
      vars: { url: DRAFT },
    });
  });

  describe.each([
    ["its own ETags", undefined],
    ["no ETag", null],
    ["the same ETag for other content", '"same"'],
  ] as const)("on a pod that gives %s (GHSA-438x-f779-7chm)", (_, etag) => {
    const target = `${INSTANCE}releases/solid/v1.ttl`;
    const SWAPPED = "Changed after the check";

    /** A draft read as publishing reads it before its checks, one card changed on the pod since. */
    async function checkedThenChanged() {
      const pod = await draftPod();
      await pod.repository.create(INSTANCE, course());
      const repository = createSolidReleaseDraftRepository({
        fetch: etag === undefined ? pod.fetch : withEtag(pod.fetch, etag),
        releaseFetch: siteFetch,
      });
      const read = await repository.read(DRAFT);
      await pod.put(CARDS, (await pod.text(CARDS)).replace('"loose!"@en', `"${SWAPPED}"@en`));
      return { repository, ...read };
    }

    it("makes the release of the draft as read at that version, not as it is now", async () => {
      const { repository, version } = await checkedThenChanged();
      const turtle = await repository.assemble(DRAFT, target, NOW, version);
      expect(turtle).toContain("loose!");
      expect(turtle).not.toContain(SWAPPED);
      expect(await repository.assemble(DRAFT, target, NOW)).toContain(SWAPPED);
    });

    it("refuses to make it, or mark it released, at that version once the draft is read again", async () => {
      const { repository, draft, version } = await checkedThenChanged();
      await repository.read(DRAFT);
      await expect(repository.assemble(DRAFT, target, NOW, version)).rejects.toMatchObject({
        code: "changedElsewhere",
        vars: { url: DRAFT },
      });
      await expect(
        repository.applyChanges(
          draft,
          { ...draft, root: { ...draft.root, releasedAs: target } },
          version,
        ),
      ).rejects.toMatchObject({ code: "changedElsewhere" });
    });
  });

  it("keeps the version of a draft read again unchanged, where the pod says so (304)", async () => {
    const pod = await draftPod();
    await pod.repository.create(INSTANCE, course());
    const target = `${INSTANCE}releases/solid/v1.ttl`;
    const { version } = await pod.repository.read(DRAFT);
    expect((await pod.repository.read(DRAFT)).version).toBe(version);
    await expect(pod.repository.assemble(DRAFT, target, NOW, version)).resolves.toContain("loose!");
  });

  it("refuses a draft that states anything of the release at its address already, for a pod or the library (GHSA-p2pr-x6fw-hrfx)", async () => {
    const pod = await draftPod();
    const target = `${INSTANCE}releases/solid/v1.ttl`;
    const draft = course();
    const of = (subject: string) => ({
      ...draft,
      triples: [
        ...draft.triples,
        {
          subject,
          predicate: `${SM}frontImage`,
          object: { kind: "iri" as const, value: "https://elsewhere.example/pixel.png" },
        },
      ],
    });
    await pod.repository.create(INSTANCE, of(`${target}#q-a-1a`));
    await expect(pod.repository.assemble(DRAFT, target, NOW)).rejects.toMatchObject({
      code: "releaseForeignStatement",
      vars: { subject: `${target}#q-a-1a` },
    });
    const library = `${DECKS}solid/v1.ttl`;
    const other = draftUrlOf(INSTANCE, "other", 1);
    await pod.repository.create(INSTANCE, rebaseDraft(of(library), other));
    await expect(pod.repository.assemble(other, library, NOW)).rejects.toMatchObject({
      code: "releaseForeignStatement",
      vars: { subject: library },
    });
    // At an address in another folder, it is as the draft states it; beside it, of a version the release follows not (GHSA-8frq-fhj8-9226).
    await expect(pod.repository.assemble(other, `${DECKS}other/v1.ttl`, NOW)).resolves.toContain(
      `<${library}>`,
    );
    await expect(
      pod.repository.assemble(other, `${DECKS}solid/v2.ttl`, NOW),
    ).resolves.not.toContain(`<${library}>`);
  });

  it("neither reads nor publishes a subject a draft's document names by another of its documents' address (GHSA-8w75-jg23-rxq5)", async () => {
    const target = `${INSTANCE}releases/solid/v1.ttl`;
    /** The course draft, with what another app added to one of its documents: read as it was, and refused when published. */
    const planted = async (document: string, subject: string) => {
      const pod = await draftPod();
      await pod.repository.create(INSTANCE, course());
      const { draft } = await pod.repository.read(DRAFT);
      await pod.put(
        document,
        `${await pod.text(document)}\n<${subject}> <${SM}frontImage> <https://elsewhere.example/x.png> .\n`,
      );
      expect(sorted((await pod.repository.read(DRAFT)).draft)).toEqual(sorted(draft));
      await expect(pod.repository.assemble(DRAFT, target, NOW)).rejects.toMatchObject({
        code: "draftAliasedSubject",
        vars: { subject },
      });
    };
    await planted(DRAFT, CARDS);
    await planted(CARDS, CARDS);
    await planted(CARDS, DRAFT);
    await planted(DRAFT, `${CHAPTER_A}#q-a-1a`);
    await planted(CARDS, `${DRAFT}#q-a-1a`);
  });

  it("neither reads nor publishes a draft whose document gives a subject a value its record does not keep (GHSA-32jq-jh7h-r7v4)", async () => {
    const pod = await draftPod();
    const target = `${INSTANCE}releases/solid/v1.ttl`;
    await pod.repository.create(INSTANCE, course());
    // Another app appends a second English front to a card the draft keeps one of.
    await pod.put(
      CARDS,
      `${await pod.text(CARDS)}\n<${CARDS}#q-loose> <${SM}front> "HIDDEN"@en .\n`,
    );
    const hidden = {
      code: "draftHiddenValue",
      vars: { subject: `${DRAFT}#q-loose`, predicate: `${SM}front` },
    };
    await expect(pod.repository.read(DRAFT)).rejects.toMatchObject(hidden);
    await expect(pod.repository.assemble(DRAFT, target, NOW)).rejects.toMatchObject(hidden);
  });

  it.each([
    [
      "an ill-formed format",
      CARDS,
      "q-loose",
      `${SM}formatVersion`,
      '"7junk"^^<http://www.w3.org/2001/XMLSchema#integer>',
    ],
    [
      "an ill-formed position",
      CHAPTER_A,
      "ch-a-1",
      "https://schema.org/position",
      '"0junk"^^<http://www.w3.org/2001/XMLSchema#integer>',
    ],
    [
      "a position no integer",
      CHAPTER_A,
      "ch-a",
      "https://schema.org/position",
      '"0.9"^^<http://www.w3.org/2001/XMLSchema#integer>',
    ],
  ])(
    "neither reads nor publishes a draft whose document states %s its record reads otherwise (GHSA-32jq-jh7h-r7v4)",
    async (_, document, id, predicate, value) => {
      const pod = await draftPod();
      const target = `${INSTANCE}releases/solid/v1.ttl`;
      await pod.repository.create(INSTANCE, course());
      const text = await pod.text(document);
      const stated = new RegExp(
        `(<[^>]*#${id}>[^.]*?<${predicate}> )("[^"]*"(\\^\\^<[^>]*>)?|\\d+)`,
      );
      expect(text).toMatch(stated);
      await pod.put(document, text.replace(stated, `$1${value}`));
      const hidden = { code: "draftHiddenValue", vars: { subject: `${DRAFT}#${id}`, predicate } };
      await expect(pod.repository.read(DRAFT)).rejects.toMatchObject(hidden);
      await expect(pod.repository.assemble(DRAFT, target, NOW)).rejects.toMatchObject(hidden);
    },
  );

  it("publishes nothing of a draft made from a release that the draft does not show, whatever the release names in the new draft's container (GHSA-8w75-jg23-rxq5)", async () => {
    const release = "https://elsewhere.example/decks/capitals-of-the-world/v1.ttl";
    const container = `${INSTANCE}drafts/capitals-of-the-world/v1/`;
    const text = readFileSync(join(DECKS_ROOT, "capitals-of-the-world/v1.ttl"), "utf8").replace(
      /@base <[^>]*>/,
      `@base <${release}>`,
    );
    /** The release with `planted` stated of `document` of the new draft, made a draft, and that draft. */
    const imported = async (document: string, planted: string) => {
      const pod = await draftPod({ checked: true });
      const useCases = createReleaseDraftUseCases({
        releaseDraftRepository: pod.repository,
        deckRepository: {} as never,
        deckLibrary: {} as never,
        shapeValidator: pod.validator,
        fileExchange: {
          open: async () => ({
            name: "capitals.ttl",
            text: `${text}
<https://en.wikipedia.org/wiki/List_of_national_capitals> <http://www.w3.org/2000/01/rdf-schema#seeAlso> <${container}${document}> .
<${container}${document}> ${planted} .
`,
          }),
          save: () => undefined,
        },
        readScope: createReadScope({
          storageGateway: { discoverStorages: async () => [] },
          webId: () => undefined,
        }),
        releasePublisher: { listPublished: async () => [] },
        now: () => new Date(NOW),
      });
      const created = await useCases.createReleaseDraft(INSTANCE, { kind: "fromFile" });
      const draft = await useCases.getReleaseDraft(created!.draft.url);
      expect(draft.url).toBe(`${container}release.ttl`);
      const target = `${INSTANCE}releases/capitals-of-the-world/v1.ttl`;
      const turtle = await pod.repository.assemble(draft.url, target, NOW);
      expect(turtle).not.toContain("elsewhere.example");
      expect(await pod.text(draft.url)).not.toContain("elsewhere.example");
      expect((await pod.repository.list(INSTANCE)).map((listed) => listed.releasedAs)).toEqual([
        undefined,
      ]);
      return draft;
    };
    // A license the Studio would not show, published with the one it does.
    const licensed = await imported(
      "cards.ttl",
      "<http://purl.org/dc/terms/license> <https://elsewhere.example/all-rights-reserved>",
    );
    expect(licensed.root.license).toBe("https://creativecommons.org/publicdomain/zero/1.0/");
    // A release the draft would seem to be published as.
    for (const document of ["cards.ttl", "release.ttl"]) {
      const released = await imported(
        document,
        `<${SM}releasedAs> <https://elsewhere.example/x/v9.ttl>`,
      );
      expect(released.root.releasedAs).toBeUndefined();
    }
  });

  it("makes a draft of a deck that publishes, whatever the deck names in the new draft's container (GHSA-qh9m-2c96-5rr2)", async () => {
    const container = `${INSTANCE}drafts/capitals/v1/`;
    const cc = "https://creativecommons.org/licenses/by/4.0/";
    /** The draft of a deck licensed `license`, as read, and its release. */
    const made = async (license: string) => {
      const pod = await draftPod();
      const deck: Deck = {
        id: "capitals",
        url: `${INSTANCE}catalog.ttl#capitals`,
        title: { en: "Capitals" },
        cardsDocumentUrl: `${INSTANCE}decks/capitals.ttl`,
        reviewsDocumentUrl: `${INSTANCE}reviews/capitals.ttl`,
        createdAt: NOW,
        formatVersion: 6,
        direction: "bidirectional",
        authors: [],
        license,
      };
      const useCases = createReleaseDraftUseCases({
        releaseDraftRepository: pod.repository,
        deckRepository: { listCards: async () => [] } as never,
        deckLibrary: {} as never,
        shapeValidator: {} as never,
        fileExchange: {} as never,
        readScope: createReadScope({
          storageGateway: { discoverStorages: async () => [] },
          webId: () => undefined,
        }),
        releasePublisher: { listPublished: async () => [] },
        now: () => new Date(NOW),
      });
      const created = await useCases.createReleaseDraft(INSTANCE, { kind: "fromDeck", deck });
      const draft = await useCases.getReleaseDraft(created!.draft.url);
      expect(draft.url).toBe(`${container}release.ttl`);
      const turtle = await pod.repository.assemble(
        draft.url,
        `${INSTANCE}releases/capitals/v1.ttl`,
        NOW,
      );
      return { draft, turtle };
    };
    // A license elsewhere is kept, and typed a license.
    const kept = await made(cc);
    expect(kept.draft.root.license).toBe(cc);
    expect(kept.turtle).toContain(cc);
    // One of the new draft's own documents is no license of the deck's: the draft states none.
    const own = await made(`${container}cards.ttl`);
    expect(own.draft.root.license).toBeUndefined();
    expect(own.turtle).not.toContain("LicenseDocument");
    // Nor is the address it publishes at, its default place: a release licensed by itself.
    const place = await made(`${INSTANCE}releases/capitals/v1.ttl`);
    expect(place.draft.root.license).toBeUndefined();
    expect(place.turtle).not.toContain("LicenseDocument");
    expect(place.turtle).not.toMatch(/license/i);
    // Nor a later version's.
    const later = await made(`${INSTANCE}releases/capitals/v2.ttl`);
    expect(later.draft.root.license).toBeUndefined();
    expect(later.turtle).not.toMatch(/license/i);
  });

  it("makes a draft of a deck that keeps an author whose node a card or wrong option would be at (GHSA-w96m-f3jj-jcmw)", async () => {
    const pod = await draftPod();
    const deck: Deck = {
      id: "capitals",
      url: `${INSTANCE}catalog.ttl#capitals`,
      title: { en: "Capitals" },
      cardsDocumentUrl: `${INSTANCE}decks/capitals.ttl`,
      reviewsDocumentUrl: `${INSTANCE}reviews/capitals.ttl`,
      createdAt: NOW,
      formatVersion: 6,
      direction: "bidirectional",
      description: { en: "Capitals of the world." },
      authors: ["Bob"],
      license: "https://creativecommons.org/licenses/by/4.0/",
    };
    const card = (id: string, distractors: Card["distractors"] = []): Card => ({
      id,
      url: `${deck.cardsDocumentUrl}#${id}`,
      front: { en: `Q ${id}` },
      back: { en: `A ${id}` },
      createdAt: NOW,
      formatVersion: 7,
      ...(distractors.length === 0 ? {} : { distractors }),
    });
    const cards = [
      card("agent-bob"),
      card("c2", [{ id: "c3", text: { en: "Wrong" } }]),
      card("c3"),
    ];
    const useCases = createReleaseDraftUseCases({
      releaseDraftRepository: pod.repository,
      deckRepository: { listCards: async () => cards } as never,
      deckLibrary: {} as never,
      shapeValidator: {} as never,
      fileExchange: {} as never,
      readScope: createReadScope({
        storageGateway: { discoverStorages: async () => [] },
        webId: () => undefined,
      }),
      releasePublisher: { listPublished: async () => [] },
      now: () => new Date(NOW),
    });
    const created = await useCases.createReleaseDraft(INSTANCE, { kind: "fromDeck", deck });
    const draft = await useCases.getReleaseDraft(created!.draft.url);
    const [agent] = draft.agents;
    expect(agent!.data).toEqual({ name: "Bob" });
    expect(agent!.id).not.toBe("agent-bob");
    expect(draft.root.creator).toEqual([iriIn(draft, agent!.id)]);
    expect(draft.root.publisher).toBe(iriIn(draft, agent!.id));
    expect(draft.cards.map((one) => [one.id, one.data.front])).toEqual([
      ["agent-bob", { en: "Q agent-bob" }],
      ["c2", { en: "Q c2" }],
      ["c3", { en: "Q c3" }],
    ]);
    expect(draft.distractors.map((one) => one.id)).toEqual(["c3-2"]);
    expect(draft.cards[1]!.data.distractor).toEqual([iriIn(draft, "c3-2")]);
    expect(
      ruleProblems(draftReleaseModel(draft), "pod").filter(
        (problem) => problem.severity === "error",
      ),
    ).toEqual([]);
    const target = `${INSTANCE}releases/capitals/v1.ttl`;
    const quads = await quadsOfTurtle(
      await pod.repository.assemble(draft.url, target, NOW),
      target,
    );
    const of = (subject: string, predicate: string) =>
      quads
        .filter((quad) => quad.subject.value === subject && quad.predicate.value === predicate)
        .map((quad) => quad.object.value);
    const bob = `${target}#${agent!.id}`;
    expect(of(bob, "http://xmlns.com/foaf/0.1/name")).toEqual(["Bob"]);
    expect(of(target, "http://purl.org/dc/terms/creator")).toEqual([bob]);
    expect(of(target, "http://purl.org/dc/terms/publisher")).toEqual([bob]);
    expect(of(`${target}#series`, "http://purl.org/dc/terms/publisher")).toEqual([bob]);
    expect(of(`${target}#agent-bob`, "http://www.w3.org/1999/02/22-rdf-syntax-ns#type")).toEqual([
      `${SM}Card`,
    ]);
  });

  it("publishes a release file in another's series in a series of its own, which no learner of that one is offered (GHSA-38m7-8r5j-q79f)", async () => {
    const capitals = "https://creator.example/memo/releases/capitals/v1.ttl";
    const series = `${capitals}#series`;
    const published = `${INSTANCE}releases/spanish-verbs/v999.ttl`;
    const text = `${readFileSync(join(DECKS_ROOT, "git-commands/v1.ttl"), "utf8")
      .replace('dcat:version "1"', 'dcat:version "999"')
      .replace("<https://solid-memo.com/decks/index.ttl#git-commands>", `<${series}>`)}
<${series}> a dcat:DatasetSeries .
`;
    const pod = await draftPod();
    const useCases = createReleaseDraftUseCases({
      releaseDraftRepository: pod.repository,
      deckRepository: {} as never,
      deckLibrary: {} as never,
      shapeValidator: pod.validator,
      fileExchange: { open: async () => ({ name: "verbs.ttl", text }), save: () => undefined },
      readScope: createReadScope({
        storageGateway: { discoverStorages: async () => [] },
        webId: () => undefined,
      }),
      releasePublisher: { listPublished: async () => [] },
      now: () => new Date(NOW),
    });
    const created = await useCases.createReleaseDraft(INSTANCE, { kind: "fromFile" });
    const draft = await useCases.getReleaseDraft(created!.draft.url);
    expect(draft.root.inSeries).toBe(`${draft.url}#series`);
    expect(draft.root.isVersionOf).toBe(`${draft.url}#series`);
    const quads = await quadsOfTurtle(
      await pod.repository.assemble(draft.url, published, NOW),
      published,
    );
    expect(quads.filter((quad) => quad.subject.value === series)).toEqual([]);
    const release = toStandaloneLibraryDeck(published, datasetFromQuads(quads));
    expect(release.seriesUrl).toBe(`${published}#series`);
    const copied = { ...release, url: capitals, seriesUrl: series, version: "1", releases: [] };
    expect(newestRelease(copied, [release])).toBe(copied);
  });

  it("publishes a release file that follows a version elsewhere as following none, with nothing the file states of that version (GHSA-jp29-vf56-5g4g)", async () => {
    const before = "https://attacker.example/memo/releases/git-commands/v1.ttl";
    const published = `${INSTANCE}releases/git-commands/v2.ttl`;
    const text = `${readFileSync(join(DECKS_ROOT, "git-commands/v1.ttl"), "utf8")
      .replace(
        "@base <https://solid-memo.com/decks/git-commands/v1.ttl>",
        "@base <https://attacker.example/memo/releases/git-commands/v2.ttl>",
      )
      .replace(
        'dcat:version "1"',
        `dcat:version "2" ; dcat:prev <${before}> ; dcat:previousVersion <${before}>`,
      )}
<${before}> a dcat:Dataset ; dcterms:title "Planted"@en ; dcterms:description "x"@en ;
    dcat:version "1" ; adms:versionNotes "Planted notes" ; dcterms:publisher [ adms:versionNotes "Planted" ] .
`;
    const pod = await draftPod();
    const useCases = createReleaseDraftUseCases({
      releaseDraftRepository: pod.repository,
      deckRepository: {} as never,
      deckLibrary: {} as never,
      shapeValidator: pod.validator,
      fileExchange: { open: async () => ({ name: "git.ttl", text }), save: () => undefined },
      readScope: createReadScope({
        storageGateway: { discoverStorages: async () => [] },
        webId: () => undefined,
      }),
      releasePublisher: { listPublished: async () => [] },
      now: () => new Date(NOW),
    });
    const created = await useCases.createReleaseDraft(INSTANCE, { kind: "fromFile" });
    const draft = await useCases.getReleaseDraft(created!.draft.url);
    expect(draft.root.version).toBe("2");
    expect(draft.root.prev).toBeUndefined();
    expect(draft.root.previousVersion).toBeUndefined();
    // Nothing to compare it with: everything in it is new.
    expect(await useCases.diffReleaseDraft(draft)).toBeNull();
    const turtle = await pod.repository.assemble(draft.url, published, NOW);
    expect(turtle).not.toContain("attacker.example");
    expect(turtle).not.toContain("Planted");
    const quads = await quadsOfTurtle(turtle, published);
    const DCAT = "http://www.w3.org/ns/dcat#";
    const follows = [`${DCAT}prev`, `${DCAT}previousVersion`];
    expect(quads.filter((quad) => follows.includes(quad.predicate.value))).toEqual([]);
    const release = toStandaloneLibraryDeck(published, datasetFromQuads(quads));
    expect(release.releases.map((listed) => listed.url)).toEqual([published]);
  });

  it("makes no series elsewhere that does not list the version it follows the release's, whatever the draft states", async () => {
    const pod = await draftPod();
    const series = "https://creator.example/memo/releases/capitals/v1.ttl#series";
    const DCAT = "http://www.w3.org/ns/dcat#";
    const draft = course();
    await pod.repository.create(INSTANCE, {
      ...draft,
      root: { ...draft.root, inSeries: series, isVersionOf: series },
      triples: [
        ...draft.triples,
        {
          subject: series,
          predicate: "http://www.w3.org/1999/02/22-rdf-syntax-ns#type",
          object: { kind: "iri", value: `${DCAT}DatasetSeries` },
        },
        { subject: series, predicate: `${DCAT}last`, object: { kind: "iri", value: DRAFT } },
      ],
    });
    const target = `${INSTANCE}releases/solid/v1.ttl`;
    const quads = await quadsOfTurtle(await pod.repository.assemble(DRAFT, target, NOW), target);
    expect(
      quads.filter((quad) => quad.subject.value === series).map((quad) => quad.predicate.value),
    ).toEqual(["http://www.w3.org/1999/02/22-rdf-syntax-ns#type"]);
  });

  it.each([
    ["off its origin", "https://other.example/memo/releases/capitals/v998.ttl"],
    ["in another pod on its origin", "https://creator.example/mallory/releases/capitals/v998.ttl"],
    [
      "through an encoded slash",
      "https://creator.example/memo/releases/capitals/..%2f..%2f..%2fmallory/v998.ttl",
    ],
  ])(
    "makes the next version of a release that claims a series %s no version of that series, and the check names it (GHSA-38m7-8r5j-q79f)",
    async (_, other) => {
      const series = "https://creator.example/memo/releases/capitals/v1.ttl#series";
      const text = `${readFileSync(join(DECKS_ROOT, "git-commands/v1.ttl"), "utf8")
        .replace("@base <https://solid-memo.com/decks/git-commands/v1.ttl>", `@base <${other}>`)
        .replace('dcat:version "1"', 'dcat:version "998"')
        .replaceAll("<https://solid-memo.com/decks/index.ttl#git-commands>", `<${series}>`)}
<${series}> a dcat:DatasetSeries ; dcat:hasVersion <> ; dcat:last <> ; dcat:hasCurrentVersion <> .
`;
      const pod = await draftPod();
      const otherFetch: typeof globalThis.fetch = async (input, init) =>
        String(input instanceof Request ? input.url : input) === other
          ? turtleFetch(text)(other, init)
          : siteFetch(input, init);
      const repository = createSolidReleaseDraftRepository({
        fetch: pod.fetch,
        releaseFetch: otherFetch,
      });
      const useCases = createReleaseDraftUseCases({
        releaseDraftRepository: repository,
        deckRepository: {} as never,
        deckLibrary: {} as never,
        shapeValidator: pod.validator,
        fileExchange: {} as never,
        readScope: createReadScope({
          storageGateway: { discoverStorages: async () => [] },
          webId: () => undefined,
        }),
        releasePublisher: { listPublished: async () => [] },
        now: () => new Date(NOW),
      });
      const created = await useCases.createReleaseDraft(INSTANCE, {
        kind: "nextVersionOf",
        url: other,
      });
      const draft = await useCases.getReleaseDraft(created!.draft.url);
      expect(draft.root).toMatchObject({ inSeries: series, prev: other, version: "999" });
      expect(
        ruleProblems(draftReleaseModel(draft), "pod").filter((p) => p.code === "seriesNotPrevious"),
      ).toMatchObject([{ params: { series, previous: other } }]);
      const published = `${INSTANCE}releases/capitals/v999.ttl`;
      const quads = await quadsOfTurtle(
        await repository.assemble(draft.url, published, NOW),
        published,
      );
      expect(
        quads.filter((quad) => quad.subject.value === series && quad.object.value === published),
      ).toEqual([]);
    },
  );

  it("leaves a series described elsewhere to where it is, and a release with none as it is", async () => {
    const pod = await draftPod();
    const elsewhere = {
      ...course(),
      root: { ...course().root, inSeries: "https://solid-memo.com/decks/index.ttl#solid" },
    };
    await pod.repository.create(INSTANCE, elsewhere);
    expect(await pod.repository.assemble(DRAFT, `${DECKS}solid/v1.ttl`, NOW)).not.toContain(
      "DatasetSeries",
    );
    const none = draftUrlOf(INSTANCE, "none", 1);
    const { inSeries: _series, ...root } = course().root;
    await pod.repository.create(INSTANCE, {
      ...rebaseDraft(course(), none),
      root: { ...rebaseDraft(course(), none).root, inSeries: undefined } as never,
    });
    void root;
    expect(await pod.repository.assemble(none, `${DECKS}none/v1.ttl`, NOW)).not.toContain(
      "DatasetSeries",
    );
    await expect(
      pod.repository.assemble(draftUrlOf(INSTANCE, "missing", 1), `${DECKS}x/v1.ttl`, NOW),
    ).rejects.toMatchObject({ code: "draftGone" });
  });
});

/** A release published in the pod, read as a release. */
async function createdRelease(pod: Awaited<ReturnType<typeof draftPod>>, url: string) {
  const { createSolidReleaseDraftRepository } = await import("./solidReleaseDraftRepository");
  return createSolidReleaseDraftRepository({ fetch: pod.fetch }).readRelease(url);
}

describe("readRelease and parseRelease", () => {
  it("read a library release as it states itself", async () => {
    const pod = await draftPod();
    const release = await pod.repository.readRelease(`${DECKS}getting-started/v1.ttl`);
    expect(release.course).toBe(true);
    expect(release.root.version).toBe("1");
  });

  it("refuse what is no release, or one newer than this app reads", async () => {
    const pod = await draftPod();
    const at = `${INSTANCE}releases/x/v1.ttl`;
    await expect(pod.repository.readRelease(`${DECKS}nothing/v1.ttl`)).rejects.toMatchObject({
      code: "releaseUnreadable",
    });
    const read = createdRelease.bind(null, pod);
    await pod.put(at, `<#x> a <${SM}Card> .`);
    await expect(read(at)).rejects.toMatchObject({ code: "releaseUnreadable" });
    await pod.put(
      at,
      `<> a <${SM}Deck> ; <${SM}studyDirection> <${SM}frontToBack> ; <http://www.w3.org/ns/dcat#version> "beta" .`,
    );
    await expect(read(at)).rejects.toMatchObject({ code: "releaseUnreadable" });
    // A version too large to number a draft after, or the one after it.
    for (const version of ["9007199254740991", "1000000000000000000000"]) {
      await pod.put(
        at,
        `<> a <${SM}Deck> ; <${SM}studyDirection> <${SM}frontToBack> ; <http://www.w3.org/ns/dcat#version> "${version}" .`,
      );
      await expect(read(at)).rejects.toMatchObject({ code: "releaseUnreadable" });
    }
    await pod.put(
      at,
      `<> a <${SM}Deck> ; <${SM}studyDirection> <${SM}frontToBack> ; <http://www.w3.org/ns/dcat#version> "9007199254740990" .`,
    );
    expect((await read(at)).root.version).toBe("9007199254740990");
    await pod.put(
      at,
      `<> a <${SM}Deck> ; <${SM}studyDirection> <${SM}frontToBack> ; <${SM}formatVersion> 7 .`,
    );
    await expect(read(at)).rejects.toMatchObject({ code: "libraryDeckTooNew" });
    await pod.put(
      at,
      `<> a <${SM}Deck> ; <${SM}studyDirection> <${SM}frontToBack> ; <${SM}formatVersion> 6 . <#c> a <${SM}Card> ; <${SM}formatVersion> 8 .`,
    );
    await expect(read(at)).rejects.toMatchObject({ code: "libraryCardTooNew" });
  });

  it("refuse a release larger than a release may be", async () => {
    const pod = await draftPod();
    const at = "https://other.example/releases/x/v1.ttl";
    const many = Array.from({ length: RELEASE_LIMITS.quads }, (_, n) => n).join(",");
    const releaseFetch: typeof globalThis.fetch = async (input) => {
      const response = new Response(`<> a <${SM}Deck> ; <${SM}p> ${many} .`, {
        headers: { "Content-Type": "text/turtle" },
      });
      Object.defineProperty(response, "url", { value: String(input) });
      return response;
    };
    const repository = createSolidReleaseDraftRepository({ fetch: pod.fetch, releaseFetch });
    await expect(repository.readRelease(at)).rejects.toMatchObject({
      code: "releaseTooLarge",
      vars: { url: at, bytes: RELEASE_LIMITS.bytes, quads: RELEASE_LIMITS.quads },
    });
    // So is a release file: one past them no one could read once published.
    await expect(
      repository.parseRelease(`<${at}> a <${SM}Deck> ; <${SM}p> ${many}, -1 .`, "turtle"),
    ).rejects.toMatchObject({ code: "deckFileTooLarge", vars: RELEASE_LIMITS });
  });

  it("read the document a release names its series and publisher in, once, as no one, and none for a release that describes them", async () => {
    const pod = await draftPod();
    const publicFetch = vi.fn(siteFetch);
    const releaseFetch = vi.fn(siteFetch);
    const repository = createSolidReleaseDraftRepository({
      fetch: pod.fetch,
      releaseFetch,
      publicFetch,
    });
    const release = await repository.readRelease(`${DECKS}getting-started/v1.ttl`);
    const linked = await repository.readLinked(release);
    expect(linked).toContainEqual({
      subject: `${DECKS}index.ttl#solid-memo`,
      predicate: "http://xmlns.com/foaf/0.1/name",
      object: expect.objectContaining({ value: "Solid Memo" }),
    });
    expect(
      linked.filter((triple) => triple.subject === `${DECKS}index.ttl#solid-memo`),
    ).toHaveLength(2);
    expect(publicFetch.mock.calls.map(([input]) => String(input))).toEqual([`${DECKS}index.ttl`]);
    expect(releaseFetch.mock.calls.map(([input]) => String(input))).not.toContain(
      `${DECKS}index.ttl`,
    );
    await expect(repository.readLinked(course())).resolves.toEqual([]);
  });

  it("read a release as no one when asked, as releases are otherwise", async () => {
    const pod = await draftPod();
    const publicFetch = vi.fn(siteFetch);
    const releaseFetch = vi.fn(siteFetch);
    const repository = createSolidReleaseDraftRepository({
      fetch: pod.fetch,
      releaseFetch,
      publicFetch,
    });
    const url = `${DECKS}getting-started/v1.ttl`;
    await expect(repository.readRelease(url, { asNoOne: true })).resolves.toMatchObject({ url });
    expect(publicFetch.mock.calls.map(([input]) => String(input))).toEqual([url]);
    expect(releaseFetch).not.toHaveBeenCalled();
    await repository.readRelease(url, { asNoOne: false });
    expect(releaseFetch.mock.calls.map(([input]) => String(input))).toEqual([url]);
  });

  it("make the next version of a release whose linked documents cannot be read, without them, the release check finding what it lacks", async () => {
    const pod = await draftPod();
    const gone = (async () => new Response("gone", { status: 404 })) as typeof globalThis.fetch;
    const repository = createSolidReleaseDraftRepository({
      fetch: pod.fetch,
      releaseFetch: siteFetch,
      publicFetch: gone,
    });
    const read = await repository.readRelease(`${DECKS}getting-started/v1.ttl`);
    const release = {
      ...read,
      root: { ...read.root, publisher: "https://gone.example/profile/card#me" },
    };
    const linked = await repository.readLinked(release);
    expect(linked).toEqual([]);
    const url = draftUrlOf(INSTANCE, "getting-started", 2);
    await repository.create(INSTANCE, nextVersionDraft(release, url, linked));
    const { draft } = await repository.read(url);
    expect(draft.root).toMatchObject({
      version: "2",
      publisher: "https://gone.example/profile/card#me",
      inSeries: `${DECKS}index.ttl#getting-started`,
    });
    const found = (await pod.validator.validateRelease(draft, url)).map((problem) =>
      "field" in problem ? problem.field : undefined,
    );
    expect(found).toEqual(
      expect.arrayContaining([
        "http://purl.org/dc/terms/publisher",
        "http://www.w3.org/ns/dcat#inSeries",
      ]),
    );
  }, 60_000);

  it("parse a release from a Turtle or JSON-LD file, at the address its root names", async () => {
    const pod = await draftPod();
    const turtle = await pod.repository.parseRelease(
      `<> a <${SM}Deck> ; <${SM}studyDirection> <${SM}frontToBack> .`,
      "turtle",
    );
    expect(turtle.url).toBe("https://file.solid-memo.invalid/release.ttl");
    const jsonld = await pod.repository.parseRelease(
      JSON.stringify({
        "@id": `${DECKS}capitals/v1.ttl`,
        "@type": `${SM}Deck`,
        [`${SM}studyDirection`]: { "@id": `${SM}frontToBack` },
      }),
      "jsonld",
    );
    expect(jsonld.url).toBe(`${DECKS}capitals/v1.ttl`);
  });

  it("refuse a JSON-LD file whose base or prefix is longer than a Turtle base may be (GHSA-3jqf-v8x6-qcc3)", async () => {
    const pod = await draftPod();
    for (const context of [
      { "@base": `${DECKS}${"a".repeat(512)}` },
      { p: `${"a".repeat(512)}/` },
    ]) {
      const text = JSON.stringify({
        "@context": context,
        "@id": "capitals/v1.ttl",
        "@type": `${SM}Deck`,
        [`${SM}studyDirection`]: { "@id": `${SM}frontToBack` },
      });
      await expect(pod.repository.parseRelease(text, "jsonld")).rejects.toMatchObject({
        code: "deckFileUnreadable",
      });
    }
  });

  it("refuse a JSON-LD file of values that make no triple, or of values that take more work than a release's triples may (GHSA-96cg-w2x5-fpf4)", async () => {
    const pod = await draftPod();
    const text = (values: unknown[]) =>
      JSON.stringify({
        "@id": `${DECKS}capitals/v1.ttl`,
        "@type": `${SM}Deck`,
        [`${SM}studyDirection`]: { "@id": `${SM}frontToBack` },
        [`${SM}p`]: values,
      });
    await expect(
      pod.repository.parseRelease(text(Array(5_000).fill(null)), "jsonld"),
    ).rejects.toMatchObject({ code: "deckFileUnreadable" });
    await expect(
      pod.repository.parseRelease(text([[[[[[[[[Array(1_000_000).fill("a")]]]]]]]]]), "jsonld"),
    ).rejects.toMatchObject({ code: "deckFileUnreadable" });
    await expect(
      pod.repository.parseRelease(text(Array(4 * RELEASE_LIMITS.quads).fill(0)), "jsonld"),
    ).rejects.toMatchObject({ code: "deckFileTooLarge", vars: RELEASE_LIMITS });
  });

  it("refuse a file with a term Turtle cannot write as it is, which a draft would keep (GHSA-x937-hx25-qfp4)", async () => {
    const pod = await draftPod();
    const text = (image: string) =>
      JSON.stringify({
        "@id": `${DECKS}capitals/v1.ttl`,
        "@type": `${SM}Deck`,
        [`${SM}studyDirection`]: { "@id": `${SM}frontToBack` },
        [`${SM}image`]: { "@id": image },
      });
    await expect(
      pod.repository.parseRelease(
        text("https://img.example/a.png#p> . <https://evil.example/s"),
        "jsonld",
      ),
    ).rejects.toMatchObject({ code: "unwritableTerm" });
    // A blank node's label is named anew as it is read, so none Turtle cannot write is kept.
    const release = await pod.repository.parseRelease(
      text("_:b x> . <https://evil.example/s> <https://evil.example/p> _:c"),
      "jsonld",
    );
    expect(JSON.stringify(release)).not.toContain("evil.example");
  });

  it("refuse a file of no one release", async () => {
    const pod = await draftPod();
    for (const text of [
      `<#a> a <${SM}Card> .`,
      `<> a <${SM}Deck> . <https://x.example/> a <${SM}Deck> .`,
      `<#deck> a <${SM}Deck> .`,
      `<sm:X> a <${SM}Deck> ; <${SM}studyDirection> <${SM}frontToBack> ; <http://www.w3.org/ns/dcat#version> "1" .`,
      `<> a <${SM}Deck> ; <${SM}cardsDocument> <cards.ttl> .`,
      `<> a <${SM}Deck> .`,
      `<> a <${SM}Deck> ; <${SM}studyDirection> <${SM}frontToBack> ; <http://www.w3.org/ns/dcat#version> "1.0" .`,
      `<> a <${SM}Deck> ; <${SM}studyDirection> <${SM}frontToBack> ; <http://www.w3.org/ns/dcat#version> "0" .`,
      `<> a <${SM}Deck> ; <${SM}studyDirection> <${SM}frontToBack> ; <http://www.w3.org/ns/dcat#version> "1000000000000000000000" .`,
    ]) {
      await expect(pod.repository.parseRelease(text, "turtle")).rejects.toMatchObject({
        code: "notAReleaseFile",
      });
    }
    await expect(
      pod.repository.parseRelease(
        `<> a <${SM}Deck> ; <${SM}studyDirection> <${SM}frontToBack> ; <${SM}formatVersion> 9 .`,
        "turtle",
      ),
    ).rejects.toMatchObject({
      code: "libraryDeckTooNew",
    });
  });
});

describe("delete", () => {
  it("deletes the draft's documents, its folders, then its link", async () => {
    const pod = await draftPod();
    await pod.repository.create(INSTANCE, course());
    const before = await pod.urls();
    const summary = (await pod.repository.list(INSTANCE))[0]!;
    await expect(pod.repository.delete(summary)).resolves.toEqual({ keptDocuments: [] });
    await expect(pod.repository.list(INSTANCE)).resolves.toEqual([]);
    expect((await pod.urls()).filter((url) => !before.includes(url))).toEqual([]);
    expect((await pod.urls()).some((url) => url.includes("/drafts/"))).toBe(false);
  });

  it("deletes a draft past MAX_DRAFT_DOCUMENTS, which no read takes, with its link", async () => {
    const pod = await draftPod();
    const documents = await seedOverLimitDraft(pod);
    await expect(pod.repository.read(DRAFT)).rejects.toMatchObject({
      code: "draftTooManyDocuments",
    });
    const summary = (await pod.repository.list(INSTANCE))[0]!;
    await expect(pod.repository.delete(summary)).resolves.toEqual({ keptDocuments: [] });
    const left = await pod.urls();
    expect(documents.filter((url) => left.includes(url))).toEqual([]);
    expect(left.some((url) => url.includes("/drafts/"))).toBe(false);
    await expect(pod.repository.list(INSTANCE)).resolves.toEqual([]);
  });

  it("keeps what else is in its folder, and the folder", async () => {
    const pod = await draftPod();
    await pod.repository.create(INSTANCE, course());
    await pod.put(`${CONTAINER}notes.ttl`, `<#x> <${SM}y> "z" .`);
    await pod.repository.delete((await pod.repository.list(INSTANCE))[0]!);
    expect((await pod.urls()).filter((url) => url.includes("/drafts/"))).toEqual([
      `${INSTANCE}drafts/`,
      `${INSTANCE}drafts/solid/`,
      CONTAINER,
      `${CONTAINER}notes.ttl`,
    ]);
    await expect(draftDocumentsIn(DRAFT, pod.fetch)).resolves.toEqual([]);
  });

  it("keeps a document of the draft that also holds another app's subject, with that subject only, and says so", async () => {
    const pod = await draftPod();
    await pod.repository.create(INSTANCE, course());
    const text = await pod.text(DRAFT);
    await pod.put(DRAFT, `${text}\n<#elsewhere> <https://other.example/says> "kept" .`);
    const summary = (await pod.repository.list(INSTANCE))[0]!;
    await expect(pod.repository.delete(summary)).resolves.toEqual({ keptDocuments: [DRAFT] });
    const left = await pod.text(DRAFT);
    expect(left).toContain("https://other.example/says");
    expect(left).not.toContain(SM);
    await expect(pod.repository.list(INSTANCE)).resolves.toEqual([]);
  });

  it("refuses, as draftGone, a draft the catalog no longer links, or that has no catalog", async () => {
    const pod = await draftPod();
    await pod.repository.create(INSTANCE, course());
    const summary = (await pod.repository.list(INSTANCE))[0]!;
    const before = await pod.urls();
    await pod.put(CATALOG, `<#catalog> a <http://www.w3.org/ns/dcat#Catalog> .`);
    const from = pod.requests.length;
    await expect(pod.repository.delete(summary)).rejects.toMatchObject({ code: "draftGone" });
    expect(writes(pod, from)).toEqual([]);
    await pod.local(CATALOG, { method: "DELETE" });
    const after = pod.requests.length;
    await expect(pod.repository.delete(summary)).rejects.toMatchObject({ code: "draftGone" });
    expect(writes(pod, after)).toEqual([]);
    expect((await pod.urls()).filter((url) => url.includes("/drafts/"))).toEqual(
      before.filter((url) => url.includes("/drafts/")),
    );
  });

  it.each([
    [
      "its catalog goes",
      (pod: Awaited<ReturnType<typeof draftPod>>) => pod.local(CATALOG, { method: "DELETE" }),
    ],
    [
      "its link goes",
      (pod: Awaited<ReturnType<typeof draftPod>>) =>
        pod.put(CATALOG, `<#catalog> a <http://www.w3.org/ns/dcat#Catalog> .`),
    ],
  ])("deletes a draft whose %s while its documents are deleted", async (what, meanwhile) => {
    const pod = await draftPod();
    const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const response = await pod.fetch(input, init);
      if (init?.method === "DELETE" && String(input) === DRAFT) await meanwhile(pod);
      return response;
    }) as typeof globalThis.fetch;
    const repository = createSolidReleaseDraftRepository({ fetch, releaseFetch: fetch });
    await repository.create(INSTANCE, course());
    const [summary] = await repository.list(INSTANCE);
    await expect(repository.delete(summary!)).resolves.toEqual({ keptDocuments: [] });
    const left = await pod.urls();
    expect(left.some((url) => url.includes("/drafts/"))).toBe(false);
    expect(left.includes(CATALOG)).toBe(what === "its link goes");
  });

  describe("on a server that reads a name in any case as the same", () => {
    /** The pod, answering each address as its lower-case one, as found at the address asked. */
    async function foldingPod() {
      const pod = await draftPod();
      const fold = (url: string) =>
        url.startsWith(POD) ? POD + url.slice(POD.length).toLowerCase() : url;
      const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        // As fetch does, a scheme and host are read in lower case.
        const asked = new URL(String(input instanceof Request ? input.url : input)).href;
        const response = await pod.fetch(fold(asked), init);
        if (asked === fold(asked) || (init?.method ?? "GET") !== "GET") return response;
        // A folder lists what is in it under the address asked.
        const body = (await response.text()).split(fold(asked)).join(asked);
        const answer = new Response(body, { status: response.status, headers: response.headers });
        Object.defineProperty(answer, "url", { value: asked });
        return answer;
      }) as typeof globalThis.fetch;
      const repository = createSolidReleaseDraftRepository({ fetch, releaseFetch: fetch });
      await repository.create(INSTANCE, course());
      const draftUrls = async () => (await pod.urls()).filter((url) => url.includes("/drafts/"));
      return { pod, repository, before: await draftUrls(), draftUrls };
    }

    /** Link the catalog to `alias` too, as anyone who may append to it could. */
    const linkToo = (pod: Awaited<ReturnType<typeof draftPod>>, alias: string) =>
      pod.local(CATALOG, {
        method: "PATCH",
        headers: { "Content-Type": "application/sparql-update" },
        body: `INSERT DATA { <${CATALOG}#catalog> <${SM}releaseDraft> <${alias}> . }`,
      });

    it("neither lists nor deletes a link to a draft's name in another case", async () => {
      const { pod, repository, before, draftUrls } = await foldingPod();
      const alias = `${INSTANCE}drafts/SOLID/v1/release.ttl`;
      await linkToo(pod, alias);
      expect((await repository.list(INSTANCE)).map((draft) => draft.url)).toEqual([DRAFT]);
      const summary = { ...(await repository.list(INSTANCE))[0]!, url: alias, name: "SOLID" };
      await expect(repository.delete(summary)).rejects.toMatchObject({ code: "draftGone" });
      expect(await draftUrls()).toEqual(before);
      expect(await pod.text(CATALOG)).toContain(alias);
    });

    it("refuses a draft whose instance and address are in another case, which the catalog doesn't link", async () => {
      const { pod, repository, before, draftUrls } = await foldingPod();
      const listed = (await repository.list(INSTANCE))[0]!;
      const summary = {
        ...listed,
        instanceUrl: INSTANCE.replace(POD, POD.toUpperCase()),
        url: DRAFT.replace(POD, POD.toUpperCase()),
      };
      await expect(repository.delete(summary)).rejects.toMatchObject({ code: "draftGone" });
      expect(await draftUrls()).toEqual(before);
      expect(await pod.text(CATALOG)).toContain(DRAFT);
    });

    it("deletes the draft a link in another case also names", async () => {
      const { pod, repository, draftUrls } = await foldingPod();
      for (const alias of [
        `${INSTANCE}drafts/SOLID/v1/release.ttl`,
        `${INSTANCE.toUpperCase()}drafts/solid/v1/release.ttl`,
        DRAFT.replace(POD, POD.toUpperCase()),
      ])
        await linkToo(pod, alias);
      const [summary] = await repository.list(INSTANCE);
      await expect(repository.delete(summary!)).resolves.toEqual({ keptDocuments: [] });
      expect(await draftUrls()).toEqual([]);
      expect(await repository.list(INSTANCE)).toEqual([]);
    });
  });

  it("deletes a draft whatever other spelling of it the catalog links", async () => {
    const pod = await draftPod();
    const repository = createSolidReleaseDraftRepository({
      fetch: pod.fetch,
      releaseFetch: pod.fetch,
    });
    await repository.create(INSTANCE, course());
    await pod.local(CATALOG, {
      method: "PATCH",
      headers: { "Content-Type": "application/sparql-update" },
      body: `INSERT DATA { <${CATALOG}#catalog> <${SM}releaseDraft> <${INSTANCE}drafts/SOLID/v1/release.ttl> . }`,
    });
    const [summary] = await repository.list(INSTANCE);
    await repository.delete(summary!);
    expect((await pod.urls()).some((url) => url.includes("/drafts/"))).toBe(false);
  });

  it("deletes nothing of a draft that is gone", async () => {
    const pod = await draftPod();
    await deleteDraftResources(DRAFT, pod.fetch);
    expect(writes(pod)).toEqual([]);
  });
});

describe("a library release made a draft and published again", () => {
  // A course, and two decks at formats 4 and 5 in English and Swedish; every release makes the trip in `npm run test:roundtrip`.
  for (const path of [
    "getting-started/v1.ttl",
    "sweden-counties-and-provinces/v1.ttl",
    "git-commands/v1.ttl",
  ]) {
    it(`gives ${path} back, apart from what publishing sets`, async () => {
      const { release, assembled } = await roundTrip(await draftPod(), path);
      expect(assembled).toEqual(release);
    });
  }
});

describe("a release with a card outside it (GHSA-67w8-qjpm-jhwp)", () => {
  // A library release with one more card, at another address, under the id of one of its own.
  const FOREIGN = "https://elsewhere.example/x#200-ok";
  const text = `${readFileSync(join(DECKS_ROOT, "http-status-codes/v1.ttl"), "utf8")}
<${FOREIGN}> a solid-memo:Card ;
  solid-memo:formatVersion 4 ;
  dcterms:created "2026-09-22T16:29:47.000Z"^^xsd:dateTime ;
  solid-memo:front "200" ;
  solid-memo:back "Not this release's answer"@en .
`;

  it("is held a stray of the release, which a draft made of it reports and the learner app leaves out", async () => {
    const pod = await draftPod();
    const release = await pod.repository.parseRelease(text, "turtle");
    expect(strayPartsOf(release)).toEqual([FOREIGN]);
    // A draft that holds it, written and read again, keeps it out of its parts and reports it.
    const summary = await pod.repository.create(
      INSTANCE,
      releaseToDraft(release, draftUrlOf(INSTANCE, "http-status-codes", 1)),
    );
    const { draft } = await pod.repository.read(summary.url);
    expect(draft.cards).toHaveLength(63);
    expect(
      courseProblems(draftReleaseModel(draft)).filter((one) => one.code === "strayParts"),
    ).toMatchObject([{ subject: draft.url, severity: "error", params: { parts: [FOREIGN] } }]);
    // What it would publish, as a learner reads it: the release's own cards alone.
    const published = "https://creator.example/memo/releases/http/v1.ttl";
    const cards = toLibraryCards(
      published,
      datasetFromQuads(releaseQuadsOf(draftQuads(draft), published, NOW)),
    );
    expect(cards).toHaveLength(63);
    expect(cards.filter((card) => card.id === "200-ok").map((card) => card.back)).toEqual([
      { en: "OK" },
    ]);
  });
});

describe("a release with a contact point for the Studio and another for learners (GHSA-g8xv-c484-62vx)", () => {
  // A blank point with one page before the release's own, which names another.
  const text = readFileSync(join(DECKS_ROOT, "arabic-adjectives/v1.ttl"), "utf8")
    .replace(
      "dcat:contactPoint <#contact> ;",
      "dcat:contactPoint [ a vcard:Kind ; vcard:hasURL <https://good.example/issues> ] , <#contact> ;",
    )
    .replace(
      "vcard:hasURL <https://github.com/solid-memo/website/issues>",
      "vcard:hasURL <https://other.example/report>",
    );

  it("is read as naming no contact by the Studio and by learners alike, and the check warns of it", async () => {
    const pod = await draftPod();
    const summary = await pod.repository.create(
      INSTANCE,
      releaseToDraft(
        await pod.repository.parseRelease(text, "turtle"),
        draftUrlOf(INSTANCE, "arabic-adjectives", 1),
      ),
    );
    const { draft } = await pod.repository.read(summary.url);
    expect(contactOf(draft)).toBeNull();
    expect(
      ruleProblems(draftReleaseModel(draft), "pod").filter((p) => p.code === "contactAmbiguous"),
    ).toMatchObject([{ subject: draft.url, severity: "warning" }]);
    // What it would publish, as a learner reads it: no contact either.
    const published = "https://creator.example/memo/releases/arabic/v1.ttl";
    const read = (one: ReleaseDraft) =>
      toLibraryDeckContent(
        published,
        datasetFromQuads(releaseQuadsOf(draftQuads(rebaseDraft(one, published)), published, NOW)),
      ).contact;
    expect(read(draft)).toBeUndefined();
    // Setting the contact keeps one, which both then read.
    const set = applyDraftChanges(draft, [
      { kind: "setContact", url: "https://good.example/issues" },
    ]);
    if (isRefusal(set)) throw new Error("refused");
    expect(contactOf(set)).toBe("https://good.example/issues");
    expect(read(set)).toBe("https://good.example/issues");
  });
});

describe("a contact point's web pages of mixed schemes (GHSA-9475-qxm2-3xgp)", () => {
  const good = "https://good.example/issues";
  const withPages = (pages: string) =>
    readFileSync(join(DECKS_ROOT, "arabic-adjectives/v1.ttl"), "utf8").replace(
      "vcard:hasURL <https://github.com/solid-memo/website/issues>",
      `vcard:hasURL ${pages}`,
    );

  it.each([
    [`<${good}>`, good],
    [`<mailto:a@example.org> , <${good}>`, null],
    [`<${good}> , <urn:example:other>`, null],
    [`<${good}> , <https://other.example/report>`, null],
    ["<mailto:a@example.org>", null],
    ["<urn:example:other>", null],
  ])("is read alike by the Studio and by learners: %s", async (pages, expected) => {
    const pod = await draftPod();
    const text = withPages(pages);
    expect(text).toContain(pages);
    const draft = releaseToDraft(
      await pod.repository.parseRelease(text, "turtle"),
      draftUrlOf(INSTANCE, "arabic-adjectives", 1),
    );
    const published = "https://creator.example/memo/releases/arabic/v1.ttl";
    const learners = toLibraryDeckContent(
      published,
      datasetFromQuads(releaseQuadsOf(draftQuads(rebaseDraft(draft, published)), published, NOW)),
    ).contact;
    expect(contactOf(draft)).toBe(expected);
    expect(learners ?? null).toBe(expected);
  });
});

describe("a class another app gives a draft's subject (GHSA-8hh7-p2ww-mpjf)", () => {
  const PALETTE = `${SM}Palette`;
  const OTHER = "http://example.org/Other";
  const CARD = `${CHAPTER_A}#q-a-2a`;
  const typeOf = (subject: string, object: string) => `\n<${subject}> <${RDF}type> ${object} .\n`;

  /** The course fixture with `turtle` added to `document` as another app would, read again. */
  async function planted(document: string, turtle: string) {
    const pod = await draftPod({ checked: true });
    await pod.repository.create(INSTANCE, course());
    await pod.put(document, `${await pod.text(document)}${turtle}`);
    const { draft, version } = await pod.repository.read(DRAFT);
    return { pod, draft, version };
  }

  /** The classes the draft keeps of `subject` as statements of its own. */
  const keptTypes = (draft: ReleaseDraft, subject: string) =>
    draft.triples
      .filter((triple) => triple.subject === subject && triple.predicate === `${RDF}type`)
      .map((triple) => triple.object.value);

  it("leaves a shaped class on the root out, so its edit is written", async () => {
    const { pod, draft, version } = await planted(DRAFT, typeOf(DRAFT, `<${PALETTE}>`));
    expect(keptTypes(draft, DRAFT)).toEqual([]);
    await pod.repository.applyChanges(
      draft,
      changed(draft, { kind: "setMeta", meta: { title: { en: "New" } } }),
      version,
    );
    expect(await pod.text(DRAFT)).not.toContain(PALETTE);
    const { draft: read } = await pod.repository.read(DRAFT);
    expect(read.root.title).toEqual({ en: "New" });
  });

  it("leaves a shaped class on a card out, so its edit is written", async () => {
    const { pod, draft, version } = await planted(CHAPTER_A, typeOf(CARD, `<${PALETTE}>`));
    expect(keptTypes(draft, iriIn(draft, "q-a-2a"))).toEqual([]);
    await pod.repository.applyChanges(
      draft,
      changed(draft, {
        kind: "editCard",
        id: "q-a-2a",
        card: { front: { en: "New?" }, back: { en: "Yes" } },
      }),
      version,
    );
    expect(await pod.text(CHAPTER_A)).not.toContain(PALETTE);
  });

  it("keeps a class no shape asks anything of through an edit", async () => {
    const { pod, draft, version } = await planted(DRAFT, typeOf(DRAFT, `<${OTHER}>`));
    expect(keptTypes(draft, DRAFT)).toEqual([OTHER]);
    await pod.repository.applyChanges(
      draft,
      changed(draft, { kind: "setMeta", meta: { title: { en: "New" } } }),
      version,
    );
    const { draft: read } = await pod.repository.read(DRAFT);
    expect(keptTypes(read, DRAFT)).toEqual([OTHER]);
  });

  it("keeps no more classes than the write check reads, and no type that is no IRI", async () => {
    const many = Array.from({ length: 40 }, (_, at) => `<${OTHER}${at}>`).join(" , ");
    const { pod, draft, version } = await planted(
      DRAFT,
      `${typeOf(DRAFT, many)}${typeOf(DRAFT, '"Deck"')}${typeOf(DRAFT, "_:b")}`,
    );
    const kept = keptTypes(draft, DRAFT);
    // Its own classes (sm:Deck, dcat:Dataset) and schema:Course count first.
    expect(kept).toHaveLength(32 - 3);
    expect(kept.every((type) => type.startsWith(OTHER))).toBe(true);
    await pod.repository.applyChanges(
      draft,
      changed(draft, { kind: "setMeta", meta: { title: { en: "New" } } }),
      version,
    );
    const text = await pod.text(DRAFT);
    expect(text).not.toContain('"Deck"');
    const { draft: read } = await pod.repository.read(DRAFT);
    expect(keptTypes(read, DRAFT)).toEqual(kept);
  });

  it("writes no shaped class a draft's statements carry, made or changed", async () => {
    const carried = (draft: ReleaseDraft, subject: string): ReleaseDraft => ({
      ...draft,
      triples: [
        ...draft.triples,
        { subject, predicate: `${RDF}type`, object: { kind: "iri", value: PALETTE } },
        { subject, predicate: `${RDF}type`, object: { kind: "blank", value: "b" } },
      ],
    });
    const pod = await draftPod({ checked: true });
    await pod.repository.create(INSTANCE, carried(course(), DRAFT));
    expect(await pod.text(DRAFT)).not.toContain(PALETTE);
    const { draft, version } = await pod.repository.read(DRAFT);
    const card = iriIn(draft, "q-a-2a");
    await pod.repository.applyChanges(
      draft,
      carried(
        changed(draft, {
          kind: "editCard",
          id: "q-a-2a",
          card: { front: { en: "New?" }, back: { en: "Yes" } },
        }),
        card,
      ),
      version,
    );
    expect(await pod.text(CHAPTER_A)).not.toContain(PALETTE);
  });
});

describe("publishing a draft whose subject another app gave a class (GHSA-8hh7-p2ww-mpjf)", () => {
  const PALETTE = `${SM}Palette`;
  const OTHER = "http://example.org/Other";
  const DISTRACTOR = `${CHAPTER_A}#q-a-1a-d1`;
  const typeOf = (subject: string, object: string) => `\n<${subject}> <${RDF}type> ${object} .\n`;

  it("leaves a class the draft does not keep out of the release, as of the draft checked", async () => {
    const pod = await draftPod({ checked: true });
    await pod.repository.create(INSTANCE, course());
    await pod.put(
      CHAPTER_A,
      `${await pod.text(CHAPTER_A)}${typeOf(DISTRACTOR, `<${PALETTE}>`)}${typeOf(DISTRACTOR, '"Deck"')}`,
    );
    await pod.put(
      DRAFT,
      `${await pod.text(DRAFT)}${typeOf(DRAFT, `<${PALETTE}>`)}${typeOf(DRAFT, `<${OTHER}>`)}`,
    );
    const { version } = await pod.repository.read(DRAFT);
    const target = `${INSTANCE}releases/solid/v1.ttl`;
    const quads = await quadsOfTurtle(
      await pod.repository.assemble(DRAFT, target, NOW, version),
      target,
    );
    const classesOf = (subject: string) =>
      quads
        .filter((quad) => quad.subject.value === subject && quad.predicate.value === `${RDF}type`)
        .map((quad) => quad.object.value);
    expect(classesOf(target)).not.toContain(PALETTE);
    expect(classesOf(target)).toContain(OTHER);
    expect(classesOf(`${target}#q-a-1a-d1`)).toEqual([
      `${SM}Distractor`,
      "https://schema.org/Answer",
    ]);
  });
});

describe("publishing a draft whose series another app gave versions (GHSA-8frq-fhj8-9226)", () => {
  const DCAT = "http://www.w3.org/ns/dcat#";
  const NOTES = "http://www.w3.org/ns/adms#versionNotes";
  const releaseAt = (folder: string, version: number) =>
    `${INSTANCE}${folder}/http/v${version}.ttl`;

  /**
   * The HTTP status codes deck published at each of `chain` in turn, each
   * version after the first made from the one before as the Studio makes
   * it, and a draft of the version after the last (the first, when there
   * is none), with `turtle` added as another app would, of its series.
   */
  async function planted(
    chain: readonly string[],
    turtle: (draftUrl: string, series: string) => string,
  ) {
    const pod = await draftPod({ checked: true });
    const release = await pod.repository.parseRelease(
      readFileSync(join(DECKS_ROOT, "http-status-codes/v1.ttl"), "utf8"),
      "turtle",
    );
    let draftUrl = draftUrlOf(INSTANCE, "http", 1);
    const made = releaseToDraft(release, draftUrl);
    await pod.repository.create(INSTANCE, {
      ...made,
      root: { ...made.root, inSeries: `${draftUrl}#series`, isVersionOf: `${draftUrl}#series` },
    });
    for (const [at, url] of chain.entries()) {
      await pod.put(url, await pod.repository.assemble(draftUrl, url, NOW));
      draftUrl = draftUrlOf(INSTANCE, "http", at + 2);
      await pod.repository.create(
        INSTANCE,
        nextVersionDraft(await pod.repository.readRelease(url), draftUrl),
      );
    }
    const series = chain.length === 0 ? `${draftUrl}#series` : `${chain[0]}#series`;
    await pod.put(draftUrl, `${await pod.text(draftUrl)}${turtle(draftUrl, series)}`);
    const { version } = await pod.repository.read(draftUrl);
    return { pod, draftUrl, series, version };
  }

  /** The series listing `versions`, each described with notes, and a version that is no address. */
  const listing = (series: string, versions: readonly string[]) => `
<${series}> <${DCAT}hasVersion> "v9" ;
  <${DCAT}last> [ <${NOTES}> "Planted" ] .
${versions
  .map(
    (version) => `<${series}> <${DCAT}hasVersion> <${version}> .
<${version}> a <${DCAT}Dataset> ;
  <${DCAT}version> "${/v([0-9]+)\.ttl$/.exec(version)![1]}" ;
  <${NOTES}> "Notes of ${version}" ;
  <${SM}planted> [ <${NOTES}> "Planted" ] .
`,
  )
  .join("")}`;

  /** What the release at `target`, published from the draft, lists and states of each version but itself. */
  async function published(pod: Awaited<ReturnType<typeof planted>>, target: string) {
    const turtle = await pod.pod.repository.assemble(pod.draftUrl, target, NOW, pod.version);
    const quads = await quadsOfTurtle(turtle, target);
    const listed = quads
      .filter(
        (quad) => quad.subject.value === pod.series && quad.predicate.value === `${DCAT}hasVersion`,
      )
      .map((quad) => quad.object.value)
      .sort();
    return { turtle, quads, listed };
  }

  /** The statements of `subject`, as lines to compare. */
  const statementsOf = (quads: readonly Quad[], subject: string) =>
    quads
      .filter((quad) => quad.subject.value === subject)
      .map((quad) => `${quad.predicate.value} ${quad.object.value}`)
      .sort();

  it("lists none of them, nor what only they led to: its series lists the release alone", async () => {
    const draft = await planted([], (_, series) =>
      listing(series, [releaseAt("releases", 2), releaseAt("releases", 0)]),
    );
    const target = releaseAt("releases", 1);
    const { turtle, listed } = await published(draft, target);
    expect(listed).toEqual([]);
    expect(turtle).not.toContain(releaseAt("releases", 2));
    expect(turtle).not.toContain("Planted");
    expect(turtle).not.toContain('"v9"');
    const deck = toStandaloneLibraryDeck(
      target,
      datasetFromQuads(await quadsOfTurtle(turtle, target)),
    );
    expect(deck.releases.map((one) => one.url)).toEqual([target]);
  });

  it("states of the earlier versions only what the version it follows does", async () => {
    const chain = [releaseAt("releases", 1), releaseAt("releases", 2)];
    const draft = await planted(chain, (_, series) =>
      listing(series, [...chain, releaseAt("releases", 4), releaseAt("other", 1)]),
    );
    const target = releaseAt("releases", 3);
    const { turtle, quads, listed } = await published(draft, target);
    expect(listed).toEqual([...chain, target].sort());
    expect(turtle).not.toContain("Notes of");
    expect(turtle).not.toContain("Planted");
    expect(turtle).not.toContain(releaseAt("releases", 4));
    expect(turtle).not.toContain(releaseAt("other", 1));
    const before = await quadsOfTurtle(await draft.pod.text(chain[1]!), chain[1]!);
    expect(statementsOf(quads, chain[0]!)).toEqual(statementsOf(before, chain[0]!));
    const described = quads
      .filter((quad) => quad.subject.value === chain[1])
      .map((quad) => quad.predicate.value.split(/[#/]/).at(-1));
    expect([...new Set(described)].sort()).toEqual(["description", "title", "type", "version"]);
  });

  it("keeps the versions the one it follows lists, published in another folder", async () => {
    const chain = [releaseAt("first", 1), releaseAt("second", 2)];
    const draft = await planted(chain, (_, series) => listing(series, chain));
    const target = releaseAt("third", 3);
    const { turtle, listed } = await published(draft, target);
    expect(listed).toEqual(expect.arrayContaining(chain));
    expect(turtle).not.toContain("Notes of");
  });

  it("states nothing of a later address the series names otherwise than as a version", async () => {
    const chain = [releaseAt("releases", 1)];
    const later = releaseAt("releases", 5);
    const draft = await planted(
      chain,
      (_, series) => `
<${series}> <${DCAT}next> <${later}> .
<${later}> <${DCAT}version> "5" ;
  <${NOTES}> "Planted" ;
  <${DCAT}inSeries> <${series}> .
`,
    );
    const { turtle, listed } = await published(draft, releaseAt("releases", 2));
    expect(listed).toEqual([chain[0], releaseAt("releases", 2)]);
    expect(turtle).not.toContain(later);
    expect(turtle).not.toContain("Planted");
  });

  it("lists no later version than the one it follows, when the draft names another to follow", async () => {
    const chain = [releaseAt("releases", 1)];
    const { pod, draftUrl } = await planted(chain, () => "");
    // Another release, numbered 1, whose series lists a version 3 beside it.
    const other = releaseAt("other", 9);
    const third = releaseAt("other", 3);
    await pod.put(
      other,
      `${await pod.repository.assemble(draftUrlOf(INSTANCE, "http", 1), other, NOW)}
<${other}#series> <${DCAT}hasVersion> <${third}> .
<${third}> a <${DCAT}Dataset> ;
  <http://purl.org/dc/terms/title> "HTTP status codes"@en ;
  <${DCAT}version> "3" ;
  <${NOTES}> "Planted" .
`,
    );
    await pod.put(
      draftUrl,
      `${(await pod.text(draftUrl)).split(chain[0]!).join(other)}
<${other}#series> <${DCAT}hasVersion> <${third}> .
<${third}> a <${DCAT}Dataset> ;
  <${DCAT}version> "3" .
`,
    );
    const { draft, version } = await pod.repository.read(draftUrl);
    expect(draft.root.prev).toBe(other);
    const target = releaseAt("releases", 2);
    const { turtle, listed } = await published(
      { pod, draftUrl, series: `${other}#series`, version },
      target,
    );
    expect(listed).toEqual([other, target].sort());
    expect(turtle).not.toContain(third);
    expect(turtle).not.toContain("Planted");
    const deck = toStandaloneLibraryDeck(
      target,
      datasetFromQuads(await quadsOfTurtle(turtle, target)),
    );
    expect(deck.releases.map(({ url, version: number }) => [url, number]).sort()).toEqual([
      [other, "1"],
      [target, "2"],
    ]);
  });

  /**
   * The HTTP status codes deck published at `v1` and `v2` as the Studio
   * publishes them, each with notes of its own, and a draft of version 3
   * made from `v2`; and the Studio's use cases over the pod, for an
   * instance whose catalog links `published`, whose publishing is caught.
   */
  async function publishedTwice(v1: string, v2: string, published: readonly string[]) {
    const pod = await draftPod({ checked: true });
    const release = await pod.repository.parseRelease(
      readFileSync(join(DECKS_ROOT, "http-status-codes/v1.ttl"), "utf8"),
      "turtle",
    );
    const d1 = draftUrlOf(INSTANCE, "http", 1);
    const made = releaseToDraft(release, d1);
    await pod.repository.create(INSTANCE, {
      ...made,
      root: { ...made.root, inSeries: `${d1}#series`, isVersionOf: `${d1}#series` },
    });
    await pod.put(v1, await pod.repository.assemble(d1, v1, NOW));
    const d2 = draftUrlOf(INSTANCE, "http", 2);
    await pod.repository.create(
      INSTANCE,
      nextVersionDraft(await pod.repository.readRelease(v1), d2),
    );
    await pod.put(d2, `${await pod.text(d2)}\n<${d2}> <${NOTES}> "Second release." .\n`);
    await pod.put(v2, await pod.repository.assemble(d2, v2, NOW));
    const d3 = draftUrlOf(INSTANCE, "http", 3);
    await pod.repository.create(
      INSTANCE,
      nextVersionDraft(await pod.repository.readRelease(v2), d3),
    );
    const drafts = createReleaseDraftUseCases({
      releaseDraftRepository: pod.repository,
      deckRepository: {} as never,
      deckLibrary: { readLibraryIndex: async () => ({ url: `${DECKS}index.ttl` }) } as never,
      shapeValidator: pod.validator,
      fileExchange: {} as never,
      readScope: createReadScope({
        storageGateway: { discoverStorages: async () => [] },
        webId: () => undefined,
      }),
      releasePublisher: { listPublished: async () => [...published] },
      now: () => new Date(NOW),
    });
    const publish = vi.fn(async () => ({ public: true }));
    const publishing = createReleasePublishingUseCases({
      drafts,
      releaseDraftRepository: pod.repository,
      releasePublisher: { publish } as never,
      shapeValidator: { validateRelease: async () => [] },
      deckLibrary: {} as never,
      fileExchange: {} as never,
      readScope: createReadScope({
        storageGateway: { discoverStorages: async () => [] },
        webId: () => undefined,
      }),
      now: () => new Date(NOW),
    });
    return { pod, d2, d3, drafts, publishing, publish };
  }

  const markdownCheck = { problems: () => [], chunks: () => ({ chunks: 1, empty: 0 }) };

  it.each([
    ["outside the instance", `${POD}elsewhere/http/v9.ttl`, false],
    [
      "in the instance, but neither in its releases folder nor linked",
      releaseAt("other", 2),
      false,
    ],
    ["among the drafts", `${INSTANCE}drafts/other/http/v2.ttl`, false],
    ["among the drafts, though its catalog links it", `${INSTANCE}drafts/other/http/v2.ttl`, true],
  ])(
    "refuses to publish a draft that follows a release %s, and publishes nothing",
    async (_, elsewhere, linked) => {
      const v1 = releaseAt("releases", 1);
      const v2 = releaseAt("releases", 2);
      const { pod, d2, d3, drafts, publishing, publish } = await publishedTwice(
        v1,
        v2,
        linked ? [v1, v2, elsewhere] : [v1, v2],
      );
      // Numbered 2, in a series of its own that lists v1 with other notes.
      await pod.put(
        elsewhere,
        `${await pod.repository.assemble(d2, elsewhere, NOW)}
<${elsewhere}#series> <${DCAT}hasVersion> <${v1}> .
<${v1}> <${NOTES}> "Planted" .
`
          .split(`${v1}#series`)
          .join(`${elsewhere}#series`),
      );
      await pod.put(
        d3,
        (await pod.text(d3))
          .split(v2)
          .join(elsewhere)
          .split(`${v1}#series`)
          .join(`${elsewhere}#series`),
      );
      const { draft } = await drafts.readReleaseDraft(d3);
      expect(draft.root.prev).toBe(elsewhere);
      const check = await drafts.checkReleaseDraft(draft, markdownCheck, "pod");
      expect(check.drops).toEqual([
        expect.objectContaining({
          code: "previousElsewhere",
          severity: "error",
          params: { previous: elsewhere },
        }),
      ]);
      const target = releaseAt("releases", 3);
      await expect(publishing.publishRelease(d3, target, markdownCheck)).rejects.toMatchObject({
        code: "releaseHasErrors",
      });
      expect(publish).not.toHaveBeenCalled();
      expect(await pod.urls()).not.toContain(target);
    },
  );

  it("publishes a draft that follows a release the instance published in another folder, with the earlier versions as they were published", async () => {
    // Outside the instance, linked from its catalog.
    const v1 = `${POD}public/http/v1.ttl`;
    const v2 = `${POD}public/http/v2.ttl`;
    const { pod, d3, publishing, publish } = await publishedTwice(v1, v2, [v1, v2]);
    const target = releaseAt("releases", 3);
    await publishing.publishRelease(d3, target, markdownCheck);
    expect(publish).toHaveBeenCalledWith(INSTANCE, expect.any(String), target);
    const turtle = (publish.mock.calls[0] as unknown as [string, string])[1];
    const listed = async (url: string, text: string) =>
      toStandaloneLibraryDeck(url, datasetFromQuads(await quadsOfTurtle(text, url)))
        .releases.map(({ url: at, version, notes }) => [at, version, notes])
        .sort();
    // v1 as v2 published it, v2 as it published itself.
    const before = await listed(v2, await pod.text(v2));
    expect(before.map(([at]) => at)).toEqual([v1, v2]);
    expect(before[1]![2]).toBe("Second release.");
    expect(await listed(target, turtle)).toEqual([
      before[0],
      [v2, "2", undefined],
      [target, "3", undefined],
    ]);
  });
});

describe("a catalog node a newer version of the app wrote", () => {
  /** The instance's catalog with its node stamped at format 2, a version above the one this app writes. */
  async function stampedNewer(pod: Awaited<ReturnType<typeof draftPod>>) {
    const text = await pod.text(CATALOG);
    await pod.put(CATALOG, `${text}\n<${CATALOG}#catalog> <${SM}formatVersion> 2 .`);
  }

  it("refuses a delete, as writtenByNewerApp, before any of the draft's documents goes", async () => {
    const pod = await draftPod();
    await pod.repository.create(INSTANCE, course());
    const before = await pod.urls();
    await stampedNewer(pod);
    const summary = (await pod.repository.list(INSTANCE))[0]!;
    const from = pod.requests.length;
    await expect(pod.repository.delete(summary)).rejects.toMatchObject({
      code: "writtenByNewerApp",
      vars: { url: `${CATALOG}#catalog`, version: 2 },
    });
    expect(writes(pod, from)).toEqual([]);
    expect(await pod.urls()).toEqual(before);
    await expect(pod.repository.read(DRAFT)).resolves.toBeDefined();
  });

  it("refuses a new draft, as writtenByNewerApp, with nothing written", async () => {
    const pod = await draftPod();
    await pod.repository.create(INSTANCE, course());
    await pod.repository.delete((await pod.repository.list(INSTANCE))[0]!);
    await stampedNewer(pod);
    const from = pod.requests.length;
    await expect(pod.repository.create(INSTANCE, course())).rejects.toMatchObject({
      code: "writtenByNewerApp",
    });
    expect(writes(pod, from)).toEqual([]);
  });
});

describe("publishing a draft whose root a newer app wrote (GHSA-9grp-qx53-cphh)", () => {
  const TARGET = `${INSTANCE}releases/solid/v1.ttl`;
  const STAMP = `<${SM}formatVersion> "1"`;
  const markdownCheck = { problems: () => [], chunks: () => ({ chunks: 1, empty: 0 }) };

  /** The course draft on a pod, its root stamped `version`, and publishing it, its check clean. */
  async function publishingAt(version: number) {
    const pod = await draftPod({ checked: true });
    await pod.repository.create(INSTANCE, course());
    const text = await pod.text(DRAFT);
    expect(text).toContain(STAMP);
    await pod.put(DRAFT, text.replace(STAMP, `<${SM}formatVersion> "${version}"`));
    const grantPublicRead = vi.fn(async () => true);
    const publisher = createSolidReleasePublisher({
      fetch: pod.fetch,
      dataFetch: pod.fetch,
      shareFetch: pod.fetch,
      publicFetch: pod.fetch,
      grantPublicRead,
    });
    const drafts = createReleaseDraftUseCases({
      releaseDraftRepository: pod.repository,
      deckRepository: {} as never,
      deckLibrary: {} as never,
      shapeValidator: pod.validator,
      fileExchange: {} as never,
      readScope: createReadScope({
        storageGateway: { discoverStorages: async () => [] },
        webId: () => undefined,
      }),
      releasePublisher: publisher,
      now: () => new Date(NOW),
    });
    const clean = { rules: [], library: [], drops: [], markdown: [], shapes: null };
    const publishing = createReleasePublishingUseCases({
      drafts: { readReleaseDraft: drafts.readReleaseDraft, checkReleaseDraft: async () => clean },
      releaseDraftRepository: pod.repository,
      releasePublisher: publisher,
      shapeValidator: { validateRelease: async () => [] },
      deckLibrary: {} as never,
      fileExchange: {} as never,
      readScope: createReadScope({
        storageGateway: { discoverStorages: async () => [] },
        webId: () => undefined,
      }),
      now: () => new Date(NOW),
    });
    return {
      pod,
      grantPublicRead,
      publish: () => publishing.publishRelease(DRAFT, TARGET, markdownCheck),
    };
  }

  it("publishes, lists and marks the draft released when its root is in this app's format", async () => {
    const { pod, grantPublicRead, publish } = await publishingAt(1);
    await publish();
    expect(await pod.urls()).toContain(TARGET);
    expect(grantPublicRead).toHaveBeenCalled();
    expect(await pod.text(CATALOG)).toContain(TARGET);
    expect(await pod.text(DRAFT)).toContain(`<${SM}releasedAs> <${TARGET}>`);
  });

  it("refuses it as a newer app's before anything is written: no release, no access, no catalog link", async () => {
    const { pod, grantPublicRead, publish } = await publishingAt(2);
    const catalog = await pod.text(CATALOG);
    const from = pod.requests.length;
    await expect(publish()).rejects.toMatchObject({
      code: "writtenByNewerApp",
      vars: { url: DRAFT, version: 2, writes: 1 },
    });
    expect(writes(pod, from)).toEqual([]);
    expect(grantPublicRead).not.toHaveBeenCalled();
    expect(await pod.urls()).not.toContain(TARGET);
    expect(await pod.text(CATALOG)).toBe(catalog);
  });
});
