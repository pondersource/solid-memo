// SPDX-FileCopyrightText: 2026 Ponder Source contributors
//
// SPDX-License-Identifier: MIT

import type { ResourceStore, StoredResource } from "@solid-memo/application/ports";
import type { Sm2State } from "@solid-memo/domain/sm2";

const property = "https://atomicdata.dev/properties/";
const documentPrefix = "solid-memo-document/v2:";
const legacyPrefix = "solid-memo-card/v1:";

export interface DriveRow {
  subject: string;
  error?: string;
  get(property: string): unknown;
  set(property: string, value: string): unknown;
  save(): Promise<unknown>;
  destroy(): Promise<unknown>;
}

export interface AtomicDrive {
  getData(): Promise<{ table: string; rowClass: string } | undefined>;
  getResource(subject: string): Promise<DriveRow>;
  getMany(subjects: string[]): Promise<DriveRow[]>;
  query(args: {
    property: string;
    value: string;
    page: number;
    pageSize: number;
  }): Promise<string[]>;
  newResource(args: {
    parent: string;
    isA: string[];
    propVals: Record<string, string>;
  }): Promise<DriveRow>;
  ui?: {
    openExternal?(url: string): Promise<boolean>;
    download?(file: Blob, name: string): Promise<void>;
    getPreferences?(): Promise<Record<string, string>>;
    setPreference?(key: string, value: string | null): Promise<void>;
    fetchPublicDocument?(url: string): Promise<{ text: string; url: string } | null>;
  };
}

export interface OldCard {
  subject: string;
  front: string;
  back: string;
  deck: string;
  dueAt?: number;
  state?: Sm2State;
}

function readDescription(row: DriveRow): string | undefined {
  if (row.error) throw new Error("Atomic could not read a Solid Memo row.");
  const description = row.get(property + "description");
  return typeof description === "string" ? description : undefined;
}

function readOldCard(row: DriveRow, description: string): OldCard {
  const values = JSON.parse(description.slice(legacyPrefix.length));
  return { ...values, subject: row.subject, front: row.get(property + "name") };
}

function encodeResource(resource: StoredResource): string {
  return (
    documentPrefix +
    JSON.stringify(
      resource.kind === "file" ? { ...resource, bytes: Array.from(resource.bytes) } : resource,
    )
  );
}

function decodeResource(encoded: string): StoredResource {
  const resource = JSON.parse(encoded.slice(documentPrefix.length));
  return resource.kind === "file"
    ? { ...resource, bytes: new Uint8Array(resource.bytes) }
    : resource;
}

/** Present the host-owned documents as the storage for Solid Memo's existing pod engine. */
export async function driveResourceStore(
  drive: AtomicDrive,
  origin: string,
): Promise<{ documents: ResourceStore; oldCards: OldCard[] }> {
  const data = await drive.getData();
  if (!data?.table || !data.rowClass) throw new Error("Solid Memo needs a flashcard table.");
  const { table, rowClass } = data;
  const subjects = new Map<string, string>();
  const oldCards: OldCard[] = [];

  for (let page = 0; ; page++) {
    const ids = await drive.query({
      property: property + "parent",
      value: table,
      page,
      pageSize: 100,
    });
    for (const row of await drive.getMany(ids)) {
      if (row.error) throw new Error("Atomic could not read a Solid Memo row.");
      const classes = row.get(property + "isA");
      if (
        row.get(property + "parent") !== table ||
        !Array.isArray(classes) ||
        !classes.includes(rowClass)
      )
        continue;
      const name = row.get(property + "name");
      const description = readDescription(row);
      if (description?.startsWith(legacyPrefix)) oldCards.push(readOldCard(row, description));
      if (
        typeof name === "string" &&
        name.startsWith(origin) &&
        description?.startsWith(documentPrefix)
      )
        subjects.set(name, row.subject);
    }
    if (ids.length < 100) break;
  }

  let queue: Promise<unknown> = Promise.resolve();
  const documents: ResourceStore = {
    async get(url) {
      const subject = subjects.get(url);
      if (subject === undefined) return undefined;
      const description = readDescription(await drive.getResource(subject));
      if (description?.startsWith(documentPrefix)) return decodeResource(description);
      throw new Error("Atomic could not read a Solid Memo document.");
    },
    async set(url, resource) {
      if (!url.startsWith(origin))
        throw new Error("Solid Memo cannot save outside its drive folder.");
      const description = encodeResource(resource);
      const existing = subjects.get(url);
      if (existing === undefined) {
        const created = await drive.newResource({
          parent: table,
          isA: [rowClass],
          propVals: {
            [property + "name"]: url,
            [property + "description"]: description,
          },
        });
        subjects.set(url, created.subject);
      } else {
        const row = await drive.getResource(existing);
        if (!readDescription(row)?.startsWith(documentPrefix))
          throw new Error("The document no longer belongs to Solid Memo.");
        row.set(property + "description", description);
        await row.save();
      }
    },
    async delete(url) {
      const subject = subjects.get(url);
      if (!subject) return;
      const row = await drive.getResource(subject);
      if (!readDescription(row)?.startsWith(documentPrefix))
        throw new Error("The document no longer belongs to Solid Memo.");
      await row.destroy();
      subjects.delete(url);
    },
    async urls() {
      return [...subjects.keys()];
    },
    async clear() {
      for (const url of await documents.urls()) await documents.delete(url);
    },
    exclusive(work) {
      const result = queue.then(work);
      queue = result.catch(() => undefined);
      return result;
    },
  };
  return { documents, oldCards };
}
