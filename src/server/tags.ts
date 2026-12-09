import "server-only";
import { sql, type Transaction } from "kysely";
import type { Database } from "@/server/db";

/**
 * The ids of the named tags, adding the ones that don't exist yet. Tags match
 * by name regardless of case, so a tag keeps the spelling it was first saved
 * with. Postgres lowercases both sides: JavaScript's toLowerCase disagrees
 * with lower() on letters such as Σ and İ, and would miss the tag.
 */
export async function tagIdsFor(tx: Transaction<Database>, names: string[]): Promise<string[]> {
  if (names.length === 0) return [];
  await tx
    .insertInto("tags")
    .values(names.map((name) => ({ name })))
    .onConflict((conflict) => conflict.expression(sql`lower(name)`).doNothing())
    .execute();
  const tags = await tx
    .selectFrom("tags")
    .select("id")
    .where(
      sql`lower(name)`,
      "in",
      names.map((name) => sql<string>`lower(${name})`),
    )
    .execute();
  return tags.map((tag) => tag.id);
}
