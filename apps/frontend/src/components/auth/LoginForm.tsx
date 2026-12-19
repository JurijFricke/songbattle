import type { FormEvent } from "react";
import type { LoginRequest } from "@songbattle/contracts";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import { classNames } from "../ui/class-names";
import ui from "../ui/ui.module.css";
import styles from "./AuthGate.module.css";

interface LoginFormProps {
  error: string | null;
  isSubmitting: boolean;
  onSubmit: (credentials: LoginRequest) => void;
}

const readCredentials = (form: HTMLFormElement): LoginRequest => {
  const data = new FormData(form);
  return {
    username: String(data.get("username")),
    password: String(data.get("password")),
  };
};

const LoginForm = ({ error, isSubmitting, onSubmit }: LoginFormProps) => {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(readCredentials(event.currentTarget));
  };

  return (
    <main className={styles.login}>
      <form
        className={classNames(ui.card, styles.loginCard)}
        onSubmit={handleSubmit}
      >
        <h1>Song Battle</h1>
        <p className={ui.muted}>This is a private app. Please log in.</p>
        <label className={ui.field}>
          Username
          <input
            className={ui.control}
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            required
          />
        </label>
        <label className={ui.field}>
          Password
          <input
            className={ui.control}
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        {error && <Alert>{error}</Alert>}
        <Button type="submit" disabled={isSubmitting}>
          Log in
        </Button>
      </form>
    </main>
  );
};

export default LoginForm;
