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
