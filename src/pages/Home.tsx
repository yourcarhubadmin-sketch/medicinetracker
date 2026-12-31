import { useState } from "react";
import { Link } from "react-router-dom";
import { useDashboard } from "@/hooks/useDashboard";
import { DailySummary } from "@/components/DailySummary";
import { MedicineCard } from "@/components/MedicineCard";
import { WeeklyHistory } from "@/components/WeeklyHistory";
import { WeeklyChart } from "@/components/WeeklyChart";
import { ReviewPrompt } from "@/components/ReviewPrompt";
import { DayDetailDialog } from "@/components/DayDetailDialog";
import { Card, CardContent } from "@/components/ui/card";
import { useSettingsStore } from "@/stores/settings";
import { formatFullDate, formatWeekdayLong } from "@/utils/dates";

export function Home() {
  const { today, ready, summary, groups, week, reviewDue, unconfirmed } =
    useDashboard();
  const patientName = useSettingsStore((s) => s.app.patientName);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  if (!ready) {
    return <p className="p-6 text-muted-foreground">Loading your medicines…</p>;
  }

  const selectedWeekDay = week.find((day) => day.date === selectedDay) ?? null;

  return (
    <div className="flex flex-col gap-6">
      {/* Header (§4.1) */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{patientName}</h1>
          <p className="text-muted-foreground">
            {formatFullDate(today)} - {formatWeekdayLong(today)}
          </p>
        </div>
      </header>

      <p className="text-sm text-muted-foreground">
        Tap a medicine to set it as taken or not taken.
      </p>

      <DailySummary summary={summary} />

      {reviewDue ? <ReviewPrompt doses={unconfirmed} /> : null}

      {/* Today's medicines grouped by time bucket */}
      {groups.length === 0 ? (
        <Card>
          <CardContent className="pt-5 text-muted-foreground">
            No scheduled medicines today. Activate a medicine to see it here.
          </CardContent>
        </Card>
      ) : (
        groups.map((group) => (
          <section key={group.bucket.id} className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              {group.bucket.label}
            </h2>
            {group.doses.map((dose) => (
              <MedicineCard key={dose.occurrenceId ?? dose.time} dose={dose} />
            ))}
          </section>
        ))
      )}

      <WeeklyHistory days={week} onSelect={setSelectedDay} selectedDate={selectedDay ?? undefined} />
      <WeeklyChart days={week} />

      {selectedWeekDay ? (
        <DayDetailDialog day={selectedWeekDay} onClose={() => setSelectedDay(null)} />
      ) : null}

      <p className="text-sm text-muted-foreground">
        Need to change medicines or times? Open{" "}
        <Link className="font-medium text-primary underline" to="/medicines">
          Medicines
        </Link>
        .
      </p>
    </div>
  );
}
