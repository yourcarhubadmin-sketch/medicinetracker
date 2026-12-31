import { useState } from "react";
import { CheckCircle2, Pencil } from "lucide-react";
import type { DoseDisplayStatus, DoseOccurrence, IntakeStatus } from "@/types";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { formatTime12 } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { useIntakeStore } from "@/stores/intakes";

/** ISO instant of the dose's scheduled time (matches record.actualDatetime). */
function scheduledIso(dose: DoseOccurrence): string {
  const [h, m] = dose.time.split(":").map((part) => Number.parseInt(part, 10));
  const [y, mo, d] = dose.date.split("-").map((part) => Number.parseInt(part, 10));
  return new Date(y, mo - 1, d, h, m).toISOString();
}

/**
 * Primary intake affordances on dose cards (§7). When a dose is past its
 * grace window the user can still record reality in both directions:
 * "Taken on time" (records the scheduled time - it was taken as prescribed)
 * or "Taken late" (records the actual time). Recording never auto-happens
 * and a missed dose never suggests taking more (§15 rule 13).
 */
export function IntakeButton({
  dose,
  status,
  size = "lg",
  showSecondary = true,
}: {
  dose: DoseOccurrence;
  status: DoseDisplayStatus;
  size?: "default" | "lg";
  showSecondary?: boolean;
}) {
  const { markTaken, markSkipped, markMissed, correctRecord, clearRecord } = useIntakeStore();
  const [correcting, setCorrecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  const btnSize = size === "lg" ? "lg" : "default";

  if (status === "taken" || status === "missed" || status === "skipped") {
    const onTime =
      dose.record?.actualDatetime !== undefined &&
      dose.record.actualDatetime === scheduledIso(dose);
    const takenAt = dose.record?.actualDatetime
      ? new Date(dose.record.actualDatetime)
      : null;
    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {status === "taken" && takenAt ? (
            <span className="flex items-center gap-1.5 font-medium text-status-taken">
              <CheckCircle2 className="h-5 w-5" />
              Taken {onTime ? "on time" : "late"} at{" "}
              {formatTime12(
                `${String(takenAt.getHours()).padStart(2, "0")}:${String(takenAt.getMinutes()).padStart(2, "0")}`,
              )}
            </span>
          ) : null}
          {showSecondary ? (
            <Button variant="ghost" size="sm" onClick={() => setCorrecting(true)}>
              <Pencil className="h-4 w-4" /> Correct
            </Button>
          ) : null}
        </div>
        <CorrectStatusDialog
          open={correcting}
          onOpenChange={setCorrecting}
          onConfirm={(newStatus) =>
            run(async () => {
              if (newStatus === "clear") {
                if (dose.record) await clearRecord(dose.record);
              } else if (dose.record) {
                await correctRecord(dose.record, newStatus, "Corrected");
              }
              setCorrecting(false);
            })
          }
        />
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
    );
  }

  const late = status === "unconfirmed";

  return (
    <div className="flex flex-col gap-2">
      {late ? (
        <>
          <div className="flex gap-2">
            <Button
              variant="success"
              size={btnSize}
              className="flex-1"
              onClick={() => run(() => markTaken(dose, { onTime: true }))}
            >
              <CheckCircle2 className="h-5 w-5" />
              Taken on time
            </Button>
            <Button
              variant="secondary"
              size={btnSize}
              className="flex-1"
              onClick={() => run(() => markTaken(dose))}
            >
              <CheckCircle2 className="h-5 w-5" />
              Taken late
            </Button>
          </div>
          {showSecondary ? (
            <div className="flex gap-2">
              <Button
                variant="destructiveOutline"
                size="default"
                className="flex-1"
                onClick={() => run(() => markMissed(dose))}
              >
                Not taken
              </Button>
              <Button
                variant="ghost"
                size="default"
                className="flex-1"
                onClick={() => run(() => markSkipped(dose))}
              >
                Skip
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <div className={cn("flex flex-wrap items-center gap-2")}>
          <Button
            variant="success"
            size={size === "lg" ? "lg" : "default"}
            className={size === "lg" ? "min-w-48 flex-1" : ""}
            onClick={() => run(() => markTaken(dose))}
          >
            <CheckCircle2 className="h-5 w-5" />
            Mark as Taken
          </Button>
          {showSecondary ? (
            <Button
              variant="ghost"
              size="default"
              onClick={() => run(() => markSkipped(dose))}
            >
              Skip
            </Button>
          ) : null}
        </div>
      )}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

/**
 * Correction dialog for an existing record: the user can undo an accidental
 * status with the plain-language "Not taken" option (stored as "missed"),
 * clear the status entirely after an accidental tap, and the original
 * status is always preserved in the audit trail (§7.4).
 */
export function CorrectStatusDialog({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (status: IntakeStatus | "clear") => void;
}) {
  const options: Array<{
    value: IntakeStatus | "clear";
    label: string;
    hint?: string;
  }> = [
    { value: "taken", label: "Taken" },
    { value: "missed", label: "Not taken", hint: "recorded as missed" },
    { value: "skipped", label: "Skipped" },
    { value: "clear", label: "Clear status", hint: "undo a wrong selection" },
  ];
  return (
    <Dialog
      open={open}
      onClose={() => onOpenChange(false)}
      title="Correct this record"
      description="The original status is kept in the audit trail (§7.4)."
      footer={
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
      }
    >
      <div className="flex flex-col gap-2">
        {options.map((option) => (
          <Button
            key={option.value}
            variant={option.value === "clear" ? "ghost" : "outline"}
            className={cn(
              "justify-start text-base",
              option.value === "clear" && "text-muted-foreground",
            )}
            onClick={() => onConfirm(option.value)}
          >
            {option.label}
            {option.hint ? (
              <span className="ml-auto text-xs text-muted-foreground">{option.hint}</span>
            ) : null}
          </Button>
        ))}
      </div>
    </Dialog>
  );
}
