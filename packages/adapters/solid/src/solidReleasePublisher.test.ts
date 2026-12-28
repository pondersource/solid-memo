// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { describe, expect, it, vi } from "vitest";
import { draftPod, INSTANCE, POD } from "./testing/releaseDrafts";
import { addCatalogLink, MAX_CATALOG_LINKS } from "./catalogLinks";
import {
  type GrantPublicRead,
  grantPublicRead as libraryGrant,
} from "@solid-memo/solid-client/access";
import type { ReadLimits } from "@solid-memo/solid-client/interface";
import { createThing } from "@solid-memo/solid-client/rdf";
import {
  ACCESS_CONTROL_LIMITS,
  limitedFetch,
  MAX_ACCESS_CONTROL_SUBJECTS,
  RELEASE_LIMITS,
} from "@solid-memo/solid-client/readLimits";
import { createPodFence } from "./podFence";
import { createSolidReleasePublisher } from "./solidReleasePublisher";

const RELEASE = `${INSTANCE}releases/solid/v1.ttl`;
const CATALOG = `${INSTANCE}catalog.ttl`;
const TURTLE = `@base <${RELEASE}> .\n<> a <https://solid-memo.com/ns/vocab/v1.ttl#Deck> .`;
const ACL = "http://www.w3.org/ns/auth/acl#";
const ACP = "http://www.w3.org/ns/solid/acp#";
const PUBLISHED = "https://solid-memo.com/ns/vocab/v1.ttl#publishedRelease";

/**
 * A public-read grant that asks as the library's does (client/access.ts): it reads
 * the document, then adds read for everyone to the access control its
 * server names (`rel="acl"`); public when that write is taken. A server
 * that names none has no access control to write. Each request goes by
 * URL, as the library's do.
 */
const fakeGrant = vi.fn<GrantPublicRead>(async (url, { fetch }) => {
  const link = (await fetch(url)).headers.get("Link") ?? "";
  const acl = /<([^>]+)>;\s*rel="acl"/.exec(link)?.[1];
  if (acl === undefined) return false;
  const written = await fetch(new URL(acl, url).href, {
    method: "PATCH",
    headers: { "Content-Type": "application/sparql-update" },
    body: `INSERT DATA { <#public> a <${ACL}Authorization>; <${ACL}agentClass> <http://xmlns.com/foaf/0.1/Agent>; <${ACL}accessTo> <${url}>; <${ACL}mode> <${ACL}Read> . }`,
  });
  return written.ok;
});

/**
 * The test pod, its access controlled by Web Access Control (`wac`):
 * each resource's ACL is the resource's URL and `.acl` (rel="acl"), the
 * root's lets everyone do everything, as the end-to-end servers' do.
 * Without it, the pod has no access control, as a guest's has none.
 * With `acl`, a resource's access control is the one it names instead,
 * by the resource's URL and the number of reads of it so far (from 1);
 * with `answeredFrom`, every answer says it came from that address.
 * With `acp`, the pod's access is controlled by Access Control Policies
 * instead: each resource's access control is its URL and `.acr`, each
 * answer for which has a Link saying what it is, a 404 too while it is
 * not written yet, as the Community Solid Server does. `grant` is the public-read grant the
 * publisher is given, a fake one unless told. `sent` is every request
 * made, with its redirect mode and a PATCH's body. With `dataLimits`,
 * the publisher's reads of an instance's data are made under them.
 */
async function publisherPod({
  wac = true,
  acp = false,
  acl = (url: string) => `${url}.${acp ? "acr" : "acl"}`,
  answeredFrom,
  grant = fakeGrant,
  dataLimits,
  servedAccessControl,
  modulePublishing,
}: {
  modulePublishing?: Parameters<typeof createSolidReleasePublisher>[0]["modulePublishing"];
  wac?: boolean;
  acp?: boolean;
  acl?: (url: string, reads: number) => string;
  answeredFrom?: string;
  grant?: GrantPublicRead;
  dataLimits?: ReadLimits;
  /** The text a GET of an ACL answers, as a server keeps it: the test pod stores what it parses. */
  servedAccessControl?: string;
} = {}) {
  const pod = await draftPod();
  const sent: string[] = [];
  const reads = new Map<string, number>();
  const fetch = (async (input, init) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    sent.push(
      `${method} ${url}${init?.redirect ? ` redirect: ${init.redirect}` : ""}${method === "PATCH" ? ` ${String(init?.body)}` : ""}`,
    );
    if (servedAccessControl !== undefined && method === "GET" && url === `${RELEASE}.acl`) {
      const served = new Response(servedAccessControl, {
        headers: { "Content-Type": "text/turtle" },
      });
      Object.defineProperty(served, "url", { value: url });
      return served;
    }
    const response = await pod.fetch(input, init);
    if (acp && url.endsWith(".acr")) {
      const headers = new Headers(response.headers);
      headers.append("Link", `<${ACP}AccessControlResource>; rel="type"`);
      const answer = new Response(response.body, { status: response.status, headers });
      Object.defineProperty(answer, "url", { value: url });
      return answer;
    }
    if (!wac || /\.ac[lr]$/.test(url) || (method !== "GET" && method !== "HEAD")) return response;
    reads.set(url, (reads.get(url) ?? 0) + 1);
    const headers = new Headers(response.headers);
    headers.append("Link", `<${acl(url, reads.get(url)!)}>; rel="acl"`);
    const answer = new Response(response.body, { status: response.status, headers });
    Object.defineProperty(answer, "url", { value: url === RELEASE ? (answeredFrom ?? url) : url });
    return answer;
  }) as typeof globalThis.fetch;
  await pod.put(
    `${POD}.acl`,
    `<#all> a <${ACL}Authorization>; <${ACL}agentClass> <http://xmlns.com/foaf/0.1/Agent>; <${ACL}accessTo> <${POD}>; <${ACL}default> <${POD}>; <${ACL}mode> <${ACL}Read>, <${ACL}Write>, <${ACL}Control> .`,
  );
  const publicFetch = vi.fn(
    async (input: RequestInfo | URL) =>
      new Response(null, { status: String(input) === RELEASE ? 200 : 401 }),
  );
  // Behind the pod fences, as the app wires it (appUseCases.ts).
  const publisher = createSolidReleasePublisher({
    fetch: createPodFence(fetch),
    dataFetch: createPodFence(dataLimits === undefined ? fetch : limitedFetch(fetch, dataLimits)),
    shareFetch: createPodFence(fetch, { accessControl: true }),
    publicFetch,
    grantPublicRead: grant,
    modulePublishing,
  });
  /** The writes made since `from`, as method and URL, with If-None-Match: * when it was sent. */
  const writes = (from = 0) =>
    pod.requests
      .slice(from)
      .filter((request) => request.method !== "GET" && request.method !== "HEAD")
      .map(
        (request) =>
          `${request.method} ${request.url}${request.ifNoneMatch === "*" ? " If-None-Match" : ""}`,
      );
  return { pod, publisher, publicFetch, writes, sent };
}

