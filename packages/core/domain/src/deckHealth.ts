// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { SM } from "@solid-memo/vocab/vocab.generated";
import { agentUrlOf } from "./agentRecord";
import { distributionUrlOf } from "./dcat";
import {
  activeCards,
  isMarkdown,
  type Card,
  type CardContent,
  type CardTextPart,
  type Deck,
} from "./deck";
import { unlikeRelease } from "./deckLanguages";
import { derivedOnceOf } from "./frozen";
import { canonicalUrlOf, catalogUrlOf, documentKeyOf } from "./instanceLayout";
import { PathMap, piecesOf, TextMap } from "./pathKeys";
import { listedFindings, MARKDOWN_TEXT_LIMIT, type FieldRuleName } from "./release/markdownFields";
import type { MarkdownFinding } from "./release/problems";
import { reviewKeyOf } from "./reviewRecord";
import { documentUrlOf, fragmentIdOf } from "./subjectUrl";
import {
  summarize,
  withUnclaimed,
  type DocumentReport,
  type SubjectReport,
  type ValidationReport,
} from "./validation";

/**
 * Everything wrong with one deck, for the Studio's health screen
 * (docs/studio.md): what the shape check found in its entry and its
 * documents, the card sides that do not state their language, cards
 * that say the same, and text in Markdown that would not show as its
 * author meant. Each problem in a card names where in it, so the screen
 * can link to that field of the card inspector. The Markdown check and
 * the plain text of Markdown are the markdown package's, which the
 * caller passes in: the domain reads no Markdown.
 */

/** Where in a card a problem is: a text of its content, one of its wrong options (its text or its note), or its review state. */
export type CardPlace =
  | { tab: "content"; part?: CardTextPart }
  | { tab: "distractors"; distractor: string; part?: "text" | "note" }
  | { tab: "schedule" };

/** A card, and where in it a problem is. */
export interface CardSpot {
  card: Card;
  place: CardPlace;
}

/** What reads a deck's text in Markdown: its plain text, and what would not show as meant in a field held to a rule. */
export interface DeckTextCheck<F extends MarkdownFinding> {
  plain: (text: string) => string;
  check: (text: string, rule: FieldRuleName) => readonly F[];
}

/** A finding of the Markdown check in one language's text of a card. */
export interface CardMarkdownProblem<F extends MarkdownFinding> extends CardSpot {
  /** The text's language tag, "" when it states none. */
  language: string;
  finding: F;
}

export interface DeckHealth<F extends MarkdownFinding = MarkdownFinding> {
  /** The shape check of the deck's entry (its distribution and its authors) in the catalog, and of its cards and reviews documents. */
  report: ValidationReport;
  /**
   * The fronts and backs that do not state their language, of the cards
   * the user may settle (unlikeRelease); null when the release the deck
   * was copied from could not be read, so which those are is not known.
   */
  unstated: CardSpot[] | null;
  /** Cards in use that say the same, each group in the deck's order (duplicateCardsOf). */
  duplicates: Card[][];
  /** What the Markdown check found, up to MARKDOWN_TEXT_LIMIT of a text and MARKDOWN_DECK_LIMIT in all (cardMarkdownProblems). */
  markdown: CardMarkdownProblem<F>[];
  /** How many more findings the Markdown check made than `markdown` holds. */
  markdownMore: number;
}

/** At most how many findings of the Markdown check the deck's health holds in all. */
export const MARKDOWN_DECK_LIMIT = 500;

/** The text predicates of a card, by the part of its content they hold. */
const PARTS: ReadonlyMap<string, CardTextPart> = new Map([
  [SM.front, "front"],
  [SM.back, "back"],
  [SM.frontImageDescription, "frontImageDescription"],
  [SM.frontLabel, "frontLabel"],
  [SM.frontNote, "frontNote"],
  [SM.backImageDescription, "backImageDescription"],
  [SM.backLabel, "backLabel"],
  [SM.backNote, "backNote"],
]);

