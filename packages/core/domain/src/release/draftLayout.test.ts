// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { HASHED_CHARACTERS } from "../pathKeys.ts";
import { growth } from "../testing/growth.ts";
import { card, courseDraft, DRAFT, link, of } from "../testing/releaseDraft.ts";
import {
  applyDraftChanges,
  canonical,
  type DraftChange,
  isRefusal,
  type ReleaseDraft,
} from "./releaseDraft.ts";
import {
  cardsDocumentOf,
  changedDocuments,
  chapterDocumentOf,
  byDraftPlace,
  type DraftDocument,
  draftContainerOf,
  draftDocuments,
  draftDocumentUrl,
  draftIriOf,
  draftNameFor,
  longestDraftUrlFor,
  draftPlaceOf,
  draftSummaryOf,
  draftsContainerOf,
  draftUrlOf,
  isDraftDocumentName,
  isDraftShaped,
  unreadableDraftSummary,
} from "./draftLayout.ts";

const INSTANCE = "https://pod.example/solid-memo/main/";
const CONTAINER = `${INSTANCE}drafts/solid/v2/`;

describe("where a draft is kept", () => {
  it("is a container of the instance's drafts, by name and version", () => {
    expect(draftsContainerOf(INSTANCE.slice(0, -1))).toBe(`${INSTANCE}drafts/`);
    expect(draftUrlOf(INSTANCE, "solid", 2)).toBe(DRAFT);
    expect(draftContainerOf(DRAFT)).toBe(CONTAINER);
    expect(draftPlaceOf(DRAFT)).toEqual({ instanceUrl: INSTANCE, name: "solid", version: 2 });
    expect(draftPlaceOf(`${INSTANCE}catalog.ttl`)).toBeNull();
    expect(draftPlaceOf(`${INSTANCE}drafts/solid/v0/release.ttl`)).toBeNull();
    expect(draftPlaceOf(`${INSTANCE}drafts/solid/v9007199254740991/release.ttl`)).toMatchObject({
      version: Number.MAX_SAFE_INTEGER,
    });
    // A version too large for a safe integer would name another draft (`v1e+23`).
    for (const version of ["9007199254740993", "100000000000000000000000"])
      expect(draftPlaceOf(`${INSTANCE}drafts/solid/v${version}/release.ttl`), version).toBeNull();
  });

  it("is no draft at an address a request would send elsewhere", () => {
    for (const name of [".", "..", "%2e", "%2e%2e", "%2E%2E", ".%2E", "%2e.", "a%2Fb", "a%5cb"]) {
      expect(draftPlaceOf(`${INSTANCE}drafts/${name}/v1/release.ttl`), name).toBeNull();
    }
    expect(draftPlaceOf(`${INSTANCE}x/../drafts/solid/v1/release.ttl`)).toBeNull();
    expect(draftPlaceOf(`${INSTANCE}drafts/a?b/v1/release.ttl`)).toBeNull();
    expect(draftPlaceOf(`${INSTANCE}drafts/..;/v1/release.ttl`)).toBeNull();
    // Another spelling of the instance's address is its, as written.
    expect(draftPlaceOf("https://pod.example/kortlekar-å/drafts/solid/v1/release.ttl")).toEqual({
      instanceUrl: "https://pod.example/kortlekar-å/",
      name: "solid",
      version: 1,
    });
    expect(
      draftPlaceOf("HTTPS://Pod.example:443/solid-memo/main/drafts/solid/v1/release.ttl"),
    ).toMatchObject({ name: "solid", version: 1 });
  });

  it("is a draft only by a name draftNameFor gives, though shaped as one by any name", () => {
    for (const name of ["solid", "a", "my-deck-2", draftNameFor("Ünïcode Déck!", [])]) {
      expect(draftPlaceOf(`${INSTANCE}drafts/${name}/v1/release.ttl`), name).toMatchObject({
        name,
      });
    }
    for (const name of ["Solid", "SOLID", "my--deck", "-solid", "solid-", "my_deck", "s%6Flid"]) {
      const url = `${INSTANCE}drafts/${name}/v1/release.ttl`;
      expect(draftPlaceOf(url), name).toBeNull();
      expect(isDraftShaped(url), name).toBe(true);
    }
    expect(isDraftShaped(`${INSTANCE}drafts/../v1/release.ttl`)).toBe(false);
    expect(isDraftShaped(`${INSTANCE}catalog.ttl`)).toBe(false);
  });

  it("has a release document, a cards document and one per chapter", () => {
    expect(chapterDocumentOf(DRAFT, "ch-a")).toBe(`${CONTAINER}chapter-ch-a.ttl`);
    expect(cardsDocumentOf(DRAFT)).toBe(`${CONTAINER}cards.ttl`);
    expect(draftDocumentUrl(DRAFT, { kind: "release" })).toBe(DRAFT);
    expect(draftDocumentUrl(DRAFT, { kind: "cards" })).toBe(`${CONTAINER}cards.ttl`);
    expect(draftDocumentUrl(DRAFT, { kind: "chapter", chapter: "ch-a" })).toBe(
      `${CONTAINER}chapter-ch-a.ttl`,
    );
    for (const name of ["release.ttl", "cards.ttl", "chapter-ch-a.ttl"])
      expect(isDraftDocumentName(name)).toBe(true);
    for (const name of ["notes.ttl", "chapter-.ttl", "chapter-ch-a.ttl.acl", "release.ttl.meta"])
      expect(isDraftDocumentName(name)).toBe(false);
  });
});