describe("publish", () => {
  it("writes the release where nothing is, links it from the catalog, and makes that document alone readable by everyone", async () => {
    const { pod, publisher, writes } = await publisherPod();
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({ public: true });
    expect(writes()).toEqual([
      `PUT ${RELEASE} If-None-Match`,
      `PATCH ${CATALOG}`,
      `PATCH ${RELEASE}.acl`,
    ]);
    expect(await pod.text(RELEASE)).toContain(
      `<${RELEASE}> <http://www.w3.org/1999/02/22-rdf-syntax-ns#type>`,
    );
    const acl = await pod.text(`${RELEASE}.acl`);
    expect(acl).toContain(`<${ACL}accessTo> <${RELEASE}>`);
    // The release alone: every rule the ACL holds is of it.
    const named = [
      ...acl.matchAll(/<http:\/\/www\.w3\.org\/ns\/auth\/acl#(?:accessTo|default)> <([^>]+)>/g),
    ].map((match) => match[1]);
    expect(new Set(named)).toEqual(new Set([RELEASE]));
    await expect(publisher.listPublished(INSTANCE)).resolves.toEqual([RELEASE]);
    expect(await pod.text(CATALOG)).toContain(`<${PUBLISHED}> <${RELEASE}>`);
  });

  it("lists and links the catalog's releases as the instance's data is read and written, under its limits", async () => {
    const { pod, publisher } = await publisherPod({
      dataLimits: { bytes: 64, quads: 1_000, characters: 64 * 1024 },
    });
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).rejects.toMatchObject({
      name: "ReadLimitError",
      url: CATALOG,
    });
    await addCatalogLink(INSTANCE, PUBLISHED, RELEASE, pod.fetch);
    await expect(publisher.listPublished(INSTANCE)).rejects.toMatchObject({
      name: "ReadLimitError",
      url: CATALOG,
    });
  });

  it("refuses a release the catalog has no room to link, as catalogFull, writing nothing", async () => {
    const { pod, publisher, writes } = await publisherPod();
    const others = Array.from(
      { length: MAX_CATALOG_LINKS - 1 },
      (_, at) => `<${INSTANCE}releases/r${at}/v1.ttl>`,
    );
    const catalog = (links: readonly string[]) =>
      `<#catalog> a <http://www.w3.org/ns/dcat#Catalog> ; <${PUBLISHED}> ${links.join(" , ")} .`;
    await pod.put(CATALOG, catalog([...others, `<${INSTANCE}releases/full/v1.ttl>`]));
    const before = writes().length;
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).rejects.toMatchObject({
      code: "catalogFull",
      vars: { limit: MAX_CATALOG_LINKS },
    });
    expect(writes().slice(before)).toEqual([]);
    // One it links already, as a publishing cut short left it, is finished.
    await pod.put(CATALOG, catalog([...others, `<${RELEASE}>`]));
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({ public: true });
  });

  it("never writes over a release: one there already is releaseTaken, with nothing written", async () => {
    const { publisher, writes } = await publisherPod();
    await publisher.publish(INSTANCE, TURTLE, RELEASE);
    const before = writes().length;
    await expect(publisher.publish(INSTANCE, "changed", RELEASE)).rejects.toMatchObject({
      code: "releaseTaken",
      vars: { url: RELEASE },
    });
    expect(writes(0).slice(before)).toEqual([`PUT ${RELEASE} If-None-Match`]);
  });

  it("finishes a publishing cut short: a release there that states what this one does, its time of issue aside, is this one", async () => {
    const { pod, publisher, writes } = await publisherPod();
    const at = (time: string) =>
      `${TURTLE}\n<> <http://purl.org/dc/terms/issued> "${time}"^^<http://www.w3.org/2001/XMLSchema#dateTime>; <http://purl.org/dc/terms/title> "Solid"@en; <https://solid-memo.com/ns/vocab/v1.ttl#tag> [ <https://solid-memo.com/ns/vocab/v1.ttl#label> "a" ] .`;
    // Written, then cut short: not public, not linked.
    await pod.put(RELEASE, at("2026-01-01T00:00:00.000Z"));
    const before = writes().length;
    await expect(
      publisher.publish(INSTANCE, at("2026-01-02T00:00:00.000Z"), RELEASE),
    ).resolves.toEqual({ public: true });
    expect(writes().slice(before)).toEqual([
      `PUT ${RELEASE} If-None-Match`,
      `PATCH ${CATALOG}`,
      `PATCH ${RELEASE}.acl`,
    ]);
    await expect(publisher.listPublished(INSTANCE)).resolves.toEqual([RELEASE]);
    // Another, it is not: nor one that cannot be read.
    await expect(
      publisher.publish(
        INSTANCE,
        at("2026-01-02T00:00:00.000Z").replace('"Solid"', '"Other"'),
        RELEASE,
      ),
    ).rejects.toMatchObject({ code: "releaseTaken" });
    pod.failNext("GET", RELEASE, 500);
    await expect(
      publisher.publish(INSTANCE, at("2026-01-03T00:00:00.000Z"), RELEASE),
    ).rejects.toMatchObject({ code: "releaseTaken" });
  });

  it("tells a release there from this one by a text's base direction", async () => {
    const { pod, publisher } = await publisherPod();
    const titled = (title: string) => `${TURTLE}\n<> <http://purl.org/dc/terms/title> ${title} .`;
    await pod.put(RELEASE, titled('"Solid"@ar--ltr'));
    await expect(
      publisher.publish(INSTANCE, titled('"Solid"@ar--rtl'), RELEASE),
    ).rejects.toMatchObject({ code: "releaseTaken" });
    await expect(publisher.publish(INSTANCE, titled('"Solid"@ar--ltr'), RELEASE)).resolves.toEqual({
      public: true,
    });
  });

  it("publishes a release the pod will not make public all the same, readable by its owner alone", async () => {
    const { pod, publisher } = await publisherPod({ wac: false });
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({ public: false });
    await expect(publisher.listPublished(INSTANCE)).resolves.toEqual([RELEASE]);
    expect(await pod.urls()).not.toContain(`${RELEASE}.acl`);
  });

  it("writes no access control a pod names as the release's folder's too, which would change who may use the folder", async () => {
    const { pod, publisher, writes } = await publisherPod({
      acl: (url) => new URL(".acl", url).href,
    });
    await publisher.publish(INSTANCE, TURTLE, RELEASE);
    expect(writes()).toEqual([`PUT ${RELEASE} If-None-Match`, `PATCH ${CATALOG}`]);
    expect(await pod.urls()).not.toContain(`${INSTANCE}releases/solid/.acl`);
  });

  it("writes no access control but the release's own, whatever its server names: not another document's, nor one in another pod", async () => {
    const elsewhere = [
      `${POD}private/diary.ttl.acl`,
      `${POD}private/diary.ttl.acr`,
      `${POD}private/.acl`,
      `${POD}.acl`,
      `${RELEASE}.acl/x`,
      "https://bob.example/private/diary.ttl.acl",
    ];
    for (const named of elsewhere) {
      const { publisher, writes, sent } = await publisherPod({
        acl: (url) => (url === RELEASE ? named : `${url}.acl`),
      });
      await publisher.publish(INSTANCE, TURTLE, RELEASE);
      await publisher.makePublic(INSTANCE, RELEASE).catch(() => undefined);
      expect(writes()).toEqual([`PUT ${RELEASE} If-None-Match`, `PATCH ${CATALOG}`]);
      expect(sent.filter((one) => one.includes("bob.example"))).toEqual([]);
    }
  });

  it("writes no other access control when the release's server names another at one read of the release and its own at the next", async () => {
    const other = `${POD}private/diary.ttl.acl`;
    for (const first of [true, false]) {
      const { publisher, writes } = await publisherPod({
        acl: (url, reads) => (url === RELEASE && (reads === 1) === first ? other : `${url}.acl`),
      });
      await publisher.publish(INSTANCE, TURTLE, RELEASE);
      await publisher.makePublic(INSTANCE, RELEASE).catch(() => undefined);
      expect(writes().filter((one) => one.includes(".acl"))).toEqual([`PATCH ${RELEASE}.acl`]);
    }
  });

  it("writes the release's own access control without following a redirect, and refuses an answer from another origin", async () => {
    const shared = await publisherPod();
    await shared.publisher.publish(INSTANCE, TURTLE, RELEASE);
    expect(shared.sent.some((one) => one.startsWith(`PATCH ${RELEASE}.acl redirect: error `))).toBe(
      true,
    );
    const redirected = await publisherPod({
      answeredFrom: "https://bob.example/private/diary.ttl",
    });
    await expect(redirected.publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({
      public: false,
    });
    expect(redirected.writes()).toEqual([`PUT ${RELEASE} If-None-Match`, `PATCH ${CATALOG}`]);
    expect(redirected.sent.filter((one) => one.includes("bob.example"))).toEqual([]);
  });

  it("asks the grant all the same when the server says nothing of the release's links", async () => {
    const { pod, publisher } = await publisherPod({ wac: false });
    // A read answered without a Link header.
    pod.failNext("GET", RELEASE, 200);
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({ public: false });
    expect(
      pod.requests.filter((request) => request.method === "GET" && request.url === RELEASE).length,
    ).toBeGreaterThan(0);
  });

  it("says a write the pod refuses for any other reason, and writes nothing more", async () => {
    const { pod, publisher, writes } = await publisherPod();
    pod.failNext("PUT", RELEASE, 403);
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).rejects.toMatchObject({
      code: "addFailed",
      vars: { url: RELEASE, status: 403 },
    });
    expect(writes()).toEqual([`PUT ${RELEASE} If-None-Match`]);
  });

  it("counts an access write that fails as not public", async () => {
    const { pod, publisher } = await publisherPod();
    pod.failNext("GET", RELEASE, null, async () => {
      throw new Error("offline");
    });
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({ public: false });
  });
});

