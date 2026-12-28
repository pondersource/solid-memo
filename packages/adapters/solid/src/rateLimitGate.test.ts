// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { AppError } from "@solid-memo/domain/appError";
import {
  BACKOFF_CAP_MS,
  createRateLimitGate,
  GATE_TRIES,
  GATE_WAIT_MS,
  REFUSED_LATELY_MS,
  REQUESTS_AT_ONCE,
  RETRY_AFTER_CAP_MS,
  retryAfterMs,
  TURN_MS,
} from "./rateLimitGate";
import { READ_DEADLINE_MS, withReadDeadline } from "./readDeadline";

const POD = "https://pod.example/";

/** A refusal as a server that sends CORS headers on its 429 makes it, Retry-After shown when given. */
function tooMany(retryAfter?: string): Response {
  const headers = retryAfter === undefined ? undefined : { "Retry-After": retryAfter };
  return new Response("Too many requests", { status: 429, headers });
}

/** A network failure, as a browser shows a 429 sent without CORS headers. */
const corsLess = () => new TypeError("Failed to fetch");

/**
 * A server that gives each answer of `answers` in turn, the last one
 * again once they run out, and keeps when each request reached it and
 * what it was sent.
 */
function server(...answers: (() => Response | Error)[]) {
  const sent: { at: number; url: string; method: string; body: string | null }[] = [];
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : undefined;
    sent.push({
      at: Date.now(),
      url: request?.url ?? String(input),
      method: init?.method ?? request?.method ?? "GET",
      body:
        request === undefined ? ((init?.body as string | undefined) ?? null) : await request.text(),
    });
    const answer = answers[Math.min(sent.length - 1, answers.length - 1)]!();
    if (answer instanceof Error) throw answer;
    return answer;
  });
  return { fetch, sent };
}

const ok = () => new Response("ok");

/** `response` as the browser gives it after following a redirect to `url`. */
function redirectedTo(url: string, response: Response): Response {
  Object.defineProperty(response, "url", { value: url });
  Object.defineProperty(response, "redirected", { value: true });
  return response;
}

