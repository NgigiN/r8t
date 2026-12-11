import { PassThrough } from "node:stream";
import { describe, expect, it } from "vitest";
import { InputEnded, prompter } from "./prompt";

function piped() {
  const input = new PassThrough();
  let written = "";
  const prompt = prompter(input, (text) => (written += text));
  return { input, prompt, written: () => written };
}

describe("prompter", () => {
  it("reads both lines when they are piped in together", async () => {
    const t = piped();
    t.input.end("a brand new password\na brand new password\n");
    expect(await t.prompt.ask("New password: ")).toBe("a brand new password");
    expect(await t.prompt.ask("Again: ")).toBe("a brand new password");
    expect(t.written()).toBe("New password: \nAgain: \n");
    t.prompt.close();
  });

  it("waits for a line typed after the prompt", async () => {
    const t = piped();
    const answer = t.prompt.ask("New password: ");
    t.input.write("typed later\n");
    expect(await answer).toBe("typed later");
    t.prompt.close();
  });

  it("refuses when the input ends before the line it asks for", async () => {
    const t = piped();
    t.input.end("only one line\n");
    expect(await t.prompt.ask("New password: ")).toBe("only one line");
    await expect(t.prompt.ask("Again: ")).rejects.toBeInstanceOf(InputEnded);
    t.prompt.close();
  });

  it("does not touch the input until it asks", () => {
    const t = piped();
    t.prompt.close();
    expect(t.input.listenerCount("data")).toBe(0);
  });
});
