import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import type { DisplayDose } from "@/services/schedule.service";
import { formatTime12 } from "@/utils/dates";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useIntakeStore } from "@/stores/intakes";
import { useSettingsStore } from "@/stores/settings";
import { todayKey } from "@/utils/dates";

/**
 * End-of-day review prompt (§7.3): "Some medicines have not been recorded
 * today. Would you like to review them?" The user confirms missed doses or
 * leaves them unrecorded; nothing is assumed silently.
 */
export function ReviewPrompt({ doses }: { doses: DisplayDose[] }) {
  const { markMissed } = useIntakeStore();
  const dismissReview = useSettingsStore((s) => s.dismissReview);
  const [error, setError] = useState<string | null>(null);

  async function confirmAllMissed() {
    setError(null);
    try {
      for (const dose of doses) {
        await markMissed(dose);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update doses.");
    }
  }

  return (
    <Dialog
      open
      onClose={() => dismissReview(todayKey())}
      title="Review unrecorded doses"
      description="Some medicines have not been recorded today. Would you like to review them?"
      footer={
        <>
          <Button variant="ghost" onClick={() => dismissReview(todayKey())}>
            Leave unrecorded
          </Button>
          <Button variant="destructiveOutline" onClick={confirmAllMissed}>
            Confirm all as missed
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        {doses.map((dose) => (
          <div
            key={dose.occurrenceId ?? dose.time}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
          >
            <div>
              <p className="font-medium">
                {dose.medicine.name}
                {dose.medicine.strength ? (
                  <span className="text-muted-foreground"> {dose.medicine.strength}</span>
                ) : null}
              </p>
              <p className="text-sm text-muted-foreground">
                Scheduled {formatTime12(dose.time)} - {dose.doseQuantity ?? "dose not set"}
              </p>
            </div>
            <Button
              variant="destructiveOutline"
              size="sm"
              onClick={async () => {
                try {
                  await markMissed(dose);
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Could not update dose.");
                }
              }}
            >
              Confirm missed
            </Button>
          </div>
        ))}
        <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          Leaving doses unrecorded keeps them separate from confirmed missed
          doses in your history.
        </p>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
    </Dialog>
  );
}