describe("draftDocuments", () => {
  it("keeps a chapter with its steps, the cards they ask and their distractors; the rest in the cards or release document", () => {
    const draft = courseDraft();
    const places = draftDocuments({
      ...draft,
      triples: [
        ...draft.triples,
        link(of("q-a-1a"), "https://other.example/says", "https://other.example/x"),
        {
          subject: of("compilation"),
          predicate: "https://other.example/checksum",
          object: { kind: "blank", value: "b0" },
        },
        {
          subject: "_:b0",
          predicate: "https://other.example/inner",
          object: { kind: "blank", value: "b1" },
        },
        {
          subject: "_:b1",
          predicate: "https://other.example/value",
          object: { kind: "iri", value: "https://other.example/v" },
        },
        {
          subject: of("q-loose"),
          predicate: "https://other.example/blank",
          object: { kind: "blank", value: "b2" },
        },
        {
          subject: "_:b2",
          predicate: "https://other.example/value",
          object: { kind: "iri", value: "https://other.example/v" },
        },
        {
          subject: "_:b3",
          predicate: "https://other.example/loop",
          object: { kind: "blank", value: "b4" },
        },
        {
          subject: "_:b4",
          predicate: "https://other.example/loop",
          object: { kind: "blank", value: "b3" },
        },
      ],
    });
    const a = { kind: "chapter", chapter: "ch-a" };
    expect(places.get(DRAFT)).toEqual({ kind: "release" });
    expect(places.get(of("ch-a"))).toEqual(a);
    expect(places.get(of("ch-b"))).toEqual({ kind: "chapter", chapter: "ch-b" });
    expect(places.get(of("ch-a-1"))).toEqual(a);
    for (const id of ["q-a-1a", "q-a-2a", "q-a-r01", "q-a-1a-d1", "q-a-1a-d2"])
      expect(places.get(of(id))).toEqual(a);
    expect(places.get(of("q-loose"))).toEqual({ kind: "cards" });
    expect(places.get(of("compilation"))).toEqual({ kind: "release" });
    expect(places.get("https://source.example/")).toEqual({ kind: "release" });
    expect(places.get("_:b1")).toEqual({ kind: "release" });
    expect(places.get("_:b2")).toEqual({ kind: "cards" });
    expect(places.get("_:b3")).toEqual({ kind: "release" });
  });

  it("keeps a step of no chapter the draft has, and a distractor no card names, where they can be", () => {
    const draft = courseDraft();
    const places = draftDocuments({
      ...draft,
      steps: [
        ...draft.steps,
        { id: "loose", data: { checkedBy: [of("q-loose")] } },
        { id: "lost", data: { chapter: of("ch-gone"), checkedBy: [] } },
      ],
      cards: [...draft.cards, { id: "q-x", data: card("x", { distractor: [of("q-a-1a-d1")] }) }],
      distractors: [...draft.distractors, { id: "orphan", data: { text: { en: "O" } } }],
    });
    expect(places.get(of("loose"))).toEqual({ kind: "release" });
    expect(places.get(of("lost"))).toEqual({ kind: "release" });
    expect(places.get(of("q-loose"))).toEqual({ kind: "release" });
    expect(places.get(of("orphan"))).toEqual({ kind: "cards" });
    // A distractor two cards name stays with the first.
    expect(places.get(of("q-a-1a-d1"))).toEqual({ kind: "chapter", chapter: "ch-a" });
  });

  it("places a long chain of blank nodes, its deepest statements first, with the subject that names it", () => {
    const draft = courseDraft();
    const depth = 20_000;
    const chain = Array.from({ length: depth }, (_, n) => ({
      subject: n === 0 ? of("q-a-1a") : `_:b${n - 1}`,
      predicate: "https://other.example/next",
      object: { kind: "blank" as const, value: `b${n}` },
    })).reverse();
    const places = draftDocuments({ ...draft, triples: [...chain, ...draft.triples] });
    const a = { kind: "chapter", chapter: "ch-a" };
    expect(places.get("_:b0")).toEqual(a);
    expect(places.get(`_:b${depth - 2}`)).toEqual(a);
  });
});

