import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Song, SongStats } from "@songbattle/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";

vi.mock("react-confetti", () => ({ default: () => null }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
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
  await screen.findByRole("heading", { name: "Round 1" });
};

const voteFirst = async () =>
  userEvent.click(
    (await screen.findAllByRole("button", { name: "Vote" }))[0] as Element,
  );

const playToTheEnd = async () => {
  await voteFirst();
  await screen.findByText("Matchup 2 of 2");
  await voteFirst();
  await screen.findByRole("heading", { name: "Round 2" });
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
