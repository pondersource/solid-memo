# Governance

How Solid Memo is run: who holds its domain and pays for it, where it
talks, who decides, how changes are merged and published, and what
happens if the maintainer steps away.
How to contribute is in [CONTRIBUTING.md](CONTRIBUTING.md).

## Who maintains it

Solid Memo is a volunteer project, with no income of its own. No
organization is committed to it, as a sponsor, a user or an employer of
its contributors. People may donate to the maintainer through
[GitHub Sponsors](https://github.com/sponsors/ixuz) ([Costs](#costs)).
Its one maintainer is Anton Wiklund
([@ixuz](https://github.com/ixuz)), who owns the
[solid-memo](https://github.com/solid-memo) GitHub organization.
[.github/CODEOWNERS](.github/CODEOWNERS) names the maintainers.

## The domain

The vocabulary, the shapes and the deck library live under
<https://solid-memo.com/>, at `/ns/` and `/decks/`
([docs/vocab.md](docs/vocab.md), [docs/deck-library.md](docs/deck-library.md)).
Every pod that uses the app holds data that points at those addresses,
so the domain has to stay with the project for as long as that data
matters. If it lapsed, the addresses would stop resolving, and someone
else could register the domain and serve different terms under them.

The maintainer registered solid-memo.com in his own name, at One.com.
It is renewed every year, automatically, and paid by him. Its expiry
date is public, in the `.com` registry's
[RDAP record](https://rdap.verisign.com/com/v1/domain/solid-memo.com)
and in WHOIS. What happens to it if the maintainer steps away is
[below](#if-the-maintainer-steps-away).

## Costs

The project pays for one thing: the domain. The code, its CI, the
site's hosting on GitHub Pages and the archives cost nothing, as the
repository is public. The maintainer pays for the domain himself, so
Solid Memo is not yet self-sufficient: it depends on him for its one
cost.

If you find Solid Memo valuable, to you or to the Solid ecosystem, you
may donate to the maintainer through
[GitHub Sponsors](https://github.com/sponsors/ixuz). Donations go to the
maintainer personally. They pay for the domain first, then for time
spent on Solid Memo. A donation is welcome, but it gives no say over the
roadmap, priorities or reviews: decisions are made in the open, as
[Where the project talks](#where-the-project-talks) describes.

## Where the project talks

All collaboration, maintenance, decisions and discussion about Solid
Memo happen openly and in writing, in the project's public,
asynchronous channels. That way every decision and its reasons can be
found and linked later, by anyone. It also lets anyone take part, in any
time zone and at their own pace, and leaves no one out of a
conversation they could not attend.

The project's channels are:

- [issues](https://github.com/solid-memo/website/issues), for bugs,
  features, decks and other work to be done;
- [Discussions](https://github.com/solid-memo/website/discussions), for
  questions and ideas that are still open;
- [pull requests](https://github.com/solid-memo/website/pulls) and their
  reviews, for changes;
- commit messages, for the decision each commit records
  ([CONTRIBUTING.md](CONTRIBUTING.md#commit-messages)).

Apart from the two exceptions below, there is no other channel. The
project runs no ephemeral or instant chat, such as Discord, Slack,
Matrix, IRC or direct messages, and no voice or video calls or
meetings. It endorses none that others run. People are free to talk
about Solid Memo anywhere; such talk is simply not part of the project.

Something said elsewhere, such as a private message sent anyway, a
conversation at an event, or an email that is not one of the two
exceptions below, decides nothing and counts for nothing until it is
written up in a public issue, discussion or pull request. A
maintainer or co-maintainer who receives such a message answers it by
pointing to the public channel, or by opening the thread there, and
does not carry on the conversation in private. This binds the
maintainers between themselves too.

There are exactly two exceptions. Both are confidential, and both are
still in writing:

- **Security vulnerabilities** are reported and handled privately
  through GitHub's private vulnerability reporting, in writing in the
  security advisory. The advisory is made public once the fix is
  deployed, at a time agreed with the reporter. A report that is not a
  vulnerability in scope is closed with its reason
  ([SECURITY.md](SECURITY.md)).
- **Code of conduct reports** are sent privately by email to the
  maintainer or, when the report is about him, to GitHub through Report
  abuse, to protect the people involved. Only as much is made public as
  is safe for them ([CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md#enforcement)).

Anything in such a private thread that is not about a vulnerability or
the incident, such as a feature idea, moves to the public channels.

## How decisions are made

The maintainer decides. Anyone can propose a change in an
[issue](https://github.com/solid-memo/website/issues) or in
[Discussions](https://github.com/solid-memo/website/discussions), and the
maintainer gives the decision and its reasons there, in public. A
decision exists only once it is written in an issue, a discussion or a
pull request, including the messages of its commits
([Where the project talks](#where-the-project-talks)). A decision
that changes the code is recorded in the message of the commit that
makes it ([CONTRIBUTING.md](CONTRIBUTING.md#commit-messages)). What is
planned is in [ROADMAP.md](ROADMAP.md).

When there are co-maintainers, they decide by agreement, in the same
public channels, and the maintainer decides when they cannot agree.

## Merging

- Every change reaches `main` through a pull request that passes CI,
  on its own and again in the merge queue, on top of `main`
  ([docs/testing.md](docs/testing.md#the-merge-queue)). The release
  commit is the exception: semantic-release pushes it with a deploy
  key, after CI has passed on `main`, and it changes only the version
  and the changelog, from commits already merged
  ([docs/releasing.md](docs/releasing.md#the-deploy-key)). One fix came
  without a pull request before the ruleset stopped allowing it: a
  security advisory's, merged from its private fork on 2026-10-20
  (`05078e24`).
- A pull request is reviewed by a maintainer who did not write it
  ([UPSTREAM_CONTRIBUTING.md](UPSTREAM_CONTRIBUTING.md#review)).
- A contribution that is declined or closed always gets a written
  reason.

**A known, temporary exception:** while the project has one maintainer,
there is no second reviewer. The maintainer merges his own pull requests
once CI passes, without review by anyone else. The Standard for Public
Code asks for every contribution to be reviewed by someone other than its
author, so Solid Memo does not yet meet that requirement
([docs/standard-for-public-code.md](docs/standard-for-public-code.md)). The
project invites a second reviewer: say so in an issue or in Discussions.
Once there is one, `main` requires an approving review, for Renovate's
pull requests too ([Dependency updates](#dependency-updates)).

## Dependency updates

[Renovate](https://docs.renovatebot.com/) proposes dependency updates
([renovate.json5](renovate.json5)). Each update is a pull request. CI
can't tell a malicious version from a good one, since such a version is
built to pass the tests, so a person merges each update, unless
`renovate.json5` names it as one that merges on its own. That includes:

- **Every npm package**, development tools included. The app ships the
  run-time dependencies of the workspace packages that
  `npm run check:dependencies` walks, the Solid client that handles
  login and pod access among them. The CI job whose build is deployed
  runs Vite, its plugins and `turbo`. The release workflow's `prepare`
  job runs `semantic-release`, its plugins and what
  `npm run docs:archive` loads, and the commit it makes is pushed with
  the deploy key ([docs/releasing.md](docs/releasing.md#the-deploy-key)). And an update
  of a development tool can move, in `package-lock.json`, a package the
  app ships and shares with it. A Renovate rule matches only the package
  an update names, not what the update moves in the lockfile, so no npm
  update merges on its own, nor does an update of an npm package that a
  workflow names.
- **Every action the workflows use**, since some of the jobs that run
  one hold the deploy key and other secrets.
- **Every Python tool** pinned in `scripts/requirements-*.in`, and what
  they need. Maintainers install and run them with their own
  credentials, as the dev container and a weekly job on `main` do.
- **The dev container's image and features**, which run as root while
  the container is built. The image is pinned by its digest, and
  `.devcontainer/devcontainer-lock.json` pins each feature by its
  digest. Renovate doesn't update that lock file, so a person locks a
  feature's new version (`devcontainer upgrade`) before CI passes.
- **The Node version** in `.nvmrc`, which every job runs.
- **Every new major version**, which may change what the tests don't
  cover.
- **Every new digest under an unchanged version**: an image's tag
  pushed again, or a new commit on a branch that an end-to-end test
  server builds. Renovate can't read a release date for one, so it
  can't wait the 3 days below, and proposes it as soon as it finds it.

Renovate adds one kind of update to the merge queue on its own, once
its version has been public for 3 days: a new minor or patch version
of an end-to-end test server's image. It runs only in containers the
tests start and throw away. The queue merges one only when CI passes,
with no person reviewing it, so those updates are unreviewed changes
too. Adding a
kind of update to that list is a person's decision, and
`scripts/renovateConfig.test.ts` checks the list.

The person who merges one reads its release notes and what changed in
the package itself, with
`npm diff --diff=<package>@<from> --diff=<package>@<to>`. They look
for new install scripts, new network or file access, and code that is
newly minified or obfuscated. A security update of one of these waits
for a person too: Renovate proposes it at once, and the person reads
it as soon as they can. A few other updates wait for a person, as
`renovate.json5` says why. A new version of an npm
dependency raises the dependency's range to that version, even when the
range already allows it, so each new version comes as a pull request of
its own and no older version is locked again. Every Monday, Renovate
also locks each `package-lock.json` again, to the newest versions the
ranges allow, so that the packages the dependencies need get their
fixes too. That moves many packages at once, so a person merges it,
after reading what moved, which CI's `dependency-review` job lists in
its run's summary
([docs/testing.md](docs/testing.md#dependency-review)). That pull request's
`renovate/stability-days` status passes without Renovate reading a
release date, since the update names no version. npm's and uv's own
settings, below, keep its packages to the wait. Every update waits too:
Renovate proposes a version only once it has been public for 3 days, so
that a bad or malicious version can be found and pulled before it
reaches `main`. The Dependency Dashboard lists an update that is still
waiting with no date. The [Pending updates](.github/workflows/pending-updates.yml)
workflow keeps a comment on it up to date, every 3 hours, with the
earliest time Renovate may propose each one: it runs Renovate itself,
read-only, and adds the wait to each version's release date. A version with no release date waits
until Renovate finds one, and the comment says so, except a new digest
under an unchanged version, which a person merges instead. The wait covers every
package an update newly locks, not only the one it names. The
repository's [.npmrc](.npmrc), and one beside each end-to-end test
server's own `package-lock.json` in `e2e/pod/servers/` and beside the
workflow's Renovate in `scripts/renovate/`, set npm's `min-release-age`
to 3 days, and
[uv.toml](uv.toml) sets uv's `exclude-newer` to 3 days for the
`scripts/requirements-*.txt` it compiles. So npm and uv, whether
Renovate or a person runs them, resolve no package to a younger
version. npm before 11.10 ignores the setting without a word: Node 24's
npm is newer, and so is the npm the root `package.json`'s
`packageManager` names, which Renovate runs. Versions already locked
stay as they are, and `npm ci` and pip install them whatever their age.
Renovate proposes a security update at once, without the wait. When
its fixed version, or a package that version newly needs, is younger
than 3 days, npm or uv cannot lock it and the update fails: a
maintainer locks it by hand, after reading what it changes. npm's
`--min-release-age-exclude=<package>` exempts that one package and not
what it needs; so does uv's `--exclude-newer-package=<package>=false`,
which the maintainer then takes out of the command the `.txt` records
at its top. The workflows' actions
are pinned to a commit, not a tag, which their owners could move.
Renovate proposes their updates, but a person merges each one, after
reading what it changes, because the workflows' jobs run them, and some
of those jobs hold the deploy key and other secrets. A new commit under
an unchanged version means the action's tag was moved, and is never
merged unread. Renovate
cannot approve its own pull requests: once `main` requires an approving
review, a maintainer approves each update, and Renovate merges it after
that. The weekly Taxonomy workflow likewise proposes each new version of
the deck it generates as a pull request, which CI checks like any other
and nothing merges on its own
([docs/deck-library.md](docs/deck-library.md#the-taxonomy-deck)).

## Deploying

The site at <https://solid-memo.com/> runs the latest version and nothing
else: the site CI built and tested from its release commit's code on
`main`, given that version ([docs/deployment.md](docs/deployment.md#the-build-ci-tested)). A version deploys once
CI has passed on its release commit; any other push to `main` waits
for the next version ([docs/deployment.md](docs/deployment.md)). A
deploy by hand is run only from `main`, and only by a maintainer, and
deploys the latest version again.

## Publishing versions

The vocabulary, the shapes and the decks are published with the site, so
a maintainer publishes a version of any of them by merging it into
`main`, and it goes live with the next release. Anyone may propose one
in a pull request.

- **The vocabulary** grows by adding terms. A term that should no
  longer be written is deprecated, never removed, and a breaking change
  is a new namespace ([docs/vocab.md](docs/vocab.md#versioning-policy)).
- **The shapes**: a published `ns/shapes/*/vN.ttl` is never edited,
  and a class gets no further version, so that older versions of the
  app keep saving what newer ones saved; a new kind of data gets a
  shape of its own
  ([docs/vocab.md](docs/vocab.md#versioning-policy)).
- **The decks** gain versions; a published `decks/*/vN.ttl` is never
  edited or removed, and a card that should go is retired
  ([docs/deck-library.md](docs/deck-library.md#publishing-a-new-version)).
- **The app** is versioned with [Semantic Versioning](https://semver.org/),
  from 1.0.0. semantic-release releases each version from the commits'
  [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/)
  types, and writes its changes into the changelog
  ([docs/releasing.md](docs/releasing.md)). A breaking change, and so a
  major version, is agreed in an issue first.

## Becoming a co-maintainer

Anyone who contributes regularly and reviews others' work can be invited
by the maintainer, in an issue, to become a co-maintainer. A
co-maintainer can review and merge pull requests, and is added to
[.github/CODEOWNERS](.github/CODEOWNERS). A co-maintainer who wants to
step down only needs to say so in an issue.

## If the maintainer steps away

If the maintainer can no longer look after the project, he hands the
solid-memo GitHub organization and the domain solid-memo.com to an
active co-maintainer, and says so in an issue. If there is none, the
repository is archived, with a notice in the README saying so. The
maintainer then keeps the domain renewed, and the site at
<https://solid-memo.com/> serving `/ns/` and `/decks/`, for at least 3
years after the archiving, so that the data in people's pods keeps
resolving while they move it or a fork takes over.
The code, the vocabulary and the decks stay available under their
licenses, and anyone may fork them. A fork keeps the code, but not the
addresses under solid-memo.com: those stay with the domain.

## Changing this document

This document changes like any other file: in a pull request, decided
as above.
