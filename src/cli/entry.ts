import pino from "pino";
import { closeDb } from "@/server/db";
import { createLogger, logAuthEvent } from "@/server/log";
import { cliLogFd } from "./log";
import { prompter } from "./prompt";
import { main } from "./r8t";

const logger = createLogger(process.env, pino.destination({ fd: cliLogFd(), sync: true }));
const prompt = prompter(process.stdin, (text) => process.stdout.write(text));

try {
  process.exitCode = await main(process.argv.slice(2), {
    out: (line) => process.stdout.write(`${line}\n`),
    err: (line) => process.stderr.write(`${line}\n`),
    readPassword: prompt.ask,
    event: (name) => logAuthEvent(name, {}, logger),
  });
} finally {
  prompt.close();
  await closeDb();
}
