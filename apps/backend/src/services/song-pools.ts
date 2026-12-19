import type { BattleSource, Genre } from "@songbattle/contracts";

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

// Spotify search does not recognise usable genre filters for hip-hop,
// alternative or German music: it answers with unrelated zero-popularity
// tracks. These genres are therefore built from artists.
const hipHopArtists = [
  "Kendrick Lamar",
  "Drake",
  "J. Cole",
  "Travis Scott",
  "Kanye West",
  "Eminem",
  "JAY-Z",
  "Nas",
  "OutKast",
  "A Tribe Called Quest",
  "Tyler, The Creator",
  "A$AP Rocky",
  "Future",
  "21 Savage",
  "Mac Miller",
  "Childish Gambino",
  "Snoop Dogg",
  "2Pac",
  "The Notorious B.I.G.",
  "Missy Elliott",
  "Nicki Minaj",
  "Cardi B",
  "Megan Thee Stallion",
  "Lil Wayne",
  "50 Cent",
] as const;

const alternativeArtists = [
  "Radiohead",
  "Nirvana",
  "Arctic Monkeys",
  "The Strokes",
  "Pixies",
  "Red Hot Chili Peppers",
  "Foo Fighters",
  "The Smashing Pumpkins",
  "Muse",
  "The White Stripes",
  "Gorillaz",
  "The Killers",
  "Placebo",
  "Weezer",
  "The Cure",
  "The Smiths",
  "Pearl Jam",
  "Linkin Park",
  "Queens of the Stone Age",
  "Paramore",
  "Cage The Elephant",
  "twenty one pilots",
  "The Black Keys",
  "Blur",
  "Franz Ferdinand",
] as const;

const germanArtists = [
  "Herbert Grönemeyer",
  "Die Ärzte",
  "Die Toten Hosen",
  "Nena",
  "Peter Fox",
  "Seeed",
  "AnnenMayKantereit",
  "Kraftklub",
  "Cro",
  "Die Fantastischen Vier",
  "Sportfreunde Stiller",
  "Wir sind Helden",
  "Clueso",
  "Mark Forster",
  "Apache 207",
  "RIN",
  "SSIO",
  "Capital Bra",
  "Rammstein",
  "Udo Lindenberg",
  "Falco",
  "Juli",
  "Silbermond",
  "Nina Chuba",
  "Provinz",
] as const;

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

const decadeRanges = {
  "1970s": [1970, 1979],
  "1980s": [1980, 1989],
  "1990s": [1990, 1999],
  "2000s": [2000, 2009],
  "2010s": [2010, 2019],
  "2020s": [2020, 2029],
} as const;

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

export const poolFor = (source: CuratedSource): SongPool => {
  if (source.type === "genre") {
    return {
      key: `pool:genre:${source.genre}`,
      queries: genrePools[source.genre],
    };
  }
  if (source.type === "decade") {
    const [start, end] = decadeRanges[source.decade];
    const yearRange = `${start}-${end}`;
    return {
      key: `pool:decade:${source.decade}`,
      releaseYears: [start, end],
      queries: ["genre:pop", "genre:rock", "genre:soul", "genre:dance"].map(
        (query) => ({ query, yearRange, pages: 4 }),
      ),
    };
  }
  return { key: "pool:random", queries: randomPool };
};
