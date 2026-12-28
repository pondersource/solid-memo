// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { releaseUrlOf } from "@solid-memo/domain/library";
import type { StorageSource } from "@solid-memo/domain/storage";
import { hashParams as params, parsePage, useHashRouter } from "./routerCore";

/**
 * Serializable description of a Workspace view. Unlike the resolved
 * screen state, it carries only identifiers (instance/deck URLs), so it
 * can round-trip through the browser's URL hash.
 *
 * Hash routing (rather than pathname routing) keeps deep links working
 * on any static host and stays clear of the Solid OIDC redirect
 * parameters, which live in the query string.
 */
export type RouteRef =
  | { screen: "storagePicker" }
  | { screen: "instancePicker" }
  | { screen: "instanceCreator"; storageUrl: string; source: StorageSource }
  | { screen: "home"; instanceUrl: string }
  | { screen: "deckCreator"; instanceUrl: string }
  | { screen: "library"; instanceUrl: string }
  /** One library deck's page. Named `libraryDeckUrl`, not `deckUrl`: the
      deck is in the library, not the instance, so it must not be
      resolved (and redirected) like a pod deck. */
  | { screen: "libraryDeck"; instanceUrl: string; libraryDeckUrl: string }
  /** A library deck's cards, read-only; paged like the Browser. */
  | {
      screen: "libraryBrowser";
      instanceUrl: string;
      libraryDeckUrl: string;
      page?: number;
    }
  /** One card of a library deck, read-only; `cardId` is its fragment id. */
  | {
      screen: "libraryCard";
      instanceUrl: string;
      libraryDeckUrl: string;
      cardId: string;
    }
  /** A library deck's cards shown at random, for a try before import;
      nothing is recorded. A course's preview lists its chapters instead,
      and plays the one `chapterId` names (its fragment id in the
      release, the same from release to release). */
  | {
      screen: "libraryPreview";
      instanceUrl: string;
      libraryDeckUrl: string;
      chapterId?: string;
    }
  /** A deck or course added from a link to its release, anywhere
      (docs/deck-library.md, From a link): `url` the address pasted, read
      and shown before it is added; absent until one is. */
  | { screen: "importUrl"; instanceUrl: string; url?: string }
  | { screen: "deckDetail"; instanceUrl: string; deckUrl: string }
  /** The deck's own preferences: its daily limits. `section` is the part
      the screen opens on, its heading focused: the deck's languages. */
  | { screen: "deckPreferences"; instanceUrl: string; deckUrl: string; section?: "languages" }
  /** `page` is 1-based; absent means the first page. `languages` narrows
      the list to the cards whose language is yet to settle; absent lists all. */
  | {
      screen: "browser";
      instanceUrl: string;
      deckUrl: string;
      page?: number;
      languages?: BrowserLanguageFilter;
    }
  | { screen: "cardCreator"; instanceUrl: string; deckUrl: string }
  | { screen: "card"; instanceUrl: string; deckUrl: string; cardUrl: string }
  /** A study session over the deck's due and new prompts. */
  | { screen: "study"; instanceUrl: string; deckUrl: string }
  /** The deck's leeches crammed, as often as the learner likes: nothing
      is recorded, so no due date, statistic or leech changes. */
  | { screen: "cram"; instanceUrl: string; deckUrl: string }
  /** The leeches of every deck of the instance crammed, as the deck's are;
      `from` "home" when the deck list suggested it (CramSuggestion), which
      it returns to, celebrating a cram completed; else the statistics. */
  | { screen: "cramAll"; instanceUrl: string; from?: "home" }
  /** The course a deck is the learner's copy of: its chapters and progress. */
  | { screen: "course"; instanceUrl: string; deckUrl: string }
  /** One chapter of the deck's course, its steps taken in turn. `chapterUrl`
      is the chapter's subject in the release; the step to take is derived
      from the learner's progress, not carried in the URL. */
  | { screen: "courseChapter"; instanceUrl: string; deckUrl: string; chapterUrl: string }
  /** A chapter's final review, which completes it. */
  | { screen: "courseReview"; instanceUrl: string; deckUrl: string; chapterUrl: string }
  | { screen: "preferences"; instanceUrl: string }
  /** The editor of a palette of the user's own (docs/theme.md): `paletteUrl`
      is the palette's subject in the instance's palettes document; absent,
      a new palette. */
  | { screen: "palette"; instanceUrl: string; paletteUrl?: string }
  /** The instance's study statistics: `range` the answers they are of,
      `view` the tab shown; absent, the defaults (DEFAULT_STATISTICS_RANGE,
      "overview"). */
  | { screen: "statistics"; instanceUrl: string; range?: StatisticsRange; view?: StatisticsView }
  /** One deck's study statistics, as the instance's are. */
  | {
      screen: "deckStatistics";
      instanceUrl: string;
      deckUrl: string;
      range?: StatisticsRange;
      view?: StatisticsView;
    }
  /** Developer tool: the instance's documents checked against the shapes. */
  | { screen: "validation"; instanceUrl: string }
  /** A library deck from a link anyone can open (docs/routing.md, A link
      to a library deck): it names no instance, and goes on to the deck's
      page in one of the learner's, as a guest if need be. */
  | { screen: "try"; libraryDeckUrl: string }
  /** A release from a link (docs/deck-library.md, From a link) that anyone
      can open (docs/routing.md, A link to a release): it names no
      instance, and goes on to adding it in one of the learner's, as a
      guest if need be. */
  | { screen: "tryRelease"; url: string };

