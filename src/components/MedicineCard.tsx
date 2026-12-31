import { useState } from "react";
import { Hand } from "lucide-react";
import type { DisplayDose } from "@/services/schedule.service";
import { formatTime12 } from "@/utils/dates";
import { StatusBadge } from "@/components/StatusBadge";
import { IntakeButton } from "@/components/IntakeButton";
import { DoseStatusDialog } from "@/components/DoseStatusDialog";
import { Card, CardContent } from "@/components/ui/card";

/**
 * Medicine card for the dashboard (§4.1), grouped by time bucket.
 * Tapping the medicine (info area) opens the status selection dialog
 * (Taken / Not taken / Skipped); the quick button records Taken in one tap.
 */
export function MedicineCard({ dose }: { dose: DisplayDose }) {
  const [statusOpen, setStatusOpen] = useState(false);

  return (
    <Card className="border-l-4" style={{ borderLeftColor: cardAccent(dose) }}>
      <CardContent className="flex flex-col gap-3 pt-5">
        <button
          type="button"
          onClick={() => setStatusOpen(true)}
          className="flex w-full flex-wrap items-start justify-between gap-2 rounded-lg p-1 text-left transition-colors hover:bg-accent"
          aria-label={`Update status for ${dose.medicine.name}`}
        >
          <span>
            <span className="block text-lg font-semibold leading-tight">
              {dose.medicine.name}
              {dose.medicine.strength ? (
                <span className="font-normal text-muted-foreground"> {dose.medicine.strength}</span>
              ) : null}
            </span>
            <span className="mt-0.5 block text-sm text-muted-foreground">
              {dose.doseQuantity ?? "Dose not set"}
              {dose.medicine.form === "sachet" ? " (sachet)" : ""}
            </span>
            <span className="mt-1 flex items-center gap-1 text-xs text-primary">
              <Hand className="h-3.5 w-3.5" />
              Tap to set taken / not taken
            </span>
          </span>
          <span className="text-right">
            <span className="block text-lg font-semibold tabular-nums">
              {formatTime12(dose.time)}
            </span>
            <span className="mt-1 inline-block">
              <StatusBadge status={dose.displayStatus} />
            </span>
          </span>
        </button>
        <IntakeButton dose={dose} status={dose.displayStatus} />
      </CardContent>
      {statusOpen ? (
        <DoseStatusDialog
          dose={dose}
          status={dose.displayStatus}
          onClose={() => setStatusOpen(false)}
        />
      ) : null}
    </Card>
  );
}

function cardAccent(dose: DisplayDose): string {
  switch (dose.displayStatus) {
    case "taken":
      return "hsl(142 72% 32%)";
    case "due":
      return "hsl(21 90% 42%)";
    case "missed":
      return "hsl(0 72% 45%)";
    case "skipped":
      return "hsl(215 15% 40%)";
    case "unconfirmed":
      return "hsl(215 15% 40%)";
    default:
      return "hsl(221 83% 45%)";
  }
}
