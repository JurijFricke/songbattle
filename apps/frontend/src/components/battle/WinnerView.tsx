import type { Song } from "@songbattle/contracts";
import Accordion from "../Accordion";
import HallOfFame from "../HallOfFame";
import SpotifyPlayer from "../SpotifyPlayer";
import Button from "../ui/Button";
import Celebration from "./Celebration";
import PerformanceStats from "./PerformanceStats";
import WinnerCard from "./WinnerCard";
import styles from "./WinnerView.module.css";

interface WinnerViewProps {
  song: Song;
  onPlayAgain: () => void;
}

const WinnerView = ({ song, onPlayAgain }: WinnerViewProps) => (
  <section className={styles.winner} aria-labelledby="winner-heading">
    <Celebration />
    <h2 id="winner-heading">Winner!</h2>
    <WinnerCard song={song} />
    <SpotifyPlayer song={song} />
    <PerformanceStats songId={song.id} />
    <Accordion title="Hall of Fame">
      <HallOfFame />
    </Accordion>
    <Button className={styles.playAgain} onClick={onPlayAgain}>
      Play Again
    </Button>
  </section>
);

export default WinnerView;
