export interface AppErrorExtras {
  details?: unknown;
  retryAfterSeconds?: number | undefined;
}

/** An error with an HTTP status whose message is safe to show to the player. */
export class AppError extends Error {
  public constructor(
    public readonly status: number,
    message: string,
    public readonly extras: AppErrorExtras = {},
  ) {
    super(message);
    this.name = "AppError";
  }
}
