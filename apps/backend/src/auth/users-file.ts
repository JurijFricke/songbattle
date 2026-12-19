import { readFileSync } from "node:fs";

const parseLine = (line: string): [name: string, password: string][] => {
  const separator = line.indexOf(":");
  if (line.startsWith("#") || separator < 1) return [];
  const password = line.slice(separator + 1);
  return password ? [[line.slice(0, separator).trim(), password]] : [];
};

/**
 * Reads "username:password" lines. Read on every use, so edits apply without a
 * restart. A missing file means nobody can log in.
 */
export const readUsers = (path: string): Map<string, string> => {
  try {
    return new Map(
      readFileSync(path, "utf8").split(/\r?\n/).flatMap(parseLine),
    );
  } catch (error) {
    console.error(`Cannot read the users file ${path}.`, error);
    return new Map();
  }
};