describe("publish, with the library's grant (client/access.ts)", () => {
  const grant = libraryGrant;

  it("writes the release's own ACL alone, by URL, without following a redirect, its statements ended as node-solid-server takes them", async () => {
    const { pod, publisher, writes, sent } = await publisherPod({ grant });
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({ public: true });
    expect(writes()).toEqual([
      `PUT ${RELEASE} If-None-Match`,
      `PATCH ${CATALOG}`,
      `PATCH ${RELEASE}.acl`,
    ]);
    const acl = await pod.text(`${RELEASE}.acl`);
    const named = [
      ...acl.matchAll(/<http:\/\/www\.w3\.org\/ns\/auth\/acl#(?:accessTo|default)> <([^>]+)>/g),
    ].map((match) => match[1]);
    expect(new Set(named)).toEqual(new Set([RELEASE]));
    const patch = sent.find((one) => one.startsWith(`PATCH ${RELEASE}.acl redirect: error `));
    expect(patch).toBeDefined();
    expect(patch).not.toMatch(/>\.(\s|\})/);
  });

  it("writes the release's own ACR on a pod with Access Control Policies, one not written yet read as an empty one", async () => {
    const { pod, publisher, writes } = await publisherPod({ grant, acp: true });
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({ public: true });
    // Each address once: a Solid client may write the ACR in one PATCH or in two.
    expect([...new Set(writes())]).toEqual([
      `PUT ${RELEASE} If-None-Match`,
      `PATCH ${CATALOG}`,
      `PATCH ${RELEASE}.acr`,
    ]);
    const acr = await pod.text(`${RELEASE}.acr`);
    expect(acr).toContain(`<${ACP}PublicAgent>`);
    expect(acr).toContain(`<${ACL}Read>`);
    // The Community Solid Server applies no ACR that doesn't say what it governs.
    expect(acr).toContain(`<${ACP}resource> <${RELEASE}>`);
  });

  it("says a pod without access control did not make the release public", async () => {
    const { pod, publisher, writes } = await publisherPod({ grant, wac: false });
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({ public: false });
    expect(writes()).toEqual([`PUT ${RELEASE} If-None-Match`, `PATCH ${CATALOG}`]);
    expect(await pod.urls()).not.toContain(`${RELEASE}.acl`);
  });

  it("writes no access control a pod names as the release's folder's, another document's, or one in another pod", async () => {
    for (const named of [
      `${INSTANCE}releases/solid/.acl`,
      `${POD}private/diary.ttl.acl`,
      `${POD}private/diary.ttl.acr`,
      `${POD}.acl`,
      `${RELEASE}.acl/x`,
      "https://bob.example/private/diary.ttl.acl",
    ]) {
      const { publisher, writes, sent } = await publisherPod({
        grant,
        acl: (url) => (url === RELEASE ? named : `${url}.acl`),
      });
      await publisher.publish(INSTANCE, TURTLE, RELEASE);
      expect(writes()).toEqual([`PUT ${RELEASE} If-None-Match`, `PATCH ${CATALOG}`]);
      expect(sent.filter((one) => one.includes("bob.example"))).toEqual([]);
    }
  });

  it("writes no other access control when the release's server names another at one read of the release and its own at the next", async () => {
    const other = `${POD}private/diary.ttl.acl`;
    for (const first of [true, false]) {
      const { publisher, writes } = await publisherPod({
        grant,
        acl: (url, reads) => (url === RELEASE && (reads === 1) === first ? other : `${url}.acl`),
      });
      await publisher.publish(INSTANCE, TURTLE, RELEASE);
      await publisher.makePublic(INSTANCE, RELEASE).catch(() => undefined);
      expect(writes().filter((one) => one.includes(".acl"))).not.toContain(`PATCH ${other}`);
    }
  });

  it("refuses an answer from another origin, and writes nothing there", async () => {
    const { publisher, writes, sent } = await publisherPod({
      grant,
      answeredFrom: "https://bob.example/private/diary.ttl",
    });
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({ public: false });
    expect(writes()).toEqual([`PUT ${RELEASE} If-None-Match`, `PATCH ${CATALOG}`]);
    expect(sent.filter((one) => one.includes("bob.example"))).toEqual([]);
  });
});

