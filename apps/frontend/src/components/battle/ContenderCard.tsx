import type { Song } from "@songbattle/contracts";
import SpotifyPlayer from "../SpotifyPlayer";
import Button from "../ui/Button";
import { classNames } from "../ui/class-names";
import ui from "../ui/ui.module.css";
import styles from "./ContenderCard.module.css";

interface ContenderCardProps {
  song: Song;
  onVote: (song: Song) => void;
}

const ContenderCard = ({ song, onVote }: ContenderCardProps) => (
  <div className={classNames(ui.card, styles.contender)}>
    <SpotifyPlayer song={song} />
    <Button onClick={() => onVote(song)}>Vote</Button>
  </div>
);

export default ContenderCard;
