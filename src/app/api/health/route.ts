import { NextResponse } from "next/server";
import { checkDatabase } from "@/server/db";
import { timed } from "@/server/timed";

export const dynamic = "force-dynamic";

/** For uptime checks: signed out, and it says only ok or unavailable. */
export async function GET(): Promise<Response> {
  return timed("GET /api/health", async () => {
    const ok = await checkDatabase(2000);
    return NextResponse.json(
      { status: ok ? "ok" : "unavailable" },
      { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } },
    );
  });
}
