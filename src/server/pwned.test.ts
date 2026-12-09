import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { isPwned, PwnedCheckUnavailable } from "./pwned";

const PASSWORD = "correct horse battery staple";
const sha1 = createHash("sha1").update(PASSWORD).digest("hex").toUpperCase();
const prefix = sha1.slice(0, 5);
const suffix = sha1.slice(5);

function answering(body: string, status = 200) {
  const calls: { url: string; headers: Headers }[] = [];
  const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), headers: new Headers(init?.headers) });
    return new Response(body, { status });
  }) as typeof fetch;
  return { calls, fetchFn };
}

describe("isPwned", () => {
  it("sends only the first 5 characters of the SHA-1, with padding asked for", async () => {
    const { calls, fetchFn } = answering("");
    await isPwned(PASSWORD, fetchFn);
    expect(calls[0]!.url).toBe(`https://api.pwnedpasswords.com/range/${prefix}`);
    expect(calls[0]!.headers.get("add-padding")).toBe("true");
    expect(calls[0]!.url).not.toContain(suffix);
  });

  it("is true when the rest of the hash is listed with a count", async () => {
    const { fetchFn } = answering(`0000000000000000000000000000000000A:3\r\n${suffix}:42\r\n`);
    await expect(isPwned(PASSWORD, fetchFn)).resolves.toBe(true);
  });

  it("is false when the hash is only a padding line with count 0", async () => {
    const { fetchFn } = answering(`${suffix}:0\r\n`);
    await expect(isPwned(PASSWORD, fetchFn)).resolves.toBe(false);
  });

  it("is false when the hash is not listed", async () => {
    const { fetchFn } = answering("0000000000000000000000000000000000A:3\r\n");
    await expect(isPwned(PASSWORD, fetchFn)).resolves.toBe(false);
  });

  it("throws PwnedCheckUnavailable on an error answer", async () => {
    const { fetchFn } = answering("down", 500);
    await expect(isPwned(PASSWORD, fetchFn)).rejects.toBeInstanceOf(PwnedCheckUnavailable);
  });

  it("throws PwnedCheckUnavailable when the service never answers", async () => {
    const silent = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(init.signal!.reason));
      })) as typeof fetch;
    await expect(isPwned(PASSWORD, silent, 50)).rejects.toBeInstanceOf(PwnedCheckUnavailable);
  });
});
