// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import {
  limitedFetch,
  MAX_PROFILE_DOCUMENTS,
  PROFILE_LIMITS,
} from "@solid-memo/solid-client/readLimits";
import { getProfileStorages, getSourceUrl } from "@solid-memo/solid-client/resources";
import {
  type Dataset,
  type SourcedDataset,
  type Subject,
  buildThing,
  createSolidDataset,
  createThing,
  getThing,
  getThingAll,
  removeThings,
  setThing,
  setThings,
} from "@solid-memo/solid-client/rdf";
import {
  getSolidDatasetOrNull,
  editDocument,
  readDataset,
  readsAsNone,
  saveDataset,
  statusOf,
} from "./datasets";
import { ensureTrailingSlash } from "./urls";
import { DCAT, DCTERMS, RDF, SM, SOLID } from "./vocab";
import { PROFILE_TERMS, TYPE_REGISTRATION_TERMS } from "@solid-memo/vocab/descriptors.generated";
import { everyIri, everyProperty, everyValue, hasClass, hasIri, readTerms } from "./records";
import {
  createPlacesFetch,
  isInPlaces,
  ownProfileArea,
  profilePlacesOf,
  storageUrlsOf,
} from "./profilePlaces";
import { createSolidStorageGateway } from "./solidStorageGateway";
import { AppError } from "@solid-memo/domain/appError";
import type { TypeIndexChoice, TypeIndexKind } from "@solid-memo/domain/typeIndexChoice";
import { rankedFor } from "@solid-memo/domain/typeIndexChoice";
import { documentUrlOf } from "@solid-memo/domain/subjectUrl";
import {
  OLD_REGISTRATION_CLASSES,
  type OldRegistrationClass,
  type RegistrationTarget,
} from "@solid-memo/domain/instance";
import {
  cardsContainerOf,
  catalogNodeUrlOf,
  catalogUrlOf,
  historyContainerOf,
  isInstanceAddress,
  reviewsContainerOf,
} from "@solid-memo/domain/instanceLayout";
import { draftsContainerOf } from "@solid-memo/domain/release/draftLayout";

type Fetch = typeof globalThis.fetch;

/** A link from the user's profile to a type index of theirs (locateTypeIndexes). */
export interface TypeIndexLink {
  url: string;
  kind: TypeIndexKind;
  /** Whether the preferences file links it (a private index alone). */
  fromPreferences: boolean;
}

export interface TypeIndexes {
  /**
   * Every type index the profile links in one of the user's own
   * storages (ownStorages; the profile's own places when they cannot be
   * found, locateTypeIndexes), each kind's once by address, the private
   * ones first, no more than MAX_PROFILE_DOCUMENTS of each kind. One
   * anywhere else may be someone else's, even on the WebID's own origin,
   * so nothing in it is the user's, and it is left out.
   */
  links: TypeIndexLink[];
  /**
   * What the indexes are read and written through: as the user in the
   * profile's own places (profilePlacesOf: the WebID's origin, its
   * document's, and the storages the WebID document names), any other
   * read as no one and any other write refused (`writeOutsidePod`).
   */
  fetch: Fetch;
  /**
   * Whether an index at `url` may be written to: whether it is in the
   * profile's own places and in one of the user's own storages
   * (ownStorages), or, when the server shows none, in the WebID's own
   * pod (ownProfileArea), and none when that pod would be the whole
   * origin. When the storages could not be looked up now, none
   * is. An index anywhere else is never chosen, registered in, retitled
   * or cleaned (ensureTypeIndex, solidInstanceRepository.ts), even one
   * the profile links.
   */
  inOwnStorage: (url: string) => boolean;
}

/**
 * Every link to a type index of the WebID's (docs/data-model.md
 * "Discovery chain"): solid:privateTypeIndex and solid:publicTypeIndex
 * on the WebID subject in the WebID document and in every extended
 * profile document (rdfs:seeAlso / foaf:isPrimaryTopicOf, e.g. Inrupt
 * PodSpaces keeps a read-only WebID document and a writable profile in
 * the pod), and solid:privateTypeIndex in the pim:preferencesFile, where
 * the specification keeps the private index. A public link there is left
 * out: the file is private, so no one else finds it. A pod made long ago
 * may link several of a kind, the one an app wrote first and the one
 * another wrote later, so each is kept, and the user chooses
 * (rankedFor). Only the extended profile documents and the preferences
 * file in one of the user's own storages (ownStorages) are read, as the
 * user, or, when the storages are not known, in those the WebID document
 * names or the WebID's own pod (ownProfileArea), and only
 * the links into those storages are kept: the places hold the whole
 * origin of the WebID, which on a server that keeps many users' pods on
 * one origin holds theirs too, and a document anywhere else may be
 * someone else's. Such a server shows each user's storage, so when the
 * WebID leads to none, or the lookup fails now, the places stand in for
 * the storages, to read: an index is written to only where inOwnStorage
 * says. With `forWriting`, a lookup that
 * fails now fails the indexes too. `publicFetch` reads anything outside
 * the places.
 */
