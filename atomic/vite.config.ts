// SPDX-FileCopyrightText: 2026 Ponder Source contributors
//
// SPDX-License-Identifier: MIT

import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { defineConfig, type Plugin } from "vite";
import preact from "@preact/preset-vite";
import { solidClientPlugin } from "../scripts/solidClient.ts";

const license = readFileSync(new URL("../LICENSE", import.meta.url), "utf8");
const fontLicenses = [
  "@fontsource-variable/fredoka",
  "@fontsource/bangers",
  "@fontsource-variable/noto-naskh-arabic",
].map((name) => readFileSync(new URL(`../node_modules/${name}/LICENSE`, import.meta.url), "utf8"));

/** Exclude the standalone sign-in client and the emitted copy of the inline Studio styles. */
function driveOnly(): Plugin {
  const sessionModule = "\0solid-memo-atomicsession";
  return {
    name: "solid-memo:drive-only",
    enforce: "pre",
    resolveId: (source) => (source === "@solid-memo/solid/client/session" ? sessionModule : null),
    load: (id) =>
      id === sessionModule
        ? 'export function createSessionClient() { throw new Error("Atomic Drive owns the session."); }'
        : null,
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        delete bundle["solid-memo.css"];
      },
    },
  };
}

/** Package static data compactly so the single signed module fits in Atomic's limit. */
function compressedData(): Plugin {
  const prefix = "\0solid-memo-compressed:";
  return {
    name: "solid-memo:compressed-data",
    enforce: "pre",
    async resolveId(source, importer) {
      const turtle = source.endsWith("?memo-gzip");
      if (!turtle && !/(?:^|\/)i18n\/(?:en|sv|ko|de|es|fr)\.json$/.test(source)) return null;
      const resolved = await this.resolve(source.replace(/\?memo-gzip$/, ""), importer, {
        skipSelf: true,
      });
      return resolved && `${prefix}${resolved.id}.mjs`;
    },
    load(id) {
      if (!id.startsWith(prefix)) return null;
      const file = id.slice(prefix.length, -4);
      const data = gzipSync(readFileSync(file), { level: 9 }).toString("base64");
      if (file.endsWith(".ttl")) return `export default ${JSON.stringify(data)}`;
      return `const bytes = Uint8Array.from(atob(${JSON.stringify(data)}), c => c.charCodeAt(0));
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        export default JSON.parse(await new Response(stream).text());`;
    },
  };
}

export default defineConfig({
  plugins: [driveOnly(), compressedData(), solidClientPlugin("solid-memo-client"), preact()],
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  publicDir: false,
  build: {
    outDir: "atomic/dist/drive",
    emptyOutDir: true,
    target: "esnext",
    assetsInlineLimit: 100_000,
    lib: { entry: "atomic/entry.tsx", formats: ["es"], fileName: () => "solid-memo-0.2.0.js" },
    minify: true,
    rolldownOptions: {
      output: {
        codeSplitting: false,
        banner: `/*!\n${[license, ...fontLicenses].join("\n\n")}\n*/`,
      },
    },
  },
});
