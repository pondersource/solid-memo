// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import {
  activeCards,
  isMarkdown,
  studyDirections,
  type Card,
  type DeckDirection,
  type Distractor,
} from "./deck";
import { canonicalTag } from "./languageTag";
import { folded, shown, sortText, type LangText } from "./langText";
import { isLeech, type LapseIndex } from "./cardHistory";
import { reviewKeyOf, type DueState, type ReviewState } from "./review";
import { MATURE_INTERVAL_DAYS } from "./answer";

/**
 * The Studio's card workbench (docs/studio.md): a deck's cards searched,
 * filtered and sorted as the URL says (`CardQuery`), a row each with the
 * review states of the directions the deck is studied in.
 */

/** Which texts of a card the search reads; "any" reads them all. */
export type CardField = "any" | "front" | "back" | "note" | "label" | "distractor";

export const CARD_FIELDS: readonly CardField[] = [
  "any",
  "front",
  "back",
  "note",
  "label",
  "distractor",
];

/**
 * Where a card is: in use (live) or retired; and, for a card in use,
 * where its prompts are in their schedule. A prompt never reviewed is
 * new; one answered wrong last time (no successful repetition in a row)
 * is learning; one at an interval below MATURE_INTERVAL_DAYS is young,
 * and at it or above mature; one whose due day has come is due. A card
 * studied both ways is in a state when either of its prompts is. A
 * leech lapsed LEECH_LAPSES times or more in its reviews and was not
 * learned again since (isLeech), as the answer log tells (lapseIndex in
 * domain/cardHistory.ts).
 */
export type CardState =
  "live" | "retired" | "new" | "learning" | "young" | "mature" | "due" | "leech";

export const CARD_STATES: readonly CardState[] = [
  "live",
  "retired",
  "new",
  "learning",
  "young",
  "mature",
  "due",
  "leech",
];

/** What a card has: a picture on either side, distractors, Markdown text, or a note under either side. */
export type CardFeature = "picture" | "distractors" | "markdown" | "notes";

export const CARD_FEATURES: readonly CardFeature[] = [
  "picture",
  "distractors",
  "markdown",
  "notes",
];

/** What the cards can be sorted by. */
export type CardSort = "id" | "created" | "front" | "back" | "due" | "interval" | "ease" | "lapses";

export const CARD_SORTS: readonly CardSort[] = [
  "id",
  "created",
  "front",
  "back",
  "due",
  "interval",
  "ease",
  "lapses",
];

/** How many cards a page shows. */
export const CARD_PAGE_SIZES = [10, 50, 200] as const;

export type CardPageSize = (typeof CARD_PAGE_SIZES)[number];

/** The language filter of the side texts whose language is not stated (untagged). */
export const UNSTATED = "unstated";

/**
 * How the workbench looks at a deck's cards: those whose texts in
 * `field` hold `text`, in the language `lang` when it is set (a tag, or
 * UNSTATED), in the `state` and with what `has` names, sorted by `sort`
 * (else in the deck's own order), one page of `size` at a time.
 */
export interface CardQuery {
  text: string;
  field: CardField;
  lang?: string;
  state?: CardState;
  has?: CardFeature;
  sort?: { key: CardSort; descending: boolean };
  /** 1-based. */
  page: number;
  size: CardPageSize;
}

export const DEFAULT_CARD_QUERY: CardQuery = { text: "", field: "any", page: 1, size: 50 };

/**
 * A deck's review states, with the direction it is studied in: which
 * prompts its cards make. `due`, what sets each prompt's due day
 * (effectiveStates in fsrs.ts), gives the due days and intervals where
 * it has a prompt; else the SM-2 state's own count.
 */
export interface DeckReviews {
  direction: DeckDirection;
  states: readonly ReviewState[];
  due?: readonly DueState[];
}

/** What a prompt's state is queried by: SM-2's repetitions, and the due day and interval in effect. */
type PromptStanding = Pick<ReviewState, "repetitions" | "intervalDays" | "due" | "easeFactor">;

/** A card as the workbench lists it. */
export interface CardRow {
  card: Card;
  /** The card's review states, of the directions the deck is studied in. */
  states: readonly ReviewState[];
  /** Of those, the earliest due day, the shortest interval (each as the scheduler in use sets it) and the lowest ease: the prompt that needs the most work. */
  due?: string;
  intervalDays?: number;
  easeFactor?: number;
  /** How often the card was forgotten, as the answer log tells; absent while the log is not read. */
  lapses?: number;
}

