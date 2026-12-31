import { useState } from "react";
import { CheckCircle2, XCircle, PauseCircle } from "lucide-react";
import type { DoseDisplayStatus, DoseOccurrence } from "@/types";
import { formatTime12 } from "@/utils/dates";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { useIntakeStore } from "@/stores/intakes";

/**
 * Click-a-medicine status selection (Home dashboard): the user taps a
 * medicine and chooses Taken / Not taken / Skipped. Works for recording and
 * for correcting - the original status is preserved in the audit trail
 * (§7.2, §7.4).
 */
export function DoseStatusDialog({
  dose,
  status,
  onClose,
}: {
  dose: DoseOccurrence;
  status: DoseDisplayStatus;
  onClose: () => void;
}) {
  const { correctDose } = useIntakeStore();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function choose(action: "taken_on_time" | "taken_late" | "not_taken" | "skipped") {
    setError(null);
    setBusy(true);
    try {
      if (action === "taken_on_time") {
        await correctDose(dose, "taken", undefined, { onTime: true });
      } else if (action === "taken_late") {
        await correctDose(dose, "taken");
      } else if (action === "not_taken") {
        await correctDose(dose, "missed");
      } else {
        await correctDose(dose, "skipped");
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the dose.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={dose.medicine.name}
      description={`${formatTime12(dose.time)} - ${dose.doseQuantity ?? "dose not set"}`}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Current status:</span>
          <StatusBadge status={status} />
        </div>

        <div className="flex gap-2">
          <Button
            variant="success"
            size="lg"
            className="flex-1"
            disabled={busy}
            onClick={() => choose("taken_on_time")}
          >
            <CheckCircle2 className="h-5 w-5" />
            Taken on time
          </Button>
          <Button
            variant="secondary"
            size="lg"
            className="flex-1"
            disabled={busy}
            onClick={() => choose("taken_late")}
          >
            <CheckCircle2 className="h-5 w-5" />
            Taken late
          </Button>
        </div>
        <Button
          variant="destructiveOutline"
          size="lg"
          className="w-full"
          disabled={busy}
          onClick={() => choose("not_taken")}
        >
          <XCircle className="h-5 w-5" />
          Not taken
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="w-full"
          disabled={busy}
          onClick={() => choose("skipped")}
        >
          <PauseCircle className="h-5 w-5" />
          Skipped
        </Button>

        <p className="text-xs text-muted-foreground">
          Changes are recorded with the current time; corrections keep the
          original status in the audit trail.
        </p>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
    </Dialog>
  );
}
