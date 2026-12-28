// SPDX-FileCopyrightText: 2026 Anton Wiklund and Solid Memo contributors
//
// SPDX-License-Identifier: MIT

import type { Page } from "@playwright/test";

/**
 * Documents a journey writes to a pod itself, with plain requests, as
 * Solid Memo would have written them, and answers of the server a
 * journey changes: what pod-safety.journey.ts and the errors tour
 * (tour-errors.journey.ts) set up the app to meet, and the documents an
 * older version of Solid Memo left, which format-update.journey.ts and
 * the learner's tour (tour-learner.journey.ts) have the app update.
 */

export const SM = "https://solid-memo.com/ns/vocab/v1.ttl#";
export const PREFIXES = `@prefix sm: <${SM}> .
@prefix dcterms: <http://purl.org/dc/terms/> .
@prefix dcat: <http://www.w3.org/ns/dcat#> .
@prefix foaf: <http://xmlns.com/foaf/0.1/> .
@prefix schema: <https://schema.org/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
@prefix acl: <http://www.w3.org/ns/auth/acl#> .
`;
export const CREATED = `"2026-10-01T00:00:00.000Z"^^xsd:dateTime`;

/** Whoever writes the documents: a user of the Solid server, or another app. */
export interface Writer {
  /** Writes the document at `url`, made or replaced. */
  put(url: string, body: string, contentType: string): Promise<void>;
}

/** The instance's `meta.ttl`, as Solid Memo writes it. */
export function metaOf(name: string): string {
  return `${PREFIXES}<#it> a sm:Instance ; dcterms:title "${name}" ; dcterms:created ${CREATED} ; sm:formatVersion 2 .`;
}

/**
 * The instance's `meta.ttl` as an older version of Solid Memo wrote it:
 * no format version, which is instance format 1.
 */
export function olderMetaOf(name: string): string {
  return `${PREFIXES}<#it> a sm:Instance ; dcterms:title "${name}" ; dcterms:created ${CREATED} .`;
}

/** What writeOlderInstance wrote, by document. */
export interface OlderInstance {
  meta: string;
  preferences: string;
  catalog: string;
  capitalsCards: string;
  capitalsReviews: string;
  planetsCards: string;
  planetsReviews: string;
}

/**
 * The UTC day `offset` days from today, `YYYY-MM-DD`. A journey takes
 * days at least 5 away from today: the browser's time zone and the study
 * day's turn at 4 a.m. then never move one across today.
 */
function day(offset: number): string {
  return new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
}

/**
 * The instance at `instance` as an older version of Solid Memo left it,
 * written over its documents, as the pod tests seed it
 * (e2e/pod/src/instanceUpdate.integration.test.ts): a record of format 1,
 * preferences of format 1, a catalog with no catalog in it, holding two
 * decks of format 2, `capitals` studied front to back and `planets` back
 * to front. The capitals' cards are of format 1 or state none, one with
 * a triple of another app's, and two of them have review states of
 * format 1, one due today and one not; the third is new. The planets'
 * one card is new. Its text is ASCII, as the pod tests' is.
 */
export async function writeOlderInstance(
  writer: Writer,
  instance: string,
  {
    name,
    capitals,
    planets,
    runId,
  }: { name: string; capitals: string; planets: string; runId: string },
): Promise<OlderInstance> {
  const documents: OlderInstance = {
    meta: `${instance}meta.ttl`,
    preferences: `${instance}preferences.ttl`,
    catalog: `${instance}catalog.ttl`,
    capitalsCards: `${instance}decks/deck-a.ttl`,
    capitalsReviews: `${instance}reviews/deck-a.ttl`,
    planetsCards: `${instance}decks/deck-b.ttl`,
    planetsReviews: `${instance}reviews/deck-b.ttl`,
  };
  const at = (offset: number) => `"${day(offset)}T10:00:00Z"^^xsd:dateTime`;
  const bodies: Record<keyof OlderInstance, string> = {
    meta: olderMetaOf(name),
    preferences: `${PREFIXES}<#it> a sm:Preferences ; sm:newCardsPerDay 20 ; sm:maxReviewsPerDay 200 ; sm:dayBoundaryHour 4 .`,
    catalog: `${PREFIXES}<#deck-a> a sm:Deck ; dcterms:title "${capitals}" ; sm:formatVersion 2 ;
  sm:direction "front-to-back" ;
  sm:cardsDocument <${documents.capitalsCards}> ; sm:reviewsDocument <${documents.capitalsReviews}> .
<#deck-b> a sm:Deck ; dcterms:title "${planets}" ; sm:formatVersion 2 ;
  sm:direction "back-to-front" ;
  sm:cardsDocument <${documents.planetsCards}> ; sm:reviewsDocument <${documents.planetsReviews}> .`,
    capitalsCards: `${PREFIXES}<#se> a sm:Card ; sm:front "Sweden ${runId}" ; sm:back "Stockholm" ;
  <https://other-app.example/ns#note> "kept by another app" .
<#no> a sm:Card ; sm:front "Norway ${runId}" ; sm:back "Oslo" ; sm:formatVersion 1 ; dcterms:created ${CREATED} .
<#fi> a sm:Card ; sm:front "Finland ${runId}" ; sm:back "Helsinki" ; sm:formatVersion 1 .`,
    capitalsReviews: `${PREFIXES}<#se> a sm:ReviewState ; sm:easeFactor 2.5 ; sm:intervalDays 6 ; sm:repetitions 2 ;
  sm:due "${day(-5)}" ; sm:firstReviewedAt ${at(-20)} ; sm:lastReviewedAt ${at(-11)} .
<#no> a sm:ReviewState ; sm:easeFactor 2.6 ; sm:intervalDays 30 ; sm:repetitions 3 ;
  sm:due "${day(25)}" ; sm:firstReviewedAt ${at(-40)} ; sm:lastReviewedAt ${at(-5)} .`,
    planetsCards: `${PREFIXES}<#mars> a sm:Card ; sm:front "Mars ${runId}" ; sm:back "Red planet ${runId}" .`,
    planetsReviews: PREFIXES,
  };
  for (const key of Object.keys(documents) as (keyof OlderInstance)[])
    await writer.put(documents[key], bodies[key], "text/turtle");
  return documents;
}

