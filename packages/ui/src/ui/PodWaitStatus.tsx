// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { useEffect, useState } from "preact/hooks";
import type { PodWait, PodWaitUseCases } from "@solid-memo/application/podWaits";
import { useI18n } from "./i18n";

/** How often the seconds left are counted again, in milliseconds. */
const TICK_MS = 1000;

/** How many servers' waits are told by name at most; the others are counted in one line. */
const WAITS_NAMED = 3;

/** The waits of `waits` that last past `at`, those of the user's own servers (`own`) first, each in the order they end. */
function lastingAt(waits: PodWait[], at: number, own: ReadonlySet<string | undefined>): PodWait[] {
  const lasting = waits.filter((wait) => wait.until.getTime() > at);
  return [
    ...lasting.filter((wait) => own.has(wait.host)),
    ...lasting.filter((wait) => !own.has(wait.host)),
  ];
}

/** The whole seconds from `now` until `wait` ends, at least 1 while it lasts. */
function secondsLeft(wait: PodWait, now: number): number {
  return Math.max(1, Math.ceil((wait.until.getTime() - now) / 1000));
}

/**
 * Tells the learner that a server asked Solid Memo to slow down, and in
 * how many seconds it tries again, one line per server whose wait lasts,
 * WAITS_NAMED of them at most, and one line that counts the others
 * without naming them. Those named are the user's own servers' first
 * (`own`: the addresses of their WebID and their open instance), then
 * those that end first, so other servers can't push theirs out
 * (docs/architecture.md#a-request-on-its-way-to-a-pod). It holds nothing
 * up: the screen goes on, and its requests to that server wait. A wait
 * a failure with no status started, soon after the server refused with
 * a status, is told as a server not answering, as the app can't tell
 * whether it asked. The lines count
 * down each second; a polite live region tells a screen reader of each
 * wait once, as it starts or grows longer, not of each second, and of
 * the count of the others likewise.
 */
export function PodWaitStatus({
  useCases,
  own = [],
}: {
  useCases: PodWaitUseCases;
  /** Addresses on the user's own servers, whose waits are named first. */
  own?: readonly string[];
}) {
  const { t } = useI18n();
  const [heard, setHeard] = useState(() => ({ waits: useCases.podWaits(), at: Date.now() }));
  const [now, setNow] = useState(heard.at);
  useEffect(
    () =>
      useCases.watchPodWaits(() => {
        const at = Date.now();
        setHeard({ waits: useCases.podWaits(), at });
        setNow(at);
      }),
    [useCases],
  );
  const ownHosts = new Set(own.map((address) => URL.parse(address)?.host));
  // The gate gives the waits in the order they end, the one that ends first first.
  const lasting = lastingAt(heard.waits, now, ownHosts);
  const named = lasting.slice(0, WAITS_NAMED);
  const others = lasting.length - named.length;
  // The others as the gate last told of them, which a screen reader hears: not each second.
  const othersHeard = lastingAt(heard.waits, heard.at, ownHosts).length - WAITS_NAMED;
  const waiting = lasting.length > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [waiting]);
  const text = (wait: PodWait, at: number) =>
    t(wait.asked ? "podWait.asked" : "podWait.unanswered", {
      host: wait.host,
      seconds: secondsLeft(wait, at),
    });
  return (
    <div class="pod-waits" role="status">
      {named.map((wait) => (
        <p class="warning" key={wait.host}>
          <span aria-hidden="true">{text(wait, now)}</span>
          <span class="visually-hidden">{text(wait, heard.at)}</span>
        </p>
      ))}
      {others > 0 && (
        <p class="warning">
          <span aria-hidden="true">{t("podWait.others", { count: others })}</span>
          <span class="visually-hidden">{t("podWait.others", { count: othersHeard })}</span>
        </p>
      )}
    </div>
  );
}