export async function locateTypeIndexes(
  webId: string,
  fetch: Fetch,
  publicFetch: Fetch,
  { forWriting = false }: { forWriting?: boolean } = {},
): Promise<TypeIndexes> {
  const profileFetch = profileFetchOf(fetch);
  const profileDataset = await readDataset(webId, profileFetch);
  const documentUrl = getSourceUrl(profileDataset);
  const profile = getThing(profileDataset, webId);
  if (profile === null) {
    return {
      links: [],
      ...placesOf(profilePlacesOf(webId, documentUrl, null), [], fetch, publicFetch),
    };
  }

  // Only the WebID document names the storages the places hold: an extended profile may be someone else's.
  const places = profilePlacesOf(webId, documentUrl, profile);
  // null: the storages could not be looked up now.
  let storages: string[] | null = null;
  try {
    storages = await ownStorages(webId, fetch);
  } catch (error) {
    if (forWriting) throw error;
  }
  // An extended profile is read only in the user's own storages, or, when they are not known, in the
  // storages the WebID document names or the WebID's own pod (ownProfileArea).
  const area = ownProfileArea(
    webId,
    storages ?? storageUrlsOf(readTerms(profile, PROFILE_TERMS).storage),
  );
  const subjects = [profile];
  for (const extendedProfileUrl of extendedProfileUrls(webId, profile, profileDataset)) {
    if (!isInPlaces(extendedProfileUrl, area)) continue;
    const subject = await readSubjectSafely(extendedProfileUrl, webId, profileFetch);
    if (subject !== null) subjects.push(subject);
  }
  const bound = storages !== null && storages.length > 0 ? storages : places;
  const isOwn = (url: string) => isInPlaces(url, places) && isInPlaces(url, bound);

  // The preferences file, as an extended profile, is read only in the user's own storages or the WebID's own pod.
  const preferences: Subject[] = [];
  const preferencesFileUrl = readTerms(profile, PROFILE_TERMS).preferencesFile;
  if (
    preferencesFileUrl !== undefined &&
    isInPlaces(preferencesFileUrl, places) &&
    isInPlaces(preferencesFileUrl, area)
  ) {
    const subject = await readSubjectSafely(preferencesFileUrl, webId, profileFetch);
    if (subject !== null) preferences.push(subject);
  }

  const linksOf = (
    kind: TypeIndexKind,
    term: "privateTypeIndex" | "publicTypeIndex",
    preferenceSubjects: readonly Subject[],
  ): TypeIndexLink[] => {
    const fromPreferences = new Set(
      preferenceSubjects.flatMap((subject) => readTerms(subject, PROFILE_TERMS)[term]),
    );
    const urls = [
      ...subjects.flatMap((subject) => readTerms(subject, PROFILE_TERMS)[term]),
      ...fromPreferences,
    ].filter(isOwn);
    return [...new Set(urls)]
      .slice(0, MAX_PROFILE_DOCUMENTS)
      .map((url) => ({ url, kind, fromPreferences: fromPreferences.has(url) }));
  };
  return {
    links: [
      ...linksOf("private", "privateTypeIndex", preferences),
      // The preferences file is private: a public link there is no one else's to find.
      ...linksOf("public", "publicTypeIndex", []),
    ],
    ...placesOf(places, writableOf(webId, storages), fetch, publicFetch),
  };
}

/**
 * Where a type index may be written to (TypeIndexes inOwnStorage): the
 * user's own `storages`; when the server shows none, the WebID's own pod
 * (ownProfileArea), as the origin may hold other users' pods too, and
 * nowhere when that pod would be the whole origin; nowhere when the
 * storages could not be looked up now (null).
 */
function writableOf(webId: string, storages: readonly string[] | null): readonly string[] {
  return storages === null ? [] : ownProfileArea(webId, storages);
}

/**
 * The indexes' fetch and write check (TypeIndexes) for the profile's
 * own `places` and where an index may be written to (`writable`).
 */
function placesOf(
  places: readonly string[],
  writable: readonly string[],
  fetch: Fetch,
  publicFetch: Fetch,
): Pick<TypeIndexes, "fetch" | "inOwnStorage"> {
  return {
    fetch: createPlacesFetch(places, fetch, publicFetch),
    inOwnStorage: (url) => isInPlaces(url, places) && isInPlaces(url, writable),
  };
}

/** The fetch of each profileFetchOf, so that what it read is kept (datasets.ts) from one call to the next. */
const PROFILE_FETCHES = new WeakMap<Fetch, Fetch>();

/**
 * `fetch`, its answers read under PROFILE_LIMITS, as the storage lookup
 * reads the profile's documents (solidStorageGateway.ts): the WebID
 * document, the extended profile documents and the preferences file are
 * read through it, and written through it too, so that a write is kept
 * where the read was (datasets.ts). One past the limits is refused: the
 * WebID document fails the lookup, any other is left out.
 */
function profileFetchOf(fetch: Fetch): Fetch {
  let profileFetch = PROFILE_FETCHES.get(fetch);
  if (profileFetch === undefined) {
    profileFetch = limitedFetch(fetch, PROFILE_LIMITS);
    PROFILE_FETCHES.set(fetch, profileFetch);
  }
  return profileFetch;
}

