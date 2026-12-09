import { type Algorithm, hash, verify } from "@node-rs/argon2";

// Algorithm is a const enum, which isolated modules cannot read: 2 is Argon2id.
const ARGON2ID: Algorithm = 2;

/** Every slot is taken and the waiting list is full: try again shortly. */
export class SlotsBusy extends Error {
  constructor() {
    super("Busy");
    this.name = "SlotsBusy";
  }
}

/**
 * Runs at most `size` jobs at once. Up to `maxWaiting` more wait their turn;
 * past that a job is refused with SlotsBusy rather than queued.
 */
export function createSlots(size: number, maxWaiting: number): <T>(job: () => Promise<T>) => Promise<T> {
  let running = 0;
  const waiting: (() => void)[] = [];
  return async (job) => {
    if (running < size) running += 1;
    else if (waiting.length >= maxWaiting) throw new SlotsBusy();
    // A finished job hands its slot straight to the next waiter.
    else await new Promise<void>((resolve) => waiting.push(resolve));
    try {
      return await job();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else running -= 1;
    }
  };
}

// argon2id at OWASP's minimum cost. Each hash takes about 19 MiB, so at
// most two run at once and a burst of sign-ins cannot exhaust memory; a
// short waiting list keeps the owner's sign-in from queueing behind a flood.
const OPTIONS = { algorithm: ARGON2ID, memoryCost: 19456, timeCost: 2, parallelism: 1 };
const slots = createSlots(2, 4);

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