export interface DeckEntry {
  id: string;
  title: string;
  cards: string;
  reviews: string;
}

/** A `catalog.ttl` of decks (their documents named as given) and drafts, as Solid Memo writes one. */
export function catalogOf(
  name: string,
  publisher: string,
  decks: readonly DeckEntry[],
  drafts: readonly string[] = [],
): string {
  const links = [
    ...decks.map((deck) => `dcat:dataset <#${deck.id}>`),
    ...drafts.map((draft) => `sm:releaseDraft <${draft}>`),
  ];
  const entries = decks.map(
    (deck) => `<#${deck.id}> a sm:Deck, dcat:Dataset ;
  dcterms:title "${deck.title}"@en ; dcterms:description "Flashcards: ${deck.title}."@en ;
  sm:formatVersion 6 ; dcterms:created ${CREATED} ; sm:studyDirection sm:frontToBack ;
  dcat:distribution <#${deck.id}-cards> ;
  sm:cardsDocument <${deck.cards}> ; sm:reviewsDocument <${deck.reviews}> .
<#${deck.id}-cards> a dcat:Distribution ; sm:formatVersion 1 ; dcat:accessURL <${deck.cards}> ;
  dcat:mediaType <https://www.iana.org/assignments/media-types/text/turtle> .`,
  );
  return `${PREFIXES}<#catalog> a dcat:Catalog ; dcterms:title "${name}" ;
  dcterms:description "Flashcard decks of the Solid Memo instance ${name}." ;
  dcterms:publisher <${publisher}> ;
  dcat:themeTaxonomy <https://solid-memo.com/ns/vocab/topics.ttl>, <http://publications.europa.eu/resource/authority/data-theme> ;
  sm:formatVersion 1${links.map((link) => ` ;\n  ${link}`).join("")} .
<${publisher}> a foaf:Agent ; sm:formatVersion 1 ; foaf:name "${publisher}" .
${entries.join("\n")}
`;
}

/** A draft's `release.ttl`, a blank course, as Solid Memo writes one. */
function draftRelease(title: string): string {
  return `${PREFIXES}<> a sm:Deck, dcat:Dataset, schema:Course ; dcterms:title "${title}"@en ;
  dcterms:created ${CREATED} ; sm:studyDirection sm:frontToBack ;
  dcat:theme <http://publications.europa.eu/resource/authority/data-theme/EDUC> ;
  dcat:version "1" ; dcat:inSeries <#series> ; dcat:isVersionOf <#series> ;
  dcat:distribution <#turtle> ; sm:formatVersion 1 .
<#turtle> a dcat:Distribution ; dcat:accessURL <> ; dcat:downloadURL <> ;
  dcat:mediaType <https://www.iana.org/assignments/media-types/text/turtle> ;
  dcterms:format <http://publications.europa.eu/resource/authority/file-type/RDF_TURTLE> ;
  sm:formatVersion 1 .
`;
}

/**
 * A draft, a course titled `title`, its `release.ttl` at `draft`, whose
 * chapter has an id no draft can have: one a chapter's document would
 * be named after outside the draft's folder, at `elsewhere`. The id.
 */
export async function writeDraftWithUnsupportedChapter(
  writer: Writer,
  draft: string,
  title: string,
  elsewhere: string,
): Promise<string> {
  const folder = draft.slice(0, draft.lastIndexOf("/") + 1);
  const steps = new URL(`${folder}chapter-a/`).pathname.split("/").length - 2;
  const id = `a/${"../".repeat(steps)}${new URL(elsewhere).pathname.slice(1)}`;
  await writer.put(draft, draftRelease(title), "text/turtle");
  await writer.put(
    `${folder}chapter-ch-pods.ttl`,
    `${PREFIXES}<#${id}> a sm:Chapter, schema:Syllabus ; dcterms:title "Pods"@en ;
  schema:isPartOf <release.ttl> ; schema:position 0 ; sm:formatVersion 1 .`,
    "text/turtle",
  );
  return id;
}

