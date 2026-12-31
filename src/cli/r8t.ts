import type { AuthEvent } from "@/server/log";
import { NoOwner, resetPassword, resetTwoFactor } from "@/server/owner-admin";
import { PwnedCheckUnavailable } from "@/server/pwned";
import { createSetupCode, InvalidSetupInput, OwnerExists, PwnedPassword } from "@/server/setup";
import { makePhoneToken, revokePhoneToken } from "@/server/suggestions/token";
import { InputEnded } from "./prompt";
import { qrCode } from "./qr";

export type CliIo = {
  out(line: string): void;
  err(line: string): void;
  readPassword(prompt: string): Promise<string>;
  /** Writes an auth event to the app's structured log. */
  event(name: AuthEvent): void;
};

const USAGE = "usage: r8t <setup-code | reset-password | reset-two-factor | phone-token [--revoke]>";

/** Turns a known refusal into the one line the operator sees. */
function reason(error: unknown): string | null {
  if (error instanceof OwnerExists || error instanceof NoOwner || error instanceof InputEnded)
    return error.message;
  if (error instanceof PwnedPassword) return "This password appears in known data leaks. Choose another.";
  if (error instanceof PwnedCheckUnavailable)
    return "Couldn't check the password against known leaks. Try again.";
  if (error instanceof InvalidSetupInput) return "A password must be 8 to 128 characters.";
  return null;
}

async function run([command, ...flags]: string[], io: CliIo): Promise<number> {
  switch (command) {
    case "setup-code": {
      const code = await createSetupCode();
      io.out(`Your setup code, valid for one hour:\n\n  ${code}\n\nOpen r8t and paste it on the setup page.`);
      return 0;
    }
    case "reset-password": {
      const password = await io.readPassword("New password: ");
      if ((await io.readPassword("Again: ")) !== password) {
        io.err("The passwords do not match.");
        return 1;
      }
      await resetPassword(password);
      io.event("password_reset");
      io.out("Password reset. Every session is signed out.");
      return 0;
    }
    case "reset-two-factor":
      await resetTwoFactor();
      io.event("two_factor_reset");
      io.out("Two-factor is off and every session is signed out. Sign in to enrol it again.");
      return 0;
    case "phone-token": {
      if (flags.length === 1 && flags[0] === "--revoke") {
        const had = await revokePhoneToken();
        if (had) io.event("phone_token_revoked");
        io.out(
          had ? "The phone can no longer send anything. Its suggestions are deleted." : "There was no token.",
        );
        return 0;
      }
      if (flags.length > 0) break;
      const token = await makePhoneToken();
      io.event("phone_token_made");
      io.out(
        `The phone's token, shown only now. It replaces any earlier one.\n\n  ${token}\n\n${qrCode(token)}`,
      );
      return 0;
    }
    default:
  }
  io.err(USAGE);
  return 2;
}

/** The server commands. Exit 0 on success, 1 with a one-line reason, 2 on usage. */
export async function main(argv: string[], io: CliIo): Promise<number> {
  try {
    return await run(argv, io);
  } catch (error) {
    const line = reason(error);
    if (line === null) throw error;
    io.err(line);
    return 1;
  }
}
