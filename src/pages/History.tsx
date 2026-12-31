import { useEffect, useMemo, useState } from "react";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DailySummary, DoseDisplayStatus } from "@/types";
import {
  getDosesForDate,
  summarizeDay,
} from "@/services/schedule.service";
import { useMedicineStore } from "@/stores/medicines";
import { useIntakeStore } from "@/stores/intakes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { CorrectStatusDialog } from "@/components/IntakeButton";
import {
  formatFullDate,
  formatMonthYear,
  formatTime12,
  fromDateKey,
  toDateKey,
  todayKey,
} from "@/utils/dates";
import { cn } from "@/utils/cn";

/** Calendar-based history (§10) with per-day detail and correction. */
export function History() {
  const { medicines, schedules } = useMedicineStore();
  const { records, loadRange } = useIntakeStore();
  const [monthStart, setMonthStart] = useState(() => toDateKey(startOfMonth(new Date())));
  const [selected, setSelected] = useState<string>(todayKey());

  const monthEnd = useMemo(() => toDateKey(endOfMonth(fromDateKey(monthStart))), [monthStart]);

  useEffect(() => {
    loadRange(monthStart, monthEnd);
  }, [monthStart, monthEnd, loadRange]);

  const cells = useMemo(() => {
    const start = startOfWeek(fromDateKey(monthStart), { weekStartsOn: 1 });
    const end = endOfWeek(fromDateKey(monthEnd), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end }).map((date) => toDateKey(date));
  }, [monthStart, monthEnd]);

  const daySummaries = useMemo(() => {
    const map: Record<string, DailySummary> = {};
    for (const date of cells) {
      const doses = getDosesForDate({ medicines, schedules, records, date });
      const dayRecords = records.filter((r) => r.scheduledDate === date);
      const sos = dayRecords.filter((r) => r.source === "sos");
      map[date] = summarizeDay({
        doses,
        records: dayRecords.filter((r) => r.source !== "sos"),
        sosRecords: sos,
      });
    }
    return map;
  }, [cells, medicines, schedules, records]);

  const selectedDoses = useMemo(() => {
    const doses = getDosesForDate({ medicines, schedules, records, date: selected });
    return doses;
  }, [medicines, schedules, records, selected]);

  const monthly = useMemo(() => {
    const withSchedule = Object.entries(daySummaries).filter(
      ([date, s]) => s.scheduled > 0 && date >= monthStart && date <= monthEnd,
    );
    const totalTaken = withSchedule.reduce((sum, [, s]) => sum + s.taken, 0);
    const totalScheduled = withSchedule.reduce((sum, [, s]) => sum + s.scheduled, 0);
    const totalMissed = withSchedule.reduce((sum, [, s]) => sum + s.missed, 0);
    const avg =
      totalScheduled > 0 ? Math.round((totalTaken / totalScheduled) * 100) : null;
    return { days: withSchedule.length, avg, totalTaken, totalScheduled, totalMissed };
  }, [daySummaries, monthStart, monthEnd]);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">History</h1>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous month"
            onClick={() => setMonthStart(toDateKey(addMonths(fromDateKey(monthStart), -1)))}
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <span className="min-w-40 text-center text-lg font-semibold">
            {formatMonthYear(monthStart)}
          </span>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next month"
            onClick={() => setMonthStart(toDateKey(addMonths(fromDateKey(monthStart), 1)))}
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
      </header>

      {/* Monthly summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Days with schedule" value={String(monthly.days)} />
        <StatCard
          label="Average completion"
          value={monthly.avg === null ? "–" : `${monthly.avg}%`}
        />
        <StatCard label="Doses taken" value={String(monthly.totalTaken)} className="text-status-taken" />
        <StatCard label="Confirmed missed" value={String(monthly.totalMissed)} className="text-status-missed" />
      </div>

      {/* Calendar grid */}
      <Card>
        <CardContent className="pt-5">
          <div className="mb-2 grid grid-cols-7 gap-1 text-center text-xs font-medium uppercase text-muted-foreground">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((date) => {
              const summary = daySummaries[date];
              const inMonth = date >= monthStart && date <= monthEnd;
              const isSelected = date === selected;
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => setSelected(date)}
                  className={cn(
                    "flex aspect-square flex-col items-center justify-center gap-0.5 rounded-lg border text-sm transition-colors",
                    inMonth ? "" : "opacity-40",
                    isSelected ? "border-primary ring-2 ring-primary/40" : "border-border",
                    summary && summary.scheduled > 0 && summary.percent === 100 && "bg-status-taken/10",
                    summary && summary.scheduled > 0 && summary.percent !== 100 && summary.taken > 0 && "bg-status-due/10",
                    summary && summary.scheduled > 0 && summary.taken === 0 && "bg-status-missed/10",
                    date === todayKey() && "font-bold",
                  )}
                >
                  <span>{Number(date.slice(8, 10))}</span>
                  {summary && summary.scheduled > 0 ? (
                    <span className="text-[10px] tabular-nums text-muted-foreground">
                      {summary.percent}%
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Selected day detail (§10) - with status correction (§7.4) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{formatFullDate(selected)}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {selectedDoses.length === 0 ? (
            <p className="text-muted-foreground">
              No medicines were scheduled on this day. Unrecorded days are never
              treated as missed (§15 rule 12).
            </p>
          ) : (
            selectedDoses.map((dose) => {
              const record = dose.record;
              const status: DoseDisplayStatus = record
                ? record.status
                : "unconfirmed";
              return (
                <DoseRow
                  key={dose.occurrenceId ?? `${dose.medicineId}-${dose.time}`}
                  dose={dose}
                  status={status}
                  recordedAt={record?.actualDatetime}
                />
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function DoseRow({
  dose,
  status,
  recordedAt,
}: {
  dose: ReturnType<typeof getDosesForDate>[number];
  status: DoseDisplayStatus;
  recordedAt?: string;
}) {
  const { correctDose, clearRecord } = useIntakeStore();
  const [correcting, setCorrecting] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
      <div>
        <p className="font-medium">
          {dose.medicine.name}
          {dose.medicine.strength ? (
            <span className="text-muted-foreground"> {dose.medicine.strength}</span>
          ) : null}
        </p>
        <p className="text-sm text-muted-foreground">
          {formatTime12(dose.time)} - {dose.doseQuantity ?? "dose not set"}
          {recordedAt ? ` - recorded ${format(recordedAt, "hh:mm a")}` : ""}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <StatusBadge status={status} />
        <Button variant="ghost" size="sm" onClick={() => setCorrecting(true)}>
          Correct
        </Button>
      </div>
      <CorrectStatusDialog
        open={correcting}
        onOpenChange={setCorrecting}
        onConfirm={async (newStatus) => {
          try {
            if (newStatus === "clear") {
              if (dose.record) await clearRecord(dose.record);
            } else {
              await correctDose(dose, newStatus, "Corrected from History");
            }
          } finally {
            setCorrecting(false);
          }
        }}
      />
    </div>
  );
}

function StatCard({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <Card>
      <CardContent className="pt-4">
        <p className={cn("text-2xl font-semibold tabular-nums", className)}>{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </CardContent>
    </Card>
  );
}
