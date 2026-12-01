// SPDX-FileCopyrightText: 2026 Ponder Source contributors
//
// SPDX-License-Identifier: MIT

import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const root = new URL("../", import.meta.url);
const bundle = "solid-memo-0.2.0.js";
const output = new URL("./dist/drive/", import.meta.url);
const published = new URL("apps/web/dist/atomic/", root);

await build({
  root: fileURLToPath(root),
  configFile: fileURLToPath(new URL("./vite.config.ts", import.meta.url)),
});

const source = await readFile(new URL(bundle, output));
if (source.length > 4 * 1024 * 1024) throw new Error("Atomic modules may be at most 4 MiB.");
const sri = `sha384-${createHash("sha384").update(source).digest("base64")}`;
await writeFile(new URL(bundle + ".sri", output), sri + "\n");
console.log(sri);

if (process.argv.includes("--stage")) {
  await mkdir(published, { recursive: true });
  for (const name of [bundle, bundle + ".sri"])
    await copyFile(new URL(name, output), new URL(name, published));
}
