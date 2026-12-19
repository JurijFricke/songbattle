import type { Song } from "@songbattle/contracts";
import { describe, expect, it } from "vitest";
import {
  advance,
  championOf,
  createBracket,
  currentPair,
  type Bracket,
} from "./bracket";

const songs = (count: number): Song[] =>
  Array.from({ length: count }, (_, index) => ({ id: String(index) }) as Song);

const playOut = (start: Bracket) => {
  const played: { number: number; round: number; pair: string[] }[] = [];
  let bracket = start;
  for (let pair = currentPair(bracket); pair; pair = currentPair(bracket)) {
    played.push({
      number: bracket.matchupNumber,
      round: bracket.round,
      pair: pair.map((song) => song.id),
    });
    bracket = advance(bracket, pair[0]);
  }
  return { played, champion: championOf(bracket) };
};

describe("bracket", () => {
  it("numbers matchups across rounds without restarting", () => {
    const { played } = playOut(createBracket(songs(8)));

    expect(played.map((matchup) => matchup.number)).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ]);
    expect(played.map((matchup) => matchup.round)).toEqual([
      1, 1, 1, 1, 2, 2, 3,
    ]);
  });

  it("pairs the winners of one round in the next", () => {
    const { played, champion } = playOut(createBracket(songs(4)));

    expect(played.map((matchup) => matchup.pair)).toEqual([
      ["0", "1"],
      ["2", "3"],
      ["0", "2"],
    ]);
    expect(champion?.id).toBe("0");
  });

  it("has no champion while matchups remain", () => {
    expect(championOf(createBracket(songs(2)))).toBeNull();
  });
});
