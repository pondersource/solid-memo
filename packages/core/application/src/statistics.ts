// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { deckPreferences } from "@solid-memo/domain/deckPace";
import { activeCardsOf, type Card, type Deck, type DeckDirection } from "@solid-memo/domain/deck";
import { isPaused } from "@solid-memo/domain/deckPause";
import { derivedOnceOf } from "@solid-memo/domain/frozen";
import type { ReviewStates } from "@solid-memo/domain/review";
import type { StudyPreferences } from "@solid-memo/domain/preferences";
import { studyDayOf } from "@solid-memo/domain/scheduling";
import { monthOfStudyDay, shiftStudyDay, type Answer } from "@solid-memo/domain/answer";
import { courseProgressOf, type CourseResults } from "@solid-memo/domain/course";
import { answersCsv } from "@solid-memo/domain/answerCsv";
import { statisticsOf, type Statistics } from "@solid-memo/domain/statistics";
import { estimateStudyTime, firstTimedOf } from "@solid-memo/domain/studyTime";
import { historyUrlOf } from "@solid-memo/domain/instanceLayout";
import {
  monthSummaryOf,
  todayFiguresOf,
  setMonthSummaries,
  type MonthSummary,
  type StoredMonthSummary,
  type TodayFigures,
} from "@solid-memo/domain/studyDigest";
import { calendarStartOf } from "@solid-memo/domain/studyPatterns";
import {
  cardAnswers,
  confusionsOf,
  deckAnswers,
  hardestCardsOf,
  lapseIndex,
  type Confusion,
  type HardestCards,
  type LapseIndex,
} from "@solid-memo/domain/cardHistory";
import {
  daysToClearOf,
  easeHistogram,
  FORECAST_DAYS,
  forecastOf,
  freshSchedule,
  intervalHistogram,
  leechesOf,
  overdueOf,
  scheduledStates,
  type Bin,
  type ForecastDay,
} from "@solid-memo/domain/scheduleInsight";
import { cardProgressOf, type CardProgress } from "@solid-memo/domain/cardProgress";
import type { FileExchange } from "./ports/device";
import type { DeckLibrary } from "./ports/library";
import type { DeckRepository, ReviewStateRepository, AnswerLog } from "./ports/pod";
import { allSettledThen, inTurns, READS_AT_ONCE } from "./atOnce";
import { readNow } from "./writes";
import { dueStatesOf, lastLogMonthOf } from "./answerStore";
import { scheduleFrom } from "./digestStore";
import type { PreferenceStore } from "./preferenceStore";
import type { AnswerStore } from "./answerStore";
import type { DigestStore } from "./digestStore";

