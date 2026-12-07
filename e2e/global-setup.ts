import pg from "pg";

/** Every run starts from a fresh install: no owner, no codes, no failed attempts. */
export default async function globalSetup(): Promise<void> {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query(`
    DO $$
    DECLARE t text;
    BEGIN
      FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'schema_migrations' LOOP
        EXECUTE format('TRUNCATE %I RESTART IDENTITY CASCADE', t);
      END LOOP;
    END $$;
  `);
  await pool.end();
}
