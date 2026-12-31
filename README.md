# r8t

Months go by, and it's hard to say how they were. r8t asks one question a
day, "How was today?", and you answer with stars. It takes ten seconds. Over
time you can see your weeks, months and years, and what your good days have in
common.

If my data is worth something to big companies, I want to see what it says too.

<p>
  <img src="docs/images/today.png" width="240" alt="The Today page: today has four stars, with buttons to rate a movie, meal, hotel or experience">
  <img src="docs/images/library.png" width="240" alt="The Library: a list of days and things with their ratings, newest first">
  <img src="docs/images/month.png" width="240" alt="A month in review: how many of its days were good, above a calendar coloured by rating">
</p>

_The entries in these pictures are made up._

- **Rate a day.** Stars are enough. If you like, add sleep, screen time,
  workouts, weight, tags, work or three good things.
- **Rate what fills it.** Movies, meals, hotel stays and experiences, with why
  you liked them.
- **Look back.** Week, month and year reviews say how many days were good, what
  went with them and what you liked most, with every other number one tap away.
- **Find it again.** The library searches every word you wrote.

r8t is for one person, on a server of their own. There are no shared accounts
and no app to install; on a phone, add it to the home screen from the browser's
menu.

## What leaves your server

Your entries don't. Two other things can:

- Setting a password sends the first 5 characters of its hash to Have I Been
  Pwned, to check it against known leaks.
- If you set `SENTRY_DSN`, error reports go to Sentry. It is off by default.

## Try it on your computer

You need Docker with Compose, and Git.

1. Get the code and the settings file:

       git clone https://github.com/NgigiN/r8t && cd r8t
       cp .env.example .env

2. Fill in `.env`. The file explains each setting. For a try, set
   `PUBLIC_URL=http://localhost:3000`.
3. Start it. The first time takes a few minutes, because it builds the app:

       docker compose up -d

4. Make a setup code, which works once, for an hour:

       docker compose exec app node r8t.mjs setup-code

5. Open http://localhost:3000, paste the code, choose a password, and scan the
   picture it shows with an authenticator app.

To remove it and everything in it: `docker compose down -v`.

## Run it for real

Use a server and a domain name, with the same steps and your own address as
`PUBLIC_URL`. Then put a reverse proxy in front of `127.0.0.1:3000`. It must:

- serve HTTPS;
- replace `X-Forwarded-For` with the visitor's address. Behind a CDN, take the
  visitor's address from the CDN first. The limit on wrong sign-ins depends on
  it.

### Back up

Keep two things off the server: a copy of the database, and your `.env`. The
copy holds every entry, so write it outside this folder:

    docker compose exec -T db pg_dump -U r8t r8t > ~/r8t-$(date +%F).sql

"Download everything" in Settings gives you your entries as one JSON file, to
keep or use elsewhere. It is not a backup: r8t can't load it back in.

### Restore

On a new server, clone r8t, put your saved `.env` back, and load the copy
before the app first starts:

    docker compose up -d --wait db
    docker compose exec -T db psql -U r8t -v ON_ERROR_STOP=1 --single-transaction r8t < ~/r8t-2026-12-28.sql
    docker compose up -d

With a new `AUTH_SECRET`, your authenticator's codes stop working: run
`reset-two-factor`, below.

### Upgrade

Back up first. The database is updated before the new version starts:

    git pull && docker compose up -d --build

To go back, check out the earlier release's tag and start only the app:
`docker compose up -d --build --no-deps app`. A release only adds to the
database, so the version before it still runs.

Set up with the example database password, `change-me`? r8t warns about it in
its log. Make a new one with `openssl rand -hex 24`. This asks for it twice and
sets it in the database:

    docker compose exec db psql -U r8t -c '\password r8t'

Then put it in both places in `.env` and run `docker compose up -d`.

### Locked out?

A device that is already signed in keeps working. For the rest:

- **"Too many tries" or "Too many wrong codes"**: wait 15 minutes, then use the
  right one. If the tries weren't yours, reset your password too.
- **"r8t is busy"**: too many sign-ins are arriving at once. Try again in a
  moment. If it goes on, block the traffic at your proxy or CDN.
- **Forgotten password**, or someone else may know it. This also signs every
  device out:

      docker compose exec app node r8t.mjs reset-password

- **Lost authenticator.** This turns two-factor off and signs every device out;
  your next sign-in sets it up again:

      docker compose exec app node r8t.mjs reset-two-factor

### Something wrong?

`docker compose ps` shows whether r8t is healthy, and `docker compose logs app`
shows why not. You run your own copy, so you look after its data.

## Help out

Bug reports, ideas and fixes are welcome. [CONTRIBUTING.md](CONTRIBUTING.md)
covers running it from source and what a change needs. To report a security
problem, follow [SECURITY.md](SECURITY.md) instead of opening an issue.

## Who makes this

r8t is made by [NgigiN](https://github.com/NgigiN).

MIT licensed.
