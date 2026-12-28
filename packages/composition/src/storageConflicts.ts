// SPDX-FileCopyrightText: 2026 PonderSource contributors
//
// SPDX-License-Identifier: MIT

import type { StorageConflict, StorageConflicts } from "@solid-memo/application/storageConflicts";
import { AppError } from "@solid-memo/domain/appError";
import { SM } from "@solid-memo/vocab/vocab.generated";
import { adapterOf, type StorageConnection } from "./remoteStorageSession";

/** A document as the flashcards module keeps it in the storage, with its statements as N-Triples lines. */
export interface StoredRecord {
  url: string;
  resource: { kind: string; etag: string; triples?: readonly string[] };
}

/** A change event of rs.js, as the module passes it on. */
export interface StorageChange {
  origin: string;
  /** What was changed here; undefined when it was deleted here. */
  oldValue?: StoredRecord;
  /** The version in the storage; undefined when it was deleted there. */
  newValue?: StoredRecord;
  /** The version both were made from, when rs.js knows it. */
  lastCommonValue?: StoredRecord;
}

const RDF_TYPE = "http://www.w3.org/1999/02/22-rdf-syntax-ns#type";
const IS_PART_OF = "http://purl.org/dc/terms/isPartOf";
const DATASET = "http://www.w3.org/ns/dcat#dataset";

/** The links a document keeps many of, each its own: two devices that add one both keep theirs. */
const LINKS: readonly string[] = [DATASET, SM.releaseDraft, SM.publishedRelease].map(
  (iri) => `<${iri}>`,
);

/** How often a version is put back over one that changes meanwhile. */
const ATTEMPTS = 3;

/** A line's subject, or its predicate or object, as it is written. */
const termsOf = (line: string) => {
  const [subject, predicate, ...object] = line.split(" ");
  return { subject: subject!, predicate: predicate!, object: object.join(" ") };
};

const linesOf = (record: StoredRecord | undefined) => record?.resource.triples ?? [];

const isLink = (line: string) => LINKS.includes(termsOf(line).predicate);

/** A document's statements, by the subject they are about. */
type Entries = Map<string, string>;

/** A document's statements by subject, its links left out. */
function bySubject(lines: readonly string[]): Entries {
  const subjects = new Map<string, string[]>();
  for (const line of lines) {
    if (isLink(line)) continue;
    const { subject } = termsOf(line);
    subjects.set(subject, [...(subjects.get(subject) ?? []), line]);
  }
  return new Map([...subjects].map(([subject, own]) => [subject, own.sort().join("\n")]));
}

/** The subjects that `mine` states otherwise than `before`: changed, added or removed. */
function changedSubjects(before: readonly string[], mine: readonly string[]): Set<string> {
  const [was, is] = [bySubject(before), bySubject(mine)];
  return new Set(
    [...was.keys(), ...is.keys()].filter((subject) => was.get(subject) !== is.get(subject)),
  );
}

/**
 * `theirs` with what `mine` changed since `before` put back over it: the
 * subjects changed here are as they are here, those changed only there stay
 * as they are there, and links added or removed here are added or removed.
 * Only the subjects and links `takes` names are put back.
 */
function withMine(
  before: readonly string[],
  mine: readonly string[],
  theirs: readonly string[],
  takes: (term: string) => boolean,
): string[] {
  const changed = new Set([...changedSubjects(before, mine)].filter(takes));
  const linked = (lines: readonly string[]) =>
    new Set(lines.filter((line) => isLink(line) && takes(termsOf(line).object)));
  const [was, is] = [linked(before), linked(mine)];
  return [
    ...new Set([
      ...theirs.filter((line) =>
        isLink(line) ? !was.has(line) || is.has(line) : !changed.has(termsOf(line).subject),
      ),
      ...mine.filter((line) =>
        isLink(line) ? is.has(line) && !was.has(line) : changed.has(termsOf(line).subject),
      ),
    ]),
  ];
}

/** The deck that a cards or reviews document says it is part of. */
function deckOf(url: string, ...versions: (readonly string[])[]): string | undefined {
  const line = versions.flat().find((line) => line.startsWith(`<${url}> <${IS_PART_OF}> <`));
  return line === undefined ? undefined : /<([^>]*)>[^>]*$/.exec(line)![1];
}

/**
 * The changes the storage refused, because another device had changed the
 * same document first (rs.js change events with the origin `conflict`). The
 * storage's version is in place by then. Each is told as what the user
 * knows of it, a deck or a draft of a release:
 *
 * - a deck's cards and its study progress are a document each, and its
 *   entry is one of the catalog's;
 * - a deck made here, and what was answered here, is added to what the
 *   other device saved at once, and nothing is told;
 * - preferences, folders and data the app derives are taken as they are.
 */
