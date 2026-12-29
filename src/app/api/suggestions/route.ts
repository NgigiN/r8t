import { NextResponse } from "next/server";
import { getConfig } from "@/server/config";
import { todayIn } from "@/server/days/dates";
import { logAuthEvent } from "@/server/log";
import { networkKey } from "@/server/network";
import { clearFailures, takeTry } from "@/server/rate-limit";
import { parseSuggestion } from "@/server/suggestions/input";
import { saveSuggestion } from "@/server/suggestions/store";
import { phoneToken, tokenMatches } from "@/server/suggestions/token";
import { timed } from "@/server/timed";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 1024;

/** The body as text, or null once it passes the limit, however long it claims to be. */
async function readBody(request: Request): Promise<string | null> {
  const chunks: Uint8Array[] = [];
  const reader = request.body?.getReader();
  let size = 0;
  for (let read = await reader?.read(); read && !read.done; read = await reader?.read()) {
    size += read.value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader?.cancel();
      return null;
    }
    chunks.push(read.value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

const answer = (status: number, headers: Record<string, string> = {}) =>
  new NextResponse(null, { status, headers: { "cache-control": "no-store", ...headers } });

/**
 * Takes one day's sleep and screen time from the owner's phone. The token can
 * do nothing else: it reads nothing back and never touches a saved day. With
 * no token made, this address does not exist.
 */
export async function POST(request: Request): Promise<Response> {
  return timed("POST /api/suggestions", async (requestId) => {
    const known = await phoneToken();
    if (known === null) return answer(404);

    const network = networkKey(request.headers);
    const gate = await takeTry("phone", network);
    if (!gate.allowed) {
      logAuthEvent("rate_limited", { requestId, action: "phone" });
      return answer(429, { "retry-after": String(gate.retryAfterSeconds) });
    }
    const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
    if (token === undefined || !tokenMatches(token, known.hash)) {
      logAuthEvent("phone_refused", { requestId });
      return answer(401);
    }
    await clearFailures("phone", network);

    const body = await readBody(request);
    if (body === null) return answer(413);
    const today = todayIn(getConfig().timeZone);
    const suggestion = parseSuggestion(body, today);
    if (suggestion === null) return answer(400);
    await saveSuggestion(suggestion, today);
    return answer(204);
  });
}
