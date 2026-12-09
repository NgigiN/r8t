import type { Period } from "@/server/reviews/periods";
import { formatDate, formatKg } from "./format";

const WIDTH = 320;
const HEIGHT = 120;
const PAD = 8;
const DAY_MS = 86_400_000;

/** Every recorded weight across the period, as a line; its label says what the line shows. */
export function WeightLine({ period, points }: { period: Period; points: { date: string; kg: number }[] }) {
  const time = (date: string) => new Date(`${date}T00:00:00Z`).getTime();
  const span = Math.max(1, (time(period.end) - time(period.start)) / DAY_MS);
  const kgs = points.map((point) => point.kg);
  const lowest = Math.min(...kgs);
  const highest = Math.max(...kgs);
  const x = (date: string) => PAD + ((time(date) - time(period.start)) / DAY_MS / span) * (WIDTH - 2 * PAD);
  const y = (kg: number) =>
    highest === lowest ? HEIGHT / 2 : PAD + ((highest - kg) / (highest - lowest)) * (HEIGHT - 2 * PAD);
  const first = points[0]!;
  const last = points.at(-1)!;
  const label =
    `Weight from ${formatKg(first.kg)} on ${formatDate(first.date)} to ${formatKg(last.kg)} on ` +
    `${formatDate(last.date)}, lowest ${formatKg(lowest)}, highest ${formatKg(highest)}`;

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label} className="mt-3 w-full text-ink">
      <polyline
        points={points.map((point) => `${x(point.date).toFixed(1)},${y(point.kg).toFixed(1)}`).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {[first, last].map((point, i) => (
        <circle key={i} cx={x(point.date)} cy={y(point.kg)} r="3" fill="currentColor" />
      ))}
    </svg>
  );
}
