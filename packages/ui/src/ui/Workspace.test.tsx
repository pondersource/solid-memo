// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/preact";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Workspace } from "./Workspace";
import type { Course } from "@solid-memo/application/courses";
import { statusTexts } from "../test/liveRegions";
import type { UseCases } from "@solid-memo/application/useCases";
import {
  CARD_FORMAT_VERSION,
  DECK_FORMAT_VERSION,
  type Card,
  type Deck,
} from "@solid-memo/domain/deck";
import type { LangText } from "@solid-memo/domain/langText";
import type { LibraryUpgradePlan } from "@solid-memo/domain/libraryUpgrade";
import { withCardLanguage } from "@solid-memo/domain/deckCardLanguage";
import { DEFAULT_PREFERENCES, PREFERENCES_FORMAT_VERSION } from "@solid-memo/domain/preferences";
import { REVIEW_STATE_FORMAT_VERSION } from "@solid-memo/domain/review";
import { GUEST_INSTANCE_URL, GUEST_ORIGIN } from "@solid-memo/domain/guest";
import type { Instance } from "@solid-memo/domain/instance";
import type { Session } from "@solid-memo/domain/session";
import type { Storage } from "@solid-memo/domain/storage";
import type { ValidationReport } from "@solid-memo/domain/validation";
import { makeUseCasesFake } from "../test/useCasesFake";
import { deckProgressOf, todayFiguresFrom } from "../test/fakes/statistics";
import { QUEUE_DEFAULTS } from "../test/fakes/study";
import { routeToHash, statisticsHref, type RouteRef } from "./router";
import { queryKeys } from "./queryKeys";
import { CARDS_PER_PAGE } from "./BrowserScreen";
import { type Banner, MastheadActions } from "./MastheadActions";
import { firstRelease } from "@solid-memo/domain/testing/libraryDeck";
import { librarySeriesUrlOf } from "@solid-memo/domain/libraryLayout";
import {
  CH1,
  CH2,
  courseCards,
  courseDeck,
  courseLibraryDeck,
  courseOutline,
  makeCourse,
  makeSteplessCourse,
} from "../test/course";

const session: Session = { webId: "https://alice.example/profile/card#me" };
const storageA: Storage = { url: "https://pod.example/", source: "profile" };
const storageB: Storage = { url: "https://backup.example/", source: "profile" };
const instanceA: Instance = {
  url: "https://pod.example/solid-memo/a/",
  name: "Deck set A",
};
const instanceB: Instance = {
  url: "https://pod.example/solid-memo/b/",
  name: "Deck set B",
};

function makeUseCases(overrides: Partial<UseCases> = {}): UseCases {
  return makeUseCasesFake({
    listStorages: vi.fn(async () => [storageA, storageB]),
    addManualStorage: vi.fn(async () => storageA),
    createInstance: vi.fn(async () => instanceA),
    attachInstanceByUrl: vi.fn(async () => instanceB),
    ...overrides,
  });
}

function renderWorkspace(
  useCases: UseCases,
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  return render(
    <QueryClientProvider client={queryClient}>
      <Workspace useCases={useCases} session={session} banner={testBanner} />
    </QueryClientProvider>,
  );
}

/** The masthead's end, as the app shell shows it: the instance's links and its menu. */
const testBanner: Banner = (nav) => <MastheadActions nav={nav} />;

/** Opens the masthead's menu, as a press on Menu does. */
async function openMenu() {
  fireEvent.click(await screen.findByRole("button", { name: "Menu" }));
}

/** Follows an item of the masthead's menu. */
async function followMenu(name: string) {
  await openMenu();
  fireEvent.click(screen.getByRole("menuitem", { name }));
}

