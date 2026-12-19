import styles from "./ProgressBar.module.css";

interface ProgressBarProps {
  current: number;
  total: number;
  label: string;
}

const ProgressBar = ({ current, total, label }: ProgressBarProps) => (
  <div className={styles.progressBar} aria-label={label}>
    <div className={styles.label}>{label}</div>
    <progress className={styles.track} value={current} max={total} />
  </div>
);

export default ProgressBar;
