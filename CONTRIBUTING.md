# Contributing to r8t

Thanks for helping. For a bug or a small fix, open an issue or a pull request.
For a new feature, or anything that changes what is stored, open an issue
first, so you don't build something that won't be merged. r8t is meant to stay
small.

## Run it from source

You need Node 26, npm, Docker, Bash 4 or later, and
[gitleaks](https://github.com/gitleaks/gitleaks), which the push check uses.
It is developed on Linux. On Windows use WSL. On a Mac, install a newer Bash
and turn on host networking in Docker Desktop. Neither is tested, so tell us
what breaks.

1. `bin/setup` installs everything, makes the local database and turns on the
   git hooks.
2. `bin/dev` runs r8t at http://localhost:3000 and reloads as you edit.
3. The setup page asks for a code. From source, make one with:

       npm run cli:build
       node --env-file=.env.local dist/r8t.mjs setup-code

4. For ten years of invented entries to work with:

       docker compose -f compose.dev.yml exec -T db psql -U r8t -v ON_ERROR_STOP=1 --single-transaction r8t < scripts/seed.sql

## Make a change

1. Branch from `main` and open the pull request into `main`. `main` is what
   runs, so every merge goes live.
2. Change a test with the code, in the same folder. If a test makes no sense,
   say why in a commit: `No-test: <reason>`.
3. Run `bin/ci`: formatting, lint, types and tests. Pushing runs it too.
4. Changed a page? Run the browser tests as well, and add a picture from
   before and after, at phone and laptop size, with made-up entries only:

       npx playwright install chromium   # once
       npm run e2e

| Tests             | Where                            |
| ----------------- | -------------------------------- |
| Logic             | next to the code, `*.test.ts`    |
| With the database | next to the code, `*.db.test.ts` |
| In a browser      | `e2e/`                           |

## Commits

A hook checks these when you commit:

- The subject starts with `feat:`, `fix:`, `docs:`, `test:`, `refactor:`,
  `perf:`, `ci:`, `chore:`, `build:`, `style:` or `revert:`, then a lower-case
  word. A scope is optional: `fix(library):`.
- It has at most 72 characters and no full stop at the end.
- It has no comma, semicolon or "and". Those usually mean two changes, so make
  two commits.
- A body is optional. It says why, in lines of at most 72 characters.
- No AI attribution, links to private workspaces, or paths on your computer.

## Code

The linter checks the first four. A reviewer checks the rest.

1. No promise is left unhandled.
2. A `switch` over a fixed set of values covers all of them.
3. Compare with `===`.
4. Log through `src/server/log.ts`, never `console`.
5. Use `!` only where the lines just above prove the value is there.
6. The third copy of something becomes a shared function.
7. A changed label or command changes its documentation in the same pull
   request.

## Comments

Most code needs none. Write one for what the code can't show: a reason, a
limit or a trap. This one earns its place:

```ts
// A date column is a calendar date, not an instant: read it as the
// YYYY-MM-DD string it is, so the host's time zone can never shift it.
```

Don't restate the name or the line below. Don't point to anything a reader of
this repository can't open.

## Database

Migrations are in `migrations/`, and only add. The version before must still
run on the new database, because both run for a moment during an upgrade.