export interface StatisticsUseCases {
  /**
   * The study statistics of the answers given in the last `months` study
   * months (12 by default), or, when `range` is given, in its last `range`
   * study days or the whole log ("all"), up to now: of every deck, or of
   * one. Answers still waiting to be added to the log are added first; a
   * month's document is read only when it changed since last read, as
   * loadAnswerLog reads it, which shares what is kept.
   */
  getStatistics(
    instanceUrl: string,
    now: Date,
    options?: StatisticsRange,
  ): Promise<StatisticsReport>;
  /**
   * The today strip's figures (todayFiguresOf) of the answers of the
   * last 12 study months up to now and of the activity calendar's weeks,
   * as getStatistics gives them of that range, answers still waiting to
   * be added to the log added first. A month before this one is
   * summarized from its document once and kept in the instance's digest
   * with its version: it is read again only when it changed (or the pod
   * gave no version), and the summaries learned are written back in the
   * background, those of months no longer looked back over dropped. This
   * month is read as getStatistics reads it. While no time was recorded
   * in those months, the median answer time is estimated from every
   * answer, as getStatistics estimates it, which reads them all.
   */
  getTodayFigures(instanceUrl: string, now: Date): Promise<TodayFigures>;
  /**
   * The today strip's figures as getTodayFigures gives them, of what this
   * page already knows, without asking the pod: the months before this
   * one as getTodayFigures last read them, and this month as last read
   * with the answers given since, those added to the log and those still
   * on their way (AnswerStore.knownAnswers), so a study session's answers
   * show as soon as they are given. Null when that is not enough: before
   * getTodayFigures read the instance on the same study day, while this
   * month was never read, or while no time was recorded (getTodayFigures
   * estimates one from every answer).
   */
  knownTodayFigures(instanceUrl: string, now: Date): Promise<TodayFigures | null>;
  /**
   * Save the answers of the range getStatistics would read with the same
   * `options` (every column the log has, answersCsv) as a CSV file on the
   * learner's device, "solid-memo-answers-<study day>.csv": they are
   * handed to the browser to save and sent nowhere. Reads the months as
   * getStatistics does, sharing what is kept.
   */
  saveAnswers(instanceUrl: string, now: Date, options?: StatisticsRange): Promise<void>;
  /**
   * Every answer of the instance's log, of every month, answers still
   * waiting to be added to it added first. Each month's document is read
   * once a call, and only when it changed since it was last read (by its
   * version, kept in this page with the month's answers, for
   * getStatistics too).
   */
  loadAnswerLog(instanceUrl: string): Promise<Answer[]>;
  /**
   * What the Studio's schedule screen shows of a deck (domain/scheduleInsight.ts),
   * as of `now` with the instance's preferences `prefs`: the reviews of
   * the next FORECAST_DAYS study days, capped by the deck's pace (else
   * the preferences'), from the deck's schedule in the digest while it
   * was computed from the documents as they are, else from them (and the
   * digest is brought up to date); how its prompts' intervals and eases
   * are spread; and its lapses and leeches, from the answer log. Writes
   * nothing to the deck.
   */
  deckInsight(
    instanceUrl: string,
    deck: Deck,
    now: Date,
    prefs: StudyPreferences,
  ): Promise<DeckInsight>;
  /** The answers of one card of the deck (by its id), newest first, from the answer log. */
  cardAnswers(instanceUrl: string, deck: Deck, cardId: string): Promise<Answer[]>;
  /**
   * How far along each deck's prompts are now (cardProgressOf), how
   * their intervals and eases are spread, and the reviews of its next
   * FORECAST_DAYS study days (forecastOf, capped by the deck's pace, else
   * the preferences'), with what is overdue and how long the cap takes to
   * let through what it holds back; and, from the answers of the last
   * twelve study months, which of its cards in use were forgotten most
   * (hardestCardsOf) and which wrong options were chosen most
   * (confusionsOf): of every deck of the instance, or of the one given.
   * Reads each deck's cards and review states once, and keeps its
   * schedule in the digest while at it; the log's months as
   * getStatistics reads them, sharing what is kept. A deck whose cards
   * or review states cannot be read is left out, so it holds back none
   * of the others, and why is given (leftOut); when none can be, it
   * fails as the first such read did.
   */
  getCardProgress(
    instanceUrl: string,
    now: Date,
    options?: { deck?: Deck },
  ): Promise<CardProgressReport>;
  /**
   * How each course of `courses` (the instance's decks that are copies of
   * a course, in the order given) has gone: its chapters completed, as
   * its deck says, and its graded course answers chapter by chapter
   * (courseProgressOf), from the answers of the last twelve study months,
   * which the log's months are read for as getStatistics reads them,
   * sharing what is kept. The outline is its release's, read once (the
   * library keeps it); a course whose outline cannot be read is left out.
   * Reads nothing for no course.
   */
  getCourseStatistics(
    instanceUrl: string,
    now: Date,
    courses: readonly Deck[],
  ): Promise<CourseStatistics[]>;
}

/** What the Studio's schedule screen shows of a deck (StatisticsUseCases.deckInsight). */
export interface DeckInsight {
  /** The study day it is of. */
  today: string;
  /** The reviews a day the forecast is capped at: the deck's pace, else the instance's. */
  maxReviewsPerDay: number;
  /** The next FORECAST_DAYS study days, today's first. */
  forecast: ForecastDay[];
  /** The review states of the deck's cards in use, in the directions it studies. */
  scheduled: number;
  intervals: Bin[];
  eases: Bin[];
  /** How often each card was forgotten, by its fragment id (`Card.id`). */
  lapses: LapseIndex;
  /** The deck's cards in use that are leeches (isLeech), the most forgotten first. */
  leeches: { card: Card; lapses: number }[];
}

