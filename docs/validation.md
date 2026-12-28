# Validation

Solid Memo checks that the data it reads from a Pod, and every change
it writes, has the form the app expects. This page says what's checked
and when, and what happens to data that doesn't fit.

Solid Memo checks the data it works on against its [shapes](shapes.md)
and the [DCAT-AP profile](#profiles-dcat-ap-and-skos), in the browser:

- **Every instance is checked when it's opened.** The user's
  [invalid data policy](#the-invalid-data-policy) says what happens to
  data that fails. What another app wrote only gets warnings
  ([below](#data-another-app-wrote)).
- **Every write is checked before it's saved**, so the app never adds
  invalid data to a pod ([write check](#the-write-check)).
- **What doesn't fit is left as it is**: the app writes nothing over
  it, and it's fixed outside the app
  ([data that doesn't fit](#data-that-doesnt-fit)).
- `#/validate?instance=…` shows the full report, linked as "Validate
  this instance" at the bottom of the workspace while developer mode (a
  per-instance [preference](data-model.md#instance-layout)) is on.
- The Studio's [health](studio.md#health) screen shows every user the
  findings for the instance or one deck (`checkDeck`, its
  entry and documents only), beside what else is wrong with a deck.

No shape constrains text in Markdown, and the app shows any text
safely ([markdown.md](markdown.md#safety)). A published library
release is held to `npm run library:check`'s
[Markdown rules](deck-library.md#markdown-rules) on how its text shows.

## Flow

```mermaid
flowchart LR
    accTitle: Validating an instance
    accDescr: The validation screen lists the instance's documents and checks each against its published shape with the SHACL engine.
    ui["ValidationContainer<br/>#/validate"] --> uc["validateInstance"]
    uc --> docs["instanceDocumentUrls<br/>meta, preferences, palettes, catalog,<br/>every deck's cards + reviews,<br/>every draft's documents"]
    docs --> port["ShapeValidator.validateDocument"]
    port --> pod["pod document<br/>(authenticated fetch)"]
    port --> shapes["ns/shapes/&lt;class&gt;/v&lt;N&gt;.ttl<br/>(published with the site)"]
    port --> engine["rdf-validate-shacl<br/>(lazy chunk)"]
```

- `validateInstance` (application) lists the decks and names every
  document the instance may hold, including the
  [answer log](data-model.md#the-answer-log)'s month documents and the
  documents of the [drafts](data-model.md#drafts-and-releases) its
  catalog links. It asks the `ShapeValidator` port about each, naming
  its context (a draft's is `"draft"`, below). `summarize` (domain)
  counts the violations. Nothing is written.
- **Opening an instance** runs `checkInstance`, the same check except:
  - a document still at a version that the instance's
    [digest](data-model.md#the-digest) says conformed, by the same
    rules, is neither downloaded nor checked again
    (`validateDocumentSince`: a 304 is enough), and a conforming
    document gets a receipt;
  - the rules are named by a hash of every shape and vendored profile
    file, computed when the site is built (`siteDefines` in
    `packages/build-tools/src/siteBuild.ts`, used by `apps/web/vite.config.ts`),
    so a site with other shapes checks everything again;
  - the answer log is left out: answers are checked as they're written,
    and in the full check, which the developer report always runs.
- The [format update](migrations.md#the-pod-migration) and a
  [library upgrade](migrations.md#how-an-upgrade-is-applied) go through
  the [write check](#the-write-check): a document that would fail isn't
  written (`dataNotConforming`) and is named with why. The format
  update goes on with the other documents; a library upgrade stops, as
  at any failure. Another app's data never stops a write.
- [shaclShapeValidator.ts](../packages/adapters/solid/src/shaclShapeValidator.ts)
  fetches the document, in a worker ([below](#off-the-page)), and
  converts it to an RDF/JS dataset
  (`toRdfJsDataset`). For every subject, it picks the shapes by class
  and stored version as the mappers do (`pickShapes`), and by the values
  a shape fixes (an FSRS-6 review state's `sm:scheduler`,
  [shapes.md](shapes.md#conventions)). A subject of two classes is read
  as both, so it's held to the shape of each, a standard class's
  (`foaf:Agent`, `dcat:DatasetSeries`) as well as a Solid Memo one's. A
  deck group is the one exception: though a `dcat:Catalog`, it isn't
  checked as the catalog, which is read at its own address. In a
  release, a subject of a Solid Memo class only a pod holds
  (`sm:Preferences`, `sm:Palette`) is in violation (`ReleaseClass`). A
  subject is then:
  - `checked`, with its violations. A subject stamped with a format
    version below 1, which no shape has, is checked too: it's in
    violation (`FormatVersionRange`), as the app reads it as one that
    doesn't fit. So is a subject with a class that has no format of its
    version while another of its classes has one (`FormatVersionClass`);
  - `newer`, a format newer than this app knows, for every one of its
    classes: skipped, reported;
  - `untyped`, no Solid Memo class: listed, to show strays.

  A subject another app wrote is also marked `foreign`, and its results
  are warnings ([below](#data-another-app-wrote)). A deck's document's
  own subject, when all it says is which deck the document is part of
  (`isDeckBackLink` in
  [ownership.ts](../packages/adapters/solid/src/ownership.ts)), is Solid Memo's
  and isn't listed. A document that
  doesn't exist is `missing`, which is normal.
- **Where a deck is** is checked beside its shape, in an instance's
  catalog (`DeckPlace`, `placeViolations` in `shaclShapeValidator.ts`),
  for every subject that has `sm:Deck` among its classes.
  The entry is in violation when it's another document's subject, or
  puts a cards or reviews document at an address no deck's document
  may have
  ([data-model.md](data-model.md#where-an-instances-documents-are)).
  That's one a request or a server would take elsewhere, another
  resource's access control or metadata, or an instance document's.
  Folder and names are free. Such a deck isn't used at
  all, nor set aside: the notice names the problem, and removing the
  entry is all that's offered. A draft's deck isn't held to this.
- **A date the app can't read** is checked beside its shape, wherever
  the subject is: an instance's, a release's or a draft's
  (`DateTimeRange`, `dateViolations` in `shaclShapeValidator.ts`). It's
  an `xsd:dateTime` in one of the shape's date fields that the app reads
  as no date (`readDatetime` in
  [records.ts](../packages/adapters/solid/src/records.ts)). One is past what a
  JavaScript date holds (after 13 September 275760, or before 20 April
  -271821), which SHACL finds valid. Another is longer than 64
  characters, or isn't a date-time from its first character to its
  last: the app reads it as no date before the client's reader sees
  it, since that reader takes much longer on a long literal.
  It's a violation of the subject, with the date as its value. A value
  that's no date-time at all is the shape's to name, and named once.
  The app reads an optional date as absent. A subject that needs the
  date (an answer's time, a review state's reviews, the instance's
  creation) doesn't fit its shape. Either way, the date is fixed
  outside the app. The release check names such a date
  as an error, and a release added from a link, or a copy's upgrade
  from one, that has one is refused. The write check doesn't look for
  it: the app writes no such date, and a subject that has one can
  still be written to.
- **A deck whose documents are unclaimed** is named in the report's
  `unclaimed` (`DeckRepository.unclaimedDocuments`), with their
  addresses: they don't say they're the deck's, and are outside the
  instance's own folder (the same `data-model.md` section). It's no
  violation: nothing is blocked or set aside, and the deck is still
  read and studied from. Those documents aren't checked, under any
  spelling of their address, since they may be anyone's. Each address
  is compared as a server may read it (`documentKeyOf`, the rule a card
  transfer uses, [studio.md](studio.md#moving-and-copying-cards)). On
  a server that keeps two such spellings apart, a document spelled
  like an unclaimed one is then left unchecked too: the check reads
  less, and writes nothing. The unclaimed ones are brought to that
  form once per check, so a catalog of many decks costs one lookup per
  document, not a comparison of every pair. Solid Memo's data check
  and the Studio's Health screen show them (`UnclaimedDecksNotice`) with "These
  are this deck's documents", which claims them once the user confirms
  (`claimDeckDocuments`), for the next check. Above every screen of the
  instance, the notice lists at most `LIST_LIMIT` (50) such decks and
  says how many more there are. A document outside the
  instance's folder, and not in a storage of the user's found to hold
  the instance too (`ReadScope.isInstances`), is named in `outsidePod` too,
  and its deck gets no such button. A check reads a deck's two
  documents at once. It reads those outside the instance's folder
  within one minute in all (`OUTSIDE_READS_MS` in
  [instanceChecks.ts](../packages/core/application/src/instanceChecks.ts)),
  whatever the read is for: to find which are unclaimed, to check
  them, or to read again one with a problem. A catalog may
  name a thousand of them on servers that answer slowly, and every
  deck page waits on the check. The minute runs only while one of
  those reads is under way, so a slow read of the instance's own
  documents takes nothing from it. One not read by then counts as
  unclaimed when the check looks for those, and is unreadable when the
  check checks it. The documents in the instance's folder have no such
  budget.
- **A deck's document that isn't the deck's once read** is left out of
  the report and isn't listed as unclaimed either. That's a release in
  the instance's folder named as a deck's document, or a document there
  that names only other decks. The check doesn't read a document
  in the instance's own folder to list it as unclaimed. It decides this
  (`DeckRepository.isUnclaimedAsRead`) only for a document with
  a problem. A check of an unchanged instance still downloads
  nothing.
- **A document many decks name is checked once**, under any spelling
  of its address (`onceEach` in `instanceChecks.ts`), and reported
  once, under the first spelling. The report names the other spellings
  decks use (`spellings` in `ValidationReport`), so a deck that spells
  it otherwise is still held back or let go by it, and the deck's own
  report shows it under the address the deck names. Its problems are
  counted and listed once, however many decks name it and however they
  spell it. Whether the document is a deck's once read is asked once
  too, for all the decks that name it. What the document says of
  itself is worked out once per read (`documentFactsOf` in
  [deckPlace.ts](../packages/adapters/solid/src/deckPlace.ts)), and each deck's
  standing is then a lookup. A catalog may name one document for a
  thousand decks, each spelling it its own way, and the check's work
  still grows with the decks and the document, not their product.
- **Checks of one instance share what they found** (`sharedCheck` in
  `instanceChecks.ts`): the check run when it's opened, and each deck's
  own check, as every badge on the Studio's Home runs one. A document
  is checked once for them all, and a check of it already under way is
  shared, whatever version the server gives: none, one that can't be
  sent back, or a new one on every read. What was found is read afresh
  when the instance's check is made, as it's opened or its check read
  afresh. A deck's documents and the catalog are read afresh when the
  deck's health is opened or checked again (`forgetDeckCheck`), so a
  change made since, by another app or the user, is then found. That
  read is on condition with the version the document was checked at,
  and an unchanged document's report is reused. A document that
  couldn't be read is kept as such until then too, so the decks naming
  it don't each try again. The instance's check that holds it as
  unreadable is made again when the user comes back to the tab.
  The reads of a deck's
  documents are shared the same way (`sharedReads`), to map its cards
  and to find whether it's unclaimed. A document is read once for the
  decks that name it, in any spelling of its address a request sends
  the same way, and read again when its check is. A spelling that
  percent-encodes a character needing no encoding is another address,
  read on its own, as `onceEach` checks it. A read that fails is kept
  failed until then too, so the decks naming the document don't each
  read it again, and a deck whose cards can't be read shows its cards
  document as unreadable. It's read at its address as a request sends
  it, so what's read is in that spelling for every deck, and a deck
  finds its cards' problems by comparing addresses in that form
  (`cardSpotsOf`). A read's cards are one frozen array for every deck
  naming the document, and the Studio's badges of one instance share
  one text check. The cards that say the same and the Markdown check's findings
  are then worked out once for that array (`deckHealth` in
  `deckHealth.ts`). So are the sides whose language isn't stated, once
  for each release.
  What depends on the deck, which of its documents are unclaimed and
  its own subjects in the catalog, is still worked out for each deck,
  from that one read. A deck's check looks up nothing kept until an
  instance's check started at the same time has forgotten it, whichever
  of them starts first. Only the last instance checked is kept, as the
  Studio checks one instance at a time. `summarize` counts a document's violations
  once, however many reports are made of it. A deck's subjects in the
  catalog are looked up, not searched for: merging a deck's check into
  the instance's leaves the catalog's report as it is when the deck's
  subjects in it are the same.
- The shapes are fetched at their IRIs, under
  `https://solid-memo.com/ns/shapes/` (`SHAPES_BASE`), not bundled:
  they're published with the site, so the browser checks against the
  document CI validated. `siteFetch` in
  [appUseCases.ts](../packages/composition/src/appUseCases.ts) reads
  them from wherever the site is served (for `npm run dev` and
  `npm start`, the repository's `ns/`), once per session.
- The [SHACL](https://www.w3.org/TR/shacl/) engine
  ([engine.ts](../packages/adapters/shacl/src/engine.ts), the only module that
  imports `rdf-validate-shacl`) is a separate chunk, imported
  dynamically when a validation is asked for. It validates one focus
  node against one node shape (`validateNode`), so no `sh:targetClass`
  is needed.
- The engine drops the data's `rdfs:subClassOf` statements before a
  check. The library follows them from a class to its subclasses for
  `sh:class` and `sh:targetClass` without bound, and the data is the
  document checked, which anyone may write. So a node is an instance of
  the classes its `rdf:type` names, and only those. No reference data
  states `rdfs:subClassOf`, and the
  [CI cross-check](#the-ci-cross-check) refuses a document that does.
- The engine reads a node with more than 32 `rdf:type` statements,
  far more than any Solid Memo or DCAT-AP document gives one, as having
  no types. The library goes through all of a node's types each time a
  subject linking to it is checked for its class (`sh:class`). So many
  subjects linking to a node with many types would take time growing
  with the square of the document. The node has one result more, a
  violation on `rdf:type` that says its types weren't read, and a
  subject that asks for its class finds it of none. In a pod,
  DCAT-AP's class result on the linking subject is a warning. The rest
  of the document is checked as usual, and a result about another
  app's node is a warning, as any other.
- The engine checks `xsd:decimal`, `xsd:float` and `xsd:double`
  literals with patterns of its own, which it registers in the
  library's datatype checks (`rdf-validate-datatype`). The library's
  patterns can split a run of digits more than one way, so a literal
  that doesn't match takes time quadratic in its length, and the data
  checked may come from another app or a release's publisher. The
  engine's split a run one way only, so a check takes time linear in a
  literal's length. They take every value of the XSD lexical space
  (`+INF` too) and nothing else, so a value with two signs (`+-1`),
  which the library takes, is refused.
- The engine counts how many times a check has gone over a node with
  one shape by the two terms, a key for each, and stops at 50, as the
  library does. The library counts by one string joined from the node
  and the shape. That string is longer than a term may be when the node
  is about that long ([deck-library.md](deck-library.md)), and V8 hashes
  such a string by its length alone. So many such nodes of one length
  would take time growing with the square of their number. The
  library's own count is turned off.
- A check keeps at most 1,000 results (`MAX_RESULTS_PER_CHECK` in
  [validation.ts](../packages/core/domain/src/validation.ts)): of one
  subject against one shape, and of each node in a check of a whole
  graph against a profile. A constraint on each value, such as
  `sh:datatype`, gives a result for each, and a document may hold any
  number of values, and a constraint such as `sh:closed` gives all of a
  node's results at once. The engine makes no more than the limit of
  each severity of any one node, whatever the constraint, and leaves
  out the rest before they're made. The most severe are kept first, so
  a violation isn't left out for warnings found before it. It doesn't
  run a constraint again on a node whose left-out results are already
  as severe as any it could give. Past the limit, one more result
  (`ResultLimit`) says there are more. It's as severe as the most
  severe of those left out, so a subject with too many violations still
  doesn't conform, and one with only too many warnings still does. In
  a check against a profile, the caller names the violations it
  reports as warnings, such as those on another app's values
  (`Demoted` in `engine.ts`). Those count as warnings toward the
  limit, so however many there are, they leave out only warnings, and
  the `ResultLimit` after them is a warning too. A node's own
  violations past the limit still make it a violation. The
  library's own limit (`maxErrors`) isn't used: it counts only some
  constraints' results, and stops the whole check, every node's, not
  one node's. The places a deck entry names (`DeckPlace`, above) are
  held to the same limit. A subject's results, and a document's
  statements as the check reads them, are gathered one by one, never
  spread into a call, which a large list would overflow.
- One engine per shape document is shared by every document checked
  against it. It runs one check at a time: the library keeps a single
  report per validator, so two documents checked together would mix up
  their results.

## Off the page

The app reads, parses and checks the documents it didn't write in a
[Web Worker](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API),
not in the page:

- a release opened from a link (`#/try?url=…`, Add deck by link) or
  read for a copy's upgrade, and the catalog its creator keeps above it
  (`ReleaseDocuments` in
  [solidDeckLibrary.ts](../packages/adapters/solid/src/solidDeckLibrary.ts));
- a deck file (`DeckArchive.readDeckFile`), a release file, and a
  release read from anywhere for a draft, with the documents it names
  (`ReleaseDraftRepository.parseRelease`, `readRelease`, `readLinked`);
- every document an instance's check reads, in the user's storages
  and in other instances alike, and a draft's release check
  (`ShapeValidator.validateDocument`, `validateDocumentSince`,
  `validateRelease`);
- every document outside the user's storages read to be shown, studied
  or written back: another instance's, one a catalog names on another
  server, read as the user or as no one (`readElsewhere` in
  [datasets.ts](../packages/adapters/solid/src/datasets.ts), `isElsewhere` of
  the credential gate). The worker reads it as `readDocument` does and
  gives its triples, which the page makes into the document's dataset
  in one pass. What the adapters make of it, and write back, is as for
  any other read.

The page sends each one as a job
([offPage.ts](../packages/adapters/solid/src/offPage.ts)): the address or the
text, and what it's read as. The worker runs the adapter's own code
on it ([offPageJobs.ts](../packages/adapters/solid/src/offPageJobs.ts)) and
sends back only what the port gives: the typed result and the check's
report. [offPageAdapters.ts](../packages/adapters/solid/src/offPageAdapters.ts)
is the ports' side in the page, which the composition root wires in
([appUseCases.ts](../packages/composition/src/appUseCases.ts)).

- **Requests stay in the page.** A job asks the page for each request
  it makes, and the page makes it with its own fetch: as the user, or as
  no one, as before. The page sends the answer's body whole. The worker
  never holds the user's login, and refuses a request that would write
  ([offPageServe.ts](../packages/adapters/solid/src/offPageServe.ts)). The page
  refuses one too, and sends only the headers a read needs (`Accept`,
  `If-None-Match`, `If-Modified-Since`, `Range`): a login, a cookie or a
  proof is its own fetch's to add.
- **The read limits hold.** The page reads a body under the limits of
  its read ([readLimits.ts](../packages/adapters/solid-client/src/readLimits.ts)),
  and the worker parses it under them. Before the page sends the body,
  it holds what's left of the limits for the parse in its tally
  (`holdRoom`), and the worker may take only that room. Every budget
  the page's reads share holds across reads off the page at once, as
  it does in the page. That's so for the documents from elsewhere
  (`FOREIGN_READS_BUDGET`, `INSTANCE_READS_TOTAL`), and for releases
  from a link (`LINKED_READS_BUDGET`, and one release's limits for a
  plan's reads together). Room one parse holds is spent for every
  other read until the parse's counts come back. A read under no
  budget has its own limits, which one parse at a time holds, apart
  from what the read counts. Until they settle, a read in the page may
  be refused for a budget while reads off the page hold room they
  don't take, though the budget isn't spent once they're done. The
  budget errs on the side of reading less, never more.
  A parse that would get less than its read's own limits waits while
  others hold room, so it's refused only for what's spent. A job that
  holds room already doesn't wait for itself: its next parse gets
  what's left at once, maybe none. What the parse counts goes back
  into the page's tally before the job's result does, and the room it
  didn't take is given back, also when the job fails or its worker
  ends. A parse past the room a budget left it names that budget, as
  a parse in the page does.
- **A deadline.** A job may work for `OFF_PAGE_DEADLINE_MS` (60
  seconds). The clock stops while it waits for its requests, for room
  in the tally, and for a place to work again. Past it, the
  page ends the worker, and shows the document as too large to read: a
  release as `releaseTooLarge`, a file as `deckFileTooLarge`, a
  document from elsewhere as one past `FOREIGN_LIMITS`. A
  document an instance's check reads is unreadable, and the report says
  the check stopped at its deadline (`documentCheckTooLong`). A worker
  that ends on its own, out of memory say, counts the same. The tab goes
  on working.
- **Workers.** The work is shared among five pools of workers. The
  reads of documents elsewhere have workers of their own, which read no
  shapes. The checks of documents outside the user's storages have
  theirs, which read the pod's shapes. A document in this browser, the
  guest's pod or a Studio trial's, is never elsewhere, and one whose
  place can't be found out is checked in the main pool. The reads of
  releases from a link, and of their catalogs and what they name, have
  theirs too, which read the library's shapes. A fifth pool, which
  reads the library's shapes as well, holds the reads of the library's
  own releases, those the index lists, and of releases for the Studio's
  drafts and what they name. So none of those waits behind reads from
  a link. The main pool does the rest: the user's own checks,
  deck files and release files. In each pool, at most
  `OFF_PAGE_WORKERS` (four) jobs work at once, one per worker, and the
  rest wait their turn. A worker no job needs is kept for 30 seconds,
  with the shapes it has read, then ended.
  A request a job leaves waiting as it ends, a read whose budget ran
  out say, fails in the worker then too, so the next job on it reads
  the document again rather than wait for that read. A wait for the
  budget it leaves ends then as spent.
  In the pools for documents elsewhere and releases, a job waiting for
  its requests doesn't count, so a slow server holds up neither another
  read nor the user's own work. There are at most
  `OFF_PAGE_WORKERS_IN_ALL` (16) workers in each. A job whose requests
  are answered waits for a place before its worker gets the answers.
  A job waiting for its requests still holds its worker. The reads
  from a link of one host hold at most four of them, those past their
  turn too ([deck-library.md](deck-library.md#from-a-link)); that
  bounds one host, not many.
- **The build.** Vite bundles the worker as a module of its own
  ([offPageWorker.ts](../packages/adapters/solid/src/offPageWorker.ts)), with the
  Solid client the page has (`worker` in `apps/web/vite.config.ts`). It's
  served from the site, so the page's Content Security Policy
  (`script-src 'self'`) lets it run.
- **What stays in the page:** the [write check](#the-write-check), and
  the reads of the user's own storages and of a guest's study in this
  browser ([boundaries.md](boundaries.md#documents-the-app-didnt-write)).
- **Tests** run the jobs in their own process, over a `MessageChannel`
  (`src/testing/inProcessWorker.ts` in `solid`), so what goes between
  the page and the worker is copied as a worker's messages are.

## Profiles: DCAT-AP and SKOS

Data is held to two published profiles, vendored verbatim under
[packages/lib/vocab/vendor/README.md](../packages/lib/vocab/vendor/README.md),
pinned by commit and sha256 in `packages/lib/vocab/vendor/manifest.json`
(which a test checks), and published with the site at `/vendor/`:

| Profile | Shapes | Applies to |
|---|---|---|
| `dcat-ap` | [DCAT-AP 3.0.1](https://semiceu.github.io/DCAT-AP/releases/3.0.1/) (SEMIC) | catalogs, decks and deck releases, distributions, agents |
| `skos` | SkoHub `skos.shacl.ttl` + `skos.bestPractice.shacl.ttl`, for [SKOS](https://www.w3.org/TR/skos-reference/) | the concept schemes in `ns/vocab/` |

- [profiles.ts](../packages/adapters/shacl/src/profiles.ts) names each
  profile's files. Their shapes pick their own targets
  (`sh:targetClass`), so a profile checks a whole graph with the
  engine's `validate`, not one subject with `validateNode`.
- The engine is SHACL Core only: `coreOnly` drops the SPARQL-based
  constraints (SkoHub has some) when the shapes are loaded. The CI
  cross-check runs them in full ([below](#the-ci-cross-check)).
- DCAT-AP's class checks (`dcat:theme` must be a `skos:Concept`,
  `dcterms:language` a `dcterms:LinguisticSystem`, …) look for the
  value's type in the data graph. The reference data in
  [ns/vocab/external.ttl](../ns/vocab/external.ttl), the EU
  authority-table entries and media types Solid Memo uses, is loaded
  next to the data. A contributor adds a term there before data uses
  it.
- In the browser, DCAT-AP's class check says nothing on a catalog's
  or deck group's link (`dcat:dataset`, `dcat:catalog`) to a member
  described in another document, in the data check and the
  [write check](#the-write-check) alike (`isMemberElsewhere` in
  [shaclShapeValidator.ts](../packages/adapters/solid/src/shaclShapeValidator.ts)).
  A member of the same document still must be a `dcat:Dataset` or
  `dcat:Catalog`. A member is of the same document when its IRI without
  the fragment is the document's, so the document's own IRI (`<>`)
  counts as one (`isSameDocument` in
  [subjectUrl.ts](../packages/core/domain/src/subjectUrl.ts)). Writing
  the catalog or a deck group goes by the same rule.
- In a pod, DCAT-AP's result about a property Solid Memo doesn't
  write on one of its subjects is a warning, as another app's value
  ([below](#data-another-app-wrote)). So is its class check on a
  value of a property Solid Memo writes, other than a catalog's
  member, unless a write adds that value and it's no blank node.
- In node (`npm run library`, the tests), `validateProfile`
  ([packages/adapters/shacl/node/shacl.ts](../packages/adapters/shacl/node/shacl.ts))
  fails on any violation about a subject of the document, and, for
  Solid Memo's own concept schemes (held to SKOS best practice), on
  warnings (a profile's recommendations).
- Fixtures under `packages/lib/vocab/fixtures/profile/<profile>/{valid,invalid}/`
  pin every property DCAT-AP makes mandatory on the classes Solid Memo
  writes. These are title and description on a catalog, dataset and
  dataset series, a publisher on a catalog, an access URL on a
  distribution, and a name on an agent. They pin the class of
  `dcterms:source`, `dcat:theme` and `dcterms:language` values, and of
  a catalog's or group's members: a deck (`dcat:dataset`) must be a
  `dcat:Dataset` and a group (`dcat:catalog`) a `dcat:Catalog`, so a member the document
  doesn't describe fails.

## The report

Per document, the report gives its URL and status, and per subject
one of these:

- "conforms to deck format 2"
- "deck format 3 is newer than this app knows; skipped"
- "not a Solid Memo subject"
- a subject only DCAT-AP has something to say about (a license, say)
- "written by another app; Solid Memo only warns about it"
- a table of severity, property, message and value (DCAT-AP's results
  marked as such)

The summary line says "All 9 documents conform" or "3 violations
in 2 documents". A subject is checked in its *stored* format, so outdated
but valid data passes. The [format update](migrations.md#the-pod-migration) is separate.

A document can hold any number of subjects, and a report any number of
documents, so the report lists `LIST_LIMIT` (50) subjects and documents
in all at a time ([`usePaged`](../packages/ui/src/ui/bounded.ts)). It
says how many more there are, and shows more on request. A subject can have
any number of results, so each lists at most `LIST_LIMIT` of them.

## The invalid data policy

`checkInstance` runs when an instance is opened (`useDataCheck`, query
`["validation", instance, "opening"]`), and `validateInstance` after a
format update. The developer view's full check is cached apart
(`["validation", instance, "full"]`), so neither report stands in for
the other; refreshing `["validation", instance]` makes both again. What happens when the report doesn't
conform is a preference, `sm:invalidDataPolicy`, a concept of
`sm:InvalidDataPolicies` ([vocab.md](vocab.md#concept-schemes)):

| Policy | What the app does |
|---|---|
| Block the instance (`sm:blockInstance`) | The workspace waits for the check, then shows the Data check notice in place of every screen. Preferences and the validation view stay reachable, so the policy can be changed. |
| Set invalid data aside (`sm:blockSubject`, the default) | A deck whose entry, cards or review states don't conform is set aside (`deckSetAside`): listed as "Set aside", not offered for study, its pages saying so. The deck list still offers to rename, pause and delete it, as each list states (`deckHeld` on `DeckListScreen`); the Studio holds those too ([studio.md](studio.md#groups)). When the catalog or a deck group doesn't conform, the deck list's arrangement is set aside (`arrangementSetAside`): until it's fixed, the list shows every deck but can't be rearranged, nor its groups renamed or deleted, as with a list a [newer version arranged](data-model.md#deck-groups). Any other subject that doesn't conform (a deck's agents or distribution, the catalog's publisher, the preferences, the instance record) sets nothing aside; the write check still refuses a write that leaves it not conforming. Everything else works. The notice names the decks set aside, says when the list can't be rearranged, and reports the rest. |
| Warn only (`sm:warnOnly`) | The notice, and nothing else. |

The notice sits above every screen, so what it lists is bounded. It
names at most `LIST_LIMIT` (50) of the decks set aside and says how many
more there are. It says that the app leaves the data as it is, to be
fixed outside the app. The report's problems are drawn only once the
user opens them (`LazyDetails`): the documents the check couldn't read
and the subjects with results, never the conforming or untyped ones,
paged as in the full report. The Studio's [health](studio.md#health) screen
lists at most 50 of each of its data check's lists too.

- **What fails is gathered once per report**: the screens ask about
  each deck on every render, so the failing subjects and documents,
  and whether the arrangement fails, are read from a report once and
  kept with it. Each deck's answer is then a lookup, however large the
  report.
- **A deck entry or deck group counts only from the catalog**: the deck
  list reads them from the catalog's document, so only a failing
  subject found there sets a deck's entry or the arrangement aside. A
  failing subject found in any other document, whatever its IRI, counts
  only through its own document: it sets aside the deck whose cards or
  reviews document it is in, if any. A deck's own check (`checkDeck`)
  and the Studio's health screen (`deckOfSubjectsIn`) count a subject
  the same way.
- **Preferences that don't fit their shape are kept.** Preferences
  with a value their shape doesn't list, or without one it asks for,
  read as a misfit, not as none (`getPreferences`). So do ones whose
  format version isn't an integer, or that hold a value only a later
  format has: read as the older format, the migration would put the
  defaults in that value's place. The app studies by the defaults
  meanwhile, but no write puts the defaults over them. "Not now" to
  the invitation to FSRS-6 adds only its answer, as the Connected
  screen's choice does
  ([onboarding.md](onboarding.md#skipping-the-connected-screen)), and
  the invitation stays hidden. The write check may refuse that write
  while the stored preferences still don't fit, and nothing is lost
  then. A choice of theme, palette or text size stays on the device.
  The format update leaves them as they are.
  Preferences says they don't fit, and a save or a switch of scheduler
  is refused (`preferencesMisfit`) unless the learner checks "Replace
  the saved preferences" there.
- **The default applies only where no policy is stated**: an instance
  whose preferences were never saved, and preferences format 2, which
  the [step to format 3](migrations.md) gives the default. Format 3 and
  later state a policy. Preferences saved with "Block the instance"
  keep it. In the vocabulary, the default concept's
  definition says "The default.", as `sm:systemTheme`'s does.
- **Until the preferences are read, the workspace waits for the check**
  as under "Block the instance", so a user who chose it never sees data
  before it's checked. Preferences that can't be read leave
  the default.
- **Under "Set invalid data aside", nothing is used before the check
  says what's set aside.** Until then, a deck's pages (its browser,
  study, preferences and course) wait, and the deck list shows but
  can't be rearranged. So no write lands on data the check would set
  aside: a review state a reader drops would be studied as new, and the
  first answer would write over its history.
- **A document the check can't read** (refused, say, or not Turtle,
  past the read's limits, or outside the instance's folder and not
  read within the check's minute) is in the report as unreadable, with why
  (`unreadableDocument` in
  [validation.ts](../packages/core/domain/src/validation.ts)). What it holds
  isn't known, so it counts as one violation, and it holds back what
  it's part of, no more. Under "Set invalid data aside" the decks
  naming it are set aside (the arrangement too, when it's the
  catalog). Under "Block the instance" the instance is blocked.
  The validation view and the Studio's health name it, and why, with
  hidden characters shown as markers, as in a web address. No receipt
  is kept of it, and the app checks again when the user comes back to
  its tab.
- **A check that can't be made** (the shapes unreachable, say) says so
  in a warning. Under "Block the instance" and "Set invalid data
  aside", the app then holds back what it would while the check is
  under way, until a later check is made. The app makes it again when
  the user comes back to its tab. What the check would have found
  isn't known, so nothing is taken as valid. The warning then says
  that choosing "Warn only" in Preferences, which the app always
  reaches, uses the data unchecked, and so does the Studio's line on a
  held screen. Under "Warn only" the warning is all.
- **The Studio holds to the same check and policy** (`useDataCheck` in
  `ui`, which Solid Memo's workspace uses too), as [studio.md](studio.md#data-set-aside) says.
- **What a write waits for is decided in one place**: `holdOf` in the
  domain's `validation.ts`.
  It's given the check's state and what the write is to: the
  instance's own documents, its catalog, a list of decks or one deck.
  It answers why the write waits ("checking", "unchecked", "blocked"
  or "setAside"), or that it may be made. The catalog waits while its
  arrangement is set aside, a list while any of its decks is, and the
  instance alone only while the check is made or blocks it. A screen
  asks `useDataCheck`'s `hold` for its target and doesn't combine the
  parts itself.

### Data another app wrote

A subject is Solid Memo's
when it has a Solid Memo class (`sm:Deck`, `sm:Card`, …), or carries
`sm:formatVersion`, Solid Memo's stamp on every subject it writes.
The catalog (`catalog.ttl#catalog`) is Solid Memo's, and so is
a subject that one of Solid Memo's subjects names as its
`dcterms:creator`, `dcterms:publisher` or `dcat:distribution`
([ownership.ts](../packages/adapters/solid/src/ownership.ts)), even when
another app's rewrite drops its stamp. The catalog, a deck's agents
and its distribution have no Solid Memo class. Such a link counts only
where Solid Memo's shapes write it. In an instance's `catalog.ttl`,
that's a creator or a distribution on a deck, and a publisher on the
catalog or a deck group. In a release or a draft, a document that is
an `sm:Deck`, it's a creator, a distribution or a publisher on the
deck, and a publisher on its series. In a deck's cards or reviews
document, or any other, no such link counts. A subject of a Solid Memo
class counts only the links of that class, whatever other class it
says it has. The subject it names must be of the class the link names,
a `foaf:Agent` or a `dcat:Distribution`, and of no other class a shape
describes. One with more than 32 values of `rdf:type`, more than the
checks read, never counts. Only the `#catalog` of a `catalog.ttl` is
the catalog without its class. Any other subject named that way stays
another app's.

A review state of another scheduler is never Solid Memo's, whatever its
stamp: any value of `sm:scheduler` but the `sm:sm2` and
`sm:fsrs6` IRIs, a literal too. The rule is for review states only. A
subject counts as one when it's typed `sm:ReviewState`, or has no
Solid Memo class at all, and isn't the catalog. A subject with any
other Solid Memo class (`sm:Card`, `sm:Deck`, …), and the catalog, is
read as one whatever `sm:scheduler` it names, so it stays Solid Memo's
and is held to its shape. Another scheduler's state only gets warnings
([data-model.md](data-model.md#decks-and-cards)). An FSRS-6 state,
naming `sm:fsrs6`, is Solid Memo's own: it's checked against FSRS
review state 1, and its violations count as any other.

Any other subject is another app's, marked `foreign`. It's checked
against the shape its class picks (a `foaf:Agent` against `AgentV1`)
and DCAT-AP, but every result about it is a warning. Under every
policy it sets no deck aside, leaves the arrangement as it is and
blocks no instance. The document holding it still conforms, and gets
its [receipt](#flow). Only the developer report shows its results. A subject another app wrote with a
Solid Memo class is held to that class's shape.

The Solid client keeps some IRIs for subjects it hasn't saved yet
([`LOCAL_NODE`](../packages/adapters/inrupt-client/src/linearDataset.ts)), so a
document can't state one as data: its subject would have no URL to
report. A read leaves out any statement that names such an IRI, so
the check, the deck writes and every other reader never see it. The
one exception is the library that makes a release public, which reads
the text of the release's access control itself. Such a statement
still counts toward a read's limits. A patch leaves it in the
document; a write of the whole document drops it. A document that says
nothing else reads as empty, so removing its deck deletes the document,
whereas other foreign data keeps it.

A release in the library, or one added from a link, is wholly its
publisher's: nothing in it is marked `foreign`, a link to a blank-node
member counts as any other link, and every violation in it counts.

Deleting an instance, a deck or a draft removes from each document
only Solid Memo's subjects of that document's kind, conforming or not,
and deletes a document only when it's left empty
([data-model.md](data-model.md#write-discipline)). Another app's
subject, and anything whose owner is unclear, is kept with its
document, which the result names as kept.

A catalog's or deck group's link to another app's member is that
app's data too. The member may be a subject of the same document that
isn't Solid Memo's (a `schema:Dataset`, say, which fails DCAT-AP's
class check), or a blank node (which fails the shape's `sh:nodeKind
sh:IRI`). Either way, the result about the link is a warning, in the
check and the write check alike: the catalog still conforms, the
arrangement stays editable, and writing the catalog whole keeps such
a link. A link to a subject of the document that nothing describes,
the document's own IRI among them, is still the catalog's own problem.

A value another app added to one of Solid Memo's subjects is that
app's data as well. The writer keeps every value of a property the
subject's shape doesn't own, so another app's values survive a save.
DCAT-AP constrains some of those properties, such as
`dcterms:accrualPeriodicity` or a second `dcterms:publisher` on a deck's
entry, or a second `dcterms:type` on an agent that several decks name.
A DCAT-AP result about such a property is a warning, in the check and
the write check alike (`foreignValues` in
[shaclShapeValidator.ts](../packages/adapters/solid/src/shaclShapeValidator.ts)).
The deck isn't set aside, and its entry, its agents and its
distribution can still be saved and upgraded, with the value kept. The
properties Solid Memo writes are the subject's classes, its format
stamp, the fields of the shapes it's read by, and Solid Memo's own
terms (`sm:completedChapter`, say). A result about one of those, or
one with no property, still counts. A subject no shape is read by
keeps every result. However many results another app's values give,
they count as warnings toward the limit on a check's results
(above), so they never add a `ResultLimit` that counts: the report
still shows that one, as a warning. One past the limit of the
subject's own violations still counts.

Another app may also add a value to a property Solid Memo writes,
such as a `dcat:theme` on a deck's entry that the deck's shape takes
but that isn't a `skos:Concept`. The reader reads it back and the
writer writes it again, so a result about it would refuse every write
of the entry. The write check holds each value a write adds to its
class, a theme copied from a release say, so a value in the document
that fails the class check is another app's. So DCAT-AP's class check
on a value of such a property is a warning in the check
(`isClassOfValue`). It's a warning in the write check too, unless the
write adds that value (`addedValues`, from the dataset's recorded
changes). The recorded changes leave out every triple that names a
blank node, so the class check on a blank-node value is a warning in
the write check even when the write adds it. Solid Memo adds values
by IRI or as literals, never as a blank node, so a blank-node value
there is one it kept as it read it. Nothing may describe the value,
the document may describe it as something else, or it may be one of
Solid Memo's subjects in a role it never has. The class check on a
catalog's link to a member of the document that nothing describes
still counts, as above. So does every other DCAT-AP result about a
property Solid Memo writes, such as a second value where DCAT-AP
allows one.

Another app may give a node that a subject of Solid Memo's links
to more `rdf:type` statements than the engine reads, so the engine
checks it as having none. DCAT-AP's class check on a link to such a
node, a catalog's link to a member included, is then a warning in
both checks (`isOverTypedValue`), and the node's own result names the
problem.

## The write check

Every repository write is checked: a deck, its agents and
distribution, the catalog, cards, review states, preferences, a
palette and its color sets, the instance record. Only the subjects the
write touches are checked, so an old problem elsewhere in the document
doesn't block it. They're checked against their shapes, and in a
document with DCAT subjects, against DCAT-AP, where a result about
[another app's value](#data-another-app-wrote) is a warning
(`checkSubjects` in
[shaclShapeValidator.ts](../packages/adapters/solid/src/shaclShapeValidator.ts),
wired into the repositories as `checkWrite` in
[appUseCases.ts](../packages/composition/src/appUseCases.ts)). A write
that wouldn't conform is refused with every problem named, and nothing
is saved.

Every caller names where the write goes (`WriteContext` in
[writeCheck.ts](../packages/adapters/solid/src/writeCheck.ts)), and that picks
the shapes, as `pickShapes` picks them for a read:

- `"pod"`: an instance's documents, checked against the pod's shapes
  and, where they have DCAT subjects, DCAT-AP. Every write the app makes
  is one, except a draft's.
- `"draft"`: a release's draft. Its deck, chapters and steps are checked
  against the draft shapes (`DraftDeckV1`, `DraftChapterV1`,
  `DraftStepV1`, [shapes.md](shapes.md#version-by-version)), which
  don't yet ask what a release needs. Its cards, distractors and agents
  are checked against the shapes every context shares. DCAT-AP isn't
  run: a draft may still lack what a published dataset needs, such as
  a description. Every write
  of a draft is one
  ([solidReleaseDraftRepository.ts](../packages/adapters/solid/src/solidReleaseDraftRepository.ts)),
  and so is the check of a draft's documents.

  The [release check](studio.md#the-release-check) holds the draft to
  all of it before it's published: `validateRelease` checks the
  resulting release, moved to its address, against the library shapes
  (`"library"`), DCAT-AP and SKOS, with a library's index beside it
  for the library's policy. There, DCAT-AP holds the release's
  publisher and series to their class in the index. In a pod, nothing else is read
  ([deck-library.md](deck-library.md#a-release-outside-the-library)),
  so a publisher or series the release doesn't describe fails DCAT-AP's
  class check. The next version of a library release describes them,
  as the index does (`nextVersionDraft`). A subject of two Solid Memo
  classes is held to the shape of each; one of them with no shape at
  the subject's version is named as a subject no shape describes.

A published release is never written.

A release a learner adds [from a link](deck-library.md#from-a-link) is
checked in the `"library"` context
(`validateDataset(url, dataset, "library")`): each subject against its
library shape, no DCAT-AP. The check is of the read the library made
(`DeckLibrary.readRelease`), which no login goes with, and the read that
passes is the one imported. A violation refuses the release; a warning
doesn't. Once the check has found as many violations as a check keeps
(`MAX_RESULTS_PER_CHECK`), counted across all the release's subjects,
it checks no more of them against their shapes, nor lists them, and a
`ResultLimit` says there are more. It still names a subject in a newer
format, which refuses the release as too new instead. The refusal
counts the violations found, not the `ResultLimit`, and names no more
of them than that limit.

An instance's documents are checked whole, since the health screen
lists every problem: those of an instance registered outside the
user's storages too, which the app can't tell apart from the user's
own when it checks a document. Each subject keeps as many results as a
check keeps. A release that conforms is checked whole as well. So the
time a check takes grows with the document, and the limits on what's
read bound it: `RELEASE_LIMITS` for a release, and `FOREIGN_LIMITS` for
a document outside the user's storages. A check never compares each
subject with every other one. It runs in a worker, off the page, so
the page stays responsive while it runs ([Off the page](#off-the-page)).
It still lets other work run every few hundred subjects, and sooner
after subjects with a few thousand values between them, and a check of
the whole document against DCAT-AP keeps the same pace, node by node.
One subject is checked in one go, and those same limits bound its
values for one predicate: no more than 4,096
(`MAX_VALUES_PER_PREDICATE`), in a release and in a document outside
the user's storages alike. Only a deck schedule's due days
(`sm:dueOnDay`) may number up to 65,536 (`MAX_DUE_DAYS`) in a document
outside the user's storages, as a schedule names each day its prompts
fall due, up to a hundred years ahead. A release keeps the lower bound
for them too. So a large document makes the check long, and a check
that runs past its deadline is ended.

## Data that doesn't fit

Solid Memo doesn't repair or remove what a check finds. It leaves such
data as it is and writes no repair over it; only the
[format update](migrations.md#the-pod-migration) rewrites data, from an older format:

- The check names each problem, with its document, in the Data check
  notice, the full report and the Studio's [health](studio.md#health)
  screen.
- The user's [invalid data policy](#the-invalid-data-policy) decides
  what's set aside or blocked meanwhile, and the
  [write check](#the-write-check) still refuses a write that leaves a
  subject not conforming.
- The data is fixed outside the app: by hand, or with a tool made to
  repair data in a pod. A later check, as the instance is opened again
  or on the health screen's "Check again", lets go of what's fixed.

## The CI cross-check

CI checks what Solid Memo publishes again with an independent SHACL
engine, pySHACL (pinned in `scripts/requirements-ci.txt`), which runs
SPARQL-based constraints too.
[scripts/shacl_crosscheck.py](../scripts/shacl_crosscheck.py) holds to
DCAT-AP:

- the [deck library](deck-library.md)'s index and every version;
- the pod catalogs of the deck format 4, 5 (a title in any language)
  and 6 (tagged keywords) and deck group 1 (nested groups) fixtures;
- a release published in a pod, with no index beside it: the library
  deck 6 fixtures, which describe their series and publisher
  themselves.

It holds that release, the draft deck, chapter and step 1 fixtures,
and the review-state fixtures (review state 2 and FSRS review state 1
in one reviews document) to Solid Memo's own shapes. It holds the
vocabulary's concept schemes to SkoHub's SKOS shapes, best practice
included. The script picks the shape of each of a subject's classes by
format version, context and the values a shape fixes, as `pickShapes`
does, and targets it with `sh:targetNode`.

Each version is checked beside the index, only for the subjects it
states something about, targeted the same way. DCAT-AP asks a node
only about its own statements and their objects' class, so a version
can't break an index node it says nothing about, and the index has its
own check. The script stops if DCAT-AP starts asking more, or if any
document states `rdfs:subClassOf`, since either would break that. The
checks run in parallel, one process per CPU. A disagreement between
the engines, or a constraint the browser's engine can't run, fails CI.

The script reads `ns/` and `decks/` from the repository, each file at
the IRI the site publishes it under, without a build or the network,
as its own job beside the build. Locally:
`pip install -r scripts/requirements-ci.txt`, then
`npm run crosscheck`. That runs `python3 scripts/shacl_crosscheck.py`,
and says what to install if pySHACL is missing.