/**
 * Extended profile documents linked from the WebID subject, deduplicated
 * and excluding the WebID document itself (which is commonly its own
 * foaf:isPrimaryTopicOf), in the profile's own places (profilePlacesOf)
 * alone, and no more than MAX_PROFILE_DOCUMENTS of them, as the storage
 * lookup reads.
 */
function extendedProfileUrls(
  webId: string,
  profile: Subject,
  profileDataset: SourcedDataset,
): string[] {
  const documentUrl = getSourceUrl(profileDataset);
  const places = profilePlacesOf(webId, documentUrl, profile);
  const self = new Set([stripFragment(profile.url), stripFragment(documentUrl)]);
  const { seeAlso, isPrimaryTopicOf } = readTerms(profile, PROFILE_TERMS);
  const urls = [...seeAlso, ...isPrimaryTopicOf].map(stripFragment);
  return [...new Set(urls)]
    .filter((url) => !self.has(url) && isInPlaces(url, places))
    .slice(0, MAX_PROFILE_DOCUMENTS);
}

function stripFragment(url: string): string {
  return url.split("#")[0];
}

/**
 * The WebID subject in a document, or null if the document or the
 * subject is not there (readsAsNone). A document that could not be read
 * now fails the lookup: an index it names may be there, and taking it as
 * none would show the user no instances.
 */
async function readSubjectSafely(
  documentUrl: string,
  webId: string,
  fetch: Fetch,
): Promise<Subject | null> {
  try {
    const dataset = await readDataset(documentUrl, fetch);
    return getThing(dataset, webId);
  } catch (error) {
    if (readsAsNone(error)) return null;
    throw error;
  }
}

/**
 * Create a type index document under <storage>settings/ and link it from
 * the profile, in one of the user's own storages (ownStorageFor), never
 * where the instance it is made for happens to be: an index on a server
 * someone else runs would be where every Solid app reads the user's
 * registrations and writes theirs. A document already at that URL (e.g.
 * left behind by an earlier run whose profile link failed) is adopted as
 * it is, content and access control alike, when it says it is a
 * solid:TypeIndex (notATypeIndex), rather than overwritten; `created`
 * says whether the document is a new one. Throws if either write fails.
 */
export async function createTypeIndex(
  kind: TypeIndexKind,
  webId: string,
  nearUrl: string,
  fetch: Fetch,
): Promise<{ url: string; created: boolean }> {
  const storages = await ownStorages(webId, fetch);
  const storageRoot = ownStorageFor(nearUrl, storages, webId);
  const indexUrl = `${storageRoot}settings/${kind}TypeIndex.ttl`;

  const existing = await getSolidDatasetOrNull(indexUrl, fetch);
  if (existing !== null && !typesOf(existing, indexUrl).includes(SOLID.TypeIndex)) {
    throw new AppError("notATypeIndex", { url: indexUrl });
  }
  if (existing === null) {
    const indexDocument = setThing(
      createSolidDataset(),
      buildThing(createThing({ url: indexUrl }))
        .addIri(RDF.type, SOLID.TypeIndex)
        .addIri(RDF.type, kind === "public" ? SOLID.ListedDocument : SOLID.UnlistedDocument)
        .build(),
    );
    await saveDataset(indexUrl, indexDocument, fetch);
  }
  await linkTypeIndexFromProfile(kind, webId, indexUrl, fetch, (url) => isInPlaces(url, storages));
  return { url: indexUrl, created: existing === null };
}

/**
 * Add the type index link to the WebID subject. The WebID document is
 * tried first; when it is not writable (e.g. Inrupt PodSpaces, whose
 * WebID documents live on a read-only identity broker) the extended
 * profile documents in one of the user's own storages (`isOwn`) are tried
 * in turn: one elsewhere on the WebID's origin may be someone else's.
 * Throws if no candidate accepts the write.
 */
async function linkTypeIndexFromProfile(
  kind: TypeIndexKind,
  webId: string,
  indexUrl: string,
  fetch: Fetch,
  isOwn: (url: string) => boolean,
): Promise<void> {
  const profileFetch = profileFetchOf(fetch);
  const profileDataset = await readDataset(webId, profileFetch);
  const profile = getThing(profileDataset, webId);
  if (profile === null) {
    throw new AppError("profileNoSubject", { webId });
  }
  const predicate = kind === "public" ? SOLID.publicTypeIndex : SOLID.privateTypeIndex;

  const failures: string[] = [];
  try {
    const updated = setThing(
      profileDataset,
      buildThing(profile).addIri(predicate, indexUrl).build(),
    );
    await saveDataset(getSourceUrl(profileDataset), updated, profileFetch);
    return;
  } catch (error) {
    failures.push(describeFailure(getSourceUrl(profileDataset), error));
  }

  for (const documentUrl of extendedProfileUrls(webId, profile, profileDataset).filter(isOwn)) {
    try {
      const dataset = await readDataset(documentUrl, profileFetch);
      const subject = getThing(dataset, webId) ?? createThing({ url: webId });
      const updated = setThing(dataset, buildThing(subject).addIri(predicate, indexUrl).build());
      await saveDataset(documentUrl, updated, profileFetch);
      return;
    } catch (error) {
      failures.push(describeFailure(documentUrl, error));
    }
  }

  throw new AppError(
    kind === "private" ? "privateTypeIndexNotLinked" : "publicTypeIndexNotLinked",
    {
      index: indexUrl,
      failures: failures.map((failure) => `- ${failure}`).join("\n"),
    },
  );
}

