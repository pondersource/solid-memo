// SPDX-FileCopyrightText: 2026 Ponder Source contributors
//
// SPDX-License-Identifier: MIT

import type { AtomicDrive } from "./driveStore";

const site = "https://solid-memo.com/";
const hosted = "https://solid-memo.pondersource.com/";
const assets = Object.fromEntries(
  Object.entries({
    ...import.meta.glob<string>("../ns/**/*.ttl", {
      eager: true,
      query: "?memo-gzip",
      import: "default",
    }),
    ...import.meta.glob<string>("../packages/vocab/vendor/**/*.ttl", {
      eager: true,
      query: "?memo-gzip",
      import: "default",
    }),
    ...import.meta.glob<string>("../decks/index.ttl", {
      eager: true,
      query: "?memo-gzip",
      import: "default",
    }),
  }).map(([file, value]) => [file.replace(/^\.\.\/(?:packages\/vocab\/)?/, ""), value]),
);

/** Inline build assets shared by Solid Memo's RDF validator and library. */
export function siteDocuments(store: AtomicDrive): typeof fetch {
  return async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    const method = init?.method ?? (input instanceof Request ? input.method : "GET");
    if (method !== "GET" && method !== "HEAD") return new Response(null, { status: 405 });
    const path = url.startsWith(site) ? url.slice(site.length) : undefined;
    const bundled = path === undefined ? undefined : assets[path];
    if (bundled !== undefined) {
      const bytes = Uint8Array.from(atob(bundled), (char) => char.charCodeAt(0));
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
      return new Response(method === "HEAD" ? null : stream, {
        headers: { "Content-Type": "text/turtle" },
      });
    }
    const target = path === undefined ? url : new URL(path, hosted).href;
    const publicDocument = await store.ui?.fetchPublicDocument?.(target);
    if (!publicDocument) return new Response(null, { status: 404 });
    return new Response(method === "HEAD" ? null : publicDocument.text, {
      headers: { "Content-Type": "text/turtle" },
    });
  };
}
