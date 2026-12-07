import { getDb, getPool } from "@/server/db";

/** Empties every table except the migration record, between tests. */
export async function resetDatabase(): Promise<void> {
  await getPool().query(`
    DO $$
    DECLARE t text;
    BEGIN
      FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'schema_migrations' LOOP
        EXECUTE format('TRUNCATE %I RESTART IDENTITY CASCADE', t);
      END LOOP;
    END $$;
  `);
}

export async function closeDatabase(): Promise<void> {
  await getDb().destroy();
}
