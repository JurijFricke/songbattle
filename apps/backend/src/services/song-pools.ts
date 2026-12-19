import type { BattleSource, Decade, Genre } from "@songbattle/contracts";
import {
  alternativeArtists,
  germanArtists,
  hipHopArtists,
} from "./pool-artists.js";
import { poolKeyPrefix } from "../database/playlist-cache.js";

export interface PoolQuery {
  query: string;
  yearRange?: string;
  pages: number;
  /** Keep only tracks led by this artist; the search itself matches loosely. */
  leadArtist?: string;
}

const filterQuery = (query: string, pages: number): PoolQuery => ({
  query,
  pages,
});

const artistQueries = (artists: readonly string[]): PoolQuery[] =>
  artists.map((artist) => ({
    query: `artist:"${artist}"`,
    pages: 1,
    leadArtist: artist,
  }));

const genrePools: Record<Genre, readonly PoolQuery[]> = {
  pop: [filterQuery("genre:pop", 8)],
  rock: [filterQuery("genre:rock", 8)],
  indie: [filterQuery("genre:indie", 4), filterQuery('genre:"indie rock"', 4)],
  "r-n-b": [filterQuery("genre:r&b", 8)],
  dance: [filterQuery("genre:dance", 8)],
  metal: [filterQuery("genre:metal", 8)],
  "hip-hop": artistQueries(hipHopArtists),
  alternative: artistQueries(alternativeArtists),
  german: artistQueries(germanArtists),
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
  ].map((query) => filterQuery(query, 1)),
  ...artistQueries(hipHopArtists.slice(0, 6)),
  ...artistQueries(germanArtists.slice(0, 6)),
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
].map((query) => filterQuery(query, 4));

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

const limitToDecade = (pool: SongPool, decade: Decade): SongPool => {
  const start = Number.parseInt(decade, 10);
  const end = start + 9;
  return {
    ...pool,
    releaseYears: [start, end],
    queries: pool.queries.map((query) => ({
      ...query,
      yearRange: `${start}-${end}`,
    })),
  };
};

export const poolFor = (source: CuratedSource): SongPool => {
  const pool = { key: keyFor(source), queries: queriesFor(source) };
  return source.decade ? limitToDecade(pool, source.decade) : pool;
};
