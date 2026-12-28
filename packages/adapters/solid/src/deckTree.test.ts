// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { describe, expect, it, vi } from "vitest";
import { type Deck, MAX_CATALOG_LINKS, MAX_DECK_GROUPS } from "@solid-memo/domain/deck";
import {
  decksOf,
  groupCount,
  nodeId,
  type DeckTree,
  type TreeNode,
} from "@solid-memo/domain/deckTree";
import { SHAPE_SOURCES, shapesFetch } from "@solid-memo/vocab/tooling/testing/shapeSources";
import { createShaclShapeValidator } from "./shaclShapeValidator";
import { createSolidDeckRepository } from "./solidDeckRepository";
import { fakePod } from "./testing/fakePod";
import type { WriteCheck } from "./writeCheck";

const INSTANCE = "https://pod.example/solid-memo/main/";
const CATALOG = `${INSTANCE}catalog.ttl`;
const ROOT = `${CATALOG}#catalog`;
const at = (id: string) => `${CATALOG}#${id}`;
const PREFIXES = `@prefix sm: <https://solid-memo.com/ns/vocab/v1.ttl#> .
@prefix dcterms: <http://purl.org/dc/terms/> .
@prefix dcat: <http://www.w3.org/ns/dcat#> .
`;

// Made before the repository's clock, as a pod's decks are: a deck made in a test comes after them.
const deckTtl = (id: string) => `<#${id}> a sm:Deck, dcat:Dataset ; sm:formatVersion 6 ;
  dcterms:created "2026-10-01T10:00:00Z"^^<http://www.w3.org/2001/XMLSchema#dateTime> ;
  dcterms:title "${id}"@en ; dcterms:description "Flashcards: ${id}."@en ; sm:studyDirection sm:frontToBack ;
  sm:cardsDocument <${INSTANCE}decks/${id}.ttl> ; sm:reviewsDocument <${INSTANCE}reviews/${id}.ttl> .
`;

/** A pod whose instance has a catalog of decks a, b and c, and whatever else is given. */
async function podWith(extra = "") {
  const pod = fakePod();
  await pod.put(
    CATALOG,
    `${PREFIXES}<#catalog> a dcat:Catalog ; dcterms:title "Main" ; dcterms:description "My decks." ;
      dcterms:publisher <https://pod.example/profile/card#me> ; dcat:dataset <#a>, <#b>, <#c> .
    ${deckTtl("a")}${deckTtl("b")}${deckTtl("c")}${extra}`,
  );
  return pod;
}

function repositoryOn(fetch: typeof globalThis.fetch, checkWrite?: WriteCheck) {
  return createSolidDeckRepository({
    fetch,
    now: () => new Date("2026-10-06T10:00:00.000Z"),
    randomId: () => "new",
    ...(checkWrite === undefined ? {} : { checkWrite }),
  });
}

/** A tree as ids: a deck's, or a group's with its children's. */
function shape(nodes: readonly TreeNode[]): unknown[] {
  return nodes.map((node) =>
    node.kind === "deck" ? node.deck.id : { [node.group.url.split("#")[1]!]: shape(node.children) },
  );
}

const writes = (pod: ReturnType<typeof fakePod>) =>
  pod.requests.filter((request) => request.method !== "GET");
const group = { url: at("group-1"), title: { en: "Languages" } };