/**
 * Which answers of the log the statistics are of (StatisticsUseCases.getStatistics):
 * those of the last `months` study months (12 by default), or, when
 * `range` is given, of its last `range` study days or the whole log
 * ("all"); of every deck, or of the one `deckUrl` names.
 */
export interface StatisticsRange {
  months?: number;
  range?: number | "all";
  deckUrl?: string;
}

/** The study statistics of a range of the answer log (StatisticsUseCases.getStatistics). */
export interface StatisticsReport extends Statistics {
  /**
   * The study month ("YYYY-MM") the log begins with, when the range asked
   * for begins before it (always so for the whole log): the figures cover
   * only the months since. null when the log reaches back past the range,
   * or has no month.
   */
  coverage: string | null;
  /** The study month ("YYYY-MM") the log begins with; null for a log with no month. */
  logBegins: string | null;
  /** The hour the learner's study day begins (Preferences.dayBoundaryHour), where the hours of the day start. */
  dayBoundaryHour: number;
}

/** How one course has gone (StatisticsUseCases.getCourseStatistics). */
export interface CourseStatistics extends CourseResults {
  /** The course's deck in the instance. */
  deck: Deck;
}

/** The pause a forecast holds a deck's reviews through (forecastOf): none unless it is paused today. */
function pauseOf(deck: Deck, today: string) {
  return isPaused(deck, today) ? { resumesOn: deck.pause!.resumesOn ?? null } : undefined;
}

/** How far along decks' prompts are (StatisticsUseCases.getCardProgress). */
export interface CardProgressReport {
  /** The study day it is: the forecasts' first. */
  today: string;
  /** Each deck's figures, as its own caps make them. */
  decks: DeckProgress[];
  /**
   * Why each deck left out could not be read, its cards or its review
   * states, as the read failed; none when every deck was read. The
   * figures then say nothing of those decks, and a later read may.
   */
  leftOut?: unknown[];
}

/** Where one deck's prompts stand, and its reviews to come (CardProgressReport). */
export interface DeckProgress {
  deck: Deck;
  /** Its prompts by stage. */
  progress: CardProgress;
  /** The reviews of its next FORECAST_DAYS study days (forecastOf). */
  forecast: ForecastDay[];
  /** How its scheduled prompts' intervals and eases are spread (intervalHistogram, easeHistogram). */
  intervals: Bin[];
  eases: Bin[];
  /** Its prompts due before today (overdueOf). */
  overdue: number;
  /** The study days after today its cap takes to let through the reviews it holds back (daysToClearOf); null: more than the forecast's. */
  daysToClear: number | null;
  /** The new prompts it introduces a day: its own cap, else the preferences'. */
  newCardsPerDay: number;
  /** Its prompts first reviewed today, which that cap counts (newCardsRunOutOf). */
  introducedToday: number;
  /** Its cards in use forgotten in reviews of the last twelve study months, the hardest first, and the reviews of those months. */
  hardest: HardestCards<Card>;
  /** Its multiple-choice answers of those months. */
  courseAnswers: number;
  /** The wrong options chosen in them, with their cards in use, the most chosen first. */
  confusions: Confusion<Card>[];
}

/** A deck's progress and how its intervals and eases are spread: what its cards and review states alone give. */
interface StatesProgress {
  progress: CardProgress;
  intervals: Bin[];
  eases: Bin[];
}

const statesProgress = new WeakMap<Card[], WeakMap<ReviewStates, Map<string, StatesProgress>>>();

/**
 * A deck's progress, intervals and eases of its cards and review states
 * in `direction`: worked out once of the two as read (derivedOnceOf),
 * which the decks that name the same two documents share, so they are
 * worked out once for all of them, not once for each deck. Never changed
 * once worked out.
 */
function statesProgressOf(
  cards: Card[],
  reviews: ReviewStates,
  direction: DeckDirection,
  prefs: Pick<StudyPreferences, "scheduler" | "dayBoundaryHour">,
): StatesProgress {
  const key = [direction, prefs.scheduler, prefs.dayBoundaryHour].join(" ");
  return derivedOnceOf(statesProgress, cards, reviews, key, () => {
    const due = dueStatesOf(reviews, prefs);
    return {
      progress: cardProgressOf({ cards, direction, reviews: reviews.sm2, due }),
      intervals: intervalHistogram(scheduledStates(cards, direction, due)),
      eases: easeHistogram(scheduledStates(cards, direction, reviews.sm2)),
    };
  });
}