/**
 * The cards the Browser narrows its list down to: those with a side that
 * does not say its language.
 */
export type BrowserLanguageFilter = "unstated";

export const BROWSER_LANGUAGE_FILTERS: readonly BrowserLanguageFilter[] = ["unstated"];

/** How a storage was found, as a new instance's route names it. */
export const STORAGE_SOURCES: readonly StorageSource[] = ["profile", "linkHeader", "manual"];

/**
 * The answers the statistics are of: the last 30 or 90 study days, the
 * last 12 study months (as the today strip reads them) or the whole log.
 */
export type StatisticsRange = "30d" | "90d" | "12m" | "all";

export const STATISTICS_RANGES: readonly StatisticsRange[] = ["30d", "90d", "12m", "all"];

/** The range the statistics open on, and any range the URL does not know falls back to. */
export const DEFAULT_STATISTICS_RANGE: StatisticsRange = "90d";

/** The statistics' tabs. */
export type StatisticsView = "overview" | "activity" | "memory" | "cards";

export const STATISTICS_VIEWS: readonly StatisticsView[] = [
  "overview",
  "activity",
  "memory",
  "cards",
];

/** A statistics route's range and tab as query parameters, each left out at its default. */
function statisticsParams(ref: { range?: StatisticsRange; view?: StatisticsView }) {
  return {
    ...(ref.range === undefined || ref.range === DEFAULT_STATISTICS_RANGE
      ? {}
      : { range: ref.range }),
    ...(ref.view === undefined || ref.view === "overview" ? {} : { view: ref.view }),
  };
}

/** A statistics route's range and tab from its query, each only when known and not the default. */
function parseStatisticsParams(query: URLSearchParams): {
  range?: StatisticsRange;
  view?: StatisticsView;
} {
  const range = query.get("range") as StatisticsRange | null;
  const view = query.get("view") as StatisticsView | null;
  return {
    ...(range !== null && range !== DEFAULT_STATISTICS_RANGE && STATISTICS_RANGES.includes(range)
      ? { range }
      : {}),
    ...(view !== null && view !== "overview" && STATISTICS_VIEWS.includes(view) ? { view } : {}),
  };
}

/**
 * Whether a statistics route's hash says its range and tab as routeToHash
 * would: not so when it names one the app does not know (or the default),
 * which the route then drops, its hash replaced to say so.
 */
export function isCanonicalStatisticsHash(hash: string): boolean {
  const query = new URLSearchParams(hash.split("?")[1]);
  const said = parseStatisticsParams(query);
  return query.get("range") === (said.range ?? null) && query.get("view") === (said.view ?? null);
}

