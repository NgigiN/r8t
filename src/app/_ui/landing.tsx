import Link from "next/link";
import { getKind } from "@/kinds";
import { KindIcon } from "./kind-icon";
import { LandingDemo } from "./landing-demo";
import { StarChip } from "./star-chip";
import { Wordmark } from "./wordmark";

const REPOSITORY = "https://github.com/NgigiN/r8t";

// Invented, like everything a signed-out visitor sees here.
const THINGS = [
  { kind: "movie", name: "Paper Lanterns", stars: 9, why: "Cried at the train station scene." },
  { kind: "food", name: "Mango Yard", stars: 7, why: "Go for the fish, skip the dessert." },
  { kind: "hotel", name: "Acacia House", stars: 4, why: "Lovely garden, no sleep at all." },
];

const PATTERNS = [
  { label: "Days with a workout", average: "4.1" },
  { label: "Days without", average: "3.2" },
];

/** What a signed-out visitor sees: r8t itself, on invented entries. It reads nothing from the database. */
export function Landing() {
  return (
    <div className="mx-auto max-w-5xl px-5 pb-16">
      <header className="flex min-h-20 items-center justify-between">
        <Wordmark />
        <Link href="/sign-in" className="link">
          Sign in
        </Link>
      </header>

      <main>
        <section className="grid items-center gap-10 pt-6 pb-20 lg:grid-cols-2 lg:gap-16 lg:pt-16 lg:pb-28">
          <div>
            <h1 className="type-xxl">Rate your days. See what makes the good ones.</h1>
            <p className="mt-5 max-w-md leading-relaxed text-soft">
              r8t is a private place to rate each day, and the movies, meals, hotels and experiences in it.
            </p>
          </div>
          <LandingDemo />
        </section>

        <section
          aria-labelledby="remember"
          className="grid gap-6 border-t-2 border-line py-14 lg:grid-cols-2 lg:gap-16"
        >
          <div>
            <h2 id="remember" className="type-xl">
              “Was that place any good?”
            </h2>
            <p className="mt-3 max-w-md leading-relaxed text-soft">
              Give it stars and a line on why. When a friend asks, the answer is in your library.
            </p>
          </div>
          <ul className="divide-y divide-line">
            {THINGS.map((thing) => (
              <li key={thing.name} className="flex items-center gap-3 py-3">
                <StarChip stars={thing.stars} />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 font-semibold">
                    {thing.name}
                    <KindIcon kind={getKind(thing.kind)!} className="h-4 w-4 text-soft" />
                  </span>
                  <span className="block text-soft">{thing.why}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="patterns"
          className="grid gap-6 border-t-2 border-line py-14 lg:grid-cols-2 lg:gap-16"
        >
          <div>
            <h2 id="patterns" className="type-xl">
              Then it adds up.
            </h2>
            <p className="mt-3 max-w-md leading-relaxed text-soft">
              Every week, month and year gets a review: your average day, your best ones, and what went with
              them.
            </p>
          </div>
          <dl className="divide-y divide-line">
            {PATTERNS.map((pattern) => (
              <div key={pattern.label} className="flex items-baseline justify-between gap-4 py-3">
                <dt>{pattern.label}</dt>
                <dd className="type-xl">{pattern.average}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="own" className="border-t-2 border-line pt-14">
          <h2 id="own" className="type-xl">
            Yours alone, on your own server.
          </h2>
          <p className="mt-3 max-w-xl leading-relaxed text-soft">
            There are no accounts to make here. Each copy of r8t belongs to one person and keeps their entries
            on their own server. It is free and open source, and needs Docker and a domain name.
          </p>
          <a href={REPOSITORY} className="btn mt-6">
            Run your own copy
          </a>
        </section>
      </main>
    </div>
  );
}
