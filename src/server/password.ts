import { type Algorithm, hash, verify } from "@node-rs/argon2";

// Algorithm is a const enum, which isolated modules cannot read: 2 is Argon2id.
const ARGON2ID: Algorithm = 2;

/** Runs at most `size` jobs at once; the rest wait their turn. */
export function createSlots(size: number): <T>(job: () => Promise<T>) => Promise<T> {
  let running = 0;
  const waiting: (() => void)[] = [];
  return async (job) => {
    if (running >= size) await new Promise<void>((resolve) => waiting.push(resolve));
    running += 1;
    try {
      return await job();
    } finally {
      running -= 1;
      waiting.shift()?.();
    }
  };
}

// argon2id at OWASP's minimum cost. Each hash takes about 19 MiB, so at
// most two run at once and a burst of sign-ins cannot exhaust memory.
const OPTIONS = { algorithm: ARGON2ID, memoryCost: 19456, timeCost: 2, parallelism: 1 };
const slots = createSlots(2);

export function hashPassword(password: string): Promise<string> {
  return slots(() => hash(password, OPTIONS));
}

export function verifyPassword({
  hash: stored,
  password,
}: {
  hash: string;
  password: string;
}): Promise<boolean> {
  return slots(async () => {
    try {
      return await verify(stored, password);
    } catch {
      return false;
    }
  });
}