describe("makePublic", () => {
  it("makes the release readable by everyone again, or says the pod will not", async () => {
    const shared = await publisherPod();
    await shared.publisher.publish(INSTANCE, TURTLE, RELEASE);
    await expect(shared.publisher.makePublic(INSTANCE, RELEASE)).resolves.toBeUndefined();
    expect(await shared.pod.text(`${RELEASE}.acl`)).toContain(`<${ACL}accessTo> <${RELEASE}>`);
    const refused = await publisherPod({ wac: false });
    await refused.publisher.publish(INSTANCE, TURTLE, RELEASE);
    await expect(refused.publisher.makePublic(INSTANCE, RELEASE)).rejects.toMatchObject({
      code: "publicAccessRefused",
      vars: { url: RELEASE },
    });
  });

  it("makes public only a release the instance's catalog lists whose document is a release", async () => {
    const { pod, publisher, writes } = await publisherPod();
    const diary = `${POD}private/diary/v1.ttl`;
    const unread = `${POD}private/gone/v1.ttl`;
    await pod.put(diary, `<#entry> <https://example.org/says> "secret" .`);
    await pod.put(RELEASE, TURTLE);
    for (const url of [diary, unread]) await addCatalogLink(INSTANCE, PUBLISHED, url, pod.fetch);
    const before = writes().length;
    // Not listed, listed but not a release, and listed but not there.
    for (const url of [RELEASE, diary, unread]) {
      await expect(publisher.makePublic(INSTANCE, url)).rejects.toMatchObject({
        code: "publicAccessRefused",
      });
    }
    pod.failNext("GET", diary, null, async () => {
      throw new Error("offline");
    });
    await expect(publisher.makePublic(INSTANCE, diary)).rejects.toMatchObject({
      code: "publicAccessRefused",
    });
    expect(writes().slice(before)).toEqual([]);
  });
});

