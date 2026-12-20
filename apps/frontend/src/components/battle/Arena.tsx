import { Fragment, useEffect, useRef } from "react";
import type { Song } from "@songbattle/contracts";
import { roundName, type Bracket, type Pair } from "../../domain/bracket";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import ProgressBar from "../ui/ProgressBar";
import ui from "../ui/ui.module.css";
import ContenderCard from "./ContenderCard";
import { useVoteKeys } from "./useVoteKeys";
import styles from "./Arena.module.css";

interface ArenaProps {
  bracket: Bracket;
  pair: Pair;
  notice: string | undefined;
  error: string | null;
  /** The song whose vote is being saved. */
  votingFor: string | null;
  onVote: (song: Song) => void;
  onNewBracket: () => void;
}

const matchupOf = ({ contenders, advancing }: Bracket) =>
  `Matchup ${advancing.length + 1} of ${contenders.length / 2}`;

const RoundHeader = ({
  bracket,
  onNewBracket,
}: Pick<ArenaProps, "bracket" | "onNewBracket">) => {
  const heading = useRef<HTMLHeadingElement>(null);
  // The button that started the battle is gone, so give focus a place.
  useEffect(() => heading.current?.focus(), []);

  return (
    <div className={styles.roundHeader}>
      <div className={styles.titleRow}>
        <h2 id="round-heading" ref={heading} tabIndex={-1}>
          {roundName(bracket)}
        </h2>
        <Button
          variant="secondary"
          className={styles.newBracket}
          onClick={onNewBracket}
        >
          New bracket
        </Button>
      </div>
      <ProgressBar
        current={bracket.advancing.length + 1}
        total={bracket.contenders.length / 2}
        label={matchupOf(bracket)}
      />
    </div>
  );
};

const describe = ({ title, artists }: Song) =>
  `${title} by ${artists.join(", ")}`;

const Arena = ({
  bracket,
  pair,
  notice,
  error,
  votingFor,
  onVote,
  onNewBracket,
}: ArenaProps) => {
  useVoteKeys(pair, onVote);
  return (
    <section className={styles.arena} aria-labelledby="round-heading">
      <RoundHeader bracket={bracket} onNewBracket={onNewBracket} />
      <p className={ui.visuallyHidden} aria-live="polite">
        {`${roundName(bracket)}, ${matchupOf(bracket)}: ${describe(pair[0])}, versus ${describe(pair[1])}`}
      </p>
      {notice && (
        <div className={styles.notice} role="status">
          {notice}
        </div>
      )}
      {error && <Alert>{error}</Alert>}
      <div className={styles.matchup}>
        {pair.map((song, side) => (
          // Keyed by side, so the Vote button keeps focus between matchups.
          <Fragment key={side}>
            {side === 1 && (
              <div className={styles.versus} aria-hidden="true">
                VS.
              </div>
            )}
            <ContenderCard song={song} votingFor={votingFor} onVote={onVote} />
          </Fragment>
        ))}
      </div>
      <p className={styles.hint}>
        Press 1 or ← for the first song, 2 or → for the second.
      </p>
    </section>
  );
};

export default Arena;
