// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { profileNameOf } from "@solid-memo/domain/account";
import {
  defaultCatalogDescription,
  describedCatalog,
  renamedCatalog,
  type Catalog,
  type CatalogAbout,
  type CatalogRead,
} from "@solid-memo/domain/catalog";
import {
  UPDATE_STEPS,
  type UpdateDocument,
  type UpdateFailure,
  type UpdateOutcome,
  type UpdateProgress,
  type UpdateStep,
} from "@solid-memo/domain/instanceUpdate";
import {
  instanceName,
  type Instance,
  type InstanceDeletion,
  type OldRegistrations,
  type RegistrationOptions,
  type RegistrationTarget,
} from "@solid-memo/domain/instance";
import { isGuestUrl } from "@solid-memo/domain/guest";
import { planMigration, type MigrationPlan } from "@solid-memo/domain/migration";
import {
  catalogUrlOf,
  ensureTrailingSlash,
  isDocumentIn,
  metaUrlOf,
  preferencesUrlOf,
  isInStorages,
} from "@solid-memo/domain/instanceLayout";
import { NEW_INSTANCE_PREFERENCES } from "@solid-memo/domain/preferences";
import type { Session } from "@solid-memo/domain/session";
import type { Storage } from "@solid-memo/domain/storage";
import type {
  DeckRepository,
  InstanceRepository,
  PreferencesRepository,
  ReviewStateRepository,
} from "./ports/pod";
import type { StorageGateway, WebIdDocumentRepository } from "./ports/session";
import { AppError } from "@solid-memo/domain/appError";
import { mapAtOnce } from "./atOnce";
import { stepReporter } from "./progress";
import type { PreferenceStore } from "./preferenceStore";
import type { DigestStore } from "./digestStore";

