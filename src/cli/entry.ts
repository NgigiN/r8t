import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import pino from "pino";
import { closeDb } from "@/server/db";
import { createLogger, logAuthEvent } from "@/server/log";
import { cliLogFd } from "./log";
import { main } from "./r8t";

/** Reads a line from the terminal without echoing it. */
function readHidden(prompt: string): Promise<string> {
  process.stdout.write(prompt);
  const muted = new Writable({ write: (_chunk, _encoding, done) => done() });
  const reader = createInterface({ input: process.stdin, output: muted, terminal: true });
  return new Promise((resolve) => {
    reader.question("", (answer) => {
      reader.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

const logger = createLogger(process.env, pino.destination({ fd: cliLogFd(), sync: true }));

try {
  process.exitCode = await main(process.argv.slice(2), {
    out: (line) => process.stdout.write(`${line}\n`),
    err: (line) => process.stderr.write(`${line}\n`),
    readPassword: readHidden,
    event: (name) => logAuthEvent(name, {}, logger),
  });
} finally {
  await closeDb();
}
