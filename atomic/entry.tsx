// SPDX-FileCopyrightText: 2026 Ponder Source contributors
//
// SPDX-License-Identifier: MIT

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "preact";
import { createAppUseCases } from "@solid-memo/composition/appUseCases";
import { createLocalPod } from "@solid-memo/solid/localPod";
import type { SolidSession } from "@solid-memo/solid/solidSession";
import { ErrorGuard } from "@solid-memo/ui/ErrorGuard";
import { loadLocale } from "@solid-memo/ui/i18n";
import { boundedQueryKeyHash } from "@solid-memo/ui/queryKeys";
import { retryable } from "@solid-memo/ui/retryable";
import css from "@solid-memo/ui/style.css?inline";
import studioCss from "../apps/studio/src/ui/studio.css?inline";
import { Site } from "../apps/web/src/App";
import { version } from "../package.json";
import { type AtomicDrive, driveResourceStore } from "./driveStore";
import { migrateCards } from "./migrateCards";
import { siteDocuments } from "./siteDocuments";

const origin = "https://flashcards.storage.pondersource.invalid/";
const profile = `${origin}profile/card`;
const webId = `${profile}#me`;
const session = { webId };
const hosted = "https://solid-memo.pondersource.com/";

function driveSession(fetch: typeof globalThis.fetch): SolidSession {
  const never = () => () => undefined;
  const managed = async (): Promise<never> => {
    throw new Error("Atomic Drive manages this session.");
  };
  return {
    fetch,
    webId: () => webId,
    sessionGateway: {
      restore: async () => ({ session, origin: "restored" }),
      onSessionExpired: never,
      onReturnedWithoutSession: never,
      discoverOidcIssuer: managed,
      login: managed,
      loginWithIssuer: managed,
      logout: managed,
      hasStoredSession: async () => true,
      forgetStoredSession: managed,
    },
  };
}

async function devicePreferences(store: AtomicDrive): Promise<Storage> {
  const values = new Map(
    Object.entries((await store.ui?.getPreferences?.().catch(() => undefined)) ?? {}),
  );
  function write(key: string, value: string | null) {
    if (value === null) values.delete(key);
    else values.set(key, value);
    void store.ui?.setPreference?.(key, value).catch(() => undefined);
  }
  return {
    get length() {
      return values.size;
    },
    key: (index) => [...values.keys()][index] ?? null,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => write(key, value),
    removeItem: (key) => write(key, null),
    clear: () => {
      for (const key of values.keys()) write(key, null);
    },
  };
}

function followExternalLinks(root: HTMLElement, store: AtomicDrive): () => void {
  function clicked(event: MouseEvent) {
    const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!(link instanceof HTMLAnchorElement)) return;
    const href = link.getAttribute("href");
    const sitePage = href === "about/" || href === "docs/";
    if (!sitePage && (link.target !== "_blank" || !/^https?:/.test(link.href))) return;
    if (!store.ui?.openExternal) return;
    event.preventDefault();
    void store.ui
      .openExternal(sitePage ? new URL(href, hosted).href : link.href)
      .catch(() => undefined);
  }
  root.addEventListener("click", clicked);
  return () => root.removeEventListener("click", clicked);
}

export async function view({ root, store }: { root: HTMLElement; store: AtomicDrive }) {
  const { documents, oldCards } = await driveResourceStore(store, origin);
  const localPod = createLocalPod({
    root: origin,
    store: documents,
    newEtag: () => `"${crypto.randomUUID()}"`,
  });
  const result = await localPod(profile, {
    method: "PUT",
    headers: { "Content-Type": "text/turtle", "If-None-Match": "*" },
    body: `<#me> a <http://xmlns.com/foaf/0.1/Person> ; <http://xmlns.com/foaf/0.1/name> "Atomic Drive" ; <http://www.w3.org/ns/pim/space#storage> <${origin}> .`,
  });
  if (!result.ok && result.status !== 412) throw new Error("Could not prepare Solid Memo's drive.");

  const preferences = await devicePreferences(store);
  const useCases = createAppUseCases({
    storageSession: driveSession(localPod),
    moduleStorage: () => ({
      storageSources: () => [{ webId, root: origin }],
      identityFor: (url) => (url.startsWith(origin) ? webId : undefined),
    }),
    servedSite: "https://solid-memo.com/",
    siteDocuments: siteDocuments(store),
    deviceStorage: () => preferences,
    saveFile: (name, mediaType, text) => {
      if (!store.ui?.download) throw new Error("This Atomic host cannot download files from apps.");
      void store.ui.download(new Blob([text], { type: mediaType }), name).catch(() => undefined);
    },
    clientName: "Solid Memo",
    ruleset: "atomic-sandbox-0.2.0",
    indexedDB: undefined,
  });

  let [instance] = await useCases.listInstances(session);
  const readyMarker = `${origin}.atomic/initialized`;
  const initialized = await documents.get(readyMarker);
  if (!instance && !initialized) {
    instance = await useCases.createInstance(session, {
      containerUrl: `${origin}solid-memo/`,
      name: "Solid Memo",
      registrationTarget: "private",
    });
  }
  if (instance)
    await migrateCards({
      cards: oldCards,
      documents,
      fetch: localPod,
      instance: instance.url,
      root: origin,
      useCases,
    });
  if (!initialized) {
    await documents.set(readyMarker, {
      kind: "file",
      etag: '"initialized"',
      contentType: "text/plain",
      bytes: new Uint8Array(),
    });
  }

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: (count, error) => count < 3 && retryable(error),
        queryKeyHashFn: boundedQueryKeyHash(),
      },
    },
  });
  const source = {
    repoUrl: "https://github.com/pondersource/solid-memo",
    version,
    commitSha: null,
  };
  const styles = document.createElement("style");
  styles.textContent = `${css}\n${studioCss}`;
  document.head.append(styles);
  const detachLinks = followExternalLinks(root, store);
  await loadLocale(useCases.language(navigator.languages)).catch(() => undefined);
  render(
    <ErrorGuard
      source={source}
      appName="Solid Memo"
      locale={() => useCases.language(navigator.languages)}
    >
      <QueryClientProvider client={queryClient}>
        <Site
          useCases={useCases}
          source={source}
          appName="Solid Memo"
          providers={[]}
          managedSession
          loadStudio={() => import("@solid-memo/studio")}
        />
      </QueryClientProvider>
    </ErrorGuard>,
    root,
  );

  return () => {
    render(null, root);
    queryClient.clear();
    detachLinks();
    styles.remove();
  };
}
