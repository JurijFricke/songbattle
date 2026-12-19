import type { Song } from "@songbattle/contracts";
import { AppError } from "../errors.js";
import type { SpotifyGateway } from "../spotify/client.js";
import { deduplicateSongs, normalizeTracks } from "../spotify/normalizer.js";
import { extractPlaylistId } from "../spotify/playlist-url.js";
import type { SongSupply } from "./song-supply.js";

const maximumPlaylistTracks = 1000;
const playlistPageSize = 50;

const readPlaylist = async (
  spotify: SpotifyGateway,
  playlistId: string,
): Promise<Song[]> => {
  const songs: Song[] = [];
  for (let offset = 0; offset < maximumPlaylistTracks;) {
    const limit = Math.min(playlistPageSize, maximumPlaylistTracks - offset);
    const page = await spotify.getPlaylistTracks(playlistId, offset, limit);
    const tracks = page.items.map(({ item, track }) => item ?? track ?? null);
    songs.push(...normalizeTracks(tracks));
    offset += page.items.length;
    if (!page.next || page.items.length === 0) break;
  }
  return deduplicateSongs(songs);
};

export const playlistSupply = (
  spotify: SpotifyGateway,
  playlistUrl: string,
): SongSupply => {
  const playlistId = extractPlaylistId(playlistUrl);
  if (!playlistId) {
    throw new AppError(
      400,
      "That is not a Spotify playlist link. Copy it from Spotify via Share → Copy link to playlist.",
    );
  }
  return {
    cacheKey: playlistId,
    fetch: async () => ({
      songs: await readPlaylist(spotify, playlistId),
      complete: true,
    }),
    allowStale: false,
  };
};