describe("draftNameFor", () => {
  it("is the title as letters, digits and dashes, unlike any taken", () => {
    expect(draftNameFor("Solid: Fundamentals", [])).toBe("solid-fundamentals");
    expect(draftNameFor("Huvudstäder", ["huvudstader", "huvudstader-2"])).toBe("huvudstader-3");
    expect(draftNameFor("¿?", [])).toBe("draft");
  });
});

describe("longestDraftUrlFor", () => {
  it("is longer than the URL of any name draftNameFor gives the title", () => {
    const instance = "https://pod.example/solid-memo/main/";
    const taken = Array.from({ length: 98 }, (_, n) => `solid-${n + 2}`);
    const named = draftUrlOf(instance, draftNameFor("solid", ["solid", ...taken]), 2);
    expect(named).toBe(`${instance}drafts/solid-100/v2/release.ttl`);
    const longest = longestDraftUrlFor(instance, "solid", 2);
    expect(longest).toBe(`${instance}drafts/solid-${Number.MAX_SAFE_INTEGER}/v2/release.ttl`);
    expect(longest.length).toBeGreaterThan(named.length);
    expect(longestDraftUrlFor(instance, "¿?", 1)).toContain("/drafts/draft-");
  });
});

describe("changedDocuments", () => {
  const draft = courseDraft();
  const after = (...changes: Parameters<typeof applyDraftChanges>[1]) =>
    applyDraftChanges(draft, changes) as ReleaseDraft;

  it("names the one document a chapter's text is in", () => {
    expect(
      changedDocuments(
        draft,
        after({ kind: "editChapter", id: "ch-b", text: { title: { en: "Bee" } } }),
      ),
    ).toEqual([chapterDocumentOf(DRAFT, "ch-b")]);
    expect(
      changedDocuments(draft, after({ kind: "setMeta", meta: { title: { en: "Solid!" } } })),
    ).toEqual([DRAFT]);
    expect(
      changedDocuments(draft, after({ kind: "setAgent", id: "ada", agent: { name: "Ada" } })),
    ).toEqual([DRAFT]);
    expect(changedDocuments(draft, draft)).toEqual([]);
    // The same text again, its fields in another order: no change.
    expect(
      changedDocuments(
        draft,
        after({ kind: "editChapter", id: "ch-a", text: { title: { en: "A" } } }),
      ),
    ).toEqual([]);
  });

  it("names every document a move writes, one it empties or makes among them", () => {
    expect(
      changedDocuments(draft, after({ kind: "moveChapter", id: "ch-b", to: 0 })).sort(),
    ).toEqual([chapterDocumentOf(DRAFT, "ch-a"), chapterDocumentOf(DRAFT, "ch-b")].sort());
    // The loose card goes from the cards document to the chapter's.
    expect(
      changedDocuments(
        draft,
        after({ kind: "addQuestion", card: "q-loose", place: { kind: "step", step: "ch-a-1" } }),
      ).sort(),
    ).toEqual([cardsDocumentOf(DRAFT), chapterDocumentOf(DRAFT, "ch-a")].sort());
    expect(changedDocuments(draft, after({ kind: "addChapter", id: "ch-c" }))).toEqual([
      chapterDocumentOf(DRAFT, "ch-c"),
    ]);
  });

  it("names the one document a change writes among many statements, in time that grows with them", () => {
    const many = (count: number) => {
      const foreign = {
        ...draft,
        triples: [
          ...draft.triples,
          ...Array.from({ length: count }, (_, n) =>
            link(
              `https://other.example/s${n}`,
              "https://other.example/p",
              "https://other.example/o",
            ),
          ),
        ],
      };
      const more = {
        ...foreign,
        triples: [
          ...foreign.triples,
          link(of("q-loose"), "https://other.example/p", "https://other.example/o"),
        ],
      };
      return [foreign, more] as const;
    };
    const [foreign, more] = many(100);
    expect(changedDocuments(foreign, more)).toEqual([cardsDocumentOf(DRAFT)]);
    // Eight times the statements take about as long as an eighth of them
    // eight times over; laying each out by copying its document's
    // contents would take eight times as long.
    const ratio = growth(
      (count) => {
        const [before, after] = many(count);
        return () => changedDocuments(before, after);
      },
      3_000,
      8,
      4,
    );
    expect(ratio).toBeLessThan(4);
  });

  it("names the document of a chapter whose many steps are longer than V8 hashes, in time that grows with them", () => {
    // A control character is one character of a term but six of its
    // JSON, so each step's record is past the bound while its theory is
    // well within the bound on a term. The steps' ids, alike but for
    // their end, make records of one length slow to tell apart.
    const theory = "\u0001".repeat(Math.ceil(HASHED_CHARACTERS / 6));
    const prefix = "s".repeat(14_000);
    const course = courseDraft();
    const many = (count: number) => {
      const before = {
        ...course,
        steps: Array.from({ length: count }, (_, n) => ({
          id: `${prefix}${String(n).padStart(6, "0")}`,
          data: {
            theory: { en: theory },
            chapter: of("ch-a"),
            position: (n + 1) * 10,
            checkedBy: [],
          },
        })),
      } as ReleaseDraft;
      const after = applyDraftChanges(before, [
        { kind: "moveStep", id: before.steps[0]!.id, chapter: "ch-a", to: count },
      ]) as ReleaseDraft;
      return [before, after] as const;
    };
    const [before, after] = many(3);
    const { id, data } = before.steps[0]!;
    expect(canonical(["steps", id, data]).length).toBeGreaterThan(HASHED_CHARACTERS);
    expect(changedDocuments(before, after)).toEqual([chapterDocumentOf(DRAFT, "ch-a")]);
    // Eight times the steps, each renumbered, take about as long as an
    // eighth of them eight times over; counted by their whole records,
    // many of one length, they took many times as long.
    const ratio = growth(
      (count) => {
        const [was, now] = many(count);
        return () => changedDocuments(was, now);
      },
      250,
      8,
      4,
    );
    expect(ratio).toBeLessThan(4);
  }, 180_000);
});