export interface InstanceUseCases {
  listStorages(session: Session): Promise<Storage[]>;
  addManualStorage(url: string): Promise<Storage>;
  listInstances(session: Session): Promise<Instance[]>;
  /**
   * Whether the document at `url` is in the learner's own pod: a storage
   * of the one signed in, or a guest's pod on this device. Not for an
   * instance attached from anywhere else, whose catalog its owner writes
   * (docs/privacy.md). Rejects when the storages cannot be read, as that
   * says nothing either way.
   */
  isInOwnPod(url: string): Promise<boolean>;
  getRegistrationOptions(session: Session): Promise<RegistrationOptions>;
  /**
   * Make an instance: its meta document and registrations, its catalog,
   * and its preferences, new ones (NEW_INSTANCE_PREFERENCES) with the
   * theme, the palette and the text size this device shows, so it
   * studies by FSRS-6.
   */
  createInstance(
    session: Session,
    args: {
      containerUrl: string;
      name: string;
      registrationTarget: RegistrationTarget;
    },
  ): Promise<Instance>;
  attachInstanceByUrl(
    session: Session,
    instanceUrl: string,
    registrationTarget: RegistrationTarget,
  ): Promise<Instance>;
  /**
   * Permanently delete an instance: all its decks and cards, and every
   * other document Solid Memo wrote there, then its registrations. Its
   * folder goes too unless it holds what another app put there, or the
   * releases published from it, which are kept, and the result says so.
   * Only for an instance in the user's own storages (isInStorages): any
   * other is someone else's data, and is refused
   * (`instanceOutsideStorages`), with nothing sent to its server.
   */
  deleteInstance(session: Session, instance: Instance): Promise<InstanceDeletion>;
  /**
   * Take an instance off the user's list: its registrations go from
   * their type indexes, its data stays where it is, and its server is
   * sent nothing, so any instance can be removed, whatever its server
   * answers. A guest's own is the exception, and is refused: a guest
   * couldn't learn its address to attach it again, or start over in the
   * folder it would still hold, so it can only be deleted.
   */
  detachInstance(session: Session, instance: Instance): Promise<void>;
  /**
   * The registrations earlier versions wrote for the instance's data
   * that are still in the user's own type indexes (docs/data-model.md
   * "Registrations"), and which index could not be read. Reads only.
   */
  oldRegistrations(session: Session, instance: Instance): Promise<OldRegistrations>;
  /**
   * Remove the registrations oldRegistrations finds, and nothing else:
   * never the instance's own. Only on the user's say, never on opening
   * an instance or in a format update.
   */
  removeOldRegistrations(session: Session, instance: Instance): Promise<void>;
  /**
   * Give an instance a new name (instanceName: trimmed, not empty)
   * everywhere it is kept: its meta document, its catalog's title (and
   * the description, while it is the one the old name gave; a catalog
   * that does not fit its shape is left as it is), and its
   * registrations in the type indexes: the instance's, which names it in
   * the instance list, and those of its data's classes earlier versions
   * wrote. Each write is made of its document as it is then, and made
   * again from a fresh read when it changed meanwhile, three times in
   * all. The catalog's write is checked before anything is written: one it would
   * refuse (writtenByNewerApp, when a newer version of the app wrote the
   * catalog) is refused with nothing written. The instance as renamed.
   */
  renameInstance(session: Session, instance: Instance, name: string): Promise<Instance>;
  /**
   * The instance's catalog; "misfit" when it has one that does not fit
   * its shape (invalid data, which no write here replaces); null when it
   * has none (an instance not updated yet).
   */
  readCatalog(instanceUrl: string): Promise<CatalogRead>;
  /**
   * Replace the catalog's description and license (describedCatalog),
   * of the catalog as it is now, again from a fresh read when it
   * changed meanwhile, three times in all. Throws noCatalogToUpdate when
   * the instance has no catalog, and catalogMisfit, with nothing written,
   * when its catalog does not fit its shape. The catalog as written.
   */
  describeCatalog(instanceUrl: string, about: CatalogAbout): Promise<Catalog>;
  /**
   * What bringing the instance's cards up to this app's format would
   * touch — reads every deck's cards, writes nothing. Empty when there is
   * nothing to migrate.
   */
  planMigration(instanceUrl: string): Promise<MigrationPlan>;
  /**
   * Bring the instance up to this app's formats (docs/migrations.md "The
   * pod migration"), each document on its own, where it is: the documents
   * planMigration finds outdated, read again, one after another, each in
   * ONE write made only if it is still as it was read, its outdated
   * subjects brought up to date from that very read. Only ever run after
   * the user has agreed to the plan. A document that cannot be updated
   * now (changed elsewhere since it was read, refused, unreachable) is
   * left as it is — as it was, or updated when the answer to its write
   * was lost — and named with why; the others go on. Nothing is put back:
   * every document is readable, updated or not, and running it again
   * updates what is still outdated. Nothing is written outside the
   * instance: no type index registration is added, so none the user, or
   * another app, removed comes back. Throws when what is outdated cannot
   * be read: nothing was written.
   */
  updateInstance(
    session: Session,
    instance: Instance,
    onProgress?: (progress: UpdateProgress) => void,
  ): Promise<UpdateOutcome>;
}

/** A document the format update writes, and the writes that bring it up to date, each saying whether it wrote anything. */
interface UpdateItem {
  document: UpdateDocument;
  writes: (() => Promise<boolean>)[];
}

/**
 * A new catalog for an instance: published by the session's owner,
 * named as their profile names them (the WebID when it does not say).
 */
export async function catalogOf(
  webIdDocumentRepository: WebIdDocumentRepository,
  session: Session,
  title: string,
): Promise<Catalog> {
  const name = await webIdDocumentRepository
    .fetchWebIdDocument(session.webId)
    .then((document) => profileNameOf(document, session.webId))
    .catch(() => undefined);
  return {
    title,
    description: defaultCatalogDescription(title),
    publisher: { webId: session.webId, name: name ?? session.webId },
  };
}

