import { useState, type FormEvent } from "react";
import {
  bracketSizes,
  decadeSchema,
  genreSchema,
  toBattleSource,
  type BracketSize,
} from "@songbattle/contracts";
import type { BattleSetup } from "../../domain/battle-setup";
import Button from "../ui/Button";
import ui from "../ui/ui.module.css";
import SelectField from "./SelectField";
import { decadeOptions, genreOptions, sizeOptions } from "./source-options";
import styles from "./StartMenu.module.css";

interface BattleFormProps {
  labelledBy: string;
  onStart: (setup: BattleSetup) => void;
}

const optionalLabel = (text: string) => (
  <>
    {text} <small>(optional)</small>
  </>
);

const BattleForm = ({ labelledBy, onStart }: BattleFormProps) => {
  const [songCount, setSongCount] = useState<BracketSize>(bracketSizes[0]);
  const [playlistUrl, setPlaylistUrl] = useState("");
  const [decade, setDecade] = useState("");
  const [genre, setGenre] = useState("");
  const hasPlaylist = playlistUrl.trim() !== "";

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const source = toBattleSource({
      playlistUrl: playlistUrl.trim(),
      decade: decadeSchema.safeParse(decade).data,
      genre: genreSchema.safeParse(genre).data,
    });
    onStart({ songCount, source });
  };

  return (
    <form
      className={styles.form}
      onSubmit={handleSubmit}
      aria-labelledby={labelledBy}
    >
      <fieldset className={styles.fieldset}>
        <legend>Bracket size</legend>
        <SelectField
          id="song-count"
          name="songCount"
          label="Number of songs"
          value={songCount}
          options={sizeOptions}
          onChange={(value) =>
            setSongCount(
              bracketSizes.find((size) => String(size) === value) ?? songCount,
            )
          }
        />
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend>Song source</legend>
        <label className={ui.field} htmlFor="playlist-url">
          <span>{optionalLabel("Spotify playlist URL")}</span>
          <input
            id="playlist-url"
            name="playlistUrl"
            type="url"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={playlistUrl}
            onChange={(event) => setPlaylistUrl(event.target.value)}
            placeholder="https://open.spotify.com/playlist/..."
            className={ui.control}
            aria-describedby="playlist-help"
          />
        </label>
        <p id="playlist-help" className={styles.helpText}>
          Paste the link of a public playlist. Spotify&apos;s own editorial
          playlists cannot be read.
        </p>

        <SelectField
          id="decade-select"
          name="decade"
          label={optionalLabel("Decade")}
          value={decade}
          options={decadeOptions(genreSchema.safeParse(genre).data)}
          onChange={setDecade}
          disabled={hasPlaylist}
        />
        <SelectField
          id="genre-select"
          name="genre"
          label={optionalLabel("Genre")}
          value={genre}
          options={genreOptions(decadeSchema.safeParse(decade).data)}
          onChange={setGenre}
          disabled={hasPlaylist}
        />
      </fieldset>

      <Button type="submit">Start battle</Button>
    </form>
  );
};

export default BattleForm;
