// SPDX-FileCopyrightText: 2026 PonderSource contributors
//
// SPDX-License-Identifier: MIT

/** A change made here that gave way to one another device had saved first. */
export interface StorageConflict {
  /** The deck's catalog entry, or the folder of the draft. */
  url: string;
  kind: "deck" | "draft";
  /** Whether the other device deleted it: there is no version to go back to then. */
  deleted: boolean;
  /** Puts what was changed here back over the version in the storage. */
  restore: () => Promise<void>;
}

/** The changes made here that the connected storage took another device's version over. */
export interface StorageConflicts {
  /**
   * Tells of each conflict, and with null that documents no notice is for
   * changed too, so what the screens read is to be read again. What came
   * before anyone watched is told to the first who does. Gives a way to
   * stop watching.
   */
  watch(listener: (conflict: StorageConflict | null) => void): () => void;
}
