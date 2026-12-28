// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/preact";
import {
  courseHref,
  cramHref,
  deckHref,
  decksHref,
  deckStatisticsHref,
  importUrlHref,
  isCanonicalStatisticsHash,
  isStudioHash,
  libraryDeckHref,
  libraryHref,
  parseHash,
  routeToHash,
  statisticsHref,
  studioHref,
  tryHref,
  tryReleaseHref,
  type RouteRef,
  useHashRoute,
} from "./router";

const roundTrips: RouteRef[] = [
  { screen: "storagePicker" },
  { screen: "instancePicker" },
  {
    screen: "instanceCreator",
    storageUrl: "https://pod.example/",
    source: "profile",
  },
  { screen: "home", instanceUrl: "https://pod.example/solid-memo/a/" },
  { screen: "deckCreator", instanceUrl: "https://pod.example/solid-memo/a/" },
  { screen: "library", instanceUrl: "https://pod.example/solid-memo/a/" },
  {
    screen: "libraryDeck",
    instanceUrl: "https://pod.example/solid-memo/a/",
    libraryDeckUrl: "https://solid-memo.com/decks/capitals/v1.ttl",
  },
  {
    screen: "libraryBrowser",
    instanceUrl: "https://pod.example/solid-memo/a/",
    libraryDeckUrl: "https://solid-memo.com/decks/capitals/v1.ttl",
  },
  {
    screen: "libraryBrowser",
    instanceUrl: "https://pod.example/solid-memo/a/",
    libraryDeckUrl: "https://solid-memo.com/decks/capitals/v1.ttl",
    page: 2,
  },
  {
    screen: "libraryCard",
    instanceUrl: "https://pod.example/solid-memo/a/",
    libraryDeckUrl: "https://solid-memo.com/decks/capitals/v1.ttl",
    cardId: "sweden",
  },
  {
    screen: "libraryPreview",
    instanceUrl: "https://pod.example/solid-memo/a/",
    libraryDeckUrl: "https://solid-memo.com/decks/capitals/v1.ttl",
  },
  {
    screen: "libraryPreview",
    instanceUrl: "https://pod.example/solid-memo/a/",
    libraryDeckUrl: "https://solid-memo.com/decks/solid/v1.ttl",
    chapterId: "ch-linked-data",
  },
  { screen: "importUrl", instanceUrl: "https://pod.example/solid-memo/a/" },
  {
    screen: "importUrl",
    instanceUrl: "https://pod.example/solid-memo/a/",
    url: "https://bob.example/releases/rivers/v1.ttl",
  },
  {
    screen: "deckDetail",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
  },
  {
    screen: "deckPreferences",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
  },
  {
    screen: "deckPreferences",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
    section: "languages",
  },
  {
    screen: "browser",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
  },
  {
    screen: "browser",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
    page: 3,
  },
  {
    screen: "browser",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
    languages: "unstated",
  },
  {
    screen: "browser",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
    page: 2,
    languages: "unstated",
  },
  {
    screen: "cardCreator",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
  },
  {
    screen: "card",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
    cardUrl: "https://pod.example/solid-memo/a/decks/deck-1.ttl#card-1",
  },
  {
    screen: "study",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
  },
  {
    screen: "cram",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
  },
  { screen: "cramAll", instanceUrl: "https://pod.example/solid-memo/a/" },
  {
    screen: "course",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
  },
  {
    screen: "courseChapter",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
    chapterUrl: "https://solid-memo.com/decks/solid/v1.ttl#ch-linked-data",
  },
  {
    screen: "courseReview",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
    chapterUrl: "https://solid-memo.com/decks/solid/v1.ttl#ch-linked-data",
  },
  { screen: "preferences", instanceUrl: "https://pod.example/solid-memo/a/" },
  { screen: "palette", instanceUrl: "https://pod.example/solid-memo/a/" },
  {
    screen: "palette",
    instanceUrl: "https://pod.example/solid-memo/a/",
    paletteUrl: "https://pod.example/solid-memo/a/palettes.ttl#palette-1",
  },
  { screen: "statistics", instanceUrl: "https://pod.example/solid-memo/a/" },
  {
    screen: "statistics",
    instanceUrl: "https://pod.example/solid-memo/a/",
    range: "all",
    view: "memory",
  },
  {
    screen: "deckStatistics",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
  },
  {
    screen: "deckStatistics",
    instanceUrl: "https://pod.example/solid-memo/a/",
    deckUrl: "https://pod.example/solid-memo/a/decks.ttl#deck-1",
    range: "30d",
    view: "cards",
  },
  { screen: "validation", instanceUrl: "https://pod.example/solid-memo/a/" },
  { screen: "try", libraryDeckUrl: "https://solid-memo.com/decks/index.ttl#capitals" },
  { screen: "tryRelease", url: "https://alice.example/releases/capitals/v1.ttl" },
];

