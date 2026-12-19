/** Concurrent calls with the same key share one running promise. */
export const createSingleFlight = <T>() => {
  const pending = new Map<string, Promise<T>>();
  return (key: string, start: () => Promise<T>): Promise<T> => {
    const running = pending.get(key);
    if (running) return running;
    const request = start().finally(() => pending.delete(key));
    pending.set(key, request);
    return request;
  };
};