/** The parts of a card the deck health reads Markdown in, and the rule each is held to (as the card editor holds them). */
const MARKDOWN_PARTS: readonly {
  part: CardTextPart;
  rule: (card: CardContent) => FieldRuleName;
}[] = [
  { part: "front", rule: () => "side" },
  { part: "back", rule: (card) => ((card.distractors?.length ?? 0) > 0 ? "option" : "side") },
  { part: "frontLabel", rule: () => "side" },
  { part: "backLabel", rule: () => "side" },
  { part: "frontNote", rule: () => "prose" },
  { part: "backNote", rule: () => "prose" },
];

/**
 * The part of the report about one deck of the instance (`report`, as
 * the instance's check gives it): in the catalog, the deck's entry, its
 * distribution and its authors' agent nodes (as the deck is written);
 * its cards and reviews documents whole.
 */
export function deckReport(report: ValidationReport, deck: Deck): ValidationReport {
  const own = ownSubjectUrls(deck);
  const catalog = documentUrlOf(deck.url);
  // Each of the deck's documents once, under the address the deck names it by,
  // when the report has it under another spelling (ValidationReport.spellings).
  const named = new Map<string, string>();
  for (const url of [deck.cardsDocumentUrl, deck.reviewsDocumentUrl]) {
    const of = report.spellings?.find((spelling) => spelling.url === url)?.of ?? url;
    if (!named.has(of)) named.set(of, url);
  }
  const documents = report.documents.flatMap((document) => {
    if (document.url === catalog) return [{ ...document, subjects: ownIn(document, own) }];
    const url = named.get(document.url);
    if (url === undefined) return [];
    return [url === document.url ? document : { ...document, url }];
  });
  return withUnclaimed(
    summarize(report.instanceUrl, documents),
    (report.unclaimed ?? []).filter((one) => one.deckUrl === deck.url),
  );
}

/** The deck's subjects in the catalog: its entry, its distribution and its authors' agent nodes. */
function ownSubjectUrls(deck: Deck): string[] {
  return [
    deck.url,
    distributionUrlOf(deck.url),
    ...deck.authors.map((author) => agentUrlOf(deck.url, author)),
  ];
}

/** Where each subject of a list is, by its address: indexed once per list (placesOf). */
const PLACES = new WeakMap<readonly SubjectReport[], TextMap<number[]>>();

/**
 * Where in the list the subjects at these addresses are, in the list's
 * order. The list is indexed once, however many decks look in it: the
 * catalog's report holds a subject of every deck, and each deck's
 * health, and each merge of it into the instance's (withDeckReport),
 * looks up only its own (GHSA-pgw5-wjgx-h9vv). Reports are never
 * changed once made.
 */
function placesOf(subjects: readonly SubjectReport[], urls: readonly string[]): number[] {
  let places = PLACES.get(subjects);
  if (places === undefined) {
    const index = new TextMap<number[]>();
    subjects.forEach((subject, at) => {
      const of = index.get(subject.url);
      if (of === undefined) index.set(subject.url, [at]);
      else of.push(at);
    });
    PLACES.set(subjects, (places = index));
  }
  const looked = new TextMap<true>();
  const found: number[] = [];
  for (const url of urls) {
    if (looked.has(url)) continue;
    looked.set(url, true);
    for (const at of places.get(url) ?? []) found.push(at);
  }
  return found.sort((a, b) => a - b);
}

/** The subjects of the document at these addresses, in its order (placesOf). */
function ownIn(document: DocumentReport, urls: readonly string[]): SubjectReport[] {
  return placesOf(document.subjects, urls).map((at) => document.subjects[at]!);
}

/** Whether two lists of subjects report the same: each the same report, or one alike. */
function sameSubjects(a: readonly SubjectReport[], b: readonly SubjectReport[]): boolean {
  return (
    a.length === b.length &&
    a.every((one, at) => one === b[at] || JSON.stringify(one) === JSON.stringify(b[at]))
  );
}

/**
 * The catalog's report in the instance's check (`document`) with the
 * deck's subjects (`own`) as a later check of it found them (`update`):
 * the same report when they are the same (the deck's check reused what
 * the instance's found), so a merge looks only at the deck's own
 * subjects and the instance's report keeps the catalog's count of
 * violations (summarize); else the others where they were, and the
 * deck's at the end.
 */
