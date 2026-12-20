import type { Song } from "@songbattle/contracts";
import SpotifyPlayer from "../SpotifyPlayer";
import Button from "../ui/Button";
import { classNames } from "../ui/class-names";
import ui from "../ui/ui.module.css";
import styles from "./ContenderCard.module.css";

interface ContenderCardProps {
  song: Song;
  votingFor: string | null;
  onVote: (song: Song) => void;
}

const ContenderCard = ({ song, votingFor, onVote }: ContenderCardProps) => (
  <div
    className={classNames(
      ui.card,
      styles.contender,
      votingFor === song.id && styles.chosen,
      votingFor !== null && votingFor !== song.id && styles.rejected,
    )}
  >
    <SpotifyPlayer key={song.id} song={song} />
    {/* Not `disabled`, which would drop keyboard focus. */}
    <Button
      aria-label={`Vote for ${song.title}`}
      aria-disabled={votingFor !== null}
      onClick={() => onVote(song)}
    >
      Vote
    </Button>
  </div>
);

export default ContenderCard;
