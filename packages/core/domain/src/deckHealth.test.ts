// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { describe, expect, it, vi } from "vitest";
import { SM } from "@solid-memo/vocab/vocab.generated";
import { agentUrlOf } from "./agentRecord";
import { LONG_AGENTS } from "./testing/longAgents";
import { distributionUrlOf } from "./dcat";
import type { Card, Deck } from "./deck";
import {
  cardMarkdownProblems,
  cardSpotsOf,
  deckHealth,
  deckOfSubjectsIn,
  deckReport,
  duplicateCardsOf,
  healthProblemCount,
  MARKDOWN_DECK_LIMIT,
  unstatedSides,
  withDeckReport,
  type DeckTextCheck,
} from "./deckHealth";
import { MARKDOWN_TEXT_LIMIT } from "./release/markdownFields";
import { growth } from "./testing/growth";
import {
  deckSetAside,
  summarize,
  withUnclaimed,
  type DocumentReport,
  type Violation,
} from "./validation";

const CATALOG = "https://pod.example/a/catalog.ttl";
const CARDS = "https://pod.example/a/decks/d.ttl";
const REVIEWS = "https://pod.example/a/reviews/d.ttl";
const deck: Deck = {
  id: "deck-1",
  url: `${CATALOG}#deck-1`,
  title: { en: "Capitals" },
  cardsDocumentUrl: CARDS,
  reviewsDocumentUrl: REVIEWS,
  createdAt: "",
  formatVersion: 3,
  direction: "front-to-back",
  authors: ["Ada"],
  description: { en: "Capitals." },
};

function card(id: string, extra: Partial<Card> = {}): Card {
  return {
    id,
    url: `${CARDS}#${id}`,
    front: { en: id },
    back: { sv: id },
    createdAt: "2026-10-01T10:00:00.000Z",
    formatVersion: 5,
    ...extra,
  };
}

const violation: Violation = {
  message: { en: "Wrong." },
  severity: "violation",
  constraint: "MinCount",
};
const checked = (url: string, violations: Violation[] = [violation]) => ({
  url,
  status: "checked" as const,
  shape: "card" as const,
  version: 5,
  violations,
});
const document = (url: string, subjects: DocumentReport["subjects"]): DocumentReport => ({
  url,
  status: "checked",
  subjects,
});

/** A check that finds "link" in any text holding "[", saying the rule it was held to. */
const text: DeckTextCheck<{ code: string; rule: string }> = {
  plain: (value) => value.replace(/\*/g, ""),
  check: (value, rule) => (value.includes("[") ? [{ code: "link", rule }] : []),
};

describe("deckReport", () => {
  it("keeps the deck's entry, distribution and authors in the catalog, and its cards and reviews documents", () => {
    const report = summarize("https://pod.example/a/", [
      document(CATALOG, [
        checked(deck.url),
        checked(distributionUrlOf(deck.url)),
        checked(`${CATALOG}#deck-2`),
        checked(distributionUrlOf(`${CATALOG}#deck-2`)),
        checked(agentUrlOf(deck.url, "Ada")),
      ]),
      document(CARDS, [checked(`${CARDS}#c1`)]),
      document(REVIEWS, [checked(`${REVIEWS}#c1`, [])]),
      document("https://pod.example/a/decks/other.ttl", [
        checked("https://pod.example/a/decks/other.ttl#c1"),
      ]),
    ]);
    const scoped = deckReport(report, deck);
    expect(
      scoped.documents.map((each) => [each.url, each.subjects.map((subject) => subject.url)]),
    ).toEqual([
      [CATALOG, [deck.url, distributionUrlOf(deck.url), agentUrlOf(deck.url, "Ada")]],
      [CARDS, [`${CARDS}#c1`]],
      [REVIEWS, [`${REVIEWS}#c1`]],
    ]);
    expect(scoped.violationCount).toBe(4);
    expect(scoped.instanceUrl).toBe("https://pod.example/a/");
  });
});

describe("deckReport with agent URLs longer than any term", () => {
  it.each(LONG_AGENTS)(
    "takes time that grows with the authors, not their square, with $variant (GHSA-4mgg-5xpp-3jx5)",
    {
      timeout: 180_000,
    },
    ({ subject, authors }) => {
      const ratio = growth(
        (count) => {
          const long = { ...deck, url: subject, authors: authors(count) };
          const report = { instanceUrl: "https://pod.example/", documents: [] } as never;
          return () => deckReport(report, long);
        },
        250,
        8,
        4,
      );
      expect(ratio).toBeLessThan(4);
    },
  );
});

