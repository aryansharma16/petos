import { formatDate } from "@/lib/dates";
import { formatWeight } from "../schema";

const WIDTH = 600;
const HEIGHT = 180;
const PAD = { top: 16, right: 16, bottom: 28, left: 16 };

/** Weight over time as a line. Needs two or more measurements; the list beside it holds the exact values. */
export function WeightChart({ points }: { points: { measuredOn: string; grams: number }[] }) {
  if (points.length < 2) return null;
  const times = points.map((point) => Date.parse(point.measuredOn));
  const values = points.map((point) => point.grams);
  const [minT, maxT] = [Math.min(...times), Math.max(...times)];
  const [minV, maxV] = [Math.min(...values), Math.max(...values)];
  // A little room above and below, so a flat line doesn't sit on the edge.
  const spread = Math.max(maxV - minV, maxV * 0.05, 1);
  const low = minV - spread * 0.15;
  const high = maxV + spread * 0.15;
  const x = (t: number) => PAD.left + (maxT === minT ? 0.5 : (t - minT) / (maxT - minT)) * (WIDTH - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - (v - low) / (high - low)) * (HEIGHT - PAD.top - PAD.bottom);
  const coords = points.map((point, index) => [x(times[index]), y(point.grams)] as const);
  const first = points[0];
  const last = points.at(-1)!;

  return (
    <figure className="grid w-full max-w-xl gap-1">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Weight from ${formatWeight(first.grams)} on ${formatDate(first.measuredOn)} to ${formatWeight(last.grams)} on ${formatDate(last.measuredOn)}`}
        className="h-auto w-full"
      >
        <line x1={PAD.left} x2={WIDTH - PAD.right} y1={HEIGHT - PAD.bottom} y2={HEIGHT - PAD.bottom} className="stroke-border" strokeWidth={1} />
        <polyline points={coords.map(([cx, cy]) => `${cx},${cy}`).join(" ")} fill="none" className="stroke-primary" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {coords.map(([cx, cy], index) => (
          <circle key={points[index].measuredOn + index} cx={cx} cy={cy} r={4} className="fill-card stroke-primary" strokeWidth={2} />
        ))}
        <text x={PAD.left} y={HEIGHT - 8} className="fill-muted-foreground text-[12px]">{formatDate(first.measuredOn)}</text>
        <text x={WIDTH - PAD.right} y={HEIGHT - 8} textAnchor="end" className="fill-muted-foreground text-[12px]">{formatDate(last.measuredOn)}</text>
      </svg>
      <figcaption className="text-body-sm text-muted-foreground">
        {formatWeight(minV)} lowest, {formatWeight(maxV)} highest
      </figcaption>
    </figure>
  );
}
