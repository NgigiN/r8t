import { afterEach, describe, expect, it, vi } from "vitest";

const bootCheck = vi.hoisted(() => vi.fn());
vi.mock("./server/boot", () => ({ bootCheck }));

const { register } = await import("./instrumentation");

afterEach(() => {
  vi.unstubAllEnvs();
  bootCheck.mockReset();
});

describe("register", () => {
  it("runs the boot check in the node runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    await register();
    expect(bootCheck).toHaveBeenCalledOnce();
  });

  it("skips it in the edge runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge");
    await register();
    expect(bootCheck).not.toHaveBeenCalled();
  });
});