describe("withDeckReport", () => {
  const OTHER = "https://pod.example/a/decks/other.ttl";
  const report = summarize("https://pod.example/a/", [
    document(CATALOG, [checked(deck.url), checked(`${CATALOG}#deck-2`)]),
    document(CARDS, [checked(`${CARDS}#c1`)]),
    document(REVIEWS, [checked(`${REVIEWS}#c1`)]),
    document(OTHER, [checked(`${OTHER}#c1`)]),
  ]);

  it("puts what a later check of the deck found in place of what the instance's check found of it, where it was", () => {
    const part = summarize("https://pod.example/a/", [
      document(CATALOG, [checked(deck.url, [])]),
      document(CARDS, []),
      document(REVIEWS, [checked(`${REVIEWS}#c1`, [])]),
    ]);
    const merged = withDeckReport(report, deck, part);
    expect(
      merged.documents.map((each) => [each.url, each.subjects.map((subject) => subject.url)]),
    ).toEqual([
      [CATALOG, [`${CATALOG}#deck-2`, deck.url]],
      [CARDS, []],
      [REVIEWS, [`${REVIEWS}#c1`]],
      [OTHER, [`${OTHER}#c1`]],
    ]);
    expect(merged.violationCount).toBe(2);
    expect(deckReport(merged, deck).conforms).toBe(true);
  });

  it("drops the deck's results in the catalog when the later check found it unchanged, so with no subjects", () => {
    const part = summarize("https://pod.example/a/", [
      document(CATALOG, []),
      document(CARDS, []),
      document(REVIEWS, []),
    ]);
    const merged = withDeckReport(report, deck, part);
    expect(
      merged.documents.map((each) => [each.url, each.subjects.map((subject) => subject.url)]),
    ).toEqual([
      [CATALOG, [`${CATALOG}#deck-2`]],
      [CARDS, []],
      [REVIEWS, []],
      [OTHER, [`${OTHER}#c1`]],
    ]);
  });

  it("puts in no document the later check found unclaimed for the deck, so a deck naming it too is not held", () => {
    // Someone else's instance names a document of the user's, read as no one and refused: the deck's health shows it.
    const MINE = "https://alice.example/private/diary.ttl";
    const instance = summarize("https://bob.example/memo/", [
      document("https://bob.example/memo/catalog.ttl", []),
    ]);
    const naming = (id: string, documents: string[]) => ({
      ...deck,
      url: `https://bob.example/memo/catalog.ttl#${id}`,
      cardsDocumentUrl: documents[0]!,
      reviewsDocumentUrl: documents[1]!,
    });
    const beta = naming("deck-b", [MINE, "https://alice.example/profile/card"]);
    const alpha = naming("deck-a", ["https://alice.example/profile/card", MINE]);
    const part = withUnclaimed(
      summarize("https://bob.example/memo/", [
        { url: MINE, status: "unreadable", subjects: [], reason: "401" },
      ]),
      [{ deckUrl: beta.url, title: beta.title, documents: [MINE], outsidePod: [MINE] }],
    );
    expect(deckSetAside(part, beta)).toBe(true);
    const merged = withDeckReport(withUnclaimed(instance, []), beta, part);
    expect(merged.documents.map(({ url }) => url)).not.toContain(MINE);
    expect(deckSetAside(merged, beta)).toBe(false);
    expect(deckSetAside(merged, alpha)).toBe(false);
    expect(merged.unclaimed).toEqual(part.unclaimed);
    // Another deck's unclaimed documents are not this deck's to leave out.
    const others = withUnclaimed(part, [{ ...part.unclaimed![0]!, deckUrl: alpha.url }]);
    expect(withDeckReport(instance, beta, others).documents.map(({ url }) => url)).toContain(MINE);
  });

  it("keeps a document the later check did not hold, and adds at the end one the instance's check had not", () => {
    const NEW = "https://pod.example/a/decks/new.ttl";
    const part = summarize("https://pod.example/a/", [document(NEW, [checked(`${NEW}#c1`)])]);
    const merged = withDeckReport(report, deck, part);
    expect(merged.documents.map((each) => each.url)).toEqual([CATALOG, CARDS, REVIEWS, OTHER, NEW]);
    expect(merged.documents[0]).toEqual(report.documents[0]);
    expect(merged.violationCount).toBe(report.violationCount + 1);
  });
});