describe("routeToHash / parseHash", () => {
  it.each(roundTrips)("round-trips $screen", (ref) => {
    expect(parseHash(routeToHash(ref))).toEqual(ref);
  });

  it("keeps the first Browser page out of the URL", () => {
    const first = {
      screen: "browser",
      instanceUrl: "https://pod.example/a/",
      deckUrl: "https://pod.example/a/catalog.ttl#deck-1",
    } as const;
    expect(routeToHash({ ...first, page: 1 })).toBe(routeToHash(first));
    expect(routeToHash({ ...first, page: 1 })).not.toContain("page");
    expect(parseHash(routeToHash({ ...first, page: 1 }))).toEqual(first);
  });

  it.each(["0", "1", "-2", "2.5", "abc", ""])(
    "treats Browser page %j as the first page",
    (page) => {
      const hash = `#/browse?instance=a&deck=b&page=${page}`;
      expect(parseHash(hash)).toEqual({
        screen: "browser",
        instanceUrl: "a",
        deckUrl: "b",
      });
    },
  );

  it("lists every card in the Browser for a language filter it does not know", () => {
    expect(parseHash("#/browse?instance=a&deck=b&languages=french")).toEqual({
      screen: "browser",
      instanceUrl: "a",
      deckUrl: "b",
    });
  });

  it("opens a deck's preferences at their start for a section it does not know", () => {
    expect(parseHash("#/deck-preferences?instance=a&deck=b&section=limits")).toEqual({
      screen: "deckPreferences",
      instanceUrl: "a",
      deckUrl: "b",
    });
  });

  it("parses identifiers containing URL metacharacters", () => {
    const ref: RouteRef = {
      screen: "deckDetail",
      instanceUrl: "https://pod.example/a b/?x=1&y=2",
      deckUrl: "https://pod.example/a b/decks.ttl#deck-1",
    };
    expect(parseHash(routeToHash(ref))).toEqual(ref);
  });

  it.each([
    "",
    "#/",
    "#/nope",
    "#/new-instance",
    "#/new-instance?storage=https%3A%2F%2Fpod.example%2F",
    "#/new-instance?storage=https%3A%2F%2Fpod.example%2F&source=guess",
    "#/new-instance?source=profile",
    "#/decks",
    "#/new-deck",
    "#/library",
    "#/library-deck",
    "#/library-deck?instance=https%3A%2F%2Fpod.example%2F",
    "#/library-deck?deck=https%3A%2F%2Fsolid-memo.com%2Fdecks%2Fcapitals%2Fv1.ttl",
    "#/library-browse",
    "#/library-browse?instance=https%3A%2F%2Fpod.example%2F",
    "#/library-browse?deck=https%3A%2F%2Fsolid-memo.com%2Fdecks%2Fcapitals%2Fv1.ttl&page=2",
    "#/library-card?instance=a&deck=b",
    "#/library-card?instance=a&card=c",
    "#/library-card?deck=b&card=c",
    "#/library-preview?instance=https%3A%2F%2Fpod.example%2F",
    "#/library-preview?deck=https%3A%2F%2Fsolid-memo.com%2Fdecks%2Fcapitals%2Fv1.ttl",
    "#/import-url",
    "#/import-url?url=https%3A%2F%2Fbob.example%2Fv1.ttl",
    "#/deck",
    "#/deck?instance=https%3A%2F%2Fpod.example%2F",
    "#/deck-preferences?instance=https%3A%2F%2Fpod.example%2F",
    "#/deck-preferences?deck=https%3A%2F%2Fpod.example%2Fd%23deck-1",
    "#/browse?deck=https%3A%2F%2Fpod.example%2Fd%23deck-1",
    "#/new-card?instance=a",
    "#/new-card?deck=b",
    "#/card?instance=a&deck=b",
    "#/card?instance=a&card=c",
    "#/card?deck=b&card=c",
    "#/practice?instance=a&deck=b",
    "#/practice?instance=a&deck=b&mode=cram",
    "#/practice?mode=study",
    "#/study",
    "#/study?instance=a",
    "#/study?deck=b",
    "#/cram",
    "#/cram?deck=b",
    "#/course?instance=a",
    "#/course?deck=b",
    "#/course-chapter?instance=a&deck=b",
    "#/course-chapter?instance=a&chapter=c",
    "#/course-review?deck=b&chapter=c",
    "#/preferences",
    "#/palette",
    "#/palette?palette=p",
    "#/statistics",
    "#/deck-statistics?instance=a",
    "#/deck-statistics?deck=b",
    "#/validate",
    "#/try",
    "#/try?instance=a",
    "#/try?url=",
    "#/try?url=release.ttl",
    "#/try?url=ftp%3A%2F%2Falice.example%2Fv1.ttl",
    "#/try?url=https%3A%2F%2Falice.example%2Fv1.ttl%23deck",
    "#/try?url=https%3A%2F%2Falice.example%2Freleases%2F",
  ])("rejects invalid hash %j", (hash) => {
    expect(parseHash(hash)).toBeNull();
  });
});

