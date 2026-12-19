import ui from "./ui/ui.module.css";
import styles from "./AppHeader.module.css";

/** The full banner on the menu; a slim title bar during a battle. */
const AppHeader = ({ compact }: { compact: boolean }) => (
  <header className={compact ? styles.compact : styles.banner}>
    {!compact && <p className={ui.eyebrow}>Spotify-powered tournament</p>}
    <h1>Song Battle</h1>
    {!compact && (
      <p className={styles.subtitle}>
        Listen first. Choose carefully. Crown a champion.
      </p>
    )}
  </header>
);

export default AppHeader;
