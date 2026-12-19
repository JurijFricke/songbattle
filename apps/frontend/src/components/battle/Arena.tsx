import { Fragment } from "react";
import type { Song } from "@songbattle/contracts";
import type { Bracket, Pair } from "../../domain/bracket";
import Alert from "../ui/Alert";
import ProgressBar from "../ui/ProgressBar";
import ContenderCard from "./ContenderCard";
import styles from "./Arena.module.css";

interface ArenaProps {
  bracket: Bracket;
  pair: Pair;
  notice: string | undefined;
  error: string | null;
  isVoting: boolean;
  onVote: (song: Song) => void;
}

const RoundHeader = ({ bracket }: { bracket: Bracket }) => {
  const total = bracket.contenders.length / 2;
  const current = bracket.advancing.length + 1;
  return (
    <div className={styles.roundHeader}>
      <h2 id="round-heading">Round {bracket.round}</h2>
      <ProgressBar
        current={current}
        total={total}
        label={`Matchup ${current} of ${total}`}
      />
    </div>
  );
};

const Arena = ({
  bracket,
  pair,
  notice,
  error,
  isVoting,
  onVote,
}: ArenaProps) => (
  <section className={styles.arena} aria-labelledby="round-heading">
    <RoundHeader bracket={bracket} />
    {notice && (
      <div className={styles.notice} role="status">
        {notice}
      </div>
    )}
    {error && <Alert>{error}</Alert>}
    {isVoting ? (
      <div className={styles.loading} role="status">
        Loading next battle...
      </div>
    ) : (
      <div className={styles.matchup}>
        {pair.map((song, side) => (
          <Fragment key={song.id}>
            {side === 1 && (
              <div className={styles.versus} aria-hidden="true">
                VS.
              </div>
            )}
            <ContenderCard song={song} onVote={onVote} />
          </Fragment>
        ))}
      </div>
    )}
  </section>
);

export default Arena;
