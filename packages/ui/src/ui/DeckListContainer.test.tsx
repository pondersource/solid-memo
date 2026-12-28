// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/preact";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DeckListContainer } from "./DeckListContainer";
import type { UseCases } from "@solid-memo/application/useCases";
import type { StudySessionQueue } from "@solid-memo/application/study";
import type { Card, Deck, Prompt } from "@solid-memo/domain/deck";
import type { Instance } from "@solid-memo/domain/instance";
import type { DeckTree, DeckTreeEdit, TreeNode } from "@solid-memo/domain/deckTree";
import { alertTexts, statusTexts } from "../test/liveRegions";
import { AppError } from "@solid-memo/domain/appError";
import { makeUseCasesFake } from "../test/useCasesFake";
import { QUEUE_DEFAULTS } from "../test/fakes/study";
import { courseHref, deckHref, libraryHref, routeToHash } from "./router";
import { CH1, CH2, courseLibraryDeck, courseOutline } from "../test/course";
import { HIGHLIGHTS } from "./highlights";
import { DAILY_MESSAGES, messageOfDay } from "./dailyMessages";
import { boundedQueryKeyHash, queryKeys } from "./queryKeys";
import { collapsedGroups, rememberCollapsed } from "./remembered";

const instance: Instance = {
  url: "https://pod.example/solid-memo/a/",
  name: "Japanese study",
};

const deck: Deck = {
  id: "deck-1",
  url: `${instance.url}catalog.ttl#deck-1`,
  title: { en: "Kanji N5" },
  cardsDocumentUrl: `${instance.url}decks/deck-1.ttl`,
  reviewsDocumentUrl: `${instance.url}reviews/deck-1.ttl`,
  direction: "front-to-back",
  createdAt: "2026-09-21T10:00:00.000Z",
  formatVersion: 1,
  authors: [],
};

const card: Card = {
  id: "card-1",
  url: `${deck.cardsDocumentUrl}#card-1`,
  front: { "": "水" },
  back: { "": "water" },
  createdAt: "2026-09-21T10:00:00.000Z",
  formatVersion: 1,
};
const prompt: Prompt = { card, direction: "front-to-back" };

function renderContainer(
  useCases: UseCases,
  seed: (queryClient: QueryClient) => void = () => {},
  isSetAside?: (deck: Deck) => boolean,
  on: Instance = instance,
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, queryKeyHashFn: boundedQueryKeyHash() } },
  });
  seed(queryClient);
  const onStudyDeck = vi.fn();
  const onCourseStarted = vi.fn();
  const view = render(
    <QueryClientProvider client={queryClient}>
      <DeckListContainer
        useCases={useCases}
        instance={on}
        isSetAside={isSetAside}
        onStudyDeck={onStudyDeck}
        onCourseStarted={onCourseStarted}
      />
    </QueryClientProvider>,
  );
  return { ...view, onStudyDeck, onCourseStarted, queryClient };
}

