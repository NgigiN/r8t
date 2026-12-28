# r8t

Rate each day and the things you experience, and see how you are doing over
weeks, months and years.

r8t is a private place for your days and for the movies, meals, hotel stays
and experiences that fill them. Rating a day takes ten seconds: give it stars,
and add more only if you feel like it (sleep, screen time, workouts, weight,
tags, work, three good things). Week, month and year reviews then add it up:
your average day, your best and worst days, your happiest month, your
favourites, and what goes with your good days. Each copy belongs to one
person, and nothing about your entries leaves your server. Two things do:
setting a password sends the first 5 characters of its hash to Have I Been
Pwned, to check it against known leaks, and if you set `SENTRY_DSN`, error
reports go to Sentry.

## Set it up

You need a server with Docker, and a domain name.

1. Clone this repository and copy the settings: `cp .env.example .env`. Fill
   in `POSTGRES_PASSWORD`, `DATABASE_URL`, `AUTH_SECRET`, `PUBLIC_URL`, `TZ`
   and `DEFAULT_CURRENCY`. `SENTRY_DSN` is optional: set it to send error
   reports to Sentry. The file explains each one.
2. Start it: `docker compose up -d`. The database is migrated before the app
   starts.
3. Put a reverse proxy that terminates TLS in front of `127.0.0.1:3000`, and
   have it overwrite `X-Forwarded-For` with the client's address. Behind a
   CDN, restore the client's address from the CDN first.
4. Make a one-time setup code: `docker compose exec app node r8t.mjs setup-code`.
5. Open your `PUBLIC_URL`, paste the code, choose a password, and scan the
   code it shows into an authenticator app.

On a phone, add r8t to the home screen from the browser's menu.

## Keep it running

Back up, and keep the copies off the server. A copy holds every entry, so
write it outside this folder:

    docker compose exec -T db pg_dump -U r8t r8t > ~/r8t-$(date +%F).sql

**Export everything**, at the bottom of Today, downloads your entries as one
JSON file to keep or use elsewhere. It is not a backup: r8t cannot load it
back in.

Upgrade; the database is migrated before the new version starts:

    git pull && docker compose up -d --build

Set up with the example database password, `change-me`? r8t warns about it in
its log. Make a new one with `openssl rand -hex 24`. This asks for it twice and
sets it in the database:

    docker compose exec db psql -U r8t -c '\password r8t'

Then put it in both places in `.env` and run `docker compose up -d`.

### Locked out?

A device that is already signed in keeps working. For the rest:

- **"Too many tries" or "Too many wrong codes"**: wait the 15 minutes, then
  use the right one. If the tries weren't yours, reset your password too.
- **"r8t is busy"**: too many sign-ins are arriving at once. Try again in a
  moment. If it goes on, block the traffic at your proxy or CDN.
- **Forgotten password**, or someone else may know it. This also signs every
  device out:

      docker compose exec app node r8t.mjs reset-password

- **Lost authenticator**. This turns two-factor off and signs every device
  out; your next sign-in sets it up again:

      docker compose exec app node r8t.mjs reset-two-factor

### Check it, and roll back

`docker compose ps` shows the health check (`/api/health`), and
`docker compose logs app` shows the logs. To roll back, check out the
previous release tag and start its app alone, leaving the database as it is:
`docker compose up -d --build --no-deps app`. A release only adds to the
database, so an older version still runs on it; the upgrade command would
stop, because the older migrations end before the newer database's.

Each copy of r8t, and the data in it, is the responsibility of whoever hosts
it.

## Working on r8t

[CONTRIBUTING.md](CONTRIBUTING.md) covers a development copy (`bin/setup`,
`bin/dev`, `bin/ci`), the git hooks, and the branch and commit rules.

r8t is MIT licensed.
