import type { BattleSource, Genre } from "@songbattle/contracts";
import { poolKeyPrefix } from "../database/playlist-cache.js";
import { shuffle } from "../domain/shuffle.js";

export interface PoolQuery {
  query: string;
  yearRange?: string;
  pages: number;
  /** Keep only recordings registered in these countries (from the ISRC). */
  isrcCountries?: readonly string[];
}

/** Spotify returns at most 1000 results per search, 50 to a page. */
const maximumPages = 20;

const filterQuery = (query: string): PoolQuery => ({
  query,
  pages: maximumPages,
});

// Spotify has no filter for German music, so several searches that lean German
// are combined and narrowed to German, Austrian and Swiss recordings.
const germanSpeaking = (...queries: string[]): PoolQuery[] =>
  queries.map((query) => ({
    ...filterQuery(query),
    isrcCountries: ["DE", "AT", "CH"],
  }));

const germanQueries = germanSpeaking(
  "genre:pop german",
  "genre:rock german",
  "genre:pop ich",
  "genre:rock ich",
  "genre:pop du",
  "german pop",
  "german rock",
  "deutsch",
);

// Each common word finds recordings the others miss.
const germanWords = [
  "ich",
  "du",
  "der",
  "die",
  "das",
  "und",
  "ist",
  "mein",
  "dein",
  "für",
  "auf",
  "kein",
  "berlin",
  "hamburg",
];

const deutschrapQueries = germanSpeaking(
  ...germanWords.map((word) => `genre:hiphop ${word}`),
  "genre:hiphop german",
  "genre:hiphop deutsch",
  "aggro berlin",
  "german rap",
  "german hiphop",
  "german hip hop",
  "deutschrap",
);

// "genre:alternative" returns junk, so neighbouring searches stand in for it.
const alternativeQueries: readonly PoolQuery[] = [
  "alternative rock",
  "alternative",
  "genre:indie-rock",
  "genre:punk",
  "grunge",
].map(filterQuery);

const genrePools: Record<Genre, readonly PoolQuery[]> = {
  pop: [filterQuery("genre:pop")],
  "indie-pop": [filterQuery('genre:"indie pop"')],
  rock: [filterQuery("genre:rock")],
  indie: [filterQuery("genre:indie"), filterQuery('genre:"indie rock"')],
  alternative: alternativeQueries,
  punk: [filterQuery("genre:punk")],
  metal: [filterQuery("genre:metal")],
  "hip-hop": [filterQuery("genre:hiphop")],
  "r-n-b": [filterQuery("genre:r&b")],
  soul: [filterQuery("genre:soul")],
  dance: [filterQuery("genre:dance")],
  electronic: [filterQuery("genre:electronic")],
  country: [filterQuery("genre:country")],
  folk: [filterQuery("genre:folk")],
  latin: [filterQuery("genre:latin")],
  reggae: [filterQuery("genre:reggae")],
  jazz: [filterQuery("genre:jazz")],
  blues: [filterQuery("genre:blues")],
  "j-pop": [filterQuery("genre:j-pop")],
  german: germanQueries,
  deutschrap: deutschrapQueries,
  soundtrack: [filterQuery("genre:soundtrack")],
  christmas: [filterQuery("genre:christmas")],
};

const randomPool: readonly PoolQuery[] = [
  ...[
    "genre:pop",
    "genre:rock",
    "genre:indie",
    "genre:r&b",
    "genre:dance",
    "genre:metal",
    "genre:soul",
    "genre:country",
    "genre:latin",
    "genre:electronic",
    "genre:hiphop",
  ].map(filterQuery),
  ...germanSpeaking("genre:pop german", "genre:rock ich"),
];

export interface SongPool {
  key: string;
  queries: readonly PoolQuery[];
  releaseYears?: readonly [number, number];
}

export type CuratedSource = Extract<BattleSource, { type: "curated" }>;

// Without a genre, a decade is sampled across these.
const decadeQueries: readonly PoolQuery[] = [
  "genre:pop",
  "genre:rock",
  "genre:soul",
  "genre:dance",
].map(filterQuery);

const queriesFor = ({ decade, genre }: CuratedSource): readonly PoolQuery[] => {
  if (genre) return genrePools[genre];
  return decade ? decadeQueries : randomPool;
};

const keyFor = ({ decade, genre }: CuratedSource): string => {
  const filters = [
    ...(genre ? [`genre:${genre}`] : []),
    ...(decade ? [`decade:${decade}`] : []),
  ];
  return `${poolKeyPrefix}${filters.join(":") || "random"}`;
};

const limitToYears = (
  pool: SongPool,
  [first, last]: readonly [number, number],
): SongPool => ({
  ...pool,
  releaseYears: [first, last],
  queries: pool.queries.map((query) => ({
    ...query,
    yearRange: `${first}-${last}`,
  })),
});

/** German rap only took off around the turn of the century. */
const deutschrapYears = [2000, 2029] as const;

export const poolFor = (source: CuratedSource): SongPool => {
  const pool = { key: keyFor(source), queries: queriesFor(source) };
  if (source.decade) {
    const start = Number.parseInt(source.decade, 10);
    return limitToYears(pool, [start, start + 9]);
  }
  return source.genre === "deutschrap"
    ? limitToYears(pool, deutschrapYears)
    : pool;
};

const spotlightYears = 4;
const earliestYear = 1970;

/**
 * A few single years, different at every refresh. A year has its own results,
 * so this brings in songs that the broad searches never reach.
 */
export const spotlightQueries = ({
  queries,
  releaseYears,
}: SongPool): PoolQuery[] => {
  const thisYear = new Date().getFullYear();
  const [first, last] = releaseYears ?? [earliestYear, thisYear];
  const years = Array.from(
    { length: Math.min(last, thisYear) - first + 1 },
    (_, index) => first + index,
  );
  const picks = shuffle(queries);
  return shuffle(years)
    .slice(0, spotlightYears)
    .flatMap((year, index) => {
      const query = picks[index % picks.length];
      return query ? [{ ...query, yearRange: String(year), pages: 2 }] : [];
    });
};