describe("importUrlHref", () => {
  it("is the hash URL of the screen that adds a release from a link, none pasted yet", () => {
    expect(importUrlHref("https://pod.example/a/")).toBe(
      "#/import-url?instance=https%3A%2F%2Fpod.example%2Fa%2F",
    );
  });
});

describe("libraryDeckHref", () => {
  it("is the hash URL of a library deck's page in the instance", () => {
    expect(
      libraryDeckHref("https://pod.example/a/", "https://solid-memo.com/decks/capitals/v1.ttl"),
    ).toBe(
      "#/library-deck?instance=https%3A%2F%2Fpod.example%2Fa%2F&deck=https%3A%2F%2Fsolid-memo.com%2Fdecks%2Fcapitals%2Fv1.ttl",
    );
  });
});

describe("tryHref", () => {
  it("is the hash URL of a library deck that names no instance", () => {
    expect(tryHref("https://solid-memo.com/decks/index.ttl#capitals")).toBe(
      "#/try?deck=https%3A%2F%2Fsolid-memo.com%2Fdecks%2Findex.ttl%23capitals",
    );
  });
});

describe("tryReleaseHref", () => {
  it("is the hash URL of a release from a link that names no instance", () => {
    expect(tryReleaseHref("https://alice.example/releases/capitals/v1.ttl")).toBe(
      "#/try?url=https%3A%2F%2Falice.example%2Freleases%2Fcapitals%2Fv1.ttl",
    );
  });
});

describe("a link for anyone (#/try)", () => {
  it("keeps a release's link as the URL standard writes it", () => {
    expect(parseHash("#/try?url=HTTPS%3A%2F%2FAlice.Example%3A443%2Fv1.ttl")).toEqual({
      screen: "tryRelease",
      url: "https://alice.example/v1.ttl",
    });
  });

  it("takes the library deck when it names both", () => {
    expect(
      parseHash(
        "#/try?deck=https%3A%2F%2Fsolid-memo.com%2Fd.ttl&url=https%3A%2F%2Fa.example%2Fv1.ttl",
      ),
    ).toEqual({ screen: "try", libraryDeckUrl: "https://solid-memo.com/d.ttl" });
  });
});

describe("libraryHref", () => {
  it("is the hash URL of the instance's deck library", () => {
    expect(libraryHref("https://pod.example/a/")).toBe(
      "#/library?instance=https%3A%2F%2Fpod.example%2Fa%2F",
    );
  });
});