describe("changedDocuments, against the whole draft laid out", () => {
  /** What changedDocuments once did per keystroke: every record and statement of both drafts, put where draftDocuments says. */
  function wholeContents(draft: ReleaseDraft): Map<string, string[]> {
    const places = draftDocuments(draft);
    const contents = new Map<string, string[]>();
    const put = (place: DraftDocument, value: unknown) => {
      const url = draftDocumentUrl(draft.url, place);
      contents.set(url, [...(contents.get(url) ?? []), canonical(value)]);
    };
    put({ kind: "release" }, [draft.course, draft.root]);
    for (const list of ["agents", "distributions"] as const)
      for (const node of draft[list]) put({ kind: "release" }, [list, node.id, node.data]);
    for (const list of ["chapters", "steps", "cards", "distractors"] as const)
      for (const node of draft[list] as readonly { id: string; data: unknown }[])
        put(places.get(of(node.id))!, [list, node.id, node.data]);
    for (const triple of draft.triples) put(places.get(triple.subject)!, triple);
    return contents;
  }
  function wholeChange(before: ReleaseDraft, after: ReleaseDraft): string[] {
    const was = wholeContents(before);
    const now = wholeContents(after);
    const same = (a: string[] = [], b: string[] = []) =>
      JSON.stringify(a.sort()) === JSON.stringify(b.sort());
    return [...new Set([...was.keys(), ...now.keys()])]
      .filter((url) => !same(was.get(url), now.get(url)))
      .sort();
  }

  const base = courseDraft();
  const blankLink = (subject: string, value: string) => ({
    subject,
    predicate: "https://other.example/has",
    object: { kind: "blank" as const, value },
  });
  // The loose card names a blank node, which names another.
  const draft: ReleaseDraft = {
    ...base,
    triples: [
      ...base.triples,
      blankLink(of("q-loose"), "b0"),
      blankLink("_:b0", "b1"),
      link("_:b1", "https://other.example/is", "https://other.example/v"),
    ],
  };
  const changes: DraftChange[] = [
    { kind: "setMeta", meta: { title: { en: "Solid!" } } },
    { kind: "setMeta", meta: { title: { en: "Solid" } } },
    { kind: "setAgent", id: "ada", agent: { name: "Ada" } },
    { kind: "addChapter", id: "ch-c", at: 0 },
    { kind: "editChapter", id: "ch-a", text: { title: { en: "Aa" } } },
    { kind: "editChapter", id: "ch-a", text: { title: { en: "A" } } },
    { kind: "moveChapter", id: "ch-b", to: 0 },
    { kind: "addStep", id: "ch-b-1", chapter: "ch-b" },
    { kind: "editStep", id: "ch-a-1", text: { theory: { en: "Uno" } } },
    { kind: "moveStep", id: "ch-a-2", chapter: "ch-b", to: 0 },
    { kind: "addCard", id: "q-new", card: { front: { en: "new" }, back: { en: "new!" } } },
    { kind: "editCard", id: "q-loose", card: { front: { en: "lost" }, back: { en: "lost!" } } },
    { kind: "addQuestion", card: "q-loose", place: { kind: "review", chapter: "ch-b" } },
    { kind: "moveQuestion", card: "q-a-1a", place: null },
    { kind: "moveQuestion", card: "q-a-1a", place: { kind: "step", step: "ch-a-2" } },
    {
      kind: "addDistractor",
      card: "q-loose",
      id: "q-loose-d1",
      distractor: { text: { en: "No" } },
    },
    { kind: "editDistractor", id: "q-a-1a-d2", distractor: { text: { en: "No 2" } } },
    { kind: "retire", of: "chapter", id: "ch-a" },
    { kind: "delete", of: "card", id: "q-loose" },
    { kind: "delete", of: "chapter", id: "ch-a" },
  ];

  it("names the documents a layout of the whole draft would, for each kind of change", () => {
    for (const change of changes) {
      const after = applyDraftChanges(draft, [change]);
      if (isRefusal(after)) throw new Error(`${change.kind} refused: ${after.refused}`);
      expect(changedDocuments(draft, after).sort(), JSON.stringify(change)).toEqual(
        wholeChange(draft, after),
      );
    }
    // The agent added, then gone again: no document changes.
    const ada = applyDraftChanges(draft, [changes[2]!]) as ReleaseDraft;
    const gone = applyDraftChanges(ada, [{ kind: "setAgent", id: "ada", agent: null }]);
    expect(changedDocuments(ada, gone as ReleaseDraft)).toEqual([DRAFT]);
    expect(changedDocuments(draft, gone as ReleaseDraft)).toEqual([]);
    // A list made anew, its items the same: no document changes.
    expect(changedDocuments(draft, { ...draft, cards: [...draft.cards] })).toEqual([]);
    // Statements made anew, the same: no document changes.
    expect(
      changedDocuments(draft, {
        ...draft,
        triples: draft.triples.map((triple) => ({ ...triple })),
      }),
    ).toEqual([]);
    // Statements moved, not changed: their documents don't change.
    expect(
      changedDocuments(draft, { ...draft, triples: [...draft.triples].reverse() }).sort(),
    ).toEqual(wholeChange(draft, { ...draft, triples: [...draft.triples].reverse() }));
    // The loose card's blank nodes go with it into the chapter that asks it.
    const asked = applyDraftChanges(draft, [changes[12]!]) as ReleaseDraft;
    expect(draftDocuments(asked).get("_:b1")).toEqual({ kind: "chapter", chapter: "ch-b" });
    expect(changedDocuments(draft, asked).sort()).toEqual(
      [cardsDocumentOf(DRAFT), chapterDocumentOf(DRAFT, "ch-b")].sort(),
    );
  });

  it("looks only into what a keystroke changed, however large the draft", () => {
    // Each record counts the times it is read whole, as a comparison reads it.
    let read = 0;
    const counted = <T extends object>(data: T): T => ({
      ...data,
      toJSON() {
        read++;
        return data;
      },
    });
    const cards = Array.from({ length: 1_000 }, (_, n) => ({
      id: `q-${n}`,
      data: counted(card(`${n}`)),
    }));
    const large: ReleaseDraft = { ...draft, cards: [...draft.cards, ...cards] };
    let before = large;
    for (const change of [
      { kind: "setMeta", meta: { title: { en: "S" } } },
      { kind: "setMeta", meta: { title: { en: "So" } } },
      { kind: "editChapter", id: "ch-a", text: { title: { en: "A1" } } },
      { kind: "editStep", id: "ch-a-1", text: { theory: { en: "One1" } } },
      { kind: "editCard", id: "q-loose", card: { front: { en: "l" }, back: { en: "l!" } } },
      { kind: "editDistractor", id: "q-a-1a-d1", distractor: { text: { en: "N" } } },
    ] as DraftChange[]) {
      const after = applyDraftChanges(before, [change]) as ReleaseDraft;
      expect(changedDocuments(before, after), change.kind).toHaveLength(1);
      before = after;
    }
    expect(read).toBe(0);
    // A change of the layout reads only the records it moves.
    const moved = applyDraftChanges(before, [
      { kind: "addQuestion", card: "q-7", place: { kind: "step", step: "ch-a-1" } },
    ]) as ReleaseDraft;
    expect(changedDocuments(before, moved).sort()).toEqual(
      [cardsDocumentOf(DRAFT), chapterDocumentOf(DRAFT, "ch-a")].sort(),
    );
    expect(read).toBe(2);
  });
});

