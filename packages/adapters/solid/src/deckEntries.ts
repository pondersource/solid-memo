// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import {
  type Dataset,
  type NamedSubject,
  type Subject,
  buildThing,
  getThing,
  removeThings,
  setThings,
} from "@solid-memo/solid-client/rdf";
import { SHAPES } from "@solid-memo/vocab/descriptors.generated";
import type { ShapeDescriptor } from "@solid-memo/vocab/shapeDescriptor";
import { allIris, everyProperty, everyValue, unlessNewer } from "./records";
import { RDF, SCHEMA, SM, SM_NS } from "./vocab";

/**
 * The shapes of what a deck's cards and reviews documents hold, at
 * every version: cards, distractors and review states of either
 * scheduler.
 */
const DECK_ENTRY_SHAPES: readonly ShapeDescriptor[] = [
  SHAPES.card,
  SHAPES.distractor,
  SHAPES.reviewState,
  SHAPES.fsrsReviewState,
].flatMap((versions) => Object.values(versions));

/** The predicates a shape's subjects have: its fields' and those of its fixed values. */
function predicatesOf(shape: ShapeDescriptor): string[] {
  return [
    ...shape.fields.map((field) => field.predicate),
    ...shape.fixedValues.map((fixed) => fixed.predicate),
  ];
}

/** The classes a card, distractor or review state is of (DECK_ENTRY_SHAPES' target classes). */
export const DECK_ENTRY_CLASSES: ReadonlySet<string> = new Set(
  DECK_ENTRY_SHAPES.map((shape) => shape.targetClass),
);

/** Every class a card, distractor or review state of Solid Memo's states: its own and the others its shape adds. */
const DECK_ENTRY_TYPES: ReadonlySet<string> = new Set(
  DECK_ENTRY_SHAPES.flatMap((shape) => [shape.targetClass, ...shape.additionalTypes]),
);

/**
 * Every property a card, distractor or review state of Solid Memo's
 * has: rdf:type, those of its shape at any version, the format stamp,
 * the release a card was taken from (solidDeckRepository.ts), and the
 * schema:suggestedAnswer beside each sm:distractor (deckMapper.ts
 * withSuggestedAnswers).
 */
const DECK_ENTRY_PROPERTIES: ReadonlySet<string> = new Set([
  RDF.type,
  SM.formatVersion,
  SM.fromRelease,
  SCHEMA.suggestedAnswer,
  ...DECK_ENTRY_SHAPES.flatMap(predicatesOf),
]);

/**
 * The predicates of Solid Memo's other shapes, at every version: a
 * subject that says more than a card, distractor or review state may be
 * one of Solid Memo's own records, such as the user's preferences.
 */
const OTHER_PROPERTIES: ReadonlySet<string> = new Set(
  Object.values(SHAPES)
    .flatMap((versions) => Object.values(versions) as ShapeDescriptor[])
    .filter((shape) => !DECK_ENTRY_SHAPES.includes(shape))
    .flatMap(predicatesOf),
);

/** Of DECK_ENTRY_TYPES, the classes of Solid Memo's own vocabulary. */
const OWN_TYPES: readonly string[] = [...DECK_ENTRY_TYPES].filter((type) => type.startsWith(SM_NS));

/**
 * Of DECK_ENTRY_PROPERTIES, those of Solid Memo's own vocabulary that
 * only a card, distractor or review state has: its fields and
 * sm:fromRelease. The format stamp, and a field another shape has too
 * (sm:textFormat), stay, for they may be another record's: with no
 * class of a card, distractor or review state left, the subject is
 * never read as one.
 */
const OWN_PROPERTIES: readonly string[] = [...DECK_ENTRY_PROPERTIES].filter(
  (predicate) =>
    predicate.startsWith(SM_NS) &&
    predicate !== SM.formatVersion &&
    !OTHER_PROPERTIES.has(predicate),
);

/** The predicates of a shape's subjects at every version (predicatesOf). */
function predicatesAtEveryVersion(versions: Record<string, ShapeDescriptor>): Set<string> {
  return new Set(Object.values(versions).flatMap(predicatesOf));
}

