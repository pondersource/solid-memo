// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { AppError } from "@solid-memo/domain/appError";
import { GUEST_INSTANCE_URL, GUEST_SESSION } from "@solid-memo/domain/guest";
import { describe, expect, it, vi } from "vitest";
import { createUseCases } from "./useCases";
import {
  CARD_FORMAT_VERSION,
  DECK_FORMAT_VERSION,
  type Card,
  type Deck,
} from "@solid-memo/domain/deck";
import { DEFAULT_PREFERENCES, NEW_INSTANCE_PREFERENCES } from "@solid-memo/domain/preferences";
import type { ReviewState } from "@solid-memo/domain/review";
import { defaultCatalogDescription } from "@solid-memo/domain/catalog";
import type { WebIdDocument } from "@solid-memo/domain/webIdDocument";
import {
  session,
  document,
  storage,
  catalog,
  sm2s,
  instance,
  deck,
  card,
  makeDeps,
} from "./testing/fakePorts";
import { choicesStore } from "./testing/fakePorts";

describe("instances", () => {
  const CC0 = "https://creativecommons.org/publicdomain/zero/1.0/";

  it("listStorages discovers storages for the session's WebID", async () => {
    const deps = makeDeps();
    const useCases = createUseCases(deps);
    await expect(useCases.listStorages(session)).resolves.toEqual([storage]);
    expect(deps.storageGateway.discoverStorages).toHaveBeenCalledWith(session.webId);
  });
  it("isInOwnPod is true in a storage of the one signed in, or in a guest's pod, false anywhere else or when no one is, and rejects when the storages cannot be read", async () => {
    const deps = makeDeps();
    const useCases = createUseCases(deps);
    const inStorage = `${storage.url}memo/catalog.ttl`;
    await expect(useCases.isInOwnPod(inStorage)).resolves.toBe(true);
    await expect(useCases.isInOwnPod("https://bob.example/memo/catalog.ttl")).resolves.toBe(false);
    await expect(useCases.isInOwnPod(`${GUEST_INSTANCE_URL}catalog.ttl`)).resolves.toBe(true);
    vi.mocked(deps.webId).mockReturnValue(undefined);
    await expect(useCases.isInOwnPod(inStorage)).resolves.toBe(false);
    vi.mocked(deps.webId).mockReturnValue(session.webId);
    vi.mocked(deps.storageGateway.discoverStorages).mockRejectedValue(new Error("offline"));
    await expect(useCases.isInOwnPod(inStorage)).rejects.toThrow("offline");
  });
  it("keeps module-owned retained instances editable without adding them to storage choices", async () => {
    const deps = makeDeps();
    const retained = { url: "https://flashcards.storage.pondersource.invalid/kept/", name: "Kept" };
    deps.storageGateway.owns = (url) =>
      url.startsWith("https://flashcards.storage.pondersource.invalid/");
    const useCases = createUseCases(deps);
    expect(await useCases.listStorages(session)).toEqual([storage]);
    expect(await useCases.isInOwnPod(retained.url)).toBe(true);
    expect(await useCases.isInOwnPod("https://elsewhere.example/kept/")).toBe(false);
    await useCases.deleteInstance(session, retained);
    expect(deps.instanceRepository.deleteInstance).toHaveBeenCalledWith({
      webId: session.webId,
      instance: retained,
    });
    await expect(
      useCases.deleteInstance(session, { ...retained, url: "https://elsewhere.example/kept/" }),
    ).rejects.toMatchObject({ code: "instanceOutsideStorages" });
    vi.mocked(deps.webId).mockReturnValue(undefined);
    expect(await useCases.isInOwnPod(retained.url)).toBe(false);
  });
  it("addManualStorage trims the URL before probing", async () => {
    const deps = makeDeps();
    const useCases = createUseCases(deps);
    await expect(useCases.addManualStorage("  https://alice.example/ ")).resolves.toEqual(storage);
    expect(deps.storageGateway.probeStorage).toHaveBeenCalledWith("https://alice.example/");
  });
  it("listInstances delegates with the session's WebID", async () => {
    const deps = makeDeps();
    const useCases = createUseCases(deps);
    await expect(useCases.listInstances(session)).resolves.toEqual([instance]);
    expect(deps.instanceRepository.listInstances).toHaveBeenCalledWith(session.webId);
  });
  it("getRegistrationOptions delegates with the session's WebID", async () => {
    const deps = makeDeps();
    const useCases = createUseCases(deps);
    await expect(useCases.getRegistrationOptions(session)).resolves.toEqual({
      privateIndexExists: true,
      publicIndexExists: false,
      indexes: [],
    });
    expect(deps.instanceRepository.getRegistrationOptions).toHaveBeenCalledWith(session.webId);
  });
  it("createInstance trims inputs and passes the WebID", async () => {
    const deps = makeDeps();
    const useCases = createUseCases(deps);
    await useCases.createInstance(session, {
      containerUrl: " https://alice.example/solid-memo/main/ ",
      name: " Main ",
      registrationTarget: "private",
    });
    expect(deps.instanceRepository.createInstance).toHaveBeenCalledWith({
      webId: session.webId,
      containerUrl: "https://alice.example/solid-memo/main/",
      name: "Main",
      registrationTarget: "private",
    });
    expect(deps.deckRepository.saveCatalog).toHaveBeenCalledWith(instance.url, {
      title: instance.name,
      description: `Flashcard decks of the Solid Memo instance ${instance.name}.`,
      publisher: { webId: session.webId, name: session.webId },
    });
  });
  it("createInstance states new preferences, FSRS-6 with the theme, the palette and the text size this device shows", async () => {
    const deps = makeDeps();
    const useCases = createUseCases({
      ...deps,
      deviceStore: choicesStore({
        themePreference: { read: () => "dark", write: vi.fn() },
        palettePreference: { read: () => "high-contrast", write: vi.fn() },
        textSizePreference: { read: () => "larger", write: vi.fn() },
      }),
    });
    await useCases.createInstance(session, {
      containerUrl: "https://alice.example/solid-memo/main/",
      name: "Main",
      registrationTarget: "private",
    });
    expect(deps.preferencesRepository.savePreferences).toHaveBeenCalledWith(instance.url, {
      ...NEW_INSTANCE_PREFERENCES,
      theme: "dark",
      palette: "https://solid-memo.com/ns/vocab/v1.ttl#highContrastPalette",
      textSize: "larger",
    });
    expect(NEW_INSTANCE_PREFERENCES.scheduler).toBe("fsrs6");
  });
  it("attachInstanceByUrl trims the URL and passes the WebID", async () => {
    const deps = makeDeps();
    const useCases = createUseCases(deps);
    await useCases.attachInstanceByUrl(
      session,
      " https://alice.example/solid-memo/main/ ",
      "public",
    );
    expect(deps.instanceRepository.attachInstance).toHaveBeenCalledWith({
      webId: session.webId,
      instanceUrl: "https://alice.example/solid-memo/main/",
      registrationTarget: "public",
    });
  });
  it("deleteInstance passes the WebID and the instance, and says what it kept", async () => {
    const deps = makeDeps();
    vi.mocked(deps.instanceRepository.deleteInstance).mockResolvedValue({
      keptFolder: instance.url,
      keptReleases: false,
      keptDocuments: [`${instance.url}catalog.ttl`],
    });
    const useCases = createUseCases(deps);
    await expect(useCases.deleteInstance(session, instance)).resolves.toEqual({
      keptFolder: instance.url,
      keptReleases: false,
      keptDocuments: [`${instance.url}catalog.ttl`],
    });
    expect(deps.instanceRepository.deleteInstance).toHaveBeenCalledWith({
      webId: session.webId,
      instance,
    });
  });
  it("deleteInstance refuses an instance outside the user's storages, sending nothing there", async () => {
    const deps = makeDeps();
    const elsewhere = { url: "https://bob.example/shared/", name: "Shared" };
    const useCases = createUseCases(deps);

    await expect(useCases.deleteInstance(session, elsewhere)).rejects.toMatchObject({
      code: "instanceOutsideStorages",
      vars: { url: elsewhere.url },
    });

    expect(deps.instanceRepository.deleteInstance).not.toHaveBeenCalled();
  });
  it("deleteInstance deletes nothing when the user's storages cannot be read", async () => {
    const deps = makeDeps();
    vi.mocked(deps.storageGateway.discoverStorages).mockRejectedValue(new Error("offline"));

    await expect(createUseCases(deps).deleteInstance(session, instance)).rejects.toThrow("offline");

    expect(deps.instanceRepository.deleteInstance).not.toHaveBeenCalled();
  });
  it("detachInstance removes any instance's registrations, leaving its data, wherever it is", async () => {
    const deps = makeDeps();
    const elsewhere = { url: "https://bob.example/shared/", name: "Shared" };

    await createUseCases(deps).detachInstance(session, elsewhere);

    expect(deps.instanceRepository.detachInstance).toHaveBeenCalledWith({
      webId: session.webId,
      instance: elsewhere,
    });
    expect(deps.instanceRepository.deleteInstance).not.toHaveBeenCalled();
  });
  it("detachInstance refuses a guest's own instance, which the list could not get back", async () => {
    const deps = makeDeps();
    const own = { url: GUEST_INSTANCE_URL, name: "My study" };

    await expect(createUseCases(deps).detachInstance(GUEST_SESSION, own)).rejects.toThrow(
      "A guest's own instance",
    );

    expect(deps.instanceRepository.detachInstance).not.toHaveBeenCalled();
  });
  it("detachInstance lets a guest remove an instance elsewhere, and a user one at a guest's address", async () => {
    const deps = makeDeps();
    const elsewhere = { url: "https://bob.example/shared/", name: "Shared" };
    const stray = { url: GUEST_INSTANCE_URL, name: "Stray" };
    const useCases = createUseCases(deps);

    await useCases.detachInstance(GUEST_SESSION, elsewhere);
    await useCases.detachInstance(session, stray);

    expect(deps.instanceRepository.detachInstance).toHaveBeenCalledTimes(2);
  });
  it("oldRegistrations and removeOldRegistrations pass the WebID and the instance's address", async () => {
    const deps = makeDeps();
    const old = {
      registrations: [{ dataClass: "card" as const, index: "private" as const }],
      unreadableIndexes: ["public" as const],
    };
    vi.mocked(deps.instanceRepository.readOldRegistrations).mockResolvedValue(old);
    const useCases = createUseCases(deps);
    await expect(useCases.oldRegistrations(session, instance)).resolves.toEqual(old);
    expect(deps.instanceRepository.readOldRegistrations).toHaveBeenCalledWith({
      webId: session.webId,
      instanceUrl: instance.url,
    });
    expect(deps.instanceRepository.removeOldRegistrations).not.toHaveBeenCalled();
    await useCases.removeOldRegistrations(session, instance);
    expect(deps.instanceRepository.removeOldRegistrations).toHaveBeenCalledExactlyOnceWith({
      webId: session.webId,
      instanceUrl: instance.url,
    });
  });
  describe("format migration", () => {
    const other: Deck = {
      ...deck,
      id: "deck-2",
      url: `${instance.url}catalog.ttl#deck-2`,
      cardsDocumentUrl: `${instance.url}decks/deck-2.ttl`,
    };
    const old = (id: string): Card => ({
      ...card,
      id,
      url: `${deck.cardsDocumentUrl}#${id}`,
      formatVersion: 1,
    });
    const current = (id: string): Card => ({ ...old(id), formatVersion: CARD_FORMAT_VERSION });

    const oldReview = (cardId: string): ReviewState => ({
      cardId,
      direction: "front-to-back",
      easeFactor: 2.5,
      intervalDays: 1,
      repetitions: 1,
      due: "2026-09-22",
      firstReviewedAt: "2026-09-21T10:00:00.000Z",
      lastReviewedAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
    });

    it("planMigration reads every document and writes nothing", async () => {
      const deps = makeDeps();
      vi.mocked(deps.instanceRepository.readMeta).mockResolvedValue({
        name: "Main",
        createdAt: "2026-09-21T10:00:00.000Z",
        formatVersion: 2,
      });
      vi.mocked(deps.preferencesRepository.getPreferences).mockResolvedValue({
        preferences: DEFAULT_PREFERENCES,
        formatVersion: 1,
      });
      vi.mocked(deps.deckRepository.listDecks).mockResolvedValue([deck, other]);
      vi.mocked(deps.deckRepository.readCatalog).mockResolvedValue(null);
      vi.mocked(deps.deckRepository.listCards).mockImplementation(async (d) =>
        d === deck ? [old("a"), current("b"), old("c")] : [current("d")],
      );
      vi.mocked(deps.reviewStateRepository.listReviewStates).mockImplementation(async (d) =>
        sm2s(d === other ? [oldReview("d")] : []),
      );
      const useCases = createUseCases(deps);

      await expect(useCases.planMigration(instance.url)).resolves.toEqual({
        catalogMissing: true,
        decks: [
          { deck, deckOutdated: false, cardCount: 2, reviewCount: 0 },
          { deck: other, deckOutdated: false, cardCount: 0, reviewCount: 1 },
        ],
        deckCount: 0,
        cardCount: 2,
        reviewCount: 1,
        preferencesOutdated: true,
        instanceOutdated: false,
        oldestFormat: { deck: DECK_FORMAT_VERSION, card: 1, reviewState: 1, preferences: 1 },
      });
      expect(deps.deckRepository.listDecks).toHaveBeenCalledWith(instance.url);
      expect(deps.deckRepository.listCards).toHaveBeenCalledTimes(2);
      expect(deps.reviewStateRepository.listReviewStates).toHaveBeenCalledTimes(2);
      expect(deps.deckRepository.upgradeCards).not.toHaveBeenCalled();
      expect(deps.deckWrites).not.toHaveBeenCalled();
      expect(deps.reviewStateRepository.applyReviewChanges).not.toHaveBeenCalled();
      expect(deps.preferencesRepository.savePreferences).not.toHaveBeenCalled();
      expect(deps.instanceRepository.upgradeMeta).not.toHaveBeenCalled();
    });

    it("planMigration leaves out a deck whose reviews document is not read for it, not the others with it", async () => {
      const deps = makeDeps();
      vi.mocked(deps.deckRepository.listDecks).mockResolvedValue([deck, other]);
      vi.mocked(deps.deckRepository.listCards).mockResolvedValue([old("a")]);
      vi.mocked(deps.reviewStateRepository.listReviewStates).mockImplementation(async (d) => {
        if (d === other) throw new AppError("reviewsReadTooManyWays", { limit: 8 });
        return sm2s([]);
      });
      const useCases = createUseCases(deps);
      await expect(useCases.planMigration(instance.url)).resolves.toMatchObject({
        decks: [{ deck, cardCount: 1 }],
        cardCount: 1,
      });
      // Any other error stands.
      vi.mocked(deps.reviewStateRepository.listReviewStates).mockRejectedValue(
        new Error("offline"),
      );
      await expect(useCases.planMigration(instance.url)).rejects.toThrow("offline");
    });

    it("planMigration leaves preferences that do not fit their shape to the data check", async () => {
      const deps = makeDeps();
      vi.mocked(deps.preferencesRepository.getPreferences).mockResolvedValue("misfit");
      const useCases = createUseCases(deps);
      await expect(useCases.planMigration(instance.url)).resolves.toMatchObject({
        preferencesOutdated: false,
      });
    });

    const META = `${instance.url}meta.ttl`;
    const PREFERENCES = `${instance.url}preferences.ttl`;
    const CATALOG = `${instance.url}catalog.ttl`;
    const REVIEWS = deck.reviewsDocumentUrl;
    const CARDS = deck.cardsDocumentUrl;
    const oldMeta = { name: "Main", createdAt: "2026-09-21T10:00:00.000Z", formatVersion: 1 };

    /**
     * An instance where everything is outdated — its record, its
     * preferences, a deck's cards and review states, another deck's entry —
     * each document's upgrade noted in `written`, in order.
     */
    function outdated() {
      const deps = makeDeps();
      const oldEntry: Deck = {
        ...other,
        reviewsDocumentUrl: `${instance.url}reviews/deck-2.ttl`,
        formatVersion: 1,
      };
      const written: string[] = [];
      vi.mocked(deps.instanceRepository.readMeta).mockResolvedValue(oldMeta);
      vi.mocked(deps.preferencesRepository.getPreferences).mockResolvedValue({
        preferences: { ...DEFAULT_PREFERENCES, newCardsPerDay: 7 },
        formatVersion: 1,
      });
      vi.mocked(deps.deckRepository.listDecks).mockResolvedValue([deck, oldEntry]);
      vi.mocked(deps.deckRepository.listCards).mockImplementation(async (d) =>
        d.cardsDocumentUrl.endsWith("deck-2.ttl") ? [current("d")] : [old("a"), current("b")],
      );
      vi.mocked(deps.reviewStateRepository.listReviewStates).mockImplementation(async (d) =>
        sm2s(
          d.reviewsDocumentUrl.endsWith("reviews/deck-1.ttl")
            ? [oldReview("a"), { ...oldReview("b"), formatVersion: 2 }]
            : [],
        ),
      );
      vi.mocked(deps.instanceRepository.upgradeMeta).mockImplementation(async (url) => {
        written.push(`${url}meta.ttl`);
        return true;
      });
      vi.mocked(deps.preferencesRepository.upgradePreferences).mockImplementation(async (url) => {
        written.push(`${url}preferences.ttl`);
        return true;
      });
      vi.mocked(deps.deckRepository.upgradeCards).mockImplementation(async (d) => {
        written.push(d.cardsDocumentUrl);
        return true;
      });
      vi.mocked(deps.reviewStateRepository.upgradeReviewStates).mockImplementation(async (d) => {
        written.push(d.reviewsDocumentUrl);
        return true;
      });
      vi.mocked(deps.deckRepository.upgradeDecks).mockImplementation(async (url) => {
        written.push(`${url}catalog.ttl`);
        return true;
      });
      return { deps, oldEntry, written };
    }

    const UPDATED = [
      { url: META, holds: "instance" },
      { url: PREFERENCES, holds: "preferences" },
      { url: CARDS, holds: "cards", deck: deck.title },
      { url: REVIEWS, holds: "reviews", deck: deck.title },
      { url: CATALOG, holds: "catalog" },
    ];

    it("updateInstance brings each outdated document up to date on its own, one after another, and registers nothing", async () => {
      const { deps, written } = outdated();
      const progress: string[] = [];
      const outcome = await createUseCases(deps).updateInstance(session, instance, (p) =>
        progress.push(
          `${p.step} ${p.done}/${p.total}${p.part === undefined ? "" : ` (${p.part.done} of ${p.part.total})`}`,
        ),
      );
      expect(outcome).toEqual({ updated: UPDATED, failed: [] });
      // Each document once, in this order: the record, the preferences, each deck's cards and review states, the catalog last.
      expect(written).toEqual(UPDATED.map((document) => document.url));
      expect(deps.deckRepository.upgradeCards).toHaveBeenCalledExactlyOnceWith(deck);
      expect(deps.reviewStateRepository.upgradeReviewStates).toHaveBeenCalledExactlyOnceWith(deck);
      // A catalog there is not written anew: only the outdated entries are.
      expect(deps.deckRepository.upgradeDecks).toHaveBeenCalledExactlyOnceWith(instance.url, null);
      // Nothing but the documents' own conditional writes: no copy, no check of a copy, no hold of the instance.
      expect(deps.preferencesRepository.savePreferences).not.toHaveBeenCalled();
      expect(deps.reviewStateRepository.applyReviewChanges).not.toHaveBeenCalled();
      expect(deps.instanceCopier.copyResource).not.toHaveBeenCalled();
      expect(deps.shapeValidator.validateDocument).not.toHaveBeenCalled();
      expect(deps.updateJournal.begin).not.toHaveBeenCalled();
      // Nothing outside the instance: no type index registration is added.
      expect(deps.instanceRepository.attachInstance).not.toHaveBeenCalled();
      expect(deps.instanceRepository.renameRegistrations).not.toHaveBeenCalled();
      expect(deps.instanceRepository.removeOldRegistrations).not.toHaveBeenCalled();
      expect(progress).toEqual([
        "read 0/2",
        "write 1/2 (0 of 5)",
        ...[1, 2, 3, 4].map((n) => `write 1/2 (${n} of 5)`),
        "write 2/2",
      ]);
    });

    it("updateInstance goes on past a document it cannot update, naming it with why", async () => {
      const { deps, written } = outdated();
      const refused = new AppError("changedElsewhere", { url: CARDS });
      const offline = new TypeError("Failed to fetch");
      vi.mocked(deps.deckRepository.upgradeCards).mockRejectedValue(refused);
      vi.mocked(deps.preferencesRepository.upgradePreferences).mockRejectedValue(offline);
      const outcome = await createUseCases(deps).updateInstance(session, instance);
      expect(outcome).toEqual({
        updated: [UPDATED[0], UPDATED[3], UPDATED[4]],
        failed: [
          { ...UPDATED[1], error: offline },
          { ...UPDATED[2], error: refused },
        ],
      });
      // Nothing is put back: each document written stays written, each failed one as it was.
      expect(written).toEqual([META, REVIEWS, CATALOG]);
    });

    it("updateInstance runs again on what is still outdated, as it finds it then, and finishes", async () => {
      const { deps, oldEntry } = outdated();
      vi.mocked(deps.instanceRepository.readMeta).mockResolvedValue({
        ...oldMeta,
        formatVersion: 2,
      });
      vi.mocked(deps.preferencesRepository.getPreferences).mockResolvedValue({
        preferences: DEFAULT_PREFERENCES,
        formatVersion: 6,
      });
      vi.mocked(deps.deckRepository.listDecks).mockResolvedValue([
        deck,
        { ...oldEntry, formatVersion: DECK_FORMAT_VERSION },
      ]);
      vi.mocked(deps.reviewStateRepository.listReviewStates).mockResolvedValue(sm2s([]));
      expect(await createUseCases(deps).updateInstance(session, instance)).toEqual({
        updated: [UPDATED[2]],
        failed: [],
      });
      expect(deps.instanceRepository.upgradeMeta).not.toHaveBeenCalled();
      expect(deps.deckRepository.upgradeDecks).not.toHaveBeenCalled();
    });

    it("updateInstance counts a document brought up to date meanwhile, elsewhere, as neither updated nor failed", async () => {
      const { deps } = outdated();
      vi.mocked(deps.deckRepository.upgradeCards).mockResolvedValue(false);
      vi.mocked(deps.instanceRepository.upgradeMeta).mockResolvedValue(false);
      expect(await createUseCases(deps).updateInstance(session, instance)).toEqual({
        updated: [UPDATED[1], UPDATED[3], UPDATED[4]],
        failed: [],
      });
      // With nothing outdated left at all, it writes nothing.
      const done = makeDeps();
      vi.mocked(done.deckRepository.listCards).mockResolvedValue([current("a")]);
      const progress: string[] = [];
      expect(
        await createUseCases(done).updateInstance(session, instance, (p) =>
          progress.push(`${p.step} ${p.part === undefined ? "" : "counted"}`),
        ),
      ).toEqual({
        updated: [],
        failed: [],
      });
      expect(done.deckRepository.upgradeCards).not.toHaveBeenCalled();
      expect(progress).toEqual(["read ", "write ", "write "]);
    });

    it("updateInstance writes a document two decks share as one, each deck's part in turn, failed when either part fails", async () => {
      const deps = makeDeps();
      const twin: Deck = { ...other, cardsDocumentUrl: CARDS, reviewsDocumentUrl: REVIEWS };
      vi.mocked(deps.deckRepository.listDecks).mockResolvedValue([deck, twin]);
      vi.mocked(deps.deckRepository.listCards).mockResolvedValue([old("a")]);
      vi.mocked(deps.reviewStateRepository.listReviewStates).mockResolvedValue(
        sm2s([oldReview("a")]),
      );
      // The first deck's part written, the second finds nothing left to write.
      vi.mocked(deps.deckRepository.upgradeCards)
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false);
      vi.mocked(deps.reviewStateRepository.upgradeReviewStates)
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true);
      expect(await createUseCases(deps).updateInstance(session, instance)).toEqual({
        updated: [UPDATED[2], UPDATED[3]],
        failed: [],
      });
      expect(vi.mocked(deps.deckRepository.upgradeCards).mock.calls).toEqual([[deck], [twin]]);
      expect(vi.mocked(deps.reviewStateRepository.upgradeReviewStates).mock.calls).toEqual([
        [deck],
        [twin],
      ]);

      // The second deck's part refused: the document is named, what the first part wrote stays.
      const refused = makeDeps();
      vi.mocked(refused.deckRepository.listDecks).mockResolvedValue([deck, twin]);
      vi.mocked(refused.deckRepository.listCards).mockResolvedValue([old("a")]);
      const error = new AppError("changedElsewhere", { url: CARDS });
      vi.mocked(refused.deckRepository.upgradeCards)
        .mockResolvedValueOnce(true)
        .mockRejectedValueOnce(error);
      expect(await createUseCases(refused).updateInstance(session, instance)).toEqual({
        updated: [],
        failed: [{ ...UPDATED[2], error }],
      });
    });

    it("updateInstance gives an instance without a catalog one, named as its record names it, published by the owner", async () => {
      const deps = makeDeps();
      vi.mocked(deps.deckRepository.readCatalog).mockResolvedValue(null);
      vi.mocked(deps.deckRepository.listCards).mockResolvedValue([]);
      vi.mocked(deps.instanceRepository.readMeta).mockResolvedValue({
        ...oldMeta,
        formatVersion: 2,
      });
      vi.mocked(deps.webIdDocumentRepository.fetchWebIdDocument).mockResolvedValue({
        url: document.url,
        subjects: [
          {
            url: session.webId,
            properties: [
              {
                predicate: "http://xmlns.com/foaf/0.1/name",
                values: [{ type: "literal", value: "Alice" }],
              },
            ],
          },
        ],
      } as WebIdDocument);
      expect(await createUseCases(deps).updateInstance(session, instance)).toEqual({
        updated: [UPDATED[4]],
        failed: [],
      });
      expect(deps.deckRepository.upgradeDecks).toHaveBeenCalledExactlyOnceWith(instance.url, {
        title: "Main",
        description: "Flashcard decks of the Solid Memo instance Main.",
        publisher: { webId: session.webId, name: "Alice" },
      });

      const anonymous = makeDeps();
      vi.mocked(anonymous.deckRepository.readCatalog).mockResolvedValue(null);
      vi.mocked(anonymous.deckRepository.listCards).mockResolvedValue([]);
      vi.mocked(anonymous.webIdDocumentRepository.fetchWebIdDocument).mockRejectedValue(
        new Error("offline"),
      );
      await createUseCases(anonymous).updateInstance(session, instance);
      expect(anonymous.deckRepository.upgradeDecks).toHaveBeenLastCalledWith(instance.url, {
        title: instance.url,
        description: `Flashcard decks of the Solid Memo instance ${instance.url}.`,
        publisher: { webId: session.webId, name: session.webId },
      });
    });

    it("updateInstance reads afresh, and throws, writing nothing, when what is outdated cannot be read", async () => {
      const { deps } = outdated();
      vi.mocked(deps.deckRepository.readCatalog).mockRejectedValue(new Error("503"));
      await expect(createUseCases(deps).updateInstance(session, instance)).rejects.toThrow("503");
      expect(deps.instanceRepository.upgradeMeta).not.toHaveBeenCalled();
      expect(deps.deckRepository.upgradeCards).not.toHaveBeenCalled();
    });
  });
  describe("renameInstance", () => {
    const meta = { name: "Main", createdAt: "2026-09-21T10:00:00.000Z", formatVersion: 2 };

    it("writes the new name to the meta document, the catalog and the type index registrations", async () => {
      const deps = makeDeps();
      vi.mocked(deps.instanceRepository.readMeta).mockResolvedValue(meta);
      vi.mocked(deps.deckRepository.readCatalog).mockResolvedValue({
        ...catalog,
        description: defaultCatalogDescription("Main"),
      });
      const useCases = createUseCases(deps);
      await expect(useCases.renameInstance(session, instance, " Languages ")).resolves.toEqual({
        ...instance,
        name: "Languages",
      });
      expect(deps.instanceRepository.editMeta).toHaveBeenCalledWith(
        instance.url,
        expect.any(Function),
      );
      await expect(
        vi.mocked(deps.instanceRepository.editMeta).mock.results[0]!.value,
      ).resolves.toEqual({
        ...meta,
        name: "Languages",
      });
      expect(deps.deckRepository.saveCatalog).toHaveBeenCalledWith(instance.url, {
        ...catalog,
        title: "Languages",
        description: defaultCatalogDescription("Languages"),
      });
      expect(deps.instanceRepository.renameRegistrations).toHaveBeenCalledWith({
        webId: session.webId,
        instanceUrl: instance.url,
        title: "Languages",
      });
    });

    it("writes only where the name is not yet the new one, and no catalog there is none of, nor one that does not fit its shape", async () => {
      const deps = makeDeps();
      vi.mocked(deps.instanceRepository.readMeta).mockResolvedValue({ ...meta, name: "Languages" });
      const useCases = createUseCases(deps);
      for (const read of [{ ...catalog, title: "Languages" }, null, "misfit" as const]) {
        vi.mocked(deps.deckRepository.readCatalog).mockResolvedValue(read);
        await useCases.renameInstance(session, instance, "Languages");
      }
      // The meta already named so is not changed.
      for (const [, change] of vi.mocked(deps.instanceRepository.editMeta).mock.calls)
        expect(change({ ...meta, name: "Languages" })).toBeNull();
      expect(deps.deckRepository.checkCatalogSave).not.toHaveBeenCalled();
      expect(deps.deckRepository.saveCatalog).not.toHaveBeenCalled();
      expect(deps.instanceRepository.renameRegistrations).toHaveBeenCalledTimes(3);
    });

    it("checks the catalog's write before writing anything, and writes nothing when it would be refused", async () => {
      const deps = makeDeps();
      vi.mocked(deps.instanceRepository.readMeta).mockResolvedValue(meta);
      vi.mocked(deps.deckRepository.checkCatalogSave).mockRejectedValue(
        new AppError("writtenByNewerApp", { url: `${instance.url}catalog.ttl#catalog` }),
      );
      await expect(
        createUseCases(deps).renameInstance(session, instance, "Languages"),
      ).rejects.toMatchObject({ code: "writtenByNewerApp" });
      expect(deps.deckRepository.checkCatalogSave).toHaveBeenCalledWith(instance.url, {
        ...catalog,
        title: "Languages",
      });
      expect(deps.instanceRepository.editMeta).not.toHaveBeenCalled();
      expect(deps.deckRepository.saveCatalog).not.toHaveBeenCalled();
      expect(deps.instanceRepository.renameRegistrations).not.toHaveBeenCalled();
    });

    it("refuses an empty name, and an instance without a meta document, writing nothing", async () => {
      const deps = makeDeps();
      const useCases = createUseCases(deps);
      await expect(useCases.renameInstance(session, instance, " ")).rejects.toMatchObject({
        code: "instanceNameEmpty",
      });
      await expect(useCases.renameInstance(session, instance, "Languages")).rejects.toMatchObject({
        code: "noMetaToUpdate",
      });
      expect(deps.deckRepository.saveCatalog).not.toHaveBeenCalled();
      expect(deps.instanceRepository.renameRegistrations).not.toHaveBeenCalled();
    });
  });
  describe("the catalog", () => {
    it("is read as it is", async () => {
      await expect(createUseCases(makeDeps()).readCatalog(instance.url)).resolves.toEqual(catalog);
    });

    it("gets its description and license, of the catalog as it is now", async () => {
      const deps = makeDeps();
      const useCases = createUseCases(deps);
      const described = { ...catalog, description: "Shared decks.", license: CC0 };
      await expect(
        useCases.describeCatalog(instance.url, { description: " Shared decks. ", license: CC0 }),
      ).resolves.toEqual(described);
      expect(deps.deckRepository.editCatalog).toHaveBeenCalledOnce();
      expect(deps.deckRepository.saveCatalog).toHaveBeenCalledWith(instance.url, described);
    });

    it("refuses an instance without one", async () => {
      const deps = makeDeps();
      vi.mocked(deps.deckRepository.readCatalog).mockResolvedValue(null);
      await expect(
        createUseCases(deps).describeCatalog(instance.url, { description: "x" }),
      ).rejects.toMatchObject({
        code: "noCatalogToUpdate",
      });
      expect(deps.deckRepository.saveCatalog).not.toHaveBeenCalled();
    });

    it("refuses one that does not fit its shape, writing nothing", async () => {
      const deps = makeDeps();
      vi.mocked(deps.deckRepository.readCatalog).mockResolvedValue("misfit");
      await expect(createUseCases(deps).readCatalog(instance.url)).resolves.toBe("misfit");
      await expect(
        createUseCases(deps).describeCatalog(instance.url, { description: "x" }),
      ).rejects.toMatchObject({
        code: "catalogMisfit",
      });
      expect(deps.deckRepository.saveCatalog).not.toHaveBeenCalled();
    });
  });
});
