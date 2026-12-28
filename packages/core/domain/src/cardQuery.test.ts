// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { describe, expect, it, vi } from "vitest";
import { SM } from "@solid-memo/vocab/vocab.generated";
import type { Card } from "./deck";
import {
  cardLanguages,
  DEFAULT_CARD_QUERY,
  isDefaultQuery,
  LANGUAGE_CHOICE_LIMIT,
  queryCards,
  queryFromParams,
  queryToParams,
  type CardQuery,
  type DeckReviews,
} from "./cardQuery";
import type { ReviewState } from "./review";
import { growth } from "./testing/growth";

function card(id: string, extra: Partial<Card> = {}): Card {
  return {
    id,
    url: `https://pod.example/a/decks/d.ttl#${id}`,
    front: { en: id },
    back: { en: id },
    createdAt: "2026-10-01T10:00:00.000Z",
    formatVersion: 5,
    ...extra,
  };
}

function state(cardId: string, extra: Partial<ReviewState> = {}): ReviewState {
  return {
    cardId,
    direction: "front-to-back",
    easeFactor: 2.5,
    intervalDays: 6,
    repetitions: 2,
    due: "2026-10-12",
    firstReviewedAt: "2026-10-01T10:00:00.000Z",
    lastReviewedAt: "2026-10-06T10:00:00.000Z",
    formatVersion: 2,
    ...extra,
  };
}

const TODAY = "2026-10-09";

/** Markdown as plain text, as far as these cards need: emphasis marks dropped. */
const plain = (text: string) => text.replace(/\*/g, "");

/** The languages of an English reader. */
const englishReader = ["en"];

const house = card("c-house", {
  front: { sv: "Hus" },
  back: { en: "House" },
  backLabel: { en: "Noun" },
  frontNote: { en: "Ett hus" },
  createdAt: "2026-10-03T10:00:00.000Z",
});
const cafe = card("c-cafe", {
  front: { fr: "Café" },
  back: { en: "**Coffee** shop" },
  textFormat: SM.markdown,
  distractors: [{ id: "d1", text: { en: "Tea room" }, note: { en: "Not quite" } }],
});
const iron = card("c-iron", {
  frontLabel: { en: "Symbol" },
  front: { zxx: "Fe" },
  back: { "en-gb": "Iron" },
  backImageUrl: "https://img.example/fe.png",
  backImageDescription: { en: "A bar of metal" },
  createdAt: "2026-09-01T10:00:00.000Z",
});
const old = card("c-old", {
  front: { "": "Gammal" },
  back: { en: "Old" },
  retired: true,
  backNote: { en: "Retired" },
});
const fresh = card("c-fresh", {
  front: {},
  frontImageUrl: "https://img.example/x.png",
  back: { en: "Picture" },
});
const cards = [house, cafe, iron, old, fresh];

const reviews: DeckReviews = {
  direction: "front-to-back",
  states: [
    state("c-house", { intervalDays: 30, due: "2026-11-01", easeFactor: 2.6 }),
    state("c-cafe", { repetitions: 0, intervalDays: 1, due: "2026-10-09", easeFactor: 1.8 }),
    state("c-iron", { intervalDays: 6, due: "2026-10-08", easeFactor: 2.2 }),
    // Of a direction the deck is not studied in: left out.
    state("c-fresh", { direction: "back-to-front" }),
  ],
};

const ids = (query: Partial<CardQuery>, given: DeckReviews = reviews) =>
  queryCards(cards, given, { ...DEFAULT_CARD_QUERY, ...query }, TODAY, plain, englishReader).map(
    (row) => row.card.id,
  );

