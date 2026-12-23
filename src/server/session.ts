import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./auth";
import { getDb } from "./db";
import { ownerExists } from "./setup";

export type Owner = { id: string; email: string };

// A session lasts 7 days and is refreshed daily; this caps it however often it is used.
const ABSOLUTE_LIMIT_MS = 30 * 24 * 60 * 60 * 1000;

async function currentSession() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return null;
  if (Date.now() - new Date(session.session.createdAt).getTime() > ABSOLUTE_LIMIT_MS) {
    await getDb().deleteFrom("session").where("id", "=", session.session.id).execute();
    return null;
  }
  return session;
}

/**
 * For home alone, which shows a signed-out visitor the public page: the
 * owner, or null when signed out. A fresh install still goes to setup, and
 * an owner without two-factor to enrol it.
 */
export async function ownerOrVisitor(): Promise<Owner | null> {
  if (!(await currentSession()) && (await ownerExists())) return null;
  return requireOwner();
}

/**
 * The gate for every page and server action: denies by default. Sends a
 * fresh install to setup, a signed-out visitor to sign-in, and an owner
 * without two-factor to enrol it.
 */
export async function requireOwner(options: { allowTwoFactorOff?: boolean } = {}): Promise<Owner> {
  const session = await currentSession();
  if (!session) redirect((await ownerExists()) ? "/sign-in" : "/setup");
  if (!session.user.twoFactorEnabled && !options.allowTwoFactorOff) redirect("/setup/two-factor");
  return { id: session.user.id, email: session.user.email };
}

/** For route handlers, which answer 401 instead of redirecting. */
export async function getOwnerForRoute(): Promise<Owner | null> {
  const session = await currentSession();
  if (!session?.user.twoFactorEnabled) return null;
  return { id: session.user.id, email: session.user.email };
}
