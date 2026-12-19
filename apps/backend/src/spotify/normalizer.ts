import type { Song } from "@songbattle/contracts";
import { createTrackEmbed } from "./embed.js";
import type { SpotifyTrack } from "./types.js";

const spokenWordPattern = /hörbuch|audiobook|unabridged|part \d+|chapter \d+/i;
const maximumTrackDurationMs = 10 * 60 * 1000;
const minimumTrackPopularity = 2;

const rejectionRules: readonly ((track: SpotifyTrack) => boolean)[] = [
  (track) => Boolean(track.is_local),
  (track) => track.artists.length === 0,
  (track) =>
    spokenWordPattern.test(track.name) ||
    spokenWordPattern.test(track.album.name),
  (track) => track.duration_ms > maximumTrackDurationMs,
  (track) => track.popularity < minimumTrackPopularity,
];

const toSong = (id: string, track: SpotifyTrack): Song => {
  const imageUrl = track.album.images[0]?.url;
  const releaseDate = track.album.release_date;
  return {
    id,
    title: track.name,
    artists: track.artists.map((artist) => artist.name),
    album: { name: track.album.name, ...(imageUrl ? { imageUrl } : {}) },
    ...(releaseDate ? { releaseDate } : {}),
    durationMs: track.duration_ms,
    popularity: track.popularity,
    spotify: createTrackEmbed(id),
  };
};

/** Returns null for anything that does not make a fair contender. */
export const normalizeTrack = (track: SpotifyTrack): Song | null => {
  if (!track.id || rejectionRules.some((rejects) => rejects(track)))
    return null;
  return toSong(track.id, track);
};

export const normalizeTracks = (
  tracks: readonly (SpotifyTrack | null)[],
): Song[] =>
  tracks.flatMap((track) => {
    const song = track ? normalizeTrack(track) : null;
    return song ? [song] : [];
  });

export const deduplicateSongs = (songs: readonly Song[]): Song[] => [
  ...new Map(songs.map((song) => [song.id, song])).values(),
];
