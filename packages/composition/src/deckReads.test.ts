// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SITE } from "@solid-memo/vocab/tooling/sources";
import { shapesFetch } from "@solid-memo/vocab/tooling/testing/shapeSources";
import type { DigestRepository } from "@solid-memo/application/ports/pod";
import type { Deck } from "@solid-memo/domain/deck";
import { createLocalPod } from "@solid-memo/solid/localPod";
import { createMemoryResourceStore } from "@solid-memo/solid/memoryResourceStore";
import { inProcessWorker } from "@solid-memo/solid/testing/inProcessWorker";
import { offPageJobs } from "@solid-memo/solid/offPageJobs";
import { createAppUseCases, createSiteFetch } from "./appUseCases";

/**
 * The reads of a deck's documents as the composition wires them
 * (docs/data-model.md, "Where an instance's documents are"), with the
 * credential gate and the fetch as no one the page has. Its own file:
 * appUseCases.test.ts holds the rest of the wiring's tests.
 */

/** The digest repository's reads and writes, kept for a test to wait on. */
const digest = vi.hoisted(() => ({ work: [] as Promise<unknown>[] }));
vi.mock("@solid-memo/solid/solidDigestRepository", async (importOriginal) => {
  const original = await importOriginal<typeof import("@solid-memo/solid/solidDigestRepository")>();
  return {
    ...original,
    createSolidDigestRepository: (
      ...args: Parameters<typeof original.createSolidDigestRepository>
    ): DigestRepository => {
      const made = original.createSolidDigestRepository(...args);
      const kept = <T>(promise: Promise<T>): Promise<T> => {
        digest.work.push(promise);
        return promise;
      };
      return {
        readDigest: (instanceUrl) => kept(made.readDigest(instanceUrl)),
        updateDigest: (instanceUrl, change) => kept(made.updateDigest(instanceUrl, change)),
      };
    },
  };
});

/** The login: who is logged in, and the addresses requested with their credentials. */
const login = vi.hoisted(() => ({
  webId: undefined as string | undefined,
  sent: [] as string[],
}));
vi.mock("@solid-memo/solid/solidSession", async (importOriginal) => {
  const original = await importOriginal<typeof import("@solid-memo/solid/solidSession")>();
  return {
    ...original,
    createSolidSession: (...args: Parameters<typeof original.createSolidSession>) => {
      const session = original.createSolidSession(...args);
      return {
        ...session,
        // The session's own fetch, so a test sees what it sends.
        fetch: (input: RequestInfo | URL, init?: RequestInit) => {
          login.sent.push(String(input instanceof Request ? input.url : input));
          return session.fetch(input, init);
        },
        webId: () => login.webId,
      };
    },
  };
});

const SERVED = "http://localhost:5173/";

/** A network with only the served site on it, its files read from this repository. */
function servedSiteNetwork(input: RequestInfo | URL): Promise<Response> {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.startsWith(SERVED)) return Promise.resolve(new Response("Not found", { status: 404 }));
  return shapesFetch(`${SITE}${url.slice(SERVED.length)}`);
}

/** A pod at `root`, kept in memory, as a server would answer: with the address each response came from. */
function podAt(root: string): typeof globalThis.fetch {
  const pod = createLocalPod({
    root,
    store: createMemoryResourceStore(),
    newEtag: () => `"${crypto.randomUUID()}"`,
  });
  return async (input, init) => {
    const answered = await pod(input, init);
    const response = new Response(answered.body, {
      status: answered.status,
      headers: answered.headers,
    });
    Object.defineProperty(response, "url", {
      value: String(input instanceof Request ? input.url : input).replace(/#.*/, ""),
    });
    return response;
  };
}

/** A network with the served site and `pods` on it, each request to a pod recorded with how it was sent. */
function podsNetwork(pods: Record<string, typeof globalThis.fetch>) {
  const sent: { url: string; method: string; credentials?: RequestCredentials }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      const root = Object.keys(pods).find((origin) => url.startsWith(origin));
      if (root === undefined) return servedSiteNetwork(input);
      sent.push({
        url,
        method: init?.method ?? (input instanceof Request ? input.method : "GET"),
        credentials: init?.credentials,
      });
      return pods[root]!(input, init);
    }),
  );
  return sent;
}

async function put(pod: typeof globalThis.fetch, url: string, body: string): Promise<void> {
  await pod(url, { method: "PUT", headers: { "Content-Type": "text/turtle" }, body });
}