describe("withDeckReport of many decks in one catalog (GHSA-pgw5-wjgx-h9vv)", () => {
  const INSTANCE = "https://pod.example/a/";
  const decks = Array.from({ length: 50 }, (_, index) => ({
    ...deck,
    id: `deck-${index}`,
    url: `${CATALOG}#deck-${index}`,
  }));

  it("looks only at each deck's own subjects of the catalog once it is indexed, and leaves its report as it is", () => {
    let reads = 0;
    const subjects = new Proxy(
      decks.flatMap((one) => [checked(one.url), checked(distributionUrlOf(one.url))]),
      {
        get(target, key, receiver) {
          if (typeof key === "string" && /^\d+$/.test(key)) reads++;
          return Reflect.get(target, key, receiver);
        },
      },
    );
    let report = summarize(INSTANCE, [document(CATALOG, subjects), document(CARDS, [])]);
    const catalog = report.documents[0];
    for (const one of decks) {
      const part = deckReport(report, one);
      expect(part.violationCount).toBe(2);
      report = withDeckReport(report, one, part);
    }
    expect(report.documents[0]).toBe(catalog);
    expect(report.violationCount).toBe(100);
    // Counted once and indexed once, then each deck's two subjects looked up twice: never the whole catalog per deck.
    expect(reads).toBeLessThanOrEqual(2 * subjects.length + 4 * decks.length);
  });

  it("leaves the catalog's report as it is when a later check found the deck's subjects alike, and merges them when not", () => {
    const report = summarize(INSTANCE, [
      document(CATALOG, [checked(deck.url), checked(`${CATALOG}#deck-2`), checked(deck.url)]),
    ]);
    const alike = summarize(INSTANCE, [document(CATALOG, [checked(deck.url), checked(deck.url)])]);
    expect(withDeckReport(report, deck, alike).documents[0]).toBe(report.documents[0]);
    // Its author named twice is one subject.
    const twice = { ...deck, authors: ["Ada", "Ada"] };
    expect(deckReport(report, twice).documents[0]!.subjects).toHaveLength(2);
    const unreadable = summarize(INSTANCE, [
      { url: CATALOG, status: "unreadable", subjects: [], reason: "podNoAnswer" },
    ]);
    const merged = withDeckReport(report, deck, unreadable);
    expect(merged.documents[0]).toMatchObject({ status: "unreadable" });
    expect(merged.documents[0]!.subjects.map(({ url }) => url)).toEqual([`${CATALOG}#deck-2`]);
  });
});

describe("a document a deck names by another spelling of its address", () => {
  const SPELLED = CARDS.replace("pod.example", "POD.example");
  const spelled: Deck = { ...deck, cardsDocumentUrl: SPELLED, reviewsDocumentUrl: SPELLED };
  const report = summarize(
    "https://pod.example/a/",
    [document(CATALOG, []), document(CARDS, [checked(`${CARDS}#c1`)])],
    [{ url: SPELLED, of: CARDS }],
  );

  it("is counted once in the instance's report, and set aside with the deck naming it so", () => {
    expect(report.documents).toHaveLength(2);
    expect(report.violationCount).toBe(1);
    expect(deckSetAside(report, spelled)).toBe(true);
  });

  it("is in the deck's part of the report once, under the address the deck names", () => {
    const own = deckReport(report, spelled);
    expect(own.documents.map((each) => each.url)).toEqual([CATALOG, SPELLED]);
    expect(own.violationCount).toBe(1);
    expect(own.spellings).toBeUndefined();
  });

  it("takes what a later check of the deck found of it in place of the document it spells", () => {
    const merged = withDeckReport(
      report,
      spelled,
      summarize("https://pod.example/a/", [document(SPELLED, [])]),
    );
    expect(merged.documents.map((each) => [each.url, each.subjects.length])).toEqual([
      [CATALOG, 0],
      [CARDS, 0],
    ]);
    expect(merged.spellings).toEqual(report.spellings);
    expect(merged.conforms).toBe(true);
    expect(deckSetAside(merged, spelled)).toBe(false);
  });
});

describe("a deck whose documents are unclaimed", () => {
  const other = {
    deckUrl: `${CATALOG}#deck-2`,
    title: { en: "Other" },
    documents: ["https://pod.example/other.ttl"],
    outsidePod: [],
  };
  const own = { deckUrl: deck.url, title: deck.title, documents: [REVIEWS], outsidePod: [] };

  it("is named in the deck's part of the report, and in the instance's after a later check of the deck", () => {
    const report = withUnclaimed(summarize("https://pod.example/a/", []), [own, other]);
    expect(deckReport(report, deck).unclaimed).toEqual([own]);
    expect(deckReport(withUnclaimed(report, [other]), deck).unclaimed).toBeUndefined();
    // Claimed since: the later check names it no more; another deck stays named.
    const claimed = withDeckReport(report, deck, summarize("https://pod.example/a/", []));
    expect(claimed.unclaimed).toEqual([other]);
    const again = withDeckReport(
      withUnclaimed(report, [other]),
      deck,
      withUnclaimed(summarize("https://pod.example/a/", []), [own]),
    );
    expect(again.unclaimed).toEqual([other, own]);
    expect(withUnclaimed(report, []).unclaimed).toBeUndefined();
  });
});

