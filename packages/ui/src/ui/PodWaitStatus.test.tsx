// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/preact";
import type { PodWait } from "@solid-memo/application/podWaits";
import { makePodWaitUseCasesFake } from "../test/fakes/podWaits";
import { PodWaitStatus } from "./PodWaitStatus";

/** The use cases of waits the test sets, telling the listeners each time it does. */
function podWaits(waits: PodWait[] = []) {
  const listeners = new Set<() => void>();
  let current = waits;
  const useCases = makePodWaitUseCasesFake({
    podWaits: vi.fn(() => current),
    watchPodWaits: vi.fn((listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }),
  });
  const set = (next: PodWait[]) =>
    act(() => {
      current = next;
      for (const listener of listeners) listener();
    });
  return { useCases, set, listeners };
}

const inSeconds = (seconds: number) => new Date(Date.now() + seconds * 1000);

/** What the screen shows, and what a screen reader is told. */
function shown() {
  const status = screen.getByRole("status");
  return {
    seen: [...status.querySelectorAll('[aria-hidden="true"]')].map((line) => line.textContent),
    heard: [...status.querySelectorAll(".visually-hidden")].map((line) => line.textContent),
  };
}

describe("PodWaitStatus", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("is an empty polite status while no server asked for a wait", () => {
    render(<PodWaitStatus useCases={podWaits().useCases} />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("says a server asked to slow down, counting down each second, and tells a screen reader once", async () => {
    const { useCases } = podWaits([{ host: "pod.example", until: inSeconds(40), asked: true }]);
    render(<PodWaitStatus useCases={useCases} />);
    expect(shown()).toEqual({
      seen: ["The server pod.example asked Solid Memo to slow down. Trying again in 40 s."],
      heard: ["The server pod.example asked Solid Memo to slow down. Trying again in 40 s."],
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });
    expect(shown()).toEqual({
      seen: ["The server pod.example asked Solid Memo to slow down. Trying again in 25 s."],
      heard: ["The server pod.example asked Solid Memo to slow down. Trying again in 40 s."],
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(25_000);
    });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    // Its wait over, nothing is counted any more.
    expect(vi.getTimerCount()).toBe(0);
  });

  it("says a server that failed a request with no status after a refusal isn't answering", () => {
    const { useCases } = podWaits([{ host: "pod.example", until: inSeconds(1.5), asked: false }]);
    render(<PodWaitStatus useCases={useCases} />);
    expect(shown().seen).toEqual([
      "The server pod.example isn't answering for now. Trying again in 2 s.",
    ]);
  });

  it("names the three servers whose waits end first, and counts the others in one line without naming them", async () => {
    const waits = Array.from({ length: 40 }, (_, n) => ({
      host: `h${n + 1}.example`,
      until: inSeconds(10 + n),
      asked: true,
    }));
    render(<PodWaitStatus useCases={podWaits(waits).useCases} />);
    const status = screen.getByRole("status");
    expect(status.children).toHaveLength(4);
    expect(shown().seen).toEqual([
      "The server h1.example asked Solid Memo to slow down. Trying again in 10 s.",
      "The server h2.example asked Solid Memo to slow down. Trying again in 11 s.",
      "The server h3.example asked Solid Memo to slow down. Trying again in 12 s.",
      "37 more servers asked Solid Memo to slow down or aren't answering for now.",
    ]);
    expect(status).not.toHaveTextContent("h4.example");
    // As the first waits end, the next are named, and fewer are counted.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(46_000);
    });
    expect(shown().seen).toEqual([
      "The server h38.example asked Solid Memo to slow down. Trying again in 1 s.",
      "The server h39.example asked Solid Memo to slow down. Trying again in 2 s.",
      "The server h40.example asked Solid Memo to slow down. Trying again in 3 s.",
    ]);
    expect(status.children).toHaveLength(3);
  });

  it("names the user's own servers first, however many other waits end sooner", async () => {
    const others = Array.from({ length: 40 }, (_, n) => ({
      host: `h${n + 1}.example`,
      until: inSeconds(1 + n / 10),
      asked: true,
    }));
    const { useCases, set } = podWaits([
      ...others,
      { host: "pod.example", until: inSeconds(100), asked: true },
      { host: "id.example", until: inSeconds(90), asked: false },
    ]);
    render(
      <PodWaitStatus
        useCases={useCases}
        own={["https://id.example/profile/card#me", "https://pod.example/memo/"]}
      />,
    );
    expect(shown().seen).toEqual([
      "The server pod.example asked Solid Memo to slow down. Trying again in 100 s.",
      "The server id.example isn't answering for now. Trying again in 90 s.",
      "The server h1.example asked Solid Memo to slow down. Trying again in 1 s.",
      "39 more servers asked Solid Memo to slow down or aren't answering for now.",
    ]);
    // Other servers asking again, each for a short wait, still don't push them out; in the order the gate gives.
    await set([
      ...others.map((wait) => ({ ...wait, until: inSeconds(2) })),
      { host: "id.example", until: inSeconds(90), asked: false },
      { host: "pod.example", until: inSeconds(100), asked: true },
    ]);
    expect(shown().seen.slice(0, 2)).toEqual([
      "The server id.example isn't answering for now. Trying again in 90 s.",
      "The server pod.example asked Solid Memo to slow down. Trying again in 100 s.",
    ]);
  });

  it("tells a screen reader the count of the others only as the gate tells of a change, not as waits end", async () => {
    const { useCases, set } = podWaits(
      [1, 2, 3, 4, 5, 6].map((n) => ({ host: `h${n}.example`, until: inSeconds(n), asked: true })),
    );
    render(<PodWaitStatus useCases={useCases} />);
    const count = () => screen.getByRole("status").lastElementChild!;
    expect(count().querySelector(".visually-hidden")).toHaveTextContent(
      "3 more servers asked Solid Memo to slow down or aren't answering for now.",
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    // Seen counting down, heard as the gate told of it.
    expect(count().querySelector('[aria-hidden="true"]')).toHaveTextContent(
      "2 more servers asked Solid Memo to slow down or aren't answering for now.",
    );
    expect(count().querySelector(".visually-hidden")).toHaveTextContent(
      "3 more servers asked Solid Memo to slow down or aren't answering for now.",
    );
    await set(
      [7, 8, 9, 10, 11].map((n) => ({ host: `h${n}.example`, until: inSeconds(n), asked: true })),
    );
    expect(count().querySelector(".visually-hidden")).toHaveTextContent(
      "2 more servers asked Solid Memo to slow down or aren't answering for now.",
    );
  });

  it("counts a single server more in one line of its own", () => {
    const waits = [1, 2, 3, 4].map((n) => ({
      host: `h${n}.example`,
      until: inSeconds(10 * n),
      asked: n % 2 === 0,
    }));
    render(<PodWaitStatus useCases={podWaits(waits).useCases} />);
    expect(screen.getByRole("status").lastElementChild?.firstElementChild).toHaveTextContent(
      "1 more server asked Solid Memo to slow down or isn't answering for now.",
    );
  });

  it("tells of each wait as it starts or grows, a line per server, and listens no more once gone", async () => {
    const { useCases, set, listeners } = podWaits();
    const { unmount } = render(<PodWaitStatus useCases={useCases} />);
    await set([{ host: "pod.example", until: inSeconds(10), asked: true }]);
    await set([
      { host: "pod.example", until: inSeconds(30), asked: true },
      { host: "decks.example.org", until: inSeconds(60), asked: true },
    ]);
    expect(shown().heard).toEqual([
      "The server pod.example asked Solid Memo to slow down. Trying again in 30 s.",
      "The server decks.example.org asked Solid Memo to slow down. Trying again in 60 s.",
    ]);
    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(listeners.size).toBe(0);
  });
});
