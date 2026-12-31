import { useMemo, useState } from "react";
import type { WeekDaySummary } from "@/services/schedule.service";
import {
  getDosesForDate,
  withDisplayStatus,
} from "@/services/schedule.service";
import { formatFullDate, formatTime12, todayKey } from "@/utils/dates";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { DailySummary } from "@/components/DailySummary";
import { CorrectStatusDialog } from "@/components/IntakeButton";
import { useMedicineStore } from "@/stores/medicines";
import { useIntakeStore } from "@/stores/intakes";

/**
 * Consumption record for a selected previous day (§4.2, §10). Every dose
 * row shows its recorded time and can be corrected - the original status is
 * kept in the audit trail (§7.4).
 */
export function DayDetailDialog({
  day,
  onClose,
}: {
  day: WeekDaySummary | null;
  onClose: () => void;
}) {
  const { medicines, schedules } = useMedicineStore();
  const { records } = useIntakeStore();
  const isToday = day?.date === todayKey();

  const doses = useMemo(() => {
    if (!day) return [];
    const dayDoses = getDosesForDate({
      medicines,
      schedules,
      records,
      date: day.date,
    });
    // For past days the grace window is long past; unrecorded doses stay
    // "unconfirmed" until confirmed missed (§7.3).
    return withDisplayStatus(dayDoses, isToday ? new Date() : new Date(0), 0);
  }, [day, medicines, schedules, records, isToday]);

  if (!day) return null;

  return (
    <Dialog
      open
      onClose={onClose}
      title={formatFullDate(day.date)}
      description={
        day.hasSchedule
          ? `${day.summary.taken} of ${day.summary.scheduled} recorded as taken`
          : "No medicines were scheduled on this day."
      }
      wide
    >
      <div className="flex flex-col gap-3">
        {day.hasSchedule ? <DailySummary summary={day.summary} /> : null}
        {doses.map((dose) => (
          <DoseRow key={dose.occurrenceId ?? `${dose.medicineId}-${dose.time}`} dose={dose} />
        ))}
        {!day.hasSchedule ? (
          <p className="text-muted-foreground">
            Days without a confirmed schedule are not counted as missed (§15 rule 12).
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}

function DoseRow({ dose }: { dose: ReturnType<typeof withDisplayStatus>[number] }) {
  const { correctDose, clearRecord } = useIntakeStore();
  const [correcting, setCorrecting] = useState(false);
  const record = dose.record;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3">
      <div>
        <p className="font-medium">
          {dose.medicine.name}
          {dose.medicine.strength ? (
            <span className="text-muted-foreground"> {dose.medicine.strength}</span>
          ) : null}
        </p>
        <p className="text-sm text-muted-foreground">
          {formatTime12(dose.time)} - {dose.doseQuantity ?? "dose not set"}
          {record?.actualDatetime
            ? ` - recorded ${formatTime12(record.actualDatetime.slice(11, 16))}`
            : ""}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <StatusBadge status={dose.displayStatus} />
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
              await correctDose(dose, newStatus, "Corrected from day record");
            }
          } finally {
            setCorrecting(false);
          }
        }}
      />
    </div>
  );
}