function describeFailure(documentUrl: string, error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return `<${documentUrl}>: ${message}`;
}

/**
 * The type indexes the profile links (locateTypeIndexes) that the user
 * can read now, each once, with what each says it is and holds, and
 * whether anyone may read it without logging in, asked of `publicFetch`
 * (docs/data-model.md "Choosing a type index"). One that is not there or
 * not one to read (readsAsNone), or that the user may not read (401,
 * 403), is left out: nothing can be registered in it. Any other failure
 * fails the choices, as the read may work when tried again, and an index
 * left out for it would be offered as one to create.
 */
export async function readTypeIndexChoices(
  indexes: TypeIndexes,
  publicFetch: Fetch,
): Promise<TypeIndexChoice[]> {
  const urls = [...new Set(indexes.links.map((link) => link.url))];
  const choices = await Promise.all(
    urls.map(async (url): Promise<TypeIndexChoice | null> => {
      const links = indexes.links.filter((link) => link.url === url);
      let dataset: SourcedDataset;
      try {
        dataset = await readDataset(url, indexes.fetch);
      } catch (error) {
        if (readsAsNone(error) || refusesReading(error)) return null;
        throw error;
      }
      const kinds = links.map((link) => link.kind);
      return {
        url,
        kinds,
        fromPreferences: links.some((link) => link.fromPreferences),
        typeFit: kinds.length > 1 ? "none" : typeFitOf(typesOf(dataset, url), kinds[0]),
        holdsInstances: instanceRegistrationsIn(dataset).length > 0,
        readableByAnyone: await readableByAnyone(url, publicFetch),
      };
    }),
  );
  return choices.filter((choice) => choice !== null);
}

/**
 * Whether a read failed because the user may not read the document (401,
 * 403): the first status on the failure or its causes, found as
 * readsAsNone finds it.
 */
function refusesReading(error: unknown): boolean {
  const seen = new Set<unknown>();
  for (
    let failure = error;
    failure instanceof Error && !seen.has(failure);
    failure = failure.cause
  ) {
    seen.add(failure);
    const status = statusOf(failure);
    if (status !== undefined) return status === 401 || status === 403;
  }
  return false;
}

/** The types the document at `url` gives itself. */
function typesOf(dataset: Dataset, url: string): Classes {
  const document = getThing(dataset, documentUrlOf(url));
  return { includes: (type) => document !== null && hasClass(document, type) };
}

/** What a document's classes are asked: whether it is of one (hasClass). */
interface Classes {
  includes(type: string): boolean;
}

/** Which kind of type index each document type says a document is. */
const KIND_TYPES = {
  private: SOLID.UnlistedDocument,
  public: SOLID.ListedDocument,
} satisfies Record<TypeIndexKind, string>;

function typeFitOf(types: Classes, kind: TypeIndexKind): TypeIndexChoice["typeFit"] {
  if (types.includes(KIND_TYPES[kind])) return "match";
  const other = kind === "private" ? "public" : "private";
  return types.includes(KIND_TYPES[other]) ? "other" : "none";
}

/**
 * Whether a read of `url` as no one is let through: false when it is
 * refused or the document is not there to anyone (401, 403, 404), null
 * when the server says nothing that tells, or does not answer.
 */
async function readableByAnyone(url: string, publicFetch: Fetch): Promise<boolean | null> {
  try {
    const response = await publicFetch(url, { method: "HEAD" });
    if (response.ok) return true;
    return [401, 403, 404].includes(response.status) ? false : null;
  } catch {
    return null;
  }
}

/**
 * The type index to register an instance in, for `target`
 * (RegistrationTarget), and what it is read and written through
 * (TypeIndexes):
 *
 * - of a kind, the user's best of that kind (rankedFor) that they can
 *   read now and that may be written to (TypeIndexes inOwnStorage);
 *   when there is none, a new one, made in their own storage and
 *   linked from their profile (createTypeIndex), and a public one it
 *   wrote made readable by anyone with `share`, so that other apps find
 *   what it registers; a document already there is adopted with its
 *   access control left as it is;
 * - by its address, one in one of the user's own storages: one the
 *   profile links, or else one that the user can read and that says it
 *   is a solid:TypeIndex, then linked from the profile as the kind its
 *   type says (adoptTypeIndex), as Solid Memo finds its instances only
 *   in the indexes the profile links.
 */
