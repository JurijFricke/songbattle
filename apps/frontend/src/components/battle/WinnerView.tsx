import { useEffect, useRef } from "react";
import type { Song } from "@songbattle/contracts";
import Accordion from "../Accordion";
import HallOfFame from "../HallOfFame";
import SpotifyPlayer from "../SpotifyPlayer";
import Button from "../ui/Button";
import Celebration from "./Celebration";
import PerformanceStats from "./PerformanceStats";
import ShareResult from "./ShareResult";
import WinnerCard from "./WinnerCard";
import styles from "./WinnerView.module.css";

interface WinnerViewProps {
  song: Song;
  songCount: number;
  onPlayAgain: () => void;
}

const WinnerView = ({ song, songCount, onPlayAgain }: WinnerViewProps) => {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <section className={styles.winner} aria-labelledby="winner-heading">
      <Celebration />
      <h2 id="winner-heading" ref={heading} tabIndex={-1}>
        Winner!
      </h2>
      <WinnerCard song={song} />
      <SpotifyPlayer song={song} />
      <ShareResult song={song} songCount={songCount} />
      <PerformanceStats songId={song.id} />
      <Accordion title="Hall of Fame">
        <HallOfFame />
      </Accordion>
      <Button className={styles.playAgain} onClick={onPlayAgain}>
        Play Again
      </Button>
    </section>
  );
};

export default WinnerView;
