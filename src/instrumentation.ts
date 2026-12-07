/** Runs once when the server starts. Node only: the Edge bundle has no boot check. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { bootCheck } = await import("./server/boot");
  bootCheck();
}
