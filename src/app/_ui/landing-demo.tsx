"use client";

import Link from "next/link";
import { type CSSProperties, type PointerEvent, type ReactNode, useState } from "react";
import { getKind } from "@/kinds";
import { KindIcon } from "./kind-icon";
import {
  DAYS_RATED,
  LAST_MONTH_REST,
  MONTHS,
  SAMPLES,
  SHELF_RATINGS,
  SHELVES,
  type Subject,
  SUBJECTS,
} from "./landing-sample";
import { Sign } from "./sign";
import { StarRow } from "./star-row";
import { rateClass, starValue, starWord, thingWord } from "./stars";
import { Wordmark } from "./wordmark";

const NIGHT = "bg-night text-white [--ground:var(--night)]";

function SubjectIcon({ subject, className }: { subject: Subject; className?: string }) {
  if (subject === "day") return <Sign name="today" className={className} />;
  return <KindIcon kind={getKind(subject)!} className={className} />;
}

function subjectLabel(subject: Subject): string {
  if (subject === "day") return "A day";
  const kind = getKind(subject)!;
  return `${kind.article === "an" ? "An" : "A"} ${kind.key === "hotel" ? "hotel" : kind.noun}`;
}

/** "Thursday 31 December", where the visitor is. */
function visitorsToday(): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" })
    .format(new Date())
    .replace(",", "");
}

function Shelf({
  subject,
  label,
  rated,
  children,
}: {
  subject: Subject;
  label: string;
  rated: number;
  children: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)] items-center gap-2 lg:grid-cols-[210px_minmax(0,1fr)]">
      <p className="flex items-center gap-2.5 font-bold">
        <SubjectIcon subject={subject} />
        {label}
        <span className="text-s font-normal whitespace-nowrap opacity-80">{rated} rated</span>
      </p>
      <div aria-hidden>{children}</div>
    </li>
  );
}

/** The ring marks the rating the visitor just gave. */
const MINE = "outline-3 -outline-offset-3 outline-white square-pop";

function Tiles({ ratings, mine }: { ratings: number[]; mine: number | undefined }) {
  return (
    <div className="grid h-11.5 grid-cols-[repeat(auto-fill,minmax(46px,1fr))] gap-1.5 overflow-hidden">
      {mine !== undefined && (
        <span
          key={`mine-${mine}`}
          className={`flex h-11.5 items-center justify-center rounded-key type-num text-lg ${rateClass(mine)} ${MINE}`}
        >
          {starValue(mine)}
        </span>
      )}
      {ratings.map((stars, i) => (
        <span
          key={i}
          className={`flex h-11.5 items-center justify-center rounded-key type-num text-lg ${rateClass(stars)}`}
        >
          {starValue(stars)}
        </span>
      ))}
    </div>
  );
}

const barHeight = (stars: number) => ({ height: `${14 + stars * 8.6}%` });

/** A phone shows the last four months, so days take no more room than the rest. */
function DayBars({ mine }: { mine: number | undefined }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-3 lg:grid-cols-6">
      {MONTHS.map((month, m) => (
        <div
          key={m}
          className={`grid h-10 grid-cols-31 items-end gap-[1.5px] lg:h-12 ${m < MONTHS.length - 4 ? "max-lg:hidden" : ""}`}
        >
          {month.map((stars, d) =>
            stars === null ? (
              <span key={d} className="h-1 rounded-[2px] bg-white/20" />
            ) : (
              <span key={d} className={`rounded-[2px] ${rateClass(stars)}`} style={barHeight(stars)} />
            ),
          )}
          {m === MONTHS.length - 1 && mine !== undefined && (
            <span
              key={`mine-${mine}`}
              className={`square-pop rounded-[2px] outline-2 outline-offset-1 outline-white ${rateClass(mine)}`}
              style={barHeight(mine)}
            />
          )}
          {m === MONTHS.length - 1 &&
            Array.from({ length: LAST_MONTH_REST }, (_, i) => <span key={`rest-${i}`} />)}
        </div>
      ))}
    </div>
  );
}

/**
 * The public page's first screen: pick what to rate, tap a star, and the
 * rating colours the page and joins the wall below. Nothing is saved.
 */
