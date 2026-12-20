import {
  battleResponseSchema,
  bracketSizes,
  sourceSchema,
  type BattleResponse,
  type Song,
} from "@songbattle/contracts";
import type { BattleSetup } from "../domain/battle-setup";
import { createBracket, type Bracket } from "../domain/bracket";

/** How far a battle has got. */
export interface Progress {
  bracket: Bracket;
  /** A vote that was cast but not yet confirmed by the server. */
  pendingWinnerId: string | null;
}

export interface SavedBattle extends Progress {
  setup: BattleSetup;
  battle: BattleResponse;
}

const storageKey = "songbattle:battle:v1";

export const freshProgress = (battle: BattleResponse): Progress => ({
  bracket: createBracket(battle.songs),
  pendingWinnerId: null,
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const parseSetup = (value: unknown): BattleSetup | null => {
  if (!isRecord(value)) return null;
  const songCount = bracketSizes.find((size) => size === value.songCount);
  const source = sourceSchema.safeParse(value.source);
  return songCount && source.success
    ? { songCount, source: source.data }
    : null;
};

const songsById = (ids: unknown, songs: readonly Song[]): Song[] | null => {
  if (!Array.isArray(ids)) return null;
  const found = ids.flatMap((id) => songs.filter((song) => song.id === id));
  return found.length === ids.length ? found : null;
};

const parseBracket = (
  value: unknown,
  songs: readonly Song[],
): Bracket | null => {
  if (!isRecord(value)) return null;
  const { round, matchupNumber } = value;
  const contenders = songsById(value.contenders, songs);
  const advancing = songsById(value.advancing, songs);
  if (typeof round !== "number" || typeof matchupNumber !== "number") {
    return null;
  }
  return contenders?.length && advancing
    ? { round, matchupNumber, contenders, advancing }
    : null;
};

const parse = (value: unknown): SavedBattle | null => {
  if (!isRecord(value)) return null;
  const setup = parseSetup(value.setup);
  const battle = battleResponseSchema.safeParse(value.battle);
  if (!setup || !battle.success) return null;
  const bracket = parseBracket(value.bracket, battle.data.songs);
  if (!bracket) return null;
  const { pendingWinnerId } = value;
  return {
    setup,
    battle: battle.data,
    bracket,
    pendingWinnerId:
      typeof pendingWinnerId === "string" ? pendingWinnerId : null,
  };
};

// Storage can be full or blocked. The game then works, but forgets on reload.
export const loadBattle = (): SavedBattle | null => {
  try {
    const stored = window.localStorage.getItem(storageKey);
    return stored ? parse(JSON.parse(stored)) : null;
  } catch {
    return null;
  }
};

export const saveBattle = ({ bracket, ...saved }: SavedBattle): void => {
  const ids = (songs: readonly Song[]) => songs.map((song) => song.id);
  try {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        ...saved,
        bracket: {
          ...bracket,
          contenders: ids(bracket.contenders),
          advancing: ids(bracket.advancing),
        },
      }),
    );
  } catch {
    // See above.
  }
};

export const forgetBattle = (): void => {
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    // See above.
  }
};