/** A summary of each study month the answers are of (monthSummaryOf). */
function monthSummariesOf(answers: readonly Answer[]): MonthSummary[] {
  const byMonth = new Map<string, Answer[]>();
  for (const answer of answers) {
    const month = monthOfStudyDay(answer.studyDay);
    const kept = byMonth.get(month);
    if (kept === undefined) byMonth.set(month, [answer]);
    else kept.push(answer);
  }
  return [...byMonth.values()].map(monthSummaryOf);
}

/** The first study day of the month of `today` and of the `months - 1` before it. */
function firstDayOfMonths(today: string, months: number): string {
  const [year, month] = today.split("-").map(Number);
  return new Date(Date.UTC(year!, month! - months, 1)).toISOString().slice(0, 10);
}

/** The answers of each deck they name, each deck's in their order. */
function answersByDeck(answers: readonly Answer[]): Map<string, Answer[]> {
  const byDeck = new Map<string, Answer[]>();
  for (const answer of answers) {
    const group = byDeck.get(answer.deckUrl);
    if (group === undefined) byDeck.set(answer.deckUrl, [answer]);
    else group.push(answer);
  }
  return byDeck;
}

/**
 * What the learner's answers and schedules say (docs/statistics.md): the
 * statistics of a range of the answer log, saved as a file too, how far
 * along each deck's prompts are and what is due, a deck's schedule and its
 * hardest cards, a card's answers, and how each course has gone.
 */
