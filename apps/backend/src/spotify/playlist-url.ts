const idPattern = /^[A-Za-z0-9]+$/;

const parseUrl = (value: string): URL | null => {
  try {
    return new URL(value);
  } catch {
    return null;
  }
};

const segmentsOf = (url: URL): string[] => {
  if (url.protocol === "spotify:") return url.pathname.split(":");
  if (url.hostname === "open.spotify.com")
    return url.pathname.split("/").filter(Boolean);
  return [];
};

/**
 * Accepts web links (with or without the "intl-xx" locale segment Spotify adds
 * when sharing) and "spotify:playlist:" URIs.
 */
export const extractPlaylistId = (value: string): string | null => {
  const url = parseUrl(value);
  if (!url) return null;
  const segments = segmentsOf(url);
  const marker = segments.indexOf("playlist");
  const id = marker >= 0 ? segments[marker + 1] : undefined;
  return id && idPattern.test(id) ? id : null;
};
