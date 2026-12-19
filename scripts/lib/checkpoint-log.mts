const heading = "## Checkpoint log";
const maxEntries = 20;

const findEntries = (lines: readonly string[], from: number): number[] => {
  const indexes: number[] = [];
  for (let index = from; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (line.startsWith("- ")) indexes.push(index);
    else if (line.trim() !== "") break;
  }
  return indexes;
};

/** Puts `entry` on top of the log and drops the oldest entries over the limit. */
export const addLogEntry = (document: string, entry: string): string => {
  const lines = document.split("\n");
  const headingIndex = lines.findIndex((line) => line.trim() === heading);
  if (headingIndex === -1) {
    return [...lines, "", heading, "", entry, ""].join("\n");
  }

  const blankAfterHeading = (lines[headingIndex + 1] ?? "").trim() === "";
  const insertAt = headingIndex + (blankAfterHeading ? 2 : 1);
  lines.splice(insertAt, 0, entry);
  for (const index of findEntries(lines, insertAt)
    .slice(maxEntries)
    .reverse()) {
    lines.splice(index, 1);
  }
  return lines.join("\n");
};
