import type { Song } from "@songbattle/contracts";
import { formatDuration } from "../../domain/format";
import { classNames } from "../ui/class-names";
import DefinitionList from "../ui/DefinitionList";
import ui from "../ui/ui.module.css";
import styles from "./WinnerCard.module.css";

const detailsOf = (song: Song) => [
  ["Album", song.album.name] as const,
  ...(song.releaseDate ? [["Released", song.releaseDate] as const] : []),
  ["Duration", formatDuration(song.durationMs)] as const,
  ["Spotify popularity", `${song.popularity}/100`] as const,
];

const WinnerCard = ({ song }: { song: Song }) => (
  <article className={classNames(ui.card, styles.winnerCard)}>
    {song.album.imageUrl && (
      <img
        className={styles.artwork}
        src={song.album.imageUrl}
        alt={`Album artwork for ${song.album.name}`}
      />
    )}
    <div className={styles.details}>
      <h3>{song.title}</h3>
      <p className={styles.artists}>{song.artists.join(", ")}</p>
      <DefinitionList className={styles.list} entries={detailsOf(song)} />
    </div>
  </article>
);

export default WinnerCard;
