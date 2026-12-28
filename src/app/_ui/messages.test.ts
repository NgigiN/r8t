import { describe, expect, it } from "vitest";
import { SlotsBusy } from "@/server/password";
import { PwnedCheckUnavailable } from "@/server/pwned";
import { InvalidSetupInput, PwnedPassword, SetupRefused } from "@/server/setup";
import { CODES_LOCKED, passwordMessage, tooManyTries } from "./messages";

describe("tooManyTries", () => {
  it("rounds up to whole minutes", () => {
    expect(tooManyTries(840)).toBe("Too many tries. Try again in 14 minutes.");
    expect(tooManyTries(20)).toBe("Too many tries. Try again in 1 minute.");
  });
});

describe("CODES_LOCKED", () => {
  it("names the lock's 15 minutes and what to do if it wasn't the owner", () => {
    expect(CODES_LOCKED).toContain("Wait 15 minutes, then try again.");
    expect(CODES_LOCKED).toContain("reset it on the server.");
  });
});

describe("passwordMessage", () => {
  it("says what went wrong and what to do", () => {
    expect(passwordMessage(new SetupRefused())).toBe(
      "That setup code is wrong or has expired. Make a new one.",
    );
    expect(passwordMessage(new PwnedPassword())).toBe(
      "This password appears in known data leaks. Choose another.",
    );
    expect(passwordMessage(new PwnedCheckUnavailable())).toBe(
      "Couldn't check the password against known leaks. Try again.",
    );
    expect(passwordMessage(new InvalidSetupInput("password"))).toBe(
      "A password must be 8 to 128 characters.",
    );
    expect(passwordMessage(new InvalidSetupInput("email"))).toBe("Enter a valid email address.");
    expect(passwordMessage(new SlotsBusy())).toBe("r8t is busy. Try again in a moment.");
  });

  it("leaves an unexpected error to the error page", () => {
    expect(passwordMessage(new Error("boom"))).toBeNull();
  });
});
