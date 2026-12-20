import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Song, SongStats } from "@songbattle/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";

vi.mock("react-confetti", () => ({ default: () => null }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

const songs: Song[] = [1, 2, 3, 4].map((number) => {
  const id = String(number).padStart(22, "0");
  return {
    id,
    title: `Song ${number}`,
    artists: [`Artist ${number}`],
    album: { name: "Album", imageUrl: "https://example.com/cover.jpg" },
    releaseDate: "1994-02-03",
    durationMs: 185_000,
    popularity: 70,
    spotify: {
      provider: "spotify",
      contentType: "track",
      spotifyId: id,
      spotifyUri: `spotify:track:${id}`,
      embedUrl: `https://open.spotify.com/embed/track/${id}`,
    },
  };
});

const stats: SongStats = {
  songId: "1".padStart(22, "0"),
  title: "Song 1",
  artists: ["Artist 1"],
  wins: 2,
  losses: 1,
  appearances: 3,
  bracketWins: 1,
  bracketAppearances: 1,
  winRate: 2 / 3,
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
const failure = (status: number, message: string) =>
  json({ error: { code: status, message } }, status);

interface Scenario {
  /** Replies used once, before the normal ones. */
  failOnce?: Record<string, Response>;
  statsReply?: () => Response;
}

const serve = ({ failOnce = {}, statsReply }: Scenario = {}) => {
  const requests: string[] = [];
  const replies: [RegExp, () => Response][] = [
    [/auth\/session/, () => json({ authRequired: false, username: null })],
    [
      /\/api\/songs/,
      () =>
        json({
          sessionId: "00000000-0000-4000-8000-000000000000",
          songs,
          requestedCount: 16,
          effectiveCount: 16,
          warning: "Only a few songs.",
        }),
    ],
    [/\/api\/votes/, () => json({ recorded: true }, 201)],
    [/complete/, () => new Response(null, { status: 204 })],
    [/\/api\/stats\/./, statsReply ?? (() => json(stats))],
    [/\/api\/stats/, () => json([stats])],
  ];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string) => {
      requests.push(path);
      const failing = Object.keys(failOnce).find((part) => path.includes(part));
      if (failing) {
        const reply = failOnce[failing];
        delete failOnce[failing];
        return reply;
      }
      return replies.find(([pattern]) => pattern.test(path))?.[1]();
    }),
  );
  return requests;
};

const start = async () => {
  render(<App />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Start battle" }),
  );
  await screen.findByRole("heading", { name: "Semi-final" });
};

const voteFirst = async () =>
  userEvent.click(
    (await screen.findAllByRole("button", { name: /^Vote for/ }))[0] as Element,
  );

const playToTheEnd = async () => {
  await voteFirst();
  await screen.findByText("Matchup 2 of 2");
  await voteFirst();
  await screen.findByRole("heading", { name: "Final" });
  await voteFirst();
};

const winner = () => screen.findByRole("heading", { name: "Winner!" });

