# Changelog

What changed in Solid Memo from one version to the next, newest first.
Each version's entry is written by semantic-release when it releases
the version, from the messages of the commits it contains, which follow
[Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).
The versions follow [Semantic Versioning](https://semver.org/), as
[docs/releasing.md](docs/releasing.md) applies it to an app that keeps
its data in pods. The first version, 1.0.0, is summed up in full at the
end of the file.

This file covers the app. The vocabulary, the shapes and the library's
decks are versioned on their own, each version published once and never
changed: see [docs/vocab.md](docs/vocab.md),
[docs/shapes.md](docs/shapes.md) and
[docs/deck-library.md](docs/deck-library.md).

<!-- The entries from here to the first version's summary are written by semantic-release. -->
<!-- Their lists start with "*"; the summary's, as everywhere else, with "-". -->
<!-- markdownlint-configure-file { "MD004": { "style": "dash" } } -->
<!-- markdownlint-disable -->
<!-- cspell:disable -->

## [8.19.2](https://github.com/solid-memo/website/compare/v8.19.1...v8.19.2) (2026-12-26)

### Fixes

* **deps:** update dependency markdown-it to ^15.2.1 ([9115eb6](https://github.com/solid-memo/website/commit/9115eb61882ebdcce2a5e9528af2e259181bb45c))

## [8.19.1](https://github.com/solid-memo/website/compare/v8.19.0...v8.19.1) (2026-12-24)

### Fixes

* **deps:** update dependency markdown-it to ^15.2.0 ([1d810c5](https://github.com/solid-memo/website/commit/1d810c559409caaeb5fe54b884788b2cb98b6eb8))
* **markdown:** count a quote's lines as markdown-it 15.2 reads them ([3561592](https://github.com/solid-memo/website/commit/35615926f4d11c689f19c8f58252db97365afeef)), references [#1240](https://github.com/solid-memo/website/issues/1240)

## [8.19.0](https://github.com/solid-memo/website/compare/v8.18.0...v8.19.0) (2026-12-24)

### Features

* **ui:** dress the logo for Easter, midsummer and Halloween ([02e6eda](https://github.com/solid-memo/website/commit/02e6edaaf51bd56edca209a6022fcf3c50902526)), closes [#1239](https://github.com/solid-memo/website/issues/1239)

## [8.18.0](https://github.com/solid-memo/website/compare/v8.17.0...v8.18.0) (2026-12-24)

### Features

* **ui:** dress the logo for New Year on December 31 and January 1 ([ca29651](https://github.com/solid-memo/website/commit/ca29651bebd5a8f8ea2e738e50df3b5e61dcdb89)), references [#1239](https://github.com/solid-memo/website/issues/1239)

## [8.17.0](https://github.com/solid-memo/website/compare/v8.16.0...v8.17.0) (2026-12-24)

### Features

* **ui:** dress the logo for Christmas on December 24 and 25 ([34eb8e8](https://github.com/solid-memo/website/commit/34eb8e8b5cc7004ca0bd763cfc9d62b3fbaeceb0)), closes [#1237](https://github.com/solid-memo/website/issues/1237)

## [8.16.0](https://github.com/solid-memo/website/compare/v8.15.9...v8.16.0) (2026-12-22)

### Features

* **decks:** learn movie stars by their most famous roles ([9924c59](https://github.com/solid-memo/website/commit/9924c59b34039ee7a6bf2c45a2ffa27c1743ae42)), closes [#1230](https://github.com/solid-memo/website/issues/1230)

## [8.15.9](https://github.com/solid-memo/website/compare/v8.15.8...v8.15.9) (2026-12-22)

### Fixes

* **deps:** update dependency @tanstack/react-query to ^5.108.9 ([d761863](https://github.com/solid-memo/website/commit/d761863e8282bd54a868031c0193210a3d146d00))
* **deps:** update dependency markdown-it to ^15.1.1 ([8a4d471](https://github.com/solid-memo/website/commit/8a4d471ebbf015252d0ce451ab1bcf411c24a567))

## [8.15.8](https://github.com/solid-memo/website/compare/v8.15.7...v8.15.8) (2026-12-21)

### Fixes

* **deps:** update dependency renovate to v45.42.0 ([8841feb](https://github.com/solid-memo/website/commit/8841febc5877e28e5f095d6770cc97ec75b0d7b7))

## [8.15.7](https://github.com/solid-memo/website/compare/v8.15.6...v8.15.7) (2026-12-20)

### Fixes

* **deps:** update dependency @tanstack/react-query to ^5.108.8 ([d7d87ba](https://github.com/solid-memo/website/commit/d7d87bab1659ef3c51b7652e2ab87d8b649368c1))

## [8.15.6](https://github.com/solid-memo/website/compare/v8.15.5...v8.15.6) (2026-12-20)

### Fixes

* **domain:** order deck list ties by creation time and URL ([5dcb5e4](https://github.com/solid-memo/website/commit/5dcb5e4eec4cb837c3d766c726bbfaf7a286cb15)), references [#1211](https://github.com/solid-memo/website/issues/1211)
* **solid:** place a new deck last at the top level, with its position ([70b741e](https://github.com/solid-memo/website/commit/70b741ee936e6826ff5bdc80753fffc38aabc2b3)), closes [#1211](https://github.com/solid-memo/website/issues/1211)
* **studio:** list release drafts by name and version ([9a6a4d1](https://github.com/solid-memo/website/commit/9a6a4d12bdcda7e9de0d2f6751db0e0f3b9c054a)), closes [#1212](https://github.com/solid-memo/website/issues/1212), references [#1211](https://github.com/solid-memo/website/issues/1211)

## [8.15.5](https://github.com/solid-memo/website/compare/v8.15.4...v8.15.5) (2026-12-20)

### Fixes

* **domain:** stop suggesting solidweb.me as a Pod provider ([267683f](https://github.com/solid-memo/website/commit/267683f2da0e3640eaee7b2fbfa68f6d5b37b481)), closes [#1205](https://github.com/solid-memo/website/issues/1205)

## [8.15.4](https://github.com/solid-memo/website/compare/v8.15.3...v8.15.4) (2026-12-19)

### Fixes

* **e2e:** start JavaScript Solid Server with no write rate limit ([09d418a](https://github.com/solid-memo/website/commit/09d418a9ebf4091f37b57a7d8719910e60259997)), references [#1199](https://github.com/solid-memo/website/issues/1199)

## [8.15.3](https://github.com/solid-memo/website/compare/v8.15.2...v8.15.3) (2026-12-19)

### Fixes

* **ci:** read a release's assets without a pipe into grep -q ([69f062a](https://github.com/solid-memo/website/commit/69f062a5bb6a8cd1be8ad07ac07497bbc55764a4)), references [#1198](https://github.com/solid-memo/website/issues/1198)

## [8.15.2](https://github.com/solid-memo/website/compare/v8.15.1...v8.15.2) (2026-12-18)

### Fixes

* **deps:** install one copy of markdown-it ([d0904f7](https://github.com/solid-memo/website/commit/d0904f78798dc25187a683631301694a0ef4b0e3)), references [#1192](https://github.com/solid-memo/website/issues/1192)
* **deps:** update dependency markdown-it to ^15.1.0 ([5de5b75](https://github.com/solid-memo/website/commit/5de5b75046a07af0f0955edd8423bbb660892b98))

## [8.15.1](https://github.com/solid-memo/website/compare/v8.15.0...v8.15.1) (2026-12-17)

### Fixes

* **ui:** line up the cram card with today's strip and the course strip ([4e2f2f2](https://github.com/solid-memo/website/commit/4e2f2f21a041f896c5e3a008c4f61a3eddc4a1b4)), closes [#1189](https://github.com/solid-memo/website/issues/1189)

## [8.15.0](https://github.com/solid-memo/website/compare/v8.14.0...v8.15.0) (2026-12-17)

### Features

* **ui:** celebrate the deck list's suggested cram once it is completed ([9b84e3c](https://github.com/solid-memo/website/commit/9b84e3c3d6e92392f4200cb4f9d88bb4f7625627)), closes [#1187](https://github.com/solid-memo/website/issues/1187)
* **ui:** suggest cramming the leeches on the deck list now and then ([115e898](https://github.com/solid-memo/website/commit/115e8989f913da4e043e2ba6be7677f23ba636d4)), references [#1187](https://github.com/solid-memo/website/issues/1187)

## [8.14.0](https://github.com/solid-memo/website/compare/v8.13.0...v8.14.0) (2026-12-16)

### Features

* **statistics:** let a leech go once it is learned again ([6bba5f9](https://github.com/solid-memo/website/commit/6bba5f95c0fc14eb5fcb0f6079897e6bbe036ae6)), closes [#1183](https://github.com/solid-memo/website/issues/1183)

## [8.13.0](https://github.com/solid-memo/website/compare/v8.12.1...v8.13.0) (2026-12-15)

### Features

* **ui:** put the deck list's ways to add a deck above the list ([23739ee](https://github.com/solid-memo/website/commit/23739eed0934b372baa47ddfb22f572b980b6853)), closes [#1180](https://github.com/solid-memo/website/issues/1180)

## [8.12.1](https://github.com/solid-memo/website/compare/v8.12.0...v8.12.1) (2026-12-15)

### Fixes

* **deps:** update dependency jsonld-streaming-parser to ^5.0.4 ([dce931a](https://github.com/solid-memo/website/commit/dce931a55a6e55cb87f467058a0456be00ed8c7b))

## [8.12.0](https://github.com/solid-memo/website/compare/v8.11.2...v8.12.0) (2026-12-15)

### Features

* **decks:** say where the RDFS questions' triples are ([7635a67](https://github.com/solid-memo/website/commit/7635a67c789da9d7570ba46937ef91dbe36214b9)), closes [#863](https://github.com/solid-memo/website/issues/863) [#868](https://github.com/solid-memo/website/issues/868)

## [8.11.2](https://github.com/solid-memo/website/compare/v8.11.1...v8.11.2) (2026-12-14)

### Fixes

* **deps:** update dependency renovate to v45.28.5 ([c96626e](https://github.com/solid-memo/website/commit/c96626e1767c273b44f356f1e5760b42e78b7947))

## [8.11.1](https://github.com/solid-memo/website/compare/v8.11.0...v8.11.1) (2026-12-11)

### Fixes

* **deps:** update dependency @tanstack/react-query to ^5.108.7 ([0f3b98e](https://github.com/solid-memo/website/commit/0f3b98eca4d36680df2ecc92240b3aaa2ddd619b))

## [8.11.0](https://github.com/solid-memo/website/compare/v8.10.0...v8.11.0) (2026-12-11)

### Features

* **decks:** add a course on running applications on OpenShift ([9d7212c](https://github.com/solid-memo/website/commit/9d7212c42043e2b5bdcc8f20ad03a3065b600673)), closes [#1159](https://github.com/solid-memo/website/issues/1159)

## [8.10.0](https://github.com/solid-memo/website/compare/v8.9.2...v8.10.0) (2026-12-11)

### Features

* **decks:** add a course on running applications on Kubernetes ([a8d8d1b](https://github.com/solid-memo/website/commit/a8d8d1bd4ed94b83aacd997030db1b19d9d28404)), closes [#1158](https://github.com/solid-memo/website/issues/1158)

## [8.9.2](https://github.com/solid-memo/website/compare/v8.9.1...v8.9.2) (2026-12-10)

### Fixes

* **deps:** update dependency @tanstack/react-query to ^5.108.6 ([69e4e61](https://github.com/solid-memo/website/commit/69e4e615e1dcc4258bb7619e62e3224a66d94707))
* **deps:** update fontsource monorepo to ^5.3.1 ([9355161](https://github.com/solid-memo/website/commit/93551614b2b6e4efed8ec3b14b6990d41473fdaa))

## [8.9.1](https://github.com/solid-memo/website/compare/v8.9.0...v8.9.1) (2026-12-08)

### Fixes

* **deps:** update dependency @tanstack/react-query to ^5.108.5 ([08f77b2](https://github.com/solid-memo/website/commit/08f77b20d5b594f42b91bbfc6752f164ce9b81c5))

## [8.9.0](https://github.com/solid-memo/website/compare/v8.8.3...v8.9.0) (2026-12-08)

### Features

* **decks:** show The Starry Night again in Famous paintings ([e2e8b3a](https://github.com/solid-memo/website/commit/e2e8b3a80efb8f3c16d2a4ff0c989b3b16744c97)), closes [#1144](https://github.com/solid-memo/website/issues/1144)

## [8.8.3](https://github.com/solid-memo/website/compare/v8.8.2...v8.8.3) (2026-12-08)

### Fixes

* **deps:** lock file maintenance (npm) ([2369585](https://github.com/solid-memo/website/commit/2369585d64c334183e7a749312714cc2dd31ebc7))

## [8.8.2](https://github.com/solid-memo/website/compare/v8.8.1...v8.8.2) (2026-12-08)

### Fixes

* **deps:** update dependency preact to ^11.3.0 ([b0baf23](https://github.com/solid-memo/website/commit/b0baf2314161c074d17bdeb0b7142d54b7c9fec6))

## [8.8.1](https://github.com/solid-memo/website/compare/v8.8.0...v8.8.1) (2026-12-08)

### Fixes

* **deps:** update dependency renovate to v45.15.3 ([a86b004](https://github.com/solid-memo/website/commit/a86b004d913d419883a32abd8f48edb446addc39))

## [8.8.0](https://github.com/solid-memo/website/compare/v8.7.6...v8.8.0) (2026-12-02)

### Features

* **decks:** add taxonomy version 32 to the occupation names deck ([7553f73](https://github.com/solid-memo/website/commit/7553f732cd75b8d70dd48bb720f8afa96cfb2c79)), closes [#1133](https://github.com/solid-memo/website/issues/1133)

## [8.7.6](https://github.com/solid-memo/website/compare/v8.7.5...v8.7.6) (2026-12-01)

### Fixes

* **decks:** follow a name handed over and back to its last concept ([68286ca](https://github.com/solid-memo/website/commit/68286ca7378d2265adae05ba2d0df069f888694d)), closes [#1119](https://github.com/solid-memo/website/issues/1119)

## [8.7.5](https://github.com/solid-memo/website/compare/v8.7.4...v8.7.5) (2026-11-30)

### Fixes

* **domain:** bound completed chapters by length as well as count ([0f54aa9](https://github.com/solid-memo/website/commit/0f54aa95886e4019a21d75fe15d70f0c5f127afb))
* **solid:** charge a refusal to the server that sent it ([d0d4812](https://github.com/solid-memo/website/commit/d0d4812ca82394d0be9c9483514a07d0ef15feea))
* **ui:** keep a button under the pointer where it is on hover ([23ae5db](https://github.com/solid-memo/website/commit/23ae5db66d32edcced1c1c1ffe641d16d883b185)), closes [#1124](https://github.com/solid-memo/website/issues/1124)

## [8.7.4](https://github.com/solid-memo/website/compare/v8.7.3...v8.7.4) (2026-11-30)

### Fixes

* **ui:** show the language chosen at once, while its messages load ([fada6ee](https://github.com/solid-memo/website/commit/fada6ee67bdd3997d7a8b23edcc7a0bc4b27597e)), closes [#1126](https://github.com/solid-memo/website/issues/1126)

## [8.7.3](https://github.com/solid-memo/website/compare/v8.7.2...v8.7.3) (2026-11-30)

### Fixes

* **solid:** keep other apps' statements in type-index registrations ([adb30a2](https://github.com/solid-memo/website/commit/adb30a2b172f519f02311a3eef434a2d3800978e))

## [8.7.2](https://github.com/solid-memo/website/compare/v8.7.1...v8.7.2) (2026-11-30)

### Fixes

* **ui:** hold the learner's name's place while the profile is read ([748b730](https://github.com/solid-memo/website/commit/748b7306cb7f87f90eb9aaf943a939f646d769d4)), closes [#1116](https://github.com/solid-memo/website/issues/1116)
* **ui:** hold the masthead's links in place while the instance loads ([f032840](https://github.com/solid-memo/website/commit/f0328403bb607cf1999978df1668f510e5aa6377)), closes [#1116](https://github.com/solid-memo/website/issues/1116)

## [8.7.1](https://github.com/solid-memo/website/compare/v8.7.0...v8.7.1) (2026-11-30)

### Fixes

* **deps:** update dependency renovate to v45 ([1920c02](https://github.com/solid-memo/website/commit/1920c0222cd459fdab77d9daaa255863e9db1a1e))

## [8.7.0](https://github.com/solid-memo/website/compare/v8.6.7...v8.7.0) (2026-11-30)

### Features

* **ui:** fold the instance bar into the masthead, behind one menu ([9b645ea](https://github.com/solid-memo/website/commit/9b645eafda72749d7a2504fe3302573bdf26ee53)), closes [#1109](https://github.com/solid-memo/website/issues/1109)

### Fixes

* **ui:** leave the focus where the learner moved it while a screen loads ([d1478d7](https://github.com/solid-memo/website/commit/d1478d7271833f2e063d30a886a477724973ccf0)), closes [#1109](https://github.com/solid-memo/website/issues/1109)

## [8.6.7](https://github.com/solid-memo/website/compare/v8.6.6...v8.6.7) (2026-11-29)

### Fixes

* **ui:** keep a completed row's stars a size that shows on a phone ([e018ae4](https://github.com/solid-memo/website/commit/e018ae4bb907edf98f159212ab17991e149649e3)), closes [#1106](https://github.com/solid-memo/website/issues/1106)

## [8.6.6](https://github.com/solid-memo/website/compare/v8.6.5...v8.6.6) (2026-11-29)

### Fixes

* **ui:** scatter a completed deck's stars, white in every theme ([4a5856c](https://github.com/solid-memo/website/commit/4a5856c0c28633b9cb88070faccd9db925c91821)), closes [#1106](https://github.com/solid-memo/website/issues/1106)

## [8.6.5](https://github.com/solid-memo/website/compare/v8.6.4...v8.6.5) (2026-11-29)

### Fixes

* **solid:** keep other apps' statements when removing one card or state ([a01fa95](https://github.com/solid-memo/website/commit/a01fa958d58a572349087a09b755e555c28b8b62))

## [8.6.4](https://github.com/solid-memo/website/compare/v8.6.3...v8.6.4) (2026-11-29)

### Fixes

* **deps:** lock file maintenance (npm) ([7efa48c](https://github.com/solid-memo/website/commit/7efa48c3899051006c6b0588f281deac28a12575))

## [8.6.3](https://github.com/solid-memo/website/compare/v8.6.2...v8.6.3) (2026-11-29)

### Fixes

* **pod:** read every deck document as no one unless it is the instance's ([3f0d0c0](https://github.com/solid-memo/website/commit/3f0d0c0e03b943f54ed58ab6ccbc95fcb128c9c6))

## [8.6.2](https://github.com/solid-memo/website/compare/v8.6.1...v8.6.2) (2026-11-28)

### Fixes

* **commits:** refuse the line commitlint splits a range at ([abb5dd2](https://github.com/solid-memo/website/commit/abb5dd271da15779d32448a0eb5dec54d0333438))
* **composition:** read the Studio's releases apart from those from a link ([6203ef1](https://github.com/solid-memo/website/commit/6203ef1aec1ee93f1e82d179402f9723f5460abc))
* **ui:** name only a few servers in the pod-wait lines ([4fa7cfd](https://github.com/solid-memo/website/commit/4fa7cfd142ee06804be413ad29c1a64908f0e1f7))

## [8.6.1](https://github.com/solid-memo/website/compare/v8.6.0...v8.6.1) (2026-11-28)

### Fixes

* **composition:** check documents elsewhere in workers of their own ([d3e5652](https://github.com/solid-memo/website/commit/d3e5652cffc065770bad0faa4c6676ccc6c072e8))
* **pod:** pause a server only after it refused with a status ([9389b14](https://github.com/solid-memo/website/commit/9389b146ad358a7492b0a135f19fd9ad1641a6c9))
* **studio:** weigh the whole graph before laying it out ([85510fc](https://github.com/solid-memo/website/commit/85510fce70dcb034523ef5f36034e1920a5c6c07))

## [8.6.0](https://github.com/solid-memo/website/compare/v8.5.15...v8.6.0) (2026-11-28)

### Features

* **solid:** send the user's pod at most six requests at once ([dc5045c](https://github.com/solid-memo/website/commit/dc5045c6eb204dfb1ad56aa3325ca7ab468f844f)), closes [#1087](https://github.com/solid-memo/website/issues/1087)
* **ui:** tell the learner while a server asks the app to wait ([86f3841](https://github.com/solid-memo/website/commit/86f38416895e70bc939ec7b87a255f9f3dfacd33)), closes [#1087](https://github.com/solid-memo/website/issues/1087)

### Fixes

* **application:** pause a random, growing time before trying a 412 again ([2e7d222](https://github.com/solid-memo/website/commit/2e7d2227bba5354c7e63afb719c6a47484641aaa)), closes [#1086](https://github.com/solid-memo/website/issues/1086)
* **solid:** wait as long as a server asks after it refuses a request as too many ([9a9b617](https://github.com/solid-memo/website/commit/9a9b617a27b5e54725d3a2d6a67efd1a4623c26b)), closes [#1087](https://github.com/solid-memo/website/issues/1087)
* **ui:** try a failed read again after a wait partly at random ([b3db09d](https://github.com/solid-memo/website/commit/b3db09dad87af9890f6bfb23555fbf45d7d84410)), closes [#1087](https://github.com/solid-memo/website/issues/1087)

## [8.5.15](https://github.com/solid-memo/website/compare/v8.5.14...v8.5.15) (2026-11-28)

### Fixes

* **ui:** give the message of the day the cards' background ([8025af2](https://github.com/solid-memo/website/commit/8025af221bb467be47b9560449fd61fbb26f7702)), closes [#1036](https://github.com/solid-memo/website/issues/1036)

## [8.5.14](https://github.com/solid-memo/website/compare/v8.5.13...v8.5.14) (2026-11-27)

### Fixes

* **solid:** end a worker's requests that an ended job left waiting ([d9933be](https://github.com/solid-memo/website/commit/d9933be5923e769a6cf8e7cafdcf9687722f1411))

## [8.5.13](https://github.com/solid-memo/website/compare/v8.5.12...v8.5.13) (2026-11-27)

### Fixes

* **application:** keep the upgrade lookup and failed plan of a linked deck ([1fc76fb](https://github.com/solid-memo/website/commit/1fc76fb479dd9f900585409ef9601842281e982a))
* **composition:** read releases in workers of their own ([5359ee2](https://github.com/solid-memo/website/commit/5359ee241c10fe92a19b1c2a3150813bc7797023))
* **domain:** count a draft's changed records by their pieces ([69a5dc0](https://github.com/solid-memo/website/commit/69a5dc0264adfb94fe826f3728326792846ffde8))

## [8.5.12](https://github.com/solid-memo/website/compare/v8.5.11...v8.5.12) (2026-11-27)

### Fixes

* **solid:** leave a newer or foreign subject at a deck's distribution ([9d539c4](https://github.com/solid-memo/website/commit/9d539c445b953d63791826bccbb756d73a80a35a))

## [8.5.11](https://github.com/solid-memo/website/compare/v8.5.10...v8.5.11) (2026-11-27)

### Fixes

* **application:** claim only the deck documents the user confirmed ([b8201d5](https://github.com/solid-memo/website/commit/b8201d546b1459ed1929444ad7ac7e60f87934ff))
* **application:** read a followed release as the user only in its pod ([c7f37bd](https://github.com/solid-memo/website/commit/c7f37bd9b4a5316f4ba3a2486fd3222b3350d1c1))

## [8.5.10](https://github.com/solid-memo/website/compare/v8.5.9...v8.5.10) (2026-11-26)

### Fixes

* **application:** keep a failed check of a linked release for the page ([4d39125](https://github.com/solid-memo/website/commit/4d391254203a0a3a7742fd0718dac5f0dd155dbd))
* **domain:** refuse card and wrong-option ids longer than 256 characters ([2542245](https://github.com/solid-memo/website/commit/2542245e978168a1bfc8df8d82aad633f99b860b))

## [8.5.9](https://github.com/solid-memo/website/compare/v8.5.8...v8.5.9) (2026-11-26)

### Fixes

* **application:** read every list a few at a time through mapAtOnce ([9ec2756](https://github.com/solid-memo/website/commit/9ec27568bba0ca17d15d50470e824210c49e2b7e)), closes [#1062](https://github.com/solid-memo/website/issues/1062)
* **ci:** ask the mirror when the cached system libraries lack one ([3a9c798](https://github.com/solid-memo/website/commit/3a9c798c1f7d15e1f25d5b4e71672e1794abfdd0)), closes [#1064](https://github.com/solid-memo/website/issues/1064)
* **ci:** keep Playwright's system libraries per cloud ([49a18aa](https://github.com/solid-memo/website/commit/49a18aa468147ad24be781d32c8d07527fb768bb)), closes [#1064](https://github.com/solid-memo/website/issues/1064)

## [8.5.8](https://github.com/solid-memo/website/compare/v8.5.7...v8.5.8) (2026-11-26)

### Fixes

* **ui:** cache the developer report's full check apart from the opening check ([5c521cb](https://github.com/solid-memo/website/commit/5c521cb45272e8f043ba32006c993003712c34fe)), closes [#1059](https://github.com/solid-memo/website/issues/1059)

## [8.5.7](https://github.com/solid-memo/website/compare/v8.5.6...v8.5.7) (2026-11-26)

### Fixes

* **ui:** link and load the address that was checked, not as written ([bdb6afb](https://github.com/solid-memo/website/commit/bdb6afb5d0abb1158d6daf0b696f0448aa7e021e))

## [8.5.6](https://github.com/solid-memo/website/compare/v8.5.5...v8.5.6) (2026-11-26)

### Fixes

* **deps:** update dependency @tanstack/react-query to ^5.108.4 ([cd223d1](https://github.com/solid-memo/website/commit/cd223d1ca1ed001061fbd0e063f19f1f9ceb29b3))

## [8.5.5](https://github.com/solid-memo/website/compare/v8.5.4...v8.5.5) (2026-11-26)

### Fixes

* **ci:** read no workflow commands from outside text in link job logs ([1f6aad6](https://github.com/solid-memo/website/commit/1f6aad647902769f84d95cfbbf930bbeeab42048))
* **solid:** key the shared reviews-read lookups by the path of their terms ([e8f0bee](https://github.com/solid-memo/website/commit/e8f0beec0e7ae707194c8405b69fa2b8dc5dc403))

## [8.5.4](https://github.com/solid-memo/website/compare/v8.5.3...v8.5.4) (2026-11-26)

### Fixes

* **ci:** build the storybook in a job that cannot attest ([6e5cd4a](https://github.com/solid-memo/website/commit/6e5cd4ad0d15a3e4cf93fed36c4c1e1a250492b3))
* **ci:** read no workflow commands from upstream text in data job logs ([10bfd21](https://github.com/solid-memo/website/commit/10bfd219d3bdaa85eb33b60f8e2a9ed3d25cff53))

## [8.5.3](https://github.com/solid-memo/website/compare/v8.5.2...v8.5.3) (2026-11-25)

### Fixes

* **ui:** count a plan's cards in use once per frozen list ([e5fafcb](https://github.com/solid-memo/website/commit/e5fafcb2c5e87759abc3f316e03ff02ba44519bf))

## [8.5.2](https://github.com/solid-memo/website/compare/v8.5.1...v8.5.2) (2026-11-25)

### Fixes

* **ci:** read no workflow commands from commit text in logs ([175665b](https://github.com/solid-memo/website/commit/175665b7113c1ad02ea6ca52211e5e941879ee99))
* **deps:** update dependency @tanstack/react-query to ^5.108.3 ([358961e](https://github.com/solid-memo/website/commit/358961e793398b585aba11be2565b802412ecfcd))
* **solid:** hold the shared read budget across reads off the page ([712bdb6](https://github.com/solid-memo/website/commit/712bdb6a558e1e6427d63445fe69bbeefd27212c))
* **solid:** read a release only when its deck is at an http(s) URL ([382f263](https://github.com/solid-memo/website/commit/382f263cf26f603dbeb972841ca6f75aa76a3a2d))
* **studio:** gather a draft's published ids once in the question editor ([ae7a48d](https://github.com/solid-memo/website/commit/ae7a48d24e2ceea4c6cf7288acbab4b1c7bd0fc8))

## [8.5.1](https://github.com/solid-memo/website/compare/v8.5.0...v8.5.1) (2026-11-25)

### Fixes

* **solid:** restore an expired session as a reload does, without the learner's reload ([981a6e6](https://github.com/solid-memo/website/commit/981a6e663647e249997526c30da9779d8d758b00)), closes [#1041](https://github.com/solid-memo/website/issues/1041)

## [8.5.0](https://github.com/solid-memo/website/compare/v8.4.3...v8.5.0) (2026-11-25)

### Features

* **ui:** show a message of the day on about one day in three ([e560628](https://github.com/solid-memo/website/commit/e560628fea9de7458f6b1c550b01e2ade3fb0d7e)), closes [#1036](https://github.com/solid-memo/website/issues/1036)

## [8.4.3](https://github.com/solid-memo/website/compare/v8.4.2...v8.4.3) (2026-11-25)

### Fixes

* read a contact's pages of any scheme alike in studio and library ([8dca296](https://github.com/solid-memo/website/commit/8dca29659fceb84334a0d57e58bcd5e477be0d5d))
* **solid:** find a deck document's own subject in any spelling ([e684502](https://github.com/solid-memo/website/commit/e6845028dd671921ab877efbb66868f25094fcb6))
* **solid:** leave a newer named review state alone when writing anew ([9ba5e56](https://github.com/solid-memo/website/commit/9ba5e567ea60c0e1086dab8e53fab341f0cd5a08))
* **studio:** name a bounded number of a source's creators ([f1cc2ba](https://github.com/solid-memo/website/commit/f1cc2badb88b573eda3827f52ef03ee8f767792f))
* **ui:** load the answer's picture ahead on every deck ([4bddb70](https://github.com/solid-memo/website/commit/4bddb7099c71f46c48e2d4c33132b10ffdaadb07))

## [8.4.2](https://github.com/solid-memo/website/compare/v8.4.1...v8.4.2) (2026-11-25)

### Performance Improvements

* **shacl:** check again only the library's releases whose inputs changed ([68f5536](https://github.com/solid-memo/website/commit/68f55365f260bba7e9bad37f81f43810b45a24e2)), closes [#1025](https://github.com/solid-memo/website/issues/1025)

## [8.4.1](https://github.com/solid-memo/website/compare/v8.4.0...v8.4.1) (2026-11-25)

### Fixes

* **docs:** link build-tools from the markdown and vocab READMEs ([db2da8d](https://github.com/solid-memo/website/commit/db2da8df46d13a9f4f849e45716c131cf319b902)), closes [#1019](https://github.com/solid-memo/website/issues/1019)

## [8.4.0](https://github.com/solid-memo/website/compare/v8.3.4...v8.4.0) (2026-11-24)

### Features

* **site:** draw the docs' diagrams in Solid Memo's Standard palette, light and dark ([2163d52](https://github.com/solid-memo/website/commit/2163d524f8ec0c205be438a71d576241cdca1008)), closes [#1013](https://github.com/solid-memo/website/issues/1013)

### Fixes

* **application:** send review states written with cards only to the version they were planned from ([8c6eebb](https://github.com/solid-memo/website/commit/8c6eebb45c36dd10e270b8243b6147fe6df48fd6)), closes [#1011](https://github.com/solid-memo/website/issues/1011)
* **application:** set a card's due day and reset states of the reviews as the write reads them ([b689c1c](https://github.com/solid-memo/website/commit/b689c1caf2323f5e5633800eede91528df902182)), closes [#1011](https://github.com/solid-memo/website/issues/1011)

## [8.3.4](https://github.com/solid-memo/website/compare/v8.3.3...v8.3.4) (2026-11-24)

### Fixes

* **ui:** refresh a deck's cards after a card removal that stopped part-way ([bf953d7](https://github.com/solid-memo/website/commit/bf953d74b0ec5dbc37011a4d24125c2eee83205b)), closes [#1009](https://github.com/solid-memo/website/issues/1009)

## [8.3.3](https://github.com/solid-memo/website/compare/v8.3.2...v8.3.3) (2026-11-24)

### Fixes

* **application:** keep no theme, palette or text size on the device from an out-of-date read ([7e66740](https://github.com/solid-memo/website/commit/7e66740c18b526434fab447f423db224224d0483)), closes [#1005](https://github.com/solid-memo/website/issues/1005)

## [8.3.2](https://github.com/solid-memo/website/compare/v8.3.1...v8.3.2) (2026-11-24)

### Fixes

* **ci:** retry npm audit signatures when the registry's answer can't be read ([5baa744](https://github.com/solid-memo/website/commit/5baa744e6fc235ec03e5a0ac100cd7f4f4f3383a)), closes [#1003](https://github.com/solid-memo/website/issues/1003)

## [8.3.1](https://github.com/solid-memo/website/compare/v8.3.0...v8.3.1) (2026-11-24)

### Fixes

* **application:** edit a deck's name, direction, pace and description as its entry is now ([5dc9cdf](https://github.com/solid-memo/website/commit/5dc9cdf8f02d54db0aaaf3475b23bd6a641eba38)), closes [#999](https://github.com/solid-memo/website/issues/999)
* **application:** set several decks' direction or pace as their entries are now ([b3bf50a](https://github.com/solid-memo/website/commit/b3bf50af9b864923712efbb5acd6ecf3cbd5788d)), closes [#999](https://github.com/solid-memo/website/issues/999)
* **solid:** keep what a card edit leaves unstated as the card is now ([71c63ce](https://github.com/solid-memo/website/commit/71c63ced7304cb8efe9beb7493955a85d442376d)), closes [#999](https://github.com/solid-memo/website/issues/999)

## [8.3.0](https://github.com/solid-memo/website/compare/v8.2.4...v8.3.0) (2026-11-24)

### Features

* **ns:** state bounds for every property the app reads ([b7a4801](https://github.com/solid-memo/website/commit/b7a480111b3ddd09dbba48cb0c896b54b551e577)), closes [#989](https://github.com/solid-memo/website/issues/989)
* **solid:** read every record within its bounds ([ca60d3a](https://github.com/solid-memo/website/commit/ca60d3a0cb3bcaf5b126f5f0f89e9c4f0ba41934)), closes [#989](https://github.com/solid-memo/website/issues/989)
* **solid:** read every term outside a record within its bounds ([950de9a](https://github.com/solid-memo/website/commit/950de9aed7be837b6862408447a94abc6fee9143)), closes [#989](https://github.com/solid-memo/website/issues/989)

### Fixes

* **deps:** update dependency @tanstack/react-query to ^5.108.2 ([4d97f78](https://github.com/solid-memo/website/commit/4d97f78ff7fac5b8b1815e60146b2698fce8dc78))
* **deps:** update dependency oauth4webapi to ^3.8.9 ([fa0568b](https://github.com/solid-memo/website/commit/fa0568b0c8aacc1113b88b10cf3912eda262e389))

## [8.2.4](https://github.com/solid-memo/website/compare/v8.2.3...v8.2.4) (2026-11-24)

### Performance Improvements

* **solid:** read and check documents from elsewhere in a worker ([be495f4](https://github.com/solid-memo/website/commit/be495f4391d33e70858071a271db12d5d7cb9b4a)), closes [#987](https://github.com/solid-memo/website/issues/987)
* **solid:** read other instances' documents in a worker ([73817ec](https://github.com/solid-memo/website/commit/73817ecca34ea1f391578d114eed647dbd92654e)), closes [#987](https://github.com/solid-memo/website/issues/987)

## [8.2.3](https://github.com/solid-memo/website/compare/v8.2.2...v8.2.3) (2026-11-24)

### Fixes

* **markdown:** bound the Markdown findings kept of each text ([c0c8688](https://github.com/solid-memo/website/commit/c0c8688feae89cb1fdc544ab3bfdef943d122fcd))
* **solid:** bound a subject's values and pace the shape checks ([dd10d17](https://github.com/solid-memo/website/commit/dd10d17f45391d9450b3305e78b930bb46a9dcae))
* **studio:** refuse drafts naming prefixed-name look-alike IRIs ([0caee3f](https://github.com/solid-memo/website/commit/0caee3f020ef9ee0a607b11ec6157bb9e89aff4a))

## [8.2.2](https://github.com/solid-memo/website/compare/v8.2.1...v8.2.2) (2026-11-24)

### Fixes

* **solid:** read completed chapters as http(s) URLs alone ([5a61681](https://github.com/solid-memo/website/commit/5a61681ec19be32812b3761e044cf52add33dbd6))
* **ui:** bound the Markdown caches by the size of what they keep ([da114dd](https://github.com/solid-memo/website/commit/da114ddced3a374845143df65afed1f940d192bd))

## [8.2.1](https://github.com/solid-memo/website/compare/v8.2.0...v8.2.1) (2026-11-23)

### Fixes

* **solid:** read only the first 100 authors of an old-format deck ([7131634](https://github.com/solid-memo/website/commit/7131634488da4c30e661980e4e2e7a6f8d5f14c4))
* **studio:** bound the find and replace preview ([2443e55](https://github.com/solid-memo/website/commit/2443e5578360b398472f0ba64edc19eba7fa3b9e))

## [8.2.0](https://github.com/solid-memo/website/compare/v8.1.6...v8.2.0) (2026-11-23)

### Features

* **domain:** allow logging in with a Pod on a loopback host over http ([1f6cf0e](https://github.com/solid-memo/website/commit/1f6cf0e233c81a1762b97ca48654b5f588d2f37a)), closes [#975](https://github.com/solid-memo/website/issues/975)

### Fixes

* **solid-memo-client:** take all of 127.0.0.0/8 as this machine ([b284fc0](https://github.com/solid-memo/website/commit/b284fc00ccff678dcbea255a9ad4649ce7e2bbb4)), closes [#975](https://github.com/solid-memo/website/issues/975)

## [8.1.6](https://github.com/solid-memo/website/compare/v8.1.5...v8.1.6) (2026-11-23)

### Fixes

* **studio:** read the deck table's cards in turns ([24deeb2](https://github.com/solid-memo/website/commit/24deeb24a6543aa06c63dd6a720f9645d6bd4b7c))

## [8.1.5](https://github.com/solid-memo/website/compare/v8.1.4...v8.1.5) (2026-11-23)

### Fixes

* **application:** drop record links into a new draft's folder ([6e866ad](https://github.com/solid-memo/website/commit/6e866ada523a301da79db2ea82d864f4184af1cb))
* **ci:** restore no npm cache in the pending updates comment job ([ef302ac](https://github.com/solid-memo/website/commit/ef302ac78eead19eb7f81531014b6f083578726c))
* **deps:** update dependency renovate to v44.256.0 ([5fd6748](https://github.com/solid-memo/website/commit/5fd674804db805ff0c342e985b309a69d4a956f7))
* read card progress and course summaries in turns ([1996562](https://github.com/solid-memo/website/commit/1996562497b08a0dec930767d218cbbd227bc267))
* **solid:** read record IRIs only as http(s) URLs ([0234cb9](https://github.com/solid-memo/website/commit/0234cb9631c48ee463c63a3ffec1725a79dda7e0))
* **studio:** check decks' health in turns ([39903c6](https://github.com/solid-memo/website/commit/39903c609b16488081b5cf03e1754260ec68413d))

## [8.1.4](https://github.com/solid-memo/website/compare/v8.1.3...v8.1.4) (2026-11-23)

### Fixes

* **solid:** bound the storage-root walk above a deck's document ([cd57078](https://github.com/solid-memo/website/commit/cd57078a77128ef03a70f00db08150cf8d669756))

## [8.1.3](https://github.com/solid-memo/website/compare/v8.1.2...v8.1.3) (2026-11-22)

### Fixes

* **ui:** decorate a course only once it is finished and learned ([5ef62ca](https://github.com/solid-memo/website/commit/5ef62cac29595309a43eef2667530e311a8e6102)), closes [#961](https://github.com/solid-memo/website/issues/961)

## [8.1.2](https://github.com/solid-memo/website/compare/v8.1.1...v8.1.2) (2026-11-22)

### Fixes

* **markdown:** bound a label's work to about one parse of its start ([4c8ecf6](https://github.com/solid-memo/website/commit/4c8ecf61a4c439e9c13a1b77e08044273c67eae8))

## [8.1.1](https://github.com/solid-memo/website/compare/v8.1.0...v8.1.1) (2026-11-22)

### Fixes

* **solid:** judge a deck's document as read, not as edited ([4e474ce](https://github.com/solid-memo/website/commit/4e474ce341b44c272903a8210a4ec318b9c3aeb8))

## [8.1.0](https://github.com/solid-memo/website/compare/v8.0.14...v8.1.0) (2026-11-22)

### Features

* **ui:** decorate learned decks and finished courses in the deck list ([85a9129](https://github.com/solid-memo/website/commit/85a91295e6282ed4ed8a79884614fe812cd25b99)), closes [#961](https://github.com/solid-memo/website/issues/961)

### Fixes

* **domain:** take the ids a draft's records point at ([7f3f20c](https://github.com/solid-memo/website/commit/7f3f20cf1371472293dc6d33f6daa280f5b8a633))

## [8.0.14](https://github.com/solid-memo/website/compare/v8.0.13...v8.0.14) (2026-11-22)

### Fixes

* **deps:** update dependency @tanstack/react-query to ^5.108.1 ([d91bf0a](https://github.com/solid-memo/website/commit/d91bf0a14dcd9582a2c716421201ecae27c91213))

## [8.0.13](https://github.com/solid-memo/website/compare/v8.0.12...v8.0.13) (2026-11-22)

### Fixes

* **domain:** take a draft link only by a name the app gives a draft ([abfa9ec](https://github.com/solid-memo/website/commit/abfa9ec8fc4c8b3d4a46ee9b5ff989459f9ea07f))
* **markdown:** give a short text work in proportion to its length ([ea04a26](https://github.com/solid-memo/website/commit/ea04a263acb36a76db36a4ecb00153c06e723f49))
* **studio:** give a draft's new wrong option an id the draft lacks ([17c30eb](https://github.com/solid-memo/website/commit/17c30ebb8c04304721bbe9ec24c314fa1101f3c7))

## [8.0.12](https://github.com/solid-memo/website/compare/v8.0.11...v8.0.12) (2026-11-22)

### Fixes

* **domain:** trim a path segment's trailing dots and spaces in one pass ([2704314](https://github.com/solid-memo/website/commit/27043149833f088889aab517a4dc2247e3190c33))
* **solid:** judge a node named beside a subject once per class ([57dacd0](https://github.com/solid-memo/website/commit/57dacd033a00a57b1ba3bf9559f606dc2fd33988))

## [8.0.11](https://github.com/solid-memo/website/compare/v8.0.10...v8.0.11) (2026-11-22)

### Fixes

* **application:** check what a guest's study grows to before keeping it ([b77f8f5](https://github.com/solid-memo/website/commit/b77f8f5f398da54425407a49d2ad13b626d55495))
* **domain:** compare document addresses as a case-insensitive pod stores them ([970ffc7](https://github.com/solid-memo/website/commit/970ffc73e5997b387b3fa0faff590b442cd1d5bd))
* **domain:** sort the card workbench by a bounded card id ([8af4e4e](https://github.com/solid-memo/website/commit/8af4e4e02f90bbbb4e05f960a5ae9b4e0334dbf5))
* **solid:** bound the provider's registration answer before it is kept ([beb396a](https://github.com/solid-memo/website/commit/beb396ae01a31078aa1d6f5b90771e3c3e2c812f))
* **solid:** judge outdated catalog entries in turn before the update ([c58f9a8](https://github.com/solid-memo/website/commit/c58f9a84df4f4ff1fc296e6a9d1ed56376ff9740))
* **solid:** keep a deck's own document a removal cannot read ([6cddc28](https://github.com/solid-memo/website/commit/6cddc2844b4af4e86c8781dfee7c08fe72af8e79))

## [8.0.10](https://github.com/solid-memo/website/compare/v8.0.9...v8.0.10) (2026-11-21)

### Fixes

* **domain:** refuse two dots inside a path segment of a document address ([1d934a6](https://github.com/solid-memo/website/commit/1d934a628176793c52e980ec4578bb328230a235))

## [8.0.9](https://github.com/solid-memo/website/compare/v8.0.8...v8.0.9) (2026-11-20)

### Fixes

* **application,solid:** refuse a deck file import no read could take in ([9012bb3](https://github.com/solid-memo/website/commit/9012bb363d978fe9f6ac93733f6824c8fb91073e))
* **solid:** bound the shape check of a linked release ([f82a773](https://github.com/solid-memo/website/commit/f82a773ec0e38e05d61010dc7765db0ae21b1449))
* **studio:** sort deck titles and table text by bounded text ([55b0f72](https://github.com/solid-memo/website/commit/55b0f729ff1747bcca1b28e7d4a9729496e6e015))

## [8.0.8](https://github.com/solid-memo/website/compare/v8.0.7...v8.0.8) (2026-11-20)

### Fixes

* **domain:** compare document addresses as a decoding server reads them ([3b870c9](https://github.com/solid-memo/website/commit/3b870c9af74db99ff1c907a4acc3e76fbe85061b))
* **studio:** sort the card workbench once per query, by bounded text ([b5fd4b4](https://github.com/solid-memo/website/commit/b5fd4b43ccc8c117c6d80bb9581f96808915ddc8))

## [8.0.7](https://github.com/solid-memo/website/compare/v8.0.6...v8.0.7) (2026-11-20)

### Fixes

* **application:** read a draft's earlier release only when it may follow it ([8925f57](https://github.com/solid-memo/website/commit/8925f57a0bd9d356a325ea1c9330589733b82629))
* **studio:** bound the release diff and compare only followable releases ([7eea750](https://github.com/solid-memo/website/commit/7eea750d98685104f9b58d96da2a19da98702631))

## [8.0.6](https://github.com/solid-memo/website/compare/v8.0.5...v8.0.6) (2026-11-20)

### Fixes

* **studio:** bound the group titles a path of groups shows ([fbbebe5](https://github.com/solid-memo/website/commit/fbbebe5cfc53defa7b4df247caf8efe3fae859e4))
* **studio:** keep a deck's authors apart from its cards in a new draft ([492749c](https://github.com/solid-memo/website/commit/492749c2219ffe931d8a563bbee69fa7faeb5b77))

## [8.0.5](https://github.com/solid-memo/website/compare/v8.0.4...v8.0.5) (2026-11-20)

### Fixes

* **application:** check a document once across deck checks ([a0af790](https://github.com/solid-memo/website/commit/a0af7908f78da4a4908792d88ae020d10046715e))
* **courses:** work out a shared course outline once ([08466e9](https://github.com/solid-memo/website/commit/08466e97d37cf00b0c65f5e843596079bc9500cb))
* **deck-groups:** bound the deck groups a catalog is read with ([2e6864d](https://github.com/solid-memo/website/commit/2e6864d5f159668c4a173b14c07fae0644fc8744))
* **deps:** update dependency @tanstack/react-query to ^5.107.2 ([9b54ab6](https://github.com/solid-memo/website/commit/9b54ab6d1b7d9c6cf54c32918f2608b3a9679436))
* **deps:** update dependency @tanstack/react-query to ^5.108.0 ([a9e0143](https://github.com/solid-memo/website/commit/a9e0143ec4657890690647331600135c08d485d4))
* **deps:** update dependency rdf-validate-shacl to ^0.7.0 ([fa3e0a9](https://github.com/solid-memo/website/commit/fa3e0a93737ef04743c0a3833e26d9ff2a475e85))
* **deps:** update dependency renovate to v44.251.0 ([628700a](https://github.com/solid-memo/website/commit/628700adb88f94da7d262b9dc4be02de9d00a5ba))
* **palettes:** read at most 100 palettes of one's own ([e4dcf43](https://github.com/solid-memo/website/commit/e4dcf43ddbbdf9a8d13726ccd720edcdd5b11152))
* **shacl:** adapt the engine to rdf-validate-shacl 0.7 ([05a7361](https://github.com/solid-memo/website/commit/05a736162a5b9fd9efb7545c4138481c1a9ad4ac)), closes [#926](https://github.com/solid-memo/website/issues/926)
* **studio:** leave a deck's addresses in the new draft's folder out ([303b708](https://github.com/solid-memo/website/commit/303b708c3a3a7cdc3ddc1e49c3791300d75e2997))

## [8.0.4](https://github.com/solid-memo/website/compare/v8.0.3...v8.0.4) (2026-11-20)

### Fixes

* **library:** plan the copies of one cards document once ([a9cff9f](https://github.com/solid-memo/website/commit/a9cff9fbf6c565b5eb6a2ad464e2bd120df76a30))
* **release:** render a tag's docs in a job that cannot write ([abaef8f](https://github.com/solid-memo/website/commit/abaef8f25cfa4ad1b0f00d049ce27f9b42b6e1f3))
* **validation:** check a document many decks name once ([cd4714f](https://github.com/solid-memo/website/commit/cd4714f24afd839b452e7d2eeaec2f75a6766a06))

## [8.0.3](https://github.com/solid-memo/website/compare/v8.0.2...v8.0.3) (2026-11-19)

### Fixes

* **ui:** bound the translation entries the editor draws ([b5d24d6](https://github.com/solid-memo/website/commit/b5d24d645314f01f4a41c651d05d0706fc512c8e))

## [8.0.2](https://github.com/solid-memo/website/compare/v8.0.1...v8.0.2) (2026-11-19)

### Fixes

* **markdown:** charge a link's drawing to the markdown budget ([b8e7432](https://github.com/solid-memo/website/commit/b8e7432c74a789634727fa9228ea359e95765125))
* **statistics:** map a shared deck document once, not once per deck ([a9c56cb](https://github.com/solid-memo/website/commit/a9c56cbf7f105e830f69074d457f87ab6ae4b644))
* **statistics:** show the leech lists a page at a time ([6a6a526](https://github.com/solid-memo/website/commit/6a6a526ad637a05e0794ecdff4301d1463283650))
* **ui:** wrap a storage's address in the storage picker ([2f62c86](https://github.com/solid-memo/website/commit/2f62c861c8f7e609e92f1fe554b5cd051dacf91c)), closes [#907](https://github.com/solid-memo/website/issues/907)

## [8.0.1](https://github.com/solid-memo/website/compare/v8.0.0...v8.0.1) (2026-11-19)

### Fixes

* **domain:** read a state of a card past the term bound as none ([a6c0324](https://github.com/solid-memo/website/commit/a6c0324b5dea55668c9d533cd690deacc2d409bf))
* **release:** pin the version and the date the push job pushes ([8966657](https://github.com/solid-memo/website/commit/89666571e4a8be52467b918949f865068fca357c))
* **solid:** leave behind copied literals of datatypes that are no URL ([1d17732](https://github.com/solid-memo/website/commit/1d1773229e39020da2be250071910c7addfc9f1d))

## [8.0.0](https://github.com/solid-memo/website/compare/v7.9.3...v8.0.0) (2026-11-19)

### ⚠ BREAKING CHANGES

* **ui,studio:** Solid Memo and the Studio no longer repair or remove
data in the pod that does not fit Solid Memo's shapes. The app sets
such data aside or blocks the instance, as the invalid data policy
says, warns about it and leaves it as it is. Fix such data with
another tool, or by hand, and check again.

Refs: GHSA-rjw2-h83q-h9mh
Refs: GHSA-mv7w-pv92-w93x

### Fixes

* **application,solid:** check the catalog before renaming an instance ([3fdcebb](https://github.com/solid-memo/website/commit/3fdcebbe57829e6be654accb77a903c32128ff24))
* **ui,studio:** leave data that does not fit as it is, with no repair ([28131cb](https://github.com/solid-memo/website/commit/28131cbf70ea7a83f774745c0c4814170cd400bd))

## [7.9.3](https://github.com/solid-memo/website/compare/v7.9.2...v7.9.3) (2026-11-19)

### Fixes

* **solid:** refuse a deck export of IRIs that read back as other terms ([04ca6c8](https://github.com/solid-memo/website/commit/04ca6c869cb87533fb5cbdb9d562591e4b2dcfb0))

## [7.9.2](https://github.com/solid-memo/website/compare/v7.9.1...v7.9.2) (2026-11-18)

### Fixes

* **solid:** refuse a draft whose root a newer app wrote before publishing ([d805444](https://github.com/solid-memo/website/commit/d805444f2ca1b1ae911ad2656758089492584341))

## [7.9.1](https://github.com/solid-memo/website/compare/v7.9.0...v7.9.1) (2026-11-18)

### Fixes

* **solid:** check the catalog node before publishing or deleting a draft ([c0fa2cb](https://github.com/solid-memo/website/commit/c0fa2cb23af799232f0e1d76623030be47120855))

## [7.9.0](https://github.com/solid-memo/website/compare/v7.8.0...v7.9.0) (2026-11-18)

### Features

* **decks:** read A Year in Sweden's theory in your own language ([4db9c02](https://github.com/solid-memo/website/commit/4db9c02aaa7cbbd4e8e9beb8bcd36ffb4ef29741)), closes [#884](https://github.com/solid-memo/website/issues/884)

### Fixes

* **application:** check a library upgrade's writes before sending any ([76651ae](https://github.com/solid-memo/website/commit/76651aea315c2254b3b8927a5da986eee9b5b1ab))
* **ui:** bound the deck lists of the notices above every screen ([e467499](https://github.com/solid-memo/website/commit/e467499f2d7effe888bc14d0ad57b9ae8c2882cd))

## [7.8.0](https://github.com/solid-memo/website/compare/v7.7.0...v7.8.0) (2026-11-18)

### Features

* **decks:** learn Swedish from a year of everyday dialogues ([4970e3d](https://github.com/solid-memo/website/commit/4970e3d6294ab8b500dc4e2a5c5fb8c65f846abc)), closes [#884](https://github.com/solid-memo/website/issues/884)

## [7.7.0](https://github.com/solid-memo/website/compare/v7.6.20...v7.7.0) (2026-11-18)

### Features

* **studio:** badge a paused deck in the Studio's deck table ([068dd28](https://github.com/solid-memo/website/commit/068dd28db66702a74c92a2f8564f21c73f0ca39b)), closes [#873](https://github.com/solid-memo/website/issues/873)
* **study:** catch up on a paused deck's backlog, what may be saved first ([7ad5e4a](https://github.com/solid-memo/website/commit/7ad5e4a4657ab67daab78782515796258142f8e4)), closes [#873](https://github.com/solid-memo/website/issues/873)
* **study:** keep a paused deck out of the day's study, its course with it ([a2d59f5](https://github.com/solid-memo/website/commit/a2d59f5dd6e38deaf283915f70613b5e4c40aea8)), closes [#873](https://github.com/solid-memo/website/issues/873)
* **ui:** pause and resume a deck from the deck list ([4a8ac0d](https://github.com/solid-memo/website/commit/4a8ac0df77c79bc2c48935bcffc4628ca69fe2a5)), closes [#873](https://github.com/solid-memo/website/issues/873)
* **vocab:** keep a deck's pause in the pod, in vocabulary 1.29 ([d7c47c4](https://github.com/solid-memo/website/commit/d7c47c424a1ecb256a5423df0f8e7d158403e46a)), closes [#873](https://github.com/solid-memo/website/issues/873)

### Fixes

* **statistics:** hold a paused deck's reviews back in the forecast ([4c239fd](https://github.com/solid-memo/website/commit/4c239fdaa282306022977b49b9ce3f2e8e859714)), closes [#873](https://github.com/solid-memo/website/issues/873)
* **study:** read resumed decks for the welcome back in turns ([315744a](https://github.com/solid-memo/website/commit/315744af8f62fc533d73bf26fa305f2671dc426f)), closes [#873](https://github.com/solid-memo/website/issues/873)

## [7.6.20](https://github.com/solid-memo/website/compare/v7.6.19...v7.6.20) (2026-11-18)

### Fixes

* **ui:** bound a course's chapters and a card's wrong options ([cc518c7](https://github.com/solid-memo/website/commit/cc518c7a4c975656c39046a3038b37cb2977fe0f))

## [7.6.19](https://github.com/solid-memo/website/compare/v7.6.18...v7.6.19) (2026-11-17)

### Fixes

* finish or refuse a card move before anything is written ([f5e8ffa](https://github.com/solid-memo/website/commit/f5e8ffa4aaf84913fe90aceeca927e58a0eaeeba))
* **studio:** show a bounded part of a deck's health problems ([36f47fc](https://github.com/solid-memo/website/commit/36f47fc1c062e8b5eae7d293fa1b8e9498b83e43))

## [7.6.18](https://github.com/solid-memo/website/compare/v7.6.17...v7.6.18) (2026-11-17)

### Fixes

* **release:** write the notes again over the range the release read ([be38662](https://github.com/solid-memo/website/commit/be38662f278c2517ad327217340d1994de97ea9d)), closes [#870](https://github.com/solid-memo/website/issues/870)

## [7.6.17](https://github.com/solid-memo/website/compare/v7.6.16...v7.6.17) (2026-11-17)

### Fixes

* **domain:** leave a newer review state out of a day's reset ([be712da](https://github.com/solid-memo/website/commit/be712da8b62c83f34c44115d4d70288800cee2a2))
* **solid:** leave an agent node a newer version wrote in the catalog ([294a61a](https://github.com/solid-memo/website/commit/294a61ab58f352e51214efbdf0bec7e0971cf185))
* **ui,studio:** bound and defer the lists of the data-check notice ([61018d5](https://github.com/solid-memo/website/commit/61018d53c16f42fa49eb41b43a08aa81eefa2d35))
* **ui:** bound the lists of a library upgrade's plan ([8b235b7](https://github.com/solid-memo/website/commit/8b235b7972aa5b5c223b4d4bf3b64bc25e2963e9))

## [7.6.16](https://github.com/solid-memo/website/compare/v7.6.15...v7.6.16) (2026-11-17)

### Fixes

* **release:** read the released commits from git by their hashes ([03affd2](https://github.com/solid-memo/website/commit/03affd23638bbdba48a19cb539e5c59f2f28e59d))

## [7.6.15](https://github.com/solid-memo/website/compare/v7.6.14...v7.6.15) (2026-11-17)

### Fixes

* **solid:** drop a member link to the catalog's own document ([6b94551](https://github.com/solid-memo/website/commit/6b9455143d4754ce87d465a93b6ae562ea58349a))

## [7.6.14](https://github.com/solid-memo/website/compare/v7.6.13...v7.6.14) (2026-11-17)

### Fixes

* **release:** read breaking changes in commits as the release does ([4630d50](https://github.com/solid-memo/website/commit/4630d50234994c4294ceffc747e8055e6e83b058))

## [7.6.13](https://github.com/solid-memo/website/compare/v7.6.12...v7.6.13) (2026-11-17)

### Fixes

* **shacl:** count results on another app's values as warnings toward the cap ([91cb3f0](https://github.com/solid-memo/website/commit/91cb3f0cc1418e6c0683d48d4c89017d4aa0d20d))
* **solid:** carry a copied subject's values in one call ([da36126](https://github.com/solid-memo/website/commit/da36126d734c1dc75553b42f17a953d43b2c3ed1))
* **solid:** remove a day's answers whatever format they were written in ([6396880](https://github.com/solid-memo/website/commit/6396880c2c04d8eec3db2ae791c3e343a5e37651))
* **studio:** count a cards document's active cards once per read ([5a7321c](https://github.com/solid-memo/website/commit/5a7321ca6faa5f3695d568ce85837aa4b24bcac6))

## [7.6.12](https://github.com/solid-memo/website/compare/v7.6.11...v7.6.12) (2026-11-17)

### Fixes

* **domain:** find each transferred card's source in one step ([604fe95](https://github.com/solid-memo/website/commit/604fe9501abcc78a7b4cd4a839d1094e556fa4ed))
* **solid:** bound the hosts a deck shows pictures from ([5beff25](https://github.com/solid-memo/website/commit/5beff25c49add241467975eab754684dede108cd))
* **solid:** look for later vocabulary terms only where a term goes ([5cb73c8](https://github.com/solid-memo/website/commit/5cb73c8415827ad9ba52ae9a3a8c26a638145ede))

## [7.6.11](https://github.com/solid-memo/website/compare/v7.6.10...v7.6.11) (2026-11-16)

### Fixes

* **release:** count a revert only when its change undoes its commit ([2d33af4](https://github.com/solid-memo/website/commit/2d33af4bff7831b7464a1a1d5c5e1197e3675611))
* **studio:** show a bounded part of a course draft's lists ([c3f3c67](https://github.com/solid-memo/website/commit/c3f3c678aba2fd0023fcb9eb6e6c66779b085e12))
* **ui:** list a bounded number of a release's sources and their authors ([de1167d](https://github.com/solid-memo/website/commit/de1167d481f1d2d7eab5ebbe7691c73bc034ba2b))

## [7.6.10](https://github.com/solid-memo/website/compare/v7.6.9...v7.6.10) (2026-11-16)

### Fixes

* **ui:** say to use a newer version where data is too new, not to reload ([768d0d4](https://github.com/solid-memo/website/commit/768d0d41510116201de894652b0cc2ce4becc0fa)), closes [#845](https://github.com/solid-memo/website/issues/845)

## [7.6.9](https://github.com/solid-memo/website/compare/v7.6.8...v7.6.9) (2026-11-16)

### Fixes

* **solid:** keep what a write does not own, and hold every use case to it ([1299354](https://github.com/solid-memo/website/commit/1299354de7eed1f8544c628de3eb8b266b4d2ea9)), closes [#845](https://github.com/solid-memo/website/issues/845)

## [7.6.8](https://github.com/solid-memo/website/compare/v7.6.7...v7.6.8) (2026-11-16)

### Fixes

* **ui:** keep the format update notice to what the user needs to decide ([ac20980](https://github.com/solid-memo/website/commit/ac20980efc6e534369718205bc17912671b7fae2)), closes [#842](https://github.com/solid-memo/website/issues/842)

## [7.6.7](https://github.com/solid-memo/website/compare/v7.6.6...v7.6.7) (2026-11-16)

### Fixes

* **deps:** update dependency renovate to v44.238.2 ([0e0bbcb](https://github.com/solid-memo/website/commit/0e0bbcb2495104f9a1f541f5dcb1642d4b415c4a))

## [7.6.6](https://github.com/solid-memo/website/compare/v7.6.5...v7.6.6) (2026-11-16)

### Fixes

* **ci:** draw the release's diagrams in a job without the deploy key ([66f09b8](https://github.com/solid-memo/website/commit/66f09b85e2ef995dea35d88538c0f5f0425a76a2))
* **domain:** look at a shared author's agent nodes once per write ([d2c3670](https://github.com/solid-memo/website/commit/d2c3670f8b5adade640dcb3177ff78f5ae363e73))
* **solid:** take a user's storages only from their own profile ([7c31cfc](https://github.com/solid-memo/website/commit/7c31cfcdbabb8d6e33f889768d666ce42b24bfd5))
* **studio:** list a bounded number of a release's authors and sources ([6bd2060](https://github.com/solid-memo/website/commit/6bd20604d391f66958ccb6e3519e8dd3c47505ec))

## [7.6.5](https://github.com/solid-memo/website/compare/v7.6.4...v7.6.5) (2026-11-16)

### Fixes

* **deps:** update dependency renovate to v44.237.2 ([b2f7f2a](https://github.com/solid-memo/website/commit/b2f7f2aaa2dabfe9d1670c4fbcdc311b760c6c8e))

## [7.6.4](https://github.com/solid-memo/website/compare/v7.6.3...v7.6.4) (2026-11-16)

### Fixes

* **ci:** keep links out of the changelog's entries ([7fdfccd](https://github.com/solid-memo/website/commit/7fdfccdbf0c8d81905c6ca8e8694fab0b2c1fc3e))
* **domain:** read a release's contact the same way in the Studio ([dd8c992](https://github.com/solid-memo/website/commit/dd8c992c90e0d2a31fcdd653b9b68e7092791b9a))
* **solid:** refuse JSON-LD values the parser reads on past as errors ([c303f56](https://github.com/solid-memo/website/commit/c303f56e3ec3526d85165073ff887ffd9d6a5cd0))

## [7.6.3](https://github.com/solid-memo/website/compare/v7.6.2...v7.6.3) (2026-11-15)

### Fixes

* **deps:** update dependency renovate to v44.236.4 ([50f9ce5](https://github.com/solid-memo/website/commit/50f9ce51ba2d86f69519ffb3c149d4367f5ba89f))

## [7.6.2](https://github.com/solid-memo/website/compare/v7.6.1...v7.6.2) (2026-11-15)

### Fixes

* **journeys:** list a container that Linked Web Storage alone describes ([4083a85](https://github.com/solid-memo/website/commit/4083a858f924e87f1a85b5ec08997410c3825ce6)), closes [#812](https://github.com/solid-memo/website/issues/812) [#822](https://github.com/solid-memo/website/issues/822)

## [7.6.1](https://github.com/solid-memo/website/compare/v7.6.0...v7.6.1) (2026-11-15)

### Fixes

* **browser:** keep a custom palette on the device without its name ([6cb76b9](https://github.com/solid-memo/website/commit/6cb76b9442014fcc4f33600eb76be4df1d68d24b))
* **domain:** bound a deck's metadata in the catalog ([1de5f40](https://github.com/solid-memo/website/commit/1de5f40e24c90cf532f1f016e42842062cd8de48))
* **domain:** bound the text that error details redact ([285b30e](https://github.com/solid-memo/website/commit/285b30eb2b95c1ddd70d9f4d2d4e8acd0d4e17c0))
* **solid:** use a linked type index only in own storage ([24b06c0](https://github.com/solid-memo/website/commit/24b06c0051e572e1b3498f1a130fea1ec3d17ab2))
* **studio:** bound what the device keeps of each instance as a whole ([b7e88ea](https://github.com/solid-memo/website/commit/b7e88ea2434ea9d7d12c026785a930a432fecd57))
* **ui:** bound the line breaks added after slashes in card text ([71dd0a1](https://github.com/solid-memo/website/commit/71dd0a1cd2c9549ec7a8989f1f1bc0ff81c20c78))
* **ui:** cap the language choices of a draft's cards and deck pickers ([2a0dfd4](https://github.com/solid-memo/website/commit/2a0dfd4f5335efa72bf1bd1b0892127e9f245fe5))

## [7.6.0](https://github.com/solid-memo/website/compare/v7.5.3...v7.6.0) (2026-11-15)

### Features

* **studio:** copy a link to try a public release in Solid Memo ([bff3502](https://github.com/solid-memo/website/commit/bff35024f4d3d6a69be31b8ad2bf59ca7ebb8c55)), closes [#811](https://github.com/solid-memo/website/issues/811)
* **ui:** share a release from a link by a link anyone can open ([b28a6af](https://github.com/solid-memo/website/commit/b28a6af0cb11f10023388d49de85974409a7d727)), closes [#811](https://github.com/solid-memo/website/issues/811)

## [7.5.3](https://github.com/solid-memo/website/compare/v7.5.2...v7.5.3) (2026-11-15)

### Fixes

* **solid:** grant public read only on a public type index the app wrote ([0d75fdc](https://github.com/solid-memo/website/commit/0d75fdc61db2d1861fc689dcf41d3d905caafcaa))

## [7.5.2](https://github.com/solid-memo/website/compare/v7.5.1...v7.5.2) (2026-11-15)

### Fixes

* **domain:** strip more address forms from error details ([2e779ba](https://github.com/solid-memo/website/commit/2e779baf4c16148350420389a022eda6525cfbc1))
* **solid:** accept a type index entered by address only in own storage ([886a960](https://github.com/solid-memo/website/commit/886a960cf976c7bc98f77f72b414e2e0533f1798))

## [7.5.1](https://github.com/solid-memo/website/compare/v7.5.0...v7.5.1) (2026-11-15)

### Fixes

* **application:** keep guest merge notes small and short-lived ([d7a2366](https://github.com/solid-memo/website/commit/d7a23669e50b168bfb199d9bac97a409ae87d5c6))
* **solid:** make a deck removal's catalog before deleting its documents ([ca782d0](https://github.com/solid-memo/website/commit/ca782d0fd75290d4b8cc43611b624e200d80d997))
* **studio:** gate pictures in the card beside the card list ([193046c](https://github.com/solid-memo/website/commit/193046c31527c863ded0c63840c19d92f2bc76a7))

## [7.5.0](https://github.com/solid-memo/website/compare/v7.4.6...v7.5.0) (2026-11-14)

### Features

* let the user choose among every type index of theirs ([97acb81](https://github.com/solid-memo/website/commit/97acb81113370b0d48bd8109eb563a442202ee13)), closes [#643](https://github.com/solid-memo/website/issues/643)
* **solid:** make a public type index the app creates readable by anyone ([a4ba5a6](https://github.com/solid-memo/website/commit/a4ba5a628bb77422af32a113a02c90d77701319b)), closes [#643](https://github.com/solid-memo/website/issues/643)

## [7.4.6](https://github.com/solid-memo/website/compare/v7.4.5...v7.4.6) (2026-11-14)

### Fixes

* **domain:** gather a draft's taken ids once per draft ([a534c4a](https://github.com/solid-memo/website/commit/a534c4a5de492cddb088714d8459e9fb72a37d0e))
* **markdown:** charge tokens and padded cells to the parser's budget ([c03c7b5](https://github.com/solid-memo/website/commit/c03c7b5c1595fb4e0964f2ca527db4a27c7cdced))

## [7.4.5](https://github.com/solid-memo/website/compare/v7.4.4...v7.4.5) (2026-11-14)

### Fixes

* **domain:** find what a draft change took out by identity ([866cd19](https://github.com/solid-memo/website/commit/866cd196ff0d3981a0521de1fd854a28c48ff78f))

## [7.4.4](https://github.com/solid-memo/website/compare/v7.4.3...v7.4.4) (2026-11-14)

### Fixes

* **solid:** bound the parser's work on a JSON-LD deck file ([2b80383](https://github.com/solid-memo/website/commit/2b803837a0f53cb925a1c4a697a404406a67d644))
* **solid:** place a palette's color sets in linear time ([00b18fd](https://github.com/solid-memo/website/commit/00b18fd0f347d712a29f535841b2854c3ff82c2f))

## [7.4.3](https://github.com/solid-memo/website/compare/v7.4.2...v7.4.3) (2026-11-14)

### Fixes

* **domain:** bound the classes a graph node keeps and its table row shows ([1ab67a4](https://github.com/solid-memo/website/commit/1ab67a420c9425c31caa0729c5a60bf7926ba8ac))
* **solid:** keep review state subjects within the term limit ([fb3ae3a](https://github.com/solid-memo/website/commit/fb3ae3a96de5ef029cba65eddfdecaed4be1929f))

## [7.4.2](https://github.com/solid-memo/website/compare/v7.4.1...v7.4.2) (2026-11-14)

### Fixes

* **application:** let a failed undo of a card delete be made again ([e6326b5](https://github.com/solid-memo/website/commit/e6326b5125f22ea92ba5c34bf7815a5d5a588a2b))
* **domain:** count a deck entry or deck group only from the catalog ([5c7eee5](https://github.com/solid-memo/website/commit/5c7eee5bf3531eee1ed7966023f7834a5058039d))
* **studio:** fold graph search texts once and by their start ([30636c2](https://github.com/solid-memo/website/commit/30636c2aa29f035893c00e3af1c03eb71d06766d))

## [7.4.1](https://github.com/solid-memo/website/compare/v7.4.0...v7.4.1) (2026-11-14)

### Fixes

* **studio:** list as opened lately only decks the instance has ([06e8ea1](https://github.com/solid-memo/website/commit/06e8ea144333db682c3910c9d8b20d9cd864be98))

## [7.4.0](https://github.com/solid-memo/website/compare/v7.3.5...v7.4.0) (2026-11-14)

### Features

* **decks:** show a Korean example sentence under each word ([2637689](https://github.com/solid-memo/website/commit/263768996b9ab148cf2132ea6666397947de4525)), closes [#780](https://github.com/solid-memo/website/issues/780)

### Fixes

* **application:** remove the day's answers before resetting its states ([85d04f0](https://github.com/solid-memo/website/commit/85d04f0fb7968e43f27b45b4251b5d3514759370))
* **domain:** keep a draft's shared wrong option on its other cards ([9d2a8bc](https://github.com/solid-memo/website/commit/9d2a8bcc7aee6134b2737e80679bab8e3753e589))
* **solid:** export only an agent as a deck's creator ([4729e33](https://github.com/solid-memo/website/commit/4729e330145351e3e1a2f03f1350633aac848095))

## [7.3.5](https://github.com/solid-memo/website/compare/v7.3.4...v7.3.5) (2026-11-13)

### Fixes

* **solid-memo-client:** fail as a failure's body fails, as the library does ([8e43511](https://github.com/solid-memo/website/commit/8e4351163cdcdaf6c3e9671d7089725443458c5e))
* **solid:** fail the instance list when an index read times out ([60f30e0](https://github.com/solid-memo/website/commit/60f30e058fcba24266cbd54c699c52eb5e402d74)), closes [#754](https://github.com/solid-memo/website/issues/754)

## [7.3.4](https://github.com/solid-memo/website/compare/v7.3.3...v7.3.4) (2026-11-13)

### Fixes

* **domain:** keep a deck group's default description within the term bound ([601c301](https://github.com/solid-memo/website/commit/601c3013ea88772e6459bbf7aaa52283633dab7b))
* **domain:** key deck health's duplicate check by pieces of plain text ([73de713](https://github.com/solid-memo/website/commit/73de713e5de5b19a52a55b5e669b83f1c4717e2c))
* **release:** head fix commits "Fixes" in the release notes ([8d2b61a](https://github.com/solid-memo/website/commit/8d2b61adbe545e5fce42da11d5bca45a985a57f5)), closes [#770](https://github.com/solid-memo/website/issues/770)
* **solid:** adopt a linked node only through a link Solid Memo writes ([1478862](https://github.com/solid-memo/website/commit/1478862c3535713b30d302b2f76dcd366032d0d9))
* **solid:** read a deck's cards only from its own cards document ([0719da2](https://github.com/solid-memo/website/commit/0719da29abba0ef9affb241f42739fe7bb55c257))
* **studio:** name a chapter once in the question editor's places ([d8c3910](https://github.com/solid-memo/website/commit/d8c3910727fcabdffc8c14d4f4afe88ad53b7bfc))

## [7.3.3](https://github.com/solid-memo/website/compare/v7.3.2...v7.3.3) (2026-11-13)

### Bug Fixes

* **ci:** key the cached browsers by the runner's Ubuntu version ([a854a4e](https://github.com/solid-memo/website/commit/a854a4e68ce893f63c77d121272a8b1416285356)), closes [#778](https://github.com/solid-memo/website/issues/778)

## [7.3.2](https://github.com/solid-memo/website/compare/v7.3.1...v7.3.2) (2026-11-13)

### Fixes

* **application:** never replace preferences that do not fit their shape ([0658720](https://github.com/solid-memo/website/commit/0658720942d2976e06c36d377b9d73cb0c89088e))
* **composition:** bound the whole read of an instance elsewhere ([2d4b44e](https://github.com/solid-memo/website/commit/2d4b44eb181f20b3eb0d6fd4ce1a69bae729bfa1))
* **domain:** delete a chapter or card of any number of parts ([f8d7a7d](https://github.com/solid-memo/website/commit/f8d7a7df52feea422445415523c2803e79cb3162))
* **solid:** hold the read deadlines when the fetch ignores the abort ([e5456ef](https://github.com/solid-memo/website/commit/e5456efe0caa8137399adb3cd49077fa40862070))
* **solid:** keep records brought up from an older format within the term bound ([ceedee3](https://github.com/solid-memo/website/commit/ceedee3bf405ac51a6ff0ce56ad26b4c276b8256))
* **solid:** publish only a series' own versions from a pod draft ([10e6223](https://github.com/solid-memo/website/commit/10e6223db92199bd590454f7847623bab3c332cf))

## [7.3.1](https://github.com/solid-memo/website/compare/v7.3.0...v7.3.1) (2026-11-12)

### Performance Improvements

* **ui:** show a study session's day on the today strip at once ([5a34c77](https://github.com/solid-memo/website/commit/5a34c77dcacb1f88641fc0043bf9c52d10350ba3)), closes [#759](https://github.com/solid-memo/website/issues/759)

## [7.3.0](https://github.com/solid-memo/website/compare/v7.2.3...v7.3.0) (2026-11-12)

### Features

* **web:** list the app in the Stucco app store ([e27cb7e](https://github.com/solid-memo/website/commit/e27cb7ea5843cd8d0cf599d6467969b663891ee9)), closes [#758](https://github.com/solid-memo/website/issues/758)

## [7.2.3](https://github.com/solid-memo/website/compare/v7.2.2...v7.2.3) (2026-11-12)

### Fixes

* **solid:** fail the instance list when an index can't be read now ([7777d85](https://github.com/solid-memo/website/commit/7777d8558f72bc57ff080d122e2c59a6f1889e89)), closes [#401](https://github.com/solid-memo/website/issues/401) [#754](https://github.com/solid-memo/website/issues/754)
* **ui:** keep what the workspace read when reading it again fails ([1512b0f](https://github.com/solid-memo/website/commit/1512b0f37e694b643e9aceb450dd2c8ae613aa91)), closes [#754](https://github.com/solid-memo/website/issues/754)
* **ui:** name the learner in the masthead after a restored session ([6306b56](https://github.com/solid-memo/website/commit/6306b56104fc3abbd8115f75b2dff08557ccfec9)), closes [#755](https://github.com/solid-memo/website/issues/755)

## [7.2.2](https://github.com/solid-memo/website/compare/v7.2.1...v7.2.2) (2026-11-12)

### Fixes

* **api:** list every browser storage key in the public API ([0e7e2cb](https://github.com/solid-memo/website/commit/0e7e2cb55fd1643aec7f1fd24ca2efaeaa0dff27))
* **application:** bound every read outside the instance in one check ([8ae4f11](https://github.com/solid-memo/website/commit/8ae4f11888299d8830293e1448be08119958e278))
* **application:** keep undone and reset answers out of the answer log ([9b373f6](https://github.com/solid-memo/website/commit/9b373f61220ffda4e7ee948e02a7a05a54567724))
* **deps:** check every lockfile npm installs from, not the root's alone ([bae1c97](https://github.com/solid-memo/website/commit/bae1c970c9e11051c6fcb6ca4a61c93862827746))
* **solid:** never replace a catalog that does not fit its shape ([a5aebc8](https://github.com/solid-memo/website/commit/a5aebc8b178b3f18f23b9ad1dda9c109823b15e7))
* **solid:** refuse a session whose WebID no pod could serve ([87187d9](https://github.com/solid-memo/website/commit/87187d98a629cb94d0576e8e2ced4c726dcc0544))

## [7.2.1](https://github.com/solid-memo/website/compare/v7.2.0...v7.2.1) (2026-11-12)

### Fixes

* **solid:** bound the whole read of a pod document, its body too ([1722aef](https://github.com/solid-memo/website/commit/1722aef69e8d84c92ff0df2166834dc93fe240fc))

## [7.2.0](https://github.com/solid-memo/website/compare/v7.1.5...v7.2.0) (2026-11-12)

### Features

* **ui:** offer to remember the WebID last logged in with ([5d15273](https://github.com/solid-memo/website/commit/5d15273355ce26fb67fedaf457dbb82835ffa541)), closes [#741](https://github.com/solid-memo/website/issues/741)

### Fixes

* **solid:** look for a linked release's newer versions in its instance ([6958262](https://github.com/solid-memo/website/commit/6958262dae49ad80e25db88d867b3e12f62344dc))
* **solid:** measure a blank node as the read keeps it ([686e357](https://github.com/solid-memo/website/commit/686e357222863cbefdf14ee9e29c615a52eb2a39))

## [7.1.5](https://github.com/solid-memo/website/compare/v7.1.4...v7.1.5) (2026-11-12)

### Fixes

* **markdown:** show hidden characters in deep source as markers ([23a2915](https://github.com/solid-memo/website/commit/23a291533a4b3048f7786adc7b953b0a9d788eed))
* **solid:** keep only the classes a draft's subject writes ([0ceb654](https://github.com/solid-memo/website/commit/0ceb6549051a2e01e85b0e82582dede135a1e3de))
* **solid:** never count a user's storage as an instance's own folder ([174bb7c](https://github.com/solid-memo/website/commit/174bb7cd1778d2d15b433f22da52d9f6f820beea))
* **studio:** export only a deck's own data, read as its instance allows ([c9efacc](https://github.com/solid-memo/website/commit/c9efacc44c76f1cb3cf3200cfc3f94b78e25e553))

## [7.1.4](https://github.com/solid-memo/website/compare/v7.1.3...v7.1.4) (2026-11-11)

### Fixes

* **solid:** bound a deck's document storage by the user's storages ([5b7c209](https://github.com/solid-memo/website/commit/5b7c2090e23e906dad23e44abb344da0e496f00d))
* **solid:** drop another app's shaped classes when writing a subject ([bfe7da9](https://github.com/solid-memo/website/commit/bfe7da95822eab5b681ee61bb3956c3abe57ba3d))
* **solid:** remove only Solid Memo's own stray agent nodes ([37bb2f3](https://github.com/solid-memo/website/commit/37bb2f30c799f646dbdd87e9b5a387d5d3286a37))
* **validation:** warn about DCAT-AP results on another app's values ([3b01237](https://github.com/solid-memo/website/commit/3b01237b50ab4ed202163763d108acc4fce2de3d))

## [7.1.3](https://github.com/solid-memo/website/compare/v7.1.2...v7.1.3) (2026-11-11)

### Fixes

* **solid:** hold drafts to their total document limit on write ([72a9222](https://github.com/solid-memo/website/commit/72a9222a7e985fb06c64cdc0c15c5d82aa6ed875))

## [7.1.2](https://github.com/solid-memo/website/compare/v7.1.1...v7.1.2) (2026-11-11)

### Fixes

* **deps:** hold tool and dev container updates for review ([e45ba0c](https://github.com/solid-memo/website/commit/e45ba0cee30e98c8dd463f7ee6434fcf8715b22b))
* **import:** write an imported state's due day only as a real date ([ae77772](https://github.com/solid-memo/website/commit/ae77772d57f8f5ffdbb4761c80fbe5ecf42791d2))
* **release:** check a pod draft for names of creators without a record ([e954968](https://github.com/solid-memo/website/commit/e954968edc1a89242bd383f1d0d4d7e84ff12522))
* **release:** read commit bodies as commitlint reads them ([59e6224](https://github.com/solid-memo/website/commit/59e6224e8b13fc93c073d627b8a83985c682531e))
* **solid-memo-client:** send the id token only to the session's issuer ([b86251f](https://github.com/solid-memo/website/commit/b86251f2130c832eaef10fbac77c7e33cf05eaa5))
* **solid:** own a deck's document only in its instance's storage ([80c0277](https://github.com/solid-memo/website/commit/80c027785a8a9f5f1e1685083212b3a4a48d8120))
* **solid:** refuse a deck past the catalog's deck limit ([784fa40](https://github.com/solid-memo/website/commit/784fa404252ac61c101110fb40b7e64d4ebddf49))
* **solid:** write each digest entry new over its subject ([7e25de1](https://github.com/solid-memo/website/commit/7e25de1338cde1eb6e73ee43a94cf2076b0bf600))
* **solid:** write palette color sets where they can be saved ([9f4074a](https://github.com/solid-memo/website/commit/9f4074a80d8bbb3462286e5f6580f7f3e93900c8))
* **ui:** link a mailto address only without a query or fragment ([382a454](https://github.com/solid-memo/website/commit/382a454892bd29dd147344cf49c107034112afaa))
* **validation:** bound a check's results and hold data when it fails ([5689160](https://github.com/solid-memo/website/commit/5689160a44b5d35cc580aa6fd6cd25fa4bd9ce2b))

## [7.1.1](https://github.com/solid-memo/website/compare/v7.1.0...v7.1.1) (2026-11-10)

### Fixes

* **application:** keep the guest's study offer to the guest's pod ([f7ba79f](https://github.com/solid-memo/website/commit/f7ba79f936afab6097d68ed820aff5ba13e81721))
* **guest:** keep a deck whose fragment ids spell the guest's pod ([15ee194](https://github.com/solid-memo/website/commit/15ee194713108fc947c88e8b534f8a74e841f31b))
* **release:** keep lint directives out of the release notes ([d4b4c5e](https://github.com/solid-memo/website/commit/d4b4c5eda52b9e54eb8064947b69134932ce9fe8))
* **review:** write a state's due day back only as a real date ([0293e49](https://github.com/solid-memo/website/commit/0293e4941e28c0bd77a10102eb0f2d551d49106c))
* **solid:** hold a draft to the documents it can be read with ([66dcc23](https://github.com/solid-memo/website/commit/66dcc23b77f7b9a47e68af6aa6d1fab59e1fdc5c))
* **solid:** keep digest subjects short and write refused changes apart ([9b29e5c](https://github.com/solid-memo/website/commit/9b29e5cb1202dc2813395f90e3116b28176aa231))
* **solid:** send a stored version only as one bounded entity tag ([2fa171b](https://github.com/solid-memo/website/commit/2fa171b6f8a1540f8702bfbff824148c0055942b))
* **studio:** bound what the command palette ranks ([54ce3dd](https://github.com/solid-memo/website/commit/54ce3dd3f3cf01f02cd87d451e575749b0a0347b))
* **studio:** compare graphs entry by entry for the kept layout ([36660ff](https://github.com/solid-memo/website/commit/36660ff17a1e41a768a8abe826f3c1d255082af8))
* **studio:** find a draft edit's documents from what it changed ([7cc50a8](https://github.com/solid-memo/website/commit/7cc50a8dc8f00ecd46d5ad373a19c7d005b06df0))
* **ui:** work out a course's progress once in the course strip ([818e7cd](https://github.com/solid-memo/website/commit/818e7cd9fa1eafad5dcd7a1a4b36b3603994a20d))

## [7.1.0](https://github.com/solid-memo/website/compare/v7.0.2...v7.1.0) (2026-11-10)

### Features

* **solid-memo-client:** sign in to a Linked Web Storage storage ([99747db](https://github.com/solid-memo/website/commit/99747db647ee46d6fcd2fe0d8d26fcc7b0c8ed94)), closes [#594](https://github.com/solid-memo/website/issues/594)
* **solid:** find a Linked Web Storage storage as its server links it ([926e482](https://github.com/solid-memo/website/commit/926e4828cfe6f7f05fd0cb737e73f8531007351f)), closes [#594](https://github.com/solid-memo/website/issues/594)

## [7.0.2](https://github.com/solid-memo/website/compare/v7.0.1...v7.0.2) (2026-11-10)

### Fixes

* **deps:** update dependency @tanstack/react-query to ^5.107.1 ([7fd85fe](https://github.com/solid-memo/website/commit/7fd85fe18012617ea5b263a3cba39d8e01c23afd))

## [7.0.1](https://github.com/solid-memo/website/compare/v7.0.0...v7.0.1) (2026-11-09)

### Fixes

* **studio:** work out a deck's transfer targets once per read ([dea5803](https://github.com/solid-memo/website/commit/dea58031fe98b2d3fe94a31c0497e1e7fcce8f53))

## [7.0.0](https://github.com/solid-memo/website/compare/v6.29.38...v7.0.0) (2026-11-09)

### ⚠ BREAKING CHANGES

* **solid:** Solid Memo no longer registers the classes of an instance's data in the type indexes (dcat:Catalog, sm:Deck, sm:Card, sm:ReviewState, sm:Answer, and sm:Deck for the drafts). A new instance has only its sm:Instance registration, and a format update no longer adds the others. An app that found the data by those classes finds the instance by sm:Instance instead, and its data at the places the instance's folder gives it (docs/data-model.md). Those earlier versions wrote stay until the user removes them in Preferences or removes the instance.

### Features

* **ui:** let the user remove old type index registrations ([c21ab91](https://github.com/solid-memo/website/commit/c21ab91eeaa66df95834ae8d208394a83f9b4daa)), closes [#644](https://github.com/solid-memo/website/issues/644)

### Fixes

* **ci:** tie each lockfile entry to its own registry tarball ([abe49c7](https://github.com/solid-memo/website/commit/abe49c7e2e0ed99275cc89dd4922e8904d0aa3cb))
* **domain:** keep a malformed due day out of a deck's schedule ([a906814](https://github.com/solid-memo/website/commit/a9068145d84033c3a8cc280d2fa2e6e6fa174866))
* **solid:** bound the instances read from a type index ([1855356](https://github.com/solid-memo/website/commit/1855356e741060ff36f06393a4124dea52f140bd))
* **solid:** keep repairs off documents that are no deck's ([f67df29](https://github.com/solid-memo/website/commit/f67df299293678e05a8bd93afe7ee0cdd1a22fdf))
* **solid:** read plainly when a stored version cannot be sent ([a72a613](https://github.com/solid-memo/website/commit/a72a6139a951266ad914db7ac40afa56200fda57))
* **solid:** register only the instance in the type index ([6a3bb50](https://github.com/solid-memo/website/commit/6a3bb50d2f12552082557b4cf56bd7131a08ecd7)), closes [#644](https://github.com/solid-memo/website/issues/644)
* **solid:** write a date of any year in xsd:dateTime's form ([2178395](https://github.com/solid-memo/website/commit/2178395f772b24280b740fc0dc62592886edc77a))
* **studio:** sort Studio tables only when their rows or sort change ([c504cc5](https://github.com/solid-memo/website/commit/c504cc5cef24b0dbc63710e8ac8b1f161c7f88e9))
* **ui:** draw and parse only the wrong options that change ([36c7417](https://github.com/solid-memo/website/commit/36c74171bef373ecdff53c67bc761a6fabb7abbc))

## [6.29.38](https://github.com/solid-memo/website/compare/v6.29.37...v6.29.38) (2026-11-09)

### Fixes

* **deps:** update dependency preact to ^11.2.0 ([e7899ea](https://github.com/solid-memo/website/commit/e7899eab2b3d913ad6480c6afcf82f891e96b0fd))

## [6.29.37](https://github.com/solid-memo/website/compare/v6.29.36...v6.29.37) (2026-11-09)

### Fixes

* **domain:** read a release's sources the same way in the Studio ([5c752b5](https://github.com/solid-memo/website/commit/5c752b58bc54995011f2ab49765189f570508d7c))
* **markdown:** charge a block rule's try for what it reads ([55150c4](https://github.com/solid-memo/website/commit/55150c40c5a97766b9e70c6ce5a3238b203e94b4))
* **solid:** bound release reads from a link in time ([3ecda95](https://github.com/solid-memo/website/commit/3ecda956ff911de139d6037d48f7a3753b2d5df2))
* **solid:** never strip a release when deleting an instance ([731725b](https://github.com/solid-memo/website/commit/731725b38f8ff7946f64b017a75e516d80912c68))
* **solid:** refuse a too-long webid and bound the storage walk-up ([3d26163](https://github.com/solid-memo/website/commit/3d2616363d5aa9894f6bae09e454cd7a8677c997))

## [6.29.36](https://github.com/solid-memo/website/compare/v6.29.35...v6.29.36) (2026-11-08)

### Fixes

* **domain:** list only a release's own versions in its series ([dedc6b4](https://github.com/solid-memo/website/commit/dedc6b48279919262d343dd94037c0dbc868599c))
* **solid:** bound the reads of documents outside the user's storages ([f674c3a](https://github.com/solid-memo/website/commit/f674c3a8c68a44b7a698ffb132d6a2d122bce6c4))
* **solid:** keep the stored session when a restore attempt is old ([a2c30ae](https://github.com/solid-memo/website/commit/a2c30ae285b29092f33252dfca456779610786d1))

## [6.29.35](https://github.com/solid-memo/website/compare/v6.29.34...v6.29.35) (2026-11-08)

### Fixes

* **domain:** give the instance graph's blank nodes short ids ([ef2a2bd](https://github.com/solid-memo/website/commit/ef2a2bd8b117122157b50adbff4db5b68d1f5e1d))
* **solid:** read a subject typed as deck and group as a deck only ([95b30b7](https://github.com/solid-memo/website/commit/95b30b7a5128359586def2f1d2437455de036f8f))

## [6.29.34](https://github.com/solid-memo/website/compare/v6.29.33...v6.29.34) (2026-11-08)

### Fixes

* **application:** check a next version's draft for guest-pod links ([901b022](https://github.com/solid-memo/website/commit/901b0229670d59d94d48ff6c9e15dc9f0e79e738))
* **application:** set aside an answer the log can never add ([f96216d](https://github.com/solid-memo/website/commit/f96216d5d36c94aa1cf22363b2a9c2cb0150adb5))
* **solid:** publish the draft as its checks read it ([4842ad9](https://github.com/solid-memo/website/commit/4842ad9a829fa0c35ce38c21c12e4669997c3f19))

## [6.29.33](https://github.com/solid-memo/website/compare/v6.29.32...v6.29.33) (2026-11-08)

### Fixes

* **deps:** update dependency @tanstack/react-query to ^5.106.1 ([3c19d2d](https://github.com/solid-memo/website/commit/3c19d2d9c2f3bca56fb657bbd06bde7c58b8f525))

## [6.29.32](https://github.com/solid-memo/website/compare/v6.29.31...v6.29.32) (2026-11-08)

### Fixes

* **application:** look up unclaimed documents once per address ([ecc9653](https://github.com/solid-memo/website/commit/ecc965346a866af528f9ad3292edeed225a98fc3))
* **domain:** read a deck group position too large to hold as none ([61f11e5](https://github.com/solid-memo/website/commit/61f11e534d77ae778a051606c584777f3ebfc8c3))
* **guest:** refuse outside data that links to the guest's pod ([62edb9d](https://github.com/solid-memo/website/commit/62edb9d4ee5fd35b9998515ba29e87920ad0a2f0))
* **release:** check out the docs job's tag by its release commit ([68df534](https://github.com/solid-memo/website/commit/68df534c39aec1530b95f6e863f2b3df62b1efce))
* **solid:** bound how deep a Turtle text may nest ([174eb78](https://github.com/solid-memo/website/commit/174eb7844dc19441d2da9df0808674210bf5ac45))
* **solid:** keep a literal's base direction from read to write ([5e7a17c](https://github.com/solid-memo/website/commit/5e7a17c9c582ea153cdf3009bfc5a8179c876da1))

## [6.29.31](https://github.com/solid-memo/website/compare/v6.29.30...v6.29.31) (2026-11-08)

### Reverts

* **composition:** read the user's profile and instances at once again ([002c6d1](https://github.com/solid-memo/website/commit/002c6d1fdeaf228c8f480ee27f8ca908a3e1f15b)), closes [#649](https://github.com/solid-memo/website/issues/649) [#547](https://github.com/solid-memo/website/issues/547)

## [6.29.30](https://github.com/solid-memo/website/compare/v6.29.29...v6.29.30) (2026-11-08)

### Fixes

* **deps:** update dependency @tanstack/react-query to ^5.106.0 ([b20a576](https://github.com/solid-memo/website/commit/b20a5762eb4a7b03575318fbcf034f95f0572915))
* **solid:** check a session's issuer against the WebID's profile ([88a627f](https://github.com/solid-memo/website/commit/88a627f9f8b7ae51fb36f5ef5d7b798f594ff69c))

## [6.29.29](https://github.com/solid-memo/website/compare/v6.29.28...v6.29.29) (2026-11-07)

### Fixes

* **solid:** give the session restore a deadline and a way out ([be7fb7f](https://github.com/solid-memo/website/commit/be7fb7f448f756ab4e1d6e877c85430b34641f7b))
* **solid:** let any instance be removed from the list ([ad7da16](https://github.com/solid-memo/website/commit/ad7da16cb6fdab564ad7ddaa3c72fd9b8d84f18d))

## [6.29.28](https://github.com/solid-memo/website/compare/v6.29.27...v6.29.28) (2026-11-07)

### Fixes

* **solid:** stop a deck's removal when a document cannot be read ([82d46c6](https://github.com/solid-memo/website/commit/82d46c6392f7a569bea5474ad57ef067618a9524))
* **statistics:** cap the blocks by deck and a card's history rows ([ccfbcb2](https://github.com/solid-memo/website/commit/ccfbcb20c13bbf7da44ac5dcb48ebd09471a45f1))

## [6.29.27](https://github.com/solid-memo/website/compare/v6.29.26...v6.29.27) (2026-11-07)

### Fixes

* **application:** say a claim keeps to storages found to hold the instance ([0340629](https://github.com/solid-memo/website/commit/03406299962c68816eab116732273c15f0b3bef2))
* **application:** say a course answer keeps a card the deck has ([0ce7df3](https://github.com/solid-memo/website/commit/0ce7df368a996faaeee4a953234445166fa2360f))
* **domain:** key agent URLs by pieces, not as one long string ([b6589fb](https://github.com/solid-memo/website/commit/b6589fbf6dbcac96a17bd814eb00ffe9db629ef4))
* **domain:** let a card with two wrong options of one id be put right ([07d9929](https://github.com/solid-memo/website/commit/07d99297147d28e62d9ae95bd9c208f3e2250907))
* **domain:** write a review date the switch to FSRS-6 can save ([818f40a](https://github.com/solid-memo/website/commit/818f40a4a43c5db3ab8da8da6df588a2af621902))
* **release:** keep no statements of a creator with no agent record ([ccc7e0e](https://github.com/solid-memo/website/commit/ccc7e0e88f986ced578d979e2f44fc46421ab55f))
* **session:** end the session of a page back from the cache, and only on a logout ([eeca751](https://github.com/solid-memo/website/commit/eeca751e2c81cc21e61f576cd215282aa1dd7c3a))
* **solid:** check an import's entry before writing its documents ([ef7deea](https://github.com/solid-memo/website/commit/ef7deea12dba03769aed1bcb5154e2d177fc41a6))
* **solid:** keep a login that follows a failed silent restore ([94eb173](https://github.com/solid-memo/website/commit/94eb1736a3df2893c29a9dd953ea817e7c5b00cd))
* **solid:** name the subject bound when a read is refused for it ([b4f71c7](https://github.com/solid-memo/website/commit/b4f71c752b6d192e7a985b1662a009e0f2f9422b))
* **solid:** test refusing a release under an address with an empty segment ([d197772](https://github.com/solid-memo/website/commit/d197772f3a4b84172909c50f82aa36f352beaa4a))
* **solid:** test the metadata guard on every endpoint it refuses ([5a98bee](https://github.com/solid-memo/website/commit/5a98beed707222179b94d55c9c0b958e51b6dd35))
* **ui:** keep the option chosen when a final review's position shifts ([789c502](https://github.com/solid-memo/website/commit/789c50260cfe5f3a10236475a78bf996f03016a2))
* **ui:** show a linked deck's pictures only once the learner chooses ([fe517cc](https://github.com/solid-memo/website/commit/fe517cc58ebf0f31341daf25c16aa937b8e99fba))

## [6.29.26](https://github.com/solid-memo/website/compare/v6.29.25...v6.29.26) (2026-11-07)

### Fixes

* **application:** claim a deck's documents only in the instance's pod ([375f98c](https://github.com/solid-memo/website/commit/375f98c202396f23f32030404c24f9c3cde5039b))
* **application:** keep a card the deck has when a course question is answered ([65681a8](https://github.com/solid-memo/website/commit/65681a8c7ff040d5c5fda9230680a91ee77e0b0d))
* bound the reads of releases added from a link together ([ce6fdba](https://github.com/solid-memo/website/commit/ce6fdbaaca25aa91b4db9467e45586bd3b921c66))
* **domain:** encode separators and line breaks in answers CSV text ([57817da](https://github.com/solid-memo/website/commit/57817da0a4aa9624b52a158d62501c43854ffda5))
* **domain:** keep FSRS-6 day arithmetic to dates it can count from ([3a9f63a](https://github.com/solid-memo/website/commit/3a9f63a00c372f842a09bd9138c5d875cb4d7d39))
* **domain:** keep new ids free of numbers too long to count on ([c0ae26b](https://github.com/solid-memo/website/commit/c0ae26bfe7afcc47058efe29452f1d560b7ba6a4))
* **release:** keep a pull request's title from deciding a release ([a1c15f2](https://github.com/solid-memo/website/commit/a1c15f21e96199e191601e7d8cd970cec01bb306))
* **session:** end the session in every tab on logout ([717d0ab](https://github.com/solid-memo/website/commit/717d0abb3efbfc37219552f48ee5eb616c3198ef))
* **shacl:** hold a subject to the shape of every class it has ([65a5113](https://github.com/solid-memo/website/commit/65a5113a2af0ece6ef91d2d278733dd02d08dd52))
* **solid:** leave out statements at the client's local-node IRIs on read ([7c565de](https://github.com/solid-memo/website/commit/7c565debd53eb83aae1f47f9b242a8cf68c05dc1))
* **solid:** refuse credentials an address's proof would give elsewhere ([a2cd98c](https://github.com/solid-memo/website/commit/a2cd98cd7644827bfa47179cfc4b36465f15c532))
* **solid:** start every login under a new session ID ([652bbe3](https://github.com/solid-memo/website/commit/652bbe3c98e1a1f01578f95cd58e4ab5b7776261))
* **studio:** open a listed release as any other link from a pod ([c4f0f1a](https://github.com/solid-memo/website/commit/c4f0f1a5b7c169e2325877c3ef1fb27dc1055ae7))
* **ui:** let the addresses in the decks-to-confirm notice wrap ([2a1dd3f](https://github.com/solid-memo/website/commit/2a1dd3fffd3e3bc08314ba8ba71b7444c8fd7d5e))
* **ui:** open a chapter with no step at its final review ([ecfa7ec](https://github.com/solid-memo/website/commit/ecfa7ec6c803174fcf07e6927664c4a39125cdc2))

## [6.29.25](https://github.com/solid-memo/website/compare/v6.29.24...v6.29.25) (2026-11-07)

### Fixes

* **solid:** make a release public on a private ACP pod ([0ad7ddb](https://github.com/solid-memo/website/commit/0ad7ddb364c190029e11754e5753c1df9e9f8e88)), closes [#614](https://github.com/solid-memo/website/issues/614)

## [6.29.24](https://github.com/solid-memo/website/compare/v6.29.23...v6.29.24) (2026-11-06)

### Fixes

* **deps:** update dependency @tanstack/react-query to ^5.105.3 ([1d3310d](https://github.com/solid-memo/website/commit/1d3310d73e6eda0d1c4da650f1be4081778aad37))

## [6.29.23](https://github.com/solid-memo/website/compare/v6.29.22...v6.29.23) (2026-11-05)

### Fixes

* **deps:** update dependency @tanstack/react-query to ^5.105.2 ([f31b7ea](https://github.com/solid-memo/website/commit/f31b7eafc0f7f2bc2d166c149c6774a0e867891a))

## [6.29.22](https://github.com/solid-memo/website/compare/v6.29.21...v6.29.22) (2026-11-05)

### Fixes

* **application:** keep each instance's unlogged answers apart ([1a8e7bb](https://github.com/solid-memo/website/commit/1a8e7bb020be84d3114813619e3f9ad884649385))
* **domain:** count answers by card and option fragment ids ([d14031f](https://github.com/solid-memo/website/commit/d14031f485c393b2151cda1887782cafbc91d6b7))
* **domain:** read a deck release link that is no URL as none ([2ade01a](https://github.com/solid-memo/website/commit/2ade01a95d65be362fc38cb7018130d239b4fc4b))
* look up a history answer's chosen option by its id ([9f039d8](https://github.com/solid-memo/website/commit/9f039d8f68dcb6c1dd9390496881c5b2ca8616d8))
* **markdown:** charge a link's URL to the parse for each use ([bc38e87](https://github.com/solid-memo/website/commit/bc38e87758877834d7da88cf343d28d92aa58d36))
* **release:** keep the release notes out of the release commit ([8625994](https://github.com/solid-memo/website/commit/8625994895e8baea80ab0a7766f49964de206d3d))
* **solid:** key the guest pod's triples by pieces, not whole lines ([bd6805e](https://github.com/solid-memo/website/commit/bd6805ebae46675eb1e7cfc83c505ef6fba495a6))
* **solid:** read no IRI value that is no URL ([d76d77c](https://github.com/solid-memo/website/commit/d76d77c322107c5d32cc40424565996de75258af))
* **studio:** edit a shared distractor once in find and replace ([435c8ad](https://github.com/solid-memo/website/commit/435c8ad7840e81b3df3f366d223ce135707a6c83))
* **studio:** give a draft imported from a file a series of its own ([701b3d8](https://github.com/solid-memo/website/commit/701b3d8414794d1428e3039b740ba2278e97fda6))
* **studio:** refuse a deck file whose deck has an IRI that is no URL ([908c31a](https://github.com/solid-memo/website/commit/908c31af966c7ce4c7c2598ac5bfb33a7bdc2fc1))
* **ui:** keep query key hashes short however long their IRIs ([5cfe191](https://github.com/solid-memo/website/commit/5cfe191a63228db77b563ca08f3a891c85e634ae))
* **ui:** tell the library's copies once per list of decks ([6e71b5f](https://github.com/solid-memo/website/commit/6e71b5f9e9e9d556f7845d092395ebf05df7e9a8))

## [6.29.21](https://github.com/solid-memo/website/compare/v6.29.20...v6.29.21) (2026-11-05)

### Fixes

* **application:** check a release from a link on each page's first read ([d5eb090](https://github.com/solid-memo/website/commit/d5eb090703e53b2ac03cd61329b26c3532456347))

## [6.29.20](https://github.com/solid-memo/website/compare/v6.29.19...v6.29.20) (2026-11-04)

### Fixes

* **domain:** name colliding authors' agent nodes in linear time ([1f83256](https://github.com/solid-memo/website/commit/1f83256dedd08c7ffe69da042a102ba8f0867e6e))
* **domain:** read answer numbers bounded ([de23dab](https://github.com/solid-memo/website/commit/de23dabb87f956f0643bde5317aab1ccae231861))
* **solid:** bound the access control a release share reads ([4a31b33](https://github.com/solid-memo/website/commit/4a31b332ba73e5c71c7605c90e33fdbe6f9baedc))
* **solid:** find no subject at an IRI that is no URL ([1b5e321](https://github.com/solid-memo/website/commit/1b5e3217780e32da3e7bb158a9e3710c84deacb8))
* **solid:** hold every Solid Memo class to its shape whatever scheduler ([544382e](https://github.com/solid-memo/website/commit/544382ecedf2ba21081150ba40fc3fdd71d56b77))

## [6.29.19](https://github.com/solid-memo/website/compare/v6.29.18...v6.29.19) (2026-11-04)

### Fixes

* **application:** drop what an imported release states of an outside creator ([71e8ca3](https://github.com/solid-memo/website/commit/71e8ca32e4ac1afe474771866f3f90ecb734fc6e))
* **domain:** read review-state numbers bounded and write them plainly ([164fb04](https://github.com/solid-memo/website/commit/164fb04f8d10448d70a29377c070b6d786f50efe))
* **solid:** name an instance whose folder does not decode as written ([0ec77ab](https://github.com/solid-memo/website/commit/0ec77ab5e8ff32a2c10674e457b21d6868551ac7))
* **solid:** read the WebID document under PROFILE_LIMITS everywhere ([bba367a](https://github.com/solid-memo/website/commit/bba367a7017f98c338c585fecbcc54a4394e885e))
* **studio:** check and search a shared distractor once, not once per card ([72de2fe](https://github.com/solid-memo/website/commit/72de2feac4e1a2e6de138fec8f5141a4f531bbce))
* **studio:** list a bounded number of other release languages and themes ([58ca77e](https://github.com/solid-memo/website/commit/58ca77e57f0fb105dc3116ff5e36608a4fcd49df))

## [6.29.18](https://github.com/solid-memo/website/compare/v6.29.17...v6.29.18) (2026-11-04)

### Fixes

* **solid:** bound the length of a term on every read and write ([a9982dd](https://github.com/solid-memo/website/commit/a9982dd73ca57dc9af492adb3517ee5982074de3))

## [6.29.17](https://github.com/solid-memo/website/compare/v6.29.16...v6.29.17) (2026-11-04)

### Fixes

* **deps:** update dependency @tanstack/react-query to ^5.105.1 ([9a2a0ea](https://github.com/solid-memo/website/commit/9a2a0eaf8e0f500a6850af8c2a0c932d7d6913c5))
* **solid:** rewrite the catalog once for a bulk deck action ([87d605a](https://github.com/solid-memo/website/commit/87d605aefd680732d37d6030d16398baa7e13e44))

## [6.29.16](https://github.com/solid-memo/website/compare/v6.29.15...v6.29.16) (2026-11-04)

### Fixes

* **domain:** check a picture's languages in linear time ([7af526b](https://github.com/solid-memo/website/commit/7af526bc73fe9945b52dfe01d62d00bf62e85e18))

## [6.29.15](https://github.com/solid-memo/website/compare/v6.29.14...v6.29.15) (2026-11-04)

### Fixes

* **release:** check a shared distractor once, not once per card ([a5f31d3](https://github.com/solid-memo/website/commit/a5f31d337b6c4b01a17deef585e09678657cf88f))

## [6.29.14](https://github.com/solid-memo/website/compare/v6.29.13...v6.29.14) (2026-11-04)

### Fixes

* **solid:** list the answer log's months from history/ alone, bounded ([a539f47](https://github.com/solid-memo/website/commit/a539f47642388e1eee8af8c3d02b783f661404a1))

## [6.29.13](https://github.com/solid-memo/website/compare/v6.29.12...v6.29.13) (2026-11-04)

### Fixes

* **deploy:** publish the journeys' report only as plain files ([13392d3](https://github.com/solid-memo/website/commit/13392d38e85074babf4ed8d6854350dd70ecdfa8))
* **digest:** keep only an instance's own decks in its digest ([f5e3a06](https://github.com/solid-memo/website/commit/f5e3a06e385d4384e08bed602bb7e19e7040d949))
* **solid:** bound the link and access headers before parsing ([977638d](https://github.com/solid-memo/website/commit/977638d8275fddec83dbecbfe73b11426de1d811))

## [6.29.12](https://github.com/solid-memo/website/compare/v6.29.11...v6.29.12) (2026-11-04)

### Fixes

* **deps:** update dependency preact to ^11.1.1 ([d8d9f14](https://github.com/solid-memo/website/commit/d8d9f148b1f35a71bce398d7699a8cf453448ec3))

## [6.29.11](https://github.com/solid-memo/website/compare/v6.29.10...v6.29.11) (2026-11-04)

### Fixes

* **composition:** read the user's profile once at a time when looking up their folders ([1f28705](https://github.com/solid-memo/website/commit/1f28705c4930cab3d3844af6d6b9a941466ecbe8)), closes [#545](https://github.com/solid-memo/website/issues/545) [#547](https://github.com/solid-memo/website/issues/547) [#548](https://github.com/solid-memo/website/issues/548) [#547](https://github.com/solid-memo/website/issues/547)

## [6.29.10](https://github.com/solid-memo/website/compare/v6.29.9...v6.29.10) (2026-11-04)

### Fixes

* **domain:** name a guest's pod only from a guest's own instance ([7b4cc4a](https://github.com/solid-memo/website/commit/7b4cc4a204b1afe8644a61bd307f8d3816e7f2cd))

## [6.29.9](https://github.com/solid-memo/website/compare/v6.29.8...v6.29.9) (2026-11-03)

### Fixes

* bound a course's completed chapters and edit them linearly ([f9f2cfa](https://github.com/solid-memo/website/commit/f9f2cfaabb3ddd6ce22d32b04bdad36558633c8a))

## [6.29.8](https://github.com/solid-memo/website/compare/v6.29.7...v6.29.8) (2026-11-03)

### Fixes

* **digest:** bound the digest read and make changes without copying it ([990cff9](https://github.com/solid-memo/website/commit/990cff93849f1ca277894ed824541833a6d04630))

## [6.29.7](https://github.com/solid-memo/website/compare/v6.29.6...v6.29.7) (2026-11-03)

### Fixes

* **guest:** check only addresses for leftover guest-pod references ([0fc4570](https://github.com/solid-memo/website/commit/0fc45700bd6119e2e414d630a0e77b942209c0d0))

## [6.29.6](https://github.com/solid-memo/website/compare/v6.29.5...v6.29.6) (2026-11-03)

### Fixes

* **solid:** read the profile's documents under read limits ([da839b5](https://github.com/solid-memo/website/commit/da839b5b587842ff63793ccf69c1f3da2aa7dc17))

## [6.29.5](https://github.com/solid-memo/website/compare/v6.29.4...v6.29.5) (2026-11-03)

### Fixes

* **shacl:** read a node of too many types as having none ([ba68b0e](https://github.com/solid-memo/website/commit/ba68b0e4131fac708055f6a36f664022258a2b9d))
* **studio:** move or copy cards only as the instance may read them ([ebfbdb2](https://github.com/solid-memo/website/commit/ebfbdb2435be3490d9327365f9babd8f2526fb9e))

## [6.29.4](https://github.com/solid-memo/website/compare/v6.29.3...v6.29.4) (2026-11-03)

### Fixes

* **studio:** copy into a draft only what the instance may read ([ce7dfd9](https://github.com/solid-memo/website/commit/ce7dfd918bb3af7762c2412407d1d4bee6cb0fd5))

## [6.29.3](https://github.com/solid-memo/website/compare/v6.29.2...v6.29.3) (2026-11-03)

### Fixes

* **solid:** read no triple terms in Turtle, as in JSON-LD ([da3b4f8](https://github.com/solid-memo/website/commit/da3b4f8c637408f12e05d916563a99b9f2ec8386))

## [6.29.2](https://github.com/solid-memo/website/compare/v6.29.1...v6.29.2) (2026-11-03)

### Fixes

* **domain:** read the subjects marked Markdown once per check ([c3b9f03](https://github.com/solid-memo/website/commit/c3b9f03b89bc126af18a2f764766ecababf53087))

## [6.29.1](https://github.com/solid-memo/website/compare/v6.29.0...v6.29.1) (2026-11-03)

### Fixes

* **ui:** keep SM-2's six grade buttons within a narrow screen ([11d7059](https://github.com/solid-memo/website/commit/11d7059eb5dd4ecbbd0e1f1541143a1be1d1dce9)), closes [#530](https://github.com/solid-memo/website/issues/530)
* **ui:** name each grade button by all it shows, its interval too ([c12edec](https://github.com/solid-memo/website/commit/c12edeccde3e27a78cc2e921bea36aa799375689)), closes [#530](https://github.com/solid-memo/website/issues/530)

## [6.29.0](https://github.com/solid-memo/website/compare/v6.28.1...v6.29.0) (2026-11-02)

### Features

* **markdown:** read Markdown with markdown-it, bounding its work, not predicting its shapes ([6b6eaa8](https://github.com/solid-memo/website/commit/6b6eaa851ccb333c158eeb2f1d122fc40b9f8708)), closes [#527](https://github.com/solid-memo/website/issues/527)

## [6.28.1](https://github.com/solid-memo/website/compare/v6.28.0...v6.28.1) (2026-11-02)

### Fixes

* **studio:** bound what the Studio reads of an instance's catalog ([e26d585](https://github.com/solid-memo/website/commit/e26d585dd29d8376a47f3c0daf32849c9cb5cec2))

## [6.28.0](https://github.com/solid-memo/website/compare/v6.27.0...v6.28.0) (2026-11-02)

### Features

* **ui:** bring the logo in, one color at a time, as it loads ([719bcc9](https://github.com/solid-memo/website/commit/719bcc9cd792ba7eeaca6a4478978063fe78c5a5)), closes [#522](https://github.com/solid-memo/website/issues/522)

### Fixes

* **studio:** name a deck's languages once and offer at most 100 ([04c82ae](https://github.com/solid-memo/website/commit/04c82ae0aa89fb8a240d3b0fff07243d27449205))

## [6.27.0](https://github.com/solid-memo/website/compare/v6.26.3...v6.27.0) (2026-11-02)

### Features

* **ui:** turn the today strip gold when the day's study is done ([190def8](https://github.com/solid-memo/website/commit/190def88870990fa3909d3430bf447c733db87b5)), closes [#523](https://github.com/solid-memo/website/issues/523)

## [6.26.3](https://github.com/solid-memo/website/compare/v6.26.2...v6.26.3) (2026-11-02)

### Fixes

* **application:** read only the answer log's plausible months ([0953d68](https://github.com/solid-memo/website/commit/0953d68258f59e51c6e4a3e7a7108951765c2893))
* **domain:** bound the languages a distractor problem lists ([e1357c0](https://github.com/solid-memo/website/commit/e1357c0b7fb14e75f6a050c0a5adbb6e6e4c7884))
* **shacl:** hold a subject to the shape of every Solid Memo class ([0d133f2](https://github.com/solid-memo/website/commit/0d133f21267ce1d0d8ebd17aeba95a4822800fb7))

## [6.26.2](https://github.com/solid-memo/website/compare/v6.26.1...v6.26.2) (2026-11-02)

### Fixes

* **application:** keep a cut-off guest move's folder once it is in use ([92b6012](https://github.com/solid-memo/website/commit/92b60125ccb2e20dc9ef158501b61ab11ab31fd4))
* **domain:** upgrade only the cards a deck took from its releases ([875b191](https://github.com/solid-memo/website/commit/875b1914a5edd4448d47d3294c197917afcb157d))
* **markdown:** refuse a text with more than 200 picture openers ([f80e4e9](https://github.com/solid-memo/website/commit/f80e4e969f36d67e444981646d988cc91e26714e))

## [6.26.1](https://github.com/solid-memo/website/compare/v6.26.0...v6.26.1) (2026-11-02)

### Fixes

* **solid:** refuse long relative or dotted IRIs in a Turtle text ([9d8b66d](https://github.com/solid-memo/website/commit/9d8b66d749a79accc42450fdd93f2c797df3beec))

## [6.26.0](https://github.com/solid-memo/website/compare/v6.25.18...v6.26.0) (2026-11-02)

### Features

* **ui:** zoom an enlarged picture on its own, closing it only on purpose ([886ec06](https://github.com/solid-memo/website/commit/886ec063d0e5b6b12369cf7af71a357d40254002)), closes [#508](https://github.com/solid-memo/website/issues/508)

## [6.25.18](https://github.com/solid-memo/website/compare/v6.25.17...v6.25.18) (2026-11-02)

### Fixes

* **deps:** lock file maintenance (npm) ([e1517fd](https://github.com/solid-memo/website/commit/e1517fd04a470d614020c0088a113f555478531f))

## [6.25.17](https://github.com/solid-memo/website/compare/v6.25.16...v6.25.17) (2026-11-02)

### Fixes

* **domain:** list a draft's sources in one pass over its statements ([592136c](https://github.com/solid-memo/website/commit/592136c25766c36b6e6b10d61ea7a61e6f58cd83))

## [6.25.16](https://github.com/solid-memo/website/compare/v6.25.15...v6.25.16) (2026-11-02)

### Fixes

* **solid:** rename and remove an instance's registrations in one edit ([4d83d4f](https://github.com/solid-memo/website/commit/4d83d4ff7cec12971b8df404ae23d34eea5d5076))

## [6.25.15](https://github.com/solid-memo/website/compare/v6.25.14...v6.25.15) (2026-11-02)

### Fixes

* **deps:** let Renovate's npm lock lockfiles that hold npm again ([4f25f22](https://github.com/solid-memo/website/commit/4f25f226d08b7f2a2d8c4ed718be251832c54730)), closes [npm/cli#9800](https://github.com/npm/cli/issues/9800) [#502](https://github.com/solid-memo/website/issues/502)

## [6.25.14](https://github.com/solid-memo/website/compare/v6.25.13...v6.25.14) (2026-11-02)

### Fixes

* **domain:** bound the document addresses the Studio graph draws ([9dde2c0](https://github.com/solid-memo/website/commit/9dde2c09f66674ead008390835ac728de85faea4))
* **studio:** reuse a kept graph layout only for the same graph ([a89f652](https://github.com/solid-memo/website/commit/a89f652b2400407ed8c53891fa2306b17a788e66))

## [6.25.13](https://github.com/solid-memo/website/compare/v6.25.12...v6.25.13) (2026-11-02)

### Fixes

* **ci:** check the Chromium headless shell against a pinned SHA-256 ([4dccefe](https://github.com/solid-memo/website/commit/4dccefea15d4e3d77f83e202b1a0b632e42b4f8e))
* **solid:** bound the publisher's reads of a release and its access control ([b700946](https://github.com/solid-memo/website/commit/b700946514a73a9a8bf6bbd6cece1aaa0c1d214a))

## [6.25.12](https://github.com/solid-memo/website/compare/v6.25.11...v6.25.12) (2026-11-01)

### Fixes

* **markdown:** count heading underlines inside quotes and list items ([efde2af](https://github.com/solid-memo/website/commit/efde2af23bc217f271f7c711487bb5a21fbffa77))
* **solid:** read a linked copy's upgrade under one release's limits ([e847612](https://github.com/solid-memo/website/commit/e84761298734a3e95dcbe2ca6e8ce9f2cd21205e))
* **solid:** refuse RDF-star in JSON-LD deck and release files ([2bfddc8](https://github.com/solid-memo/website/commit/2bfddc8673e1185481a2e23ee8eed692f98b1d9e))

## [6.25.11](https://github.com/solid-memo/website/compare/v6.25.10...v6.25.11) (2026-11-01)

### Fixes

* **solid:** apply a document's instance-check repairs in one edit ([cacf01f](https://github.com/solid-memo/website/commit/cacf01fbf4a106aa706954cdc9e9296ae8f78866))

## [6.25.10](https://github.com/solid-memo/website/compare/v6.25.9...v6.25.10) (2026-11-01)

### Fixes

* **domain:** look a draft's cards and wrong options up by id ([1a1f45d](https://github.com/solid-memo/website/commit/1a1f45d15cdd0c49f4356de5e677743e0f67b7d7))

## [6.25.9](https://github.com/solid-memo/website/compare/v6.25.8...v6.25.9) (2026-11-01)

### Fixes

* **solid:** use no type index outside the profile's places ([58af60e](https://github.com/solid-memo/website/commit/58af60e9c1008c11400b8fe0c3134ac6a609d817))

## [6.25.8](https://github.com/solid-memo/website/compare/v6.25.7...v6.25.8) (2026-11-01)

### Fixes

* **solid:** read a hand-written relative base and a meta just written ([af768d1](https://github.com/solid-memo/website/commit/af768d14735dcbe28a8e09b035fa31782c20e0e2))
* **solid:** read instance documents outside the storages under limits ([4c9849f](https://github.com/solid-memo/website/commit/4c9849fdc739bded80bba25ce53ec27acb88267e))

## [6.25.7](https://github.com/solid-memo/website/compare/v6.25.6...v6.25.7) (2026-11-01)

### Fixes

* **studio:** refuse a draft whose documents state what it does not read ([ef5aa14](https://github.com/solid-memo/website/commit/ef5aa1489348cbc64a7d40eec4fc4c7a4ec92fae))

## [6.25.6](https://github.com/solid-memo/website/compare/v6.25.5...v6.25.6) (2026-11-01)

### Fixes

* **solid:** let go of a catalog's old licenses in one pass ([df39c55](https://github.com/solid-memo/website/commit/df39c5558b5bc49627fa259f736404ee94d0bf19))

## [6.25.5](https://github.com/solid-memo/website/compare/v6.25.4...v6.25.5) (2026-11-01)

### Fixes

* **solid:** bound a JSON-LD base and terms as a Turtle base is bounded ([53b0a83](https://github.com/solid-memo/website/commit/53b0a833b2d116f855af4bdbf6a3d5c27823fc42))

## [6.25.4](https://github.com/solid-memo/website/compare/v6.25.3...v6.25.4) (2026-11-01)

### Fixes

* **deps:** update dependency @inrupt/solid-client-authn-browser to ^5.0.3 ([1070735](https://github.com/solid-memo/website/commit/1070735990efa16ff038907853224ad1fe71693c))

## [6.25.3](https://github.com/solid-memo/website/compare/v6.25.2...v6.25.3) (2026-11-01)

### Fixes

* **solid:** read a document's agent names once for all its decks ([4ecfb5f](https://github.com/solid-memo/website/commit/4ecfb5f9171480293d67c7377c56d62054781a7b))

## [6.25.2](https://github.com/solid-memo/website/compare/v6.25.1...v6.25.2) (2026-11-01)

### Fixes

* **markdown:** show a text with unclosed spans or many lists as plain ([098d18f](https://github.com/solid-memo/website/commit/098d18f371fd52f4471403910ee79705e3a392c6))

## [6.25.1](https://github.com/solid-memo/website/compare/v6.25.0...v6.25.1) (2026-11-01)

### Fixes

* **solid:** bound Turtle declarations and stop the parse at a limit ([93369ed](https://github.com/solid-memo/website/commit/93369ede7a07e513159bb0c21b16a2485ff6981b))
* **solid:** end the session only on a 401 that says it expired ([402f109](https://github.com/solid-memo/website/commit/402f109d37545fde7f75386e410e435c9c97c15e))

## [6.25.0](https://github.com/solid-memo/website/compare/v6.24.3...v6.25.0) (2026-11-01)

### Features

* **ui:** give the maker's note as one paragraph about the goal ([33acce4](https://github.com/solid-memo/website/commit/33acce482d15a381d8256bd1ccf2a47808f06283)), closes [#469](https://github.com/solid-memo/website/issues/469)

### Fixes

* **solid:** write the digest in one edit and remove by read subject ([05ce9fc](https://github.com/solid-memo/website/commit/05ce9fc4a63828dfa34e38149af1338577da5263))

## [6.24.3](https://github.com/solid-memo/website/compare/v6.24.2...v6.24.3) (2026-11-01)

### Fixes

* **markdown:** count lazy lines per paragraph, by item indentation ([101b705](https://github.com/solid-memo/website/commit/101b7056ebfcb879476a47606d01224ce8ea7726))
* **solid:** write a rearranged deck tree to its document at once ([7a8efd3](https://github.com/solid-memo/website/commit/7a8efd3d648da959636311fe10ce2a45df9e2f02))
* **ui:** parse a course question's options once ([761b088](https://github.com/solid-memo/website/commit/761b0888f224682267720603ca0c2cd0af684542))

## [6.24.2](https://github.com/solid-memo/website/compare/v6.24.1...v6.24.2) (2026-11-01)

### Fixes

* **library:** refuse a linked release in a format no shape checks ([49551c4](https://github.com/solid-memo/website/commit/49551c40da0d1637b87b03716ea3976fb10783b1))
* **studio:** index the cards once to link the health screen's results ([07cc74e](https://github.com/solid-memo/website/commit/07cc74e2c78155904e99b496b820d8a938c4fb24))
* **studio:** show a graph node's first classes and values in the aside ([0f82d84](https://github.com/solid-memo/website/commit/0f82d84d297ebd3ef13239ea2dbd420501cd2dda))

## [6.24.1](https://github.com/solid-memo/website/compare/v6.24.0...v6.24.1) (2026-11-01)

### Fixes

* **domain:** bound review snapshots so a grade can always be saved ([84e1ff6](https://github.com/solid-memo/website/commit/84e1ff6a17df8ef51a10299332c471c0d2b37905))
* **domain:** read what fails in a validation report once per report ([11383e5](https://github.com/solid-memo/website/commit/11383e54e50d024ab0f3a4d4ea47d54f3d1061a9))
* **studio:** keep a draft's own documents from naming its subjects ([9e8e4ad](https://github.com/solid-memo/website/commit/9e8e4ad8a52b6c62fa1b154cb8620cb6c52ec110))

## [6.24.0](https://github.com/solid-memo/website/compare/v6.23.1...v6.24.0) (2026-10-31)

### Features

* **domain:** fuzz FSRS-6 intervals ([8d390c7](https://github.com/solid-memo/website/commit/8d390c74a415f4d150f6ab28c490872ff834f22a)), closes [#450](https://github.com/solid-memo/website/issues/450)
* **ui:** celebrate a day's study finished on the deck list ([d876422](https://github.com/solid-memo/website/commit/d8764225d638c10ff53203389e645ffaa27d2ff9)), closes [#451](https://github.com/solid-memo/website/issues/451)

## [6.23.1](https://github.com/solid-memo/website/compare/v6.23.0...v6.23.1) (2026-10-31)

### Fixes

* **ui:** give the maker's note on the landing the cards' background ([c26d89f](https://github.com/solid-memo/website/commit/c26d89fbf4b2812523695d3f1650fc8f57438e8c)), closes [#446](https://github.com/solid-memo/website/issues/446)

## [6.23.0](https://github.com/solid-memo/website/compare/v6.22.0...v6.23.0) (2026-10-31)

### Features

* **ui:** show why Solid Memo was made, early on the landing, About and README ([8334ce7](https://github.com/solid-memo/website/commit/8334ce7cd937639bae256e76525503519d41bcbd)), closes [#446](https://github.com/solid-memo/website/issues/446)

## [6.22.0](https://github.com/solid-memo/website/compare/v6.21.0...v6.22.0) (2026-10-31)

### Features

* **decks:** add a course on web accessibility with WCAG 2.2 ([c0312ff](https://github.com/solid-memo/website/commit/c0312ff6ec46ed620ce20cd15e9a990c8c3127d0)), closes [#424](https://github.com/solid-memo/website/issues/424)

## [6.21.0](https://github.com/solid-memo/website/compare/v6.20.4...v6.21.0) (2026-10-31)

### Features

* **decks:** add a course on open source and open content licenses ([9339c86](https://github.com/solid-memo/website/commit/9339c86a279528f0bc27025705941ee9ee9bd956)), closes [#425](https://github.com/solid-memo/website/issues/425)
* **decks:** add a course on reading Hangul ([9dbf268](https://github.com/solid-memo/website/commit/9dbf268c6168b4e12002d9270c3f493826d73312)), closes [#423](https://github.com/solid-memo/website/issues/423)

### Fixes

* **solid:** read only release addresses from a creator's links ([368f9fe](https://github.com/solid-memo/website/commit/368f9fef3e0a98cfc0e476326167c28403b3f3bf))

## [6.20.4](https://github.com/solid-memo/website/compare/v6.20.3...v6.20.4) (2026-10-31)

### Fixes

* **domain:** leave an error's details out of the report link ([eda612e](https://github.com/solid-memo/website/commit/eda612e7d0979541d743b6e9ef5fa13588153b98))
* **domain:** renumber a draft's outline in one pass ([bc4ab04](https://github.com/solid-memo/website/commit/bc4ab048550c7b2bb60a2d8d53021fc077d2e7c9))
* **studio:** walk each node once when breaking graph layout cycles ([e127676](https://github.com/solid-memo/website/commit/e12767615f5d043dd1d6bee71e4fba8a9a8e1e15))

## [6.20.3](https://github.com/solid-memo/website/compare/v6.20.2...v6.20.3) (2026-10-31)

### Fixes

* **domain:** find a bulk edit's cards, states and free ids in one pass ([8bd630e](https://github.com/solid-memo/website/commit/8bd630e9f9b08a7b5f20901c331ab1f159dfd9d3))
* **domain:** find a release's authors among its agents by id ([c78b238](https://github.com/solid-memo/website/commit/c78b238690727819a4f930738ed7c8c474b72723))
* **studio:** find the draft cards table's places in one pass ([8391522](https://github.com/solid-memo/website/commit/839152203c405e1f3c81d412d5267268e7e7f476))

## [6.20.2](https://github.com/solid-memo/website/compare/v6.20.1...v6.20.2) (2026-10-31)

### Fixes

* **markdown:** show a text with too many block quotes as plain text ([b9dc67c](https://github.com/solid-memo/website/commit/b9dc67c99c482dcba19c3df3ff2022a6e3f42c63))
* **solid:** never write one deck's author over another's agent node ([d0e2459](https://github.com/solid-memo/website/commit/d0e2459c659c2f9ba35613ea8ed60c7bc410d620))
* **statistics:** write formula-like text in the answers csv as text ([28e14e8](https://github.com/solid-memo/website/commit/28e14e8a3c3bbc650c926bce627e6cbeeb9dfe44))

## [6.20.1](https://github.com/solid-memo/website/compare/v6.20.0...v6.20.1) (2026-10-31)

### Fixes

* **domain:** read a month summary only when its days are of its month ([58e1ccd](https://github.com/solid-memo/website/commit/58e1ccd28a51e4480c5a25cc8a32222425191a1b))
* **shacl:** check decimal and floating-point literals in linear time ([345030c](https://github.com/solid-memo/website/commit/345030cd2be4ab3ed7b73c8d9ae640d76cf94d40))
* **studio:** keep only a release's own statements in a draft of it ([05aa7f3](https://github.com/solid-memo/website/commit/05aa7f35df85a024a7f80719a3664c71dab54049))

## [6.20.0](https://github.com/solid-memo/website/compare/v6.19.0...v6.20.0) (2026-10-31)

### Features

* **ui:** preview a course by its chapters, theory before questions ([816d9df](https://github.com/solid-memo/website/commit/816d9dfac06f274c1f746818465288efb7b633fa)), closes [#428](https://github.com/solid-memo/website/issues/428)

## [6.19.0](https://github.com/solid-memo/website/compare/v6.18.2...v6.19.0) (2026-10-31)

### Features

* **ui:** fold a long list of sources on a library deck's page ([e09fe41](https://github.com/solid-memo/website/commit/e09fe415120e76f59aa254eb0b2fe755d388f088)), closes [#426](https://github.com/solid-memo/website/issues/426)

## [6.18.2](https://github.com/solid-memo/website/compare/v6.18.1...v6.18.2) (2026-10-31)

### Fixes

* **solid:** give up on a pod read the server never answers ([4c03fc7](https://github.com/solid-memo/website/commit/4c03fc75798776ce5afb555e49f9b02330d31f97)), closes [#419](https://github.com/solid-memo/website/issues/419)

## [6.18.1](https://github.com/solid-memo/website/compare/v6.18.0...v6.18.1) (2026-10-31)

### Fixes

* **decks:** show The Night Café again in Famous paintings ([b4b6487](https://github.com/solid-memo/website/commit/b4b648747ca9659c7828386de594fd24b14d8d23)), closes [#397](https://github.com/solid-memo/website/issues/397)

## [6.18.0](https://github.com/solid-memo/website/compare/v6.17.34...v6.18.0) (2026-10-31)

### Features

* **ui:** link a login stopped for safety to its security advisory ([4237875](https://github.com/solid-memo/website/commit/4237875f0732895acfd5180724a641e4b5cc12da))

## [6.17.34](https://github.com/solid-memo/website/compare/v6.17.33...v6.17.34) (2026-10-31)

### Fixes

* **deps:** update dependency preact to ^11.1.0 ([171a860](https://github.com/solid-memo/website/commit/171a86037814dcc97968c4b6b823b877b8d14d1b))

## [6.17.33](https://github.com/solid-memo/website/compare/v6.17.32...v6.17.33) (2026-10-31)

### Fixes

* **domain:** refuse a card transfer between decks over one document ([d0d0027](https://github.com/solid-memo/website/commit/d0d0027240a5a1c97c7c5b2030e056a03d24876a))
* **studio:** look up a draft's subjects once per draft ([069704d](https://github.com/solid-memo/website/commit/069704d04aa9972604d2ef18accf7e24e147045a))

## [6.17.32](https://github.com/solid-memo/website/compare/v6.17.31...v6.17.32) (2026-10-31)

### Fixes

* **solid:** remove only distractors a card no longer names ([652f6f8](https://github.com/solid-memo/website/commit/652f6f8b2fe2db99424b3d0886e4be1c69ef6b98))

## [6.17.31](https://github.com/solid-memo/website/compare/v6.17.30...v6.17.31) (2026-10-31)

### Fixes

* **studio:** link a draft's release only at a release's address ([8bd995d](https://github.com/solid-memo/website/commit/8bd995dd294f10310ed462ebdbdc0dfa01c87c91))

## [6.17.30](https://github.com/solid-memo/website/compare/v6.17.29...v6.17.30) (2026-10-31)

### Fixes

* **ui:** key the Markdown caches by a hash, not by the whole text ([86ae5fc](https://github.com/solid-memo/website/commit/86ae5fc70125ce33fd9a0971184dce516beddc96))

## [6.17.29](https://github.com/solid-memo/website/compare/v6.17.28...v6.17.29) (2026-10-31)

### Fixes

* **domain:** read a draft's statements once for the release check ([83666e6](https://github.com/solid-memo/website/commit/83666e6c322556bec6c06bdd54450e41f4011d07))
* **domain:** read out-of-range day boundaries and limits as defaults ([eebe03b](https://github.com/solid-memo/website/commit/eebe03b3ec37342900066d2f45ff1e8a758e54f2))
* **solid:** match a deck document's write to its read in any spelling ([8865787](https://github.com/solid-memo/website/commit/8865787aadb70051a34a877147cfe13f54b4f835))
* **solid:** write and remove many cards in one pass ([433d112](https://github.com/solid-memo/website/commit/433d112c9d4b7f9a2c471ab18c2eeccd6e20fe7f))

## [6.17.28](https://github.com/solid-memo/website/compare/v6.17.27...v6.17.28) (2026-10-30)

### Fixes

* **domain:** gather lists under a key in place, not by copying them ([aa925bc](https://github.com/solid-memo/website/commit/aa925bc503aa0f4694bbe95bedbcf22cd61705e8))
* **ui:** parse each course chapter description once ([6a6c4be](https://github.com/solid-memo/website/commit/6a6c4bed2b5db1517944b7db4da22dbc1d41cedb))

## [6.17.27](https://github.com/solid-memo/website/compare/v6.17.26...v6.17.27) (2026-10-30)

### Fixes

* **markdown:** remember each text's label ([c9cb8ee](https://github.com/solid-memo/website/commit/c9cb8ee1ec0daa950d83a220ba31539e5022285a))
* **solid:** keep card and distractor ids of a deck apart ([be6f7de](https://github.com/solid-memo/website/commit/be6f7deb899ca9596cebc918f6fab5f3877baf8b))

## [6.17.26](https://github.com/solid-memo/website/compare/v6.17.25...v6.17.26) (2026-10-30)

### Fixes

* **domain:** keep sm-2 ease factor and interval within bounds ([c0439df](https://github.com/solid-memo/website/commit/c0439df7e33c7aa09113d9aa8e84d521f1bca17f))
* **domain:** link a deck author only to a bare address ([38dafcc](https://github.com/solid-memo/website/commit/38dafcca6f589a3375ce1b9258baf16f622a450f))
* **solid-memo-client:** log out without waiting for a token refresh ([039916e](https://github.com/solid-memo/website/commit/039916ed79453bb4dd11bdcf6b1c8d54b3fbadc4))

## [6.17.25](https://github.com/solid-memo/website/compare/v6.17.24...v6.17.25) (2026-10-30)

### Fixes

* **solid:** check, show and import one read of a linked release ([c655172](https://github.com/solid-memo/website/commit/c655172d44bd7a51f1a88f9cdf8875b02ad3f907))

## [6.17.24](https://github.com/solid-memo/website/compare/v6.17.23...v6.17.24) (2026-10-30)

### Fixes

* **solid:** check a pod document against its shapes in linear time ([ba6d631](https://github.com/solid-memo/website/commit/ba6d631377b6ee74c37ffbfff8b54756efa4261f))

## [6.17.23](https://github.com/solid-memo/website/compare/v6.17.22...v6.17.23) (2026-10-30)

### Fixes

* **solid:** refuse a write from a read that a save has written over ([2448697](https://github.com/solid-memo/website/commit/244869704ed5557df581aa8a4c46dc57e9a03087))
* **statistics:** bound the study days the charts walk ([3d30b73](https://github.com/solid-memo/website/commit/3d30b739ea9c8ff20e1036b0b4da3fa949802f26))

## [6.17.22](https://github.com/solid-memo/website/compare/v6.17.21...v6.17.22) (2026-10-30)

### Fixes

* **solid:** read a release's parts from its own document alone ([1820d1e](https://github.com/solid-memo/website/commit/1820d1eac365ab25983f7d674383f5111ac33f16))

## [6.17.21](https://github.com/solid-memo/website/compare/v6.17.20...v6.17.21) (2026-10-29)

### Fixes

* **deps:** lock every package to the newest version its range allows ([71653cc](https://github.com/solid-memo/website/commit/71653cc638031a57d5e949c9ecd5a67cdbfef927)), closes [#379](https://github.com/solid-memo/website/issues/379)

## [6.17.20](https://github.com/solid-memo/website/compare/v6.17.19...v6.17.20) (2026-10-29)

### Fixes

* **solid:** complete only a login redirect this tab set off ([2b12f64](https://github.com/solid-memo/website/commit/2b12f64c693cb0d1d42f65c20e037c9dc1473623))
* **studio:** stop the graph's settling as the graph goes ([275a8f7](https://github.com/solid-memo/website/commit/275a8f708398296eed73eab4aa2c88ecad708112)), closes [#375](https://github.com/solid-memo/website/issues/375) [#375](https://github.com/solid-memo/website/issues/375)

## [6.17.19](https://github.com/solid-memo/website/compare/v6.17.18...v6.17.19) (2026-10-29)

### Fixes

* **solid:** refuse JSON-LD terms defined by more than an IRI ([e1b823a](https://github.com/solid-memo/website/commit/e1b823ae3f64e0bd901d1e483332c4b4c5212664))

## [6.17.18](https://github.com/solid-memo/website/compare/v6.17.17...v6.17.18) (2026-10-29)

### Fixes

* **domain:** lay out drafts in one pass however long their chains ([364c573](https://github.com/solid-memo/website/commit/364c5738bdd4550d065529f29f8c8e4f082bc89c))

## [6.17.17](https://github.com/solid-memo/website/compare/v6.17.16...v6.17.17) (2026-10-29)

### Fixes

* **solid-memo-client:** check the provider's endpoint URLs before use ([9bcca8d](https://github.com/solid-memo/website/commit/9bcca8d38c04ccd8f1043f0f09a596b672122aaa))

## [6.17.16](https://github.com/solid-memo/website/compare/v6.17.15...v6.17.16) (2026-10-29)

### Fixes

* **domain:** group cards that say the same without copying the groups ([9c45c5e](https://github.com/solid-memo/website/commit/9c45c5e7be15b460be1c0e9bea62ef80dc930ebe))
* **studio:** bound how deep the graph view hangs a node ([9ba838f](https://github.com/solid-memo/website/commit/9ba838f8e865f652dea2dc3f55796f473268ede1))
* **ui:** show a pod address as the link reads it and refuse user@ ([fbeed07](https://github.com/solid-memo/website/commit/fbeed071ff3641ea11d943f045fffffc5369cc2e))

## [6.17.15](https://github.com/solid-memo/website/compare/v6.17.14...v6.17.15) (2026-10-29)

### Fixes

* **solid:** write long blank-node chains without deep recursion ([bce6774](https://github.com/solid-memo/website/commit/bce67747e7f57935c61f8caa21e29e67a9d0fd44))

## [6.17.14](https://github.com/solid-memo/website/compare/v6.17.13...v6.17.14) (2026-10-29)

### Fixes

* **solid:** read extended profiles as the user only in the profile's places ([f025f1d](https://github.com/solid-memo/website/commit/f025f1d22f7e62b6a31e26b4c3f48c90aa87ca0a))
* **solid:** require the issuer on every identity provider's answer ([eca1227](https://github.com/solid-memo/website/commit/eca1227151d669479573d8eedcc879b823739d52))

## [6.17.13](https://github.com/solid-memo/website/compare/v6.17.12...v6.17.13) (2026-10-29)

### Fixes

* **ci:** build the deployed site without the Actions cache ([ff4261b](https://github.com/solid-memo/website/commit/ff4261b1172bbfc041ce39243a073aead90e5eb6))
* **decks:** check the taxonomy's ids and times before writing them ([dc24d64](https://github.com/solid-memo/website/commit/dc24d6481664be1bdda3de29ae0e5eda0e9f3366))

## [6.17.12](https://github.com/solid-memo/website/compare/v6.17.11...v6.17.12) (2026-10-29)

### Fixes

* **shacl:** drop a document's rdfs:subClassOf statements before a check ([db7ea9a](https://github.com/solid-memo/website/commit/db7ea9a2871a70ab32a91746dd3b74ee489fc0dc))

## [6.17.11](https://github.com/solid-memo/website/compare/v6.17.10...v6.17.11) (2026-10-28)

### Fixes

* **library:** bound the releases read in between for an upgrade from a link ([f1c0922](https://github.com/solid-memo/website/commit/f1c0922f626ccbe77e5d37e4d93c35579776d1be))

## [6.17.10](https://github.com/solid-memo/website/compare/v6.17.9...v6.17.10) (2026-10-28)

### Fixes

* **solid:** refuse release versions too large to number a draft ([459493f](https://github.com/solid-memo/website/commit/459493f3683d026e574c30655f764aee3c65e341))

## [6.17.9](https://github.com/solid-memo/website/compare/v6.17.8...v6.17.9) (2026-10-28)

### Fixes

* **solid:** keep a release's back-link out of drafts and deck documents ([1796658](https://github.com/solid-memo/website/commit/17966587398b4a0b0c0f3ceba182e9ef2becff7e))
* **ui:** follow a release's contact link as its other links are followed ([e5cdded](https://github.com/solid-memo/website/commit/e5cddedad00b514a76442f12526cace6ac87c047))

## [6.17.8](https://github.com/solid-memo/website/compare/v6.17.7...v6.17.8) (2026-10-28)

### Fixes

* **web:** serve a self-unregistering worker at the old trace viewer's address ([40a2f6f](https://github.com/solid-memo/website/commit/40a2f6fbe134541e4271ca8809203b96dc435f9a))

## [6.17.7](https://github.com/solid-memo/website/compare/v6.17.6...v6.17.7) (2026-10-28)

### Fixes

* **domain:** build a course's outline in one pass over its steps ([880c551](https://github.com/solid-memo/website/commit/880c551a9e621af0a994d85f869c775af56c0ccc))

## [6.17.6](https://github.com/solid-memo/website/compare/v6.17.5...v6.17.6) (2026-10-28)

### Fixes

* **application:** skip an unclaimed document in every spelling of its address ([c6367a9](https://github.com/solid-memo/website/commit/c6367a9709a462b4596522e54b957f960c7129bb))

## [6.17.5](https://github.com/solid-memo/website/compare/v6.17.4...v6.17.5) (2026-10-28)

### Fixes

* **solid:** refuse JSON-LD contexts below the top level of a deck file ([2d41bc0](https://github.com/solid-memo/website/commit/2d41bc078b56cd884426a9592bcb22d973daa30f))

## [6.17.4](https://github.com/solid-memo/website/compare/v6.17.3...v6.17.4) (2026-10-28)

### Fixes

* **solid-memo-client:** refresh only a stored session from the tab's own provider ([19e9b7d](https://github.com/solid-memo/website/commit/19e9b7d2e98c368cee278a008d629eecec05a450))

## [6.17.3](https://github.com/solid-memo/website/compare/v6.17.2...v6.17.3) (2026-10-28)

### Fixes

* **ci:** restore nothing from the Actions cache in the release workflow ([342267a](https://github.com/solid-memo/website/commit/342267a42fc8cb0a2cbe4bb1c767716e0cb80089))
* **solid:** read a date-time only once it is wholly one ([f610e33](https://github.com/solid-memo/website/commit/f610e33fd210cc5a0905e6a92720e86b1f3ca007))

## [6.17.2](https://github.com/solid-memo/website/compare/v6.17.1...v6.17.2) (2026-10-28)

### Fixes

* **solid:** bound what a release, a deck file and the deck groups take in ([66ebd85](https://github.com/solid-memo/website/commit/66ebd857620ac8fd65e828a147f8f7fbba84ee61))

## [6.17.1](https://github.com/solid-memo/website/compare/v6.17.0...v6.17.1) (2026-10-28)

### Fixes

* **solid:** follow no redirect with the user's credentials ([d327d9c](https://github.com/solid-memo/website/commit/d327d9c3a7c811e3c5ce2d8e463c8e1105425b6d))
* **ui:** show where a link in deck text leads, as its address is written ([bbd322d](https://github.com/solid-memo/website/commit/bbd322d9bdee16eaab172f79ec2281d941c4ba02))

## [6.17.0](https://github.com/solid-memo/website/compare/v6.16.3...v6.17.0) (2026-10-28)

### Features

* **decks:** finish the Korean at the Table story in ten chapters ([48194b9](https://github.com/solid-memo/website/commit/48194b9b7deb2d762ce75d8a18d0697c9fe3eb25)), closes [#132](https://github.com/solid-memo/website/issues/132) [#132](https://github.com/solid-memo/website/issues/132)

### Fixes

* **domain:** read a stated count in one pass ([3c32139](https://github.com/solid-memo/website/commit/3c321396bee9a46eb12008fbb88a33a20582ec81))
* **domain:** read an author literal in one pass ([dad6c8e](https://github.com/solid-memo/website/commit/dad6c8e29126d084785ad7d6226e49f48ecbeb13))

## [6.16.3](https://github.com/solid-memo/website/compare/v6.16.2...v6.16.3) (2026-10-28)

### Fixes

* **domain:** ask only a course release's own cards as its questions ([b6f88fe](https://github.com/solid-memo/website/commit/b6f88fe70669f6703c320d4572f719f5beae4ce8))

## [6.16.2](https://github.com/solid-memo/website/compare/v6.16.1...v6.16.2) (2026-10-28)

### Fixes

* **domain:** look language tags and draft ids up as data, not properties ([6284ac6](https://github.com/solid-memo/website/commit/6284ac6a44eb380f1113e11e9618d17133bc5b9c))
* **solid:** read JSON-LD with a parser that fetches no context ([3b9acf8](https://github.com/solid-memo/website/commit/3b9acf8f5b3da622b953955400db9b92d148df03))

## [6.16.1](https://github.com/solid-memo/website/compare/v6.16.0...v6.16.1) (2026-10-28)

### Fixes

* **application:** fill in release languages only for library copies ([06e80d8](https://github.com/solid-memo/website/commit/06e80d82050145f9cf3403297aab230d6b14535a))
* **composition:** send credentials for an instance's data only into the user's own pod ([8b9b674](https://github.com/solid-memo/website/commit/8b9b67405ec20b1e983d4c0d4971072b3e6f28e6))
* **studio:** ask before making a release public ([68dff77](https://github.com/solid-memo/website/commit/68dff7712fbdadb9794abcde91ea8cf9284b76b5))
* **ui:** show no app inside another site's frame ([46d2378](https://github.com/solid-memo/website/commit/46d2378e5ddf727f39becb3245d52b93fef770e0))

## [6.16.0](https://github.com/solid-memo/website/compare/v6.15.0...v6.16.0) (2026-10-27)

### Features

* **solid-memo-client:** add a Solid client of the app's own ([ebc2f32](https://github.com/solid-memo/website/commit/ebc2f32c1fb02a0ba6acb868e73ced61fa0d6ee4)), closes [#331](https://github.com/solid-memo/website/issues/331)

## [6.15.0](https://github.com/solid-memo/website/compare/v6.14.3...v6.15.0) (2026-10-27)

### Features

* **decks:** add a course on DCAT, DCAT-AP and DCAT-AP-SE ([3a4762c](https://github.com/solid-memo/website/commit/3a4762c43861cdd83571f384fd1fa2910c65b812)), closes [#329](https://github.com/solid-memo/website/issues/329)

## [6.14.3](https://github.com/solid-memo/website/compare/v6.14.2...v6.14.3) (2026-10-26)

### Fixes

* **solid:** refuse terms Turtle cannot write, so an import adds no statements ([8874a04](https://github.com/solid-memo/website/commit/8874a04af467784c8e7c168f5d1f18e11e85a830))

## [6.14.2](https://github.com/solid-memo/website/compare/v6.14.1...v6.14.2) (2026-10-26)

### Fixes

* **composition:** read a release outside the user's own pod as no one ([c77f899](https://github.com/solid-memo/website/commit/c77f8999bf11546f6b5fff783da261b94736f53e))

## [6.14.1](https://github.com/solid-memo/website/compare/v6.14.0...v6.14.1) (2026-10-26)

### Fixes

* **domain:** read a desired retention outside its range as the default ([010a784](https://github.com/solid-memo/website/commit/010a78491ec5c4ff9c78cdadc09dd113607bea09))
* **solid:** leave out an answer whose study day is not a real date ([ed96cb3](https://github.com/solid-memo/website/commit/ed96cb36c9979cf3450a1be9446f209b9d8bd6a7))
* **solid:** name a date the app cannot read in the instance check ([dae2562](https://github.com/solid-memo/website/commit/dae25625627094d06f933de4e5bf25c41d912f10))
* **solid:** read a date past the years a JavaScript date holds as none ([13f4dc6](https://github.com/solid-memo/website/commit/13f4dc6794b6de7c5b92739818ffbfda293f3e2b))

## [6.14.0](https://github.com/solid-memo/website/compare/v6.13.0...v6.14.0) (2026-10-26)

### Features

* **ui:** let the learner skip the Connected screen after logging in ([10b136e](https://github.com/solid-memo/website/commit/10b136e0a2db1d15561339f4990be7bb5325dd32)), closes [#317](https://github.com/solid-memo/website/issues/317)
* **vocab:** keep in the pod whether logging in skips the Connected screen ([342acbd](https://github.com/solid-memo/website/commit/342acbdbaf6e24a9ac0f33a3ec06194d7592b2b5)), closes [#317](https://github.com/solid-memo/website/issues/317)

## [6.13.0](https://github.com/solid-memo/website/compare/v6.12.0...v6.13.0) (2026-10-25)

### Features

* **ui:** choose a course's language from the course's page ([327abe7](https://github.com/solid-memo/website/commit/327abe70f47c53451c6a5d6897ca7ddb1fe6a305)), closes [#312](https://github.com/solid-memo/website/issues/312)
* **ui:** show a course's theory and titles in its course language ([6f1d58f](https://github.com/solid-memo/website/commit/6f1d58fd00d4ea90126994265a254fd56bedaaee)), closes [#312](https://github.com/solid-memo/website/issues/312)
* **vocab:** let a course's card language cover its theory and titles ([28acbc4](https://github.com/solid-memo/website/commit/28acbc47172aef4feddf2d3111e2117cb5299b6d)), closes [#312](https://github.com/solid-memo/website/issues/312)

## [6.12.0](https://github.com/solid-memo/website/compare/v6.11.0...v6.12.0) (2026-10-25)

### Features

* **decks:** learn the brain's regions and what they do ([d0e3470](https://github.com/solid-memo/website/commit/d0e347030d78c1bcfcf90119e09bb41803991136)), closes [#314](https://github.com/solid-memo/website/issues/314)
* **ui:** show what is new in a version at the top of the deck list ([8eff817](https://github.com/solid-memo/website/commit/8eff817c59bd8a853b9037b711f9c39a162e2257)), closes [#311](https://github.com/solid-memo/website/issues/311)
* **vocab:** describe psychology as a topic ([4ba9103](https://github.com/solid-memo/website/commit/4ba910353d2d35f6ba13927c993b68c5ae4938f3)), closes [#314](https://github.com/solid-memo/website/issues/314)

## [6.11.0](https://github.com/solid-memo/website/compare/v6.10.2...v6.11.0) (2026-10-25)

### Features

* **ui:** let the landing picture be the heading where it spells the name ([157146b](https://github.com/solid-memo/website/commit/157146b45a78ade6e9b02ae7e90698129121eafd)), closes [#308](https://github.com/solid-memo/website/issues/308)

## [6.10.2](https://github.com/solid-memo/website/compare/v6.10.1...v6.10.2) (2026-10-25)

### Fixes

* **solid:** make a missing type index only in the user's own storage ([28776ed](https://github.com/solid-memo/website/commit/28776edef313156f0efd999767d7ec065b50bd44))
* **ui:** open the instance creator only with a storage the user chose ([4c1c87b](https://github.com/solid-memo/website/commit/4c1c87b94fa05ddd7e054b321a36f4a748a1cae6))

## [6.10.1](https://github.com/solid-memo/website/compare/v6.10.0...v6.10.1) (2026-10-25)

### Fixes

* **solid:** keep a file's named graphs off Object.prototype ([b988164](https://github.com/solid-memo/website/commit/b988164af74db30a847255c0309b4ff63c05282f))

## [6.10.0](https://github.com/solid-memo/website/compare/v6.9.0...v6.10.0) (2026-10-25)

### Features

* **ui:** offer logging in on the landing page, before creating a Pod ([4f8017a](https://github.com/solid-memo/website/commit/4f8017a6f6a6c1a8160219d4acbe529855addf57)), closes [#299](https://github.com/solid-memo/website/issues/299)

## [6.9.0](https://github.com/solid-memo/website/compare/v6.8.0...v6.9.0) (2026-10-24)

### Features

* **solid:** log in with a Client ID Document on the site's domain ([f400731](https://github.com/solid-memo/website/commit/f400731d1bc2c741df916e2cc198d0c92dd22e6b)), closes [#295](https://github.com/solid-memo/website/issues/295)

## [6.8.0](https://github.com/solid-memo/website/compare/v6.7.0...v6.8.0) (2026-10-24)

### Features

* **decks:** add a script that gives label decks languages from Wikidata ([23f0a84](https://github.com/solid-memo/website/commit/23f0a84dcc5f3ae4ee13447185c52726c5ea747a)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the brightest stars deck's cards four more languages ([cba9d93](https://github.com/solid-memo/website/commit/cba9d932591591e12f782167d2290fb2e6cad743)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the capitals deck's cards four more languages ([d0aef71](https://github.com/solid-memo/website/commit/d0aef71c3bc5925e618cdaf9bc53664d6c2ca114)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the constellations deck's cards four more languages ([97e34ab](https://github.com/solid-memo/website/commit/97e34ab2acbfeb509d0b813e61d63ff1a9304a6c)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the EU member states deck's cards four more languages ([23af207](https://github.com/solid-memo/website/commit/23af207546205a20a8fbbc6aed78991b25d75f83)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the famous buildings deck's cards four more languages ([6386808](https://github.com/solid-memo/website/commit/638680878eba733cb0c31a874c26fb3f61a8bc2c)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the federal states deck's cards four more languages ([0de9e00](https://github.com/solid-memo/website/commit/0de9e00cb6eef04685984cf1ce3ed00f12b7eca4)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the highest points of Europe deck's cards four more languages ([62ea3cf](https://github.com/solid-memo/website/commit/62ea3cf8cd1764a2befb589e60469b6388d80878)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the Nordic birds deck's cards four more languages ([d67ce63](https://github.com/solid-memo/website/commit/d67ce6378ead8ea094b3a86da81341ae5b6b73a0)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the Nordic fish deck's cards four more languages ([4c530fd](https://github.com/solid-memo/website/commit/4c530fdfd818db86646c580684ba250d64d290a7)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the Nordic mammals deck's cards four more languages ([39fee82](https://github.com/solid-memo/website/commit/39fee8228fd5d409d1f2835071a9e23b49670b28)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the Nordic trees deck's cards four more languages ([ca16d8a](https://github.com/solid-memo/website/commit/ca16d8a9d54ebc7c16c9d8ed7a2a57d6276b26d5)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the Nordic World Heritage deck's cards four more languages ([e9157ce](https://github.com/solid-memo/website/commit/e9157ce26099a45b8595ecfe2dd57fcd00406b38)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the periodic table deck's cards four more languages ([754415c](https://github.com/solid-memo/website/commit/754415c244ac5ed80e0270e667d072b396c6dce4)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the solar system deck's cards four more languages ([9378957](https://github.com/solid-memo/website/commit/93789572d615e49b75f989f65b07023590a73175)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the US states deck's cards four more languages ([0ffe486](https://github.com/solid-memo/website/commit/0ffe486a8900480c9d16fd857281f7c9a9aabf4b)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the world currencies deck's cards four more languages ([8da3ef6](https://github.com/solid-memo/website/commit/8da3ef60c5dee27df81d176110147e58da77100b)), closes [#284](https://github.com/solid-memo/website/issues/284)
* **decks:** give the world rivers deck's cards four more languages ([97ef67f](https://github.com/solid-memo/website/commit/97ef67fa3aa07cfce228642d2958be28ddfd546e)), closes [#284](https://github.com/solid-memo/website/issues/284)

## [6.7.0](https://github.com/solid-memo/website/compare/v6.6.0...v6.7.0) (2026-10-24)

### Features

* **site:** drop the docs' list of versions ([47a6beb](https://github.com/solid-memo/website/commit/47a6bebcccf281b62e8f22a64404b664ccb089db)), closes [#280](https://github.com/solid-memo/website/issues/280)

### Fixes

* **site:** link the site by its address from a release's archived docs ([051bd8b](https://github.com/solid-memo/website/commit/051bd8b0982f5601981691b25f3d810ee92364d9)), closes [#280](https://github.com/solid-memo/website/issues/280)

## [6.6.0](https://github.com/solid-memo/website/compare/v6.5.0...v6.6.0) (2026-10-24)

### Features

* **library:** name and filter by the languages of a deck's cards ([d8f931b](https://github.com/solid-memo/website/commit/d8f931b98c695ca413f5efddd74473060e517291)), closes [#282](https://github.com/solid-memo/website/issues/282)

### Fixes

* **release:** count only `#` and a number as an issue a commit refers to ([5064209](https://github.com/solid-memo/website/commit/50642092a9dc6d8944c53b8f30074386fc42f143)), closes [#281](https://github.com/solid-memo/website/issues/281)

## [6.5.0](https://github.com/solid-memo/website/compare/v6.4.0...v6.5.0) (2026-10-24)

### Features

* **domain:** offer every suggested provider for creating a Pod ([bc566ff](https://github.com/solid-memo/website/commit/bc566ffe9f8444c0d275fb29100b7830dd19f74c)), closes [#283](https://github.com/solid-memo/website/issues/283)

### Fixes

* **ci:** ask for a provider's sign-up page as a browser does ([4ea9ab8](https://github.com/solid-memo/website/commit/4ea9ab8acb527b7f031eca7fa05d2bc5c251c2b4)), closes [#283](https://github.com/solid-memo/website/issues/283)

## [6.4.0](https://github.com/solid-memo/website/compare/v6.3.3...v6.4.0) (2026-10-24)

### Features

* **courses:** keep on the deck that it is a course ([221b3ca](https://github.com/solid-memo/website/commit/221b3ca73476c515f78b166c5f6fd6b6c522089e)), closes [#262](https://github.com/solid-memo/website/issues/262)
* **statistics:** summarize past months in the digest for the today strip ([c1f65fe](https://github.com/solid-memo/website/commit/c1f65fe2412cc56ee5513a50f94d54220b4ed755)), closes [#259](https://github.com/solid-memo/website/issues/259)

## [6.3.3](https://github.com/solid-memo/website/compare/v6.3.2...v6.3.3) (2026-10-23)

### Performance Improvements

* **studio:** bring the Studio's messages with its chunk ([467e4c4](https://github.com/solid-memo/website/commit/467e4c4c41634456ff332248a113d7cbb4c52a0a)), closes [#257](https://github.com/solid-memo/website/issues/257)
* **ui:** fetch only the language the page speaks ([98c1867](https://github.com/solid-memo/website/commit/98c1867f6255b66e7929049e329307e032c0d19e)), closes [#257](https://github.com/solid-memo/website/issues/257)

## [6.3.2](https://github.com/solid-memo/website/compare/v6.3.1...v6.3.2) (2026-10-23)

### Performance Improvements

* **solid:** read the library index once a page ([a97a5c2](https://github.com/solid-memo/website/commit/a97a5c24013e815605cf27cf8aa67e797cbc0ef8)), closes [#256](https://github.com/solid-memo/website/issues/256)
* **ui:** keep every library query for the page ([6f71e8c](https://github.com/solid-memo/website/commit/6f71e8c454bdcaf059f6a981777b2fcb97efa2ae)), closes [#256](https://github.com/solid-memo/website/issues/256)

## [6.3.1](https://github.com/solid-memo/website/compare/v6.3.0...v6.3.1) (2026-10-23)

### Fixes

* **ui:** show an error that won't go away at once instead of retrying ([2419b50](https://github.com/solid-memo/website/commit/2419b5025196310ce5be95402c0cd59ca42f3d49)), closes [#260](https://github.com/solid-memo/website/issues/260)

## [6.3.0](https://github.com/solid-memo/website/compare/v6.2.0...v6.3.0) (2026-10-23)

### Features

* **decks:** say the getting-started course runs alongside the library ([5368885](https://github.com/solid-memo/website/commit/536888578576d27e5a70e7c0e31dbf80f1db334b)), closes [#253](https://github.com/solid-memo/website/issues/253)
* **ui:** point to the deck library while only courses are on the list ([fee8ac3](https://github.com/solid-memo/website/commit/fee8ac3f4a746b17ad5613299b8fa6fd9c5a2876)), closes [#253](https://github.com/solid-memo/website/issues/253)

## [6.2.0](https://github.com/solid-memo/website/compare/v6.1.0...v6.2.0) (2026-10-23)

### Features

* **studio:** show a deck's cards in the language chosen for it ([7f36d91](https://github.com/solid-memo/website/commit/7f36d91e0f290889191b5ff49f7b8d4c59b838dd)), closes [#252](https://github.com/solid-memo/website/issues/252)
* **ui:** choose a deck's card language on its preferences page ([d0ae098](https://github.com/solid-memo/website/commit/d0ae098e1e4d54602931b9a4efa6908cae18d414)), closes [#252](https://github.com/solid-memo/website/issues/252)
* **ui:** show a deck's cards in the language chosen for it ([9254af3](https://github.com/solid-memo/website/commit/9254af3f17f0cdafe2e5206c27bd1816e64b8552)), closes [#252](https://github.com/solid-memo/website/issues/252)
* **vocab:** keep a deck's card language in the pod, in vocabulary 1.24 ([a759916](https://github.com/solid-memo/website/commit/a759916a6bcfefea8ecae71cd74ed1c22e315f42)), closes [#252](https://github.com/solid-memo/website/issues/252)

## [6.1.0](https://github.com/solid-memo/website/compare/v6.0.2...v6.1.0) (2026-10-23)

### Features

* **ui:** cram a deck's leeches without recording answers ([b6b67d9](https://github.com/solid-memo/website/commit/b6b67d9812718ce8fd16fef065069b37f1dc78c9)), closes [#250](https://github.com/solid-memo/website/issues/250)
* **ui:** cram the leeches of every deck from the statistics ([8fe68c7](https://github.com/solid-memo/website/commit/8fe68c7772559b74568e4b2547bfea6a3e6987af)), closes [#250](https://github.com/solid-memo/website/issues/250)

## [6.0.2](https://github.com/solid-memo/website/compare/v6.0.1...v6.0.2) (2026-10-23)

### Fixes

* **ui:** name only what a format update adds since the oldest version ([1110310](https://github.com/solid-memo/website/commit/1110310d4354ed7f77417e8dc73dbf29c5c562be)), closes [#248](https://github.com/solid-memo/website/issues/248)

## [6.0.1](https://github.com/solid-memo/website/compare/v6.0.0...v6.0.1) (2026-10-23)

### Performance Improvements

* **ui:** show the courses to continue as soon as the decks ([666060d](https://github.com/solid-memo/website/commit/666060de758038fd8810c017ef1c206c7d89ec27)), closes [#246](https://github.com/solid-memo/website/issues/246)

## [6.0.0](https://github.com/solid-memo/website/compare/v5.4.0...v6.0.0) (2026-10-22)

### ⚠ BREAKING CHANGES

* **ns:** cards are written in card format 7. An older version of Solid Memo reads a format-7 card without what it is about and refuses to save over it, so after this version updates a pod, a tab or device still on an older version cannot edit those cards until it is reloaded. A library release with format-7 cards needs this version to be imported.

### Features

* **decks:** describe each famous painting for screen readers ([4fc68f4](https://github.com/solid-memo/website/commit/4fc68f4f12d618dc29940423cec228097cfe0b9b)), closes [#234](https://github.com/solid-memo/website/issues/234)
* **decks:** describe each flag for screen readers ([5bf52b1](https://github.com/solid-memo/website/commit/5bf52b120658f54767139d21356c75f98118a037)), closes [#234](https://github.com/solid-memo/website/issues/234)
* **decks:** describe each Rijksmuseum picture for screen readers ([dda6fdb](https://github.com/solid-memo/website/commit/dda6fdb3ed20979a25da6e5df251fe60f0bb63ef)), closes [#234](https://github.com/solid-memo/website/issues/234)
* **domain:** ask the library for a description of every picture ([7c760d2](https://github.com/solid-memo/website/commit/7c760d200b55d94cbbd682234a046ac0b4a4049c)), closes [#234](https://github.com/solid-memo/website/issues/234)
* **domain:** offer a library release that changes only what cards are about ([2e2fba5](https://github.com/solid-memo/website/commit/2e2fba50bfef667e4e0ac8897ee6c040d6222249)), closes [#236](https://github.com/solid-memo/website/issues/236)
* **ns:** keep what a card is about, in card format 7 ([d16a2cd](https://github.com/solid-memo/website/commit/d16a2cd6756634fa9c0080af960c54c521d5c181)), closes [#236](https://github.com/solid-memo/website/issues/236)
* **studio:** show what cards are about in a copy's update and a release's changes ([111cb70](https://github.com/solid-memo/website/commit/111cb70b42ea65ab96ea7e51a4a38e18925a7e34)), closes [#236](https://github.com/solid-memo/website/issues/236)

## [5.4.0](https://github.com/solid-memo/website/compare/v5.3.2...v5.4.0) (2026-10-22)

### Features

* **decks:** let a library card name what it is about ([8d9280b](https://github.com/solid-memo/website/commit/8d9280b44cd3fe6c17fd216d3acdcab98dd8402c)), closes [#236](https://github.com/solid-memo/website/issues/236)
* **decks:** link the taxonomy deck's cards to the concepts they are about ([767878d](https://github.com/solid-memo/website/commit/767878dc7f81fd948219788286dba49eaaf84240)), closes [#236](https://github.com/solid-memo/website/issues/236)
* **decks:** name the taxonomy concepts each card is about ([88d348e](https://github.com/solid-memo/website/commit/88d348edab5d57b7adf92c0078971c80f3cf1765)), closes [#236](https://github.com/solid-memo/website/issues/236)
* **decks:** write Git commands as code in Markdown ([3f9810c](https://github.com/solid-memo/website/commit/3f9810c1a7d9c92fdac4a402fdca7646d15fcd02)), closes [#235](https://github.com/solid-memo/website/issues/235)
* **decks:** write HTML elements and attributes as code in Markdown ([d4ff6d0](https://github.com/solid-memo/website/commit/d4ff6d065cecc5ac4ba6b0b43e4c596fe8e2548b)), closes [#235](https://github.com/solid-memo/website/issues/235)
* **decks:** write Python names and values as code in Markdown ([1d05741](https://github.com/solid-memo/website/commit/1d05741bf1dac27bd2d65f308468a2ff5f44acd8)), closes [#235](https://github.com/solid-memo/website/issues/235)
* **decks:** write shell commands as code in Markdown ([b626463](https://github.com/solid-memo/website/commit/b62646340ac15354a239bea42da1d5a2804ddc60)), closes [#235](https://github.com/solid-memo/website/issues/235)
* **decks:** write SQL statements and names as code in Markdown ([4d75a95](https://github.com/solid-memo/website/commit/4d75a95da32f4160b31f2c6302977444caae5b7d)), closes [#235](https://github.com/solid-memo/website/issues/235)
* **decks:** write Vim keys and commands as code in Markdown ([13bc0d1](https://github.com/solid-memo/website/commit/13bc0d111d47cc72df8f7218c09f39065eb76285)), closes [#235](https://github.com/solid-memo/website/issues/235)

## [5.3.2](https://github.com/solid-memo/website/compare/v5.3.1...v5.3.2) (2026-10-22)

### Fixes

* **decks:** ask nine more Solid questions for one answer ([cf74ac8](https://github.com/solid-memo/website/commit/cf74ac81e1ab6bb04383a25a1500fc12ecdb29fb)), closes [#231](https://github.com/solid-memo/website/issues/231)
* **decks:** ask the hash WebID review question for one answer ([209ad1c](https://github.com/solid-memo/website/commit/209ad1c7c581fef13aec786995990a7b4382cecd)), closes [#231](https://github.com/solid-memo/website/issues/231)
* **decks:** ask two driving theory questions for one answer ([99d2b8f](https://github.com/solid-memo/website/commit/99d2b8f7712bf670630cbd66587f5f0013f94909)), closes [#231](https://github.com/solid-memo/website/issues/231)
* **decks:** ask two public code questions for one answer ([e78d6f9](https://github.com/solid-memo/website/commit/e78d6f95300fd71140d847ec343f6641a0d9e4a2)), closes [#231](https://github.com/solid-memo/website/issues/231)

## [5.3.1](https://github.com/solid-memo/website/compare/v5.3.0...v5.3.1) (2026-10-21)

### Fixes

* **ui:** keep deck names readable in a narrow deck list ([913cb38](https://github.com/solid-memo/website/commit/913cb383a6ca84249d00c8ab2339402d81b0605a)), closes [#221](https://github.com/solid-memo/website/issues/221)

## [5.3.0](https://github.com/solid-memo/website/compare/v5.2.0...v5.3.0) (2026-10-21)

### Features

* **ui:** head the course strip and say what it holds ([675a449](https://github.com/solid-memo/website/commit/675a449ba89b2e29cdb0dd2cff92346a89c500a7)), closes [#224](https://github.com/solid-memo/website/issues/224)

## [5.2.0](https://github.com/solid-memo/website/compare/v5.1.0...v5.2.0) (2026-10-21)

### Features

* **ui:** make End session the next step and Undo a quiet one ([6cbf227](https://github.com/solid-memo/website/commit/6cbf227a6c34be3bc71e58dc2a1b0157cefdd13e)), closes [#219](https://github.com/solid-memo/website/issues/219)
* **ui:** show the statistics by deck as a block a deck ([4d037fd](https://github.com/solid-memo/website/commit/4d037fdbe9814c453bbd2e902ec547d5cd3cf2b3)), closes [#223](https://github.com/solid-memo/website/issues/223)

### Fixes

* **studio:** keep the sidebar's faint pin at 3:1 ([fc9783a](https://github.com/solid-memo/website/commit/fc9783aff1e8c773b887567c5c7e0140a3de22ce)), closes [#216](https://github.com/solid-memo/website/issues/216)
* **ui:** draw the drop line's label on the primary fill ([67adfea](https://github.com/solid-memo/website/commit/67adfea41f2ece0ec12433c40cf44971bb7f1c94)), closes [#216](https://github.com/solid-memo/website/issues/216)
* **ui:** keep every step of a chart at 3:1 on the surfaces ([c78fe4b](https://github.com/solid-memo/website/commit/c78fe4b934b2780ea66aa53d272a36a9884965e2)), closes [#216](https://github.com/solid-memo/website/issues/216)
* **ui:** raise Standard's dark muted text to 4.5:1 on a hovered grade ([a4d7b99](https://github.com/solid-memo/website/commit/a4d7b99071a6c6342f042321a31676d02a8c867f)), closes [#9ba6b2](https://github.com/solid-memo/website/issues/9ba6b2) [#aab4bf](https://github.com/solid-memo/website/issues/aab4bf) [#216](https://github.com/solid-memo/website/issues/216)

## [5.1.0](https://github.com/solid-memo/website/compare/v5.0.0...v5.1.0) (2026-10-21)

### Features

* **ui:** welcome a returning learner with their streak ([82b0b8f](https://github.com/solid-memo/website/commit/82b0b8f19124a8dda066eeda67e3a2ca3c65e49d)), closes [#213](https://github.com/solid-memo/website/issues/213)

## [5.0.0](https://github.com/solid-memo/website/compare/v4.2.0...v5.0.0) (2026-10-21)

### ⚠ BREAKING CHANGES

* **vocab:** the app writes preferences in format 6. An older
version of Solid Memo reads format-6 preferences without the palette
and the text size and refuses to save over them, so after this version
saves or updates an instance's preferences, a tab or device still on an
older version cannot save its preferences, its theme or "Not now" to
the invitation to FSRS-6 until it is reloaded.

### Features

* **ui:** add a Color-blind friendly palette ([70520b7](https://github.com/solid-memo/website/commit/70520b7080739f021670d2e843018e78c2ecf57f)), closes [#211](https://github.com/solid-memo/website/issues/211)
* **ui:** add a High contrast palette, kept on the device ([ecfa427](https://github.com/solid-memo/website/commit/ecfa42749c0f12e5294964394cc48dab64020292)), closes [#211](https://github.com/solid-memo/website/issues/211)
* **ui:** add a Parchment palette for low glare ([4e254ae](https://github.com/solid-memo/website/commit/4e254ae899a9dd930bb2b3582c4b07519e5c2536)), closes [#211](https://github.com/solid-memo/website/issues/211)
* **ui:** choose the colors and the text size in the preferences ([28982bf](https://github.com/solid-memo/website/commit/28982bffa74eda97b9d0bd3e207f64d5342c4746)), closes [#211](https://github.com/solid-memo/website/issues/211)
* **ui:** show the text at a larger size kept on the device ([48ed73c](https://github.com/solid-memo/website/commit/48ed73ca4018ef191a83a9b56072b5c862f54722)), closes [#211](https://github.com/solid-memo/website/issues/211)
* **vocab:** design a palette of one's own, kept in the pod ([ecdd5a4](https://github.com/solid-memo/website/commit/ecdd5a40c6c84ba1b20f8ed52e4eb1e31fa1c365)), closes [#rrggbb](https://github.com/solid-memo/website/issues/rrggbb) [#rrggbb](https://github.com/solid-memo/website/issues/rrggbb) [#211](https://github.com/solid-memo/website/issues/211)
* **vocab:** keep the palette and the text size in the pod's preferences ([d7e4071](https://github.com/solid-memo/website/commit/d7e4071e41d25ca57a2456e5af6258f0a3e0daea)), closes [#211](https://github.com/solid-memo/website/issues/211)

### Fixes

* **studio:** scale the panes' size limits with the root font size ([821ff3e](https://github.com/solid-memo/website/commit/821ff3ef89c152605a732812f90fa77933f3b3c3)), closes [#211](https://github.com/solid-memo/website/issues/211)
* **ui:** keep a later choice of colors over the read of an earlier one ([8d4dff2](https://github.com/solid-memo/website/commit/8d4dff2cc02c97510dc146844befedfeb905ff52)), closes [#211](https://github.com/solid-memo/website/issues/211)
* **ui:** keep fields and card tables within 320px at the largest text ([0ce902f](https://github.com/solid-memo/website/commit/0ce902f306d55cfcfe6c9e93357949ebbbf2678f)), closes [#211](https://github.com/solid-memo/website/issues/211)

## [4.2.0](https://github.com/solid-memo/website/compare/v4.1.3...v4.2.0) (2026-10-20)

### Features

* **ui:** shrink a card's question text as it gets longer ([31c5bfb](https://github.com/solid-memo/website/commit/31c5bfbae18630acc355092fe65e9269e1fae484)), closes [#209](https://github.com/solid-memo/website/issues/209)

## [4.1.3](https://github.com/solid-memo/website/compare/v4.1.2...v4.1.3) (2026-10-20)

### Fixes

* **web:** unregister the old journeys report's service workers ([786bdea](https://github.com/solid-memo/website/commit/786bdea71787fe07f5eb444a49a24934a09d5774))

## [4.1.2](https://github.com/solid-memo/website/compare/v4.1.1...v4.1.2) (2026-10-20)

### Fixes

* **ui:** take the landing page's logo back to the first step ([7ebfcca](https://github.com/solid-memo/website/commit/7ebfccacae755f59750f8cad1dc7ba74ce6d7d8d)), closes [#205](https://github.com/solid-memo/website/issues/205)

## [4.1.1](https://github.com/solid-memo/website/compare/v4.1.0...v4.1.1) (2026-10-20)

### Fixes

* **solid:** refuse unsafe pod writes in one fence ([38a0d12](https://github.com/solid-memo/website/commit/38a0d12ffa324282424617f80e423134c3fe3bfe))
* **solid:** use a catalog-named document only where it is the deck's own ([64b3269](https://github.com/solid-memo/website/commit/64b3269cd2a4354a46389a9834d5da2fe992f83d))

## [4.1.0](https://github.com/solid-memo/website/compare/v4.0.0...v4.1.0) (2026-10-19)

### Features

* **application:** read an instance as a graph ([90ec00c](https://github.com/solid-memo/website/commit/90ec00c48900dd21a712d8a7bb8bd3eb525c2908)), closes [#198](https://github.com/solid-memo/website/issues/198)
* **studio:** draw the instance's data as a graph ([ca238d3](https://github.com/solid-memo/website/commit/ca238d3388b556e56ecb40051e6c845355f76f9e)), closes [#198](https://github.com/solid-memo/website/issues/198)

## [4.0.0](https://github.com/solid-memo/website/compare/v3.13.0...v4.0.0) (2026-10-19)

### ⚠ BREAKING CHANGES

* the app writes preferences in format 5 and deck
schedules in format 2. An older version of Solid Memo reads format-5
preferences without the scheduler and refuses to save over them, so
after this version saves or updates an instance's preferences, a tab
or device still on an older version cannot save its preferences or
theme until it is reloaded. Such a tab also ignores the preferences'
scheduler and keeps scheduling and grading by SM-2 alone, which leaves
the FSRS-6 states it grades to be worked out again. It reads a
format-2 deck schedule as format 1, so while that schedule is fresh it
shows its counts (FSRS-6's due days when FSRS-6 is in use) as its own,
and it cannot write over it: its digest writes that hold one fail and
it reads that deck's documents again on each visit.

### Features

* **decks:** add a Swedish driving license B theory course ([503679d](https://github.com/solid-memo/website/commit/503679d482828e8bcda63de187d463a1976bbf50)), closes [#194](https://github.com/solid-memo/website/issues/194)
* **domain:** schedule with FSRS-6 ([5e68e46](https://github.com/solid-memo/website/commit/5e68e46eac08fb03607421c27535cd7f2bae0550)), closes [#191](https://github.com/solid-memo/website/issues/191)
* keep an FSRS-6 state beside each SM-2 state ([ed0b841](https://github.com/solid-memo/website/commit/ed0b84101969b3d38ce109b0f4afe4ece8b46cf8)), closes [#191](https://github.com/solid-memo/website/issues/191)
* name the scheduler in preferences and deck schedules ([3e5d1ff](https://github.com/solid-memo/website/commit/3e5d1ffd5bc6f747c58892981ae37461b736de02)), closes [#191](https://github.com/solid-memo/website/issues/191)
* **ns:** add FSRS-6 review states to vocabulary 1.21 ([75b6f17](https://github.com/solid-memo/website/commit/75b6f173ef544811bae87d3089c24c39707a2e82)), closes [#191](https://github.com/solid-memo/website/issues/191)
* recommend FSRS-6 and invite SM-2 learners to switch ([2494072](https://github.com/solid-memo/website/commit/24940724bbc0dcd0758a722cc9997eb8502ad077)), closes [#191](https://github.com/solid-memo/website/issues/191)
* **studio:** show a card's FSRS-6 memory in the inspector ([15b1ae4](https://github.com/solid-memo/website/commit/15b1ae49582d0caaad90bdc0e4a83e5bf979d3d6)), closes [#191](https://github.com/solid-memo/website/issues/191)
* switch the scheduler to FSRS-6 in the preferences ([4f3be7c](https://github.com/solid-memo/website/commit/4f3be7cf8bde8d0db05a00ded44e15df2c64d1d6)), closes [#191](https://github.com/solid-memo/website/issues/191)

## [3.13.0](https://github.com/solid-memo/website/compare/v3.12.0...v3.13.0) (2026-10-19)

### Features

* **decks:** add a deck of famous movie quotes ([4600719](https://github.com/solid-memo/website/commit/4600719e491ecd5f8cfea2cb91fda549d16f2cb0)), closes [#186](https://github.com/solid-memo/website/issues/186)

## [3.12.0](https://github.com/solid-memo/website/compare/v3.11.0...v3.12.0) (2026-10-18)

### Features

* **library:** ask every app language of a library deck's title, description and keywords ([5054f6b](https://github.com/solid-memo/website/commit/5054f6bd03a97654b9fdbb3b93009bff737b5571)), closes [#172](https://github.com/solid-memo/website/issues/172)

### Fixes

* **ci:** keep step outputs out of scripts and Pages rights in their jobs ([c443861](https://github.com/solid-memo/website/commit/c44386186575db49b7a40476ce860852b8d43837)), closes [#170](https://github.com/solid-memo/website/issues/170) [#170](https://github.com/solid-memo/website/issues/170)
* **solid:** bring outdated deck entries up through upgradeDeck ([57d3960](https://github.com/solid-memo/website/commit/57d3960bd04cf681b706fa82506331ea7eef06ab)), closes [#168](https://github.com/solid-memo/website/issues/168)
* **studio:** keep what has the focus in a table clear of what sticks ([3a96613](https://github.com/solid-memo/website/commit/3a96613bf75b6e894613f664ba1e853717efe5b8)), closes [#169](https://github.com/solid-memo/website/issues/169)
* **studio:** mark the languages in the names of cells edited in place ([b10a4f7](https://github.com/solid-memo/website/commit/b10a4f76458b6ae0a04bcf694552abcfabf59d9f)), closes [#169](https://github.com/solid-memo/website/issues/169)

## [3.11.0](https://github.com/solid-memo/website/compare/v3.10.1...v3.11.0) (2026-10-18)

### Features

* **studio:** write a release's contact from the release screen ([711a5d1](https://github.com/solid-memo/website/commit/711a5d18e031f25ec53068d32577dd6bf6901481)), closes [#166](https://github.com/solid-memo/website/issues/166)

### Fixes

* **studio:** flag a missing library contact and any email in the library check ([ca7e48e](https://github.com/solid-memo/website/commit/ca7e48e7bc4ffcf08f9c6d58c0fcb8b676b73b53)), closes [#166](https://github.com/solid-memo/website/issues/166)

## [3.10.1](https://github.com/solid-memo/website/compare/v3.10.0...v3.10.1) (2026-10-17)

### Fixes

* **studio:** mark a card side's cell field with the side's language ([9a66983](https://github.com/solid-memo/website/commit/9a669832cf2d8aee90a53c237167482a23dcbd17)), closes [#149](https://github.com/solid-memo/website/issues/149)
* **ui:** give the small targets axe finds 24px of room ([c674c53](https://github.com/solid-memo/website/commit/c674c53a0132eeeb4463c9e45f455cfe99d9e731)), closes [#149](https://github.com/solid-memo/website/issues/149)

## [3.10.0](https://github.com/solid-memo/website/compare/v3.9.0...v3.10.0) (2026-10-17)

### Features

* **domain:** write an error's details and report link without addresses ([3c259d1](https://github.com/solid-memo/website/commit/3c259d1e1a0406cfcf8a4b4a232340e3e7991873)), closes [#147](https://github.com/solid-memo/website/issues/147)
* **ui:** show a screen to act on when a render error breaks the app ([bb970a6](https://github.com/solid-memo/website/commit/bb970a68034cc326e87a0c1117018188271ebde0)), closes [#147](https://github.com/solid-memo/website/issues/147)

## [3.9.0](https://github.com/solid-memo/website/compare/v3.8.0...v3.9.0) (2026-10-17)

### Features

* **ui:** show under each grade the interval it gives ([0693270](https://github.com/solid-memo/website/commit/0693270fea5c25048ffc5582244698d57c6f0c33)), closes [#145](https://github.com/solid-memo/website/issues/145)
* **ui:** undo the last answer in a study session ([01b8a1d](https://github.com/solid-memo/website/commit/01b8a1d8f373fd96a4418e36e36a836760267ea0)), closes [#145](https://github.com/solid-memo/website/issues/145)

## [3.8.0](https://github.com/solid-memo/website/compare/v3.7.1...v3.8.0) (2026-10-17)

### Features

* **ui:** copy a library deck's link from its page ([7361c48](https://github.com/solid-memo/website/commit/7361c48ccb37ee285572a9765c52adc30227331f)), closes [#142](https://github.com/solid-memo/website/issues/142)
* **ui:** link the About page from the footer ([aaac736](https://github.com/solid-memo/website/commit/aaac736bb73da56dcedecb048b4ed16a876c00f3)), closes [#142](https://github.com/solid-memo/website/issues/142)
* **ui:** open a library deck from a link that names no instance ([8795e94](https://github.com/solid-memo/website/commit/8795e94e28704f49fd0c4335f63949ed1fa4b970)), closes [#142](https://github.com/solid-memo/website/issues/142)
* **web:** give the About page a link preview of its own ([7655e47](https://github.com/solid-memo/website/commit/7655e4766f9515c704a7f58755429fd091a71629)), closes [#142](https://github.com/solid-memo/website/issues/142)
* **web:** show the app in screenshots, and invite a try in its preview ([350ee21](https://github.com/solid-memo/website/commit/350ee21a1b79b0ed4c74ae6e7abfbed2d216e5b4)), closes [#142](https://github.com/solid-memo/website/issues/142)

## [3.7.1](https://github.com/solid-memo/website/compare/v3.7.0...v3.7.1) (2026-10-17)

### Performance Improvements

* grade a card without reading its state and the preferences first ([7f148e5](https://github.com/solid-memo/website/commit/7f148e5f66edc3cd145a0b248f683331abf41f40)), closes [#146](https://github.com/solid-memo/website/issues/146)
* **solid:** keep what a write leaves at the version the pod answers with ([6b625ec](https://github.com/solid-memo/website/commit/6b625ec5aa90a6f98f4a0c39a5adc75d6bb2ca1e)), closes [#146](https://github.com/solid-memo/website/issues/146)
* **ui:** read the library's index once a page for the deck list ([d891c31](https://github.com/solid-memo/website/commit/d891c31490c06b4e8a9ca1619fd04d8ced04773c)), closes [#146](https://github.com/solid-memo/website/issues/146)

## [3.7.0](https://github.com/solid-memo/website/compare/v3.6.1...v3.7.0) (2026-10-17)

### Features

* **ui:** report a mistake in a card from where it is seen ([0c14836](https://github.com/solid-memo/website/commit/0c148368965d56bd4f6ef1165b669d61352e9df6)), closes [#144](https://github.com/solid-memo/website/issues/144)

## [3.6.1](https://github.com/solid-memo/website/compare/v3.6.0...v3.6.1) (2026-10-17)

### Fixes

* **application:** keep the note of a cut-off guest move on a failed retry ([d2a1f68](https://github.com/solid-memo/website/commit/d2a1f685f1e8f41b887e3f94fab4e0386c2691b9)), closes [#140](https://github.com/solid-memo/website/issues/140)
* **ui:** offer a cut-off guest move's copy for removal when logged in ([301301b](https://github.com/solid-memo/website/commit/301301bc443d6d929d264f4f1453656e01499dd2)), closes [#140](https://github.com/solid-memo/website/issues/140)
* **ui:** say a library update finished after the deck page reloads it ([46cd821](https://github.com/solid-memo/website/commit/46cd821beb0f5e6dcbd783b466f410aec456de1c)), closes [#140](https://github.com/solid-memo/website/issues/140) [#140](https://github.com/solid-memo/website/issues/140)
* **ui:** say the statistics begin anew once a reset empties the log ([7efaad0](https://github.com/solid-memo/website/commit/7efaad048a9263b82a2d4c8098d6c748d7456c81)), closes [#140](https://github.com/solid-memo/website/issues/140)

## [3.6.0](https://github.com/solid-memo/website/compare/v3.5.0...v3.6.0) (2026-10-17)

### Features

* **decks:** stop presenting foundation reviews as current ([7b1708e](https://github.com/solid-memo/website/commit/7b1708e1f8dd0b56cfbe9d572b38ffa502646a7b)), closes [#136](https://github.com/solid-memo/website/issues/136)

## [3.5.0](https://github.com/solid-memo/website/compare/v3.4.0...v3.5.0) (2026-10-17)

### Features

* **docs:** list every page of the docs on each page, from an index in Turtle ([9006825](https://github.com/solid-memo/website/commit/9006825a1095847a49bea72822dde067f44c46bb)), closes [#134](https://github.com/solid-memo/website/issues/134)

## [3.4.0](https://github.com/solid-memo/website/compare/v3.3.0...v3.4.0) (2026-10-16)

### Features

* **decks:** learn Korean from dialogues around food ([c2a179c](https://github.com/solid-memo/website/commit/c2a179cf201c3d1d1af0407de8b43580762a9442)), closes [#132](https://github.com/solid-memo/website/issues/132)

## [3.3.0](https://github.com/solid-memo/website/compare/v3.2.0...v3.3.0) (2026-10-16)

### Features

* **ui:** link the docs from the footer ([939fc6f](https://github.com/solid-memo/website/commit/939fc6fae0ca39e2933905cda2237f065afb0568)), closes [#112](https://github.com/solid-memo/website/issues/112)
* **web:** generate the sitemap and robots.txt from CNAME ([9e09627](https://github.com/solid-memo/website/commit/9e0962763f8ccf3a8a8f43782669f1e92dfc6515)), closes [#112](https://github.com/solid-memo/website/issues/112)
* **web:** link the docs from the About page, the page without script and publiccode.yml ([d9c3a6e](https://github.com/solid-memo/website/commit/d9c3a6edcb3d2171ce1a1de8979dee03b49d5f40)), closes [#112](https://github.com/solid-memo/website/issues/112)
* **web:** publish the docs at /docs/ with every release, drawn in Chromium ([81259e1](https://github.com/solid-memo/website/commit/81259e13f3f85768c8b27b446fe82700e23c3635)), closes [#112](https://github.com/solid-memo/website/issues/112)

## [3.2.0](https://github.com/solid-memo/website/compare/v3.1.0...v3.2.0) (2026-10-16)

### Features

* **decks:** learn everyday Korean phrases ([8ed97d8](https://github.com/solid-memo/website/commit/8ed97d82c241799545f6bc1e0139c2a5c276b755)), closes [#122](https://github.com/solid-memo/website/issues/122)

## [3.1.0](https://github.com/solid-memo/website/compare/v3.0.0...v3.1.0) (2026-10-16)

### Features

* **ui:** join a text field and its language picker in one box ([8900820](https://github.com/solid-memo/website/commit/8900820e8bd34f719877a0a8b1c86b1c53d8e21c)), closes [#117](https://github.com/solid-memo/website/issues/117)

## [3.0.0](https://github.com/solid-memo/website/compare/v2.3.0...v3.0.0) (2026-10-16)

### ⚠ BREAKING CHANGES

* **ns:** the app writes cards in card format 6. An older
version of Solid Memo reads a format-6 card without its front label
and refuses to save over it, so after this version updates a pod, a
tab or device still on an older version cannot edit those cards until
it is reloaded. A library release with front labels needs this version
to be imported.

### Features

* **decks:** label what each capitals card asks ([b83227c](https://github.com/solid-memo/website/commit/b83227c14f1e524fb1b8ff4b2d8d8d57bed8db55)), closes [#115](https://github.com/solid-memo/website/issues/115)
* **ns:** label a card's front, in card format 6 ([6e787f3](https://github.com/solid-memo/website/commit/6e787f3fd670d3f24438a09702f5d7175b74e093)), closes [#115](https://github.com/solid-memo/website/issues/115)
* **ui:** mark decks with a newer library release on the deck list ([6c97668](https://github.com/solid-memo/website/commit/6c9766848f64abfcbe65b9fc8a0c94a11ebd78b9)), closes [#118](https://github.com/solid-memo/website/issues/118)

## [2.3.0](https://github.com/solid-memo/website/compare/v2.2.0...v2.3.0) (2026-10-16)

### Features

* **decks:** say how each HTTP status is used in practice ([dba89b1](https://github.com/solid-memo/website/commit/dba89b19d4687f3f53a6c4c895d956392ee2be95)), closes [#114](https://github.com/solid-memo/website/issues/114)

## [2.2.0](https://github.com/solid-memo/website/compare/v2.1.2...v2.2.0) (2026-10-16)

### Features

* **ui:** link to Discussions from the footer ([2b117ec](https://github.com/solid-memo/website/commit/2b117ecee7c547150ec512befd6d35976a79c2e6)), closes [#107](https://github.com/solid-memo/website/issues/107)

## [2.1.2](https://github.com/solid-memo/website/compare/v2.1.1...v2.1.2) (2026-10-16)

### Fixes

* **studio:** keep hidden text inside the panes that scroll ([485ba46](https://github.com/solid-memo/website/commit/485ba46443e52076b7c6fa7a4446293561d44c7f)), closes [#110](https://github.com/solid-memo/website/issues/110)

## [2.1.1](https://github.com/solid-memo/website/compare/v2.1.0...v2.1.1) (2026-10-16)

### Fixes

* **domain:** find the guest's pod in a text by the origin its URLs parse to ([01e9fb6](https://github.com/solid-memo/website/commit/01e9fb6e82e3413fdb61c57791deb6e2d7ddf6e8)), closes [#102](https://github.com/solid-memo/website/issues/102)

## [2.1.0](https://github.com/solid-memo/website/compare/v2.0.1...v2.1.0) (2026-10-15)

### Features

* **ui:** link to the changelog from the footer ([1ba50c8](https://github.com/solid-memo/website/commit/1ba50c8bd13a896e6a14e9be1939a5e314d1dc40)), closes [#88](https://github.com/solid-memo/website/issues/88)

## [2.0.1](https://github.com/solid-memo/website/compare/v2.0.0...v2.0.1) (2026-10-15)

### Fixes

* **release:** count only a BREAKING CHANGE: footer as written; 2.0.0 broke nothing ([41444fc](https://github.com/solid-memo/website/commit/41444fc3fbaf4d997a163020f536c2d430c8b5e7)), closes [#84](https://github.com/solid-memo/website/issues/84)

## [2.0.0](https://github.com/solid-memo/website/compare/v1.2.0...v2.0.0) (2026-10-15)

### ⚠ BREAKING CHANGES

* **releasing:** of the app. One rule, with no judgment of what an older
reader loses, can be checked, and every shape edited in place so far was
edited before 1.0.0.

### Documentation

* **releasing:** declare the public API that the version promises ([4e18c22](https://github.com/solid-memo/website/commit/4e18c227f36dc4f33d37c8b3a29d0e38b21d5af7)), closes [#72](https://github.com/solid-memo/website/issues/72)

## [1.2.0](https://github.com/solid-memo/website/compare/v1.1.0...v1.2.0) (2026-10-15)

### Features

* **studio:** edit a release's themes on the release screen ([f95c429](https://github.com/solid-memo/website/commit/f95c429d8076c25a0b3194f51ec0eb3906bcf489)), closes [#69](https://github.com/solid-memo/website/issues/69)
* **studio:** group a release's themes, and nest narrower topics ([fb9501f](https://github.com/solid-memo/website/commit/fb9501fd36359e14589f0e43870daa98c9243229)), closes [#69](https://github.com/solid-memo/website/issues/69)

### Fixes

* **domain:** start every new draft about education (EDUC) ([19617f4](https://github.com/solid-memo/website/commit/19617f428c5254792837f84385366137db2c331d)), closes [#69](https://github.com/solid-memo/website/issues/69)

## [1.1.0](https://github.com/solid-memo/website/compare/v1.0.1...v1.1.0) (2026-10-14)

### Features

* **decks:** learn everyday Arabic phrases with Basic Arabic ([e04f2f8](https://github.com/solid-memo/website/commit/e04f2f82abf5a75fceff1cea249ede41d7cb314a))
* **decks:** study the 1000 most common Arabic nouns ([95ae21e](https://github.com/solid-memo/website/commit/95ae21e319dee25ec3b3602fdc8ba624771d6e8b))
* **decks:** study the 300 most common Arabic adjectives ([2fda847](https://github.com/solid-memo/website/commit/2fda847d2de339fce023c6d028f1b1a3eefcccdd))
* **decks:** study the 500 most common Arabic verbs ([edd8d2c](https://github.com/solid-memo/website/commit/edd8d2c2007656e4f6d413429533a3a8aa11ec64))
* describe Arabic as a language and a topic ([94c74e2](https://github.com/solid-memo/website/commit/94c74e21cfb82ac6fb6c1edf03e27f31a5b7ce6e))
* find Arabic words with or without their vowel marks ([ed017e1](https://github.com/solid-memo/website/commit/ed017e10ada11d546a710feacdbb8ea3733527fa))
* show Arabic and other right-to-left text in its own direction ([ab40317](https://github.com/solid-memo/website/commit/ab403171c45c4c5f259ee497ecd5a518a8092e0e))

## [1.0.1](https://github.com/solid-memo/website/compare/v1.0.0...v1.0.1) (2026-10-14)

### Fixes

* keep the last edit's deck arrangement over a read still in flight ([ec57855](https://github.com/solid-memo/website/commit/ec57855c47b278f33bd775a80cfb558137c37409))

## 1.0.0 (2026-10-13)

### Features

* declare Solid Memo stable, from its first version, 1.0.0 ([282574d](https://github.com/solid-memo/website/commit/282574d234cccc8221bd648c5e4c9eb7f94c5c28))

<!-- markdownlint-enable -->
<!-- cspell:enable -->

## What the first version contains

Version 1.0.0 is the first version released, and the first stable one.
Its entry above, which semantic-release writes when it releases the
version, lists only the changes whose commits follow Conventional
Commits, a small part of it: most of the app was built before. This is
all that it contains.

### Added

- **Study.** Flashcards scheduled by SM-2, the spaced-repetition method
  that shows a card again just before it would be forgotten
  ([docs/srs.md](docs/srs.md)). A deck is studied one way or both ways,
  at a pace of new cards a day that each deck can set. A card's side
  may be text, a picture or both, with a note under each side and a
  label above the back. The day's study is celebrated, with its streak.
- **Your data in your pod.** Decks, cards, review states, preferences
  and the answer log are RDF documents in the user's own
  [Solid](https://solidproject.org/) pod, found again through the type
  index ([docs/data-model.md](docs/data-model.md)). Sign-in with
  Solid-OIDC against any Solid identity provider
  ([docs/authentication.md](docs/authentication.md)), and help for a
  newcomer to get a pod ([docs/onboarding.md](docs/onboarding.md)).
- **Guest mode.** Trying the app before signing in, in a pod kept in the
  browser, and keeping that study when a real pod is connected later
  ([docs/guest-mode.md](docs/guest-mode.md)).
- **The deck library.** About a hundred ready-made decks, described with
  DCAT and published with the site, each with its own license and its
  sources; previews of a library deck and its cards; upgrades of a copy
  when its deck has a new version
  ([docs/deck-library.md](docs/deck-library.md)).
- **Courses.** Library decks with chapters of theory and multiple-choice
  questions, whose cards join the learner's deck as they are answered;
  a course for newcomers offered on an empty deck list, and the courses
  to go on with above it ([docs/courses.md](docs/courses.md)).
- **Markdown** in cards and courses, shown safely whatever the data
  holds ([docs/markdown.md](docs/markdown.md)).
- **Organizing decks** into named groups that nest.
- **Statistics** of the study, read from the answer log, over the last
  30 days, 3 months, 12 months or all time, in tabs: how the answers
  went and what each day held; recall week by week, by interval and by
  how late a review was, counting only real reviews; how long was
  studied and at what hours; where the cards stand and what is coming;
  each course's chapters done; the hardest cards and the leeches; and
  every answer a card was given. The charts can be stepped through
  with the keyboard, and the answers saved as a CSV file
  ([docs/statistics.md](docs/statistics.md)).
- **Answer times.** Each answer records how long recalling and grading
  took, the day it was due and the device's offset from UTC, kept with
  the answer log in the pod (vocabulary 1.19,
  [docs/privacy.md](docs/privacy.md#in-your-pod)).
- **Files.** Saving a deck as a Turtle or JSON-LD file and opening one,
  and importing a deck or course from the URL of its release.
- **Solid Memo Studio**, a second app at `#/studio` for managing decks
  and cards in bulk, and for writing decks and courses as drafts,
  checking, trying and publishing them as releases
  ([docs/studio.md](docs/studio.md)).
- **Data checks.** Every document checked against its SHACL shapes and
  DCAT-AP in the browser; data that fails is set aside, not lost
  ([docs/validation.md](docs/validation.md)).
- **Format versions and migrations.** Every subject the app writes
  carries its format version, and the app brings older data up to the
  format it writes, in place, keeping every URL
  ([docs/migrations.md](docs/migrations.md)).
- **Six languages.** English, Swedish, Korean, German, Spanish and
  French, and deck and card text shown in the reader's languages
  ([docs/i18n.md](docs/i18n.md)).
- **Accessibility.** Keyboard and screen-reader use; light and dark
  themes ([docs/theme.md](docs/theme.md)); every view a URL that can
  be bookmarked and shared
  ([docs/routing.md](docs/routing.md)).
- **Open data.** The vocabulary and the shapes are published at
  `https://solid-memo.com/ns/`, so other apps can read and write the
  same data ([docs/vocab.md](docs/vocab.md),
  [docs/shapes.md](docs/shapes.md)).
- **Running your own copy.** The app's name, its repository and the pod
  providers offered at sign-up are set by configuration
  ([docs/configuration.md](docs/configuration.md),
  [docs/reuse.md](docs/reuse.md)), and every screen links to the source
  code, the commit and the issue tracker.
- **An About page** at `/about/`, in plain HTML that search engines and
  browsers without script can read, saying what Solid Memo is for
  learners, deck authors, technologists and decision makers
  ([docs/deployment.md](docs/deployment.md)).
- **Guides for learners**: studying, statistics and the library
  ([docs/user-guide.md](docs/user-guide.md),
  [docs/statistics.md](docs/statistics.md),
  [docs/browsing.md](docs/browsing.md)).
- **A project contact in decks.** New deck versions name the issue
  tracker as their contact point, not an email address
  ([docs/deck-library.md](docs/deck-library.md#contact)).
- **License headers.** Every file carries a machine-readable license, as
  [REUSE](https://reuse.software/) asks
  ([docs/style.md](docs/style.md#licenses)).
- **Tests.** Unit tests at 100% coverage per package, end-to-end tests
  against several Solid servers, and user journeys in a browser
  ([docs/testing.md](docs/testing.md)).