/**
 * Of OWN_PROPERTIES, those a card has at some version and a distractor
 * has at none: what a subject typed both a card and a distractor loses
 * with its card statements.
 */
const CARD_ONLY_PROPERTIES: readonly string[] = (() => {
  const card = predicatesAtEveryVersion(SHAPES.card);
  const distractor = predicatesAtEveryVersion(SHAPES.distractor);
  return OWN_PROPERTIES.filter((predicate) => card.has(predicate) && !distractor.has(predicate));
})();

/**
 * Whether all a subject says is what a card, distractor or review state
 * of Solid Memo's says: each of its classes an IRI, one of
 * DECK_ENTRY_TYPES, and each of its properties one of
 * DECK_ENTRY_PROPERTIES. Any other class, a literal one too, or
 * property, Solid Memo's own or not, keeps it: anyone who may
 * append to a document can add a class to a subject of someone else's
 * in it, such as the user's preferences, but what that subject said
 * before stays.
 */
export function isDeckEntryShaped(thing: Subject): boolean {
  return (
    everyValue(
      thing,
      RDF.type,
      (type) => type.termType === "NamedNode" && DECK_ENTRY_TYPES.has(type.value),
    ) && everyProperty(thing, (predicate) => DECK_ENTRY_PROPERTIES.has(predicate))
  );
}

/**
 * The document without the cards, distractors or review states at
 * `urls`, all at once. One that is deck-entry-shaped
 * (isDeckEntryShaped) goes whole. One that says more, a class or a
 * property another app or record may have written, loses only what
 * Solid Memo writes of a card, distractor or review state alone
 * (withoutDeckEntryStatements): it is no longer read as one, and the
 * rest of what it says stays. One a newer version of the app wrote is
 * refused (unlessNewer, writtenByNewerApp). A url the document has no
 * subject at is passed by.
 */
export function withoutDeckEntries<D extends Dataset>(dataset: D, urls: readonly string[]): D {
  const removed: string[] = [];
  const kept: NamedSubject[] = [];
  for (const url of urls) {
    const found = getThing(dataset, url);
    if (found === null) continue;
    const thing = unlessNewer(found);
    if (isDeckEntryShaped(thing)) removed.push(url);
    else kept.push(withoutDeckEntryStatements(thing));
  }
  return setThings(removeThings(dataset, removed), kept);
}

/**
 * The subject without the statements Solid Memo writes of a card,
 * distractor or review state alone: its classes of Solid Memo's
 * (OWN_TYPES), the properties of Solid Memo's no other record has
 * (OWN_PROPERTIES) and the schema:suggestedAnswer beside each of its
 * sm:distractor. Every other statement stays: the format stamp,
 * sm:textFormat, and another suggested answer too.
 */
function withoutDeckEntryStatements(thing: NamedSubject): NamedSubject {
  const builder = buildThing(thing);
  for (const type of OWN_TYPES) builder.removeUrl(RDF.type, type);
  for (const url of allIris(thing, SM.distractor)) builder.removeUrl(SCHEMA.suggestedAnswer, url);
  for (const predicate of OWN_PROPERTIES) builder.removeAll(predicate);
  return builder.build();
}

/**
 * A subject typed both a card and a distractor, which says more than
 * one of Solid Memo's (not isDeckEntryShaped), without its card
 * statements alone: the sm:Card class, the properties of Solid Memo's
 * only a card has (CARD_ONLY_PROPERTIES) and the
 * schema:suggestedAnswer beside each of its sm:distractor. Its
 * distractor statements stay, for the card that names it, and so does
 * every other statement: the format stamp, sm:textFormat, and another
 * suggested answer too.
 */
export function withoutCardOnlyStatements(thing: NamedSubject): NamedSubject {
  const builder = buildThing(thing).removeUrl(RDF.type, SM.Card);
  for (const url of allIris(thing, SM.distractor)) builder.removeUrl(SCHEMA.suggestedAnswer, url);
  for (const predicate of CARD_ONLY_PROPERTIES) builder.removeAll(predicate);
  return builder.build();
}
