import type { WeekDaySummary } from "@/services/schedule.service";
import {
  formatDayOfMonth,
  formatFullDate,
  formatWeekdayShort,
} from "@/utils/dates";
import { cn } from "@/utils/cn";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * Horizontal seven-day history strip (§4.2). Days without recorded activity
 * show "–", never 0% (§15 rule 12).
 */
export function WeeklyHistory({
  days,
  onSelect,
  selectedDate,
}: {
  days: WeekDaySummary[];
  onSelect: (date: string) => void;
  selectedDate?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Previous days</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {days.map(({ date, summary, hasSchedule }) => {
            const isSelected = date === selectedDate;
            const percent = summary.percent;
            return (
              <button
                key={date}
                type="button"
                onClick={() => onSelect(date)}
                title={
                  hasSchedule
                    ? `${formatFullDate(date)} - ${percent}% (${summary.taken}/${summary.scheduled})`
                    : `${formatFullDate(date)} - no medicines scheduled`
                }
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-center transition-colors",
                  isSelected
                    ? "border-primary bg-primary/10"
                    : "border-transparent hover:bg-accent",
                )}
              >
                <span className="text-xs font-medium uppercase text-muted-foreground">
                  {formatWeekdayShort(date)}
                </span>
                <span className="text-base font-semibold">{formatDayOfMonth(date)}</span>
                <span className="text-sm tabular-nums text-muted-foreground">
                  {hasSchedule ? `${percent}%` : "–"}
                </span>
                <span aria-hidden>{dayDot(summary, hasSchedule)}</span>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function dayDot(summary: WeekDaySummary["summary"], hasSchedule: boolean): string {
  if (!hasSchedule) return "·";
  if (summary.percent === 100) return "●";
  if ((summary.taken ?? 0) > 0) return "◐";
  return "○";
}
