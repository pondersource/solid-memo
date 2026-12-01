// SPDX-FileCopyrightText: 2026 Ponder Source contributors
//
// SPDX-License-Identifier: MIT

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { test } from "node:test";
import { chromium } from "playwright";

const fixture = `import { view } from "/view.js";
const p = "https://atomicdata.dev/properties/";
let next = 0;
const rows = new Map([
  ["legacy", {
    [p + "parent"]: "table",
    [p + "isA"]: ["card-class"],
    [p + "name"]: "Capital of Japan?",
    [p + "description"]: "solid-memo-card/v1:" + JSON.stringify({
      deck: "Geography", back: "Tokyo", dueAt: Date.now() + 86400000,
      state: { easeFactor: 2.5, intervalDays: 1, repetitions: 1 },
    }),
  }],
]);
const row = (subject) => ({
  subject,
  get(prop) { return rows.get(subject)?.[prop]; },
  set(prop, value) { rows.get(subject)[prop] = value; },
  async save() {},
  async destroy() { rows.delete(subject); },
});
const store = {
  async getData() { return { table: "table", rowClass: "card-class" }; },
  async query({ page, pageSize }) {
    return [...rows.keys()].slice(page * pageSize, (page + 1) * pageSize);
  },
  async getMany(ids) { return ids.map(row); },
  async getResource(subject) { return row(subject); },
  async newResource({ parent, isA, propVals }) {
    const id = "row-" + next++;
    rows.set(id, { ...propVals, [p + "parent"]: parent, [p + "isA"]: isA });
    return row(id);
  },
};
let dispose = await view({ root: document.getElementById("app"), store });
window.reopen = async () => {
  dispose();
  location.hash = "#/";
  dispose = await view({ root: document.getElementById("app"), store });
};
window.snapshot = () => [...rows.entries()].map(([subject, props]) => ({
  subject, description: props[p + "description"],
}));`;

const mount = `<!doctype html><meta charset="utf-8"><div id="app"></div>
<script type="module" nonce="drive-app">${fixture}</script>`;

test("the hosted Solid Memo workspace opens and keeps prototype cards in an opaque drive frame", async (t) => {
  const bundle = await readFile(new URL("./dist/drive/solid-memo-0.2.0.js", import.meta.url));
  assert.ok(bundle.length <= 4 * 1024 * 1024);
  const server = createServer((request, response) => {
    if (request.url === "/view.js") {
      response
        .writeHead(200, {
          "Content-Type": "text/javascript",
          "Access-Control-Allow-Origin": "*",
        })
        .end(bundle);
    } else if (request.url === "/frame") {
      response
        .writeHead(200, {
          "Content-Type": "text/html",
          "Content-Security-Policy": [
            "sandbox allow-scripts allow-modals",
            "default-src 'none'",
            "script-src 'nonce-drive-app'",
            "style-src 'unsafe-inline'",
            "img-src data: blob:",
            "font-src data:",
            "connect-src 'none'",
          ].join("; "),
        })
        .end(mount);
    } else {
      response
        .writeHead(200, { "Content-Type": "text/html" })
        .end('<iframe src="/frame" sandbox="allow-scripts allow-modals"></iframe>');
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ locale: "en-US" });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const app = page.frameLocator("iframe");
  try {
    await app.getByRole("link", { name: "Geography", exact: true }).waitFor({ timeout: 20_000 });
    assert.equal(await app.getByText("Atomic Drive", { exact: true }).count(), 1);
    assert.equal(await app.getByRole("button", { name: "Log out" }).count(), 0);
    const frame = page.frames().find((frame) => frame.url().includes("/frame"));
    const snapshot = await frame.evaluate(() => window.snapshot());
    assert.equal(snapshot.filter(({ subject }) => subject === "legacy").length, 1);
    assert.equal(
      snapshot.filter(
        ({ description }) =>
          description?.startsWith("solid-memo-document/v2:") &&
          description.includes("Capital of Japan?"),
      ).length,
      1,
    );
    assert.equal(
      snapshot.filter(
        ({ description }) =>
          description?.startsWith("solid-memo-document/v2:") && description.includes("easeFactor"),
      ).length,
      1,
    );
    await frame.evaluate(() => window.reopen());
    await app.getByRole("link", { name: "Geography", exact: true }).waitFor();
    assert.equal((await frame.evaluate(() => window.snapshot())).length, snapshot.length);
  } catch (error) {
    throw new Error(`The drive view failed: ${errors.join(", ")}`, { cause: error });
  }
});
