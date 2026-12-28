// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import {
  type Dataset,
  getInteger,
  getThing,
  getUrl,
  getUrlAll,
} from "@solid-memo/solid-client/rdf";
import { getSolidDataset } from "@solid-memo/solid-client/resources";
import { getStringWithLocale } from "../testing/datasets";
import {
  applyDeckTreeEdit,
  buildTree,
  treeChanges,
  type DeckTreeEdit,
} from "@solid-memo/domain/deckTree";
import { growth } from "@solid-memo/domain/testing/growth";
import { turtleFetch } from "@solid-memo/shacl/testing/turtle";
import { toStoredLayout, withNewDeckPlaced, withTreeChanges } from "./deckTreeMapper";
import { DCAT, DCTERMS, SM } from "../vocab";

const CATALOG = "https://pod.example/solid-memo/a/catalog.ttl";
const ROOT = `${CATALOG}#catalog`;
const ME = "https://pod.example/profile/card#me";
const at = (id: string) => `${CATALOG}#${id}`;

const PREFIXES = `@prefix sm: <https://solid-memo.com/ns/vocab/v1.ttl#> .
@prefix dcterms: <http://purl.org/dc/terms/> .
@prefix dcat: <http://www.w3.org/ns/dcat#> .
`;

const deckTtl = (id: string, extra = "") => `<#${id}> a sm:Deck, dcat:Dataset ; sm:formatVersion 6 ;
  dcterms:title "${id}"@en ; dcterms:description "Flashcards: ${id}."@en ; sm:studyDirection sm:frontToBack ;
  sm:cardsDocument <https://pod.example/solid-memo/a/decks/${id}.ttl> ;
  sm:reviewsDocument <https://pod.example/solid-memo/a/reviews/${id}.ttl> ${extra}.
`;

const groupTtl = (
  id: string,
  title: string,
  members: string,
  extra = "",
  version = 1,
) => `<#${id}> a sm:DeckGroup, dcat:Catalog ;
  sm:formatVersion ${version} ; dcterms:title "${title}"@en ; dcterms:description "Deck group: ${title}."@en ;
  dcterms:publisher <${ME}> ${members} ${extra}.
`;

const rootTtl = (groups = "", publisher = `dcterms:publisher <${ME}> ;`) =>
  `<#catalog> a dcat:Catalog ; dcterms:title "Main" ; dcterms:description "My decks." ; ${publisher} dcat:dataset <#a>, <#b>, <#c> ${groups}.\n`;

function document(turtle: string): Promise<Dataset> {
  return getSolidDataset(CATALOG, { fetch: turtleFetch(PREFIXES + turtle) });
}

/** The document an edit leaves, as the repository writes it. */
function edited(dataset: Dataset, edit: DeckTreeEdit) {
  const stored = toStoredLayout(dataset, CATALOG);
  const after = applyDeckTreeEdit(buildTree(stored), edit);
  return { ...withTreeChanges(dataset, CATALOG, treeChanges(stored, after)), after };
}

const ids = (dataset: Dataset) =>
  JSON.parse(
    JSON.stringify(buildTree(toStoredLayout(dataset, CATALOG)).children, (key, value) =>
      key === "deck" ? value.id : key === "group" ? value.url.split("#")[1] : value,
    ),
  );