export function routeToHash(ref: RouteRef): string {
  switch (ref.screen) {
    case "storagePicker":
      return "#/storages";
    case "instancePicker":
      return "#/instances";
    case "instanceCreator":
      return `#/new-instance${params({
        storage: ref.storageUrl,
        source: ref.source,
      })}`;
    case "home":
      return `#/decks${params({ instance: ref.instanceUrl })}`;
    case "deckCreator":
      return `#/new-deck${params({ instance: ref.instanceUrl })}`;
    case "library":
      return `#/library${params({ instance: ref.instanceUrl })}`;
    case "libraryDeck":
      return `#/library-deck${params({
        instance: ref.instanceUrl,
        deck: ref.libraryDeckUrl,
      })}`;
    case "libraryBrowser":
      return `#/library-browse${params({
        instance: ref.instanceUrl,
        deck: ref.libraryDeckUrl,
        ...(ref.page !== undefined && ref.page > 1 ? { page: String(ref.page) } : {}),
      })}`;
    case "libraryCard":
      return `#/library-card${params({
        instance: ref.instanceUrl,
        deck: ref.libraryDeckUrl,
        card: ref.cardId,
      })}`;
    case "libraryPreview":
      return `#/library-preview${params({
        instance: ref.instanceUrl,
        deck: ref.libraryDeckUrl,
        ...(ref.chapterId === undefined ? {} : { chapter: ref.chapterId }),
      })}`;
    case "importUrl":
      return `#/import-url${params({ instance: ref.instanceUrl, ...(ref.url === undefined ? {} : { url: ref.url }) })}`;
    case "deckDetail":
      return `#/deck${params({ instance: ref.instanceUrl, deck: ref.deckUrl })}`;
    case "deckPreferences":
      return `#/deck-preferences${params({
        instance: ref.instanceUrl,
        deck: ref.deckUrl,
        ...(ref.section === undefined ? {} : { section: ref.section }),
      })}`;
    case "browser":
      return `#/browse${params({
        instance: ref.instanceUrl,
        deck: ref.deckUrl,
        ...(ref.languages === undefined ? {} : { languages: ref.languages }),
        ...(ref.page !== undefined && ref.page > 1 ? { page: String(ref.page) } : {}),
      })}`;
    case "cardCreator":
      return `#/new-card${params({
        instance: ref.instanceUrl,
        deck: ref.deckUrl,
      })}`;
    case "card":
      return `#/card${params({
        instance: ref.instanceUrl,
        deck: ref.deckUrl,
        card: ref.cardUrl,
      })}`;
    case "study":
      return `#/study${params({
        instance: ref.instanceUrl,
        deck: ref.deckUrl,
      })}`;
    case "cram":
      return `#/cram${params({ instance: ref.instanceUrl, deck: ref.deckUrl })}`;
    case "cramAll":
      return `#/cram${params({
        instance: ref.instanceUrl,
        ...(ref.from === undefined ? {} : { from: ref.from }),
      })}`;
    case "course":
      return `#/course${params({ instance: ref.instanceUrl, deck: ref.deckUrl })}`;
    case "courseChapter":
      return `#/course-chapter${params({
        instance: ref.instanceUrl,
        deck: ref.deckUrl,
        chapter: ref.chapterUrl,
      })}`;
    case "courseReview":
      return `#/course-review${params({
        instance: ref.instanceUrl,
        deck: ref.deckUrl,
        chapter: ref.chapterUrl,
      })}`;
    case "preferences":
      return `#/preferences${params({ instance: ref.instanceUrl })}`;
    case "palette":
      return `#/palette${params({
        instance: ref.instanceUrl,
        ...(ref.paletteUrl === undefined ? {} : { palette: ref.paletteUrl }),
      })}`;
    case "statistics":
      return `#/statistics${params({ instance: ref.instanceUrl, ...statisticsParams(ref) })}`;
    case "deckStatistics":
      return `#/deck-statistics${params({
        instance: ref.instanceUrl,
        deck: ref.deckUrl,
        ...statisticsParams(ref),
      })}`;
    case "validation":
      return `#/validate${params({ instance: ref.instanceUrl })}`;
    case "try":
      return `#/try${params({ deck: ref.libraryDeckUrl })}`;
    case "tryRelease":
      return `#/try${params({ url: ref.url })}`;
  }
}

/** Hash URL of the developer tool that checks an instance against the shapes. */
export function validationHref(instanceUrl: string): string {
  return routeToHash({ screen: "validation", instanceUrl });
}

/**
 * Hash URL of an instance's deck list: what every "Decks" in the UI —
 * breadcrumb, "Back to decks" — links to.
 */
export function decksHref(instanceUrl: string): string {
  return routeToHash({ screen: "home", instanceUrl });
}

/** Hash URL of an instance's study statistics. */
export function statisticsHref(instanceUrl: string): string {
  return routeToHash({ screen: "statistics", instanceUrl });
}

/** Hash URL of a deck's own statistics: what the deck page's "More statistics" links to. */
export function deckStatisticsHref(instanceUrl: string, deckUrl: string): string {
  return routeToHash({ screen: "deckStatistics", instanceUrl, deckUrl });
}

/** Hash URL of the deck library, where ready-made decks are imported. */
export function libraryHref(instanceUrl: string): string {
  return routeToHash({ screen: "library", instanceUrl });
}

/** Hash URL of the screen where a deck or course is added from a link to its release. */
export function importUrlHref(instanceUrl: string): string {
  return routeToHash({ screen: "importUrl", instanceUrl });
}

