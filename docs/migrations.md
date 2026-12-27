# Format versions and migrations

A pod (the learner's own Solid storage) may hold data an older version
of Solid Memo wrote, and every stored item says which format version
it's in. This page says how the app brings old data up to the format
it writes now, leaves data from a newer version alone, and updates a
deck copied from the library to its newer release. Answers are the
exception to leaving newer data alone when a day is reset or an answer
undone: they're removed whole. A review state a newer version wrote
isn't: resetting a day leaves it out and resets the other cards.

The formats are the [shapes](shapes.md). The steps between them are the
migration modules in
[domain/shapes/migrations](../packages/core/domain/src/shapes/migrations/),
the plan is in [domain/migration.ts](../packages/core/domain/src/migration.ts),
and the notice the user sees is in
[MigrationContainer.tsx](../packages/ui/src/ui/MigrationContainer.tsx).

## Versions

Every subject Solid Memo writes carries `sm:formatVersion`. A missing
one means 1, the format that predates the field; preferences without
one that hold a value only a later format has don't fit
([validation.md](validation.md#the-invalid-data-policy)). `LATEST_VERSION` in
the generated [shapes module](../packages/lib/vocab/src/types.generated.ts)
is what the app writes today; `DECK_FORMAT_VERSION` and friends are
aliases of it.

| Class | 1 | 2 | Why the version moved |
|---|---|---|---|
| Instance | title, created | `dcterms:replaces` (the instance it is an updated copy of) and `dcterms:modified` (when it replaced it), both optional | The format update of that time wrote a copy and kept the original as a backup. The update now writes in place and states neither. An instance an earlier update made keeps them, and the app ignores them ([The backup](#the-backup)). |
| Deck | title, document links, provenance | `sm:direction`, stated | A format-1 reader would study a bidirectional deck one way only and count the other way's review subjects against the day's budgets. |
| Card | `sm:front` and `sm:back`, both required | a side may be a picture (`sm:frontImage` / `sm:backImage`, an IRI), text, or both | A format-1 reader drops a card without `sm:front` as malformed, so picture-only cards mustn't pass as format 1. |
| Review state | the SM-2 fields; a snapshot and per-direction subjects were added without a bump, so format 1 admits them | the same fields; the snapshot is all five triples or none; the subject naming (`#<cardId>`, `#<cardId>@back-to-front`) is part of the contract | Stamping begins: a format-1 reader would ignore the snapshot and the other direction. |
| FSRS review state | an FSRS-6 state (vocabulary 1.21): stability, difficulty, due day, first and last review, the card and direction it is of, and a snapshot all four or none; `sm:scheduler sm:fsrs6` fixed | | A new shape of `sm:ReviewState`, not a review-state version: see below. |
| Preferences | whatever the unversioned era wrote: every field optional, a missing one meaning its default | every field stated | The document is rewritten on every save; format 2 is the complete record. |
| Deck schedule | the digest's counts of a deck's due days, with the direction and day boundary they hold for | the scheduler whose due days they count (`sm:scheduledWith`, vocabulary 1.21), and the version stated | Switching scheduler writes no review, so the reviews document's version can't tell the schedules apart: see below. |

Deck format 4 (and library deck series format 2, its summary in the
library index) states a deck's title and description as language-tagged
text, one value per language, exactly one of them English. The app
shows and edits the English and keeps the other languages. A format-3
reader knows only untagged strings and would drop a format-4 deck as
untitled. The step to format 4 tags a format-3 deck's title and
description as English.

Card format 3 adds a note under each side (`sm:frontNote`,
`sm:backNote`, shown once the answer is revealed) and a label above the
back (`sm:backLabel`, how the answer relates to the front), all
language-tagged text like a deck's title. It lets a card be retired
(`owl:deprecated true`): a library deck keeps a card it no longer uses
instead of removing it, and a copy keeps the card and its review state
but stops studying it. A format-2 reader would go on studying a retired
card. A format-2 card is in use, so the step to format 3 changes
nothing.

Card format 4 lets a side's text be language-tagged, one text per
language ("Mona Lisa"@en), or untagged when its language isn't known,
never both; English isn't required. The app shows the reader's
language, else the English, else the untagged text, and edits one text
while keeping the others; text typed in the app is untagged. A format-3
reader would read a tagged side as empty and drop the card. The step to
format 4 changes nothing: a format-3 side stays untagged, and no
language is guessed.

Deck format 5 and card format 5 let a deck's title and description, and
a card's notes and label, be in any language, one value per language.
English is no longer required: a deck titled only in Swedish, or a note
only in Finnish, is whole. `zxx` tags text in no
language (codes, numbers, symbols). Library releases stay at deck
format 4 (English first is the library's curation policy, not a rule of
the data), so no release is rebuilt, and an import is written in
format 5. A format-4 validator flags a title or note with no English,
and a format-4 app drops such a note when the card is edited. The steps
to format 5 change nothing but the version and guess nothing: every
format-4 deck and card is valid format 5 already.

Text the step to deck format 4 tagged English stays, as does text saved
the same in English and another language ("Stockholm"@en and
"Stockholm"@sv). A pure step can't tell an identical English copy from
a real translation, and the app accepts the same words in several
languages as text in each. An untagged card side stays untagged.

Deck format 6, with library deck format 5 and library deck series
format 3, lets a deck's keywords (`dcat:keyword`) be language-tagged,
several per language ("capitals"@en, "huvudstäder"@sv), shown in the
reader's language. A format-5 reader would read a tagged keyword as
absent and drop it on its next save of the deck. The steps to deck 6,
library deck 5 and series 3 keep untagged keywords untagged, their
language unknown (`""` in the model), and guess no language. Untagged keywords are valid only as
kept from older formats: the app writes every new keyword under the
language the user states. Library releases from library deck format 5
on tag every keyword, and each deck has keywords in English and
Swedish. Older releases stay
frozen with untagged keywords, and an import of one writes them
untagged into the format-6 copy.

Card format 6 (vocabulary 1.20) gives the front a label above it
(`sm:frontLabel`), as format 3 gave the back one, so a card studied
both ways says what's asked ("Country" above "Croatia", "Capital" above
"Zagreb"). Card format 5 was published
without the term, and a published shape is never edited
([vocab.md](vocab.md#versioning-policy)). The step to format 6
(`card/5-to-6`) changes nothing but the version. Library releases stay
at the card format they were published in: one with front labels is at
card format 6, and an import writes every card at 6. An app from before
format 6 reads a format-6 card with the format-5 shape, without its
front label, and doesn't write over it, so updating stays the user's
choice.

Card format 7 keeps what a card is about (`dcterms:subject`, the IRIs
of the things its source names); a copy of a library release keeps them
as the release states them
([deck-library.md](deck-library.md#what-a-card-is-about)). Card format 6
was published without the term. An app that wrote format 6 kept it, as
a triple its shape doesn't name, when it rewrote a card in place. It
dropped it when it copied a card into a new subject (an import, or a
move or copy into another deck). The step to format 7 (`card/6-to-7`)
changes nothing but the version. Releases compiled from linked data
state the term on cards of older formats (the taxonomy deck's version
3, at card format 4), so the app reads it whatever format a card
states. The format update keeps subjects another app gave a card. An import writes
every card at 7. An app from before format 7
reads a format-7 card with the format-6 shape and doesn't write over it.

[Deck groups](data-model.md#deck-groups) (deck group format 1) need no
migration: groups are new subjects, and a deck's `sm:position` and the
catalog's `dcat:catalog` belong to no shape.

[Courses](courses.md) (vocabulary 1.14) need no migration and moved no
format version:

- Chapter, step and distractor format 1 are new classes.
- `sm:distractor` joined card format 5, and `sm:answerMode` and
  `sm:chosenDistractor` answer format 1, each optional. An older app
  studies a course's card front to back, and reads a multiple-choice
  answer as an answer. Absent, they mean no wrong options, and
  recalled.
- `sm:completedChapter` on a deck belongs to no shape, as `sm:position`
  does, so `DeckV6` is unchanged and every writer of the deck keeps it.

An older app that edits a course's card keeps its `sm:distractor`
links, as any triple its shape doesn't own. One that removes the card
leaves its `sm:Distractor` subjects behind, which this app ignores. An
older app's [check](validation.md) lists an `sm:Distractor` as
`untyped`, a subject of no class it knows: visible, never a
violation.

[Text formats](vocab.md#text-formats) (vocabulary 1.15) need no
migration and moved no format version. `sm:textFormat` joined card
format 5, step format 1 and chapter format 1, optional:

- **A reader that ignores it loses** the rendering only: it shows the
  Markdown source and keeps the triple through an edit (the shapes
  aren't closed, and the writer keeps every predicate it doesn't own).
  Absent, the marker means plain.
- **An older app is a tab opened before the deploy, or a fork** (no
  service worker; the library index comes from the same deployment).
  Its one real loss: an edit of a multi-line text in a single-line
  field drops its line feeds. Since vocabulary 1.15, the
  app edits any card text saved with a line break in a textarea
  ([i18n.md](i18n.md)).
- **An older app's import drops the marker**, writing the card through
  its own card record. The
  [library upgrade](#catching-up-with-the-library) counts such a copy
  as left alone, its languages too, and the next release brings the
  marker back; there's no repair within one release.
- **A new concept of `sm:TextFormats` needs no bump either**: the shape
  lists none, so an unknown one is read as plain text and kept.
- **One full re-check**, as the property shapes changed the shape files
  and the rules' hash (`__SHAPES_RULESET__`, see `validation.md`).
  Outside validators of `card/v5.ttl`, `step/v1.ttl` and
  `chapter/v1.ttl` see one new constraint, which data without the
  marker meets.

What a review state is of, and the other links of vocabulary 1.16 (see
[vocab.md](vocab.md#review-states)), need no migration and moved no
format version:

- **`sm:reviewOf`, `sm:reviewDirection` and `sm:scheduler` joined
  review-state format 2**, optional. The app writes them on every state
  it writes: a review, a reset of the day, a course's answer, the format
  update's step. A state it has read is written back at its own
  subject. A new one goes to the subject the old rule
  names, or to `#review-<uuid>` where that subject is another's. An
  older reader takes a state at any other subject (another app's
  `#state-7f3a`, or `#review-<uuid>`) for one of a card the deck lacks.
  It ignores it, studies the card as new and writes `#<cardId>`, which
  this app then reads instead, one state counting per card and
  direction. States written before are read by their subject until
  they're next written.
- **Review-state formats 1 and 2 accept any subject for a state that
  names its card**, a relaxation. A tab opened before the deploy
  fetches these shapes from the site, but reads such a state by its
  subject and ignores it.
- **A state of another scheduler** has no SM-2 fields. The
  [check](validation.md#data-another-app-wrote) counts it as another
  app's, so it sets no deck aside, and this app never reads, writes over
  or removes it. Any value of `sm:scheduler` but the `sm:sm2` IRI
  counts, a literal too; from vocabulary 1.21, the `sm:fsrs6` IRI
  doesn't (an FSRS-6 state is this app's own, below). An older app
  takes it for SM-2's, can't read it (no ease factor), and would write
  over it only at the subject the old rule names for a card.
- **`schema:suggestedAnswer` on a card and `dcterms:isPartOf` on a cards
  document belong to no shape**: every writer keeps them, and the app
  reads neither. An older app that changes a card's distractors keeps
  its suggested answers, naming distractors it removed; this app keeps
  those as another app's.
- **A link to a card outlives an upgrade by an earlier version.** Until
  stable addresses, a library [upgrade](#how-an-upgrade-is-applied)
  moved the cards to a new document (`decks/<deckId>-<uuid>.ttl`) and,
  unless a removed card had states, kept the reviews document, whose
  links named the old one. The app reads a link into any cards document
  the deck has had (`decks/<deckId>.ttl` or
  `decks/<deckId>-<uuid>.ttl`) by its fragment, so no state is lost.
  This app's upgrade moves no cards, and the links it writes name the
  document the cards are in.
- **One full re-check**, as the shape files changed.

Library deck format 6 (vocabulary 1.18) lets a release describe its
series and its publisher in its own document, so a release published in
a pod is whole without an index
([deck-library.md](deck-library.md#a-release-outside-the-library)):

- **Why the version moved.** A format-5 reader looks for a release's
  series only in an index, so it can't list or upgrade a release in a
  pod. The property shapes didn't change.
- **Releases stay frozen at their format.** The library check takes a
  release in `decks/` at format 5 or 6, each against its own shape, and
  the app reads both. New releases are written at format 6.
- **The step from format 5 changes nothing** (`libraryDeck/5-to-6`,
  run in memory as every step is): a format-5 release's series and
  publisher stay in the index.
- **The drafts are new.** Draft deck, chapter and step format 1 are new
  shapes, for a release's draft. `sm:releaseDraft` and
  `sm:publishedRelease` are written on the catalog outside `CatalogV1`,
  as `sm:newcomerCourse` is on the library's, so the catalog format
  didn't move.
- **One full re-check**, as new shape files joined the rules; no
  subject in a pod is checked against them.

What an answer says of how it was given in vocabulary 1.19 (response
times, the day the prompt was due and the device's offset from UTC)
needs no migration and moved no format version:

- **`sm:recallMillis`, `sm:gradeMillis`, `sm:priorDue` and
  `sm:utcOffsetMinutes` joined answer format 1**, each optional, as
  `sm:answerMode` did in 1.14. An answer without them is counted as
  before.
- **Answers are never rewritten**, so no older writer drops them from
  an answer in the log. An older tab that adds a guest's study to an
  instance writes the guest's answers without them.
- **One full re-check**, as the property shapes changed; the new
  constraints bound only the new terms.

FSRS-6 review states (vocabulary 1.21, see
[vocab.md](vocab.md#fsrs-6)) need no migration, and the review-state
format didn't move:

- **A new shape, not review-state format 3.** An FSRS-6 state is an
  `sm:ReviewState` stamped with FSRS review-state format 1
  (`fsrs-review-state/v1.ttl`), told apart by `sm:scheduler sm:fsrs6`,
  a value its shape fixes. `pickShapes` checks a review state against it
  only when the state names that scheduler, and then never against
  review state 1 or 2. SM-2 states are checked as before.
  A review-state format 3 would have moved every SM-2 state: each pod
  would need the format update, and every tab opened before the deploy
  would refuse to save a review.
- **It has no step**: its chain starts at 1.
- **An older app takes an FSRS-6 state for another scheduler's**. Its
  check gives warnings only (against review state 1, the version the
  state is stamped with), and it never reads, writes over or removes the
  state, not even with its card. A state an older tab leaves behind may
  be stale (that tab graded the card or reset the day by SM-2 alone) or
  orphaned (it removed the card). An FSRS-6 state is fresh while the SM-2
  state of its prompt has the same last review, and only then sets a
  due day. A stale or orphaned one is replaced at the next review under
  FSRS-6, estimated from the SM-2 state, and removed with its card
  ([data-model.md](data-model.md#decks-and-cards)).
- **An older app's Set due date goes unseen under FSRS-6.** It changes
  the SM-2 state's due day and keeps its last review, so the FSRS-6
  state still counts as fresh and goes on setting the card's due day
  until the card's next review.
- **The other terms of 1.21**, `sm:studyScheduler`,
  `sm:desiredRetention`, `sm:schedulerInvitationDismissed` and
  `sm:scheduledWith`, are in preferences format 5 and deck schedule
  format 2 (below).
- **One full re-check**, as a new shape file joined the rules; no pod
  holds an FSRS-6 state before the app writes one.

Preferences format 5 and deck schedule format 2 (vocabulary 1.21) say
which scheduler sets the due days:

- **Preferences format 5** states three fields, whichever scheduler is
  in use, so a switch back keeps the retention chosen. They're
  `sm:studyScheduler` (`sm:sm2` or `sm:fsrs6`), `sm:desiredRetention`
  (the chance of recall FSRS-6 aims at, from 0.7 to 0.97) and
  `sm:schedulerInvitationDismissed` (whether the learner answered "Not
  now" to the deck list's invitation to switch to FSRS-6). The step from
  format 4 (`preferences/4-to-5`) fills in SM-2, 0.9 (FSRS-6's default)
  and false. The format update offers it, as it offered the theme.
- **Defaults never change a scheduler.** A new instance is made with
  preferences that name FSRS-6. One made before with no preferences
  document reads as SM-2
  ([srs.md](srs.md#which-scheduler-an-instance-is-on)). No step turns
  FSRS-6 on: only `switchScheduler` does, once each deck's FSRS-6
  states are written.
- **Deck schedule format 2** states `sm:scheduledWith`, the scheduler
  whose due days the digest counts. A schedule holds only for its day
  boundary and while it names the scheduler in use (`freshSchedule`,
  `studyCountsOf`). Switching back from FSRS-6 to SM-2 writes no
  review, so without it the deck list would count the FSRS-6 days. The step
  from format 1 (`deckSchedule/1-to-2`) names SM-2. The format update
  never writes the digest; a schedule is restamped when it's next
  computed.
- **Why the versions moved.** Both shapes state every field, and a
  published shape is never edited. Writing both is a breaking change:
  an older tab reads format-5 preferences without the
  scheduler and refuses to save over them (`writtenByNewerApp`), so it
  can't save the preferences or the theme until it's reloaded. It reads
  a format-2 schedule as format 1, may count an FSRS-6 schedule's days
  as SM-2's, and refuses to write over one; its digest writes for that
  deck fail, and it learns the deck's documents again on its next
  visit. A later version writes each [digest](data-model.md#the-digest)
  entry new, over one a newer version wrote too, so a tab of it no
  longer fails that way.
- **One full re-check**, as new shape files joined the rules.

Preferences format 6 (vocabulary 1.22) keeps the colors and the text
size in the pod, as format 4 keeps the theme
([theme.md](theme.md#where-the-choice-is-kept)):

- **Preferences format 6** states `sm:palette`, any IRI (a concept of
  `sm:Palettes` among them), and `sm:textSize`, a concept of
  `sm:TextSizes`. The palette lists no concepts, so a later palette, or
  one of the user's own, needs no format 7. An unknown palette is shown
  as Standard and kept through a save. The step from format 5
  (`preferences/5-to-6`) fills in Standard and the browser's text size.
  The format update offers it, as it offered the theme.
- **Why the version moved.** A published shape is never edited.
  Writing format 6 is a breaking change. An older tab reads format-6
  preferences without the palette and the text size and refuses to save
  over them (`writtenByNewerApp`). So it can't save the preferences,
  the theme, or "Not now" to the invitation to FSRS-6 until it's
  reloaded.
- **One full re-check**, as a new shape file joined the rules.

Palette and color set format 1 (vocabulary 1.23) are new shapes, for
the palettes a user designs in the instance's `palettes.ttl`
([theme.md](theme.md#palettes-of-ones-own)):

- **No format moved**: preferences format 6 allows a user's own palette's
  IRI in `sm:palette`, and nothing is written until the user saves a
  palette. An older version keeps the
  palette through a save, shows Standard, and doesn't read
  `palettes.ttl`.
- **A color set is closed**: its shape allows only its colors, so a
  color added later is color set format 2,
  which this version reads with format 1's shape and never writes over
  (`writtenByNewerApp`).
- **One full re-check**, as new shape files joined the rules,
  `palettes.ttl` among the documents checked.

A deck's card language (vocabulary 1.24, `sm:deckCardLanguage`, the
language its card text is shown in first) needs no migration and moved
no format version:

- **It belongs to no shape**, as `sm:position` and `sm:completedChapter`
  do, so `DeckV6` is unchanged and every writer of the deck keeps it.
  This version sets or removes it only on the entry as it is then
  (`setCardLanguage`), and keeps it as stored on every other write. An
  older one keeps it, ignores it, and shows card text in the app's
  language first.
- **No re-check.** No shape file changed, and the check doesn't read
  the term.

The hosts whose pictures a deck shows (vocabulary 1.28,
`sm:deckPictureHost`,
[privacy.md](privacy.md#pictures-on-a-deck-added-by-link)) need no
migration and moved no format version:

- **It belongs to no shape**, as a deck's `sm:deckCardLanguage`, so
  `DeckV6` is unchanged and every writer of the deck keeps it. This
  version adds or removes a host only on the entry as it is then
  (`setPictureHost`). An older one keeps it, ignores it, and shows every
  picture.
- **No re-check.** No shape file changed, and the check doesn't read
  the term.

A deck's pause (vocabulary 1.29, `sm:deckPausedAt` and
`sm:deckResumesOn`, [srs.md](srs.md#pausing-a-deck)) needs no
migration and moved no format version:

- **It belongs to no shape**, as a deck's `sm:deckCardLanguage`, so
  `DeckV6` is unchanged and every writer of the deck keeps it. This
  version sets it only on the entry as it is then (`setPause`). An
  older one keeps it, ignores it, and studies the deck as if it weren't
  paused, which changes no review state either.
- **No re-check.** No shape file changed, and the check doesn't read
  the terms.

The release a card was taken from (vocabulary 1.27, `sm:fromRelease`,
see the library upgrades below) needs no migration and moved no format
version:

- **It belongs to no shape**, as a deck's `sm:deckCardLanguage`, so
  `CardV7` is unchanged and every writer of the card keeps it. This
  version writes it on each card a deck takes from a release, and keeps
  it as stored on every other write. A card moved or copied to another
  deck leaves it behind. An older version keeps it and ignores it.
- **Read apart from the shape.** This version reads it on a card
  whatever its format (`toCard`).
- **No re-check.** No shape file changed, and the check doesn't read
  the term.

Whether logging in skips the Connected screen (vocabulary 1.26,
`sm:connectedScreenSkipped`,
[onboarding.md](onboarding.md#skipping-the-connected-screen)) needs no
migration and moved no format version:

- **It belongs to no shape**, so `PreferencesV6` is unchanged and every
  writer of the preferences keeps it. This version sets or removes it
  only on the preferences as they are then (`markConnectedScreen`, their
  stored format kept), and keeps it as stored on every other write. An
  older one keeps it, ignores it, and shows the screen.
- **Read apart from the shape.** This version reads it on the
  preferences whatever their format, and whether or not they fit their
  shape (`connectedScreenSkipped`): a choice written on preferences that
  don't fit counts, though the preferences read as a misfit.
- **No re-check.** No shape file changed, and the check doesn't read
  the term.

Rules that hold across versions:

- **Readers never refuse older data.** A subject is read with the shape
  of its stored version, then brought up to the latest record in memory
  by the migration chain. Nothing is written until the user asks.
- **A changed shape file means one full re-check.** The rules' hash
  changes with the shape files, so every instance is checked in full
  once on its next opening, and each document that conforms gets a
  new receipt.
- **Every write is in the current format.** `recordThing` stamps the
  descriptor's version on every subject it writes: adding or editing a
  card, saving a deck, a review, the preferences, an import.
- **Newer data passes through, and is never written over.** A stored
  version above the latest is read with the latest shape this app has;
  the model keeps the stored version, and the migration plan never
  counts it. `recordThing`, through which every subject is written
  ([records.ts](../packages/adapters/solid/src/records.ts)), refuses one whose
  stored version is above the version it writes for that kind. It
  refuses before anything is sent (`writtenByNewerApp`: "A newer
  version of Solid Memo has updated this data, so this version does not
  save over it. Use a newer version of Solid Memo instead."). The digest is the exception: it's
  derived data, so each entry is written new.
- **`unlessNewer` refuses the same for the writes that change or remove
  a subject without recording it.** These are a deck's position or
  completed chapter, a deck group's removal, the catalog's links, and
  the removal of a card, a distractor, a review state or a
  deck entry. It refuses a subject stamped above
  every version this app writes for its class. Where a shape fixes
  values the subject has (an FSRS-6 review state), the bound is the
  version for that shape's kind. Five removals leave such a subject as
  it is and go on, as no write needs it gone. One removes what's Solid
  Memo's from a document (`removeOwned`). One removes the agent nodes
  no deck names any more. One removes a deck's entry and leaves a newer
  subject at its distribution's IRI in place (`withoutDecks`). One
  removes the distractors no card names
  any more (`withoutUnnamedDistractors`), and a card's removal leaves
  a newer subject at its id that isn't a card (`withoutCardSubjects`).
  The last removes every review state of a card
  (`withoutReviewStates`): a card moved, removed or set back to new. A
  newer state the app doesn't read of the card stays, and its other
  states go. The card and the state the app reads of it are what the
  removal is for, so a newer one of those is refused. An agent node
  stamped above the agent format, whatever its classes, is never
  removed or rewritten by a catalog write: a deck saved over it names
  its author's next node. So is a subject at a deck's distribution IRI
  stamped above the distribution format, whatever its classes: the
  deck's save leaves it out of the write and keeps the entry's link to
  it only when it is a distribution.
  Answers are the exception: they're never rewritten, only added and
  removed whole, so resetting a day or undoing an answer removes one a
  newer version wrote too.
- **Resetting a day leaves a newer review state out.** A state of the
  day stamped above the version this app writes, SM-2's or FSRS-6's,
  is neither restored nor removed (`resetStudyDay`, `resetFsrsStudyDay`
  in [scheduling.ts](../packages/core/domain/src/scheduling.ts)). It stays as
  the newer version wrote it, and the other cards' states go back in
  the same save. One such state used to make the whole reset fail
  after the day's answers were removed.
- **A tab opened before a deploy** can't write older formats over what
  the update wrote, unless its version predates these guards. The
  library import refuses newer data too, with a clear message.

## The chain

```mermaid
flowchart LR
    accTitle: The migration chain
    accDescr: Each shape's record versions in order, with the migration that takes one version to the next.
    v1["CardV1"] -->|card/1-to-2| v2["CardV2"]
    v2 -->|card/2-to-3<br/>in use: nothing to change| v3["CardV3"]
    v3 -->|card/3-to-4<br/>text stays untagged| v4["CardV4"]
    v4 -->|card/4-to-5<br/>restamped: nothing guessed| v5["CardV5"]
    v5 -->|card/5-to-6<br/>no front label yet: nothing to change| v6["CardV6"]
    v6 -->|card/6-to-7<br/>subjects read from the card| v7["CardV7"]
    d1["DeckV1"] -->|deck/1-to-2<br/>direction: front-to-back| d2["DeckV2"]
    d2 -->|deck/2-to-3<br/>DCAT dataset: direction concept,<br/>default description, creator agents| d3["DeckV3"]
    d3 -->|deck/3-to-4<br/>title and description tagged English| d4["DeckV4"]
    d4 -->|deck/4-to-5<br/>restamped: nothing guessed| d5["DeckV5"]
    d5 -->|deck/5-to-6<br/>keywords: untagged kept| d6["DeckV6"]
    l2["LibraryDeckV2"] -->|libraryDeck/2-to-3<br/>release 1 of its series| l3["LibraryDeckV3"]
    l3 -->|libraryDeck/3-to-4<br/>title and description tagged English| l4["LibraryDeckV4"]
    l4 -->|libraryDeck/4-to-5<br/>keywords: untagged kept| l5["LibraryDeckV5"]
    l5 -->|libraryDeck/5-to-6<br/>nothing to change| l6["LibraryDeckV6"]
    s1["LibraryDeckSeriesV1"] -->|libraryDeckSeries/1-to-2<br/>title and description tagged English| s2["LibraryDeckSeriesV2"]
    s2 -->|libraryDeckSeries/2-to-3<br/>keywords: untagged kept| s3["LibraryDeckSeriesV3"]
    r1["ReviewStateV1"] -->|reviewState/1-to-2<br/>partial snapshot dropped| r2["ReviewStateV2"]
    p1["PreferencesV1"] -->|preferences/1-to-2<br/>defaults filled| p2["PreferencesV2"]
    p2 -->|preferences/2-to-3<br/>the default invalid data policy:<br/>set invalid data aside| p3["PreferencesV3"]
    p3 -->|preferences/3-to-4<br/>theme as the browser prefers| p4["PreferencesV4"]
    p4 -->|preferences/4-to-5<br/>SM-2, desired retention 0.9| p5["PreferencesV5"]
    p5 -->|preferences/5-to-6<br/>Standard colors, the browser's text size| p6["PreferencesV6"]
    ds1["DeckScheduleV1"] -->|deckSchedule/1-to-2<br/>SM-2's due days| ds2["DeckScheduleV2"]
```

Each step is one module (`<class>/<n>-to-<n+1>.ts`): a pure, total
function from the record of one version to the record of the next,
which never mutates its input. A step also gets the IRI of the subject
being migrated (`MigrationContext`), for naming new resources beside
it. `migrate(shape, record, { subject })` walks the chain to the latest
version; a gap throws. Tests assert that the chain is contiguous for
every kind, every step is pure, the latest record passes through
untouched, and, with the real shapes, every step's output conforms to
the shape it moves to.

Every step runs on a record read within its kind's bounds
([shapes.md](shapes.md#bounds)), so it never sees more values than they
let through.

A step's output is held to the bound on a term, 16,383 characters, as
every read and write is
([data-model.md](data-model.md#write-discipline)), each term measured
as a write would write it. The text a step writes, the default
description `Flashcards: <title>.`, cuts a title too long for it
short, with an ellipsis after it, so that the description fits. Other
terms a step makes can't be cut short. One is an address it builds
from the subject, such as a deck's distribution or a release's series.
Another is a text it tags, such as an untagged title that format 4
writes in English, with `@en` after it. A deck or release whose
migration gives it one past the bound is read as not fitting its shape
(`migrateWithinBound`), since no write of it would be accepted. A deck
from before format 3 names its authors itself, and a write names their
agents anew, refusing one past the bound. At most its first
`MAX_DECK_METADATA` (100) authors are read, before the step names
their agents, which is all a deck keeps at most
([data-model.md](data-model.md#decks-and-cards)). An author whose node an
earlier deck took is given a longer one. The format update names the
agents of each entry in turn, as its write does, after the entries
before it. It leaves an entry with an agent past the bound as it is,
so that it doesn't keep the others from being brought up to date.

## The pod migration

The format update brings each outdated document up to this app's formats
on its own, where it is, in one write the pod makes whole or not at all.
No document, subject or folder changes its address, so bookmarks and
other apps' links still hold. Nothing outside the instance is written:
no type index registration is added or changed. No copy or backup is
kept. A document that can't be updated now is left as it is, readable,
and the update goes on; run again, it updates what's still outdated
([instanceUpdate.ts](../packages/core/domain/src/instanceUpdate.ts),
`updateInstance` in
[instances.ts](../packages/core/application/src/instances.ts)).

```mermaid
flowchart TD
    accTitle: Updating an instance
    accDescr: Once the learner confirms, the update reads what is outdated and writes one document after another, then says what is done or left.
    open["Instance opened"] --> plan["planMigration<br/>read meta, preferences,<br/>every deck's cards and reviews"]
    plan -->|nothing outdated| quiet["(nothing shown)"]
    plan -->|outdated| notice["Notice: what will change"]
    notice -->|Update…| confirm["Confirm: how the update<br/>keeps the data safe"]
    confirm -->|Start the update| read["1 read: what is outdated now,<br/>planned again"]
    read --> write["2 write, one document after another:<br/>read it, bring its outdated subjects up to date,<br/>write it in one edit, If-Match the read"]
    write -->|written| updated["Updated"]
    write -->|refused or failed| left["Left as it is,<br/>named with why"]
    updated & left -->|the next document| write
    updated & left -->|none left| done["Done; or what is left, and why:<br/>Try again updates only that"]
```

- **One document at a time is enough.** No fact of the update spans
  documents. A step is a pure function of one subject
  (`up(data, { subject })`, [The chain](#the-chain)). A reader brings
  each subject up to date in memory, so any mix of updated and outdated
  documents reads and conforms. Every ordinary write stamps the latest
  format (`recordThing`), so study goes on part-way. The one
  constraint linking subjects, the catalog's DCAT-AP listing of its
  decks as datasets (which outdated entries aren't), holds within the
  catalog document, written in one edit. No order between documents is
  needed, and nothing needs putting back.
- **Plan first, write nothing.** Opening an instance reads the meta
  document, the preferences, and every deck's entry, cards and review
  states, and counts what's outdated. A document still
  at a version the instance's [digest](data-model.md#the-digest) says
  has nothing outdated isn't read again. The result is cached for the
  session per instance.
- **The user decides.** The notice says in two short sentences that some
  data is stored in a newer way, that cards, review history and settings
  stay as they are, and that nothing changes until the update starts.
  It lists what's outdated: the instance record, the catalog, the
  preferences, and each deck with what's outdated in it. The notice
  sits above every screen, so it lists at most `LIST_LIMIT` (50) decks
  ([`bounded`](../packages/ui/src/ui/bounded.ts)) and says how many
  more there are; its button counts them all. What the new
  formats add is folded away, a sentence per kind, without version
  numbers: what the steps after the oldest version found added (`oldestFormat`
  in the plan, the step tables in
  [MigrationNotice.tsx](../packages/ui/src/ui/MigrationNotice.tsx)).
  It says a deck without a description gets one only when a deck entry
  older than deck format 3 is outdated. How the update keeps the data
  safe isn't on the notice: its button opens a confirmation, which
  says:
  - the documents are updated one by one, each where it is, in one
    write the pod makes whole or not at all;
  - where the pod checks this, a write is made only if nothing else
    changed the document since it was read;
  - every document can be read throughout;
  - one that can't be updated now is left as it is, to try again.

  Until **Start the update** is pressed, the app keeps working on the
  old format. A progress bar shows the step and, while it writes, "n of
  N documents".
- **What is outdated is read afresh** (another tab may have updated part
  of it). The update writes, in this order: `meta.ttl` and
  `preferences.ttl` when outdated, each deck's cards and reviews documents when a card or a
  state is outdated, and last `catalog.ttl`, when a deck entry is
  outdated or the catalog is missing. A missing catalog is written as
  the instance's record names it, published by the signed-in user
  ([data-model.md](data-model.md#the-catalog)). A catalog is missing
  only when the document says nothing of its `#catalog`: one that
  doesn't fit its shape, whatever its type, is invalid data, which the
  data check reports, and the update leaves it as it is. A document two
  decks share (another app may point two decks at one) is written for
  each deck in turn.
- **Each document in one conditional write.** The update reads the
  document and brings each subject stored in an older format up to date
  from that read, changing only its version. The write
  is a PATCH of what changed, or one PUT of the whole document when the
  PATCH would be larger than 64 KiB
  ([data-model.md](data-model.md#write-discipline)). Unknown triples
  survive. It carries `If-Match` the version read, so a change made
  elsewhere is never written over (412). It passes the write check, as
  every save does ([validation.md](validation.md)), and the guard
  against newer data (`writtenByNewerApp`, [Versions](#versions)). A
  document brought up to date elsewhere meanwhile isn't written.
- **One that can't be updated now is left as it is**: refused by the pod
  (412) or the write check, holding a newer version's subject, or hit by
  a network or server failure. Its one write wasn't made or was made
  whole, so it's readable either way. It's named with why, the update
  goes on with the next document, and nothing is put back.
- **What it says.** When every document was updated, the app reads
  everything again and says so. Otherwise it lists
  each document left — the instance record, the preferences, the
  catalog of the decks, or a deck's cards or review states — with why,
  and how many it did update. It names at most `LIST_LIMIT` of them and
  says how many more there are. **Try again** plans afresh and writes only
  what's still outdated. Closed, the notice shows what's left.
- **Nothing outside the instance.** The update writes no type index
  registration. The instance's data is reached from its folder
  ([data-model.md](data-model.md#discovery-chain)), so an instance made
  before there were catalogs needs no more than its `sm:Instance`
  registration once updated. Earlier versions also added a
  registration per class of the instance's data once nothing failed;
  those already in a pod are left as they are.
- **A closed tab** part-way leaves an instance that works, and its next
  opening offers the rest. Nothing is noted in the browser.
- **Other tabs, other devices.** Nothing is held while the update runs.
  Every write, the update's and any other, is conditional, so neither
  writes over the other. A document another tab or device changed
  meanwhile is left to the next run.
- **An older app**, in a tab or on a device, reads a subject stamped
  above it with the latest shape it has and, with the guard, doesn't
  write over it. That's so for a document any save wrote too, as both
  stamp their formats, so updating is the user's choice.

On a server that ignores `If-Match` (node-solid-server before 6.1.0), a write can't
be held to the version read. A change another device makes between the
update's read and its write is kept by a PATCH, which changes only the
update's triples (and fails when a triple it deletes is gone). The PUT
of a whole large document undoes it, as any such save there does
(the write discipline in `data-model.md`).

What a server can't apply leaves that document as it was.
node-solid-server's parser knows no SPARQL-style `PREFIX` directive, so
it can't patch a document another app wrote with one. It finds a
decimal only as JavaScript spells it (`2.5` for `2.50`), so a deletion
it refuses for that is sent once more, so spelled.

### Proof on a real server

`npm run test:pod` runs the update against two majors each of the
Community Solid Server and node-solid-server, started by the tests
([testing.md](testing.md#commands)), through the app's own use cases
and Solid adapters, wired as in `createAppUseCases`. It records every
HTTP request as the app attempts it and as it reaches the server
([instanceUpdate.integration.test.ts](../e2e/pod/src/instanceUpdate.integration.test.ts)).
It seeds an old-format instance with another app's triple, an unknown
file and shared access, and checks that:

- each outdated document is written once, in order, held to the version
  it was read at (`If-Match` the ETag of its last read where the server
  enforces it, else right after a read of it). None goes to the type
  index, which is served byte for byte as before. No access control is
  written, and no resource comes or goes;
- the instance is updated, conforms and has nothing left to update, its
  decks and documents at the addresses they had; the other app's triple,
  the unknown file and the access rules are as they were;
- on an instance written by hand, a document whose write fails is served
  byte for byte as before. Its documents have prefixes of their own,
  comments, statements in no order Solid Memo writes, relative IRIs, a
  blank node and another app's decimal with a trailing zero, which a
  server's rewrite wouldn't keep as it is. Every other
  one is updated. The type index is as it was, and the instance reads,
  studies and conforms with the mix. A second run updates what's left,
  and writes nothing else;
- a document another device changed right before its write is refused
  (412) and left as that device left it, the others updated. A second
  run updates it, the change kept (where the server enforces
  `If-Match`);
- a large deck is updated in one PUT, held to the version read;
- a subject a newer version of the app wrote isn't written over;
- a save of a document changed elsewhere since it was read fails (412)
  and keeps the change; read again, it goes through.

On Community Solid Server 6, whose ETags are to the second, the
update's test of a change made "elsewhere" waits for the next second.
On node-solid-server 5, which ignores `If-Match`, the tests of such a
change are skipped. The tests start a Community Solid Server in memory;
`SOLID_SERVER_URL` points them at another server that lets anyone read
and write. `npm test` doesn't run them.

A user journey
([format-update.journey.ts](../e2e/journeys/journeys/format-update.journey.ts))
runs the same update through the notice in the built app, against
Community Solid Server 7. It covers a tab closed part-way, which the pod
tests can't: the next opening offers only the rest.

### The backup

The format update keeps no backup: each document is in a format the
app reads, updated or not. The chain's tests guard against a step that
runs but loses meaning ([The chain](#the-chain)). Every save applies
the same steps with no backup.

Until stable addresses, the format update copied the whole instance
into a sibling folder (`<name>-<uuid>/`), updated the copy, and kept the
original as a backup, which the copy's `meta.ttl` names
(`dcterms:replaces`). Such a backup, or a partial copy a closed tab
left, is now an ordinary folder: the app no longer lists it or offers
to restore it, and the user may delete it by hand. `meta.ttl` keeps
`dcterms:replaces` and `dcterms:modified`, which the app ignores.

## Catching up with the library

A deck imported from the [deck library](deck-library.md) says which
release it came from (`prov:wasDerivedFrom <…/decks/name/vN.ttl>`).
When the library publishes a newer release, the deck page (and a
course's page) offers to bring the copy up to it (`planLibraryUpgrade`
in [domain/libraryUpgrade.ts](../packages/core/domain/src/libraryUpgrade.ts),
shown by
[LibraryUpgradeContainer.tsx](../packages/ui/src/ui/LibraryUpgradeContainer.tsx)).
The Studio lists every copy of an instance, and upgrades several in
turn ([studio.md](studio.md#library-copies)). A copy of a release added
from a link is upgraded to the newest version its creator's catalog
lists, when it can be read
([deck-library.md](deck-library.md#from-a-link)).

The deck list marks a copy the library has a newer release of with
"New release" after its name; its row leads to the deck page and its
offer (`newerRelease` of `useCopies` in
[deckTreeEditor.ts](../packages/ui/src/ui/deckTreeEditor.ts)). The list
tells this from the library's index alone (`libraryCopiesOf`,
`offersNewerRelease` in [library.ts](../packages/core/domain/src/library.ts)),
as the Studio's library copies screen does, and reads no release and
plans no upgrade. So it
marks some copies the deck page offers nothing for. One is a copy whose
newer release changes nothing in it or uses a card format this app
doesn't know. Another is a copy of a release the index doesn't list,
which may be no older than the newest. A copy of a release added from
a link isn't marked: only its creator's catalog would list a newer one.

The plan compares three sets of cards by fragment id: the release the
copy came from, the current release, and the copy. The library's
changes reach only what the user left as the library had it:

| In the releases | In the copy | The upgrade |
|---|---|---|
| Added in the new release | Not there | Adds it (retired, if the release has it retired) |
| Changed | As the old release had it | Changes it |
| Added, changed or removed | Changed by the user | Keeps the user's card, and says so |
| Retired | Anything | Retires it: kept, with its review states, but no longer studied |
| Retired before, in use again | Retired | Brings it back, with the review states it had |
| Removed | As the old release had it | Removes it, and its review states |
| What it is about changed | Its subjects as an older release had them, or none | Writes the release's subjects, the user's content and retirement kept |
| Anything | Removed by the user | Leaves it removed |
| Removed | Not there any more | Nothing to write but dropping the review states left of it; the deck still moves to the release |
| Added, changed, retired, in use again or about other things | Already as the new release has it: content and retirement, or, changed by the user, retirement; or its subjects | Nothing to write, but the deck still moves to the release |

Only the series' cards are compared. Each card a deck takes from a
release names that release (`sm:fromRelease`, vocabulary 1.27): every
card of an import, each card an upgrade writes, and a course's question
as it joins the deck. A card moved or copied in
([studio.md](studio.md#moving-and-copying-cards)) or written by the
user names none. A deck added from a link has releases their creator
writes. In such a deck, a card that names no release is the user's,
whatever ids the releases list. The plan leaves it out: it's never
removed, changed, retired or brought back, and nothing is added at its
id. In a
copy of a series the library's own index lists, a card that names no
release is compared by its id as above: copies made before 1.27 name
none, and those releases are the library's. So a copy from a link made
before 1.27 keeps its cards as they are; its upgrades bring new cards,
and each card they write names the release from then on.

The notice names the cards an upgrade removes and those it retires by
their fronts (`LibraryUpgradeNotice`), so the user sees which cards
leave study before agreeing. Each list shows at most `LIST_LIMIT` (50)
fronts ([`bounded`](../packages/ui/src/ui/bounded.ts)) and says how many
more there are, as a release can hold any number of cards; the sentence
above it counts them all.

Retiring isn't a change of the card's content, so it applies to cards
the user changed too. A library release never removes a card any more:
the build refuses one that drops a card of the release before it. The
removal rows are for releases made before cards could be retired.

A copy more than one release behind is compared with the releases in
between too. A card as one of them has it is the library's, as though
the copy came from that release (an upgrade to it, cut off before it
moved the deck's entry, wrote it). The newer release changes it and
sets its retirement.

A card's distractors are part of its content: a release that changes a
wrong option, its note or their order changes the card. A
[course](courses.md)'s deck (either release is a course) holds only the
cards the learner has answered. Its upgrade adds none, and changes,
retires and restores the cards it holds as above. A card the release
removed that it lacks is no offer. The course's outline (its
chapters, steps and theory) is never copied, but read from the release
the deck names. A release that changes only the outline is an offer of
its own (`LibraryUpgradePlan.outline`, compared by `sameOutline` in
[domain/course.ts](../packages/core/domain/src/course.ts)): it writes no
card and moves the deck to the release. So is a release that changes
only questions the learner hasn't reached
(`LibraryUpgradePlan.unreached`): their content, wrong options,
subjects or retirement. The deck meets them as the release it names
has them.

A card's [text format](vocab.md#text-formats) is part of its content: a
release that only marks a card as Markdown changes it. No text format
and `sm:plainText` compare the same, so a card switched to Markdown and
back is still the library's. One exception: a copy that is as
the old release had it but for lacking the release's text format, as an
app before vocabulary 1.15 imports or writes it, counts as left alone.
That holds here and when the user settles the deck's languages. The
newer release then brings the marker back, whether or not it changes the
card otherwise. A copy that states a format other than the release's,
`sm:plainText` against `sm:markdown` included, was changed by the user
and is kept.

What a card is about (its subjects, `dcterms:subject`, card format 7;
[deck-library.md](deck-library.md#what-a-card-is-about)) is the
library's: the app neither shows nor edits it, and it's no part of the
card's content. A release that changes it gives the copy's card the
release's subjects, whatever the user did to the card's text. A release
that changes nothing else is an offer of its own
(`LibraryUpgradePlan.about`, which the notice words as recording what
the cards are about). Subjects compare as sets. As for the text format,
a copy without subjects, as an app before card format 7 imports or
writes it, takes the release's. A copy with subjects of its own (only
another app could write them) is left as it is. A changed card is
written as the release has it, subjects and all. A card retired or
brought back is written once, with the release's subjects and
retirement.

A new study direction is taken up when the copy is still studied the
old release's way, and the deck's title, description, keywords and
themes each when the copy still has the old release's. A changed
title or description is kept. It gets the languages the release adds
only when it says the same as the release in every language both have,
sharing at least one (so a copy whose English the user retagged still
agrees in the languages left). Keywords compare language by language,
in any order: a copy whose keywords are the old
release's in every language takes the new release's, all languages at
once, and one whose keywords the user changed in any language keeps
them all. Untagged keywords imported from a format-4 release give way
to the new release's tagged ones. The default description the app gave
a deck that had none (`Flashcards: <title>.`) gives way to the
release's description. A copy upgraded before upgrades brought these
texts along gets its own release's languages the same way, once a
session when its page opens (`addReleaseLanguages`); nothing the user
wrote changes. That applies only to a copy of a series the library's
index lists. A release added from a link stays on its creator's server,
which can change it at any time, so a copy of one gets new languages
only from an upgrade the user agrees to. The notice lists
the notes of the releases in between, at most `LIST_LIMIT` (50) of
them, and says how many more there are.

Nothing is offered for a release that isn't newer, uses a card format
this app doesn't know, or would change nothing. A copy already as the
newer release has it (the table's last two rows) is still offered the
release, which moves its entry. That covers cards as the release has
them (`applied`), and a direction, title, description, keywords or
themes already the release's where it changed them (`appliedAbout`).
It covers a copy with no card the release removed (`gone`, unless the
copy is a course's deck).
An upgrade cut off after writing the cards, or the user's own edits,
leave a copy so (guards against a later upgrade taking the newer
release's changes for the user's). A plan made on a copy an upgrade
left half done finishes that upgrade, or takes the copy on to a release
out since ([How an upgrade is applied](#how-an-upgrade-is-applied)).
Review history of every card but the removed ones is kept.

### How an upgrade is applied

An upgrade writes the deck's documents where they are, each in one
write made only if it's still as it was read. The order leaves the
deck readable after each write: its cards, then the review states
of the cards it removes (SM-2's and FSRS-6's, in one write), then its
catalog entry, which says which release the deck is. The entry is
checked before the first write (`checkDeckEntryUpgrade`), so one the
[write check](validation.md#the-write-check) refuses leaves the deck as
it was. The writes of the cards and the review states are made and
checked before the first is sent too (`prepareCardChanges`,
`prepareReviewChanges`). A removed card's state a newer version of the
app wrote refuses the upgrade with nothing written. A later failure
stops it
where it is and puts nothing back; planned again, the upgrade is
offered and finishes
([domain/deckUpgrade.ts](../packages/core/domain/src/deckUpgrade.ts),
`applyLibraryUpgrade` in
[library.ts](../packages/core/application/src/library.ts)). The deck, its
documents and its cards keep their addresses and ids, so the answer log
(statistics count a card by its deck and id) and other apps' links
still name them.

```mermaid
flowchart TD
    accTitle: Upgrading a library deck
    accDescr: The upgrade reads the deck, puts its cards, drops the removed cards' review states and moves the entry to the new release, and an error stops it where it is.
    offer["Notice: what the upgrade changes"] -->|Update to release n| read["1 read: the deck's entry and cards;<br/>the plan again must change the same cards;<br/>the review states, when cards go;<br/>the new entry and both writes checked"]
    read --> cards["2 cards: one PUT of the whole document,<br/>If-Match the read the plan was made from<br/>(none when no card changes)"]
    cards --> reviews["3 reviews: the removed cards' states dropped,<br/>If-Match the read (none when there are none)"]
    reviews --> entry["4 entry: moved to the new release,<br/>with the deck's texts, If-Match the read"]
    entry --> refresh["The page reads everything again at once,<br/>a course's outline and questions included"]
    read & cards & reviews & entry -->|error| stop["Stopped where it is, nothing put back:<br/>the deck readable, still naming the release<br/>it came from; planned again, it finishes"]
```

- **Planned on the deck as read.** The upgrade reads the deck's entry
  and cards again, and plans again. A plan that no longer changes the
  same cards as the one the user agreed to (another device edited one)
  stops it before any write (`deckChangedSinceOffer`). The cards' write
  is held to the read the plan was made from: a cards document changed
  since isn't written (`changedElsewhere`).
- **The cards first**, written whole in one PUT with `If-Match` (a PATCH
  of much text can be cut short, [testing.md](testing.md)). A card the
  release adds is made at the time it's written.
- **Review states change only when they must.** When no removed card
  has review states, the reviews document isn't touched, and reviews
  saved meanwhile on another device land as before. Otherwise it's
  written in place without the removed cards' states, after the cards
  (a state of a removed card is read as no card's). The write is made
  and checked before the cards are written, and sent `If-Match` that
  read; a reviews document changed since (a grade on another device)
  has it made again from a fresh read. A removed card's state a newer
  version of the app wrote refuses the upgrade before anything is
  written.
- **The entry is the last write.** The catalog entry
  (`prov:wasDerivedFrom`) is written once, conditionally, only while it
  says what was read (`sameDeckState`), and moves the deck to the new
  release with the direction, title, description, keywords and themes
  the release changes. A write whose answer was lost is settled by
  reading the entry: when it names the new release, the upgrade is done.
- **A failure stops it where it is.** A write refused (a 412, the write
  check), failed or cut off (a closed tab) leaves what was written, and
  the deck can be studied as it is. The failure says at which step, and
  whether the deck may have changed. It may have if a write was made,
  or if the entry's write lost its answer and the entry can't be read
  again. **Try again** plans again, with the deck as it now is.
- **Planned again, it finishes.** The plan takes what's already as the
  newer release has it for the release's
  ([above](#catching-up-with-the-library)). The cards it wrote are
  `applied`, the cards it removed `gone` (any states left of them
  dropped), and the deck's texts are still to take up. So the upgrade
  is offered again, writes what's left and moves the entry. No card it
  wrote is taken for one the user changed. If a newer release is out by
  then, the deck is offered that one, planned with the release the
  cut-off upgrade was to. The newer one changes the cards it wrote as it
  would its own. A removed card's state a newer version of the app
  wrote is the exception: it refuses the upgrade each time, with
  nothing written, until that newer version applies it.
- **Nothing is kept beside the deck**: no copy, backup or note in the
  browser, and no undoing.
- **Sharing is untouched**: no access control is written.
- **Decks an earlier version moved** to `decks/<deckId>-<uuid>.ttl` and
  `reviews/<deckId>-<uuid>.ttl` are upgraded where they are, found
  through the catalog entry. Documents such an upgrade, cut off, left
  beside the ones the entry names aren't read, and stay until the user
  deletes them.
- **Progress.** The deck page shows every step and a progress bar in
  place of the offer.

On a server that ignores `If-Match` (node-solid-server before 6.1.0), the cards' PUT
can't be held to the plan's read: a card another device edited in
between is written over.

#### Proof of the upgrade on a real server

`npm run test:pod` runs the upgrade against the same servers as the
format update, through the app's own use cases and Solid adapters, with
every request recorded as it reaches the server
([deckUpgrade.integration.test.ts](../e2e/pod/src/deckUpgrade.integration.test.ts)).
It seeds an instance holding a copy of a release, studied, its cards
shared with a friend, and checks that:

- the deck is upgraded where it is, its addresses, review states,
  sharing and another app's triple and subject in its cards document
  kept. Its cards document (in one PUT), its reviews document and its
  entry are written once each, in that order, each held to the version
  it was read at, as for the format update. No access control is written
  and nothing is kept beside the deck. The instance conforms, and
  nothing more is offered;
- on a deck whose cards and review states were written by hand
  (prefixes of their own, a comment, statements in an order the server
  wouldn't write, relative IRIs, another app's blank node):
  - the entry's write failing leaves the deck readable and conforming
    with the new release's cards, still naming the old release; planned
    again, every card it wrote is the release's, and the upgrade
    finishes with the entry alone;
  - with a newer release out by then, it's offered that one, which
    changes the cards it wrote, none taken for the user's, and finishes;
  - a release that only removes a card, cut off the same way, is offered
    again and moves the deck;
  - the review states' write failing leaves them byte for byte as
    before; planned again, the upgrade drops the removed card's state
    and finishes;
  - the cards' write failing leaves both documents byte for byte as they
    were and the entry as it was;
  - the cards' write refused for a change another device made after the
    plan read them (412) leaves them as that device left them (where the
    server enforces `If-Match`);
  - an entry's write made but its answer lost is told done by the entry;
- the keywords the user changed are kept, and a deck an earlier version
  moved to documents of its own is upgraded where they are.

## Adding data without a format version

No kind of data gets a further format version: an app refuses to save
over a format newer than its own, so each new format shut every earlier
version of the app out of what a later one saved
([releasing.md](releasing.md#what-never-changes)). The formats in the
table above are the ones every later version writes, and the steps
between them stay, for pods an older version wrote.
[formats.api.test.ts](../packages/core/domain/src/shapes/migrations/formats.api.test.ts)
fails when a format rises, and `npm run check:breaking` fails on the
line that would go from `semver-public-api-declaration/frozen/formats.txt`, whatever the commit
says.

Data added later goes one of the four ways of the
[versioning policy](vocab.md#versioning-policy):

1. **A term outside every shape.** Add the term to the
   [vocabulary](vocab.md#adding-a-term), and to the small shape of the
   terms beside the kind's record, `<#terms>` in
   `ns/bounds/<kind>.ttl`, with its bounds
   ([shapes.md](shapes.md#bounds)). Read it with `readTerms` and write
   it in the subject's mapper, beside the record, as
   [deckMapper.ts](../packages/adapters/solid/src/mappers/deckMapper.ts) does
   for `sm:deckCardLanguage`. A missing value means the default, and
   it needs no migration.
2. **A new class.** Write `ns/shapes/<class>/v1.ttl` and run
   `npm run generate`: the record type, the descriptor and its entry in
   `LATEST_VERSION` appear, at format 1. Add fixtures under
   `packages/lib/vocab/fixtures/<class>/v1/`, and the class to the
   [shapes' table](shapes.md#version-by-version).
3. **A new scheduler's review state**: a shape of its own, as the
   second way, with `sm:scheduler` fixed to the new concept
   ([shapes.md](shapes.md)).
4. **A new choice in a closed list**: the first way, with the owned
   term left at a value older versions accept.

Whichever way, an older version of the app keeps running on the same
pod, as it is: check what it does with the new data when it edits,
copies, exports or removes the subject beside it.
