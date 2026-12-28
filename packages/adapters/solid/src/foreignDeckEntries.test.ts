// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

/**
 * A card, distractor or review state whose subject says more than Solid
 * Memo writes of one (isDeckEntryShaped), a class or a property of
 * another app's, loses only Solid Memo's statements when it is removed:
 * by hand, by a bulk edit, by a library upgrade's write, or with its
 * review states. It is no longer read as one, and the rest of what the
 * subject says stays, as it does when the whole deck goes. The pod is a
 * local one, every write checked against the shapes.
 */
import { describe, expect, it } from "vitest";
import { SHAPE_SOURCES, shapesFetch } from "@solid-memo/vocab/tooling/testing/shapeSources";
import type { ReviewState } from "@solid-memo/domain/review";
import { SHAPES } from "@solid-memo/vocab/descriptors.generated";
import {
  buildThing,
  createSolidDataset,
  createThing,
  getInteger,
  getStringNoLocale,
  getThing,
  getUrlAll,
  setThing,
} from "@solid-memo/solid-client/rdf";
import { withoutDeckEntries } from "./deckEntries";
import { getSolidDatasetOrNull, saveDataset } from "./datasets";
import { createLocalPod } from "./localPod";
import { createMemoryResourceStore } from "./memoryResourceStore";
import { createShaclShapeValidator } from "./shaclShapeValidator";
import { integerLiteral } from "./testing/literals";
import { createSolidDeckRepository } from "./solidDeckRepository";
import { createSolidReviewStateRepository } from "./solidReviewStateRepository";
import { RDF, SCHEMA, SM } from "./vocab";

const POD = "https://pod.example/";
const FOAF_PERSON = "http://xmlns.com/foaf/0.1/Person";
const FOAF_NAME = "http://xmlns.com/foaf/0.1/name";
const OIDC_ISSUER = "http://www.w3.org/ns/solid/terms#oidcIssuer";
const ISSUER = "https://issuer.example/";
const OTHER_ANSWER = "https://elsewhere.example/answer";
const SCHEMA_ANSWER = "https://schema.org/Answer";

const STATE: Omit<ReviewState, "cardId"> = {
  direction: "front-to-back",
  due: "2026-12-01",
  intervalDays: 30,
  easeFactor: 2.5,
  repetitions: 5,
  firstReviewedAt: "2026-10-01T10:00:00.000Z",
  lastReviewedAt: "2026-11-01T10:00:00.000Z",
  formatVersion: 2,
};

/** Adds another app's statements to the subject at `url` of the document at `documentUrl`. */
async function plant(
  fetch: typeof globalThis.fetch,
  documentUrl: string,
  url: string,
  more: (builder: ReturnType<typeof buildThing>) => ReturnType<typeof buildThing> = (b) => b,
) {
  const dataset = (await getSolidDatasetOrNull(documentUrl, fetch))!;
  const builder = buildThing(getThing(dataset, url)!)
    .addUrl(RDF.type, FOAF_PERSON)
    .addStringNoLocale(FOAF_NAME, "Alice")
    .addUrl(OIDC_ISSUER, ISSUER);
  await saveDataset(documentUrl, setThing(dataset, more(builder).build()), fetch);
}

/** What another app said of the subject at `url`, and whether Solid Memo's statements of it are gone. */
async function left(fetch: typeof globalThis.fetch, documentUrl: string, url: string) {
  const thing = getThing((await getSolidDatasetOrNull(documentUrl, fetch))!, url)!;
  return {
    types: getUrlAll(thing, RDF.type),
    name: getStringNoLocale(thing, FOAF_NAME),
    issuer: getUrlAll(thing, OIDC_ISSUER),
    stamp: getInteger(thing, SM.formatVersion),
    answers: getUrlAll(thing, SCHEMA.suggestedAnswer),
  };
}

/**
 * Another app's statements, kept, and none of Solid Memo's but the
 * format stamp, which another record of Solid Memo's may have too: a
 * card's (7) unless `stamp` says otherwise.
 */
function foreignOnly(stamp = 7) {
  return { types: [FOAF_PERSON], name: "Alice", issuer: [ISSUER], stamp, answers: [] };
}

