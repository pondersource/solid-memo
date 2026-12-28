// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import type { ComponentChildren } from "preact";
import type { Banner } from "./MastheadActions";
import { useEffect, useState } from "preact/hooks";
import {
  type UseMutationResult,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { UseCases } from "@solid-memo/application/useCases";
import type { Course } from "@solid-memo/application/courses";
import { cardName, cardNameText } from "./DataText";
import { decksOf } from "@solid-memo/domain/deckTree";
import type { CourseChapter } from "@solid-memo/domain/course";
import type { Card, Deck } from "@solid-memo/domain/deck";
import type { Instance, RegistrationTarget } from "@solid-memo/domain/instance";
import type { LibraryCard, LibraryDeck } from "@solid-memo/domain/library";
import type { Session } from "@solid-memo/domain/session";
import type { Storage } from "@solid-memo/domain/storage";
import { Breadcrumbs, breadcrumbsFor, type CrumbNames } from "./Breadcrumbs";
import { BrowserContainer } from "./BrowserContainer";
import { CardContainer } from "./CardContainer";
import { CardHistoryContainer } from "./CardHistoryContainer";
import { CardCreatorContainer } from "./CardCreatorContainer";
import { ChapterPlayerContainer } from "./ChapterPlayerContainer";
import { ChapterReviewContainer } from "./ChapterReviewContainer";
import { usePausedToday } from "./pausedToday";
import { CourseContainer, type CompletedChapter } from "./CourseContainer";
import { DeckCreatorContainer } from "./DeckCreatorContainer";
import { DeckDetailContainer } from "./DeckDetailContainer";
import { DeckPreferencesContainer } from "./DeckPreferencesContainer";
import { DeckListContainer } from "./DeckListContainer";
import { useCopies } from "./deckTreeEditor";
import { ErrorMessage } from "./ErrorMessage";
import { GuestStudyOffer } from "./GuestStudyOffer";
import { instanceNav } from "./InstanceNav";
import { InstanceCreator } from "./InstanceCreator";
import { InstancePickerContainer } from "./InstancePickerContainer";
import { OldRegistrationsContainer } from "./OldRegistrationsContainer";
import { DataCheckNotice } from "./DataCheckNotice";
import { UnclaimedDecksNotice } from "./UnclaimedDecksNotice";
import { type DataCheck, useDataCheck } from "./dataCheck";
import { LibraryBrowserContainer } from "./LibraryBrowserContainer";
import { LibraryCardScreen } from "./LibraryCardScreen";
import { LibraryContainer } from "./LibraryContainer";
import { ImportUrlContainer } from "./ImportUrlContainer";
import { LibraryDeckContainer } from "./LibraryDeckContainer";
import { CoursePreviewContainer } from "./CoursePreviewContainer";
import { LibraryPreviewContainer } from "./LibraryPreviewContainer";
import { Loading } from "./Loading";
import { MigrationContainer } from "./MigrationContainer";
import { StudyContainer } from "./StudyContainer";
import { CramContainer } from "./CramContainer";
import { useMarkCramDone } from "./CramSuggestion";
import { PaletteEditorContainer } from "./PaletteEditorContainer";
import { PreferencesContainer } from "./PreferencesContainer";
import { StatisticsContainer } from "./StatisticsContainer";
import { StoragePicker } from "./StoragePicker";
import {
  DEFAULT_STATISTICS_RANGE,
  deckHref,
  libraryDeckHref,
  routeToHash,
  useHashRoute,
  type RouteRef,
  validationHref,
} from "./router";
import {
  found,
  type Lookup,
  openChapterOf,
  resolveRoute,
  reviewTooSoon,
  settled,
  triedTarget,
} from "./resolveRoute";
import { ValidationContainer } from "./ValidationContainer";
import { WebIdDocumentContainer } from "./WebIdDocumentContainer";
import { CardLanguage, CourseLanguage } from "./cardLanguage";
import { DeckPictures } from "./deckPictures";
import { useI18n, type I18n } from "./i18n";
import { ReaderText } from "./ReaderText";
import { useInstanceTheme } from "./theme";
import { useDocumentTitle } from "./documentTitle";
import { useScreenFocus } from "./screenFocus";
import { MAIN_ID } from "./SkipLink";
import { queries } from "./queries";
import { queryKeys } from "./queryKeys";
import { changes, useWrite } from "./writeEffects";

/**
 * The breadcrumbs' names of what the route has open, each "" (or no
 * language) when nothing is: a card of the open deck named in the deck's
 * card language first (`cards`); the deck and the chapter, on a
 * course's route (`onCourse`), in the course's language first, else as
 * `readerText` names them; the rest as `readerText` names them.
 */
function crumbNamesOf(
  open: {
    deck: Deck | null;
    card: Card | null;
    libraryDeck: LibraryDeck | null;
    libraryCard: LibraryCard | null;
    chapter: CourseChapter | null;
  },
  readerText: I18n["readerText"],
  readerLang: I18n["readerLang"],
  cardReader: I18n["cardReader"],
  onCourse: boolean,
): CrumbNames {
  const { deck, card, libraryDeck, libraryCard, chapter } = open;
  const { cardText, cardLang } = cardReader(deck?.cardLanguage);
  const course = cardReader(onCourse ? deck?.cardLanguage : undefined);
  return {
    deck: deck === null ? "" : course.cardText(deck.title),
    card: card === null ? "" : cardName(card, cardText),
    libraryDeck: libraryDeck === null ? "" : readerText(libraryDeck.title),
    libraryCard: libraryCard === null ? "" : cardName(libraryCard, readerText),
    chapter: chapter === null ? "" : course.cardText(chapter.title),
    chapterStepless: chapter?.steps.length === 0,
    deckLang: deck === null ? undefined : course.cardLang(deck.title),
    cardLang: card === null ? undefined : cardLang(cardNameText(card, cardText)),
    libraryDeckLang: libraryDeck === null ? undefined : readerLang(libraryDeck.title),
    libraryCardLang:
      libraryCard === null ? undefined : readerLang(cardNameText(libraryCard, readerText)),
    chapterLang: chapter === null ? undefined : course.cardLang(chapter.title),
  };
}

/** What the route names, each null when it names none (or there is no route yet). */
function routeAddresses(route: RouteRef | null) {
  return {
    instanceUrl: route !== null && "instanceUrl" in route ? route.instanceUrl : null,
    deckUrl: route !== null && "deckUrl" in route ? route.deckUrl : null,
    cardUrl: route?.screen === "card" ? route.cardUrl : null,
    libraryDeckUrl:
      route?.screen === "libraryDeck" ||
      route?.screen === "libraryBrowser" ||
      route?.screen === "libraryCard" ||
      route?.screen === "libraryPreview" ||
      route?.screen === "try"
        ? route.libraryDeckUrl
        : null,
    libraryCardId: route?.screen === "libraryCard" ? route.cardId : null,
    chapterUrl:
      route?.screen === "courseChapter" || route?.screen === "courseReview"
        ? route.chapterUrl
        : null,
  };
}

/** What a lookup the route needs has found in what its query has read. */
function lookupOf<T>(
  needed: boolean,
  query: { data: T[] | undefined; isError: boolean },
  isIt: (item: T) => boolean,
): Lookup<T> {
  if (!needed) return { status: "unneeded" };
  if (query.data !== undefined) {
    const value = query.data.find(isIt);
    return value === undefined ? { status: "missing" } : { status: "found", value };
  }
  return { status: query.isError ? "failed" : "loading" };
}

/** What the course's query has found of the course the route needs. */
function courseLookupOf(
  needed: boolean,
  query: { data: Course | undefined; isError: boolean },
): Lookup<Course> {
  return lookupOf(needed, { ...query, data: query.data && [query.data] }, () => true);
}

/**
 * The screen as the data check lets it show: while the check holds it
 * back, that it checks, or nothing once its notice says why; for a deck
 * the check set aside, that it is; otherwise the screen itself.
 */
function checkedScreen(
  held: boolean,
  reported: boolean,
  deckSetAside: boolean,
  t: I18n["t"],
  screen: () => ComponentChildren,
) {
  if (held) {
    return reported ? null : <Loading label={t("workspace.checkingData")} />;
  }
  return deckSetAside ? <p class="hint">{t("workspace.deckSetAside")}</p> : screen();
}

/**
 * A library deck's preview (#/library-preview): a course's chapters, each
 * played at its own address, or a deck's cards at random.
 */
function LibraryPreview({
  useCases,
  deck,
  route,
  navigate,
}: {
  useCases: UseCases;
  deck: LibraryDeck;
  route: Extract<RouteRef, { screen: "libraryPreview" }>;
  navigate: (to: RouteRef) => void;
}) {
  const { instanceUrl, libraryDeckUrl } = route;
  const deckHref = libraryDeckHref(instanceUrl, libraryDeckUrl);
  const onExit = () => navigate({ screen: "library", instanceUrl });
  if (deck.isCourse !== true) {
    return (
      <LibraryPreviewContainer
        useCases={useCases}
        deck={deck}
        deckHref={deckHref}
        onExit={onExit}
      />
    );
  }
  const at = (chapterId?: string): RouteRef => ({
    screen: "libraryPreview",
    instanceUrl,
    libraryDeckUrl,
    ...(chapterId === undefined ? {} : { chapterId }),
  });
  return (
    <CoursePreviewContainer
      useCases={useCases}
      deck={deck}
      deckHref={deckHref}
      chapterId={route.chapterId}
      chapterHref={(chapterId) => routeToHash(at(chapterId))}
      onChapter={(chapterId) => navigate(at(chapterId))}
      onExit={onExit}
    />
  );
}

/** Whether a route needs the storages the storage picker offers: it, and the instance creator. */
function readsStorages(route: RouteRef | null) {
  return route?.screen === "storagePicker" || route?.screen === "instanceCreator";
}

/** Screens that stay reachable whatever the data: where the policy is changed and the report read. */
function alwaysReachable(route: RouteRef | null) {
  return (
    route?.screen === "preferences" || route?.screen === "palette" || route?.screen === "validation"
  );
}

/** Whether a route is a course's: its page, a chapter, or a chapter's final review. */
function isCourseRoute(route: RouteRef | null) {
  return (
    route?.screen === "course" ||
    route?.screen === "courseChapter" ||
    route?.screen === "courseReview"
  );
}

/**
 * The storage picker (#/storages): the storages found, once they are,
 * and one added by hand, which opens the instance creator on it.
 */
function StoragePickerScreen({
  storages,
  adding,
  navigate,
}: {
  storages: { data: Storage[] | undefined; error: unknown };
  adding: UseMutationResult<Storage, Error, string>;
  navigate: (to: RouteRef) => void;
}) {
  const { t, errorText } = useI18n();
  if (storages.error) {
    return <ErrorMessage error={errorText(storages.error)} />;
  }
  if (storages.data === undefined) {
    return <Loading label={t("workspace.discoveringStorages")} />;
  }
  return (
    <StoragePicker
      storages={storages.data}
      busy={adding.isPending}
      error={errorText(adding.error)}
      onSelect={(storage) =>
        navigate({
          screen: "instanceCreator",
          storageUrl: storage.url,
          source: storage.source,
        })
      }
      onAddManual={(url) => adding.mutate(url)}
    />
  );
}

/**
 * The instance's validation (#/validation), in developer mode only:
 * otherwise, once the preferences are read, where to turn it on.
 */
function ValidationScreen({
  useCases,
  instance,
  developerMode,
  loadingPreferences,
}: {
  useCases: UseCases;
  instance: Instance;
  developerMode: boolean;
  loadingPreferences: boolean;
}) {
  const { t, tx } = useI18n();
  if (developerMode) {
    return <ValidationContainer useCases={useCases} instance={instance} />;
  }
  return loadingPreferences ? (
    <Loading label={t("workspace.loadingPreferences")} />
  ) : (
    <p class="hint">
      {tx("workspace.developerModeOff", {
        preferences: (
          <a href={routeToHash({ screen: "preferences", instanceUrl: instance.url })}>
            {t("workspace.preferencesLink")}
          </a>
        ),
      })}
    </p>
  );
}

/**
 * The storages the instance creator may open with: those the storage
 * picker offers, and those added by hand there; undefined until read.
 */
function offeredStorages(listed: readonly Storage[] | undefined, added: readonly Storage[]) {
  return listed === undefined ? undefined : [...listed, ...added];
}

/**
 * What the screen shows while a lookup the route needs loads or fails:
 * its error, or the loading label while what it looks up is missing;
 * null when the route does not need it or it is there. What was read
 * before stays when reading it again fails (the session may have expired
 * while the app was in the background): only with nothing read does the
 * error show.
 */
function lookupWaiting(
  needed: boolean,
  query: { data: unknown; error: unknown },
  missing: boolean,
  loadingLabel: string,
  errorText: I18n["errorText"],
) {
  if (!needed) return null;
  if (query.error && query.data === undefined) {
    return <ErrorMessage error={errorText(query.error)} />;
  }
  return missing ? <Loading label={loadingLabel} /> : null;
}

/**
 * The open instance's notices, above the breadcrumbs: its migration, a
 * data check that failed, what the check found, and its unclaimed decks.
 */
function instanceNotices(
  useCases: UseCases,
  session: Session,
  instance: Instance,
  check: DataCheck,
  checkedDecks: Deck[] | undefined,
  tx: I18n["tx"],
  errorText: I18n["errorText"],
) {
  return (
    <>
      <MigrationContainer useCases={useCases} session={session} instance={instance} />
      {check.error && (
        // A div: the error may bring its technical details, a block.
        <div class="warning">
          {tx("workspace.checkFailed", { error: errorText(check.error) })}
          {check.policy !== "warn-only" && (
            // What the policy holds back stays held; "Warn only" lets the user go on regardless.
            <p>
              {tx("workspace.checkFailedHeld", {
                preferences: (
                  <a href={routeToHash({ screen: "preferences", instanceUrl: instance.url })}>
                    {tx("workspace.preferencesLink", {})}
                  </a>
                ),
              })}
            </p>
          )}
        </div>
      )}
      {check.report !== null && (
        <DataCheckNotice
          instance={instance}
          report={check.report}
          policy={check.policy}
          setAside={(checkedDecks ?? []).filter(check.isSetAside).map((deck) => deck.title)}
          arrangementSetAside={check.arrangementSetAside}
        />
      )}
      <UnclaimedDecksNotice
        useCases={useCases}
        instanceUrl={instance.url}
        decks={check.unclaimed}
      />
    </>
  );
}

/**
 * The deck list's arrangement (DeckListContainer's query), counts and
 * courses to continue, fetched on the home page while the instance is
 * checked, not after. Its decks are the deck lookup's too, so the
 * catalog is read once, and a deck opened from the list resolves
 * without a refetch. The library's index, which tells the courses
 * among them (useCopies), is read beside the arrangement, not once it
 * is in, so each course's summary (CourseStrip's) is fetched as soon
 * as the decks are known, as their counts are; but not for a deck the
 * check sets aside.
 */
function useHomePrefetch(
  useCases: UseCases,
  instanceUrl: string | null,
  onHome: boolean,
  isSetAside: (deck: Deck) => boolean,
) {
  const queryClient = useQueryClient();
  const homeTreeQuery = useQuery({ ...queries.deckTree(useCases, instanceUrl), enabled: onHome });
  useEffect(() => {
    if (onHome) void queryClient.prefetchQuery(queries.library(useCases));
  }, [onHome]);
  useEffect(() => {
    if (instanceUrl === null || homeTreeQuery.data === undefined) return;
    const decks = decksOf(homeTreeQuery.data.children);
    queryClient.setQueryData(queryKeys.decks(instanceUrl), decks);
    for (const deck of decks) {
      void queryClient.prefetchQuery(queries.studyCounts(useCases, instanceUrl, deck));
    }
  }, [homeTreeQuery.data, instanceUrl]);
  const homeDecks = decksOf(homeTreeQuery.data?.children ?? []);
  const { isCourse } = useCopies(useCases, homeDecks);
  const pausedToday = usePausedToday(useCases, instanceUrl, onHome);
  const homeCourses = homeDecks.filter(
    (deck) => isCourse(deck) && !isSetAside(deck) && !pausedToday(deck),
  );
  useEffect(() => {
    for (const deck of homeCourses) {
      void queryClient.prefetchQuery(queries.courseStrip(useCases, deck));
    }
  }, [homeCourses.map((deck) => `${deck.url} ${deck.sourceUrl}`).join(" ")]);
}

/**
 * The course the route has open, read through the learner's deck of it
 * (the route's deck, once found) on a course's routes: the query, the
 * course once read, the open chapter, whether a final review comes too
 * soon (reviewTooSoon), and whether the route's chapter has no step to
 * play. Both of those wait for the redirect resolveRoute gives them.
 */
function useRouteCourse(useCases: UseCases, route: RouteRef | null, activeDeck: Deck | null) {
  const { chapterUrl } = routeAddresses(route);
  const onCourse = isCourseRoute(route);
  const needsCourse = onCourse && activeDeck !== null;
  const courseQuery = useQuery({
    ...queries.course(useCases, activeDeck),
    enabled: needsCourse && activeDeck.sourceUrl !== undefined,
  });
  const activeCourse = needsCourse ? (courseQuery.data ?? null) : null;
  const { activeChapter } = openChapterOf(activeCourse, chapterUrl);
  const tooSoon = reviewTooSoon(route, activeCourse, courseQuery.isFetching);
  const stepless = route?.screen === "courseChapter" && activeChapter?.steps.length === 0;
  return { onCourse, needsCourse, courseQuery, activeCourse, activeChapter, tooSoon, stepless };
}

/**
 * The signed-in app: the site header, its masthead with the open
 * instance's links and menu, then the main content, from the notices and
 * breadcrumbs to the screen.
 */
export function Workspace({
  useCases,
  session,
  banner,
  children,
}: {
  useCases: UseCases;
  session: Session;
  /** What the site header shows (the masthead), given the open instance's links and menu. */
  banner?: Banner;
  /** What the main content starts with, above the offer of a guest's study (to a user logged in) and the instance's notices. */
  children?: ComponentChildren;
}) {
  const { t, tx, readerText, readerLang, cardReader, errorText } = useI18n();
  const queryClient = useQueryClient();
  const { route, change, navigate, replace } = useHashRoute();
  const screenRef = useScreenFocus(route, change);
  const webId = session.webId;

  const instancesQuery = useQuery(queries.instances(useCases, session));
  const instances = instancesQuery.data;

  const { instanceUrl, deckUrl, cardUrl, libraryDeckUrl, libraryCardId, chapterUrl } =
    routeAddresses(route);
  const instanceLookup = lookupOf(
    instanceUrl !== null,
    instancesQuery,
    (i) => i.url === instanceUrl,
  );
  const activeInstance = found(instanceLookup);
  // The masthead holds the instance's links, disabled, while the instance
  // is read: the one the route names, or the one a route still to be
  // resolved (the home hash) will.
  const instanceComing =
    instanceLookup.status === "loading" || (route === null && !instancesQuery.isError);

  useInstanceTheme(useCases, activeInstance?.url ?? null);

  const needsDeck = deckUrl !== null && activeInstance !== null;

  const decksQuery = useQuery({ ...queries.decks(useCases, instanceUrl), enabled: needsDeck });
  const deckLookup = lookupOf(needsDeck, decksQuery, (d) => d.url === deckUrl);
  const activeDeck = found(deckLookup);

  const needsCard = cardUrl !== null && activeDeck !== null;
  const cardsQuery = useQuery({ ...queries.cards(useCases, activeDeck), enabled: needsCard });
  const cardLookup = lookupOf(needsCard, cardsQuery, (c) => c.url === cardUrl);
  const activeCard = found(cardLookup);

  // A link to a library deck (#/try) names no instance, but looks its deck up too.
  const onTry = route?.screen === "try";
  const needsLibraryDeck = libraryDeckUrl !== null && activeInstance !== null;
  const libraryQuery = useQuery({
    ...queries.library(useCases),
    enabled: needsLibraryDeck || onTry,
  });
  // A library deck's page is addressed by its series, which outlives
  // releases; an address of one of its releases still finds it.
  const libraryDeckLookup = lookupOf(
    needsLibraryDeck || onTry,
    libraryQuery,
    (d) => d.seriesUrl === libraryDeckUrl || d.releases.some((r) => r.url === libraryDeckUrl),
  );
  const activeLibraryDeck = found(libraryDeckLookup);

  // A link to a library deck (#/try) goes on to the deck's page in the
  // learner's instance, once the library is read; with several, the one
  // they choose. A deck the library does not have takes them to the
  // library instead, which says so; that is kept in memory, as
  // justCompleted is, and dropped as they leave the library. A library
  // that cannot be read takes them there too, where its error says why.
  // With no instance, they make one first.
  const [triedUnknown, setTriedUnknown] = useState(false);
  useEffect(() => {
    if (route?.screen !== "try" && route?.screen !== "library") setTriedUnknown(false);
  }, [route]);
  const triedSettled = onTry && settled(libraryDeckLookup);
  const openTried = (instance: Instance) => {
    const tried = triedTarget(instance.url, libraryDeckLookup);
    if (tried.triedUnknown) setTriedUnknown(true);
    replace(tried.to);
  };

  const needsLibraryCard = libraryCardId !== null && activeLibraryDeck !== null;
  const libraryCardsQuery = useQuery({
    ...queries.libraryCards(useCases, activeLibraryDeck),
    enabled: needsLibraryCard,
  });
  const libraryCardLookup = lookupOf(
    needsLibraryCard,
    libraryCardsQuery,
    (c) => c.id === libraryCardId,
  );
  const activeLibraryCard = found(libraryCardLookup);

  // A course's routes name the learner's deck of it; the course itself
  // (its release's outline and cards, and the learner's progress) is read
  // through the deck. A chapter that is not in it, or not open yet, falls
  // back to the course; a deck that is no library copy, to its page; a
  // final review of a chapter with steps not done, to the chapter, once
  // the course is read afresh (the last step's answer is still being
  // read as the learner goes on from it).
  const { onCourse, needsCourse, courseQuery, activeCourse, activeChapter, tooSoon, stepless } =
    useRouteCourse(useCases, route, activeDeck);

  // The chapter the learner has just completed, for the course's page to
  // celebrate as they come back to it. Kept in memory, not the URL, and
  // dropped as they go anywhere else, so neither a reload nor a later
  // visit shows it again.
  const [justCompleted, setJustCompleted] = useState<CompletedChapter | null>(null);
  useEffect(() => {
    if (route?.screen !== "course") setJustCompleted(null);
  }, [route]);

  // A study session just left with an answer, for the deck list to
  // celebrate once nothing is left to study today. Kept in memory, as
  // justCompleted is, and dropped as the learner leaves the deck list.
  const [justStudied, setJustStudied] = useState(false);
  useEffect(() => {
    if (route?.screen !== "home") setJustStudied(false);
  }, [route]);

  // The deck list's suggested cram just completed, for the deck list to
  // celebrate as the learner comes back to it; kept as justStudied is.
  // The day it was completed on is kept on the device (useMarkCramDone).
  const [justCrammed, setJustCrammed] = useState(false);
  useEffect(() => {
    if (route?.screen !== "home") setJustCrammed(false);
  }, [route]);
  const markCramDone = useMarkCramDone();

  const preferencesQuery = useQuery({
    ...queries.preferences(useCases, instanceUrl),
    enabled: activeInstance !== null,
  });
  const developerMode = preferencesQuery.data?.developerMode === true;

  // Every instance is checked against Solid Memo's shapes and DCAT-AP
  // when it is opened (docs/validation.md); what happens with invalid
  // data is the user's invalid data policy. Writes are checked as they
  // are made, so the check runs again only after an update.
  // The Studio's screens hold to the same check (useDataCheck).
  const check = useDataCheck(useCases, activeInstance === null ? null : instanceUrl);
  // What the home page shows is fetched while the instance is checked (useHomePrefetch).
  const onHome = activeInstance !== null && route?.screen === "home";
  useHomePrefetch(useCases, instanceUrl, onHome, check.isSetAside);
  // Until the preferences are read, the workspace waits as under "block
  // the instance": a user who chose it never sees data before the check.
  const {
    policy,
    report: invalidReport,
    isSetAside,
    arrangementSetAside: arrangementIsSetAside,
  } = check;
  const decksOfCheck = useQuery({
    ...queries.decks(useCases, instanceUrl),
    enabled: invalidReport !== null && policy === "block-subject",
  });
  // Under "set invalid data aside" nothing is known to be set aside until
  // the check is done: until then a deck's pages wait for it and the list
  // cannot be rearranged, so no write lands on data the check would set
  // aside. A check that fails holds them as one not in yet, its notice saying why.
  const checkUnsettled = activeInstance !== null && policy === "block-subject" && check.unsettled;

  const storagesQuery = useQuery({
    ...queries.storages(useCases, session),
    enabled: readsStorages(route),
  });
  // The storages added by hand on the storage picker, which the instance creator may open with too;
  // for this page load only, never from a link.
  const [addedStorages, setAddedStorages] = useState<readonly Storage[]>([]);

  // A route whose data says it cannot open goes where resolveRoute says,
  // once what decides it is read; none is a Back stop.
  const redirect = resolveRoute(route, {
    hash: window.location.hash,
    instances,
    deck: deckLookup,
    card: cardLookup,
    libraryDeck: libraryDeckLookup,
    libraryCard: libraryCardLookup,
    course: courseLookupOf(needsCourse, courseQuery),
    courseRereading: courseQuery.isFetching,
    storages: offeredStorages(storagesQuery.data, addedStorages),
  });
  useEffect(() => {
    if (redirect === null) return;
    if (redirect.triedUnknown) setTriedUnknown(true);
    replace(redirect.to);
  }, [route, redirect === null ? null : `${routeToHash(redirect.to)} ${redirect.triedUnknown}`]);

  const registrationOptionsQuery = useQuery({
    ...queries.registrationOptions(useCases, session),
    enabled: route?.screen === "instanceCreator",
  });
  const registrationOptions = registrationOptionsQuery.data ?? null;

  const manualStorageMutation = useMutation({
    mutationFn: (url: string) => useCases.addManualStorage(url),
    onSuccess: (storage) => {
      setAddedStorages((added) => [...added, storage]);
      navigate({
        screen: "instanceCreator",
        storageUrl: storage.url,
        source: storage.source,
      });
    },
  });

  const createInstanceMutation = useWrite({
    mutationFn: async (args: {
      containerUrl: string;
      name: string;
      registrationTarget: RegistrationTarget;
    }) => {
      const instance = await useCases.createInstance(session, args);
      // A new instance has no decks, so its list offers the library's course for
      // newcomers (NewcomerCourseContainer): read from now, it comes with the list.
      void queryClient.prefetchQuery(queries.library(useCases));
      return instance;
    },
    changes: () => [changes.instances(webId)],
    onSuccess: (instance) => navigate({ screen: "home", instanceUrl: instance.url }),
  });

  const crumbs =
    route === null
      ? []
      : breadcrumbsFor(
          route,
          crumbNamesOf(
            {
              deck: activeDeck,
              card: activeCard,
              libraryDeck: activeLibraryDeck,
              libraryCard: activeLibraryCard,
              chapter: activeChapter,
            },
            readerText,
            readerLang,
            cardReader,
            onCourse,
          ),
          t,
        );
  // The page and what it is in, as the trail ends: "Study – Kanji N5 – Solid Memo".
  useDocumentTitle(
    crumbs
      .map((crumb) => crumb.label)
      .filter((label) => label !== "")
      .slice(-2)
      .reverse(),
  );

  // While the instances, or the route's deck or card, load (or fail), the
  // site header and main landmark stay: the skip link, Log out and the
  // theme and language choices must not come and go with the data. A
  // list read before stays when reading it again fails (the session may
  // have expired while the app was in the background): only with none
  // does its error show.
  const waiting = (() => {
    if (instancesQuery.error && instances === undefined) {
      return <ErrorMessage error={errorText(instancesQuery.error)} />;
    }
    if (
      route === null ||
      instances === undefined ||
      (instanceUrl !== null && activeInstance === null)
    ) {
      return <Loading label={t("workspace.loadingInstances")} />;
    }
    return (
      lookupWaiting(
        needsDeck,
        decksQuery,
        decksQuery.data === undefined || activeDeck === null,
        t("workspace.loadingDeck"),
        errorText,
      ) ??
      lookupWaiting(
        needsCard,
        cardsQuery,
        activeCard === null,
        t("workspace.loadingCard"),
        errorText,
      ) ??
      lookupWaiting(
        needsCourse,
        courseQuery,
        activeCourse === null ||
          (chapterUrl !== null && activeChapter === null) ||
          tooSoon ||
          stepless,
        t("workspace.loadingCourse"),
        errorText,
      ) ??
      lookupWaiting(
        needsLibraryDeck,
        libraryQuery,
        activeLibraryDeck === null,
        t("workspace.loadingLibrary"),
        errorText,
      ) ??
      (onTry && (!triedSettled || instances.length < 2) ? (
        <Loading label={t("workspace.loadingLibrary")} />
      ) : null) ??
      // A link to a release goes on at once with fewer than two
      // instances: the picker, which reads the user's type indexes, is
      // never drawn on the way.
      (route.screen === "tryRelease" && instances.length < 2 ? (
        <Loading label={t("workspace.loadingInstances")} />
      ) : null) ??
      lookupWaiting(
        needsLibraryCard,
        libraryCardsQuery,
        activeLibraryCard === null,
        t("workspace.loadingCard"),
        errorText,
      )
    );
  })();

  // Only called once nothing is waiting, so the route and instances are there.
  const screenFor = (route: RouteRef, instances: Instance[]) => {
    switch (route.screen) {
      case "storagePicker":
        return (
          <StoragePickerScreen
            storages={storagesQuery}
            adding={manualStorageMutation}
            navigate={navigate}
          />
        );
      case "instancePicker":
        return (
          <InstancePickerContainer
            useCases={useCases}
            session={session}
            instances={instances}
            newInstanceHref={routeToHash({ screen: "storagePicker" })}
            onOpen={(instance) => navigate({ screen: "home", instanceUrl: instance.url })}
          />
        );
      case "try":
        // Only reached with several instances: the learner chooses one.
        return (
          <InstancePickerContainer
            useCases={useCases}
            session={session}
            instances={instances}
            purpose={
              activeLibraryDeck === null
                ? undefined
                : tx("workspace.tryChooseInstance", {
                    deck: <ReaderText text={activeLibraryDeck.title} />,
                  })
            }
            newInstanceHref={routeToHash({ screen: "storagePicker" })}
            onOpen={openTried}
          />
        );
      case "tryRelease":
        // Only reached with several instances: the learner chooses one to add it in.
        return (
          <InstancePickerContainer
            useCases={useCases}
            session={session}
            instances={instances}
            // The route's url is an http(s) link (releaseUrlOf), so it names a host.
            purpose={t("workspace.tryReleaseChooseInstance", { host: new URL(route.url).host })}
            newInstanceHref={routeToHash({ screen: "storagePicker" })}
            onOpen={(instance) =>
              replace({ screen: "importUrl", instanceUrl: instance.url, url: route.url })
            }
          />
        );
      case "instanceCreator":
        // Until its storage is known to be one the picker offers (resolveRoute).
        return (
          lookupWaiting(
            true,
            storagesQuery,
            redirect !== null || storagesQuery.data === undefined,
            t("workspace.discoveringStorages"),
            errorText,
          ) ?? (
            <InstanceCreator
              storage={{ url: route.storageUrl, source: route.source }}
              options={registrationOptions}
              busy={createInstanceMutation.isPending}
              error={errorText(createInstanceMutation.error)}
              onCreate={(args) => createInstanceMutation.mutate(args)}
              backHref={routeToHash({ screen: "instancePicker" })}
            />
          )
        );
      case "home":
        return (
          <DeckListContainer
            useCases={useCases}
            instance={activeInstance!}
            isSetAside={isSetAside}
            arrangementSetAside={arrangementIsSetAside}
            checking={checkUnsettled}
            celebrate={justStudied}
            justCrammed={justCrammed}
            onStudyDeck={(deck) =>
              navigate({
                screen: "study",
                instanceUrl: instanceUrl!,
                deckUrl: deck.url,
              })
            }
            onCourseStarted={(started) =>
              navigate({ screen: "course", instanceUrl: instanceUrl!, deckUrl: started.url })
            }
          />
        );
      case "deckCreator":
        return (
          <DeckCreatorContainer
            useCases={useCases}
            instance={activeInstance!}
            onDone={() => navigate({ screen: "home", instanceUrl: instanceUrl! })}
          />
        );
      case "library":
        return (
          <>
            {triedUnknown && (
              <p class="warning" role="status">
                {t("workspace.triedUnknown")}
              </p>
            )}
            <LibraryContainer
              useCases={useCases}
              instance={activeInstance!}
              onDone={() => navigate({ screen: "home", instanceUrl: instanceUrl! })}
            />
          </>
        );
      case "libraryDeck":
        return (
          <LibraryDeckContainer
            useCases={useCases}
            instance={activeInstance!}
            deck={activeLibraryDeck!}
            onDone={() => navigate({ screen: "home", instanceUrl: instanceUrl! })}
            onCourseStarted={(started) =>
              navigate({ screen: "course", instanceUrl: instanceUrl!, deckUrl: started.url })
            }
          />
        );
      case "importUrl":
        return (
          <ImportUrlContainer
            useCases={useCases}
            instance={activeInstance!}
            url={route.url}
            onShow={(url) => navigate({ screen: "importUrl", instanceUrl: instanceUrl!, url })}
            onDone={() => navigate({ screen: "home", instanceUrl: instanceUrl! })}
            onCourseStarted={(started) =>
              navigate({ screen: "course", instanceUrl: instanceUrl!, deckUrl: started.url })
            }
          />
        );
      case "libraryBrowser":
        return (
          <LibraryBrowserContainer
            useCases={useCases}
            deck={activeLibraryDeck!}
            deckHref={libraryDeckHref(instanceUrl!, libraryDeckUrl!)}
            cardHref={(card) =>
              routeToHash({
                screen: "libraryCard",
                instanceUrl: instanceUrl!,
                libraryDeckUrl: libraryDeckUrl!,
                cardId: card.id,
              })
            }
            page={route.page ?? 1}
            onPageChange={(page) => replace({ ...route, page })}
          />
        );
      case "libraryCard":
        return (
          <LibraryCardScreen
            card={activeLibraryCard!}
            deckName={readerText(activeLibraryDeck!.title)}
            deckLang={readerLang(activeLibraryDeck!.title)}
            deckHref={libraryDeckHref(instanceUrl!, libraryDeckUrl!)}
            releaseUrl={activeLibraryDeck!.url}
          />
        );
      case "libraryPreview":
        return (
          <LibraryPreview
            useCases={useCases}
            deck={activeLibraryDeck!}
            route={route}
            navigate={navigate}
          />
        );
      case "deckDetail":
        return (
          <DeckPictures useCases={useCases} deck={activeDeck!}>
            <DeckDetailContainer
              useCases={useCases}
              instance={activeInstance!}
              deck={activeDeck!}
              onStudy={() =>
                navigate({
                  screen: "study",
                  instanceUrl: instanceUrl!,
                  deckUrl: deckUrl!,
                })
              }
            />
          </DeckPictures>
        );
      case "deckPreferences":
        return (
          <DeckPreferencesContainer
            useCases={useCases}
            instance={activeInstance!}
            deck={activeDeck!}
            section={route.section}
            onDeckRemoved={() => replace({ screen: "home", instanceUrl: instanceUrl! })}
            onDone={() =>
              navigate({
                screen: "deckDetail",
                instanceUrl: instanceUrl!,
                deckUrl: deckUrl!,
              })
            }
          />
        );
      case "browser":
        return (
          <CardLanguage language={activeDeck!.cardLanguage}>
            <DeckPictures useCases={useCases} deck={activeDeck!}>
              <BrowserContainer
                useCases={useCases}
                deck={activeDeck!}
                deckHref={deckHref(instanceUrl!, deckUrl!)}
                page={route.page ?? 1}
                languageFilter={route.languages}
                addCardHref={routeToHash({
                  screen: "cardCreator",
                  instanceUrl: instanceUrl!,
                  deckUrl: deckUrl!,
                })}
                cardHref={(card) =>
                  routeToHash({
                    screen: "card",
                    instanceUrl: instanceUrl!,
                    deckUrl: deckUrl!,
                    cardUrl: card.url,
                  })
                }
                onPageChange={(page) => replace({ ...route, page })}
                onLanguageFilterChange={(languages) =>
                  replace({
                    screen: "browser",
                    instanceUrl: route.instanceUrl,
                    deckUrl: route.deckUrl,
                    ...(languages === undefined ? {} : { languages }),
                  })
                }
              />
            </DeckPictures>
          </CardLanguage>
        );
      case "cardCreator":
        return (
          <CardCreatorContainer
            useCases={useCases}
            deck={activeDeck!}
            deckHref={deckHref(instanceUrl!, deckUrl!)}
            backHref={routeToHash({
              screen: "browser",
              instanceUrl: instanceUrl!,
              deckUrl: deckUrl!,
            })}
          />
        );
      case "card": {
        const browser = {
          screen: "browser",
          instanceUrl: instanceUrl!,
          deckUrl: deckUrl!,
        } as const;
        return (
          <CardLanguage key={activeCard!.url} language={activeDeck!.cardLanguage}>
            <DeckPictures useCases={useCases} deck={activeDeck!}>
              <CardContainer
                useCases={useCases}
                deck={activeDeck!}
                card={activeCard!}
                onRemoved={() => replace(browser)}
              />
              <CardHistoryContainer
                useCases={useCases}
                instanceUrl={instanceUrl!}
                deck={activeDeck!}
                card={activeCard!}
              />
            </DeckPictures>
          </CardLanguage>
        );
      }
      case "study":
        return (
          <CardLanguage language={activeDeck!.cardLanguage}>
            <DeckPictures useCases={useCases} deck={activeDeck!}>
              <StudyContainer
                useCases={useCases}
                instance={activeInstance!}
                deck={activeDeck!}
                onExit={(studied) => {
                  setJustStudied(studied);
                  navigate({ screen: "home", instanceUrl: instanceUrl! });
                }}
              />
            </DeckPictures>
          </CardLanguage>
        );
      case "cram":
        return (
          <CramContainer
            key={deckUrl}
            useCases={useCases}
            instance={activeInstance!}
            deck={activeDeck!}
            onExit={() =>
              navigate({ screen: "deckDetail", instanceUrl: instanceUrl!, deckUrl: deckUrl! })
            }
          />
        );
      case "cramAll":
        return route.from === "home" ? (
          <CramContainer
            key="home"
            useCases={useCases}
            instance={activeInstance!}
            onComplete={() => {
              markCramDone();
              setJustCrammed(true);
            }}
            onExit={() => navigate({ screen: "home", instanceUrl: instanceUrl! })}
          />
        ) : (
          <CramContainer
            key="all"
            useCases={useCases}
            instance={activeInstance!}
            onExit={() =>
              navigate({ screen: "statistics", instanceUrl: instanceUrl!, view: "memory" })
            }
          />
        );
      // A course's own text and its questions' cards, in its course language first.
      case "course":
        return (
          <CourseLanguage language={activeDeck!.cardLanguage}>
            <DeckPictures useCases={useCases} deck={activeDeck!}>
              <CourseContainer
                useCases={useCases}
                instance={activeInstance!}
                course={activeCourse!}
                justCompleted={justCompleted ?? undefined}
              />
            </DeckPictures>
          </CourseLanguage>
        );
      case "courseChapter":
        return (
          <CourseLanguage key={route.chapterUrl} language={activeDeck!.cardLanguage}>
            <DeckPictures useCases={useCases} deck={activeDeck!}>
              <ChapterPlayerContainer
                useCases={useCases}
                instance={activeInstance!}
                course={activeCourse!}
                chapter={activeChapter!}
                onReview={() => navigate({ ...route, screen: "courseReview" })}
              />
            </DeckPictures>
          </CourseLanguage>
        );
      case "courseReview":
        return (
          <CourseLanguage key={route.chapterUrl} language={activeDeck!.cardLanguage}>
            <DeckPictures useCases={useCases} deck={activeDeck!}>
              <ChapterReviewContainer
                useCases={useCases}
                instance={activeInstance!}
                course={activeCourse!}
                chapter={activeChapter!}
                onCompleted={(finishedCourse) => {
                  setJustCompleted({ chapterUrl: route.chapterUrl, finishedCourse });
                  navigate({ screen: "course", instanceUrl: instanceUrl!, deckUrl: deckUrl! });
                }}
              />
            </DeckPictures>
          </CourseLanguage>
        );
      case "preferences":
        return (
          <>
            <PreferencesContainer
              useCases={useCases}
              instance={activeInstance!}
              // A guest never logs in, so never sees the Connected screen.
              offersConnectedScreen={session.guest !== true}
              onBack={() => navigate({ screen: "home", instanceUrl: instanceUrl! })}
            />
            {/* A guest's pod is on this device: no other app looks there, so nothing there needs tidying. */}
            {session.guest !== true && (
              <OldRegistrationsContainer
                useCases={useCases}
                session={session}
                instance={activeInstance!}
              />
            )}
          </>
        );
      case "palette":
        return (
          <PaletteEditorContainer
            useCases={useCases}
            instance={activeInstance!}
            paletteUrl={route.paletteUrl}
            onDone={() => navigate({ screen: "preferences", instanceUrl: instanceUrl! })}
          />
        );
      case "statistics":
      case "deckStatistics":
        return (
          <StatisticsContainer
            useCases={useCases}
            instance={activeInstance!}
            decks={route.screen === "deckStatistics" ? [activeDeck!] : (decksQuery.data ?? [])}
            deck={route.screen === "deckStatistics" ? activeDeck! : undefined}
            range={route.range ?? DEFAULT_STATISTICS_RANGE}
            view={route.view ?? "overview"}
            hrefOf={(change) => routeToHash({ ...route, ...change })}
            onChange={(change) => replace({ ...route, ...change })}
          />
        );
      case "validation":
        return (
          <ValidationScreen
            useCases={useCases}
            instance={activeInstance!}
            developerMode={developerMode}
            loadingPreferences={preferencesQuery.isPending}
          />
        );
    }
  };

  const blocked =
    activeInstance !== null &&
    !alwaysReachable(route) &&
    policy === "block-instance" &&
    (check.unsettled || invalidReport !== null);
  const deckSetAside = activeDeck !== null && isSetAside(activeDeck);
  const deckWaits = activeDeck !== null && checkUnsettled;
  // A notice says why the screen is held: what the check found, or that it failed.
  const reported = invalidReport !== null || check.error !== null;
  const shown =
    waiting ??
    checkedScreen(blocked || deckWaits, reported, deckSetAside, t, () =>
      screenFor(route!, instances!),
    );

  return (
    <>
      <header class="site-header">
        {banner?.(instanceNav(instanceComing ? "coming" : activeInstance))}
      </header>
      <main id={MAIN_ID} tabIndex={-1} class="workspace">
        {children}
        {session.guest !== true && <GuestStudyOffer useCases={useCases} session={session} />}
        {waiting === null &&
          activeInstance !== null &&
          instanceNotices(
            useCases,
            session,
            activeInstance,
            check,
            decksOfCheck.data,
            tx,
            errorText,
          )}
        {waiting === null && <Breadcrumbs crumbs={crumbs} />}
        <div ref={screenRef} class="screen">
          {shown}
        </div>
        {developerMode && activeInstance !== null && (
          <nav class="developer-tools" aria-label={t("workspace.developerTools")}>
            <a href={validationHref(activeInstance.url)}>{t("workspace.validateInstance")}</a>
          </nav>
        )}
        {developerMode && <WebIdDocumentContainer useCases={useCases} session={session} />}
      </main>
    </>
  );
}