describe("createRateLimitGate", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // On a whole second, as an HTTP-date names one.
    vi.setSystemTime(Date.parse("2026-11-28T12:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** A gate whose backoff takes the middle of its range. */
  const gate = () => createRateLimitGate({ random: () => 0.5, online: () => true });

  it("sends a request again once the wait its server asks for in Retry-After has passed", async () => {
    const pod = server(() => tooMany("30"), ok);
    const start = Date.now();
    const read = gate().pace(pod.fetch)(`${POD}a.ttl`);
    await vi.advanceTimersByTimeAsync(29_999);
    expect(pod.sent).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await (await read).text()).toBe("ok");
    expect(pod.sent.map(({ at }) => at - start)).toEqual([0, 30_000]);
  });

  it("waits until the date Retry-After names, and no more than RETRY_AFTER_CAP_MS", async () => {
    const start = Date.now();
    const at = new Date(start + 45_000).toUTCString();
    const pod = server(
      () => tooMany(at),
      () => tooMany("86400"),
      ok,
    );
    const read = gate().pace(pod.fetch)(`${POD}a.ttl`);
    await vi.advanceTimersByTimeAsync(45_000 + RETRY_AFTER_CAP_MS);
    await read;
    expect(pod.sent.map(({ at }) => at - start)).toEqual([0, 45_000, 45_000 + RETRY_AFTER_CAP_MS]);
  });

  it("backs off, growing with jitter, while a server refuses without saying how long, and starts again once it answers", async () => {
    const answers = [tooMany, tooMany, tooMany, ok, tooMany, ok];
    const pod = server(...answers.map((answer) => () => answer()));
    const random = vi.fn(() => 0);
    const paced = createRateLimitGate({ random }).pace(pod.fetch);
    const start = Date.now();
    const first = paced(`${POD}a.ttl`);
    await vi.advanceTimersByTimeAsync(10_000);
    await first;
    const second = paced(`${POD}b.ttl`);
    await vi.advanceTimersByTimeAsync(10_000);
    await second;
    // Half of 1 s, 2 s and 4 s, at the least jitter; then half of 1 s again.
    expect(pod.sent.map(({ at }) => at - start)).toEqual([0, 500, 1500, 3500, 10_000, 10_500]);
    expect(random).toHaveBeenCalledTimes(4);
  });

  it("never backs off longer than BACKOFF_CAP_MS", async () => {
    const pod = server(() => tooMany());
    const paced = createRateLimitGate({ random: () => 0.999_999 }).pace(pod.fetch);
    for (const n of [1, 2]) {
      const read = paced(`${POD}${n}`);
      const failed = expect(read).rejects.toMatchObject({ code: "podBusy" });
      await vi.advanceTimersByTimeAsync(GATE_WAIT_MS);
      await failed;
    }
    // The second read's tries, once the backoff has grown past its cap.
    const tries = pod.sent.slice(GATE_TRIES);
    const gaps = tries.slice(1).map(({ at }, n) => at - tries[n]!.at);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(BACKOFF_CAP_MS);
    expect(Math.max(...gaps)).toBeGreaterThan(BACKOFF_CAP_MS - 1000);
  });

  it("holds every request to a server that asked to wait, reads and writes alike, through any fetch it paces, and none to another", async () => {
    const pod = server(() => tooMany("20"), ok);
    const other = server(ok);
    const shared = createRateLimitGate();
    const start = Date.now();
    const refused = shared.pace(pod.fetch)(`${POD}a.ttl`);
    await vi.advanceTimersByTimeAsync(0);
    const write = shared.pace(pod.fetch)(`${POD}b.ttl`, { method: "PATCH", body: "x" });
    const read = shared.pace(other.fetch)(`${POD}c.ttl`);
    const elsewhere = shared.pace(other.fetch)("https://other.example/d.ttl");
    await vi.advanceTimersByTimeAsync(0);
    expect(other.sent.map(({ url }) => url)).toEqual(["https://other.example/d.ttl"]);
    await vi.advanceTimersByTimeAsync(20_000);
    await Promise.all([refused, write, read, elsewhere]);
    expect(pod.sent.map(({ at, url }) => [at - start, url])).toEqual([
      [0, `${POD}a.ttl`],
      [20_000, `${POD}a.ttl`],
      [20_000, `${POD}b.ttl`],
    ]);
    expect(other.sent.map(({ at, url }) => [at - start, url])).toEqual([
      [0, "https://other.example/d.ttl"],
      [20_000, `${POD}c.ttl`],
    ]);
  });

  it("sends a write refused with 429 again, the same body, as the server did not act on it", async () => {
    const pod = server(() => tooMany("5"), ok);
    const request = new Request(`${POD}a.ttl`, { method: "PUT", body: "<a> <b> <c>." });
    const write = gate().pace(pod.fetch)(request);
    await vi.advanceTimersByTimeAsync(5000);
    expect((await write).status).toBe(200);
    expect(pod.sent.map(({ method, body }) => [method, body])).toEqual([
      ["PUT", "<a> <b> <c>."],
      ["PUT", "<a> <b> <c>."],
    ]);
  });

  it("sends a read refused with 503 and Retry-After again, and passes a write's 503 on, pausing the server for both", async () => {
    const unavailable = () => new Response("", { status: 503, headers: { "Retry-After": "10" } });
    const pod = server(unavailable, ok, unavailable, ok);
    const paced = gate().pace(pod.fetch);
    const read = paced(`${POD}a.ttl`);
    await vi.advanceTimersByTimeAsync(10_000);
    expect((await read).status).toBe(200);
    const write = await paced(`${POD}a.ttl`, { method: "POST", body: "x" });
    expect(write.status).toBe(503);
    const after = paced(`${POD}b.ttl`);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(pod.sent).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(1);
    await after;
    expect(pod.sent).toHaveLength(4);
  });

  it("lets a refusal's body go, though its stream has failed", async () => {
    const failing = () =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.error(new TypeError("Connection closed"));
          },
        }),
        { status: 429, headers: { "Retry-After": "1" } },
      );
    const pod = server(failing, ok);
    const read = gate().pace(pod.fetch)(`${POD}a.ttl`);
    await vi.advanceTimersByTimeAsync(1000);
    expect((await read).status).toBe(200);
  });

  describe("a response that came after a redirect", () => {
    it("pauses the server a redirect led to, not the origin asked, and sends the refused request no more", async () => {
      const shared = gate();
      const asked = server(() => redirectedTo("https://other.example/r", tooMany("120")));
      const pod = server(ok);
      const other = server(ok);
      const response = await shared.pace(asked.fetch)(`${POD}.oidc/auth?x=1`);
      expect(response.status).toBe(429);
      expect(asked.sent).toHaveLength(1);
      expect(shared.current()).toMatchObject([{ host: "other.example", asked: true }]);
      // The origin asked answers a limited request at once; the other waits as it asked.
      const own = await shared.pace(pod.fetch, { limited: true })(`${POD}alice/settings.ttl`);
      expect(own.status).toBe(200);
      const elsewhere = shared.pace(other.fetch)("https://other.example/a.ttl");
      await vi.advanceTimersByTimeAsync(119_999);
      expect(other.sent).toHaveLength(0);
      await vi.advanceTimersByTimeAsync(1);
      expect((await elsewhere).status).toBe(200);
    });

    it("pauses no origin for a refusal whose address can't be read", async () => {
      const shared = gate();
      const asked = server(() => redirectedTo("", tooMany("120")));
      expect((await shared.pace(asked.fetch)(`${POD}a.ttl`)).status).toBe(429);
      expect(shared.current()).toEqual([]);
    });

    it("leaves the origin asked's backoff as it is, though another origin answered", async () => {
      const pod = server(
        () => tooMany(),
        () => redirectedTo("https://other.example/r", ok()),
        () => tooMany(),
        ok,
      );
      const shared = createRateLimitGate({ random: () => 0 });
      const paced = shared.pace(pod.fetch);
      const start = Date.now();
      const first = paced(`${POD}a.ttl`);
      await vi.advanceTimersByTimeAsync(500);
      await first;
      const second = paced(`${POD}b.ttl`);
      await vi.advanceTimersByTimeAsync(10_000);
      await second;
      // The second refusal backs off as the second in a row: half of 2 s.
      expect(pod.sent.map(({ at }) => at - start)).toEqual([0, 500, 500, 1500]);
    });

    it("pauses the origin asked, and sends the request again, when a redirect within it led to its refusal", async () => {
      const shared = gate();
      const pod = server(() => redirectedTo(`${POD}b.ttl`, tooMany("30")), ok);
      const start = Date.now();
      const read = shared.pace(pod.fetch)(`${POD}a.ttl`);
      await vi.advanceTimersByTimeAsync(0);
      expect(shared.current()).toMatchObject([{ host: "pod.example", asked: true }]);
      await vi.advanceTimersByTimeAsync(30_000);
      expect((await read).status).toBe(200);
      expect(pod.sent.map(({ at }) => at - start)).toEqual([0, 30_000]);
    });
  });

  it("passes a 503 without Retry-After on as it is, pausing nothing", async () => {
    const pod = server(() => new Response("", { status: 503 }), ok);
    const paced = gate().pace(pod.fetch);
    expect((await paced(`${POD}a.ttl`)).status).toBe(503);
    expect((await paced(`${POD}a.ttl`)).status).toBe(200);
  });

  it("fails with podBusy, naming the server and its wait, once the next try would pass GATE_WAIT_MS", async () => {
    const pod = server(() => tooMany("100"));
    const start = Date.now();
    const read = gate().pace(pod.fetch)(`${POD}a.ttl`);
    const failed = expect(read).rejects.toMatchObject({
      code: "podBusy",
      vars: { host: "pod.example", seconds: 100 },
    });
    await vi.advanceTimersByTimeAsync(GATE_WAIT_MS);
    await failed;
    expect(pod.sent.map(({ at }) => at - start)).toEqual([0, 100_000]);
  });

  it("fails with podBusy after GATE_TRIES tries", async () => {
    const pod = server(() => tooMany("0"));
    await expect(gate().pace(pod.fetch)(`${POD}a.ttl`)).rejects.toBeInstanceOf(AppError);
    expect(pod.sent).toHaveLength(GATE_TRIES);
  });

  it("sends a body from a stream once, failing with podBusy when it is refused", async () => {
    const pod = server(() => tooMany("1"));
    const body = new ReadableStream({
      start(controller) {
        controller.close();
      },
    });
    const write = gate().pace(pod.fetch)(`${POD}a`, { method: "PUT", body });
    await expect(write).rejects.toMatchObject({ code: "podBusy", vars: { seconds: 1 } });
    expect(pod.sent).toHaveLength(1);
  });

  it("fails a request with podBusy, unsent, once its first wait would pass GATE_WAIT_MS, a write's too", async () => {
    // A read under way when the server first refuses is refused too, later, and makes the wait longer.
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("slow.ttl") && fetch.mock.calls.length === 1)
        return new Promise<Response>((resolve) =>
          setTimeout(() => resolve(tooMany("120")), 100_000),
        );
      if (init?.method === "PUT" || fetch.mock.calls.length > 3) return ok();
      return tooMany("120");
    });
    const shared = gate();
    const paced = shared.pace(fetch);
    const others = Promise.allSettled([paced(`${POD}slow.ttl`), paced(`${POD}a.ttl`)]);
    await vi.advanceTimersByTimeAsync(0);
    const write = shared.pace(fetch, { limited: true })(`${POD}answers.ttl`, {
      method: "PUT",
      body: "x",
    });
    const failed = expect(write).rejects.toMatchObject({
      code: "podBusy",
      vars: { host: "pod.example", seconds: 100 },
    });
    await vi.advanceTimersByTimeAsync(120_000);
    await failed;
    await vi.advanceTimersByTimeAsync(GATE_WAIT_MS);
    await others;
    expect(fetch.mock.calls.map(([, init]) => init?.method)).not.toContain("PUT");
  });

  it("passes an address with a user name or password on as it is, pausing nothing for its server though it refused lately", async () => {
    const pod = server(() => tooMany("1"), ok);
    // As a browser's fetch does, refusing such an address before it sends anything.
    const browser = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const { username, password } = new URL(String(input));
      if (username !== "" || password !== "") throw new TypeError("URL includes credentials");
      return pod.fetch(input, init);
    });
    const shared = gate();
    const paced = shared.pace(browser);
    const refused = paced(`${POD}alice/a.ttl`);
    await vi.advanceTimersByTimeAsync(1000);
    await refused;
    const planted = [
      "https://x@pod.example/alice/a1.ttl",
      "https://:p@pod.example/alice/a2.ttl",
      "https://x:p@pod.example/alice/a3.ttl",
    ];
    for (const url of planted) await expect(paced(url)).rejects.toBeInstanceOf(TypeError);
    expect(browser).toHaveBeenCalledTimes(2 + planted.length);
    expect(shared.current()).toEqual([]);
    // The learner's own write goes at once.
    const write = await shared.pace(browser, { limited: true })(`${POD}alice/answers.ttl`, {
      method: "PUT",
      body: "x",
    });
    expect(write.status).toBe(200);
    expect(pod.sent.at(-1)).toMatchObject({ at: Date.now(), method: "PUT" });
  });

  describe("a request that fails with no status", () => {
    it("fails as it did when it is alone, pausing nothing", async () => {
      const pod = server(corsLess, ok);
      const paced = gate().pace(pod.fetch);
      await expect(paced(`${POD}a.ttl`)).rejects.toBeInstanceOf(TypeError);
      expect((await paced(`${POD}a.ttl`)).status).toBe(200);
    });

    it("never pauses a server that sent no refusal with a status, however many fail at once", async () => {
      const pod = server(corsLess);
      const shared = gate();
      const paced = shared.pace(pod.fetch);
      const reads = Array.from({ length: 12 }, (_, n) => paced(`${POD}${n}.ttl`));
      for (const read of reads) await expect(read).rejects.toBeInstanceOf(TypeError);
      expect(pod.sent).toHaveLength(12);
      expect(shared.current()).toEqual([]);
    });

    it("stops counting REFUSED_LATELY_MS after the refusal with a status, though failures counted made the wait longer", async () => {
      const pod = server(() => tooMany(), corsLess);
      const shared = gate();
      const paced = shared.pace(pod.fetch);
      const start = Date.now();
      const read = paced(`${POD}a.ttl`);
      const failed = expect(read).rejects.toBeInstanceOf(TypeError);
      await vi.advanceTimersByTimeAsync(REFUSED_LATELY_MS);
      await failed;
      expect(pod.sent).toHaveLength(GATE_TRIES);
      await vi.advanceTimersByTimeAsync(start + REFUSED_LATELY_MS - Date.now());
      await expect(paced(`${POD}b.ttl`)).rejects.toBeInstanceOf(TypeError);
      expect(pod.sent).toHaveLength(GATE_TRIES + 1);
      expect(shared.current()).toEqual([]);
    });

    it("counts as refused within REFUSED_LATELY_MS of a refusal with a status, a write's failure passed on", async () => {
      const pod = server(() => tooMany("1"), ok, corsLess, corsLess, ok);
      const paced = gate().pace(pod.fetch);
      const read = paced(`${POD}a.ttl`);
      await vi.advanceTimersByTimeAsync(1000);
      await read;
      await vi.advanceTimersByTimeAsync(REFUSED_LATELY_MS - 2000);
      await expect(paced(`${POD}a`, { method: "PUT", body: "x" })).rejects.toBeInstanceOf(
        TypeError,
      );
      // The write's failure paused the server: the read after it waits.
      const again = paced(`${POD}a.ttl`);
      await vi.advanceTimersByTimeAsync(0);
      expect(pod.sent).toHaveLength(3);
      await vi.advanceTimersByTimeAsync(5000);
      expect((await again).status).toBe(200);
      expect(pod.sent).toHaveLength(5);
    });

    it("isn't counted as refused while the browser is offline, as its navigator says", async () => {
      vi.stubGlobal("navigator", { onLine: false });
      onTestFinished(() => {
        vi.unstubAllGlobals();
      });
      const pod = server(() => tooMany("1"), corsLess);
      const paced = createRateLimitGate().pace(pod.fetch);
      const read = paced(`${POD}a.ttl`);
      const failed = expect(read).rejects.toBeInstanceOf(TypeError);
      await vi.advanceTimersByTimeAsync(1000);
      await failed;
      expect(pod.sent).toHaveLength(2);
    });

    it("isn't counted when it is no network failure", async () => {
      const pod = server(
        () => tooMany(),
        () => new Error("other"),
      );
      // At random, the first wait of the backoff is a second at most.
      const paced = createRateLimitGate().pace(pod.fetch);
      const read = paced(`${POD}a.ttl`);
      const failed = expect(read).rejects.toThrow("other");
      await vi.advanceTimersByTimeAsync(1000);
      await failed;
    });

    it("fails with its last failure once its tries are spent, as a server that sends no status may be down", async () => {
      const pod = server(() => tooMany(), corsLess);
      const paced = gate().pace(pod.fetch);
      const read = paced(`${POD}a.ttl`);
      const failed = expect(read).rejects.toBeInstanceOf(TypeError);
      await vi.advanceTimersByTimeAsync(GATE_WAIT_MS);
      await failed;
      expect(pod.sent).toHaveLength(GATE_TRIES);
    });
  });

  it("fails a request aborted while it waits as its signal says, sending it no more", async () => {
    const pod = server(() => tooMany("30"), ok);
    const paced = gate().pace(pod.fetch);
    const caller = new AbortController();
    const read = paced(`${POD}a.ttl`, { signal: caller.signal });
    const failed = expect(read).rejects.toBe("stop");
    await vi.advanceTimersByTimeAsync(1000);
    caller.abort("stop");
    await failed;
    // One aborted before it reaches the gate is never sent.
    await expect(paced(new Request(`${POD}b.ttl`, { signal: caller.signal }))).rejects.toBe("stop");
    await vi.advanceTimersByTimeAsync(30_000);
    expect(pod.sent).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("passes on a failure of a request its caller aborted, counting it as no refusal", async () => {
    const caller = new AbortController();
    const pod = server(
      () => tooMany("0"),
      ok,
      () => {
        caller.abort();
        return corsLess();
      },
    );
    const shared = gate();
    const paced = shared.pace(pod.fetch);
    await paced(`${POD}a`);
    await expect(paced(`${POD}b`, { signal: caller.signal })).rejects.toBeInstanceOf(TypeError);
    expect(pod.sent).toHaveLength(3);
    expect(shared.current()).toEqual([]);
  });

  it("passes a request to no server, such as a data: URL, on as it is", async () => {
    const pod = server(() => tooMany("30"));
    const paced = gate().pace(pod.fetch);
    expect((await paced("data:text/plain,a")).status).toBe(429);
    expect((await paced("data:text/plain,a")).status).toBe(429);
  });

  it("passes any address but an http: or https: one on as it is, its failures touching no server's wait", async () => {
    const pod = server(() => tooMany("1"), ok);
    const browser = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (!String(input).startsWith("https:")) throw new TypeError("Failed to fetch");
      return pod.fetch(input, init);
    });
    const shared = gate();
    const paced = shared.pace(browser);
    const refused = paced(`${POD}alice/a.ttl`);
    await vi.advanceTimersByTimeAsync(1000);
    await refused;
    // A blob: URL's origin is the https: one inside it, yet nothing of it is paced.
    const others = [
      `blob:${POD}alice/1`,
      `blob:${POD}alice/2`,
      `blob:${POD}alice/3`,
      "ftp://pod.example/alice/a.ttl",
    ];
    for (const url of others) await expect(paced(url)).rejects.toBeInstanceOf(TypeError);
    expect(browser).toHaveBeenCalledTimes(2 + others.length);
    expect(shared.current()).toEqual([]);
    const write = await shared.pace(browser, { limited: true })(`${POD}alice/answers.ttl`, {
      method: "PUT",
      body: "x",
    });
    expect(write.status).toBe(200);
    expect(pod.sent.at(-1)).toMatchObject({ at: Date.now(), method: "PUT" });
  });

  describe("as the waits servers asked for", () => {
    it("names each server whose wait lasts, the one that ends first first, and tells a listener when one starts or grows", async () => {
      const shared = gate();
      const listener = vi.fn();
      const stop = shared.listen(listener);
      const start = Date.now();
      const pod = server(() => tooMany("30"), ok);
      const other = server(() => tooMany("10"), ok);
      const reads = [
        shared.pace(pod.fetch)(`${POD}a.ttl`),
        shared.pace(other.fetch)("https://other.example:8443/a.ttl"),
      ];
      await vi.advanceTimersByTimeAsync(0);
      expect(shared.current()).toEqual([
        { host: "other.example:8443", until: new Date(start + 10_000), asked: true },
        { host: "pod.example", until: new Date(start + 30_000), asked: true },
      ]);
      expect(listener).toHaveBeenCalledTimes(2);
      stop();
      await vi.advanceTimersByTimeAsync(10_000);
      expect(shared.current()).toMatchObject([{ host: "pod.example" }]);
      await vi.advanceTimersByTimeAsync(20_000);
      await Promise.all(reads);
      expect(shared.current()).toEqual([]);
      expect(listener).toHaveBeenCalledTimes(2);
    });

    it("tells no listener of a wait that grows no longer", async () => {
      const shared = gate();
      const listener = vi.fn();
      shared.listen(listener);
      const pod = server(
        () => tooMany("30"),
        () => tooMany("5"),
        ok,
      );
      const paced = shared.pace(pod.fetch);
      const reads = [paced(`${POD}a.ttl`), paced(`${POD}b.ttl`)];
      await vi.advanceTimersByTimeAsync(30_000);
      await Promise.all(reads);
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it("says a wait a failure with no status started, after the server's wait was over, wasn't asked for", async () => {
      const shared = gate();
      const pod = server(() => tooMany("1"), ok, corsLess, ok);
      const paced = shared.pace(pod.fetch);
      const first = paced(`${POD}a.ttl`);
      await vi.advanceTimersByTimeAsync(1000);
      await first;
      const read = paced(`${POD}b.ttl`);
      await vi.advanceTimersByTimeAsync(0);
      expect(shared.current()).toMatchObject([{ host: "pod.example", asked: false }]);
      await vi.advanceTimersByTimeAsync(BACKOFF_CAP_MS);
      expect((await read).status).toBe(200);
    });

    it("keeps a wait the server asked for one it asked for, though a failure with no status makes it longer", async () => {
      const shared = gate();
      const pod = server(() => tooMany("1"), corsLess, ok);
      const paced = shared.pace(pod.fetch);
      const reads = [paced(`${POD}a.ttl`), paced(`${POD}b.ttl`)];
      await vi.advanceTimersByTimeAsync(0);
      expect(shared.current()).toMatchObject([{ asked: true }]);
      await vi.advanceTimersByTimeAsync(2000);
      await Promise.all(reads);
    });
  });

  describe("the servers it keeps", () => {
    it("lets a server go once its wait is over and its refusals no longer count, its backoff starting again", async () => {
      const pod = server(() => tooMany());
      const other = server(ok);
      const shared = createRateLimitGate({ random: () => 0, online: () => true });
      const failed = expect(shared.pace(pod.fetch)(`${POD}a.ttl`)).rejects.toMatchObject({
        code: "podBusy",
      });
      await vi.advanceTimersByTimeAsync(GATE_WAIT_MS);
      await failed;
      expect(pod.sent).toHaveLength(GATE_TRIES);
      await vi.advanceTimersByTimeAsync(REFUSED_LATELY_MS);
      // A request to a server not kept lets go of those with nothing left to keep.
      await shared.pace(other.fetch)("https://other.example/a.ttl");
      const read = shared.pace(pod.fetch)(`${POD}b.ttl`);
      const again = expect(read).rejects.toMatchObject({ code: "podBusy" });
      await vi.advanceTimersByTimeAsync(GATE_WAIT_MS);
      await again;
      const [first, second] = pod.sent.slice(GATE_TRIES);
      // Half of 1 s, at the least jitter, as from a server never refused before.
      expect(second!.at - first!.at).toBe(500);
    });

    it("keeps none of many servers once their waits are over and their refusals no longer count", async () => {
      const MANY = 2000;
      const hosts = Array.from({ length: MANY }, (_, n) => `https://h${n}.example/`);
      const refusing = server(() => tooMany());
      const shared = createRateLimitGate({ random: () => 0, online: () => true });
      const failed = hosts.map((host) =>
        expect(shared.pace(refusing.fetch)(`${host}a.ttl`)).rejects.toMatchObject({
          code: "podBusy",
        }),
      );
      await vi.advanceTimersByTimeAsync(GATE_WAIT_MS);
      await Promise.all(failed);
      await vi.advanceTimersByTimeAsync(REFUSED_LATELY_MS);
      expect(shared.current()).toEqual([]);
      // A request to a server not kept lets go of every one of them.
      await shared.pace(server(ok).fetch)("https://other.example/a.ttl");
      // Each starts its backoff again, as a server never refused before: none of them was kept.
      const sent: { at: number; url: string }[] = [];
      // Each server refuses its first request, and answers the next.
      const again = async (input: RequestInfo | URL) => {
        const url = String(input);
        const first = !sent.some((request) => request.url === url);
        sent.push({ at: Date.now(), url });
        return first ? tooMany() : ok();
      };
      const start = Date.now();
      const reads = hosts.map((host) => shared.pace(again)(`${host}b.ttl`));
      await vi.advanceTimersByTimeAsync(500);
      await Promise.all(reads);
      expect(sent).toHaveLength(2 * MANY);
      // Half of 1 s, at the least jitter, for each.
      expect(new Set(sent.slice(MANY).map(({ at }) => at - start))).toEqual(new Set([500]));
    });

    it("keeps a server while a request to it is under way, so its refusal still holds the next", async () => {
      let answer = (_response: Response) => {};
      const sent: { at: number; url: string }[] = [];
      // The first request is answered only once the test says; any other at once.
      const slow = vi.fn(
        (input: RequestInfo | URL) =>
          new Promise<Response>((resolve) => {
            sent.push({ at: Date.now(), url: String(input) });
            if (sent.length === 1) answer = resolve;
            else resolve(ok());
          }),
      );
      const other = server(ok);
      const shared = gate();
      const paced = shared.pace(slow);
      const start = Date.now();
      const first = paced(`${POD}a.ttl`);
      await vi.advanceTimersByTimeAsync(REFUSED_LATELY_MS);
      await shared.pace(other.fetch)("https://other.example/a.ttl");
      answer(tooMany("20"));
      await vi.advanceTimersByTimeAsync(0);
      const next = paced(`${POD}b.ttl`);
      await vi.advanceTimersByTimeAsync(20_000);
      await Promise.all([first, next]);
      expect(sent.map(({ at, url }) => [at - start, url])).toEqual([
        [0, `${POD}a.ttl`],
        [REFUSED_LATELY_MS + 20_000, `${POD}a.ttl`],
        [REFUSED_LATELY_MS + 20_000, `${POD}b.ttl`],
      ]);
    });
  });

  describe("requests at once", () => {
    /** A server that answers each request only when the test says, by its address. */
    function held() {
      const asked: string[] = [];
      const answers = new Map<string, (response: Response | Error) => void>();
      const fetch = vi.fn(
        (input: RequestInfo | URL) =>
          new Promise<Response>((resolve, reject) => {
            const url = String(input);
            asked.push(url);
            answers.set(url, (answer) =>
              answer instanceof Error ? reject(answer) : resolve(answer),
            );
          }),
      );
      const answer = async (url: string, response: Response | Error = ok()) => {
        answers.get(url)!(response);
        await vi.advanceTimersByTimeAsync(0);
      };
      return { fetch, asked, answer };
    }

    const urls = (count: number, origin = POD) =>
      Array.from({ length: count }, (_, n) => `${origin}${n}.ttl`);

    it(`lets ${REQUESTS_AT_ONCE} limited requests go to one server at once, the next once one is answered, and holds none to another`, async () => {
      const pod = held();
      const paced = gate().pace(pod.fetch, { limited: true });
      const [first, ...rest] = urls(REQUESTS_AT_ONCE + 2);
      const all = [first!, ...rest].map((url) => paced(url));
      const elsewhere = paced("https://other.example/a.ttl");
      await vi.advanceTimersByTimeAsync(0);
      expect(pod.asked).toEqual([...urls(REQUESTS_AT_ONCE), "https://other.example/a.ttl"]);
      // A failure gives its turn up as an answer does.
      const failed = expect(all[0]).rejects.toThrow("down");
      await pod.answer(first!, new Error("down"));
      expect(pod.asked).toHaveLength(REQUESTS_AT_ONCE + 2);
      await pod.answer(rest[0]!);
      expect(pod.asked).toHaveLength(REQUESTS_AT_ONCE + 3);
      for (const url of [...rest.slice(1), "https://other.example/a.ttl"]) await pod.answer(url);
      await failed;
      await Promise.all([...all.slice(1), elsewhere]);
    });

    it(`gives a turn up after TURN_MS though its request is still under way, without aborting it`, async () => {
      const pod = held();
      const paced = gate().pace(pod.fetch, { limited: true });
      const writes = urls(REQUESTS_AT_ONCE).map((url) => paced(url, { method: "PUT", body: "x" }));
      const next = paced(`${POD}next.ttl`);
      await vi.advanceTimersByTimeAsync(TURN_MS - 1);
      expect(pod.asked).toHaveLength(REQUESTS_AT_ONCE);
      await vi.advanceTimersByTimeAsync(1);
      expect(pod.asked.at(-1)).toBe(`${POD}next.ttl`);
      await pod.answer(`${POD}next.ttl`);
      expect((await next).status).toBe(200);
      // The writes go on, and settle when the server answers them.
      for (const url of urls(REQUESTS_AT_ONCE)) await pod.answer(url);
      expect((await Promise.all(writes)).map(({ status }) => status)).toEqual(
        urls(REQUESTS_AT_ONCE).map(() => 200),
      );
    });

    it("hands out no turn more when a request settles after its turn was given up", async () => {
      const pod = held();
      const paced = createRateLimitGate({ atOnce: 1 }).pace(pod.fetch, { limited: true });
      const slow = paced(`${POD}slow.ttl`);
      const second = paced(`${POD}second.ttl`);
      const third = paced(`${POD}third.ttl`);
      await vi.advanceTimersByTimeAsync(TURN_MS);
      expect(pod.asked).toEqual([`${POD}slow.ttl`, `${POD}second.ttl`]);
      // The slow one settles: its turn was given up already, so the third still waits.
      await pod.answer(`${POD}slow.ttl`);
      expect(pod.asked).toHaveLength(2);
      await pod.answer(`${POD}second.ttl`);
      expect(pod.asked).toEqual([`${POD}slow.ttl`, `${POD}second.ttl`, `${POD}third.ttl`]);
      await pod.answer(`${POD}third.ttl`);
      await Promise.all([slow, second, third]);
      expect(vi.getTimerCount()).toBe(0);
    });

    it("gives a turn up once the headers come, the body read in none", async () => {
      const pod = server(() => new Response("a body read later"));
      const paced = createRateLimitGate({ atOnce: 1 }).pace(pod.fetch, { limited: true });
      const unread = await paced(`${POD}a.ttl`);
      await paced(`${POD}b.ttl`);
      expect(await unread.text()).toBe("a body read later");
    });

    it("takes no turn for a fetch paced without the limit", async () => {
      const pod = held();
      const shared = createRateLimitGate({ atOnce: 1 });
      void shared.pace(pod.fetch, { limited: true })(`${POD}a.ttl`);
      void shared.pace(pod.fetch)(`${POD}b.ttl`);
      await vi.advanceTimersByTimeAsync(0);
      expect(pod.asked.sort()).toEqual([`${POD}a.ttl`, `${POD}b.ttl`]);
    });

    it("gives its turn up while its server's wait lasts, and sends a refused request again in a turn", async () => {
      const pod = held();
      const paced = createRateLimitGate({ atOnce: 1 }).pace(pod.fetch, { limited: true });
      const start = Date.now();
      const refused = paced(`${POD}a.ttl`);
      const next = paced(`${POD}b.ttl`);
      await vi.advanceTimersByTimeAsync(0);
      await pod.answer(`${POD}a.ttl`, tooMany("10"));
      // The turn went to the next in line, which found the server paused and waits too.
      expect(pod.asked).toEqual([`${POD}a.ttl`]);
      await vi.advanceTimersByTimeAsync(10_000);
      // Once it is over, one of them is sent, the other in the next turn.
      expect(pod.asked).toHaveLength(2);
      await pod.answer(pod.asked[1]!);
      expect([...pod.asked].sort()).toEqual([`${POD}a.ttl`, `${POD}a.ttl`, `${POD}b.ttl`]);
      await pod.answer(pod.asked[2]!);
      await Promise.all([refused, next]);
      expect(Date.now() - start).toBe(10_000);
    });

    it("fails a request aborted while it waits for a turn, before or in the line, leaving the line to the others", async () => {
      const pod = held();
      const paced = createRateLimitGate({ atOnce: 1 }).pace(pod.fetch, { limited: true });
      const first = paced(`${POD}a.ttl`);
      const caller = new AbortController();
      const leaving = paced(`${POD}b.ttl`, { signal: caller.signal });
      const last = paced(`${POD}c.ttl`);
      await vi.advanceTimersByTimeAsync(0);
      caller.abort("stop");
      await expect(leaving).rejects.toBe("stop");
      await expect(paced(`${POD}d.ttl`, { signal: caller.signal })).rejects.toBe("stop");
      await pod.answer(`${POD}a.ttl`);
      await pod.answer(`${POD}c.ttl`);
      await Promise.all([first, last]);
      expect(pod.asked).toEqual([`${POD}a.ttl`, `${POD}c.ttl`]);
    });
  });

  describe("before the read deadline", () => {
    it("lets a read wait as long as the server asks, its deadline running only once it is sent", async () => {
      const pod = server(() => tooMany("60"), ok);
      const read = gate().pace(withReadDeadline(pod.fetch))(`${POD}a.ttl`);
      await vi.advanceTimersByTimeAsync(60_000);
      expect((await read).status).toBe(200);
    });

    it("lets a read queued behind another's wait wait too, and still gives up on a server silent once it is sent", async () => {
      const silent = vi.fn(
        (_input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
          }),
      );
      let refused = false;
      const pod = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        if (refused) return silent(input, init);
        refused = true;
        return Promise.resolve(tooMany("40"));
      });
      const paced = gate().pace(withReadDeadline(pod));
      const start = Date.now();
      const first = paced(`${POD}a.ttl`);
      await vi.advanceTimersByTimeAsync(0);
      const queued = paced(`${POD}b.ttl`);
      const failed = Promise.allSettled([first, queued]);
      await vi.advanceTimersByTimeAsync(40_000 + READ_DEADLINE_MS);
      expect(await failed).toMatchObject([
        { status: "rejected", reason: { code: "podNoAnswer" } },
        { status: "rejected", reason: { code: "podNoAnswer" } },
      ]);
      expect(Date.now() - start).toBe(40_000 + READ_DEADLINE_MS);
      expect(silent).toHaveBeenCalledTimes(2);
    });
  });
});

describe("retryAfterMs", () => {
  const now = Date.parse("2026-11-28T12:00:00Z");

  it.each([
    ["delta-seconds", " 30 ", 30_000],
    ["an HTTP-date", "Sat, 28 Nov 2026 12:01:00 GMT", 60_000],
    ["a date past", "Sat, 28 Nov 2026 11:00:00 GMT", 0],
    ["more than the cap", "3600", RETRY_AFTER_CAP_MS],
  ])("reads %s", (_kind, value, ms) => {
    expect(retryAfterMs(value, now)).toBe(ms);
  });

  it.each([
    ["no header", null],
    ["text that is neither", "soon"],
  ])("reads nothing from %s", (_kind, value) => {
    expect(retryAfterMs(value, now)).toBeUndefined();
  });
});