/** A deck with one card, its distractor and its progress, and a second card that stays. */
async function setup() {
  let n = 0;
  const fetch = createLocalPod({
    root: POD,
    store: createMemoryResourceStore(),
    newEtag: () => `"e${n++}"`,
  });
  const validator = createShaclShapeValidator({ fetch, shapesFetch, ...SHAPE_SOURCES }).over(fetch);
  const decks = createSolidDeckRepository({
    fetch,
    now: () => new Date("2026-11-13T00:00:00Z"),
    randomId: () => `r${n++}`,
    checkWrite: validator.checkSubjects,
  });
  const reviews = createSolidReviewStateRepository({
    fetch,
    randomId: () => `s${n++}`,
    checkWrite: validator.checkSubjects,
  });
  const deck = await decks.createDeck(`${POD}memo/`, { en: "Capitals" });
  const card = await decks.addCard(deck, {
    front: { en: "Capital of France?" },
    back: { en: "Paris" },
    distractors: [{ id: "lyon", text: { en: "Lyon" } }],
  });
  const other = await decks.addCard(deck, {
    front: { en: "Capital of Spain?" },
    back: { en: "Madrid" },
  });
  await reviews.applyReviewChanges(deck, {
    save: [
      { ...STATE, cardId: card.id },
      { ...STATE, cardId: other.id },
    ],
    remove: [],
  });
  const distractor = `${deck.cardsDocumentUrl}#lyon`;
  const state = `${deck.reviewsDocumentUrl}#${card.id}`;
  const cardIds = async () => (await decks.listCards(deck)).map((one) => one.id);
  const progress = async () => (await reviews.listReviewStates(deck)).sm2.map((one) => one.cardId);
  return { fetch, decks, reviews, deck, card, other, distractor, state, cardIds, progress };
}

describe("a card whose subject says more than a card of Solid Memo's", () => {
  it("is listed, and removing it keeps what the rest of its subject says", async () => {
    const { fetch, decks, deck, card, other, cardIds } = await setup();
    await plant(fetch, deck.cardsDocumentUrl, card.url, (b) =>
      b.addUrl(SCHEMA.suggestedAnswer, OTHER_ANSWER),
    );
    expect(await cardIds()).toEqual([card.id, other.id]);
    await decks.removeCard(deck, (await decks.listCards(deck))[0]);
    expect(await cardIds()).toEqual([other.id]);
    expect(await left(fetch, deck.cardsDocumentUrl, card.url)).toEqual({
      ...foreignOnly(),
      answers: [OTHER_ANSWER],
    });
  });

  it("keeps the rest of its subject when a bulk edit removes it", async () => {
    const { fetch, decks, deck, card, other, cardIds } = await setup();
    await plant(fetch, deck.cardsDocumentUrl, card.url);
    await decks.applyCardChanges(deck, { save: [], remove: [card.id] });
    expect(await cardIds()).toEqual([other.id]);
    expect(await left(fetch, deck.cardsDocumentUrl, card.url)).toEqual(foreignOnly());
  });

  it("keeps the rest of its subject when a library upgrade's write removes it", async () => {
    const { fetch, decks, deck, card, other, cardIds } = await setup();
    await plant(fetch, deck.cardsDocumentUrl, card.url);
    const write = await decks.prepareCardChanges(deck, { save: [], remove: [card.id] });
    expect(await cardIds()).toEqual([card.id, other.id]);
    await write();
    expect(await cardIds()).toEqual([other.id]);
    expect(await left(fetch, deck.cardsDocumentUrl, card.url)).toEqual(foreignOnly());
  });
});

describe("a distractor whose subject says more than one of Solid Memo's", () => {
  it("keeps the rest of its subject when its card is removed", async () => {
    const { fetch, decks, deck, card, distractor, other, cardIds } = await setup();
    await plant(fetch, deck.cardsDocumentUrl, distractor);
    await decks.removeCard(deck, card);
    expect(await cardIds()).toEqual([other.id]);
    // schema:Answer is no class of Solid Memo's own: another app's answer may say it too.
    expect(await left(fetch, deck.cardsDocumentUrl, distractor)).toEqual({
      ...foreignOnly(1),
      types: [SCHEMA_ANSWER, FOAF_PERSON],
    });
  });
});

describe("a card another card names as its distractor, whose subject says more than Solid Memo's", () => {
  const DCTERMS_CREATED = "http://purl.org/dc/terms/created";
  const DCTERMS_SUBJECT = "http://purl.org/dc/terms/subject";
  const TOPIC = "https://topic.example/x";

  it("loses only its card statements when it is removed, and keeps its format stamp", async () => {
    const { fetch, decks, deck, card, other } = await setup();
    // An earlier version's subject typed both a card and a distractor, which the other card names.
    const dataset = (await getSolidDatasetOrNull(deck.cardsDocumentUrl, fetch))!;
    const namer = buildThing(getThing(dataset, other.url)!).addUrl(SM.distractor, card.url).build();
    await saveDataset(deck.cardsDocumentUrl, setThing(dataset, namer), fetch);
    await plant(fetch, deck.cardsDocumentUrl, card.url, (b) =>
      b
        .addUrl(RDF.type, SM.Distractor)
        .addStringNoLocale(SM.distractorText, "Lyon")
        .addUrl(SCHEMA.suggestedAnswer, OTHER_ANSWER)
        .addStringNoLocale(DCTERMS_CREATED, "2020-01-01")
        .addUrl(DCTERMS_SUBJECT, TOPIC)
        .addUrl(SM.textFormat, SM.markdown)
        .setInteger(SM.formatVersion, 4),
    );
    await decks.removeCard(deck, (await decks.listCards(deck)).find((one) => one.id === card.id)!);
    const thing = getThing((await getSolidDatasetOrNull(deck.cardsDocumentUrl, fetch))!, card.url)!;
    expect(getUrlAll(thing, RDF.type).sort()).toEqual([FOAF_PERSON, SM.Distractor].sort());
    expect(getStringNoLocale(thing, FOAF_NAME)).toBe("Alice");
    expect(getStringNoLocale(thing, SM.distractorText)).toBe("Lyon");
    expect(getUrlAll(thing, SCHEMA.suggestedAnswer)).toEqual([OTHER_ANSWER]);
    expect(getStringNoLocale(thing, DCTERMS_CREATED)).toBe("2020-01-01");
    expect(getUrlAll(thing, DCTERMS_SUBJECT)).toEqual([TOPIC]);
    expect(getUrlAll(thing, SM.textFormat)).toEqual([SM.markdown]);
    expect(getInteger(thing, SM.formatVersion)).toBe(4);
    expect(getStringNoLocale(thing, SM.front)).toBeNull();
    expect(getUrlAll(thing, SM.distractor)).toEqual([]);
  });
});

