import "server-only";
import { type RawBuilder, sql } from "kysely";
import { KINDS } from "@/kinds";

const TEXT_MAX = 100;
const WORDS_MAX = 8;
/** What a row shows of the line a word was found in, starting a little before the word. */
const FOUND_MAX = 200;
const FOUND_LEAD = 40;

/** What was asked for, tidied for the search box, and its words: at most 8, in at most 100 characters. */
export function parseSearch(value: string | string[] | undefined): { text: string; words: string[] } {
  if (typeof value !== "string") return { text: "", words: [] };
  // Postgres refuses a NUL in text, so control characters count as spaces.
  const text = Array.from(value.replace(/[\p{Cc}\s]+/gu, " ").trim())
    .slice(0, TEXT_MAX)
    .join("")
    .trim();
  return { text, words: text === "" ? [] : text.split(" ").slice(0, WORDS_MAX) };
}

const fieldKeys = (...types: string[]) => [
  ...new Set(
    KINDS.flatMap((kind) => kind.fields.filter(({ type }) => types.includes(type)).map(({ key }) => key)),
  ),
];

/** What a day's own row holds, and a thing's, the line the library shows first. */
const DAY_NOTES = sql<string>`concat_ws(chr(10), days.best_moment, days.did, days.better, days.work_blocker)`;
const THING_NOTES = sql<string>`concat_ws(chr(10), things.why,
  ${sql.join(fieldKeys("text", "longText").map((key) => sql`things.details -> 'fields' ->> ${sql.lit(key)}`))},
  ${sql.join(
    fieldKeys("list").map(
      (key) => sql`(select string_agg(item #>> '{}', chr(10))
        from jsonb_path_query(things.details -> 'fields', ${sql.lit(`$.${key}[*]`)}) as item)`,
    ),
  )})`;

/** In any case. The built-in rules know every alphabet and are twice as fast as a language's own. */
const lower = (text: RawBuilder<unknown>) => sql<string>`lower(${text} collate pg_c_utf8)`;
const holds = (text: RawBuilder<string>, word: string) =>
  sql<boolean>`strpos(${lower(text)}, ${lower(sql`${word}::text`)}) > 0`;

/**
 * Whether a row of the table holds every word, as any part of a word. It finds
 * the ids that do in one pass, not row by row: each row's own text is put in
 * lower case once, whatever the number of words, and the words it keeps in
 * other tables are looked up once for each word.
 */
function hasWords(
  table: "days" | "things",
  words: string[],
  text: RawBuilder<string>,
  elsewhere: (word: string) => RawBuilder<unknown>,
): RawBuilder<boolean> {
  if (words.length === 0) return sql<boolean>`true`;
  const tests = words.map(
    (word) => sql`(strpos(own.text, ${lower(sql`${word}::text`)}) > 0 or own.id in (${elsewhere(word)}))`,
  );
  const from = sql.table(table);
  return sql<boolean>`${from}.id in (
    select own.id from (select ${from}.id, ${lower(text)} as text from ${from} offset 0) as own
    where ${sql.join(tests, sql` and `)})`;
}

/** For a query on `days`. */
export const dayHas = (words: string[]) =>
  hasWords(
    "days",
    words,
    DAY_NOTES,
    (word) => sql`select day_id from good_things where ${holds(sql`concat_ws(chr(10), what, why)`, word)}
      union all select day_id from workouts where ${holds(sql`kind`, word)}
      union all select day_id from day_tags join tags on tags.id = tag_id where ${holds(sql`name`, word)}`,
  );

/** For a query on `things`. */
export const thingHas = (words: string[]) =>
  hasWords(
    "things",
    words,
    sql<string>`concat_ws(chr(10), things.name, ${THING_NOTES})`,
    (word) =>
      sql`select thing_id from thing_tags join tags on tags.id = tag_id where ${holds(sql`name`, word)}`,
  );

/** The first line that holds the first word it can, cut around that word; null when no line does. */
function foundLine(text: RawBuilder<string>, words: string[]): RawBuilder<string | null> {
  if (words.length === 0) return sql<string | null>`null`;
  return sql<string | null>`(select case when at > ${sql.lit(FOUND_LEAD)}
      then '…' || substr(line, at - ${sql.lit(FOUND_LEAD / 2)}, ${sql.lit(FOUND_MAX)})
      else left(line, ${sql.lit(FOUND_MAX)}) end
    from unnest(${words}::text[]) with ordinality as asked (word, n),
      string_to_table(${text}, chr(10)) with ordinality as lines (line, m),
      strpos(${lower(sql`line`)}, ${lower(sql`word`)}) as at
    where at > 0 order by n, m limit 1)`;
}

export const dayFound = (words: string[]) =>
  foundLine(
    sql<string>`concat_ws(chr(10), ${DAY_NOTES},
      (select string_agg(concat_ws(chr(10), what, why), chr(10) order by position) from good_things where day_id = days.id),
      (select string_agg(kind, chr(10) order by position) from workouts where day_id = days.id),
      (select string_agg(name, chr(10) order by name) from day_tags join tags on tags.id = tag_id where day_id = days.id))`,
    words,
  );
export const thingFound = (words: string[]) =>
  foundLine(
    sql<string>`concat_ws(chr(10), ${THING_NOTES},
      (select string_agg(name, chr(10) order by name) from thing_tags join tags on tags.id = tag_id where thing_id = things.id))`,
    words,
  );
