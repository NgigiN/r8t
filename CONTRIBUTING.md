# Contributing to r8t

Thanks for helping. This page covers running r8t locally and what a change
must pass before it can merge.

## Running it

You need Node 26, npm and Docker.

- `bin/setup` installs everything, prepares the local database and turns
  on the git hooks.
- `bin/dev` runs the app at http://localhost:3000 with live reload.
- `bin/ci` runs the local gate: formatting, lint, type check and tests.
  The pre-push hook runs it for you.

If you cloned without `bin/setup`, turn the hooks on once:

```sh
git config core.hooksPath .githooks
```

## Branches and commits

- `main` is production. `staging` is where changes are tried first. Work on
  a short branch from `staging` and open a pull request into it.
- Pull requests merge with a merge commit. Tidy fixup commits before review
  so every commit stands on its own.
- Commit subjects use a conventional prefix (`feat:`, `fix:`, `docs:`,
  `test:`, `refactor:`, `chore:`, `ci:`, `perf:`), are imperative and lower
  case after the colon, and stay under 72 characters. One logical change
  per commit, with its tests.
- Changed logic arrives with a changed test. The diff gate checks it.

## Tests

- Unit tests sit next to their code as `*.test.ts`.
- Tests that need the database are `*.db.test.ts`.
- Browser tests live in `e2e/` and run with `npm run e2e`.

Engineering baseline: 1.3