export function LandingDemo({ children }: { children: ReactNode }) {
  const [subject, setSubject] = useState<Subject>("food");
  const [given, setGiven] = useState<Partial<Record<Subject, number>>>({});
  // The last one rated is first on the wall, where the visitor sees it land.
  const [order, setOrder] = useState<Subject[]>([...SHELVES.map((shelf) => shelf.subject), "day"]);
  // Read when the day is picked, so it is the visitor's date and not the server's.
  const [today, setToday] = useState("");
  const [tap, setTap] = useState<CSSProperties>();
  const [before, setBefore] = useState<string | null>(null);

  const value = given[subject] ?? null;
  const colour = value === null ? NIGHT : `${rateClass(value)} [--ground:var(--rate)]`;
  const isDay = subject === "day";

  const pick = (next: Subject) => {
    if (next === "day") setToday(visitorsToday());
    setBefore(colour);
    setSubject(next);
  };
  const rate = (halves: number) => {
    setBefore(colour);
    setGiven((current) => ({ ...current, [subject]: halves }));
    setOrder((current) => [subject, ...current.filter((other) => other !== subject)]);
  };
  const from = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setTap({
      "--from-x": `${event.clientX - box.left}px`,
      "--from-y": `${event.clientY - box.top}px`,
    } as CSSProperties);
  };

  return (
    <>
      <div
        className={`relative isolate overflow-hidden ${colour}`}
        onPointerDown={from}
        onKeyDown={() => setTap(undefined)}
      >
        {before !== null && (
          <>
            <span aria-hidden className={`absolute inset-0 -z-10 ${before}`} />
            <span
              aria-hidden
              key={`${subject}-${value}`}
              className={`flood absolute inset-0 -z-10 ${colour}`}
              style={tap}
            />
          </>
        )}
        <div className="mx-auto max-w-6xl px-5 lg:px-8">
          <header className="flex min-h-16 items-center lg:min-h-20 justify-between">
            <Wordmark />
            <Link href="/sign-in" className="link">
              Sign in
            </Link>
          </header>
          <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-5 pt-1 pb-4 lg:grid-cols-2 lg:gap-16 lg:pt-6 lg:pb-14">
            <div>{children}</div>
            <div>
              <div role="group" aria-label="What to rate" className="mb-4 flex flex-wrap gap-2">
                {SUBJECTS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={key === subject}
                    onClick={() => pick(key)}
                    className="flex min-h-12 cursor-pointer items-center gap-1.5 rounded-key border-2 border-current px-2.5 font-bold focus-visible:outline-current aria-pressed:bg-current sm:gap-2 sm:px-3.5"
                  >
                    <span
                      className={`flex items-center gap-1.5 sm:gap-2 ${key === subject ? "text-(--ground)" : ""}`}
                    >
                      <SubjectIcon subject={key} className="h-4.5 w-4.5" />
                      {subjectLabel(key)}
                    </span>
                  </button>
                ))}
              </div>
              <fieldset key={subject} className="min-w-0">
                <legend className="mb-2 type-xl">
                  {isDay ? "How was today?" : SAMPLES[subject].question}
                </legend>
                <p className="mb-3 flex items-center gap-2 font-bold">
                  <SubjectIcon subject={subject} className="h-4.5 w-4.5" />
                  {isDay ? today : SAMPLES[subject].name}
                </p>
                <StarRow value={value} onChange={rate} size="h-13 w-13 lg:h-16 lg:w-16" />
              </fieldset>
              <p aria-live="polite" className="mt-3 min-h-14 type-l">
                {value === null
                  ? "Tap a star. Tap it again for a half."
                  : `${isDay ? starWord(value) : thingWord(value)}. It’s on your wall now.`}
              </p>
            </div>
          </div>
        </div>
      </div>
      <section aria-label="Everything rated, on one wall" className="bg-night text-white">
        <ul className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-4.5 px-5 pt-4 pb-12 lg:gap-6 lg:px-8 lg:pt-10 lg:pb-20">
          {order.map((key) => {
            const mine = given[key];
            const more = mine === undefined ? 0 : 1;
            if (key === "day")
              return (
                <Shelf key={key} subject={key} label="Days" rated={DAYS_RATED + more}>
                  <DayBars mine={mine} />
                </Shelf>
              );
            const { rated } = SHELVES.find((shelf) => shelf.subject === key)!;
            return (
              <Shelf key={key} subject={key} label={getKind(key)!.plural} rated={rated + more}>
                <Tiles ratings={SHELF_RATINGS[key]} mine={mine} />
              </Shelf>
            );
          })}
        </ul>
      </section>
    </>
  );
}
