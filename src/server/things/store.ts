import "server-only";
import { sql } from "kysely";
import { jsonArrayFrom } from "kysely/helpers/postgres";
import { getKind, KIND_KEYS } from "@/kinds";
import { detailsSchema } from "@/kinds/details";
import type { Kind, ThingDetails } from "@/kinds/types";
import { getDb } from "@/server/db";
import { tagIdsFor } from "@/server/tags";
import type { ThingInput } from "./input";

/** A saved thing, with the version a form opened on it must send back to save it again. */
export type SavedThing = ThingInput & { id: string; version: number };

export type ThingSummary = { id: string; kind: string; name: string; date: string; stars: number };

const SUMMARY = ["id", "kind", "name", "date", "stars"] as const;

/** The thing's columns, as ThingInput names them. */
function thingColumns(thing: ThingInput) {
  return {
    name: thing.name,
    date: thing.date,
    stars: thing.stars,
    why: thing.why,
    again: thing.again,
    cost_minor: thing.cost?.minor ?? null,
    currency: thing.cost?.currency ?? null,
    details: thing.details,
  };
}

/**
 * The stored details with this kind's own fields and scores replaced. Keys the
 * kind doesn't know stay: a later release wrote them, and an edit made after a
 * rollback must not drop them.
 */
function mergedDetails(kind: Kind, details: ThingDetails) {
  const part = (name: "fields" | "scores") => {
    const known = kind[name].map((entry) => entry.key);
    return sql`(things.details -> ${sql.lit(name)}) - ${known}::text[] || ${JSON.stringify(details[name])}::jsonb`;
  };
  return sql<ThingDetails>`things.details || jsonb_build_object('fields', ${part("fields")}, 'scores', ${part("scores")})`;
}

/**
 * Saves a new thing (`target` null), or an edit over the version and kind its
 * form was opened with. Its tags are rewritten in the same transaction. The
 * details are checked against the kind first; an unknown kind or details the
 * kind does not allow throw. An edit keeps stored details the kind doesn't know. Gives the thing's id, or null, writing nothing,
 * when the thing changed since that version, was deleted, or is of another
 * kind, so a stale form never overwrites newer notes.
 */
export async function saveThing(
  thing: ThingInput,
  target: { id: string; version: number } | null,
): Promise<string | null> {
  const kind = getKind(thing.kind);
  if (!kind) throw new Error("saveThing: the kind is not in the registry");
  const details = detailsSchema(kind).parse(thing.details);
  const columns = { ...thingColumns(thing), details };

  return getDb()
    .transaction()
    .execute(async (tx) => {
      const row =
        target === null
          ? await tx
              .insertInto("things")
              .values({ kind: kind.key, ...columns })
              .returning("id")
              .executeTakeFirst()
          : await tx
              .updateTable("things")
              .set({
                ...columns,
                details: mergedDetails(kind, details),
                version: sql`version + 1`,
                updated_at: sql`now()`,
              })
              .where("id", "=", target.id)
              .where("version", "=", target.version)
              .where("kind", "=", kind.key)
              .returning("id")
              .executeTakeFirst();
      if (!row) return null;

      await tx.deleteFrom("thing_tags").where("thing_id", "=", row.id).execute();
      const tagIds = await tagIdsFor(tx, thing.tags);
      if (tagIds.length > 0) {
        await tx
          .insertInto("thing_tags")
          .values(tagIds.map((tag_id) => ({ thing_id: row.id, tag_id })))
          .execute();
      }
      return row.id;
    });
}

/** The thing with `id` and its version, or null when there is none or its kind is gone. A failed read throws. */
export async function getThing(id: string): Promise<SavedThing | null> {
  const row = await getDb()
    .selectFrom("things")
    .selectAll("things")
    .select((eb) =>
      jsonArrayFrom(
        eb
          .selectFrom("thing_tags")
          .innerJoin("tags", "tags.id", "thing_tags.tag_id")
          .select("tags.name")
          .whereRef("thing_tags.thing_id", "=", "things.id")
          .orderBy(sql`lower(tags.name)`),
      ).as("tags"),
    )
    .where("id", "=", id)
    .where("kind", "in", KIND_KEYS)
    .executeTakeFirst();
  if (!row) return null;
  return {
    id: row.id,
    version: row.version,
    kind: row.kind,
    name: row.name,
    date: row.date,
    stars: row.stars,
    why: row.why,
    again: row.again,
    cost:
      row.cost_minor === null || row.currency === null
        ? null
        : { minor: row.cost_minor, currency: row.currency },
    tags: row.tags.map((tag) => tag.name),
    details: row.details,
  };
}

/** Deletes the thing with its tag links, keeping its day and its tags. Gives its date, or null if there was none. */
export async function deleteThing(id: string): Promise<{ date: string } | null> {
  const row = await getDb().deleteFrom("things").where("id", "=", id).returning("date").executeTakeFirst();
  return row ?? null;
}

/** The things of one date, oldest first, at most 50. */
export async function thingsOn(date: string): Promise<ThingSummary[]> {
  return getDb()
    .selectFrom("things")
    .select(SUMMARY)
    .where("date", "=", date)
    .where("kind", "in", KIND_KEYS)
    .orderBy("created_at")
    .orderBy("id")
    .limit(50)
    .execute();
}

/** The newest things of any kind, by date and then by when they were saved. */
export async function recentThings(limit: number): Promise<ThingSummary[]> {
  return getDb()
    .selectFrom("things")
    .select(SUMMARY)
    .where("kind", "in", KIND_KEYS)
    .orderBy("date", "desc")
    .orderBy("created_at", "desc")
    .orderBy("id")
    .limit(limit)
    .execute();
}

/** Past values of a kind's list field (a movie's genres), most used first, each in its most used spelling. */
export async function listSuggestions(kind: string, field: string, limit = 50): Promise<string[]> {
  const { rows } = await sql<{ value: string }>`
    select mode() within group (order by v) as value
    from things cross join lateral jsonb_array_elements_text(things.details -> 'fields' -> ${field}) as v
    where things.kind = ${kind} and jsonb_typeof(things.details -> 'fields' -> ${field}) = 'array'
    group by lower(v)
    order by count(*) desc, lower(v)
    limit ${limit}
  `.execute(getDb());
  return rows.map((row) => row.value);
}