/**
 * Hash URL of a library deck's page: what its name links to in the
 * library list, where it is read about and imported on its own.
 */
export function libraryDeckHref(instanceUrl: string, libraryDeckUrl: string): string {
  return routeToHash({ screen: "libraryDeck", instanceUrl, libraryDeckUrl });
}

/**
 * Hash URL of a library deck for anyone: what its page's "Copy link"
 * copies. It names no instance, so it opens in any browser.
 */
export function tryHref(libraryDeckUrl: string): string {
  return routeToHash({ screen: "try", libraryDeckUrl });
}

/**
 * Hash URL of a release from a link for anyone: what its page's "Copy
 * link" copies. It names no instance, so it opens in any browser.
 */
export function tryReleaseHref(url: string): string {
  return routeToHash({ screen: "tryRelease", url });
}

/** Hash URL of a library deck's preview: what its Preview button opens. */
export function libraryPreviewHref(instanceUrl: string, libraryDeckUrl: string): string {
  return routeToHash({ screen: "libraryPreview", instanceUrl, libraryDeckUrl });
}

/**
 * Hash URL of a deck's page: what a deck's name links to wherever the UI
 * shows it — deck list, headings, breadcrumb.
 */
export function deckHref(instanceUrl: string, deckUrl: string): string {
  return routeToHash({ screen: "deckDetail", instanceUrl, deckUrl });
}

/**
 * Hash URL of a cram of a deck's leeches, or of every deck's without
 * one: what "Cram the leeches" links to, under the deck's hardest cards
 * or the leeches across the decks.
 */
export function cramHref(instanceUrl: string, deckUrl?: string): string {
  return routeToHash(
    deckUrl === undefined
      ? { screen: "cramAll", instanceUrl }
      : { screen: "cram", instanceUrl, deckUrl },
  );
}

/** Hash URL of the course a deck is the learner's copy of. */
export function courseHref(instanceUrl: string, deckUrl: string): string {
  return routeToHash({ screen: "course", instanceUrl, deckUrl });
}

/**
 * Where Solid Memo Studio's routes are in the site's one page
 * (docs/studio.md): the hashes whose path is `/studio` or starts with
 * `/studio/`. None of Solid Memo's own routes does; the site's page
 * shows the Studio for these (apps/web/src/App.tsx), and the Studio's
 * router reads and writes them (apps/studio/src/ui/router.ts).
 */
export const STUDIO_PATH = "/studio";