describe("DeckListContainer", () => {
  it("shows a loading state, then the decks", async () => {
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck]),
    });
    renderContainer(useCases);
    expect(screen.getByText("Loading decks…")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Kanji N5" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Decks" })).toBeInTheDocument();
  });

  describe("pausing a deck", () => {
    const menuItem = async (name: string, item: string) => {
      fireEvent.click(await screen.findByRole("button", { name: `Actions for ${name}` }));
      fireEvent.click(screen.getByRole("menuitem", { name: item }));
    };

    it("pauses a deck from its menu, then shows it paused, out of study, and resumes it", async () => {
      let stored: Deck = deck;
      const useCases = makeUseCasesFake({
        listDecks: vi.fn(async () => [stored]),
        getStudyCounts: vi.fn(async () => ({ dueCount: 3, newCount: 0, learned: false })),
      });
      vi.mocked(useCases.pauseDeck).mockImplementation(async (_url, paused, resumesOn) => {
        stored = {
          ...paused,
          pause: {
            pausedAt: "2026-03-01T10:00:00.000Z",
            ...(resumesOn === null ? {} : { resumesOn }),
          },
        };
        return stored;
      });
      vi.mocked(useCases.resumeDeck).mockImplementation(async (_url, resumed) => {
        stored = { ...resumed, pause: { ...resumed.pause!, resumesOn: "2000-01-01" } };
        return stored;
      });
      renderContainer(useCases);
      expect(await screen.findByRole("button", { name: /^Study/ })).toBeInTheDocument();
      await menuItem("Kanji N5", "Pause");
      const dialog = screen.getByRole("dialog", { name: "Pause Kanji N5" });
      fireEvent.click(within(dialog).getByRole("button", { name: "Pause" }));
      await waitFor(() =>
        expect(useCases.pauseDeck).toHaveBeenCalledWith(instance.url, deck, null, expect.any(Date)),
      );
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      const row = (await screen.findByText("Paused")).closest("li")!;
      expect(row).toHaveClass("paused");
      expect(within(row).queryByRole("button", { name: /^Study/ })).toBeNull();
      await menuItem("Kanji N5", "Resume");
      await waitFor(() => expect(useCases.resumeDeck).toHaveBeenCalled());
      expect(await screen.findByRole("button", { name: /^Study/ })).toBeInTheDocument();
      expect(screen.queryByText("Paused")).toBeNull();
    });

    it("says until when a deck is paused, and why a resume failed", async () => {
      const paused = {
        ...deck,
        pause: { pausedAt: "2026-03-01T10:00:00.000Z", resumesOn: "9999-12-31" },
      };
      const useCases = makeUseCasesFake({ listDecks: vi.fn(async () => [paused]) });
      vi.mocked(useCases.resumeDeck).mockRejectedValue(
        new AppError("deckGone", { deck: paused.title }),
      );
      renderContainer(useCases);
      expect(await screen.findByText("Paused until December 31, 9999")).toBeInTheDocument();
      await menuItem("Kanji N5", "Resume");
      expect(await screen.findByText(/no longer exists/)).toBeInTheDocument();
    });

    it("keeps the dialog open with the error when the pause fails, and closes it on Cancel", async () => {
      const useCases = makeUseCasesFake({ listDecks: vi.fn(async () => [deck]) });
      vi.mocked(useCases.pauseDeck).mockRejectedValue(
        new AppError("deckGone", { deck: deck.title }),
      );
      renderContainer(useCases);
      await menuItem("Kanji N5", "Pause");
      const dialog = screen.getByRole("dialog", { name: "Pause Kanji N5" });
      fireEvent.click(within(dialog).getByRole("button", { name: "Pause" }));
      expect(await within(dialog).findByText(/no longer exists/)).toBeInTheDocument();
      fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("welcomes a deck back from a pause above the list, while its backlog lasts", async () => {
      const today = new Date();
      const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-01`;
      const resumed = { ...deck, pause: { pausedAt: "2000-01-01T00:00:00.000Z", resumesOn: day } };
      const long = {
        ...deck,
        id: "deck-2",
        url: `${instance.url}catalog.ttl#deck-2`,
        title: { en: "Verbs" },
        pause: { pausedAt: "2000-01-01T00:00:00.000Z", resumesOn: "2000-02-01" },
      };
      const useCases = makeUseCasesFake({
        listDecks: vi.fn(async () => [resumed, long, deck]),
        getComeback: vi.fn(async () => ({ recall: 0.74, waiting: 212, days: 6 })),
      });
      renderContainer(useCases);
      const notes = await screen.findByRole("region", { name: "Welcome back" });
      expect(notes).toHaveTextContent(
        "Welcome back to Kanji N5. About 74% of it is probably still there. 212 reviews are waiting. At its daily limit, they’re spread over 6 days. Cards learned shortly before the pause may feel new again: that’s expected.",
      );
      // Only a deck that resumed lately is read for it.
      expect(useCases.getComeback).toHaveBeenCalledOnce();
    });

    it("says no days when a deck's limit takes no reviews, and nothing once its backlog is done", async () => {
      const today = new Date();
      const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-01`;
      const resumed = { ...deck, pause: { pausedAt: "2000-01-01T00:00:00.000Z", resumesOn: day } };
      const other = { ...resumed, id: "deck-2", url: `${instance.url}catalog.ttl#deck-2` };
      const useCases = makeUseCasesFake({
        listDecks: vi.fn(async () => [resumed, other]),
        getComeback: vi.fn(async (_url, one) =>
          one.url === resumed.url ? { recall: 0.5, waiting: 1, days: null } : null,
        ),
      });
      renderContainer(useCases);
      const notes = await screen.findByRole("region", { name: "Welcome back" });
      expect(notes).toHaveTextContent(
        "Welcome back to Kanji N5. About 50% of it is probably still there. 1 review is waiting. Cards learned",
      );
      expect(within(notes).getAllByText(/Welcome back to/)).toHaveLength(1);
    });
  });

  it("shows an error when listing decks fails", async () => {
    renderContainer(
      makeUseCasesFake({
        listDecks: vi.fn(async () => {
          throw new Error("catalog unreachable");
        }),
      }),
    );
    expect(await screen.findByText("catalog unreachable")).toBeInTheDocument();
  });

  it("offers to continue the course of a deck copied from one, the library read for it only", async () => {
    const course = { ...courseLibraryDeck };
    const plain = {
      ...courseLibraryDeck,
      url: "https://solid-memo.com/decks/rivers/v1.ttl",
      seriesUrl: "https://solid-memo.com/decks/index.ttl#rivers",
      isCourse: undefined,
    };
    const fromCourse = {
      ...deck,
      id: "deck-2",
      url: `${instance.url}catalog.ttl#deck-2`,
      title: { en: "Solid" },
      sourceUrl: course.url,
    };
    const fromPlain = {
      ...deck,
      id: "deck-3",
      url: `${instance.url}catalog.ttl#deck-3`,
      title: { en: "Rivers" },
      sourceUrl: plain.url,
    };
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, fromCourse, fromPlain]),
      listLibraryDecks: vi.fn(async () => [course, plain]),
    });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Solid" });
    await waitFor(() => expect(useCases.listLibraryDecks).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole("button", { name: "Actions for Solid" }));
    expect(await screen.findByRole("menuitem", { name: "Continue course" })).toHaveAttribute(
      "href",
      courseHref(instance.url, fromCourse.url),
    );
    fireEvent.keyDown(screen.getByRole("menuitem", { name: "Continue course" }), { key: "Escape" });
    for (const name of ["Rivers", "Kanji N5"]) {
      fireEvent.click(screen.getByRole("button", { name: `Actions for ${name}` }));
      expect(screen.queryByRole("menuitem", { name: "Continue course" })).toBeNull();
      fireEvent.keyDown(screen.getByRole("menuitem", { name: "Preferences" }), { key: "Escape" });
    }
  });

  it("reads the library's index once a page, not again each time the list shows", async () => {
    const copy = {
      ...deck,
      id: "deck-2",
      url: `${instance.url}catalog.ttl#deck-2`,
      sourceUrl: courseLibraryDeck.url,
    };
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [copy]),
      listLibraryDecks: vi.fn(async () => [courseLibraryDeck]),
    });
    const { queryClient, unmount } = renderContainer(useCases);
    await waitFor(() => expect(useCases.listLibraryDecks).toHaveBeenCalledOnce());
    unmount();
    // Back from a study session: the list shows again, on the same page.
    render(
      <QueryClientProvider client={queryClient}>
        <DeckListContainer
          useCases={useCases}
          instance={instance}
          onStudyDeck={vi.fn()}
          onCourseStarted={vi.fn()}
        />
      </QueryClientProvider>,
    );
    await screen.findByRole("link", { name: "Kanji N5" });
    expect(useCases.listLibraryDecks).toHaveBeenCalledOnce();
  });

  it("shows the courses to go on with above the list: neither one finished, set aside, paused, nor unreadable", async () => {
    const copy = (n: number, title: string): Deck => ({
      ...deck,
      id: `deck-${n}`,
      url: `${instance.url}catalog.ttl#deck-${n}`,
      title: { en: title },
      sourceUrl: courseLibraryDeck.url,
    });
    const going = copy(2, "Going");
    const finished = { ...copy(3, "Finished"), completedChapters: [CH1, CH2] };
    const setAside = copy(4, "Aside");
    const unreadable = copy(5, "Unreadable");
    // Paused with its deck: no way on, until the deck resumes.
    const paused = { ...copy(6, "Paused"), pause: { pausedAt: "2026-01-01T00:00:00.000Z" } };
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, going, finished, setAside, unreadable, paused]),
      listLibraryDecks: vi.fn(async () => [courseLibraryDeck]),
      getCourseSummary: vi.fn(async (d: Deck) => {
        if (d === unreadable) throw new Error("course unreachable");
        return {
          outline: courseOutline,
          answeredCardIds: d === finished ? ["q-1", "q-2", "q-3", "r-1", "q-4"] : ["q-1"],
        };
      }),
    });
    renderContainer(useCases, undefined, (d) => d === setAside);
    const button = await screen.findByRole("link", { name: "Continue Going" });
    expect(button).toHaveAttribute(
      "href",
      routeToHash({
        screen: "courseChapter",
        instanceUrl: instance.url,
        deckUrl: going.url,
        chapterUrl: CH1,
      }),
    );
    const strip = screen.getByRole("complementary", { name: "Your courses" });
    expect(within(strip).getAllByRole("listitem")).toHaveLength(1);
    // The deck's title, as its row says it, not its release's.
    expect(within(strip).getByRole("link", { name: "Going" })).toHaveAttribute(
      "href",
      courseHref(instance.url, going.url),
    );
    expect(strip).toHaveTextContent("0 of 2 chapters done");
    // A deck that is not a course is on the list: the strip does not point to the library.
    expect(within(strip).queryByRole("link", { name: "Deck library" })).toBeNull();
    await waitFor(() => expect(useCases.getCourseSummary).toHaveBeenCalledTimes(3));
    expect(useCases.getCourseSummary).not.toHaveBeenCalledWith(setAside);
    expect(useCases.getCourseSummary).not.toHaveBeenCalledWith(paused);
    expect(useCases.getCourseSummary).not.toHaveBeenCalledWith(deck);
    // The whole course, with its cards, is read behind the strip, of the course it shows only.
    await waitFor(() => expect(useCases.getCourse).toHaveBeenCalledWith(going));
    expect(useCases.getCourse).toHaveBeenCalledOnce();
  });

  it("decorates a deck with every card learned and a finished course with every card learned, neither set aside nor paused", async () => {
    const copy = (n: number, title: string, extra: Partial<Deck> = {}): Deck => ({
      ...deck,
      id: `deck-${n}`,
      url: `${instance.url}catalog.ttl#deck-${n}`,
      title: { en: title },
      ...extra,
    });
    // Done for today, but with cards still to learn on a later day.
    const today = copy(2, "Today");
    // Every card it has so far learned, but chapters still to go.
    const going = copy(3, "Going", { sourceUrl: courseLibraryDeck.url });
    const finished = copy(4, "Finished", {
      sourceUrl: courseLibraryDeck.url,
      completedChapters: [CH1, CH2],
    });
    // Every chapter done, but cards of it still to learn.
    const unlearned = copy(7, "Unlearned", {
      sourceUrl: courseLibraryDeck.url,
      completedChapters: [CH1, CH2],
    });
    const setAside = copy(5, "Aside");
    const paused = copy(6, "Paused", { pause: { pausedAt: "2026-01-01T00:00:00.000Z" } });
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, today, going, finished, unlearned, setAside, paused]),
      listLibraryDecks: vi.fn(async () => [courseLibraryDeck]),
      // Kanji N5 has every card learned, with reviews still due.
      getStudyCounts: vi.fn(async (_url: string, d: Deck) => ({
        dueCount: d === today ? 0 : 2,
        newCount: 0,
        learned: [deck, going, finished, setAside, paused].includes(d),
      })),
      getCourseSummary: vi.fn(async (d: Deck) => ({
        outline: courseOutline,
        answeredCardIds:
          d === finished || d === unlearned ? ["q-1", "q-2", "q-3", "r-1", "q-4"] : ["q-1"],
      })),
    });
    renderContainer(useCases, undefined, (d) => d === setAside);
    const rowOf = (d: Deck) => document.querySelector<HTMLElement>(`[data-row-key="${d.url}"]`)!;
    await waitFor(() => expect(rowOf(deck)).toHaveClass("completed"));
    await waitFor(() => expect(rowOf(finished)).toHaveClass("completed"));
    expect(within(rowOf(finished)).getByText("Course completed")).toBeInTheDocument();
    expect(within(rowOf(deck)).queryByText("Course completed")).toBeNull();
    // A learned deck still offers the reviews it has due.
    expect(within(rowOf(deck)).getByRole("button", { name: /Study/ })).toBeInTheDocument();
    for (const other of [today, going, unlearned, setAside, paused])
      expect(rowOf(other)).not.toHaveClass("completed");
  });

  it("finishes no course of no chapters", async () => {
    const empty: Deck = { ...deck, sourceUrl: courseLibraryDeck.url };
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [empty]),
      listLibraryDecks: vi.fn(async () => [courseLibraryDeck]),
      getStudyCounts: vi.fn(async () => ({ dueCount: 1, newCount: 0, learned: false })),
      getCourseSummary: vi.fn(async () => ({
        outline: { ...courseOutline, chapters: [] },
        answeredCardIds: [],
      })),
    });
    renderContainer(useCases);
    await waitFor(() => expect(useCases.getCourseSummary).toHaveBeenCalled());
    expect(await screen.findByText("1 to review")).toBeInTheDocument();
    expect(document.querySelector(".completed")).toBeNull();
  });

  it("moves a course on as its deck is read afresh, its summary not read again", async () => {
    const going: Deck = { ...deck, title: { en: "Solid" }, sourceUrl: courseLibraryDeck.url };
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [going]),
      listLibraryDecks: vi.fn(async () => [courseLibraryDeck]),
      getCourseSummary: vi.fn(async () => ({
        outline: courseOutline,
        answeredCardIds: ["q-1", "q-2", "q-3", "r-1"],
      })),
    });
    const { queryClient } = renderContainer(useCases);
    const strip = await screen.findByRole("complementary", { name: "Your courses" });
    // Every step of the first chapter done, its completion not yet written: its final review.
    expect(within(strip).getByRole("link", { name: "Continue Solid" })).toHaveAttribute(
      "href",
      routeToHash({
        screen: "courseReview",
        instanceUrl: instance.url,
        deckUrl: going.url,
        chapterUrl: CH1,
      }),
    );

    vi.mocked(useCases.listDecks).mockResolvedValue([{ ...going, completedChapters: [CH1] }]);
    await queryClient.invalidateQueries({ queryKey: ["decks", instance.url] });

    await waitFor(() => expect(strip).toHaveTextContent("1 of 2 chapters done"));
    expect(useCases.getCourseSummary).toHaveBeenCalledOnce();
  });

  it("points to the deck library from the strip while every deck is a course, whichever", async () => {
    const going: Deck = { ...deck, title: { en: "Solid" }, sourceUrl: courseLibraryDeck.url };
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [going]),
      listLibraryDecks: vi.fn(async () => [courseLibraryDeck]),
      getCourseSummary: vi.fn(async () => ({ outline: courseOutline, answeredCardIds: [] })),
    });
    const { queryClient } = renderContainer(useCases);
    const strip = await screen.findByRole("complementary", { name: "Your courses" });
    expect(strip).toHaveTextContent(/Looking for something to learn\?/);
    expect(within(strip).getByRole("link", { name: "Deck library" })).toHaveAttribute(
      "href",
      libraryHref(instance.url),
    );

    // A deck that is not a course joins the list: the line goes.
    vi.mocked(useCases.listDecks).mockResolvedValue([going, deck]);
    await queryClient.invalidateQueries({ queryKey: ["decks", instance.url] });
    await screen.findByRole("link", { name: "Kanji N5" });
    expect(within(strip).queryByRole("link", { name: "Deck library" })).toBeNull();
    expect(strip).not.toHaveTextContent(/Looking for something to learn/);
  });

  it("shows no strip of courses when no deck is a course", async () => {
    const useCases = makeUseCasesFake({ listDecks: vi.fn(async () => [deck]) });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Kanji N5" });
    expect(screen.queryByRole("complementary", { name: "Your courses" })).toBeNull();
    expect(useCases.getCourseSummary).not.toHaveBeenCalled();
  });

  it("asks which of the app's highlights are new", async () => {
    const useCases = makeUseCasesFake({ listDecks: vi.fn(async () => [deck]) });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Kanji N5" });
    expect(useCases.unseenHighlights).toHaveBeenCalledWith(HIGHLIGHTS.map(({ id }) => id));
    expect(screen.queryByRole("complementary", { name: /^New in/ })).toBeNull();
  });

  describe("the message of the day", () => {
    /** Noon of the first day from 2026-11-01 on that has a message. */
    function onAMessageDay() {
      let day = Date.parse("2026-11-01");
      while (messageOfDay(new Date(day).toISOString().slice(0, 10), DAILY_MESSAGES) === null) {
        day += 86_400_000;
      }
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(`${new Date(day).toISOString().slice(0, 10)}T12:00:00`));
    }
    const message = () => screen.queryByRole("complementary", { name: "Message of the day" });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("shows above the list once there are decks", async () => {
      onAMessageDay();
      renderContainer(makeUseCasesFake({ listDecks: vi.fn(async () => [deck]) }));
      await screen.findByRole("link", { name: "Kanji N5" });
      expect(message()).toBeInTheDocument();
    });

    it("is left out while there are no decks", async () => {
      onAMessageDay();
      renderContainer(makeUseCasesFake());
      await screen.findByText(/^No decks yet\./);
      expect(message()).toBeNull();
    });
  });

  it("invites a learner on SM-2 to FSRS-6 above the list", async () => {
    const useCases = makeUseCasesFake({ listDecks: vi.fn(async () => [deck]) });
    renderContainer(useCases);
    const invitation = await screen.findByRole("complementary", {
      name: "Try FSRS-6, the recommended scheduler",
    });
    const heading = screen.getByRole("heading", { name: "Decks" });
    // Above the list's heading, as the strip of courses is.
    expect(
      invitation.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("invites nobody on FSRS-6", async () => {
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck]),
      getPreferences: vi.fn(async () => ({ ...QUEUE_DEFAULTS.prefs, scheduler: "fsrs6" as const })),
    });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Kanji N5" });
    await waitFor(() => expect(useCases.getPreferences).toHaveBeenCalled());
    expect(
      screen.queryByRole("complementary", { name: "Try FSRS-6, the recommended scheduler" }),
    ).toBeNull();
  });

  it("says where a copy of a release added from a link came from, its own release saying whether it is a course", async () => {
    const linkedCourse = {
      ...deck,
      id: "deck-2",
      url: `${instance.url}catalog.ttl#deck-2`,
      title: { en: "Pods" },
      sourceUrl: "https://bob.example/releases/pods/v1.ttl",
    };
    const linked = {
      ...deck,
      id: "deck-3",
      url: `${instance.url}catalog.ttl#deck-3`,
      title: { en: "Rivers" },
      sourceUrl: "https://bob.example:8443/releases/rivers/v1.ttl",
    };
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, linkedCourse, linked]),
      listLibraryDecks: vi.fn(async () => [courseLibraryDeck]),
      releaseIsCourse: vi.fn(async (url: string) => url === linkedCourse.sourceUrl),
    });
    renderContainer(useCases);
    expect(
      await screen.findByRole("link", { name: "Rivers from bob.example:8443" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kanji N5" })).toBeInTheDocument();
    await waitFor(() => expect(useCases.releaseIsCourse).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole("button", { name: "Actions for Pods" }));
    expect(await screen.findByRole("menuitem", { name: "Continue course" })).toHaveAttribute(
      "href",
      courseHref(instance.url, linkedCourse.url),
    );
    fireEvent.click(screen.getByRole("button", { name: "Add deck" }));
    expect(screen.getByRole("menuitem", { name: "Add from a link" })).toHaveAttribute(
      "href",
      routeToHash({ screen: "importUrl", instanceUrl: instance.url }),
    );
  });

  it("says so when a copy's release was refused because the visit's reads from links are spent", async () => {
    const spent = "https://bob.example/releases/rivers/v1.ttl";
    const other = "https://bob.example/releases/lakes/v1.ttl";
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [
        { ...deck, title: { en: "Lakes" }, sourceUrl: other },
        { ...deck, id: "rivers", url: `${instance.url}catalog.ttl#rivers`, sourceUrl: spent },
      ]),
      listLibraryDecks: vi.fn(async () => [courseLibraryDeck]),
      releaseIsCourse: vi.fn(async (url: string) => {
        if (url === other) throw new Error("host unreachable");
        throw new AppError("linkedReadsSpent", { url });
      }),
    });
    renderContainer(useCases);
    // The list stays, and says what was not read and what to do.
    await waitFor(() =>
      expect(alertTexts().join(" ")).toContain(`so the release at ${spent} was not read`),
    );
    expect(screen.getByRole("link", { name: "Lakes from bob.example" })).toBeInTheDocument();
  });

  it("says so when a course's summary was refused because the visit's reads from links are spent", async () => {
    const url = "https://bob.example/releases/course/v1.ttl";
    const course = { ...deck, title: { en: "Pods" }, course: true as const, sourceUrl: url };
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [course]),
      getCourseSummary: vi.fn(async () => {
        throw new AppError("linkedReadsSpent", { url });
      }),
    });
    renderContainer(useCases);
    await waitFor(() =>
      expect(alertTexts().join(" ")).toContain(`so the release at ${url} was not read`),
    );
  });

  it("reads only the first few courses it shows whole behind the strip", async () => {
    const courses = Array.from({ length: 6 }, (_, at) => ({
      ...deck,
      id: `course-${at}`,
      url: `${instance.url}catalog.ttl#course-${at}`,
      title: { en: `Course ${at}` },
      course: true as const,
      sourceUrl: `https://bob.example/releases/course-${at}/v1.ttl`,
    }));
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => courses),
      getCourseSummary: vi.fn(async () => ({ outline: courseOutline, answeredCardIds: [] })),
      getCourse: vi.fn(() => new Promise<never>(() => undefined)),
    });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Start the course Course 5" });
    await waitFor(() => expect(useCases.getCourse).toHaveBeenCalledTimes(4));
    expect(useCases.getCourse).toHaveBeenCalledWith(courses[0]);
    expect(useCases.getCourse).not.toHaveBeenCalledWith(courses[4]);
  });

  it("lists a copy whose release link no URL parser takes, naming no host for it", async () => {
    const odd = {
      ...deck,
      id: "deck-3",
      url: `${instance.url}catalog.ttl#deck-3`,
      title: { en: "Rivers" },
      sourceUrl: "http://[x",
    };
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, odd]),
      listLibraryDecks: vi.fn(async () => [courseLibraryDeck]),
      releaseIsCourse: vi.fn(async () => false),
    });
    renderContainer(useCases);
    await waitFor(() => expect(useCases.releaseIsCourse).toHaveBeenCalledOnce());
    expect(await screen.findByRole("link", { name: "Rivers" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kanji N5" })).toBeInTheDocument();
  });

  it("takes a deck's word that it is a course, while the index is still read and when its release cannot be", async () => {
    const fromLibrary: Deck = {
      ...deck,
      id: "deck-2",
      url: `${instance.url}catalog.ttl#deck-2`,
      title: { en: "Solid" },
      sourceUrl: courseLibraryDeck.url,
      course: true,
    };
    const fromLink: Deck = {
      ...fromLibrary,
      id: "deck-3",
      url: `${instance.url}catalog.ttl#deck-3`,
      title: { en: "Pods" },
      sourceUrl: "https://bob.example/releases/pods/v1.ttl",
    };
    // A course is read from its release: a deck that names none is no course, whatever it says.
    const sourceless: Deck = {
      ...deck,
      id: "deck-4",
      url: `${instance.url}catalog.ttl#deck-4`,
      title: { en: "Notes" },
      course: true,
    };
    let index: (decks: (typeof courseLibraryDeck)[]) => void = () => {};
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, fromLibrary, fromLink, sourceless]),
      listLibraryDecks: vi.fn(
        () => new Promise<(typeof courseLibraryDeck)[]>((resolve) => (index = resolve)),
      ),
      releaseIsCourse: vi.fn(async () => {
        throw new Error("host unreachable");
      }),
      getCourseSummary: vi.fn(async () => ({ outline: courseOutline, answeredCardIds: [] })),
    });
    renderContainer(useCases);
    // The index is not read yet: both are courses all the same.
    expect(await screen.findByRole("link", { name: "Start the course Solid" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start the course Pods" })).toBeInTheDocument();
    await waitFor(() => expect(useCases.listLibraryDecks).toHaveBeenCalledOnce());
    index([courseLibraryDeck]);
    expect(await screen.findByRole("link", { name: "Pods from bob.example" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Actions for Pods" }));
    expect(await screen.findByRole("menuitem", { name: "Continue course" })).toHaveAttribute(
      "href",
      courseHref(instance.url, fromLink.url),
    );
    // Its release is not read just to tell what it is.
    expect(useCases.releaseIsCourse).not.toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: "Start the course Notes" })).toBeNull();
    expect(useCases.getCourseSummary).not.toHaveBeenCalledWith(sourceless);
  });

  it("marks a copy the library has a newer release of, its row leading to the deck's page", async () => {
    const v2 = "https://solid-memo.com/decks/solid/v2.ttl";
    const library = {
      ...courseLibraryDeck,
      url: v2,
      version: "2",
      releases: [...courseLibraryDeck.releases, { url: v2, version: "2" }],
    };
    const behind = {
      ...deck,
      id: "deck-2",
      url: `${instance.url}catalog.ttl#deck-2`,
      title: { en: "Pods" },
      sourceUrl: courseLibraryDeck.url,
    };
    const current = {
      ...behind,
      id: "deck-3",
      url: `${instance.url}catalog.ttl#deck-3`,
      title: { en: "Pods again" },
      sourceUrl: v2,
    };
    const linked = {
      ...deck,
      id: "deck-4",
      url: `${instance.url}catalog.ttl#deck-4`,
      title: { en: "Rivers" },
      sourceUrl: "https://bob.example/releases/rivers/v1.ttl",
    };
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, behind, current, linked]),
      listLibraryDecks: vi.fn(async () => [library]),
      releaseIsCourse: vi.fn(async () => false),
    });
    renderContainer(useCases);
    expect(await screen.findByRole("link", { name: "Pods New release" })).toHaveAttribute(
      "href",
      deckHref(instance.url, behind.url),
    );
    expect(screen.getByRole("link", { name: "Pods again" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kanji N5" })).toBeInTheDocument();
    expect(
      await screen.findByRole("link", { name: "Rivers from bob.example" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("New release")).toHaveLength(1);
  });

  it("reads no library when no deck is copied from it", async () => {
    const useCases = makeUseCasesFake({ listDecks: vi.fn(async () => [deck]) });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Kanji N5" });
    expect(useCases.listLibraryDecks).not.toHaveBeenCalled();
  });

  describe("the course for newcomers", () => {
    const newcomerCourse = { ...courseLibraryDeck, forNewcomers: true as const };
    const offer = () => screen.queryByRole("complementary", { name: "Solid fundamentals" });

    it("is offered to an instance with no decks, next after the Decks heading the screen focuses", async () => {
      renderContainer(makeUseCasesFake({ listLibraryDecks: vi.fn(async () => [newcomerCourse]) }));
      const aside = await screen.findByRole("complementary", { name: "Solid fundamentals" });
      const heading = screen.getByRole("heading", { name: "Decks" });
      const empty = screen.getByText(/^No decks yet\./);
      expect(
        heading.compareDocumentPosition(aside) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(aside.compareDocumentPosition(empty) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it("is offered when the instance has only groups, empty", async () => {
      const groupOnly: DeckTree = {
        children: [
          {
            kind: "group",
            group: { url: `${instance.url}catalog.ttl#group-1`, title: { en: "Later" } },
            children: [],
          },
        ],
        readOnly: false,
      };
      renderContainer(
        makeUseCasesFake({
          listDeckTree: vi.fn(async () => groupOnly),
          listLibraryDecks: vi.fn(async () => [newcomerCourse]),
        }),
      );
      expect(
        await screen.findByRole("complementary", { name: "Solid fundamentals" }),
      ).toBeInTheDocument();
    });

    it("is not offered once the instance has a deck", async () => {
      const useCases = makeUseCasesFake({
        listDecks: vi.fn(async () => [deck]),
        listLibraryDecks: vi.fn(async () => [newcomerCourse]),
      });
      renderContainer(useCases);
      await screen.findByRole("link", { name: "Kanji N5" });
      expect(offer()).toBeNull();
      expect(useCases.listLibraryDecks).not.toHaveBeenCalled();
    });

    it("opens the course once started, though the deck it brings takes the offer away", async () => {
      let started = false;
      const fromCourse = {
        ...deck,
        title: { en: "Solid fundamentals" },
        sourceUrl: newcomerCourse.url,
      };
      const useCases = makeUseCasesFake({
        listDecks: vi.fn(async () => (started ? [fromCourse] : [])),
        listLibraryDecks: vi.fn(async () => [newcomerCourse]),
        startCourse: vi.fn(async () => {
          started = true;
          return fromCourse;
        }),
      });
      const { onCourseStarted } = renderContainer(useCases);
      fireEvent.click(await screen.findByRole("button", { name: "Start the course" }));
      await waitFor(() => expect(onCourseStarted).toHaveBeenCalledWith(fromCourse));
      expect(await screen.findByRole("link", { name: "Solid fundamentals" })).toBeInTheDocument();
      expect(offer()).toBeNull();
      expect(useCases.listDeckTree).toHaveBeenCalledTimes(2);
    });
  });

  it("links to this instance's deck creator", async () => {
    renderContainer(makeUseCasesFake({ listDecks: vi.fn(async () => []) }));
    fireEvent.click(await screen.findByRole("button", { name: "Add deck" }));
    expect(screen.getByRole("menuitem", { name: "Create deck" })).toHaveAttribute(
      "href",
      routeToHash({ screen: "deckCreator", instanceUrl: instance.url }),
    );
  });

  it("links a deck's name to its page in this instance", async () => {
    const useCases = makeUseCasesFake({ listDecks: vi.fn(async () => [deck]) });
    renderContainer(useCases);

    expect(await screen.findByRole("link", { name: "Kanji N5" })).toHaveAttribute(
      "href",
      deckHref(instance.url, deck.url),
    );
  });

  it("suggests Study for a deck with due cards, and starts it", async () => {
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck]),
      getStudyQueue: vi.fn(async () => ({
        due: [prompt],
        newPrompts: [],
        studiedToday: 0,
        ...QUEUE_DEFAULTS,
      })),
    });
    const { onStudyDeck } = renderContainer(useCases);

    fireEvent.click(await screen.findByRole("button", { name: "Study Kanji N5" }));
    expect(onStudyDeck).toHaveBeenCalledWith(deck);
    expect(useCases.getStudyQueue).toHaveBeenCalledWith(instance.url, deck, expect.any(Date));
  });

  it("shows stale counts at once while fresh ones are fetched", async () => {
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck]),
      getStudyQueue: vi.fn(() => new Promise<StudySessionQueue>(() => {})),
    });
    renderContainer(useCases, (queryClient) =>
      queryClient.setQueryData(
        ["studyQueue", deck.url, "counts"],
        { dueCount: 2, newCount: 0 },
        { updatedAt: 0 },
      ),
    );

    expect(await screen.findByRole("button", { name: "Study Kanji N5" })).toBeInTheDocument();
    expect(screen.getByText("2 to review")).toBeInTheDocument();
    await waitFor(() => {
      expect(useCases.getStudyQueue).toHaveBeenCalledOnce();
    });
    expect(screen.queryByText("Checking what is due")).toBeNull();
  });

  it("shows a loader in the action slot until the first queue arrives", async () => {
    let resolveQueue: (queue: StudySessionQueue) => void = () => {};
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck]),
      getStudyQueue: vi.fn(
        () => new Promise<StudySessionQueue>((resolve) => (resolveQueue = resolve)),
      ),
    });
    renderContainer(useCases);

    expect(await screen.findByText("Checking what is due")).toBeInTheDocument();
    expect(screen.queryByText("Done for today")).toBeNull();

    await waitFor(() => {
      expect(useCases.getStudyQueue).toHaveBeenCalledOnce();
    });
    resolveQueue({ due: [], newPrompts: [], studiedToday: 0, ...QUEUE_DEFAULTS });
    expect(await screen.findByText("Done for today")).toBeInTheDocument();
    expect(screen.queryByText("Checking what is due")).toBeNull();
  });

  it("suggests Study when only new cards remain", async () => {
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck]),
      getStudyQueue: vi.fn(async () => ({
        due: [],
        newPrompts: [prompt],
        studiedToday: 0,
        ...QUEUE_DEFAULTS,
      })),
    });
    const { onStudyDeck } = renderContainer(useCases);

    fireEvent.click(await screen.findByRole("button", { name: "Study Kanji N5" }));
    expect(onStudyDeck).toHaveBeenCalledWith(deck);
    expect(screen.getByText("1 to review")).toBeInTheDocument();
  });

  it("does not suggest studying a deck with nothing left today", async () => {
    renderContainer(makeUseCasesFake({ listDecks: vi.fn(async () => [deck]) }));
    expect(await screen.findByText("Done for today")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Study|Practice/ })).toBeNull();
  });

  it("suggests nothing while the queue is unknown or unreadable", async () => {
    renderContainer(
      makeUseCasesFake({
        listDecks: vi.fn(async () => [deck]),
        getStudyQueue: vi.fn(async () => {
          throw new Error("reviews unreachable");
        }),
      }),
    );
    await screen.findByRole("link", { name: "Kanji N5" });
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /Study|Practice/ })).toBeNull();
    });
    expect(screen.queryByText("Done for today")).toBeNull();
    await waitFor(() => {
      expect(screen.queryByText("Checking what is due")).toBeNull();
    });
    expect(screen.queryByText("reviews unreachable")).toBeNull();
  });
});

