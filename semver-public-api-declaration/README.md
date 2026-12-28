# The public API

What Solid Memo's versions promise ([docs/releasing.md](../docs/releasing.md#the-public-api)),
written down one promise a line. The docs the site serves at `/docs/`
are not among them, so no file here lists their addresses. Each file is written by a test in the
package whose code it reads, and that test fails when the code and the
file disagree. To write a file again after a change you meant, run its
test with `-u`, and commit the file with the change:

```sh
npm run test:unit -- packages/ui/src/ui/routes.api.test.ts -u
```

| File | What it promises | Written by |
|---|---|---|
| [formats.txt](formats.txt) | For each kind of data, the oldest format version the app reads | [formats.api.test.ts](../packages/core/domain/src/shapes/migrations/formats.api.test.ts) |
| [routes/app.txt](routes/app.txt) | The hashes that open the app's screens | [routes.api.test.ts](../packages/ui/src/ui/routes.api.test.ts) |
| [routes/studio.txt](routes/studio.txt) | The hashes that open the Studio's screens | [routes.api.test.ts](../apps/studio/src/ui/routes.api.test.ts) |
| [browser-storage/](browser-storage/) | What each package keeps in the browser: storage keys, the guest pod's IndexedDB, Web Locks | `browserStorage.api.test.ts` in each of browser, solid-client, solid, solid-memo-client, ui and studio |
| [self-hosting.txt](self-hosting.txt) | The `VITE_*` variables, the build and start commands, the folder the build writes, the Client ID Document's address | [selfHosting.api.test.ts](../scripts/selfHosting.api.test.ts) |
| [frozen/formats.txt](frozen/formats.txt) | For each kind of data, the format version the app writes, which never moves | [formats.api.test.ts](../packages/core/domain/src/shapes/migrations/formats.api.test.ts) |
| [frozen/pod-layout.txt](frozen/pod-layout.txt) | Where the data lives in a pod: its documents, the type index registrations, the profile links followed | [podLayout.api.test.ts](../packages/adapters/solid/src/podLayout.api.test.ts) |
| [frozen/browser-storage/](frozen/browser-storage/) | The version of each IndexedDB database | `browserStorage.api.test.ts` in each of browser and solid-memo-client |
| [frozen/pods.txt](frozen/pods.txt) | Every pod snapshot, and what the app read of it when it was made, each with its hash | [podSnapshots.roundtrip.test.ts](../packages/adapters/solid/src/podSnapshots.roundtrip.test.ts) |
| [frozen/published.txt](frozen/published.txt) | Every document published from `ns/` and `vendor/`, and each shape's hash | [published.api.test.ts](../packages/lib/vocab/tooling/published.api.test.ts) |
| [frozen/vocab.txt](frozen/vocab.txt) | Every term of the vocabulary, with its kind, range and domain, and every topic | [vocab.api.test.ts](../packages/lib/vocab/tooling/vocab.api.test.ts) |

When the code keeps something in the browser under a name that no file
in `browser-storage/` lists,
[browserStorageKeys.test.ts](../scripts/browserStorageKeys.test.ts)
fails. A new key comes with its line.

`npm run check:breaking -- --base origin/main` compares these files
with those where the branch left `main`. CI's `library` job runs it on
every pull request, in the merge queue and on every push to `main`,
each with its own base ([releasing.md](../docs/releasing.md#how-ci-holds-to-it)).
A line gone from a file here fails it, unless a commit says the change
breaks, or says why it does not in a
`Contract-Change: not-breaking <reason>` trailer. A line gone from
`frozen/` fails it whatever the commits say: what is published stays
published, and the formats, the place of the data in a pod and the
databases' versions never move, so that an older version of the app
keeps working on what a newer one saved; and a snapshot of a pod stays
as it was made, so that a newer version is shown to read what an older
one saved
([releasing.md](../docs/releasing.md#what-never-changes)). A line added
is a promise added, and needs nothing.

The folder is named for what it is: the public API that
[Semantic Versioning](https://semver.org/#semantic-versioning-specification-semver) asks a project
to declare, which decides whether a change is a major, minor or patch
release. It holds no server's API; Solid Memo has none. Until #1034 it
was named `api/`, and `npm run check:breaking` reads it under that name
at a commit from before then.
