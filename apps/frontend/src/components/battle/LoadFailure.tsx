import Alert from "../ui/Alert";
import Button from "../ui/Button";
import styles from "./LoadFailure.module.css";

interface LoadFailureProps {
  message: string;
  onRetry: () => void;
  onExit: () => void;
}

const LoadFailure = ({ message, onRetry, onExit }: LoadFailureProps) => (
  <div className={styles.failure}>
    <Alert>{message}</Alert>
    <div className={styles.actions}>
      <Button onClick={onRetry}>Try again</Button>
      <Button variant="secondary" onClick={onExit}>
        Back to menu
      </Button>
    </div>
  </div>
);

export default LoadFailure;