export function createStorageConflicts(connection: StorageConnection): StorageConflicts {
  const listeners = new Set<(conflict: StorageConflict | null) => void>();
  const unheard: (StorageConflict | null)[] = [];
  /** Whether a conflict came since the last sync: other documents of the same change may follow it. */
  let syncing = false;

  function tell(conflict: StorageConflict | null) {
    if (listeners.size === 0) unheard.push(conflict);
    for (const listener of listeners) listener(conflict);
  }

  /** Puts what was changed here in a document back over the version in the storage. */
  async function putBack(
    url: string,
    before: readonly string[],
    mine: readonly string[],
    takes: (term: string) => boolean = () => true,
  ): Promise<void> {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const current = await adapterOf(connection.api)!.resources!.get(url);
      if (current === undefined) break;
      const response = await connection.fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "text/turtle", "If-Match": current.etag },
        body: withMine(before, mine, current.triples!, takes).join("\n"),
      });
      if (response.ok) return;
      if (response.status !== 412) break;
    }
    throw new AppError("changedElsewhere", { url });
  }

  /** The conflicts of one document, as the user knows them; none when nothing of theirs was replaced. */
  function conflictsOf(change: StorageChange): StorageConflict[] {
    const { url } = (change.oldValue ?? change.newValue)!;
    const [before, mine, theirs] = [change.lastCommonValue, change.oldValue, change.newValue].map(
      linesOf,
    ) as [readonly string[], readonly string[], readonly string[]];
    const deleted = change.newValue === undefined;
    const differs = changedSubjects(theirs, mine);
    const changed = [...changedSubjects(before, mine)].filter((subject) => differs.has(subject));
    const restore = (takes?: (term: string) => boolean) => () => putBack(url, before, mine, takes);

    /** Adds what was added here to the storage's version at once: nothing of either device is lost. */
    const add = (takes: ((term: string) => boolean) | undefined, onFailure: () => void) =>
      void restore(takes)().then(() => tell(null), onFailure);

    if (/\/history\/[^/]+\.ttl$/.test(url)) {
      if (!deleted) add(undefined, () => undefined);
      return [];
    }
    if (changed.length === 0) return [];
    if (url.endsWith("/catalog.ttl")) {
      const decks = changed.filter((subject) =>
        [mine, before].some((lines) => lines.includes(`${subject} <${RDF_TYPE}> <${SM.Deck}> .`)),
      );
      const [was, is, stored] = [before, mine, theirs].map(bySubject) as [
        Entries,
        Entries,
        Entries,
      ];
      // A deck's entry, what is named after it, and what is no deck's: an author, say, not the catalog itself.
      const entryOf = (deck: string) => (term: string) =>
        !term.startsWith(`<${url}#catalog>`) &&
        !decks.some((other) => other !== deck && term.startsWith(other.slice(0, -1)));
      const conflicts = decks.map((deck) => ({
        isNew: !was.has(deck) && is.has(deck) && !stored.has(deck),
        conflict: {
          url: deck.slice(1, -1),
          kind: "deck" as const,
          deleted: was.has(deck) && !stored.has(deck),
          restore: restore(entryOf(deck)),
        },
      }));
      for (const { isNew, conflict } of conflicts)
        if (isNew) add(entryOf(`<${conflict.url}>`), () => tell(conflict));
      return conflicts.filter(({ isNew }) => !isNew).map(({ conflict }) => conflict);
    }
    // Deleted here, and changed elsewhere: the deck itself is gone from the catalog.
    if (change.oldValue === undefined) return [];
    const draft = /^.*\/drafts\/[^/]+\/v[^/]+\//.exec(url)?.[0];
    if (draft !== undefined) return [{ url: draft, kind: "draft", deleted, restore: restore() }];
    const deck = /\/(?:decks|reviews)\/[^/]+\.ttl$/.test(url)
      ? deckOf(url, mine, theirs)
      : undefined;
    return deck === undefined ? [] : [{ url: deck, kind: "deck", deleted, restore: restore() }];
  }

  adapterOf(connection.api)?.onChange?.((change) => {
    if (change.origin !== "conflict") return;
    syncing = true;
    const conflicts = conflictsOf(change);
    for (const conflict of conflicts) tell(conflict);
    if (conflicts.length === 0) tell(null);
  });
  connection.rs?.on("sync-done", () => {
    if (syncing) tell(null);
    syncing = false;
  });

  return {
    watch(listener) {
      listeners.add(listener);
      for (const conflict of unheard.splice(0)) listener(conflict);
      return () => listeners.delete(listener);
    },
  };
}
