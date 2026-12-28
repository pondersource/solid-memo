// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/preact";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import type { ComponentType } from "preact";
import { useEffect, useState } from "preact/hooks";
import { AppShell, SOLID_MEMO, STUDIO, type WorkspaceProps } from "./App";
import { Clock } from "./courseLinks";
import { Workspace } from "./Workspace";
import type { StorageConflicts } from "@solid-memo/application/storageConflicts";
import type { UseCases } from "@solid-memo/application/useCases";
import { AppError } from "@solid-memo/domain/appError";
import type { SolidAccount } from "@solid-memo/domain/account";
import type { WebIdDocument } from "@solid-memo/domain/webIdDocument";
import { POD_PROVIDERS } from "@solid-memo/domain/podProvider";
import type { EstablishedSession, Session } from "@solid-memo/domain/session";
import { PALETTES } from "@solid-memo/domain/palette";
import type { CustomPalette, ShownPalette } from "@solid-memo/domain/customPalette";
import { TEXT_SIZES } from "@solid-memo/domain/textSize";
import { makeUseCasesFake } from "../test/useCasesFake";
import { MAIN_ID } from "./SkipLink";
import { useInstanceTheme, useTheme } from "./theme";
import { queryKeys } from "./queryKeys";
import { loginWebIdKey, webIdKey } from "./remembered";
import { keptBy } from "../test/fakes/deviceValues";
import { loadLocale } from "./i18n";

vi.mock("./i18n", async (actual) => {
  const real = await actual<typeof import("./i18n")>();
  // The real fetch, which a test can have fail or wait.
  return { ...real, loadLocale: vi.fn(real.loadLocale) };
});

const session: Session = { webId: "https://alice.example/profile/card#me" };
const restored: EstablishedSession = { session, origin: "restored" };
const loggedIn: EstablishedSession = { session, origin: "login" };
const source = {
  repoUrl: "https://github.com/solid-memo/website",
  version: "0.1.0",
  commitSha: "8faa7e1bd2e6de2b6570d692fd2865bb4b3217ad",
};
function makeUseCases(overrides: Partial<UseCases> = {}): UseCases {
  return makeUseCasesFake(overrides);
}

/** The landing's sections, by their headings, in order. */
function landingSections() {
  return within(screen.getByRole("main"))
    .getAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);
}

/** Type a WebID into the signed-out landing's form and submit it. */
async function submitWebId(webId: string) {
  fireEvent.input(await screen.findByLabelText("WebID"), { target: { value: webId } });
  fireEvent.click(screen.getByRole("button", { name: "Log in with Solid" }));
}

function renderApp(
  useCases: UseCases,
  site: {
    appName?: string;
    providers?: typeof POD_PROVIDERS;
    now?: Date;
    subscribeStorage?: (listener: () => void) => () => void;
    storageConflicts?: StorageConflicts;
  } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  // A day of its own, so the logo is the everyday one whatever day the tests run.
  const now = site.now ?? new Date(2026, 5, 15, 12);
  const rendered = render(
    <QueryClientProvider client={queryClient}>
      <Clock.Provider value={() => now}>
        <AppShell
          useCases={useCases}
          source={source}
          appName={site.appName}
          subscribeStorage={site.subscribeStorage}
          storageConflicts={site.storageConflicts}
          providers={site.providers ?? POD_PROVIDERS}
          identity={SOLID_MEMO}
          workspace={Workspace}
        />
      </Clock.Provider>
    </QueryClientProvider>,
  );
  return { ...rendered, queryClient };
}

/** Chooses an item of the masthead's menu, as a press on Menu, then on the item, does. */
async function chooseFromMenu(name: string) {
  fireEvent.click(await screen.findByRole("button", { name: "Menu" }));
  fireEvent.click(screen.getByRole("menuitem", { name }));
}

