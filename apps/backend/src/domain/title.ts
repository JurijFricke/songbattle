const versionSuffixes: readonly RegExp[] = [
  // "(Remastered 2011)", "[Live]"
  /\s*[([].*?(remaster|live|remix|edit|deluxe|version|mono|stereo|acoustic|anniversary|feat\.).*?[)\]]/gi,
  // "feat. Somebody"
  /\s+(with|feat\.?|featuring)\s+.*$/gi,
  // "- Radio Edit"
  /\s*[-–]\s*.*?(remaster|live|remix|edit|version|radio|acoustic).*$/gi,
];

/** Reduces a title so that different releases of one song compare equal. */
export const normalizeTitle = (title: string): string =>
  versionSuffixes
    .reduce((result, suffix) => result.replace(suffix, ""), title.toLowerCase())
    .replace(/[^\p{L}\p{N}_\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
