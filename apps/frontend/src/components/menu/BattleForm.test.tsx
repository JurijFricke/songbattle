import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import BattleForm from "./BattleForm";

afterEach(cleanup);

const setUp = () => {
  const onStart = vi.fn();
  render(<BattleForm labelledBy="heading" onStart={onStart} />);
  const user = userEvent.setup();
  return {
    user,
    onStart,
    start: () =>
      user.click(screen.getByRole("button", { name: "Start battle" })),
    playlist: screen.getByLabelText(/playlist url/i),
    decade: screen.getByLabelText(/decade/i),
    genre: screen.getByLabelText(/genre/i),
  };
};

describe("BattleForm", () => {
  it("starts a random battle when nothing is chosen", async () => {
    const { start, onStart } = setUp();

    await start();

    expect(onStart).toHaveBeenCalledWith({
      songCount: 16,
      source: { type: "curated" },
    });
  });

  it("greys out pairs without enough songs, in both directions", async () => {
    const { user, decade, genre } = setUp();
    const option = (name: string) => screen.getByRole("option", { name });

    await user.selectOptions(genre, "deutschrap");
    expect(option("1990s")).toBeDisabled();
    expect(option("2010s")).toBeEnabled();

    await user.selectOptions(genre, "");
    await user.selectOptions(decade, "1980s");
    expect(option("Deutschrap")).toBeDisabled();
  });

  it("combines decade, genre and bracket size", async () => {
    const { user, start, onStart, decade, genre } = setUp();

    await user.selectOptions(decade, "1990s");
    await user.selectOptions(genre, "rock");
    await user.selectOptions(screen.getByLabelText(/number of songs/i), "64");
    await start();

    expect(onStart).toHaveBeenCalledWith({
      songCount: 64,
      source: { type: "curated", decade: "1990s", genre: "rock" },
    });
  });

  it("lets a playlist replace both filters", async () => {
    const { user, start, onStart, playlist, decade, genre } = setUp();

    await user.selectOptions(genre, "rock");
    await user.type(playlist, "  https://open.spotify.com/playlist/abc ");

    expect(decade).toBeDisabled();
    expect(genre).toBeDisabled();
    await start();
    expect(onStart).toHaveBeenCalledWith({
      songCount: 16,
      source: {
        type: "playlist",
        playlistUrl: "https://open.spotify.com/playlist/abc",
      },
    });
  });
});