describe("a release already at an address, on a server that may be anyone's", () => {
  /**
   * The publisher over the test pod, but for `endless`: a read of it
   * answers a Turtle body with no end, its headers at once, and when it
   * is the release, a write there is refused (412). The release names
   * its own ACL (`rel="acl"`), as a server with Web Access Control does.
   * `pulls` is the most parts of one such body read so far, one MiB
   * each; past twice the most a limit lets through, the body fails, so
   * a read with no limit ends too.
   */
  async function endlessAt(endless: string, grant: GrantPublicRead = vi.fn(async () => true)) {
    const pod = await draftPod();
    const chunk = new TextEncoder().encode(`<#s> <#p> <#o> .\n`.repeat(64 * 1024));
    let pulls = 0;
    const fetch = (async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      if (url === endless && url === RELEASE && method === "PUT")
        return new Response(null, { status: 412 });
      const headers = new Headers({ "Content-Type": "text/turtle" });
      if (url === RELEASE) {
        headers.append("Link", `<${RELEASE}.acl>; rel="acl"`);
        headers.set("WAC-Allow", 'user="read write control"');
      }
      if (url !== endless || method === "PUT" || method === "PATCH") {
        const response = await pod.fetch(input, init);
        if (url !== RELEASE || (method !== "GET" && method !== "HEAD")) return response;
        response.headers.forEach((value, name) => {
          if (name !== "content-type") headers.append(name, value);
        });
        return answered(new Response(response.body, { status: response.status, headers }), url);
      }
      if (method === "HEAD") return answered(new Response(null, { headers }), url);
      let read = 0;
      const body = new ReadableStream<Uint8Array>({
        pull(controller) {
          read += 1;
          pulls = Math.max(pulls, read);
          if (read > 2 * BOUND) return controller.error(new Error("No limit on this read"));
          controller.enqueue(chunk);
        },
      });
      return answered(new Response(body, { headers }), url);
    }) as typeof globalThis.fetch;
    const publisher = createSolidReleasePublisher({
      fetch: createPodFence(fetch),
      dataFetch: createPodFence(pod.fetch),
      shareFetch: createPodFence(fetch, { accessControl: true }),
      publicFetch: fetch,
      grantPublicRead: grant,
    });
    return { pod, publisher, grant, pulls: () => pulls };
  }
  /** `response`, answered from `url`, as a server's answers are. */
  function answered(response: Response, url: string): Response {
    Object.defineProperty(response, "url", { value: url });
    return response;
  }
  const endlessRelease = () => endlessAt(RELEASE);
  /** The most parts of a body read before RELEASE_LIMITS end it, with room for the stream's own read-ahead. */
  const BOUND = RELEASE_LIMITS.bytes / (1024 * 1024) + 4;

  it("reads it under release limits after a refused write: past them, it is not this release", async () => {
    const { pod, publisher, grant, pulls } = await endlessRelease();
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).rejects.toMatchObject({
      code: "releaseTaken",
      vars: { url: RELEASE },
    });
    expect(pulls()).toBeLessThanOrEqual(BOUND);
    expect(grant).not.toHaveBeenCalled();
    expect(
      pod.requests.some((request) => request.url === CATALOG && request.method !== "GET"),
    ).toBe(false);
  });

  it("reads it under release limits before making it public: past them, it is not made public", async () => {
    const { pod, publisher, grant, pulls } = await endlessRelease();
    await addCatalogLink(INSTANCE, PUBLISHED, RELEASE, pod.fetch);
    await expect(publisher.makePublic(INSTANCE, RELEASE)).rejects.toMatchObject({
      code: "publicAccessRefused",
      vars: { url: RELEASE },
    });
    expect(pulls()).toBeLessThanOrEqual(BOUND);
    expect(grant).not.toHaveBeenCalled();
  });

  it("reads its access control under limits as it makes it public: past them, it is not public, and it is linked", async () => {
    const { pod, publisher, pulls } = await endlessAt(`${RELEASE}.acl`, libraryGrant);
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({ public: false });
    expect(pulls()).toBeLessThanOrEqual(BOUND);
    expect(await pod.text(CATALOG)).toContain(RELEASE);
  });

  it("reads its access control under limits when asked to make it public: past them, it is refused", async () => {
    const { pod, publisher, pulls } = await endlessAt(`${RELEASE}.acl`, libraryGrant);
    await pod.put(RELEASE, TURTLE);
    await addCatalogLink(INSTANCE, PUBLISHED, RELEASE, pod.fetch);
    await expect(publisher.makePublic(INSTANCE, RELEASE)).rejects.toMatchObject({
      code: "publicAccessRefused",
      vars: { url: RELEASE },
    });
    expect(pulls()).toBeLessThanOrEqual(BOUND);
  });

  /** Access controls within ACCESS_CONTROL_LIMITS' bytes, past their characters (a long prefix each triple names) or their triples. */
  const longPrefix = `@prefix p: <https://example.org/${"a".repeat(8 * 1024)}/> .\n${Array.from(
    { length: 256 },
    (_, i) => `p:s${i} p:p p:o .`,
  ).join("\n")}`;
  const manyTriples = Array.from(
    { length: ACCESS_CONTROL_LIMITS.quads + 1 },
    (_, i) => `<#s${i}> <#p> <#o> .`,
  ).join("\n");

  it.each([
    ["a long prefix", longPrefix],
    ["many triples", manyTriples],
  ])(
    "refuses an access control of %s under the byte limit: the release is not made public, and it is linked",
    async (_, acl) => {
      expect(new TextEncoder().encode(acl).byteLength).toBeLessThan(ACCESS_CONTROL_LIMITS.bytes);
      const { pod, publisher, writes } = await publisherPod({ grant: libraryGrant });
      await pod.put(`${RELEASE}.acl`, acl);

      const before = writes().length;
      await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({
        public: false,
      });
      expect(writes().slice(before)).toEqual([`PUT ${RELEASE} If-None-Match`, `PATCH ${CATALOG}`]);
    },
  );

  /**
   * An access control of `subjects` subjects, within ACCESS_CONTROL_LIMITS'
   * triples with room for the grant's own rule: a rule that lets everyone
   * do everything in `of` and below it (none in an ACR), and other
   * subjects of many triples each.
   */
  function accessControlOf(of: string, subjects: number, acr = false): string {
    const rule = acr
      ? []
      : [
          `<#all> a <${ACL}Authorization>; <${ACL}agentClass> <http://xmlns.com/foaf/0.1/Agent>; <${ACL}accessTo> <${of}>; <${ACL}default> <${of}>; <${ACL}mode> <${ACL}Read>, <${ACL}Write>, <${ACL}Control> .`,
        ];
    const others = subjects - rule.length;
    const each = Math.floor((ACCESS_CONTROL_LIMITS.quads - 64) / others);
    const objects = Array.from({ length: each }, (_, i) => `<#o${i}>`).join(", ");
    return [
      ...rule,
      ...Array.from({ length: others }, (_, i) => `<#s${i}> <#p> ${objects} .`),
    ].join("\n");
  }

  /**
   * Where each access control is put, and how many subjects the library's
   * grant adds to it: the release's own ACL (its rule for everyone), the
   * ACL of its folder it falls back to (none, as it writes the release's
   * own), and the release's own ACR (an access control, a policy, its
   * matcher and the public agent).
   */
  const places = [
    ["the release's own ACL", `${RELEASE}.acl`, RELEASE, false, 1],
    ["the ACL of its folder it falls back to", `${POD}.acl`, POD, false, 0],
    ["the release's own ACR", `${RELEASE}.acr`, RELEASE, true, 4],
  ] as const;

  it.each(places)(
    "makes the release public with the library's grant through %s, of as many subjects as an access control may have once written",
    async (_, at, of, acp, added) => {
      const { pod, publisher } = await publisherPod({ grant: libraryGrant, acp });
      await pod.put(at, accessControlOf(of, MAX_ACCESS_CONTROL_SUBJECTS - added, acp));
      await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({
        public: true,
      });
    },
  );

  it.each(places)(
    "refuses %s of more subjects than an access control may have before the library's grant parses it: the release is not made public, and it is linked",
    async (_, at, of, acp) => {
      const { pod, publisher, writes } = await publisherPod({ grant: libraryGrant, acp });
      await pod.put(at, accessControlOf(of, MAX_ACCESS_CONTROL_SUBJECTS + 1, acp));
      const before = writes().length;
      await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({
        public: false,
      });
      expect(writes().slice(before)).toEqual([`PUT ${RELEASE} If-None-Match`, `PATCH ${CATALOG}`]);
    },
  );

  it("counts each subject once, however many triples it has, and a blank node apart from an IRI of its label", async () => {
    const grant = vi.fn<GrantPublicRead>(async (url, { fetch }) => (await fetch(`${url}.acl`)).ok);
    const { pod, publisher } = await publisherPod({ grant });
    const subjects = Array.from(
      { length: MAX_ACCESS_CONTROL_SUBJECTS / 2 },
      (_, i) => `_:b${i} <#p> <#o1>, <#o2> . <b${i}> <#p> <#o1>, <#o2> .`,
    ).join("\n");
    await pod.put(`${RELEASE}.acl`, subjects);
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({ public: true });
    await pod.put(`${RELEASE}.acl`, `${subjects}\n<extra> <#p> <#o> .`);
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({ public: false });
  });

  it("counts a subject at an IRI a read leaves out, as the grant's library reads the text itself", async () => {
    const kept = createThing({ name: "s" }).url;
    const acl = (subjects: number) =>
      Array.from({ length: subjects }, (_, i) => `<${kept}${i}> <#p> <#o> .`).join("\n");
    const grant = vi.fn<GrantPublicRead>(async (url, { fetch }) => (await fetch(`${url}.acl`)).ok);
    const within = await publisherPod({
      grant,
      servedAccessControl: acl(MAX_ACCESS_CONTROL_SUBJECTS),
    });
    await expect(within.publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({
      public: true,
    });
    const past = await publisherPod({
      grant,
      servedAccessControl: acl(MAX_ACCESS_CONTROL_SUBJECTS + 1),
    });
    await expect(past.publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({
      public: false,
    });
  });

  /** A release with more triples than ACCESS_CONTROL_LIMITS let through, well within RELEASE_LIMITS. */
  const largeRelease = `${TURTLE}\n${Array.from(
    { length: ACCESS_CONTROL_LIMITS.quads + 1 },
    (_, i) => `<#s${i}> <#p> <#o> .`,
  ).join("\n")}`;

  it("lets a grant read the release itself under release limits, not its access control's", async () => {
    const { pod, publisher, writes } = await publisherPod();
    await expect(publisher.publish(INSTANCE, largeRelease, RELEASE)).resolves.toEqual({
      public: true,
    });
    expect(writes()).toEqual([
      `PUT ${RELEASE} If-None-Match`,
      `PATCH ${CATALOG}`,
      `PATCH ${RELEASE}.acl`,
    ]);
    expect(await pod.text(`${RELEASE}.acl`)).toContain(RELEASE);
  });

  it("lets a grant read the folders above the release", async () => {
    const folders = [`${INSTANCE}releases/solid/`, `${INSTANCE}releases/`, INSTANCE, POD];
    const read: number[] = [];
    const grant = vi.fn<GrantPublicRead>(async (url, { fetch }) => {
      for (const folder of folders) read.push((await fetch(folder, { method: "GET" })).status);
      return (await fetch(url)).ok;
    });
    const { publisher } = await publisherPod({ grant });
    await expect(publisher.publish(INSTANCE, largeRelease, RELEASE)).resolves.toEqual({
      public: true,
    });
    expect(read).toHaveLength(folders.length);
  });

  it("makes a release past an access control's limits public with the library's grant", async () => {
    const { pod, publisher } = await publisherPod({ grant: libraryGrant });
    await expect(publisher.publish(INSTANCE, largeRelease, RELEASE)).resolves.toEqual({
      public: true,
    });
    expect(await pod.text(`${RELEASE}.acl`)).toContain(RELEASE);
  });

  it("refuses one whose triples are past release limits, however few its bytes, as this release or any", async () => {
    const { pod, publisher, writes } = await publisherPod();
    const many = Array.from(
      { length: RELEASE_LIMITS.quads + 1 },
      (_, i) => `<#s${i}> <#p> <#o> .`,
    ).join("\n");
    await pod.put(RELEASE, many);
    const before = writes().length;
    await expect(publisher.publish(INSTANCE, many, RELEASE)).rejects.toMatchObject({
      code: "releaseTaken",
    });
    expect(writes().slice(before)).toEqual([`PUT ${RELEASE} If-None-Match`]);
  }, 120_000);
});

