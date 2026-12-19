import type { BattleSetup } from "../../domain/battle-setup";
import Accordion from "../Accordion";
import HallOfFame from "../HallOfFame";
import { classNames } from "../ui/class-names";
import ui from "../ui/ui.module.css";
import BattleForm from "./BattleForm";
import styles from "./StartMenu.module.css";

const StartMenu = ({ onStart }: { onStart: (setup: BattleSetup) => void }) => (
  <div className={styles.menu}>
    <div className={styles.menuLayout}>
      <section
        className={classNames(ui.card, styles.startCard)}
        aria-labelledby="start-heading"
      >
        <p className={ui.eyebrow}>Build your bracket</p>
        <h2 id="start-heading">Choose your battle</h2>
        <p className={styles.intro}>
          Pick a pool, then listen to both contenders before you vote.
        </p>
        <BattleForm labelledBy="start-heading" onStart={onStart} />
      </section>

      <aside className={styles.hallOfFame} aria-label="Hall of Fame">
        <Accordion title="Hall of Fame">
          <HallOfFame />
        </Accordion>
      </aside>
    </div>
  </div>
);

export default StartMenu;