/** The query a route states; anything it does not know is left out (or, for the page and its size, as by default). */
export function queryFromParams(params: URLSearchParams): CardQuery {
  const pick = <T extends string>(name: string, values: readonly T[]): T | undefined => {
    const value = params.get(name);
    return value !== null && (values as readonly string[]).includes(value)
      ? (value as T)
      : undefined;
  };
  const lang = params.get("lang");
  const tag = lang === null || lang === UNSTATED ? lang : canonicalTag(lang);
  const sort = pick("sort", CARD_SORTS);
  const state = pick("state", CARD_STATES);
  const has = pick("has", CARD_FEATURES);
  const page = Number(params.get("page"));
  const size = Number(params.get("size"));
  return {
    text: params.get("q") ?? "",
    field: pick("field", CARD_FIELDS) ?? "any",
    ...(tag === null ? {} : { lang: tag }),
    ...(state === undefined ? {} : { state }),
    ...(has === undefined ? {} : { has }),
    ...(sort === undefined
      ? {}
      : { sort: { key: sort, descending: params.get("order") === "desc" } }),
    page: Number.isInteger(page) && page > 1 ? page : 1,
    size: (CARD_PAGE_SIZES as readonly number[]).includes(size)
      ? (size as CardPageSize)
      : DEFAULT_CARD_QUERY.size,
  };
}

/** The query parameters of a query, none for what is as by default. */
export function queryToParams(query: CardQuery): Record<string, string> {
  return {
    ...(query.text === "" ? {} : { q: query.text }),
    ...(query.field === "any" ? {} : { field: query.field }),
    ...(query.lang === undefined ? {} : { lang: query.lang }),
    ...(query.state === undefined ? {} : { state: query.state }),
    ...(query.has === undefined ? {} : { has: query.has }),
    ...(query.sort === undefined ? {} : { sort: query.sort.key }),
    ...(query.sort?.descending === true ? { order: "desc" } : {}),
    ...(query.page === 1 ? {} : { page: String(query.page) }),
    ...(query.size === DEFAULT_CARD_QUERY.size ? {} : { size: String(query.size) }),
  };
}

/** Whether a query is as by default: nothing filtered, sorted or paged. */
export function isDefaultQuery(query: CardQuery): boolean {
  return Object.keys(queryToParams(query)).length === 0;
}

/** Whether one text of a card is one the search keeps: its language tag ("" when unstated) and its words, read as Markdown or not. */
type TextTest = (tag: string, value: string, markdown: boolean) => boolean;

/** Whether any language of the text passes the test; it stops at the first that does. */
function anyText(text: LangText | undefined, markdown: boolean, test: TextTest): boolean {
  return Object.entries(text ?? {}).some(([tag, value]) => test(tag, value, markdown));
}

/**
 * Whether one of the card's texts the field names passes the test; "any"
 * adds the pictures' descriptions, which are never Markdown. A wrong
 * option is tested through `option`, which a query keeps one answer of
 * per wrong option: many cards may share one.
 */
function fieldMatches(
  card: Card,
  field: CardField,
  test: TextTest,
  option: (distractor: Distractor, markdown: boolean) => boolean,
): boolean {
  const markdown = isMarkdown(card.textFormat);
  const any = (...texts: (LangText | undefined)[]) =>
    texts.some((text) => anyText(text, markdown, test));
  switch (field) {
    case "front":
      return any(card.front);
    case "back":
      return any(card.back);
    case "note":
      return any(card.frontNote, card.backNote);
    case "label":
      return any(card.frontLabel, card.backLabel);
    case "distractor":
      return (card.distractors ?? []).some((distractor) => option(distractor, markdown));
    case "any":
      return (
        (["front", "back", "note", "label", "distractor"] as const).some((part) =>
          fieldMatches(card, part, test, option),
        ) ||
        anyText(card.frontImageDescription, false, test) ||
        anyText(card.backImageDescription, false, test)
      );
  }
}

/**
 * How many languages a choice of a deck's languages offers at most (the
 * Studio's language filter, a deck's card language): a list each screen
 * names in full, which a deck whose cards carry very many language tags
 * would make too long to use and to draw.
 */
export const LANGUAGE_CHOICE_LIMIT = 100;

