import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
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

const renderBattle = (onExit = vi.fn()) =>
  render(
    <SongBattle
      setup={{ songCount: 16, source: { type: "curated" } }}
      onExit={onExit}
    />,
  );

describe("SongBattle when songs cannot load", () => {
  it("shows a readable message and leads back to the menu", async () => {
    vi.stubGlobal("fetch", vi.fn(failure));
    const onExit = vi.fn();
    renderBattle(onExit);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^Not enough tracks\.$/,
    );
    await userEvent.click(screen.getByRole("button", { name: "Back to menu" }));
    expect(onExit).toHaveBeenCalledOnce();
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