export async function ensureTypeIndex(
  target: RegistrationTarget,
  webId: string,
  nearUrl: string,
  fetch: Fetch,
  publicFetch: Fetch,
  share: (indexUrl: string) => Promise<boolean>,
): Promise<{ url: string; fetch: Fetch }> {
  // An index chosen here is written to: the user's storages that cannot be found now fail the choice.
  const indexes = await locateTypeIndexes(webId, fetch, publicFetch, { forWriting: true });
  if (typeof target !== "string") {
    return {
      url: await adoptTypeIndex(target.indexUrl, webId, indexes, fetch),
      fetch: indexes.fetch,
    };
  }
  const writable = indexes.links.filter((link) => indexes.inOwnStorage(link.url));
  const choices = await readTypeIndexChoices({ ...indexes, links: writable }, publicFetch);
  const best = rankedFor(choices, target)[0];
  if (best !== undefined) return { url: best.url, fetch: indexes.fetch };
  const { url, created } = await createTypeIndex(target, webId, nearUrl, fetch);
  // A public index no one else can read is one no other app finds: whether the grant took is seen in the next choice.
  // One already there may hold what its owner keeps from others: who may read it is theirs to say.
  if (target === "public" && created) await share(url);
  return { url, fetch: indexes.fetch };
}

/**
 * A type index the user entered by its address, in the profile's own
 * places and in one of the user's own storages (TypeIndexes
 * inOwnStorage, typeIndexOutsidePod), linked from the profile or not:
 * one the profile links as it is; else one that the user can read and
 * that says it is a solid:TypeIndex (notATypeIndex), then linked from
 * the profile, as public when it says it is a solid:ListedDocument and
 * as private otherwise. The profile's places hold the whole origin of
 * the WebID, which on a server that keeps many users' pods on one origin
 * holds theirs too: they say where the profile may be read, never where
 * an index may be. A read that may work when tried again fails as it did.
 */
async function adoptTypeIndex(
  indexUrl: string,
  webId: string,
  indexes: TypeIndexes,
  fetch: Fetch,
): Promise<string> {
  if (!indexes.inOwnStorage(indexUrl)) {
    throw new AppError("typeIndexOutsidePod", { url: indexUrl });
  }
  if (indexes.links.some((link) => link.url === indexUrl)) return indexUrl;
  let dataset: SourcedDataset;
  try {
    dataset = await readDataset(indexUrl, indexes.fetch);
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    if (readsAsNone(error) || status === 401 || status === 403) {
      throw new AppError("notATypeIndex", { url: indexUrl });
    }
    throw error;
  }
  const types = typesOf(dataset, indexUrl);
  if (!types.includes(SOLID.TypeIndex)) throw new AppError("notATypeIndex", { url: indexUrl });
  const kind = types.includes(SOLID.ListedDocument) ? "public" : "private";
  await linkTypeIndexFromProfile(kind, webId, indexUrl, fetch, indexes.inOwnStorage);
  return indexUrl;
}

export interface InstanceRegistration {
  containerUrl: string;
  title: string | null;
}

/**
 * All sm:Instance registrations in a type index document: those naming
 * an http(s) address with no query, fragment or dot segment
 * (isInstanceAddress), as written. A registration is data any app may
 * have written, and every address of the instance is made from it.
 */
export async function readInstanceRegistrations(
  indexUrl: string,
  fetch: Fetch,
): Promise<InstanceRegistration[]> {
  return instanceRegistrationsIn(await readDataset(indexUrl, fetch));
}

/** The sm:Instance registrations in a type index document (readInstanceRegistrations). */
function instanceRegistrationsIn(dataset: Dataset): InstanceRegistration[] {
  const registrations: InstanceRegistration[] = [];
  for (const thing of getThingAll(dataset)) {
    if (!hasClass(thing, SOLID.TypeRegistration)) continue;
    if (!hasIri(thing, SOLID.forClass, SM.Instance)) continue;
    const { instanceContainer, instance, title } = readTerms(thing, TYPE_REGISTRATION_TERMS);
    const containerUrl = instanceContainer[0] ?? instance[0];
    if (containerUrl === undefined || !isInstanceAddress(containerUrl)) continue;
    registrations.push({ containerUrl, title: title ?? null });
  }
  return registrations;
}

/**
 * The registrations of an instance's data Solid Memo recognizes as its
 * own (docs/data-model.md "Discovery chain"): the class and what it
 * names, and the `idPrefix` its subject's fragment starts with, before
 * a dash, as every version of the app named it in the index document
 * (`#sm-inst-…`, `#sm-card-…`). Only the instance's own is written.
 * Earlier versions of the app wrote the others too, one per class of the
 * instance's data; they are known here so that removing or renaming an
 * instance still finds them in the user's type indexes, and so that the
 * user can remove them (removeOldRegistrations).
 */
const REGISTERED_CLASSES = {
  instance: {
    forClass: SM.Instance,
    target: (container: string) => container,
    idPrefix: "sm-inst",
  },
  catalog: { forClass: DCAT.Catalog, target: catalogNodeUrlOf, idPrefix: "sm-cat" },
  deck: { forClass: SM.Deck, target: catalogUrlOf, idPrefix: "sm-deck" },
  card: { forClass: SM.Card, target: cardsContainerOf, idPrefix: "sm-card" },
  reviewState: { forClass: SM.ReviewState, target: reviewsContainerOf, idPrefix: "sm-review" },
  answer: { forClass: SM.Answer, target: historyContainerOf, idPrefix: "sm-answer" },
  // A draft's release document is an sm:Deck too: the drafts were told from the decks by where they are.
  draft: { forClass: SM.Deck, target: draftsContainerOf, idPrefix: "sm-draft" },
} satisfies Record<
  "instance" | OldRegistrationClass,
  { forClass: string; target: (container: string) => string; idPrefix: string }
