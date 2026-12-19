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

export type CuratedSource = Exclude<BattleSource, { type: "playlist" }>;

const decadeGenres = ["genre:pop", "genre:rock", "genre:soul", "genre:dance"];

const decadePool = (decade: Decade): SongPool => {
  const start = Number.parseInt(decade, 10);
  const end = start + 9;
  const yearRange = `${start}-${end}`;
  return {
    key: `${poolKeyPrefix}decade:${decade}`,
    releaseYears: [start, end],
    queries: decadeGenres.map((query) => ({ query, yearRange, pages: 4 })),
  };
};

export const poolFor = (source: CuratedSource): SongPool => {
  switch (source.type) {
    case "genre":
      return {
        key: `${poolKeyPrefix}genre:${source.genre}`,
        queries: genrePools[source.genre],
      };
    case "decade":
      return decadePool(source.decade);
    case "random":
      return { key: `${poolKeyPrefix}random`, queries: randomPool };
  }
};