/** Waits for what the digest learned to be written back, in the background, and for what that leads to. */
async function digestWritten(): Promise<void> {
  for (let seen = -1; seen < digest.work.length; ) {
    seen = digest.work.length;
    await Promise.allSettled(digest.work);
    for (let turn = 0; turn < 5; turn++) await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

beforeEach(() => {
  login.webId = undefined;
  login.sent = [];
  digest.work.length = 0;
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("a deck's documents, as the composition reads them", () => {
  // The work off the page runs in this process, as a worker would run it (offPage.ts), the shapes read once.
  const jobs = offPageJobs({ shapesFetch: createSiteFetch(SERVED) });
  const options = {
    clientName: "Solid Memo",
    servedSite: SERVED,
    ruleset: "test",
    spawnWorker: () => inProcessWorker(jobs),
  };

  /**
   * Alice's own deck, its cards in her pod, and Bob's instance, attached
   * by Alice, whose catalog comes to name a document of hers for its
   * deck's: `named` says which of the deck's two documents, and which of
   * hers.
   */
  async function attachedNaming(
    named: (mine: Deck, theirs: Deck) => { replaced: string; by: string },
  ) {
    const alice = "https://alice.example/";
    const bob = "https://bob.example/";
    const pod = podAt(alice);
    const theirs = podAt(bob);
    const sent = podsNetwork({ [alice]: pod, [bob]: theirs });
    await put(
      pod,
      `${alice}profile/card`,
      `<#me> <http://www.w3.org/ns/pim/space#storage> <${alice}>.`,
    );
    await put(
      theirs,
      `${bob}profile/card`,
      `<#me> <http://www.w3.org/ns/pim/space#storage> <${bob}>.`,
    );

    login.webId = `${alice}profile/card#me`;
    const useCases = createAppUseCases({ ...options, indexedDB: undefined });
    const session = { webId: login.webId };
    const own = await useCases.createInstance(session, {
      containerUrl: `${alice}memo/`,
      name: "Main",
      registrationTarget: "private",
    });
    const mine = await useCases.createDeck(own.url, { en: "Capitals" });
    await useCases.addCard(mine, { front: { en: "Sweden" }, back: { en: "Stockholm" } });

    login.webId = `${bob}profile/card#me`;
    const bobs = createAppUseCases({ ...options, indexedDB: undefined });
    const shared = await bobs.createInstance(
      { webId: login.webId },
      { containerUrl: `${bob}memo/`, name: "Shared", registrationTarget: "private" },
    );
    const made = await bobs.createDeck(shared.url, { en: "Spanish" });
    await bobs.addCard(made, { front: { en: "uno" }, back: { en: "one" } });
    const { replaced, by } = named(mine, made);
    const catalog = `${bob}memo/catalog.ttl`;
    await put(theirs, catalog, (await (await theirs(catalog)).text()).replaceAll(replaced, by));
    await digestWritten();

    login.webId = `${alice}profile/card#me`;
    await useCases.attachInstanceByUrl(session, shared.url, "private");
    const [deck] = await useCases.listDecks(shared.url);
    login.sent = [];
    sent.length = 0;
    return { useCases, instanceUrl: shared.url, deck: deck!, sent };
  }

  it("reads the user's own cards that an instance attached from someone else's names as no one, and writes nothing of their study there", {
    timeout: 60_000,
  }, async () => {
    let cards = "";
    const { useCases, instanceUrl, deck, sent } = await attachedNaming((mine, theirs) => {
      cards = mine.cardsDocumentUrl;
      return { replaced: theirs.cardsDocumentUrl, by: cards };
    });
    expect(deck.cardsDocumentUrl).toBe(cards);

    const now = new Date();
    const queue = await useCases.getStudyQueue(instanceUrl, deck, now);
    await useCases.listCards(deck);
    await useCases.listCardsInTurn(deck);
    await useCases.getStudyCounts(instanceUrl, deck, now);
    await useCases.getPauseOutlook(instanceUrl, deck, null, now);
    await useCases.getStatistics(instanceUrl, now);
    // Read, but never as Alice.
    expect(sent.filter(({ url }) => url.startsWith(cards))).not.toEqual([]);
    expect(
      sent.filter(({ url, credentials }) => url.startsWith(cards) && credentials !== "omit"),
    ).toEqual([]);
    expect(login.sent.filter((url) => url.startsWith(cards))).toEqual([]);
    // Nothing of her study of those cards is written into the instance: no state, no answer.
    const [prompt] = queue.newPrompts;
    await expect(useCases.recordReview(instanceUrl, deck, prompt!, 4, now)).rejects.toMatchObject({
      code: "deckDocumentUnclaimed",
    });
    expect(sent.filter(({ method }) => !["GET", "HEAD"].includes(method))).toEqual([]);
    await digestWritten();
  });

  it("reads the user's own document that such an instance names as a deck's reviews as no one, and grades nothing into it", {
    timeout: 60_000,
  }, async () => {
    let reviews = "";
    const { useCases, instanceUrl, deck, sent } = await attachedNaming((mine, theirs) => {
      // Her own deck's cards: a document of hers that is there.
      reviews = mine.cardsDocumentUrl;
      return { replaced: theirs.reviewsDocumentUrl, by: reviews };
    });
    expect(deck.reviewsDocumentUrl).toBe(reviews);

    const now = new Date();
    const queue = await useCases.getStudyQueue(instanceUrl, deck, now);
    const [prompt] = queue.newPrompts;
    await expect(useCases.recordReview(instanceUrl, deck, prompt!, 4, now)).rejects.toMatchObject({
      code: "deckDocumentUnclaimed",
    });
    expect(sent.filter(({ method }) => !["GET", "HEAD"].includes(method))).toEqual([]);
    expect(
      sent.filter(({ url, credentials }) => url.startsWith(reviews) && credentials !== "omit"),
    ).toEqual([]);
    expect(login.sent.filter((url) => url.startsWith(reviews))).toEqual([]);
    await digestWritten();
  });
});
