import { createInterface, type Interface } from "node:readline";
import { Writable, type Readable } from "node:stream";

export class InputEnded extends Error {
  constructor() {
    super("The input ended before a password was given.");
  }
}

/**
 * Asks for one line at a time, through one reader for the whole run: a reader
 * per question loses the second line when both are piped in together. A
 * terminal does not echo what is typed. The input is not read until the
 * first question.
 */
export function prompter(input: Readable & { isTTY?: boolean }, write: (text: string) => void) {
  let reader: Interface | null = null;
  let lines: AsyncIterator<string> | null = null;
  return {
    async ask(prompt: string): Promise<string> {
      if (reader === null) {
        const muted = new Writable({ write: (_chunk, _encoding, done) => done() });
        reader = createInterface({ input, output: muted, terminal: input.isTTY === true });
        lines = reader[Symbol.asyncIterator]();
      }
      write(prompt);
      const next = await lines!.next();
      write("\n");
      if (next.done) throw new InputEnded();
      return next.value;
    },
    close(): void {
      reader?.close();
    },
  };
}