function withOwnSubjects(
  document: DocumentReport,
  own: readonly string[],
  update: DocumentReport,
): DocumentReport {
  const places = placesOf(document.subjects, own);
  if (
    JSON.stringify({ ...document, subjects: [] }) === JSON.stringify({ ...update, subjects: [] }) &&
    sameSubjects(
      places.map((at) => document.subjects[at]!),
      update.subjects,
    )
  )
    return document;
  const skipped = new Set(places);
  return {
    ...update,
    subjects: [...document.subjects.filter((_, at) => !skipped.has(at)), ...update.subjects],
  };
}

/**
 * The instance's check (`report`) with its part about one deck (as
 * deckReport takes it) in place of what a later check of the deck
 * found (`part`), so a deck checked again is held, or let go, by what
 * that check found, without the whole instance being checked again.
 * Each document of `part` takes the place of the same one in `report`,
 * where it was: the catalog only in the deck's subjects (an unchanged
 * catalog comes back with none, its own all conforming), looked up
 * rather than searched for, and left as it was when they are the same
 * (withOwnSubjects), so a merge does not pass over the whole catalog. A document
 * `part` does not hold stays as it was; one `report` did not hold (a
 * deck made since it was made) comes at the end. A document `part`
 * found unclaimed for the deck is not put in: the instance's check
 * leaves such a document out, as it may be anyone's (a deck's health
 * still shows it, unread say), and it would hold back every deck that
 * names it for data that is not theirs.
 */
export function withDeckReport(
  report: ValidationReport,
  deck: Deck,
  part: ValidationReport,
): ValidationReport {
  const own = ownSubjectUrls(deck);
  const catalog = documentUrlOf(deck.url);
  // Keyed by pieces (TextMap), as the check's own test of them is: an address may be longer than V8 hashes all of.
  const unclaimed = new TextMap<true>();
  for (const one of part.unclaimed ?? []) {
    if (one.deckUrl !== deck.url) continue;
    for (const url of one.documents) unclaimed.set(documentKeyOf(documentUrlOf(url)), true);
  }
  // A document the deck names by another spelling takes the place of the one the report has it as.
  const spelled = new Map((report.spellings ?? []).map(({ url, of }) => [url, of]));
  const fresh = new Map(
    part.documents
      .filter((document) => !unclaimed.has(documentKeyOf(documentUrlOf(document.url))))
      .map((document) => {
        const of = spelled.get(document.url);
        return [of ?? document.url, of === undefined ? document : { ...document, url: of }];
      }),
  );
  const documents = report.documents.map((document) => {
    const update = fresh.get(document.url);
    if (update === undefined) return document;
    return update.url === catalog ? withOwnSubjects(document, own, update) : update;
  });
  const known = new Set(report.documents.map((document) => document.url));
  return withUnclaimed(
    summarize(
      report.instanceUrl,
      [...documents, ...[...fresh.values()].filter((document) => !known.has(document.url))],
      report.spellings,
    ),
    [
      ...(report.unclaimed ?? []).filter((one) => one.deckUrl !== deck.url),
      ...(part.unclaimed ?? []).filter((one) => one.deckUrl === deck.url),
    ],
  );
}

/**
 * The deck of an instance a subject is about (`deckOfSubjectsIn`), given
 * the document it was found in: the deck whose entry or distribution it
 * is, when it was found in the instance's catalog, or the deck whose
 * cards or reviews document it was found in; undefined for any other
 * subject.
 */
export type DeckOfSubject = (subjectUrl: string, documentUrl: string) => Deck | undefined;

/**
 * Which of the instance's decks each subject is about, for the
 * instance's health screen. A subject counts as a deck's entry or
 * distribution only when it was found in the catalog's document, where
 * the deck list reads them, compared as a request sends both addresses;
 * any other subject counts only through the document it was found in,
 * as the data check sets decks aside (`deckSetAside`). The decks'
 * entries, distributions and documents are indexed once, so each lookup
 * takes constant time however many decks and subjects there are; where
 * a subject matches more than one deck, the first in the decks' order
 * wins.
 */
