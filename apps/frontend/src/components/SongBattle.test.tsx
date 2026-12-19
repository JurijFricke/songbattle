import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GameContext, type GameState } from "../context/game-context";
import SongBattle from "./SongBattle";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const failure = () =>
  Promise.resolve(
    new Response(
      JSON.stringify({ error: { code: 422, message: "Not enough tracks." } }),
      { status: 422 },
    ),
  );

const renderBattle = (overrides: Partial<GameState> = {}) =>
  render(
    <GameContext.Provider
      value={{
        gameStarted: true,
        songCount: 16,
        source: { type: "random" },
        startGame: vi.fn(),
        resetGame: vi.fn(),
        ...overrides,
      }}
    >
      <SongBattle />
    </GameContext.Provider>,
  );

describe("SongBattle when songs cannot load", () => {
  it("shows a readable message and leads back to the menu", async () => {
    vi.stubGlobal("fetch", vi.fn(failure));
    const resetGame = vi.fn();
    renderBattle({ resetGame });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^Not enough tracks\.$/,
    );
    await userEvent.click(screen.getByRole("button", { name: "Back to menu" }));
    expect(resetGame).toHaveBeenCalledOnce();
  });

  it("can try again", async () => {
    const fetchMock = vi.fn(failure);
    vi.stubGlobal("fetch", fetchMock);
    renderBattle();

    await userEvent.click(
      await screen.findByRole("button", { name: "Try again" }),
    );

    await screen.findByRole("alert");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