describe("a draft's summary", () => {
  it("says where it is and what its release document says of it", () => {
    const draft = courseDraft();
    expect(draftSummaryOf(draft)).toEqual({
      url: DRAFT,
      instanceUrl: INSTANCE,
      name: "solid",
      version: 2,
      readable: true,
      title: { en: "Solid" },
      course: true,
    });
    const released = {
      ...draft,
      root: { ...draft.root, title: undefined, releasedAs: "https://pod.example/r.ttl" },
    };
    expect(draftSummaryOf(released)).toMatchObject({
      title: {},
      releasedAs: "https://pod.example/r.ttl",
    });
    expect(draftSummaryOf({ ...draft, url: `${INSTANCE}elsewhere.ttl` })).toBeNull();
  });

  it("says only where a draft is whose release document could not be read", () => {
    expect(
      unreadableDraftSummary(DRAFT, { instanceUrl: INSTANCE, name: "solid", version: 2 }),
    ).toEqual({
      url: DRAFT,
      instanceUrl: INSTANCE,
      name: "solid",
      version: 2,
      readable: false,
      title: {},
      course: false,
    });
  });
});

describe("byDraftPlace", () => {
  const at = (name: string, version: number, instanceUrl = INSTANCE) =>
    unreadableDraftSummary(draftUrlOf(instanceUrl, name, version), { instanceUrl, name, version });

  it("lists drafts by name, then by version as a number, whatever order they come in", () => {
    const listed = [at("solid", 10), at("capitals", 1), at("solid", 2), at("solid-2", 1)];
    expect(listed.sort(byDraftPlace).map(({ name, version }) => `${name} ${version}`)).toEqual([
      "capitals 1",
      "solid 2",
      "solid 10",
      "solid-2 1",
    ]);
  });

  it("orders two drafts of one name and version by URL, and finds a draft equal to itself", () => {
    const other = at("solid", 2, "https://pod.example/solid-memo/other/");
    expect(byDraftPlace(other, at("solid", 2))).toBeGreaterThan(0);
    expect(byDraftPlace(at("solid", 2), other)).toBeLessThan(0);
    expect(byDraftPlace(at("solid", 2), at("solid", 2))).toBe(0);
  });
});

describe("draftIriOf", () => {
  const iriOf = draftIriOf(CONTAINER, DRAFT);

  it("names a fragment of any of the draft's documents as one of its release document", () => {
    expect(iriOf(`${CONTAINER}chapter-ch-a.ttl#q1`)).toBe(of("q1"));
    expect(iriOf(`${CONTAINER}cards.ttl#q2`)).toBe(of("q2"));
    expect(iriOf(`${CONTAINER}cards.ttl`)).toBe(DRAFT);
    expect(iriOf(DRAFT)).toBe(DRAFT);
  });

  it("leaves any other IRI as it is", () => {
    expect(iriOf(`${CONTAINER}notes.ttl#x`)).toBe(`${CONTAINER}notes.ttl#x`);
    expect(iriOf("https://elsewhere.example/#x")).toBe("https://elsewhere.example/#x");
  });
});