describe("toStoredLayout", () => {
  it("reads the decks in document order with their positions, the groups it can read, and the catalog's groups", async () => {
    const dataset = await document(
      rootTtl("; dcat:catalog <#group-x>, <#group-odd>") +
        deckTtl("a", "; sm:position 1 ") +
        deckTtl("b") +
        deckTtl("c", "; sm:position 0 ") +
        groupTtl("group-x", "Languages", "; dcat:dataset <#b>", "; sm:position 2 ") +
        // Another app's group without a description: not one this app can read.
        `<#group-odd> a sm:DeckGroup, dcat:Catalog ; dcterms:title "Odd"@en ; dcat:dataset <#a> .\n`,
    );
    const layout = toStoredLayout(dataset, CATALOG);
    expect(layout.decks.map((deck) => deck.id)).toEqual(["a", "b", "c"]);
    expect([...layout.deckPositions]).toEqual([
      [at("a"), 1],
      [at("c"), 0],
    ]);
    expect(layout.groups).toEqual([
      {
        group: { url: at("group-x"), title: { en: "Languages" } },
        decks: [at("b")],
        groups: [],
        position: 2,
      },
    ]);
    expect(layout.rootGroups).toEqual([at("group-x"), at("group-odd")]);
    expect(layout.readOnly).toBe(false);
  });

  it("is read-only when a group is in a newer format, whether it can be read or not", async () => {
    const newer = await document(rootTtl() + groupTtl("group-x", "X", "", "", 2));
    expect(toStoredLayout(newer, CATALOG).readOnly).toBe(true);
    const unreadable = await document(
      rootTtl() + `<#group-y> a sm:DeckGroup ; sm:formatVersion 2 .\n`,
    );
    expect(toStoredLayout(unreadable, CATALOG)).toMatchObject({ groups: [], readOnly: true });
  });

  it("reads a subject typed as both a deck and a group as a deck only, and its edits as a deck's", async () => {
    // Another app's subject that fits both shapes: no sm:formatVersion (read as 1), titles with and without a language.
    const dual = (extra = "") =>
      document(
        rootTtl("; dcat:catalog <#x>") +
          deckTtl("a", "; sm:position 0 ") +
          groupTtl("g", "G", "", "; sm:position 3 ") +
          `<#x> a sm:Deck, dcat:Dataset, sm:DeckGroup, dcat:Catalog ;
  dcterms:title "X"@en, "X" ; dcterms:description "X."@en ; dcterms:publisher <${ME}> ;
  sm:cardsDocument <https://pod.example/solid-memo/a/decks/x.ttl> ;
  sm:reviewsDocument <https://pod.example/solid-memo/a/reviews/x.ttl> ; sm:position 1 ${extra}.
` +
          groupTtl("h", "H", "; dcat:dataset <#x>", "; sm:position 2 "),
      );
    const dataset = await dual();
    const layout = toStoredLayout(dataset, CATALOG);
    expect(layout.decks.map((deck) => deck.id)).toContain("x");
    expect(layout.groups.map((entry) => entry.group.url)).toEqual([at("g"), at("h")]);
    expect(ids(dataset)).toEqual([
      { kind: "deck", deck: "a" },
      { kind: "group", group: "h", children: [{ kind: "deck", deck: "x" }] },
      { kind: "group", group: "g", children: [] },
    ]);
    const into = edited(dataset, {
      kind: "move",
      node: at("x"),
      to: { parent: at("g"), after: null },
    });
    expect(getUrlAll(getThing(into.dataset, at("g"))!, DCAT.dataset)).toEqual([at("x")]);
    const top = edited(dataset, {
      kind: "move",
      node: at("x"),
      to: { parent: null, after: at("g") },
    });
    expect(buildTree(toStoredLayout(top.dataset, CATALOG))).toEqual(top.after);
    // Its dcat:dataset links are no group's members: the deck it names stays where it is.
    const withA = await dual("; dcat:dataset <#a> ");
    const out = edited(withA, { kind: "move", node: at("a"), to: { parent: null, after: null } });
    expect(buildTree(toStoredLayout(out.dataset, CATALOG))).toEqual(out.after);
    // A deck's format is not a group's: one also typed as a group does not make the layout read-only.
    const typed = await document(rootTtl() + deckTtl("b", "; a sm:DeckGroup, dcat:Catalog "));
    expect(toStoredLayout(typed, CATALOG)).toMatchObject({ groups: [], readOnly: false });
  });

  it("lists no top-level groups without a catalog", async () => {
    expect(toStoredLayout(await document(deckTtl("a")), CATALOG)).toMatchObject({
      rootGroups: [],
      groups: [],
    });
  });
});