export function deckOfSubjectsIn(instanceUrl: string, decks: readonly Deck[]): DeckOfSubject {
  const catalog = canonicalUrlOf(catalogUrlOf(instanceUrl));
  const bySubject = new Map<string, number>();
  const byDocument = new Map<string, number>();
  const first = (map: Map<string, number>, key: string, index: number) => {
    if (!map.has(key)) map.set(key, index);
  };
  decks.forEach((deck, index) => {
    first(bySubject, deck.url, index);
    first(bySubject, distributionUrlOf(deck.url), index);
    first(byDocument, deck.cardsDocumentUrl, index);
    first(byDocument, deck.reviewsDocumentUrl, index);
  });
  return (subjectUrl, documentUrl) => {
    const inCatalog = catalog !== null && canonicalUrlOf(documentUrl) === catalog;
    const index = Math.min(
      (inCatalog ? bySubject.get(subjectUrl) : undefined) ?? Number.POSITIVE_INFINITY,
      byDocument.get(documentUrl) ?? Number.POSITIVE_INFINITY,
    );
    return decks[index];
  };
}

/**
 * Where a subject of the deck's documents points (`cardSpotsOf`): the
 * card it is about, and where in it the predicate `path` points; null
 * for any other subject.
 */
export type CardSpotOf = (subjectUrl: string, path?: string) => CardSpot | null;

/**
 * The card a subject of the deck's documents is about, and where in it
 * the predicate `path` points: a card's text, a wrong option of it, or
 * its review state; null for any other subject (the deck's entry, one
 * the deck has no card for). The cards and their wrong options are
 * indexed once, so each lookup takes constant time however many cards,
 * wrong options and subjects there are; where two share an id, the
 * first card in the deck's order wins. A subject's document is compared
 * with the deck's as a request sends both addresses (canonicalUrlOf):
 * the check of a document many decks name is shared by them all, and
 * reports it in one spelling of its address, maybe not the deck's.
 */
export function cardSpotsOf(deck: Deck, cards: readonly Card[]): CardSpotOf {
  const byId = new Map<string, Card>();
  const ownerOf = new Map<string, Card>();
  for (const card of cards) {
    if (!byId.has(card.id)) byId.set(card.id, card);
    for (const distractor of card.distractors ?? []) {
      if (!ownerOf.has(distractor.id)) ownerOf.set(distractor.id, card);
    }
  }
  const reviewsDocument = asSent(deck.reviewsDocumentUrl);
  const cardsDocument = asSent(deck.cardsDocumentUrl);
  return (subjectUrl, path) => {
    const document = asSent(documentUrlOf(subjectUrl));
    const id = fragmentIdOf(subjectUrl);
    if (document === reviewsDocument) {
      const card = byId.get(reviewKeyOf(id).cardId);
      return card === undefined ? null : { card, place: { tab: "schedule" } };
    }
    if (document !== cardsDocument) return null;
    const card = byId.get(id);
    if (card !== undefined) {
      const part = path === undefined ? undefined : PARTS.get(path);
      return { card, place: part === undefined ? { tab: "content" } : { tab: "content", part } };
    }
    const owner = ownerOf.get(id);
    if (owner === undefined) return null;
    const part =
      path === SM.distractorText ? "text" : path === SM.distractorNote ? "note" : undefined;
    return {
      card: owner,
      place: { tab: "distractors", distractor: id, ...(part === undefined ? {} : { part }) },
    };
  };
}

/** An address as a request sends it (canonicalUrlOf); as written, for text that is none. */
function asSent(url: string): string {
  return canonicalUrlOf(url) ?? url;
}

/**
 * A side's parts as compared: how many texts it has, then for each
 * language, in the order of their tags, its tag, the length of its plain
 * text with white space collapsed and that text in pieces (piecesOf);
 * then whether it has a picture, and its picture. Each part is a step of
 * a path (duplicateCardsOf), never joined into one string: V8 hashes a
 * string longer than 16,383 characters by its length alone, so a map
 * keyed by many such strings of one length finds a key only by comparing
 * it with every other. A text read is held to that length, but its plain
 * text is not: Markdown's plain text can be longer than the text, as a
 * table's cells are joined with " | ". The length says where a text's
 * pieces end.
 */
