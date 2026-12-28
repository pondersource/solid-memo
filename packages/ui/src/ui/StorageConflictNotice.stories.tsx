// SPDX-FileCopyrightText: 2026 PonderSource contributors
//
// SPDX-License-Identifier: MIT

import type { Meta, StoryObj } from "@storybook/preact-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import type { StorageConflict } from "@solid-memo/application/storageConflicts";
import type { Deck } from "@solid-memo/domain/deck";
import { makeUseCasesFake } from "../test/useCasesFake";
import { StorageConflictNotice } from "./StorageConflictNotice";

const DECK = "https://pod.example/solid-memo/a/catalog.ttl#deck-1";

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

/** A storage that replaced one change made here. */
const replaced = (conflict: Partial<StorageConflict> = {}) => ({
  watch: (listener: (conflict: StorageConflict | null) => void) => {
    listener({ url: DECK, kind: "deck", deleted: false, restore: async () => {}, ...conflict });
    return () => {};
  },
});

const meta = {
  title: "App/StorageConflictNotice",
  component: StorageConflictNotice,
  args: {
    useCases: makeUseCasesFake({
      listDecks: fn(async () => [deck]),
    }),
    conflicts: replaced(),
    loggedIn: true,
  },
} satisfies Meta<typeof StorageConflictNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Another device changed the same deck first: its version is shown, and the learner's can be put back. */
export const Changed: Story = {};

/** The learner's version is back. */
export const PutBack: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole("button", { name: "Use my version" }));
    await expect(await canvas.findByText(/is shown again/)).toBeInTheDocument();
  },
};

/** Another device deleted the deck: there is nothing to put the change back in. */
export const Deleted: Story = { args: { conflicts: replaced({ deleted: true }) } };

/** A draft of a release has no name of its own to give. */
export const Draft: Story = {
  args: {
    conflicts: replaced({ kind: "draft", url: "https://pod.example/solid-memo/a/drafts/x/v1/" }),
  },
};