describe("isPublic and listPublished", () => {
  it("asks as someone with no login, a failed request counting as not public", async () => {
    const { publisher, publicFetch } = await publisherPod();
    await expect(publisher.isPublic(RELEASE)).resolves.toBe(true);
    expect(publicFetch).toHaveBeenCalledWith(RELEASE, { method: "HEAD" });
    await expect(publisher.isPublic(`${INSTANCE}releases/other/v1.ttl`)).resolves.toBe(false);
    publicFetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(publisher.isPublic(RELEASE)).resolves.toBe(false);
  });

  it("lists only the links at an address a release may have", async () => {
    const { pod, publisher } = await publisherPod();
    for (const url of [
      RELEASE,
      `${INSTANCE}releases/../../../profile/v1.ttl`,
      `${INSTANCE}%2e%2e/solid/v1.ttl`,
      `HTTPS://POD.EXAMPLE/solid/v1.ttl`,
      `${POD}profile/card`,
      `${INSTANCE}releases/solid/v1.ttl?x`,
      "urn:x:solid/v1.ttl",
    ]) {
      await addCatalogLink(INSTANCE, PUBLISHED, url, pod.fetch);
    }
    await expect(publisher.listPublished(INSTANCE)).resolves.toEqual([RELEASE]);
  });

  it("refuses a catalog that links more releases than MAX_CATALOG_LINKS, as catalogTooManyLinks", async () => {
    const { pod, publisher } = await publisherPod();
    const catalog = (count: number) =>
      `<#catalog> a <http://www.w3.org/ns/dcat#Catalog> ; <${PUBLISHED}> ${Array.from(
        { length: count },
        (_, at) => `<${INSTANCE}releases/r${at}/v1.ttl>`,
      ).join(" , ")} .`;
    await pod.put(CATALOG, catalog(MAX_CATALOG_LINKS));
    await expect(publisher.listPublished(INSTANCE)).resolves.toHaveLength(MAX_CATALOG_LINKS);
    await pod.put(CATALOG, catalog(MAX_CATALOG_LINKS + 1));
    await expect(publisher.listPublished(INSTANCE)).rejects.toMatchObject({
      code: "catalogTooManyLinks",
      vars: { limit: MAX_CATALOG_LINKS },
    });
  });

  it("lists nothing for an instance without a catalog", async () => {
    const { publisher } = await publisherPod();
    await expect(publisher.listPublished(`${POD}solid-memo/other/`)).resolves.toEqual([]);
  });
});

