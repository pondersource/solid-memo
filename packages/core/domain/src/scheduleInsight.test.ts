// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { activeCardsOf, type Card } from "./deck";
import type { ReviewState } from "./review";
import {
  daysToClearOf,
  easeHistogram,
  forecastOf,
  freshSchedule,
  intervalHistogram,
  leechesOf,
  mergeBins,
  overdueOf,
  scheduledStates,
} from "./scheduleInsight";
import type { DeckSchedule, StoredSchedule } from "./studyDigest";

function card(id: string, retired = false): Card {
  return {
    id,
    url: `https://pod.example/decks/d.ttl#${id}`,
    front: { en: "front" },
    back: { en: "back" },
    createdAt: "2026-09-01T00:00:00.000Z",
    formatVersion: 5,
    ...(retired ? { retired: true as const } : {}),
  };
}

function state(cardId: string, extra: Partial<ReviewState> = {}): ReviewState {
  return {
    cardId,
    direction: "front-to-back",
    easeFactor: 2.5,
    intervalDays: 1,
    repetitions: 1,
    due: "2026-10-10",
    firstReviewedAt: "2026-10-01T10:00:00.000Z",
    lastReviewedAt: "2026-10-09T10:00:00.000Z",
    formatVersion: 2,
    ...extra,
  };
}

function schedule(extra: Partial<DeckSchedule> = {}): DeckSchedule {
  return {
    direction: "front-to-back",
    dayBoundaryHour: 4,
    scheduler: "sm2",
    dueByDay: {},
    unreviewed: 0,
    studyDay: "2026-10-09",
    reviewedOnDay: 0,
    introducedOnDay: 0,
    ...extra,
  };
}

describe("freshSchedule", () => {
  const stored: StoredSchedule = {
    deck: "https://pod.example/catalog.ttl#d",
    cardsVersion: "c1",
    reviewsVersion: "r1",
    schedule: schedule(),
  };
  const versions = { cards: "c1", reviews: "r1" };
  const input = {
    direction: "front-to-back" as const,
    dayBoundaryHour: 4,
    scheduler: "sm2" as const,
    today: "2026-10-09",
  };

  it("is the digest's schedule while it was computed from the documents as they are now, as the deck is studied", () => {
    expect(freshSchedule(stored, versions, input)).toBe(stored.schedule);
    expect(freshSchedule(stored, versions, { ...input, today: "2026-10-12" })).toBe(
      stored.schedule,
    );
  });

  it("is none once anything it was computed from is otherwise", () => {
    expect(freshSchedule(undefined, versions, input)).toBeNull();
    expect(freshSchedule(stored, { ...versions, cards: null }, input)).toBeNull();
    expect(freshSchedule(stored, { ...versions, reviews: null }, input)).toBeNull();
    expect(freshSchedule(stored, { ...versions, cards: "c2" }, input)).toBeNull();
    expect(freshSchedule(stored, { ...versions, reviews: "r2" }, input)).toBeNull();
    expect(freshSchedule(stored, versions, { ...input, direction: "bidirectional" })).toBeNull();
    expect(freshSchedule(stored, versions, { ...input, dayBoundaryHour: 0 })).toBeNull();
    // Switching scheduler writes no review: the due days are another's.
    expect(freshSchedule(stored, versions, { ...input, scheduler: "fsrs6" })).toBeNull();
    // Computed on a later day: the clock went back.
    expect(freshSchedule(stored, versions, { ...input, today: "2026-10-08" })).toBeNull();
  });
});