describe("the deck tree in the pod", () => {
  it("is empty without a catalog document, and as the document states it otherwise", async () => {
    const pod = fakePod();
    expect(await repositoryOn(pod.fetch).readDeckTree(INSTANCE)).toEqual({
      children: [],
      readOnly: false,
    });
    const arranged = await podWith(
      `<#catalog> dcat:catalog <#group-1> .
       <#group-1> a sm:DeckGroup, dcat:Catalog ; sm:formatVersion 1 ; dcterms:title "Languages"@en ;
         dcterms:description "Deck group: Languages."@en ; dcterms:publisher <https://pod.example/profile/card#me> ;
         dcat:dataset <#c>, <#a> ; sm:position 1 .
       <#a> sm:position 1 . <#c> sm:position 0 . <#b> sm:position 0 .`,
    );
    const tree = await repositoryOn(arranged.fetch).readDeckTree(INSTANCE);
    expect(shape(tree.children)).toEqual(["b", { "group-1": ["c", "a"] }]);
  });

  it("refuses a catalog with more decks than MAX_CATALOG_LINKS, as catalogTooManyLinks, to read or edit", async () => {
    const decks = (count: number) =>
      Array.from({ length: count }, (_, i) => deckTtl(`d${i}`)).join("");
    const most = fakePod();
    await most.put(CATALOG, PREFIXES + decks(MAX_CATALOG_LINKS));
    expect(decksOf((await repositoryOn(most.fetch).readDeckTree(INSTANCE)).children)).toHaveLength(
      MAX_CATALOG_LINKS,
    );
    const past = fakePod();
    await past.put(CATALOG, PREFIXES + decks(MAX_CATALOG_LINKS + 1));
    const tooMany = { code: "catalogTooManyLinks", vars: { limit: MAX_CATALOG_LINKS } };
    await expect(repositoryOn(past.fetch).readDeckTree(INSTANCE)).rejects.toMatchObject(tooMany);
    await expect(
      repositoryOn(past.fetch).editDeckTree(INSTANCE, { kind: "removeGroup", group: group.url }),
    ).rejects.toMatchObject(tooMany);
    expect(writes(past)).toEqual([]);
  });

  it("refuses a catalog with more groups than MAX_DECK_GROUPS, as catalogTooManyLinks, to read or edit (GHSA-vx92-3vpf-cq3c)", async () => {
    // Empty groups, each its own top-level row on the deck list.
    const groups = (count: number) =>
      Array.from(
        { length: count },
        (
          _,
          i,
        ) => `<#g${i}> a sm:DeckGroup, dcat:Catalog ; sm:formatVersion 1 ; dcterms:title "g${i}"@en ;
          dcterms:description "Deck group: g${i}."@en ; dcterms:publisher <https://pod.example/profile/card#me> .
`,
      ).join("");
    const most = await podWith(groups(MAX_DECK_GROUPS));
    expect(groupCount((await repositoryOn(most.fetch).readDeckTree(INSTANCE)).children)).toBe(
      MAX_DECK_GROUPS,
    );
    // One more would leave the arrangement unread: refused before anything is written.
    await expect(
      repositoryOn(most.fetch).editDeckTree(INSTANCE, {
        kind: "combine",
        dragged: at("c"),
        target: at("a"),
        group,
      }),
    ).rejects.toMatchObject({ code: "catalogFull", vars: { limit: MAX_DECK_GROUPS } });
    expect(writes(most)).toEqual([]);
    const past = await podWith(groups(MAX_DECK_GROUPS + 1));
    const tooMany = { code: "catalogTooManyLinks", vars: { limit: MAX_DECK_GROUPS } };
    await expect(repositoryOn(past.fetch).readDeckTree(INSTANCE)).rejects.toMatchObject(tooMany);
    await expect(
      repositoryOn(past.fetch).editDeckTree(INSTANCE, { kind: "removeGroup", group: at("g0") }),
    ).rejects.toMatchObject(tooMany);
    expect(writes(past)).toEqual([]);
  });

  it("is edited in one checked write of the groups and the catalog, If-Match the read, and reads back as written", async () => {
    const pod = await podWith();
    const checkWrite = vi.fn<WriteCheck>(async () => undefined);
    const repository = repositoryOn(pod.fetch, checkWrite);
    const written = await repository.editDeckTree(INSTANCE, {
      kind: "combine",
      dragged: at("c"),
      target: at("a"),
      group,
    });
    expect(shape(written.children)).toEqual([{ "group-1": ["a", "c"] }, "b"]);
    expect(writes(pod)).toEqual([
      expect.objectContaining({ method: "PATCH", url: CATALOG, ifMatch: '"v1"', status: 205 }),
    ]);
    // The decks whose positions changed are not checked: only what a shape owns.
    expect(checkWrite).toHaveBeenCalledWith(expect.anything(), [group.url, ROOT], "pod");
    expect(await repository.readDeckTree(INSTANCE)).toEqual(written);

    const moved = await repository.editDeckTree(INSTANCE, {
      kind: "move",
      node: at("b"),
      to: { parent: group.url, after: null },
    });
    expect(shape(moved.children)).toEqual([{ "group-1": ["b", "a", "c"] }]);
    expect(await repository.readDeckTree(INSTANCE)).toEqual(moved);
  });

  it("writes nothing for an edit that changes nothing", async () => {
    const pod = await podWith();
    const repository = repositoryOn(pod.fetch);
    const tree = await repository.editDeckTree(INSTANCE, { kind: "removeGroup", group: group.url });
    expect(shape(tree.children)).toEqual(["a", "b", "c"]);
    await repository.editDeckTree(INSTANCE, {
      kind: "move",
      node: at("b"),
      to: { parent: null, after: at("a") },
    });
    expect(writes(pod)).toEqual([]);
    // Nor without a catalog document, where no edit can change anything.
    const empty = fakePod();
    await repositoryOn(empty.fetch).editDeckTree(INSTANCE, {
      kind: "removeGroup",
      group: group.url,
    });
    expect(writes(empty)).toEqual([]);
  });

  it("applies the edit again to the document as it is when it changed meanwhile, keeping what changed", async () => {
    const pod = await podWith();
    const elsewhere = repositoryOn(pod.fetch);
    // Another tab adds a deck just before this one writes.
    let meanwhile: (() => Promise<unknown>) | null = () =>
      elsewhere.createDeck(INSTANCE, { en: "Added elsewhere" });
    const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "PATCH" && meanwhile !== null) {
        const change = meanwhile;
        meanwhile = null;
        await change();
      }
      return pod.fetch(input, init);
    }) as typeof globalThis.fetch;
    const written = await repositoryOn(fetch).editDeckTree(INSTANCE, {
      kind: "combine",
      dragged: at("b"),
      target: at("a"),
      group,
    });
    expect(writes(pod).map((request) => request.status)).toEqual([205, 412, 205]);
    expect(shape(written.children)).toEqual([{ "group-1": ["a", "b"] }, "c", "deck-new"]);
    expect(await elsewhere.readDeckTree(INSTANCE)).toEqual(written);
  });

  it("gives up after three writes the pod refuses as changed, and at once on any other failure", async () => {
    const pod = await podWith();
    const repository = repositoryOn(pod.fetch);
    const edit = { kind: "combine" as const, dragged: at("b"), target: at("a"), group };
    for (let i = 0; i < 3; i++) pod.failNext("PATCH", CATALOG, 412);
    await expect(repository.editDeckTree(INSTANCE, edit)).rejects.toMatchObject({
      code: "changedElsewhere",
    });
    expect(writes(pod)).toHaveLength(3);
    pod.clearRequests();
    pod.failNext("PATCH", CATALOG, 500);
    await expect(repository.editDeckTree(INSTANCE, edit)).rejects.toThrow();
    expect(writes(pod)).toHaveLength(1);
  });

  it("is not changed when a newer app arranged it, nor when the edit no longer fits", async () => {
    const pod = await podWith(`<#group-2> a sm:DeckGroup ; sm:formatVersion 2 .`);
    const repository = repositoryOn(pod.fetch);
    expect((await repository.readDeckTree(INSTANCE)).readOnly).toBe(true);
    await expect(
      repository.editDeckTree(INSTANCE, { kind: "removeGroup", group: at("group-2") }),
    ).rejects.toMatchObject({
      code: "deckTreeTooNew",
    });
    const plain = await podWith();
    await expect(
      repositoryOn(plain.fetch).editDeckTree(INSTANCE, {
        kind: "rename",
        group: group.url,
        title: { en: "X" },
      }),
    ).rejects.toMatchObject({ code: "deckTreeChanged" });
    expect([...writes(pod), ...writes(plain)]).toEqual([]);
  });

  it("loses a removed deck from its group, in the same write", async () => {
    const pod = await podWith();
    const repository = repositoryOn(pod.fetch);
    const tree: DeckTree = await repository.editDeckTree(INSTANCE, {
      kind: "combine",
      dragged: at("b"),
      target: at("a"),
      group,
    });
    const a = decksOf(tree.children).find((deck) => deck.id === "a") as Deck;
    pod.clearRequests();
    await repository.removeDeck(a);
    expect(writes(pod).filter((request) => request.url === CATALOG)).toHaveLength(1);
    const after = await repository.readDeckTree(INSTANCE);
    expect(shape(after.children)).toEqual([{ "group-1": ["b"] }, "c"]);
    expect(pod.triples(CATALOG)!.some((triple) => triple.includes(`<${a.url}>`))).toBe(false);
    expect(after.children.map(nodeId)).toEqual([group.url, at("c")]);
  });

  it("renames and fills a group whose position is too large to read, under the real write check", async () => {
    // A valid xsd:integer this long reads as Infinity: it counts as none and is not written back.
    const huge = "9".repeat(400);
    const pod = await podWith(
      `<#catalog> dcat:catalog <#group-1> .
       <#group-1> a sm:DeckGroup, dcat:Catalog ; sm:formatVersion 1 ; dcterms:title "Languages"@en ;
         dcterms:description "Deck group: Languages."@en ; dcterms:publisher <https://pod.example/profile/card#me> ;
         dcat:dataset <#a> ; sm:position ${huge} .
       <#a> sm:position ${huge} .
       <https://pod.example/profile/card#me> a <http://xmlns.com/foaf/0.1/Agent> ;
         <http://xmlns.com/foaf/0.1/name> "Me" .`,
    );
    const validator = createShaclShapeValidator({
      fetch: pod.fetch,
      shapesFetch,
      ...SHAPE_SOURCES,
    }).over(pod.fetch);
    const repository = repositoryOn(pod.fetch, validator.checkSubjects);
    const renamed = await repository.editDeckTree(INSTANCE, {
      kind: "rename",
      group: group.url,
      title: { en: "Words" },
    });
    expect(shape(renamed.children)).toEqual(["b", "c", { "group-1": ["a"] }]);
    const filled = await repository.editDeckTree(INSTANCE, {
      kind: "move",
      node: at("b"),
      to: { parent: group.url, after: at("a") },
    });
    expect(shape(filled.children)).toEqual(["c", { "group-1": ["a", "b"] }]);
    expect(pod.triples(CATALOG)!.some((triple) => triple.includes(huge))).toBe(false);
  });
});

