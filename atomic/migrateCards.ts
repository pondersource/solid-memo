// SPDX-FileCopyrightText: 2026 Ponder Source contributors
//
// SPDX-License-Identifier: MIT

import type { ResourceStore } from "@solid-memo/application/ports";
import type { UseCases } from "@solid-memo/application/useCases";
import type { Deck } from "@solid-memo/domain/deck";
import { shown } from "@solid-memo/domain/langText";
import { DEFAULT_PREFERENCES } from "@solid-memo/domain/preferences";
import { REVIEW_STATE_FORMAT_VERSION, type ReviewState } from "@solid-memo/domain/review";
import { studyDayOf } from "@solid-memo/domain/scheduling";
import { boundedSm2State } from "@solid-memo/domain/sm2";
import { createSolidDeckRepository } from "@solid-memo/solid/solidDeckRepository";
import { createSolidReviewStateRepository } from "@solid-memo/solid/solidReviewStateRepository";
import type { OldCard } from "./driveStore";

interface Migration {
  cards: OldCard[];
  documents: ResourceStore;
  fetch: typeof globalThis.fetch;
  instance: string;
  root: string;
  useCases: UseCases;
}

async function persistedId(subject: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(subject));
  return `atomic-${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

function carriedReview(card: OldCard, cardId: string): ReviewState | undefined {
  if (!card.state || !card.dueAt || !Number.isFinite(card.dueAt)) return undefined;
  const state = boundedSm2State(card.state);
  const due = new Date(card.dueAt);
  const previous = new Date(due.getTime() - state.intervalDays * 86_400_000);
  if (!Number.isFinite(previous.getTime())) return undefined;
  const reviewedAt = previous.toISOString();
  return {
    ...state,
    cardId,
    direction: "front-to-back",
    firstReviewedAt: reviewedAt,
    lastReviewedAt: reviewedAt,
    due: studyDayOf(due, DEFAULT_PREFERENCES.dayBoundaryHour),
    formatVersion: REVIEW_STATE_FORMAT_VERSION,
  };
}

/** Keep old rows and use stable per-card identities if a conversion has to resume. */
export async function migrateCards({
  cards,
  documents,
  fetch,
  instance,
  root,
  useCases,
}: Migration) {
  if (cards.length === 0) return;
  const marker = `${root}.atomic/legacy-flashcards-v1`;
  if (await documents.get(marker)) return;

  const repository = createSolidDeckRepository({
    fetch,
    now: () => new Date(),
    randomId: () => crypto.randomUUID(),
    userStorages: async () => [root],
  });
  const reviews = createSolidReviewStateRepository({ fetch, userStorages: async () => [root] });
  const decks = new Map(
    (await useCases.listDecks(instance)).map((deck: Deck) => [shown(deck.title, ["en"]), deck]),
  );
  for (const card of cards) {
    const title = card.deck || "Default";
    let deck = decks.get(title);
    if (!deck) {
      deck = await useCases.createDeck(instance, { en: title });
      decks.set(title, deck);
    }
    const cardId = await persistedId(card.subject);
    await repository.addCardIfAbsent(deck, {
      id: cardId,
      front: { "": card.front },
      back: { "": card.back },
    });
    const review = carriedReview(card, cardId);
    if (review && !(await reviews.getReviewState(deck, review)).sm2) {
      await reviews.applyReviewChanges(deck, { save: [review], remove: [] });
    }
  }
  await documents.set(marker, {
    kind: "file",
    etag: '"migrated"',
    contentType: "text/plain",
    bytes: new Uint8Array(),
  });
}
