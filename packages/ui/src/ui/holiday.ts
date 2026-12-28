// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

/** A holiday the logo is dressed up for. */
export type Holiday = "new-year" | "easter" | "midsummer" | "halloween" | "christmas";

/** The days of the holidays that keep their date, as month and day (`12-24`). */
const FIXED: Readonly<Record<string, Holiday>> = {
  "1-1": "new-year",
  "10-31": "halloween",
  "12-24": "christmas",
  "12-25": "christmas",
  "12-31": "new-year",
};

/**
 * The holiday it is where the reader is, by the browser's own time zone,
 * if any. Each lasts a day or two, so the usual logo stays the one people
 * know.
 */
export function holidayOf(now: Date): Holiday | undefined {
  if (isEaster(now)) return "easter";
  if (isMidsummer(now)) return "midsummer";
  return FIXED[`${now.getMonth() + 1}-${now.getDate()}`];
}

/** Whether it is Holy Saturday or Easter Sunday, by the Western date. */
function isEaster(now: Date): boolean {
  const sunday = easterSundayInMarch(now.getFullYear());
  // Days of March, on past its 31st, so the two days compare across the month's end.
  const day = now.getMonth() === 3 ? now.getDate() + 31 : now.getDate();
  return (now.getMonth() === 2 || now.getMonth() === 3) && (day === sunday || day === sunday - 1);
}

/**
 * Easter Sunday of a Gregorian year, as a day of March: 22 at the
 * earliest, and past 31 in April (32 is April 1). The algorithm is the
 * anonymous one Nature published in 1876, known as Meeus/Jones/Butcher.
 */
function easterSundayInMarch(year: number): number {
  const lunarYear = year % 19;
  const century = Math.floor(year / 100);
  const yearOfCentury = year % 100;
  const moonShift = Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3);
  const epact = (19 * lunarYear + century - Math.floor(century / 4) - moonShift + 15) % 30;
  const toSunday =
    (32 + 2 * (century % 4) + 2 * Math.floor(yearOfCentury / 4) - epact - (yearOfCentury % 4)) % 7;
  const correction = Math.floor((lunarYear + 11 * epact + 22 * toSunday) / 451);
  return epact + toSunday - 7 * correction + 22;
}

/**
 * Whether it is Midsummer Eve or Midsummer Day in Sweden: the Friday from
 * June 19 to 25, and the Saturday after it.
 */
function isMidsummer(now: Date): boolean {
  // How far into the holiday it is: 0 on a Friday, 1 on a Saturday.
  const past = now.getDay() - 5;
  const eve = now.getDate() - past;
  return now.getMonth() === 5 && past >= 0 && eve >= 19 && eve <= 25;
}