describe("the card query in the URL", () => {
  it("round-trips through the query, leaving out what is by default", () => {
    const queries: CardQuery[] = [
      DEFAULT_CARD_QUERY,
      { ...DEFAULT_CARD_QUERY, text: "hus", field: "front", lang: "sv" },
      {
        ...DEFAULT_CARD_QUERY,
        lang: "unstated",
        state: "due",
        has: "picture",
        sort: { key: "due", descending: true },
        page: 3,
        size: 200,
      },
      { ...DEFAULT_CARD_QUERY, state: "leech", sort: { key: "lapses", descending: true } },
      { ...DEFAULT_CARD_QUERY, sort: { key: "front", descending: false }, size: 10 },
    ];
    for (const query of queries) {
      expect(queryFromParams(new URLSearchParams(queryToParams(query)))).toEqual(query);
    }
    expect(queryToParams(DEFAULT_CARD_QUERY)).toEqual({});
    expect(isDefaultQuery(DEFAULT_CARD_QUERY)).toBe(true);
    expect(isDefaultQuery(queries[1]!)).toBe(false);
  });

  it("drops what it does not know, and canonicalizes a language tag", () => {
    const params = new URLSearchParams(
      "field=color&state=sleepy&has=wings&sort=size&page=-2&size=7&lang=SV-fi",
    );
    expect(queryFromParams(params)).toEqual({ ...DEFAULT_CARD_QUERY, lang: "sv-fi" });
    expect(queryFromParams(new URLSearchParams("lang=Swedish&page=2.5"))).toEqual(
      DEFAULT_CARD_QUERY,
    );
  });
});