describe("cardSpotsOf", () => {
  const cards = [card("c1", { distractors: [{ id: "c1-d1", text: { sv: "x" } }] }), card("c1-2")];
  const cardSpotOf = (subjectUrl: string, path?: string) =>
    cardSpotsOf(deck, cards)(subjectUrl, path);

  it("finds a card's text by its predicate, or the card alone", () => {
    expect(cardSpotOf(`${CARDS}#c1`, SM.backNote)).toEqual({
      card: cards[0],
      place: { tab: "content", part: "backNote" },
    });
    expect(cardSpotOf(`${CARDS}#c1`, SM.textFormat)).toEqual({
      card: cards[0],
      place: { tab: "content" },
    });
    expect(cardSpotOf(`${CARDS}#c1`)).toEqual({
      card: cards[0],
      place: { tab: "content" },
    });
  });

  it("finds a wrong option's card, and its text or note", () => {
    const at = `${CARDS}#c1-d1`;
    expect(cardSpotOf(at, SM.distractorText)).toEqual({
      card: cards[0],
      place: { tab: "distractors", distractor: "c1-d1", part: "text" },
    });
    expect(cardSpotOf(at, SM.distractorNote)).toEqual({
      card: cards[0],
      place: { tab: "distractors", distractor: "c1-d1", part: "note" },
    });
    expect(cardSpotOf(at, SM.distractor)).toEqual({
      card: cards[0],
      place: { tab: "distractors", distractor: "c1-d1" },
    });
  });

  it("finds a review state's card, either way", () => {
    expect(cardSpotOf(`${REVIEWS}#c1`)).toEqual({
      card: cards[0],
      place: { tab: "schedule" },
    });
    expect(cardSpotOf(`${REVIEWS}#c1-2@back-to-front`)).toEqual({
      card: cards[1],
      place: { tab: "schedule" },
    });
  });

  it("finds nothing for another subject", () => {
    expect(cardSpotOf(deck.url)).toBeNull();
    expect(cardSpotOf(`${CARDS}#gone`)).toBeNull();
    expect(cardSpotOf(`${REVIEWS}#gone`)).toBeNull();
    expect(cardSpotOf("not an address#c1")).toBeNull();
  });

  it("finds a card in a report spelling the deck's document otherwise", () => {
    // The check of a document many decks name is shared, in one spelling of its address.
    const spelled = (url: string) =>
      url.replace("https://pod.example/", "https://POD.example:443/");
    expect(cardSpotOf(`${spelled(CARDS)}#c1`)).toEqual({
      card: cards[0],
      place: { tab: "content" },
    });
    expect(cardSpotOf(`${spelled(REVIEWS)}#c1`)).toEqual({
      card: cards[0],
      place: { tab: "schedule" },
    });
  });

  it("takes the first card in the deck's order when two share an id", () => {
    const twins = [
      card("a", { distractors: [{ id: "x", text: { sv: "x" } }] }),
      card("a", { distractors: [{ id: "x", text: { sv: "y" } }] }),
    ];
    const spotOf = cardSpotsOf(deck, twins);
    expect(spotOf(`${CARDS}#a`)?.card).toBe(twins[0]);
    expect(spotOf(`${CARDS}#x`)?.card).toBe(twins[0]);
  });

  it("finds the cards of many subjects in time linear in the cards and subjects", () => {
    // Eight times the cards, with as many subjects that no card names (the
    // worst case: each passes the cards and their wrong options), must
    // take less than four times as long as an eighth of them done eight
    // times over (testing.md): a search through the cards for each
    // subject would take about eight times as long.
    const ratio = growth(
      (count) => {
        const cards = Array.from({ length: count }, (_, i) =>
          card(`c${i}`, {
            distractors: [1, 2, 3].map((k) => ({ id: `c${i}-d${k}`, text: { sv: "x" } })),
          }),
        );
        const subjects = Array.from({ length: count }, (_, i) => `${CARDS}#orphan-${i}`);
        return () => {
          const spotOf = cardSpotsOf(deck, cards);
          for (const subject of subjects) spotOf(subject, SM.distractorText);
        };
      },
      1000,
      8,
      4,
    );
    expect(ratio).toBeLessThan(4);
  });
});