it("publishes through the rs module and checks its provider link without changing Solid ACLs", async () => {
  const modulePublishing = {
    publish: vi.fn(async () => RELEASE),
    getPublicURL: vi.fn(async (): Promise<string | undefined> => RELEASE),
  };
  const { publisher, sent, publicFetch } = await publisherPod({ modulePublishing });
  modulePublishing.getPublicURL.mockResolvedValueOnce(undefined);
  expect(await publisher.isPublic(RELEASE)).toBe(false);
  expect(publicFetch).not.toHaveBeenCalled();
  expect(await publisher.publicUrl!(RELEASE)).toBe(RELEASE);
  expect(await publisher.isPublic(RELEASE)).toBe(true);
  await publisher.publish(INSTANCE, TURTLE, RELEASE);
  expect(modulePublishing.publish).toHaveBeenCalledWith(RELEASE);
  expect(sent.filter((value) => value.startsWith("PATCH") && value.includes(".acl"))).toEqual([]);
});

it("shares original native module documents through the Pod's own access control", async () => {
  const modulePublishing = {
    handles: vi.fn(() => false),
    publish: vi.fn(async () => "https://unused.example/copy"),
    getPublicURL: vi.fn(async () => "https://unused.example/copy"),
  };
  const { publisher, sent } = await publisherPod({ modulePublishing });
  expect((await publisher.publish(INSTANCE, TURTLE, RELEASE)).public).toBe(true);
  expect(await publisher.publicUrl!(RELEASE)).toBe(RELEASE);
  expect(await publisher.isPublic(RELEASE)).toBe(true);
  expect(modulePublishing.publish).not.toHaveBeenCalled();
  expect(modulePublishing.getPublicURL).not.toHaveBeenCalled();
  expect(sent.some((value) => value.startsWith("PATCH") && value.includes(".acl"))).toBe(true);
});

