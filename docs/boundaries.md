# Boundaries

Import rules between packages: a change that breaks them is wrong even
when it works.

## Enforcement

`npm run check:boundaries` ([checkBoundaries.ts](../scripts/checkBoundaries.ts))
runs in `npm run check` and in CI. It reads every workspace package's
imports and fails on:

- a relative import that leaves its package;
- an import the folders of `packages/` forbid
  ([architecture.md](architecture.md#packages), `ROLE_FOLDERS`);
- a workspace package the layer or the importing file may not use
  (the table below);
- a static import of a package that may only be loaded lazily;
- an entry point the importer may not use;
- an import of a package the importer's `package.json` doesn't
  declare (npm hoists it to the root, where it would still resolve and
  type-check);
- a node-only import (`node:*`, `n3`, `@solid-memo/turtle`,
  `@solid-memo/build-tools`, any package's `tooling/` or `node/` entry) in
  browser code, `n3` in `solid-memo-client` and in `inrupt-client`'s
  `linearDataset.ts` aside;
- an import of a Solid client library, any `@inrupt/` package, from
  any file but `inrupt-client`'s and `shacl`'s Turtle reader, tests
  aside, and from any file of `solid-memo-client` or `solid-client`,
  tests included ([below](#the-solid-client-libraries));
- an import of `@inrupt/solid-client`'s access control from any file
  but the public-read grant's, tests aside ([below](#access-control));
- an import of a raw getter of the RDF module from any file of `solid`
  but `records.ts` and the shape check, tests aside
  ([below](#reading-pod-data)).

Test files follow their subject's rules and, like the vitest configs,
may use the root `package.json`'s shared test tooling. A package's Vite
and Vitest configs may import the root's shared setup:
`vitest.shared.ts` and the Solid client switch,
`scripts/solidClient.ts`.

### An example

A screen in `ui` may import `application` (the [table](#layers)
below):

```ts
// packages/ui/src/ui/DeckListContainer.tsx
import type { UseCases } from "@solid-memo/application/useCases";
```

It may not import an adapter, such as the guest's pod in `solid`:

```ts
// packages/ui/src/ui/SomeScreen.tsx
import { createLocalPod } from "@solid-memo/solid/localPod";
```

The check names the file and rule per problem, and fails:

```text
packages/ui/src/ui/SomeScreen.tsx: @solid-memo/ui may not import @solid-memo/solid.
packages/ui/src/ui/SomeScreen.tsx: imports @solid-memo/solid, which package.json does not declare.
2 boundary problem(s).
```

The fix is a use case on `UseCases`, with `composition` wiring the
adapter behind its port. A rule that allows only some files names them;
importing the composition root anywhere in `apps/web` but its entry
point gives:

```text
apps/web/src/App.tsx: only files matching /^src\/main\.tsx$/ may import @solid-memo/composition.
```

With no problem, the check prints "Every package keeps to its
boundaries."

## Layers

| Package | May import | Only from |
|---|---|---|
| `turtle` | — | |
| `markdown` | — | |
| `vocab` | `turtle` | `turtle`: `tooling/` only |
| `build-tools` | `vocab`, `turtle`, `markdown` | `vocab`: `tooling/root` alone (the repository's folders); `turtle` for the docs' index ([markdown.md](markdown.md#the-docs-index)); `markdown` to render the docs ([markdown.md](markdown.md#the-docs-as-a-site)) |
| `domain` | `vocab` | |
| `application` | `domain`, `vocab` | |
| `shacl` | `domain`, `vocab`, `turtle`, `markdown` | `turtle`, `markdown`: `node/` only |
| `solid-client` | `domain`, `vocab` | |
| `solid` | `application`, `domain`, `vocab`, `shacl`, `solid-client` | |
| `inrupt-client` | `solid-client`, `domain`, `solid` | `solid`: tests only, for the contract. No package the app is made of imports it: the build puts its modules in place of those `solid-client` declares ([below](#the-solid-client-libraries)) |
| `browser` | `application`, `domain` | |
| `ui` | `application`, `domain`, `vocab`, `markdown` | `markdown`: `src/ui/` only |
| `composition` | `application`, `domain`, `vocab`, `solid`, `solid-client`, `browser` | |
| `web` | `application`, `domain`, `vocab`, `ui`, `composition`, `studio`, `build-tools` | `composition`, and `studio` with a dynamic `import()`: `src/main.tsx` only; `build-tools`: `vite.config.ts` (the site's build, which renders the docs) and tests only |
| `studio` | `application`, `domain`, `vocab`, `ui` | |
| `e2e-pod` | `application`, `domain`, `vocab`, `solid`, `solid-client`, `solid-memo-client` | `solid-memo-client`: `signedInClient.ts` only, which signs in to a Linked Web Storage server |
| `solid-memo-client` | `solid-client`, `solid` | `solid`: tests only, for the contract. No package the app is made of imports it: the build puts its modules in place of those `solid-client` declares when `SOLID_CLIENT` names it |
| `e2e-journeys` | `ui`, `studio` | `ui` and `studio`: `harness/strings.ts` only, for their messages |

Browser code is the `src/` of `markdown`, `vocab`, `domain`,
`application`, `shacl`, `solid-client`, `solid`, `browser`,
`composition`, `ui`, `web`, `studio`, `inrupt-client` and
`solid-memo-client`.

## Vendor libraries

Each library is a dependency of, and allowed in, only the packages
listed:

| Library | Package | Notes |
|---|---|---|
| `@inrupt/solid-client`, `@inrupt/solid-client-authn-browser` | `inrupt-client`, `shacl` | ([below](#the-solid-client-libraries)); `shacl` uses `@inrupt/solid-client` in `src/turtleDocument.ts` only, to parse shapes; its access control only in `inrupt-client`'s `src/access.ts` ([below](#access-control)) |
| `@inrupt/solid-client-authn-core` | `solid` | tests only: the sign-in library's own DPoP proof, for `authFetch`'s tests |
| `@tanstack/react-query`, `preact` | `ui`, `web`, `studio` | components; in `web`, `main.tsx`, which renders the page, and `App.tsx`, the page; in `studio`, its screens |
| `@fontsource/*`, `@fontsource-variable/*` | `ui`, `build-tools` | in `ui`, `src/style.css` only; in `build-tools`, `@fontsource-variable/fredoka` in `src/drawDiagrams.ts` only, to embed Fredoka in the diagrams ([markdown.md](markdown.md#the-diagrams-font)) |
| `rdf-validate-shacl`, `rdf-validate-datatype` | `shacl` | `src/engine.ts` only, loaded lazily; `rdf-validate-datatype` for its registry of datatype checks ([validation.md](validation.md#flow)) |
| `markdown-it`, `markdown-it-cjk-friendly` | `markdown` | `src/parse.ts` only; the package's API is its own types, never markdown-it's tokens ([markdown.md](markdown.md)) |
| `n3` | `turtle`, the node tooling of `shacl`, `e2e-pod`, `solid-memo-client`, `inrupt-client` and `solid` | in `e2e-pod`, the server contract and the tests; in `solid-memo-client`, in the browser too; in `inrupt-client`, `src/linearDataset.ts` only, in the browser too: the Turtle parser Inrupt's library is given, and the terms of a dataset's quads ([below](#files-without-a-vendor-library)); in `solid`, tests only |
| `jsonld-streaming-parser` | `inrupt-client`, `solid-memo-client` | the JSON-LD parser, in each client's `src/resources.ts` only; in `solid`, the contract's tests only |
| `oauth4webapi` | `solid-memo-client` | Solid-OIDC sign-in |
| `fake-indexeddb` | `browser`, `composition`, `solid-memo-client` | tests only: IndexedDB in node, for the guest's pod's store and the sign-in session |
| `@playwright/test` | `e2e-journeys` | drives the built app in Chromium, Firefox and WebKit; the harness talks to the Solid server with its request API |
| `axe-core` | `e2e-journeys` | `pages/App.ts` only, which loads its build into the page: checks the screen each journey step ends on for accessibility ([testing.md](testing.md#user-journeys)) |
| `mermaid`, `playwright` | `build-tools` | `src/drawDiagrams.ts` only, both node-only in the check: Mermaid draws the docs' diagrams in Chromium, which `playwright` starts ([markdown.md](markdown.md#diagrams)); development tools, not shipped ([vendor-code.md](vendor-code.md#maturity)) |

## The Solid client libraries

The rest of the code reaches a Solid client only through the modules
[packages/adapters/solid-client/](../packages/adapters/solid-client/README.md) declares
or holds, so either client takes the place of the other there alone
([vendor-code.md](vendor-code.md)). `solid-client`, the seam, imports
no library:

| Module | What it has |
|---|---|
| [interface.ts](../packages/adapters/solid-client/src/interface.ts) | the types the other modules take and give, `HttpError`, the sign-in client's interface and the grant's type |
| `rdf.ts`, `resources.ts`, `session.ts`, `access.ts` | what a client gives, declared with no body: the data model (datasets and their subjects, read and built, many subjects set or removed in one pass), reading and writing pods (conditional reads and writes among them, and the Turtle and JSON-LD parsers), the sign-in client, and the public-read grant ([below](#access-control)) |
| [readLimits.ts](../packages/adapters/solid-client/src/readLimits.ts) | the limits a read of a release, or of an instance's documents outside the user's own pod, takes in, the bounds every read keeps on a Turtle text's base and prefix declarations, on the long IRIs the parser resolves, on how deep it nests and on the length of each term, the fetch that holds a body to them, the tally that holds its triples to them, and the parts a parser is given a text in, to be stopped between them |
| [linkHeader.ts](../packages/adapters/solid-client/src/linkHeader.ts) | the bound on the `Link` and `WAC-Allow` headers of a response, dropped past it before any parser reads them |
| [sparqlUpdate.ts](../packages/adapters/solid-client/src/sparqlUpdate.ts) | the SPARQL Update bodies of the app's PATCH requests |
| [turtleWriter.ts](../packages/adapters/solid-client/src/turtleWriter.ts), [writableTerms.ts](../packages/adapters/solid-client/src/writableTerms.ts) | the Turtle a write sends, and the terms it can't write as they are |
| [providerRedirect.ts](../packages/adapters/solid-client/src/providerRedirect.ts) | the sessionStorage key a sign-in client marks the tab under while it waits on the identity provider, the same whichever client is in place |

The Vite plugin in [scripts/solidClient.ts](../scripts/solidClient.ts)
resolves every import of a declared module to the module of the same
name in the client `SOLID_CLIENT` names: unset, empty or `inrupt`,
[packages/adapters/inrupt-client/](../packages/adapters/inrupt-client/README.md), on
Inrupt's libraries; `solid-memo-client`,
[packages/adapters/solid-memo-client/](../packages/adapters/solid-memo-client/README.md),
on none ([solid-memo-client.md](solid-memo-client.md)). Each client
checks that it gives every declaration with its type
(`clientTypes.test.ts`), and no package imports either. Inrupt's
client also has these:

| Module | What it has |
|---|---|
| [linearDataset.ts](../packages/adapters/inrupt-client/src/linearDataset.ts) | a document read into a dataset in one pass, where the library takes time in the square of its size, a dataset's quads made one by one, where the library spreads a subject's into one call, a property's literals and blank nodes as terms in one pass, where the library joins its list at each language and datatype, and the Turtle parser it and `parseQuads` read with, on `n3`, for `resources.ts` and `rdf.ts` alone |
| [inrupt.ts](../packages/adapters/inrupt-client/src/inrupt.ts) | the library's objects behind the interface's types, for the other modules alone |

`shacl` may not import `solid`, so it reads a shape's Turtle with a
module of its own,
[turtleDocument.ts](../packages/adapters/shacl/src/turtleDocument.ts), as pod
documents are read.

With `SOLID_CLIENT=solid-memo-client`, the plugin puts that client's
`turtleDocument.ts` in place of `shacl`'s too. `solid-memo-client` and
`solid-client` import no `@inrupt/` package, tests included
(`VENDOR_NEVER_IN`), and no package imports either client (the layer
table).

`npm run check:boundaries`
([checkBoundaries.ts](../scripts/checkBoundaries.ts), `VENDOR_ONLY_IN`)
lets only `inrupt-client`'s files and `shacl`'s Turtle reader, outside
tests, import any `@inrupt/` package, with any import: named, a namespace, a subpath such as
`@inrupt/solid-client/universal`, or a dynamic `import()`. Such an
import elsewhere is reported once, not again by the access-control
rule. Tests mock the declared modules
(`@solid-memo/solid-client/resources`), not the libraries, and both
clients' own tests run the contract in
[packages/adapters/solid/src/testing/contract/](../packages/adapters/solid/src/testing/contract/)
([vendor-code.md](vendor-code.md#cost-of-swapping-a-vendor)).

## Files without a vendor library

A deck saved as a file, or read from one ([studio.md](studio.md#import-and-export)),
needs no library of its own:

- `solid` writes Turtle with the seam's writer,
  [turtleWriter.ts](../packages/adapters/solid-client/src/turtleWriter.ts), with the
  deck file's prefixes, and JSON-LD with
  [jsonLd.ts](../packages/adapters/solid/src/jsonLd.ts), a few lines over the
  triples. It reads both with `parseQuads`. Turtle is read with the
  parser pod documents are read with: the library's, on `n3`, but with
  no triple terms; so are the profile documents a WebID names. With
  `inrupt-client`, the parser is in its
  [linearDataset.ts](../packages/adapters/inrupt-client/src/linearDataset.ts),
  its only file that may import `n3`. JSON-LD is read with
  `jsonld-streaming-parser`, the parser the library uses, given a
  document loader that loads nothing, so that reading a file never
  fetches a context. `parseQuads` is in its
  [resources.ts](../packages/adapters/inrupt-client/src/resources.ts), its only
  file that may import `jsonld-streaming-parser` (`VENDOR_ONLY_IN`).
  With `SOLID_CLIENT=solid-memo-client`, that
  package's `resources.ts` reads Turtle with `n3`, writes it with the
  same writer, and reads
  JSON-LD with `jsonld-streaming-parser`, also with a document loader
  that loads nothing, and is its only file that may import it.
  Either client tells the JSON-LD parser to read no RDF-star, and `n3`
  to read no Turtle triple terms. A Turtle parse fails, too, at a
  triple that holds one, as an annotation or a reifier gives, which
  the option lets through. `jsonLd.ts` writes JSON-LD on either
  client.
- `browser`'s `FileExchange` port saves and opens files with what the
  browser has ([fileExchange.ts](../packages/adapters/browser/src/fileExchange.ts)):
  a `Blob` behind a link with `download`, and a hidden
  `<input type="file">`. The UI never touches a file.

## Access control

The app changes access in two places only: a published release becomes
readable by everyone ([studio.md](studio.md#publishing-a-release)), and
so does a public type index the app creates, never one already there
that it adopts ([data-model.md](data-model.md#discovery-chain)). Only two adapters
make that write: the `ReleasePublisher` port's,
[solidReleasePublisher.ts](../packages/adapters/solid/src/solidReleasePublisher.ts),
and the `InstanceRepository` port's,
[solidInstanceRepository.ts](../packages/adapters/solid/src/solidInstanceRepository.ts).
Each makes it with the grant it's given, through
[accessControlFetch.ts](../packages/adapters/solid/src/accessControlFetch.ts),
which lets the grant write only that document's own ACL or ACR.
[client/access.ts](../packages/adapters/inrupt-client/src/access.ts) has
`@inrupt/solid-client`'s `universalAccess.setPublicAccess`, read only,
for the document, writing its own ACL (Web Access Control) or ACR
(Access Control Policies). That fetch refuses another origin, or a
write of anything but `<document>.acl` or `<document>.acr`, whatever
the server names as the document's access control. No folder's
access control changes. With `SOLID_CLIENT=solid-memo-client`, the
grant is `solid-memo-client`'s `access.ts`, which writes the document's own ACL
or ACR with `fetch` and `n3`
([solid-memo-client.md](solid-memo-client.md#the-public-read-grant)).

`npm run check:boundaries`
([checkBoundaries.ts](../scripts/checkBoundaries.ts), `VENDOR_ONLY_FROM`)
lets only `client/access.ts`, outside tests, import `@inrupt/solid-client`'s
access control (`universalAccess`, the `acp_*` modules, the ACL
functions) or all of the library (`import * as`). Another client
module may import the rest of the library, never its access control.
At run time, the
[pod fence](#the-pod-fence) refuses any other module's ACL or ACR
write.

## Reading pod data

What the app reads of a pod or a release is data anyone may have
written, so it's read within bounds: how many values of a property,
how long a text, which IRIs ([shapes.md](shapes.md#bounds)). The raw
getters of [client/rdf.ts](../packages/adapters/inrupt-client/src/rdf.ts) read
every value of a property, with no bound. They're `getUrlAll`,
`getStringNoLocale`, `getLiteralAll`, `getTermAll`, `getInteger` and
the other `get…` readers of a property, `getPropertyAll` and
`propertiesOf`. So are the readers one value at a time, `eachUrl`,
`eachStringNoLocale` and `eachStringByLocale`.

`npm run check:boundaries` (`RAW_GETTERS` and `RAW_GETTERS_ONLY_IN`)
lets only these files import them, tests and test helpers aside:

- [records.ts](../packages/adapters/solid/src/records.ts), which reads every
  record and every term beside one within its bounds;
- the shape check,
  [shaclShapeValidator.ts](../packages/adapters/solid/src/shaclShapeValidator.ts),
  which judges a whole document as SHACL does and reads nothing into
  the app's models.

A mapper or an adapter reads through records.ts: a record, the terms
beside it, one field alone, or whether a subject has a class or a
value ([shapes.md](shapes.md#reading-and-writing)).

## The pod fence

Every pod adapter's one fetch
([appUseCases.ts](../packages/composition/src/appUseCases.ts)) passes
two fences before the guest's pod or the network:

- **The pod fence**
  ([podFence.ts](../packages/adapters/solid/src/podFence.ts), `createPodFence`)
  lets reads (GET, HEAD, OPTIONS) through and refuses other methods
  before they're sent (`writeRefused`), unless the address is safe to
  write (`isSafeWriteUrl` in
  [instanceLayout.ts](../packages/core/domain/src/instanceLayout.ts)). Such
  an address, as sent:
  - is http(s), with no query, fragment, dot segment or empty segment
    (`//`), and no two dots in a row anywhere in its path, which some
    servers strip;
  - has no path segment that ends in a dot or a space, which some file
    systems drop;
  - has no `:`, or `~` and a digit, plain or encoded, which Windows
    reads as another name of a file (a stream, a short name);
  - has nothing encoded a server might read as a step elsewhere or
    another name: a slash, backslash, percent sign, letter or digit, or
    an overlong byte;
  - isn't an access control or metadata resource (`.acl`, `.acr`,
    `.meta`, in any case).

  It holds for every write and sender (addresses come from pod data
  anyone may have written). Where the instance is known,
  adapters still check which documents its code may write
  ([data-model.md](data-model.md#where-an-instances-documents-are));
  the type index, the profile link, registrations, releases and copies
  are written outside instances.
- **The write fence**
  ([writeFence.ts](../packages/adapters/solid/src/writeFence.ts)) keeps an
  instance being moved or copied read-only
  ([guest-mode.md](guest-mode.md)).

The fences check the address a request asks for, not one a server
redirects it to. Behind them, the fetch that carries the user's
credentials follows no redirect, so a write never reaches an address
the pod fence didn't check. A write that redirects is refused
(`redirectRefused`), and a read that redirects is sent again as no one
([authentication.md](authentication.md#authenticated-requests)). That
fetch also refuses any address, read or write, that the proof of the
user's login would name another server for (`credentialsRefused`).

A read of another server, as the user or as no one, has deadlines
([readDeadline.ts](../packages/adapters/solid/src/readDeadline.ts),
`withReadDeadline`). The server has 10 seconds to start to answer, and
10 seconds for each next part of the body. A read of a server that isn't
the user's pod has two minutes for the whole read as well, its body
included. That holds for a read as no one, and for every read as the
user outside their storages and the folders they entered on this page:
an instance registered elsewhere, its `meta.ttl`, its deck documents
and its releases among them. Past any of them, the read is aborted and
fails with `podNoAnswer`, which the app tries again
([style.md](style.md#typescript)). The deadlines start once a read is
sent: a read the rate-limit gate holds while its server's wait lasts
isn't given up for the wait
([architecture.md](architecture.md#a-request-on-its-way-to-a-pod)). Without them, a server that never
answers, or answers and then sends its body slowly or not at all, keeps
a screen loading for good. A read of the user's own pod, a document or
a folder, takes as long in all as its body keeps coming, so a large
document on a slow connection still downloads. The reads that find the
user's storages, their profile among them, have the two minutes, since
every other read as the user waits on them. While their storages can't
be found, every read has the two minutes. A catalog may name a deck's
documents on any server, and the data check and the statistics wait on
reading them. The check gives the documents outside the instance's
folder one minute in all, every read of them included, and names those
it couldn't read; every other read ends at its own deadline
([validation.md](validation.md#flow)). The statistics leave a deck
whose documents fail to be read out until a later read. Two minutes is
far longer than the largest release in the library takes to download.
The deck library holds a read of a release added from a link to two
minutes of its own too, its check left out
([deck-library.md](deck-library.md#from-a-link)). The guest's
pod, in this browser, has no deadline. A write has none either: one cut
off might still be saved, and only its answer says whether it was.
Adding an answer to the log is the one exception: it's added whole, so
one given up is added again later
([data-model.md](data-model.md#the-answer-log)).

The release publisher alone gets a second fetch for its access
control, through the same fences, whose pod fence lets a document's own
ACL or ACR (`<document>.acl`, `<document>.acr`) through, never a
folder's. It's used only inside the publisher's check, which allows the
release's two ([Access control](#access-control)). A Studio trial's
fetch allows only GET and HEAD ([studio.md](studio.md#the-trial)).

## The credential gate

The login's fetch sends the user's access token to any address it's
given. So the adapters that read and write an instance's data get
another fetch
([appUseCases.ts](../packages/composition/src/appUseCases.ts)). They're
the decks, cards, review states, answers, preferences, palettes, the
digest, the drafts, the instance check, the graph, a
deck's export, a Studio trial, and deleting an instance's data. Behind
the [pod fence](#the-pod-fence) that fetch passes the credential gate
([ownPodGate.ts](../packages/adapters/solid/src/ownPodGate.ts),
`createOwnPodGate`):

- **In the user's own pod** a request goes on as the user, a read or a
  write. The user's own pod is the storages their profile names and
  the instances they registered in a type index in the profile's own
  places (below). On this page it's also a storage they entered by
  hand and the folder they moved a guest's study into. Each
  counts with what's in it (`isInFolder` in `instanceLayout.ts`). For
  an instance in someone else's pod, only its own folder counts. It
  goes through the same fences and login fetch as any pod request, so
  it follows no redirect either. A registered instance outside the
  user's storages is anyone's to make, and another app may register
  it, so what's read there is held to `FOREIGN_LIMITS`, which match a
  release's ([deck-library.md](deck-library.md)). Only the due days
  of a deck's schedule (`sm:dueOnDay`) may be more there than the
  values one subject of a release may have for one predicate, as a
  schedule names a day for each day its prompts fall due
  ([validation.md](validation.md#the-write-check)). The
  storages and the folders entered on this page, a storage entered by
  hand trusted like one the profile names, are read as the user with
  no limits on size.
  The reads of the profile's documents are the exception, since
  they're made at every sign-in. The WebID document is held to
  `PROFILE_LIMITS`, a wide margin over the few triples a profile holds.
  The reads of it, each under that limit, are these: the storage
  lookup, the identity provider's lookup, the check of a session's
  issuer, the account's name, the developer tools' view of it, and the
  type index lookup. The provider's lookup is read as no one, at login
  and sign-in. The [issuer check](authentication.md#the-issuer-in-the-webids-profile)
  is read as no one too, on every load with a session. The type index
  lookup runs at every load, as the app lists the user's instances.
  The storage lookup holds the documents the WebID document names as
  more of the profile to them all together, and reads no more than
  `MAX_PROFILE_DOCUMENTS` of them. One outside the user's own storages,
  or the WebID's own pod when none is found, isn't read and doesn't
  count. The type index lookup holds each of
  them, and the preferences file, to `PROFILE_LIMITS` on its own, and
  reads no more than `MAX_PROFILE_DOCUMENTS` of them too. A WebID
  document past them fails the sign-in and the lookup, and a further
  document past them, or past that count, is left out.
- **Anywhere else** a read is sent as no one (`credentials: "omit"`),
  and a write is refused before it's sent (`writeOutsidePod`). A
  catalog may name a deck's documents on any server
  ([data-model.md](data-model.md#where-an-instances-documents-are)), and
  what such a document says of itself never makes it writable. Such a
  read is held to `FOREIGN_LIMITS` too. The gate goes by the address
  alone. So a deck's document in the user's own pod is read as no one
  before it reaches the gate, unless it's the instance's. That's one in
  the instance, or in a storage of the user's that holds the instance
  too. An instance attached from someone else's pod may name a
  document of the user's own.
- **Outside the user's storages**, the reads share a budget in a page
  session (`FOREIGN_READS_BUDGET`, `sharedReadBudget` in
  [readLimits.ts](../packages/adapters/solid-client/src/readLimits.ts)): four
  times `FOREIGN_LIMITS` in total, on top of the limits on each read.
  A catalog may list a thousand decks, each with two documents as
  large as a release. The reads as no one share one budget; the reads
  in a registered instance elsewhere have one for each server, so
  reads anywhere else never spend it. Those reads share a total
  over all their servers (`INSTANCE_READS_TOTAL`) and one allowance
  for reading again, since the app follows up to a thousand of them
  in a type index. As with releases read from a
  link ([deck-library.md](deck-library.md#from-a-link)), a document
  counts once, by its largest read, and reading it again comes out of
  an allowance of its own (`FOREIGN_REREADS`) while that lasts. Past
  the budget, such a read fails with a `ReadLimitError` until the page
  is loaded again, without asking the server. Only reads count: a
  write to a registered instance goes out whatever is spent. The
  storages and the folders entered on this page aren't part of it.
- **A read past its limits** fails with a `ReadLimitError`. So does
  a document the app reads into a dataset whose Turtle text has too
  many bases, a base that's too long or not plain, or too many
  prefixes, with limits or with none. So does one with an IRI longer
  than 512 characters that's relative or may hold a `.` or `..`
  segment. That holds for
  a deck's documents, a folder's listing and a profile alike. The
  document's own address counts toward a base's length, so a document
  of the user's at an address longer than 512 characters can't be read. Nor can one
  another app wrote with a base that has a `.` or `..` segment, unless
  it's a relative path with no colon, such as `<./>`: the parser
  removes those as it resolves it. The library's own reads of
  access controls aren't bounded so; they're the user's own.
- **The folders** are asked once a WebID and kept. The page asks for
  them again when it adds or removes one: a storage entered, an instance
  made, registered or deleted, a guest's study moved. An address outside
  them has them asked again at most once a minute, for an instance
  registered elsewhere. A failed ask fails the request.
- **A guest's pod** is this browser's, routed before the gate. Logged
  out, nothing is the user's. Only a guest's own instance may name a
  deck's document there, and a read as no one never goes there.

The profile, the storages, the type indexes and the instances'
registrations are read and written through the pod fetch, without the
gate. They're how the gate finds the user's own pod, and an instance
added by its address isn't registered until it's read. So is copying
an instance, and publishing a release; the releases a catalog links,
which the Studio lists for any instance it shows, are read through the
gate as the instance's data is. A release already at the address
being published to, or one being made public, is read under
`RELEASE_LIMITS`, since the instance may be on another server. Its
access control, read as it's made public, is read under
`ACCESS_CONTROL_LIMITS` on its bytes, its triples, their characters and
its declarations before the grant parses it, and held to
`MAX_ACCESS_CONTROL_SUBJECTS` subjects. These limits are small, because
the grant's library takes time that grows with the square of an access
control's subjects. The subject limit holds as well for a folder's
access control the server falls back to, which may be the user's own.
So a release under a folder shared through more rules than that can't
be made public: the grant fails. A read the grant makes of
the release, or of a folder above it, is held to `RELEASE_LIMITS`.
Once a request gets no answer or goes past its limits, the grant
fails. An
instance's `meta.ttl` is read through the pod fetch too, under
`FOREIGN_LIMITS`, since a folder added by its address is read as soon
as it's added. A release a draft follows is
read through `createOwnPodFetch`, which asks the same folders
([studio.md](studio.md#drafts)). A new draft copies a release or a
deck's cards into the instance, and a move or copy of cards copies a
deck's cards and review states into another of its decks
([studio.md](studio.md#moving-and-copying-cards)). So each is read as no
one outside the instance's pod: in neither the instance nor a storage
of the user's that holds it.

For the profile and the type indexes, the profile's own places stand
in for the gate
([profilePlaces.ts](../packages/adapters/solid/src/profilePlaces.ts)): the
WebID's origin, its document's, and the storages the WebID document
names. A document the profile links (`rdfs:seeAlso`,
`foaf:isPrimaryTopicOf`, `pim:preferencesFile`) is read as the user
only in one of the user's own storages, or in the WebID's own pod when
none is found. When that pod would be the whole origin, as for a WebID
document at its root, no such document is read. One anywhere else
isn't read at all, nor taken as part of the profile. A storage such a
document names counts only inside a storage already found.
A type index outside them may be someone else's, so the app takes it
as no index at all: it reads nothing in it, writes nothing there, and
offers to create the user's own, as for a missing index. Nothing such
an index registers is the user's, so no instance in it joins the
folders the gate sends credentials to. A profile whose index is on
another server names that storage (`pim:storage`) in the WebID
document for the app to use it. Of several links to an index, the app
takes one in those places.
These places say where the profile may be read, not where the app may
point it. One server may keep many users' pods on the WebID's origin,
so the app takes a type index, linked or entered by its address, only
when it's in one of the user's own storages
([data-model.md](data-model.md#discovery-chain)). It reads the
preferences file and writes a link into an extended profile only there
too. When no storage can be found, it still reads the indexes in those
places, but writes only to one in the WebID's own pod. It writes to
none when that pod would be the whole origin, or when the lookup
failed.

## Documents the app didn't write

A document the app reads from elsewhere is read, parsed and checked
off the page, in a worker
([validation.md](validation.md#off-the-page)). That's a release from a
link, a deck file, a release file, the documents an instance's check
reads, and every document outside the user's storages that the app
reads to show or study. The worker's code is `solid`'s own: its entry,
[offPageWorker.ts](../packages/adapters/solid/src/offPageWorker.ts), runs the
adapters' code ([offPageJobs.ts](../packages/adapters/solid/src/offPageJobs.ts))
behind a message interface
([offPageProtocol.ts](../packages/adapters/solid/src/offPageProtocol.ts)).
`composition` starts the worker
([offPageWorker.ts](../packages/composition/src/offPageWorker.ts), the
one module that imports it, with Vite's `?worker`) and puts the ports'
side in the page in place of the adapters'
([offPageAdapters.ts](../packages/adapters/solid/src/offPageAdapters.ts)).

- The worker makes no request of its own. Each request goes to the
  page, which makes it through the fences and the credential gate
  above, as the adapter in the page would, and sends back the answer.
  So a login never reaches the worker.
- The worker only reads: it refuses a request that would write before
  the page hears of it, and the page refuses one too. The page answers
  only the fetches the job was given, with only the headers a read
  needs.
- What comes back is what the port gives (a deck, a report), never a
  dataset. A document outside the user's storages read to be shown or
  studied comes back as its triples, which the page makes into its
  dataset in one pass, never parsing its text.
- The user's own storages, read to be shown, studied and written, stay
  in the page.

## Further rules

- UI components never import ports or adapters; they get `UseCases`,
  or the slices they use, as a prop. `ui`, the Studio and `web` may
  import any module of `application` but its `ports/`, and an adapter
  only the ports it implements (`browser`: `ports/device`), which
  `ONLY_ENTRIES` in `checkBoundaries.ts` checks.
- A screen never reaches the browser's storage itself. What it keeps on
  the device, such as how the deck list is folded, the languages chosen
  lately, the WebID to remember or the Studio's layout, goes through
  `DeviceValueUseCases`
  ([deviceValues.ts](../packages/core/application/src/deviceValues.ts)),
  which `App` gives the screens as the `DeviceValues` context
  ([deviceValues.ts](../packages/ui/src/ui/deviceValues.ts)). The screen
  says what a value looks like; the `DeviceStore` adapter
  ([webStorageDeviceStore.ts](../packages/adapters/browser/src/webStorageDeviceStore.ts))
  keeps it, with one guard and one bound for every value. The keys
  `index.html` reads before the first paint keep adapters of their own,
  as does the update journal.
- Generated files (`packages/lib/vocab/src/*.generated.ts`) are never edited
  by hand: change the vocabulary or the shapes in `ns/` and run
  `npm run generate` ([shapes.md](shapes.md), [vocab.md](vocab.md)).
- Modules reachable from `vite.config.ts` spell out `.ts` on relative
  imports. Vite can load the config with Node's own loader, which
  needs them.
  Imports between packages go through `exports`, with no extension.
- Only `composition` wires the layers together
  ([appUseCases.ts](../packages/composition/src/appUseCases.ts), and a
  Studio trial's [trialUseCases.ts](../packages/composition/src/trialUseCases.ts)),
  every port, or a "none" it means, such as a trial's `NO_DEVICE`.
  `apps/web/src/main.tsx` calls `@solid-memo/composition` with the
  site's own values (its name, where it's served, the build's), and
  renders its components.
- The Studio is loaded lazily (the [table](#layers)), a chunk of its
  own that learners never download ([studio.md](studio.md)).
- `ui`'s `src/style.css`, the site's stylesheet, imported by
  `apps/web/src/main.tsx`, styles `ui`'s components (none only the
  Studio shows) with the color roles of `src/palettes.css`, which it
  imports ([theme.md](theme.md#color-roles)).
- The Studio's stylesheet, `apps/studio/src/ui/studio.css`, imported
  only by `shell/StudioShell.tsx` (a relative import inside the
  package), so it ships in the Studio's chunk. Its rules hold only under
  `:root[data-surface="studio"]` ([studio.md](studio.md#layout)).

## Adding a dependency

1. Add it to the one package it belongs to
   (`npm install <lib> -w @solid-memo/<package>`).
2. If it performs I/O, put it behind a port in the module of
   `packages/core/application/src/ports/` for what is behind it,
   implemented in an adapter package.
3. Add it to the vendor table above.