>;
type RegisteredClass = keyof typeof REGISTERED_CLASSES;
const REGISTERED_CLASS_NAMES = Object.keys(REGISTERED_CLASSES) as RegisteredClass[];

/** The properties Solid Memo writes of a registration. */
const REGISTRATION_PROPERTIES: ReadonlySet<string> = new Set([
  RDF.type,
  SOLID.forClass,
  SOLID.instanceContainer,
  SOLID.instance,
  DCTERMS.title,
]);

/**
 * The kind of value Solid Memo writes for each property of a
 * registration: an IRI, and for its title a literal.
 */
const REGISTRATION_VALUE_KINDS: readonly (readonly [string, "NamedNode" | "Literal"])[] = [
  [RDF.type, "NamedNode"],
  [SOLID.forClass, "NamedNode"],
  [SOLID.instanceContainer, "NamedNode"],
  [SOLID.instance, "NamedNode"],
  [DCTERMS.title, "Literal"],
];

/** What a registration registers of the instance's data (matchedOf). */
interface Matched {
  /** The links to the instance's data. */
  urls: string[];
  /** The classes of Solid Memo's (solid:forClass) it registers them under. */
  forClasses: Set<string>;
  /** The `idPrefix` of each class of the instance's data it registers. */
  idPrefixes: Set<string>;
}

/**
 * Whether a subject of a type index document is Solid Memo's to remove
 * whole or retitle: it is named as Solid Memo names a registration, in
 * the index document with a fragment that starts with the idPrefix of a
 * class it was found to register and a dash (`#sm-inst-…`), which the
 * index document's own subject never is; and all it says is what a
 * registration of Solid Memo's says: its one class
 * solid:TypeRegistration, each of its properties one of
 * REGISTRATION_PROPERTIES with the kind of value Solid Memo writes
 * (REGISTRATION_VALUE_KINDS), and each class it is for
 * (solid:forClass) one of those it was found to register the instance's
 * data under. Any other subject may be another app's, and what it said
 * before stays (as isDeckEntryShaped for a deck's entries).
 */
function isRegistrationShaped(
  registration: Subject,
  indexUrl: string,
  { forClasses, idPrefixes }: Matched,
): boolean {
  const document = documentUrlOf(indexUrl);
  return (
    [...idPrefixes].some((idPrefix) => registration.url.startsWith(`${document}#${idPrefix}-`)) &&
    REGISTRATION_VALUE_KINDS.every(([predicate, kind]) =>
      everyValue(registration, predicate, (value) => value.termType === kind),
    ) &&
    everyIri(registration, RDF.type, (type) => type === SOLID.TypeRegistration) &&
    everyIri(registration, SOLID.forClass, (forClass) => forClasses.has(forClass)) &&
    everyProperty(registration, (predicate) => REGISTRATION_PROPERTIES.has(predicate))
  );
}

/**
 * What a registration registers of the instance's data (`registered`,
 * for each of `dataClasses`): the links, the classes of Solid Memo's
 * (solid:forClass) it registers them under, and those classes' idPrefix.
 */
function matchedOf<Class extends RegisteredClass>(
  registration: Subject,
  dataClasses: readonly Class[],
  registered: (registration: Subject, dataClass: Class) => string[],
): Matched {
  const matched: Matched = { urls: [], forClasses: new Set(), idPrefixes: new Set() };
  for (const dataClass of dataClasses) {
    const found = registered(registration, dataClass);
    if (found.length === 0) continue;
    for (const url of found) matched.urls.push(url);
    matched.forClasses.add(REGISTERED_CLASSES[dataClass].forClass);
    matched.idPrefixes.add(REGISTERED_CLASSES[dataClass].idPrefix);
  }
  return matched;
}

/**
 * What a registration registers of the instance's data of one class,
 * under either predicate: the instance's container, a missing trailing
 * slash ignored, as reading does; every other class's resource by its
 * exact IRI, so a resource anywhere else below the container, another
 * app's, is never taken for the instance's.
 */
function registeredOf(
  registration: Subject,
  dataClass: RegisteredClass,
  container: string,
): string[] {
  const { forClass, target } = REGISTERED_CLASSES[dataClass];
  if (!hasClass(registration, SOLID.TypeRegistration)) return [];
  if (!hasIri(registration, SOLID.forClass, forClass)) return [];
  const ours = target(container);
  const matches =
    dataClass === "instance"
      ? (url: string) => ensureTrailingSlash(url) === ours
      : (url: string) => url === ours;
  return registeredUrls(registration).filter(matches);
}