describe("deckOfSubjectsIn", () => {
  const other: Deck = {
    ...deck,
    id: "deck-2",
    url: `${CATALOG}#deck-2`,
    cardsDocumentUrl: "https://pod.example/a/decks/e.ttl",
    reviewsDocumentUrl: "https://pod.example/a/reviews/e.ttl",
  };

  const INSTANCE = "https://pod.example/a/";

  it("finds the deck whose entry or distribution in the catalog, or whose documents, a subject is of", () => {
    const deckOf = deckOfSubjectsIn(INSTANCE, [deck, other]);
    expect(deckOf(other.url, CATALOG)).toBe(other);
    expect(deckOf(distributionUrlOf(other.url), CATALOG)).toBe(other);
    expect(deckOf(`${other.cardsDocumentUrl}#c1`, other.cardsDocumentUrl)).toBe(other);
    expect(deckOf(`${other.reviewsDocumentUrl}#c1-review`, other.reviewsDocumentUrl)).toBe(other);
    expect(deckOf(`${CARDS}#c1`, CARDS)).toBe(deck);
    expect(deckOf(`${CATALOG}#catalog`, CATALOG)).toBeUndefined();
    expect(deckOf("https://pod.example/elsewhere.ttl", "https://pod.example/elsewhere.ttl")).toBe(
      undefined,
    );
  });

  it("counts a subject found outside the catalog only through the document it was found in", () => {
    const deckOf = deckOfSubjectsIn(INSTANCE, [deck, other]);
    // The other deck's entry and distribution, stated in this deck's cards document.
    expect(deckOf(other.url, CARDS)).toBe(deck);
    expect(deckOf(distributionUrlOf(other.url), CARDS)).toBe(deck);
    // A subject of the other deck's cards document, found in this deck's.
    expect(deckOf(`${other.cardsDocumentUrl}#c1`, CARDS)).toBe(deck);
    // Found in a document of no deck.
    expect(deckOf(other.url, "https://pod.example/a/drafts/x.ttl")).toBeUndefined();
  });

  it("knows the catalog however a request would spell its address", () => {
    const deckOf = deckOfSubjectsIn("https://POD.example/a", [deck, other]);
    expect(deckOf(other.url, "https://pod.example/a/./catalog.ttl")).toBe(other);
    expect(deckOfSubjectsIn("not a url", [deck, other])(other.url, CATALOG)).toBeUndefined();
  });

  it("takes the first deck in the decks' order when a subject matches more than one", () => {
    // The second deck's entry lies in the first deck's cards document.
    const twin: Deck = { ...other, url: `${CARDS}#entry` };
    const catalogTwin: Deck = { ...other, url: deck.url };
    expect(deckOfSubjectsIn(INSTANCE, [deck, catalogTwin])(deck.url, CATALOG)).toBe(deck);
    expect(deckOfSubjectsIn(INSTANCE, [catalogTwin, deck])(deck.url, CATALOG)).toBe(catalogTwin);
    expect(deckOfSubjectsIn(INSTANCE, [twin, deck])(twin.url, CARDS)).toBe(deck);
    expect(deckOfSubjectsIn(INSTANCE, [deck, { ...deck }])(`${CARDS}#c1`, CARDS)).toBe(deck);
  });

  it("finds the decks of many subjects in time linear in the decks and subjects", () => {
    // Eight times the decks, with as many subjects that no deck holds (the
    // worst case for a search through the decks), must take less than four
    // times as long as an eighth of them done eight times over
    // (testing.md): a search through the decks for each subject would
    // take about eight times as long.
    const ratio = growth(
      (count) => {
        const decks = Array.from({ length: count }, (_, i) => ({
          ...deck,
          id: `deck-${i}`,
          url: `${CATALOG}#deck-${i}`,
          cardsDocumentUrl: `https://pod.example/a/decks/${i}.ttl`,
          reviewsDocumentUrl: `https://pod.example/a/reviews/${i}.ttl`,
        }));
        const subjects = Array.from(
          { length: count },
          (_, i) => `https://pod.example/a/other/${i}.ttl#x`,
        );
        return () => {
          const deckOf = deckOfSubjectsIn(INSTANCE, decks);
          for (const subject of subjects) deckOf(subject, CATALOG);
        };
      },
      1000,
      8,
      4,
    );
    expect(ratio).toBeLessThan(4);
  });
});