const second: Deck = {
  ...deck,
  id: "deck-2",
  url: `${instance.url}catalog.ttl#deck-2`,
  title: { en: "Kana" },
};
const groupUrl = `${instance.url}catalog.ttl#group-1`;
const treeKey = ["decks", instance.url, "tree"];
const node = (d: Deck): TreeNode => ({ kind: "deck", deck: d });
const flat: DeckTree = { readOnly: false, children: [node(deck), node(second)] };
const grouped: DeckTree = {
  readOnly: false,
  children: [
    { kind: "group", group: { url: groupUrl, title: { en: "Japanese" } }, children: [node(deck)] },
    node(second),
  ],
};

/** The deck names in the order the list shows them. */
function order(): string[] {
  return [...document.querySelectorAll(".deck-open")].map((link) => link.textContent!);
}

/** An editDeckTree whose writes the test settles, one by one. */
function deferredEdits() {
  const writes: {
    edit: DeckTreeEdit;
    resolve: (tree: DeckTree) => void;
    reject: (error: Error) => void;
  }[] = [];
  const editDeckTree = vi.fn(
    (_url: string, edit: DeckTreeEdit) =>
      new Promise<DeckTree>((resolve, reject) => writes.push({ edit, resolve, reject })),
  );
  return { editDeckTree, writes };
}

