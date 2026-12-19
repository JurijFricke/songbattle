import type { ReactNode } from "react";
import styles from "./ui.module.css";

const Alert = ({ children }: { children: ReactNode }) => (
  <div className={styles.alert} role="alert">
    {children}
  </div>
);

export default Alert;