describe("duplicateCardsOf", () => {
  it("groups the cards in use with the same sides in the same languages", () => {
    const cards = [
      card("a", { front: { en: "Paris", fr: "Paris" }, back: { sv: "Frankrike" } }),
      card("b", { front: { fr: "Paris", en: " Paris " }, back: { sv: "Frankrike" } }),
      card("c", { front: { en: "Paris" }, back: { sv: "Frankrike" } }),
      card("d", { front: { de: "Paris" }, back: { sv: "Frankrike" } }),
      card("e", { front: { en: "paris" }, back: { sv: "Frankrike" } }),
      card("f", { front: { en: "Paris" }, back: { sv: "Frankrike" }, retired: true }),
      card("g", { front: { en: "Paris" }, back: { sv: "Frankrike" } }),
    ];
    expect(
      duplicateCardsOf(cards, text.plain).map((group) => group.map((each) => each.id)),
    ).toEqual([
      ["a", "b"],
      ["c", "g"],
    ]);
  });

  it("reads a card in Markdown as its plain text, and tells pictures apart", () => {
    const cards = [
      card("a", { front: { en: "**Paris**" }, textFormat: SM.markdown }),
      card("b", { front: { en: "Paris" } }),
      card("c", { front: { en: "**Paris**" } }),
      card("d", { front: {}, frontImageUrl: "https://example.org/1.png", back: { sv: "x" } }),
      card("e", { front: {}, frontImageUrl: "https://example.org/2.png", back: { sv: "x" } }),
    ];
    expect(
      duplicateCardsOf(
        cards.map((each) => ({ ...each, back: { sv: "x" } })),
        text.plain,
      ).map((group) => group.map((each) => each.id)),
    ).toEqual([["a", "b"]]);
  });

  it("tells the sides apart part by part: where a text ends, and a picture from none", () => {
    const cards = [
      card("a", { front: { en: "x" }, back: { en: "y", sv: "z" } }),
      card("b", { front: { en: "x", sv: "z" }, back: { en: "y" } }),
      card("c", { front: { en: "x" }, frontImageUrl: "", back: { en: "y" } }),
      card("d", { front: { en: "x" }, back: { en: "y" } }),
      card("e", { front: { en: "x" }, frontImageUrl: "", back: { en: "y" } }),
    ];
    expect(
      duplicateCardsOf(cards, text.plain).map((group) => group.map((each) => each.id)),
    ).toEqual([["c", "e"]]);
  });

  it("groups cards with long sides in time linear in the cards", () => {
    // Sides of one length, each as long as a text read may be (16,383
    // characters in all): V8 hashes a longer key by its length alone, so
    // a key of both sides would be compared with every other.
    const side = (i: number) => `${"x".repeat(16_000)}${String(i).padStart(6, "0")}`;
    const ratio = growth(
      (count) => {
        const cards = Array.from({ length: count }, (_, i) =>
          card(`c${i}`, { front: { en: side(i) }, back: { sv: side(i) } }),
        );
        return () => duplicateCardsOf(cards, (plain) => plain);
      },
      50,
      8,
      4,
    );
    expect(ratio).toBeLessThan(4);
  });

  it("compares a plain text longer than V8 hashes all of by its pieces, each text's end kept", () => {
    const long = "x".repeat(16_383);
    const cards = [
      card("a", { front: { a: `${long}b`, c: "" } }),
      card("b", { front: { a: long, b: "c" } }),
      card("c", { front: { en: `${long}${long}y` } }),
      card("d", { front: { en: `${long}${long}z` } }),
      card("e", { front: { en: `${long}${long}y` } }),
    ].map((each) => ({ ...each, back: { sv: "x" } }));
    expect(
      duplicateCardsOf(cards, text.plain).map((group) => group.map((each) => each.id)),
    ).toEqual([["c", "e"]]);
  });

  it("groups cards in Markdown whose plain text is longer than the text in time linear in the cards", () => {
    // Sides as long as a text read may be (16,383 characters), whose
    // plain text is longer, as Markdown's joins a table's cells with
    // " | ": past the length V8 hashes all of, so keyed whole, each would
    // be compared with every other of its length.
    const row = Array(20).fill("a").join("|");
    const side = (i: number) =>
      `${row}\n${"x".repeat(16_383 - row.length - 7)}${String(i).padStart(6, "0")}`;
    // Stands in for the markdown package's plainText, which joins a
    // table's cells with " | " (plainText.ts): domain can't import it.
    const tableCells = (value: string) => value.replaceAll("|", " | ");
    expect(tableCells(side(0)).length).toBeGreaterThan(16_383);
    const ratio = growth(
      (count) => {
        const cards = Array.from({ length: count }, (_, i) =>
          card(`c${i}`, {
            front: { en: side(i) },
            back: { sv: side(i) },
            textFormat: SM.markdown,
          }),
        );
        return () => duplicateCardsOf(cards, tableCells);
      },
      50,
      8,
      4,
    );
    expect(ratio).toBeLessThan(4);
  });

  it("groups many cards that say the same in time linear in the cards", () => {
    // Eight times the cards, all alike, must take less than four times as
    // long as an eighth of them done eight times over (testing.md): copying
    // the group at every card would take about eight times as long.
    const ratio = growth(
      (count) => {
        const cards = Array.from({ length: count }, (_, i) =>
          card(`c${i}`, { front: { en: "Paris" }, back: { sv: "Frankrike" } }),
        );
        return () => duplicateCardsOf(cards, text.plain);
      },
      2000,
      8,
      4,
    );
    expect(ratio).toBeLessThan(4);
  });
});

