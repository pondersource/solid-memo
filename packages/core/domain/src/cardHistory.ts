// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { monthOfStudyDay, type Answer } from "./answer";
import { chainIndexOf, isLapse, isScoredReview, type ChainIndex } from "./answerChain";
import type { Deck, Distractor } from "./deck";
import { derivedOnce } from "./frozen";
import { fragmentIdOf } from "./subjectUrl";

/**
 * A card's history, from the answer log (domain/answer.ts): its answers,
 * the wrong options chosen in them, how often each card of a deck was
 * forgotten (its lapses), and so which cards are hardest and which wrong
 * options are mistaken for the right one most. Pure; the use cases read
 * the log.
 */

/** A card whose reviews lapsed this many times or more is a leech: it keeps costing reviews and is worth a look. */
export const LEECH_LAPSES = 4;

/**
 * A leech stops being one once each of its prompts that lapsed has been
 * recalled this many times in a row since its last lapse: it was learned
 * again (isLeech).
 */
export const LEECH_RECALLS = 3;

/**
 * Whether a card is a leech: lapsed LEECH_LAPSES times or more, and not
 * learned again since, `struggling` (strugglingCardsOf) holding it.
 */
export function isLeech(cardId: string, lapses: number, struggling: ReadonlySet<string>): boolean {
  return lapses >= LEECH_LAPSES && struggling.has(cardId);
}

/** How often each card was forgotten, since the first month the answers given cover. */
export interface LapseIndex {
  /**
   * By card fragment id (Card.id): its lapses (answerChain.ts isLapse),
   * scored reviews below grade 3, in either direction. A card never
   * forgotten is left out.
   */
  lapses: ReadonlyMap<string, number>;
  /**
   * The card fragment ids with a prompt not recalled LEECH_RECALLS times
   * in a row since its last lapse (strugglingCardsOf): those the lapses
   * still make leeches (isLeech).
   */
  struggling: ReadonlySet<string>;
  /** The first month answered in ("YYYY-MM"), which the lapses count from; null without answers. */
  since: string | null;
}

/** A card forgotten in its reviews: how often, and of how many. */
export interface HardCard<C> {
  card: C;
  /** Its lapses (answerChain.ts isLapse), in either direction. */
  lapses: number;
  /** Its scored reviews (answerChain.ts isScoredReview), the lapses among them. */
  reviews: number;
  /** Whether it is a leech (isLeech): lapsed often, and not learned again since. */
  leech: boolean;
}

/** A deck's cards forgotten in their reviews, the hardest first, and the reviews they are counted from (hardestCardsOf). */
export interface HardestCards<C> {
  /** Every scored review of the answers given, of any card. */
  reviews: number;
  cards: HardCard<C>[];
}

/** A wrong option chosen in a card's multiple-choice answers, and how often (confusionsOf). */
export interface Confusion<C> {
  card: C;
  distractor: Distractor;
  picks: number;
}

/**
 * The deck's answers, each naming its card and wrong option in the deck's
 * cards document as it is now, by fragment id: a library upgrade moves the
 * cards into a new document, and their history goes with them. A card
 * moved to another deck keeps naming its old deck, so its history there
 * starts again.
 *
 * The IRIs so joined could be past the bound on a term
 * (domain/pathKeys.ts), so what counts the answers below keys a card or
 * a wrong option by its fragment id, never by the joined IRI.
 */
export function deckAnswers(
  answers: readonly Answer[],
  deck: Pick<Deck, "url" | "cardsDocumentUrl">,
): Answer[] {
  const here = (iri: string) => `${deck.cardsDocumentUrl}#${fragmentIdOf(iri)}`;
  return answers
    .filter((answer) => answer.deckUrl === deck.url)
    .map((answer) => ({
      ...answer,
      cardUrl: here(answer.cardUrl),
      ...(answer.chosenDistractor === undefined
        ? {}
        : { chosenDistractor: here(answer.chosenDistractor) }),
    }));
}

/** The answers of one card (its IRI), newest first. */
export function cardAnswers(answers: readonly Answer[], cardIri: string): Answer[] {
  return answers
    .filter((answer) => answer.cardUrl === cardIri)
    .sort((a, b) => b.answeredAt.localeCompare(a.answeredAt) || b.id.localeCompare(a.id));
}

/**
 * How often each wrong option was chosen, by its fragment id
 * (Distractor.id). The answers are a card's or a deck's, as deckAnswers
 * gives them.
 */
export function distractorPicksOf(answers: readonly Answer[]): Map<string, number> {
  const picks = new Map<string, number>();
  for (const { chosenDistractor } of answers) {
    if (chosenDistractor === undefined) continue;
    const id = fragmentIdOf(chosenDistractor);
    picks.set(id, (picks.get(id) ?? 0) + 1);
  }
  return picks;
}

/**
 * How often each card was forgotten in its reviews (its lapses), in the
 * answers given, and since which month. First answers, repeats the same
 * day and course answers are not lapses. The answers are a deck's, as
 * deckAnswers gives them.
 */