describe("forecastOf", () => {
  it("counts what falls due each day, today's with every prompt overdue, and carries what the cap holds back", () => {
    const due = { "2026-10-01": 2, "2026-10-09": 3, "2026-10-10": 1, "2026-10-12": 4 };
    const forecast = forecastOf(schedule({ dueByDay: due, reviewedOnDay: 2 }), {
      today: "2026-10-09",
      days: 4,
      maxReviewsPerDay: 4,
    });
    expect(forecast).toEqual([
      // Two of today's four reviews are made already.
      { studyDay: "2026-10-09", due: 5, reviews: 2 },
      { studyDay: "2026-10-10", due: 1, reviews: 4 },
      { studyDay: "2026-10-11", due: 0, reviews: 0 },
      { studyDay: "2026-10-12", due: 4, reviews: 4 },
    ]);
  });

  it("gives today the whole cap when the schedule was computed on an earlier day, and none when today's is used up", () => {
    const earlier = schedule({
      dueByDay: { "2026-10-09": 3 },
      studyDay: "2026-10-08",
      reviewedOnDay: 9,
    });
    expect(forecastOf(earlier, { today: "2026-10-09", days: 1, maxReviewsPerDay: 5 })).toEqual([
      { studyDay: "2026-10-09", due: 3, reviews: 3 },
    ]);
    const spent = schedule({ dueByDay: { "2026-10-09": 3 }, reviewedOnDay: 9 });
    expect(forecastOf(spent, { today: "2026-10-09", days: 1, maxReviewsPerDay: 5 })).toEqual([
      { studyDay: "2026-10-09", due: 3, reviews: 0 },
    ]);
  });
});

describe("forecastOf for a paused deck", () => {
  const due = { "2026-10-01": 2, "2026-10-09": 3, "2026-10-10": 1, "2026-10-12": 4 };

  it("holds every review back until the day it resumes on, then lets them through at the cap", () => {
    const forecast = forecastOf(schedule({ dueByDay: due }), {
      today: "2026-10-09",
      days: 4,
      maxReviewsPerDay: 4,
      pause: { resumesOn: "2026-10-11" },
    });
    expect(forecast).toEqual([
      { studyDay: "2026-10-09", due: 5, reviews: 0 },
      { studyDay: "2026-10-10", due: 1, reviews: 0 },
      { studyDay: "2026-10-11", due: 0, reviews: 4 },
      { studyDay: "2026-10-12", due: 4, reviews: 4 },
    ]);
    expect(daysToClearOf(forecast)).toBeNull();
  });

  it("lets none through while it waits to be resumed", () => {
    const forecast = forecastOf(schedule({ dueByDay: due }), {
      today: "2026-10-09",
      days: 2,
      maxReviewsPerDay: 4,
      pause: { resumesOn: null },
    });
    expect(forecast.map((day) => day.reviews)).toEqual([0, 0]);
  });
});

describe("overdueOf", () => {
  it("counts the prompts due before today, not today's", () => {
    const due = { "2026-10-01": 2, "2026-10-08": 3, "2026-10-09": 1, "2026-10-12": 4 };
    expect(overdueOf(due, "2026-10-09")).toBe(5);
    expect(overdueOf(due, "2026-10-01")).toBe(0);
    expect(overdueOf({}, "2026-10-09")).toBe(0);
  });
});

describe("daysToClearOf", () => {
  const day = (due: number, reviews: number) => ({ studyDay: "2026-10-09", due, reviews });

  it("is 0 when the cap holds nothing back, or there are no days", () => {
    expect(daysToClearOf([day(3, 3), day(0, 0), day(2, 2)])).toBe(0);
    expect(daysToClearOf([])).toBe(0);
  });

  it("is the day after the last that ends with reviews waiting", () => {
    // 5 due, 2 let through: 3 wait; then 1 more, 4 through: clear the day after today.
    expect(daysToClearOf([day(5, 2), day(1, 4), day(0, 0)])).toBe(1);
    // Clear the day after, held back again the day after that, clear the next.
    expect(daysToClearOf([day(3, 2), day(0, 1), day(6, 4), day(0, 2), day(0, 0)])).toBe(3);
  });

  it("is null when reviews still wait at the forecast's end", () => {
    expect(daysToClearOf([day(9, 2), day(0, 2)])).toBeNull();
  });
});

describe("scheduledStates", () => {
  it("keeps the states of the cards in use, in the directions the deck studies", () => {
    const cards = [card("a"), card("b"), card("retired", true)];
    const back = state("a", { direction: "back-to-front" });
    const states = [state("a"), back, state("retired"), state("gone")];
    expect(scheduledStates(cards, "front-to-back", states)).toEqual([state("a")]);
    expect(scheduledStates(cards, "bidirectional", states)).toEqual([state("a"), back]);
  });

  it("gives them card by card, each card's directions in turn, the last state of each key", () => {
    const cards = [card("a"), card("b"), card("c")];
    const back = (id: string) => state(id, { direction: "back-to-front" });
    const states = [back("c"), state("b"), back("a"), state("c", { intervalDays: 1 })];
    const last = state("c", { intervalDays: 9 });
    expect(scheduledStates(cards, "bidirectional", [...states, last])).toEqual([
      back("a"),
      state("b"),
      last,
      back("c"),
    ]);
  });
});