function sideParts(
  text: Readonly<Record<string, string>>,
  image: string | undefined,
  plain: (text: string) => string,
): string[] {
  const texts = Object.entries(text)
    .map(([tag, value]) => [tag, plain(value).replace(/\s+/g, " ").trim()] as const)
    .sort(([a], [b]) => (a < b ? -1 : 1));
  return [
    String(texts.length),
    ...texts.flatMap(([tag, value]) => [tag, String(value.length), ...piecesOf(value)]),
    image === undefined ? "" : "image",
    image ?? "",
  ];
}

/**
 * The deck's cards in use that say the same: the same front and the same
 * back, as plain text (`plain` gives that of a card in Markdown), in the
 * same languages, white space aside, and the same pictures. Case counts:
 * "May" and "may" differ. Each group holds two or more cards, in the
 * deck's order, and the groups come in the order of their first card.
 */
export function duplicateCardsOf(
  cards: readonly Card[],
  plain: (text: string) => string,
): Card[][] {
  const groups = new PathMap<Card[]>();
  for (const card of activeCards(cards)) {
    const read = isMarkdown(card.textFormat) ? plain : (text: string) => text;
    const path = [
      ...sideParts(card.front, card.frontImageUrl, read),
      ...sideParts(card.back, card.backImageUrl, read),
    ];
    const group = groups.get(path);
    if (group === undefined) groups.set(path, [card]);
    else group.push(card);
  }
  return [...groups.values()].filter((group) => group.length > 1);
}

/**
 * What `check` finds in the text of the deck's cards in use written in
 * Markdown, each language's, in the order of the cards and of their
 * fields, as the card editor hints at it: the sides and the labels held
 * to the rule of a side (the back to an option's, when the card has
 * wrong options), the notes to prose's, and each wrong option's text to
 * an option's and its note to prose's. A text with no words is skipped.
 * A wrong option that several cards share is checked once, its findings
 * given at the first of those cards: it is known by its id, which names
 * one subject of the cards document (writeDistractors), so a copy of it
 * per card is checked once too.
 *
 * A text can give any number of findings, so it holds at most
 * MARKDOWN_TEXT_LIMIT of each text's, and MARKDOWN_DECK_LIMIT in all,
 * and counts the rest (`more`), those the check itself only counted
 * (listedFindings) among them, so the counts stay whole.
 */
export function cardMarkdownProblems<F extends MarkdownFinding>(
  cards: readonly Card[],
  check: DeckTextCheck<F>["check"],
): { problems: CardMarkdownProblem<F>[]; more: number } {
  const problems: CardMarkdownProblem<F>[] = [];
  let more = 0;
  const add = (
    card: Card,
    place: CardPlace,
    text: Readonly<Record<string, string>> | undefined,
    rule: FieldRuleName,
  ) => {
    for (const [language, value] of Object.entries(text ?? {})) {
      if (value.trim() === "") continue;
      const found = listedFindings(check(value, rule));
      const take = Math.min(
        found.listed.length,
        MARKDOWN_TEXT_LIMIT,
        MARKDOWN_DECK_LIMIT - problems.length,
      );
      for (const finding of found.listed.slice(0, take))
        problems.push({ card, place, language, finding });
      more += found.listed.length - take + found.more;
    }
  };
  const checked = new Set<string>();
  for (const card of activeCards(cards).filter((each) => isMarkdown(each.textFormat))) {
    for (const { part, rule } of MARKDOWN_PARTS)
      add(card, { tab: "content", part }, card[part], rule(card));
    for (const distractor of card.distractors ?? []) {
      if (checked.has(distractor.id)) continue;
      checked.add(distractor.id);
      add(
        card,
        { tab: "distractors", distractor: distractor.id, part: "text" },
        distractor.text,
        "option",
      );
      add(
        card,
        { tab: "distractors", distractor: distractor.id, part: "note" },
        distractor.note,
        "prose",
      );
    }
  }
  return { problems, more };
}

/**
 * The fronts and backs that do not state their language (untagged, ""),
 * of the cards the user may settle: all but those still as the release
 * the deck was copied from has them (`release`; see unlikeRelease).
 */
