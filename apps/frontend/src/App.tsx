import { Suspense, lazy, useState } from "react";
import AppHeader from "./components/AppHeader";
import AuthGate from "./components/auth/AuthGate";
import StartMenu from "./components/menu/StartMenu";
import type { BattleSetup } from "./domain/battle-setup";
import { forgetBattle, loadBattle } from "./services/saved-battle";
import styles from "./App.module.css";

// The battle pulls in confetti, which the menu does not need.
const SongBattle = lazy(() => import("./components/battle/SongBattle"));

/** Switches between the menu and a running battle. */
const Game = () => {
  const [saved, setSaved] = useState(loadBattle);
  const [setup, setSetup] = useState<BattleSetup | null>(saved?.setup ?? null);
  const exit = () => {
    forgetBattle();
    setSaved(null);
    setSetup(null);
  };

  return (
    <div className={styles.appContainer}>
      <a className="skipLink" href="#main-content">
        Skip to main content
      </a>
      <AppHeader compact={setup !== null} />
      <main id="main-content" className={styles.mainContent} tabIndex={-1}>
        {setup ? (
          <Suspense fallback={<div role="status">Loading game...</div>}>
            <SongBattle setup={setup} saved={saved} onExit={exit} />
          </Suspense>
        ) : (
          <StartMenu onStart={setSetup} />
        )}
      </main>
    </div>
  );
};

const App = () => (
  <AuthGate>
    <Game />
  </AuthGate>
);

export default App;
