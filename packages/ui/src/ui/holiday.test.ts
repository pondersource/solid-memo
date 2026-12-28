// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { holidayOf } from "./holiday";

describe("holidayOf", () => {
  it.each([
    ["the last moment of December 23", new Date(2026, 11, 23, 23, 59, 59, 999), undefined],
    ["the start of December 24", new Date(2026, 11, 24), "christmas"],
    ["the last moment of December 25", new Date(2026, 11, 25, 23, 59, 59, 999), "christmas"],
    ["the start of December 26", new Date(2026, 11, 26), undefined],
    ["the last moment of December 30", new Date(2026, 11, 30, 23, 59, 59, 999), undefined],
    ["the start of December 31", new Date(2026, 11, 31), "new-year"],
    ["the last moment of January 1", new Date(2027, 0, 1, 23, 59, 59, 999), "new-year"],
    ["the start of January 2", new Date(2027, 0, 2), undefined],
    ["the 24th of another month", new Date(2026, 10, 24), undefined],
    ["November 1, not January's 11th", new Date(2026, 10, 1), undefined],
    ["Christmas Eve of another year", new Date(2031, 11, 24, 12), "christmas"],
    ["the last moment of October 30", new Date(2027, 9, 30, 23, 59, 59, 999), undefined],
    ["the start of October 31", new Date(2027, 9, 31), "halloween"],
    ["the start of November 1", new Date(2027, 10, 1), undefined],
    ["the last moment of Good Friday", new Date(2027, 2, 26, 23, 59, 59, 999), undefined],
    ["the start of Holy Saturday", new Date(2027, 2, 27), "easter"],
    ["the last moment of Easter Sunday", new Date(2027, 2, 28, 23, 59, 59, 999), "easter"],
    ["the start of Easter Monday", new Date(2027, 2, 29), undefined],
    ["the day before Midsummer Eve", new Date(2027, 5, 24, 23, 59, 59, 999), undefined],
    ["the start of Midsummer Eve", new Date(2027, 5, 25), "midsummer"],
    ["the last moment of Midsummer Day", new Date(2027, 5, 26, 23, 59, 59, 999), "midsummer"],
    ["the day after Midsummer Day", new Date(2027, 5, 27), undefined],
    ["the Friday before Midsummer Eve", new Date(2027, 5, 18), undefined],
    ["the Saturday before Midsummer Eve", new Date(2027, 5, 19), undefined],
    ["the earliest Midsummer Eve, June 19", new Date(2026, 5, 19), "midsummer"],
    ["the Friday after the earliest one", new Date(2026, 5, 26), undefined],
    ["a Friday that late in another month", new Date(2027, 6, 23), undefined],
  ])("at %s, in the reader's time zone", (_, now, expected) => {
    expect(holidayOf(now)).toBe(expected);
  });

  // The dates churches publish, the earliest and latest there can be, and years the algorithm's correction is for.
  it.each([
    [1818, 3, 22],
    [1954, 4, 18],
    [1981, 4, 19],
    [2024, 3, 31],
    [2025, 4, 20],
    [2026, 4, 5],
    [2027, 3, 28],
    [2029, 4, 1],
    [2038, 4, 25],
    [2049, 4, 18],
    [2076, 4, 19],
  ])("finds Easter Sunday of %i on %i-%i, and shows it for two days", (year, month, day) => {
    const days = [-2, -1, 0, 1].map((past) => holidayOf(new Date(year, month - 1, day + past, 12)));
    expect(days).toEqual([undefined, "easter", "easter", undefined]);
  });
});