export function createStatisticsUseCases({
  answerLog,
  deckRepository,
  reviewStateRepository,
  deckLibrary,
  fileExchange,
  preferenceStore,
  answerStore,
  digestStore,
}: {
  answerLog: AnswerLog;
  deckRepository: DeckRepository;
  reviewStateRepository: ReviewStateRepository;
  deckLibrary: DeckLibrary;
  fileExchange: FileExchange;
  preferenceStore: Pick<PreferenceStore, "get">;
  answerStore: Pick<AnswerStore, "flush" | "readMonths" | "loadAll" | "logMonths" | "knownAnswers">;
  digestStore: Pick<DigestStore, "of" | "recordSchedule" | "remember">;
}): StatisticsUseCases {
  /** The summaries of the months before this one getTodayFigures last read, by instance, with the study day it read them on. */
  const pastMonths = new Map<string, { today: string; summaries: readonly MonthSummary[] }>();
  /**
   * The answers of a range of the log up to `at` (StatisticsRange), of
   * every deck or of one, answers still waiting to be added to it added
   * first; with the study day it ends on, the months the log lists, the
   * range's first study day and the first month it takes in (null for
   * the whole log). With `recent`, the answers of the activity
   * calendar's weeks come too, where the range begins after them
   * (statisticsOf's figures up to today), and the first answer read
   * with a recorded time, of every deck: since when the app records
   * times, though one deck's were recorded later.
   */
  async function rangeAnswers(
    instanceUrl: string,
    at: Date,
    { months = 12, range, deckUrl }: StatisticsRange,
    recent = false,
  ): Promise<{
    answers: Answer[];
    today: string;
    logged: readonly string[];
    first: string | null;
    firstMonth: string | null;
    firstTimed: Answer | undefined;
    dayBoundaryHour: number;
  }> {
    await answerStore.flush(instanceUrl);
    const [prefs, logged] = await Promise.all([
      preferenceStore.get(instanceUrl),
      answerStore.logMonths(instanceUrl, at),
    ]);
    const today = studyDayOf(at, prefs.dayBoundaryHour);
    // The range's first study day: of `range` days up to today, or the first
    // of this month and the `months - 1` before it; none for the whole log.
    const first =
      range === "all"
        ? null
        : range === undefined
          ? firstDayOfMonths(today, months)
          : shiftStudyDay(today, 1 - range);
    const firstMonth = first === null ? null : monthOfStudyDay(first);
    const calendarStart = calendarStartOf(today);
    const from = first === null || !recent || first <= calendarStart ? first : calendarStart;
    const fromMonth = from === null ? null : monthOfStudyDay(from);
    const lastMonth = lastLogMonthOf(today);
    const read = await answerStore.readMonths(
      instanceUrl,
      logged,
      (logMonth) => (fromMonth === null || logMonth >= fromMonth) && logMonth <= lastMonth,
    );
    // Up to tomorrow: a later day boundary or another time zone can put
    // an answer a day after today, but no answer is given later than that.
    const last = shiftStudyDay(today, 1);
    const answers = read.filter(
      (answer) =>
        (from === null || answer.studyDay >= from) &&
        answer.studyDay <= last &&
        (deckUrl === undefined || answer.deckUrl === deckUrl),
    );
    return {
      answers,
      today,
      logged,
      first,
      firstMonth,
      firstTimed: firstTimedOf(read),
      dayBoundaryHour: prefs.dayBoundaryHour,
    };
  }
  // Each deck's two documents are read together, and card progress's
  // decks in turns of their own, as study counts are: a catalog listing
  // any number of decks never has all of their documents asked for at
  // once. The Studio's one deck is read outside them, never waiting
  // behind a catalog's.
  const documentsTurn = inTurns(READS_AT_ONCE / 2);
  const ownTurn = <T>(work: () => Promise<T>) => work();
  /**
   * A deck's cards and review states as they are now, with its schedule:
   * the digest's while it is of these documents, else computed afresh and
   * kept.
   */
  async function scheduleNow(
    instanceUrl: string,
    deck: Deck,
    at: Date,
    prefs: Pick<StudyPreferences, "scheduler" | "dayBoundaryHour">,
    turn: <T>(work: () => Promise<T>) => Promise<T>,
  ) {
    const [digest, [cards, reviews]] = await Promise.all([
      digestStore.of(instanceUrl),
      turn(() =>
        allSettledThen([
          readNow(deckRepository.readCardsSince(deck, undefined)),
          readNow(reviewStateRepository.readReviewStatesSince(deck, undefined)),
        ]),
      ),
    ]);
    const versions = { cards: cards.version, reviews: reviews.version };
    const today = studyDayOf(at, prefs.dayBoundaryHour);
    let schedule = freshSchedule(digest.schedules[deck.url], versions, {
      direction: deck.direction,
      dayBoundaryHour: prefs.dayBoundaryHour,
      scheduler: prefs.scheduler,
      today,
    });
    if (schedule === null) {
      schedule = scheduleFrom(cards, deck, reviews, prefs, at);
      digestStore.recordSchedule(instanceUrl, deck, cards, reviews, schedule);
    }
    return { cards, reviews, schedule };
  }

  return {
    async getStatistics(instanceUrl, at, options = {}) {
      const { answers, today, logged, first, firstMonth, firstTimed, dayBoundaryHour } =
        await rangeAnswers(instanceUrl, at, options, true);
      const begins = logged[0];
      return {
        ...statisticsOf(answers, today, first ?? undefined, firstTimed),
        coverage:
          begins !== undefined && (firstMonth === null || begins > firstMonth) ? begins : null,
        logBegins: begins ?? null,
        dayBoundaryHour,
      };
    },
    async getTodayFigures(instanceUrl, at) {
      await answerStore.flush(instanceUrl);
      const [prefs, logged, digest] = await Promise.all([
        preferenceStore.get(instanceUrl),
        answerStore.logMonths(instanceUrl, at),
        digestStore.of(instanceUrl),
      ]);
      const today = studyDayOf(at, prefs.dayBoundaryHour);
      const thisMonth = monthOfStudyDay(today);
      // getStatistics' range, and the activity calendar's weeks, which the streaks look back over.
      const first = firstDayOfMonths(today, 12);
      const calendarStart = calendarStartOf(today);
      const fromMonth = monthOfStudyDay(first < calendarStart ? first : calendarStart);
      const lastMonth = lastLogMonthOf(today);
      const kept: Record<string, StoredMonthSummary> = {};
      const [past, current] = await Promise.all([
        Promise.all(
          logged
            .filter((month) => month >= fromMonth && month < thisMonth)
            .map(async (month): Promise<MonthSummary> => {
              const document = historyUrlOf(instanceUrl, month);
              const stored = digest.months[document];
              const since = await answerLog.readMonthSince(instanceUrl, month, stored?.version);
              if (since.unchanged) {
                kept[document] = stored!;
                return stored!.summary;
              }
              const summary = monthSummaryOf(since.value);
              if (since.version !== null)
                kept[document] = { document, version: since.version, summary };
              return summary;
            }),
        ),
        // This month changes with every answer (a month after it, only when
        // the clock is behind): read in full, in one read, and summarized by month.
        answerStore.readMonths(
          instanceUrl,
          logged,
          (month) => month >= thisMonth && month <= lastMonth,
        ),
      ]);
      pastMonths.set(instanceUrl, { today, summaries: past });
      const summaries = [...past, ...monthSummariesOf(current)];
      const before = Object.values(digest.months);
      if (
        before.length !== Object.keys(kept).length ||
        before.some((stored) => kept[stored.document]?.version !== stored.version)
      )
        digestStore.remember(instanceUrl, (draft) => setMonthSummaries(draft, kept));
      const figures = todayFiguresOf(summaries, today, first);
      if (figures.medianAnswerMs !== null || !figures.days.some((day) => day.studyDay >= first))
        return figures;
      const { answers, firstTimed } = await rangeAnswers(instanceUrl, at, {}, true);
      const ranged = answers.filter((answer) => answer.studyDay >= first);
      return { ...figures, medianAnswerMs: estimateStudyTime(ranged, firstTimed).medianAnswerMs };
    },
    async knownTodayFigures(instanceUrl, at) {
      const read = pastMonths.get(instanceUrl);
      if (read === undefined) return null;
      const prefs = await preferenceStore.get(instanceUrl);
      const today = studyDayOf(at, prefs.dayBoundaryHour);
      if (today !== read.today) return null;
      const current = answerStore.knownAnswers(
        instanceUrl,
        monthOfStudyDay(today),
        lastLogMonthOf(today),
      );
      if (current === null) return null;
      const first = firstDayOfMonths(today, 12);
      const figures = todayFiguresOf(
        [...read.summaries, ...monthSummariesOf(current)],
        today,
        first,
      );
      return figures.medianAnswerMs !== null || !figures.days.some((day) => day.studyDay >= first)
        ? figures
        : null;
    },
    async saveAnswers(instanceUrl, at, options = {}) {
      const { answers, today } = await rangeAnswers(instanceUrl, at, options);
      fileExchange.save(`solid-memo-answers-${today}.csv`, "text/csv", answersCsv(answers));
    },
    loadAnswerLog: answerStore.loadAll,
    async deckInsight(instanceUrl, deck, at, prefs) {
      const today = studyDayOf(at, prefs.dayBoundaryHour);
      const [{ cards, reviews, schedule }, answers] = await Promise.all([
        scheduleNow(instanceUrl, deck, at, prefs, ownTurn),
        answerStore.loadAll(instanceUrl),
      ]);
      const { maxReviewsPerDay } = deckPreferences(prefs, deck);
      const states = scheduledStates(cards.value, deck.direction, reviews.value.sm2);
      const due = scheduledStates(cards.value, deck.direction, dueStatesOf(reviews.value, prefs));
      const lapses = lapseIndex(deckAnswers(answers, deck));
      const live = activeCardsOf(cards.value);
      return {
        today,
        maxReviewsPerDay,
        forecast: forecastOf(schedule, {
          today,
          days: FORECAST_DAYS,
          maxReviewsPerDay,
          pause: pauseOf(deck, today),
        }),
        scheduled: states.length,
        intervals: intervalHistogram(due),
        eases: easeHistogram(states),
        lapses,
        leeches: leechesOf(lapses).flatMap(({ cardId, lapses }) => {
          const place = live.placeOf.get(cardId);
          return place === undefined ? [] : [{ card: live.cards[place]!, lapses }];
        }),
      };
    },
    async cardAnswers(instanceUrl, deck, cardId) {
      return cardAnswers(
        deckAnswers(await answerStore.loadAll(instanceUrl), deck),
        `${deck.cardsDocumentUrl}#${cardId}`,
      );
    },
    async getCardProgress(instanceUrl, at, { deck } = {}) {
      const [prefs, decks] = await Promise.all([
        preferenceStore.get(instanceUrl),
        deck === undefined ? deckRepository.listDecks(instanceUrl) : [deck],
      ]);
      const today = studyDayOf(at, prefs.dayBoundaryHour);
      // The answers of the statistics' twelve study months, by deck: whole
      // months, read beside the decks' cards. Only what is hard needs them,
      // so a log that cannot be read leaves that empty, not the cards' progress.
      const firstMonth = monthOfStudyDay(firstDayOfMonths(today, 12));
      const lastMonth = lastLogMonthOf(today);
      const logged = (async () => {
        await answerStore.flush(instanceUrl);
        return answersByDeck(
          await answerStore.readMonths(
            instanceUrl,
            await answerStore.logMonths(instanceUrl, at),
            (month) => month >= firstMonth && month <= lastMonth,
          ),
        );
      })().catch(() => new Map<string, Answer[]>());
      // Each deck on its own: one whose documents cannot be read is left out, not the others with it.
      const settled = await Promise.allSettled(
        decks.map(async (one) => {
          const [{ cards, reviews, schedule }, byDeck] = await Promise.all([
            scheduleNow(instanceUrl, one, at, prefs, documentsTurn),
            logged,
          ]);
          const { maxReviewsPerDay, newCardsPerDay } = deckPreferences(prefs, one);
          const forecast = forecastOf(schedule, {
            today,
            days: FORECAST_DAYS,
            maxReviewsPerDay,
            pause: pauseOf(one, today),
          });
          const answers = deckAnswers(byDeck.get(one.url) ?? [], one);
          // Worked out once of the cards that decks naming one cards document share (activeCardsOf).
          const live = activeCardsOf(cards.value).cards;
          // Worked out once for the decks that name the same cards and reviews documents.
          const { progress, intervals, eases } = statesProgressOf(
            cards.value,
            reviews.value,
            one.direction,
            prefs,
          );
          return {
            deck: one,
            progress,
            forecast,
            intervals,
            eases,
            overdue: overdueOf(schedule.dueByDay, today),
            daysToClear: daysToClearOf(forecast),
            newCardsPerDay,
            introducedToday: schedule.studyDay === today ? schedule.introducedOnDay : 0,
            hardest: hardestCardsOf(answers, live),
            courseAnswers: answers.filter((answer) => answer.mode === "multiple-choice").length,
            confusions: confusionsOf(answers, live),
          };
        }),
      );
      const progress = settled.flatMap((one) => (one.status === "fulfilled" ? [one.value] : []));
      const leftOut = settled.flatMap((one) =>
        one.status === "rejected" ? [one.reason as unknown] : [],
      );
      if (leftOut.length === 0) return { today, decks: progress };
      // When no deck can be read, the progress cannot be either.
      if (progress.length === 0) throw leftOut[0];
      return { today, decks: progress, leftOut };
    },
    async getCourseStatistics(instanceUrl, at, courses) {
      if (courses.length === 0) return [];
      await answerStore.flush(instanceUrl);
      const [prefs, logged] = await Promise.all([
        preferenceStore.get(instanceUrl),
        answerStore.logMonths(instanceUrl, at),
      ]);
      const today = studyDayOf(at, prefs.dayBoundaryHour);
      const firstMonth = monthOfStudyDay(firstDayOfMonths(today, 12));
      const lastMonth = lastLogMonthOf(today);
      const byDeck = answersByDeck(
        await answerStore.readMonths(
          instanceUrl,
          logged,
          (month) => month >= firstMonth && month <= lastMonth,
        ),
      );
      const results = await Promise.all(
        courses.map(async (deck): Promise<CourseStatistics[]> => {
          if (deck.sourceUrl === undefined)
            throw new Error("A course's deck names the release it was copied from");
          const outline = await deckLibrary.fetchCourseOutline(deck.sourceUrl).catch(() => null);
          if (outline === null) return [];
          return [
            {
              deck,
              ...courseProgressOf(
                outline,
                deck.completedChapters ?? [],
                deckAnswers(byDeck.get(deck.url) ?? [], deck),
              ),
            },
          ];
        }),
      );
      return results.flat();
    },
  };
}
