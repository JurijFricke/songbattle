import { useState, type ReactNode } from "react";
import { classNames } from "./ui/class-names";
import ui from "./ui/ui.module.css";
import styles from "./Accordion.module.css";

interface AccordionProps {
  title: string;
  children: ReactNode;
}

const Accordion = ({ title, children }: AccordionProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={classNames(ui.card, styles.accordion)}>
      <button
        type="button"
        className={styles.header}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className={styles.title}>{title}</span>
        <span
          className={classNames(styles.icon, isOpen && styles.open)}
          aria-hidden="true"
        >
          +
        </span>
      </button>
      <div
        className={classNames(styles.content, isOpen && styles.open)}
        inert={!isOpen}
      >
        {children}
      </div>
    </div>
  );
};

export default Accordion;