describe("queryCards", () => {
  it("lists every card in the deck's order, each with the states of its directions and what needs the most work", () => {
    const rows = queryCards(cards, reviews, DEFAULT_CARD_QUERY, TODAY, plain, englishReader);
    expect(rows.map((row) => row.card.id)).toEqual([
      "c-house",
      "c-cafe",
      "c-iron",
      "c-old",
      "c-fresh",
    ]);
    expect(rows[0]).toEqual({
      card: house,
      states: [reviews.states[0]],
      due: "2026-11-01",
      intervalDays: 30,
      easeFactor: 2.6,
    });
    expect(rows[4]).toEqual({ card: fresh, states: [] });
  });

  it("takes, for a card studied both ways, its earliest due day, shortest interval and lowest ease", () => {
    const both: DeckReviews = {
      direction: "bidirectional",
      states: [
        state("c-house", { intervalDays: 30, due: "2026-10-20", easeFactor: 2.1 }),
        state("c-house", {
          direction: "back-to-front",
          intervalDays: 2,
          due: "2026-10-30",
          easeFactor: 2.7,
        }),
      ],
    };
    const [row] = queryCards([house], both, DEFAULT_CARD_QUERY, TODAY, plain, englishReader);
    expect(row).toMatchObject({ due: "2026-10-20", intervalDays: 2, easeFactor: 2.1 });
    expect(row!.states).toHaveLength(2);
  });

  it("takes the due day and interval from what sets them, where it has the prompt", () => {
    // Under FSRS-6 the house is due tomorrow at an interval of 3 days; the café keeps SM-2's.
    const due = [{ ...reviews.states[0]!, due: "2026-10-10", intervalDays: 3 }];
    const overlaid: DeckReviews = { ...reviews, due };
    const [row] = queryCards(cards, overlaid, DEFAULT_CARD_QUERY, TODAY, plain, englishReader);
    expect(row).toMatchObject({ due: "2026-10-10", intervalDays: 3, easeFactor: 2.6 });
    expect(row!.states).toEqual([reviews.states[0]]);
    expect(ids({ state: "mature" }, reviews)).toContain("c-house");
    expect(ids({ state: "mature" }, overlaid)).not.toContain("c-house");
    expect(ids({ state: "young" }, overlaid)).toContain("c-house");
  });

  it("finds text in any field, case and diacritics aside, reading Markdown as plain text", () => {
    expect(ids({ text: "HUS" })).toEqual(["c-house"]);
    expect(ids({ text: "cafe" })).toEqual(["c-cafe"]);
    // "**Coffee** shop" reads "Coffee shop".
    expect(ids({ text: "coffee shop" })).toEqual(["c-cafe"]);
    expect(ids({ text: "  tea room " })).toEqual(["c-cafe"]);
    expect(ids({ text: "metal" })).toEqual(["c-iron"]);
    expect(ids({ text: "nothing like it" })).toEqual([]);
  });

  it("searches only the field named", () => {
    expect(ids({ text: "hus", field: "front" })).toEqual(["c-house"]);
    expect(ids({ text: "ett hus", field: "front" })).toEqual([]);
    expect(ids({ text: "ett hus", field: "note" })).toEqual(["c-house"]);
    expect(ids({ text: "retired", field: "note" })).toEqual(["c-old"]);
    expect(ids({ text: "noun", field: "label" })).toEqual(["c-house"]);
    expect(ids({ text: "symbol", field: "label" })).toEqual(["c-iron"]);
    expect(ids({ text: "symbol", field: "front" })).toEqual([]);
    expect(ids({ text: "quite", field: "distractor" })).toEqual(["c-cafe"]);
    expect(ids({ text: "house", field: "back" })).toEqual(["c-house"]);
    expect(ids({ text: "metal", field: "back" })).toEqual([]);
  });

  it("keeps the cards with text in a language, a regional one too, or with text whose language is unstated", () => {
    expect(ids({ lang: "sv" })).toEqual(["c-house"]);
    expect(ids({ lang: "en", field: "back" })).toEqual([
      "c-house",
      "c-cafe",
      "c-iron",
      "c-old",
      "c-fresh",
    ]);
    expect(ids({ lang: "zxx" })).toEqual(["c-iron"]);
    expect(ids({ lang: "unstated" })).toEqual(["c-old"]);
    // The text is looked for in that language only.
    expect(ids({ lang: "sv", text: "house" })).toEqual([]);
    expect(ids({ lang: "en", text: "ett hus" })).toEqual(["c-house"]);
  });

  it("offers the languages of the cards' sides, an unstated one last", () => {
    expect(cardLanguages(cards)).toEqual(["en", "en-gb", "fr", "sv", "zxx", "unstated"]);
    expect(cardLanguages([house])).toEqual(["en", "sv"]);
  });

  it("offers at most LANGUAGE_CHOICE_LIMIT languages, the most used, in order", () => {
    const tag = (i: number) => `de-v${String(i).padStart(5, "0")}`;
    const sides = (count: number) =>
      Object.fromEntries(Array.from({ length: count }, (_, i) => [tag(i), "x"]));
    // As many as the limit: every one of them.
    expect(cardLanguages([card("c-all", { front: sides(LANGUAGE_CHOICE_LIMIT) })])).toHaveLength(
      LANGUAGE_CHOICE_LIMIT,
    );
    // Past it: the languages on most sides, then the first by tag, in order.
    const many = [
      card("c-many", { front: { ...sides(150_000), "": "x" } }),
      card("c-sv", { front: { sv: "ett hus" }, back: { "de-v99999": "x" } }),
      card("c-sv2", { front: { sv: "en bil" }, back: { "de-v99999": "x" } }),
    ];
    const offered = cardLanguages(many);
    expect(offered).toHaveLength(LANGUAGE_CHOICE_LIMIT + 1);
    expect(offered.slice(0, 3)).toEqual([tag(0), tag(1), tag(2)]);
    expect(offered.slice(-3)).toEqual(["de-v99999", "sv", "unstated"]);
    expect(offered).not.toContain(tag(LANGUAGE_CHOICE_LIMIT - 2));
    expect(offered).toEqual([...offered.slice(0, -1)].sort().concat("unstated"));
  });

  it("keeps the cards in a state", () => {
    expect(ids({ state: "live" })).toEqual(["c-house", "c-cafe", "c-iron", "c-fresh"]);
    expect(ids({ state: "retired" })).toEqual(["c-old"]);
    // A retired card is never new, however it was studied.
    expect(ids({ state: "new" })).toEqual(["c-fresh"]);
    expect(ids({ state: "learning" })).toEqual(["c-cafe"]);
    expect(ids({ state: "young" })).toEqual(["c-iron"]);
    expect(ids({ state: "mature" })).toEqual(["c-house"]);
    expect(ids({ state: "due" })).toEqual(["c-cafe", "c-iron"]);
  });

  it("keeps the cards forgotten four times or more and not learned again as leeches, once their lapses are known", () => {
    const lapses = {
      lapses: new Map([
        [house.id, 4],
        [cafe.id, 3],
        [iron.id, 6],
        [old.id, 9],
      ]),
      // The iron card was recalled three times in a row since its last lapse.
      struggling: new Set([house.id, cafe.id, old.id]),
    };
    const query = { ...DEFAULT_CARD_QUERY, state: "leech" as const };
    const leeches = (given?: typeof lapses) =>
      queryCards(cards, reviews, query, TODAY, plain, englishReader, given).map(
        (row) => row.card.id,
      );
    // A retired card is no leech: it is not studied.
    expect(leeches(lapses)).toEqual(["c-house"]);
    expect(leeches()).toEqual([]);
  });

  it("gives each card its lapses when they are known, none counting as 0", () => {
    const lapses = { lapses: new Map([[house.id, 2]]), struggling: new Set([house.id]) };
    const rows = queryCards(
      cards,
      reviews,
      DEFAULT_CARD_QUERY,
      TODAY,
      plain,
      englishReader,
      lapses,
    );
    expect(rows.map((row) => row.lapses)).toEqual([2, 0, 0, 0, 0]);
    expect(
      queryCards(cards, reviews, DEFAULT_CARD_QUERY, TODAY, plain, englishReader)[0],
    ).not.toHaveProperty("lapses");
  });

  it("sorts by lapses when they are known, else keeps the deck's order", () => {
    const lapses = {
      lapses: new Map([
        [iron.id, 5],
        [house.id, 1],
      ]),
      struggling: new Set<string>(),
    };
    const query: CardQuery = { ...DEFAULT_CARD_QUERY, sort: { key: "lapses", descending: true } };
    const sorted = (given?: typeof lapses) =>
      queryCards(cards, reviews, query, TODAY, plain, englishReader, given).map(
        (row) => row.card.id,
      );
    expect(sorted(lapses)).toEqual(["c-iron", "c-house", "c-cafe", "c-old", "c-fresh"]);
    expect(sorted()).toEqual(["c-house", "c-cafe", "c-iron", "c-old", "c-fresh"]);
  });

  it("counts a card studied both ways as new while one way is not yet reviewed", () => {
    expect(ids({ state: "new" }, { ...reviews, direction: "bidirectional" })).toEqual([
      "c-house",
      "c-cafe",
      "c-iron",
      "c-fresh",
    ]);
  });

  it("keeps the cards with a picture, distractors, Markdown or notes", () => {
    expect(ids({ has: "picture" })).toEqual(["c-iron", "c-fresh"]);
    expect(ids({ has: "distractors" })).toEqual(["c-cafe"]);
    // Only distractors in use count: a card whose only one is retired has none to offer.
    const retiredOnly = card("c-retired", {
      distractors: [{ id: "c-retired-d1", text: { en: "x" }, retired: true }],
    });
    const only = queryCards(
      [retiredOnly],
      reviews,
      { ...DEFAULT_CARD_QUERY, has: "distractors" },
      TODAY,
      plain,
      englishReader,
    );
    expect(only).toEqual([]);
    expect(ids({ has: "markdown" })).toEqual(["c-cafe"]);
    expect(ids({ has: "notes" })).toEqual(["c-house", "c-old"]);
  });

  it("sorts by each key either way, cards without it last, ties in the deck's order", () => {
    const sorted = (key: NonNullable<CardQuery["sort"]>["key"], descending = false) =>
      ids({ sort: { key, descending } });
    expect(sorted("id")).toEqual(["c-cafe", "c-fresh", "c-house", "c-iron", "c-old"]);
    expect(sorted("created")).toEqual(["c-iron", "c-cafe", "c-old", "c-fresh", "c-house"]);
    expect(sorted("created", true)).toEqual(["c-house", "c-cafe", "c-old", "c-fresh", "c-iron"]);
    // A picture-only front has no text to sort by.
    expect(sorted("front")).toEqual(["c-cafe", "c-iron", "c-old", "c-house", "c-fresh"]);
    expect(sorted("back")).toEqual(["c-cafe", "c-house", "c-iron", "c-old", "c-fresh"]);
    expect(sorted("due")).toEqual(["c-iron", "c-cafe", "c-house", "c-old", "c-fresh"]);
    expect(sorted("due", true)).toEqual(["c-house", "c-cafe", "c-iron", "c-old", "c-fresh"]);
    expect(sorted("interval")).toEqual(["c-cafe", "c-iron", "c-house", "c-old", "c-fresh"]);
    expect(sorted("ease")).toEqual(["c-cafe", "c-iron", "c-house", "c-old", "c-fresh"]);
  });

  it("sorts a side by the text the reader is shown, as the reader's language sorts it", () => {
    const fruit = [
      card("c-apple", { front: { en: "Apple", sv: "Äpple" } }),
      card("c-zebra", { front: { en: "Zebra", sv: "Zebra" } }),
      card("c-orange", { front: { en: "Orange", sv: "Apelsin" } }),
    ];
    const query: CardQuery = { ...DEFAULT_CARD_QUERY, sort: { key: "front", descending: false } };
    const sorted = (languages: readonly string[]) =>
      queryCards(fruit, reviews, query, TODAY, plain, languages).map((row) => row.card.id);
    expect(sorted(["en"])).toEqual(["c-apple", "c-orange", "c-zebra"]);
    // In Swedish, ä comes after z.
    expect(sorted(["sv", "en"])).toEqual(["c-orange", "c-zebra", "c-apple"]);
    // A side not in the first language is shown in the next, sorted as the first sorts text: in German, ä is an a.
    expect(sorted(["de", "sv"])).toEqual(["c-orange", "c-apple", "c-zebra"]);
  });

  it("sorts a side with case and accents aside, as the search reads it, numbers by value", () => {
    const words = [
      card("c-2", { front: { en: "été" } }),
      card("c-1", { front: { en: "Ete" } }),
      card("c-3", { front: { en: "Eta" } }),
      card("c-10", { front: { en: "Item 10" }, back: { en: "**b**" }, textFormat: SM.markdown }),
      card("c-9", { front: { en: "Item 9" }, back: { en: "a" }, textFormat: SM.markdown }),
    ];
    const sorted = (key: "front" | "back", descending = false) =>
      queryCards(
        words,
        reviews,
        { ...DEFAULT_CARD_QUERY, sort: { key, descending } },
        TODAY,
        plain,
        englishReader,
      ).map((row) => row.card.id);
    // "été" and "Ete" sort as one word, so they keep the deck's order, either way.
    expect(sorted("front")).toEqual(["c-3", "c-2", "c-1", "c-9", "c-10"]);
    expect(sorted("front", true)).toEqual(["c-10", "c-9", "c-2", "c-1", "c-3"]);
    // A side in Markdown sorts by its plain text: "b", not "**b**".
    expect(sorted("back")).toEqual(["c-9", "c-10", "c-1", "c-2", "c-3"]);
  });

  it("sorts a side by its first 200 code points, texts that differ only past them in the deck's order", () => {
    const smile = "\u{1F600}";
    const long = (tail: string) => `${smile.repeat(199)}${tail}`;
    const cards = [
      card("c-1", { front: { en: long("bz") } }),
      card("c-2", { front: { en: long("by") } }),
      card("c-3", { front: { en: long("a") } }),
      card("c-4", { front: { en: `**${long("c")}**` }, textFormat: SM.markdown }),
    ];
    const sorted = (descending: boolean) =>
      queryCards(
        cards,
        reviews,
        { text: "", field: "any", sort: { key: "front", descending } },
        TODAY,
        plain,
        englishReader,
      ).map((row) => row.card.id);
    // "…bz" and "…by" differ only in their 201st code point, so they sort as equal.
    expect(sorted(false)).toEqual(["c-3", "c-1", "c-2", "c-4"]);
    expect(sorted(true)).toEqual(["c-4", "c-1", "c-2", "c-3"]);
  });

  it("takes no longer to sort sides however much longer than 200 code points they are", () => {
    // Fronts that differ only in case: compared whole, each comparison reads them to the end.
    const layout = (length: number) =>
      Array.from({ length: 400 }, (_, at) =>
        card(`c-${at}`, { front: { en: `${(at % 2 === 0 ? "a" : "A").repeat(length)}${at}` } }),
      );
    const query = {
      text: "",
      field: "any" as const,
      sort: { key: "front" as const, descending: false },
    };
    expect(queryCards(layout(16_375), reviews, query, TODAY, plain, englishReader)).toHaveLength(
      400,
    );
    // Texts eight times as long take no longer to sort, as only their first
    // 200 code points are compared; compared whole, they would take about
    // eight times as long.
    const ratio = growth(
      (length) => {
        const cards = layout(length);
        return () => queryCards(cards, reviews, query, TODAY, plain, englishReader);
      },
      2_000,
      8,
      0.5,
    );
    expect(ratio).toBeLessThan(0.5);
  });

  it("sorts by an id's first 200 code points, however long the ids", () => {
    // Ids that share a long run of digits: compared whole, a numeric
    // comparison reads each run to its end.
    const digits = (length: number) => "1".repeat(length);
    const layout = (length: number) =>
      Array.from({ length: 400 }, (_, at) => card(`${digits(length)}${at}`));
    const query = {
      text: "",
      field: "any" as const,
      sort: { key: "id" as const, descending: false },
    };
    // Ids that differ only past their first 200 code points keep the deck's order.
    expect(
      queryCards(layout(16_375), reviews, query, TODAY, plain, englishReader).map((row) =>
        row.card.id.slice(16_375),
      ),
    ).toEqual(Array.from({ length: 400 }, (_, at) => `${at}`));
    // Ids eight times as long take no longer to sort; compared whole, they
    // would take about eight times as long.
    const ratio = growth(
      (length) => {
        const cards = layout(length);
        return () => queryCards(cards, reviews, query, TODAY, plain, englishReader);
      },
      2_000,
      8,
      0.5,
    );
    expect(ratio).toBeLessThan(0.5);
  });

  it("puts a card without the key last, whichever comes first", () => {
    const query: CardQuery = { ...DEFAULT_CARD_QUERY, sort: { key: "due", descending: false } };
    const sorted = (given: Card[]) =>
      queryCards(given, reviews, query, TODAY, plain, englishReader).map((row) => row.card.id);
    expect(sorted([fresh, iron])).toEqual(["c-iron", "c-fresh"]);
    expect(sorted([iron, fresh])).toEqual(["c-iron", "c-fresh"]);
  });

  it("searches, filters and sorts 5,000 cards in time that grows with the cards", () => {
    const many = Array.from({ length: 5_000 }, (_, i) =>
      card(`c-${i}`, {
        front: { sv: `Ord nummer ${i}`, en: `Word number ${i}` },
        back: { en: `**Meaning** ${i}` },
        frontNote: { en: `Note ${i}` },
        textFormat: SM.markdown,
        distractors: [{ id: `d-${i}`, text: { en: `Wrong ${i}` } }],
      }),
    );
    const reviewsOf = (cards: Card[]): DeckReviews => ({
      direction: "bidirectional",
      states: cards.map((c, i) =>
        state(c.id, {
          intervalDays: i % 40,
          due: `2026-10-${String((i % 28) + 1).padStart(2, "0")}`,
        }),
      ),
    });
    const query: CardQuery = {
      ...DEFAULT_CARD_QUERY,
      text: "méaning 4",
      state: "due",
      sort: { key: "back", descending: true },
    };
    expect(
      queryCards(many, reviewsOf(many), query, TODAY, plain, englishReader).length,
    ).toBeGreaterThan(0);
    // Eight times the cards take about as long as an eighth of them eight
    // times over (a little more, for the sort); work per card that grew with
    // the cards would take eight times as long.
    const ratio = growth(
      (count) => {
        const some = many.slice(0, count);
        const states = reviewsOf(some);
        return () => queryCards(some, states, query, TODAY, plain, englishReader);
      },
      625,
      8,
      4,
    );
    expect(ratio).toBeLessThan(4);
  });
});

