import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "../services/api";

interface Settled<T> {
  load: () => Promise<T>;
  attempt: number;
  data?: T;
  error?: string;
}

/**
 * Runs `load` and reports its outcome. `load` must be stable (a module function
 * or memoised), as a new one starts a new request.
 */
export const useAsync = <T>(load: () => Promise<T>) => {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);

  useEffect(() => {
    let active = true;
    const settle = (outcome: Pick<Settled<T>, "data" | "error">) => {
      if (active) setSettled({ load, attempt, ...outcome });
    };
    load().then(
      (data) => settle({ data }),
      (error: unknown) => settle({ error: errorMessage(error) }),
    );
    return () => {
      active = false;
    };
  }, [load, attempt]);

  const retry = useCallback(() => setAttempt((previous) => previous + 1), []);
  // An outcome of an earlier request counts as still loading.
  const current =
    settled?.load === load && settled.attempt === attempt ? settled : null;

  return {
    data: current?.data,
    error: current?.error,
    isLoading: !current,
    retry,
  };
};
