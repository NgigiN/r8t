import { createHash } from "node:crypto";

/** The leak check could not run: setting a password fails closed. */
export class PwnedCheckUnavailable extends Error {
  constructor(cause?: unknown) {
    super("The known-leaks check is unavailable", { cause });
    this.name = "PwnedCheckUnavailable";
  }
}

/**
 * True when Have I Been Pwned lists the password in a breach. Only the first
 * 5 characters of its SHA-1 leave this server; padding hides the answer's size.
 */
export async function isPwned(
  password: string,
  fetchFn: typeof fetch = fetch,
  timeoutMs = 3000,
): Promise<boolean> {
  const sha1 = createHash("sha1").update(password).digest("hex").toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);
  let body: string;
  try {
    const response = await fetchFn(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    body = await response.text();
  } catch (error) {
    throw new PwnedCheckUnavailable(error);
  }
  return body.split("\n").some((line) => {
    const [hashSuffix, count] = line.trim().split(":");
    return hashSuffix === suffix && Number(count) > 0;
  });
}
