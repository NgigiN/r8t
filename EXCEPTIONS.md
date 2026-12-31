# Exceptions

Each entry is a rule of the maintainer's engineering standard that this
repository does not follow, with the reason and an expiry date.

## AI working files and decision records are not committed

- **Rule:** plans, specs and decision records live in the repository.
- **Reason:** the maintainer keeps AI working files (plans, specs, progress
  notes, decision records) out of this public repository, in an ignored
  `files/` folder.
- **Consequence:** they exist only on the maintainer's machine, so a
  contributor cannot read why a past decision was made.
- **Safer alternative:** commit them under `docs/`.
- **Expiry:** when the standard allows this per project, or 31 Mar 2027,
  whichever comes first.
- **Approved:** 7 Dec 2026.

## Development steps live in CONTRIBUTING.md

- **Rule:** the README holds the development steps (`bin/setup`, `bin/dev`,
  `bin/ci`), the hooks line and the baseline version, with more detail in
  `docs/`.
- **Reason:** r8t's README is about the project, for people who self-host
  it. It points to `CONTRIBUTING.md`, where GitHub shows contributors the
  development steps, the hooks line and the baseline version.
- **Consequence:** without this entry, the README check of the maintainer's
  monthly audit fails.
- **Safer alternative:** the standard's README sections, with the detail in
  `docs/development.md`.
- **Expiry:** 30 Jun 2027.
- **Approved:** 8 Dec 2026.

## The maintainer's copy runs on their own hardware

- **Rule:** everything runs on the maintainer's shared server.
- **Reason:** the maintainer wants their copy on their own hardware.
- **Consequence:** that copy can be offline more often. Other copies of r8t
  are not affected.
- **Safer alternative:** run it on the shared server.
- **Expiry:** 9 Mar 2027.
- **Approved:** 9 Dec 2026.

## No staging copy

- **Rule:** a backend that holds user data and runs migrations is tried
  first on a staging copy with its own database and secrets, filled with
  seeded data.
- **Reason:** r8t is a small single-user app, and the maintainer chose not
  to run a second copy of it.
- **Consequence:** a new release and its migrations meet the production
  database first. The deploy dumps the database before every migration, so
  a bad one can be undone from that dump.
- **Safer alternative:** a staging copy filled from `scripts/seed.sql`, with
  a memory limit.
- **Expiry:** 9 Mar 2027.
- **Approved:** 9 Dec 2026.

## The restore drill has not run on another machine

- **Rule:** a restore drill runs every month, on a machine other than the
  server and the maintainer's own.
- **Reason:** another machine has to be arranged.
- **Consequence:** a full drill passed on 29 Dec 2026, on the maintainer's own
  machine. It does not prove a restore when that machine is lost too.
- **Safer alternative:** run the drill on a borrowed or short-lived machine.
- **Expiry:** 31 Jan 2027.
- **Approved:** 10 Dec 2026.

## Sentry's key has no rate limit

- **Rule:** each project's Sentry key has a rate limit, so one noisy
  project cannot use up the error quota the maintainer's projects share.
- **Reason:** the maintainer's Sentry plan is the free Developer plan, and
  custom key rate limits come only with the Business plan and above.
- **Consequence:** r8t limits itself instead: each running copy sends at
  most 30 errors a UTC day (`EVENTS_PER_DAY` in `src/server/sentry.ts`).
  The count lives in the process, so every deploy and restart starts a
  fresh allowance, and a staging copy reporting to the same project would
  have its own 30. A crash loop is then bounded only by Sentry's spike
  protection, which is on.
- **Safer alternative:** a plan with key rate limits.
- **Expiry:** when the maintainer's standard settles how free-plan projects
  meet this rule, or 31 Mar 2027, whichever comes first.
- **Approved:** 10 Dec 2026.

## Release 1.2.0 merged without its two reviews

- **Rule:** every pull request is reviewed twice before it merges, by a
  separate review session and then by the maintainer. A change to sign-in is
  reviewed by the maintainer on a later day than it was written. A pull
  request stays near 400 changed lines.
- **Reason:** the maintainer chose to use the redesign at once. It covers
  pull requests #14 to #18 and no others.
- **Consequence:** a fault the author missed reaches the live copy. The
  separate review has since been done. The release changes no stored data, so
  the previous one can be put back.
- **Safer alternative:** hold the merge until both reviews are done.
- **Expiry:** when both reviews of the merged diff are done, or 15 Jan 2027,
  whichever comes first.
- **Approved:** 24 Dec 2026.
