import type { Song } from "@songbattle/contracts";
import type { NewSongRow, SongRow } from "./schema.js";

/** Reads a JSON column that should hold strings; null if it does not. */
export const parseStringList = (value: string): string[] | null => {
  try {
    const list: unknown = JSON.parse(value);
    return Array.isArray(list) &&
      list.every((entry): entry is string => typeof entry === "string")
      ? list
      : null;
  } catch {
    return null;
  }
};

const releaseYearOf = ({ releaseDate }: Song): number => {
  const year = Number.parseInt(releaseDate?.slice(0, 4) ?? "", 10);
  return Number.isInteger(year) ? year : 0;
};

export const toSongRow = (song: Song, timestamp: number): NewSongRow => ({
  id: song.id,
  title: song.title,
  artistsJson: JSON.stringify(song.artists),
  albumName: song.album.name,
  ...(song.album.imageUrl ? { albumImageUrl: song.album.imageUrl } : {}),
  ...(song.releaseDate ? { releaseDate: song.releaseDate } : {}),
  releaseYear: releaseYearOf(song),
  durationMs: song.durationMs,
  popularity: song.popularity,
  spotifyUri: song.spotify.spotifyUri,
  embedUrl: song.spotify.embedUrl,
  createdAt: timestamp,
  updatedAt: timestamp,
});

export const toSong = (row: SongRow): Song => ({
  id: row.id,
  title: row.title,
  artists: parseStringList(row.artistsJson) ?? [],
  album: {
    name: row.albumName,
    ...(row.albumImageUrl ? { imageUrl: row.albumImageUrl } : {}),
  },
  ...(row.releaseDate ? { releaseDate: row.releaseDate } : {}),
  durationMs: row.durationMs,
  popularity: row.popularity,
  spotify: {
    provider: "spotify",
    contentType: "track",
    spotifyId: row.id,
    spotifyUri: row.spotifyUri,
    embedUrl: row.embedUrl,
  },
});
