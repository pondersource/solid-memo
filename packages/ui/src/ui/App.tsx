// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import type { ComponentChildren, ComponentType } from "preact";
import { useEffect, useId, useRef, useState } from "preact/hooks";
import { profileNameOf, type SolidAccount } from "@solid-memo/domain/account";
import { AppError } from "@solid-memo/domain/appError";
import type { Locale } from "@solid-memo/domain/locale";
import {
  parsePalette,
  type CustomPalette,
  type ShownPalette,
} from "@solid-memo/domain/customPalette";
import type { Palette } from "@solid-memo/domain/palette";
import type { TextSize } from "@solid-memo/domain/textSize";
import { resolveTheme, type Theme, type ThemeChoice } from "@solid-memo/domain/theme";
import { type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import type { StorageConflicts } from "@solid-memo/application/storageConflicts";
import type { UseCases } from "@solid-memo/application/useCases";
import type { PodProvider } from "@solid-memo/domain/podProvider";
import type { Session } from "@solid-memo/domain/session";
import illustrationAnimatedUrl from "../assets/illustration-animated.svg";
import illustrationUrl from "../assets/illustration.svg";
import christmasAnimatedUrl from "../assets/illustration-christmas-animated.svg";
import christmasUrl from "../assets/illustration-christmas.svg";
import easterAnimatedUrl from "../assets/illustration-easter-animated.svg";
import easterUrl from "../assets/illustration-easter.svg";
import halloweenAnimatedUrl from "../assets/illustration-halloween-animated.svg";
import halloweenUrl from "../assets/illustration-halloween.svg";
import midsummerAnimatedUrl from "../assets/illustration-midsummer-animated.svg";
import midsummerUrl from "../assets/illustration-midsummer.svg";
import newYearAnimatedUrl from "../assets/illustration-new-year-animated.svg";
import newYearUrl from "../assets/illustration-new-year.svg";
import { MenuItem } from "./ActionsMenu";
import { type Banner, MastheadActions } from "./MastheadActions";
import { type Holiday, holidayOf } from "./holiday";
import { useClock } from "./courseLinks";
import { ErrorBoundary, SomethingWentWrong } from "./ErrorBoundary";
import { ErrorMessage } from "./ErrorMessage";
import { ExternalLink } from "./ExternalLink";
import { Footer, type SiteSource } from "./Footer";
import { RepoUrl } from "./ReportMistake";
import { AppVersion } from "./WhatsNew";
import { I18nProvider, loadLocale, useI18n, type MessageKey } from "./i18n";
import { LanguageSelector } from "./LanguageSelector";
import { Loading } from "./Loading";
import { MakerNote } from "./onboarding/MakerNote";
import { PodWaitStatus } from "./PodWaitStatus";
import { StorageConflictNotice } from "./StorageConflictNotice";
import { OnboardingFlow } from "./onboarding/OnboardingFlow";
import { PodConnectionScreen } from "./onboarding/PodConnectionScreen";
import { useConnectedScreen } from "./onboarding/useConnectedScreen";
import { usePanelFocus } from "./panelFocus";
import {
  applyCustomColors,
  applyPalette,
  applyTextSize,
  applyTheme,
  browserTheme,
  DARK_QUERY,
  ThemeProvider,
} from "./theme";
import { ThemeToggle } from "./ThemeToggle";
import { AppName, useDocumentTitle } from "./documentTitle";
import { MAIN_ID, SkipLink } from "./SkipLink";
import { parseHash, STUDIO_PATH } from "./router";
import { keepStudyFiguresFresh } from "./studyFigures";
import { queries } from "./queries";
import { queryKeys } from "./queryKeys";
import { DeviceValues } from "./deviceValues";
import { settleLoginWebId } from "./remembered";

/** What an app built on AppShell calls itself, as messages in the user's language. */
export interface AppIdentity {
  /** Its name: the landing page's heading, the masthead's wordmark, and the end of every document title. */
  name: MessageKey;
  /** What it is for, under the name on the landing page. */
  tagline: MessageKey;
  /** Its home, as a hash: where the masthead's wordmark links to. */
  home: string;
  /**
   * A link out of the app in the header of the screens before its
   * workspace (the Studio's way back to Solid Memo); the workspace shows
   * its own.
   */
  headerLink?: { href: string; label: MessageKey };
}

/** What an app's signed-in part is given: the session, and what goes above and at the top of its screens. */
export interface WorkspaceProps {
  useCases: UseCases;
  session: Session;
  /** What the site header shows first (the top bar and the masthead). */
  banner: Banner;
  /** What the main content starts with (a guest's discard question). */
  children?: ComponentChildren;
}

/** Solid Memo itself, the learner's app. */
export const SOLID_MEMO: AppIdentity = {
  name: "app.documentTitle",
  tagline: "app.tagline",
  home: "#/",
};

/**
 * Solid Memo Studio, which shares the site's page with Solid Memo at the
 * hashes under `#/studio` (docs/studio.md), with a way back to Solid
 * Memo before the user is in. It is said here, not in the Studio, so
 * the page names the Studio while the Studio's code is still loading.
 */
export const STUDIO: AppIdentity = {
  name: "studio.name",
  tagline: "studio.tagline",
  home: `#${STUDIO_PATH}`,
  headerLink: { href: "#/", label: "studio.backToApp" },
};

/**
 * An app in whichever state it is in, between a link past the header
 * to the main content and the site-wide footer, in the language the user chose
 * (else their browser's, else English) and the theme they chose (else
 * their browser's): restoring the session, the landing page and its
 * login, the connected Pod, then the app's own `workspace` under the
 * masthead. Every app on the site shares it (Solid Memo, the Studio), so
 * a session, the language and the theme are the same in each. A workspace
 * that fails while it renders gives way to "Something went wrong" under
 * the same masthead and above the same footer (ErrorBoundary), so the way
 * home, the language, the theme and the footer's links still work.
 */
export function AppShell({
  useCases,
  source,
  appName,
  providers,
  connectStorage,
  subscribeStorage,
  storageConflicts,
  identity,
  workspace,
}: {
  useCases: UseCases;
  /** The code the site runs and where it is, for the footer. */
  source: SiteSource;
  /** What the site calls itself, in place of Solid Memo in every language; Solid Memo when absent. */
  appName?: string;
  /** The Pod providers suggested at login and for creating a Pod. */
  providers: readonly PodProvider[];
  connectStorage?: () => void;
  subscribeStorage?: (listener: () => void) => () => void;
  /** The changes made here that the connected storage replaced; none on a storage that tells of none. */
  storageConflicts?: StorageConflicts;
  identity: AppIdentity;
  workspace: ComponentType<WorkspaceProps>;
}) {
  const [locale, setLocale] = useState<Locale>(() => useCases.language(navigator.languages));

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  // The language chosen last: one whose messages come after a later choice's is not switched to.
  const latestLocale = useRef(locale);

  /** Speak `chosen` once its messages are here (loadLocale); until then, the screen stays as it is. */
  async function chooseLocale(chosen: Locale) {
    latestLocale.current = chosen;
    await loadLocale(chosen);
    if (latestLocale.current !== chosen) return;
    useCases.chooseLanguage(chosen);
    setLocale(chosen);
  }

  const queryClient = useQueryClient();
  // Every change made, in the app or the Studio, has the statistics read again.
  useEffect(() => keepStudyFiguresFresh(queryClient), [queryClient]);

  const [themeChoice, setThemeChoice] = useState<ThemeChoice>(() => useCases.themeChoice());
  const [preferredTheme, setPreferredTheme] = useState<Theme>(browserTheme);
  const theme = resolveTheme(themeChoice, preferredTheme);
  const [palette, setPalette] = useState<Palette>(() => useCases.paletteChoice());
  const [customPalette, setCustomPalette] = useState<CustomPalette | null>(() =>
    useCases.customPaletteChoice(),
  );

  useEffect(() => {
    applyPalette(palette);
    applyCustomColors(customPalette, theme);
    applyTheme(theme);
  }, [palette, customPalette, theme]);

  // The browser's theme as it changes (the OS going dark at dusk), shown while the choice is "system".
  useEffect(() => {
    const query = matchMedia(DARK_QUERY);
    const follow = () => setPreferredTheme(query.matches ? "dark" : "light");
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, []);

  const [textSize, setTextSize] = useState<TextSize>(() => useCases.textSizeChoice());

  useEffect(() => {
    applyTextSize(textSize);
  }, [textSize]);

  // The open instance, whose preferences keep the choices once it has them.
  const themeInstance = useRef<string | null>(null);
  // The signed-in WebID and the open instance: the user's own servers, whose waits are told first.
  const [webId, setWebId] = useState<string | null>(null);
  const [openInstance, setOpenInstance] = useState<string | null>(null);

  /** Keep a choice of theme, palette or text size: on the device, and in the open instance's preferences. */
  function keepChoice(write: (instanceUrl: string | null) => Promise<void>) {
    const instanceUrl = themeInstance.current;
    void write(instanceUrl)
      .catch(() => undefined)
      .finally(() => {
        // Read back what the pod holds (which undoes a failed write), unless another choice is on its way.
        if (!useCases.appearanceSettled() || instanceUrl === null) return;
        void queryClient.invalidateQueries({
          queryKey: queryKeys.instanceAppearance(instanceUrl),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.preferences(instanceUrl),
        });
      });
  }

  /**
   * Shows what a read of the instance's preferences holds, unless a
   * choice made since is still being written (appearanceSettled): a read
   * begun before it would put the earlier choice back, and the choice's
   * own read back comes once it is written.
   */
  function adopting<T>(adopt: (value: T) => void): (value: T) => void {
    return (value) => {
      if (useCases.appearanceSettled()) adopt(value);
    };
  }

  function chooseTheme(chosen: ThemeChoice) {
    setThemeChoice(chosen);
    keepChoice((instanceUrl) => useCases.chooseTheme(chosen, instanceUrl));
  }

  function choosePalette(chosen: Palette) {
    setPalette(chosen);
    setCustomPalette(null);
    keepChoice((instanceUrl) => useCases.choosePalette(chosen, instanceUrl));
  }

  /** A palette of the user's own is one of an instance's, chosen while it is open. */
  function chooseCustomPalette(chosen: CustomPalette) {
    setPalette(chosen.basedOn);
    setCustomPalette(chosen);
    keepChoice((instanceUrl) => useCases.chooseCustomPalette(chosen, instanceUrl!));
  }

  /** The palette a read of the instance shows; a palette of the user's own read again the same is kept as it is, and not painted again. */
  function adoptPalette(shown: ShownPalette) {
    setPalette(shown.palette);
    // Compared as the rules have them (parsePalette), without the name,
    // which the device's copy doesn't keep: the same colors in any order
    // are the same palette.
    const same = (palette: CustomPalette | null) => {
      const parsed = palette && parsePalette(palette);
      return JSON.stringify(parsed && { ...parsed, title: {} });
    };
    setCustomPalette((was) => (same(was) === same(shown.custom) ? was : shown.custom));
  }

  function chooseTextSize(chosen: TextSize) {
    setTextSize(chosen);
    keepChoice((instanceUrl) => useCases.chooseTextSize(chosen, instanceUrl));
  }

  return (
    <I18nProvider locale={locale} appName={appName} onChoose={chooseLocale}>
      <ThemeProvider
        choice={themeChoice}
        preferred={preferredTheme}
        onChoose={chooseTheme}
        onFollowInstance={(instanceUrl) => {
          themeInstance.current = instanceUrl;
          setOpenInstance(instanceUrl);
        }}
        onAdopt={adopting(setThemeChoice)}
        palette={palette}
        customPalette={customPalette}
        onChoosePalette={choosePalette}
        onChooseCustomPalette={chooseCustomPalette}
        onAdoptPalette={adopting(adoptPalette)}
        textSize={textSize}
        onChooseTextSize={chooseTextSize}
        onAdoptTextSize={adopting(setTextSize)}
      >
        <AppName.Provider value={identity.name}>
          <RepoUrl.Provider value={source.repoUrl}>
            <AppVersion.Provider value={source.version}>
              <DeviceValues.Provider value={useCases}>
                <SkipLink />
                <PodWaitStatus
                  useCases={useCases}
                  own={[webId, openInstance].filter((address) => address !== null)}
                />
                {storageConflicts !== undefined && (
                  <StorageConflictNotice
                    useCases={useCases}
                    conflicts={storageConflicts}
                    loggedIn={webId !== null}
                  />
                )}
                <AppContent
                  connectStorage={connectStorage}
                  subscribeStorage={subscribeStorage}
                  useCases={useCases}
                  onSession={setWebId}
                  source={source}
                  providers={providers}
                  identity={identity}
                  workspace={workspace}
                />
                <Footer source={source} />
              </DeviceValues.Provider>
            </AppVersion.Provider>
          </RepoUrl.Provider>
        </AppName.Provider>
      </ThemeProvider>
    </I18nProvider>
  );
}

/**
 * Whether a hash is a link to a library deck or a release (#/try), which
 * anyone may follow: without a session, it starts a guest's study
 * (docs/guest-mode.md), or opens the one this browser has.
 */
function opensAsGuest(hash: string): boolean {
  const screen = parseHash(hash)?.screen;
  return screen === "try" || screen === "tryRelease";
}

/** The login screen's error once the session expired: not a failure to report, but why the user is back. */
const SESSION_EXPIRED = Symbol("session expired");

/** How long an expired session waits on the writes under way before the page reloads, in milliseconds. */
const WRITES_SETTLE_MS = 10_000;

/**
 * Settles once no write is under way, or WRITES_SETTLE_MS from now: a
 * reload would cut off a write the pod may have taken half of.
 */
function writesSettled(queryClient: QueryClient): Promise<void> {
  return new Promise((resolve) => {
    const settle = () => {
      stopWatching();
      clearTimeout(timer);
      resolve();
    };
    const stopWatching = queryClient.getMutationCache().subscribe(() => {
      if (queryClient.isMutating() === 0) settle();
    });
    const timer = setTimeout(settle, WRITES_SETTLE_MS);
    if (queryClient.isMutating() === 0) settle();
  });
}

/** The provider that never sent the learner back, to go back to in their own time; none for any other error. */
function providerNotReturning(error: unknown): string | null {
  return error instanceof AppError && error.code === "restoreNotReturned"
    ? String(error.vars.issuer)
    : null;
}

/** Whether a restore was stopped with no answer from the provider, which may never give one. */
function restoreUnanswered(error: unknown): boolean {
  return (
    error instanceof AppError &&
    (error.code === "restoreTimedOut" || error.code === "restoreNotReturned")
  );
}

/**
 * The learner's name for the masthead: the account's, once discovered
 * after a login; read from the WebID document alone when a restored
 * session skips discovery. `reading` while that document is on its way,
 * so the masthead can hold the name's place rather than show the WebID
 * for a moment.
 */
function useProfileName(
  useCases: UseCases,
  session: Session | null,
  connecting: boolean,
  account: SolidAccount | undefined,
): { name: string | undefined; reading: boolean } {
  const enabled = session?.guest !== true && !connecting && account === undefined;
  const profileNameQuery = useQuery({
    ...queries.webIdDocument(useCases, session),
    select: (document) => profileNameOf(document, session!.webId),
    enabled,
  });
  return {
    name: account?.name ?? profileNameQuery.data,
    reading: enabled && profileNameQuery.isPending,
  };
}

function AppContent({
  useCases,
  onSession,
  source,
  providers,
  connectStorage,
  subscribeStorage,
  identity,
  workspace: AppWorkspace,
}: {
  useCases: UseCases;
  /** Told the session's WebID each time the session changes, null without one. */
  onSession: (webId: string | null) => void;
  source: SiteSource;
  providers: readonly PodProvider[];
  connectStorage?: () => void;
  subscribeStorage?: (listener: () => void) => () => void;
  identity: AppIdentity;
  workspace: ComponentType<WorkspaceProps>;
}) {
  const queryClient = useQueryClient();
  const { t, tx, errorText } = useI18n();
  const [checkingSession, setCheckingSession] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => onSession(session?.webId ?? null), [session]);
  const [connecting, setConnecting] = useState(false);
  const [returning, setReturning] = useState(false);
  // Counts the landing's home link's presses: each starts the onboarding afresh.
  const [landingVisit, setLandingVisit] = useState(0);
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState<unknown>(null);
  // A session stored that a provider left unanswered: the learner may forget it, as no restore ends it.
  const [stuckSession, setStuckSession] = useState(false);
  // Said in whatever language the user reads by the time it shows, not as an error's message.
  const authText = authError === SESSION_EXPIRED ? t("app.sessionExpired") : errorText(authError);
  // A guest on their way to logging in, to keep their study; and one about to discard it.
  const [guestLoggingIn, setGuestLoggingIn] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  // Read when another tab logs out, whenever that comes: a guest's study is no login's to end.
  const loggedIn = useRef(false);
  loggedIn.current = session !== null && session.guest !== true;

  /** Back to the landing, for someone returning, with nothing of the session's left on screen. */
  function leaveSession(reason: unknown) {
    setSession(null);
    setConnecting(false);
    setReturning(true);
    setAuthError(reason);
    queryClient.clear();
  }

  useEffect(() => {
    void (async () => {
      try {
        const established = await useCases.restoreSession();
        // A WebID the learner asked to remember is kept once its login has succeeded.
        settleLoginWebId(
          established?.origin === "login" ? established.session.webId : null,
          useCases,
        );
        if (established !== null) {
          setSession(established.session);
          setConnecting(established.origin === "login");
        } else if (opensAsGuest(window.location.hash)) {
          setSession(await useCases.startGuest(t("guest.instanceName")));
        }
      } catch (e) {
        settleLoginWebId(null, useCases);
        setAuthError(e);
        // They had a session or were logging in: the login is what they need next, not the introduction.
        setReturning(true);
        if (restoreUnanswered(e)) {
          setStuckSession(await useCases.hasStoredSession().catch(() => false));
        }
      } finally {
        setCheckingSession(false);
      }
    })();
  }, [useCases]);

  useEffect(
    () =>
      subscribeStorage?.(() => {
        void useCases
          .restoreSession()
          .then((established) => {
            if (established) {
              setSession(established.session);
              setConnecting(false);
              setAuthError(null);
            }
          })
          .catch(setAuthError);
      }),
    [useCases, subscribeStorage],
  );

  useEffect(() => {
    // Restored as a reload restores it, once the writes under way are done; the login only if the page stays.
    return useCases.onSessionExpired(() => {
      void writesSettled(queryClient)
        .then(() => useCases.recoverSession())
        // A tab that can't keep the mark (sessionStorage refused) can't recover: the login is next.
        .catch(() => undefined)
        .then(() => leaveSession(SESSION_EXPIRED));
    });
  }, [useCases, queryClient]);

  useEffect(() => {
    return useCases.onLoggedOutElsewhere(() => {
      if (loggedIn.current) leaveSession(null);
    });
  }, [useCases, queryClient]);

  const accountQuery = useQuery({ ...queries.account(useCases, session), enabled: connecting });
  const { name: profileName, reading: readingName } = useProfileName(
    useCases,
    session,
    connecting,
    accountQuery.data,
  );
  const connected = useConnectedScreen({
    useCases,
    session,
    connecting,
    account: accountQuery,
    onEnter: () => setConnecting(false),
  });

  async function startLogin(login: () => Promise<void>) {
    setAuthError(null);
    setBusy(true);
    try {
      await login();
    } catch (e) {
      setAuthError(e);
      setBusy(false);
    }
  }

  async function handleTryAsGuest() {
    setAuthError(null);
    setBusy(true);
    try {
      setSession(await useCases.startGuest(t("guest.instanceName")));
    } catch (e) {
      setAuthError(e);
    } finally {
      setBusy(false);
    }
  }

  // A link to a library deck or a release followed on the landing page, the page not
  // loaded again, starts a guest's study as one that loads the page does.
  useEffect(() => {
    if (checkingSession || session !== null || busy) return;
    const follow = () => {
      if (opensAsGuest(window.location.hash)) void handleTryAsGuest();
    };
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [checkingSession, session, busy]);

  async function handleDiscardGuest() {
    setAuthError(null);
    setBusy(true);
    try {
      await useCases.discardGuest();
      setSession(null);
      setConfirmingDiscard(false);
      setAuthError(null);
      queryClient.clear();
    } catch (e) {
      setAuthError(e);
    } finally {
      setBusy(false);
    }
  }

  /** The landing's home link: back to its first step, as on a first visit. */
  function handleLandingHome() {
    setReturning(false);
    setAuthError(null);
    setLandingVisit((visit) => visit + 1);
  }

  /** Forgets a session whose provider left its restore unanswered: the plain landing page then. */
  async function handleForgetSession() {
    setBusy(true);
    try {
      await useCases.forgetStoredSession();
      setStuckSession(false);
      setAuthError(null);
    } catch (e) {
      setAuthError(e);
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await useCases.logout();
    leaveSession(null);
  }

  // Signed out, or a guest logging in to keep their study: the guest's study stays where it is meanwhile.
  const signedOut = !session || (session.guest === true && guestLoggingIn);
  // The workspace titles its own screens.
  useDocumentTitle(
    checkingSession
      ? []
      : signedOut
        ? [t("app.landingTitle")]
        : connecting
          ? [t("app.connectingTitle")]
          : null,
  );

  if (checkingSession) {
    return (
      <>
        <SiteHeader link={identity.headerLink} />
        <main id={MAIN_ID} tabIndex={-1}>
          <Loading label={t("app.restoringSession")} />
        </main>
      </>
    );
  }

  if (signedOut) {
    const guest = session?.guest === true;
    const provider = providerNotReturning(authError);
    return (
      <>
        <SiteHeader link={identity.headerLink} />
        <main id={MAIN_ID} tabIndex={-1} class="landing">
          <Hero
            name={t(identity.name)}
            home={{ href: identity.home, onFollow: handleLandingHome }}
          />
          <p class="tagline">{guest ? t("app.loginToKeep") : t(identity.tagline)}</p>
          {/* First and focused: after the session expired the whole screen
              changed under the user, and this says why. */}
          <ErrorMessage error={authText} focus />
          {provider !== null && (
            <p>
              <ExternalLink url={provider}>{t("app.backToProvider")}</ExternalLink>
            </p>
          )}
          {stuckSession && restoreUnanswered(authError) && (
            <div class="onboarding-actions">
              <button onClick={() => void handleForgetSession()} disabled={busy}>
                {t("app.forgetSession")}
              </button>
            </div>
          )}
          <OnboardingFlow
            connectStorage={connectStorage}
            key={landingVisit}
            providers={providers}
            busy={busy}
            returning={returning || guest}
            onLogin={(webId) => void startLogin(() => useCases.loginWithWebId(webId))}
            onLoginWithProvider={(provider) =>
              void startLogin(() => useCases.loginWithProvider(provider.oidcIssuer))
            }
            onTryAsGuest={guest ? undefined : () => void handleTryAsGuest()}
            // The maker's own words: Solid Memo's, not a renamed site's.
            note={t(identity.name) === PICTURE_NAME ? <MakerNote /> : undefined}
          />
          {guest && (
            <div class="onboarding-actions">
              <button onClick={() => setGuestLoggingIn(false)} disabled={busy}>
                {t("app.backToStudy")}
              </button>
            </div>
          )}
        </main>
      </>
    );
  }

  if (connecting) {
    return (
      <>
        <SiteHeader link={identity.headerLink} />
        <main id={MAIN_ID} tabIndex={-1} class="landing">
          <Hero name={t(identity.name)} />
          <PodConnectionScreen
            account={accountQuery.data}
            busy={accountQuery.isFetching || connected.waiting}
            error={errorText(accountQuery.error)}
            offerSkip={connected.offerSkip}
            onRetry={() => {
              void accountQuery.refetch();
              connected.retry();
            }}
            onContinue={connected.enter}
            onLogout={handleLogout}
          />
        </main>
      </>
    );
  }

  /*
   * The masthead: the name, who is in, then what the workspace links to
   * and one menu of what is used now and then, Log out last. A guest's
   * "Keep my study" stays in sight, the one thing a guest should not miss.
   */
  const banner: Banner = (nav) => (
    <>
      <TopBar />
      <div class="masthead">
        <div class="masthead-title">
          {/* One link home: the logo beside the name is part of it, not a second stop. */}
          <h1>
            <a class="brand" href={identity.home}>
              <Illustration class="logo" alt="" width={60} height={40} />
              <span class="wordmark">{t(identity.name)}</span>
            </a>
          </h1>
          {/* Its title the whole line, once it is known, for where it is cut short (the Studio's header). */}
          {session.guest === true ? (
            <p class="session-line" title={t("app.guestLine")}>
              {t("app.guestLine")}
            </p>
          ) : (
            <p
              class="session-line"
              title={
                profileName === undefined ? undefined : t("app.loggedInAs", { name: profileName })
              }
            >
              {tx("app.loggedInAs", {
                name: readingName ? (
                  <span class="name-skeleton" />
                ) : (
                  <ExternalLink url={session.webId}>{profileName}</ExternalLink>
                ),
              })}
            </p>
          )}
        </div>
        <MastheadActions
          nav={nav}
          lead={
            session.guest === true && (
              <button onClick={() => setGuestLoggingIn(true)}>{t("app.keepStudy")}</button>
            )
          }
        >
          {session.guest === true ? (
            <MenuItem danger onSelect={() => setConfirmingDiscard(true)}>
              {t("app.discardGuest")}
            </MenuItem>
          ) : (
            <MenuItem onSelect={() => void handleLogout()}>{t("app.logOut")}</MenuItem>
          )}
        </MastheadActions>
      </div>
    </>
  );
  const discardConfirm = confirmingDiscard && (
    <DiscardGuestConfirm
      busy={busy}
      onDiscard={() => void handleDiscardGuest()}
      onCancel={() => setConfirmingDiscard(false)}
    >
      <ErrorMessage error={authText} />
    </DiscardGuestConfirm>
  );

  return (
    <ErrorBoundary
      fallback={(error, reset) => (
        <>
          <header class="site-header">{banner()}</header>
          <main id={MAIN_ID} tabIndex={-1} class="workspace">
            {discardConfirm}
            <SomethingWentWrong error={error} source={source} onTryAgain={reset} />
          </main>
        </>
      )}
    >
      <AppWorkspace useCases={useCases} session={session} banner={banner}>
        {discardConfirm}
      </AppWorkspace>
    </ErrorBoundary>
  );
}

/** The theme and language choices above every screen. */
function TopBar() {
  return (
    <div class="top-bar">
      <ThemeToggle />
      <LanguageSelector />
    </div>
  );
}

/** The site header of the screens before the workspace: the top bar, and the app's link out, if it has one. */
function SiteHeader({ link }: { link: AppIdentity["headerLink"] }) {
  const { t } = useI18n();
  return (
    <header class="site-header">
      <TopBar />
      {link !== undefined && (
        <p class="header-link">
          <a href={link.href}>{t(link.label)}</a>
        </p>
      )}
    </header>
  );
}

/** The landing picture, still and moving in, on a usual day and dressed for each holiday. */
const PICTURES: Readonly<Record<Holiday | "usual", { still: string; animated: string }>> = {
  usual: { still: illustrationUrl, animated: illustrationAnimatedUrl },
  "new-year": { still: newYearUrl, animated: newYearAnimatedUrl },
  easter: { still: easterUrl, animated: easterAnimatedUrl },
  midsummer: { still: midsummerUrl, animated: midsummerAnimatedUrl },
  halloween: { still: halloweenUrl, animated: halloweenAnimatedUrl },
  christmas: { still: christmasUrl, animated: christmasAnimatedUrl },
};

/**
 * The landing picture, also the masthead's logo: moving in as it loads,
 * or still for a reader who asks for reduced motion, whom the browser
 * gives the still one. On a holiday (holidayOf) it is the same
 * picture dressed for it.
 */
function Illustration({
  alt,
  ...rest
}: {
  class: string;
  alt: string;
  width: number;
  height: number;
}) {
  const picture = PICTURES[holidayOf(useClock()()) ?? "usual"];
  return (
    <picture class="illustration">
      <source media="(prefers-reduced-motion: no-preference)" srcset={picture.animated} />
      <img src={picture.still} alt={alt} {...rest} />
    </picture>
  );
}

/** The name the landing picture spells out in its letters. */
const PICTURE_NAME = "Solid Memo";

/**
 * The landing picture and the app's name as the page's heading. Where
 * the name is what the picture spells, the picture is the heading, so
 * the name is not shown twice; any other name (the Studio's, a site's
 * own) is the heading's text under the picture, which is then
 * decorative. Given `home`, they are one link home, which the landing
 * follows by starting over (pressed where the hash already is home, the
 * link alone would not change a thing).
 */
function Hero({ name, home }: { name: string; home?: { href: string; onFollow: () => void } }) {
  const hero =
    name === PICTURE_NAME ? (
      <h1 class="hero-heading">
        <Illustration class="hero" alt={name} width={640} height={427} />
      </h1>
    ) : (
      <>
        <Illustration class="hero" alt="" width={640} height={427} />
        <h1>{name}</h1>
      </>
    );
  if (home === undefined) return hero;
  return (
    <a class="brand hero-brand" href={home.href} onClick={home.onFollow}>
      {hero}
    </a>
  );
}

/**
 * The question before a guest's study is deleted, below the masthead
 * button that asks it. It takes the focus, so the question is read out;
 * Cancel (or Escape) gives the focus back to that button. While it
 * deletes, the buttons keep the focus (aria-disabled).
 */
function DiscardGuestConfirm({
  busy,
  onDiscard,
  onCancel,
  children,
}: {
  busy: boolean;
  onDiscard: () => void;
  onCancel: () => void;
  /** The deletion's error, if any. */
  children: ComponentChildren;
}) {
  const { t } = useI18n();
  const ref = usePanelFocus<HTMLDivElement>();
  const questionId = useId();
  return (
    <div
      ref={ref}
      class="warning"
      role="region"
      aria-label={t("app.discardRegion")}
      aria-describedby={questionId}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !busy) onCancel();
      }}
    >
      <p id={questionId}>{t("app.discardConfirm")}</p>
      <div class="edit-actions">
        <button
          class="danger"
          onClick={() => {
            if (!busy) onDiscard();
          }}
          aria-disabled={busy}
        >
          {t("app.discardYes")}
        </button>
        <button
          onClick={() => {
            if (!busy) onCancel();
          }}
          aria-disabled={busy}
        >
          {t("app.cancel")}
        </button>
      </div>
      {children}
    </div>
  );
}
