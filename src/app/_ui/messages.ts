import { SlotsBusy } from "@/server/password";
import { PwnedCheckUnavailable } from "@/server/pwned";
import { InvalidSetupInput, PwnedPassword, SetupRefused } from "@/server/setup";

export const WRONG_SIGN_IN = "Email or password is wrong.";
export const WRONG_CODE = "That code didn't match. Use the newest one in your authenticator app.";
export const CODES_LOCKED =
  "Too many wrong codes. Wait 15 minutes, then try again. If those tries weren't yours, someone may know your password: reset it on the server.";
export const BUSY = "r8t is busy. Try again in a moment.";

export function tooManyTries(retryAfterSeconds: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return `Too many tries. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}

/** The sentence a setup or password refusal shows, or null for an unexpected error. */
export function passwordMessage(error: unknown): string | null {
  if (error instanceof SlotsBusy) return BUSY;
  if (error instanceof SetupRefused) return "That setup code is wrong or has expired. Make a new one.";
  if (error instanceof PwnedPassword) return "This password appears in known data leaks. Choose another.";
  if (error instanceof PwnedCheckUnavailable)
    return "Couldn't check the password against known leaks. Try again.";
  if (error instanceof InvalidSetupInput)
    return error.field === "email"
      ? "Enter a valid email address."
      : "A password must be 8 to 128 characters.";
  return null;
}
