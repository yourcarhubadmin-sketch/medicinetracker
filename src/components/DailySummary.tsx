import type { DailySummary } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/utils/cn";

/** Daily progress counters + completion percentage (§4.1). */
export function DailySummary({ summary }: { summary: DailySummary }) {
  const scheduled = summary.scheduled;
  const percent = summary.percent;
  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Daily progress
            </p>
            <p className="mt-1 text-4xl font-bold tabular-nums">
              {summary.taken} / {scheduled}
            </p>
            <p className="mt-1 text-muted-foreground">
              {percent === null ? "No doses scheduled" : `${percent}% completed`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Counter label="Taken" value={summary.taken} className="text-status-taken" />
            <Counter label="Pending" value={summary.pending + summary.due} className="text-status-pending" />
            <Counter label="Missed" value={summary.missed} className="text-status-missed" />
            <Counter label="Not recorded" value={summary.unconfirmed} className="text-muted-foreground" />
            <Counter label="Skipped" value={summary.skipped} className="text-status-skipped" />
            {summary.sosTaken > 0 ? (
              <Counter label="SOS taken" value={summary.sosTaken} className="text-foreground" />
            ) : null}
          </div>
        </div>
        {percent !== null ? (
          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                percent >= 100
                  ? "bg-status-taken"
                  : percent >= 50
                    ? "bg-status-pending"
                    : "bg-status-due",
              )}
              style={{ width: `${Math.min(100, percent)}%` }}
            />
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Counter({
  label,
  value,
  className,
}: {
  label: string;
  value: number;
  className?: string;
}) {
  return (
    <div className="rounded-lg border border-border px-4 py-2">
      <p className={cn("text-2xl font-semibold tabular-nums", className)}>{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