/**
 * Register the instance in a type index document: a
 * solid:TypeRegistration for sm:Instance naming its container, titled
 * with the instance's name, by which Solid Memo finds it. Its other data
 * is reached from the instance, and gets no registration of its own.
 * Saves nothing when the index already registers it (see editDocument):
 * the same class, naming the container with or without its trailing
 * slash.
 */
export async function addInstanceRegistration(
  indexUrl: string,
  { instanceUrl, title }: { instanceUrl: string; title: string },
  newId: () => string,
  fetch: Fetch,
): Promise<void> {
  const container = ensureTrailingSlash(instanceUrl);
  await editDocument(
    indexUrl,
    fetch,
    (dataset) => {
      if (
        getThingAll(dataset).some((thing) => registeredOf(thing, "instance", container).length > 0)
      ) {
        return { result: undefined };
      }
      const registration = buildThing(createThing({ url: `${indexUrl}#sm-inst-${newId()}` }))
        .addIri(RDF.type, SOLID.TypeRegistration)
        .addIri(SOLID.forClass, SM.Instance)
        .addIri(SOLID.instanceContainer, container)
        .addStringNoLocale(DCTERMS.title, title)
        .build();
      return { dataset: setThing(dataset, registration), result: undefined };
    },
    { read: readDataset },
  );
}

/**
 * Remove every registration of an instance's data from a type index
 * document (see editDocument), by what each class's registration names
 * (registeredOf): the container for its sm:Instance registration, and
 * for those earlier versions wrote exactly the instance's catalog
 * (`<container>catalog.ttl#catalog`), catalog document, `decks/`,
 * `reviews/`, `history/` and `drafts/`, never anything else below the
 * container, which may be another app's. A registration that names
 * something else besides keeps it, and loses only the links to the
 * instance's data; one Solid Memo did not name, or that says more than
 * it writes, keeps what else it says (withoutRegistered). Saves only
 * when something was removed (removeRegistered).
 */
export async function removeInstanceRegistrations(
  indexUrl: string,
  containerUrl: string,
  fetch: Fetch,
): Promise<void> {
  const container = ensureTrailingSlash(containerUrl);
  await removeRegistered(indexUrl, fetch, REGISTERED_CLASS_NAMES, (thing, dataClass) =>
    registeredOf(thing, dataClass, container),
  );
}

/**
 * Which of the registrations earlier versions wrote for an instance's
 * data a type index document holds (oldRegisteredOf), by class, in
 * OLD_REGISTRATION_CLASSES order. Reads only.
 */
export async function readOldRegistrations(
  indexUrl: string,
  containerUrl: string,
  fetch: Fetch,
): Promise<OldRegistrationClass[]> {
  const container = ensureTrailingSlash(containerUrl);
  const things = getThingAll(await readDataset(indexUrl, fetch));
  return OLD_REGISTRATION_CLASSES.filter((dataClass) =>
    things.some((thing) => oldRegisteredOf(thing, dataClass, indexUrl, container).length > 0),
  );
}

/**
 * Remove from a type index document the registrations earlier versions
 * wrote for an instance's data (oldRegisteredOf), and nothing else:
 * never an sm:Instance registration, and of a registration that names
 * something else besides, only the link to the instance's data. One
 * save, made only when something was removed (removeRegistered).
 */
export async function removeOldRegistrations(
  indexUrl: string,
  containerUrl: string,
  fetch: Fetch,
): Promise<void> {
  const container = ensureTrailingSlash(containerUrl);
  await removeRegistered(indexUrl, fetch, OLD_REGISTRATION_CLASSES, (thing, dataClass) =>
    oldRegisteredOf(thing, dataClass, indexUrl, container),
  );
}

/**
 * What a registration earlier versions wrote for the instance's data of
 * one class registers (registeredOf), when it is surely one of theirs:
 * its subject is in the index document, with a fragment that starts with
 * the class's idPrefix and a dash, as they named it, and it is no
 * sm:Instance registration, which is kept whole. Another registration
 * naming the same, which may be another app's, registers nothing here.
 */
function oldRegisteredOf(
  registration: Subject,
  dataClass: OldRegistrationClass,
  indexUrl: string,
  container: string,
): string[] {
  const ownId = `${documentUrlOf(indexUrl)}#${REGISTERED_CLASSES[dataClass].idPrefix}-`;
  if (!registration.url.startsWith(ownId)) return [];
  if (hasIri(registration, SOLID.forClass, SM.Instance)) return [];
  return registeredOf(registration, dataClass, container);
}

/**
 * Take out of a type index document (see editDocument) what each
 * registration registers of the instance's data (`registered`, for
 * each of `dataClasses`, matchedOf): the registration whole when it
 * registers nothing else, Solid Memo named it and it says nothing but
 * what Solid Memo writes (withoutRegistered).
 * Saves only when something was removed. The registrations changed are
 * set in one edit and those removed taken out in one (setThings,
 * removeThings), so many take time that grows with them, not their
 * square.
 */
