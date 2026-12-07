import { describe, expect, it, vi } from "vitest";

const installDefaultPolicy = vi.hoisted(() => vi.fn());
vi.mock("./lib/trusted-types", () => ({ installDefaultPolicy }));

describe("instrumentation-client", () => {
  it("installs the default Trusted Types policy before the app's code runs", async () => {
    await import("./instrumentation-client");
    expect(installDefaultPolicy).toHaveBeenCalledOnce();
  });
});
