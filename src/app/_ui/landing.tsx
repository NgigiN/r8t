import type { ReactNode } from "react";
import { Findings } from "@/app/reviews/_ui/findings";
import { getKind } from "@/kinds";
import type { ReviewFigures } from "@/server/reviews/figures";
import { KindIcon } from "./kind-icon";
import { LandingDemo } from "./landing-demo";
import { DAYS_RATED } from "./landing-sample";
import { Sign } from "./sign";
import { StarChip } from "./star-chip";
import { Wordmark } from "./wordmark";

const REPOSITORY = "https://github.com/NgigiN/r8t";

// Invented, like everything a signed-out visitor sees here.
const THINGS = [
  { kind: "food", name: "Mango Yard", stars: 9, why: "Go for the fish, skip the dessert." },
  { kind: "movie", name: "Paper Lanterns", stars: 8, why: "The station scene. I was not ready." },
  { kind: "experience", name: "Pottery class", stars: 9, why: "My bowl came out of the kiln in one piece." },
  { kind: "hotel", name: "Acacia House", stars: 4, why: "Lovely garden, no sleep at all." },
];

const FINDINGS: ReviewFigures["findings"] = [
  {
    title: "Friends went with better days",
    sides: [
      { label: "With friends", days: 36, average: 4.2 },
      { label: "Without", days: DAYS_RATED - 36, average: 3.2 },
    ],
  },
  {
    title: "More sleep went with better days",
    sides: [
      { label: "7 h or more", days: 188, average: 3.7 },
      { label: "Under 7 h", days: DAYS_RATED - 188, average: 2.9 },
    ],
  },
];

const DETAILS: { kind: string; about: string; rows: [string, string][] }[] = [
  {
    kind: "food",
    about: "Stars for the whole meal, and a score for each part of it.",
    rows: [
      ["Food", "5"],
      ["Service", "3"],
      ["Value", "4"],
    ],
  },
  {
    kind: "movie",
    about: "Why you liked it, and whether you’d watch it again.",
    rows: [
      ["Where", "Cinema"],
      ["With", "Amani"],
      ["Again?", "Yes"],
    ],
  },
  {
    kind: "hotel",
    about: "So you know which one to book next time.",
    rows: [
      ["Room", "3"],
      ["Sleep quality", "1"],
      ["Location", "5"],
    ],
  },
  {
    kind: "experience",
    about: "A class, a hike, a concert. Anything worth keeping.",
    rows: [
      ["Where", "The studio"],
      ["With", "Two friends"],
      ["Again?", "Yes"],
    ],
  },
];

function Detail({
  icon,
  title,
  about,
  rows,
}: {
  icon: ReactNode;
  title: string;
  about: string;
  rows: [string, string][];
}) {
  return (
    <li className="flex flex-col gap-2">
      {icon}
      <h3 className="type-l">{title}</h3>
      <p>{about}</p>
      <dl className="mt-1">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 border-t-2 border-line py-2">
            <dt>{label}</dt>
            <dd className="font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

/** What a signed-out visitor sees: r8t itself, on invented entries. It reads nothing from the database. */
export function Landing() {
  return (
    <>
      <main>
        <LandingDemo>
          <h1 className="type-xxl max-sm:text-[42px] lg:text-[72px]">
            Rate the meal, the movie, the hotel and the day
          </h1>
          <p className="mt-3 max-w-lg leading-normal font-semibold lg:mt-4 lg:text-lg lg:leading-relaxed">
            r8t keeps every rating, and why you gave it, in one place that only you can see. It runs on your
            own server.
          </p>
        </LandingDemo>

        <div className="mx-auto max-w-6xl px-5 lg:px-8">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-14 py-14 lg:grid-cols-2 lg:gap-20 lg:py-24">
            <section aria-labelledby="had">
              <h2 id="had" className="type-xl lg:text-4xl">
                Then see what your good days had
              </h2>
              <p className="mt-3 mb-7 max-w-md leading-relaxed text-soft">
                After a few weeks, r8t can tell you plainly. It never claims that one caused the other.
              </p>
              <Findings findings={FINDINGS} tooFew={[]} current={false} />
            </section>
            <section aria-labelledby="words">
              <h2 id="words" className="type-xl lg:text-4xl">
                Your own words, when someone asks if it was any good
              </h2>
              <ul className="mt-4 divide-y-2 divide-line">
                {THINGS.map((thing) => (
                  <li key={thing.name} className="flex items-center gap-3.5 py-3.5">
                    <StarChip stars={thing.stars} />
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 font-bold">
                        <KindIcon kind={getKind(thing.kind)!} className="h-4.5 w-4.5" />
                        {thing.name}
                      </span>
                      <span className="block text-soft">{thing.why}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section aria-labelledby="details" className="pb-16 lg:pb-24">
            <h2 id="details" className="type-xl lg:text-4xl">
              Say as little or as much as you like
            </h2>
            <ul className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 sm:grid-cols-2 lg:grid-cols-5 lg:gap-8">
              {DETAILS.map(({ kind, about, rows }) => (
                <Detail
                  key={kind}
                  icon={<KindIcon kind={getKind(kind)!} className="h-9 w-9" />}
                  title={getKind(kind)!.plural}
                  about={about}
                  rows={rows}
                />
              ))}
              <Detail
                icon={<Sign name="today" className="h-9 w-9" />}
                title="Days"
                about="Stars are enough. Add what matters to you."
                rows={[
                  ["Slept", "7 h 20 min"],
                  ["Moved", "Walk, 40 min"],
                  ["Energy", "Lively"],
                ]}
              />
            </ul>
          </section>
        </div>
      </main>

      <footer className="bg-night text-white">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-10 px-5 py-14 lg:grid-cols-2 lg:gap-20 lg:px-8 lg:py-20">
          <section aria-labelledby="own">
            <Wordmark className="h-20 lg:h-28" tiles="night" />
            <h2 id="own" className="mt-6 type-xl lg:text-4xl">
              It runs on your own server
            </h2>
            <p className="mt-3 max-w-md leading-relaxed">
              One copy, one person, no feed. It is free and open source, and needs Docker and a domain name.
            </p>
          </section>
          <div className="flex flex-col justify-center gap-5">
            <pre className="overflow-x-auto rounded-key bg-black/35 p-4 text-s leading-loose max-sm:tracking-tight">
              {`git clone ${REPOSITORY}\ncd r8t && cp .env.example .env\n# fill in .env, then\ndocker compose up -d`}
            </pre>
            <a href={REPOSITORY} className="btn bg-white text-night">
              Run your own copy
            </a>
            <p className="text-s">The entries on this page are made up.</p>
          </div>
        </div>
      </footer>
    </>
  );
}