/** Whether a location hash is one of the Studio's routes. */
export function isStudioHash(hash: string): boolean {
  const path = hash.replace(/^#/, "").split("?")[0]!;
  return path === STUDIO_PATH || path.startsWith(`${STUDIO_PATH}/`);
}

/**
 * Hash URL of the instance's Home in Solid Memo Studio. It is the
 * Studio's route, spelled here since Solid Memo cannot import the
 * Studio's router.
 */
export function studioHref(instanceUrl: string): string {
  return `#${STUDIO_PATH}${params({ instance: instanceUrl })}`;
}

/** The palette editor's route: a palette of the user's own, or a new one. */
function paletteRoute(instanceUrl: string, paletteUrl: string | null): RouteRef {
  return paletteUrl === null
    ? { screen: "palette", instanceUrl }
    : { screen: "palette", instanceUrl, paletteUrl };
}

/**
 * A link for anyone (#/try): to a library deck by its `deck`, or else to
 * a release from a link by its `url`, which must be one a learner can add
 * (releaseUrlOf) and is kept as the URL standard writes it, as
 * #/import-url keeps it; null for neither.
 */
function tryRoute(deckUrl: string | null, url: string | null): RouteRef | null {
  if (deckUrl !== null) return { screen: "try", libraryDeckUrl: deckUrl };
  const releaseUrl = url === null ? null : releaseUrlOf(url);
  return releaseUrl === null ? null : { screen: "tryRelease", url: releaseUrl };
}

/** Parse a location hash; null for anything that isn't a valid route. */
export function parseHash(hash: string): RouteRef | null {
  const [path, search] = hash.replace(/^#/, "").split("?");
  const query = new URLSearchParams(search);
  const instanceUrl = query.get("instance");
  const deckUrl = query.get("deck");

  switch (path) {
    case "/storages":
      return { screen: "storagePicker" };
    case "/instances":
      return { screen: "instancePicker" };
    case "/new-instance": {
      const storageUrl = query.get("storage");
      const source = query.get("source") as StorageSource | null;
      if (storageUrl === null || source === null) return null;
      if (!STORAGE_SOURCES.includes(source)) return null;
      return { screen: "instanceCreator", storageUrl, source };
    }
    case "/try":
      return tryRoute(deckUrl, query.get("url"));
    default:
      return instanceUrl === null ? null : parseInstanceRoute(path, query, instanceUrl, deckUrl);
  }
}

/**
 * The routes of an instance (parseHash), once its `instance` is known;
 * null for anything that isn't one of them.
 */
function parseInstanceRoute(
  path: string | undefined,
  query: URLSearchParams,
  instanceUrl: string,
  deckUrl: string | null,
): RouteRef | null {
  switch (path) {
    case "/decks":
      return { screen: "home", instanceUrl };
    case "/new-deck":
      return { screen: "deckCreator", instanceUrl };
    case "/library":
      return { screen: "library", instanceUrl };
    case "/import-url": {
      const url = query.get("url");
      return url === null
        ? { screen: "importUrl", instanceUrl }
        : { screen: "importUrl", instanceUrl, url };
    }
    case "/preferences":
      return { screen: "preferences", instanceUrl };
    case "/palette":
      return paletteRoute(instanceUrl, query.get("palette"));
    case "/statistics":
      return { screen: "statistics", instanceUrl, ...parseStatisticsParams(query) };
    case "/cram":
      if (deckUrl !== null) return { screen: "cram", instanceUrl, deckUrl };
      return query.get("from") === "home"
        ? { screen: "cramAll", instanceUrl, from: "home" }
        : { screen: "cramAll", instanceUrl };
    case "/validate":
      return { screen: "validation", instanceUrl };
    default:
      return deckUrl === null ? null : parseDeckRoute(path, query, instanceUrl, deckUrl);
  }
}

/**
 * The routes of a deck, the user's own or the library's (parseInstanceRoute),
 * once its `deck` is known; null for anything that isn't one of them.
 */
function parseDeckRoute(
  path: string | undefined,
  query: URLSearchParams,
  instanceUrl: string,
  deckUrl: string,
): RouteRef | null {
  switch (path) {
    case "/library-deck":
      return { screen: "libraryDeck", instanceUrl, libraryDeckUrl: deckUrl };
    case "/library-browse": {
      const page = parsePage(query.get("page"));
      const ref = {
        screen: "libraryBrowser",
        instanceUrl,
        libraryDeckUrl: deckUrl,
      } as const;
      return page === null ? ref : { ...ref, page };
    }
    case "/library-card": {
      const cardId = query.get("card");
      return cardId === null
        ? null
        : { screen: "libraryCard", instanceUrl, libraryDeckUrl: deckUrl, cardId };
    }
    case "/library-preview": {
      const chapterId = query.get("chapter");
      const ref = { screen: "libraryPreview", instanceUrl, libraryDeckUrl: deckUrl } as const;
      return chapterId === null ? ref : { ...ref, chapterId };
    }
    case "/deck":
      return { screen: "deckDetail", instanceUrl, deckUrl };
    case "/deck-preferences":
      return query.get("section") === "languages"
        ? { screen: "deckPreferences", instanceUrl, deckUrl, section: "languages" }
        : { screen: "deckPreferences", instanceUrl, deckUrl };
    case "/browse": {
      const page = parsePage(query.get("page"));
      const languages = query.get("languages") as BrowserLanguageFilter | null;
      return {
        screen: "browser",
        instanceUrl,
        deckUrl,
        ...(page === null ? {} : { page }),
        ...(languages !== null && BROWSER_LANGUAGE_FILTERS.includes(languages)
          ? { languages }
          : {}),
      };
    }
    case "/new-card":
      return { screen: "cardCreator", instanceUrl, deckUrl };
    case "/card": {
      const cardUrl = query.get("card");
      return cardUrl === null ? null : { screen: "card", instanceUrl, deckUrl, cardUrl };
    }
    case "/study":
      return { screen: "study", instanceUrl, deckUrl };
    case "/course":
      return { screen: "course", instanceUrl, deckUrl };
    case "/course-chapter":
    case "/course-review": {
      const chapterUrl = query.get("chapter");
      if (chapterUrl === null) return null;
      const screen = path === "/course-chapter" ? "courseChapter" : "courseReview";
      return { screen, instanceUrl, deckUrl, chapterUrl };
    }
    case "/deck-statistics":
      return { screen: "deckStatistics", instanceUrl, deckUrl, ...parseStatisticsParams(query) };
    default:
      return null;
  }
}

/**
 * The URL hash as the learner app's route state (routerCore.ts).
 */
export function useHashRoute(): ReturnType<typeof useHashRouter<RouteRef>> {
  return useHashRouter(parseHash, routeToHash);
}