/** Chooses `item` from the actions menu of the deck or group `name`. */
function choose(name: string, item: string) {
  fireEvent.click(screen.getByRole("button", { name: `Actions for ${name}` }));
  fireEvent.click(screen.getByRole("menuitem", { name: item }));
}

function moveDown(name: string) {
  choose(name, "Move down");
}

describe("DeckListContainer, arranging decks", () => {
  it("lists the decks as arranged, under the instance's decks", async () => {
    const useCases = makeUseCasesFake({ listDeckTree: vi.fn(async () => grouped) });
    const { queryClient } = renderContainer(useCases);
    expect(await screen.findByRole("button", { name: "Japanese 1 deck" })).toBeInTheDocument();
    expect(useCases.listDeckTree).toHaveBeenCalledWith(instance.url);
    // Whatever refreshes the instance's decks refreshes their arrangement.
    await queryClient.invalidateQueries({ queryKey: ["decks", instance.url] });
    expect(useCases.listDeckTree).toHaveBeenCalledTimes(2);
  });

  it("shows an edit at once, and the pod's tree once it is written", async () => {
    const { editDeckTree, writes } = deferredEdits();
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, second]),
      editDeckTree,
    });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Kana" });
    moveDown("Kanji N5");
    await waitFor(() => {
      expect(order()).toEqual(["Kana", "Kanji N5"]);
    });
    expect(editDeckTree).toHaveBeenCalledWith(instance.url, {
      kind: "move",
      node: deck.url,
      to: { parent: null, after: second.url },
    });
    writes[0]!.resolve({
      readOnly: false,
      children: [node(second), node({ ...deck, title: { en: "Kanji N4" } })],
    });
    expect(await screen.findByRole("link", { name: "Kanji N4" })).toBeInTheDocument();
  });

  it("takes a failed edit back, says why, and reads the list afresh", async () => {
    const { editDeckTree, writes } = deferredEdits();
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, second]),
      editDeckTree,
    });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Kana" });
    moveDown("Kanji N5");
    await waitFor(() => {
      expect(order()).toEqual(["Kana", "Kanji N5"]);
    });
    writes[0]!.reject(new AppError("deckTreeChanged"));
    await waitFor(() => {
      expect(order()).toEqual(["Kanji N5", "Kana"]);
    });
    expect(alertTexts()).toEqual([expect.stringContaining("Your decks were rearranged elsewhere")]);
    await waitFor(() => {
      expect(useCases.listDeckTree).toHaveBeenCalledTimes(2);
    });

    // The next edit clears what the last one said.
    moveDown("Kanji N5");
    await waitFor(() => {
      expect(alertTexts()).toEqual([]);
    });
  });

  it("writes edits one after another, showing all of them meanwhile", async () => {
    const { editDeckTree, writes } = deferredEdits();
    const third: Deck = {
      ...deck,
      id: "deck-3",
      url: `${instance.url}catalog.ttl#deck-3`,
      title: { en: "Verbs" },
    };
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, second, third]),
      editDeckTree,
    });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Verbs" });
    moveDown("Kanji N5");
    await waitFor(() => {
      expect(order()).toEqual(["Kana", "Kanji N5", "Verbs"]);
    });
    moveDown("Kanji N5");
    await waitFor(() => {
      expect(order()).toEqual(["Kana", "Verbs", "Kanji N5"]);
    });
    expect(editDeckTree).toHaveBeenCalledOnce();

    // The first write's tree would undo the second edit on screen: it waits for it.
    writes[0]!.resolve({ readOnly: false, children: [node(second), node(deck), node(third)] });
    await waitFor(() => {
      expect(editDeckTree).toHaveBeenCalledTimes(2);
    });
    expect(order()).toEqual(["Kana", "Verbs", "Kanji N5"]);
    expect(writes[1]!.edit).toEqual({
      kind: "move",
      node: deck.url,
      to: { parent: null, after: third.url },
    });
    writes[1]!.resolve({ readOnly: false, children: [node(second), node(third), node(deck)] });
    await waitFor(() => {
      expect(useCases.listDeckTree).toHaveBeenCalledOnce();
    });
  });

  it("leaves an edit waiting on screen when one before it fails", async () => {
    const { editDeckTree, writes } = deferredEdits();
    const third: Deck = {
      ...deck,
      id: "deck-3",
      url: `${instance.url}catalog.ttl#deck-3`,
      title: { en: "Verbs" },
    };
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, second, third]),
      editDeckTree,
    });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Verbs" });
    moveDown("Kanji N5");
    await waitFor(() => {
      expect(order()).toEqual(["Kana", "Kanji N5", "Verbs"]);
    });
    moveDown("Kanji N5");
    await waitFor(() => {
      expect(order()).toEqual(["Kana", "Verbs", "Kanji N5"]);
    });
    writes[0]!.reject(new Error("pod unreachable"));
    await waitFor(() => {
      expect(editDeckTree).toHaveBeenCalledTimes(2);
    });
    expect(alertTexts()).toEqual([expect.stringContaining("pod unreachable")]);
    writes[1]!.resolve({ readOnly: false, children: [node(second), node(third), node(deck)] });
    await waitFor(() => {
      expect(order()).toEqual(["Kana", "Verbs", "Kanji N5"]);
    });
  });

  it("leaves an edit the list no longer allows to the pod's tree", async () => {
    const editDeckTree = vi.fn(async () => ({
      readOnly: false,
      children: [node(second), node(deck)],
    }));
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, second]),
      editDeckTree,
    });
    const { queryClient } = renderContainer(useCases);
    await screen.findByRole("link", { name: "Kana" });
    fireEvent.click(screen.getByRole("button", { name: "Actions for Kanji N5" }));
    // Changed meanwhile, before the screen shows it.
    queryClient.setQueryData(treeKey, { readOnly: false, children: [node(second)] });
    fireEvent.click(screen.getByRole("menuitem", { name: "Move down" }));
    await waitFor(() => {
      expect(editDeckTree).toHaveBeenCalledOnce();
    });
    await waitFor(() => {
      expect(order()).toEqual(["Kana", "Kanji N5"]);
    });
  });

  it("makes a new group, then names it, in that order", async () => {
    const { editDeckTree, writes } = deferredEdits();
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, second]),
      editDeckTree,
    });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Kana" });
    choose("Kana", "Group with the one above");
    expect(useCases.newDeckGroup).toHaveBeenCalledWith(instance.url, { en: "New group" });
    const field = await screen.findByRole("textbox", { name: "Group name" });
    expect(field).toHaveFocus();
    fireEvent.input(field, { target: { value: "Japanese" } });
    fireEvent.submit(field.closest("form")!);
    expect(await screen.findByRole("button", { name: "Japanese 2 decks" })).toBeInTheDocument();
    expect(editDeckTree).toHaveBeenCalledOnce();
    expect(writes[0]!.edit.kind).toBe("combine");

    const groupOf = (title: string): DeckTree => ({
      readOnly: false,
      children: [
        {
          kind: "group",
          group: { url: `${instance.url}catalog.ttl#group-fake`, title: { en: title } },
          children: [node(deck), node(second)],
        },
      ],
    });
    writes[0]!.resolve(groupOf("New group"));
    await waitFor(() => {
      expect(editDeckTree).toHaveBeenCalledTimes(2);
    });
    expect(writes[1]!.edit).toEqual({
      kind: "rename",
      group: `${instance.url}catalog.ttl#group-fake`,
      title: { en: "Japanese" },
    });
    expect(screen.getByRole("button", { name: "Japanese 2 decks" })).toBeInTheDocument();
    writes[1]!.resolve(groupOf("Japanese"));
    await waitFor(() => {
      expect(statusTexts()).toEqual(['Renamed the group to "Japanese".']);
    });
  });

  it("keeps the last edit's tree over a read the pod answered before it was written", async () => {
    const { editDeckTree, writes } = deferredEdits();
    const groupOf = (title: string): DeckTree => ({
      readOnly: false,
      children: [
        {
          kind: "group",
          group: { url: `${instance.url}catalog.ttl#group-fake`, title: { en: title } },
          children: [node(deck), node(second)],
        },
      ],
    });
    // The first read at once; the next, as the test answers it.
    const later: ((tree: DeckTree) => void)[] = [];
    const listDeckTree = vi
      .fn<UseCases["listDeckTree"]>()
      .mockResolvedValueOnce({ readOnly: false, children: [node(deck), node(second)] })
      .mockImplementation(() => new Promise((resolve) => later.push(resolve)));
    const { queryClient } = renderContainer(makeUseCasesFake({ listDeckTree, editDeckTree }));
    await screen.findByRole("link", { name: "Kana" });
    choose("Kana", "Group with the one above");
    const field = await screen.findByRole("textbox", { name: "Group name" });
    fireEvent.input(field, { target: { value: "Japanese" } });
    fireEvent.submit(field.closest("form")!);
    await screen.findByRole("button", { name: "Japanese 2 decks" });
    writes[0]!.resolve(groupOf("New group"));
    await waitFor(() => {
      expect(editDeckTree).toHaveBeenCalledTimes(2);
    });

    // Another screen of the arrangement opens: the pod answers it before the rename is written.
    const read = queryClient.refetchQueries({ queryKey: treeKey });
    expect(later).toHaveLength(1);
    writes[1]!.resolve(groupOf("Japanese"));
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0);
    });
    later[0]!(groupOf("New group"));
    await read;
    expect(queryClient.getQueryData(treeKey)).toEqual(groupOf("Japanese"));
    expect(screen.getByRole("button", { name: "Japanese 2 decks" })).toBeInTheDocument();
  });

  it("folds groups as this device remembers, forgetting those gone", async () => {
    const useCases = makeUseCasesFake({ listDeckTree: vi.fn(async () => grouped) });
    rememberCollapsed(instance.url, [groupUrl, `${instance.url}catalog.ttl#group-gone`], useCases);
    renderContainer(useCases);
    const toggle = await screen.findByRole("button", { name: "Japanese 1 deck" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(collapsedGroups(instance.url, useCases)).toEqual([]);
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(collapsedGroups(instance.url, useCases)).toEqual([groupUrl]);
  });

  it("opens a group folded shut as something is moved into it", async () => {
    const useCases = makeUseCasesFake({ listDeckTree: vi.fn(async () => grouped) });
    rememberCollapsed(instance.url, [groupUrl], useCases);
    renderContainer(useCases);
    fireEvent.click(await screen.findByRole("button", { name: `Actions for ${second.title.en}` }));
    fireEvent.click(
      within(screen.getByRole("group", { name: "Move into" })).getByRole("menuitem", {
        name: "Japanese",
      }),
    );
    expect(await screen.findByRole("button", { name: "Japanese 2 decks" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(collapsedGroups(instance.url, useCases)).toEqual([]);
  });

  it("forgets a deleted group's folding", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    const useCases = makeUseCasesFake({
      listDeckTree: vi.fn(async () => grouped),
      editDeckTree: vi.fn(async () => flat),
    });
    renderContainer(useCases);
    fireEvent.click(await screen.findByRole("button", { name: "Japanese 1 deck" }));
    choose("Japanese", "Delete group");
    // Once its header has folded away.
    fireEvent.animationEnd(document.querySelector(".deck-group.leaving")!, {
      animationName: "group-leave",
    });
    expect(collapsedGroups(instance.url, useCases)).toEqual([]);
    await waitFor(() => {
      expect(useCases.editDeckTree).toHaveBeenCalledWith(instance.url, {
        kind: "removeGroup",
        group: groupUrl,
      });
    });
    expect(
      within(document.querySelector(".deck-tree")!).queryByRole("button", { name: /Japanese/ }),
    ).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe("DeckListContainer, renaming and deleting decks", () => {
  it("links a deck's preferences in this instance from its menu", async () => {
    renderContainer(makeUseCasesFake({ listDecks: vi.fn(async () => [deck]) }));
    fireEvent.click(await screen.findByRole("button", { name: "Actions for Kanji N5" }));
    expect(screen.getByRole("menuitem", { name: "Preferences" })).toHaveAttribute(
      "href",
      routeToHash({ screen: "deckPreferences", instanceUrl: instance.url, deckUrl: deck.url }),
    );
  });

  it("shows a deck's new name at once, wherever it is, and reads the decks afresh once it is written", async () => {
    let written: (renamed: Deck) => void = () => undefined;
    const renamed = { ...deck, title: { en: "Kanji N4" } };
    const listDeckTree = vi.fn(async () => grouped);
    const useCases = makeUseCasesFake({
      listDeckTree,
      renameDeck: vi.fn(() => new Promise<Deck>((resolve) => (written = resolve))),
    });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Kana" });
    choose("Kanji N5", "Rename");
    const field = screen.getByRole("textbox", { name: "Deck name" });
    fireEvent.input(field, { target: { value: "Kanji N4" } });
    fireEvent.submit(field.closest("form")!);
    await waitFor(() => {
      expect(order()).toEqual(["Kanji N4", "Kana"]);
    });
    await waitFor(() => {
      expect(useCases.renameDeck).toHaveBeenCalledWith(deck, { en: "Kanji N4" });
    });
    expect(statusTexts()).toEqual(['Renamed the deck to "Kanji N4".']);
    listDeckTree.mockResolvedValue({
      readOnly: false,
      children: [
        {
          kind: "group",
          group: { url: groupUrl, title: { en: "Japanese" } },
          children: [node(renamed)],
        },
        node(second),
      ],
    });
    written(renamed);
    await waitFor(() => {
      expect(listDeckTree).toHaveBeenCalledTimes(2);
    });
    expect(order()).toEqual(["Kanji N4", "Kana"]);
  });

  it("takes a deck's new name back, and says why, when it cannot be written", async () => {
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, second]),
      renameDeck: vi.fn(async () => {
        throw new Error("pod unreachable");
      }),
    });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Kana" });
    choose("Kana", "Rename");
    const field = screen.getByRole("textbox", { name: "Deck name" });
    fireEvent.input(field, { target: { value: "Hiragana" } });
    fireEvent.submit(field.closest("form")!);
    await waitFor(() => {
      expect(alertTexts()).toEqual([expect.stringContaining("pod unreachable")]);
    });
    await waitFor(() => {
      expect(order()).toEqual(["Kanji N5", "Kana"]);
    });
    expect(useCases.listDeckTree).toHaveBeenCalledTimes(2);
  });

  it("deletes a deck once confirmed, its row going once the decks are read afresh", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    const listDecks = vi.fn(async () => [deck, second]);
    const useCases = makeUseCasesFake({ listDecks });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Kana" });
    listDecks.mockResolvedValue([second]);
    choose("Kanji N5", "Delete deck");
    await waitFor(() => {
      expect(order()).toEqual(["Kana"]);
    });
    expect(useCases.removeDeck).toHaveBeenCalledWith(deck);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Actions for Kana" })).toHaveFocus();
    });
    expect(statusTexts()).toEqual(['Deleted the deck "Kanji N5".']);
    vi.unstubAllGlobals();
  });

  it("deletes a deck only once an edit before it is written, the catalog being written by both", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    const { editDeckTree, writes } = deferredEdits();
    const third: Deck = {
      ...deck,
      id: "deck-3",
      url: `${instance.url}catalog.ttl#deck-3`,
      title: { en: "Verbs" },
    };
    const listDecks = vi.fn(async () => [deck, second, third]);
    const useCases = makeUseCasesFake({ listDecks, editDeckTree });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Verbs" });
    moveDown("Kanji N5");
    choose("Verbs", "Delete deck");
    await waitFor(() => {
      expect(editDeckTree).toHaveBeenCalledOnce();
    });
    expect(useCases.removeDeck).not.toHaveBeenCalled();
    listDecks.mockResolvedValue([second, deck]);
    writes[0]!.resolve({ readOnly: false, children: [node(second), node(deck), node(third)] });
    await waitFor(() => {
      expect(order()).toEqual(["Kana", "Kanji N5"]);
    });
    expect(useCases.removeDeck).toHaveBeenCalledWith(third);
    vi.unstubAllGlobals();
  });

  it("leaves the arrangement to an edit waiting behind a rename, the decks' other queries read afresh", async () => {
    const { editDeckTree, writes } = deferredEdits();
    let written: (renamed: Deck) => void = () => undefined;
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, second]),
      editDeckTree,
      renameDeck: vi.fn(() => new Promise<Deck>((resolve) => (written = resolve))),
    });
    const other = ["decks", instance.url, "other"];
    const { queryClient } = renderContainer(useCases, (client) => client.setQueryData(other, 1));
    await screen.findByRole("link", { name: "Kana" });
    choose("Kanji N5", "Rename");
    const field = screen.getByRole("textbox", { name: "Deck name" });
    fireEvent.input(field, { target: { value: "Kanji N4" } });
    fireEvent.submit(field.closest("form")!);
    await screen.findByRole("link", { name: "Kanji N4" });
    moveDown("Kanji N4");
    await waitFor(() => {
      expect(order()).toEqual(["Kana", "Kanji N4"]);
    });
    expect(useCases.renameDeck).toHaveBeenCalledOnce();
    expect(editDeckTree).not.toHaveBeenCalled();
    written({ ...deck, title: { en: "Kanji N4" } });
    await waitFor(() => {
      expect(editDeckTree).toHaveBeenCalledOnce();
    });
    expect(queryClient.getQueryState(other)!.isInvalidated).toBe(true);
    expect(useCases.listDeckTree).toHaveBeenCalledOnce();
    expect(order()).toEqual(["Kana", "Kanji N4"]);
    writes[0]!.resolve({
      readOnly: false,
      children: [node(second), node({ ...deck, title: { en: "Kanji N4" } })],
    });
    await waitFor(() => {
      expect(editDeckTree).toHaveBeenCalledOnce();
    });
    expect(useCases.listDeckTree).toHaveBeenCalledOnce();
  });

  it("leaves the arrangement to an edit waiting behind a rename, however long the instance's URL", async () => {
    // Its key's JSON is past the length the hash keeps (boundedQueryKeyHash).
    const long: Instance = { ...instance, url: `https://pod.example/${"a".repeat(16_400)}/` };
    const { editDeckTree, writes } = deferredEdits();
    let written: (renamed: Deck) => void = () => undefined;
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, second]),
      editDeckTree,
      renameDeck: vi.fn(() => new Promise<Deck>((resolve) => (written = resolve))),
    });
    const { queryClient } = renderContainer(useCases, undefined, undefined, long);
    await screen.findByRole("link", { name: "Kana" });
    expect(
      queryClient.getQueryCache().find({ queryKey: ["decks", long.url, "tree"] })!.queryHash,
    ).toMatch(/^#/);
    choose("Kanji N5", "Rename");
    const field = screen.getByRole("textbox", { name: "Deck name" });
    fireEvent.input(field, { target: { value: "Kanji N4" } });
    fireEvent.submit(field.closest("form")!);
    await screen.findByRole("link", { name: "Kanji N4" });
    moveDown("Kanji N4");
    written({ ...deck, title: { en: "Kanji N4" } });
    await waitFor(() => {
      expect(editDeckTree).toHaveBeenCalledOnce();
    });
    expect(useCases.listDeckTree).toHaveBeenCalledOnce();
    writes[0]!.resolve({
      readOnly: false,
      children: [node(second), node({ ...deck, title: { en: "Kanji N4" } })],
    });
    await waitFor(() => {
      expect(order()).toEqual(["Kana", "Kanji N4"]);
    });
    expect(useCases.listDeckTree).toHaveBeenCalledOnce();
  });

  it("keeps a deck's new name on screen when an edit before it fails, and only the name goes back when it does", async () => {
    const { editDeckTree, writes } = deferredEdits();
    let refused: (error: Error) => void = () => undefined;
    const useCases = makeUseCasesFake({
      listDecks: vi.fn(async () => [deck, second]),
      editDeckTree,
      renameDeck: vi.fn(() => new Promise<Deck>((_, reject) => (refused = reject))),
    });
    renderContainer(useCases);
    await screen.findByRole("link", { name: "Kana" });
    moveDown("Kanji N5");
    choose("Kana", "Rename");
    const field = screen.getByRole("textbox", { name: "Deck name" });
    fireEvent.input(field, { target: { value: "Hiragana" } });
    fireEvent.submit(field.closest("form")!);
    await waitFor(() => {
      expect(order()).toEqual(["Hiragana", "Kanji N5"]);
    });
    writes[0]!.reject(new Error("pod unreachable"));
    await waitFor(() => {
      expect(useCases.renameDeck).toHaveBeenCalledOnce();
    });
    // The rename behind it brings the list afresh: till then, both stay.
    expect(order()).toEqual(["Hiragana", "Kanji N5"]);
    expect(useCases.listDeckTree).toHaveBeenCalledOnce();
    refused(new Error("pod unreachable"));
    await waitFor(() => {
      expect(useCases.listDeckTree).toHaveBeenCalledTimes(2);
    });
    expect(order()).toEqual(["Kanji N5", "Kana"]);
  });

  it("keeps a deck, and says why, when it cannot be deleted; the next try clears that", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    const removeDeck = vi.fn(async () => {
      throw new Error("pod unreachable");
    });
    const { queryClient } = renderContainer(
      makeUseCasesFake({ listDecks: vi.fn(async () => [deck, second]), removeDeck }),
    );
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    await screen.findByRole("link", { name: "Kana" });
    choose("Kanji N5", "Delete deck");
    await waitFor(() => {
      expect(alertTexts()).toEqual([expect.stringContaining("pod unreachable")]);
    });
    // A removal stopped part-way may have taken the deck's cards already.
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.cards(deck.cardsDocumentUrl) });
    expect(invalidate).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: queryKeys.allDecks() }),
    );
    expect(order()).toEqual(["Kanji N5", "Kana"]);
    expect(statusTexts()).toEqual([]);
    removeDeck.mockImplementation(() => new Promise<never>(() => undefined));
    // Deleting it is offered again once the try is through.
    fireEvent.click(screen.getByRole("button", { name: "Actions for Kanji N5" }));
    await waitFor(() => {
      expect(screen.getByRole("menuitem", { name: "Delete deck" })).not.toHaveAttribute(
        "aria-disabled",
      );
    });
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete deck" }));
    await waitFor(() => {
      expect(alertTexts()).toEqual([]);
    });
    vi.unstubAllGlobals();
  });
});
