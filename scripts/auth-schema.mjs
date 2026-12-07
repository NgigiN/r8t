// Prints the SQL that creates Better Auth's tables for r8t's plugins, against
// an empty database. Review it, then save it as a migration:
//   DATABASE_URL=postgres://… node scripts/auth-schema.mjs
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { twoFactor } from "better-auth/plugins";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const auth = betterAuth({
  database: pool,
  emailAndPassword: { enabled: true },
  plugins: [twoFactor()],
});
const { compileMigrations } = await getMigrations(auth.options);
process.stdout.write(`${await compileMigrations()}\n`);
await pool.end();
