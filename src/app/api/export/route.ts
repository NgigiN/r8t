import { NextResponse } from "next/server";
import { getConfig } from "@/server/config";
import { todayIn } from "@/server/days/dates";
import { exportAll } from "@/server/export/store";
import { getOwnerForRoute } from "@/server/session";
import { timed } from "@/server/timed";

export const dynamic = "force-dynamic";

/** The owner's entries as one JSON file to keep. */
export async function GET(): Promise<Response> {
  return timed("GET /api/export", async () => {
    if ((await getOwnerForRoute()) === null) {
      return NextResponse.json({ error: "Sign in to export." }, { status: 401 });
    }
    const now = new Date();
    return new Response(JSON.stringify(await exportAll(now), null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="r8t-${todayIn(getConfig().timeZone, now)}.json"`,
        "cache-control": "no-store",
      },
    });
  });
}
