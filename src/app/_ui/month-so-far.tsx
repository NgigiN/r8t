import { periodContaining } from "@/server/reviews/periods";
import { DayCalendar } from "./day-calendar";

/** This month as a calendar beside today. */
export function MonthSoFar({ today, days }: { today: string; days: { date: string; stars: number }[] }) {
  const { start, end } = periodContaining("month", today);
  const month = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(
    new Date(`${start}T00:00:00Z`),
  );
  return (
    <section aria-labelledby="month">
      <h2 id="month" className="mb-6 type-l">
        {month} so far
      </h2>
      <DayCalendar label="Days in this month" start={start} end={end} today={today} days={days} />
    </section>
  );
}