export function lapseIndex(answers: readonly Answer[]): LapseIndex {
  const index = chainIndexOf(answers);
  const lapses = new Map<string, number>();
  let first: string | null = null;
  for (const answer of answers) {
    if (first === null || answer.studyDay < first) first = answer.studyDay;
    if (!isLapse(answer, index)) continue;
    const id = fragmentIdOf(answer.cardUrl);
    lapses.set(id, (lapses.get(id) ?? 0) + 1);
  }
  return {
    lapses,
    struggling: strugglingCardsOf(index),
    since: first === null ? null : monthOfStudyDay(first),
  };
}

/**
 * The cards, by fragment id, with a prompt that lapsed and was not
 * recalled LEECH_RECALLS times in a row since: each prompt's chain is
 * walked in order, and a scored review recalled (grade 3 or more) adds to
 * the run that its last lapse began. Answers that are not scored reviews
 * (a first answer, a repeat the same day, a course answer) neither add
 * nor break it. A prompt that never lapsed holds no card back.
 */
function strugglingCardsOf(index: ChainIndex): Set<string> {
  const struggling = new Set<string>();
  for (const chain of index.chains.values()) {
    let lapsed = false;
    let recalls = 0;
    for (const answer of chain) {
      if (!isScoredReview(answer, index)) continue;
      if (isLapse(answer, index)) {
        lapsed = true;
        recalls = 0;
      } else recalls += 1;
    }
    if (lapsed && recalls < LEECH_RECALLS) struggling.add(fragmentIdOf(chain[0]!.cardUrl));
  }
  return struggling;
}

/**
 * What hardestCardsOf and confusionsOf look the cards given up by, kept
 * per array of a frozen one (derivedOnce): the cards by their fragment
 * id, and their wrong options by id, each with its card.
 */
const cardsById = new WeakMap<object, unknown>();
const optionsById = new WeakMap<object, unknown>();

/** Wrong options by id, each with its card. */
type Options<C> = Map<string, { card: C; distractor: Distractor }>;

/**
 * The cards given that were forgotten in their reviews (lapses, as
 * lapseIndex counts them), the most often forgotten first, then the
 * largest share of their reviews forgotten, then by IRI; and how many
 * scored reviews the answers hold in all. A card not given (removed or
 * retired) is left out. The answers are a deck's, as deckAnswers gives
 * them.
 */
export function hardestCardsOf<C extends { url: string }>(
  answers: readonly Answer[],
  cards: readonly C[],
): HardestCards<C> {
  const index = chainIndexOf(answers);
  const struggling = strugglingCardsOf(index);
  // By the card's fragment id, as lapseIndex counts.
  const counts = new Map<string, { lapses: number; reviews: number }>();
  let reviews = 0;
  for (const answer of answers) {
    if (!isScoredReview(answer, index)) continue;
    reviews += 1;
    const id = fragmentIdOf(answer.cardUrl);
    let count = counts.get(id);
    if (count === undefined) counts.set(id, (count = { lapses: 0, reviews: 0 }));
    count.reviews += 1;
    if (isLapse(answer, index)) count.lapses += 1;
  }
  // Found by the counts, not by the cards: a deck's cards, which other decks may share, are looked up.
  const byId = derivedOnce(cardsById as WeakMap<readonly C[], Map<string, C[]>>, cards, (all) => {
    const byFragment = new Map<string, C[]>();
    for (const card of all) {
      const id = fragmentIdOf(card.url);
      const same = byFragment.get(id);
      if (same === undefined) byFragment.set(id, [card]);
      else same.push(card);
    }
    return byFragment;
  });
  return {
    reviews,
    cards: [...counts]
      .flatMap(([id, count]) =>
        count.lapses === 0
          ? []
          : (byId.get(id) ?? []).map((card) => ({
              card,
              ...count,
              leech: isLeech(id, count.lapses, struggling),
            })),
      )
      .sort(
        (a, b) =>
          b.lapses - a.lapses ||
          b.lapses / b.reviews - a.lapses / a.reviews ||
          a.card.url.localeCompare(b.card.url),
      ),
  };
}

/**
 * The wrong options chosen in the answers given (distractorPicksOf), each
 * with the card given that has it, the most chosen first, then by the
 * card's IRI and the option's id. An option no card given has (removed,
 * or its card retired) is left out. The answers are a deck's, as
 * deckAnswers gives them.
 */
export function confusionsOf<C extends { url: string; distractors?: readonly Distractor[] }>(
  answers: readonly Answer[],
  cards: readonly C[],
): Confusion<C>[] {
  const options = derivedOnce(optionsById as WeakMap<readonly C[], Options<C>>, cards, (all) => {
    const byId: Options<C> = new Map();
    for (const card of all)
      for (const distractor of card.distractors ?? [])
        byId.set(distractor.id, { card, distractor });
    return byId;
  });
  return [...distractorPicksOf(answers)]
    .flatMap(([id, picks]) => {
      const option = options.get(id);
      return option === undefined ? [] : [{ ...option, picks }];
    })
    .sort(
      (a, b) =>
        b.picks - a.picks ||
        a.card.url.localeCompare(b.card.url) ||
        a.distractor.id.localeCompare(b.distractor.id),
    );
}