describe("a review state whose subject says more than one of Solid Memo's", () => {
  it("keeps the rest of its subject when its card is removed", async () => {
    const { fetch, decks, deck, card, other, state, progress } = await setup();
    await plant(fetch, deck.reviewsDocumentUrl, state);
    expect(await progress()).toEqual([card.id, other.id]);
    await decks.removeCard(deck, card);
    expect(await progress()).toEqual([other.id]);
    expect(await left(fetch, deck.reviewsDocumentUrl, state)).toEqual(foreignOnly(2));
  });

  it("keeps the rest of its subject when the state read is removed", async () => {
    const { fetch, reviews, deck, card, other, state, progress } = await setup();
    await plant(fetch, deck.reviewsDocumentUrl, state);
    await reviews.applyReviewChanges(deck, {
      save: [],
      remove: [{ cardId: card.id, direction: "front-to-back" }],
    });
    expect(await progress()).toEqual([other.id]);
    expect(await left(fetch, deck.reviewsDocumentUrl, state)).toEqual(foreignOnly(2));
  });

  it("keeps the rest of its subject when every state of its card is removed", async () => {
    const { fetch, reviews, deck, card, other, state, progress } = await setup();
    await plant(fetch, deck.reviewsDocumentUrl, state);
    await reviews.applyReviewChanges(deck, {
      save: [],
      remove: [{ cardId: card.id, direction: "front-to-back" }],
      every: true,
    });
    expect(await progress()).toEqual([other.id]);
    expect(await left(fetch, deck.reviewsDocumentUrl, state)).toEqual(foreignOnly(2));
  });
});

describe("a record of Solid Memo's own that also says it is a card", () => {
  const DOC = `${POD}memo/main/catalog.ttl`;
  const CHAPTER = SHAPES.chapter[1].targetClass;

  it("keeps its class, its format stamp and its text format when the card is removed", () => {
    const record = buildThing(createThing({ url: `${DOC}#record` }))
      .addUrl(RDF.type, CHAPTER)
      .addLiteral(SM.formatVersion, integerLiteral(1))
      .addUrl(SM.textFormat, SM.markdown)
      .addUrl(RDF.type, SM.Card)
      .addStringNoLocale(SM.front, "Front")
      .addStringNoLocale(SM.back, "Back")
      .build();
    const thing = getThing(
      withoutDeckEntries(setThing(createSolidDataset(), record), [record.url]),
      record.url,
    )!;
    expect(getUrlAll(thing, RDF.type)).toEqual([CHAPTER]);
    expect(getInteger(thing, SM.formatVersion)).toBe(1);
    expect(getUrlAll(thing, SM.textFormat)).toEqual([SM.markdown]);
    expect(getStringNoLocale(thing, SM.front)).toBeNull();
    expect(getStringNoLocale(thing, SM.back)).toBeNull();
  });

  it("keeps a class given as a literal when the card is removed", () => {
    const card = buildThing(createThing({ url: `${DOC}#card` }))
      .addUrl(RDF.type, SM.Card)
      .addStringNoLocale(RDF.type, "ex:Thing")
      .addStringNoLocale(SM.front, "Front")
      .addStringNoLocale(SM.back, "Back")
      .build();
    const thing = getThing(
      withoutDeckEntries(setThing(createSolidDataset(), card), [card.url]),
      card.url,
    )!;
    expect(getUrlAll(thing, RDF.type)).toEqual([]);
    expect(getStringNoLocale(thing, RDF.type)).toBe("ex:Thing");
    expect(getStringNoLocale(thing, SM.front)).toBeNull();
  });

  it("passes by a url the document has no subject at", () => {
    const dataset = createSolidDataset();
    expect(withoutDeckEntries(dataset, [`${DOC}#none`])).toBe(dataset);
  });
});
