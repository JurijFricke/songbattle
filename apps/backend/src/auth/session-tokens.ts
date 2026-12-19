import { createHmac, randomBytes } from "node:crypto";
import { secureEquals } from "./secure-equals.js";

export const sessionLifetimeMs = 30 * 86_400_000;

type PasswordLookup = (name: string) => string | undefined;

/** Stateless signed tokens of the form "name.expiry.signature". */
export const createSessionTokens = (configuredSecret: string | undefined) => {
  // Without a configured secret, sessions end when the server restarts.
  const secret = configuredSecret ?? randomBytes(32).toString("hex");

  // The password is signed too, so changing or removing it ends the session.
  const sign = (name: string, expires: string, password: string): string =>
    createHmac("sha256", secret)
      .update(JSON.stringify([name, expires, password]))
      .digest("base64url");

  const issue = (name: string, password: string): string => {
    const expires = String(Date.now() + sessionLifetimeMs);
    const encodedName = Buffer.from(name).toString("base64url");
    return `${encodedName}.${expires}.${sign(name, expires, password)}`;
  };

  /** Returns the user name of a valid token, otherwise null. */
  const verify = (token: string, passwordOf: PasswordLookup): string | null => {
    const [encodedName, expires, signature] = token.split(".");
    if (!encodedName || !expires || !signature) return null;
    if (!(Number(expires) > Date.now())) return null;
    const name = Buffer.from(encodedName, "base64url").toString();
    const password = passwordOf(name);
    if (password === undefined) return null;
    return secureEquals(signature, sign(name, expires, password)) ? name : null;
  };

  return { issue, verify };
};
