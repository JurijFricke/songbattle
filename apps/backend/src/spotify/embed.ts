import { spotifyIdSchema, type SpotifyEmbed } from "@songbattle/contracts";

export const createTrackEmbed = (spotifyId: string): SpotifyEmbed => {
  if (!spotifyIdSchema.safeParse(spotifyId).success) {
    throw new Error("Cannot create a Spotify Embed for an invalid track ID.");
  }

  return {
    provider: "spotify",
    contentType: "track",
    spotifyId,
    spotifyUri: `spotify:track:${spotifyId}`,
    embedUrl: `https://open.spotify.com/embed/track/${spotifyId}?utm_source=generator&theme=0`,
  };
};
