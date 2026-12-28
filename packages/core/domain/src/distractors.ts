// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { AppError } from "./appError";
import type { CardContent, Distractor } from "./deck";
import { tidiedSideText, tidiedTagged, type LangText } from "./langText";
import { nextNumberedId } from "./nextNumberedId";
import { LEAST_DISTRACTORS, lacking } from "./release/courseRules";

/**
 * Edits of a card's distractors, its wrong options (docs/studio.md): add,
 * edit, retire, restore, and delete one never published. Each returns the
 * card's distractors as they are then, for the card to be saved with them
 * (DeckRepository.updateCard writes each as an `sm:Distractor` subject
 * beside the card, which names it with `sm:distractor`).
 */

/** A wrong option as the user enters it: its text and its note, untidied. */
export interface DistractorText {
  text: LangText;
  note?: LangText;
}

/** The card's distractors after an edit, or why the edit is refused. */
export type DistractorEdit =
  { ok: true; distractors: Distractor[] } | { ok: false; error: AppError };

/** How an English error text names a wrong option's note ("Choose the language of {field}."). */
const NOTE_NOUN = "the note on a wrong option";

/**
 * A wrong option as entered, tidied as a card's texts are (`formatted`:
 * the card's text is in a format such as Markdown, whose leading spaces
 * may mean something), or why it may not be saved: its text is empty, it
 * mixes untagged text with translations, or its note states no language.
 * Its text may be untagged, as a back saved before languages were stated
 * is; its note is always in a stated language.
 */
export function tidiedDistractor(
  entered: DistractorText,
  formatted = false,
): { ok: true; text: LangText; note?: LangText } | { ok: false; error: AppError } {
  const text = tidiedSideText(entered.text, formatted);
  const tags = Object.keys(text);
  if (tags.length === 0) return { ok: false, error: new AppError("distractorEmpty") };
  if ("" in text && tags.length > 1) return { ok: false, error: new AppError("textMixesUnstated") };
  const note = tidiedTagged(entered.note, formatted);
  if (note !== undefined && "" in note)
    return { ok: false, error: new AppError("textNeedsLanguage", { field: NOTE_NOUN }) };
  return { ok: true, text, ...(note === undefined ? {} : { note }) };
}

/**
 * The id for a card's next distractor: `<card>-d<n>`, n one more than the
 * highest such id `used` holds (the card's distractors, retired ones
 * included, and those its release published), or the first free one
 * after it (nextNumberedId). So an id the release published, which a
 * learner's history may name, is never used again; one deleted before it
 * was published may be.
 */
export function nextDistractorId(cardId: string, used: Iterable<string>): string {
  return nextNumberedId(`${cardId}-d`, new Set(used), /^[1-9][0-9]{0,14}$/);
}

/**
 * The card's distractors with a new one at their end, under the next id
 * (nextDistractorId over the card's and `taken`: those its release
 * published, or, in a release draft, every id the draft holds);
 * refused while it has no text, so an empty option is never created.
 */
export function addDistractor(
  distractors: readonly Distractor[],
  cardId: string,
  entered: DistractorText,
  { taken = [], formatted = false }: { taken?: Iterable<string>; formatted?: boolean } = {},
): DistractorEdit {
  const tidy = tidiedDistractor(entered, formatted);
  if (!tidy.ok) return tidy;
  const id = nextDistractorId(cardId, [
    ...distractors.map((distractor) => distractor.id),
    ...taken,
  ]);
  return {
    ok: true,
    distractors: [
      ...distractors,
      { id, text: tidy.text, ...(tidy.note === undefined ? {} : { note: tidy.note }) },
    ],
  };
}