describe("AppShell", () => {
  it("speaks the language the use cases pick from the browser's", async () => {
    const useCases = makeUseCases({ language: vi.fn(() => "sv" as const) });
    renderApp(useCases);
    expect(useCases.language).toHaveBeenCalledWith(navigator.languages);
    expect(await screen.findByText(/Skapad av/)).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("sv");
  });

  describe("theme", () => {
    /** A browser whose dark-mode wish can change while the app runs. */
    function fakeBrowserScheme(dark: boolean) {
      const listeners = new Set<() => void>();
      const query = {
        get matches() {
          return dark;
        },
        addEventListener: (_: string, listener: () => void) => listeners.add(listener),
        removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
      };
      vi.spyOn(window, "matchMedia").mockReturnValue(query as unknown as MediaQueryList);
      return {
        change(nowDark: boolean) {
          dark = nowDark;
          act(() => listeners.forEach((listener) => listener()));
        },
        listeners,
      };
    }

    afterEach(() => {
      vi.restoreAllMocks();
    });

    const instance = { url: "https://pod.example/solid-memo/main/", name: "Main" };

    /** Logged in, in an instance whose preferences hold `theme` (null: it has none yet). */
    function inInstance(
      theme: "system" | "light" | "dark" | null,
      overrides: Partial<UseCases> = {},
    ) {
      window.location.hash = "";
      return makeUseCases({
        restoreSession: vi.fn(async () => restored),
        listInstances: vi.fn(async () => [instance]),
        instanceTheme: vi.fn(async () => theme),
        ...overrides,
      });
    }

    it("follows the browser while nothing is chosen, as it changes", async () => {
      const browser = fakeBrowserScheme(true);
      const { unmount } = renderApp(makeUseCases());
      expect(
        await screen.findByRole("button", { name: "Switch to light mode" }),
      ).toBeInTheDocument();
      expect(document.documentElement.dataset.theme).toBe("dark");
      browser.change(false);
      expect(document.documentElement.dataset.theme).toBe("light");
      browser.change(true);
      expect(document.documentElement.dataset.theme).toBe("dark");
      unmount();
      await waitFor(() => expect(browser.listeners.size).toBe(0));
    });

    it("shows the theme chosen on this device, whatever the browser prefers", async () => {
      fakeBrowserScheme(true);
      renderApp(makeUseCases({ themeChoice: vi.fn(() => "light" as const) }));
      expect(
        await screen.findByRole("button", { name: "Switch to dark mode" }),
      ).toBeInTheDocument();
      expect(document.documentElement.dataset.theme).toBe("light");
    });

    it("switches theme on this device alone outside an instance", async () => {
      fakeBrowserScheme(false);
      const meta = document.createElement("meta");
      meta.name = "theme-color";
      // The palettes, for the browser's chrome to take the background from.
      const palettes = document.createElement("style");
      palettes.textContent = readFileSync(join(import.meta.dirname, "../palettes.css"), "utf8");
      document.head.append(meta, palettes);
      const useCases = makeUseCases();
      renderApp(useCases);
      fireEvent.click(await screen.findByRole("button", { name: "Switch to dark mode" }));
      expect(useCases.chooseTheme).toHaveBeenCalledWith("dark", null);
      expect(document.documentElement.dataset.theme).toBe("dark");
      expect(meta.content).toBe("#11171e");
      fireEvent.click(screen.getByRole("button", { name: "Switch to light mode" }));
      expect(document.documentElement.dataset.theme).toBe("light");
      expect(meta.content).toBe("#f7f6f1");
      await waitFor(() => expect(useCases.chooseTheme).toHaveBeenCalledTimes(2));
      expect(useCases.instanceTheme).not.toHaveBeenCalled();
      meta.remove();
      palettes.remove();
    });

    it("shows the theme the open instance's preferences hold, and keeps a new choice there", async () => {
      fakeBrowserScheme(false);
      const useCases = inInstance("dark");
      renderApp(useCases);
      await waitFor(() => expect(document.documentElement.dataset.theme).toBe("dark"));
      expect(useCases.instanceTheme).toHaveBeenCalledWith(instance.url);
      vi.mocked(useCases.instanceTheme).mockResolvedValue("light");
      fireEvent.click(screen.getByRole("button", { name: "Switch to light mode" }));
      expect(useCases.chooseTheme).toHaveBeenCalledWith("light", instance.url);
      // Read back from the pod once written.
      await waitFor(() => expect(useCases.instanceTheme).toHaveBeenCalledTimes(2));
      expect(document.documentElement.dataset.theme).toBe("light");
    });

    it("keeps the device's theme in an instance without preferences", async () => {
      fakeBrowserScheme(false);
      const useCases = inInstance(null, { themeChoice: vi.fn(() => "dark" as const) });
      renderApp(useCases);
      await waitFor(() => expect(useCases.instanceTheme).toHaveBeenCalledWith(instance.url));
      expect(document.documentElement.dataset.theme).toBe("dark");
    });

    it("puts back the pod's theme when a choice cannot be written there", async () => {
      fakeBrowserScheme(false);
      const useCases = inInstance("dark", {
        chooseTheme: vi.fn(async () => Promise.reject(new Error("412"))),
      });
      renderApp(useCases);
      await waitFor(() => expect(document.documentElement.dataset.theme).toBe("dark"));
      fireEvent.click(screen.getByRole("button", { name: "Switch to light mode" }));
      expect(document.documentElement.dataset.theme).toBe("light");
      await waitFor(() => expect(document.documentElement.dataset.theme).toBe("dark"));
    });

    it("reads the pod back only after the last of quick choices", async () => {
      fakeBrowserScheme(false);
      const writes: (() => void)[] = [];
      let unwritten = 0;
      const useCases = inInstance("dark", {
        chooseTheme: vi.fn(() => {
          unwritten += 1;
          return new Promise<void>((resolve) =>
            writes.push(() => {
              unwritten -= 1;
              resolve();
            }),
          );
        }),
        appearanceSettled: () => unwritten === 0,
      });
      renderApp(useCases);
      await waitFor(() => expect(document.documentElement.dataset.theme).toBe("dark"));
      fireEvent.click(screen.getByRole("button", { name: "Switch to light mode" }));
      fireEvent.click(screen.getByRole("button", { name: "Switch to dark mode" }));
      await act(async () => writes[0]());
      expect(useCases.instanceTheme).toHaveBeenCalledOnce();
      await act(async () => writes[1]());
      await waitFor(() => expect(useCases.instanceTheme).toHaveBeenCalledTimes(2));
    });
  });

  describe("palette and text size", () => {
    afterEach(() => {
      delete document.documentElement.dataset.palette;
      delete document.documentElement.dataset.textSize;
      document.documentElement.removeAttribute("style");
    });

    const INSTANCE_URL = "https://pod.example/solid-memo/main/";
    const READING: CustomPalette = {
      url: `${INSTANCE_URL}palettes.ttl#palette-reading`,
      title: { en: "Reading" },
      basedOn: "parchment",
      light: { "--text": "#2b2118" },
      dark: { "--text": "#ffffff" },
    };

    /** A workspace with a button for each palette and each text size, as the preferences have a choice for each. */
    function AppearanceWorkspace() {
      const {
        palette,
        customPalette,
        choosePalette,
        chooseCustomPalette,
        textSize,
        chooseTextSize,
      } = useTheme();
      return (
        <main id={MAIN_ID}>
          <p>{`Palette: ${customPalette === null ? "" : "reading over "}${palette}, text size: ${textSize}`}</p>
          {PALETTES.map((option) => (
            <button key={option} type="button" onClick={() => choosePalette(option)}>
              {option}
            </button>
          ))}
          <button type="button" onClick={() => chooseCustomPalette(READING)}>
            reading
          </button>
          {TEXT_SIZES.map((size) => (
            <button key={size} type="button" onClick={() => chooseTextSize(size)}>
              {size}
            </button>
          ))}
        </main>
      );
    }

    /** The same, in an open instance, whose preferences keep the choices. */
    function InstanceAppearanceWorkspace({ useCases }: WorkspaceProps) {
      useInstanceTheme(useCases, INSTANCE_URL);
      return <AppearanceWorkspace />;
    }

    /**
     * The same, saying which read of the text size it has handed on: its
     * effect runs after useInstanceTheme's, in the same flush, so once it
     * says so the read has been shown or left out.
     */
    function HandedOnWorkspace({ useCases }: WorkspaceProps) {
      useInstanceTheme(useCases, INSTANCE_URL);
      const read = useQuery({
        queryKey: queryKeys.instanceAppearancePart(INSTANCE_URL, "textSize"),
        queryFn: () => useCases.instanceTextSize(INSTANCE_URL),
      });
      const [handedOn, setHandedOn] = useState<string | null>();
      useEffect(() => setHandedOn(read.data), [read.data, read.dataUpdatedAt]);
      return (
        <>
          <p>{`Handed on: ${handedOn}`}</p>
          <AppearanceWorkspace />
        </>
      );
    }

    function renderAppearance(
      overrides: Partial<UseCases>,
      workspace: ComponentType<WorkspaceProps> = AppearanceWorkspace,
    ) {
      const useCases = makeUseCases({
        restoreSession: vi.fn(async () => ({
          session: { webId: "https://guest.invalid/profile#me", guest: true as const },
          origin: "restored" as const,
        })),
        ...overrides,
      });
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      render(
        <QueryClientProvider client={queryClient}>
          <AppShell
            useCases={useCases}
            source={source}
            providers={POD_PROVIDERS}
            identity={SOLID_MEMO}
            workspace={workspace}
          />
        </QueryClientProvider>,
      );
      return useCases;
    }

    it("shows the palette chosen on this device, and keeps a new choice there, the browser's chrome in its background", async () => {
      vi.spyOn(window, "matchMedia").mockReturnValue({
        matches: true,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      } as unknown as MediaQueryList);
      const meta = document.createElement("meta");
      meta.name = "theme-color";
      const palettes = document.createElement("style");
      palettes.textContent = readFileSync(join(import.meta.dirname, "../palettes.css"), "utf8");
      document.head.append(meta, palettes);
      const useCases = renderAppearance({ paletteChoice: vi.fn(() => "high-contrast" as const) });
      expect(await screen.findByText(/^Palette: high-contrast/)).toBeInTheDocument();
      expect(document.documentElement.dataset.palette).toBe("high-contrast");
      expect(meta.content).toBe("#000000");
      // Standard is no attribute at all, as index.html leaves it.
      fireEvent.click(screen.getByRole("button", { name: "standard" }));
      expect(useCases.choosePalette).toHaveBeenCalledWith("standard", null);
      expect(document.documentElement.dataset.palette).toBeUndefined();
      expect(meta.content).toBe("#11171e");
      meta.remove();
      palettes.remove();
      vi.restoreAllMocks();
    });

    it("shows the text at the size chosen on this device, and keeps a new choice there", async () => {
      const useCases = renderAppearance({ textSizeChoice: vi.fn(() => "larger" as const) });
      expect(await screen.findByText(/text size: larger$/)).toBeInTheDocument();
      expect(document.documentElement.dataset.textSize).toBe("larger");
      fireEvent.click(screen.getByRole("button", { name: "largest" }));
      expect(useCases.chooseTextSize).toHaveBeenCalledWith("largest", null);
      expect(document.documentElement.dataset.textSize).toBe("largest");
      // The default size is no attribute at all, as index.html leaves it.
      fireEvent.click(screen.getByRole("button", { name: "default" }));
      expect(screen.getByText(/text size: default$/)).toBeInTheDocument();
      expect(document.documentElement.dataset.textSize).toBeUndefined();
    });

    it("shows the palette and the text size the open instance's preferences hold, and keeps a new choice there", async () => {
      const useCases = renderAppearance(
        {
          instancePalette: vi.fn(async () => ({ palette: "parchment" as const, custom: null })),
          instanceTextSize: vi.fn(async () => "large" as const),
        },
        InstanceAppearanceWorkspace,
      );
      expect(await screen.findByText("Palette: parchment, text size: large")).toBeInTheDocument();
      await waitFor(() => expect(document.documentElement.dataset.palette).toBe("parchment"));
      expect(document.documentElement.dataset.textSize).toBe("large");
      vi.mocked(useCases.instancePalette).mockResolvedValue({
        palette: "high-contrast",
        custom: null,
      });
      fireEvent.click(screen.getByRole("button", { name: "high-contrast" }));
      expect(useCases.choosePalette).toHaveBeenCalledWith("high-contrast", INSTANCE_URL);
      // Read back from the pod once written.
      await waitFor(() => expect(useCases.instancePalette).toHaveBeenCalledTimes(2));
      vi.mocked(useCases.instanceTextSize).mockResolvedValue("largest");
      fireEvent.click(screen.getByRole("button", { name: "largest" }));
      expect(useCases.chooseTextSize).toHaveBeenCalledWith("largest", INSTANCE_URL);
      await waitFor(() => expect(useCases.instanceTextSize).toHaveBeenCalledTimes(3));
      expect(screen.getByText("Palette: high-contrast, text size: largest")).toBeInTheDocument();
    });

    it("paints a palette of the user's own over its base, in the theme shown, and takes its colors off for a built-in one", async () => {
      const root = document.documentElement;
      const useCases = renderAppearance(
        {
          customPaletteChoice: vi.fn(() => READING),
          paletteChoice: vi.fn(() => "parchment" as const),
        },
        AppearanceWorkspace,
      );
      expect(await screen.findByText(/^Palette: reading over parchment/)).toBeInTheDocument();
      expect(root.dataset.palette).toBe("parchment");
      expect(root.style.getPropertyValue("--text")).toBe("#2b2118");
      fireEvent.click(screen.getByRole("button", { name: "standard" }));
      expect(root.style.getPropertyValue("--text")).toBe("");
      expect(root.dataset.palette).toBeUndefined();
      fireEvent.click(screen.getByRole("button", { name: "reading" }));
      expect(useCases.chooseCustomPalette).toHaveBeenCalledWith(READING, null);
      expect(root.dataset.palette).toBe("parchment");
      expect(root.style.getPropertyValue("--text")).toBe("#2b2118");
    });

    it("paints a palette of the user's own in its dark colors in the dark theme", async () => {
      renderAppearance({
        themeChoice: vi.fn(() => "dark" as const),
        customPaletteChoice: vi.fn(() => READING),
        paletteChoice: vi.fn(() => "parchment" as const),
      });
      expect(await screen.findByText(/^Palette: reading over parchment/)).toBeInTheDocument();
      expect(document.documentElement.style.getPropertyValue("--text")).toBe("#ffffff");
    });

    it("shows the palette of the user's own the open instance's preferences name, and paints it again only as it changes", async () => {
      const root = document.documentElement;
      const useCases = renderAppearance(
        {
          instancePalette: vi.fn(async () => ({
            palette: "parchment" as const,
            custom: { ...READING },
          })),
        },
        InstanceAppearanceWorkspace,
      );
      expect(await screen.findByText(/^Palette: reading over parchment/)).toBeInTheDocument();
      await waitFor(() => expect(root.style.getPropertyValue("--text")).toBe("#2b2118"));
      // Chosen, written and read back the same: not painted again.
      fireEvent.click(screen.getByRole("button", { name: "reading" }));
      root.style.setProperty("--text", "#000000");
      await waitFor(() => expect(useCases.instancePalette).toHaveBeenCalledTimes(2));
      expect(root.style.getPropertyValue("--text")).toBe("#000000");
      // Read back changed: painted again.
      vi.mocked(useCases.instancePalette).mockResolvedValue({
        palette: "parchment",
        custom: { ...READING, light: { "--text": "#111111" } },
      });
      fireEvent.click(screen.getByRole("button", { name: "reading" }));
      await waitFor(() => expect(root.style.getPropertyValue("--text")).toBe("#111111"));
    });

    it("paints the device's copy of a palette, kept without its name, no more when the pod has the same colors", async () => {
      const root = document.documentElement;
      const useCases = renderAppearance(
        {
          customPaletteChoice: vi.fn(() => ({ ...READING, title: {} })),
          paletteChoice: vi.fn(() => "parchment" as const),
          instancePalette: vi.fn(async () => ({ palette: "parchment" as const, custom: READING })),
        },
        InstanceAppearanceWorkspace,
      );
      expect(await screen.findByText(/^Palette: reading over parchment/)).toBeInTheDocument();
      expect(root.style.getPropertyValue("--text")).toBe("#2b2118");
      root.style.setProperty("--text", "#000000");
      // The pod's palette, its name included, is read: the same colors are not painted again.
      await waitFor(() => expect(useCases.instancePalette).toHaveBeenCalled());
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(root.style.getPropertyValue("--text")).toBe("#000000");
    });

    it("shows no earlier choice that a read begun before a later one brings back", async () => {
      const reads: ((size: "default" | "large" | "largest") => void)[] = [];
      const writes: (() => void)[] = [];
      let unwritten = 0;
      const useCases = renderAppearance(
        {
          instancePalette: vi
            .fn<() => Promise<ShownPalette>>()
            .mockResolvedValueOnce({ palette: "parchment", custom: null })
            .mockResolvedValue({ palette: "high-contrast", custom: null }),
          instanceTextSize: vi
            .fn<() => Promise<"default" | "large" | "largest">>()
            .mockResolvedValueOnce("large")
            .mockImplementation(() => new Promise((resolve) => reads.push(resolve))),
          chooseTextSize: vi.fn(() => {
            unwritten += 1;
            return new Promise<void>((resolve) =>
              writes.push(() => {
                unwritten -= 1;
                resolve();
              }),
            );
          }),
          appearanceSettled: () => unwritten === 0,
        },
        HandedOnWorkspace,
      );
      expect(await screen.findByText("Palette: parchment, text size: large")).toBeInTheDocument();
      // The palette is written, and the pod read back, while the text size is chosen.
      fireEvent.click(screen.getByRole("button", { name: "high-contrast" }));
      await waitFor(() => expect(reads).toHaveLength(1));
      fireEvent.click(screen.getByRole("button", { name: "largest" }));
      // Read before the text size was chosen, it holds another: handed on while
      // the choice is still being written, not after (a fixed wait raced it).
      await act(async () => reads[0]!("default"));
      expect(await screen.findByText("Handed on: default")).toBeInTheDocument();
      expect(screen.getByText("Palette: high-contrast, text size: largest")).toBeInTheDocument();
      // Once the text size is written, its own read back is shown.
      await act(async () => writes[0]!());
      await waitFor(() => expect(reads).toHaveLength(2));
      await act(async () => reads[1]!("largest"));
      expect(await screen.findByText("Handed on: largest")).toBeInTheDocument();
      expect(useCases.chooseTextSize).toHaveBeenCalledWith("largest", INSTANCE_URL);
      expect(screen.getByText("Palette: high-contrast, text size: largest")).toBeInTheDocument();
    });

    it("puts back the pod's palette and text size when a choice cannot be written there", async () => {
      renderAppearance(
        {
          instancePalette: vi.fn(async () => ({ palette: "parchment" as const, custom: null })),
          instanceTextSize: vi.fn(async () => "large" as const),
          choosePalette: vi.fn(async () => Promise.reject(new Error("412"))),
          chooseTextSize: vi.fn(async () => Promise.reject(new Error("412"))),
        },
        InstanceAppearanceWorkspace,
      );
      expect(await screen.findByText("Palette: parchment, text size: large")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "color-vision" }));
      fireEvent.click(screen.getByRole("button", { name: "default" }));
      expect(screen.getByText("Palette: color-vision, text size: default")).toBeInTheDocument();
      expect(await screen.findByText("Palette: parchment, text size: large")).toBeInTheDocument();
    });
  });

  it("switches language, and keeps the choice", async () => {
    const useCases = makeUseCases();
    renderApp(useCases);
    fireEvent.input(await screen.findByRole("combobox", { name: "Language" }), {
      target: { value: "sv" },
    });
    expect(await screen.findByText(/Skapad av/)).toBeInTheDocument();
    expect(useCases.chooseLanguage).toHaveBeenCalledWith("sv");
    await waitFor(() => expect(document.documentElement.lang).toBe("sv"));
    await waitFor(() => expect(document.title).toBe("Logga in – Solid Memo"));
    fireEvent.input(screen.getByRole("combobox", { name: "Språk" }), { target: { value: "en" } });
    expect(await screen.findByText(/Created by/)).toBeInTheDocument();
    await waitFor(() => expect(document.documentElement.lang).toBe("en"));
  });

  it("stays in the language spoken when another's messages cannot be fetched, and says so", async () => {
    vi.mocked(loadLocale).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const useCases = makeUseCases();
    renderApp(useCases);
    fireEvent.input(await screen.findByRole("combobox", { name: "Language" }), {
      target: { value: "sv" },
    });
    await waitFor(() =>
      expect(screen.getAllByRole("alert").map((alert) => alert.textContent)).toContain(
        "Svenska could not be loaded. Check your connection and try again.",
      ),
    );
    expect(screen.getByText(/Created by/)).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
    expect(useCases.chooseLanguage).not.toHaveBeenCalled();
  });

  it("switches to the language chosen last, whichever language's messages come first", async () => {
    let swedish!: () => void;
    vi.mocked(loadLocale).mockReturnValueOnce(
      new Promise((resolve) => {
        swedish = resolve;
      }),
    );
    const useCases = makeUseCases();
    renderApp(useCases);
    const list = await screen.findByRole("combobox", { name: "Language" });
    fireEvent.input(list, { target: { value: "sv" } });
    fireEvent.input(list, { target: { value: "de" } });
    expect(await screen.findByText(/Erstellt von/)).toBeInTheDocument();
    await act(async () => swedish());
    expect(screen.getByText(/Erstellt von/)).toBeInTheDocument();
    expect(useCases.chooseLanguage).toHaveBeenCalledTimes(1);
    expect(useCases.chooseLanguage).toHaveBeenCalledWith("de");
  });

  describe("page structure", () => {
    it("starts with a link past the header that focuses the main content, leaving the route alone", async () => {
      window.location.hash = "#/";
      const { container } = renderApp(makeUseCases());
      await screen.findByRole("heading", { name: "Log in with your Pod" });
      const skip = screen.getByRole("link", { name: "Skip to content" });
      // The first thing in the page, so the first Tab stop.
      expect(container.firstElementChild).toBe(skip);
      fireEvent.click(skip);
      expect(screen.getByRole("main")).toHaveFocus();
      expect(window.location.hash).toBe("#/");
    });

    it("puts the open instance's links and menu in the banner, the links a navigation landmark", async () => {
      window.location.hash = "";
      const instance = { url: "https://pod.example/solid-memo/main/", name: "Main" };
      renderApp(
        makeUseCases({
          restoreSession: vi.fn(async () => restored),
          listInstances: vi.fn(async () => [instance]),
        }),
      );
      const links = await screen.findByRole("navigation", { name: "Instance" });
      // Disabled while the instance is read, then the instance's own.
      await waitFor(() => expect(links).not.toHaveAttribute("aria-busy"));
      expect(links.closest("header")).toBe(screen.getByRole("banner"));
      expect(within(links).getByRole("link", { name: "Statistics" })).toHaveAttribute(
        "href",
        "#/statistics?instance=https%3A%2F%2Fpod.example%2Fsolid-memo%2Fmain%2F",
      );
      fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Menu" }));
      const menu = within(screen.getByRole("group", { name: "Main" }));
      expect(menu.getByRole("menuitem", { name: "Switch instance" })).toHaveAttribute(
        "href",
        "#/instances",
      );
      fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
      // The main content opens on the screen, not on the site's header.
      expect(
        await within(screen.getByRole("main")).findByRole("heading", { name: "Decks" }),
      ).toBeInTheDocument();
      expect(
        within(screen.getByRole("main")).queryByRole("navigation", { name: "Instance" }),
      ).toBeNull();
    });
  });

  describe("as another app of the site (the Studio)", () => {
    function renderStudio(useCases: UseCases) {
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      return render(
        <QueryClientProvider client={queryClient}>
          <AppShell
            useCases={useCases}
            source={{ ...source, commitSha: null }}
            providers={POD_PROVIDERS}
            identity={STUDIO}
            workspace={Workspace}
          />
        </QueryClientProvider>,
      );
    }

    it("names itself, and shows its link out in the header before it is signed in", async () => {
      renderStudio(makeUseCases());
      expect(
        await screen.findByRole("heading", { level: 1, name: "Solid Memo Studio" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Manage the decks in your Solid Pod.")).toBeInTheDocument();
      // The maker's note is Solid Memo's own, not the Studio's.
      expect(screen.queryByText("— Anton Wiklund")).toBeNull();
      expect(
        within(screen.getByRole("banner")).getByRole("link", { name: "Back to Solid Memo" }),
      ).toHaveAttribute("href", "#/");
      await waitFor(() => expect(document.title).toBe("Log in – Solid Memo Studio"));
    });

    it("skips the Connected screen too when every instance says so", async () => {
      renderStudio(
        makeUseCases({
          restoreSession: vi.fn(async () => loggedIn),
          discoverAccount: vi.fn(async () => ({
            webId: session.webId,
            podUrl: "https://alice.example/",
          })),
          connectedScreenChoice: vi.fn(async () => ({ instances: [], skipped: true })),
        }),
      );
      expect(await screen.findByRole("link", { name: "Solid Memo Studio" })).toHaveAttribute(
        "href",
        "#/studio",
      );
      expect(screen.queryByRole("heading", { name: "Your Pod is connected." })).toBeNull();
    });

    it("links its wordmark to its own home once signed in", async () => {
      renderStudio(makeUseCases({ restoreSession: vi.fn(async () => restored) }));
      expect(await screen.findByRole("link", { name: "Solid Memo Studio" })).toHaveAttribute(
        "href",
        "#/studio",
      );
    });
  });

  describe("when the workspace fails while it renders", () => {
    const guestSession: Session = { webId: "https://guest.invalid/profile#me", guest: true };

    /** A workspace that throws on any route but the start, as a screen with a bug would. */
    function FragileWorkspace({ banner, children }: WorkspaceProps) {
      if (window.location.hash !== "#/") throw new Error("screen failed");
      return (
        <>
          <header class="site-header">{banner()}</header>
          <main id={MAIN_ID}>
            {children}
            <p>The deck list</p>
          </main>
        </>
      );
    }

    function renderFragile() {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      return render(
        <QueryClientProvider client={queryClient}>
          <AppShell
            useCases={makeUseCases({
              restoreSession: vi.fn(async () => ({
                session: guestSession,
                origin: "restored" as const,
              })),
            })}
            source={source}
            providers={POD_PROVIDERS}
            identity={SOLID_MEMO}
            workspace={FragileWorkspace}
          />
        </QueryClientProvider>,
      );
    }

    /**
     * Goes to `hash` once the window has said so: happy-dom fires
     * hashchange later, and a boundary that heard it only after the
     * workspace failed would render the screen again, a heading found
     * before it then gone from the page.
     */
    async function goTo(hash: string) {
      if (window.location.hash === hash) return;
      const changed = new Promise((resolve) =>
        window.addEventListener("hashchange", resolve, { once: true }),
      );
      window.location.hash = hash;
      await changed;
    }

    afterEach(async () => {
      vi.restoreAllMocks();
      await goTo("");
    });

    it("says so under the same masthead and above the same footer, which still work", async () => {
      await goTo("#/broken");
      renderFragile();
      const heading = await screen.findByRole("heading", {
        level: 2,
        name: "Something went wrong",
      });
      expect(within(screen.getByRole("main")).getByRole("heading", { level: 2 })).toBe(heading);
      await waitFor(() => expect(heading).toHaveFocus());
      const banner = screen.getByRole("banner");
      expect(within(banner).getByRole("link", { name: "Solid Memo" })).toHaveAttribute(
        "href",
        "#/",
      );
      expect(within(banner).getByRole("button", { name: "Switch to dark mode" })).toBeVisible();
      expect(screen.getByRole("contentinfo")).toHaveTextContent("Report an issue");
      // The masthead's own questions still come up, above the error.
      await chooseFromMenu("Discard");
      expect(
        within(screen.getByRole("main")).getByRole("region", {
          name: "Discard your study as a guest",
        }),
      ).toBeInTheDocument();
    });

    it("renders the workspace afresh at the start", async () => {
      await goTo("#/broken");
      renderFragile();
      fireEvent.click(await screen.findByRole("button", { name: "Go to the start" }));
      expect(await screen.findByText("The deck list")).toBeInTheDocument();
      expect(screen.queryByText("Something went wrong")).toBeNull();
    });
  });

  it("shows a restoring indicator while the session check is pending", () => {
    renderApp(
      makeUseCases({
        restoreSession: vi.fn(() => new Promise<null>(() => {})),
      }),
    );
    expect(screen.getByText("Restoring session…")).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent("Restoring session…");
    expect(
      within(screen.getByRole("banner")).getByRole("button", { name: "Switch to dark mode" }),
    ).toBeInTheDocument();
    expect(document.title).toBe("Solid Memo");
    expect(screen.getByRole("contentinfo")).toHaveTextContent("Created by antwika");
    expect(screen.getByRole("contentinfo")).toHaveTextContent("Version 0.1.0 (8faa7e1");
  });

  it("starts the Pod onboarding when no session is restored", async () => {
    const { container } = renderApp(makeUseCases());
    expect(
      await screen.findByRole("heading", { name: "Log in with your Pod" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Inrupt PodSpaces/ })).toHaveAttribute(
      "href",
      "https://start.inrupt.com/",
    );
    // The picture spells the product name, so it is the page's heading: the name is not shown twice.
    const heading = screen.getByRole("heading", { level: 1, name: "Solid Memo" });
    expect(within(heading).getByRole("img", { name: "Solid Memo" })).toBe(
      container.querySelector("img.hero"),
    );
    expect(heading).toHaveTextContent(/^$/);
    // Both are one link home, as the masthead's logo and name are.
    const home = screen.getByRole("link", { name: "Solid Memo" });
    expect(home).toHaveAttribute("href", "#/");
    expect(home).toContainElement(container.querySelector("img.hero"));
    // It moves in, unless the reader asks for reduced motion: then the browser shows the still one.
    expect(container.querySelector("img.hero")).toHaveAttribute(
      "src",
      expect.stringContaining("illustration.svg"),
    );
    const moving = container.querySelector("picture.illustration > source");
    expect(moving).toHaveAttribute("media", "(prefers-reduced-motion: no-preference)");
    expect(moving).toHaveAttribute("srcset", expect.stringContaining("illustration-animated.svg"));
    // The theme and language choices make the banner; the onboarding is the main content.
    const banner = screen.getByRole("banner");
    expect(within(banner).getByRole("combobox", { name: "Language" })).toBeInTheDocument();
    expect(
      within(screen.getByRole("main")).getByRole("heading", { name: "Log in with your Pod" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("Log in – Solid Memo"));
  });

  it.each([
    ["new-year", new Date(2026, 11, 31, 12)],
    ["easter", new Date(2027, 2, 28, 12)],
    ["midsummer", new Date(2027, 5, 25, 12)],
    ["halloween", new Date(2027, 9, 31, 12)],
    ["christmas", new Date(2027, 11, 24, 12)],
  ])("dresses the logo for a holiday, under the same name: %s", async (holiday, now) => {
    const { container } = renderApp(makeUseCases(), { now });
    await screen.findByRole("heading", { name: "Log in with your Pod" });
    expect(screen.getByRole("img", { name: "Solid Memo" })).toHaveAttribute(
      "src",
      expect.stringContaining(`illustration-${holiday}.svg`),
    );
    const moving = container.querySelector("picture.illustration > source");
    expect(moving).toHaveAttribute("media", "(prefers-reduced-motion: no-preference)");
    expect(moving).toHaveAttribute(
      "srcset",
      expect.stringContaining(`illustration-${holiday}-animated.svg`),
    );
  });

  it("starts the onboarding over from its home link, the form emptied", async () => {
    renderApp(makeUseCases());
    fireEvent.input(await screen.findByLabelText("WebID"), { target: { value: "https://" } });

    fireEvent.click(screen.getByRole("link", { name: "Solid Memo" }));

    expect(screen.getByRole("heading", { name: "Try it right away" })).toBeInTheDocument();
    expect(screen.getByLabelText("WebID")).toHaveValue("");
  });

  it("is called by the site's own name, and suggests the site's own Pod providers", async () => {
    const school = {
      id: "school",
      name: "Example School Pods",
      oidcIssuer: "https://pods.school.example/",
      signUpUrl: "https://school.example/join",
    };
    const { container } = renderApp(makeUseCases(), {
      appName: "Example School Cards",
      providers: [school],
    });
    // The picture spells another name: it is decorative, and the site's own name is the heading's text.
    expect(
      await screen.findByRole("heading", { level: 1, name: "Example School Cards" }),
    ).toHaveTextContent("Example School Cards");
    expect(container.querySelector("img.hero")).toHaveAttribute("alt", "");
    await waitFor(() => expect(document.title).toBe("Log in – Example School Cards"));
    expect(screen.getByRole("link", { name: /Example School Pods/ })).toHaveAttribute(
      "href",
      "https://school.example/join",
    );
    expect(screen.queryByRole("link", { name: /Inrupt PodSpaces/ })).toBeNull();
    // The maker's note is Solid Memo's own, not the site's.
    expect(screen.queryByText("— Anton Wiklund")).toBeNull();
  });

  it("shows a session-restore error (Error instance)", async () => {
    renderApp(
      makeUseCases({
        restoreSession: vi.fn(async () => {
          throw new Error("restore failed");
        }),
      }),
    );
    expect(await screen.findByText("restore failed")).toBeInTheDocument();
  });

  it("shows a session-restore error (non-Error rejection)", async () => {
    renderApp(
      makeUseCases({
        restoreSession: vi.fn(async () => {
          throw "plain failure";
        }),
      }),
    );
    expect(await screen.findByText("plain failure")).toBeInTheDocument();
  });

  it("leaves the loading screen for the login when a restore runs out of time", async () => {
    renderApp(
      makeUseCases({
        restoreSession: vi.fn(async () => {
          throw new AppError("restoreTimedOut", { seconds: 60 });
        }),
      }),
    );
    expect(await screen.findByText(/did not answer in time/)).toBeInTheDocument();
    expect(screen.getByLabelText("WebID")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Go back to your provider/ })).toBeNull();
  });

  it("shows the login, not the introduction, when a provider's answer is refused", async () => {
    renderApp(
      makeUseCases({
        restoreSession: vi.fn(async () => {
          throw new AppError("loginIssuerMissing", { issuer: "https://issuer.example/" });
        }),
      }),
    );
    expect(await screen.findByText(/did not say which provider/)).toBeInTheDocument();
    expect(screen.getByLabelText("WebID")).toBeInTheDocument();
  });

  it("offers the way back to a provider that never sent the learner back, and the login", async () => {
    const issuer = "https://issuer.example/";
    renderApp(
      makeUseCases({
        restoreSession: vi.fn(async () => {
          throw new AppError("restoreNotReturned", { issuer });
        }),
      }),
    );
    expect(await screen.findByText(/did not send you back/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Go back to your provider/ })).toHaveAttribute(
      "href",
      issuer,
    );
    expect(screen.getByLabelText("WebID")).toBeInTheDocument();
  });

  it.each([
    new AppError("restoreTimedOut", { seconds: 60 }),
    new AppError("restoreNotReturned", { issuer: "https://issuer.example/" }),
  ])("offers to forget a stored session a provider left unanswered ($code)", async (error) => {
    const forgetStoredSession = vi.fn(async () => undefined);
    renderApp(
      makeUseCases({
        restoreSession: vi.fn(async () => {
          throw error;
        }),
        hasStoredSession: vi.fn(async () => true),
        forgetStoredSession,
      }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Forget this session" }));
    expect(forgetStoredSession).toHaveBeenCalledOnce();
    // The plain landing page then: no error, and nothing more to forget.
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Forget this session" })).toBeNull(),
    );
    expect(screen.queryByText(/Solid Memo stopped restoring your session/)).toBeNull();
    expect(screen.queryByRole("link", { name: /Go back to your provider/ })).toBeNull();
    expect(screen.getByLabelText("WebID")).toBeInTheDocument();
  });

  it("offers nothing to forget when no session is stored, or the restore failed otherwise", async () => {
    const hasStoredSession = vi.fn(async () => false);
    const { unmount } = renderApp(
      makeUseCases({
        restoreSession: vi.fn(async () => {
          throw new AppError("restoreTimedOut", { seconds: 60 });
        }),
        hasStoredSession,
      }),
    );
    expect(await screen.findByText(/did not answer in time/)).toBeInTheDocument();
    expect(hasStoredSession).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Forget this session" })).toBeNull();
    unmount();

    // A store that can't be read offers nothing either.
    const unreadable = vi.fn(async () => {
      throw new Error("storage refused");
    });
    const second = renderApp(
      makeUseCases({
        restoreSession: vi.fn(async () => {
          throw new AppError("restoreNotReturned", { issuer: "https://issuer.example/" });
        }),
        hasStoredSession: unreadable,
      }),
    );
    expect(await screen.findByText(/did not send you back/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Forget this session" })).toBeNull();
    second.unmount();

    const notAsked = vi.fn(async () => true);
    renderApp(
      makeUseCases({
        restoreSession: vi.fn(async () => {
          throw new Error("restore failed");
        }),
        hasStoredSession: notAsked,
      }),
    );
    expect(await screen.findByText("restore failed")).toBeInTheDocument();
    expect(notAsked).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Forget this session" })).toBeNull();
  });

  it("shows why a session could not be forgotten, and stops offering it", async () => {
    renderApp(
      makeUseCases({
        restoreSession: vi.fn(async () => {
          throw new AppError("restoreTimedOut", { seconds: 60 });
        }),
        hasStoredSession: vi.fn(async () => true),
        forgetStoredSession: vi.fn(async () => {
          throw new Error("storage refused");
        }),
      }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Forget this session" }));
    expect(await screen.findByText("storage refused")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Forget this session" })).toBeNull();
  });

  it("logs in with the entered WebID and stays busy while redirecting", async () => {
    const loginWithWebId = vi.fn(() => new Promise<void>(() => {}));
    const useCases = makeUseCases({ loginWithWebId });
    renderApp(useCases);

    await submitWebId(session.webId);

    expect(loginWithWebId).toHaveBeenCalledWith(session.webId);
    expect(await screen.findByRole("button", { name: "Redirecting…" })).toBeInTheDocument();
  });

  describe("a WebID asked to be remembered", () => {
    it("is kept once the login with it has succeeded", async () => {
      const useCases = makeUseCases({ restoreSession: vi.fn(async () => loggedIn) });
      const kept = keptBy(useCases);
      kept.tab.set(loginWebIdKey, session.webId);
      renderApp(useCases);
      await waitFor(() => expect(kept.stored.get(webIdKey)).toBe(session.webId));
      expect(kept.tab.get(loginWebIdKey)).toBeUndefined();
    });

    it("is not kept by a session restored without a login", async () => {
      const useCases = makeUseCases({ restoreSession: vi.fn(async () => restored) });
      const kept = keptBy(useCases);
      kept.tab.set(loginWebIdKey, session.webId);
      renderApp(useCases);
      await waitFor(() => expect(kept.tab.get(loginWebIdKey)).toBeUndefined());
      expect(kept.stored.get(webIdKey)).toBeUndefined();
    });

    it("is not kept when the login fails", async () => {
      const useCases = makeUseCases({
        restoreSession: vi.fn(async () => {
          throw new AppError("loginIssuerMissing", { issuer: "https://issuer.example/" });
        }),
      });
      const kept = keptBy(useCases);
      kept.tab.set(loginWebIdKey, session.webId);
      renderApp(useCases);
      expect(await screen.findByLabelText("WebID")).toHaveValue("");
      expect(kept.tab.get(loginWebIdKey)).toBeUndefined();
      expect(kept.stored.get(webIdKey)).toBeUndefined();
    });
  });

  it("logs in at a suggested provider without a WebID", async () => {
    const loginWithProvider = vi.fn(() => new Promise<void>(() => {}));
    const useCases = makeUseCases({ loginWithProvider });
    renderApp(useCases);

    fireEvent.click(await screen.findByRole("button", { name: "Inrupt PodSpaces" }));

    expect(loginWithProvider).toHaveBeenCalledWith("https://login.inrupt.com");
    expect(useCases.loginWithWebId).not.toHaveBeenCalled();
    expect(await screen.findByRole("button", { name: "Redirecting…" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inrupt PodSpaces" })).toBeDisabled();
  });

  it("shows an error when a provider login cannot start", async () => {
    renderApp(
      makeUseCases({
        loginWithProvider: vi.fn(async () => {
          throw new Error("provider unreachable");
        }),
      }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "solidcommunity.net" }));

    expect(await screen.findByText("provider unreachable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "solidcommunity.net" })).toBeEnabled();
  });

  it("shows a login error (Error instance) and re-enables the form", async () => {
    renderApp(
      makeUseCases({
        loginWithWebId: vi.fn(async () => {
          throw new Error("issuer discovery failed");
        }),
      }),
    );

    await submitWebId(session.webId);
    expect(await screen.findByText("issuer discovery failed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log in with Solid" })).toBeEnabled();
  });

  it("shows a login error (non-Error rejection)", async () => {
    renderApp(
      makeUseCases({
        loginWithWebId: vi.fn(async () => {
          throw "login broke";
        }),
      }),
    );

    await submitWebId(session.webId);
    expect(await screen.findByText("login broke")).toBeInTheDocument();
  });

  it("skips onboarding and shows the app when a session is restored", async () => {
    const useCases = makeUseCases({
      restoreSession: vi.fn(async () => restored),
    });
    const { container } = renderApp(useCases);

    expect(
      await screen.findByRole("link", { name: `${session.webId} (opens in a new tab)` }),
    ).toBeInTheDocument();
    // One link home, the logo part of it: no second stop beside the name.
    const home = within(screen.getByRole("heading", { level: 1, name: "Solid Memo" })).getByRole(
      "link",
      { name: "Solid Memo" },
    );
    expect(home).toHaveAttribute("href", "#/");
    expect(home.querySelector("img.logo")).toHaveAttribute("alt", "");
    expect(
      screen.getAllByRole("link").filter((link) => link.getAttribute("href") === "#/"),
    ).toHaveLength(1);
    // The masthead, with the instance's links and its menu, makes the banner, above the main content.
    const banner = screen.getByRole("banner");
    expect(within(banner).getByRole("button", { name: "Menu" })).toBeInTheDocument();
    expect(container.querySelector("main .masthead")).toBeNull();
    expect(useCases.discoverAccount).not.toHaveBeenCalled();
    expect(screen.getByRole("contentinfo")).toHaveTextContent("Created by antwika");
    expect(screen.queryByText("WebID document")).toBeNull();
  });

  it("names the learner from their profile when a session is restored", async () => {
    const useCases = makeUseCases({
      restoreSession: vi.fn(async () => restored),
      viewWebIdDocument: vi.fn(async () => ({
        url: session.webId,
        subjects: [
          {
            url: session.webId,
            properties: [
              {
                predicate: "http://xmlns.com/foaf/0.1/name",
                values: [
                  {
                    type: "literal" as const,
                    value: "Alice",
                    dataType: "http://www.w3.org/2001/XMLSchema#string",
                  },
                ],
              },
            ],
          },
        ],
      })),
    });
    renderApp(useCases);

    expect(await screen.findByRole("link", { name: "Alice (opens in a new tab)" })).toHaveAttribute(
      "href",
      session.webId,
    );
    expect(screen.getByText(/Logged in as/)).toHaveTextContent("Logged in as Alice");
    expect(screen.getByText(/Logged in as/)).toHaveAttribute("title", "Logged in as Alice");
    expect(useCases.viewWebIdDocument).toHaveBeenCalledWith(session);
    expect(useCases.discoverAccount).not.toHaveBeenCalled();
  });

  it("holds the learner's name's place while their profile is read, not showing the WebID meanwhile", async () => {
    let answer: (document: WebIdDocument) => void = () => undefined;
    const useCases = makeUseCases({
      restoreSession: vi.fn(async () => restored),
      viewWebIdDocument: vi.fn(() => new Promise<WebIdDocument>((resolve) => (answer = resolve))),
    });
    const { container } = renderApp(useCases);

    const line = await screen.findByText(/Logged in as/);
    expect(line.querySelector(".name-skeleton")).not.toBeNull();
    expect(line).not.toHaveTextContent(session.webId);
    expect(line).not.toHaveAttribute("title");

    await waitFor(() => expect(useCases.viewWebIdDocument).toHaveBeenCalled());
    answer({ url: session.webId, subjects: [] });
    // A profile with no name: the WebID after all.
    expect(
      await screen.findByRole("link", { name: `${session.webId} (opens in a new tab)` }),
    ).toBeInTheDocument();
    expect(container.querySelector(".name-skeleton")).toBeNull();
  });

  it("keeps the banner and main content while the instances load", async () => {
    window.location.hash = "";
    const useCases = makeUseCases({
      restoreSession: vi.fn(async () => restored),
      listInstances: vi.fn(() => new Promise<never>(() => undefined)),
    });
    renderApp(useCases);

    const menu = await screen.findByRole("button", { name: "Menu" });
    const banner = screen.getByRole("banner");
    expect(banner).toContainElement(menu);
    expect(within(banner).getByRole("combobox", { name: "Language" })).toBeInTheDocument();
    // The instance's links hold their place, disabled, so the masthead does not move when they come.
    const links = within(banner).getByRole("navigation", { name: "Instance" });
    expect(links).toHaveAttribute("aria-busy", "true");
    for (const name of ["Statistics", "Studio"]) {
      const link = within(links).getByRole("link", { name });
      expect(link).toHaveAttribute("aria-disabled", "true");
      expect(link).not.toHaveAttribute("href");
    }
    // The menu works meanwhile: Log out is in it.
    fireEvent.click(menu);
    expect(screen.getByRole("menuitem", { name: "Log out" })).toBeInTheDocument();
    expect(
      within(screen.getByRole("main")).getByText("Loading your Solid Memo instances", {
        exact: false,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("id", MAIN_ID);
  });

  it("keeps the banner, with Log out, when the instances fail to load", async () => {
    const useCases = makeUseCases({
      restoreSession: vi.fn(async () => restored),
      listInstances: vi.fn(async () => {
        throw new Error("pod unreachable");
      }),
    });
    renderApp(useCases);

    await waitFor(() =>
      expect(within(screen.getByRole("main")).getByRole("alert")).toHaveTextContent(
        "pod unreachable",
      ),
    );
    fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Menu" }));
    expect(screen.getByRole("menuitem", { name: "Log out" })).toBeInTheDocument();
  });

  describe("after a completed login", () => {
    it("discovers the Pod, confirms the connection, then enters the app", async () => {
      let resolveAccount: (account: SolidAccount) => void = () => undefined;
      const useCases = makeUseCases({
        restoreSession: vi.fn(async () => loggedIn),
        discoverAccount: vi.fn(
          () => new Promise<SolidAccount>((resolve) => (resolveAccount = resolve)),
        ),
      });
      renderApp(useCases);

      expect(
        await screen.findByRole("heading", { name: "Discovering your Pod…" }),
      ).toBeInTheDocument();
      await waitFor(() => expect(document.title).toBe("Connecting your Pod – Solid Memo"));
      await waitFor(() => {
        expect(useCases.discoverAccount).toHaveBeenCalledWith(session);
      });
      // The workspace is not there yet.
      expect(screen.queryByRole("button", { name: "Menu" })).toBeNull();

      await act(async () =>
        resolveAccount({
          webId: session.webId,
          name: "Alice",
          podUrl: "https://alice.example/",
          oidcIssuer: "https://issuer.example",
        }),
      );
      expect(
        await screen.findByRole("heading", { name: "Your Pod is connected." }),
      ).toBeInTheDocument();
      expect(screen.getByText("https://alice.example/")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Continue" }));
      expect(await screen.findByRole("button", { name: "Menu" })).toBeInTheDocument();
      expect(screen.getByText(/Logged in as/)).toHaveTextContent("Logged in as Alice");
      // Whole in its title, where the Studio's header cuts it short.
      expect(screen.getByText(/Logged in as/)).toHaveAttribute("title", "Logged in as Alice");
      expect(screen.getByRole("link", { name: "Alice (opens in a new tab)" })).toHaveAttribute(
        "href",
        session.webId,
      );
      await waitFor(() => {
        expect(useCases.listInstances).toHaveBeenCalled();
      });
      // The workspace titles its screens from here on.
      await waitFor(() => expect(document.title).not.toBe("Connecting your Pod – Solid Memo"));
    });

    it("shows a discovery error and retries on request", async () => {
      const discoverAccount = vi
        .fn<UseCases["discoverAccount"]>()
        .mockRejectedValueOnce(new Error("profile unreachable"))
        .mockResolvedValueOnce({
          webId: session.webId,
          podUrl: "https://alice.example/",
        });
      renderApp(
        makeUseCases({
          restoreSession: vi.fn(async () => loggedIn),
          discoverAccount,
        }),
      );

      expect(await screen.findByText("profile unreachable")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));

      expect(
        await screen.findByRole("heading", { name: "Your Pod is connected." }),
      ).toBeInTheDocument();
      expect(discoverAccount).toHaveBeenCalledTimes(2);
    });

    describe("the Connected screen", () => {
      const instance = { url: "https://alice.example/solid-memo/main/", name: "Main" };
      const account: SolidAccount = {
        webId: session.webId,
        name: "Alice",
        podUrl: "https://alice.example/",
      };
      const CONNECTED = "Your Pod is connected.";
      const SKIP = "Don't show this screen after logging in";

      /** Whether the Connected screen's heading shows at any time from now. */
      function watchConnected() {
        let shown = false;
        const observer = new MutationObserver(() => {
          if (screen.queryByRole("heading", { name: CONNECTED }) !== null) shown = true;
        });
        observer.observe(document.body, { childList: true, subtree: true });
        return () => {
          observer.disconnect();
          return shown;
        };
      }

      /** Logging in, the account found with storage. */
      function loggingIn(overrides: Partial<UseCases> = {}) {
        return makeUseCases({
          restoreSession: vi.fn(async () => loggedIn),
          discoverAccount: vi.fn(async () => account),
          listInstances: vi.fn(async () => [instance]),
          ...overrides,
        });
      }

      it("is skipped when every instance says so: the app opens, named as logged in", async () => {
        const shown = watchConnected();
        renderApp(
          loggingIn({
            connectedScreenChoice: vi.fn(async () => ({ instances: [instance], skipped: true })),
          }),
        );
        expect(await screen.findByRole("button", { name: "Menu" })).toBeInTheDocument();
        expect(screen.getByText(/Logged in as/)).toHaveTextContent("Logged in as Alice");
        expect(shown()).toBe(false);
      });

      it("offers to skip it from now on, saved in every instance on Continue", async () => {
        const useCases = loggingIn();
        renderApp(useCases);
        expect(await screen.findByRole("heading", { name: CONNECTED })).toBeInTheDocument();
        fireEvent.click(screen.getByRole("checkbox", { name: SKIP }));
        fireEvent.click(screen.getByRole("button", { name: "Continue" }));
        expect(await screen.findByRole("button", { name: "Menu" })).toBeInTheDocument();
        expect(useCases.skipConnectedScreen).toHaveBeenCalledWith([instance]);
      });

      it("offers nothing to skip to a learner with no instances", async () => {
        const useCases = loggingIn({ listInstances: vi.fn(async () => []) });
        renderApp(useCases);
        expect(await screen.findByRole("heading", { name: CONNECTED })).toBeInTheDocument();
        expect(screen.queryByRole("checkbox", { name: SKIP })).toBeNull();
      });

      it("keeps discovering while the choice is read, and shows a failure or a missing Pod at once", async () => {
        const pending = () => new Promise<never>(() => undefined);
        const useCases = loggingIn({ connectedScreenChoice: vi.fn(pending) });
        const { unmount } = renderApp(useCases);
        await waitFor(() => expect(useCases.discoverAccount).toHaveBeenCalled());
        // The account is found: still Discovering while the choice is read.
        await act(async () => undefined);
        expect(screen.getByRole("heading", { name: "Discovering your Pod…" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: CONNECTED })).toBeNull();
        unmount();

        const failing = renderApp(
          loggingIn({
            connectedScreenChoice: vi.fn(pending),
            discoverAccount: vi.fn(async () => {
              throw new Error("profile unreachable");
            }),
          }),
        );
        expect(await screen.findByText("profile unreachable")).toBeInTheDocument();
        failing.unmount();

        renderApp(
          loggingIn({
            connectedScreenChoice: vi.fn(async () => ({ instances: [instance], skipped: true })),
            discoverAccount: vi.fn(async () => ({ webId: session.webId })),
          }),
        );
        expect(await screen.findByRole("heading", { name: "No Pod found" })).toBeInTheDocument();
      });

      it("reads the choice again on Try again", async () => {
        const useCases = loggingIn({
          discoverAccount: vi
            .fn<UseCases["discoverAccount"]>()
            .mockRejectedValueOnce(new Error("profile unreachable"))
            .mockResolvedValueOnce(account),
        });
        renderApp(useCases);
        fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
        expect(await screen.findByRole("heading", { name: CONNECTED })).toBeInTheDocument();
        expect(useCases.connectedScreenChoice).toHaveBeenCalledTimes(2);
      });

      it("is not asked about by a session restored without a login", async () => {
        const useCases = makeUseCases({ restoreSession: vi.fn(async () => restored) });
        renderApp(useCases);
        expect(await screen.findByRole("button", { name: "Menu" })).toBeInTheDocument();
        expect(useCases.connectedScreenChoice).not.toHaveBeenCalled();
      });
    });

    it("logs out from a failed discovery", async () => {
      const useCases = makeUseCases({
        restoreSession: vi.fn(async () => loggedIn),
        discoverAccount: vi.fn(async () => {
          throw new Error("profile unreachable");
        }),
      });
      renderApp(useCases);

      fireEvent.click(await screen.findByRole("button", { name: "Log out" }));
      await waitFor(() => {
        expect(useCases.logout).toHaveBeenCalledOnce();
      });
      expect(await screen.findByRole("button", { name: "Log in with Solid" })).toBeInTheDocument();
    });
  });

  it("drops to the login screen when the session expires", async () => {
    let expire: (() => void) | undefined;
    const useCases = makeUseCases({
      restoreSession: vi.fn(async () => restored),
      onSessionExpired: vi.fn((listener: () => void) => {
        expire = listener;
        return () => undefined;
      }),
    });
    renderApp(useCases);

    await screen.findByRole("link", { name: `${session.webId} (opens in a new tab)` });
    act(() => expire!());

    const alert = await screen.findByText("Your session has expired. Please log in again.");
    // Announced, focused and first after the tagline, before the login form.
    expect(alert).toHaveAttribute("role", "alert");
    expect(alert).toHaveFocus();
    expect(alert.previousElementSibling).toHaveClass("tagline");
    expect(landingSections()).toEqual(["Log in with your Pod", "Try it right away", "No Pod yet?"]);
    // Someone coming back knows why Solid Memo was made.
    expect(screen.queryByText("— Anton Wiklund")).toBeNull();

    // Home is the landing as on a first visit, without the reason the user came back.
    fireEvent.click(screen.getByRole("link", { name: "Solid Memo" }));
    expect(landingSections()).toEqual(["Try it right away", "Log in with your Pod", "No Pod yet?"]);
    // The maker's note comes right after the guest's offer, which stays in view first.
    const note = screen.getByText("— Anton Wiklund").closest("figure")!;
    expect(note.previousElementSibling).toHaveClass("guest-start");
    expect(screen.queryByText("Your session has expired. Please log in again.")).toBeNull();
  });

  describe("when the session expires", () => {
    /** The use cases with a restored session, and the word that it expired. */
    function expiring(overrides: Parameters<typeof makeUseCases>[0] = {}) {
      let expire: (() => void) | undefined;
      const useCases = makeUseCases({
        restoreSession: vi.fn(async () => restored),
        onSessionExpired: vi.fn((listener: () => void) => {
          expire = listener;
          return () => undefined;
        }),
        ...overrides,
      });
      return { useCases, expire: () => act(() => expire!()) };
    }

    it("restores the session as a reload does, and keeps the screen while the page reloads", async () => {
      const { useCases, expire } = expiring({
        // The page reloads: nothing settles here.
        recoverSession: vi.fn(() => new Promise<void>(() => {})),
      });
      renderApp(useCases);
      await screen.findByRole("button", { name: "Menu" });

      expire();
      await waitFor(() => expect(useCases.recoverSession).toHaveBeenCalledOnce());
      expect(screen.getByRole("button", { name: "Menu" })).toBeInTheDocument();
      expect(screen.queryByText("Your session has expired. Please log in again.")).toBeNull();
    });

    it("waits for the writes under way before it reloads", async () => {
      const { useCases, expire } = expiring();
      const { queryClient } = renderApp(useCases);
      await screen.findByRole("button", { name: "Menu" });
      /** A write under way, and what finishes it. */
      function writing() {
        let finish!: () => void;
        const written = queryClient
          .getMutationCache()
          .build(queryClient, { mutationFn: () => new Promise<void>((done) => (finish = done)) })
          .execute(undefined);
        return async () => {
          finish();
          await written;
          await new Promise((resolve) => setTimeout(resolve, 0));
        };
      }
      const [first, second] = [writing(), writing()];

      expire();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(useCases.recoverSession).not.toHaveBeenCalled();
      await first();
      expect(useCases.recoverSession).not.toHaveBeenCalled();
      await second();
      await waitFor(() => expect(useCases.recoverSession).toHaveBeenCalledOnce());
      expect(
        await screen.findByText("Your session has expired. Please log in again."),
      ).toBeInTheDocument();
    });

    it("stops waiting for writes that don't finish", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        const { useCases, expire } = expiring();
        const { queryClient } = renderApp(useCases);
        await screen.findByRole("button", { name: "Menu" });
        void queryClient
          .getMutationCache()
          .build(queryClient, { mutationFn: () => new Promise<void>(() => {}) })
          .execute(undefined);

        expire();
        await act(async () => {
          await vi.advanceTimersByTimeAsync(10_000);
        });
        expect(useCases.recoverSession).toHaveBeenCalledOnce();
      } finally {
        vi.useRealTimers();
      }
    });

    it("drops to the login screen when the session can't be restored", async () => {
      const { useCases, expire } = expiring({
        recoverSession: vi.fn(async () => {
          throw new Error("sessionStorage refused");
        }),
      });
      renderApp(useCases);
      await screen.findByRole("button", { name: "Menu" });

      expire();
      expect(
        await screen.findByText("Your session has expired. Please log in again."),
      ).toBeInTheDocument();
    });
  });

  describe("when another tab logs out", () => {
    /** The use cases, and the word of another tab's logout. */
    function hearing(overrides: Parameters<typeof makeUseCases>[0]) {
      let heard: (() => void) | undefined;
      const useCases = makeUseCases({
        ...overrides,
        onLoggedOutElsewhere: vi.fn((listener: () => void) => {
          heard = listener;
          return () => undefined;
        }),
      });
      return { useCases, hear: () => act(() => heard!()) };
    }

    it("goes to the landing, logging in first, its cache cleared, starting no logout", async () => {
      const { useCases, hear } = hearing({ restoreSession: vi.fn(async () => restored) });
      const { queryClient } = renderApp(useCases);
      await screen.findByRole("button", { name: "Menu" });
      queryClient.setQueryData(["pod data"], "kept until now");

      hear();

      expect(await screen.findByRole("button", { name: "Log in with Solid" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Menu" })).toBeNull();
      expect(landingSections()).toEqual([
        "Log in with your Pod",
        "Try it right away",
        "No Pod yet?",
      ]);
      expect(queryClient.getQueryData(["pod data"])).toBeUndefined();
      // No expired session: nothing went wrong.
      expect(screen.queryByText("Your session has expired. Please log in again.")).toBeNull();
      expect(useCases.logout).not.toHaveBeenCalled();
    });

    it("leaves a guest's study alone", async () => {
      const { useCases, hear } = hearing({
        restoreSession: vi.fn(async () => ({
          session: {
            webId: "https://guest.solid-memo.invalid/profile/card#me",
            guest: true as const,
          },
          origin: "restored" as const,
        })),
      });
      const { queryClient } = renderApp(useCases);
      const banner = await screen.findByText(/You are trying Solid Memo as a guest/);
      queryClient.setQueryData(["guest data"], "kept");

      hear();

      expect(banner).toBeInTheDocument();
      expect(queryClient.getQueryData(["guest data"])).toBe("kept");
    });

    it("leaves a landing page as it is", async () => {
      const { useCases, hear } = hearing({});
      renderApp(useCases);
      await screen.findByRole("button", { name: "Log in with Solid" });
      const before = landingSections();

      hear();

      expect(landingSections()).toEqual(before);
    });
  });

  it("logs out to the landing, logging in first", async () => {
    const useCases = makeUseCases({
      restoreSession: vi.fn(async () => restored),
    });
    renderApp(useCases);

    await chooseFromMenu("Log out");

    await waitFor(() => {
      expect(useCases.logout).toHaveBeenCalledOnce();
    });
    expect(await screen.findByRole("button", { name: "Log in with Solid" })).toBeInTheDocument();
    expect(landingSections()).toEqual(["Log in with your Pod", "Try it right away", "No Pod yet?"]);
  });

  describe("as a guest", () => {
    const guest: Session = {
      webId: "https://guest.solid-memo.invalid/profile/card#me",
      guest: true,
    };

    it("starts studying without logging in, in an instance named in the reader's language", async () => {
      const useCases = makeUseCases();
      renderApp(useCases);
      fireEvent.click(await screen.findByRole("button", { name: "Try it without logging in" }));
      expect(await screen.findByText(/You are trying Solid Memo as a guest/)).toHaveAttribute(
        "title",
        expect.stringMatching(/^You are trying Solid Memo as a guest/),
      );
      expect(useCases.startGuest).toHaveBeenCalledWith("My study");
      fireEvent.click(screen.getByRole("button", { name: "Menu" }));
      expect(screen.getByRole("menuitem", { name: "Discard" })).toBeInTheDocument();
      expect(screen.queryByRole("menuitem", { name: "Log out" })).toBeNull();
      expect(useCases.findGuestStudy).not.toHaveBeenCalled();
    });

    it("starts a guest's study at once from a link to a release, without the landing page", async () => {
      window.history.replaceState(
        null,
        "",
        "#/try?url=https%3A%2F%2Fbob.example%2Freleases%2Frivers%2Fv1.ttl",
      );
      const useCases = makeUseCases();
      renderApp(useCases);
      expect(await screen.findByText(/You are trying Solid Memo as a guest/)).toBeInTheDocument();
      expect(useCases.startGuest).toHaveBeenCalledWith("My study");
      window.history.replaceState(null, "", window.location.pathname);
    });

    describe("from a link to a library deck", () => {
      const link = "#/try?deck=https%3A%2F%2Fsolid-memo.com%2Fdecks%2Findex.ttl%23capitals";
      afterEach(() => {
        window.history.replaceState(null, "", window.location.pathname);
      });

      it("starts a guest's study at once, without the landing page", async () => {
        window.history.replaceState(null, "", link);
        const useCases = makeUseCases();
        renderApp(useCases);
        expect(await screen.findByText(/You are trying Solid Memo as a guest/)).toBeInTheDocument();
        expect(useCases.startGuest).toHaveBeenCalledWith("My study");
      });

      it("goes on with the session there is, a guest's or the user's", async () => {
        window.history.replaceState(null, "", link);
        const useCases = makeUseCases({ restoreSession: vi.fn(async () => restored) });
        renderApp(useCases);
        expect(await screen.findByRole("button", { name: "Menu" })).toBeInTheDocument();
        expect(useCases.startGuest).not.toHaveBeenCalled();
      });

      it("starts a guest's study when the link is followed from the landing page", async () => {
        const listening = vi.spyOn(window, "addEventListener");
        const useCases = makeUseCases();
        renderApp(useCases);
        await screen.findByRole("button", { name: "Try it without logging in" });
        // The landing page listens once its effects have run, after it is shown.
        await waitFor(() =>
          expect(listening.mock.calls.filter(([type]) => type === "hashchange")).not.toHaveLength(
            0,
          ),
        );
        listening.mockRestore();
        window.history.replaceState(null, "", "#/instances");
        fireEvent(window, new Event("hashchange"));
        expect(useCases.startGuest).not.toHaveBeenCalled();
        window.history.replaceState(null, "", link);
        fireEvent(window, new Event("hashchange"));
        expect(await screen.findByText(/You are trying Solid Memo as a guest/)).toBeInTheDocument();
        expect(useCases.startGuest).toHaveBeenCalledOnce();
      });

      it("shows the landing page, with why, when a guest's study cannot start", async () => {
        window.history.replaceState(null, "", link);
        renderApp(
          makeUseCases({ startGuest: vi.fn(async () => Promise.reject(new Error("no storage"))) }),
        );
        expect(await screen.findByText("no storage")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Try it without logging in" })).toBeEnabled();
      });
    });

    it("shows why a guest's study could not start", async () => {
      const useCases = makeUseCases({
        startGuest: vi.fn(async () => Promise.reject(new Error("no storage"))),
      });
      renderApp(useCases);
      fireEvent.click(await screen.findByRole("button", { name: "Try it without logging in" }));
      expect(await screen.findByText("no storage")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Try it without logging in" })).toBeEnabled();
    });

    it("goes on with a guest's study restored, and logs in from it to keep it", async () => {
      const loginWithWebId = vi.fn(() => new Promise<void>(() => {}));
      const useCases = makeUseCases({
        restoreSession: vi.fn(async () => ({ session: guest, origin: "restored" as const })),
        loginWithWebId,
      });
      renderApp(useCases);
      fireEvent.click(await screen.findByRole("button", { name: "Keep my study: log in" }));
      expect(screen.getByText(/Log in to keep your study/)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Try it without logging in" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Back to my study" }));
      expect(await screen.findByText(/You are trying Solid Memo as a guest/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Keep my study: log in" }));
      fireEvent.input(screen.getByLabelText("WebID"), { target: { value: session.webId } });
      fireEvent.click(screen.getByRole("button", { name: "Log in with Solid" }));
      expect(loginWithWebId).toHaveBeenCalledWith(session.webId);
    });

    it("discards a guest's study once the guest confirms it", async () => {
      const useCases = makeUseCases({
        restoreSession: vi.fn(async () => ({ session: guest, origin: "restored" as const })),
      });
      renderApp(useCases);
      const menu = await screen.findByRole("button", { name: "Menu" });
      await chooseFromMenu("Discard");
      // The question takes the focus, read out as its description; Cancel gives it back.
      const region = screen.getByRole("region", { name: "Discard your study as a guest" });
      expect(region).toHaveTextContent("This cannot be undone.");
      expect(region).toHaveFocus();
      expect(region).toHaveAccessibleDescription(/This cannot be undone\./);
      screen.getByRole("button", { name: "Cancel" }).focus();
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(screen.queryByRole("region", { name: "Discard your study as a guest" })).toBeNull();
      expect(menu).toHaveFocus();
      // Escape cancels too.
      await chooseFromMenu("Discard");
      fireEvent.keyDown(screen.getByRole("region", { name: "Discard your study as a guest" }), {
        key: "Escape",
      });
      expect(screen.queryByRole("region", { name: "Discard your study as a guest" })).toBeNull();
      expect(menu).toHaveFocus();
      await chooseFromMenu("Discard");
      fireEvent.keyDown(screen.getByRole("region", { name: "Discard your study as a guest" }), {
        key: "Enter",
      });
      expect(
        screen.getByRole("region", { name: "Discard your study as a guest" }),
      ).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(useCases.discardGuest).not.toHaveBeenCalled();
      await chooseFromMenu("Discard");
      fireEvent.click(screen.getByRole("button", { name: "Delete it" }));
      expect(
        await screen.findByRole("heading", { name: "Log in with your Pod" }),
      ).toBeInTheDocument();
      expect(useCases.discardGuest).toHaveBeenCalledOnce();
    });

    it("says why a guest's study could not be discarded", async () => {
      const useCases = makeUseCases({
        restoreSession: vi.fn(async () => ({ session: guest, origin: "restored" as const })),
        discardGuest: vi.fn(async () => Promise.reject(new Error("storage refused"))),
      });
      renderApp(useCases);
      await chooseFromMenu("Discard");
      fireEvent.click(screen.getByRole("button", { name: "Delete it" }));
      expect(
        (await screen.findByText("storage refused")).closest("[role=alert]"),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Delete it" })).toHaveAttribute(
        "aria-disabled",
        "false",
      );
      // Trying again clears the error first, so the same failure is said again.
      vi.mocked(useCases.discardGuest).mockReturnValueOnce(new Promise(() => {}));
      const deleteIt = screen.getByRole("button", { name: "Delete it" });
      deleteIt.focus();
      fireEvent.click(deleteIt);
      await waitFor(() => expect(screen.queryByText("storage refused")).toBeNull());
      // While it deletes, the buttons keep the focus and do nothing.
      await waitFor(() => expect(deleteIt).toHaveAttribute("aria-disabled", "true"));
      expect(deleteIt).toHaveFocus();
      fireEvent.click(deleteIt);
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      fireEvent.keyDown(screen.getByRole("region", { name: "Discard your study as a guest" }), {
        key: "Escape",
      });
      expect(useCases.discardGuest).toHaveBeenCalledTimes(2);
      expect(
        screen.getByRole("region", { name: "Discard your study as a guest" }),
      ).toBeInTheDocument();
    });

    it("offers a user who logged in the study a guest left in this browser", async () => {
      const useCases = makeUseCases({
        restoreSession: vi.fn(async () => restored),
        findGuestStudy: vi.fn(async () => ({
          instances: [
            {
              instance: { url: "https://guest.solid-memo.invalid/solid-memo/", name: "My study" },
              deckCount: 2,
            },
          ],
        })),
      });
      renderApp(useCases);
      expect(await screen.findByText(/My study has 2 decks/)).toBeInTheDocument();
    });
  });
});

it("accepts a widget connection completed after the initial session check", async () => {
  let changed!: () => void;
  const restore = vi.fn<UseCases["restoreSession"]>().mockResolvedValue(null);
  const stop = vi.fn();
  const view = renderApp(makeUseCases({ restoreSession: restore }), {
    subscribeStorage: (listener) => {
      changed = listener;
      return stop;
    },
  });
  await waitFor(() => expect(restore).toHaveBeenCalledOnce());
  await act(async () => {
    changed();
  });
  restore.mockResolvedValue(restored);
  await act(async () => {
    changed();
  });
  expect(restore).toHaveBeenCalledTimes(3);
  await act(async () => {
    view.unmount();
  });
  await waitFor(() => expect(stop).toHaveBeenCalled());
});

it("tells of a change the connected storage replaced, logged in or not", async () => {
  renderApp(makeUseCases({ restoreSession: vi.fn(async () => null) }), {
    storageConflicts: {
      watch: (listener) => {
        listener({
          url: "https://pod.example/a/catalog.ttl#deck-1",
          kind: "deck",
          deleted: false,
          restore: async () => undefined,
        });
        return () => undefined;
      },
    },
  });
  expect(
    await screen.findByText(
      "A deck was also changed on another device. That version is shown now.",
    ),
  ).toBeInTheDocument();
});