export function unstatedSides(
  cards: readonly Card[],
  release: readonly (CardContent & { id: string })[] = [],
): CardSpot[] {
  return unlikeRelease(cards, release).flatMap((card) =>
    (["front", "back"] as const)
      .filter((side) => "" in card[side])
      .map((part) => ({ card, place: { tab: "content" as const, part } })),
  );
}

/** What deckHealth finds of a cards document alone, its cards as one frozen array and the text check (deckText). */
type DocumentText<F extends MarkdownFinding> = Pick<
  DeckHealth<F>,
  "duplicates" | "markdown" | "markdownMore"
>;

/** What deckHealth found of each cards document, by its cards and the text check: see deckText. */
const TEXTS = new WeakMap<object, WeakMap<object, Map<string, DocumentText<MarkdownFinding>>>>();

/** The sides to settle (unstatedSides), by the cards and the release: see unstatedOnce. */
const UNSTATED = new WeakMap<object, WeakMap<object, Map<string, CardSpot[]>>>();

/** The release of a deck not copied from one, as one value to look up the sides it leaves to settle by. */
const NO_RELEASE: readonly (CardContent & { id: string })[] = Object.freeze([]);

/**
 * The cards that say the same and what the Markdown check finds, of the
 * cards of one document: worked out once for the cards and the text
 * check while both are frozen (derivedOnceOf), however many decks name
 * the document. Its cards, read once, are one frozen array for them all
 * (the repository's cardsOf), and the Studio's badges share one text
 * check, so a document's text is read once, not once per deck naming it
 * (GHSA-pgw5-wjgx-h9vv).
 */
function deckText<F extends MarkdownFinding>(
  cards: readonly Card[],
  text: DeckTextCheck<F>,
): DocumentText<F> {
  return derivedOnceOf(
    TEXTS as WeakMap<object, WeakMap<object, Map<string, DocumentText<F>>>>,
    cards,
    text,
    "",
    () => {
      const markdown = cardMarkdownProblems(cards, text.check);
      return Object.freeze({
        duplicates: Object.freeze(
          duplicateCardsOf(cards, text.plain).map((group) => Object.freeze(group) as Card[]),
        ) as Card[][],
        markdown: Object.freeze(markdown.problems) as CardMarkdownProblem<F>[],
        markdownMore: markdown.more,
      });
    },
  );
}

/** The sides to settle (unstatedSides), worked out once for frozen cards and a frozen release (derivedOnceOf). */
function unstatedOnce(
  cards: readonly Card[],
  release: readonly (CardContent & { id: string })[],
): CardSpot[] {
  const of = release.length === 0 ? NO_RELEASE : release;
  return derivedOnceOf(
    UNSTATED,
    cards,
    of,
    "",
    () => Object.freeze(unstatedSides(cards, of)) as CardSpot[],
  );
}

/**
 * A deck's health, from what the instance's check found (`report`, made
 * of its documents at least), its cards, and the cards of the release it
 * was copied from (`release`: none for a deck not copied; undefined when
 * that release could not be read). What depends on the cards alone is
 * worked out once for the decks that share them (deckText, unstatedOnce),
 * and those lists are shared by their healths too: frozen, as cards are.
 */
export function deckHealth<F extends MarkdownFinding>(
  deck: Deck,
  report: ValidationReport,
  cards: readonly Card[],
  release: readonly (CardContent & { id: string })[] | undefined,
  text: DeckTextCheck<F>,
): DeckHealth<F> {
  const found = deckText(cards, text);
  return {
    report: deckReport(report, deck),
    unstated: release === undefined ? null : unstatedOnce(cards, release),
    duplicates: found.duplicates,
    markdown: found.markdown,
    markdownMore: found.markdownMore,
  };
}

/**
 * How many problems a deck's health counts, as its badge says: each
 * violation of a shape (warnings aside), each side whose language is
 * not stated, each group of cards that say the same, and each finding
 * in text written in Markdown, those it does not hold too.
 */
export function healthProblemCount(health: DeckHealth<MarkdownFinding>): number {
  return (
    health.report.violationCount +
    (health.unstated?.length ?? 0) +
    health.duplicates.length +
    health.markdown.length +
    health.markdownMore
  );
}