/** The masthead's menu names the open instance, `name`, over its items; the menu is left closed. */
async function expectInstance(name: string) {
  await openMenu();
  expect(screen.getByRole("group", { name })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Menu" }));
}

describe("Workspace", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", window.location.pathname);
  });

  describe("the instance check", () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Kanji N5" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 3,
      authors: [],
    };
    const invalid = {
      instanceUrl: instanceA.url,
      violationCount: 1,
      conforms: false,
      documents: [
        {
          url: `${instanceA.url}catalog.ttl`,
          status: "checked" as const,
          subjects: [
            {
              url: deck.url,
              status: "checked" as const,
              shape: "deck" as const,
              version: 3,
              violations: [
                {
                  path: "http://purl.org/dc/terms/description",
                  message: { en: "Less than 1 values" },
                  severity: "violation" as const,
                  constraint: "MinCount",
                },
              ],
            },
          ],
        },
      ],
    };
    const withPolicy = (invalidDataPolicy: "block-instance" | "block-subject" | "warn-only") =>
      vi.fn(async () => ({ ...DEFAULT_PREFERENCES, invalidDataPolicy }));

    it("waits for the check, then blocks an instance with invalid data, leaving that data as it is", async () => {
      const pending: ((report: typeof invalid) => void)[] = [];
      const useCases = makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
        getPreferences: withPolicy("block-instance"),
        validateInstance: vi.fn(() => new Promise<typeof invalid>((r) => pending.push(r))),
      });
      renderWorkspace(useCases);
      expect(await screen.findByText("Checking this instance's data…")).toBeInTheDocument();
      await waitFor(() => {
        expect(pending.length).toBeGreaterThan(0);
      });
      pending.forEach((resolve) => resolve(invalid));
      const notice = await screen.findByRole("region", { name: "Data check" });
      expect(notice).toHaveTextContent(
        "Solid Memo will not use this instance until that data is fixed.",
      );
      expect(notice).toHaveTextContent(
        "Solid Memo leaves this data as it is: it must be fixed outside the app, with another tool.",
      );
      expect(screen.queryByText("Kanji N5")).toBeNull();
      expect(within(notice).queryByRole("button")).toBeNull();
      fireEvent.click(within(notice).getByText("The problems, document by document"));
      expect(notice).toHaveTextContent("Less than 1 values");
    });

    it("keeps the preferences reachable while an instance is blocked", async () => {
      window.history.replaceState(
        null,
        "",
        routeToHash({ screen: "preferences", instanceUrl: instanceA.url }),
      );
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          getPreferences: withPolicy("block-instance"),
          validateInstance: vi.fn(async () => invalid),
        }),
      );
      expect(await screen.findByRole("heading", { name: "Study preferences" })).toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Data check" })).toBeInTheDocument();
    });

    it("keeps the palette editor reachable while an instance is blocked", async () => {
      window.history.replaceState(
        null,
        "",
        routeToHash({ screen: "palette", instanceUrl: instanceA.url }),
      );
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          getPreferences: withPolicy("block-instance"),
          validateInstance: vi.fn(async () => invalid),
        }),
      );
      expect(await screen.findByRole("heading", { name: "Design a palette" })).toBeInTheDocument();
      fireEvent.input(screen.getByLabelText("Name"), { target: { value: "Mine" } });
      fireEvent.click(screen.getByRole("button", { name: "Save and use" }));
      // Saved, it goes back to the preferences.
      expect(await screen.findByRole("heading", { name: "Study preferences" })).toBeInTheDocument();
    });

    it("sets aside the decks with invalid data, keeping the rest", async () => {
      const other = {
        ...deck,
        id: "deck-2",
        url: `${instanceA.url}catalog.ttl#deck-2`,
        title: { en: "Capitals" },
        cardsDocumentUrl: `${instanceA.url}decks/deck-2.ttl`,
        reviewsDocumentUrl: `${instanceA.url}reviews/deck-2.ttl`,
      };
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck, other]),
          getPreferences: withPolicy("block-subject"),
          validateInstance: vi.fn(async () => invalid),
        }),
      );
      const notice = await screen.findByRole("region", { name: "Data check" });
      await waitFor(() => {
        expect(notice).toHaveTextContent(
          "Kanji N5 is set aside until its data is fixed; the rest keeps working.",
        );
      });
      expect(await screen.findByText("Set aside: its data needs fixing")).toBeInTheDocument();
      expect(screen.getByText("Capitals")).toBeInTheDocument();
    });

    it("sets invalid data aside by default, when the preferences state no policy", async () => {
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          validateInstance: vi.fn(async () => invalid),
        }),
      );
      const notice = await screen.findByRole("region", { name: "Data check" });
      await waitFor(() => {
        expect(notice).toHaveTextContent(
          "Kanji N5 is set aside until its data is fixed; the rest keeps working.",
        );
      });
      expect(await screen.findByText("Set aside: its data needs fixing")).toBeInTheDocument();
    });

    it("waits for the check while the preferences are read, as a user who blocks the instance would", async () => {
      const answers: ((preferences: typeof DEFAULT_PREFERENCES) => void)[] = [];
      const pending: ((report: typeof invalid) => void)[] = [];
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          getPreferences: vi.fn(
            () => new Promise<typeof DEFAULT_PREFERENCES>((resolve) => answers.push(resolve)),
          ),
          validateInstance: vi.fn(() => new Promise<typeof invalid>((r) => pending.push(r))),
        }),
      );
      expect(await screen.findByText("Checking this instance's data…")).toBeInTheDocument();
      await waitFor(() => {
        expect(answers.length).toBeGreaterThan(0);
      });
      answers.forEach((answer) => answer(DEFAULT_PREFERENCES));
      expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
      expect(screen.queryByText("Checking this instance's data…")).toBeNull();
      pending.forEach((resolve) => resolve(invalid));
    });

    it("blocks nothing over what another app wrote, whose problems the check reports as warnings", async () => {
      const foreign = {
        instanceUrl: instanceA.url,
        violationCount: 0,
        conforms: true,
        documents: [
          {
            url: `${instanceA.url}catalog.ttl`,
            status: "checked" as const,
            subjects: [
              {
                url: `${instanceA.url}catalog.ttl#theirs`,
                status: "profiled" as const,
                violations: [
                  {
                    message: { en: "Less than 1 values" },
                    severity: "warning" as const,
                    constraint: "MinCount",
                    profile: "dcat-ap" as const,
                  },
                ],
                foreign: true as const,
              },
            ],
          },
        ],
      };
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          getPreferences: withPolicy("block-instance"),
          validateInstance: vi.fn(async () => foreign),
        }),
      );
      expect(await screen.findByText("Kanji N5")).toBeInTheDocument();
      expect(screen.queryByRole("region", { name: "Data check" })).toBeNull();
    });

    it("keeps the deck list from being rearranged while the catalog or a deck group is set aside", async () => {
      const catalog = {
        ...invalid,
        documents: [
          {
            ...invalid.documents[0],
            subjects: [
              {
                ...invalid.documents[0].subjects[0],
                url: `${instanceA.url}catalog.ttl#catalog`,
                shape: "catalog" as const,
                version: 1,
              },
            ],
          },
        ],
      };
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          validateInstance: vi.fn(async () => catalog),
        }),
      );
      const notice = await screen.findByRole("region", { name: "Data check" });
      await waitFor(() => {
        expect(notice).toHaveTextContent(
          "The rest keeps working. The deck list cannot be rearranged until its arrangement is fixed.",
        );
      });
      expect(
        await screen.findByText(
          "The arrangement of these decks has invalid data, so they cannot be rearranged until it is fixed.",
        ),
      ).toBeInTheDocument();
      expect(screen.getByText("Kanji N5")).toBeInTheDocument();
      expect(screen.queryByText("Set aside: its data needs fixing")).toBeNull();
    });

    it("says a set-aside deck is set aside when it is opened", async () => {
      window.history.replaceState(
        null,
        "",
        routeToHash({ screen: "browser", instanceUrl: instanceA.url, deckUrl: deck.url }),
      );
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          getPreferences: withPolicy("block-subject"),
          validateInstance: vi.fn(async () => invalid),
        }),
      );
      expect(await screen.findByText(/This deck is set aside/)).toBeInTheDocument();
    });

    it("holds a deck's pages under the default policy until the check says whether the deck is set aside", async () => {
      window.history.replaceState(
        null,
        "",
        routeToHash({ screen: "browser", instanceUrl: instanceA.url, deckUrl: deck.url }),
      );
      const pending: ((report: typeof invalid) => void)[] = [];
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          validateInstance: vi.fn(() => new Promise<typeof invalid>((r) => pending.push(r))),
        }),
      );
      await waitFor(() => {
        expect(pending.length).toBeGreaterThan(0);
      });
      expect(await screen.findByText("Checking this instance's data…")).toBeInTheDocument();
      pending.forEach((resolve) =>
        resolve({ ...invalid, violationCount: 0, conforms: true, documents: [] }),
      );
      await waitFor(() => {
        expect(screen.queryByText("Checking this instance's data…")).toBeNull();
      });
      expect(screen.queryByText(/This deck is set aside/)).toBeNull();
    });

    it("only warns under the warn-only policy, and says so when nothing is set aside", async () => {
      const policy = withPolicy("warn-only");
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          getPreferences: policy,
          validateInstance: vi.fn(async () => invalid),
        }),
      );
      expect(await screen.findByRole("region", { name: "Data check" })).toHaveTextContent(
        "Solid Memo keeps working with it.",
      );
      expect(await screen.findByText("Kanji N5")).toBeInTheDocument();
    });

    it("says the rest keeps working when invalid data belongs to no deck", async () => {
      const elsewhere = {
        ...invalid,
        documents: [
          {
            ...invalid.documents[0],
            subjects: [
              { ...invalid.documents[0].subjects[0], url: `${instanceA.url}catalog.ttl#catalog` },
            ],
          },
        ],
      };
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          getPreferences: withPolicy("block-subject"),
          validateInstance: vi.fn(async () => elsewhere),
        }),
      );
      const notice = await screen.findByRole("region", { name: "Data check" });
      await waitFor(() => {
        expect(notice).toHaveTextContent("The rest keeps working.");
      });
    });

    const failedCheck = () =>
      vi.fn(async (): Promise<typeof invalid> => {
        throw new Error("shapes offline");
      });

    it("shows the deck list, with a warning, when the check itself fails", async () => {
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          validateInstance: failedCheck(),
        }),
      );
      expect((await screen.findByText("shapes offline")).closest(".warning")).toHaveTextContent(
        "Could not check this instance's data: Something went wrong. Try again, or reload the page. Details: shapes offline",
      );
      expect(await screen.findByText("Kanji N5")).toBeInTheDocument();
    });

    it("holds a deck's pages under the default policy when the check fails, its warning saying why", async () => {
      window.history.replaceState(
        null,
        "",
        routeToHash({ screen: "browser", instanceUrl: instanceA.url, deckUrl: deck.url }),
      );
      const listCards = vi.fn(async () => []);
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          listCards,
          validateInstance: failedCheck(),
        }),
      );
      expect(await screen.findByText(/Could not check this instance's data/)).toBeInTheDocument();
      expect(screen.queryByText("Checking this instance's data…")).toBeNull();
      // The way on: "Warn only" in Preferences, always reachable.
      const held = screen.getByText(/To use the data unchecked, choose “Warn only”/);
      expect(within(held).getByRole("link", { name: "Preferences" })).toHaveAttribute(
        "href",
        routeToHash({ screen: "preferences", instanceUrl: instanceA.url }),
      );
      // The deck's page, were it shown, would read its cards on the next turns.
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
      expect(screen.queryByText("No cards in this deck yet.")).toBeNull();
      expect(listCards).not.toHaveBeenCalled();
    });

    it("holds the instance under blocking the instance when the check fails", async () => {
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          getPreferences: withPolicy("block-instance"),
          validateInstance: failedCheck(),
        }),
      );
      expect(await screen.findByText(/Could not check this instance's data/)).toBeInTheDocument();
      expect(screen.queryByText("Checking this instance's data…")).toBeNull();
      expect(screen.queryByRole("heading", { name: "Decks" })).toBeNull();
    });

    it("only warns under warning only when the check fails, with no word on what is held", async () => {
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          getPreferences: withPolicy("warn-only"),
          validateInstance: failedCheck(),
        }),
      );
      expect(await screen.findByText(/Could not check this instance's data/)).toBeInTheDocument();
      expect(await screen.findByText("Kanji N5")).toBeInTheDocument();
      expect(screen.queryByText(/To use the data unchecked/)).toBeNull();
    });
  });

  it("shows a loading state while instances are being listed", () => {
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(() => new Promise<Instance[]>(() => {})),
      }),
    );
    expect(screen.getByText("Loading your Solid Memo instances…")).toBeInTheDocument();
  });

  it("shows an error when listing instances fails", async () => {
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => {
          throw new Error("indexes unreachable");
        }),
      }),
    );
    expect(await screen.findByText("indexes unreachable")).toBeInTheDocument();
  });

  it("keeps the instance open when reading the list again fails", async () => {
    let refused = false;
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => {
          if (refused) throw new Error("401 Unauthorized");
          return [instanceA];
        }),
      }),
      queryClient,
    );
    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();

    refused = true;
    await act(() => queryClient.refetchQueries({ queryKey: queryKeys.instances(session.webId) }));
    // The query tells the page on a timer of its own.
    await act(() => new Promise((resolve) => setTimeout(resolve)));

    expect(queryClient.getQueryState(queryKeys.instances(session.webId))?.status).toBe("error");
    expect(screen.getByRole("heading", { name: "Decks" })).toBeInTheDocument();
    expect(screen.queryByText("401 Unauthorized")).toBeNull();
    expect(window.location.hash).not.toContain("new-instance");
  });

  it("goes straight home with exactly one instance, naming it in the masthead's menu", async () => {
    renderWorkspace(makeUseCases({ listInstances: vi.fn(async () => [instanceA]) }));
    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
    await openMenu();
    const menu = within(screen.getByRole("group", { name: "Deck set A" }));
    expect(
      menu.getByRole("menuitem", { name: "Open in your Pod (opens in a new tab)" }),
    ).toHaveAttribute("href", instanceA.url);
  });

  it("reads the home screen's decks once, for the list and its counts", async () => {
    const useCases = makeUseCases({ listInstances: vi.fn(async () => [instanceA]) });
    renderWorkspace(useCases);
    await screen.findByRole("heading", { name: "Decks" });
    await waitFor(() => {
      expect(useCases.listDeckTree).toHaveBeenCalledOnce();
    });
    expect(useCases.listDecks).toHaveBeenCalledOnce();
  });

  it("reads the library's index beside the home screen's decks, not once they are in", async () => {
    let listed: (decks: Deck[]) => void = () => {};
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA]),
      listDecks: vi.fn(() => new Promise<Deck[]>((resolve) => (listed = resolve))),
      listLibraryDecks: vi.fn(async () => [courseLibraryDeck]),
      getCourseSummary: vi.fn(async () => ({ outline: courseOutline, answeredCardIds: [] })),
    });
    renderWorkspace(useCases);
    await waitFor(() => expect(useCases.listLibraryDecks).toHaveBeenCalledOnce());
    expect(useCases.getCourseSummary).not.toHaveBeenCalled();

    act(() => listed([courseDeck]));

    await screen.findByRole("complementary", { name: "Your courses" });
    expect(useCases.getCourseSummary).toHaveBeenCalledOnce();
    expect(useCases.getCourseSummary).toHaveBeenCalledWith(courseDeck);
    expect(useCases.listLibraryDecks).toHaveBeenCalledOnce();
  });

  it("reads the courses to continue while the instance is checked, once for the strip", async () => {
    let checked: () => void = () => {};
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA]),
      listDecks: vi.fn(async () => [courseDeck]),
      listLibraryDecks: vi.fn(async () => [courseLibraryDeck]),
      getCourseSummary: vi.fn(async () => ({ outline: courseOutline, answeredCardIds: [] })),
      getPreferences: vi.fn(async () => ({
        ...DEFAULT_PREFERENCES,
        invalidDataPolicy: "block-instance" as const,
      })),
      validateInstance: vi.fn(
        (instanceUrl: string) =>
          new Promise<ValidationReport>(
            (resolve) =>
              (checked = () =>
                resolve({ instanceUrl, violationCount: 0, conforms: true, documents: [] })),
          ),
      ),
    });
    renderWorkspace(useCases);

    await waitFor(() => expect(useCases.getCourseSummary).toHaveBeenCalledWith(courseDeck));
    expect(screen.queryByRole("heading", { name: "Decks" })).not.toBeInTheDocument();
    act(() => checked());

    await screen.findByRole("complementary", { name: "Your courses" });
    expect(useCases.getCourseSummary).toHaveBeenCalledOnce();
  });

  it("offers the instance picker with several instances, then opens one", async () => {
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA, instanceB]),
      }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Deck set B" }));
    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
    await expectInstance("Deck set B");
  });

  it("starts at the storage picker when no instances exist", async () => {
    renderWorkspace(makeUseCases());
    expect(await screen.findByRole("heading", { name: "Choose a storage" })).toBeInTheDocument();
  });

  it("shows a storage loading state", async () => {
    renderWorkspace(
      makeUseCases({
        listStorages: vi.fn(() => new Promise<Storage[]>(() => {})),
      }),
    );
    expect(await screen.findByText("Discovering storages…")).toBeInTheDocument();
  });

  it("shows an error when storage discovery fails", async () => {
    renderWorkspace(
      makeUseCases({
        listStorages: vi.fn(async () => {
          throw new Error("no storages");
        }),
      }),
    );
    expect(await screen.findByText("no storages")).toBeInTheDocument();
  });

  it("skips the storage picker when exactly one storage exists", async () => {
    renderWorkspace(makeUseCases({ listStorages: vi.fn(async () => [storageA]) }));
    expect(
      await screen.findByRole("heading", { name: "New Solid Memo instance" }),
    ).toBeInTheDocument();
  });

  it("selects a storage and creates an instance there", async () => {
    const useCases = makeUseCases({
      listInstances: vi
        .fn<() => Promise<Instance[]>>()
        .mockResolvedValueOnce([])
        .mockResolvedValue([instanceA]),
    });
    renderWorkspace(useCases);

    fireEvent.click(await screen.findByRole("button", { name: "https://pod.example/" }));
    fireEvent.input(await screen.findByLabelText("Name"), {
      target: { value: "Deck set A" },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Create instance" }).closest("form")!);

    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
    await expectInstance("Deck set A");
    expect(useCases.createInstance).toHaveBeenCalledWith(session, {
      containerUrl: "https://pod.example/solid-memo/main/",
      name: "Deck set A",
      registrationTarget: "private",
    });
  });

  it("reads the library as an instance is created, not only once its empty deck list is in", async () => {
    const useCases = makeUseCases({
      listStorages: vi.fn(async () => [storageA]),
      listInstances: vi
        .fn<() => Promise<Instance[]>>()
        .mockResolvedValueOnce([])
        .mockResolvedValue([instanceA]),
      listDeckTree: vi.fn(() => new Promise<never>(() => undefined)),
    });
    renderWorkspace(useCases);

    fireEvent.input(await screen.findByLabelText("Name"), {
      target: { value: "Deck set A" },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Create instance" }).closest("form")!);

    await waitFor(() => expect(useCases.listLibraryDecks).toHaveBeenCalledOnce());
    expect(screen.queryByRole("heading", { name: "Decks" })).not.toBeInTheDocument();
  });

  it("adds a manual storage and continues to the creator", async () => {
    const manual: Storage = { url: "https://other.example/", source: "manual" };
    const useCases = makeUseCases({ addManualStorage: vi.fn(async () => manual) });
    renderWorkspace(useCases);

    fireEvent.input(await screen.findByLabelText("Storage URL"), {
      target: { value: "https://other.example/" },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Use this storage" }).closest("form")!);

    expect(
      await screen.findByRole("heading", { name: "New Solid Memo instance" }),
    ).toBeInTheDocument();
    expect(useCases.addManualStorage).toHaveBeenCalledWith("https://other.example/");
    expect(window.location.hash).toBe(
      routeToHash({ screen: "instanceCreator", storageUrl: manual.url, source: "manual" }),
    );
  });

  it("opens a link to the creator with a storage the picker does not offer at the picker", async () => {
    window.history.replaceState(
      null,
      "",
      routeToHash({
        screen: "instanceCreator",
        storageUrl: "https://attacker.example/open/",
        source: "profile",
      }),
    );
    const useCases = makeUseCases();
    renderWorkspace(useCases);

    expect(await screen.findByRole("heading", { name: "Choose a storage" })).toBeInTheDocument();
    expect(window.location.hash).toBe(routeToHash({ screen: "storagePicker" }));
    expect(screen.queryByText("https://attacker.example/open/")).not.toBeInTheDocument();
    expect(useCases.createInstance).not.toHaveBeenCalled();
  });

  it("opens a link to the creator with a storage the picker offers", async () => {
    window.history.replaceState(
      null,
      "",
      routeToHash({ screen: "instanceCreator", storageUrl: storageB.url, source: "profile" }),
    );
    renderWorkspace(makeUseCases());

    expect(
      await screen.findByRole("heading", { name: "New Solid Memo instance" }),
    ).toBeInTheDocument();
  });

  it("says why the creator cannot open when storage discovery fails", async () => {
    window.history.replaceState(
      null,
      "",
      routeToHash({ screen: "instanceCreator", storageUrl: storageA.url, source: "profile" }),
    );
    renderWorkspace(
      makeUseCases({
        listStorages: vi.fn(async () => {
          throw new Error("no storages");
        }),
      }),
    );

    expect(await screen.findByText("no storages")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "New Solid Memo instance" }),
    ).not.toBeInTheDocument();
  });

  it("shows a create error and stays on the creator", async () => {
    const useCases = makeUseCases({
      listStorages: vi.fn(async () => [storageA]),
      createInstance: vi.fn(async () => {
        throw new Error("registration refused");
      }),
    });
    renderWorkspace(useCases);

    fireEvent.input(await screen.findByLabelText("Name"), {
      target: { value: "X" },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Create instance" }).closest("form")!);
    expect(await screen.findByText("registration refused")).toBeInTheDocument();
  });

  it("navigates back from the creator to the instance picker", async () => {
    renderWorkspace(makeUseCases({ listStorages: vi.fn(async () => [storageA]) }));

    fireEvent.click(await screen.findByRole("link", { name: "Back" }));
    expect(
      await screen.findByRole("heading", {
        name: "Choose a Solid Memo instance",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("No instances are registered yet.")).toBeInTheDocument();
  });

  it("reaches the creator from the instance picker via the storage picker", async () => {
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA, instanceB]),
      }),
    );

    fireEvent.click(await screen.findByRole("link", { name: "New instance…" }));
    fireEvent.click(await screen.findByRole("button", { name: "https://pod.example/" }));
    expect(
      await screen.findByRole("heading", { name: "New Solid Memo instance" }),
    ).toBeInTheDocument();
  });

  it("attaches an instance by URL and opens it", async () => {
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA, instanceB]),
    });
    renderWorkspace(useCases);

    fireEvent.input(await screen.findByLabelText("Instance container URL"), {
      target: { value: "https://pod.example/solid-memo/b/" },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Attach" }).closest("form")!);

    await waitFor(() => {
      expect(useCases.attachInstanceByUrl).toHaveBeenCalledWith(
        session,
        "https://pod.example/solid-memo/b/",
        "private",
      );
    });
    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
    await expectInstance("Deck set B");
  });

  it("deletes an instance from the Switch instance view", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    let deleted = false;
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => (deleted ? [instanceA] : [instanceA, instanceB])),
      deleteInstance: vi.fn(async () => {
        deleted = true;
        return { keptFolder: null, keptReleases: false, keptDocuments: [] };
      }),
    });
    renderWorkspace(useCases);

    fireEvent.click(await screen.findByRole("button", { name: "Delete instance Deck set B" }));

    await waitFor(() => {
      expect(useCases.deleteInstance).toHaveBeenCalledWith(session, instanceB);
    });
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Deck set B" })).not.toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Deck set A" })).toBeInTheDocument();
  });

  it("removes an instance on another server from the list, offers no delete there, and forgets what was read of it", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    const elsewhere: Instance = { url: "https://bob.example/shared/", name: "Shared" };
    let detached = false;
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => (detached ? [instanceA] : [instanceA, elsewhere])),
      detachInstance: vi.fn(async () => {
        detached = true;
      }),
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(queryKeys.decks(elsewhere.url), []);
    queryClient.setQueryData(queryKeys.palettes(elsewhere.url), []);
    queryClient.setQueryData(queryKeys.palettes(instanceA.url), []);
    queryClient.setQueryData(queryKeys.connectedScreen(session.webId), {
      skipped: false,
      instances: [instanceA, elsewhere],
    });
    renderWorkspace(useCases, queryClient);

    expect(await screen.findByRole("button", { name: "Delete instance Deck set A" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Delete instance Shared" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Remove from my list: Shared" }));

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Shared" })).not.toBeInTheDocument();
    });
    expect(useCases.detachInstance).toHaveBeenCalledWith(session, elsewhere);
    expect(useCases.deleteInstance).not.toHaveBeenCalled();
    expect(queryClient.getQueryData(queryKeys.decks(elsewhere.url))).toBeUndefined();
    expect(queryClient.getQueryData(queryKeys.palettes(elsewhere.url))).toBeUndefined();
    expect(queryClient.getQueryData(queryKeys.palettes(instanceA.url))).toEqual([]);
    expect(queryClient.getQueryData(queryKeys.connectedScreen(session.webId))).toBeUndefined();
  });

  it("offers a guest their own instance only to delete, and any other to remove as well", async () => {
    const own: Instance = { url: GUEST_INSTANCE_URL, name: "My study" };
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [own, instanceB]),
      listStorages: vi.fn(async () => [{ url: GUEST_ORIGIN, source: "profile" as const }]),
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Workspace useCases={useCases} session={{ ...session, guest: true }} />
      </QueryClientProvider>,
    );

    expect(await screen.findByRole("button", { name: "Delete instance My study" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Remove from my list: My study" })).toBeNull();
    expect(screen.getByRole("button", { name: "Remove from my list: Deck set B" })).toBeVisible();
  });

  it("offers a logged-in user an instance registered at a guest address to remove", async () => {
    const stray: Instance = { url: GUEST_INSTANCE_URL, name: "Stray" };
    const useCases = makeUseCases({ listInstances: vi.fn(async () => [stray, instanceB]) });
    renderWorkspace(useCases);

    expect(await screen.findByRole("button", { name: "Remove from my list: Stray" })).toBeVisible();
  });

  it("reads the list again after a removal that failed in one index only, saying so", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    let detached = false;
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => (detached ? [instanceA] : [instanceA, instanceB])),
      detachInstance: vi.fn(async () => {
        detached = true;
        throw new Error("the public index refused");
      }),
    });
    renderWorkspace(useCases);

    fireEvent.click(await screen.findByRole("button", { name: "Remove from my list: Deck set B" }));

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Deck set B" })).not.toBeInTheDocument();
    });
    expect(screen.getByText("the public index refused")).toBeInTheDocument();
    expect(statusTexts()).toEqual([]);
  });

  it("says a removal succeeded although attaching one failed before it, whose error goes", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    let detached = false;
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => (detached ? [instanceA] : [instanceA, instanceB])),
      attachInstanceByUrl: vi.fn(async () => {
        throw new Error("not an instance");
      }),
      detachInstance: vi.fn(async () => {
        detached = true;
      }),
    });
    renderWorkspace(useCases);

    const remove = await screen.findByRole("button", { name: "Remove from my list: Deck set B" });
    fireEvent.input(screen.getByLabelText("Instance container URL"), {
      target: { value: "https://bob.example/nothing/" },
    });
    fireEvent.submit(screen.getByLabelText("Instance container URL").closest("form")!);
    expect(await screen.findByText("not an instance")).toBeInTheDocument();
    fireEvent.click(remove);

    await waitFor(() => {
      expect(statusTexts()).toEqual(['Removed the instance "Deck set B" from your list.']);
    });
    expect(screen.queryByText("not an instance")).not.toBeInTheDocument();
  });

  it("offers a retained module instance to delete without adding its identifier to storage choices", async () => {
    const retained: Instance = {
      url: "https://flashcards.storage.pondersource.invalid/kept/",
      name: "Earlier study",
    };
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA, retained]),
      isInOwnPod: vi.fn(async () => true),
    });
    renderWorkspace(useCases);
    expect(
      await screen.findByRole("button", { name: "Delete instance Earlier study" }),
    ).toBeVisible();
    expect(useCases.isInOwnPod).toHaveBeenCalledWith(retained.url);
    expect(screen.queryByText("Outside your Pod, so Solid Memo cannot delete it.")).toBeNull();
  });

  it("waits for retained module ownership before offering deletion, and reports a confirmed denial", async () => {
    const retained: Instance = {
      url: "https://flashcards.storage.pondersource.invalid/kept/",
      name: "Earlier study",
    };
    let decide: (own: boolean) => void = () => undefined;
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA, retained]),
      isInOwnPod: vi.fn(
        () =>
          new Promise<boolean>((resolve) => {
            decide = resolve;
          }),
      ),
    });
    renderWorkspace(useCases);
    await waitFor(() => expect(useCases.isInOwnPod).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Delete instance Earlier study" })).toBeNull();
    expect(screen.queryByText("Outside your Pod, so Solid Memo cannot delete it.")).toBeNull();
    decide(false);
    expect(
      await screen.findByText("Outside your Pod, so Solid Memo cannot delete it."),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Delete instance Earlier study" })).toBeNull();
  });

  it("says why an instance outside the user's Pod has no delete, once their storages are known", async () => {
    let storagesRead: (storages: Storage[]) => void = () => undefined;
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA, instanceB]),
      listStorages: vi.fn(
        () =>
          new Promise<Storage[]>((resolve) => {
            storagesRead = resolve;
          }),
      ),
    });
    renderWorkspace(useCases);
    const hint = "Outside your Pod, so Solid Memo cannot delete it.";

    await screen.findByRole("button", { name: "Remove from my list: Deck set B" });
    await waitFor(() => expect(useCases.listStorages).toHaveBeenCalled());
    expect(screen.queryByText(hint)).toBeNull();

    storagesRead([{ url: "https://nowhere.example/", source: "profile" }]);

    expect(await screen.findAllByText(hint)).toHaveLength(2);
  });

  it("offers no instance to delete while the storages cannot be read, and any to remove", async () => {
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA, instanceB]),
      listStorages: vi.fn(async () => {
        throw new Error("no storages");
      }),
    });
    renderWorkspace(useCases);

    expect(
      await screen.findByRole("button", { name: "Remove from my list: Deck set A" }),
    ).toBeVisible();
    await waitFor(() => expect(useCases.listStorages).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: /^Delete instance/ })).toBeNull();
  });

  it("clears a failed delete's error when the instance is removed from the list instead, and says a failed removal's", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA, instanceB]),
      deleteInstance: vi.fn(async () => {
        throw new Error("the delete was refused");
      }),
      detachInstance: vi.fn(async () => {
        throw new Error("the index is busy");
      }),
    });
    renderWorkspace(useCases);

    fireEvent.click(await screen.findByRole("button", { name: "Delete instance Deck set B" }));
    expect(await screen.findByText("the delete was refused")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove from my list: Deck set B" }));

    expect(await screen.findByText("the index is busy")).toBeInTheDocument();
    expect(screen.queryByText("the delete was refused")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Deck set B" })).toBeInTheDocument();
  });

  it("says when deleting an instance kept its folder, which holds another app's files", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    let deleted = false;
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => (deleted ? [instanceA] : [instanceA, instanceB])),
      deleteInstance: vi.fn(async () => {
        deleted = true;
        return { keptFolder: instanceB.url, keptReleases: false, keptDocuments: [] };
      }),
    });
    renderWorkspace(useCases);

    fireEvent.click(await screen.findByRole("button", { name: "Delete instance Deck set B" }));

    const notice = await screen.findByText(/Solid Memo deleted its own data and kept/);
    expect(notice).toHaveTextContent("another app put files there.");
    expect(
      within(notice).getByRole("link", { name: "the folder in your Pod (opens in a new tab)" }),
    ).toHaveAttribute("href", instanceB.url);
  });

  it("says when deleting an instance kept its folder for the releases published from it", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA, instanceB]),
      deleteInstance: vi.fn(async () => ({
        keptFolder: instanceB.url,
        keptReleases: true,
        keptDocuments: [`${instanceB.url}catalog.ttl`, `${instanceB.url}decks/a.ttl`],
      })),
    });
    renderWorkspace(useCases);

    fireEvent.click(await screen.findByRole("button", { name: "Delete instance Deck set B" }));

    const notice = await screen.findByText(/Solid Memo deleted its own data and kept/);
    expect(notice).toHaveTextContent(
      "the releases published from it are there, which others may be reading.",
    );
    expect(notice).toHaveTextContent(
      "2 documents were kept because they also hold other apps' data.",
    );
  });

  it("shows the error when deleting an instance fails", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA, instanceB]),
      deleteInstance: vi.fn(async () => {
        throw new Error("pod said no");
      }),
    });
    renderWorkspace(useCases);

    fireEvent.click(await screen.findByRole("button", { name: "Delete instance Deck set B" }));

    expect(await screen.findByText("pod said no")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Deck set B" })).toBeInTheDocument();
  });

  it("returns to the instance picker from home", async () => {
    renderWorkspace(makeUseCases({ listInstances: vi.fn(async () => [instanceA]) }));

    await followMenu("Switch instance");
    expect(
      await screen.findByRole("heading", {
        name: "Choose a Solid Memo instance",
      }),
    ).toBeInTheDocument();
  });

  it("stays on the instance, at its address, and reads it again once a format update is done", async () => {
    let outdated = true;
    const planMigration = vi.fn(async () => ({
      decks: [],
      deckCount: 0,
      cardCount: 0,
      languages: [],
      reviewCount: 0,
      preferencesOutdated: outdated,
      instanceOutdated: false,
      catalogMissing: false,
      oldestFormat: {
        deck: DECK_FORMAT_VERSION,
        card: CARD_FORMAT_VERSION,
        reviewState: REVIEW_STATE_FORMAT_VERSION,
        preferences: PREFERENCES_FORMAT_VERSION,
      },
    }));
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA]),
      planMigration,
      updateInstance: vi.fn(async () => {
        outdated = false;
        return {
          updated: [{ url: `${instanceA.url}preferences.ttl`, holds: "preferences" as const }],
          failed: [],
        };
      }),
    });
    renderWorkspace(useCases);
    fireEvent.click(await screen.findByRole("button", { name: "Update preferences" }));
    const decksRead = vi.mocked(useCases.listDecks).mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Start the update" }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "Format update" })).toBeNull());
    await waitFor(() => expect(planMigration).toHaveBeenCalledTimes(2));
    expect(vi.mocked(useCases.listDecks).mock.calls.length).toBeGreaterThan(decksRead);
    expect(planMigration).toHaveBeenLastCalledWith(instanceA.url);
    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
  });

  it("opens the preferences from home and navigates back", async () => {
    renderWorkspace(makeUseCases({ listInstances: vi.fn(async () => [instanceA]) }));

    await followMenu("Preferences");
    expect(await screen.findByRole("heading", { name: "Study preferences" })).toBeInTheDocument();

    const trail = within(screen.getByRole("navigation", { name: "Breadcrumb" }));
    fireEvent.click(trail.getByRole("link", { name: "Decks" }));
    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
  });

  it("offers in the preferences to remove the registrations earlier versions wrote, to a user and not to a guest", async () => {
    window.history.replaceState(
      null,
      "",
      routeToHash({ screen: "preferences", instanceUrl: instanceA.url }),
    );
    const old = vi.fn(async () => ({
      registrations: [{ dataClass: "card" as const, index: "private" as const }],
      unreadableIndexes: [],
    }));
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA]),
      oldRegistrations: old,
    });
    const view = renderWorkspace(useCases);
    expect(await screen.findByRole("region", { name: "Old registrations" })).toBeInTheDocument();
    expect(old).toHaveBeenCalledWith(session, instanceA);
    view.unmount();

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const guest = makeUseCases({ listInstances: vi.fn(async () => [instanceA]) });
    render(
      <QueryClientProvider client={queryClient}>
        <Workspace useCases={guest} session={{ ...session, guest: true }} />
      </QueryClientProvider>,
    );
    expect(await screen.findByRole("heading", { name: "Study preferences" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Old registrations" })).toBeNull();
    expect(guest.oldRegistrations).not.toHaveBeenCalled();
  });

  it("opens the statistics from the masthead", async () => {
    renderWorkspace(makeUseCases({ listInstances: vi.fn(async () => [instanceA]) }));
    // Disabled until the instance is read.
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Statistics" })).toHaveAttribute(
        "href",
        statisticsHref(instanceA.url),
      ),
    );
    fireEvent.click(screen.getByRole("link", { name: "Statistics" }));
    expect(await screen.findByRole("heading", { name: "Statistics" })).toBeInTheDocument();
    expect(
      await screen.findByText("No answers yet: the statistics begin with your next study session."),
    ).toBeInTheDocument();
  });

  it("opens the statistics straight from their address, before any deck is loaded", async () => {
    window.history.replaceState(null, "", statisticsHref(instanceA.url));
    renderWorkspace(makeUseCases({ listInstances: vi.fn(async () => [instanceA]) }));
    expect(await screen.findByRole("heading", { name: "Statistics" })).toBeInTheDocument();
  });

  it("keeps the statistics' range and tab in the URL, a change of either replacing the entry, and drops what it does not know", async () => {
    window.history.replaceState(null, "", `${statisticsHref(instanceA.url)}&range=7y&view=charts`);
    const useCases = makeUseCases({ listInstances: vi.fn(async () => [instanceA]) });
    renderWorkspace(useCases);
    await waitFor(() => expect(window.location.hash).toBe(statisticsHref(instanceA.url)));
    expect(
      await screen.findByRole("tab", { name: "Overview", selected: true }),
    ).toBeInTheDocument();
    const length = window.history.length;
    fireEvent.input(screen.getByRole("combobox", { name: "Range" }), { target: { value: "all" } });
    fireEvent.click(screen.getByRole("tab", { name: "Cards" }));
    await waitFor(() =>
      expect(window.location.hash).toBe(
        routeToHash({
          screen: "statistics",
          instanceUrl: instanceA.url,
          range: "all",
          view: "cards",
        }),
      ),
    );
    expect(window.history.length).toBe(length);
    expect(await screen.findByRole("tab", { name: "Cards", selected: true })).toBeInTheDocument();
    expect(useCases.getStatistics).toHaveBeenCalledWith(instanceA.url, expect.any(Date), {
      range: "all",
    });
  });

  it("crams a deck's leeches from its page, under the deck, back on the deck's page at the end", async () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Kana" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
    };
    const leech: Card = {
      id: "card-1",
      url: `${deck.cardsDocumentUrl}#card-1`,
      front: { "": "あ" },
      back: { "": "a" },
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
    };
    window.history.replaceState(
      null,
      "",
      routeToHash({ screen: "deckDetail", instanceUrl: instanceA.url, deckUrl: deck.url }),
    );
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA]),
      listDecks: vi.fn(async () => [deck]),
      getCardProgress: vi.fn(async () => ({
        today: "2026-09-21",
        decks: [
          deckProgressOf(deck, {
            hardest: { reviews: 6, cards: [{ card: leech, lapses: 4, reviews: 6, leech: true }] },
          }),
        ],
      })),
    });
    renderWorkspace(useCases);
    fireEvent.click(await screen.findByRole("link", { name: "Cram the leeches" }));
    expect(await screen.findByRole("heading", { name: "Cram: Kana" })).toBeInTheDocument();
    expect(window.location.hash).toBe(
      routeToHash({ screen: "cram", instanceUrl: instanceA.url, deckUrl: deck.url }),
    );
    const trail = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(
      within(trail)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Decks", "Kana", "Cram"]);
    await waitFor(() => expect(document.title).toBe("Cram – Kana – Solid Memo"));
    expect(screen.getByText("あ")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "End session" }));
    await waitFor(() =>
      expect(window.location.hash).toBe(
        routeToHash({ screen: "deckDetail", instanceUrl: instanceA.url, deckUrl: deck.url }),
      ),
    );
    expect(useCases.recordReview).not.toHaveBeenCalled();
  });

  it("begins a cram afresh when the route turns to another deck's", async () => {
    const deckOf = (id: string, title: string): Deck => ({
      id,
      url: `${instanceA.url}catalog.ttl#${id}`,
      title: { en: title },
      cardsDocumentUrl: `${instanceA.url}decks/${id}.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/${id}.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
    });
    const kana = deckOf("deck-1", "Kana");
    const kanji = deckOf("deck-2", "Kanji");
    const leechOf = (deck: Deck, front: string): Card => ({
      id: `${deck.id}-card`,
      url: `${deck.cardsDocumentUrl}#card`,
      front: { "": front },
      back: { "": "?" },
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
    });
    const leeches = { kana: leechOf(kana, "あ"), kanji: leechOf(kanji, "水") };
    window.history.replaceState(
      null,
      "",
      routeToHash({ screen: "cram", instanceUrl: instanceA.url, deckUrl: kana.url }),
    );
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [kana, kanji]),
        getCardProgress: vi.fn(async (_url: string, _now: Date, { deck }: { deck?: Deck }) => ({
          today: "2026-09-21",
          decks: (deck === undefined ? [kana, kanji] : [deck]).map((of) =>
            deckProgressOf(of, {
              hardest: {
                reviews: 6,
                cards: [
                  {
                    card: of === kana ? leeches.kana : leeches.kanji,
                    lapses: 4,
                    reviews: 6,
                    leech: true,
                  },
                ],
              },
            }),
          ),
        })),
      }),
    );
    expect(await screen.findByText("あ")).toBeInTheDocument();
    window.history.replaceState(
      null,
      "",
      routeToHash({ screen: "cram", instanceUrl: instanceA.url, deckUrl: kanji.url }),
    );
    fireEvent(window, new Event("hashchange"));
    expect(await screen.findByRole("heading", { name: "Cram: Kanji" })).toBeInTheDocument();
    expect(await screen.findByText("水")).toBeInTheDocument();
    expect(screen.queryByText("あ")).toBeNull();
    // And from a deck's to every deck's.
    window.history.replaceState(
      null,
      "",
      routeToHash({ screen: "cramAll", instanceUrl: instanceA.url }),
    );
    fireEvent(window, new Event("hashchange"));
    expect(await screen.findByText("Card 1 of 2")).toBeInTheDocument();
  });

  it("crams every deck's leeches from the statistics' memory tab, under the statistics, back on that tab at the end", async () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Kana" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
    };
    const leech: Card = {
      id: "card-1",
      url: `${deck.cardsDocumentUrl}#card-1`,
      front: { "": "あ" },
      back: { "": "a" },
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
    };
    const memory = routeToHash({
      screen: "statistics",
      instanceUrl: instanceA.url,
      view: "memory",
    });
    window.history.replaceState(null, "", memory);
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA]),
      listDecks: vi.fn(async () => [deck]),
      getCardProgress: vi.fn(async () => ({
        today: "2026-09-21",
        decks: [
          deckProgressOf(deck, {
            hardest: { reviews: 6, cards: [{ card: leech, lapses: 4, reviews: 6, leech: true }] },
          }),
        ],
      })),
    });
    renderWorkspace(useCases);
    fireEvent.click(await screen.findByRole("link", { name: "Cram the leeches" }));
    expect(await screen.findByRole("heading", { name: "Cram: Kana" })).toBeInTheDocument();
    expect(window.location.hash).toBe(
      routeToHash({ screen: "cramAll", instanceUrl: instanceA.url }),
    );
    const trail = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(
      within(trail)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual([
      routeToHash({ screen: "home", instanceUrl: instanceA.url }),
      memory,
      routeToHash({ screen: "cramAll", instanceUrl: instanceA.url }),
    ]);
    await waitFor(() => expect(document.title).toBe("Cram – Statistics – Solid Memo"));
    fireEvent.click(screen.getByRole("button", { name: "End session" }));
    await waitFor(() => expect(window.location.hash).toBe(memory));
  });

  it("crams every deck's leeches from the deck list's suggestion, under the deck list, back there celebrating a cram completed", async () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Kana" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
    };
    const leech: Card = {
      id: "card-1",
      url: `${deck.cardsDocumentUrl}#card-1`,
      front: { "": "あ" },
      back: { "": "a" },
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
    };
    const cram = routeToHash({ screen: "cramAll", instanceUrl: instanceA.url, from: "home" });
    const home = routeToHash({ screen: "home", instanceUrl: instanceA.url });
    window.history.replaceState(null, "", cram);
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA]),
      listDecks: vi.fn(async () => [deck]),
      getCardProgress: vi.fn(async () => ({
        today: "2026-09-21",
        decks: [
          deckProgressOf(deck, {
            hardest: { reviews: 6, cards: [{ card: leech, lapses: 4, reviews: 6, leech: true }] },
          }),
        ],
      })),
    });
    renderWorkspace(useCases);
    expect(await screen.findByRole("heading", { name: "Cram: Kana" })).toBeInTheDocument();
    const trail = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(
      within(trail)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual([home, cram]);
    // Left before its end, the cram is not completed.
    fireEvent.click(screen.getByRole("button", { name: "End session" }));
    await waitFor(() => expect(window.location.hash).toBe(home));
    expect(screen.queryByRole("complementary", { name: "Leeches crammed" })).toBeNull();
    window.history.replaceState(null, "", cram);
    fireEvent(window, new Event("hashchange"));
    fireEvent.click(await screen.findByRole("button", { name: "Reveal" }));
    fireEvent.click(screen.getByRole("button", { name: "4 — Good" }));
    expect(screen.getByText("Cram finished — nothing was recorded.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "End session" }));
    await waitFor(() => expect(window.location.hash).toBe(home));
    const done = await screen.findByRole("complementary", { name: "Leeches crammed" });
    expect(done).toHaveClass("just-done");
    expect(within(done).getByRole("link", { name: "Cram again" })).toHaveAttribute("href", cram);
  });

  it("opens a deck's statistics under the deck", async () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Kana" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
    };
    window.history.replaceState(
      null,
      "",
      routeToHash({
        screen: "deckStatistics",
        instanceUrl: instanceA.url,
        deckUrl: deck.url,
        view: "activity",
      }),
    );
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA]),
      listDecks: vi.fn(async () => [deck]),
    });
    renderWorkspace(useCases);
    expect(
      await screen.findByRole("tab", { name: "Activity", selected: true }),
    ).toBeInTheDocument();
    const trail = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(
      within(trail)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Decks", "Kana", "Statistics"]);
    await waitFor(() => expect(document.title).toBe("Statistics – Kana – Solid Memo"));
    expect(useCases.getStatistics).toHaveBeenCalledWith(instanceA.url, expect.any(Date), {
      range: 90,
      deckUrl: deck.url,
    });
  });

  it("creates a deck in the deck creator and returns to the deck list", async () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Kana" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
    };
    // None until it is added: the deck list and its arrangement each read them.
    let added = false;
    const listDecks = vi.fn(async (): Promise<Deck[]> => (added ? [deck] : []));
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks,
        createDeck: vi.fn(async () => {
          added = true;
          return deck;
        }),
      }),
    );

    fireEvent.click(await screen.findByRole("button", { name: "Add deck" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Create deck" }));
    expect(await screen.findByRole("heading", { name: "New deck" })).toBeInTheDocument();

    fireEvent.input(screen.getByLabelText("Name"), {
      target: { value: "Kana" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Language: not stated" }));
    fireEvent.click(screen.getByRole("radio", { name: "English (en)" }));
    fireEvent.submit(screen.getByRole("button", { name: "Create deck" }).closest("form")!);

    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Kana" })).toBeInTheDocument();
  });

  it("imports a library deck and returns to the deck list", async () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Capitals" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
      sourceUrl: "https://solid-memo.com/decks/capitals/v1.ttl",
    };
    // None until it is added: the deck list and its arrangement each read them.
    let added = false;
    const listDecks = vi.fn(async (): Promise<Deck[]> => (added ? [deck] : []));
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks,
        listLibraryDecks: vi.fn(async () => [
          {
            url: deck.sourceUrl!,
            ...firstRelease(deck.sourceUrl!),
            title: { en: "Capitals" },
            cardCount: 3,
            languages: [],
            authors: [],
            direction: "front-to-back" as const,
            sources: [],
          },
        ]),
        importLibraryDeck: vi.fn(async () => {
          added = true;
          return deck;
        }),
      }),
    );

    fireEvent.click(await screen.findByRole("link", { name: "Deck library" }));
    expect(await screen.findByRole("heading", { name: "Deck library" })).toBeInTheDocument();
    expect(window.location.hash).toBe(
      routeToHash({ screen: "library", instanceUrl: instanceA.url }),
    );

    fireEvent.click(screen.getByRole("checkbox", { name: "Capitals" }));
    fireEvent.submit(screen.getByRole("button", { name: "Import 1 deck" }).closest("form")!);

    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Capitals" })).toBeInTheDocument();
  });

  it("opens a library deck's page from the library and imports it there", async () => {
    const libraryUrl = "https://solid-memo.com/decks/capitals/v1.ttl";
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Capitals" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
      sourceUrl: libraryUrl,
    };
    // None until it is added: the deck list and its arrangement each read them.
    let added = false;
    const listDecks = vi.fn(async (): Promise<Deck[]> => (added ? [deck] : []));
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks,
        listLibraryDecks: vi.fn(async () => [
          {
            url: libraryUrl,
            ...firstRelease(libraryUrl),
            title: { en: "Capitals" },
            cardCount: 3,
            languages: [],
            authors: ["Anton Wiklund"],
            description: { en: "Every capital." },
            direction: "front-to-back" as const,
            sources: [],
          },
        ]),
        importLibraryDeck: vi.fn(async () => {
          added = true;
          return deck;
        }),
      }),
    );

    fireEvent.click(await screen.findByRole("link", { name: "Deck library" }));
    fireEvent.click(await screen.findByRole("link", { name: "Capitals" }));
    expect(await screen.findByRole("heading", { name: "Capitals" })).toBeInTheDocument();
    expect(window.location.hash).toBe(
      routeToHash({
        screen: "libraryDeck",
        instanceUrl: instanceA.url,
        libraryDeckUrl: librarySeriesUrlOf(libraryUrl),
      }),
    );
    expect(screen.getByText("Every capital.")).toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(nav).getByRole("link", { name: "Deck library" })).toHaveAttribute(
      "href",
      routeToHash({ screen: "library", instanceUrl: instanceA.url }),
    );
    expect(within(nav).getByRole("link", { name: "Capitals" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    fireEvent.click(screen.getByRole("button", { name: "Import this deck" }));
    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Capitals" })).toBeInTheDocument();
  });

  it("browses a library deck's cards from its page and pages through them", async () => {
    const libraryUrl = "https://solid-memo.com/decks/capitals/v1.ttl";
    const cards = Array.from({ length: CARDS_PER_PAGE + 1 }, (_, i) => ({
      id: `card-${i + 1}`,
      front: { "": `Front ${i + 1}` },
      back: { "": `Back ${i + 1}` },
      formatVersion: 1,
    }));
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listLibraryDecks: vi.fn(async () => [
          {
            url: libraryUrl,
            ...firstRelease(libraryUrl),
            title: { en: "Capitals" },
            cardCount: 11,
            languages: [],
            authors: [],
            direction: "front-to-back" as const,
            sources: [],
          },
        ]),
        listLibraryCards: vi.fn(async () => cards),
      }),
    );

    fireEvent.click(await screen.findByRole("link", { name: "Deck library" }));
    fireEvent.click(await screen.findByRole("link", { name: "Capitals" }));
    fireEvent.click(await screen.findByRole("link", { name: "Browse cards" }));

    expect(await screen.findByRole("heading", { name: "Cards: Capitals" })).toBeInTheDocument();
    expect(screen.getByText("Front 1")).toBeInTheDocument();
    const browse = {
      screen: "libraryBrowser",
      instanceUrl: instanceA.url,
      libraryDeckUrl: librarySeriesUrlOf(libraryUrl),
    } as const;
    expect(window.location.hash).toBe(routeToHash(browse));

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Front 11")).toBeInTheDocument();
    expect(window.location.hash).toBe(routeToHash({ ...browse, page: 2 }));

    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(nav).getByRole("link", { name: "Cards" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    fireEvent.click(within(nav).getByRole("link", { name: "Capitals" }));
    expect(await screen.findByRole("button", { name: "Import this deck" })).toBeInTheDocument();
  });

  it("previews a library deck from the library and goes back to it", async () => {
    const libraryUrl = "https://solid-memo.com/decks/capitals/v1.ttl";
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listLibraryDecks: vi.fn(async () => [
          {
            url: libraryUrl,
            ...firstRelease(libraryUrl),
            title: { en: "Capitals" },
            cardCount: 1,
            languages: [],
            authors: [],
            direction: "front-to-back" as const,
            sources: [],
          },
        ]),
        listLibraryCards: vi.fn(async () => [
          { id: "se", front: { "": "Sweden" }, back: { "": "Stockholm" }, formatVersion: 1 },
        ]),
      }),
    );

    fireEvent.click(await screen.findByRole("link", { name: "Deck library" }));
    fireEvent.click(await screen.findByRole("link", { name: "Preview Capitals" }));

    expect(await screen.findByRole("heading", { name: "Preview: Capitals" })).toBeInTheDocument();
    expect(window.location.hash).toBe(
      routeToHash({
        screen: "libraryPreview",
        instanceUrl: instanceA.url,
        libraryDeckUrl: librarySeriesUrlOf(libraryUrl),
      }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Reveal" }));
    expect(screen.getByText("Stockholm")).toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(nav).getByRole("link", { name: "Preview" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    fireEvent.click(screen.getByRole("button", { name: "Back to library" }));
    expect(await screen.findByRole("checkbox", { name: "Capitals" })).toBeInTheDocument();
    expect(window.location.hash).toBe(
      routeToHash({ screen: "library", instanceUrl: instanceA.url }),
    );
  });

  it("previews a library course by its chapters, each opened at its own address", async () => {
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listLibraryDecks: vi.fn(async () => [courseLibraryDeck]),
        getLibraryCourse: vi.fn(async () => makeCourse()),
      }),
    );

    fireEvent.click(await screen.findByRole("link", { name: "Deck library" }));
    fireEvent.click(await screen.findByRole("link", { name: "Preview Solid fundamentals" }));
    expect(
      await screen.findByRole("heading", { name: "Preview: Solid fundamentals" }),
    ).toBeInTheDocument();
    const preview = {
      screen: "libraryPreview",
      instanceUrl: instanceA.url,
      libraryDeckUrl: courseLibraryDeck.seriesUrl,
    } as const;

    fireEvent.click(await screen.findByRole("link", { name: "Pods" }));
    expect(await screen.findByText("A pod stores data.")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 2, name: "Pods" })).toHaveFocus(),
    );
    expect(window.location.hash).toBe(routeToHash({ ...preview, chapterId: "ch-2" }));
    expect(screen.getByRole("link", { name: "All chapters" })).toHaveAttribute(
      "href",
      routeToHash(preview),
    );

    fireEvent.click(screen.getByRole("button", { name: "On to the question" }));
    fireEvent.click(screen.getByRole("radio", { name: "A store" }));
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    fireEvent.click(await screen.findByRole("button", { name: "Back to the chapters" }));
    expect(await screen.findByRole("link", { name: "Linked data" })).toBeInTheDocument();
    expect(window.location.hash).toBe(routeToHash(preview));
  });

  it("opens a library card from the deck's card list and goes back to the list", async () => {
    const libraryUrl = "https://solid-memo.com/decks/capitals/v1.ttl";
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listLibraryDecks: vi.fn(async () => [
          {
            url: libraryUrl,
            ...firstRelease(libraryUrl),
            title: { en: "Capitals" },
            cardCount: 1,
            languages: [],
            authors: [],
            direction: "front-to-back" as const,
            sources: [],
          },
        ]),
        listLibraryCards: vi.fn(async () => [
          { id: "sweden", front: { "": "Sweden" }, back: { "": "Stockholm" }, formatVersion: 1 },
        ]),
      }),
    );

    fireEvent.click(await screen.findByRole("link", { name: "Deck library" }));
    fireEvent.click(await screen.findByRole("link", { name: "Capitals" }));
    fireEvent.click(await screen.findByRole("link", { name: "Browse cards" }));
    fireEvent.click(await screen.findByRole("link", { name: "Sweden" }));

    expect(await screen.findByRole("heading", { name: "Card" })).toBeInTheDocument();
    expect(screen.getByText("Stockholm")).toBeInTheDocument();
    expect(window.location.hash).toBe(
      routeToHash({
        screen: "libraryCard",
        instanceUrl: instanceA.url,
        libraryDeckUrl: librarySeriesUrlOf(libraryUrl),
        cardId: "sweden",
      }),
    );
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(nav).getByRole("link", { name: "Sweden" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    fireEvent.click(within(nav).getByRole("link", { name: "Cards" }));
    expect(await screen.findByRole("heading", { name: "Cards: Capitals" })).toBeInTheDocument();
  });

  it("falls back to the card list for a library card the deck does not have", async () => {
    const libraryUrl = "https://solid-memo.com/decks/capitals/v1.ttl";
    const libraryDeckUrl = librarySeriesUrlOf(libraryUrl);
    window.history.replaceState(
      null,
      "",
      routeToHash({
        screen: "libraryCard",
        instanceUrl: instanceA.url,
        libraryDeckUrl,
        cardId: "atlantis",
      }),
    );
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listLibraryDecks: vi.fn(async () => [
          {
            url: libraryUrl,
            ...firstRelease(libraryUrl),
            title: { en: "Capitals" },
            cardCount: 1,
            languages: [],
            authors: [],
            direction: "front-to-back" as const,
            sources: [],
          },
        ]),
        listLibraryCards: vi.fn(async () => [
          { id: "sweden", front: { "": "Sweden" }, back: { "": "Stockholm" }, formatVersion: 1 },
        ]),
      }),
    );
    expect(await screen.findByRole("heading", { name: "Cards: Capitals" })).toBeInTheDocument();
    expect(window.location.hash).toBe(
      routeToHash({ screen: "libraryBrowser", instanceUrl: instanceA.url, libraryDeckUrl }),
    );
  });

  it("shows an error when a library card's deck cannot be read", async () => {
    const libraryUrl = "https://solid-memo.com/decks/capitals/v1.ttl";
    window.history.replaceState(
      null,
      "",
      routeToHash({
        screen: "libraryCard",
        instanceUrl: instanceA.url,
        libraryDeckUrl: librarySeriesUrlOf(libraryUrl),
        cardId: "sweden",
      }),
    );
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listLibraryDecks: vi.fn(async () => [
          {
            url: libraryUrl,
            ...firstRelease(libraryUrl),
            title: { en: "Capitals" },
            cardCount: 1,
            languages: [],
            authors: [],
            direction: "front-to-back" as const,
            sources: [],
          },
        ]),
        listLibraryCards: vi.fn(async () => {
          throw new Error("library offline");
        }),
      }),
    );
    expect((await screen.findByText("library offline")).closest(".error")).toBeInTheDocument();
  });

  it("adds a deck from a link, the link in the URL, from the library, then opens a course added so", async () => {
    const release = "https://bob.example/releases/pods/v1.ttl";
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Pods" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
      sourceUrl: release,
    };
    const pods = {
      url: release,
      ...firstRelease(release),
      title: { en: "Pods" },
      cardCount: 2,
      languages: [],
      authors: [],
      direction: "front-to-back" as const,
      sources: [],
      isCourse: true as const,
    };
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA]),
      readReleaseFromLink: vi.fn(async () => pods),
      importReleaseFromUrl: vi.fn(async () => deck),
      getCourse: vi.fn(() => new Promise<never>(() => undefined)),
    });
    window.history.replaceState(
      null,
      "",
      routeToHash({ screen: "library", instanceUrl: instanceA.url }),
    );
    renderWorkspace(useCases);

    fireEvent.click(await screen.findByRole("link", { name: "Add from a link" }));
    expect(await screen.findByRole("heading", { name: "Add from a link" })).toBeInTheDocument();
    fireEvent.input(screen.getByRole("textbox", { name: "Link to the release" }), {
      target: { value: release },
    });
    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    expect(await screen.findByRole("heading", { name: "Pods" })).toBeInTheDocument();
    expect(window.location.hash).toBe(
      routeToHash({ screen: "importUrl", instanceUrl: instanceA.url, url: release }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Start course" }));
    await waitFor(() =>
      expect(window.location.hash).toBe(
        routeToHash({ screen: "course", instanceUrl: instanceA.url, deckUrl: deck.url }),
      ),
    );
    expect(useCases.importReleaseFromUrl).toHaveBeenCalledWith(instanceA.url, pods);
  });

  it("returns to the deck list once a deck is added from a link", async () => {
    const release = "https://bob.example/releases/rivers/v1.ttl";
    const rivers = {
      url: release,
      ...firstRelease(release),
      title: { en: "Rivers" },
      cardCount: 2,
      languages: [],
      authors: [],
      direction: "front-to-back" as const,
      sources: [],
    };
    window.history.replaceState(
      null,
      "",
      routeToHash({ screen: "importUrl", instanceUrl: instanceA.url, url: release }),
    );
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        readReleaseFromLink: vi.fn(async () => rivers),
        importReleaseFromUrl: vi.fn(
          async (): Promise<Deck> => ({
            id: "deck-1",
            url: `${instanceA.url}catalog.ttl#deck-1`,
            title: { en: "Rivers" },
            cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
            reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
            direction: "front-to-back",
            createdAt: "2026-09-21T10:00:00.000Z",
            formatVersion: 1,
            authors: [],
            sourceUrl: release,
          }),
        ),
      }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Import this deck" }));
    await waitFor(() =>
      expect(window.location.hash).toBe(
        routeToHash({ screen: "home", instanceUrl: instanceA.url }),
      ),
    );
  });

  it("opens a library deck's page from a link to one of its releases", async () => {
    const release = "https://solid-memo.com/decks/capitals/v1.ttl";
    window.history.replaceState(
      null,
      "",
      routeToHash({ screen: "libraryDeck", instanceUrl: instanceA.url, libraryDeckUrl: release }),
    );
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listLibraryDecks: vi.fn(async () => [
          {
            url: "https://solid-memo.com/decks/capitals/v2.ttl",
            ...firstRelease(release),
            releases: [
              { url: release, version: "1" },
              { url: "https://solid-memo.com/decks/capitals/v2.ttl", version: "2" },
            ],
            title: { en: "Capitals" },
            cardCount: 3,
            languages: [],
            authors: [],
            direction: "front-to-back" as const,
            sources: [],
          },
        ]),
      }),
    );

    expect(await screen.findByRole("heading", { name: "Capitals" })).toBeInTheDocument();
  });

  describe("a link to a library deck (#/try)", () => {
    const releaseUrl = "https://solid-memo.com/decks/capitals/v1.ttl";
    const seriesUrl = librarySeriesUrlOf(releaseUrl);
    const capitals = {
      url: releaseUrl,
      ...firstRelease(releaseUrl),
      title: { en: "Capitals" },
      cardCount: 3,
      languages: [],
      authors: [],
      direction: "front-to-back" as const,
      sources: [],
    };
    const follow = (libraryDeckUrl: string) =>
      window.history.replaceState(null, "", routeToHash({ screen: "try", libraryDeckUrl }));

    it("opens the deck's page in the learner's one instance, in place of the link", async () => {
      follow(seriesUrl);
      const length = window.history.length;
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listLibraryDecks: vi.fn(async () => [capitals]),
        }),
      );

      expect(await screen.findByRole("heading", { name: "Capitals" })).toBeInTheDocument();
      expect(window.location.hash).toBe(
        routeToHash({
          screen: "libraryDeck",
          instanceUrl: instanceA.url,
          libraryDeckUrl: seriesUrl,
        }),
      );
      expect(window.history.length).toBe(length);
    });

    it("finds the deck by one of its releases too", async () => {
      follow(releaseUrl);
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listLibraryDecks: vi.fn(async () => [capitals]),
        }),
      );

      expect(await screen.findByRole("heading", { name: "Capitals" })).toBeInTheDocument();
      expect(window.location.hash).toBe(
        routeToHash({
          screen: "libraryDeck",
          instanceUrl: instanceA.url,
          libraryDeckUrl: seriesUrl,
        }),
      );
    });

    it("asks which instance to open it in when the learner has several", async () => {
      follow(seriesUrl);
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA, instanceB]),
          listLibraryDecks: vi.fn(async () => [capitals]),
        }),
      );

      expect(
        await screen.findByText("Which instance should Capitals open in?"),
      ).toBeInTheDocument();
      const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
      expect(within(nav).getByRole("link", { name: "Instances" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      fireEvent.click(screen.getByRole("button", { name: "Deck set B" }));
      expect(await screen.findByRole("heading", { name: "Capitals" })).toBeInTheDocument();
      expect(window.location.hash).toBe(
        routeToHash({
          screen: "libraryDeck",
          instanceUrl: instanceB.url,
          libraryDeckUrl: seriesUrl,
        }),
      );
    });

    it("shows the library, saying so, for a deck it does not have, until the learner leaves it", async () => {
      follow("https://solid-memo.com/decks/index.ttl#nope");
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA, instanceB]),
          listLibraryDecks: vi.fn(async () => [capitals]),
        }),
      );

      // Asked which instance to open it in, with no deck to name.
      fireEvent.click(await screen.findByRole("button", { name: "Deck set A" }));
      expect(await screen.findByRole("heading", { name: "Deck library" })).toBeInTheDocument();
      expect(window.location.hash).toBe(
        routeToHash({ screen: "library", instanceUrl: instanceA.url }),
      );
      expect(screen.getByText(/The deck that link leads to is not in the library/)).toHaveAttribute(
        "role",
        "status",
      );

      const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
      fireEvent.click(within(nav).getByRole("link", { name: "Decks" }));
      expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
      act(() => window.history.back());
      expect(await screen.findByRole("heading", { name: "Deck library" })).toBeInTheDocument();
      expect(screen.queryByText(/The deck that link leads to/)).toBeNull();
    });

    it("shows the library, saying so, for a deck it does not have, in the learner's one instance", async () => {
      follow("https://solid-memo.com/decks/index.ttl#nope");
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listLibraryDecks: vi.fn(async () => [capitals]),
        }),
      );

      expect(await screen.findByRole("heading", { name: "Deck library" })).toBeInTheDocument();
      expect(window.location.hash).toBe(
        routeToHash({ screen: "library", instanceUrl: instanceA.url }),
      );
      expect(
        screen.getByText(/The deck that link leads to is not in the library/),
      ).toBeInTheDocument();
    });

    it("shows the library, with why it cannot be read, when it cannot", async () => {
      follow(seriesUrl);
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listLibraryDecks: vi.fn(async () => Promise.reject(new Error("offline"))),
        }),
      );

      expect(await screen.findByText("offline")).toBeInTheDocument();
      expect(window.location.hash).toBe(
        routeToHash({ screen: "library", instanceUrl: instanceA.url }),
      );
      // Not that the deck is missing: whether it is, is not known.
      expect(screen.queryByText(/The deck that link leads to/)).toBeNull();
    });

    it("has a learner with no instance make one first", async () => {
      follow(seriesUrl);
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => []),
          listLibraryDecks: vi.fn(async () => [capitals]),
        }),
      );

      await waitFor(() =>
        expect(window.location.hash).toBe(routeToHash({ screen: "storagePicker" })),
      );
    });
  });

  describe("a link to a release (#/try?url=)", () => {
    const url = "https://bob.example/releases/rivers/v1.ttl";
    const rivers = {
      url,
      ...firstRelease(url),
      title: { en: "Rivers" },
      cardCount: 2,
      languages: [],
      authors: [],
      direction: "front-to-back" as const,
      sources: [],
    };
    const follow = () =>
      window.history.replaceState(null, "", routeToHash({ screen: "tryRelease", url }));
    const importUrl = (instanceUrl: string) =>
      routeToHash({ screen: "importUrl", instanceUrl, url });

    it("shows it to add in the learner's one instance, in place of the link", async () => {
      follow();
      const length = window.history.length;
      const getRegistrationOptions = vi.fn();
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          readReleaseFromLink: vi.fn(async () => rivers),
          getRegistrationOptions,
        }),
      );

      expect(await screen.findByRole("heading", { name: "Rivers" })).toBeInTheDocument();
      expect(
        screen.getByText(/This is not in Solid Memo's library: it is published on bob.example/),
      ).toBeInTheDocument();
      expect(window.location.hash).toBe(importUrl(instanceA.url));
      expect(window.history.length).toBe(length);
      // The instance picker, which reads the type indexes, was never drawn on the way.
      expect(getRegistrationOptions).not.toHaveBeenCalled();
    });

    it("asks which instance to add it in, naming its host, when the learner has several", async () => {
      follow();
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA, instanceB]),
          readReleaseFromLink: vi.fn(async () => rivers),
        }),
      );

      expect(
        await screen.findByText("Which instance should the deck published on bob.example open in?"),
      ).toBeInTheDocument();
      const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
      expect(within(nav).getByRole("link", { name: "Instances" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      const length = window.history.length;
      fireEvent.click(screen.getByRole("button", { name: "Deck set B" }));
      expect(await screen.findByRole("heading", { name: "Rivers" })).toBeInTheDocument();
      expect(window.location.hash).toBe(importUrl(instanceB.url));
      expect(window.history.length).toBe(length);
    });

    it("goes to the storage picker with no instance", async () => {
      follow();
      renderWorkspace(makeUseCases({ listInstances: vi.fn(async () => []) }));

      await waitFor(() =>
        expect(window.location.hash).toBe(routeToHash({ screen: "storagePicker" })),
      );
    });
  });

  it("shows the error when the library cannot be read for a deck's page", async () => {
    window.history.replaceState(
      null,
      "",
      routeToHash({
        screen: "libraryDeck",
        instanceUrl: instanceA.url,
        libraryDeckUrl: "https://solid-memo.com/decks/capitals/v1.ttl",
      }),
    );
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listLibraryDecks: vi.fn(async () => {
          throw new Error("library offline");
        }),
      }),
    );

    expect(screen.getByText("Loading your Solid Memo instances…")).toBeInTheDocument();
    expect((await screen.findByText("library offline")).closest(".error")).toBeInTheDocument();
  });

  it("opens a deck from home and navigates back", async () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Kanji N5" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
    };
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
      }),
    );

    fireEvent.click(await screen.findByRole("link", { name: "Kanji N5" }));
    expect(await screen.findByRole("heading", { name: "Kanji N5" })).toBeInTheDocument();

    const trail = within(screen.getByRole("navigation", { name: "Breadcrumb" }));
    fireEvent.click(trail.getByRole("link", { name: "Decks" }));
    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
  });

  it("reaches the card creator from the Browser only, and returns there", async () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Kanji N5" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
    };
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
      }),
    );

    fireEvent.click(await screen.findByRole("link", { name: "Kanji N5" }));
    const browserLink = await screen.findByRole("link", {
      name: "Browser",
    });
    expect(screen.queryByRole("link", { name: "Add card" })).toBeNull();

    fireEvent.click(browserLink);
    fireEvent.click(await screen.findByRole("link", { name: "Add card" }));
    expect(await screen.findByRole("heading", { name: "New card" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "Back" }));
    expect(await screen.findByRole("heading", { name: "Browser: Kanji N5" })).toBeInTheDocument();
  });

  it("keeps the Browser page in the URL and restores it on Back from a card", async () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Capitals" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
    };
    const cards: Card[] = Array.from({ length: CARDS_PER_PAGE + 1 }, (_, i) => ({
      id: `card-${i + 1}`,
      url: `${deck.cardsDocumentUrl}#card-${i + 1}`,
      front: { "": `Country ${i + 1}` },
      back: { "": `Capital ${i + 1}` },
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
    }));
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA]),
      listDecks: vi.fn(async () => [deck]),
      listCards: vi.fn(async () => cards),
    });
    renderWorkspace(useCases);

    fireEvent.click(await screen.findByRole("link", { name: "Capitals" }));
    fireEvent.click(await screen.findByRole("link", { name: "Browser" }));
    const browserHash = window.location.hash;
    const historyBefore = window.history.length;

    fireEvent.click(await screen.findByRole("button", { name: "Next" }));
    expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
    expect(window.history.length).toBe(historyBefore);
    expect(window.location.hash).toBe(`${browserHash}&page=2`);

    fireEvent.click(screen.getByRole("link", { name: `Country ${CARDS_PER_PAGE + 1}` }));
    expect(await screen.findByRole("heading", { name: "Card" })).toBeInTheDocument();

    window.history.back();
    expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
  });

  it("keeps the Browser's language filter in the URL with its page, and restores both on Back from a card", async () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Capitals" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
    };
    const cards: Card[] = Array.from(
      { length: CARDS_PER_PAGE + 2 },
      (_, i): Card => ({
        id: `card-${i + 1}`,
        url: `${deck.cardsDocumentUrl}#card-${i + 1}`,
        // The first says its language; the others, two pages of them, do not.
        front: i === 0 ? { en: `Country ${i + 1}` } : { "": `Country ${i + 1}` },
        back: { "": `Capital ${i + 1}` },
        createdAt: "2026-09-21T10:00:00.000Z",
        formatVersion: 1,
      }),
    );
    cards[0]!.back = { en: "Capital 1" };
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA]),
      listDecks: vi.fn(async () => [deck]),
      listCards: vi.fn(async () => cards),
    });
    renderWorkspace(useCases);

    fireEvent.click(await screen.findByRole("link", { name: "Capitals" }));
    fireEvent.click(await screen.findByRole("link", { name: "Browser" }));
    const browserHash = window.location.hash;
    fireEvent.click(await screen.findByRole("button", { name: "Next" }));
    expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();

    // A change of filter starts at its first page.
    fireEvent.click(screen.getByRole("radio", { name: "No language stated" }));
    expect(await screen.findByText("Page 1 of 2")).toBeInTheDocument();
    expect(window.location.hash).toBe(`${browserHash}&languages=unstated`);
    expect(screen.queryByRole("link", { name: "Country 1" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
    expect(window.location.hash).toBe(`${browserHash}&languages=unstated&page=2`);

    fireEvent.click(screen.getByRole("link", { name: `Country ${CARDS_PER_PAGE + 2}` }));
    expect(await screen.findByRole("heading", { name: "Card" })).toBeInTheDocument();

    window.history.back();
    expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "No language stated" })).toBeChecked();
    expect(screen.getByRole("link", { name: `Country ${CARDS_PER_PAGE + 2}` })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "All cards" }));
    expect(await screen.findByRole("link", { name: "Country 1" })).toBeInTheDocument();
    expect(window.location.hash).toBe(browserHash);
  });

  it("removes a deck from its preferences and lands on the deck list", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Kanji N5" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
    };
    let removed = false;
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA]),
      listDecks: vi.fn(async () => (removed ? [] : [deck])),
      removeDeck: vi.fn(async () => {
        removed = true;
        return { keptDocuments: [] };
      }),
    });
    renderWorkspace(useCases);

    fireEvent.click(await screen.findByRole("link", { name: "Kanji N5" }));
    fireEvent.click(await screen.findByRole("link", { name: "Deck preferences" }));
    fireEvent.click(await screen.findByRole("button", { name: "Remove deck" }));

    expect(await screen.findByText(/No decks yet/)).toBeInTheDocument();
    expect(useCases.removeDeck).toHaveBeenCalledWith(deck);
    expect(window.location.hash).toContain("#/decks");
  });

  it("shows a deck's new name after renaming it in its preferences", async () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Kanji N5" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
    };
    let name = deck.title.en;
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [{ ...deck, title: { en: name } }]),
        renameDeck: vi.fn(async (renamed: Deck, title: LangText) => {
          name = title.en;
          return { ...renamed, title };
        }),
      }),
    );

    fireEvent.click(await screen.findByRole("link", { name: "Kanji N5" }));
    fireEvent.click(await screen.findByRole("link", { name: "Deck preferences" }));
    fireEvent.click(await screen.findByRole("button", { name: "Rename deck" }));
    fireEvent.input(screen.getByLabelText("Deck name"), {
      target: { value: "Kanji N4" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));

    expect(
      await screen.findByRole("heading", { name: "Preferences: Kanji N4" }),
    ).toBeInTheDocument();
  });

  it("opens the Browser from the deck detail and navigates back", async () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Kanji N5" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
    };
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
      }),
    );

    fireEvent.click(await screen.findByRole("link", { name: "Kanji N5" }));
    fireEvent.click(await screen.findByRole("link", { name: "Browser" }));
    expect(await screen.findByRole("heading", { name: "Browser: Kanji N5" })).toBeInTheDocument();

    const trail = within(screen.getByRole("navigation", { name: "Breadcrumb" }));
    fireEvent.click(trail.getByRole("link", { name: "Kanji N5" }));
    expect(await screen.findByRole("heading", { name: "Kanji N5" })).toBeInTheDocument();
  });

  it("titles each screen and gives its heading focus after the user moves there", async () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Kanji N5" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
    };
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
      }),
    );

    // Opening on the deck list is a redirect: nothing takes focus.
    const link = await screen.findByRole("link", { name: "Kanji N5" });
    await waitFor(() => expect(document.title).toBe("Decks – Solid Memo"));
    expect(screen.getByRole("heading", { name: /Decks/ })).not.toHaveFocus();

    fireEvent.click(link);
    const deckHeading = await screen.findByRole("heading", { name: "Kanji N5" });
    await waitFor(() => expect(deckHeading).toHaveFocus());
    expect(document.title).toBe("Kanji N5 – Decks – Solid Memo");

    fireEvent.click(screen.getByRole("link", { name: "Browser" }));
    const browserHeading = await screen.findByRole("heading", { name: "Browser: Kanji N5" });
    await waitFor(() => expect(browserHeading).toHaveFocus());
    await waitFor(() => expect(document.title).toBe("Browser – Kanji N5 – Solid Memo"));
    scrollTo.mockRestore();
  });

  it("opens the deck's preferences from the deck detail and returns there after saving", async () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Kanji N5" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 3,
      authors: [],
    };
    const setDeckPace = vi.fn(async (d: Deck, pace: object) => ({ ...d, ...pace }));
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
        setDeckPace,
      }),
    );

    fireEvent.click(await screen.findByRole("link", { name: "Kanji N5" }));
    fireEvent.click(await screen.findByRole("link", { name: "Deck preferences" }));
    expect(
      await screen.findByRole("heading", { name: "Preferences: Kanji N5" }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe(
      routeToHash({ screen: "deckPreferences", instanceUrl: instanceA.url, deckUrl: deck.url }),
    );
    const trail = within(screen.getByRole("navigation", { name: "Breadcrumb" }));
    expect(trail.getByRole("link", { name: "Preferences" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    fireEvent.input(screen.getByLabelText("New cards per day"), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: "Save preferences" }));
    expect(await screen.findByRole("heading", { name: "Kanji N5" })).toBeInTheDocument();
    expect(setDeckPace).toHaveBeenCalledWith(deck, { newCardsPerDay: 4 });
  });

  it("starts a study session from the deck detail and ends it on the deck list", async () => {
    const deck: Deck = {
      id: "deck-1",
      url: `${instanceA.url}catalog.ttl#deck-1`,
      title: { en: "Kanji N5" },
      cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
      reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
      direction: "front-to-back" as const,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
      authors: [],
    };
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
        getStudyQueue: vi.fn(async () => ({
          due: [
            {
              card: {
                id: "card-1",
                url: `${deck.cardsDocumentUrl}#card-1`,
                front: { "": "水" },
                back: { "": "water" },
                createdAt: "2026-09-21T10:00:00.000Z",
                formatVersion: 1,
              } satisfies Card,
              direction: "front-to-back" as const,
            },
          ],
          newPrompts: [],
          studiedToday: 0,
          ...QUEUE_DEFAULTS,
        })),
      }),
    );

    fireEvent.click(await screen.findByRole("link", { name: "Kanji N5" }));
    fireEvent.click(await screen.findByRole("button", { name: "Study" }));
    expect(await screen.findByRole("heading", { name: "Study: Kanji N5" })).toBeInTheDocument();

    fireEvent.click(await screen.findByRole("button", { name: "End session" }));
    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
  });

  const dueCard: Card = {
    id: "card-1",
    url: `${instanceA.url}decks/deck-1.ttl#card-1`,
    front: { "": "水" },
    back: { "": "water" },
    createdAt: "2026-09-21T10:00:00.000Z",
    formatVersion: 1,
  };

  it("starts a study session from the deck list when only new cards remain", async () => {
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
        getStudyQueue: vi.fn(async () => ({
          due: [],
          newPrompts: [{ card: dueCard, direction: "front-to-back" as const }],
          studiedToday: 0,
          ...QUEUE_DEFAULTS,
        })),
      }),
    );

    fireEvent.click(await screen.findByRole("button", { name: "Study Kanji N5" }));
    expect(await screen.findByRole("heading", { name: "Study: Kanji N5" })).toBeInTheDocument();
    expect(window.location.hash).toContain("#/study");
  });

  it("starts a study session straight from the deck list", async () => {
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
        getStudyQueue: vi.fn(async () => ({
          due: [{ card: dueCard, direction: "front-to-back" as const }],
          newPrompts: [],
          studiedToday: 0,
          ...QUEUE_DEFAULTS,
        })),
      }),
    );

    fireEvent.click(await screen.findByRole("button", { name: "Study Kanji N5" }));
    expect(await screen.findByRole("heading", { name: "Study: Kanji N5" })).toBeInTheDocument();
    expect(window.location.hash).toContain("#/study");
  });

  const deck: Deck = {
    id: "deck-1",
    url: `${instanceA.url}catalog.ttl#deck-1`,
    title: { en: "Kanji N5" },
    cardsDocumentUrl: `${instanceA.url}decks/deck-1.ttl`,
    reviewsDocumentUrl: `${instanceA.url}reviews/deck-1.ttl`,
    direction: "front-to-back" as const,
    createdAt: "2026-09-21T10:00:00.000Z",
    formatVersion: 1,
    authors: [],
  };

  it("celebrates a session that leaves nothing to study today, on its return to the deck list only", async () => {
    let answered = false;
    const useCases = makeUseCases({
      listInstances: vi.fn(async () => [instanceA]),
      listDecks: vi.fn(async () => [deck]),
      getStudyQueue: vi.fn(async () => ({
        due: answered ? [] : [{ card: dueCard, direction: "front-to-back" as const }],
        newPrompts: [],
        studiedToday: 0,
        ...QUEUE_DEFAULTS,
      })),
      // An answer earlier today: the strip shows from the start.
      getTodayFigures: vi.fn(async () =>
        todayFiguresFrom(
          [
            {
              id: "answer-1",
              deckUrl: deck.url,
              cardUrl: dueCard.url,
              direction: "front-to-back",
              grade: 1,
              answeredAt: "2026-09-21T09:00:00.000Z",
              studyDay: "2026-09-21",
              nextIntervalDays: 0,
            },
          ],
          "2026-09-21",
        ),
      ),
    });
    const recordReview = useCases.recordReview;
    useCases.recordReview = vi.fn(async (...args: Parameters<UseCases["recordReview"]>) => {
      answered = true;
      return recordReview(...args);
    });
    renderWorkspace(useCases);

    fireEvent.click(await screen.findByRole("button", { name: "Study Kanji N5" }));
    fireEvent.click(await screen.findByRole("button", { name: "Reveal" }));
    fireEvent.click(await screen.findByRole("button", { name: /^4 — Good( |$)/ }));
    await screen.findByText("Session finished — all cards reviewed.");
    const end = screen.getByRole("button", { name: "End session" });
    await waitFor(() => expect(end).toBeEnabled());
    fireEvent.click(end);
    expect(await screen.findByText(/^All done for today!/)).toBeInTheDocument();
    expect(document.querySelector(".today-stars")).not.toBeNull();

    act(() => {
      window.location.hash = statisticsHref(instanceA.url);
    });
    await screen.findByRole("heading", { name: "Statistics" });
    act(() => {
      window.location.hash = routeToHash({ screen: "home", instanceUrl: instanceA.url });
    });
    expect(await screen.findByText(/^All done for today!/)).toBeInTheDocument();
    expect(document.querySelector(".today-stars")).toBeNull();
  });

  it("keeps the URL in sync while navigating", async () => {
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
      }),
    );

    await screen.findByRole("heading", { name: "Decks" });
    expect(window.location.hash).toBe(`#/decks?instance=${encodeURIComponent(instanceA.url)}`);

    fireEvent.click(await screen.findByRole("link", { name: "Kanji N5" }));
    await screen.findByRole("heading", { name: "Kanji N5" });
    expect(window.location.hash).toBe(
      `#/deck?instance=${encodeURIComponent(instanceA.url)}&deck=${encodeURIComponent(deck.url)}`,
    );
  });

  it("restores the view from a deep link", async () => {
    window.history.replaceState(
      null,
      "",
      `#/deck?instance=${encodeURIComponent(instanceA.url)}&deck=${encodeURIComponent(deck.url)}`,
    );
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
      }),
    );

    expect(await screen.findByRole("heading", { name: "Kanji N5" })).toBeInTheDocument();
  });

  it("follows Back/Forward (external hash changes)", async () => {
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
      }),
    );

    fireEvent.click(await screen.findByRole("link", { name: "Kanji N5" }));
    await screen.findByRole("heading", { name: "Kanji N5" });

    window.history.replaceState(null, "", `#/decks?instance=${encodeURIComponent(instanceA.url)}`);
    fireEvent(window, new Event("hashchange"));

    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
  });

  describe("card pages", () => {
    const card: Card = {
      id: "card-1",
      url: `${deck.cardsDocumentUrl}#card-1`,
      front: { "": "水" },
      back: { "": "water" },
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: 1,
    };

    function openBrowser(useCases: UseCases) {
      renderWorkspace(useCases);
      return (async () => {
        fireEvent.click(await screen.findByRole("link", { name: deck.title.en }));
        fireEvent.click(await screen.findByRole("link", { name: "Browser" }));
      })();
    }

    it("opens a card on its own page, with its own breadcrumb", async () => {
      await openBrowser(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          listCards: vi.fn(async () => [card]),
        }),
      );

      fireEvent.click(await screen.findByRole("link", { name: "水" }));

      expect(await screen.findByRole("heading", { name: "Card" })).toBeInTheDocument();
      expect(window.location.hash).toContain("#/card?");
      const trail = within(screen.getByRole("navigation", { name: "Breadcrumb" }));
      expect(trail.getAllByRole("link").map((link) => link.textContent)).toEqual([
        "Decks",
        deck.title.en,
        "Browser",
        "水",
      ]);
      expect(trail.getByRole("link", { name: "水" })).toHaveAttribute("aria-current", "page");

      fireEvent.click(trail.getByRole("link", { name: "Browser" }));
      expect(
        await screen.findByRole("heading", { name: `Browser: ${deck.title.en}` }),
      ).toBeInTheDocument();
    });

    it("shows a saved edit on the page and in its breadcrumb", async () => {
      let front: Card["front"] = { ja: "水" };
      await openBrowser(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          listCards: vi.fn(async () => [{ ...card, front }]),
          updateCard: vi.fn(async (_deck, edited: Card, content) => {
            front = content.front;
            return { ...edited, ...content };
          }),
        }),
      );
      fireEvent.click(await screen.findByRole("link", { name: "水" }));

      fireEvent.input(await screen.findByLabelText("Front"), {
        target: { value: "火" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Save" }));

      expect(await screen.findByRole("link", { name: "火" })).toHaveAttribute(
        "aria-current",
        "page",
      );
    });

    it("returns to the Browser after removing the card", async () => {
      vi.stubGlobal(
        "confirm",
        vi.fn(() => true),
      );
      let removed = false;
      await openBrowser(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          listCards: vi.fn(async () => (removed ? [] : [card])),
          removeCard: vi.fn(async () => {
            removed = true;
          }),
        }),
      );
      fireEvent.click(await screen.findByRole("link", { name: "水" }));
      fireEvent.click(await screen.findByRole("button", { name: "Remove card" }));

      expect(await screen.findByText("No cards in this deck yet.")).toBeInTheDocument();
      expect(window.location.hash).toContain("#/browse?");
    });

    it("shows and names a card in its deck's card language first, the deck's title as before", async () => {
      const swedish = {
        ...deck,
        title: { en: "Kanji N5", sv: "Kanji N5 (sv)" },
        cardLanguage: "sv",
      };
      const words = { ...card, front: { en: "water", sv: "vatten" }, back: { ja: "水" } };
      window.history.replaceState(
        null,
        "",
        routeToHash({
          screen: "card",
          instanceUrl: instanceA.url,
          deckUrl: deck.url,
          cardUrl: card.url,
        }),
      );
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [swedish]),
          listCards: vi.fn(async () => [words]),
        }),
      );
      expect(await screen.findByRole("heading", { name: "Card" })).toBeInTheDocument();
      const trail = within(screen.getByRole("navigation", { name: "Breadcrumb" }));
      expect(trail.getAllByRole("link").map((link) => link.textContent)).toEqual([
        "Decks",
        "Kanji N5",
        "Browser",
        "vatten",
      ]);
      expect(trail.getByRole("link", { name: "vatten" }).closest("[lang]")).toHaveAttribute(
        "lang",
        "sv",
      );
      expect(document.querySelector(".card-front")).toHaveTextContent("vatten");
    });

    it("keeps a card's page open when reading its deck and cards again fails", async () => {
      let refused = false;
      const refuse = <T,>(read: T) => {
        if (refused) throw new Error("401 Unauthorized");
        return read;
      };
      window.history.replaceState(
        null,
        "",
        routeToHash({
          screen: "card",
          instanceUrl: instanceA.url,
          deckUrl: deck.url,
          cardUrl: card.url,
        }),
      );
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => refuse([deck])),
          listCards: vi.fn(async () => refuse([card])),
        }),
        queryClient,
      );
      expect(await screen.findByRole("heading", { name: "Card" })).toBeInTheDocument();

      refused = true;
      await act(() => queryClient.refetchQueries({ queryKey: queryKeys.decks(instanceA.url) }));
      await act(() =>
        queryClient.refetchQueries({ queryKey: queryKeys.cards(deck.cardsDocumentUrl) }),
      );
      // The queries tell the page on a timer of their own.
      await act(() => new Promise((resolve) => setTimeout(resolve)));

      expect(queryClient.getQueryState(queryKeys.decks(instanceA.url))?.status).toBe("error");
      expect(queryClient.getQueryState(queryKeys.cards(deck.cardsDocumentUrl))?.status).toBe(
        "error",
      );
      expect(screen.getByRole("heading", { name: "Card" })).toBeInTheDocument();
      expect(screen.queryByText("401 Unauthorized")).toBeNull();
    });

    it("shows a loading state, then an error, when the cards cannot be read", async () => {
      window.history.replaceState(
        null,
        "",
        routeToHash({
          screen: "card",
          instanceUrl: instanceA.url,
          deckUrl: deck.url,
          cardUrl: card.url,
        }),
      );
      let fail: (error: Error) => void = () => undefined;
      const useCases = makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
        listCards: vi.fn(() => new Promise<Card[]>((_resolve, reject) => (fail = reject))),
      });
      renderWorkspace(useCases);
      expect(await screen.findByText("Loading card…")).toBeInTheDocument();
      await waitFor(() => {
        expect(useCases.listCards).toHaveBeenCalled();
      });
      await act(async () => fail(new Error("cards unreachable")));
      expect(await screen.findByText("cards unreachable")).toBeInTheDocument();
    });
  });

  describe("developer settings", () => {
    it("hides the WebID document by default, without fetching it", async () => {
      const useCases = makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
      });
      renderWorkspace(useCases);

      await screen.findByRole("heading", { name: "Decks" });
      await waitFor(() => {
        expect(useCases.getPreferences).toHaveBeenCalledWith(instanceA.url);
      });
      expect(screen.queryByText("WebID document")).toBeNull();
      expect(useCases.viewWebIdDocument).not.toHaveBeenCalled();
    });

    it("shows the WebID document once developer mode is activated", async () => {
      const useCases = makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
        getPreferences: vi.fn(async () => ({
          ...DEFAULT_PREFERENCES,
          developerMode: true,
        })),
      });
      renderWorkspace(useCases);

      expect(await screen.findByText("WebID document")).toBeInTheDocument();
      await waitFor(() => {
        expect(useCases.viewWebIdDocument).toHaveBeenCalledWith(session);
      });
    });

    it("keeps developer tools hidden when preferences cannot be read", async () => {
      renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [deck]),
          getPreferences: vi.fn(async () => {
            throw new Error("preferences unreachable");
          }),
        }),
      );

      await screen.findByRole("heading", { name: "Decks" });
      expect(screen.queryByText("WebID document")).toBeNull();
      expect(screen.queryByText("preferences unreachable")).toBeNull();
    });

    it("links to the validation tool only in developer mode, and the tool checks the instance", async () => {
      const useCases = makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
      });
      const { unmount } = renderWorkspace(useCases);
      await screen.findByRole("heading", { name: "Decks" });
      await waitFor(() => {
        expect(useCases.getPreferences).toHaveBeenCalledWith(instanceA.url);
      });
      expect(screen.queryByRole("link", { name: "Validate this instance" })).toBeNull();
      unmount();

      const developer = makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
        getPreferences: vi.fn(async () => ({
          ...DEFAULT_PREFERENCES,
          developerMode: true,
        })),
      });
      renderWorkspace(developer);
      const link = await screen.findByRole("link", { name: "Validate this instance" });
      expect(link).toHaveAttribute(
        "href",
        routeToHash({ screen: "validation", instanceUrl: instanceA.url }),
      );
      fireEvent.click(link);
      expect(
        await screen.findByRole("heading", { name: "Validation of Deck set A" }),
      ).toBeInTheDocument();
      expect(await screen.findByText("All 0 documents conform.")).toBeInTheDocument();
      expect(developer.validateInstance).toHaveBeenCalledWith(instanceA.url);
      expect(screen.getByRole("link", { name: "Validation", current: "page" })).toBeInTheDocument();
    });

    it("explains how to turn developer mode on when the validation route is opened without it", async () => {
      const useCases = makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
      });
      window.history.replaceState(
        null,
        "",
        routeToHash({ screen: "validation", instanceUrl: instanceA.url }),
      );
      renderWorkspace(useCases);
      const hint = await screen.findByText(/Developer mode is off/);
      expect(within(hint).getByRole("link", { name: "Preferences" })).toHaveAttribute(
        "href",
        routeToHash({ screen: "preferences", instanceUrl: instanceA.url }),
      );
    });

    it("turns on as soon as the setting is saved", async () => {
      let developerMode = false;
      const useCases = makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
        getPreferences: vi.fn(async () => ({
          ...DEFAULT_PREFERENCES,
          developerMode,
        })),
        savePreferences: vi.fn(async (_url, preferences) => {
          developerMode = preferences.developerMode;
        }),
      });
      renderWorkspace(useCases);

      await followMenu("Preferences");
      fireEvent.click(await screen.findByLabelText("Developer mode"));
      fireEvent.click(screen.getByRole("button", { name: "Save" }));

      expect(await screen.findByText("WebID document")).toBeInTheDocument();
    });
  });

  it("shows a breadcrumb trail whose links lead back up", async () => {
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
      }),
    );

    await screen.findByRole("heading", { name: "Decks" });
    expect(
      within(screen.getByRole("navigation", { name: "Breadcrumb" })).getByRole("link", {
        name: "Decks",
      }),
    ).toHaveAttribute("aria-current", "page");

    fireEvent.click(screen.getByRole("link", { name: "Kanji N5" }));
    fireEvent.click(await screen.findByRole("link", { name: "Browser" }));
    await screen.findByRole("heading", { name: "Browser: Kanji N5" });

    const trail = within(screen.getByRole("navigation", { name: "Breadcrumb" }));
    expect(trail.getByText("Browser")).toHaveAttribute("aria-current", "page");

    const decksHref = trail.getByRole("link", { name: "Decks" }).getAttribute("href")!;
    window.history.pushState(null, "", decksHref);
    fireEvent(window, new Event("hashchange"));

    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
  });

  it("returns to the deck list when the brand link empties the route", async () => {
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
      }),
    );

    fireEvent.click(await screen.findByRole("link", { name: "Kanji N5" }));
    await screen.findByRole("heading", { name: "Kanji N5" });

    window.history.replaceState(null, "", "#/");
    fireEvent(window, new Event("hashchange"));

    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
  });

  it("falls back to the instance picker for a deep link to an unknown instance", async () => {
    window.history.replaceState(null, "", "#/decks?instance=https%3A%2F%2Felsewhere.example%2F");
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA, instanceB]),
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Choose a Solid Memo instance",
      }),
    ).toBeInTheDocument();
  });

  it("falls back to the deck list for a deep link to an unknown deck", async () => {
    window.history.replaceState(
      null,
      "",
      `#/deck?instance=${encodeURIComponent(
        instanceA.url,
      )}&deck=${encodeURIComponent(`${instanceA.url}catalog.ttl#gone`)}`,
    );
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [deck]),
      }),
    );

    expect(await screen.findByRole("heading", { name: "Decks" })).toBeInTheDocument();
  });

  it("shows a loading state while a deep-linked deck is being fetched", async () => {
    window.history.replaceState(
      null,
      "",
      `#/deck?instance=${encodeURIComponent(instanceA.url)}&deck=${encodeURIComponent(deck.url)}`,
    );
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(() => new Promise<Deck[]>(() => {})),
      }),
    );

    expect(await screen.findByText("Loading deck…")).toBeInTheDocument();
  });

  it("shows an error when resolving a deep-linked deck fails", async () => {
    window.history.replaceState(
      null,
      "",
      `#/deck?instance=${encodeURIComponent(instanceA.url)}&deck=${encodeURIComponent(deck.url)}`,
    );
    renderWorkspace(
      makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => {
          throw new Error("catalog unreachable");
        }),
      }),
    );

    expect(await screen.findByText("catalog unreachable")).toBeInTheDocument();
  });

  describe("courses", () => {
    const courseRoute = {
      screen: "course",
      instanceUrl: instanceA.url,
      deckUrl: courseDeck.url,
    } as const;
    const chapterRoute = { ...courseRoute, screen: "courseChapter", chapterUrl: CH1 } as const;
    const reviewRoute = { ...courseRoute, screen: "courseReview", chapterUrl: CH1 } as const;

    function courseUseCases(overrides: Partial<UseCases> = {}) {
      return makeUseCases({
        listInstances: vi.fn(async () => [instanceA]),
        listDecks: vi.fn(async () => [courseDeck]),
        getCourse: vi.fn(async () => makeCourse()),
        getCourseSummary: vi.fn(async () => ({ outline: courseOutline, answeredCardIds: [] })),
        ...overrides,
      });
    }

    it("starts a course from its library page and opens it, under its deck in the trail", async () => {
      let started = false;
      const useCases = courseUseCases({
        listDecks: vi.fn(async () => (started ? [courseDeck] : [])),
        listLibraryDecks: vi.fn(async () => [courseLibraryDeck]),
        startCourse: vi.fn(async () => {
          started = true;
          return courseDeck;
        }),
      });
      window.history.replaceState(
        null,
        "",
        routeToHash({
          screen: "libraryDeck",
          instanceUrl: instanceA.url,
          libraryDeckUrl: courseLibraryDeck.seriesUrl,
        }),
      );
      renderWorkspace(useCases);
      fireEvent.click(await screen.findByRole("button", { name: "Start course" }));

      expect(await screen.findByRole("link", { name: "Start the course" })).toBeInTheDocument();
      expect(window.location.hash).toBe(routeToHash(courseRoute));
      expect(useCases.getCourse).toHaveBeenCalledWith(courseDeck);
      const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
      expect(
        within(nav)
          .getAllByRole("link")
          .map((link) => link.textContent),
      ).toEqual(["Decks", "Solid fundamentals", "Course"]);
      expect(document.title).toBe("Course – Solid fundamentals – Solid Memo");
    });

    it("starts the course for newcomers from the empty deck list and opens it", async () => {
      let started = false;
      const useCases = courseUseCases({
        listDecks: vi.fn(async () => (started ? [courseDeck] : [])),
        listLibraryDecks: vi.fn(async () => [
          { ...courseLibraryDeck, forNewcomers: true as const },
        ]),
        startCourse: vi.fn(async () => {
          started = true;
          return courseDeck;
        }),
      });
      window.history.replaceState(
        null,
        "",
        routeToHash({ screen: "home", instanceUrl: instanceA.url }),
      );
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      renderWorkspace(useCases, queryClient);
      const start = await screen.findByRole("button", { name: "Start the course" });
      // Effects run after the next frame: until Workspace has copied the (empty)
      // tree into the decks, a click could let that copy undo the started course's.
      await waitFor(() =>
        expect(queryClient.getQueryData(queryKeys.decks(instanceA.url))).toEqual([]),
      );
      fireEvent.click(start);

      expect(await screen.findByRole("link", { name: "Start the course" })).toBeInTheDocument();
      expect(window.location.hash).toBe(routeToHash(courseRoute));
      expect(useCases.getCourse).toHaveBeenCalledWith(courseDeck);
    });

    it("takes a chapter from the course, named in the trail, and goes on to its final review", async () => {
      const answered: string[] = [];
      window.history.replaceState(null, "", routeToHash(courseRoute));
      renderWorkspace(
        courseUseCases({
          getCourse: vi.fn(async () => makeCourse([...answered])),
          answerCourseQuestion: vi.fn(
            async (_instanceUrl: string, _deck: Deck, card: { id: string }) => {
              answered.push(card.id);
              return { effect: "introduce" as const, state: null };
            },
          ),
        }),
      );
      fireEvent.click(await screen.findByRole("link", { name: "Start the course" }));
      expect(await screen.findByRole("heading", { name: "Step 1 of 2" })).toBeInTheDocument();
      expect(window.location.hash).toBe(routeToHash(chapterRoute));
      const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
      expect(within(nav).getByRole("link", { name: "Linked data" })).toHaveAttribute(
        "aria-current",
        "page",
      );

      const answer = async (option: string, next: string) => {
        fireEvent.click(screen.getByRole("radio", { name: option }));
        fireEvent.click(screen.getByRole("button", { name: "Check" }));
        fireEvent.click(await screen.findByRole("button", { name: next }));
      };
      // Each step's theory comes first. The options are shuffled: the right one is found by its text.
      expect(document.querySelector(".course-theory")).not.toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "On to the question" }));
      // The question is asked without the theory.
      expect(document.querySelector(".course-theory")).toBeNull();
      await answer("An IRI", "Next");
      fireEvent.click(screen.getByRole("button", { name: "On to the questions" }));
      await answer("Three terms", "Next");
      await answer("A syntax", "On to the final review");
      // The review opens on a word before it, its heading focused.
      const reviewHeading = await screen.findByRole("heading", {
        name: "Final review: Linked data",
      });
      await waitFor(() => expect(reviewHeading).toHaveFocus());
      expect(screen.getByRole("button", { name: "Start the final review" })).toBeInTheDocument();
      expect(document.querySelector(".course-theory")).toBeNull();
      expect(window.location.hash).toBe(routeToHash(reviewRoute));
      expect(
        within(screen.getByRole("navigation", { name: "Breadcrumb" }))
          .getAllByRole("link")
          .map((l) => l.textContent),
      ).toEqual(["Decks", "Solid fundamentals", "Course", "Linked data", "Final review"]);
    });

    it("shows a course's own text, and names it in the trail, in its course language first", async () => {
      const swedish = {
        ...courseDeck,
        title: { en: "Solid fundamentals", sv: "Solids grunder" },
        cardLanguage: "sv",
      };
      const [first, second] = courseOutline.chapters;
      const [step, ...steps] = first!.steps;
      const outline = {
        ...courseOutline,
        chapters: [
          {
            ...first!,
            steps: [
              { ...step!, theory: { ...step!.theory, sv: "Saker namnges av IRI:er." } },
              ...steps,
            ],
          },
          second!,
        ],
      };
      window.history.replaceState(null, "", routeToHash(courseRoute));
      renderWorkspace(
        courseUseCases({
          listDecks: vi.fn(async () => [swedish]),
          getCourse: vi.fn(async () => ({ ...makeCourse(), deck: swedish, outline })),
        }),
      );
      const start = await screen.findByRole("link", { name: "Start the course" });
      expect(screen.getByRole("heading", { level: 2 }).querySelector("[lang]")).toHaveAttribute(
        "lang",
        "sv",
      );
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Solids grunder");
      expect(screen.getByRole("link", { name: "Länkade data" }).firstElementChild).toHaveAttribute(
        "lang",
        "sv",
      );
      // A text not in it, and the app's own text, are shown as before.
      expect(screen.getByText("Pods")).not.toHaveAttribute("lang");
      expect(screen.getByText("A course on Solid.")).not.toHaveAttribute("lang");
      const trail = () => within(screen.getByRole("navigation", { name: "Breadcrumb" }));
      expect(trail().getByRole("link", { name: "Solids grunder" })).toBeInTheDocument();
      expect(document.title).toBe("Course – Solids grunder – Solid Memo");

      fireEvent.click(start);
      expect(await screen.findByRole("heading", { name: "Step 1 of 2" })).toBeInTheDocument();
      expect(document.querySelector(".course-theory")).toHaveAttribute("lang", "sv");
      expect(document.querySelector(".course-theory")).toHaveTextContent(
        "Saker namnges av IRI:er.",
      );
      expect(trail().getByRole("link", { name: "Länkade data" }).closest("[lang]")).toHaveAttribute(
        "lang",
        "sv",
      );
      await waitFor(() => expect(document.title).toBe("Länkade data – Course – Solid Memo"));
    });

    it("chooses a course's language from its page, and shows the course in it", async () => {
      let current: Deck = courseDeck;
      const useCases = courseUseCases({
        listDecks: vi.fn(async () => [current]),
        getCourse: vi.fn(async () => ({ ...makeCourse(), deck: current })),
        deckRelease: vi.fn(async () => makeCourse().release),
        setDeckCardLanguage: vi.fn(async (deck: Deck, language: string | null) => {
          current = withCardLanguage(deck, language);
          return current;
        }),
      });
      window.history.replaceState(null, "", routeToHash(courseRoute));
      renderWorkspace(useCases);
      fireEvent.click(await screen.findByRole("link", { name: "Course preferences" }));
      const select = await screen.findByRole("combobox", { name: "Course language" });
      // No card is in the deck yet: the course's outline states Swedish.
      await waitFor(() =>
        expect(within(select).getByRole("option", { name: /svenska/ })).toBeInTheDocument(),
      );
      fireEvent.input(select, { target: { value: "sv" } });
      fireEvent.click(screen.getByRole("button", { name: "Save course language" }));
      await waitFor(() =>
        expect(useCases.setDeckCardLanguage).toHaveBeenCalledWith(courseDeck, "sv"),
      );

      window.location.hash = routeToHash(courseRoute);
      await waitFor(() =>
        expect(
          screen.getByRole("link", { name: "Länkade data" }).firstElementChild,
        ).toHaveAttribute("lang", "sv"),
      );
      // The app's own text stays in the app's language.
      expect(screen.getByRole("link", { name: "Start the course" })).not.toHaveAttribute("lang");
    });

    it("takes the learner back to the course from a chapter completed, cheering it once", async () => {
      const completed: string[] = [];
      const answers: Record<string, string> = {
        "What names a thing?": "An IRI",
        "What is a triple?": "Three terms",
        "What is Turtle?": "A syntax",
        "Which is linked data?": "Data with links",
      };
      const useCases = courseUseCases({
        getCourse: vi.fn(async () =>
          makeCourse(
            ["q-1", "q-2", "q-3", ...(completed.length > 0 ? ["r-1"] : [])],
            [...completed],
          ),
        ),
        answerCourseQuestion: vi.fn(async () => ({ effect: "review" as const, state: null })),
        completeChapter: vi.fn(async (deck: Deck, chapterUrl: string) => {
          completed.push(chapterUrl);
          return deck;
        }),
      });
      window.history.replaceState(null, "", routeToHash(courseRoute));
      renderWorkspace(useCases);
      // A chapter whose steps are done goes on to its final review, which opens on the word before it.
      fireEvent.click(await screen.findByRole("link", { name: "Continue" }));
      const reviewHeading = await screen.findByRole("heading", {
        name: "Final review: Linked data",
      });
      expect(window.location.hash).toBe(routeToHash(reviewRoute));
      await waitFor(() => expect(reviewHeading).toHaveFocus());
      // Back to the chapters is the way out before starting.
      expect(screen.getByRole("link", { name: "Back to the chapters" })).toHaveAttribute(
        "href",
        routeToHash(courseRoute),
      );

      fireEvent.click(screen.getByRole("button", { name: "Start the final review" }));
      for (let asked = 0; asked < 4; asked++) {
        const question = Object.keys(answers).find((text) => screen.queryByText(text) !== null)!;
        fireEvent.click(screen.getByRole("radio", { name: answers[question] }));
        fireEvent.click(screen.getByRole("button", { name: "Check" }));
        fireEvent.click(await screen.findByRole("button", { name: "Next" }));
      }

      const cheer = (await screen.findByText("Well done! You have completed Linked data.")).closest(
        ".course-cheer",
      );
      expect(useCases.completeChapter).toHaveBeenCalledWith(
        expect.objectContaining({ url: courseDeck.url }),
        CH1,
      );
      expect(window.location.hash).toBe(routeToHash(courseRoute));
      await waitFor(() => expect(cheer).toHaveFocus());
      expect(screen.getByText("1 of 2 chapters done")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Continue" })).toHaveAttribute(
        "href",
        routeToHash({ ...chapterRoute, chapterUrl: CH2 }),
      );

      // Gone once the learner goes elsewhere: coming back does not cheer again.
      fireEvent.click(screen.getByRole("link", { name: "Continue" }));
      expect(await screen.findByRole("heading", { name: "Step 1 of 1" })).toBeInTheDocument();
      window.history.back();
      expect(await screen.findByText("1 of 2 chapters done")).toBeInTheDocument();
      expect(window.location.hash).toBe(routeToHash(courseRoute));
      expect(document.querySelector(".course-cheer")).toBeNull();
    });

    it("falls back to the chapter for a final review of a chapter with steps not done", async () => {
      window.history.replaceState(null, "", routeToHash(reviewRoute));
      renderWorkspace(courseUseCases({ getCourse: vi.fn(async () => makeCourse(["q-1"])) }));
      // It resumes at the first step not done.
      expect(await screen.findByRole("heading", { name: "Step 2 of 2" })).toBeInTheDocument();
      expect(window.location.hash).toBe(routeToHash(chapterRoute));
      expect(screen.queryByRole("button", { name: "Start the final review" })).toBeNull();
    });

    it("goes on to the final review from the address of a chapter with no step, whose player never opens", async () => {
      window.history.replaceState(null, "", routeToHash(chapterRoute));
      renderWorkspace(courseUseCases({ getCourse: vi.fn(async () => makeSteplessCourse()) }));

      expect(
        await screen.findByRole("heading", { name: "Final review: Linked data" }),
      ).toBeInTheDocument();
      expect(window.location.hash).toBe(routeToHash(reviewRoute));
      // Its address would only come back here, so the trail doesn't link it.
      const trail = within(screen.getByRole("navigation", { name: "Breadcrumb" }));
      expect(trail.getByRole("link", { name: "Final review" })).toBeInTheDocument();
      expect(trail.queryByRole("link", { name: "Linked data" })).toBeNull();
    });

    it("opens a course from the strip on the course read behind it, not waiting for it again", async () => {
      const getCourse = vi
        .fn<UseCases["getCourse"]>()
        .mockResolvedValueOnce(makeCourse())
        .mockReturnValue(new Promise<never>(() => undefined));
      const useCases = courseUseCases({
        listLibraryDecks: vi.fn(async () => [courseLibraryDeck]),
        getCourse,
      });
      window.history.replaceState(
        null,
        "",
        routeToHash({ screen: "home", instanceUrl: instanceA.url }),
      );
      renderWorkspace(useCases);
      const strip = await screen.findByRole("complementary", { name: "Your courses" });
      await waitFor(() => expect(getCourse).toHaveBeenCalledOnce());
      await act(() => getCourse.mock.results[0]!.value);

      fireEvent.click(within(strip).getByRole("link", { name: "Solid fundamentals" }));

      expect(await screen.findByRole("link", { name: "Start the course" })).toBeInTheDocument();
      expect(window.location.hash).toBe(routeToHash(courseRoute));
    });

    it("shows a loading state while the course is read, and why it could not be", async () => {
      window.history.replaceState(null, "", routeToHash(courseRoute));
      const { unmount } = renderWorkspace(
        courseUseCases({ getCourse: vi.fn(() => new Promise<never>(() => undefined)) }),
      );
      expect(await screen.findByText("Loading the course…")).toBeInTheDocument();
      unmount();

      renderWorkspace(
        courseUseCases({
          getCourse: vi.fn(async () => {
            throw new Error("release unreachable");
          }),
        }),
      );
      expect(await screen.findByText("release unreachable")).toBeInTheDocument();
    });
  });

  describe("a linked deck's pictures", () => {
    const PICTURE = "https://author.example/p/card.svg";
    const SHOW = "Show pictures from author.example";
    const linked: Deck = { ...courseDeck, sourceUrl: "https://author.example/decks/pics/v1.ttl" };
    const place = { instanceUrl: instanceA.url, deckUrl: linked.url };
    const pictured: Card = {
      id: "card-1",
      url: `${linked.cardsDocumentUrl}#card-1`,
      front: { en: "A bridge" },
      back: { en: "En bro" },
      frontImageUrl: PICTURE,
      createdAt: "2026-09-21T10:00:00.000Z",
      formatVersion: CARD_FORMAT_VERSION,
    };
    const plan: LibraryUpgradePlan = {
      fromVersion: "1",
      toVersion: "2",
      releaseUrl: "https://author.example/decks/pics/v2.ttl",
      notes: [],
      add: [],
      change: [],
      retire: [pictured],
      restore: [],
      remove: [],
      about: [],
      kept: [],
      applied: [],
      gone: [],
      appliedAbout: [],
    };
    const picturedCards = courseCards.map((card) => ({ ...card, frontImageUrl: PICTURE }));
    const linkedCourse = (answered: string[]): Course => {
      const course = makeCourse(answered);
      return {
        ...course,
        deck: linked,
        release: { ...course.release, cards: picturedCards },
        cards: new Map(picturedCards.map((card) => [card.id, card])),
      };
    };

    it.each<[string, RouteRef, string?, string[]?]>([
      ["a deck's page", { screen: "deckDetail", ...place }],
      ["the browser", { screen: "browser", ...place }],
      ["a card's page", { screen: "card", ...place, cardUrl: pictured.url }],
      ["a course's page", { screen: "course", ...place }],
      [
        "a chapter's question",
        { screen: "courseChapter", ...place, chapterUrl: CH1 },
        "On to the question",
      ],
      [
        "a final review's question",
        { screen: "courseReview", ...place, chapterUrl: CH1 },
        "Start the final review",
        ["q-1", "q-2", "q-3"],
      ],
    ])("holds it back on %s until the learner chooses", async (_name, route, onward, answered) => {
      window.history.replaceState(null, "", routeToHash(route));
      const setDeckPictureHost = vi.fn(async () => linked);
      const { container } = renderWorkspace(
        makeUseCases({
          listInstances: vi.fn(async () => [instanceA]),
          listDecks: vi.fn(async () => [linked]),
          listCards: vi.fn(async () => [pictured]),
          getCourse: vi.fn(async () => linkedCourse(answered ?? [])),
          planLibraryUpgrade: vi.fn(async () => plan),
          setDeckPictureHost,
        }),
      );
      const picture = () => container.querySelector(`img[src="${PICTURE}"]`);
      if (onward !== undefined) {
        fireEvent.click(await screen.findByRole("button", { name: onward }));
      }

      const show = await screen.findByRole("button", { name: SHOW });
      expect(picture()).toBeNull();

      fireEvent.click(show);
      await waitFor(() => expect(picture()).not.toBeNull());
      expect(setDeckPictureHost).toHaveBeenCalledWith(linked, "author.example", true);
    });
  });
});
