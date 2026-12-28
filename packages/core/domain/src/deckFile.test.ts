// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { MAX_PICTURE_HOSTS } from "./deckPictures";
import { describe, expect, it } from "vitest";
import {
  CARD_FORMAT_VERSION,
  DECK_FORMAT_VERSION,
  MAX_CARD_ID_LENGTH,
  MAX_COMPLETED_CHAPTER_CHARACTERS,
  MAX_COMPLETED_CHAPTERS,
  MAX_COMPLETED_CHAPTERS_CHARACTERS,
  MAX_DECK_METADATA,
  type Card,
  type Deck,
} from "./deck";
import {
  deckFileBaseOf,
  deckFileFormatOf,
  deckFileName,
  hasProgress,
  importedDeck,
  type DeckFileContent,
} from "./deckFile";
import type { FsrsState, ReviewState } from "./review";

const POD = "https://pod.example/solid-memo/";
const INSTANCE = "https://other.example/memo/";

function deck(id: string, extra: Partial<Deck> = {}): Deck {
  return {
    id,
    url: `${POD}catalog.ttl#${id}`,
    title: { en: "Capitals" },
    cardsDocumentUrl: `${POD}decks/${id}.ttl`,
    reviewsDocumentUrl: `${POD}reviews/${id}.ttl`,
    createdAt: "2025-01-02T03:04:05.000Z",
    formatVersion: 3,
    direction: "front-to-back",
    authors: [],
    ...extra,
  };
}

const card: Card = {
  id: "card-1",
  url: `${POD}decks/deck-a.ttl#card-1`,
  front: { en: "Sweden" },
  back: { en: "Stockholm" },
  createdAt: "2025-01-03T00:00:00.000Z",
  formatVersion: 2,
  retired: true,
};

const state: ReviewState = {
  cardId: "card-1",
  direction: "front-to-back",
  easeFactor: 2.5,
  intervalDays: 3,
  repetitions: 2,
  due: "2025-02-01",
  firstReviewedAt: "2025-01-04T00:00:00.000Z",
  lastReviewedAt: "2025-01-29T00:00:00.000Z",
  formatVersion: 2,
};

function content(extra: Partial<DeckFileContent> = {}): DeckFileContent {
  return {
    deck: deck("deck-a", {
      course: true,
      completedChapters: ["https://lib.example/c.ttl#ch1"],
      cardLanguage: "sv",
    }),
    cards: [card],
    reviews: [state],
    upgraded: [],
    dropped: [],
    ...extra,
  };
}

const options = {
  withProgress: true,
  decks: [],
  freshId: "deck-fresh",
  now: "2026-10-10T00:00:00.000Z",
};

describe("deckFileFormatOf", () => {
  it("goes by the extension, whatever its case", () => {
    expect(deckFileFormatOf("a.TTL", "{")).toBe("turtle");
    expect(deckFileFormatOf("a.jsonld", "@prefix")).toBe("jsonld");
    expect(deckFileFormatOf("a.json", "")).toBe("jsonld");
  });

  it("goes by the text when the name says nothing", () => {
    expect(deckFileFormatOf("deck", '  {"@graph": []}')).toBe("jsonld");
    expect(deckFileFormatOf("deck", "[]")).toBe("jsonld");
    expect(deckFileFormatOf("deck", "@prefix sm: <x#> .")).toBe("turtle");
  });
});

describe("deckFileBaseOf", () => {
  it("puts the file's name under the base, escaped", () => {
    expect(deckFileBaseOf("my deck.ttl")).toBe("https://file.solid-memo.invalid/my%20deck.ttl");
  });
});

describe("deckFileName", () => {
  it("names the file after the deck's English title, accents dropped", () => {
    expect(
      deckFileName(deck("d", { title: { sv: "Städer", en: "Capitals of Europe!" } }), "turtle"),
    ).toBe("capitals-of-europe.ttl");
    expect(deckFileName(deck("d", { title: { sv: "Städer i Sverige" } }), "jsonld")).toBe(
      "stader-i-sverige.jsonld",
    );
  });

  it("keeps it short, and names it deck when nothing is left", () => {
    expect(deckFileName(deck("d", { title: { ja: "日本" } }), "turtle")).toBe("deck.ttl");
    const long = deckFileName(deck("d", { title: { en: `${"a".repeat(59)} b` } }), "turtle");
    expect(long).toBe(`${"a".repeat(59)}.ttl`);
  });
});