/**
 * Has the server name `accessControl` as the access control of every
 * release in a releases folder (its `Link: <…>; rel="acl"`), on reads:
 * an address elsewhere in the user's pod. How many answers named it.
 */
export async function nameAccessControl(
  page: Page,
  accessControl: string,
): Promise<{ count: number }> {
  const named = { count: 0 };
  await page.route(/\/releases\/[^/]+\/v\d+\.ttl$/, async (route) => {
    if (!["GET", "HEAD"].includes(route.request().method())) return route.fallback();
    const response = await route.fetch();
    const headers = response.headers();
    const link = headers.link ?? "";
    headers.link = link.replace(/<[^>]*>;\s*rel="acl"/, `<${accessControl}>; rel="acl"`);
    if (headers.link !== link) named.count += 1;
    await route.fulfill({ response, headers });
  });
  return named;
}

/** What reads the pod's documents as N-Triples and lists its containers: the other app (harness/otherApp.ts). */
export interface Reader {
  triples(url: string): Promise<string[] | null>;
  contents(container: string): Promise<string[]>;
}

/**
 * The month two before this one, `YYYY-MM`, by UTC: no study day the
 * journey has, in any time zone, is in it, so the app has no answer log
 * document of it, and it is well within the 12 months the leeches are
 * counted over (docs/srs.md, Cramming the leeches).
 */
function earlierMonth(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1))
    .toISOString()
    .slice(0, 7);
}

/**
 * Makes leeches of the cards whose fronts (in English) are `fronts`, in
 * the instance at `instance`: writes, as `writer`, an answer log document
 * of a month two back (earlierMonth) with `lapses` forgotten reviews of
 * each, on that many study days, every other one, so they make no
 * streak, each graded 1 after an interval of a day. A leech is a card
 * forgotten 4 times or more in its reviews (LEECH_LAPSES), which a
 * journey's few hours of time zones can't give; this writes the reviews
 * of earlier days, as the app would have logged them
 * (docs/data-model.md, The answer log). Each card must have been answered
 * already, so the log names it, its deck and the direction it is studied
 * in. Their answer log document, with the answers it holds.
 */
export async function writeEarlierLapses(
  writer: Writer & Reader,
  instance: string,
  fronts: readonly string[],
  lapses = 4,
): Promise<{ document: string; answers: number }> {
  const history = `${instance}history/`;
  const logged = (
    await Promise.all((await writer.contents(history)).map((month) => writer.triples(month)))
  ).flatMap((lines) => lines ?? []);
  const answered = (predicate: string) =>
    new Map(
      logged
        .filter((line) => line.includes(` <${SM}${predicate}> `))
        .map((line) => [line.slice(1, line.indexOf(">")), line.split(" ")[2]!] as const),
    );
  const cardOf = answered("answeredCard");
  const deckOf = answered("answeredDeck");
  const directionOf = answered("answeredDirection");
  const cardDocuments = [
    ...new Set([...cardOf.values()].map((card) => card.slice(1, card.indexOf("#")))),
  ];
  const cardLines = (
    await Promise.all(cardDocuments.map((document) => writer.triples(document)))
  ).flatMap((lines) => lines ?? []);
  const month = earlierMonth();
  const document = `${history}${month}.ttl`;
  const answers = fronts.flatMap((front, at) => {
    // The front as a literal, in whatever language it is tagged with, or none.
    const said = ` <${SM}front> ${JSON.stringify(front)}`;
    const line = cardLines.find((one) => one.includes(`${said}@`) || one.endsWith(`${said} .`));
    if (line === undefined) throw new Error(`No card has the front ${front}.`);
    const card = line.slice(0, line.indexOf(">") + 1);
    const answer = [...cardOf].find(([, of]) => of === card)?.[0];
    if (answer === undefined) throw new Error(`The answer log names no answer to ${front}.`);
    const deck = deckOf.get(answer);
    const direction = directionOf.get(answer);
    return Array.from({ length: lapses }, (_, lapse) => {
      const day = `${month}-${String(10 + 2 * lapse).padStart(2, "0")}`;
      return `<#answer-earlier-${at}-${lapse}> a sm:Answer ;
  sm:answeredDeck ${deck} ;
  sm:answeredCard ${card} ;
  sm:answeredDirection ${direction} ;
  sm:grade 1 ;
  sm:answeredAt "${day}T12:00:00.000Z"^^xsd:dateTime ;
  sm:answeredOn "${day}" ;
  sm:priorIntervalDays 1 ;
  sm:nextIntervalDays 1 .`;
    });
  });
  await writer.put(document, `${PREFIXES}\n${answers.join("\n\n")}\n`, "text/turtle");
  return { document, answers: answers.length };
}
