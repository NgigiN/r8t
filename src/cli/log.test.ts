import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pino from "pino";
import { describe, expect, it } from "vitest";
import { createLogger, logAuthEvent } from "@/server/log";
import { cliLogFd } from "./log";

describe("cliLogFd", () => {
  it("opens the app's log when it can", () => {
    const path = join(mkdtempSync(join(tmpdir(), "r8t-")), "app.log");
    const destination = pino.destination({ fd: cliLogFd(path), sync: true });
    logAuthEvent(
      "password_reset",
      {},
      createLogger({ NODE_ENV: "production", R8T_VERSION: "1.2.3" }, destination),
    );
    expect(JSON.parse(readFileSync(path, "utf8"))).toMatchObject({ event: "password_reset" });
  });

  it("falls back to standard error when it cannot", () => {
    expect(cliLogFd(join(tmpdir(), "no-such-dir", "app.log"))).toBe(2);
  });
});