describe("importedDeck", () => {
  it("keeps the file's deck id, with the instance's own documents, and the progress when asked", () => {
    const { deck: imported, cards, reviews } = importedDeck(INSTANCE, content(), options);
    expect(imported).toMatchObject({
      id: "deck-a",
      url: `${INSTANCE}catalog.ttl#deck-a`,
      cardsDocumentUrl: `${INSTANCE}decks/deck-a.ttl`,
      reviewsDocumentUrl: `${INSTANCE}reviews/deck-a.ttl`,
      createdAt: "2025-01-02T03:04:05.000Z",
      formatVersion: DECK_FORMAT_VERSION,
      course: true,
      completedChapters: ["https://lib.example/c.ttl#ch1"],
      cardLanguage: "sv",
    });
    expect(cards).toEqual([
      { ...card, url: `${INSTANCE}decks/deck-a.ttl#card-1`, formatVersion: CARD_FORMAT_VERSION },
    ]);
    expect(reviews).toEqual([state]);
  });

  it("keeps no more of the deck's metadata than a deck may have", () => {
    const many = Array.from({ length: MAX_DECK_METADATA + 1 }, (_, i) => `k${i}`);
    const file = content({
      deck: deck("deck-a", { authors: many, themes: many, keywords: { ko: many } }),
    });
    const { deck: imported } = importedDeck(INSTANCE, file, options);
    expect(imported.authors).toEqual(many.slice(0, MAX_DECK_METADATA));
    expect(imported.themes).toEqual(many.slice(0, MAX_DECK_METADATA));
    expect(imported.keywords).toEqual({ ko: many.slice(0, MAX_DECK_METADATA) });
  });

  it("refuses a file with a card or wrong option whose id is longer than a deck taken in may have", () => {
    const longest = "c".repeat(MAX_CARD_ID_LENGTH);
    const fits = content({ cards: [{ ...card, id: longest }] });
    expect(importedDeck(INSTANCE, fits, options).cards[0]!.id).toBe(longest);
    expect(() =>
      importedDeck(INSTANCE, content({ cards: [{ ...card, id: `${longest}c` }] }), options),
    ).toThrow(expect.objectContaining({ code: "cardIdTooLong" }));
    const option = { id: `${longest}d`, text: { en: "Oslo" } };
    expect(() =>
      importedDeck(INSTANCE, content({ cards: [{ ...card, distractors: [option] }] }), options),
    ).toThrow(expect.objectContaining({ code: "cardIdTooLong" }));
  });

  it("never brings a deck in paused", () => {
    const file = content({
      deck: deck("deck-a", { pause: { pausedAt: "2026-03-01T12:00:00.000Z" } }),
    });
    expect(importedDeck(INSTANCE, file, options).deck).not.toHaveProperty("pause");
  });

  it("keeps the file's picture hosts, the first MAX_PICTURE_HOSTS of them (GHSA-jmrw-gq3f-r4g6)", () => {
    const hosts = Array.from({ length: 2 * MAX_PICTURE_HOSTS }, (_, i) => `h${i}.example`);
    const file = content({ deck: deck("deck-a", { pictureHosts: hosts }) });
    const { deck: imported } = importedDeck(INSTANCE, file, options);
    expect(imported.pictureHosts).toEqual(hosts.slice(0, MAX_PICTURE_HOSTS));
    const few = content({ deck: deck("deck-a", { pictureHosts: ["a.example"] }) });
    expect(importedDeck(INSTANCE, few, options).deck.pictureHosts).toEqual(["a.example"]);
  });

  it("keeps the FSRS-6 states with the progress", () => {
    const fsrs: FsrsState = {
      cardId: "card-1",
      direction: "front-to-back",
      stability: 4,
      difficulty: 5,
      due: "2025-02-02",
      firstReviewedAt: state.firstReviewedAt,
      lastReviewedAt: state.lastReviewedAt,
      formatVersion: 1,
    };
    const file = content({ fsrsReviews: [fsrs] });
    expect(importedDeck(INSTANCE, file, options).fsrsReviews).toEqual([fsrs]);
    expect(importedDeck(INSTANCE, file, { ...options, withProgress: false }).fsrsReviews).toEqual(
      [],
    );
    expect(importedDeck(INSTANCE, content(), options).fsrsReviews).toEqual([]);
  });

  it("writes a due day that is no date as the day of the last review", () => {
    const fsrs: FsrsState = {
      cardId: "card-1",
      direction: "front-to-back",
      stability: 4,
      difficulty: 5,
      due: "soon",
      firstReviewedAt: state.firstReviewedAt,
      lastReviewedAt: state.lastReviewedAt,
      formatVersion: 1,
    };
    const file = content({ reviews: [{ ...state, due: "zzz" }], fsrsReviews: [fsrs] });
    const { reviews, fsrsReviews } = importedDeck(INSTANCE, file, options);
    expect(reviews).toEqual([{ ...state, due: "2025-01-29" }]);
    expect(fsrsReviews).toEqual([{ ...fsrs, due: "2025-01-29" }]);
  });

  it("keeps at most MAX_COMPLETED_CHAPTERS completed chapters, each once, the course's first", () => {
    const others = Array.from(
      { length: MAX_COMPLETED_CHAPTERS + 1 },
      (_, i) => `https://elsewhere.example/x${i}.ttl#ch1`,
    );
    const release = "https://lib.example/c/v1.ttl#ch1";
    const fromCard = "https://lib.example/c/v0.ttl#ch2";
    const file = content({
      deck: deck("deck-a", {
        sourceUrl: "https://lib.example/c/v1.ttl",
        completedChapters: [release, others[0]!, ...others, fromCard],
      }),
      cards: [{ ...card, fromRelease: "https://lib.example/c/v0.ttl" }],
    });
    expect(importedDeck(INSTANCE, file, options).deck.completedChapters).toEqual([
      release,
      ...others.slice(3),
      fromCard,
    ]);
  });

  it("keeps a course's completed chapters but no more characters of them than a deck keeps", () => {
    const chapters = [
      "https://solid-memo.com/decks/web-accessibility/v1.ttl#ch-perceivable-alternatives",
      "https://solid-memo.com/decks/web-accessibility/v1.ttl#ch-operable",
    ];
    const long = Array.from({ length: MAX_COMPLETED_CHAPTERS }, (_, i) => {
      const head = `https://elsewhere.example/r/c${i}#`;
      return head + "x".repeat(MAX_COMPLETED_CHAPTER_CHARACTERS - head.length);
    });
    const tooLong = `https://elsewhere.example/r#${"x".repeat(MAX_COMPLETED_CHAPTER_CHARACTERS)}`;
    const file = content({
      deck: deck("deck-a", {
        sourceUrl: "https://solid-memo.com/decks/web-accessibility/v1.ttl",
        completedChapters: [...chapters, tooLong, ...long],
      }),
    });
    const kept = importedDeck(INSTANCE, file, options).deck.completedChapters!;
    expect(kept.slice(0, 2)).toEqual(chapters);
    expect(kept).not.toContain(tooLong);
    expect(kept.join("").length).toBeLessThanOrEqual(MAX_COMPLETED_CHAPTERS_CHARACTERS);
  });

  it("leaves the progress out unless asked, a course's deck still one", () => {
    const { deck: imported, reviews } = importedDeck(INSTANCE, content(), {
      ...options,
      withProgress: false,
    });
    expect(imported.completedChapters).toBeUndefined();
    expect(imported.course).toBe(true);
    expect(reviews).toEqual([]);
    const withNone = importedDeck(
      INSTANCE,
      content({ deck: deck("deck-a"), reviews: undefined }),
      options,
    );
    expect(withNone.deck.completedChapters).toBeUndefined();
    expect(withNone.reviews).toEqual([]);
  });

  it("gives the deck a fresh id when the instance has one by its id, or uses a document of its name", () => {
    const same = deck("deck-a", { url: `${INSTANCE}catalog.ttl#deck-a` });
    expect(importedDeck(INSTANCE, content(), { ...options, decks: [same] }).deck.id).toBe(
      "deck-fresh",
    );
    const other = deck("deck-b", { reviewsDocumentUrl: `${INSTANCE}reviews/deck-a.ttl` });
    const imported = importedDeck(INSTANCE, content(), { ...options, decks: [other] }).deck;
    expect(imported).toMatchObject({
      id: "deck-fresh",
      cardsDocumentUrl: `${INSTANCE}decks/deck-fresh.ttl`,
    });
  });

  it("gives the deck a fresh id when its own is none this app would give", () => {
    expect(importedDeck(INSTANCE, content({ deck: deck("a b") }), options).deck.id).toBe(
      "deck-fresh",
    );
  });

  it("gives the deck a fresh id when its id is another subject of the catalog document", () => {
    for (const id of ["catalog", "group-g", "agent-1", "card-1"]) {
      expect(importedDeck(INSTANCE, content({ deck: deck(id) }), options).deck.id).toBe(
        "deck-fresh",
      );
    }
    // A deck's distribution, and a deck whose id is the file deck's distribution.
    const owner = deck("deck-b");
    expect(
      importedDeck(INSTANCE, content({ deck: deck("deck-b-cards") }), {
        ...options,
        decks: [owner],
      }).deck.id,
    ).toBe("deck-fresh");
    const named = deck("deck-a-cards");
    expect(importedDeck(INSTANCE, content(), { ...options, decks: [named] }).deck.id).toBe(
      "deck-fresh",
    );
  });

  it("creates a deck the file gives no creation time of now", () => {
    expect(
      importedDeck(INSTANCE, content({ deck: deck("deck-a", { createdAt: "" }) }), options).deck
        .createdAt,
    ).toBe(options.now);
  });
});

describe("hasProgress", () => {
  it("is review states or completed chapters", () => {
    expect(hasProgress(content())).toBe(true);
    expect(hasProgress(content({ reviews: undefined }))).toBe(true);
    expect(hasProgress(content({ deck: deck("deck-a"), reviews: [] }))).toBe(false);
    expect(
      hasProgress(content({ deck: deck("deck-a", { completedChapters: [] }), reviews: undefined })),
    ).toBe(false);
  });
});
