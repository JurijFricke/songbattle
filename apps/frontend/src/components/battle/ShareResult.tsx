import { useState } from "react";
import type { Song } from "@songbattle/contracts";
import Button from "../ui/Button";
import ui from "../ui/ui.module.css";

const resultText = (song: Song, songCount: number): string =>
  `My Song Battle champion out of ${songCount} songs: “${song.title}” by ${song.artists.join(", ")} https://open.spotify.com/track/${song.spotify.spotifyId}`;

/** Uses the system share sheet where there is one, else the clipboard. */
const share = async (text: string): Promise<string> => {
  try {
    if ("share" in navigator) {
      await navigator.share({ text });
      return "";
    }
    await (navigator as Navigator).clipboard.writeText(text);
    return "Result copied to the clipboard.";
  } catch (error) {
    // Closing the share sheet is not a failure.
    const cancelled = error instanceof Error && error.name === "AbortError";
    return cancelled ? "" : `Could not share. Copy this instead: ${text}`;
  }
};

const ShareResult = ({
  song,
  songCount,
}: {
  song: Song;
  songCount: number;
}) => {
  const [message, setMessage] = useState("");
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => void share(resultText(song, songCount)).then(setMessage)}
      >
        Share result
      </Button>
      <p className={ui.muted} role="status">
        {message}
      </p>
    </>
  );
};

export default ShareResult;