describe("deckHref", () => {
  it("is the hash URL of the deck's page", () => {
    const href = deckHref("https://pod.example/a/", "https://pod.example/a/c#d");
    expect(parseHash(href)).toEqual({
      screen: "deckDetail",
      instanceUrl: "https://pod.example/a/",
      deckUrl: "https://pod.example/a/c#d",
    });
  });
});

describe("cramHref", () => {
  it("is the hash URL of a cram of the deck's leeches", () => {
    const href = cramHref("https://pod.example/a/", "https://pod.example/a/c#d");
    expect(parseHash(href)).toEqual({
      screen: "cram",
      instanceUrl: "https://pod.example/a/",
      deckUrl: "https://pod.example/a/c#d",
    });
  });

  it("is the hash URL of a cram of every deck's leeches, given no deck", () => {
    expect(parseHash(cramHref("https://pod.example/a/"))).toEqual({
      screen: "cramAll",
      instanceUrl: "https://pod.example/a/",
    });
  });
});

describe("a cram of every deck's leeches from the deck list", () => {
  it("says so in its hash URL, and a `from` of anything else is dropped", () => {
    const ref = { screen: "cramAll", instanceUrl: "https://pod.example/a/", from: "home" } as const;
    expect(routeToHash(ref)).toBe(
      `#/cram?instance=${encodeURIComponent("https://pod.example/a/")}&from=home`,
    );
    expect(parseHash(routeToHash(ref))).toEqual(ref);
    expect(
      parseHash(`#/cram?instance=${encodeURIComponent("https://pod.example/a/")}&from=x`),
    ).toEqual({
      screen: "cramAll",
      instanceUrl: "https://pod.example/a/",
    });
  });
});

describe("courseHref", () => {
  it("is the hash URL of the course a deck is the copy of", () => {
    expect(parseHash(courseHref("https://pod.example/a/", "https://pod.example/a/c#d"))).toEqual({
      screen: "course",
      instanceUrl: "https://pod.example/a/",
      deckUrl: "https://pod.example/a/c#d",
    });
  });
});

describe("studioHref", () => {
  it("is the instance's Home in the Studio, in the same page", () => {
    expect(studioHref("https://pod.example/a/")).toBe(
      "#/studio?instance=https%3A%2F%2Fpod.example%2Fa%2F",
    );
    expect(isStudioHash(studioHref("https://pod.example/a/"))).toBe(true);
  });
});

describe("isStudioHash", () => {
  it("takes /studio and the paths under it for the Studio's, and nothing else", () => {
    expect(isStudioHash("#/studio")).toBe(true);
    expect(isStudioHash("#/studio/")).toBe(true);
    expect(isStudioHash("#/studio/cards?deck=a")).toBe(true);
    expect(isStudioHash("#/studios")).toBe(false);
    expect(isStudioHash("#/?instance=a")).toBe(false);
    expect(isStudioHash("")).toBe(false);
  });

  it("is never one of Solid Memo's own routes", () => {
    expect(parseHash("#/studio")).toBeNull();
  });
});

describe("decksHref", () => {
  it("is the hash URL of the instance's deck list", () => {
    const href = decksHref("https://pod.example/solid-memo/a/");
    expect(parseHash(href)).toEqual({
      screen: "home",
      instanceUrl: "https://pod.example/solid-memo/a/",
    });
  });
});

describe("parseHash legacy links", () => {
  it("ignores the retired return parameter of card-creator links", () => {
    expect(parseHash("#/new-card?instance=a&deck=b&return=deckDetail")).toEqual({
      screen: "cardCreator",
      instanceUrl: "a",
      deckUrl: "b",
    });
  });
});

