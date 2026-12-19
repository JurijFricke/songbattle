import type { ReactNode } from "react";
import { useSession } from "../../hooks/useSession";
import LoginForm from "./LoginForm";
import styles from "./AuthGate.module.css";

/** Shows the login form until the server accepts the visitor. */
const AuthGate = ({ children }: { children: ReactNode }) => {
  const { session, error, isSubmitting, logIn, logOut } = useSession();

  if (!session) {
    return (
      <p className={styles.status} role={error ? "alert" : "status"}>
        {error ?? "Loading..."}
      </p>
    );
  }

  if (session.authRequired && !session.username) {
    return (
      <LoginForm
        error={error}
        isSubmitting={isSubmitting}
        onSubmit={(credentials) => void logIn(credentials)}
      />
    );
  }

  return (
    <>
      {session.authRequired && (
        <button
          type="button"
          className={styles.logout}
          onClick={() => void logOut()}
        >
          Log out
        </button>
      )}
      {children}
    </>
  );
};

export default AuthGate;
