// SPDX-FileCopyrightText: 2026 PonderSource contributors
//
// SPDX-License-Identifier: MIT

import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/preact";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { StorageConflict } from "@solid-memo/application/storageConflicts";
import { AppError } from "@solid-memo/domain/appError";
import type { Deck } from "@solid-memo/domain/deck";
import { makeUseCasesFake } from "../test/useCasesFake";
import { queryKeys } from "./queryKeys";
import { StorageConflictNotice } from "./StorageConflictNotice";

const INSTANCE = "https://pod.example/solid-memo/a/";
const DECK = `${INSTANCE}catalog.ttl#deck-1`;
const DRAFT = `${INSTANCE}drafts/release/v1/`;
const deck: Deck = {
  id: "deck-1",
  url: DECK,
  title: { en: "Capitals" },
  cardsDocumentUrl: "https://pod.example/solid-memo/a/decks/deck-1.ttl",
  reviewsDocumentUrl: "https://pod.example/solid-memo/a/reviews/deck-1.ttl",
  createdAt: "",
  formatVersion: 4,
  direction: "front-to-back",
  authors: [],
};

const conflictOf = (overrides: Partial<StorageConflict> = {}): StorageConflict => ({
  url: DECK,
  kind: "deck",
  deleted: false,
  restore: vi.fn(async () => undefined),
  ...overrides,
});

function setup({ known = [] as Deck[], loggedIn = true, listed = [deck] } = {}) {
  let tell: (conflict: StorageConflict | null) => void = () => undefined;
  const stop = vi.fn();
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(queryKeys.decks(INSTANCE), known);
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const useCases = makeUseCasesFake({ listDecks: vi.fn(async () => listed) });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <StorageConflictNotice
        useCases={useCases}
        conflicts={{
          watch: (listener) => {
            tell = listener;
            return stop;
          },
        }}
        loggedIn={loggedIn}
      />
    </QueryClientProvider>,
  );
  const told = (conflict: StorageConflict | null) =>
    act(async () => {
      tell(conflict);
    });
  return { ...view, told, stop, invalidate, useCases };
}

const useMine = () => screen.queryByRole("button", { name: "Use my version" });
const CHANGED = "“Capitals” was also changed on another device. That version is shown now.";

describe("StorageConflictNotice", () => {
  it("has the screens read again what they show, and says nothing without a change to tell of", async () => {
    const { container, told, invalidate, unmount, stop } = setup();
    expect(invalidate).not.toHaveBeenCalled();
    await told(null);
    expect(invalidate).toHaveBeenCalled();
    expect(container.querySelector(".storage-conflicts")).toBeEmptyDOMElement();
    unmount();
    await waitFor(() => expect(stop).toHaveBeenCalledOnce());
  });

  it("names the deck, politely, and closes", async () => {
    const { container, told } = setup({ known: [deck] });
    await told(conflictOf());
    expect(container.querySelector("[aria-live=polite]")).toHaveTextContent(CHANGED);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(container.querySelector(".storage-conflicts")).toBeEmptyDOMElement();
  });

  it("puts back every document of the deck that gave way, once, and says so", async () => {
    const { container, told } = setup({ known: [deck] });
    let release: () => void = () => undefined;
    const cards = conflictOf({
      restore: vi.fn(() => new Promise<void>((resolve) => (release = resolve))),
    });
    const reviews = conflictOf();
    await told(cards);
    await told(reviews);
    fireEvent.click(useMine()!);
    await waitFor(() => expect(useMine()).toHaveAttribute("aria-disabled", "true"));
    fireEvent.click(useMine()!);
    await act(async () => release());
    await waitFor(() => expect(useMine()).toBeNull());
    expect(cards.restore).toHaveBeenCalledOnce();
    expect(reviews.restore).toHaveBeenCalledOnce();
    expect(container).toHaveTextContent("Your version of “Capitals” is shown again.");
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    // The version put back gave way as well.
    await told(conflictOf());
    expect(container).toHaveTextContent(CHANGED);
    expect(useMine()).not.toBeNull();
  });

  it("says why a version could not be put back", async () => {
    const { told } = setup({ known: [deck] });
    const restore = vi.fn(async () => {
      throw new AppError("changedElsewhere", { url: DECK });
    });
    await told(conflictOf({ restore }));
    fireEvent.click(useMine()!);
    await waitFor(() => expect(screen.getByRole("alert")).not.toBeEmptyDOMElement());
    expect(useMine()).not.toBeNull();
  });

  it("offers nothing for a deck deleted elsewhere, whatever else changed in it", async () => {
    const { container, told } = setup({ known: [deck] });
    await told(conflictOf({ deleted: true }));
    await told(conflictOf());
    expect(container).toHaveTextContent(
      "“Capitals” was deleted on another device, so your change to it is gone.",
    );
    expect(useMine()).toBeNull();
  });

  it("reads the name of a deck no screen has shown yet", async () => {
    const { container, told } = setup();
    await told(conflictOf());
    await waitFor(() => expect(container).toHaveTextContent(CHANGED));
  });

  it("goes without the name of a deck the storage has none of", async () => {
    const { container, told, useCases } = setup({ loggedIn: false });
    await told(conflictOf());
    expect(container).toHaveTextContent("A deck was also changed on another device.");
    expect(useCases.listDecks).not.toHaveBeenCalled();
    await told(conflictOf({ deleted: true }));
    expect(container).toHaveTextContent("A deck or draft was deleted on another device");
  });

  it("tells of a draft, and that it is back", async () => {
    const { container, told, useCases } = setup();
    await told(conflictOf({ url: DRAFT, kind: "draft" }));
    expect(container).toHaveTextContent("A draft was also changed on another device.");
    expect(useCases.listDecks).not.toHaveBeenCalled();
    fireEvent.click(useMine()!);
    await waitFor(() => expect(container).toHaveTextContent("Your version is shown again."));
  });
});
