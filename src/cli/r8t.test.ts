import { beforeEach, describe, expect, it, vi } from "vitest";

const server = vi.hoisted(() => ({
  createSetupCode: vi.fn<() => Promise<string>>(),
  resetPassword: vi.fn<(password: string) => Promise<void>>(),
  resetTwoFactor: vi.fn<() => Promise<void>>(),
  makePhoneToken: vi.fn<() => Promise<string>>(),
  revokePhoneToken: vi.fn<() => Promise<boolean>>(),
}));
vi.mock("@/server/suggestions/token", () => ({
  makePhoneToken: server.makePhoneToken,
  revokePhoneToken: server.revokePhoneToken,
}));
vi.mock("@/server/setup", async (original) => ({
  ...(await original<typeof import("@/server/setup")>()),
  createSetupCode: server.createSetupCode,
}));
vi.mock("@/server/owner-admin", async (original) => ({
  ...(await original<typeof import("@/server/owner-admin")>()),
  resetPassword: server.resetPassword,
  resetTwoFactor: server.resetTwoFactor,
}));

const { main } = await import("./r8t");
const { OwnerExists } = await import("@/server/setup");
const { InputEnded } = await import("./prompt");

function io(passwords: string[] = []) {
  const out: string[] = [];
  const err: string[] = [];
  const events: string[] = [];
  return {
    out,
    err,
    events,
    io: {
      out: (line: string) => out.push(line),
      err: (line: string) => err.push(line),
      readPassword: async () => passwords.shift() ?? "",
      event: (name: string) => events.push(name),
    },
  };
}

beforeEach(() => vi.resetAllMocks());

describe("r8t", () => {
  it("shows usage and exits 2 for an unknown command", async () => {
    const t = io();
    expect(await main(["dance"], t.io)).toBe(2);
    expect(t.err.join("\n")).toContain(
      "usage: r8t <setup-code | reset-password | reset-two-factor | phone-token [--revoke]>",
    );
  });

  it("prints a setup code to the terminal", async () => {
    server.createSetupCode.mockResolvedValue("abc123");
    const t = io();
    expect(await main(["setup-code"], t.io)).toBe(0);
    expect(t.out.join("\n")).toContain("abc123");
  });

  it("refuses a setup code once the owner exists", async () => {
    server.createSetupCode.mockRejectedValue(new OwnerExists());
    const t = io();
    expect(await main(["setup-code"], t.io)).toBe(1);
    expect(t.err).toEqual(["An owner already exists."]);
  });

  it("resets the password when both entries match", async () => {
    const t = io(["a brand new password", "a brand new password"]);
    expect(await main(["reset-password"], t.io)).toBe(0);
    expect(server.resetPassword).toHaveBeenCalledWith("a brand new password");
    expect(t.events).toEqual(["password_reset"]);
  });

  it("says so when the input ends before the password", async () => {
    const t = io();
    t.io.readPassword = async () => {
      throw new InputEnded();
    };
    expect(await main(["reset-password"], t.io)).toBe(1);
    expect(server.resetPassword).not.toHaveBeenCalled();
    expect(t.err).toEqual(["The input ended before a password was given."]);
    expect(t.events).toEqual([]);
  });

  it("refuses when the two entries differ", async () => {
    const t = io(["a brand new password", "a different password"]);
    expect(await main(["reset-password"], t.io)).toBe(1);
    expect(server.resetPassword).not.toHaveBeenCalled();
    expect(t.err).toEqual(["The passwords do not match."]);
    expect(t.events).toEqual([]);
  });

  it("resets two-factor", async () => {
    const t = io();
    expect(await main(["reset-two-factor"], t.io)).toBe(0);
    expect(server.resetTwoFactor).toHaveBeenCalledOnce();
    expect(t.events).toEqual(["two_factor_reset"]);
  });

  it("prints the phone's token once, as text and as a code to scan", async () => {
    server.makePhoneToken.mockResolvedValue("abc123");
    const t = io();
    expect(await main(["phone-token"], t.io)).toBe(0);
    expect(t.out.join("\n")).toMatch(/^ {2}abc123$/m);
    expect(t.out.join("\n")).toContain("█");
    expect(t.events).toEqual(["phone_token_made"]);
  });

  it("turns the phone off with --revoke, without making a token", async () => {
    server.revokePhoneToken.mockResolvedValue(true);
    const t = io();
    expect(await main(["phone-token", "--revoke"], t.io)).toBe(0);
    expect(server.makePhoneToken).not.toHaveBeenCalled();
    expect(t.events).toEqual(["phone_token_revoked"]);
  });

  it("makes no token when a flag is misspelt, which would replace the one in use", async () => {
    const t = io();
    expect(await main(["phone-token", "--revoek"], t.io)).toBe(2);
    expect(server.makePhoneToken).not.toHaveBeenCalled();
  });
});