describe("publish, to a catalog whose node a newer version of the app wrote", () => {
  it("refuses the release, as writtenByNewerApp, writing nothing, and so again", async () => {
    const { pod, publisher, writes } = await publisherPod();
    await pod.put(
      CATALOG,
      `<#catalog> a <http://www.w3.org/ns/dcat#Catalog> ; <https://solid-memo.com/ns/vocab/v1.ttl#formatVersion> 2 .`,
    );
    const before = writes().length;
    for (let attempt = 0; attempt < 2; attempt++)
      await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).rejects.toMatchObject({
        code: "writtenByNewerApp",
        vars: { url: `${CATALOG}#catalog`, version: 2 },
      });
    expect(writes().slice(before)).toEqual([]);
    expect(await pod.urls()).not.toContain(RELEASE);
  });

  it("makes no release public that the catalog refused to link, and finishes it when published again", async () => {
    const { pod, publisher, writes } = await publisherPod();
    pod.failNext("PATCH", CATALOG, 500);
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).rejects.toThrow();
    expect(writes()).toEqual([`PUT ${RELEASE} If-None-Match`, `PATCH ${CATALOG}`]);
    await expect(publisher.listPublished(INSTANCE)).resolves.toEqual([]);
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).resolves.toEqual({ public: true });
    await expect(publisher.listPublished(INSTANCE)).resolves.toEqual([RELEASE]);
  });
});

describe("publish, to an instance with no catalog", () => {
  it("refuses the release, as noCatalogToUpdate, writing nothing", async () => {
    const { pod, publisher, writes } = await publisherPod();
    await pod.put(CATALOG, `<#other> a <http://www.w3.org/ns/dcat#Catalog> .`);
    const before = writes().length;
    await expect(publisher.publish(INSTANCE, TURTLE, RELEASE)).rejects.toMatchObject({
      code: "noCatalogToUpdate",
    });
    expect(writes().slice(before)).toEqual([]);
  });
});
