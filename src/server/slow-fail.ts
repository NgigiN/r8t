/**
 * Runs `fn`; a failure settles no sooner than `ms` after the start, so a
 * wrong password and an unknown account take the same time. Success returns
 * at once.
 */
export async function atLeast<T>(ms: number, fn: () => Promise<T>): Promise<T> {
  const started = Date.now();
  try {
    return await fn();
  } catch (error) {
    const wait = ms - (Date.now() - started);
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    throw error;
  }
}
