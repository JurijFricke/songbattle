import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { AuthSession } from "@songbattle/contracts";
import {
  ApiError,
  fetchSessionAPI,
  loginAPI,
  logoutAPI,
  sessionExpiredEvent,
} from "../services/api";
import styles from "./AuthGate.module.css";

const messageFor = (error: unknown): string =>
  error instanceof ApiError
    ? error.message
    : "Something went wrong. Please try again.";

/** Shows the login form until the server accepts the visitor. */
const AuthGate = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetchSessionAPI()
      .then((current) => {
        if (active) setSession(current);
      })
      .catch((loadError: unknown) => {
        if (active) setError(messageFor(loadError));
      });
    const expire = () =>
      setSession((current) =>
        current?.authRequired ? { ...current, username: null } : current,
      );
    window.addEventListener(sessionExpiredEvent, expire);
    return () => {
      active = false;
      window.removeEventListener(sessionExpiredEvent, expire);
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    setIsSubmitting(true);
    try {
      setSession(
        await loginAPI(
          String(form.get("username")),
          String(form.get("password")),
        ),
      );
    } catch (loginError) {
      setError(messageFor(loginError));
    } finally {
      setIsSubmitting(false);
    }
  };

  const logout = async () => {
    try {
      await logoutAPI();
      setSession({ authRequired: true, username: null });
    } catch (logoutError) {
      setError(messageFor(logoutError));
    }
  };

  if (!session) {
    return (
      <p className={styles.status} role={error ? "alert" : "status"}>
        {error ?? "Loading..."}
      </p>
    );
  }

  if (session.authRequired && !session.username) {
    return (
      <main className={styles.login}>
        <form className={styles.card} onSubmit={(e) => void handleSubmit(e)}>
          <h1>Song Battle</h1>
          <p className={styles.hint}>This is a private app. Please log in.</p>
          <label>
            Username
            <input
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              required
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={isSubmitting}>
            Log in
          </button>
        </form>
      </main>
    );
  }

  return (
    <>
      {session.authRequired && (
        <button
          type="button"
          className={styles.logout}
          onClick={() => void logout()}
        >
          Log out
        </button>
      )}
      {children}
    </>
  );
};

export default AuthGate;
