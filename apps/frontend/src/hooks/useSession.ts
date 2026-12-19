import { useEffect, useState } from "react";
import type { AuthSession, LoginRequest } from "@songbattle/contracts";
import {
  errorMessage,
  fetchSessionAPI,
  loginAPI,
  logoutAPI,
  sessionExpiredEvent,
} from "../services/api";

const loggedOut: AuthSession = { authRequired: true, username: null };

const endSession = async (): Promise<AuthSession> => {
  await logoutAPI();
  return loggedOut;
};

/** The visitor's login state and the actions that change it. */
export const useSession = () => {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetchSessionAPI().then(
      (current) => {
        if (active) setSession(current);
      },
      (loadError: unknown) => {
        if (active) setError(errorMessage(loadError));
      },
    );
    const expire = () =>
      setSession((current) => (current?.authRequired ? loggedOut : current));
    window.addEventListener(sessionExpiredEvent, expire);
    return () => {
      active = false;
      window.removeEventListener(sessionExpiredEvent, expire);
    };
  }, []);

  const change = async (request: () => Promise<AuthSession>) => {
    setError(null);
    setIsSubmitting(true);
    try {
      setSession(await request());
    } catch (changeError) {
      setError(errorMessage(changeError));
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    session,
    error,
    isSubmitting,
    logIn: (credentials: LoginRequest) => change(() => loginAPI(credentials)),
    logOut: () => change(endSession),
  };
};