describe("useHashRoute", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", window.location.pathname);
  });

  it("reads the initial route from the URL", () => {
    window.history.replaceState(null, "", "#/instances");
    const { result } = renderHook(() => useHashRoute());
    expect(result.current.route).toEqual({ screen: "instancePicker" });
    expect(result.current.change).toBe("initial");
  });

  it("is null for a URL without a route", () => {
    const { result } = renderHook(() => useHashRoute());
    expect(result.current.route).toBeNull();
  });

  it("navigate updates the URL and the route", () => {
    const { result } = renderHook(() => useHashRoute());
    act(() => result.current.navigate({ screen: "storagePicker" }));
    expect(window.location.hash).toBe("#/storages");
    expect(result.current.route).toEqual({ screen: "storagePicker" });
    expect(result.current.change).toBe("push");
  });

  it("replace updates the URL and the route", () => {
    const { result } = renderHook(() => useHashRoute());
    act(() => result.current.replace({ screen: "instancePicker" }));
    expect(window.location.hash).toBe("#/instances");
    expect(result.current.route).toEqual({ screen: "instancePicker" });
    expect(result.current.change).toBe("replace");
  });

  it("follows external hash changes (Back/Forward, hand-edited URL)", () => {
    const { result } = renderHook(() => useHashRoute());
    act(() => {
      window.history.replaceState(null, "", "#/storages");
      window.dispatchEvent(new Event("hashchange"));
    });
    expect(result.current.route).toEqual({ screen: "storagePicker" });
    expect(result.current.change).toBe("pop");
  });

  it("takes a hashchange to the route already shown for no move", () => {
    const { result } = renderHook(() => useHashRoute());
    act(() => result.current.replace({ screen: "storagePicker" }));
    act(() => {
      window.dispatchEvent(new Event("hashchange"));
    });
    expect(result.current.change).toBe("replace");
    act(() => {
      window.history.replaceState(null, "", window.location.pathname);
      window.dispatchEvent(new Event("hashchange"));
    });
    expect(result.current).toMatchObject({ route: null, change: "pop" });
    act(() => {
      window.dispatchEvent(new Event("hashchange"));
    });
    expect(result.current).toMatchObject({ route: null, change: "pop" });
  });

  it("stops listening after unmount", () => {
    const { result, unmount } = renderHook(() => useHashRoute());
    unmount();
    window.history.replaceState(null, "", "#/storages");
    window.dispatchEvent(new Event("hashchange"));
    expect(result.current.route).toBeNull();
  });
});

describe("the statistics' range and tab", () => {
  it("leave the defaults out of the URL, and drop what they do not know, the hash then no longer canonical", () => {
    expect(
      routeToHash({ screen: "statistics", instanceUrl: "a", range: "90d", view: "overview" }),
    ).toBe("#/statistics?instance=a");
    expect(parseHash("#/statistics?instance=a&range=90d&view=overview")).toEqual({
      screen: "statistics",
      instanceUrl: "a",
    });
    expect(parseHash("#/deck-statistics?instance=a&deck=b&range=7y&view=charts")).toEqual({
      screen: "deckStatistics",
      instanceUrl: "a",
      deckUrl: "b",
    });
    expect(isCanonicalStatisticsHash("#/statistics?instance=a")).toBe(true);
    expect(isCanonicalStatisticsHash("#/statistics?instance=a&range=12m&view=cards")).toBe(true);
    expect(isCanonicalStatisticsHash("#/statistics?instance=a&range=7y")).toBe(false);
    expect(isCanonicalStatisticsHash("#/statistics?instance=a&range=90d")).toBe(false);
    expect(isCanonicalStatisticsHash("#/statistics?instance=a&view=charts")).toBe(false);
  });
});

describe("deckStatisticsHref", () => {
  it("is the hash URL of a deck's own statistics", () => {
    expect(
      parseHash(deckStatisticsHref("https://pod.example/a/", "https://pod.example/a/c#d")),
    ).toEqual({
      screen: "deckStatistics",
      instanceUrl: "https://pod.example/a/",
      deckUrl: "https://pod.example/a/c#d",
    });
  });
});

describe("statisticsHref", () => {
  it("is the hash URL of the instance's statistics", () => {
    expect(parseHash(statisticsHref("https://pod.example/a/"))).toEqual({
      screen: "statistics",
      instanceUrl: "https://pod.example/a/",
    });
  });
});