describe("withTreeChanges", () => {
  it("writes a new group in its format, published by the catalog's publisher, listed by the catalog, its members in order", async () => {
    const dataset = await document(rootTtl() + deckTtl("a") + deckTtl("b") + deckTtl("c"));
    const group = { url: at("group-1"), title: { sv: "Språk" } };
    const {
      dataset: written,
      subjects,
      after,
    } = edited(dataset, { kind: "combine", dragged: at("c"), target: at("a"), group });
    expect(subjects).toEqual([group.url, ROOT]);
    const thing = getThing(written, group.url)!;
    expect(getStringWithLocale(thing, DCTERMS.title, "sv")).toBe("Språk");
    expect(getStringWithLocale(thing, DCTERMS.description, "sv")).toBe("Kortleksgrupp: Språk.");
    expect(getUrl(thing, DCTERMS.publisher)).toBe(ME);
    expect(getUrlAll(thing, DCAT.dataset)).toEqual([at("a"), at("c")]);
    expect(getInteger(thing, SM.position)).toBe(0);
    expect(getUrlAll(getThing(written, ROOT)!, DCAT.catalog)).toEqual([group.url]);
    // The catalog still lists every deck.
    expect(getUrlAll(getThing(written, ROOT)!, DCAT.dataset)).toHaveLength(3);
    expect(getInteger(getThing(written, at("c"))!, SM.position)).toBe(1);
    expect(getInteger(getThing(written, at("b"))!, SM.position)).toBe(1);
    expect(buildTree(toStoredLayout(written, CATALOG))).toEqual(after);
  });

  it("renames a group, giving it the default description for its new name unless the user wrote one", async () => {
    const dataset = await document(
      rootTtl("; dcat:catalog <#group-x>, <#group-y>") +
        deckTtl("a") +
        deckTtl("b") +
        deckTtl("c") +
        groupTtl("group-x", "Old", "; dcat:dataset <#a>", "; sm:position 0 ") +
        `<#group-y> a sm:DeckGroup, dcat:Catalog ; sm:formatVersion 1 ; dcterms:title "Y"@en ;
          dcterms:description "Mine, all mine."@en ; dcterms:publisher <https://other.example/#me> ; dcat:dataset <#b> .\n`,
    );
    const first = edited(dataset, { kind: "rename", group: at("group-x"), title: { en: "New" } });
    expect(first.subjects).toEqual([at("group-x"), ROOT]);
    const x = getThing(first.dataset, at("group-x"))!;
    expect(getStringWithLocale(x, DCTERMS.description, "en")).toBe("Deck group: New.");
    expect(getUrlAll(x, DCAT.dataset)).toEqual([at("a")]);
    expect(getInteger(x, SM.position)).toBe(0);
    const y = getThing(
      edited(dataset, { kind: "rename", group: at("group-y"), title: { en: "Why" } }).dataset,
      at("group-y"),
    )!;
    expect(getStringWithLocale(y, DCTERMS.description, "en")).toBe("Mine, all mine.");
    // A group keeps its own publisher.
    expect(getUrl(y, DCTERMS.publisher)).toBe("https://other.example/#me");
    // A group without a position gets none from a rename.
    expect(getInteger(y, SM.position)).toBeNull();
  });

  it("reads a position too large to hold as none, on a group and a deck, and writes the group without it", async () => {
    const huge = "9".repeat(400);
    const dataset = await document(
      rootTtl("; dcat:catalog <#group-x>") +
        deckTtl("a", `; sm:position ${huge} `) +
        deckTtl("b", "; sm:position 9007199254740992 ") +
        deckTtl("c") +
        groupTtl("group-x", "X", "; dcat:dataset <#a>", `; sm:position ${huge} `),
    );
    const layout = toStoredLayout(dataset, CATALOG);
    expect(layout.groups[0]).not.toHaveProperty("position");
    expect([...layout.deckPositions]).toEqual([]);
    const renamed = edited(dataset, {
      kind: "rename",
      group: at("group-x"),
      title: { en: "Y" },
    }).dataset;
    expect(getInteger(getThing(renamed, at("group-x"))!, SM.position)).toBeNull();
  });

  it("drops a negative position, which the shape does not allow, when it writes the group", async () => {
    const dataset = await document(
      rootTtl("; dcat:catalog <#group-x>") +
        deckTtl("a") +
        deckTtl("b") +
        deckTtl("c") +
        groupTtl("group-x", "X", "; dcat:dataset <#a>", "; sm:position -1 "),
    );
    expect(toStoredLayout(dataset, CATALOG).groups[0]).not.toHaveProperty("position");
    const renamed = edited(dataset, {
      kind: "rename",
      group: at("group-x"),
      title: { en: "Y" },
    }).dataset;
    expect(getInteger(getThing(renamed, at("group-x"))!, SM.position)).toBeNull();
  });

  it("keeps a member link to a dataset or catalog it cannot read, or elsewhere, and drops one to what is gone", async () => {
    // The document's own URL (<>) is no node elsewhere: it is of this document, which describes nothing there.
    const dataset = await document(
      rootTtl(
        "; dcat:catalog <#group-x>, <#group-odd>, <#group-bare>, <#gone>, <>, <https://elsewhere.example/c#g>",
      ) +
        deckTtl("a") +
        deckTtl("b") +
        deckTtl("c") +
        groupTtl(
          "group-x",
          "X",
          `; dcat:dataset <#a>, <#broken>, <#gone-deck>, <#group-odd>, <>, <https://elsewhere.example/d#d> ;
           dcat:catalog <#b>, <#group-odd>, <#group-bare>, <#gone-group>, <>`,
        ) +
        // A deck that does not fit its shape, and groups that do not fit their own, one not even typed a catalog.
        `<#broken> a sm:Deck, dcat:Dataset .\n<#group-odd> a sm:DeckGroup, dcat:Catalog ; dcterms:title "Odd"@en .\n` +
        `<#group-bare> a sm:DeckGroup .\n`,
    );
    const { dataset: written } = edited(dataset, {
      kind: "rename",
      group: at("group-x"),
      title: { en: "Y" },
    });
    const x = getThing(written, at("group-x"))!;
    expect(getUrlAll(x, DCAT.dataset).sort()).toEqual(
      [at("a"), at("broken"), "https://elsewhere.example/d#d"].sort(),
    );
    expect(getUrlAll(x, DCAT.catalog)).toEqual([at("group-odd"), at("group-bare")]);
    // The catalog's list of groups is left alone until the top level changes.
    expect(getUrlAll(getThing(written, ROOT)!, DCAT.catalog)).toHaveLength(6);

    const removed = edited(dataset, { kind: "removeGroup", group: at("group-x") }).dataset;
    expect(getUrlAll(getThing(removed, ROOT)!, DCAT.catalog).sort()).toEqual(
      [at("group-odd"), at("group-bare"), "https://elsewhere.example/c#g"].sort(),
    );
    // The group that cannot be read is not written.
    expect(getThing(removed, at("group-odd"))).toEqual(getThing(dataset, at("group-odd")));
  });

  it("keeps a link that is no URL as it is, and arranges the rest around it", async () => {
    const odd = ["http://[x", "http://a:99999/x"];
    const dataset = await document(
      rootTtl("; dcat:catalog <#group-x>, <http://[x>, <http://a:99999/x>") +
        deckTtl("a") +
        deckTtl("b") +
        deckTtl("c") +
        groupTtl(
          "group-x",
          "X",
          "; dcat:dataset <#b>, <http://[x>, <http://a:99999/x> ; dcat:catalog <http://[x>",
        ),
    );
    expect(toStoredLayout(dataset, CATALOG).rootGroups).toEqual([at("group-x")]);
    expect(toStoredLayout(dataset, CATALOG).groups[0]!.decks).toEqual([at("b")]);
    const group = { url: at("group-2"), title: { en: "New" } };
    for (const edit of [
      { kind: "rename", group: at("group-x"), title: { en: "Y" } },
      { kind: "move", node: at("a"), to: { parent: at("group-x"), after: null } },
      { kind: "combine", dragged: at("a"), target: at("c"), group },
    ] satisfies DeckTreeEdit[]) {
      const { dataset: written } = edited(dataset, edit);
      const x = getThing(written, at("group-x"))!;
      expect(getUrlAll(x, DCAT.dataset)).toEqual(expect.arrayContaining([at("b"), ...odd]));
      expect(getUrlAll(x, DCAT.catalog)).toEqual(["http://[x"]);
      expect(getUrlAll(getThing(written, ROOT)!, DCAT.catalog)).toEqual(
        expect.arrayContaining([at("group-x"), ...odd]),
      );
    }
    const combined = edited(dataset, {
      kind: "combine",
      dragged: at("a"),
      target: at("c"),
      group,
    }).dataset;
    expect(getUrlAll(getThing(combined, ROOT)!, DCAT.catalog)).toEqual([
      at("group-2"),
      at("group-x"),
      ...odd,
    ]);
  });

  it("removes a group, its members taking its place, and moves a group, writing its position", async () => {
    const dataset = await document(
      rootTtl("; dcat:catalog <#group-x>") +
        deckTtl("a") +
        deckTtl("b") +
        deckTtl("c") +
        groupTtl("group-x", "X", "; dcat:dataset <#a>, <#b>", "; sm:position 0 "),
    );
    const removed = edited(dataset, { kind: "removeGroup", group: at("group-x") });
    expect(getThing(removed.dataset, at("group-x"))).toBeNull();
    expect(getUrlAll(getThing(removed.dataset, ROOT)!, DCAT.catalog)).toEqual([]);
    expect(removed.subjects).toEqual([ROOT]);
    expect(ids(removed.dataset)).toEqual([
      { kind: "deck", deck: "a" },
      { kind: "deck", deck: "b" },
      { kind: "deck", deck: "c" },
    ]);

    const moved = edited(dataset, {
      kind: "move",
      node: at("group-x"),
      to: { parent: null, after: at("c") },
    });
    expect(moved.subjects).toEqual([at("group-x"), ROOT]);
    expect(getInteger(getThing(moved.dataset, at("group-x"))!, SM.position)).toBe(1);
    expect(getUrlAll(getThing(moved.dataset, at("group-x"))!, DCAT.dataset)).toEqual([
      at("a"),
      at("b"),
    ]);
    expect(getInteger(getThing(moved.dataset, at("c"))!, SM.position)).toBe(0);
  });

  it("needs the catalog and its publisher, a URL, for a new group, and a URL the document does not have yet", async () => {
    const group = { url: at("group-1"), title: { en: "G" } };
    const combine: DeckTreeEdit = { kind: "combine", dragged: at("b"), target: at("a"), group };
    const withoutPublisher = await document(rootTtl("", "") + deckTtl("a") + deckTtl("b"));
    expect(() => edited(withoutPublisher, combine)).toThrow("Deck groups need the catalog");
    const oddPublisher = await document(
      rootTtl("", "dcterms:publisher <http://[x> ;") + deckTtl("a") + deckTtl("b"),
    );
    expect(() => edited(oddPublisher, combine)).toThrow("Deck groups need the catalog");
    const withoutCatalog = await document(deckTtl("a") + deckTtl("b"));
    expect(() => edited(withoutCatalog, combine)).toThrow("Deck groups need the catalog");
    const taken = await document(
      rootTtl() + deckTtl("a") + deckTtl("b") + `<#group-1> dcterms:title "Something else" .\n`,
    );
    expect(() => edited(taken, combine)).toThrow("already in the catalog document");
  });

  it("needs the catalog only to list a group at the top level", async () => {
    const dataset = await document(
      deckTtl("a") +
        deckTtl("b") +
        groupTtl("group-x", "X", "; dcat:dataset <#a>", "; sm:position 0 "),
    );
    expect(() =>
      edited(dataset, { kind: "move", node: at("group-x"), to: { parent: null, after: at("b") } }),
    ).toThrow("Deck groups need the catalog");
    // Decks alone are arranged without one, and nothing is checked: a deck's position is no shape's.
    const decks = await document(deckTtl("a") + deckTtl("b"));
    const moved = edited(decks, { kind: "move", node: at("b"), to: { parent: null, after: null } });
    expect(moved.subjects).toEqual([]);
    expect(getInteger(getThing(moved.dataset, at("b"))!, SM.position)).toBe(0);
  });

  it("writes a rearrangement of many groups and decks in time that grows with them, not with their square", async () => {
    // A catalog of `count` groups and as many decks, none with a position:
    // moving the first group to the end numbers every one of them. Setting
    // each by itself would copy the whole document at each.
    const catalog = (count: number) => {
      const groups = Array.from({ length: count }, (_, i) => `g${i}`);
      const decks = Array.from({ length: count }, (_, i) => `d${i}`);
      return document(
        `<#catalog> a dcat:Catalog ; dcterms:title "Main" ; dcterms:description "My decks." ;
  dcterms:publisher <${ME}> ; dcat:dataset ${decks.map((id) => `<#${id}>`).join(", ")} ;
  dcat:catalog ${groups.map((id) => `<#${id}>`).join(", ")} .\n` +
          decks.map((id) => deckTtl(id)).join("") +
          groups.map((id) => groupTtl(id, id, "")).join(""),
      );
    };
    const size = 150;
    const times = 8;
    const datasets = new Map([
      [size, await catalog(size)],
      [size * times, await catalog(size * times)],
    ]);
    const ratio = growth(
      (count) => {
        const dataset = datasets.get(count)!;
        const stored = toStoredLayout(dataset, CATALOG);
        const after = applyDeckTreeEdit(buildTree(stored), {
          kind: "move",
          node: at("g0"),
          to: { parent: null, after: at(`g${count - 1}`) },
        });
        const changes = treeChanges(stored, after);
        expect(changes.positions.size).toBe(2 * count);
        return () => withTreeChanges(dataset, CATALOG, changes);
      },
      size,
      times,
      4,
    );
    expect(ratio).toBeLessThan(4);
  });
});

describe("withNewDeckPlaced", () => {
  const created = (time: string) =>
    `; dcterms:created "${time}"^^<http://www.w3.org/2001/XMLSchema#dateTime> `;
  const position = (dataset: Dataset, id: string) =>
    getInteger(getThing(dataset, at(id))!, SM.position);

  it("numbers the top level as it shows, the new deck last, when a member has no position", async () => {
    const dataset = await document(
      rootTtl("; dcat:catalog <#group-x>") +
        deckTtl("a", created("2026-10-06T10:02:00Z")) +
        deckTtl("b", created("2026-10-06T10:03:00Z")) +
        deckTtl("c", created("2026-10-06T10:01:00Z")) +
        deckTtl("new", created("2026-10-06T10:04:00Z")) +
        groupTtl("group-x", "X", ""),
    );
    const placed = withNewDeckPlaced(dataset, CATALOG, at("new"));
    expect(["c", "a", "b", "group-x", "new"].map((id) => position(placed.dataset, id))).toEqual([
      0, 1, 2, 3, 4,
    ]);
    expect(placed.subjects).toEqual([at("group-x"), ROOT]);
    expect(
      ids(placed.dataset).map((node: { deck?: string; group?: string }) => node.deck ?? node.group),
    ).toEqual(["c", "a", "b", "group-x", "new"]);
  });

  it("gives the new deck the position after the highest when every member has one, and writes no other", async () => {
    const dataset = await document(
      rootTtl() +
        deckTtl("a", "; sm:position 3 ") +
        deckTtl("b", "; sm:position 5 ") +
        deckTtl("new"),
    );
    const placed = withNewDeckPlaced(dataset, CATALOG, at("new"));
    expect(["a", "b", "new"].map((id) => position(placed.dataset, id))).toEqual([3, 5, 6]);
    expect(placed.subjects).toEqual([ROOT]);
  });

  it("leaves a level it may not write as it is: a group in a newer format, or a member a newer version wrote", async () => {
    const newerGroup = await document(
      rootTtl() + deckTtl("a") + deckTtl("new") + groupTtl("group-x", "X", "", "", 2),
    );
    expect(withNewDeckPlaced(newerGroup, CATALOG, at("new"))).toEqual({
      dataset: newerGroup,
      subjects: [],
    });
    const newerDeck = await document(
      rootTtl() +
        deckTtl("a").replace("sm:formatVersion 6", "sm:formatVersion 99") +
        deckTtl("new"),
    );
    expect(withNewDeckPlaced(newerDeck, CATALOG, at("new"))).toEqual({
      dataset: newerDeck,
      subjects: [],
    });
  });
});
