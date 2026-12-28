// SPDX-FileCopyrightText: 2026 PonderSource contributors
//
// SPDX-License-Identifier: MIT

import type { ModulePublishing } from "@solid-memo/solid/solidReleasePublisher";
import type { ModuleStorageSources } from "./moduleInstanceRepository";
import type { StorageChange, StoredRecord } from "./storageConflicts";
import type { SolidSession } from "@solid-memo/solid/solidSession";

/** The adapter's existing records and its explicit public-copy publisher. */
interface AdapterStorageApi extends Partial<ModuleStorageSources> {
  readonly root: string;
  readonly nativeSolidDocuments?: false;
  publish(url: string): Promise<string>;
  getPublicURL(url: string): Promise<string | undefined>;
  /** The change events of rs.js for the module's own records. */
  onChange?(listener: (change: StorageChange) => void): void;
  /** The records themselves; a module without them reports no changes either. */
  readonly resources?: { get(url: string): Promise<StoredRecord["resource"] | undefined> };
}

/** Native documents retain their own sharing; adapter capabilities stay separate. */
interface NativeStorageApi extends Partial<ModuleStorageSources> {
  readonly root: string;
  readonly nativeSolidDocuments: true;
  readonly adapter: AdapterStorageApi;
}

/** The widget connection and the flashcards module's storage boundary. */
export interface StorageConnection {
  readonly api?: AdapterStorageApi | NativeStorageApi;
  /** rs.js itself, for when a sync is done. */
  readonly rs?: { on(event: "sync-done", listener: () => void): void };
  fetch: typeof globalThis.fetch;
  restore(): Promise<{ webId: string } | null>;
  onUser(listener: (user: { webId: string } | null) => void): () => void;
  open(): void;
  disconnect(): void;
}

/** The adapter, which keeps its records through rs.js, beside a native view of a Solid Pod or on its own. */
export function adapterOf(api: StorageConnection["api"]): AdapterStorageApi | undefined {
  return api?.nativeSolidDocuments ? api.adapter : api;
}

/** The flashcards rs.js module owns every authenticated storage request. */
export function createRemoteStorageSession(connection: StorageConnection): SolidSession {
  let webId: string | undefined;
  const logout = async () => {
    connection.disconnect();
    webId = undefined;
  };
  const open = async () => connection.open();
  const watch = (listener: () => void) =>
    connection.onUser((user) => {
      webId = user?.webId;
      if (!user) listener();
    });
  return {
    fetch: connection.fetch,
    webId: () => webId,
    sessionGateway: {
      async restore() {
        const user = await connection.restore();
        webId = user?.webId;
        return user ? { session: { webId: user.webId }, origin: "restored" } : null;
      },
      onSessionExpired: watch,
      // The widget keeps and renews the connection itself: a reload has nothing more to bring back.
      recoverSession: async () => {},
      onReturnedWithoutSession: watch,
      discoverOidcIssuer: async () => {
        throw new Error("Choose your provider in the storage widget");
      },
      login: open,
      loginWithIssuer: open,
      logout,
      hasStoredSession: async () => Boolean(await connection.restore()),
      forgetStoredSession: logout,
    },
  };
}

/** Select sharing at the document's original source after each widget restore. */
export function createRemoteStoragePublishing(
  connection: Pick<StorageConnection, "api">,
): ModulePublishing {
  const active = () => adapterOf(connection.api);
  return {
    handles: (url) => {
      const api = connection.api;
      return api?.nativeSolidDocuments !== true || url.startsWith(api.adapter.root);
    },
    publish: (url) => active()!.publish(url),
    getPublicURL: (url) => active()!.getPublicURL(url),
  };
}