describe("queryCards with a wrong option many cards share", () => {
  const languages = 50;
  const shared = {
    id: "shared",
    text: Object.fromEntries(
      Array.from({ length: languages }, (_, i) => [`en-x-a${i}`, `**Wrong** ${i}`]),
    ),
    note: { en: "*Why*" },
  };
  const cards = Array.from({ length: 200 }, (_, i) =>
    card(`c-${i}`, {
      front: { en: `**Front** ${i}` },
      back: { en: `Back ${i}` },
      textFormat: SM.markdown,
      distractors: [shared],
    }),
  );
  const reviews: DeckReviews = { direction: "front-to-back", states: [] };
  const search = (query: Partial<CardQuery>) => {
    const read = vi.fn(plain);
    const rows = queryCards(
      cards,
      reviews,
      { ...DEFAULT_CARD_QUERY, ...query },
      TODAY,
      read,
      englishReader,
    );
    return { ids: rows.map((row) => row.card.id), reads: read.mock.calls.length };
  };

  it("reads the wrong option's texts once for the query, not once per card", () => {
    expect(search({ text: "nothing like it", field: "distractor" })).toEqual({
      ids: [],
      reads: languages + 1,
    });
    // Each card's front and back too, but the shared option once.
    expect(search({ text: "nothing like it" })).toEqual({
      ids: [],
      reads: cards.length * 2 + languages + 1,
    });
    expect(search({ text: "wrong 7" }).ids).toHaveLength(cards.length);
  });

  it("reads a copy of the option per card once, as a cache that rebuilds changed data makes", () => {
    const copied = cards.map((each) => ({ ...each, distractors: [structuredClone(shared)] }));
    const read = vi.fn(plain);
    const rows = queryCards(
      copied,
      reviews,
      { ...DEFAULT_CARD_QUERY, text: "nothing like it", field: "distractor" },
      TODAY,
      read,
      englishReader,
    );
    expect({ rows: rows.length, reads: read.mock.calls.length }).toEqual({
      rows: 0,
      reads: languages + 1,
    });
  });

  it("stops at the first text that matches, and reads no text in another language", () => {
    expect(search({ text: "front" })).toEqual({
      ids: cards.map((each) => each.id),
      reads: cards.length,
    });
    expect(search({ text: "wrong", lang: "sv" })).toEqual({ ids: [], reads: 0 });
  });

  it("reads an option a plain card shares with one in Markdown as each reads it", () => {
    const option = { id: "d", text: { en: "**bold**" } };
    const marked = card("c-marked", { textFormat: SM.markdown, distractors: [option] });
    const plainCard = card("c-plain", { distractors: [option] });
    const ids = (text: string) =>
      queryCards(
        [marked, plainCard],
        reviews,
        { ...DEFAULT_CARD_QUERY, text, field: "distractor" },
        TODAY,
        plain,
        englishReader,
      ).map((row) => row.card.id);
    expect(ids("**bold")).toEqual(["c-plain"]);
    expect(ids("bold")).toEqual(["c-marked", "c-plain"]);
  });
});
