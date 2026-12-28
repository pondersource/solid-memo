// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import { useId, useState } from "preact/hooks";
import type { UseCases } from "@solid-memo/application/useCases";
import type { Instance } from "@solid-memo/domain/instance";
import { studyDayOf } from "@solid-memo/domain/scheduling";
import { useCardProgress } from "./CardProgressContainer";
import { DISMISSED_DAY } from "./DailyMessage";
import { isPickedDay } from "./dailyMessages";
import { useDeviceValues } from "./deviceValues";
import { leechesOf } from "./HardestCards";
import { useI18n } from "./i18n";
import { CheckIcon, CloseIcon } from "./icons";
import { usePanelFocus } from "./panelFocus";
import { routeToHash } from "./router";

/** The key the day the suggestion to cram was put away on is kept under. */
export const CRAM_SUGGESTION_DISMISSED_KEY = "solid-memo:cramSuggestionDismissed";

/** The key the day a cram the suggestion led to was completed on is kept under. */
export const CRAM_DONE_KEY = "solid-memo:cramSuggestionDone";

/** How many sparkles burst from a cram's badge as it is celebrated. */
const SPARKLES = 12;

/** The days are dealt in blocks of this many, one day of each suggesting a cram. */
export const DAYS_PER_CRAM_SUGGESTION = 4;

/**
 * A suggestion to cram the leeches, under today's strip: how many there
 * are, that cramming changes no due date, a link to the cram of every
 * deck's leeches, and a button that puts it away for the rest of the
 * day. A landmark named for what it is, not a heading; it takes no
 * focus, and when it is put away holding focus, focus goes to the
 * screen's first heading (usePanelFocus).
 */
export function CramSuggestion({
  leeches,
  href,
  onDismiss,
}: {
  leeches: number;
  href: string;
  onDismiss: () => void;
}) {
  const { t } = useI18n();
  const ref = usePanelFocus<HTMLElement>(false);
  const hintId = useId();
  return (
    <aside ref={ref} class="cram-suggestion" aria-label={t("cramSuggestion.label")}>
      <div>
        <p>{t("cramSuggestion.text", { count: leeches })}</p>
        <p class="hint" id={hintId}>
          {t("cramSuggestion.hint")}
        </p>
        <p>
          <a class="button" href={href} aria-describedby={hintId}>
            {t("cramSuggestion.link")}
          </a>
        </p>
      </div>
      <DismissButton onDismiss={onDismiss} />
    </aside>
  );
}

/** The button that puts the card away for the rest of the day. */
function DismissButton({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useI18n();
  return (
    <button
      class="icon"
      aria-label={t("cramSuggestion.dismiss")}
      title={t("cramSuggestion.dismiss")}
      onClick={onDismiss}
    >
      <CloseIcon />
    </button>
  );
}

/**
 * The suggestion's cram completed today: the card turns gold under a
 * check, says the leeches were all crammed and the due dates are as they
 * were, and offers to cram them again (`againHref`) or put the card away
 * for the day. Just back from the cram (`celebrate`), the card glows and
 * a shimmer sweeps it, and the check pops with sparkles bursting all
 * round it (style.css), decoration hidden from assistive technology.
 */
export function CramDone({
  againHref,
  celebrate = false,
  onDismiss,
}: {
  againHref: string;
  celebrate?: boolean;
  onDismiss: () => void;
}) {
  const { t } = useI18n();
  const ref = usePanelFocus<HTMLElement>(false);
  return (
    <aside
      ref={ref}
      class={`cram-suggestion done${celebrate ? " just-done" : ""}`}
      aria-label={t("cramSuggestion.doneLabel")}
    >
      <span class="cram-badge">
        <CheckIcon />
        {celebrate && (
          <span class="cram-sparkles" aria-hidden="true">
            {Array.from({ length: SPARKLES }, (_, sparkle) => (
              <span key={sparkle} style={{ "--angle": `${(sparkle * 360) / SPARKLES}deg` }} />
            ))}
          </span>
        )}
      </span>
      <div>
        <p>
          <strong>{t("cramSuggestion.done")}</strong>
        </p>
        <p>{t("cramSuggestion.doneText")}</p>
        <p>
          <a class="button" href={againHref}>
            {t("cramSuggestion.again")}
          </a>
        </p>
      </div>
      <DismissButton onDismiss={onDismiss} />
    </aside>
  );
}

/** Today's day ("YYYY-MM-DD") on the device's calendar, taken from `now`. */
const dayOf = (now: () => Date) => studyDayOf(now(), 0);

/**
 * Says the suggestion's cram completed today on this device
 * (CRAM_DONE_KEY), for the deck list to show it done for the rest of the
 * day (CramSuggestionContainer).
 */
export function useMarkCramDone(now: () => Date = () => new Date()): () => void {
  const done = useDeviceValues().deviceValue(CRAM_DONE_KEY, DISMISSED_DAY);
  return () => done.write(dayOf(now));
}

/**
 * The suggestion to cram the leeches of every deck (CramSuggestion), on
 * about one day in DAYS_PER_CRAM_SUGGESTION (isPickedDay), apart from
 * the day's message, so both may come the same day, and only while
 * there's a leech: the cards' progress (useCardProgress, the cram's own
 * read) is read on those days alone. Its cram returns to the deck list.
 * Once that cram is completed today (useMarkCramDone), or just now
 * (`justCrammed`, where the device keeps nothing), the card says so
 * instead, whatever the day and without reading anything (CramDone),
 * celebrating it when the learner is `justCrammed`. Unless the card was
 * put away today on this device: the day it was put away on is kept
 * (CRAM_SUGGESTION_DISMISSED_KEY). The day is the device's calendar
 * day, taken once a mount.
 */
export function CramSuggestionContainer({
  useCases,
  instance,
  justCrammed = false,
  now = () => new Date(),
}: {
  useCases: UseCases;
  instance: Instance;
  /** The suggestion's cram was just completed and left. */
  justCrammed?: boolean;
  now?: () => Date;
}) {
  const values = useDeviceValues();
  const dismissed = values.deviceValue(CRAM_SUGGESTION_DISMISSED_KEY, DISMISSED_DAY);
  const [day] = useState(() => dayOf(now));
  const [done] = useState(
    () => justCrammed || values.deviceValue(CRAM_DONE_KEY, DISMISSED_DAY).read() === day,
  );
  const [shown, setShown] = useState(() => dismissed.read() !== day);
  const suggested = shown && !done && isPickedDay(day, DAYS_PER_CRAM_SUGGESTION);
  const progress = useCardProgress(useCases, instance, undefined, suggested);
  const leeches = progress.data === undefined ? 0 : leechesOf(progress.data.decks).length;
  const href = routeToHash({ screen: "cramAll", instanceUrl: instance.url, from: "home" });
  const onDismiss = () => {
    dismissed.write(day);
    setShown(false);
  };
  if (shown && done) {
    return <CramDone againHref={href} celebrate={justCrammed} onDismiss={onDismiss} />;
  }
  if (!suggested || leeches === 0) return null;
  return <CramSuggestion leeches={leeches} href={href} onDismiss={onDismiss} />;
}