/**
 * Null for a deck whose reviews document is read in more ways than are
 * mapped (reviewsReadTooManyWays): the format update leaves that deck
 * out. Any other error stands.
 */
function refusedForDeck(error: unknown): null {
  if (error instanceof AppError && error.code === "reviewsReadTooManyWays") return null;
  throw error;
}

/**
 * A user's instances (docs/data-model.md): found in their storages and
 * type indexes, made, attached, named, described and deleted, their data
 * registered for other apps to find, and brought up to this app's
 * formats (docs/migrations.md).
 */
/**
 * `catalog` named `name`; null when there is none to rename, or it is
 * named so already. One that does not fit its shape is left as it is: a
 * write would replace what it says.
 */
function renamedTo(catalog: CatalogRead, name: string): Catalog | null {
  if (catalog === null || catalog === "misfit" || catalog.title === name) return null;
  return renamedCatalog(catalog, name);
}

export function createInstanceUseCases({
  storageGateway,
  instanceRepository,
  deckRepository,
  preferencesRepository,
  reviewStateRepository,
  webIdDocumentRepository,
  preferenceStore,
  digestStore,
  webId,
}: {
  storageGateway: StorageGateway;
  instanceRepository: InstanceRepository;
  deckRepository: DeckRepository;
  preferencesRepository: PreferencesRepository;
  reviewStateRepository: ReviewStateRepository;
  webIdDocumentRepository: WebIdDocumentRepository;
  preferenceStore: Pick<PreferenceStore, "withDeviceAppearance">;
  digestStore: Pick<DigestStore, "of" | "asNoOneOf">;
  webId: () => string | undefined;
}): InstanceUseCases {
  /**
   * What bringing the instance up to this app's formats would touch: its
   * meta document, preferences and catalog, and every deck's cards and
   * review states. A document still at a version with nothing outdated in
   * it, as the instance's digest says, is not read again. A deck's
   * document is read as the user only when it is the instance's
   * (ReadScope.isInstances), as no one otherwise. Reads only: the
   * digest's format notes are written by the deck list (getStudyCounts).
   */
  async function planOf(instanceUrl: string): Promise<MigrationPlan> {
    const [instance, preferences, catalog, decks, digest] = await Promise.all([
      instanceRepository.readMeta(instanceUrl),
      preferencesRepository.getPreferences(instanceUrl),
      deckRepository.readCatalog(instanceUrl),
      deckRepository.listDecks(instanceUrl),
      digestStore.of(instanceUrl),
    ]);
    const latestVersion = (url: string) => {
      const receipt = digest.receipts[url];
      return receipt?.latestFormat === true ? receipt.version : undefined;
    };
    // A few decks at a time: the catalog may list many (MAX_CATALOG_LINKS at most).
    const read = await mapAtOnce(decks, async (deck) => {
      // Each of the deck's documents read as the user only when it is the instance's.
      const asNoOne = await digestStore.asNoOneOf(instanceUrl, deck);
      const [cards, reviews] = await Promise.all([
        deckRepository.readCardsSince(deck, latestVersion(deck.cardsDocumentUrl), {
          asNoOne: asNoOne.cards,
        }),
        reviewStateRepository
          .readReviewStatesSince(deck, latestVersion(deck.reviewsDocumentUrl), {
            asNoOne: asNoOne.reviews,
          })
          .catch(refusedForDeck),
      ]);
      // A deck whose reviews document is not read for it is left out of the update, not the others with it.
      if (reviews === null) return [];
      return [
        {
          deck,
          cards: cards.unchanged ? [] : cards.value,
          reviews: reviews.unchanged ? [] : reviews.value.sm2,
        },
      ];
    });
    const entries = read.flat();
    // Preferences that do not fit their shape are invalid data, which the data check reports: no update writes them.
    return planMigration({
      instance,
      preferences: preferences === "misfit" ? null : preferences,
      catalog,
      entries,
    });
  }
  /**
   * The documents the format update brings up to this app's formats, as
   * planOf finds them now, in the order it writes them: the meta document,
   * the preferences, each deck's cards and review states, and last the
   * catalog document (its outdated deck entries, and its catalog when it
   * has none). No order between documents matters to what they say: each
   * subject is brought up to date on its own, and a catalog lists decks
   * of its own document. A document two decks share (another app may point
   * two decks at one) is one item, written for each deck in turn. Each
   * write reads the document afresh, brings its outdated subjects up to
   * date from that very read and writes them in place, only if it is still
   * as read (If-Match); whether it wrote anything (a document brought up
   * to date meanwhile is not written).
   */
  async function updateWork(session: Session, instanceUrl: string): Promise<UpdateItem[]> {
    const plan = await planOf(instanceUrl);
    const work: UpdateItem[] = [];
    const add = (document: UpdateDocument, write: () => Promise<boolean>) => {
      const item = work.find((candidate) => candidate.document.url === document.url);
      if (item === undefined) work.push({ document, writes: [write] });
      else item.writes.push(write);
    };
    if (plan.instanceOutdated) {
      add({ url: metaUrlOf(instanceUrl), holds: "instance" }, () =>
        instanceRepository.upgradeMeta(instanceUrl),
      );
    }
    if (plan.preferencesOutdated) {
      add({ url: preferencesUrlOf(instanceUrl), holds: "preferences" }, () =>
        preferencesRepository.upgradePreferences(instanceUrl),
      );
    }
    for (const { deck, cardCount, reviewCount } of plan.decks) {
      if (cardCount > 0) {
        add({ url: deck.cardsDocumentUrl, holds: "cards", deck: deck.title }, () =>
          deckRepository.upgradeCards(deck),
        );
      }
      if (reviewCount > 0) {
        add({ url: deck.reviewsDocumentUrl, holds: "reviews", deck: deck.title }, () =>
          reviewStateRepository.upgradeReviewStates(deck),
        );
      }
    }
    if (plan.catalogMissing || plan.deckCount > 0) {
      add({ url: catalogUrlOf(instanceUrl), holds: "catalog" }, async () => {
        // A catalog for an instance that has none, named as its record names it, published by the signed-in user.
        const made = plan.catalogMissing
          ? await catalogOf(
              webIdDocumentRepository,
              session,
              (await instanceRepository.readMeta(instanceUrl))?.name ?? instanceUrl,
            )
          : null;
        return deckRepository.upgradeDecks(instanceUrl, made);
      });
    }
    return work;
  }
  /** The instance's catalog named `name`, when it has one to rename; null when there is none, or it is named so. */
  async function catalogRenamed(instanceUrl: string, name: string): Promise<Catalog | null> {
    return renamedTo(await deckRepository.readCatalog(instanceUrl), name);
  }
  async function createInstance(
    session: Session,
    {
      containerUrl,
      name,
      registrationTarget,
    }: { containerUrl: string; name: string; registrationTarget: RegistrationTarget },
  ): Promise<Instance> {
    const instance = await instanceRepository.createInstance({
      webId: session.webId,
      containerUrl: containerUrl.trim(),
      name: name.trim(),
      registrationTarget,
    });
    await deckRepository.saveCatalog(
      instance.url,
      await catalogOf(webIdDocumentRepository, session, instance.name),
    );
    // Stated, so FSRS-6 is this instance's own choice, not a default: one with none stored studies by SM-2.
    await preferencesRepository.savePreferences(
      instance.url,
      preferenceStore.withDeviceAppearance(NEW_INSTANCE_PREFERENCES),
    );
    return instance;
  }
  return {
    listStorages(session) {
      return storageGateway.discoverStorages(session.webId);
    },
    addManualStorage(url) {
      return storageGateway.probeStorage(url.trim());
    },
    listInstances(session) {
      return instanceRepository.listInstances(session.webId);
    },
    async isInOwnPod(url) {
      if (isGuestUrl(url)) return true;
      const signedIn = webId();
      if (signedIn === undefined) return false;
      if (storageGateway.owns?.(url)) return true;
      const storages = await storageGateway.discoverStorages(signedIn);
      return storages.some((storage) => isDocumentIn(url, storage.url));
    },
    getRegistrationOptions(session) {
      return instanceRepository.getRegistrationOptions(session.webId);
    },
    createInstance,
    attachInstanceByUrl(session, instanceUrl, registrationTarget) {
      return instanceRepository.attachInstance({
        webId: session.webId,
        instanceUrl: instanceUrl.trim(),
        registrationTarget,
      });
    },
    async deleteInstance(session, instance) {
      const storages = await storageGateway.discoverStorages(session.webId);
      if (!storageGateway.owns?.(instance.url) && !isInStorages(instance.url, storages))
        throw new AppError("instanceOutsideStorages", { url: instance.url });
      return instanceRepository.deleteInstance({
        webId: session.webId,
        instance,
      });
    },
    async detachInstance(session, instance) {
      if (session.guest === true && isGuestUrl(instance.url))
        throw new Error("A guest's own instance is deleted, not removed from the list.");
      return instanceRepository.detachInstance({
        webId: session.webId,
        instance,
      });
    },
    oldRegistrations(session, instance) {
      return instanceRepository.readOldRegistrations({
        webId: session.webId,
        instanceUrl: instance.url,
      });
    },
    removeOldRegistrations(session, instance) {
      return instanceRepository.removeOldRegistrations({
        webId: session.webId,
        instanceUrl: instance.url,
      });
    },
    async renameInstance(session, instance, typed) {
      const name = instanceName(typed);
      // The catalog checked before the record is written: one it would refuse (a newer version of the app wrote it) leaves the name as it was everywhere.
      const checked = await catalogRenamed(instance.url, name);
      if (checked !== null) await deckRepository.checkCatalogSave(instance.url, checked);
      await instanceRepository.editMeta(instance.url, (meta) =>
        meta.name === name ? null : { ...meta, name },
      );
      await deckRepository.editCatalog(instance.url, (catalog) => renamedTo(catalog, name));
      await instanceRepository.renameRegistrations({
        webId: session.webId,
        instanceUrl: instance.url,
        title: name,
      });
      return { ...instance, name };
    },
    readCatalog(instanceUrl) {
      return deckRepository.readCatalog(instanceUrl);
    },
    describeCatalog(instanceUrl, about) {
      return deckRepository.editCatalog(instanceUrl, (catalog) => {
        if (catalog === null) throw new AppError("noCatalogToUpdate", { url: instanceUrl });
        if (catalog === "misfit") throw new AppError("catalogMisfit", { url: instanceUrl });
        return describedCatalog(catalog, about);
      });
    },
    planMigration: (instanceUrl) => planOf(instanceUrl),
    async updateInstance(session, instance, onProgress = () => undefined) {
      const instanceUrl = ensureTrailingSlash(instance.url);
      const progress = stepReporter<UpdateStep>("read", UPDATE_STEPS.length, onProgress);
      progress.start();
      // Read afresh: part of what the user agreed to may have been updated meanwhile, elsewhere.
      const work = await updateWork(session, instanceUrl);
      progress.finished("write", work.length > 0 ? work.length : undefined);
      const updated: UpdateDocument[] = [];
      const failed: UpdateFailure[] = [];
      for (const { document, writes } of work) {
        // Each document on its own: one that cannot be updated now is left as it is, and the others go on.
        try {
          let wrote = false;
          for (const write of writes) if (await write()) wrote = true;
          if (wrote) updated.push(document);
        } catch (error) {
          failed.push({ ...document, error });
        }
        progress.stepped();
      }
      progress.finished();
      return { updated, failed };
    },
  };
}