async function removeRegistered<Class extends RegisteredClass>(
  indexUrl: string,
  fetch: Fetch,
  dataClasses: readonly Class[],
  registered: (registration: Subject, dataClass: Class) => string[],
): Promise<void> {
  await editDocument(
    indexUrl,
    fetch,
    (dataset) => {
      // Every registration changed set at once, and every one removed taken out at once.
      const changed: Subject[] = [];
      const removed: Subject[] = [];
      for (const thing of getThingAll(dataset)) {
        const ours = matchedOf(thing, dataClasses, registered);
        if (ours.urls.length === 0) continue;
        const kept = withoutRegistered(thing, ours, indexUrl);
        if (kept === null) removed.push(thing);
        else changed.push(kept);
      }
      if (changed.length === 0 && removed.length === 0) return { result: undefined };
      return { dataset: removeThings(setThings(dataset, changed), removed), result: undefined };
    },
    { read: readDataset },
  );
}

/**
 * Whether every link of a registration, under either predicate, is one
 * of `urls`, those to the instance's data: it registers nothing else.
 */
function linksOnly(registration: Subject, urls: readonly string[]): boolean {
  const ours = new Set(urls);
  return registeredUrls(registration).every((url) => ours.has(url));
}

/**
 * Whether a registration is Solid Memo's own of the instance's data
 * (`matched`, matchedOf): it names nothing else (linksOnly), Solid Memo
 * named it, and it says nothing but what Solid Memo writes
 * (isRegistrationShaped), which also takes a registration of some of
 * the instance's data. Only such a registration is removed whole, or
 * retitled.
 */
function isOwnRegistration(registration: Subject, matched: Matched, indexUrl: string): boolean {
  return (
    linksOnly(registration, matched.urls) && isRegistrationShaped(registration, indexUrl, matched)
  );
}

/** What a registration registers, under either predicate. */
function registeredUrls(registration: Subject): string[] {
  const { instanceContainer, instance } = readTerms(registration, TYPE_REGISTRATION_TERMS);
  return [...instanceContainer, ...instance];
}

/**
 * The registration without its links to `urls`; null when it registers
 * nothing else, Solid Memo named it and it says nothing but what Solid
 * Memo writes (isOwnRegistration), and so is to be removed whole.
 * Any other loses only those links, and every other statement of it
 * stays: its types, the classes it is for, its title. Once it has no
 * link left it is no longer read as a registration of the instance's
 * data (registeredOf).
 */
function withoutRegistered(
  registration: Subject,
  matched: Matched,
  indexUrl: string,
): Subject | null {
  if (isOwnRegistration(registration, matched, indexUrl)) return null;
  const builder = buildThing(registration);
  for (const url of matched.urls) {
    builder.removeUrl(SOLID.instanceContainer, url).removeUrl(SOLID.instance, url);
  }
  return builder.build();
}

/**
 * Give every registration of an instance's data in a type index document
 * a new title (dcterms:title), in one save (see editDocument): the
 * instance's, and each one earlier versions wrote for a class of
 * its data, by what it names (registeredOf), all set in one
 * edit (setThings), so many take time that grows with them, not their
 * square. Only a registration Solid Memo named, that says nothing but
 * what Solid Memo writes and names nothing but the instance's data
 * (isOwnRegistration), is retitled: the title of any other may be
 * another app's, or another instance's. Saves nothing when no registration
 * needs the title.
 */
export async function renameInstanceRegistrations(
  indexUrl: string,
  { containerUrl, title }: { containerUrl: string; title: string },
  fetch: Fetch,
): Promise<void> {
  const container = ensureTrailingSlash(containerUrl);
  await editDocument(
    indexUrl,
    fetch,
    (dataset) => {
      // Every registration retitled set at once (setThings).
      const renamed = getThingAll(dataset)
        .filter((thing) => {
          if (readTerms(thing, TYPE_REGISTRATION_TERMS).title === title) return false;
          const matched = matchedOf(thing, REGISTERED_CLASS_NAMES, (registration, dataClass) =>
            registeredOf(registration, dataClass, container),
          );
          return isOwnRegistration(thing, matched, indexUrl);
        })
        .map((thing) => buildThing(thing).setStringNoLocale(DCTERMS.title, title).build());
      if (renamed.length === 0) return { result: undefined };
      return { dataset: setThings(dataset, renamed), result: undefined };
    },
    { read: readDataset },
  );
}

/**
 * The user's own storage to keep a type index in, of the `storages`
 * their WebID leads to (ownStorages): the one `url` is in, or else the
 * first. Throws when the WebID leads to none.
 */
function ownStorageFor(url: string, storages: readonly string[], webId: string): string {
  const storage = storages.find((root) => url.startsWith(root)) ?? storages[0];
  if (storage === undefined) throw new AppError("typeIndexNoStorage", { webId });
  return storage;
}

/**
 * The user's own storages, those their WebID leads to
 * (discoverStorages: pim:storage in their profile, or else the one the
 * WebID's own address is in), each a folder's address.
 */
async function ownStorages(webId: string, fetch: Fetch): Promise<string[]> {
  return (
    await createSolidStorageGateway({
      fetch,
      profileStorages: getProfileStorages,
    }).discoverStorages(webId)
  ).map((storage) => ensureTrailingSlash(storage.url));
}