/** The card's distractors with one's text and note replaced, its id and retirement kept; refused as addDistractor's. */
export function editDistractor(
  distractors: readonly Distractor[],
  id: string,
  entered: DistractorText,
  formatted = false,
): DistractorEdit {
  const tidy = tidiedDistractor(entered, formatted);
  if (!tidy.ok) return tidy;
  return {
    ok: true,
    distractors: distractors.map((distractor) =>
      distractor.id === id
        ? {
            id,
            text: tidy.text,
            ...(tidy.note === undefined ? {} : { note: tidy.note }),
            ...(distractor.retired ? { retired: true } : {}),
          }
        : distractor,
    ),
  };
}

/** The card's distractors with one retired (`owl:deprecated true`): kept, never offered. */
export function retireDistractor(distractors: readonly Distractor[], id: string): Distractor[] {
  return distractors.map((distractor) =>
    distractor.id === id ? { ...distractor, retired: true } : distractor,
  );
}

/** The card's distractors with a retired one offered again. */
export function restoreDistractor(distractors: readonly Distractor[], id: string): Distractor[] {
  return distractors.map((distractor) =>
    distractor.id === id ? withoutRetirement(distractor) : distractor,
  );
}

function withoutRetirement({ id, text, note }: Distractor): Distractor {
  return { id, text, ...(note === undefined ? {} : { note }) };
}

/**
 * The card's distractors without the one at position `at`, so of two
 * that hold one id (which no save accepts, distractorIdRepeated) the
 * other stays; refused (distractorPublished) when that takes away an id
 * the deck's release published, which a learner's history may name: it
 * is retired instead.
 */
export function deleteDistractor(
  distractors: readonly Distractor[],
  at: number,
  published: ReadonlySet<string>,
): DistractorEdit {
  const { id } = distractors[at]!;
  const kept = distractors.filter((_, position) => position !== at);
  if (published.has(id) && !kept.some((distractor) => distractor.id === id))
    return { ok: false, error: new AppError("distractorPublished") };
  return { ok: true, distractors: kept };
}

/**
 * Something to look at in a card's distractors:
 * - `distractorLanguages`: a distractor in use whose text is not in
 *   exactly the back's languages (`missing` those it lacks, `extra` those
 *   the back lacks), so a reader may see the options in two languages;
 * - `fewDistractors`: the card has distractors in use, but fewer than a
 *   course asks a question with.
 */
export type DistractorIssue =
  | {
      code: "distractorLanguages";
      severity: DistractorSeverity;
      id: string;
      /** The first few of the back's languages its text lacks (LISTED_LANGUAGES), and how many more. */
      missing: string[];
      moreMissing: number;
      /** The first few languages of its text the back lacks, and how many more. */
      extra: string[];
      moreExtra: number;
    }
  | { code: "fewDistractors"; severity: DistractorSeverity; count: number; least: number };

export type DistractorSeverity = "warning" | "error";

/**
 * What a card's distractors call for: warnings in a deck of a pod, which
 * may be as its user wants it; errors in a release (`where`), which a
 * course asks.
 */
export function distractorIssues(
  card: Pick<CardContent, "back" | "distractors">,
  where: "pod" | "release",
): DistractorIssue[] {
  const severity: DistractorSeverity = where === "pod" ? "warning" : "error";
  const inUse = (card.distractors ?? []).filter((distractor) => distractor.retired !== true);
  const back = new Set(Object.keys(card.back));
  const issues: DistractorIssue[] = [];
  if (inUse.length > 0 && inUse.length < LEAST_DISTRACTORS) {
    issues.push({
      code: "fewDistractors",
      severity,
      count: inUse.length,
      least: LEAST_DISTRACTORS,
    });
  }
  for (const distractor of inUse) {
    const text = new Set(Object.keys(distractor.text));
    const missing = lacking(back, text);
    const extra = lacking(text, back);
    if (missing.listed.length + extra.listed.length > 0) {
      issues.push({
        code: "distractorLanguages",
        severity,
        id: distractor.id,
        missing: missing.listed,
        moreMissing: missing.more,
        extra: extra.listed,
        moreExtra: extra.more,
      });
    }
  }
  return issues;
}