describe("a class another app gave a subject of the catalog document", () => {
  const SM_CARD = "https://solid-memo.com/ns/vocab/v1.ttl#Card";
  const FOAF_AGENT = "http://xmlns.com/foaf/0.1/Agent";
  const FOAF_DOCUMENT = "http://xmlns.com/foaf/0.1/Document";
  const DATA_SERVICE = "http://www.w3.org/ns/dcat#DataService";
  const RDF_TYPE = "http://www.w3.org/1999/02/22-rdf-syntax-ns#type";
  const checked = (pod: ReturnType<typeof fakePod>) =>
    repositoryOn(
      pod.fetch,
      createShaclShapeValidator({ fetch: pod.fetch, shapesFetch, ...SHAPE_SOURCES }).over(pod.fetch)
        .checkSubjects,
    );
  const typesOf = (pod: ReturnType<typeof fakePod>, subject: string) =>
    pod
      .triples(CATALOG)!
      .filter((triple) => triple.startsWith(`<${subject}> <${RDF_TYPE}>`))
      .map((triple) => triple.split(" ")[2]);

  it.each([SM_CARD, FOAF_AGENT])(
    "does not stop an edit of the deck tree when the catalog is also typed %s, and keeps a class no shape asks anything of",
    async (type) => {
      const pod = await podWith(
        `<#catalog> a <${type}>, <${FOAF_DOCUMENT}> .
         <https://pod.example/profile/card#me> a <${FOAF_AGENT}> ; <http://xmlns.com/foaf/0.1/name> "Me" .`,
      );
      const written = await checked(pod).editDeckTree(INSTANCE, {
        kind: "combine",
        dragged: at("c"),
        target: at("a"),
        group,
      });
      expect(shape(written.children)).toEqual([{ "group-1": ["a", "c"] }, "b"]);
      expect(typesOf(pod, ROOT).sort()).toEqual(
        [`<http://www.w3.org/ns/dcat#Catalog>`, `<${FOAF_DOCUMENT}>`].sort(),
      );
    },
  );

  const grouped = `<#catalog> dcat:catalog <#group-1> .
     <#group-1> a sm:DeckGroup, dcat:Catalog ; sm:formatVersion 1 ; dcterms:title "Languages"@en ;
       dcterms:description "Deck group: Languages."@en ; dcterms:publisher <https://pod.example/profile/card#me> ;
       dcat:dataset <#a> ; sm:position 1 .
     <#b> sm:position 0 . <#c> sm:position 2 . <#a> sm:position 0 .`;

  it.each([
    ["a move", { kind: "move", node: at("c"), to: { parent: at("group-1"), after: null } }],
    ["a group's rename", { kind: "rename", group: at("group-1"), title: { en: "Words" } }],
  ] as const)(
    "does not stop %s, which leaves the catalog's links as they are, when the catalog is also typed so",
    async (_, edit) => {
      const pod = await podWith(
        `${grouped}
         <#catalog> a <${SM_CARD}>, <${FOAF_DOCUMENT}> .
         <https://pod.example/profile/card#me> a <${FOAF_AGENT}> ; <http://xmlns.com/foaf/0.1/name> "Me" .`,
      );
      await checked(pod).editDeckTree(INSTANCE, edit);
      expect(typesOf(pod, ROOT).sort()).toEqual(
        [`<http://www.w3.org/ns/dcat#Catalog>`, `<${FOAF_DOCUMENT}>`].sort(),
      );
    },
  );

  it("leaves a catalog a newer app wrote as it is on an edit that keeps its links", async () => {
    const pod = await podWith(
      `${grouped}
       <#catalog> a <${SM_CARD}> ; sm:formatVersion 2 .`,
    );
    await repositoryOn(pod.fetch).editDeckTree(INSTANCE, {
      kind: "rename",
      group: at("group-1"),
      title: { en: "Words" },
    });
    expect(typesOf(pod, ROOT)).toContain(`<${SM_CARD}>`);
  });

  it("does not stop a save of a deck also typed with a class the DCAT-AP profile asks something of", async () => {
    const pod = await podWith(`<#a> a <${DATA_SERVICE}>, <${FOAF_DOCUMENT}> .`);
    const repository = checked(pod);
    const deck = (await repository.listDecks(INSTANCE)).find((d) => d.url === at("a"))!;
    await repository.editDecks([deck], (stored) => ({ ...stored, title: { en: "renamed" } }));
    expect(typesOf(pod, at("a")).sort()).toEqual(
      [
        `<https://solid-memo.com/ns/vocab/v1.ttl#Deck>`,
        `<http://www.w3.org/ns/dcat#Dataset>`,
        `<${FOAF_DOCUMENT}>`,
      ].sort(),
    );
  });

  it("does not stop the Studio's checked edit of a deck's completed chapters when the deck is also typed so", async () => {
    const pod = await podWith(
      `<#a> a <${DATA_SERVICE}> ; sm:completedChapter <https://pod.example/course.ttl#ch1> .`,
    );
    const repository = checked(pod);
    const deck = (await repository.listDecks(INSTANCE)).find((d) => d.url === at("a"))!;
    await repository.setCompletedChapters(deck, { kind: "restart" });
    expect(typesOf(pod, at("a"))).not.toContain(`<${DATA_SERVICE}>`);
    expect(pod.triples(CATALOG)!.some((triple) => triple.includes("completedChapter"))).toBe(false);
  });
});
