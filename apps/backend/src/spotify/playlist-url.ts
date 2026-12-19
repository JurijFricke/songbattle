const idPattern = /^[A-Za-z0-9]+$/;

/**
 * Accepts web links (with or without the "intl-xx" locale segment Spotify adds
 * when sharing) and "spotify:playlist:" URIs.
 */
export const extractPlaylistId = (value: string): string | null => {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  let segments: string[];
  if (url.protocol === "spotify:") segments = url.pathname.split(":");
  else if (url.hostname === "open.spotify.com")
    segments = url.pathname.split("/").filter(Boolean);
  else return null;

  const marker = segments.indexOf("playlist");
  const id = marker >= 0 ? segments[marker + 1] : undefined;
  return id && idPattern.test(id) ? id : null;
};