/** How many of the texts have each tag, added to `counts`. */
export function countTags(texts: Iterable<LangText>, counts = new Map<string, number>()) {
  for (const text of texts)
    for (const tag of Object.keys(text)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return counts;
}

/**
 * The tags to offer from their counts, in order: all of them, or past
 * LANGUAGE_CHOICE_LIMIT the most used (by tag on a tie).
 */
export function languageChoices(counts: ReadonlyMap<string, number>): string[] {
  const tags = [...counts.keys()];
  const kept =
    tags.length <= LANGUAGE_CHOICE_LIMIT
      ? tags
      : tags
          .sort((a, b) => counts.get(b)! - counts.get(a)! || (a < b ? -1 : 1))
          .slice(0, LANGUAGE_CHOICE_LIMIT);
  return kept.sort();
}

/**
 * The languages of the cards' sides, as the language filter offers them:
 * their tags in order (languageChoices, so at most LANGUAGE_CHOICE_LIMIT),
 * then UNSTATED when a side's language is not stated.
 */
export function cardLanguages(cards: readonly Pick<Card, "front" | "back">[]): string[] {
  const counts = countTags(cards.flatMap((card) => [card.front, card.back]));
  const unstated = counts.delete("");
  const stated = languageChoices(counts);
  return unstated ? [...stated, UNSTATED] : stated;
}

/** Whether a text's tag is the language wanted: the tag itself, or a regional form of it ("sv" finds "sv-fi"); UNSTATED wants untagged text. */
export function inLanguage(tag: string, lang: string): boolean {
  return lang === UNSTATED ? tag === "" : tag === lang || tag.startsWith(`${lang}-`);
}

function hasFeature(card: Card, feature: CardFeature): boolean {
  switch (feature) {
    case "picture":
      return card.frontImageUrl !== undefined || card.backImageUrl !== undefined;
    case "distractors":
      return activeCards(card.distractors ?? []).length > 0;
    case "markdown":
      return isMarkdown(card.textFormat);
    case "notes":
      return card.frontNote !== undefined || card.backNote !== undefined;
  }
}

/**
 * Whether a card is in the state; a card's prompts are those of
 * `directions`, `states` their review states (absent: never reviewed),
 * `lapses` how often it was forgotten (absent: not known), and
 * `struggling` the cards not learned again since (LapseIndex).
 */
function inState(
  card: Card,
  state: CardState,
  states: readonly (PromptStanding | undefined)[],
  today: string,
  lapses: number | undefined,
  struggling: ReadonlySet<string>,
): boolean {
  if (state === "retired") return card.retired === true;
  if (card.retired === true) return false;
  switch (state) {
    case "live":
      return true;
    case "new":
      return states.some((s) => s === undefined);
    case "learning":
      return states.some((s) => s !== undefined && s.repetitions === 0);
    case "young":
      return states.some(
        (s) => s !== undefined && s.repetitions > 0 && s.intervalDays < MATURE_INTERVAL_DAYS,
      );
    case "mature":
      return states.some((s) => s !== undefined && s.intervalDays >= MATURE_INTERVAL_DAYS);
    case "due":
      return states.some((s) => s !== undefined && s.due <= today);
    case "leech":
      return isLeech(card.id, lapses ?? 0, struggling);
  }
}

function least<T>(values: readonly T[], compare: (a: T, b: T) => number): T | undefined {
  return values.reduce<T | undefined>(
    (low, value) => (low === undefined || compare(value, low) < 0 ? value : low),
    undefined,
  );
}

/**
 * A deck's cards as the query shows them, every page: those that match
 * it, sorted by its key (ties, and every card unsorted, in the order they
 * were given in). The page is not read, so a caller keeps the rows while
 * only the page changes and shows a slice of them. The search ignores case and diacritics, and reads a
 * card in Markdown as `plain` gives its texts (the plain text of
 * docs/markdown.md, injected so the domain does not parse Markdown).
 * `today` is the study day ("YYYY-MM-DD") a card is due by. A side is
 * sorted by the text the reader is shown of it: in the first of the
 * reader's `languages` (preferred first) the side has, and as plain text
 * when in Markdown, cut to its `sortText`; an id too is cut to its
 * `sortText`. It is compared as the first
 * of those languages sorts text: case and accents aside, as the search sets them aside, but a
 * letter the language counts as one of its own as that letter (Swedish
 * puts "ä" after "z"); and numbers by value. `lapses` (lapseIndex) says
 * by card id how often each card lapsed in its reviews (a card it leaves
 * out never was) and which it still makes leeches: without it, no card
 * is a leech, and sorting by lapses keeps the deck's order.
 */
export function queryCards(
  cards: readonly Card[],
  reviews: DeckReviews,
  query: Omit<CardQuery, "page" | "size">,
  today: string,
  plain: (text: string) => string,
  languages: readonly string[],
  lapses?: Pick<LapseIndex, "lapses" | "struggling">,
): CardRow[] {
  const struggling = lapses?.struggling ?? new Set<string>();
  const directions = studyDirections(reviews.direction);
  const stateOf = new Map(reviews.states.map((state) => [reviewKeyOf(state), state]));
  const dueOf = new Map((reviews.due ?? []).map((state) => [reviewKeyOf(state), state]));
  const standingOf = (state: ReviewState | undefined): PromptStanding | undefined => {
    if (state === undefined) return undefined;
    const due = dueOf.get(reviewKeyOf(state)) ?? state;
    return {
      repetitions: state.repetitions,
      easeFactor: state.easeFactor,
      due: due.due,
      intervalDays: due.intervalDays,
    };
  };
  const wanted = folded(query.text.trim());
  // The language first: a text in another is not read at all.
  const test: TextTest = (tag, value, markdown) =>
    (query.lang === undefined || inLanguage(tag, query.lang)) &&
    (wanted === "" || folded(markdown ? plain(value) : value).includes(wanted));
  // A wrong option many cards share is tested once (as Markdown or not) for this query, not once
  // per card. It is known by its id, which names one subject of the cards document
  // (writeDistractors): a copy of it per card, as a cache that rebuilds changed data makes, is
  // tested once too.
  const tested = [new Map<string, boolean>(), new Map<string, boolean>()];
  const option = (distractor: Distractor, markdown: boolean) => {
    const answers = tested[Number(markdown)]!;
    let answer = answers.get(distractor.id);
    if (answer === undefined) {
      answer = anyText(distractor.text, markdown, test) || anyText(distractor.note, markdown, test);
      answers.set(distractor.id, answer);
    }
    return answer;
  };

  const rows: CardRow[] = [];
  for (const card of cards) {
    if (query.has !== undefined && !hasFeature(card, query.has)) continue;
    const held = directions.map((direction) =>
      stateOf.get(reviewKeyOf({ cardId: card.id, direction })),
    );
    const prompts = held.map(standingOf);
    const forgotten = lapses === undefined ? undefined : (lapses.lapses.get(card.id) ?? 0);
    if (
      query.state !== undefined &&
      !inState(card, query.state, prompts, today, forgotten, struggling)
    )
      continue;
    if (wanted !== "" || query.lang !== undefined) {
      if (!fieldMatches(card, query.field, test, option)) continue;
    }
    const states = prompts.filter((state) => state !== undefined);
    const own = held.filter((state) => state !== undefined);
    const due = least(
      states.map((s) => s.due),
      (a, b) => a.localeCompare(b),
    );
    const intervalDays = least(
      states.map((s) => s.intervalDays),
      (a, b) => a - b,
    );
    const easeFactor = least(
      states.map((s) => s.easeFactor),
      (a, b) => a - b,
    );
    rows.push({
      card,
      states: own,
      ...(due === undefined ? {} : { due }),
      ...(intervalDays === undefined ? {} : { intervalDays }),
      ...(easeFactor === undefined ? {} : { easeFactor }),
      ...(forgotten === undefined ? {} : { lapses: forgotten }),
    });
  }

  const sort = query.sort;
  if (sort === undefined) return rows;
  const sideText = (row: CardRow, side: "front" | "back") => {
    const text = shown(row.card[side], languages);
    if (text === "") return undefined;
    const seen = isMarkdown(row.card.textFormat) ? plain(text) : text;
    return sortText(seen);
  };
  const keyOf = (row: CardRow): string | number | undefined => {
    switch (sort.key) {
      case "id":
        return sortText(row.card.id);
      case "created":
        return Date.parse(row.card.createdAt);
      case "front":
      case "back":
        return sideText(row, sort.key);
      case "due":
        return row.due;
      case "interval":
        return row.intervalDays;
      case "ease":
        return row.easeFactor;
      case "lapses":
        return row.lapses;
    }
  };
  const collator = new Intl.Collator([...languages], { sensitivity: "base", numeric: true });
  const keys = rows.map(keyOf);
  const compare = (a: string | number, b: string | number) =>
    typeof a === "number" && typeof b === "number" ? a - b : collator.compare(String(a), String(b));
  return rows
    .map((row, index) => ({ row, index, key: keys[index] }))
    .sort((a, b) => {
      const [x, y] = [a.key, b.key];
      // A card without the key (never reviewed, or a picture only) comes last, either way.
      if (x === undefined || y === undefined)
        return x === y ? a.index - b.index : x === undefined ? 1 : -1;
      return (sort.descending ? compare(y, x) : compare(x, y)) || a.index - b.index;
    })
    .map(({ row }) => row);
}
