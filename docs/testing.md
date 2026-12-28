# Testing

Automated tests check every change to Solid Memo before it's
published: unit tests cover every line of each part of the code, and
larger tests run the app against real Solid servers and in a real
browser. This page says what each kind covers, how to run them, and
how to read a failure.

Every package has unit tests with [Vitest](https://vitest.dev/), in
node unless the package runs in the browser: `ui`, `web`, `studio`,
`solid`, `solid-memo-client` and `browser` run in `happy-dom`, and the UI's tests use
`@testing-library/preact` ([vitest.shared.ts](../vitest.shared.ts)).
Each package's own tests cover **100%** of its code (statements,
branches, functions, lines), or `npm test` fails
([Coverage policy](#coverage-policy)).

## Commands

```sh
npm test          # every package's tests but the growth tests, with coverage thresholds (turbo)
npm run test:growth   # the growth tests (*.growth.test.ts), without coverage (turbo; below)
npm run check     # Biome's lint, markdownlint, cspell and the prose check, then npm test's tests, the growth tests, the round trip, typecheck, drift, Turtle formatting, the deck library, boundaries, the repository's own checks (below)
npm run check:ci  # npm run check without the deck library and the growth tests, as CI's check job runs it (its library and growth jobs run those)
npm run check:lints   # the first part of both: Biome's lint, markdownlint, cspell and the prose check
npm run check:tasks   # the second: every package's Turbo tasks but the deck library's and the growth tests (npm run check adds them, and runs solid's tests and round trip in a pass of their own; below)
npm run browsers  # once: Chromium's headless shell, which npm run check and npm run build draw the docs' diagrams in (on Linux, if it lacks system libraries: sudo npx playwright install-deps chromium)
npm run lint      # Biome: the formatting and lint rules of the TypeScript, JSON and CSS (docs/style.md)
npm run format    # Biome: rewrite those files as it formats them
npm run coverage:summary   # the coverage the last tests measured, per package, as a table
npm run storybook          # the Storybook of the UI's components at http://localhost:6006/ (docs/storybook.md); npm run storybook:build builds it
npm run audit:signatures   # npm audit signatures, asked again when the registry's answer can't be fetched or read, as CI runs it (-- --prefix <dir> for another install; below)
npm run dependencies:review -- changes.json    # the advisories and the packages GitHub's comparison of two commits' dependency graphs adds, changes and removes, as tables, as CI's dependency-review job writes them; fails on an advisory the base doesn't have (BASE=<commit> also reads the base's lock files)
npm run lint:markdown      # markdownlint over the project's Markdown, as npm run check runs it
npm run lint:spelling      # cspell, American English, over the Markdown and en.json, as npm run check runs it
npm run lint:prose         # the docs' prose rules, per page kind (docs/style.md#the-prose-check), as npm run check runs it; -- docs/srs.md for one page
npm run lint:reuse         # reuse lint: every file states its copyright and license, as CI's docs job checks (needs reuse; not in npm run check)
npm run lint:workflows     # actionlint and zizmor over .github/, as CI's workflows job runs them (needs them; not in npm run check)
npm run test:unit -- packages/ui/src/ui/App.test.tsx   # some files, or all with none, without coverage (root vitest.config.ts)
npm run test:watch # watch mode, every package's tests
npm run test:unit -w @solid-memo/domain -- account.test.ts   # one package's (test:watch too)
npm run test:roundtrip -w @solid-memo/solid   # every library release through a draft and back, and every pod snapshot through the app (below)
npm run crosscheck # the pySHACL cross-check, as CI runs it (needs scripts/requirements-ci.txt)
npm run test:crosscheck   # the Python scripts' own tests (the cross-check's, the taxonomy deck generator's, the Wikidata labels script's), Python's unittest (needs scripts/requirements-ci.txt too)
npm run check:closes -- --base origin/main   # a commit since the branch left main closes an issue (add --body-file <file> for the pull request's body), as CI's commits job checks it (CONTRIBUTING.md)
npm run check:merges -- --base <git ref> --head <git ref> [--queue]   # between the two, merge commits hold no skip keyword and no breaking change's footer, and commits commitlint skips don't say they break, as CI's commits job checks them (--queue: as in the merge queue, where there must be a merge commit; docs/releasing.md)
npm run check:breaking -- --base origin/main   # the public API against where the branch left main, as CI's library job checks it (docs/releasing.md)
npm run check:exchange -- --self   # a pod written, used and read back by this checkout; without --self, by earlier releases too, each checked out and installed (docs/releasing.md#how-ci-holds-to-it)
npm run test:pod  # the end-to-end tests, against the Solid servers they start in Docker
SOLID_CLIENT=solid-memo-client npm run test:pod   # the same on the Solid client with no Inrupt library (docs/solid-memo-client.md); with a package's test:unit, or npm run build, too
npm run servers -w @solid-memo/e2e-pod   # pull or build those servers' images ahead (`-- css-6` for one)
npm run pod       # a Community Solid Server at http://127.0.0.1:3999/, in memory, to poke at by hand
npm run pod:clean # take down the servers an interrupted run left
npm run journeys  # the user journeys: the built app in Chromium (a few also in Firefox, WebKit and on a phone), against a Community Solid Server 7 started in Docker
npm run journeys -- --project=chromium   # one browser's journeys (chromium, firefox, webkit or phone)
npm run journeys -- --ui  # the same in Playwright's UI mode: watch, pick, step through and time-travel a journey
npm run journeys -- -g smoke   # only the journeys whose title matches (or --repeat-each=10, or any other Playwright option)
npm run css -w @solid-memo/e2e-journeys   # keep such a server up; JOURNEY_SERVER_URL=<its url> npm run journeys reuses it
npm run journeys:report -w @solid-memo/e2e-journeys   # open the last run's report
npm run css:clean -w @solid-memo/e2e-journeys   # take down the servers an interrupted run left
npm run screenshots   # retake the app's screenshots on a phone's screen (below), from the built app
npm run check:providers   # the Pod providers onboarding suggests answer with their issuers (needs the network)
```

### On your own machine

`npm run check` runs Turbo's tasks ten at a time, and Vitest starts a
worker for every CPU but one in each run. On a machine with many CPUs
and little memory, that's hundreds of workers. Off CI, each run starts
only as many workers as its share of three quarters of the memory holds
([vitest.shared.ts](../vitest.shared.ts)): one each, with
ten tasks at once on 15 GB. A package whose workers take more than
about 0.5 GB says how much (`workerGb`), and its runs start fewer:
`solid`'s take about 1.5 GB. CI keeps Vitest's default, and runs
three tasks at a time (`TURBO_CONCURRENCY`), which the runner's memory
holds when no result comes from the cache.

Those are `solid`'s unit tests and its round trip, which go on long
after the other tasks are done. So `npm run check` runs Turbo's tasks
in two passes: every task but those two, then those two alone
(tagged `heavy` in [turbo.json](../packages/adapters/solid/turbo.json)).
The second pass runs them two at a time, so that each gets half of the
memory, not a share of ten: three workers each on 15 GB. The passes never overlap, so the
memory the runs take together stays within the same share. A task
whose result is in the cache is skipped in either pass.
`npm run check:ci` runs the tasks in one pass, as CI has its own
limit.

Two settings make it quicker, in a contributor's shell profile:

```sh
export TURBO_CONCURRENCY=4   # Turbo's tasks at once in the first pass, so each run gets more workers (4 each on 15 GB)
export TURBO_CACHE_DIR="$HOME/.cache/turbo/solid-memo"   # one cache for every checkout and worktree
```

Turbo keeps its cache in each checkout's `.turbo/cache` by default, so a
new worktree runs every task again. A cache shared between them runs
only the tasks whose inputs changed. Its entries are keyed by those
inputs, not by where the checkout is.

`npm run test:pod` runs `e2e/pod/` against each Solid server
[servers.ts](../e2e/pod/servers.ts) knows, which its global setup
([globalSetup.ts](../e2e/pod/globalSetup.ts)) starts in Docker, on a
free port of 127.0.0.1 and told that URL, and takes down after the run
or on Ctrl-C. The test names say which server and version:

| Id | Server | Image | Tier |
|---|---|---|---|
| `css-7` | Community Solid Server 7.x, in memory | its own, `solidproject/community-server`, pinned by digest | blocking |
| `css-6` | Community Solid Server 6.x, in memory | the same | blocking |
| `nss-6` | node-solid-server 6.x | built here from its lockfile ([servers/nss/](../e2e/pod/servers/nss/Dockerfile)), in a root whose ACL lets anyone read and write | blocking |
| `nss-5` | node-solid-server 5.x | the same | blocking |
| `css-acp` | Community Solid Server 7.x with Access Control Policies in place of Web Access Control, in memory | built here on css-7's image ([servers/css-acp/](../e2e/pod/servers/css-acp/Dockerfile)) with a configuration of its own, its root's ACR open | blocking |
| `css-8` | Community Solid Server 8, still in alpha, in memory | its own, pinned by digest | advisory |
| `pivot` | Pivot, the server of solidcommunity.net (the Community Solid Server 7 with Pivot's components), in memory | built here from its lockfile ([servers/pivot/](../e2e/pod/servers/pivot/Dockerfile)) with a configuration of its own, its root open | advisory |
| `nextcloud` | Solid-Nextcloud: Nextcloud 33 with the Solid app, on SQLite, the pod `apps/solid/~alice/storage/` | built here from a commit of the app ([servers/nextcloud/](../e2e/pod/servers/nextcloud/Dockerfile)), installed on every start, alice's pod opened by a hook | advisory |
| `jss` | JavaScript Solid Server, files in the container, open to anyone (`--public`, which skips its access control) | built here from its lockfile ([servers/jss/](../e2e/pod/servers/jss/Dockerfile)), unmodified and pushed nowhere (it's AGPL) | advisory |
| `css-lws` | Community Solid Server 8 with Linked Web Storage (LWS): the Solid Protocol and LWS side by side, in memory | built here from a commit of a fork not yet merged ([servers/css-lws/](../e2e/pod/servers/css-lws/Dockerfile)), with a configuration of its own, its root open | advisory |
| `css-lws-only` | The same with LWS alone, in memory | css-lws's image ([servers/css-lws-only/](../e2e/pod/servers/css-lws-only/compose.yml)), with a configuration of its own, its root open | advisory |

A **blocking** server's tests gate CI, and so deploys and Renovate's
merges: every test passes, or skips for a reason it gives. An
**advisory** server's results are reported, not a gate, by the Interop workflow
([interop.yml](../.github/workflows/interop.yml)), weekly, by hand, and
on pushes to `main` that touch the app, its Solid code or the journeys.
A job fails only
when no test ran, or a test fails that
`e2e/pod/servers/<id>/expected-failures.json`
(`{ "<file> > <test>": "<cause>" }`, the test named without its server)
doesn't list. Each cause is an entry of [interop.md](interop.md), which
describes it for the server's developers, and a test in
`e2e/pod/interop.test.ts` keeps the two in step: a new cause gets its
entry there.
[compare.ts](../e2e/pod/compare.ts) names these in the job's summary,
with what passes though listed, to take off the list, and the expected
failures by cause. CI still checks
that every advisory server starts and meets the contract (`contract`),
so a change that breaks one isn't merged unnoticed. Renovate merges
their minor and patch image updates once that passes; their npm
updates wait for a person
([GOVERNANCE.md](../GOVERNANCE.md#dependency-updates)).
Solid-Nextcloud fails concurrent writes to one document
([`nc-concurrent-patch`](interop.md#nc-concurrent-patch)), so with it
in a run the test files run one at a time (`serialFiles` in
`servers.ts`). css-8 becomes blocking at 8.0.0,
and css-6 then goes.

css-lws tests the [LWS](https://www.w3.org/TR/lws10-core/) work in the
Community Solid Server before any release has it: the branch
`feat/lws-next-major` of
[jeswr/CommunitySolidServer](https://github.com/jeswr/CommunitySolidServer/pull/126),
on the same 8.0.0-alpha.3 as css-8, so a failure only css-lws shows
comes from the LWS changes. Its configuration is the fork's
`config/solid-lws.json` in memory, with the root as the storage.
css-lws-only runs the same image with the fork's `config/lws.json`
instead: LWS alone. The app's sign-in to an LWS storage is shown by
[the signed-in tests](#the-signed-in-tests). The image is built from code nobody has reviewed, on CI's runners and on the
machine of anyone who runs `SOLID_SERVERS=all`. Its dependencies'
install scripts don't run, and its final stage keeps only what the
server runs. GitHub's dependency review doesn't see the lockfile it
installs from. A person approves each newer commit on Renovate's
Dependency Dashboard before Renovate proposes it. css-lws goes once a
Community Solid Server release has LWS, or when its commit can't be
fetched any more: a commit that can't be fetched fails the `contract`
job of every pull request.

Each server is a compose file, `e2e/pod/servers/<id>/compose.yml`,
asking only for `E2E_PORT` (the port on 127.0.0.1 the harness picked,
which the server must be told) and `E2E_SECRET` (a password made up for the run). It publishes on
127.0.0.1 only and gets nothing of the host, as `npm test` checks
([servers.test.ts](../e2e/pod/servers.test.ts)). Images built here are
tagged `localhost/solid-memo-e2e-<id>:local`, pushed nowhere; others
are pulled once. Before the tests, every server must meet a
contract ([contract.ts](../e2e/pod/contract.ts)): a document anyone
writes in its pod root reads back, is listed there at the URL it was
written to, and deletes. A server that isn't open, or doesn't know the
URL it's reached at, fails there, saying so, not in every test. What a server prints goes
to `e2e/pod/logs/<id>.log`, which CI keeps when a job fails.

The tests' fetch sends every request with `Connection: close`
([setup.ts](../e2e/pod/setup.ts)). Node 24's fetch can fail, without
resending, a request it wrote onto a pooled connection the server
closed during a long synchronous stretch (a big update, on a slow
runner). A browser resends, so the app needs no retry. The Fetch
standard forbids the header; Node's fetch honors it, as `npm test`
checks ([connections.test.ts](../e2e/pod/connections.test.ts)).
It follows no redirect either, as the app's fetch with the user's
credentials doesn't
([authentication.md](authentication.md#authenticated-requests)). A
server that answers a pod request with a redirect fails the tests.

`SOLID_SERVERS=css-7,nss-5` runs the suite against some servers only
(`all`, every one; `css-8`, the advisory; unset, the blocking ones).
`SOLID_SERVER_URL` runs it against a contributor's own server, which
must let anyone read and write, as `npm run pod`'s does.
`SOLID_SERVER_NAME` names it in the tests; `NODE_EXTRA_CA_CERTS`
trusts a certificate the contributor's own CA signed.
CI runs one job per blocking server, side by side
([migrations.md](migrations.md#proof-on-a-real-server)); outside
`main`, one that fails cancels the others, and the run
([Canceled runs](#canceled-runs)).
`SOLID_CLIENT=solid-memo-client` runs the suite, or a package's unit
tests (`test:unit`, without coverage), on the Solid client with no
Inrupt library in place of Inrupt's, the default
([solid-memo-client.md](solid-memo-client.md#switching-clients)).
CI runs the suite so on each blocking server too, in advisory jobs
([Continuous integration](#continuous-integration)).
Renovate keeps each server on its major (`renovate.json5`). The table
in `servers.ts` says which servers each workflow runs
([below](#the-merge-queue)).

`MEASURE_ANSWER_LOG=1` makes `history.integration.test.ts` seed two
years of answers (about a minute and a half a server) and print the
today strip's read timings on a second page load (with
`--silent=false`; [statistics.md](statistics.md#loading)).
`MEASURE_GRADES=1` makes `grading.integration.test.ts` print each
grade's requests, bytes and time for a session on a deck of 2,000
states ([srs.md](srs.md#what-a-grade-costs)). CI runs neither.

**In CI the images come from GitHub's cache**, not Docker Hub (the
runners share its limit on pulls without an account). Each job restores
its server's images, with the Caddy of its signed-in instance
([e2e-images](../.github/actions/e2e-images/action.yml)),
and pulls or builds them only when the cache has none under the job's
key, saving them on `main` ([e2e/pod/images.ts](../e2e/pod/images.ts)).
Where `main`'s run skips those jobs
([releasing.md](releasing.md#what-each-stage-checks)), CI's `warm` jobs
save what the cache lacks, for every server
(`node e2e/pod/servers.ts keys all` names their keys).

A pull request and the merge queue read `main`'s images but save none
(caches saved under their ref are never read, yet count toward the
repository's 10 GB, past which GitHub evicts the least recently used). A
pull request that changes an image (a Renovate digest update, say) pulls
it until `main` has saved it, and the next `caches` job deletes `main`'s
older entry.

The key (`node e2e/pod/servers.ts key <id>`) is, for a pulled image,
its compose file, which pins it by digest. For an image built here,
it's a hash of its compose file and of every file of its build context
that Docker is sent, with whether each is executable; what
`.dockerignore` keeps out, such as `expected-failures.json`, changes
nothing. `prepare` tags a built image with that hash
(`localhost/solid-memo-e2e-<id>:inputs-<hash>`), lets older such tags
go, and skips the build when the current tag is there, as after a load.
The journeys' images are keyed by their compose file.

Where a runner's Docker doesn't use it already, the jobs switch Docker
to its containerd image store, which keeps the digest a loaded image
was pulled by (the classic store doesn't, and compose would pull it
again). An image pulled by digest is saved under the tag its reference
names. What the cache lacks (a job's first run, or after an image
changes) is pulled through `mirror.gcr.io`, Google's mirror of Docker
Hub. The same step sets it as Docker's registry mirror; Docker falls
back to Docker Hub for what the mirror lacks. A cache that can't be saved or loaded only
warns, and the job pulls or builds.

The tests need Docker Desktop, or Docker Engine 28.3.3 or later on Linux
(CVE-2025-54388: earlier, a port on 127.0.0.1 is reachable from the
local network). The next run or `npm run pod:clean` takes down the
servers a killed run left. `npm run pod`'s server lets anyone read and
write: a contributor keeps no real data in it, and stops it when done.

The tests ask each server what it enforces
([serverTraits.ts](../e2e/pod/src/serverTraits.ts)):

- **node-solid-server** 5 gives no ETag (nor a modification time) on a
  read and ignores `If-Match`, so the test that proves an edit is
  refused is skipped. Without ETags no
  [digest](data-model.md#the-digest) is kept: the test of two pages
  learning at once is skipped, and the others check that every visit
  reads everything. (5.7.4 ignored `If-None-Match: *` on a PUT too;
  5.8.8 and 6.0.0 enforce it.) From 6.1.0 it gives strong ETags and
  enforces `If-Match`, so nothing is skipped on 6 for that. The parser
  of both knows no SPARQL-style
  `PREFIX` directive, so no one can patch such a document there, and the
  documents an update's tests write by hand
  use `@prefix` ([migrations.md](migrations.md#the-pod-migration)). Its
  PATCH finds a decimal only as JavaScript spells it (`1`, not the
  `1.0` it serves for a whole one); when it refuses a deletion for that
  reason, the app sends it again with the number spelled that way
  ([data-model.md](data-model.md#write-discipline)).
- **Community Solid Server 6** builds its ETag from the modification
  time in whole seconds (7 uses milliseconds), so a document the tests
  edit in the same second as a read looks unchanged. The test that
  proves an edit is refused and the digest's tests are skipped. The
  tests of an update whose write a change made elsewhere refuses wait
  for the next second before making that change where the server's ETag
  doesn't change on every edit, and so run there too
  (on node-solid-server 5 they're skipped).

Every skip says why, and everything else runs on every server. A test
skips only where the server does something the Solid Protocol allows and
the app copes with. What the app needs is never a reason: a PATCH it
can send, an ACL it can write, every insert of several at once kept. A probe that
can't tell throws. The tests ask the server for what they need too: an
ACL document is where its `Link rel="acl"` says, and a change "another
app" makes is an N3 Patch, a SPARQL Update or the whole document, as its
`Accept-Patch` allows. What each blocking server does is pinned
([serverTraits.integration.test.ts](../e2e/pod/src/serverTraits.integration.test.ts)):
a release that changes it fails there, not as tests quietly starting or
stopping to skip, and the pin moves by hand once the change is
understood. The tests of the format update and of the library upgrade
check that a document a write of theirs left alone, or failed on, is as
it was "byte for byte". They compare the bytes served before and after,
asked for as the app asks (`Accept: text/turtle`) (`migrations.md`,
[the upgrade's](migrations.md#proof-of-the-upgrade-on-a-real-server)).

The Community Solid Server's in-memory store, which these tests use,
cuts a document with characters outside ASCII (`å`, `ä`, `ö`) short
after any PATCH, storing as many bytes as there were characters; its
file store doesn't. So patched test data is kept ASCII, or a measurement
runs on the file store (`-c @css:config/file.json -f <dir>`). A
release's draft is written whole (PUT) for this reason, and because
node-solid-server stores a boolean a PATCH inserts
(`owl:deprecated true`) as false. Its tests
([releaseDrafts.integration.test.ts](../e2e/pod/src/releaseDrafts.integration.test.ts))
take the library's largest course, its text as it is, through a draft on
every server, each step within a time budget.

Publishing a release
([releases.integration.test.ts](../e2e/pod/src/releases.integration.test.ts))
is the app's only write of access control. The tests write anonymously,
so the test reads the release's own ACL (Web Access Control) or ACR
(Access Control Policies, `css-acp`, blocking so the ACR's write gates
CI) to find "no login" there once published. A second release at the
same address is refused, leaving the first as it was. A publishing cut
short after the release is written (its catalog link refused once)
finishes when published again; deleting the instance then keeps the
release and its folder, saying so (`keptReleases`). The public-read grant copes
(`accessFetch`, in `client/access.ts`) with node-solid-server refusing the PATCH
`@inrupt/solid-client` writes an ACL with, and with the Community Solid
Server answering 404 for an ACR not written yet. Solid-Nextcloud names a
folder's ACL as each of its documents', so the release stays private
there ([`nc-acl-link`](interop.md#nc-acl-link)). A release on another origin whose
server names an access control on the real server as its own
([releaseAccess.integration.test.ts](../e2e/pod/src/releaseAccess.integration.test.ts))
leads no request there, by publishing or by **Make it public**. On
`css-6`, the learner reads the second release's catalog as a later visit
would.

The image of solid-server 6.0.0 puts the root ACL template the package
lacks, copied on first start, in its config folder. It installs without
install scripts, as 6.0.0, like 5.8.8, lists `@fastify/pre-commit`,
whose install script puts a git hook in place, as a dependency.
node-solid-server logs every request (`solid:*`), so its log runs to
tens of megabytes.

In CI, pySHACL cross-checks the vocabulary, the deck library and the
pod catalog fixtures (`npm run crosscheck`;
[validation.md](validation.md#the-ci-cross-check)). The script's own
tests use Python's standard `unittest`
([scripts/test_shacl_crosscheck.py](../scripts/test_shacl_crosscheck.py),
`npm run test:crosscheck`), each on a small repository in a temporary
folder, a few lines of Turtle standing in for DCAT-AP, SkoHub's shapes,
the deck library and the fixtures. They read none of the real
documents and need no network. They cover how the script picks and targets shapes, where it stops (a shape DCAT-AP adds,
`rdfs:subClassOf`, a subject with no shape) and what it reports when a
document fails.

The same command runs the tests of the taxonomy deck's generator
([scripts/test_taxonomy_deck.py](../scripts/test_taxonomy_deck.py),
[deck-library.md](deck-library.md#the-taxonomy-deck)) and of the script
that gives label decks their languages from Wikidata
([scripts/test_wikidata_labels.py](../scripts/test_wikidata_labels.py),
[deck-library.md](deck-library.md#languages-from-wikidata)), each
against a fake taxonomy or Wikidata of its own. CI's `crosscheck` job
runs them all before the cross-check; `npm run check`, which needs no
Python, doesn't. The generator runs weekly and by hand in the
[Taxonomy workflow](../.github/workflows/taxonomy.yml), which proposes
each new deck version as a pull request. The Wikidata script checks its
decks against the revisions they record, weekly and by hand, in the
[Wikidata workflow](../.github/workflows/wikidata.yml). Neither runs on
a pull request.

### The signed-in tests

The suite above runs every request as no one, on servers open to anyone,
so it can't show a login, access control being enforced, or a refusal.
[signedIn.integration.test.ts](../e2e/pod/src/signedIn.integration.test.ts)
covers those, in a few tests beside it.

Each server that can support it has a second instance,
`e2e/pod/servers/<id>/signed-in.yml`, which isn't open. It extends the
server's `compose.yml`, so it runs the same image, and has two accounts,
an owner and a stranger. It's reached over https, through a Caddy with a
CA of its own ([servers/compose.tls.yml](../e2e/pod/servers/compose.tls.yml)), which the
harness reads from the container and trusts for the run: the servers'
token verifiers refuse an issuer or WebID on http at 127.0.0.1.

The harness ([signedIn.ts](../e2e/pod/signedIn.ts)) gets each account a
token without a browser. Browser login stays with the
[journeys](#user-journeys). It hands the token to the app's own
[authFetch](authentication.md#authenticated-requests), behind the
[pod fences](boundaries.md#the-pod-fence), through a sign-in client that
sends what the app sends: `Authorization: DPoP`, with a proof for each
request.

| Server | How it signs in |
|---|---|
| `css-7`, `css-8`, `css-acp`, `pivot` | Client credentials from the account API, DPoP-bound |
| `css-6` | Client credentials from its older identity API, DPoP-bound |
| `nss-6`, `nss-5` | The authorization-code flow, its login and consent forms filled in by script; each pod on a subdomain of localhost |
| `jss` | Its own email and password endpoint, `/idp/credentials`, DPoP-bound |
| `css-lws`, `css-lws-only` | The authorization-code flow, the account API answering for its login and consent pages, for an ID token as well as a DPoP-bound access token |

`nextcloud` is left out. Its login is Nextcloud's browser form and the
Solid app's approval page, which nothing here scripts.

The tests check that:

- the owner reads, writes, patches and deletes in their pod;
- someone with no login gets 401 and the stranger 403 on a private
  document, for each method, and the document stays as it was;
- a release the owner publishes reads with no login, and no one else can
  change it or its access control, while the rest of the instance stays
  private;
- a public type index the app creates reads with no login, and no one
  else can change it, while its folder stays private;
- making a document public changes what the stranger gets, on Web Access
  Control and on Access Control Policies (`css-acp`);
- the app sees the 403 when the stranger publishes or makes public;
- an invalid token gets a 401, the document stays as it was, and the app
  ends the session only if the answer names the token invalid.

On `css-lws` and `css-lws-only`, the sign-in client is the app's own
([signedInClient.ts](../e2e/pod/signedInClient.ts)): `solid-memo-client`'s
session, as the app wires it, since Inrupt's client
gives the app no ID token. So the requests are the ones a browser's
session makes, and:

- on LWS alone, a DPoP request is answered with the LWS challenge, and
  the client goes through the resource metadata and the exchange to a
  Bearer token; beside Solid, it stays on DPoP;
- a Bearer token from the exchange works for its user's access, and only
  in the storage it's for.

There an invalid token is the ID token too: on LWS alone a bad access
token is no one's, and it's the exchange that refuses.

The app has no way to take access back, so nothing tests removing it. A
real expired token isn't tested either: the shortest lifetime on these
servers is ten minutes, too long to wait for in a test. A server checks
expiry in a step of its own, which an invalid token doesn't reach.

The suite runs in the same job as its server's other tests, so it counts
as that server's tier does: it gates CI on a blocking server and only
reports on an advisory one. There, a known failure goes in
`expected-failures.json` with its cause on [interop.md](interop.md). A
server that turns out not to enforce access control is a security
problem for its maintainers. It's reported to them in private first, and
goes in those public files only after that. `contract` also starts each
signed-in instance and signs its accounts in. `SOLID_SERVER_URL` runs
none of this.

## User journeys

`e2e/journeys/` drives the built app with
[Playwright](https://playwright.dev/) in Chromium, and a few journeys
in Firefox, WebKit and on a phone ([below](#browsers)). The app is
built with `npx turbo run build --filter=@solid-memo/web` and served by
`vite preview` at `http://127.0.0.1:4173/`, the [Studio](studio.md) at
`#/studio`. The journeys log in with a WebID at a real identity
provider, set preferences, make, study and group decks, page through a
library deck's cards and open one, and import from the library. A newcomer starts the library's newcomers' course from an empty deck
list through its first chapter and final review. A user describes a
deck in two languages, validates the instance and logs out. In the
Studio, a user manages an instance's decks and release drafts, and
draws the instance as a graph whose links out of the pod are never
fetched. A user writes a course in a draft, test-plays it in the trial
(the instance's decks and statistics unchanged) and publishes it:
someone with no login reads it, and another user adds it from its link
and plays it.

Each journey runs against a fresh account, pod and WebID on a Community
Solid Server 7 the global setup starts in Docker and takes down after
([css/compose.yml](../e2e/journeys/css/compose.yml)). The app logs in
only with https WebIDs and issuers, so the server sits behind Caddy at
`https://127.0.0.1:<port>/` with Caddy's own certificate, which the
browser accepts. Sharing Caddy's network, the server reaches its own
https address to read the WebIDs it checks tokens for. It keeps its pods
in files, as the journeys PATCH Swedish text (see above). Its
[atomic-file configuration](../e2e/journeys/css/atomic-file.json) selects
`AtomicFileDataAccessor`: an upload goes to a temporary file and replaces
the document only after its stream finishes. A page reload can interrupt
a remoteStorage upload. CSS 7's default `FileDataAccessor` opens the
existing file before reading the upload, so that interruption can leave
it empty or incomplete. The fixture checks the atomic configuration;
it doesn't certify other file configurations or crash safety across
data and metadata.

The journeys need Docker and the browsers
(`npm run browsers -w @solid-memo/e2e-journeys` installs Chromium,
Firefox and WebKit, with their system libraries). CI runs them as a gate
([below](#deterministic-and-timing-dependent-jobs)).

`JOURNEY_SERVER` names another server to run them against: `css-lws` or
`css-lws-only`, the advisory servers above with Linked Web Storage, as
their signed-in instances behind TLS
([harness/journeyServer.ts](../e2e/journeys/harness/journeyServer.ts)),
from the image e2e/pod builds. Their native Pod journeys use
`STORAGE_COMPOSITION=native-interop` and `SOLID_CLIENT=solid-memo-client`
([configuration.md](configuration.md#storage_composition),
[lws.md](lws.md#how-its-tested)).
The Interop workflow runs those native journeys on both and reports them,
as it does the advisory pod tests. A native job fails only when no
journey ran, or a journey fails that
`e2e/journeys/servers/<id>/expected-failures.json`
(`{ "<file> > <journey>": "<cause>" }`, the journey named by its file,
its describe blocks and its title) doesn't list. Each cause is an entry
of [interop.md](interop.md), in the same server's section as its pod
tests' causes, and `e2e/pod/interop.test.ts` keeps the lists and the
page in step. [harness/compare.ts](../e2e/journeys/harness/compare.ts)
names these in the job's summary, with what passes though listed and
the expected failures by cause.

Separate widget jobs use the default remoteStorage composition. Every
assertion must pass: the real issuer's login and consent, private writes,
anonymous denial and recovery on a fresh browser. Those tests register a
disposable public client with their issuer. A deployed app still needs
its production issuer, public client and callback configured.

The storage tests (`e2e/journeys/storage/*.storage.ts`, configured in
[storage.config.ts](../e2e/journeys/storage.config.ts)) drive the same
built app in Chromium without Docker or a login. Most replace the
published `storage/rs.js` with a
[stand-in](../e2e/journeys/storage/rs-stub/README.md) that keeps the
storage in the test, so a test reads what the app saved, takes the
storage offline and opens a second device on it.
[remotestorage.storage.ts](../e2e/journeys/storage/remotestorage.storage.ts)
uses the real `rs.js` with a remoteStorage server on this computer.
Install that server once with `npm ci --prefix e2e/journeys/storage`,
build the app, then run
`npm run test:storage -w @solid-memo/e2e-journeys`.

The native-format Pod test loads the shipped flashcards module and uses
Solid Memo's repository factories to create an instance, deck, card and
study history. It edits through the module, then opens the same document
URLs with a fresh upstream reader. It checks unknown predicates, sibling
subjects and nested blank nodes, unchanged history and binary picture
bytes, and updates to existing JSON adapter records at the same paths.
The widget's Solid journey checks a native history write and a
native release link, including private access and anonymous publication.

Further journeys go through:

- a deck added by link whose cards name pictures on its author's
  server: nothing is asked of that server until the learner chooses it,
  and then the answer's picture comes with the question's
  ([privacy.md](privacy.md#pictures-on-a-deck-added-by-link));
- reloading in the middle of a study session, which goes on with the
  cards left and counts every answer once;
- logging out with a second tab open, which logs that tab out too and
  leaves it logged out when reloaded;
- resetting today's study on a deck's page: its cards, today's budget
  of new cards and the statistics come back as before the session;
- pausing a deck from the deck list until a day, kept through a reload
  and badged in the Studio, then resuming it, and pausing it until
  resumed
  ([pause-deck.journey.ts](../e2e/journeys/journeys/pause-deck.journey.ts));
- coming back on the next study day to review a deck, forgetting some
  cards, and finishing the day, which the deck list celebrates once,
  right after the session that did it. Then reading recall, lapses and
  the hardest cards in the statistics, with no leech to cram yet. A leech takes more study days
  than a journey's time zones hold. So the journey then writes forgotten
  reviews of two cards on days two months back into the answer log, as
  the app would have logged them. Both are leeches, crammed together
  from the statistics and again, and the cram records nothing;
- a second instance in another folder: switching between the two,
  reloading, and taking one off the list and attaching it again by its
  address. Deleting one whose folder another app also writes to keeps
  that folder, and the app says why;
- logging out and back in, and in on a second device, onto the same
  instance, after a WebID the form refuses and a consent refused. The
  dark theme, High contrast and Larger text follow through the pod and
  a reload. A palette of one's own is designed, used despite too little
  contrast, found on a third device, and reset to Standard. The
  Connected screen is skipped from the next login on, on every device,
  until the learner turns it back on in Preferences;
- updating a copy of a library deck's first release to its second,
  offered in Solid Memo and the Studio, the day's study kept;
- trying Solid Memo as a guest and moving the study into a new
  instance in the pod, the move first cut off and its partial copy
  removed;
- an instance an older version of Solid Memo left in the pod: its
  decks, cards and review states are read as they are, and the format
  update is offered. Not now writes nothing. An update cut off by leaving
  the page leaves the rest offered on the next opening. A document
  changed elsewhere meanwhile is left and named until Try again. After a
  reload, nothing is offered, and the decks, cards, directions and
  progress are as they were
  ([format-update.journey.ts](../e2e/journeys/journeys/format-update.journey.ts));
- removing cards: one never studied from a deck's Browser, one studied
  from its own page, one in the Studio's card inspector, and the two
  left deleted in its card workbench, undone, then one deleted for good.
  Each card leaves the lists and the counts, and the one never studied
  leaves the study session. Its deck's cards and reviews documents no
  longer name it, its answers stay in the answer log, and a reload finds
  it so
  ([card-removal.journey.ts](../e2e/journeys/journeys/card-removal.journey.ts));
- the app in its languages
  ([languages.journey.ts](../e2e/journeys/journeys/languages.journey.ts)):
  a browser that prefers Swedish opens the landing page in Swedish.
  Korean, chosen from the language list, holds through the login and a
  reload, and a deck is made and studied in it. German, chosen in
  Preferences, switches the screen at once, and the Studio opens in it.
  French, its messages out of reach, is said to be unavailable, and the
  app stays in German. The unit tests fetch every language before they
  run, so this is where the built app fetches its language chunks;
- two tabs and two devices writing to one pod at once
  ([concurrent-writes.journey.ts](../e2e/journeys/journeys/concurrent-writes.journey.ts)).
  A guest who answers in one tab while the other moves the study into
  the pod is refused, and the move ends with the study as it was. On
  two devices, each sees the other's progress after a reload. Answering
  a card the other device has answered meanwhile builds on that answer:
  the pod refuses the stale write, and the app reads the deck's reviews
  again and answers on them. A replace in the Studio, previewed before the
  other device edited a card in it, is refused as changed elsewhere,
  then made again with both edits kept;
- a screen that fails while it renders (the Studio's code swapped for
  code that throws): "Something went wrong" under the working header,
  its details copied, its report link with only Where and Version
  filled in, and the way back;
- what Solid Memo leaves alone in a pod
  ([pod-safety.journey.ts](../e2e/journeys/journeys/pod-safety.journey.ts)),
  each journey reading the pod with plain requests after an everyday
  action and finding the documents as they were, none added:
  - an instance another user shares, whose catalog names the user's
    profile and a private document as its decks' documents, by address
    or spelled to resolve there. Its deck is removed, the instance
    taken off the list with its owner's data kept, and the Studio's
    health screen names those decks;
  - a draft there whose chapter has an id Solid Memo doesn't accept,
    which the Studio doesn't open, saying why;
  - a release published and made public where the server names an
    access control elsewhere in the pod as the release's, the user's
    private document still unreadable without a login;
  - a deck's document Solid Memo and another app both write to, kept
    with that app's data when the instance is deleted, as the picker
    says;
  - an instance laid out flat at the pod's root, its older deck read,
    studied, changed, and removed once the user confirms its documents
    on the Studio's health screen.

### Browsers

Every journey runs in desktop Chromium, the `chromium` project in
[playwright.config.ts](../e2e/journeys/playwright.config.ts); three
more run only the journeys tagged `@guest` and `@reload`:
`firefox` (desktop Firefox), `webkit` (desktop Safari's engine) and
`phone` (an iPhone 14's screen and touch, on WebKit). Those journeys
cover what differs most between engines: the login's redirects to the
identity provider and back, a guest's study kept in storage through
them, a session's silent restore after a reload, and a phone-width
layout. A journey gets one of the two tags only when what it tests
differs between engines; the others test the app's logic. A step of a
tagged journey that tests the app's logic names the projects it runs
in (`app.step(title, body, { in: ["chromium"] })`), and the report
shows it skipped elsewhere, as for the reload journey's statistics and
the shared link's import.

CI runs them in five jobs side by side once the `site` job is done,
each paying about a minute of setup: it starts the Solid server in the
background while the browsers are set up.
Chromium's run in three shards of about the same time,
`journeys (chromium-1)` to `journeys (chromium-3)`.
[shards.ts](../e2e/journeys/harness/shards.ts) puts the longest
journeys first, each into the shard with the least time so far, by the
times in [durations.json](../e2e/journeys/durations.json); a journey
not there yet counts as their median.
`node e2e/journeys/harness/shards.ts durations <results.json>...`
writes the file again from the reports of the shards' jobs, in their
artifacts. Desktop Firefox's and WebKit's run in `journeys (desktop)`,
and the phone's, the slowest of the others, in `journeys (phone)`.
When one of them fails, CI cancels the others (`fail-fast`), as their
result no longer changes the run's, and the rest of the run with them
([below](#canceled-runs)); "Re-run failed jobs" runs the canceled ones
again too.
Chromium's journeys run fully parallel (`fullyParallel: true`), so a
file of several, such as `pod-safety`, spreads over the shards; a file
whose journeys depend on each other runs them in turn
(`test.describe.configure({ mode: "serial" })`), in one shard. The
[user guide](user-guide.md#supported-browsers) says which browsers
Solid Memo supports.

The journeys allow for three differences between engines:

- Only Chromium lets a page read the clipboard back, so "Copy link"
  takes the link from the app's call to write it
  ([LibraryDeck.ts](../e2e/journeys/pages/LibraryDeck.ts)).
- Firefox keeps no blank first page in a new tab's history, so a
  journey that goes Back to before the app opens a page of its own
  first.
- WebKit logs a cut-off fetch to another origin, such as one still
  running when the page is left, as a script error, which Playwright
  reports as a page error though the app caught the rejection. It fails
  no journey: `diagnostics.json` lists it with the console,
  where Chromium and Firefox log the same
  ([pageErrors.ts](../e2e/journeys/harness/pageErrors.ts)).

WebKit on Linux needs system libraries `npm run browsers` installs with
`sudo`; without them, the `webkit` and `phone` projects run in
Playwright's Docker image of the same version
(`mcr.microsoft.com/playwright:v<version>-noble`), with `--network host`
and `JOURNEY_SERVER_URL` pointing at a server that
`npm run css -w @solid-memo/e2e-journeys` keeps up.

**In CI the browsers and their system libraries come from GitHub's
cache**, the browsers under the runner's Ubuntu version (`ImageOS`)
and Playwright's version. Playwright builds WebKit for each Ubuntu
version, so a runner of a newer one must not restore an older one's
build. A headless shell the
cache lacks is downloaded and checked against its pinned SHA-256
([headless-shell](../.github/actions/headless-shell/action.yml),
`check:shell` in
[The repository's own checks](#the-repositorys-own-checks)). The
system libraries the runner image lacks are kept as the `.deb` files
`npx playwright install-deps` would fetch from Ubuntu's mirror, and
installed from them
([playwright-deps](../.github/actions/playwright-deps/action.yml)). The
mirror often stalls for minutes, at times past a job's timeout.
Their key is the runner image's (`ImageOS`, `ImageVersion`), the
cloud the runner is hosted on (the same image has other packages
installed on Azure than on AWS), and playwright-core's version. A job asks the mirror only when the cache
has none, or when the files lack a library its runner hasn't, each `apt-get` given four tries of three minutes, and
saves the download only on `main`. The `caches` job keeps
`main`'s two newest entries per browser and cloud (GitHub rolls a new image out
over days). The release workflow's jobs restore nothing from the cache
and always ask the mirror
([releasing.md](releasing.md#the-deploy-key)), as do CI's `site` job
and the deploy's build, which make the site that's deployed
([deployment.md](deployment.md#the-build-ci-tested)). The `site` job,
that build and the release workflow's `prepare` job use the Chromium
action. They leave out the system's fonts, the only packages the
runner image lacks, so they have nothing to download: the diagrams
carry their own font ([markdown.md](markdown.md#the-diagrams-font)).

The journeys run the same way every time:

- Each page's `Math.random` is seeded (the seed is in the report;
  `JOURNEY_SEED=<n>` replays it).
- The browser's time zone is one where it's about noon. The later-day
  journey moves the zone past the day boundary, not the clock: the
  Solid server refuses a DPoP proof more than two minutes off its own.
- A request to any host but 127.0.0.1 fails the journey (so the Studio
  journey proves its graph's library release and outside source are
  never fetched).
- A journey never asserts which card a shuffled queue shows, only how
  many there are.

**Accessibility.** At each step's end, the harness checks the screen the
step leaves the app on with
[axe](https://github.com/dequelabs/axe-core), as the journey shows it,
and its reflow at the largest text size (`App.step`,
[harness/accessibility.ts](../e2e/journeys/harness/accessibility.ts)).
A step names that screen (`{ screen: "decks" }`), and a theme tour
checks it in the other palettes and themes: a journey's screen never
changes colors, so its video and trace show only what a user sees. A
palette of the user's own, painted on the root's style, is taken off
while axe runs and put back after; its editor measures it
([theme.md](theme.md#palettes-of-ones-own)).

| Check | Palettes and themes | Rules | Where |
|---|---|---|---|
| axe, every journey | as the journey shows them, Standard light unless it picks others | WCAG 2.0, 2.1 and 2.2, A and AA | Chromium and the phone |
| Reflow, every journey | as the journey shows them, at the largest text size, 320px wide | no sideways scroll, no one-line text cut short without its title | Chromium |
| axe, theme tours | Standard, dark | WCAG 2.0, 2.1 and 2.2, A and AA | Chromium and the phone |
| axe, theme tours | High contrast, Color-blind friendly and Parchment, light and dark | `color-contrast` and `link-in-text-block` | Chromium |

**The theme tours** (`journeys/tour-*.journey.ts`) are journeys of
their own, one for each area of the app:
[harness/screens.ts](../e2e/journeys/harness/screens.ts) lists the
screens of each, which are the names a step may give. Each tour picks
a palette and a theme in Preferences, as a user would, then reaches
each of its screens. It checks each in the schemes its rows above
name, one after another in one call into the page, and puts the
screen's own back after (`app.tour`). A tour fails when it ends with one of its
screens unchecked, so a screen a journey names is always checked in
every palette and theme. A new screen is added to a tour's list and
reached by that tour. A state only a tour reaches, as no step ends on
it (`TOUR_ONLY`: an answer shown with its grade buttons, a chapter's
question, the Studio's confirm dialog), is checked in Standard light
and for its reflow there too. The phone runs the learner's and the library's
tours, in Standard dark.

The checks run in a step of their own, "Accessibility", inside the
journey's step, timed in the report; desktop Firefox and WebKit leave it
out (`accessibility: false` in their projects' metadata). A violation
fails the journey, which goes on to its end; one let pass is in
`KNOWN_EXCEPTIONS` in `harness/accessibility.ts`, with its reason. The
Solid server's own pages, its login, aren't checked.
[accessibility.md](accessibility.md) says what the app aims for, and
what else is checked.

**When a journey fails**, the CI job's summary names it, the step it
failed in (the spec's numbered step › the page object's action), the
error, and the browser. The job's
`journeys-<name>-<attempt>` artifact holds the rest:

- `test-results/<journey>/trace.zip`: the whole journey, each step
  showing the page before and after every action, the network (the
  login's redirects included) and the console. It holds the throwaway
  account's password and tokens, which is harmless. `npx playwright show-trace <trace.zip>`
  or <https://trace.playwright.dev> opens it.
- `playwright-report/`: the steps as a tree, with a screenshot at the
  end of each journey step, a video, and these attachments:
  - `diagnostics.json`: console, page errors, failed and refused
    requests, the seed, the time zone, each page that crashed or closed,
    and each time a page went quiet (`harness/heartbeat.ts`). A silence
    is a time its scripts stopped running; a still, one they ran but it
    drew nothing. A page that stops answering leaves nothing else
    behind: no request, no console line, no frame in the video;
  - `css.log`: the server's log for the journey's time, when the journey
    failed;
  - `pod-dump.ttl`: every document in the journey's pod when it failed;
  - `<step> · accessibility.json`: what axe found on a step's screen,
    when it found a violation, and in a theme tour
    `<step> · accessibility, <palette>, <theme>.json`, in each scheme;
  - `<step> · reflow.png`: the screen at the largest text size and 320px
    wide, when it didn't reflow.
  `npx playwright show-report <dir>` opens the report.
- `logs/css.log`: the server's whole log.

**The latest report is online** at
<https://journeys.solid-memo.com/>, a site of its own that each deploy
publishes ([deployment.md](deployment.md#the-journeys-report)). It's the
release commit's, every browser's journeys merged by the `journeys-report` job
from the blob reports of the run that ran them on its code, usually the
merge queue's ([releasing.md](releasing.md#what-each-stage-checks)).
After a deploy by hand, it's still the last release's. Its **Trace**
link opens the timeline at `trace.playwright.dev`, which fetches the
trace from the report's site; in the merge queue, and on `main` when
its run runs them, the journeys always keep their traces. The report is
public, kept out of search engines (`robots.txt`), and its throwaway
passwords and tokens die with the run's server. A failure on
`main`, or the report of a commit between two versions, is read from
the run's artifact.

A run by hand (Actions › CI › Run workflow) with *trace* checked keeps
traces for passing journeys on any branch. Locally,
`JOURNEY_TRACE=on npm run journeys` does the same, and
`npm run journeys:report -w @solid-memo/e2e-journeys` serves the report
so its traces open.

### Writing a journey

A journey is one file, `e2e/journeys/journeys/<name>.journey.ts`, with
one `test` whose steps are numbered as the journey's spec words them:

```ts
test("a learner's first deck @smoke", async ({ app, account, runId }) => {
  await app.step("01 · Visit Solid Memo", () => app.onboarding.visit());
  await app.step("02 · Log in with a WebID", () => logInAndCreateInstance(app, account, `Instance ${runId}`));
  await app.step("03 · Create a deck", async () => {
    await app.decks.openDeckCreator();
    await app.deckCreator.create(`Deck ${runId}`);
  });
});
```

- **Fixtures** ([fixtures.ts](../e2e/journeys/fixtures.ts)): `account`
  is a fresh account, pod and WebID, and `runId` names what the run
  makes. `otherApp` writes to the pod as another app, and reads it with
  plain requests (`read`, `status`, `triples`, `contents`), as the
  card-removal journey does. `app` is the app as page objects, and `newDevice` opens it in a
  browser context of its own, as on a second device.
- **Page objects** ([pages/](../e2e/journeys/pages/)): one per screen,
  registered on [App.ts](../e2e/journeys/pages/App.ts). Their methods
  are what a user does, each a step in the report. They find elements
  by role and accessible name in the app's own text
  ([harness/strings.ts](../e2e/journeys/harness/strings.ts) reads
  `packages/ui/src/i18n/`), following the language a journey switches
  to, never by CSS class: where the app gives no accessible name, the
  app gets one. They find a table's cell by its column's header
  (`cellOf`, [tables.ts](../e2e/journeys/pages/tables.ts)), and a
  text's language picker through the field its text describes
  (`chooseLanguageOf`, [languages.ts](../e2e/journeys/pages/languages.ts)).
  They find the Studio's sections by name in its sidebar and a deck's
  or a draft's screens in its tabs, not the trail, which names the same
  screens (`studioSection`, `studioTab` in
  [Chrome.ts](../e2e/journeys/pages/Chrome.ts)); `quickOpen` goes
  through the palette.
- **Flows** ([flows/](../e2e/journeys/flows/)): steps many journeys
  share, such as logging in.
- **Dialogs**: a step that expects the browser's `confirm` (Solid
  Memo's) names it with `app.expectDialog(pattern)`; any other fails the
  journey. The Studio asks in its own dialog (`ConfirmDialog`), for its
  shared components' questions too (`AskFirst`: a wrong option, a card,
  an instance), which a step answers by its heading and button, as the
  Studio's component tests do
  ([test/dialogs.ts](../apps/studio/src/test/dialogs.ts)).
- **A step ends on its screen**: a step's screenshot and accessibility
  check are of the screen it leaves the app on, so it ends on the screen
  it is about. Going back to the deck list or the Studio's Home begins
  the next step.
- **One after another**: a journey that needs what another made is in
  its file, after it, and the file runs in turn (`mode: "serial"`). In
  [studio-course.journey.ts](../e2e/journeys/journeys/studio-course.journey.ts),
  the next journey adds the published course from its link, and is
  skipped when the first fails.

The harness's own code (`harness/`) has unit tests (`npm test`); the
page objects and journeys are tests, run by `npm run journeys`.

### Screenshots

The app's screenshots
([apps/web/public/screenshots/](../apps/web/public/screenshots/)),
shown by the README, `publiccode.yml` and the About page, are taken by
[app.screenshots.ts](../e2e/journeys/screenshots/app.screenshots.ts)
([screenshots.config.ts](../e2e/journeys/screenshots.config.ts)).
After `npx turbo run build --filter=@solid-memo/web`,
`npm run screenshots` retakes them all in about ten minutes; it's no
test, and neither `npm run check` nor CI runs it. It drives the built
app in Chromium on a phone's screen, 390 by 844 pixels at twice the
density, in English, as a guest, with no Solid server. It studies three
library decks daily for eight weeks on its own clock (`page.clock`),
from a fixed date with a seeded shuffle, so the statistics have a
history and each run comes out much as the last. Then it takes each
screen, scrolled to its breadcrumbs. It needs the network for the deck
pictures, from Wikimedia. A changed screen is retaken by running it
again and committing the pictures, whose alt text in the README and the
About page describes them.

## Continuous integration

[ci.yml](../.github/workflows/ci.yml) runs on every pull request, a
fork's included, in the merge queue ([below](#the-merge-queue)), on
every push to `main`, and by hand, not on a branch's pushes alone. Its
jobs run side by side, each
[deterministic or timing-dependent](#deterministic-and-timing-dependent-jobs):

| Job | Kind | What it checks |
|---|---|---|
| `gate` | deterministic | what the run runs: every job, or none but `reuse` (and `release-files`), when the run reuses the one that tested its tree (`npm run ci:gate`, [releasing.md](releasing.md#what-each-stage-checks)); on a release commit, that it changes nothing but the files a release writes; in the merge queue, the run of the pull request it merges whose Turbo cache `check` adds (`warmed-by`) |
| `check` | deterministic | `npm run check:ci`: `npm run check` without the deck library (`library` checks it) and the growth tests (`growth` runs them), its parts each a step (`check:lints`, `check:tasks`, `check:repository`), so the jobs API shows each part's time. A part runs when a part before it failed, so a run shows every failure, but none runs when a step before the parts failed, such as `npm ci` or `npm run audit:signatures`. Chromium's headless shell and its system libraries, for the docs' diagrams, from GitHub's cache or installed ([.github/actions/chromium](../.github/actions/chromium/action.yml), [Browsers](#browsers)). Every package's coverage goes to the run's summary (`npm run coverage:summary`). Turbo's cache is kept between runs under this job's own key, so a task whose inputs haven't changed doesn't run again. Only a run on `main` saves it, and pull requests and the merge queue start from `main`'s. A pull request's run and the queue's keep it as their run's `turbo-cache` artifact: the queue adds the pull request's to `main`'s (the gate's `warmed-by`, of a branch of this repository, never a fork's), and `reuse` saves the queue's as `main`'s. Before all of it, `npm run audit:signatures` checks the registry's signatures of the installed packages (The workflows, below) |
| `growth` | deterministic | `npm run test:growth`: the growth tests, which time CPU work as the ratio of two runs on the same runner, beside `check`, so that its tests don't wait for theirs, and without coverage, which `check`'s tests measure whole. It keeps no Turbo cache, so they run on every run |
| `site` | deterministic | `npm run build`, once a run, the docs' diagrams drawn as in `check`, kept a week as the run's `site` artifact (a `journeys` job run again still finds it), which the `journeys` jobs test and the deploy ships. Nothing in it comes from GitHub's cache, and in the merge queue and on `main` it attests the list of the site's files, which the deploy checks the artifact against ([deployment.md](deployment.md#the-build-ci-tested)). It's the only job that can attest, and runs nothing after the attestation and the upload |
| `storybook` | deterministic | `npm run storybook:build`, kept a week as the run's `storybook` artifact, which the deploy publishes on its own site ([storybook.md](storybook.md#where-it-is-published)). Its token can only read, and nothing in it comes from GitHub's cache |
| `reuse` | deterministic | nothing: on `main`, when the run reuses the one that tested its tree, it takes over that run's site and Storybook as this run's `site` and `storybook` artifacts and, except on a release commit, its Turbo cache, saved as `main`'s. It runs none of the repository's code |
| `release-files` | deterministic | on a release commit, when the run reuses the one that tested its parent: the files a release writes, by Biome, markdownlint and cspell, as `npm run check` has them, and `publiccode.yml` by its parser |
| `library` | deterministic | the change against its base. The deck library: no published version edited or removed, and every new version naming the library's contact ([deck-library.md](deck-library.md#checks)). The public API: no line of `semver-public-api-declaration/` gone unless a commit says the change breaks, and none of `semver-public-api-declaration/frozen/` at all (`npm run check:breaking`, [releasing.md](releasing.md#how-ci-holds-to-it)). Earlier releases' own code: a pod exchanged with this checkout itself, the first release that has the runner and the first of each later major version, each checked out from its tag (`npm run check:exchange`, `releasing.md`) |
| `crosscheck` | deterministic | the Python scripts' tests, then the vocabulary, the deck library and the pod catalog documents, by pySHACL ([validation.md](validation.md#the-ci-cross-check)) |
| `pod (<server>)` | timing-dependent | the end-to-end tests, one job per blocking server (above) |
| `contract (<server>)` | timing-dependent | that each advisory server starts and meets the contract |
| `solid-memo-client (unit)` | deterministic | advisory: with `SOLID_CLIENT=solid-memo-client`, the unit tests of `solid-client` and `solid`, `solid`'s round trip, and the unit tests of `shacl`, `composition` and `web`, each step run even when one before it failed. `web`'s build test builds the site without the docs' diagrams (`DOCS_DIAGRAMS=skip`), so the job installs no Chromium; `check` draws them. npm runs them, not Turbo, so no result comes from a cache, and without coverage. The client's own tests are `check`'s ([solid-memo-client.md](solid-memo-client.md#tests)) |
| `solid-memo-client (<server>)` | timing-dependent | advisory: the end-to-end tests with `SOLID_CLIENT=solid-memo-client`, one job per blocking server, on the images in `pod`'s cache, which it restores and only `pod` saves. What the server printed is kept when the job fails. Neither of the `solid-memo-client` jobs fails the run or `ci-ok` when it fails (`continue-on-error`), so neither holds back a merge, a release or a deploy |
| `journeys (<name>)` | timing-dependent | the user journeys, on `site`'s build: all in Chromium in three shards of about the same time, those that differ between engines in desktop Firefox and WebKit, in one job, and on a phone, in another (Browsers, above) |
| `journeys-report` | deterministic | nothing: on `main`, after the `journeys` jobs, even when one failed (then with what the canceled ones ran), it merges their runs, or those of the run that tested its code (the gate's `tested-by`), into the `journeys-report` artifact the deploy publishes ([User journeys](#user-journeys)). It fails without every job's report when the journeys passed or the gate skipped them, not when the `site` job's failure skipped them. Its failure fails the run, holding back the release and the deploy, but not `ci-ok` |
| `docs` | deterministic | the docs' links, every file's license, and `publiccode.yml` ([Documentation](#documentation)) |
| `workflows` | deterministic | the workflows and local actions, by actionlint and zizmor (`npm run lint:workflows`, [The workflows](#the-workflows)) |
| `commits` | deterministic | on a pull request: each commit it adds follows Conventional Commits, by commitlint ([CONTRIBUTING.md](../CONTRIBUTING.md#commit-messages)), and its body or a commit closes its issue, or the body says it's one step of it (`npm run check:closes`; not for Renovate's), and a commit commitlint skips doesn't say it breaks (`npm run check:merges`). In the merge queue: nothing is linted, but `npm run check:merges` reads the run's commits, and each merge commit it built holds no skip keyword and no breaking change's footer ([releasing.md](releasing.md#what-a-merge-commit-decides)) |
| `dependency-review` | deterministic | on a pull request only, skipped on every other run: no package it adds or changes has a known vulnerability of moderate severity or worse that the base doesn't have, or a license off the list, by GitHub's dependency graph; every package it adds, changes or removes goes to the run's summary ([Dependency review](#dependency-review)) |
| `caches` | deterministic | nothing: on `main`, after `check` or `reuse`, it deletes all but the newest of `main`'s Turbo caches, of the CodeQL databases per language, and of each end-to-end server's images, and all but the two newest of the browsers' system libraries per browser. Its token can write (`actions: write`), as only the `fail-fast` jobs' can besides. It runs none of the repository's code, and its failure fails neither the run nor `ci-ok` |
| `fail-fast (<job>)` | deterministic | nothing: one per job that tests the tree, `commits` and `dependency-review` aside, needing that job alone. When it fails, outside `main` and not for a fork's pull request, it cancels the run ([Canceled runs](#canceled-runs)); when it passes, it is skipped. Its token can write (`actions: write`), and it runs none of the repository's code |
| `warm`, `warm-images`, `warm-browsers`, `warm-pip` | deterministic | nothing: on `main`, when the run reuses another, they save only the caches the skipped jobs would have saved and `main` lacks (`releasing.md`), failing neither the run nor `ci-ok` |
| `ci-ok` | deterministic | that the gate passed, and then every job above that tests the tree, or, when the run reuses another, `reuse`, and `release-files` on a release commit; `dependency-review` on a pull request, and that it was skipped on any other run; `journeys-report`, `caches`, the `warm` jobs, the `fail-fast` jobs and the `solid-memo-client` jobs aside |

**`ci-ok` is the one check a merge to `main` waits for.** The ruleset
on `main` (Settings › Rules) requires it alone, so it stays fixed as
jobs and matrix servers come and go. Renovate merges the updates it
may merge on its own through a pull request once it passes
(`automergeType: 'pr'` in `renovate.json5`,
[GOVERNANCE.md](../GOVERNANCE.md#dependency-updates)). It runs even when a job before it failed, and fails
unless every job passed or was skipped by the gate's choice: the
testing jobs when the run reuses another, the two reusing ones when it
tests. `dependency-review` must pass on a pull request and be skipped
on any other run. Every check of `ns/` and `decks/`, the comparison
with the base included, is under it. Deploys follow a green run on a release commit
on `main` ([deployment.md](deployment.md#github-pages-automatic)).

### Deterministic and timing-dependent jobs

A **deterministic** job gives the same answer on any runner: types,
lint, unit tests, request counts, the docs. A **timing-dependent** one
can fail on sound code on a busy runner or a slow server:
the end-to-end tests against real servers (`pod`, `contract`) and the
user journeys. Each job in [ci.yml](../.github/workflows/ci.yml) states
its kind in its comment, from when it's added.
Both kinds run where a tree is tested, in a pull request and the merge
queue, not again on a push to `main` the queue passed or on a release
commit ([releasing.md](releasing.md#what-each-stage-checks)). A job
that runs always blocks, the advisory `solid-memo-client` jobs aside.

A timing-dependent job that fails is fixed, not retried: the journeys'
waits, for one, are made to hold (`retries: 0` in
[playwright.config.ts](../e2e/journeys/playwright.config.ts)).

**Count, don't time, where the answer can be counted.** The Solid
adapters' tests count the requests a use case makes against a fake pod,
catching round trips growing from linear to quadratic, for example, at
every stage. Time is measured only
for CPU work, as a ratio of two runs on the same machine (the growth
tests, [growth.ts](../packages/core/domain/src/testing/growth.ts)), not
against a budget in milliseconds. The Markdown package, which imports no
other, keeps its own copy in
[growth.ts](../packages/lib/markdown/src/testing/growth.ts). The pod tests that time a server only
print what they measure.

### The merge queue

The ruleset on `main` requires a pull request to merge through GitHub's
merge queue, in place of a branch up to date with `main`. Once the pull
request's own `ci-ok` passes, "Merge when ready" adds it to the queue,
as does Renovate's automerge through GitHub's auto-merge. GitHub then
builds a branch, `gh-readonly-queue/main/…`, of `main`, the pull
requests ahead and this one, and runs `ci.yml` on it (`merge_group`).
When `ci-ok` passes there, `main` moves to exactly that commit. When it
fails, the pull request leaves the queue, its timeline saying why, and
the ones behind are built again without it. So `main` only gets commits
CI passed as they land. The queue merges with a merge commit, so a
pull request's commits keep their SHAs on `main`. The merge commit
names the pull request.

A queue run checks what a pull request run checks, with three
differences. `commits` lints nothing, and reads the commits the run
built instead, the merge commits among them (`npm run check:merges`,
[releasing.md](releasing.md#what-a-merge-commit-decides)).
`dependency-review` doesn't run. And `library` compares with the commit
of `main` the queue built on, the pull requests ahead included. A queue
run releases and deploys nothing: release.yml and deploy.yml follow push
runs on `main` alone,
and release.yml releases only once the queue is empty, so a release
commit doesn't send the queued pull requests back to the start.

A newer run for a pull request or branch cancels the one still going.
So does a queue run of a pull request the queue built again, as it does
when `main` moves under it or an entry ahead leaves: the run it
replaced no longer counts. Each build has a branch of its own,
`gh-readonly-queue/main/pr-<N>-<base>`, named after the commit of
`main` it was built on. So a queue run's concurrency group is keyed on
its merge commit's message, `Merge pull request #<N> from …`, which
every build of one pull request keeps. Runs on `main` are never
canceled: a release follows a push run that passed ([releasing.md](releasing.md#what-a-release-does)), and the
deploy one on the release commit
([deployment.md](deployment.md#github-pages-automatic)). Each event has
its own concurrency group, so a run by hand doesn't cancel a push run,
and push runs on `main` go one at a time, in order. A waiting one is
replaced by a newer one, which the next release includes. A release
commit's run, the only one that can deploy its version, has a group of
its own, which no newer push replaces.

### Canceled runs

When a job that tests the tree fails, the run's result is settled, and
CI cancels the jobs still going instead of letting them finish. The
journeys, the end-to-end tests and `check` take many minutes, and a pull
request in the merge queue leaves it sooner. Each testing job has a
`fail-fast` job of its own that needs it alone, so it starts the moment
that job fails, not once every job has ended, and cancels the run
through GitHub's API. It runs only for its own job's failure, not for a
job skipped because one before it failed. Canceling the run takes a
token that can write (`actions: write`), so it's in a job that checks
out and runs none of the repository's code, as `caches` is, not in the
job that failed. `commits` has none: it fails within a minute when a
pull request's body lacks its closing keyword, and once the body is
fixed, only it runs again. Nor has `dependency-review`, which fails
within a minute too. A matrix's job ends at once too: in `journeys`, and in
`pod` and `contract` outside `main`, one server or project that fails
cancels the others (`fail-fast`).

`ci-ok` still runs, and fails, as the canceled jobs neither passed nor
were skipped. The run's checks show the job that failed as failed and
the others as canceled, and the run as a whole as canceled, not
failed. "Re-run failed jobs" runs both again, the canceled ones from
their start.

Runs on `main` are never canceled, for the release and the deploy
([above](#the-merge-queue)). There a failed job leaves the others to
finish, as `journeys-report` and `caches` need, and every server of
`pod` and `contract` runs to its end, saving its images. A fork's pull
request isn't canceled as a whole either, as its token can only read:
its jobs run to their end, a matrix's other servers or projects aside,
and its result is the same.

A fork's pull request runs the same jobs, with public results: every
job's token can only read the repository, no job uses a secret, no
checkout keeps the token (`persist-credentials: false`), and `caches`
runs on `main` alone. The `fail-fast` jobs, whose token can write too,
never run for a fork. A fork's run may restore the
caches `main`'s runs saved, and what it saves (npm's, pip's and
Playwright's browsers, not Turbo's, the images' or the browsers' system
libraries) is kept for its own pull request only. No pull request run's
artifact reaches `main`: `reuse` takes over only this repository's own
merge queue run that passed the commit `main` moved to or, for a
release commit whose parent skipped the queue, that parent's push run.

[servers.test.ts](../e2e/pod/servers.test.ts) reads the job ids `pod`,
`solid-memo-client-pod` and `contract` and their `matrix.server` lists, which a change to the
workflow keeps, to check that each workflow runs the servers
[servers.ts](../e2e/pod/servers.ts) names. The workflows are among the
test's inputs (`e2e/pod/turbo.json`), so a change to a matrix alone
runs it again.

### The workflows

CI's `workflows` job runs `npm run lint:workflows` over the workflows
and the local actions in [.github/](../.github/):

- [actionlint](https://github.com/rhysd/actionlint) checks their syntax,
  their expressions' contexts and types, and, with
  [shellcheck](https://www.shellcheck.net/), the shell of every `run:`.
- [zizmor](https://docs.zizmor.sh/), offline, checks their security. It
  flags an expression written into a script, where a value could run as
  code (the fix passes it as an environment variable). It flags a job
  given rights it doesn't use, and a trigger that runs with more rights
  than the change that set it off. A finding that's meant stays, with a
  `# zizmor: ignore[<audit>]` comment on its line that says why, as on
  the `workflow_run` triggers of
  [deploy.yml](../.github/workflows/deploy.yml) and
  [release.yml](../.github/workflows/release.yml), whose jobs act only
  on CI's push runs on `main`. An audit turned off is in
  [.github/zizmor.yml](../.github/zizmor.yml), with its reason.

Neither is an npm package or part of `npm run check`. Both are pinned
in [requirements-lint.txt](../scripts/requirements-lint.txt), which
Renovate updates. `pip install -r scripts/requirements-lint.txt`
installs them, or `uv run --no-project --with-requirements
scripts/requirements-lint.txt npm run lint:workflows` runs them without
installing. `check:actions`, in `npm run check`, checks that every
action is pinned
([The repository's own checks](#the-repositorys-own-checks)).

The Python tools CI installs are pinned twice. Each
`scripts/requirements-*.in` names the tools at exact versions, and
`uv pip compile` writes its `requirements-*.txt`: every package they
need, at an exact version, with the hash of each of its files. pip
installs the `.txt`, and with a hash in it, refuses any file whose hash
differs or any package not listed. [uv.toml](../uv.toml) has uv
compile only versions public for 3 days
([GOVERNANCE.md](../GOVERNANCE.md#dependency-updates)). CI's jobs and the Taxonomy workflow
pass `--require-hashes` too. The hashes don't cover what pip installs
to build a package that has no wheel, such as `actionlint-py`: those
build tools come unpinned. Only CI's jobs that hold no secret install
`requirements-lint.txt`.

Each `.txt` holds the packages for every Python its tools support:
3.9 and later for `requirements-ci.txt`, which is pySHACL's floor, and
3.11 and later for `requirements-lint.txt`, which is zizmor's.
Renovate bumps a pin in a `.in` file and compiles its `.txt` again,
and each month it compiles both again to bring the packages they need
up to date, in a pull request a maintainer merges
([renovate.json5](../renovate.json5)). Renovate reads the command at
the top of a `.txt` and runs it again, so the command writes each
option with an `=` and the output file in full. By hand, after
changing a `.in` file:

```sh
uv pip compile --generate-hashes --universal --python-version=3.9 scripts/requirements-ci.in --output-file=scripts/requirements-ci.txt
uv pip compile --generate-hashes --universal --python-version=3.11 scripts/requirements-lint.in --output-file=scripts/requirements-lint.txt
```

CI's `check` job and the release workflow's `prepare` job
run `npm audit signatures` right after `npm ci --ignore-scripts`, and
the Pending updates workflow runs
it on Renovate's own install in `scripts/renovate/`, each through
`npm run audit:signatures` ([scripts/auditSignatures.ts](../scripts/auditSignatures.ts)). For each installed
version from a registry, it fetches the registry's record of that
version. It checks the registry's signature over its name, version and
integrity hash, with the public keys [Sigstore](https://www.sigstore.dev/)
publishes for the registry, or the registry's own when Sigstore has
none. A version that has attestations, such as provenance naming the
repository commit and the workflow that built it, has them checked with
Sigstore and against that hash. The command fails on:

- an invalid signature or attestation;
- a signature or attestation whose key isn't among the registry's keys,
  or had expired when it signed;
- an attestation whose package, version or hash differs from the
  record's;
- a version with no signature, from a registry that has signing keys;
- a record, key or attestation it can't fetch or read.

The registry now and then answers a request with a body that isn't
JSON, such as `OK`, and npm then stops the whole command with
`FETCH_ERROR` rather than count it against a package. So
`npm run audit:signatures` runs the command again, after 15 seconds,
when npm's error code says it couldn't fetch or read an answer. Those
codes cover an answer that isn't JSON, a dropped or slow connection, a
name that didn't resolve, too many requests and a server error. It tries three times at most,
and each try after the first fetches every record again
(`--prefer-online`) rather than reading npm's cached copy of the broken
answer. Each retry leaves a warning in the run. Any other failure fails
the step on the first try, and an invalid or missing signature or
attestation fails the same way on every try, so the retries let no
package through that one try would stop.

A version without attestations passes, and so does one whose earlier
versions had provenance when this one has none. The command checks the
registry's record, not what was installed: it doesn't compare that hash
with the lockfile's or with the installed files, so a lockfile whose
hash was changed passes it. `npm ci` compares each download with the
lockfile's hash, and `check:dependencies` that each package fetched
comes from the npm registry's tarball of its own name and version. It
checks every lockfile npm installs from: the root's
`package-lock.json`, the one in `scripts/renovate/` and each end-to-end
test server's in `e2e/pod/servers/`. Nor does a signature make a
package safe: a hijacked maintainer account still publishes a validly
signed version.

The [Pending updates workflow](../.github/workflows/pending-updates.yml)
runs every 3 hours and by hand, never on a pull request. It keeps a
comment on Renovate's Dependency Dashboard with the earliest time
Renovate may propose each update still waiting for its release age, as
`GOVERNANCE.md` says. Its `lookup` job
runs Renovate on the checkout with `--platform=local --dry-run=lookup`,
which reads no repository API and changes nothing. The job installs
Renovate from its own lockfile in `scripts/renovate/`, without install
scripts, checks its packages' signatures, and holds no secret: its
token only reads. Renovate's log holds what the registries answer, so
the runner reads no workflow command while it runs. Its `comment` job,
the only one that writes, runs
[scripts/pendingUpdates.ts](../scripts/pendingUpdates.ts), which needs no
npm package, and restores nothing from GitHub's cache
([releasing.md](releasing.md#the-deploy-key)). The script reads the report's release dates and the wait in
`renovate.json5`, and writes or edits its own comment on the dashboard.
Renovate's report has no date for a digest update, nor for a Docker tag
whose date Docker Hub didn't give. The comment says so rather than
guess. Renovate's own update is proposed once a week, since it releases
several times a day. Renovate pins versions of `glob` and `minimatch`
that have moderate advisories (GHSA-3g3m-2fjr-6pw4, GHSA-g3hv-75wg-m249),
which the `dependency-review` job refuses. So the `overrides` in
`scripts/renovate/package.json` lock their fixed versions, within the
vulnerable ranges only. A lookup with them finds the same updates and
dates as one without. They come out once Renovate needs the fixed
versions itself.

### Dependency review

CI's `dependency-review` job runs GitHub's
[dependency-review-action](https://github.com/actions/dependency-review-action)
on a pull request. The job compares GitHub's dependency graph of
the pull request's base and of its head. The graph covers every
manifest GitHub reads here: the root's `package-lock.json`, those of
the end-to-end servers in `e2e/pod/servers/` and of the Renovate in
`scripts/renovate/`, the `scripts/requirements-*.txt` and the workflows' actions. The job fails
on a package the pull request adds, or moves to another version, that
has either of these:

- a known vulnerability of moderate severity or worse, in GitHub's
  advisory database, in any scope, the development tools included, that
  the base doesn't have;
- a license that isn't on the job's `allow-licenses` list, the licenses
  the project can ship a package under
  ([style.md](style.md#licenses)).

The base has a vulnerability already in either of two cases. A version
of the same package that the pull request removes, in the same
manifest, has the same advisory. Or the base's npm lock file in that
manifest locks the package at a version the advisory covers. GitHub's
comparison names only the versions that come and go. When a package's
copy at the top of the tree moves and one nested deeper keeps the
base's version, no version goes, so the job reads the base's lock file
and the advisory's vulnerable versions from GitHub. Moving a package
from one vulnerable version to another, as
lock file maintenance does when no fixed version can be locked yet,
leaves `main` as it was, so the job lists that advisory as carried over
and passes. A new version that fixes one advisory and has another still
fails. GitHub's Dependabot alerts on `main`, not this job, report the
advisories that `main` already has, and Renovate's vulnerability alerts
propose the fixed versions
([renovate.json5](../renovate.json5)).

A package whose license GitHub doesn't know is reported, and doesn't
fail the job. A package already accepted under a license that can't be
on the list is in the job's `allow-dependencies-licenses`, with its
reason in a comment. None of them ships in the site: an end-to-end test
server, build and release tools, the license linter, and the Renovate
the Pending updates workflow runs.

The action checks the licenses and names the ones it refused in the
run's summary. `npm run dependencies:review` judges the advisories, and
lists them and every package added, changed or removed, per manifest,
with its scope and license, from the same comparison. That list is what
a maintainer reads before merging Renovate's lock file maintenance
([GOVERNANCE.md](../GOVERNANCE.md#dependency-updates)).

The job runs on a pull request only. The packages the merge queue's
tree and a push to `main` bring in came through pull requests, each
reviewed, and `ci-ok` passes the job skipped there. The job's token only
reads, and it posts no comment on the pull request. The action needs
the repository's dependency graph, which an admin turns on in
Settings › Advanced Security. Without it the job fails with
"Dependency review is not supported on this repository", and `ci-ok`
fails with it on every pull request.
Dependabot alerts, turned on in the same place, report what the job
lets through as carried over.

Dependabot auto-triage rules, a repository setting in Settings ›
Advanced Security › Dependabot auto-triage rules, dismiss the alerts on
the end-to-end servers' lock files, one rule for each:
`e2e/pod/servers/jss/package-lock.json`,
`e2e/pod/servers/nss/5/package-lock.json`,
`e2e/pod/servers/nss/6/package-lock.json` and
`e2e/pod/servers/pivot/package-lock.json`. Each rule targets the
manifest path alone and dismisses its alerts indefinitely. None of
those servers ships in the site, and a fix to one comes only with the
server's next release, which Renovate proposes. A rule has no criterion
for malware, so it can't leave a malware alert out: one on those paths
is dismissed with the rest, and the dismissed alerts are where it
shows. The root's `package-lock.json`, which locks the end-to-end
tests' own packages, has no rule. The servers' Docker images need
none, as Dependabot alerts don't cover them. A new server in
`e2e/pod/servers/` with a lock file of its own gets a rule of its own.

### Code scanning

GitHub's [CodeQL](https://codeql.github.com/) reads the code for
security flaws and coding errors, such as a regular expression that
filters HTML badly or checks only part of a hostname. It runs in
GitHub's default setup (a repository setting, not a workflow), over
every language CodeQL supports that it finds here, TypeScript and
JavaScript among them. It runs on each push to `main`, on pull requests
to `main` from this repository's branches (not forks), and weekly
([GitHub's
docs](https://docs.github.com/en/code-security/concepts/code-scanning/setup-types)).

Its alerts are under the repository's Security tab. CodeQL doesn't gate
a merge ([above](#continuous-integration)). An alert is fixed in a pull
request like any change, one a pull request's own scan raises in that
pull request. The commit says what CodeQL flagged and why the change
fixes it, with the alert's number when it's open on `main`. An alert
closes once the fix is on `main` and the next scan no longer finds it.
The first five alerts were fixed this way, in #96 and #99 to #102: HTML
is now read with a DOM parser, not regular expressions, and text and
URLs are compared as strings or by parsed origin, not with patterns.

### The repository's own checks

`npm run check` starts with `npm run check:lints`, which runs `npm run lint`: [Biome](https://biomejs.dev/)
fails on a TypeScript, JSON or CSS file it would format otherwise, or
that breaks one of its lint rules ([style.md](style.md#formatting)).
Then `npm run lint:markdown`, `npm run lint:spelling` and
`npm run lint:prose` check the Markdown's style, spelling and prose
([Documentation](#documentation)). Then `npm run check:tasks` runs
every package's Turbo tasks. It ends with `npm run check:repository`,
checks of the repository as a whole, plain Node scripts in
[scripts/](../scripts/):

- `check:boundaries` ([checkBoundaries.ts](../scripts/checkBoundaries.ts)):
  the imports between packages ([boundaries.md](boundaries.md)).
- `check:exports` ([checkExports.ts](../scripts/checkExports.ts)): code
  that isn't a test uses every export of the apps and packages, as
  [Coverage policy](#coverage-policy) asks.
- `check:docs` ([checkDocs.ts](../scripts/checkDocs.ts)):
  [the docs' index](docs.ttl) lists every page in `docs/` once, in one
  group, and only those, with no two positions in a group tied, and
  every page with a summary in English and a kind
  ([markdown.md](markdown.md#the-docs-index)). For a page the index
  doesn't list, it prints the block to add. Every `npm run <script>` in the repository's Markdown, `CHANGELOG.md` aside,
  names a script of the root `package.json`, or of the workspace it
  names with `-w`.
- `check:dependencies`
  ([checkDependencies.ts](../scripts/checkDependencies.ts)): the app
  ships only released versions of other code, or the exceptions in
  [vendor-code.md](vendor-code.md#maturity). Every package that the
  root's lockfile, Renovate's in `scripts/renovate/` or an end-to-end
  test server's has fetched is the npm registry's tarball of its own
  name and version with its integrity hash, and its location and
  version have an exact shape. Links lead only to the workspace, and
  there's no `npm-shrinkwrap.json`. The root's lockfile has no install
  script but the listed ones, and the root `.npmrc` turns install
  scripts off; the others are installed with `--ignore-scripts`
  ([vendor-code.md](vendor-code.md#installing)).
- `check:reuse` ([checkReuse.ts](../scripts/checkReuse.ts)): every
  library deck version is licensed in [REUSE.toml](../REUSE.toml) as its
  own `dcterms:license` says ([style.md](style.md#licenses)).
- `check:actions` ([checkActions.ts](../scripts/checkActions.ts)): every
  action a workflow or a local action uses from outside the repository
  is pinned to a full commit SHA, its version in a comment after it
  (`uses: actions/checkout@<sha> # v7.0.1`), as Renovate keeps them
  ([releasing.md](releasing.md#the-deploy-key)). Local actions
  (`./.github/actions/`) are exempt. Every npm command that installs
  packages says `--ignore-scripts`. Every tool after a `# renovate:`
  download comment has its version on the next line and the SHA-256 of
  its file on the line after (`<NAME>_SHA256:`), which the workflow
  checks the download against.
- `check:shell` ([checkHeadlessShell.ts](../scripts/checkHeadlessShell.ts)):
  the workflows download Chromium's headless shell themselves and check
  it against a SHA-256, as Playwright's own download checks none. The
  version and revision pinned beside that hash, in
  [.github/actions/headless-shell](../.github/actions/headless-shell/action.yml)
  and in release.yml's `docs-render` job, which can't use a local action, are
  the ones the installed playwright-core's `browsers.json` names, and
  the two hashes are the same. An update to Playwright that moves the
  shell fails here until a person records the new zip's SHA-256.
  Playwright publishes no hashes, so the maintainer checks first that
  the zip from Playwright's CDN is the same file as Chrome for
  Testing's own download. The two pinned steps are the same step, but
  for its `if:`. Its script starts with `set -e`, never turns it off,
  ignores no failure with `|| true`, and checks the zip with
  `sha256sum -c` on the line after the download, before it unpacks
  it. No workflow or action installs the shell with
  Playwright (`--only-shell` or `chromium-headless-shell`), whether a
  step runs `playwright`, `playwright@<version>`, `@playwright/test` or
  the CLI's `cli.js`, and however its `run:` script is split over
  lines. No job that restores nothing from GitHub's cache installs any
  browser with Playwright, as Chromium brings the headless shell and
  FFmpeg too.
- `check:keys` ([checkQueryKeys.ts](../scripts/checkQueryKeys.ts)): no
  screen of Solid Memo or the Studio writes a query key out as an
  array; each is made by a function of the keys modules
  ([architecture.md](architecture.md#query-keys)). Nor does a screen
  give a `queryKey` property outside the `queries` modules, but in a
  QueryClient's filter, such as an invalidation's: each read takes its
  options from a definition there. Tests write their keys out, and
  fail when a key changes.
- `check:scripts`: these scripts' tests and types, at 100% coverage
  (`scripts/vitest.config.ts`).

## Documentation

`npm run check`, and so CI's `check` job, checks the style and spelling
of the Markdown (`docs/`, the READMEs, `AGENTS.md`) and the prose of
the pages in `docs/`, and CI's `docs` job the rest:

- **Style**:
  [markdownlint](https://github.com/DavidAnson/markdownlint)'s rules,
  all of them but those
  [.markdownlint-cli2.jsonc](../.markdownlint-cli2.jsonc) turns off,
  each with its reason (line length and the table delimiter rows'
  spacing). `npm run lint:markdown` runs it alone. A placeholder such as
  `<title>` goes in backticks, or a renderer drops it as HTML.
- **Spelling**: [cspell](https://cspell.org/) checks for American
  English ([style.md](style.md#language)) in the Markdown, the English
  messages (`packages/ui/src/i18n/en.json`, not their keys) and the
  docs' index (`docs/docs.ttl`, not its prefixes and addresses).
  Its configuration, [cspell.config.yaml](../cspell.config.yaml), says
  what it reads and skips (`decks/`, `ns/`, the generated code,
  the other languages' catalogs). It flags the British spellings its
  dictionary would let through, each with its fix, and lists the real
  words it doesn't know (standards, names, other languages' examples),
  only when spelled right. `npm run lint:spelling` runs it alone.
- **Prose**: each page in `docs/` follows the writing rules for its
  kind ([style.md](style.md#the-prose-check)), as
  [prose.json](../prose.json) has them: sentence length, filler, voice,
  contractions and links. `npm run lint:prose` runs it alone, and
  `npm run lint:prose -- docs/srs.md` checks one page. It's the
  project's own script, so nothing needs installing.
- **Links**: [lychee](https://lychee.cli.rs/), offline, checks that
  every link to a file or a heading in the repository resolves
  ([lychee.toml](../lychee.toml)). The
  [Links workflow](../.github/workflows/links.yml) checks the web's
  addresses weekly and by hand, apart from any change. A broken one is
  fixed, or excluded in `lychee.toml` with a reason. `CHANGELOG.md` is
  checked only there: the release writes it on `main`, so a link of a
  released entry that failed would fail every change after it
  ([releasing.md](releasing.md#the-changelog)). There, lychee is
  downloaded from its release and checked against the SHA-256 committed
  beside its version, as the publiccode.yml parser is. What it prints
  holds the web's answers, so the runner reads no workflow command
  while it runs, with a token that's new on every run.
- **publiccode.yml**: once the repository has one, the
  [publiccode.yml parser](https://github.com/italia/publiccode-parser-go)
  validates it against the standard, and the files it names. The Links
  workflow checks the addresses it names, and the built site's test
  that those on the site's own domain, such as its `documentation`, are
  pages the build serves. Without one, the step says so and passes
  ([.github/actions/publiccode](../.github/actions/publiccode/action.yml)).
  The step downloads the parser from its release and checks the archive
  against the SHA-256 committed beside its version, not against the
  checksums the release publishes, which could be replaced with the
  archive. Renovate updates the version and the hash together, and a
  person merges that update. The runner reads no workflow command
  while the parser runs, as what it prints with the network can hold
  the addresses' answers.
- **Licenses**: [reuse](https://reuse.software/) (`npm run lint:reuse`,
  `reuse lint`) checks that every file in the repository states its
  copyright and license, in an SPDX header or in
  [REUSE.toml](../REUSE.toml), and that every license used has its text
  in [LICENSES/](../LICENSES/) ([style.md](style.md#licenses)). The job
  installs no npm packages, so it sees only the repository's own files.
  reuse is pinned in
  [requirements-lint.txt](../scripts/requirements-lint.txt), from PyPI,
  not as a Docker image (Docker Hub's pull limit could refuse it), and
  isn't in `npm run check`:
  `pip install -r scripts/requirements-lint.txt` installs it, or
  `uv run --no-project --with-requirements scripts/requirements-lint.txt reuse lint`
  runs it without installing.

## Pod providers

Onboarding suggests the providers in
[podProvider.ts](../packages/core/domain/src/podProvider.ts)
(`POD_PROVIDERS`) and logs a learner in at the issuer an entry names.
`npm run check:providers`
([checkProviders.ts](../scripts/checkProviders.ts)) checks each, as
no test server is one. Its issuer must answer
`<issuer>/.well-known/openid-configuration` with JSON whose `issuer` is
the entry's `oidcIssuer`, character for character, as the login
compares them. Its `signUpUrl`, if any, must answer a request asking
for HTML as a browser does. A request that fails or answers 5xx is
tried three times. The [Links workflow](../.github/workflows/links.yml)
runs the check weekly and by hand, in its own job, not as a gate. A
failure means an entry to fix, with the new issuer, or to remove. The
issuer a provider answers is its own text, so the check quotes at most
200 characters of it as JSON and makes each line it logs inert
([workflowLog.ts](../scripts/workflowLog.ts)). The runner reads no
workflow command while the job's step runs.

## Without the network

Only the end-to-end tests' Docker images, the browsers (installed once)
and the Pod providers' check need the network. The vocabulary, the
shapes and the deck library are read from `ns/` and `decks/`, at the
IRIs the site publishes them under.

## Coverage policy

Coverage is 100% of every package's `src/` (and `tooling/` or `node/`
where it has one), set up once in [vitest.shared.ts](../vitest.shared.ts),
with these documented exclusions:

- `apps/web/src/main.tsx` — the app's entry point, with no logic
  (excluded in [vitest.config.ts](../apps/web/vitest.config.ts)): it
  renders the page from the composition root, with the Studio's lazy
  import. The page (`src/App.tsx`) is covered in
  `happy-dom`, with a stand-in for the Studio; the tests of the built
  site and of the Studio's old address run in node. The composition
  root (`packages/composition/`) is covered by a test that wires the app
  as a page does, over the site's documents in this repository.
- `src/test/` and `src/testing/` — test setup and helpers other
  packages' tests import (`@solid-memo/domain/testing/libraryDeck`,
  `@solid-memo/shacl/testing/turtle`, `@solid-memo/ui/test/useCasesFake`,
  `@solid-memo/ui/test/fakes/*`, `@solid-memo/browser/testing/fakeLocks`,
  `@solid-memo/application/testing/noPorts`), not product code.
- `e2e/pod/` and `e2e/journeys/` — they're tests. Their harnesses'
  logic (what they make of a server's answers, the journeys' time zone,
  seed, text and CI summary) is unit-tested, with no threshold.

Code that can't reach 100% is restructured until it can: an
unreachable defensive branch is removed, not excluded. New code ships
with its tests in the same change, and coverage never dips.

Code only its own test runs counts as covered.
`npm run check:exports` ([checkExports.ts](../scripts/checkExports.ts),
in `npm run check`) finds it: an export that code other than tests
neither imports (nor imports its module whole, nor calls from a
`package.json` script) nor uses in its own file. Such an export is
removed with its tests, or put to use; a helper only tests need goes to
a `testing/` folder. The check reads exports, not a port's members: a
port method no use case calls is found by reading.

A test may take 60 seconds, not vitest's 5 (`vitest.shared.ts`). CI
runs every package's tests at once with coverage on, and takes some
tests fifty times as long as a laptop does: the generator's check of
`ns/` took over 5 s there, against 0.1 s. Tests that read a file at the
size limits, about a second on a laptop, ran out of 30 s on a slow
runner. A test that hangs still fails. For the same reason, a
Testing Library query that waits (`findBy…`, `waitFor`) waits 10 s,
not its 1 s. The setting is in `packages/ui/src/test/setup.ts`, which
the Studio's and the web app's setup import. A screen whose button came
after a few reads of its data, about 0.1 s on a laptop, ran out of 1 s
in CI.

## Strategy per layer

Dependency inversion gives every layer a seam for its fakes:

| Layer | Seam | Technique |
|---|---|---|
| Domain | none needed | Pure functions; inputs (including `now: Date`) passed as parameters. Plain assertions. What runs over a whole deck or log is timed at two sizes in its own process's CPU time: eight times the input must take under four times as long as an eighth of it done eight times (a linear pass gives about one, work growing with the input about eight). Each time is the best of up to five rounds, and the rounds stop once the ratio is under half the limit the test holds it to, which it passes to the helper: only a ratio near the limit, where a busy machine could tip it, takes all five. The growth tests (`growth` in `src/testing/growth.ts`, `growthAsync` for work that awaits, `growthAfterSetup` for work that changes what it works on, set up afresh before each run and not timed, or, where putting the input in a pod takes long, put there once per size and the pod put back as it was before each run, `builtOnce` in `solid`) time `queryCards` over 5,000 cards, `lapseIndex`, `chainIndexOf` and `statisticsOf` over years of answers, `instanceGraphOf` over an instance's cards and answers and over a document thousands of folders deep, a course's outline (`courseOutlineFromRecords`) over its chapters and steps, the learner's progress in it (`courseProgress`) over a chapter's steps, the statistics of many courses (`getCourseStatistics`) over as many of their answers, the release check's course rules (`courseProblems`) and its rules on text written in Markdown (`markdownProblems`) over many cards, steps and chapters and their text formats and over one distractor that many cards name in many languages, a draft's outline (`draftOutline`) over the chapters and steps, the documents a draft's change writes (`changedDocuments`) over many statements and over a chapter's many steps renumbered at once whose records are longer than V8 hashes, a draft's cards with their wrong options, as the Studio's outline and its step, chapter and question pages show them (`draftCardOf`), over many cards, many wrong options of one card and one wrong option that many cards name in many languages, and the changes to a card's many wrong options (`distractorChanges`), the deck health's cards that say the same (`duplicateCardsOf`) over many cards alike and over cards in Markdown whose plain text is longer than the bound on a term, which of many decks with long release links are copies of a library of as many decks (`libraryCopyTest`) and which of the library's decks they copy (`copiedTest`), a JSON-LD copy (`jsonLdOf` in `solid`) over many values of one property, a document the guest's pod on the device stores and changes (`createLocalPod` in `solid`) over many lines past the bound on a term, alike but for their end, the search of a Turtle text for its base and prefix declarations, its long IRIs and its nesting (`writeTurtle` in `solid`, and the refusal of a long IRI with dot segments in the client modules' contract tests), the shape check's report on a pod document and its check of a write (`createShaclShapeValidator` in `solid`, over an engine that answers at once) over a catalog's many links that aren't members and many dates it can't read, the longest stretch the shape check of a release holds the page for, over cards of many values each, in this process's CPU time (`createShaclShapeValidator` in `solid`), the SHACL engine's check of a graph and of each of its subjects (`createEngine` in `shacl`) over many subjects linking to a node with many types, the notes on a release's making (`makingNotesOf`) over many in one language, a draft's listing (`draftLibraryDeck`) and its release diff (`releaseDiff` and `simulateLearnerUpgrade`) over many sources, the draft as a release (`draftLibraryContent`) and a learner's upgrade to it over one wrong option that many cards name in many languages, a merge of drafts (`mergedDraft`) over many statements of one subject, the blank nodes a removal takes along (`withOnlyTheirBlankNodes` in `solid`) over many of one subject and many subjects naming one, many decks taken out of a catalog whose deck group lists many links, one of them no URL the app can write (`withoutDecks` in `solid`), the agent nodes of many authors that share a slug and a hash, alone and beside as many nodes other authors hold (`agentUrlsOf`), the agent nodes of many decks that share an author over as many counted nodes other authors hold (`agentNodesOf`, and a format update's `decksWithAgentsWithinBound`, `withDecks` and `decksSubjects` in `solid`), authors whose agent URLs are longer than any term, from a long subject or long names, at each place that keeps them (`TextMap`, `agentUrlsOf`, `deckAgents`, `withProvenance`, `deckReport`, `otherAuthorsOf`, a draft's listing, and `toDecks`, `deckSubjects` and `toLibraryDeckContent` in `solid`) and refused before anything is keyed by them (`deckToDraft`, and `withDeck`, a draft's entries, moved past the bound too, and a release assembled at a longer address, in `solid`), a catalog's decks (`toDecks` in `solid`) and a deck file's refusal (`readDeckFile`) over many decks and agents, a document's address as a server reads it (`documentKeyOf`) and whether a deck's documents are where they may be (`isDeckInPlace`) over a path segment with a long run of dots and spaces before its end, a document's cards (`toCards` in `solid`) and a release's, read and refused (`toLibraryDeckContent` in `solid`), over many cards that name one distractor in many languages, a catalog written over many licenses it no longer states (`withCatalog` in `solid`), a palette's color sets placed past many that another palette names (`withPalette` in `solid`), a deck's cards added from a release, or refused for a distractor many of them name, removed and brought to this app's format, one card's many distractors added and changed, a deck removed from a cards document another app wrote in, many decks of a catalog changed and removed at once, a deck removed beside many whose documents' addresses are longer than V8 hashes once spelled as a server reads them, catalog entries and review states brought to this app's format, review states removed, a day's answers removed, many month summaries dropped from the digest and as many receipts noted in it at once as it holds, many registrations of an instance renamed and removed in a type index, and the storages found in a profile that names a large extended profile document, against a pod in memory (`importDeck`, `applyCardChanges`, `removeDeck`, `editDecks`, `removeDecks`, `upgradeCards`, `upgradeDecks`, `upgradeReviewStates`, `applyReviewChanges`, `removeDay`, `updateDigest`, `renameInstanceRegistrations`, `removeInstanceRegistrations` and `discoverStorages` in `solid`), the receipts a visit notes in the digest it keeps (`createDigestStore`) over a digest of as many, a subject's many values set, removed or added in one call (`setIriAll`, `setStringAll`, `removeLiteralAll` and `addAll`, in the client modules' contract tests), a property's values each in a language or of a datatype of its own, read (`getTermAll` and `getLiteralAll`, in the client modules' contract tests), a card and a review state copied from another deck with many properties, with many values of one, and with many values of one each in a language or of a datatype of its own (`applyCardChanges` and `applyReviewChanges` with what they carry, in `solid`), the credential gate over as many reads as instances registered, each on a server of its own (`createOwnPodGate` in `solid`), the Studio's graph layout and routes over a deck's cards, its card History tab and the learner's card page's history over many answers that name one of a card's many wrong options, and the Studio's cut of a label (`drawnLabel`), which must not grow with the label at all, over one millions of characters long. A draft's change of the notes of its making or its contact, beside many other statements, is timed against one pass over them (`idsInUse`): it must take under six times as long, where comparing every statement by its value took many times that. The id assistant's suggestions and checks (`questionIdFor`, `questionIdBefore`, `chapterIdFor`, `stepIdFor` and `idProblem`), asked on each of many versions of a draft with many other statements that an edit of a chapter's text makes, one per keystroke, and with many ids a suggestion steps past, are timed against one pass over them too: they must take under four times as long, where gathering the taken ids for each version, or stepping past those ids again, took many times that. |
| Application | ports | Fake ports are injected (`vi.fn` per method): the fixtures and fake ports in [fakePorts.ts](../packages/core/application/src/testing/fakePorts.ts), and `NO_PORTS` ([noPorts.ts](../packages/core/application/src/testing/noPorts.ts)), which other packages' tests spread too, for the ports a test doesn't use. Each slice is tested in its own `<feature>.test.ts`, the stores the slices share in theirs. No module mocking. |
| UI | `UseCases` prop | Screens render with a fake `UseCases`: `makeUseCasesFake` ([useCasesFake.ts](../packages/ui/src/test/useCasesFake.ts)) makes every slice's fake ([test/fakes/](../packages/ui/src/test/fakes/)) in one object, each calling the others through it. A screen that takes a slice (the trial's) can be given that slice's fake alone. Assertions use testing-library queries. Query-dependent components get a fresh `QueryClient` (retries off). |
| Infrastructure mappers | none needed | Pure `Dataset`/`Subject` → domain functions, fed in-memory datasets built with `datasetFrom`/`buildThing` ([datasets.ts](../packages/adapters/solid/src/testing/datasets.ts)). |
| Infrastructure I/O shells | injected `fetch` + `vi.mock` | The client's modules (`@solid-memo/solid-client/resources`, `/rdf`, `/session`) are mocked, or given a fake (`fakeSessionClient.ts` in `packages/adapters/solid/src/testing/`); the tests assert the shell's fetch → map → return. Only the clients' own tests use a client's libraries: `inrupt-client`'s run each module's contract, in [src/testing/contract/](../packages/adapters/solid/src/testing/contract/), against its own modules, and test beside it what is the library's alone ([vendor-code.md](vendor-code.md#cost-of-swapping-a-vendor)). `solid-memo-client`'s tests run the same contract against its own. The contract holds both clients to reading no RDF-star in JSON-LD, which keeps the parser from holding annotated top-level nodes to the end, in time growing with their square; it stands in for a growth test there. |
| Shapes (`packages/adapters/shacl/`, `packages/adapters/solid/src/conformance.test.ts`) | the real engine | The real `rdf-validate-shacl` over the real shapes in `ns/shapes/`: fixture documents under `packages/lib/vocab/fixtures/` pass or fail as a table says. A record written through every descriptor, and every migration step's output, conforms (`conformance.test.ts`). Every library deck passes too, by `npm run library:check` ([deck-library.md](deck-library.md#checks)). Shape documents are read as the browser reads them, through a `fetch` that serves the repository's files at their IRIs (`shapesFetch` in [sources.ts](../packages/lib/vocab/tooling/sources.ts), a `Response` with its `url` set). |
| The round trip (`packages/adapters/solid/src/releaseDrafts.<n>.roundtrip.test.ts`) | the real draft adapter | Every release in `decks/` becomes a draft in a pod kept in memory, as an import makes one, is read back as the Studio opens it, and is published again at its own address (`assemble`), its triples coming back apart from what publishing sets (the format versions, its time of change), a blank node compared by what it says. Its task, `test:roundtrip`, in `npm run check`, runs again only when `decks/`, `ns/` or the package change. The releases are dealt into `ROUND_TRIP_FILES` files of about the same size, the largest first, each to the smallest file so far (`libraryReleaseShards` in `src/testing/releaseShards.ts`), whose tests hold that each release is in exactly one (`releaseShards.library.test.ts`) and that each file is there. The task runs the other tests that read the whole library too (`*.library.test.ts`). A release whose round trip passed is skipped while its text, the code that made the trip (`solid`, the packages it depends on, `ns/`, the lockfile and the shared test setup) and `SOLID_CLIENT` are as they were: a round trip reads the release alone. The keys are files in `~/.cache/solid-memo/round-trip/` ([releaseCache.ts](../packages/adapters/shacl/node/releaseCache.ts)); deleting the folder runs every round trip again. The unit tests take three releases the same way: a course, one with blank nodes, a plain deck. |
| The pod snapshots (`packages/adapters/solid/src/podSnapshots.roundtrip.test.ts`) | the real adapters, wired as the app wires them (`wiredApp`) | One scenario (`src/testing/podScenario.ts`) writes a pod through the use cases, the same every time: a fixed clock, ids counted from one, in UTC. It holds every kind of data, each with every term its shape names. What it writes equals the newest snapshot in `packages/lib/vocab/fixtures/pods/`, or is the next one, written with `-u` and committed. For each snapshot, the app reads every value of its `<n>.records.json`, and saving what it read back leaves each document as it was, the digest aside. `semver-public-api-declaration/frozen/pods.txt` holds each file's hash ([releasing.md](releasing.md#what-never-changes)). It runs in `test:roundtrip`. |
| The pod exchange (`packages/adapters/solid/src/testing/podExchange.ts`, run by `scripts/exchangePods.ts`) | the real adapters, in two checkouts | A release writes the scenario's pod, this checkout uses it as a learner would the day after (`usePod`) and loses nothing it said of a subject, then the release reads it, each value as this checkout read it, and saves it back, no save refused and each document as it was. The runner ships with each release, so its steps, its two variables and its three files keep their names. Not part of `npm run check`: CI's `library` job runs it. |
| What a write keeps (`packages/adapters/solid/src/writes.preserve.test.ts`) | the real adapters, wired as the app wires them (`wiredApp` in `src/testing/wiredApp.ts`) | A pod in memory is built through the use cases, so it holds every kind of data the app writes, with a guest's study beside it. It is then seeded with what a later version of the app may add ([vocab.md](vocab.md#versioning-policy), `src/testing/laterData.ts`): a term outside every shape on each subject, a subject of a new class in each document, and a review state of a new scheduler beside each state. A color set, whose shape is closed, and the digest's subjects, which are worked out anew, get no term. A table has a row per use case, typed over `UseCases`, so a use case without a row fails the typecheck. Each row runs its use case on a copy of the pod. After every request that writes, and at the end, each seed is still in its document, or the row says why not: the use case removes the subject, moves it (the seed is then at the new address) or copies it (the copy has the seed too). A subject of a later version's is never changed. The same file lists every kind of data as its own or worked out from other data, typed over the shapes' names, and each kind that is worked out has a case: the source is changed as a writer that knows nothing of it would, and the app reads the source again, not what was worked out. |
| The library (`packages/adapters/solid/src/libraryReleases.library.test.ts`) | the real library adapter | Every release in `decks/` and the index, read as the app reads them, in the round trip's task, through `createSolidDeckLibrary` over a fetch serving the repository's files at their IRIs. The index lists every deck, and each release reads with all its cards (its retired ones retired). A course's outline has every chapter and step it uses, each asking cards the app can ask (a back and at least two distractors). The library check validates the releases; this tests what the app makes of them. Its rules (`packages/core/domain/src/release/`) have their own tests, and a golden test, `packages/adapters/shacl/node/deckLibrary.golden.test.ts`, keeps as text what they say of published releases with faults put in. |
| Markdown (`packages/lib/markdown/`) | none needed | Pure functions over strings: every node in both profiles, the folds, the chunks of a step's theory, each rule for a release (`markdownProblems`), the limits at every entry point, and the cmark and commonmark.js pathological inputs at the length cap read in time linear in their length, and the costliest shapes the work budget lets through within a small multiple of text like a course's step of the same length ([markdown.md](markdown.md#limits)). |
| The docs' diagrams (`packages/build-tools/`) | an injected `launch` | What a block must have, the settings, the keys and `checkSvg` are pure functions (`diagrams.test.ts`); `FONT_CHARS` is held to the `cmap` of the installed Fredoka file, read from its WOFF2. `drawDiagrams.test.ts` draws through a fake browser (`evaluate(fn, arg)` calls `fn(arg)` in node), a fake `mermaid` and `document.fonts`, covering the drawing page's callbacks: cache hits, a hit failing `checkSvg`, misses written under a temporary name, the font's notice in every drawing, a block Mermaid refuses at the page's line, Chromium missing when drawing is required or optional, and `DOCS_DIAGRAMS=skip`, in CI too, drawing nothing and starting no browser. One test, the only one of the real launch, draws a flowchart, a sequence diagram and a state diagram in both themes in the real Chromium with the official Mermaid (timeout 120 s); `DOCS_DIAGRAMS=skip` skips it, so the package's coverage and `npm run check` fail ([markdown.md](markdown.md#diagrams)). |
| The docs as a site (`packages/build-tools/`) | an injected `Io` and `draw`, a fake browser | `docsSite.test.ts` renders docs held in memory: each kind of link from the README and from a page, and that no address starts with `/`; every problem, with its file and line; escaping; the page's frame, the figure and the figure without drawings; the font's license beside the drawings and in the footer of a page with a figure; and an archive. It renders the repository's own `docs/` with a fake `draw`, each page with as many links, tables and figures as its source, so a docs edit that breaks a link fails `npm run check`. The task's inputs hold `docs/` and the Markdown at the root. `publishDocs.test.ts` runs the Vite plugin's build hook and its dev server's middleware with a fake browser ([markdown.md](markdown.md#the-docs-as-a-site)). |
| A release's docs as an archive (`scripts/docsArchive.ts`) | an injected `Io` and `draw` | `docsArchive.test.ts` packs the repository's own `docs/` with the system's `tar` and a `draw` like `drawDiagrams`, then lists and unpacks the archive: every entry under `docs/`, in order, the font's license among them, every drawing safe (`checkSvg`) with the font's notice. A page links the release's tag and the latest docs at the site's origin (read from `CNAME`, as the site's build does), and is never indexed. Nothing is written when the diagrams weren't drawn, a drawing is unsafe or lacks the notice, or the docs have problems. The script's own `draw` is held to drawing in Chromium under `DOCS_DIAGRAMS=skip` too, and its repository address to `apps/web`'s `.env` files, as the site's build reads it ([deployment.md](deployment.md#a-releases-docs-as-an-archive)). |
| The version a deployed site states (`scripts/siteVersion.ts`) | an injected `Io`: the site's files in memory, the repository's version | `siteVersion.test.ts` gives a built site the repository's version: the app's page and every page of the docs state it, and nothing else changes. A page that states none is named, and nothing is written; a site not built, a version that isn't `X.Y.Z` or a call without one folder is refused. `withSiteVersion` (`config.test.ts`) and `withDocsVersion` (`docsSite.test.ts`) make a page the one a build at the new version writes. |
| The built site (`apps/web/src/build.test.ts`) | Vite's build API | Builds the site as `vite build` does, without writing it. The bundle has no HTML sink but Preact's own. The [Studio](studio.md) is a chunk loaded only lazily, with its messages in English. Each other language's messages are a chunk the page fetches only when it speaks that language ([i18n.md](i18n.md#loading-a-language)). What the page loads up front (its entry and the chunks that imports) is at most `UP_FRONT_BUDGET_KB` of gzipped JavaScript, a ceiling with wide room over what it weighs: it catches a large part, such as the Studio or another language's messages, coming up front, not a small change's growth. The budget rose from 600 to 610 for the Studio graph's messages in each language, to 620 for the palettes, the text sizes and preferences format 6 (which the preferences' screen and the first instance read need), to 630 for the palette editor, its messages in each language and the built-in palettes' colors it starts from, and to 640 for the cram of the leeches and its messages in each language. It fell to 420 when the other languages' messages stopped coming up front, and to 405 when the Studio's messages moved to its chunk. It rose to 407 for the limits on what a release, a deck file and the deck groups take in, to 408 for the check of the identity provider's issuer, to 409 for the check of the terms a JSON-LD context defines, and to 414 for n3 2.13, whose store, lexer and parser grew. It rose to 500 so that small changes don't each have to raise it, and to 550 when those changes had used that room up. Past the budget, the test names the largest modules; a change that needs the weight raises the budget, saying why. Up front, each package comes once, from one folder of `node_modules`. The root `package.json` lists `readable-stream` 4, which n3, jsonld-streaming-parser and rdf-dataset-ext need: without it, npm puts `readable-stream` 2, which some development tools need, at the top of `node_modules`, and a copy of 4 beside each of the three, and the page would bundle each copy. The page's Content Security Policy must still let its inline script run ([markdown.md](markdown.md#safety)). Of the published docs, it checks a page per `docs/*.md`: the docs' policy before anything it loads, no script, style or event handler, one heading of level 1, a title, a description, its canonical address, ids of its own, `docs.css` its one stylesheet; no address from the site's root or to a Markdown file; every link to a heading, page or file of the site, a file or folder of the repository at the commit built, or an http(s) address; a figure per Mermaid block, its light and dark drawings safe (`checkSvg`) with the font's notice, and the font's license beside them; a sitemap of every page; and every address `publiccode.yml` names on the site's domain, its `documentation` among them, served. It draws in the real Chromium; under `DOCS_DIAGRAMS=skip` it checks that every figure shows its source, and draws nothing. The task's inputs hold `docs/`, `ns/`, `decks/`, `CNAME`, the root's `package.json`, `publiccode.yml`, and the Markdown at the root. |
| Generated code | drift test | `packages/lib/vocab/tooling/generate.test.ts` renders the generators' output and compares it with the committed files; generated modules are data only, so importing them covers them (`packages/lib/vocab/src/generated.test.ts`). |
| End to end | real Solid servers | `e2e/pod/` wires the real use cases and Solid adapters as `createAppUseCases` does, over a fetch that records every request, against Community Solid Server 7 and 6 and node-solid-server 6 and 5. |
| UI stories (`packages/ui/src/**/*.stories.tsx`) | `UseCases` prop, in the Storybook's frame | [stories.test.tsx](../packages/ui/src/stories.test.tsx) draws every story with its fakes, as the Storybook draws it, and runs its `play`; a component's file without stories fails it ([storybook.md](storybook.md#stories-are-tests)). |
| User journeys | the built app in a browser | `e2e/journeys/` drives the app through whole journeys ([User journeys](#user-journeys)). |

```mermaid
graph LR
    accTitle: How each layer is tested
    accDescr: Pure functions are tested with plain calls, use cases with fake ports, components with fake use cases, mappers with in-memory datasets and I/O shells with mocked client modules.
    D["domain<br/>pure fns"] -->|plain calls| T1[tests]
    A["application<br/>use cases"] -->|fake ports| T2[tests]
    U["ui<br/>components"] -->|fake UseCases| T3[tests]
    M["infra mappers<br/>pure fns"] -->|in-memory datasets| T4[tests]
    S["infra I/O shells"] -->|vi.mock client modules| T5[tests]
```

## Conventions

- Tests are colocated: `foo.ts` ↔ `foo.test.ts`.
- Vitest runs a package's test files at once, each on a worker, but a
  file's tests one after another. A file of slow tests is split into
  files of about the same time, by what they test, their shared setup
  in `src/testing/`. The deck repository's growth tests are
  `solidDeckRepository.<what>.growth.test.ts`, over
  `packages/adapters/solid/src/testing/deckWrites.ts`.
- A file of growth tests whose setup takes long is
  `<subject>.growth.test.ts`, with nothing but growth tests: `test`
  leaves those files out, and their task, `test:growth`, runs them
  without coverage, in `npm run check` and in CI's `growth` job. What
  is reached only by them is reached by a test of `test` too, so each
  package's coverage holds without them. The growth tests in other
  test files run in `test`, as they are quick. The round trip of the
  library's releases is `releaseDrafts.<n>.roundtrip.test.ts`
  ([Strategy per layer](#strategy-per-layer)).
- `solid`'s unit tests read only the library's decks that
  `LIBRARY_DECKS` lists
  ([libraryDecks.ts](../packages/adapters/solid/src/testing/libraryDecks.ts)),
  and the index as `npm run library:index` would make it for those decks
  alone. `solid#test`'s inputs name those decks' folders, not all of
  `decks/`, so a new deck, or a new release of another, doesn't run
  them again. A setup file guards node's file reads: a test that reads
  another deck, or lists `decks/`, fails, and a test of the list holds
  it to the inputs in `turbo.json`. A test that reads the whole
  library is `<subject>.library.test.ts`, which runs in the round
  trip's task, `test:roundtrip`.
- Test files follow the same import boundaries as their subject
  ([boundaries.md](boundaries.md)); `packages/adapters/shacl/src/testing/turtle.ts`
  parses Turtle through `src/turtleDocument.ts` for the SHACL tests.
- Node tooling tests may read the repository's `ns/` and `decks/`
  (through `NS_ROOT` and `DECKS_ROOT`) and the vocab package's `vendor/`
  and `fixtures/` (through `VOCAB_ROOT`) as their fixtures.
- `@tanstack/react-query` must be inlined in the vitest server deps so
  the `react → preact/compat` alias applies (`apps/web/vitest.config.ts`,
  `apps/studio/vitest.config.ts` and `packages/ui/vitest.config.ts`).