describe("activeCardsOf", () => {
  it("gives the cards in use and the place of each among them", () => {
    const active = activeCardsOf([card("a"), card("retired", true), card("b")]);
    expect(active.cards).toEqual([card("a"), card("b")]);
    expect([...active.placeOf]).toEqual([
      ["a", 0],
      ["b", 1],
    ]);
    expect([...active.copiesOf]).toEqual([
      ["a", 1],
      ["b", 1],
    ]);
  });

  it("counts the cards that share an id, as odd data may have them", () => {
    const active = activeCardsOf([card("a"), card("b"), card("a")]);
    expect(active.placeOf.get("a")).toBe(2);
    expect(active.copiesOf.get("a")).toBe(2);
  });

  it("works them out once of frozen cards, which decks that name one cards document share", () => {
    const cards = Object.freeze([card("a"), card("retired", true)]);
    const active = activeCardsOf(cards);
    expect(activeCardsOf(cards)).toBe(active);
    expect(Object.isFrozen(active.cards)).toBe(true);
  });

  it("works them out afresh of cards that may still change", () => {
    const cards = [card("a")];
    const active = activeCardsOf(cards);
    expect(Object.isFrozen(active.cards)).toBe(false);
    cards.push(card("b"));
    expect(activeCardsOf(cards).cards).toEqual([card("a"), card("b")]);
  });
});

describe("the histograms", () => {
  it("spread the intervals over days, a week, a month and more", () => {
    const bins = intervalHistogram(
      [0, 1, 3, 4, 21, 400].map((intervalDays) => state("a", { intervalDays })),
    );
    expect(bins[0]).toEqual({ from: 1, to: 2, count: 2 });
    expect(bins[1]).toEqual({ from: 2, to: 4, count: 1 });
    expect(bins[2]).toEqual({ from: 4, to: 8, count: 1 });
    expect(bins[4]).toEqual({ from: 15, to: 31, count: 1 });
    expect(bins.at(-1)).toEqual({ from: 366, count: 1 });
    expect(bins.reduce((sum, bin) => sum + bin.count, 0)).toBe(6);
  });

  it("spread the eases in steps of 0.2, 2.5 itself from 2.5 on", () => {
    const bins = easeHistogram(
      [1.3, 1.49, 2.5, 2.5000000001, 2.4999999999, 3.1].map((easeFactor) =>
        state("a", { easeFactor }),
      ),
    );
    expect(bins[0]).toEqual({ from: 1.3, to: 1.5, count: 2 });
    expect(bins.find((bin) => bin.from === 2.5)).toEqual({ from: 2.5, to: 2.7, count: 3 });
    expect(bins.at(-1)).toEqual({ from: 2.7, count: 1 });
  });
});

describe("mergeBins", () => {
  it("adds histograms of the same bounds bin by bin, and is none of none", () => {
    const one = intervalHistogram([
      state("a", { intervalDays: 1 }),
      state("b", { intervalDays: 40 }),
    ]);
    const two = intervalHistogram([state("c", { intervalDays: 1 })]);
    const merged = mergeBins([one, two]);
    expect(merged).toHaveLength(one.length);
    expect(merged[0]).toEqual({ from: 1, to: 2, count: 2 });
    expect(merged[5]).toEqual({ from: 31, to: 91, count: 1 });
    expect(merged.at(-1)).toEqual({ from: 366, count: 0 });
    expect(mergeBins([one])).toEqual(one);
    expect(mergeBins([])).toEqual([]);
  });
});

describe("leechesOf", () => {
  const index = {
    lapses: new Map([
      ["b", 4],
      ["a", 4],
      ["c", 7],
      ["d", 3],
      ["e", 4],
    ]),
    // "e" was forgotten as often as "a", but learned again since.
    struggling: new Set(["a", "b", "c", "d"]),
    since: "2026-01",
  };

  it("lists the cards forgotten four times or more and not learned again since, the most forgotten first", () => {
    expect(leechesOf(index)).toEqual([
      { cardId: "c", lapses: 7 },
      { cardId: "a", lapses: 4 },
      { cardId: "b", lapses: 4 },
    ]);
  });
});
