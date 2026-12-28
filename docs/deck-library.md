# Deck library

The deck library is the set of ready-made decks and courses anyone can
copy into their own instance: this repository's [`decks/`](../decks/)
folder, published with the site, next to the app
([deployment.md](deployment.md)), at `https://solid-memo.com/decks/`.
This page covers writing, checking and publishing a deck version, and
how the app lists, imports and adds one from a link. The library is a
[DCAT](https://www.w3.org/TR/vocab-dcat-3/) `dcat:Catalog` conforming to
[DCAT-AP](validation.md#profiles-dcat-ap-and-skos): each deck a
`dcat:DatasetSeries` of its versions, each version a `dcat:Dataset` with
its cards and a Turtle `dcat:Distribution`.

| Path under `decks/` | IRI | What |
|---|---|---|
| `index.ttl` | `https://solid-memo.com/decks/index.ttl` | The catalog the app lists, made from the versions and never committed ([The index](#the-index)): each deck a series (`index.ttl#<name>`), its current version in full but for its cards, how it was made and any email, the publisher `index.ttl#solid-memo`, and the [course for newcomers](#courses). |
| `<name>/v<N>.ttl` | `https://solid-memo.com/decks/<name>/v<N>.ttl` | Version `N` of a deck, frozen once published; its cards are fragments of it (`…/v1.ttl#sweden`). |

Nothing else is in `decks/` (no lock file, sources or scripts). A
deck's name is lower-case letters, digits and dashes, and its versions
run `v1.ttl`, `v2.ttl`, … without gaps. Every IRI ends in `.ttl`, as
the vocabulary's and the shapes' do: GitHub Pages serves a `.ttl` file
as `text/turtle` but negotiates no content, so an address without the
extension is a 404. Each file states its own address as its `@base`.

```mermaid
flowchart LR
    accTitle: Publishing a deck version
    accDescr: A new version is copied from the frozen one and checked with npm run library:check; the site's build makes the index from the versions and deploys both.
    prev["decks/name/vN.ttl<br/>(published, frozen)"] -->|copy, edit| next["decks/name/vN+1.ttl"]
    next -->|"npm run library:check<br/>-- --base ref"| ok["valid, nothing<br/>published changed"]
    ok -->|"build: npm run library:index"| idx["decks/index.ttl<br/>dcat:Catalog"]
    ok & idx -->|deploy| site["solid-memo.com/decks/…"]
```

## The index

`decks/index.ttl` is made from the versions whenever it's needed, and
git ignores it (`/decks/index.ttl` in `.gitignore`). `buildIndex` in
[deckLibrary.ts](../packages/adapters/shacl/node/deckLibrary.ts) makes
it, and its tests hold what it makes. `npm run library:index`, the
Turbo task `@solid-memo/shacl#library:index`, writes it for what reads
it from the file:

- the site's build and its dev server (`npm run build`, `npm run dev`),
  which publish it at its address beside the versions;
- every package's tests (Turbo's `test`, `test:growth` and
  `test:roundtrip` tasks wait for it), `npm run test:unit` and
  `npm run test:watch`, and the pod tests (`npm run test:pod`);
- the pod exchange (`npm run check:exchange`): `solid`'s `exchange`
  script makes it in each checkout it runs in;
- the pySHACL cross-check (`npm run crosscheck`).

Every task whose inputs take `decks/` leaves the index out of them.
`solid`'s unit tests make the index of the decks they read in memory
([testing.md](testing.md#conventions)). A package's own `test:unit` or
`test:watch` script doesn't make it: run `npm run library:index` first.
A pull request shows only its versions, not what the index says of
them: `npm run library` writes the index to look at.

## A version

A version is one `sm:Deck` and `dcat:Dataset`, the document (`<>`), in
library deck format 5 (`LibraryDeckV5`, [shapes.md](shapes.md)) or,
from vocabulary 1.18, format 6 (`LibraryDeckV6`, the same properties),
with cards as hash-fragment subjects in card format 4, 5, 6 or 7. A
version stays at its published format; a new one is written at format
6, its series and publisher still in the index:

- **Title and description** are language-tagged, one per language, one
  of them English; **keywords** too, several per language. All three
  come in every app language (English, Swedish, Korean, German, Spanish
  and French), so a new app language means a new version of every deck.
  `LIBRARY_LANGUAGES` in
  [`curationRules.ts`](../packages/core/domain/src/release/curationRules.ts)
  takes them from `LOCALES` ([i18n.md](i18n.md)), and
  `npm run library:check` asks them of each deck's newest version
  ([Checks](#checks)). The app shows only the reader's keywords
  ([i18n.md](i18n.md#which-language)). **Topics** are `dcat:theme`s from
  [`ns/vocab/topics.ttl`](../ns/vocab/topics.ttl), and `EDUC`
  (Education, culture and sport) from the EU's
  [data theme table](https://op.europa.eu/en/web/eu-vocabularies/concept-scheme/-/resource?uri=http://publications.europa.eu/resource/authority/data-theme).
  **Languages** are EU authority-table IRIs described in
  [`ns/vocab/external.ttl`](../ns/vocab/external.ttl).
- **Creators** are `foaf:Agent` nodes of the document, with a name and
  no email. **Licenses** are IRIs typed `dcterms:LicenseDocument`, at
  least one per version. **Sources** are `prov:wasDerivedFrom` IRIs,
  each a subject with its title, creator and license.
- **The contact** is the project's issue tracker, not a person's email
  ([Contact](#contact)).
- **The release**: `dcat:version "N"`, `dcterms:issued`, one
  `adms:versionNotes` (a plain string: the shape allows one, untagged),
  `dcat:inSeries` and `dcat:isVersionOf` `<…/decks/index.ttl#<name>>`,
  `dcterms:publisher <…/decks/index.ttl#solid-memo>`, a
  `dcat:distribution <#turtle>` pointing at the file itself, and from
  version 2 `dcat:prev` and `dcat:previousVersion` `<…/<name>/v<N-1>.ttl>`.
- **A picture on a card is described** (`sm:frontImageDescription`,
  `sm:backImageDescription`) in English and every other language of the
  card's text, for screen readers. Without one, a screen reader says
  only that there's a picture, and a card whose picture is the question
  can't be studied without sight. It says what a sighted learner sees
  and never gives the answer away: "Three vertical stripes, green, white
  and red", not the country. `npm run library:check` asks it of each
  deck's newest version. It names at most ten languages a picture
  lacks at a time, and the rest once those are described.
- **A published card is never removed, but retired**: it stays and
  gains `owl:deprecated true` (card format 3 and later). Copies keep it
  and its review history but no longer study it; a later version brings
  it back by leaving the flag out. `sm:cardCount` in the index counts
  the cards in use.
- **Right-to-left text** is tagged like any other (`"كِتَاب"@ar`), with
  no bidi control characters; the app lays it out from its tag
  ([i18n.md](i18n.md#text-in-the-users-languages)). The Arabic decks
  write their Arabic fully voweled and in NFC, which puts a vowel mark
  before a shadda on the same letter, whatever the typed order.

[`decks/greek-alphabet/v1.ttl`](../decks/greek-alphabet/v1.ttl) is a
small, complete example.

## Courses

A version may be a [course](courses.md): a deck taught in chapters of
steps, each card asked as a multiple-choice question. A course adds:

- the extra type `schema:Course` on the release itself, and
  `sm:studyDirection sm:frontToBack`;
- its chapters (`sm:Chapter`, chapter format 1) and steps (`sm:Step`,
  step format 1), subjects of the release beside its cards;
- on each card it asks, `sm:distractor` links to its wrong options,
  `sm:Distractor` subjects (distractor format 1) of the release.

The index leaves the chapters, steps and distractors out, like the
cards, but keeps `schema:Course`, which tells the app a course by the
index alone (`LibraryDeck.isCourse`). The outline is read from the
release when the learner opens the course.
[`decks/solid-fundamentals/v1.ttl`](../decks/solid-fundamentals/v1.ttl)
is the first course, and the first release written in Markdown.

A course's chapters, steps and distractors are never removed, only
retired (`owl:deprecated true`), so learners keep their place.

The index names at most one course for newcomers, as library
configuration, not part of any release:
`<> sm:newcomerCourse <#name>` on the catalog, `<#name>` the series of
a course offered to someone with no decks yet
([courses.md](courses.md#the-course-for-newcomers)). `NEWCOMER_COURSE` in
[deckLibrary.ts](../packages/adapters/shacl/node/deckLibrary.ts) names the deck
(`io.newcomerCourse` in `main`, so its tests can name another);
`undefined` names none, and retires the journey that expects an offer.
No shape owns the term, `CatalogV1` included, and DCAT-AP ignores it.

## Contact

A version's `dcat:contactPoint` is the project's issue tracker, a
`vcard:Kind` node of the document as
[DCAT-AP 3.0.1](https://semiceu.github.io/DCAT-AP/releases/3.0.1/)
describes one. No subject states `foaf:mbox`.

```turtle
@prefix vcard: <http://www.w3.org/2006/vcard/ns#> .

<> dcat:contactPoint <#contact> .

<#contact>
    a vcard:Kind ;
    vcard:hasURL <https://github.com/solid-memo/website/issues> .
```

Versions published before this rule are frozen with the maintainer's
email (`foaf:mbox` on `<#anton-wiklund>`); a deck's next version drops
it. The index never repeats an email: `keptInIndex`
([seriesEntry.ts](../packages/core/domain/src/release/seriesEntry.ts)) leaves
out every `foaf:mbox`, and keeps the current version's contact.
`npm run library:check` checks the contact rule on every version new
since `--base` (`contactProblems`, [Checks](#checks)). `LIBRARY_CONTACT`
in [curationRules.ts](../packages/core/domain/src/release/curationRules.ts)
names the tracker. The Studio's release check for the library asks the
same of a draft (`repoPolicy`,
[studio.md](studio.md#the-release-check)), and its release screen writes
the contact. A release in a pod is the author's own and may name an
email. Mistakes in a release from a link go to its contact's page
([Reporting a mistake](#reporting-a-mistake)).

## Provenance

Each authored deck's version file says how it was made, in
[PROV-O](https://www.w3.org/TR/prov-o/):

- The deck is `prov:wasGeneratedBy <#compilation>`, a `prov:Activity`
  with when it ended, the sources it `prov:used` and
  `prov:wasAssociatedWith <#anton-wiklund>`. Its first comments are the
  attribution, "Compiled by Anton Wiklund with the help of AI."@en and
  "Sammanställd av Anton Wiklund med hjälp av AI."@sv. The others say
  how the cards were selected, researched and checked, and why the deck
  may carry its license.
- The compilation `prov:wasInformedBy` its quality-control rounds,
  `<#review-0>`, `<#review-1>`, …: each a `prov:Activity` whose label
  names what it looked at (sources and licenses, facts, language, …)
  and whose comments give its scope and outcome. Machine checks (SHACL
  and DCAT-AP validators, live Wikidata) are named as such.
- Each source has an `rdfs:comment` quoting the evidence for its
  license, and says whether the deck took content from it or used it
  only to verify facts.

The record condenses the working notes, whose per-card evidence and
queries aren't in the library. Some decks weren't researched card by
card, but generated from one source (such as the Swedish word decks and
network ports) or written directly (such as the capitals). They
describe their sources and licenses, some the command that generated
them, but have no review rounds. The index
leaves out every `rdfs:comment`, and the activities but for the
compilation's type, which DCAT-AP asks for. The app shows the deck's
sources and license on its page; the version file has the rest.

## What a card is about

A card compiled from linked data names the thing it's about as
`dcterms:subject`, by the IRI its source gives it:

```turtle
<#sweden>
    a solid-memo:Card ;
    dcterms:subject <http://www.wikidata.org/entity/Q34> ;
    …
```

A later version can then be remade from the source and checked card by
card, not by labels, which change. New languages can come from the
source's own labels, and the same thing can be found in two decks. A
card about several things names each.

- **The term** `dcterms:subject` has no domain. Not `schema:about`
  (domain a creative work), `owl:sameAs` (the card would *be* the
  thing) or `prov:wasDerivedFrom` (on a pod's deck, the release it came
  from).
- **The IRI** is the thing's, not a page about it: Wikidata's concept
  form, `http://www.wikidata.org/entity/Q34`, not
  `https://www.wikidata.org/wiki/Q34`. It's on one of the namespaces in
  `ABOUT_NAMESPACES` in
  [deckLibrary.ts](../packages/adapters/shacl/node/deckLibrary.ts): Wikidata's,
  the [labor market taxonomy's](#the-taxonomy-deck)
  (`http://data.jobtechdev.se/taxonomy/concept/`) and the Rijksmuseum
  collection's (`https://id.rijksmuseum.nl/`). A deck from another
  source adds its namespace there first; `npm run library:check` names
  any other (`aboutProblems`, [Checks](#checks)).
- **What the source says of the thing** may follow the cards, as the
  thing's own statements: the taxonomy deck states, of a replaced
  concept, `dcterms:isReplacedBy` each concept that replaces it. The
  card's text still says it; the IRIs are for the tools.
- **The index leaves it out**: a card's `dcterms:subject` and what the
  release says of those things, unless it names that thing as a
  source.
- **A learner's copy keeps the subjects** from card format 7 on, which
  names `dcterms:subject`. An import reads it from each card whatever
  format the release states (the taxonomy deck's cards are at format
  4), and writes it on the copy's card, where every edit keeps it. A
  newer release that changes only subjects is offered as an upgrade
  that gives every card the release's subjects, also to a copy imported
  before card format 7, which lost them
  ([migrations.md](migrations.md#catching-up-with-the-library)). What
  the release says of the things isn't copied.
- **The app shows none of it yet**, and never fetches from these
  sources during study. A Studio draft keeps it, like every triple of
  an imported release (the round trip in
  [testing.md](testing.md#strategy-per-layer)).
- **Decks compiled from linked data state their IDs** from their next
  version on: the taxonomy deck by its script, the Wikidata decks (such
  as `famous-paintings` and `capitals-of-the-world`) their QIDs, the
  label decks with their
  [languages from Wikidata](#languages-from-wikidata).

## Publishing a new version

A published version is never edited or removed, only followed by the
next. To change a deck `<name>` whose latest version is `N`:

1. Copy `decks/<name>/v<N>.ttl` to `decks/<name>/v<N+1>.ttl` and edit
   its cards (retire, never delete), texts, sources and provenance.
2. Change its `@base` to its own address
   (`…/<name>/v<N+1>.ttl`) and set
   - `dcat:version "<N+1>"`,
   - `dcat:prev` and `dcat:previousVersion`
     `<https://solid-memo.com/decks/<name>/v<N>.ttl>`,
   - `dcterms:issued` to the release time, and `dcterms:modified` if the
     deck has it,
   - `adms:versionNotes` to what changed, in one string,
   - the [contact](#contact): `dcat:contactPoint <#contact>` and its
     `vcard:Kind` node, and no `foaf:mbox` (remove it from an agent
     copied from a version published before the rule).
3. Run `npm run format:turtle`, then `npm run library`, which validates
   the library and writes `decks/index.ttl`, which git ignores (the new
   version becomes the series' `dcat:last` and current version). Then run
   `npm run library:check -- --base origin/main`, which checks the
   contact of every version new since `origin/main`.
4. Look at it: under `npm run dev`, the library screen lists the working
   tree's new version and offers it to copies of the old one
   ([migrations.md](migrations.md#catching-up-with-the-library)).
5. Commit the new version, as a `feat(decks)` commit
   ([CONTRIBUTING.md](../CONTRIBUTING.md#commit-messages)). The release
   it makes publishes it, and the index the build makes, once deployed
   ([deployment.md](deployment.md)).

A new deck is the same with `decks/<name>/v1.ttl`, without `dcat:prev`
and `dcat:previousVersion`, its notes "First release.". It's listed in
[REUSE.toml](../REUSE.toml) under the license its `dcterms:license`
names, as `"decks/<name>/*.ttl"`; a version that changes the license
moves it to that license's annotation, or names that version alone.
`npm run check:reuse` fails until it agrees
([style.md](style.md#licenses)).

**Text over several lines.** `npm run format:turtle` writes a literal
with a line feed as a long string, `"""…"""` with its language tag,
its lines verbatim and never indented.
A backslash and every control character but a tab or a line feed are
escaped (a carriage return as `\r`), and so is any quote that would end
or run into a delimiter. Every other literal stays on one line.

## The taxonomy deck

The deck of new and changed Swedish occupation names,
[`swedish-labour-market-taxonomy-occupation-names`](../decks/swedish-labour-market-taxonomy-occupation-names/),
is generated: one version per version of the labor market taxonomy of
Arbetsförmedlingen, the Swedish Public Employment Service. Its JobTech
taxonomy API serves the taxonomy under CC0 1.0, as the deck is.
[scripts/taxonomy_deck.py](../scripts/taxonomy_deck.py) makes it, with
Python's standard library alone. Its docstring says which names become
cards, and why, and how it handles the taxonomy's inconsistencies.

The script reads the deck's newest version, `v<N>.ttl`, and writes
`v<N+1>.ttl`, covering every taxonomy version up to the newest (or
`--to`). It carries over, verbatim, what it can't make: the title,
description and keywords in every app language, the creator's name
(never an email), and the review rounds that made those texts, which
inform (`prov:wasInformedBy`) the new `<#generation>`. It keeps every
card, retiring one no rule makes any longer. It writes the rest of
[a new version](#publishing-a-new-version): `dcat:version`,
`dcat:prev` and `dcat:previousVersion`, `dcterms:issued` (`--issued`,
by default today in UTC), the version notes, the publisher, the series,
the [contact](#contact) and the Turtle distribution.

Each card names the taxonomy concepts it's about, as
`dcterms:subject <http://data.jobtechdev.se/taxonomy/concept/<id>>`
([What a card is about](#what-a-card-is-about)): an outdated name the
concepts that had it, a new name the live concepts that have it. After
the cards, a replaced concept is `dcterms:isReplacedBy` the concepts
its card's back names, which keeps their names. A retired card keeps
its published subjects. A run may cover the same taxonomy versions as
`v<N>.ttl` when the script now writes something else of them, and
refuses when the cards would come out the same.

A version's [provenance](#provenance) records the script at the commit
it ran from, with its SHA-256 and the Python and Unicode versions, and
the command line. It records every taxonomy version read, with the query
that fetched it and a checksum of the answer. That command at that
commit remakes it byte for byte. The script refuses to run unless it's
committed and unmodified (`--allow-uncommitted` writes a draft), and
stops when a taxonomy version the deck records no longer matches its
checksum or its publication time. With `--cache-dir`, it reads from
the cache only the versions the deck has checksums of, and fetches the
others. It also stops on a concept id that isn't letters, digits and
underscores, or a publication time that isn't a time: the deck writes
both as they come.

Two options write nothing:

- `--check` prints the newest taxonomy version, the newest one the deck
  covers, whether there's a version to add, and the deck version that
  would hold it, as `key=value` lines.
- `--verify` remakes the cards of the deck's newest
  version from the taxonomy versions it records, and fails unless they
  come out byte for byte the same.

By hand, from the repository root on an up-to-date `main`:

```sh
python3 scripts/taxonomy_deck.py --verify --cache-dir ~/.cache/taxonomy
python3 scripts/taxonomy_deck.py --cache-dir ~/.cache/taxonomy
npm run format:turtle
npm run library
npm run library:check -- --base origin/main
```

The script prints what it included, left out and adjusted, and the
version notes. The version goes in a `feat(decks)` commit
naming its issue
([CONTRIBUTING.md](../CONTRIBUTING.md#commit-messages)).

The [Taxonomy workflow](../.github/workflows/taxonomy.yml) does this
every Monday, and by hand (Actions › Taxonomy › Run workflow):

- Its `check` job runs `--check`, with the runner reading no workflow
  commands while it runs, as in the `update` job.
- For a taxonomy version the deck lacks, its `update` job runs
  `--verify`, makes the next version, and checks it as CI's `library`
  and `crosscheck` jobs do. It holds no secret, and its token only
  reads. It fails if anything in `decks/` changed but the new version.
  It hands that file and the version notes to the
  `publish` job as an artifact of the run. The steps that run the script,
  and those that format and check the new version, print the taxonomy's
  names, so they stop the runner from reading workflow commands while
  they run, with a token that's new on every run.
- The `publish` job takes that artifact from its own run, and refuses
  it if it holds any other file. It refuses notes that aren't one line
  as the script writes it, or that hold an issue reference, an address,
  a mention or the word "breaking", which GitHub or semantic-release
  would act on. It then opens the issue "Taxonomy
  version N is out" (label `deck`), unless one is open already.
- It pushes a commit to the branch `taxonomy-deck` whose `Closes:`
  lines close that issue and those of earlier taxonomy versions still
  open, and opens a pull request from it, or updates the open one.
  Only a pull request from this repository's own branch counts, in
  this step and the `check` job; a fork's branch of the same name
  doesn't.
- An open pull request for the newest taxonomy version is left alone
  until a maintainer merges it, or closes it to have it remade; nothing
  merges it automatically. Once merged through the merge queue
  ([testing.md](testing.md#the-merge-queue)), the next release
  publishes the version.
- When a job fails, the `failed` job opens the issue "The weekly
  taxonomy deck update failed", or comments on the one open, with a link
  to the run.

### The taxonomy app

The `publish` job pushes and opens the pull request with the token of a
GitHub App, which starts workflows as a person's does. The workflow's
own token starts none, so CI and `ci-ok` would never run, blocking the
merge. Only this workflow can use it: the App's private key is a secret
of the `labour-market-deck` environment, which allows only `main`, as
the [deploy key](releasing.md#the-deploy-key)'s environment does.

A maintainer sets it up once:

1. Make a GitHub App owned by the `solid-memo` organization
   (Organization settings › Developer settings › GitHub Apps › New
   GitHub App), named `solid-memo-labour-market-deck`, with no webhook
   ("Active" unchecked). Give it only the repository permissions
   Contents, Issues and Pull requests, each "Read and write" (Metadata
   "Read" comes with them).
2. Install it on `solid-memo/website` alone ("Only select
   repositories").
3. Generate a private key in the App's settings.
4. Make the environment `labour-market-deck` (Settings › Environments
   › New environment), or open it if a run made it (GitHub makes it,
   with no rule, when a job first names it). Under "Deployment branches
   and tags", choose "Selected branches and tags" and add only the
   branch `main`. Add the App's client ID as environment variable
   `LABOUR_MARKET_DECK_CLIENT_ID` and the private key as environment
   secret `LABOUR_MARKET_DECK_PRIVATE_KEY`, then delete the key's file.
   Leave no repository variable or secret of either name: a job whose
   environment lacks one reads the repository's.

GitHub hands a job its environment's secrets when the job starts, so
any code the job runs could read the key, however late the token is
made. The `publish` job runs only `git`, `gh`, the runner's own tools
and pinned actions. It installs no package and runs no script of the
repository; everything installed runs in the `update` job, which holds
no secret. The token lasts an hour. The App needs no bypass of the
ruleset on `main`; it pushes only `taxonomy-deck`. Until the App is set
up, the `publish` job fails at the token step, and the failure issue
links that run. To change the key, a maintainer generates a new one in
the App's settings, replaces the environment's secret, then deletes
the old key there.

## Languages from Wikidata

Many decks are labels of well-known things (a country and its capital,
an element, a star), with cards in English and Swedish.
[scripts/wikidata_labels.py](../scripts/wikidata_labels.py) makes such
a deck's next version with cards in Korean, German, Spanish and French
too, from Wikidata's labels (written by people, CC0, as the decks
are), with Python's standard library alone. Its docstring says
how in full.

**The mapping** says what each card is about:
`scripts/wikidata-labels/<deck>.json`, one per deck, written once and
checked by a person. It gives each card in use, by fragment id, what
its front and back are made of: a template such as `"{Q224}"` or
`"{Q199471} (AFN)"`, in which `{Q…}` is the item's label. A side built
from more than one part uses a frame written in each language instead,
such as "Highest point of {0}". The script skips a card it can't
make, saying why. A card may refuse a wrong label, such as a species'
former scientific name or another species' name, and goes without that
language until Wikidata mends it. The mapping translates the card
labels ("Capital") too, and gives the next version's description,
which says which languages the cards are in.

**What a card gets.** A card gets a language when every item its sides
name has a label in it. Otherwise it goes without that language, and
the report names the item lacking it. Its labels get the languages its
sides get; its notes stay as they are. English and Swedish text never
changes (some Swedish names follow the Swedish Language Council, some
English names are the author's wording). The report lists where a
card's English or Swedish text differs from what the mapping makes of
Wikidata's labels: often on purpose, but it's how a wrong item shows.
Each card names its items as `dcterms:subject`
([What a card is about](#what-a-card-is-about)).

**Reproducible.** The version's `<#wikidata-labels>` records the
script at the commit that last changed it, with its SHA-256 and the
Python and Unicode versions. It records the mapping by its path and
SHA-256, the command line, and the revision of every item read
(`https://www.wikidata.org/wiki/Special:EntityData/Q224.json?revision=N`).
`--verify` remakes the cards of the newest version the script made,
from the version before it, the mapping and those revisions, and fails
unless they come out byte for byte the same. The script refuses to run
unless it's committed and unmodified (`--allow-uncommitted` writes a
draft), and the mapping is committed with the version it made.

**Polite to Wikidata.** One request at a time, 50 items each, an honest
User-Agent with a contact URL, gzip, and waiting as long as a busy
Wikidata asks, as Wikimedia's
[User-Agent policy](https://foundation.wikimedia.org/wiki/Policy:User-Agent_policy)
and [API etiquette](https://www.mediawiki.org/wiki/API:Etiquette) ask.
The read-only requests send no `maxlag`, which on Wikidata counts the
query service's lag and can refuse every request for hours.
`--cache-dir` keeps the labels of each revision read. `--verify` asks
for an old revision's content only for an item edited since.

A deck's next version, from the repository root on an up-to-date
`main` with the mapping written:

```sh
python3 scripts/wikidata_labels.py --deck capitals-of-the-world --cache-dir ~/.cache/wikidata
npm run format:turtle
npm run library
npm run library:check -- --base origin/main
```

The new version and the mapping go in a `feat(decks)`
commit, as for [any new version](#publishing-a-new-version). A version
made by hand later keeps the cards' text, but the script's next run
writes the four languages afresh, so a wrong label is mended on
Wikidata or in the mapping.

CI never reaches Wikidata. The
[Wikidata workflow](../.github/workflows/wikidata.yml) runs `--verify`
on every deck with a mapping each Tuesday, and by hand (Actions ›
Wikidata › Run workflow). When Wikidata can't be reached, it warns and
passes; when a deck's cards come out otherwise, it fails. The step
stops the runner from reading workflow commands while the script runs,
as the taxonomy's do, and prints the script's warnings once it resumes.
Each warning is one line, with any line break in Wikidata's text
escaped.

## Authoring Markdown

A card, a course step or a chapter may be written in Markdown
([markdown.md](markdown.md)): CommonMark with pipe tables, for code,
tables and lists. Text is plain unless its subject says otherwise, so a release
that says nothing reads as before.

- **The marker.** State `solid-memo:textFormat solid-memo:markdown` on
  each card, step and chapter written in it, and on nothing else
  ([vocab.md](vocab.md#text-formats)). It covers a card's sides, notes
  and labels, and its distractors' text and notes (which carry none); a
  step's theory; and a chapter's description, never its title. A
  picture's description, a deck's title, description and keywords, and
  the version notes are always plain.
- **One marker per subject, not per deck**, and only where text needs
  Markdown, so a card copied alone keeps its meaning.
- **Several lines** are a Turtle long string, `"""…"""@en`, which
  `npm run format:turtle` writes with its lines verbatim and never
  indented, as a code block needs
  ([Publishing a new version](#publishing-a-new-version)).
- **Each language is its own document.** A code block in `@en` text
  stays `@en`. A back that's code alone may be untagged or `@zxx`; its
  distractors' text is then tagged the same.
- **A step's theory may be in chunks**, read one at a time, split by a
  top-level thematic break (`---`) with a blank line on each side
  ([courses.md](courses.md#writing-a-course)). Anywhere else a break
  shows as a rule.
- **Plain-text habits read otherwise in Markdown**: `<url>` is raw HTML,
  `&aring;` is "å", `*` and `_` may emphasize, `<ex:title>` is a link.
  Such text is written as code (`` `git clone <url>` ``).
- **A published version is never marked afterward.** The deck's next
  version takes Markdown, and the library upgrade brings the marker to
  the copies
  ([migrations.md](migrations.md#catching-up-with-the-library)).

```turtle
<#q-staged> a solid-memo:Card ;
    solid-memo:formatVersion 5 ;
    solid-memo:textFormat solid-memo:markdown ;
    solid-memo:front "Which Git command shows **staged** changes?"@en ;
    solid-memo:back "`git diff --staged`"@zxx ;
    solid-memo:backNote """Without `--staged`, `git diff` compares the working tree with the index:

| Command | Compares |
|---|---|
| `git diff` | working tree and index |
| `git diff --staged` | index and `HEAD` |"""@en .
```

## Checks

[`packages/adapters/shacl/node/deckLibrary.ts`](../packages/adapters/shacl/node/deckLibrary.ts)
is the three commands. `npm run library:index` writes the
[index](#the-index) and checks only the layout; `npm run library`
writes it too, and `npm run library:check` writes nothing. Those two
check the versions and the index made from them:

- the layout: only `index.ttl` and `<name>/v<N>.ttl`, plain names,
  versions from 1 without gaps;
- each version's metadata against its path: `@base`, the one deck being
  the document itself, `dcat:version`, series, publisher, and
  `dcat:prev` / `dcat:previousVersion` naming the version before (none
  for version 1);
- that each version states at least one `dcterms:license` IRI
  (`noLicense`, in `metadataProblems`,
  [`libraryRules.ts`](../packages/core/domain/src/release/libraryRules.ts)),
  a library rule since the frozen shapes allow a deck without one. It
  holds every version, and the Studio's library check names it too;
- that no version drops a card, chapter, step or distractor of the one
  before, or gives its id to another kind of subject (a step's to a
  chapter);
- that each deck's newest version has a title, a description and
  keywords in every language the app speaks (`languageProblems`, by
  `LIBRARY_LANGUAGES` in
  [`curationRules.ts`](../packages/core/domain/src/release/curationRules.ts)),
  a library rule, as the shapes ask only for English. When the app gains
  a language, every deck fails until a new version adds it. The Studio's
  library check asks the same of a draft (`repoPolicy`);
- that each picture on a card of a deck's newest version is described
  in English and in every other language the card's text is in, by its
  primary subtag (`missingImageDescription`, by `LIBRARY_LANGUAGES`).
  Text in `sv-se` asks a description in `sv`, and untagged text asks
  none. The Studio's library check asks it of a draft too;
- a course's outline, by the [course rules](#course-rules);
- the index's course for newcomers (`newcomerProblems`): at most one, an
  IRI, a deck of the library (one of the catalog's `dcat:dataset`s),
  whose current release is a `schema:Course`. `buildIndex` writes the
  name even when there's no such deck, so a typo in `NEWCOMER_COURSE`
  is reported;
- text in Markdown, by the [Markdown rules](#markdown-rules);
- what each card is about (`aboutProblems`): every `dcterms:subject`
  of a card an IRI on one of `ABOUT_NAMESPACES`
  ([What a card is about](#what-a-card-is-about)), on every version;
- every literal of a version and of the index in Unicode normalization
  form C, composed (`normalizationProblems`). That rules out "é" as "e"
  and a combining accent, or "사람" as five jamo, as from a macOS file
  name or a PDF. The problem names the first character
  that composes differently, by its code points;
- every version and the index against Solid Memo's shapes, DCAT-AP (a
  version with the part of the index it reaches beside it, where its
  series and publisher are) and SKOS, with the reference data.

### Checking each version once

A version's checks read the version, the version before it, whether it
is its deck's newest, and the part of the index it reaches
(`relevantIndexQuads`). That part is the triples its terms lead to,
and those that point at its subjects by a predicate whose objects a
profile checks (`sh:targetObjectsOf`). The profiles follow no path backwards and their
SPARQL constraints are left out, so the DCAT-AP check says the same of
a version over that part as over the whole index. That part changes
only with the version's own deck, though every new deck changes the
index.

So both commands keep each version whose checks passed, by a key of
those inputs and of the code that checks them: every file of `shacl`,
the packages it depends on, `ns/` and `package-lock.json`
([releaseCache.ts](../packages/adapters/shacl/node/releaseCache.ts)).
They check again only the versions whose key is new, and say how many
they didn't. The keys are files in `~/.cache/solid-memo/library-check/`,
one folder for every checkout and worktree. A version that fails is
never kept. Deleting the folder checks every version again, as a run on
CI does, which starts with none. The index's own checks run every time.

### Where the rules live

The rules that read a release's data live in
[`packages/core/domain/src/release/`](../packages/core/domain/src/release/), and
the Studio runs them in the browser too:

| File | What |
|---|---|
| `releaseModel.ts` | A release as plain data: metadata, every card, chapter, step and distractor (retired too), provenance. |
| `problems.ts` | `ReleaseProblem`: a code, a severity, its subject and field, and what it needs to be worded; no text. |
| `libraryRules.ts` | The layout and each version's metadata against its place. |
| `continuityRules.ts` | A version against the one before it. |
| `courseRules.ts` | The [course rules](#course-rules); and what a release needs that its draft may lack (`readinessProblems`), which the Studio's check adds. |
| `markdownFields.ts` | Which fields are Markdown, and by which rule; the check is passed in (the domain reads no Markdown). |
| `curationRules.ts` | A `LibraryPolicy`: what a library asks beyond the data. `repoPolicy` asks title, description and keywords in every app language, each card picture described (`LIBRARY_LANGUAGES`, from `LOCALES`), and the theme `EDUC`; `podPolicy` asks nothing. |
| `seriesEntry.ts` | What the index says of a deck. |
| `releaseCheck.ts` | The Studio's release check: a policy's rules, where a library publishes a release (`libraryReleaseUrl`, `librarySeriesUrl`, used by this command too), and where each problem is fixed. |
| `draftModel.ts` | A Studio draft as a release model, at its own address or another. |

The command builds each release's model from its quads
([`quadsToReleaseModel.ts`](../packages/adapters/shacl/node/quadsToReleaseModel.ts)),
words each problem in English
([`releaseMessages.ts`](../packages/adapters/shacl/node/releaseMessages.ts)), and
checks `@base`, Turtle syntax, the shapes and the profiles. It skips the
curation rules (`LibraryDeckV5` and `LibraryDeckV6` state English and
`EDUC` for this library) and `versionNotNext`: the path fixes each
version, and the metadata check names one other than its path says. A
golden test
([`deckLibrary.golden.test.ts`](../packages/adapters/shacl/node/deckLibrary.golden.test.ts))
keeps what the rules say of published releases with faults put in.

### Course rules

`courseProblems` (`courseRules.ts`) checks what the shapes can't say
about a course, on every version (a plain deck passes):

- A release with chapters or steps is typed `schema:Course`, and a
  course has at least one chapter. It studies `sm:frontToBack`.
- A chapter is part of the release it's in (`schema:isPartOf <>`), and
  a step is part of a chapter of the release.
- Chapters each have their own `schema:position`, and so do the steps of
  one chapter.
- Each card named by `sm:checkedBy` or `sm:reviewQuestion` is a card of
  the release, and not a retired one, except from a retired step or
  chapter, so a card can be retired without editing its step.
- A card is checked by one step at most, or is a chapter's review
  question, never both.
- A card a step or chapter in use asks has text on its back (the right
  option) and at least two distractors in use. Each has text in exactly
  the back's languages: untagged for an untagged back, `zxx` for `zxx`.
  A distractor that lacks some is named once, with the first three it
  lacks and a count of the rest, so a card with many languages and
  options costs no more to check than it takes to read.
- A chapter in use has at least one step in use.
- Every `sm:distractor` link, in any release, names a `sm:Distractor` of
  the release, and no two cards name the same one (a copy writes and
  removes a card's distractors with the card).
- Every card, chapter, step and distractor, in any release, is a
  fragment of the release's document (`<#id>`). The Studio edits and
  checks only those, and the app reads only those as the release's
  parts (`strayParts`).

Retired steps and chapters don't count toward the rules on positions
or on how a card is asked.

### Markdown rules

`markdownProblems` (`markdownFields.ts`, with the markdown package's
check) checks, field by field, the text of every card, step and
chapter that states `sm:textFormat sm:markdown`, by the
[rules for a release](markdown.md#rules-for-a-release), which list each
problem:

- no raw HTML and no pictures;
- no link in a card's `front`, `back`, `frontLabel` or `backLabel`, or
  in a `distractorText`, an autolink included. Elsewhere, only `https:`
  links without a user name or password. Link text that reads as an
  address or host name (any dotted word ending in letters, such as
  "Node.js" or a file name) names the link's own host, give or take a
  `www.`;
- no hidden character in code or a link, and no character reference
  outside code;
- no heading underlined with dashes;
- on a card with distractors, its `back` and each `distractorText` one
  paragraph;
- a step's theory with no empty [chunk](markdown.md#chunks) (a
  top-level thematic break first, last or right after another), and as
  many chunks in each language;
- nothing past the app's [limits](markdown.md#limits): 20,000
  characters, 8 levels of blocks and markup, and a table of 20 columns
  or 2,000 cells.

`npm run library:check` lists at most 20 findings of a text (500 of a
release), then one line, "has N more Markdown problems, not listed",
for the rest: fix those listed, then check again.

It checks too that only a card, a step or a chapter states
`sm:textFormat` (a distractor's text follows its card's, any other
subject's is plain), and only a concept of `sm:TextFormats`. Unmarked
text isn't checked.

None of these is a safety rule: the app shows any text safely
([markdown.md](markdown.md#safety)).

With `-- --base <git ref>`, both commands compare with that commit's
library. A version published there that's gone or differs by a byte
fails, and so does a version not published there that states
`foaf:mbox` or lacks the library's [contact](#contact)
(`contactProblems`); without a base, that rule doesn't run.
`npm run check` runs `library:check` without a base, as a Turbo task of
the shacl package ([turbo.json](../packages/adapters/shacl/turbo.json)), cached
until a file it reads (`ns/`, `decks/`, its packages' code) changes.
CI's `check` job runs `npm run check:ci`, which leaves it to the
`library` job.

CI's `library` job ([ci.yml](../.github/workflows/ci.yml),
[testing.md](testing.md#continuous-integration)) passes a base on
pull requests, in the merge queue and on pushes to the default branch,
not on other branches' pushes, so a pull request's commits are
checked once per push. `ci-ok` waits for it. The base is:

- on a push to the default branch, the commit the push moved it from;
- in the merge queue, the commit of the default branch the queue built
  on ([testing.md](testing.md#the-merge-queue));
- on a pull request, the commit where the change left the default
  branch, so an edit to a published version is caught before merge,
  while an unmerged version can still be fixed.

A branch with no pull request isn't compared: a contributor opens one,
or checks it locally before pushing:

```sh
npm run library:check -- --base origin/main
```

pySHACL checks the index and every version against DCAT-AP again
([validation.md](validation.md#the-ci-cross-check)), and
[libraryReleases.library.test.ts](../packages/adapters/solid/src/libraryReleases.library.test.ts)
reads every version as the app does, its cards and a course's outline
([testing.md](testing.md#strategy-per-layer)).

## Reading it

The app reads the public library with a plain `fetch`, without
logging in.
[appUseCases.ts](../packages/composition/src/appUseCases.ts)
names the index. Under `npm run dev` and `npm start`, the site's own
addresses are read from the local server (`siteFetch`), showing the
working tree's library. `VITE_LIBRARY_INDEX_URL` names
another index at build time ([configuration.md](configuration.md)):

```sh
VITE_LIBRARY_INDEX_URL=https://example.org/decks/index.ttl npm run dev
```

The index is read once a page
([solidDeckLibrary.ts](../packages/adapters/solid/src/solidDeckLibrary.ts)): the
deck list, the upgrade offers, the Studio's update badges and a
release's place share that read and its decks; the index changes only
with a deploy. A failed read isn't kept, so the next one retries. Each
release the index lists is kept the same way. A failed read of any
other release, one from a link, is kept until the page is loaded again
([From a link](#from-a-link)).

A release's cards, chapters, steps and distractors are the subjects of
its own document, the deck's: the one at the address it was read from,
else the one at its canonical address (`@base`). A subject anywhere
else is none of them, whatever its type, and a card's distractor
anywhere else isn't offered
([libraryMapper.ts](../packages/adapters/solid/src/mappers/libraryMapper.ts)).
The deck's address is an `http:` or `https:` URL, and so are its
parts. A release whose deck is at any other IRI is `notADeck`. A
release file the Studio reads with one is `notAReleaseFile`.

The library conforms to [shapes.md](shapes.md)'s
`CatalogV1`, `LibraryDeckSeriesV3`, and `LibraryDeckV5` or
`LibraryDeckV6`, each release to its own format's shape. The app
migrates a format-5 release to format 6 in memory.

The app refuses a release read at the guest's pod, or that states it's
there (`@base`). Nor does it read one that links there by an address
in it: a card's picture or what it's about, its license, a topic, its
series or its contact. Either is `releaseLinksGuestPod`, for an
import, an upgrade and a release from a link alike: a guest's copy of
it couldn't be kept
([guest-mode.md](guest-mode.md#what-comes-from-outside)). Text the
reader reads, such as a card's text or what changed in the release,
may name any address. Before it writes anything, an import checks a
release's license, topics and cards for such a link.

A release's cards and distractors share one set of ids: a copy keeps
them all in one cards document, each at its id. The app refuses a
release in which a card and a distractor have the same id, or two
cards name one distractor (`libraryIdsRepeat`), for an import, an
upgrade and a draft's trial in the Studio alike. A copy also refuses
an upgrade that gives a card the id of a distractor it keeps, or gives
a distractor a card keeps to another card (`idTakenInDeck`). So a new
version never reuses the id of a distractor an earlier version had,
even one it drops: give the new card or distractor an id of its own.

## A release outside the library

From library deck format 6, a release outside `decks/` (one Turtle
document anywhere, such as a release published in a pod) is whole
without an index. Beside the release and its cards, the document then
describes:

- its **series** (the `dcat:inSeries` and `dcat:isVersionOf`): a
  `dcat:DatasetSeries` and `dcat:Dataset` in library deck series format
  3, with its title, description, publisher, first, last, current and
  every version, as the index describes a deck;
- its **publisher**, the `dcterms:publisher` of the release and the
  series: a `foaf:Agent` with its name;
- each **earlier version** the series lists, as a `dcat:Dataset` with
  its title, description and version.

The same shapes check it (`LibraryDeckV6`, `LibraryDeckSeriesV3`,
`AgentV1`), and DCAT-AP accepts it with only the reference data beside
it
([`library-deck/v6/valid`](../packages/lib/vocab/fixtures/library-deck/v6/valid/)
is an example, which `npm run crosscheck` checks too). Nothing in the
data limits who publishes one, and the app reads its content as any
release's (`toLibraryDeckContent`).

Such a release is made from a draft in the creator's pod
([studio.md](studio.md#drafts)), at library deck format 6:

- Every subject of the draft moves to the release's address, its
  `@base`, and its release and change time are set.
- A series the draft starts (its own `<#series>`) is described in it,
  the release its first, last and current version. One an earlier
  release described still is, the release added as last and current,
  when it lists the version the release follows (`dcat:prev`) and is in
  a document in that version's container or in one above it. Any other
  series elsewhere says nothing of the release: what the draft states
  of it is published as it is, without the release as its last or
  current version.
- A series an index describes, as this library's, is left to the index,
  but a next version's draft copies the series, the publisher and the
  earlier versions from the index (`readLinked`, `linkedDescription`).
  It copies only what a release needs: what an index says of a series,
  and a publisher's class and name. Of the earlier versions, it copies
  only those in the release's folder, and the version it follows. A
  release downloaded for `decks/` from a next version carries those
  statements.
- A `decks/` release made a draft and published again comes back as it
  was, but for what publishing sets (a test of its own,
  [testing.md](testing.md#strategy-per-layer)). Imported from a file in
  the Studio, it starts a series of its own instead of the index's,
  and follows no version.

## In the app

```mermaid
flowchart LR
    accTitle: The library in the app
    accDescr: The library screens and the newcomer offer call use cases that read the library with plain fetches and write imported decks to the pod with authenticated requests.
    ui["LibraryContainer / LibraryScreen<br/>#/library?instance=…"] --> uc["listLibraryDecks<br/>importLibraryDeck"]
    page["LibraryDeckContainer / LibraryDeckScreen<br/>#/library-deck?instance=…&deck=&lt;series&gt;"] --> uc
    offer["NewcomerCourseContainer<br/>on an empty deck list"] --> start["listLibraryDecks<br/>startCourse"]
    start --> lib
    start --> repo
    uc --> lib["DeckLibrary port<br/>(solidDeckLibrary.ts)"]
    uc --> repo["DeckRepository.importDeck<br/>(solidDeckRepository.ts)"]
    lib -->|plain fetch| idx["solid-memo.com/decks/index.ttl"]
    lib -->|plain fetch| doc["solid-memo.com/decks/name/vN.ttl"]
    repo -->|authenticated| pod["catalog.ttl + decks/deck-id.ttl"]
```

- `toLibraryDecks`
  ([libraryMapper.ts](../packages/adapters/solid/src/mappers/libraryMapper.ts))
  reads the catalog's datasets, each series' current release and its
  releases, through the `LibraryDeckSeriesV3` and `LibraryDeckV6`
  shapes (older formats migrated in memory), and leaves out a series or
  release that doesn't fit its shape. It shows the English title and
  description and keeps the other languages, which an import copies as
  they are (every tag, nothing guessed or added); a format-4 release's
  untagged keywords stay untagged. Creators come from the index's
  agents. An import writes the copy at the latest formats (deck format
  6, card format 7), whatever the release's.
- The library screen lists each deck's name, card count and card
  languages, with a checkbox. A **topic** filter's checkboxes are the
  decks' topics, a broader one finding the narrower ("Languages" finds
  the Swedish decks). A **card languages** filter shows a deck whose
  cards are in every language checked. A **search** covers names,
  descriptions and keywords, in every language (`filterLibraryDecks` in
  [domain/library.ts](../packages/core/domain/src/library.ts)). Filters and
  search are kept until a reload.
- A deck's card languages are its current release's `dcterms:language`
  (`LibraryDeck.languages`), read by `toLibraryDecks` from the index and
  by `toStandaloneLibraryDeck` from a release from a link, never from
  the cards. They're EU language-table IRIs in the release's order, or
  none (the shape doesn't ask for them). Each is named in the app's
  language with `Intl.DisplayNames` through its tag ("KOR" is "ko");
  `languageTagOf` in
  [domain/euLanguages.ts](../packages/core/domain/src/euLanguages.ts) tags
  each language `EU_LANGUAGES` lists and drops any other. The row, the
  deck's page and its preview name them. The search ignores case and
  compares query and text composed (NFC), so "사람" or "é" pasted
  decomposed (NFD), as from macOS file names or PDFs, still matches.
  Arabic is compared without its vowel marks, so "كتاب" finds "كِتَاب"
  (`matchesQuery` in
  [domain/search.ts](../packages/core/domain/src/search.ts), `arabicFolded`
  in [domain/langText.ts](../packages/core/domain/src/langText.ts)). The
  Browser's card search ignores every diacritic (`folded`), Arabic's the
  same way.
- A row opens the deck's page: description, topics, keywords in the
  reader's language, the release (version, date, notes), authors,
  license, dates and sources. More than five sources are folded into a
  disclosure, closed, that says how many there are, so a long list
  doesn't push the buttons below it far down. A release may state any
  number of sources, and no shape bounds them, so a listing keeps the
  first `MAX_LISTED_SOURCES` (100), each with its first
  `MAX_DECK_METADATA` (100) authors, and as many of the release's own
  authors. It keeps how many sources the release states, and how
  many authors it and each source name, when that is more than it
  keeps (`boundedSources` and `withBoundedListing` in
  `domain/library.ts`). The page
  draws at most `LIST_LIMIT` (50) sources, and 50 authors of the deck
  or of a source, then says how many more the release states
  ([`bounded`](../packages/ui/src/ui/bounded.ts)). It has an import button,
  "Browse cards" (a read-only, paged list fetched from the release
  document) and "Copy link", which copies a link that names no instance
  ([routing.md](routing.md#a-link-to-a-library-deck)).
- A deck's page is addressed by its **series** (`&deck=…/index.ttl#name`),
  which outlives releases; a release's address still finds it, and a
  deck the library lacks falls back to the library
  ([routing.md](routing.md)).
- `importDeck` copies the current release into the instance with **one
  write of the cards document** (all 243 cards of the capitals deck in a
  single PUT), then one of the catalog. It carries the description,
  authors (as agents), license, topics, keywords and direction. The copy
  names its release with `prov:wasDerivedFrom <…/decks/name/vN.ttl>`
  (`Deck.sourceUrl`). Cards keep their library fragment ids (`#sweden`).
  A release or card in a *newer* format than the app writes is refused,
  not silently stripped.
- An import checks the deck's entry against the catalog as read before
  it writes anything, so an entry the
  [write check](validation.md#the-write-check) refuses leaves no document
  in the pod. A release from a link can pass the library's shapes and
  still be refused here: the entry is also held to DCAT-AP, which knows
  fewer themes. When a write fails after that, the import deletes the
  cards document, which no entry names, unless the entry was written
  after all. If it can't be deleted, the failure says where it is
  (`importDocumentLeft`). If the catalog can't be read to tell whether
  the entry was written, the document stays, as it may be the deck's. The
  failure then says to look for the deck first, and to delete the
  document only if the deck isn't listed (`importOutcomeUnknown`). A
  course starts the same way, and a deck file's import and a guest's deck
  added to an instance end the same way (`finishCutOffImport`). A guest
  can't reach a document, so a guest's text asks nothing of one
  (`guestImportDocumentLeft`, `guestImportOutcomeUnknown`).
- A pod deck whose source is any version of a series is a copy of that
  deck (`isCopyOf`), marked "Already imported"; a second copy is still
  allowed. The marks are worked out once for each read of the pod's
  decks, not on each render, and each deck's release link is parsed
  once (`copiedTest` in
  [libraryCopy.ts](../packages/core/domain/src/libraryCopy.ts)).
- Several decks can be checked and imported at once, one at a time; a
  failure part-way leaves the earlier ones imported and reports the
  error.
- A course is started, not imported (no checkbox, only its page). Its
  copy starts with no cards; a card joins it when its question is
  answered ([courses.md](courses.md)).
- The index's course for newcomers is `LibraryDeck.forNewcomers`
  (flagged only when it's a course), offered under the deck list's
  heading of an instance with no decks and started in one click
  ([courses.md](courses.md#the-course-for-newcomers)).
- For a newer release of an imported deck, the deck's page offers to
  update the copy card by card, keeping the user's changes and review
  history; the deck list says "New release" after the copy's name
  ([migrations.md](migrations.md#catching-up-with-the-library)). Both
  use the index read once a page ([Reading it](#reading-it)).

### From a link

Any readable release, such as a [release outside the
library](#a-release-outside-the-library) in its creator's pod, is added
by its address, whatever its creator, host or series: **Add from a
link**, on the deck list and the library, opens `#/import-url`
([routing.md](routing.md)).

```mermaid
flowchart LR
    accTitle: Importing a release by URL
    accDescr: The import screen reads a release from any host once, validates that read against the shapes, and imports it into the learner's instance.
    ui["ImportUrlContainer / ImportUrlScreen<br/>#/import-url?instance=…&url=…"] --> read["readReleaseFromLink"]
    read --> lib["DeckLibrary.readRelease<br/>(solidDeckLibrary.ts)"]
    lib --> shapes["ShaclShapeValidator.validateDataset<br/>(context library)"]
    ui --> add["importReleaseFromUrl"]
    add --> imp["importLibraryDeck / startCourse"]
    imp -->|the read checked| lib
    lib -->|plain fetch| rel["any host: …/name/vN.ttl"]
    imp -->|authenticated| pod["the learner's instance"]
```

- A copy's card pictures stay hidden until the learner chooses to show
  each host's, for that deck
  ([privacy.md](privacy.md#pictures-on-a-deck-added-by-link)); the
  screen says so. A release of the library's index is never offered as
  the next version of such a copy.
- The learner pastes the link, which must be an http(s) address of a
  document with no fragment (`releaseUrlOf`). It goes into the URL as
  the URL standard writes it (a host in capitals or a default port
  aside), so Back and a bookmark work and copies name a release one way.
- Once the release is shown, **Copy link** copies a link to it for
  anyone, `#/try?url=…`, that names no instance: someone not logged in
  opens it as a guest, ready to add
  ([routing.md](routing.md#a-link-to-a-release)).
- `readReleaseFromLink` reads the document with no index
  (`DeckLibrary.readRelease`, `toStandaloneLibraryDeck` in
  [libraryMapper.ts](../packages/adapters/solid/src/mappers/libraryMapper.ts)):
  its deck, its cards counted, its creators and license, and its series
  with every version the document describes. Format 6 describes the
  series in the release, and a `decks/` release at an older format
  lists only itself. It's read afresh each time.
- The read, its parse and its check run in a worker, off the page
  ([validation.md](validation.md#off-the-page)), so a release that
  takes long to read leaves the tab working. One whose work there
  passes its deadline is refused as too large (`releaseTooLarge`).
- Every release is read under `RELEASE_LIMITS`
  ([readLimits.ts](../packages/adapters/solid-client/src/readLimits.ts)): 32 MiB
  of body, 400,000 triples, and 64 Mi characters in the terms of those
  triples, which a Turtle prefix can make far longer than the body. One
  subject may have no more than 4,096 values for one predicate
  (`MAX_VALUES_PER_PREDICATE`), each copy of a triple counted. The shape
  check goes through one subject's values in one go, so this limit
  bounds how long it holds the page at a stretch. The limits leave a
  wide margin over the largest release in `decks/`, and a test fails
  once a release there reaches a quarter of any limit. A body past
  the limit is canceled as soon as it's past it, or before it's read
  when its `Content-Length` says so. Parsing stops keeping triples at
  the first one past any of the other limits, before any are built
  into a dataset. The text stops being read there too: it's given to
  the parser in parts, and the parser gets no more after it. A
  Turtle text is also refused at the part where it declares its base
  (`@base`, `BASE`) for the 17th time, or where its base can grow past
  512 characters (`writeTurtle`). It's refused there too when a base
  it declares has an empty segment in its path, or a `.` or `..` one
  but in a relative path with no colon. So it is when it declares a
  prefix (`@prefix`, `PREFIX`) for the 4,097th time. So it is at an
  IRI longer than 512 characters, in a triple or a prefix, that's
  relative or may hold a `.` or `..` segment, as written or escaped.
  The parser removes those segments as it resolves such an IRI, in
  time growing with the square of its length, before it makes a triple
  to count. A long absolute IRI with no such segment it keeps as it's
  written. The length bound is the longest of the release's address and the
  absolute bases it declares, with each relative one added on. The
  parser walks the whole base for each relative IRI, base and prefix it
  resolves, and a declaration makes no triple to count. The search
  reads the text as the parser does, past strings, IRIs and comments,
  so a declaration or a bracket quoted in a card's text doesn't count.
  It's refused, too, where it nests more than 64 levels deep in
  collections, blank nodes, annotations or triple terms (`(`, `[`,
  `{|`, `<<`). The parser holds memory for each level it's in, and
  makes the triple that links a level to the one above only once the
  level closes, so levels that never close make no triple to count.
  With the bases and prefixes bounded and the parse stopped at the first limit,
  the time to read or refuse a release grows with its size, not faster. Each case refuses
  the release (`releaseTooLarge`), however the release is read. The
  same limits apply to a creator's catalog read for the release's
  series, to a release the Studio reads,
  opens as a file, or checks against the library's shapes. A release
  file in JSON-LD is held to the same bound on its base: its `@base`
  and `@vocab` are refused (`deckFileUnreadable`) past it, counted with
  the release's own address. Its terms and prefixes are refused past
  their bound or when defined through another term, as a deck file's
  are. So are a keyword given a value the parser reports as an error
  and an RDF-star annotation or triple term
  ([data-model.md](data-model.md#decks-as-files)). A Turtle release
  with a triple term, an annotation or a reifier doesn't parse
  (`releaseUnreadable`), however it's read: the parser reads none, as
  for a deck file, and stops at the first one. The library's
  index, which comes with the site and grows with the library, and the
  documents in the user's storages aren't limited in size. Their bases,
  prefixes and nesting are, as those of every document the app reads into a
  dataset, a folder's listing too; the document's
  own address counts toward a base's length. An
  instance's documents outside the user's storages, in an instance
  they registered on another server too, are read under the same
  limits as a release
  ([boundaries.md](boundaries.md#the-credential-gate)). A deck file has
  limits of its own, in `data-model.md`.
- A release's authors, topics, keywords, title and description go into
  the catalog with the deck. So a release's content keeps no more of
  them, and no more characters of them in all, than a deck keeps
  (`withBoundedMetadata`, in [data-model.md](data-model.md#decks-and-cards)),
  on an import and an upgrade alike. A release with more is still read;
  the rest is left out.
- The headers that describe a resource, `Link` and `WAC-Allow`, are
  bounded on every response the app reads a document, file or access
  control from, a release's or any other
  ([linkHeader.ts](../packages/adapters/solid-client/src/linkHeader.ts)). They
  come before the body, so the limits above never see them, and the
  parsers that read them can take time growing with the square of a
  header's length. A header longer than 8 KiB
  (`MAX_DESCRIBING_HEADER_LENGTH`) is dropped before it's parsed, as
  if the server had sent none; a Solid server's are far shorter.
  Storage discovery (`hasStorageLink` in `solidStorageGateway.ts`)
  reads the `Link` header without a parser, in time linear in its
  length, so it's left unbounded on purpose.
- A release is refused as it's copied, started as a course or upgraded
  to (`cardIdTooLong`) when a card's or a wrong option's id is longer
  than 256 characters (`MAX_CARD_ID_LENGTH` in `deck.ts`). So is a
  course question as its card joins the deck. An answer
  names its card and the option chosen in full, so longer ids would
  make the answer log grow far faster than the answers
  ([data-model.md](data-model.md#the-answer-log)).
- Every document the app reads is refused when one of its terms is
  longer than 16,383 characters (`MAX_TERM_CHARACTERS` in
  `readLimits.ts`): a
  release, a deck file and a document in the user's own storages
  alike. A term counts by the longest name a library keys it by. One
  is its N-Triples form, which the shape check's sets of terms use: an
  IRI in `<>`, and a literal's text in quotes with its language or
  datatype after it. Each `"`, `\`, line feed and carriage return in
  the text counts twice, as N-Triples escapes it. The other is its id
  in the RDF/JS libraries the app reads with: a blank node with `_:`
  before its label, a literal with its direction too. The parser puts
  a prefix of its own before each label it reads, so a label written
  back comes back longer. A write counts a blank node 32 characters
  more for it (`isTermTooLong`). A Turtle read names each blank node
  anew, short, so it never writes back the label it read. A JSON-LD
  read's parser names them anew too, and the read still counts them
  as a write does (`BlankLabels`). V8, the JavaScript engine of Chrome and Edge,
  hashes a longer string by its length alone. A map keyed by many
  such strings of one length then compares each key with every other,
  in time growing with the square of their number. The app, and the
  libraries it reads data with, key their maps by terms, each by one
  of those names. The shape engine's library counts the checks of a
  node against a shape by one string joined from the two, so the app
  counts them by the two terms instead, and turns the library's count
  off. A JSON-LD deck file is refused when any of its strings, an
  object's key among them, is longer than the bound, before it is
  parsed: a key the file's context doesn't map makes no term.
  Some keys are made of several terms or texts: a problem the release
  check names, a link the shape check looks up, a part or a statement
  of a draft, a card's two sides. Each of those is a key of its own in
  a path of them (`PathMap` in `pathKeys.ts`), never one string joined
  from them. A card's side in Markdown is compared by its plain text,
  which can be longer than the text it comes from: a table's cells are
  joined with `" | "`. So each such text is a path of its pieces too
  (`piecesOf`, the same file). An agent's URL is joined from a document
  and an author's name, and a release from before format 3 names its
  agents by those URLs: each is kept as a path of its pieces (`TextMap`,
  the same file). The Studio's graph names a blank node by a number for
  its label in its document (`instanceGraphOf` in `instanceGraph.ts`),
  never by the label joined to the document's address. The guest's pod on
  the device stores a document as N-Triples lines, each joined from three
  terms, so it keys a line by the path of its pieces, each no longer than
  the bound (`TripleLines` in the `solid` package). An answer names its
  card and the wrong option chosen in the deck's cards document as it is
  now (`deckAnswers` in `cardHistory.ts`): an IRI joined from that
  document and a fragment. The answer statistics so count cards and wrong
  options by their fragment ids alone. Merging a guest's answers into a
  deck (`mergedAnswer` in `guest.ts`) joins IRIs the same way, but only
  to write them, and a write refuses a term past the bound. A release
  check moves a draft's IRIs where it is published (`draftReleaseModel`
  in `draftModel.ts`), which can push them past the bound. The model so
  keys each IRI of the release by its fragment (`keyOf`, which
  `provenanceOf` takes too). The shape check refuses a release with a
  moved IRI past the bound (`termTooLong`), as it couldn't be written
  there. The app refuses to write a longer term (`termTooLong`), so
  whatever it writes it can read back. Each read holds a term to the
  bound as it keeps it, so whatever it keeps it can write back. A
  document written before the bound, with a longer text in it, can't be
  read any more: the app shows the read's error and offers no way to
  shorten the text. The longest text in `decks/` is about a third of the
  bound, and a test fails once a term there reaches half of it.
- The same read is checked against the library's shapes, with no login
  sent (`validateDataset(url, dataset, "library")`); the release isn't
  read again for the check. A subject that breaks its shape refuses the
  release (`releaseNotConforming`); warnings don't. A subject with more
  than one class is held to the shape of each, so a second class never
  stands in for the first's shape. A subject of a Solid Memo class only
  a pod holds (`sm:Preferences`, `sm:Palette`) refuses it too. A subject
  in a format version the library's shapes don't have refuses it too, as
  no shape checks it. One newer than the app reads is too new
  (`libraryDeckTooNew`, or `libraryCardTooNew` for a card). One below 1
  doesn't fit its shape (`releaseNotConforming`). The read
  that passes is kept as the release's, so the deck or course imported
  next is that read, the one shown, not a later answer from the
  release's host. A read refused isn't kept.
- That kept read stays until another release is read from a link, which
  then takes its place. A copy's release that the
  library's index doesn't list is checked the same way on its first read
  in each later page session, whatever reads it
  (`withLinkedReleasesChecked` in
  [library.ts](../packages/core/application/src/library.ts)). That covers the
  course screen, a course's summary and statistics, the deck's release,
  its check and a mistake report. A release that
  no longer fits the shapes is refused there (`releaseNotConforming`),
  so nothing of it is shown and no card of it is written to the pod.
  Only a read the library's shapes pass counts as checked, whatever
  else checks it.
- However many decks name releases from a link, reads of those releases
  and their creators' catalogs are bounded together. Four run at a time
  (`createSolidDeckLibrary`), and `listLibraryUpdates` looks up each
  release once, six at a time, whichever copies name it. Each read has
  the read deadlines a pod read has
  ([boundaries.md](boundaries.md#the-pod-fence)): one whose host hasn't
  started to answer within 10 seconds, or whose body stops for longer,
  fails. Each read of a release or a catalog has two minutes in all, its
  body included, or it fails. The
  check of a release read comes after and isn't counted, so a large
  release that takes long to check still passes. Either
  way it fails with `podNoAnswer`, so the learner sees that the server
  didn't answer in time and that trying again may work. A read the
  learner asks for, such as adding the deck again, tries again. The
  screens that read the release, such as Study, Cram, a card's page,
  the card list and the course screen, don't. The first read of the
  release in a page session, whichever screen makes it, is its check
  (`withLinkedReleasesChecked`), and a check that fails is kept for the
  page session, as one that passes is. It answers the screens' reads
  and their retries until a read the learner asks for passes and takes
  its place. When the deck library has let go of a read that passed and
  reads the release again, a failure of that read is kept the same way.
  A slow but honest host fails with `podNoAnswer` too, as a slow pod
  does. A slow read gives up its turn after 30 seconds and goes on.
  Hosts take turns, and a read still waiting for its turn after two
  minutes fails. At most four reads of one host run at once, those
  past their turn too, whatever its port, so a slow host holds no more
  than four of the workers that read releases. The cap is per host:
  many slow hosts may still hold them all, but the library's own
  releases and the Studio's are read in workers apart. A host whose
  reads each take over 30 seconds runs only four at once, so in a long
  lookup on one slow host the later reads may wait their two minutes
  and fail. So a server that answers slowly or
  not at all holds up neither the rest for long nor a screen that waits
  on it with others, such as a course's statistics or the deck's check.
  In one page session, they take in at
  most twice `RELEASE_LIMITS` in total, on top of the limits on each
  read. A document counts once, by its largest read. Reading it again
  comes out of an allowance of its own, twice that total, which is far
  more than looking up and planning a few ordinary copies again takes.
  Past the allowance, reading a document again counts whole. Past the
  total, a read fails (`linkedReadsSpent`) until the page is loaded
  again, as do reads still under way then, each for its own deck. The
  deck list goes on, as do a release's cards and outline when the
  index lists it; reading such a release from its link fails as well, as
  that read doesn't look at the index. The deck list and the Studio's
  Home say so when it happens. Besides the read shown before adding, the
  app keeps a few reads checked for other reasons: 100,000 triples, and
  always the latest. An older one is let go with its cards, and read and
  checked again when they're asked for, so what those cards then are is
  what passes the check then. Its course outline stays, as does what a
  check said of the release.
- A release the index lists comes with the site and isn't checked
  again. To tell which releases those are, each read of a release's
  cards or outline waits for the index, and fails when the index can't
  be read. A copy of a release the index no longer lists is checked as
  one from a link, so one that the current shapes refuse can't be read
  any more.
- Looking up a copy's series (`linkedSeries`) reads only what each
  release says of its version and series, without the check.
  The newer release it finds is checked when its upgrade is planned,
  before any card of it is read.
- The screen shows the release like the library's page, without card
  list or preview, with its host, whether it's a deck or a course, and
  that it isn't the library's. Any link in its text goes
  through `ExternalLink`; once added, its cards and a course's theory
  are shown with Markdown's [safety limits](markdown.md), as any data
  is.
- `importReleaseFromUrl` then imports a deck (`importLibraryDeck`) or
  starts a course (`startCourse`). The copy names its release with
  `prov:wasDerivedFrom <url>`. Nothing is ever written to the release's
  host, only to the learner's instance, checked as every write is.
- A copy whose series the library's index doesn't list is a copy from a
  link (`useCopies` in
  [deckTreeEditor.ts](../packages/ui/src/ui/deckTreeEditor.ts)). The
  deck list says "from \<host>" after its name, and the Studio's Home a
  "From \<host>" badge. A course's deck says it's one (`schema:Course`
  on its catalog entry, [courses.md](courses.md#the-learners-state));
  any other copy's release is read once, to tell a course copied before
  decks said so, and only that answer stays with the list. Which decks
  are copies of the library's is worked out once for each list of decks
  and each read of the index, not on each render, and each deck's release
  link is parsed once
  ([libraryCopy.ts](../packages/core/domain/src/libraryCopy.ts)).
- **Newer versions** of a release from a link may be listed by the
  creator's catalog, which links what its instance published
  (`sm:publishedRelease`, [data-model.md](data-model.md)).
  The lookup stays within the release's own instance. A release's
  address names it: `<instance>releases/<name>/vN.ttl`
  (`releaseInstanceOf` in
  [releasePlace.ts](../packages/core/domain/src/release/releasePlace.ts)).
  `DeckLibrary.publishedBeside` takes the first catalog that links the
  release in the folders above it, nearest first, up to that instance's
  folder, read as anyone reads them. It never climbs above a folder the
  server types a storage (`pim:Storage`) or a Linked Web Storage
  description names as one. A release published in
  another folder names no instance, so no catalog is looked for, and
  whether a newer version is out isn't known. Of the catalog's links,
  it keeps only those at an address a release may have
  (`isPublishedReleaseUrl`, which refuses an empty segment and user
  info), as the user's own catalog does, and only those in that
  catalog's folder. The use cases take a newer release only from the
  copy's instance too (`isReleaseOfSameInstance`), whatever series
  another release claims. Of those links, the app reads only some, and
  never one the copy's release lists. First come those named as the
  copy's release (`…/<name>/vN.ttl`): 16 at most, one at a time, the
  highest version first, until one is a newer release of the same
  series. That one is the copy's upgrade. When none is, it reads four
  of the catalog's other links at most, at once, as a newer version may
  have had to take another name (a draft's place taken). A catalog is
  its creator's to write, so it may link any number of releases, other
  decks of theirs most of all (`listLibraryUpdates`,
  `planLibraryUpgrade`, the Studio's
  [library copies](studio.md#library-copies)). Each copy's lookup reads
  those releases, the copy's own and the catalogs for that copy alone
  (`DeckLibrary.linkedReads`), under one release's limits
  (`RELEASE_LIMITS`) together, the Studio's and the deck page's alike.
  When they're larger than that together before a newer release is
  found, the app stops reading them, and whether a newer version is out
  isn't known: the deck's page doesn't offer an upgrade, and says
  nothing of it. For that, or for a catalog its owner hasn't shared,
  the Studio says it's unknown whether a newer version is out.
- Before an upgrade from a link is planned, the newer release and each
  one in between are read and checked against the library's shapes
  (`checkLinkedRelease`); one that breaks them refuses the upgrade
  (`releaseNotConforming`). The plan is made from those same reads: its
  cards, its notes and the list of releases in between come from the
  newer release as it was checked, not from the series read before. The
  newer release is its creator's to write, so it may list any number of
  releases in between. The app keeps only those at an address a release
  may have (`isPublishedReleaseUrl`, in `toStandaloneLibraryDeck`), as
  with a catalog's links: no empty segment, no user info. It reads the
  newest 16 of them at most, four at once, each once. A card as one
  left out has it counts as the
  user's, and the upgrade keeps it. The copy's own release is checked
  the same way, as its creator can change it after the import.
- A copy's lookup of its series is made once a page load, by the
  copy's release, whatever it finds or however it fails
  (`keptLinkedSeries`). The deck's page, the course screen and the
  Studio share it, and those made at once share one. A plan of an
  upgrade from a link that fails, for what its releases hold or how
  their server answers, is kept for the page load the same way, as a
  failed check is. Their retries then look it up and plan it no more,
  so the creator's server is asked nothing more for it. The offer's
  query isn't run again on focus or as a screen opens. Reading the
  release from its link again (`readReleaseFromLink`), as adding the
  deck again does, looks it up and plans it afresh. A plan that passes
  isn't kept by the use cases: it holds the releases' cards, so a screen
  that plans it again once the query has let it go reads those releases
  again.
- Only the cards the copy took from a release are the series': each
  names that release (`sm:fromRelease`). A card moved or copied in, or
  one the user wrote, names none and is the user's, whatever ids the
  releases list. The upgrade never removes, changes or retires it
  ([migrations.md](migrations.md#catching-up-with-the-library)), and
  answering a course question of that id grades it as it stands
  ([courses.md](courses.md#use-cases-and-ports)). The
  notice names the cards an upgrade removes and those it retires by
  their fronts.
- The newer release and the ones in between are read for that plan
  alone (`DeckLibrary.linkedReads`). Together they're read under one
  release's limits (`RELEASE_LIMITS`), not each under its own, and not
  with those the copy's lookup read. When they're larger than that
  together, the upgrade isn't offered (`linkedReleasesTooLarge`). That
  error names the creator's host, not a release, as each of them may be
  within a release's limits. The deck's page says nothing of it, and
  the Studio says what the release would change couldn't be read. The
  library doesn't keep them once the plan is made, so each plan reads
  them again, the one an upgrade makes as it's applied too. The copy's
  own release is read with them.
- A copy from a link isn't given its release's new title or description
  languages when its page opens (`addReleaseLanguages`,
  [migrations.md](migrations.md)). Its release stays on the creator's
  server, which can change it after the import, so only an upgrade the
  user agrees to writes what a release from a link says.

### Reporting a mistake

**Report a mistake** is under a library card's page, a library deck's
page, a release's page from a link, and each card studied from a copy
that its release has (`ReportMistake` in
[ReportMistake.tsx](../packages/ui/src/ui/ReportMistake.tsx)). A card
the learner added to their copy has no link. The review of a version
checks its form, not its facts ([CONTRIBUTING.md](../CONTRIBUTING.md)),
so these reports find the library's mistakes. `mistakeReportUrl`
([mistakeReport.ts](../packages/core/domain/src/mistakeReport.ts)) builds the
link from the release, the card's fragment and where the release is
reported (`ReportPlace`):

- **A library release** is one the index lists (`reportPlace`), whatever
  [contact](#contact) its version names and however it was reached.
  Its link leads to the deck form (`.github/ISSUE_TEMPLATE/deck.yml`)
  of the site's repository (`VITE_REPO_URL`,
  [configuration.md](configuration.md)), at
  `issues/new?template=deck.yml`, the query filling `deck` with the
  release's address and `details` with the card's
  (`Card: <release>#<id>`) and a line asking what is wrong. GitHub fills
  no dropdown from the query, so "What is it" is left to the learner.
- **A release from a link** leads to the web page its contact names
  (`dcat:contactPoint`'s `vcard:hasURL`, read with the release as
  `LibraryDeckContent.contact`), unfilled. That's the one contact
  point, named or blank, with one web page, as the Studio reads it
  ([studio.md](studio.md#the-releases-metadata-and-provenance)). A
  release with more than one point names no contact, nor does a point
  with more than one `vcard:hasURL` of any scheme, such as a `mailto:`
  beside a web page. The release names this page
  itself, so the link follows it as a release's other links are
  followed (`DataLink`, [Safety](markdown.md#safety)): http(s) with no
  `user@` before the host, and the host shown beside the link. With
  no contact, only an email, or an address that rule refuses, there's no link
  (never the library's tracker).
- **A deck the learner wrote**, with no release, has no link, nor has
  a Studio [trial](studio.md#the-trial) (`createTrialUseCases`).