describe("cardMarkdownProblems", () => {
  it("checks each text of a card in Markdown by the rule of its field, its wrong options' too", () => {
    const marked = card("m", {
      textFormat: SM.markdown,
      front: { en: "[a](https://x)", sv: "fine" },
      back: { en: "[b]" },
      frontLabel: { en: "[f]" },
      backLabel: { en: "[l]" },
      frontNote: { en: "[n]" },
      backNote: { en: "  " },
      distractors: [
        { id: "m-d1", text: { en: "[o]" }, note: { en: "[why]" } },
        { id: "m-d2", text: { en: "ok" } },
      ],
    });
    const plain = card("p", { front: { en: "[a]" } });
    const retired = card("r", { textFormat: SM.markdown, front: { en: "[a]" }, retired: true });
    expect(
      cardMarkdownProblems([plain, marked, retired], text.check).problems.map(
        ({ card, place, language, finding }) => [card.id, place, language, finding.rule],
      ),
    ).toEqual([
      ["m", { tab: "content", part: "front" }, "en", "side"],
      ["m", { tab: "content", part: "back" }, "en", "option"],
      ["m", { tab: "content", part: "frontLabel" }, "en", "side"],
      ["m", { tab: "content", part: "backLabel" }, "en", "side"],
      ["m", { tab: "content", part: "frontNote" }, "en", "prose"],
      ["m", { tab: "distractors", distractor: "m-d1", part: "text" }, "en", "option"],
      ["m", { tab: "distractors", distractor: "m-d1", part: "note" }, "en", "prose"],
    ]);
  });

  it("checks a wrong option many cards share once, its findings at the first of them", () => {
    const languages = 50;
    const shared = {
      id: "shared",
      text: Object.fromEntries(
        Array.from({ length: languages }, (_, i) => [`en-x-a${i}`, `[wrong] ${i}`]),
      ),
      note: { en: "[why]" },
    };
    const cards = Array.from({ length: 200 }, (_, i) =>
      card(`c${i}`, { textFormat: SM.markdown, distractors: [shared] }),
    );
    const check = vi.fn(text.check);
    const { problems: found } = cardMarkdownProblems(cards, check);
    // Each card's front and back, and the shared option's texts and note once: not once per card.
    expect(check).toHaveBeenCalledTimes(cards.length * 2 + languages + 1);
    expect(found.map(({ card, place }) => [card.id, place.tab])).toEqual(
      Array.from({ length: languages + 1 }, () => ["c0", "distractors"]),
    );
  });

  it("checks a copy of a shared wrong option per card once too", () => {
    const languages = 50;
    const shared = {
      id: "shared",
      text: Object.fromEntries(
        Array.from({ length: languages }, (_, i) => [`en-x-a${i}`, `[wrong] ${i}`]),
      ),
    };
    const cards = Array.from({ length: 200 }, (_, i) =>
      card(`c${i}`, { textFormat: SM.markdown, distractors: [structuredClone(shared)] }),
    );
    const check = vi.fn(text.check);
    cardMarkdownProblems(cards, check);
    expect(check).toHaveBeenCalledTimes(cards.length * 2 + languages);
  });

  it("holds the back of a card without wrong options as a side", () => {
    const marked = card("m", { textFormat: SM.markdown, back: { en: "[b]" } });
    expect(
      cardMarkdownProblems([marked], text.check).problems.map(({ finding }) => finding.rule),
    ).toEqual(["side"]);
  });

  it("holds a bounded number of findings of each text and of the deck, and counts the rest", () => {
    // One finding for each "[" in a text, as dense Markdown gives one for each tag.
    const each: DeckTextCheck<{ code: string }>["check"] = (value) =>
      Array.from(value.matchAll(/\[/g), () => ({ code: "link" }));
    const dense = "[a] ".repeat(4000);
    const cards = Array.from({ length: 40 }, (_, i) =>
      card(`c${i}`, {
        textFormat: SM.markdown,
        front: { en: dense },
        back: { en: dense },
        frontNote: { en: "[one]" },
      }),
    );
    const { problems, more } = cardMarkdownProblems(cards, each);
    expect(problems).toHaveLength(MARKDOWN_DECK_LIMIT);
    expect(problems.length + more).toBe(cards.length * (4000 * 2 + 1));
    // Each text gives its first findings, so the next field's come too.
    expect(problems.slice(0, MARKDOWN_TEXT_LIMIT * 2 + 1).map(({ place }) => place)).toEqual([
      ...Array.from({ length: MARKDOWN_TEXT_LIMIT }, () => ({ tab: "content", part: "front" })),
      ...Array.from({ length: MARKDOWN_TEXT_LIMIT }, () => ({ tab: "content", part: "back" })),
      { tab: "content", part: "frontNote" },
    ]);
  });
});

describe("unstatedSides", () => {
  it("lists the untagged sides, but not of a card still as its release has it", () => {
    const cards = [
      card("a", { front: { "": "x" }, back: { "": "y" } }),
      card("b", { back: { "": "z" } }),
      card("c", { front: { "": "w" } }),
    ];
    const release = [card("c", { front: { "": "w" } })];
    expect(unstatedSides(cards, release).map(({ card, place }) => [card.id, place])).toEqual([
      ["a", { tab: "content", part: "front" }],
      ["a", { tab: "content", part: "back" }],
      ["b", { tab: "content", part: "back" }],
    ]);
    expect(unstatedSides(cards)).toHaveLength(4);
  });
});

describe("deckHealth", () => {
  const report = summarize("https://pod.example/a/", [document(CARDS, [checked(`${CARDS}#a`)])]);
  const cards = [
    card("a", { front: { "": "x" }, back: { sv: "y" } }),
    card("b", { front: { "": "x" }, back: { sv: "y" } }),
    card("c", { textFormat: SM.markdown, front: { en: "[x]" } }),
  ];

  it("gathers every problem of the deck, and counts them", () => {
    const health = deckHealth(deck, report, cards, [], text);
    expect(health.report.violationCount).toBe(1);
    expect(health.unstated).toHaveLength(2);
    expect(health.duplicates.map((group) => group.map((each) => each.id))).toEqual([["a", "b"]]);
    expect(health.markdown).toHaveLength(1);
    expect(health.markdownMore).toBe(0);
    expect(healthProblemCount(health)).toBe(5);
  });

  it("counts the Markdown findings it does not hold", () => {
    const dense = card("d", {
      textFormat: SM.markdown,
      front: { en: "[x]" },
      back: { en: "[y]" },
    });
    const each: DeckTextCheck<{ code: string }> = {
      plain: text.plain,
      check: () => Array.from({ length: MARKDOWN_TEXT_LIMIT + 3 }, () => ({ code: "link" })),
    };
    const health = deckHealth(deck, report, [dense], [], each);
    expect(health.markdown).toHaveLength(MARKDOWN_TEXT_LIMIT * 2);
    expect(health.markdownMore).toBe(6);
    expect(healthProblemCount(health)).toBe(1 + (MARKDOWN_TEXT_LIMIT + 3) * 2);
  });

  it("counts the findings the check counted but did not list", () => {
    const dense = card("d", { textFormat: SM.markdown, front: { en: "[x]" } });
    const each: DeckTextCheck<{ code: string; count?: number }> = {
      plain: text.plain,
      check: (value) => (value === "[x]" ? [{ code: "link" }, { code: "more", count: 5_000 }] : []),
    };
    const health = deckHealth(deck, report, [dense], [], each);
    expect(health.markdown.map(({ finding }) => finding)).toEqual([{ code: "link" }]);
    expect(health.markdownMore).toBe(5_000);
    expect(healthProblemCount(health)).toBe(1 + 1 + 5_000);
  });

  it("does not know which sides to settle when the release could not be read", () => {
    const health = deckHealth(deck, report, cards, undefined, text);
    expect(health.unstated).toBeNull();
    expect(healthProblemCount(health)).toBe(3);
  });

  it("reads the text of one cards document once for the decks that share it (GHSA-pgw5-wjgx-h9vv)", () => {
    const shared = Object.freeze(
      Array.from({ length: 40 }, (_, i) =>
        card(`m${i}`, { textFormat: SM.markdown, front: { en: `[x${i}]` }, back: { sv: "y" } }),
      ),
    ) as Card[];
    const counted = Object.freeze({
      plain: vi.fn(text.plain),
      check: vi.fn(text.check),
    }) satisfies DeckTextCheck<{ code: string }>;
    const release = Object.freeze([card("m0")]);
    const decks = Array.from({ length: 30 }, (_, i) => ({ ...deck, url: `${CATALOG}#deck-${i}` }));
    const healths = decks.map((one, i) =>
      deckHealth(one, report, shared, i % 2 === 0 ? [] : release, counted),
    );
    // Each text once, not once per deck: the work grows with the document, not with the decks too.
    expect(counted.check.mock.calls.length).toBe(shared.length * 2);
    expect(counted.plain.mock.calls.length).toBe(shared.length * 2);
    expect(healths[29]!.markdown).toBe(healths[0]!.markdown);
    expect(healths[29]!.duplicates).toBe(healths[0]!.duplicates);
    expect(healths[2]!.unstated).toBe(healths[0]!.unstated);
    expect(healths[3]!.unstated).toBe(healths[1]!.unstated);
    expect(healths[0]!.markdown).toHaveLength(shared.length);
    // Cards that may still change, or another text check, are read afresh.
    const before = counted.check.mock.calls.length;
    deckHealth(deck, report, [...shared], [], counted);
    deckHealth(deck, report, shared, [], { ...counted });
    expect(counted.check.mock.calls.length).toBe(before + 4 * shared.length);
  });
});