describe("playing a battle", () => {
  it("goes from the menu to a winner and back", async () => {
    const requests = serve();
    await start();
    expect(screen.getByText("Only a few songs.")).toBeInTheDocument();

    await playToTheEnd();

    await winner();
    expect(screen.getByText("3:05")).toBeInTheDocument();
    expect(screen.getByText("1994-02-03")).toBeInTheDocument();
    expect(await screen.findByText("67%")).toBeInTheDocument();
    expect(requests.filter((path) => path === "/api/votes")).toHaveLength(3);
    expect(requests.filter((path) => path.endsWith("complete"))).toHaveLength(
      1,
    );

    await userEvent.click(screen.getByRole("button", { name: "Play Again" }));
    expect(
      screen.getByRole("heading", { name: "Choose your battle" }),
    ).toBeInTheDocument();
  });

  it("keeps the matchup when a vote fails, so it can be repeated", async () => {
    serve({ failOnce: { "/api/votes": failure(500, "Vote lost.") } });
    await start();

    await voteFirst();

    expect(await screen.findByRole("alert")).toHaveTextContent("Vote lost.");
    expect(screen.getByText("Matchup 1 of 2")).toBeInTheDocument();
    await voteFirst();
    expect(await screen.findByText("Matchup 2 of 2")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows no winner until the server has recorded it", async () => {
    serve({ failOnce: { complete: failure(500, "Not saved.") } });
    await start();

    await playToTheEnd();

    expect(await screen.findByRole("alert")).toHaveTextContent("Not saved.");
    await voteFirst();
    expect(await winner()).toBeInTheDocument();
  });

  it.each([
    [404, "No recorded performance statistics yet."],
    [500, "Stats broke."],
  ])("copes with a %i for the winner's statistics", async (status, text) => {
    serve({ statsReply: () => failure(status, "Stats broke.") });
    await start();

    await playToTheEnd();

    expect(await screen.findByText(text)).toBeInTheDocument();
  });
});

const reload = () => {
  cleanup();
  render(<App />);
};

const votes = (requests: string[]) =>
  requests.filter((path) => path === "/api/votes");

const newBracket = () =>
  userEvent.click(screen.getByRole("button", { name: "New bracket" }));

const menu = () => screen.findByRole("heading", { name: "Choose your battle" });

describe("reloading", () => {
  it("continues the bracket without loading new songs", async () => {
    const requests = serve();
    await start();
    await voteFirst();
    await screen.findByText("Matchup 2 of 2");

    reload();

    expect(await screen.findByText("Matchup 2 of 2")).toBeInTheDocument();
    expect(requests.filter((path) => path.includes("/songs"))).toHaveLength(1);
  });

  it("sends an unconfirmed vote again", async () => {
    const requests = serve({
      failOnce: { "/api/votes": failure(500, "Vote lost.") },
    });
    await start();
    await voteFirst();
    await screen.findByRole("alert");

    reload();

    expect(await screen.findByText("Matchup 2 of 2")).toBeInTheDocument();
    expect(votes(requests)).toHaveLength(2);
  });

  it("still shows the winner", async () => {
    serve();
    await start();
    await playToTheEnd();
    await winner();

    reload();

    expect(await winner()).toBeInTheDocument();
  });

  it.each(["not json", "null", '{"setup":{"songCount":3}}'])(
    "ignores unusable saved data: %s",
    async (stored) => {
      serve();
      window.localStorage.setItem("songbattle:battle:v1", stored);

      render(<App />);

      expect(await menu()).toBeInTheDocument();
    },
  );

  it("plays on when storage is blocked", async () => {
    serve();
    for (const method of ["getItem", "setItem", "removeItem"] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error("blocked");
      });
    }
    await start();

    await newBracket();

    expect(await menu()).toBeInTheDocument();
  });
});

describe("starting a new bracket", () => {
  it("asks first once there are votes to lose", async () => {
    serve();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    await start();
    await voteFirst();
    await screen.findByText("Matchup 2 of 2");

    await newBracket();
    expect(screen.getByText("Matchup 2 of 2")).toBeInTheDocument();

    confirm.mockReturnValue(true);
    await newBracket();
    expect(await menu()).toBeInTheDocument();
    reload();
    expect(await menu()).toBeInTheDocument();
  });

  it("does not ask before the first vote", async () => {
    serve();
    const confirm = vi.spyOn(window, "confirm");
    await start();

    await newBracket();

    expect(await menu()).toBeInTheDocument();
    expect(confirm).not.toHaveBeenCalled();
  });
});

describe("keyboard", () => {
  it.each(["1", "2", "{ArrowLeft}", "{ArrowRight}"])(
    "votes with %s",
    async (key) => {
      const requests = serve();
      await start();

      await userEvent.keyboard(key);

      expect(await screen.findByText("Matchup 2 of 2")).toBeInTheDocument();
      expect(votes(requests)).toHaveLength(1);
    },
  );

  it("leaves browser shortcuts alone and keeps focus on Vote", async () => {
    const requests = serve();
    await start();

    await userEvent.keyboard("{Control>}1{/Control}x");
    expect(votes(requests)).toHaveLength(0);

    await voteFirst();
    await screen.findByText("Matchup 2 of 2");
    expect(
      screen.getAllByRole("button", { name: /^Vote for/ })[0],
    ).toHaveFocus();
  });
});

describe("sharing the winner", () => {
  const share = async () => {
    serve();
    await start();
    await playToTheEnd();
    await winner();
    await userEvent.click(screen.getByRole("button", { name: "Share result" }));
  };
  const stub = (value: object) => vi.stubGlobal("navigator", value);

  it("uses the share sheet", async () => {
    const sheet = vi.fn(() => Promise.resolve());
    stub({ share: sheet });

    await share();

    expect(sheet).toHaveBeenCalledWith({
      text: expect.stringContaining("out of 4 songs") as string,
    });
  });

  it("falls back to the clipboard", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    stub({ clipboard: { writeText } });

    await share();

    expect(
      await screen.findByText("Result copied to the clipboard."),
    ).toBeInTheDocument();
  });

  it("shows the text when sharing fails", async () => {
    stub({ share: () => Promise.reject(new Error("no")) });

    await share();

    expect(await screen.findByText(/Copy this instead/)).toBeInTheDocument();
  });
});
