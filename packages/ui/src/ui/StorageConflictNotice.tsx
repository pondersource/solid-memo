// SPDX-FileCopyrightText: 2026 PonderSource contributors
//
// SPDX-License-Identifier: MIT

import { useEffect, useRef, useState } from "preact/hooks";
import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { StorageConflict, StorageConflicts } from "@solid-memo/application/storageConflicts";
import type { UseCases } from "@solid-memo/application/useCases";
import type { Deck } from "@solid-memo/domain/deck";
import { instanceUrlOfDeck } from "@solid-memo/domain/instanceLayout";
import type { LangText } from "@solid-memo/domain/langText";
import { ErrorMessage } from "./ErrorMessage";
import { useI18n } from "./i18n";
import { ReaderText } from "./ReaderText";
import { queries } from "./queries";
import { queryKeys } from "./queryKeys";
import { changes, refresh } from "./writeEffects";

/** One deck's or draft's conflicts: a deck's cards, progress and entry are documents of their own. */
interface Replaced extends Pick<StorageConflict, "url" | "kind" | "deleted"> {
  /** What the deck was called here as its change was replaced; the storage may have no such deck. */
  title?: LangText;
  restores: readonly (() => Promise<void>)[];
}

/** The deck's name as the screens last read it. */
function titleKnown(queryClient: QueryClient, deckUrl: string): LangText | undefined {
  return queryClient
    .getQueryData<Deck[]>(queryKeys.decks(instanceUrlOfDeck(deckUrl)))
    ?.find((deck) => deck.url === deckUrl)?.title;
}

/** `shown` with one more conflict, beside those of the same deck or draft. */
function withConflict(
  shown: readonly Replaced[],
  { url, kind, deleted, restore }: StorageConflict,
  title: LangText | undefined,
): Replaced[] {
  const same = shown.find((one) => one.url === url);
  return [
    ...shown.filter((one) => one !== same),
    {
      url,
      kind,
      deleted: deleted || same?.deleted === true,
      title: same?.title ?? title,
      restores: [...(same?.restores ?? []), restore],
    },
  ];
}

/**
 * Says that a change made here gave way to one another device had saved
 * first, for each deck and draft it happened to, above every screen and in
 * sight wherever the page is scrolled to. The screens read again what they
 * show, so the storage's version is there at once. "Use my version" puts
 * back what was changed here, unless the other device deleted the deck.
 */
export function StorageConflictNotice({
  useCases,
  conflicts,
  loggedIn,
}: {
  useCases: Pick<UseCases, "listDecks">;
  conflicts: StorageConflicts;
  /** Whether a session is there to read a deck's name with. */
  loggedIn: boolean;
}) {
  const queryClient = useQueryClient();
  const [shown, setShown] = useState<readonly Replaced[]>([]);
  useEffect(
    () =>
      conflicts.watch((conflict) => {
        if (conflict !== null) {
          const title = titleKnown(queryClient, conflict.url);
          setShown((current) => withConflict(current, conflict, title));
        }
        // Any document may have changed with it, and each deck's queue with them.
        void refresh(queryClient, [changes.scheduler()]);
      }),
    [conflicts, queryClient],
  );
  return (
    <div class="storage-conflicts" aria-live="polite">
      {shown.map((replaced) => (
        <ReplacedChange
          key={replaced.url}
          useCases={useCases}
          replaced={replaced}
          loggedIn={loggedIn}
          onClose={() => setShown((current) => current.filter(({ url }) => url !== replaced.url))}
        />
      ))}
    </div>
  );
}

/** One deck's or draft's notice. Once the user's version is back, it says so until it is closed. */
function ReplacedChange({
  useCases,
  replaced,
  loggedIn,
  onClose,
}: {
  useCases: Pick<UseCases, "listDecks">;
  replaced: Replaced;
  loggedIn: boolean;
  onClose: () => void;
}) {
  const { t, tx, errorText } = useI18n();
  const queryClient = useQueryClient();
  const { url, kind, deleted, restores } = replaced;
  const unnamed = kind === "deck" && replaced.title === undefined;
  const decksQuery = useQuery({
    ...queries.decks(useCases, kind === "deck" ? instanceUrlOfDeck(url) : null),
    enabled: loggedIn && unnamed,
  });
  const title = replaced.title ?? decksQuery.data?.find((deck) => deck.url === url)?.title;
  const close = useRef<HTMLButtonElement>(null);

  const restoring = useMutation({
    mutationFn: async (mine: readonly (() => Promise<void>)[]) => {
      for (const restore of mine) await restore();
    },
    onSuccess: () => {
      // The button pressed goes with the version it was for.
      close.current?.focus();
    },
    onSettled: () => refresh(queryClient, [changes.scheduler()]),
  });
  // A later conflict of the same deck replaced the version put back.
  const restored = restoring.isSuccess && restoring.variables === restores;

  function text() {
    const named = title === undefined ? undefined : { title: <ReaderText text={title} /> };
    if (restored) {
      return named ? tx("storageConflict.restored", named) : t("storageConflict.unnamedRestored");
    }
    if (deleted) {
      return named ? tx("storageConflict.deleted", named) : t("storageConflict.unnamedDeleted");
    }
    if (named) return tx("storageConflict.changed", named);
    return t(kind === "deck" ? "storageConflict.deckChanged" : "storageConflict.draftChanged");
  }

  return (
    <div class="warning">
      <p>{text()}</p>
      {!deleted && !restored && (
        <button
          onClick={() => {
            if (!restoring.isPending) restoring.mutate(restores);
          }}
          aria-disabled={restoring.isPending}
        >
          {t("storageConflict.useMine")}
        </button>
      )}
      <button ref={close} onClick={onClose}>
        {t("storageConflict.close")}
      </button>
      <ErrorMessage error={errorText(restoring.error)} />
    </div>
  );
}
