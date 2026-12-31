import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Pencil, Pause, Play, Plus, Archive, Trash2, ShieldAlert } from "lucide-react";
import {
  FREQUENCY_LABELS,
  FORM_LABELS,
  MEDICINE_STATUS_LABELS,
  type Medicine,
  type MedicineSchedule,
  type MedicineStatus,
} from "@/types";import { useMedicineStore, schedulesByMedicine } from "@/stores/medicines";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { formatTime12 } from "@/utils/dates";

export function Medicines() {
  const { medicines, schedules, loaded, error, changeStatus, remove } = useMedicineStore();
  const navigate = useNavigate();
  const [confirmAction, setConfirmAction] = useState<
    { kind: "discontinue" | "delete"; medicine: Medicine } | null
  >(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const grouped = useMemo(() => schedulesByMedicine(schedules), [schedules]);

  if (!loaded) {
    return <p className="p-6 text-muted-foreground">Loading medicines…</p>;
  }

  const drafts = medicines.filter((m) => m.status === "draft");
  const active = medicines.filter((m) => m.status === "active");
  const paused = medicines.filter((m) => m.status === "paused");
  const discontinued = medicines.filter((m) => m.status === "discontinued");
  const sections: Array<{ status: MedicineStatus; items: Medicine[] }> = [
    { status: "draft", items: drafts },
    { status: "active", items: active },
    { status: "paused", items: paused },
    { status: "discontinued", items: discontinued },
  ];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Medicines</h1>
        <Button onClick={() => navigate("/medicines/new")}>
          <Plus className="h-5 w-5" /> Add medicine
        </Button>
      </header>

      {error ? <p className="text-destructive">{error}</p> : null}

      {drafts.length > 0 ? (
        <div className="flex items-start gap-2 rounded-lg border border-status-due/50 bg-status-due/10 p-4 text-status-due">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            {drafts.length} medicine(s) from the prescription still need
            confirmation of doses and times before reminders can start (§9).
          </p>
        </div>
      ) : null}

      {sections.map(({ status, items }) =>
        items.length === 0 ? null : (
          <section key={status} className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              {MEDICINE_STATUS_LABELS[status]} ({items.length})
            </h2>
            {items.map((medicine) => (
              <MedicineRow
                key={medicine.id}
                medicine={medicine}
                schedules={grouped[medicine.id] ?? []}
                onEdit={() => navigate(`/medicines/${medicine.id}/edit`)}
                onDetails={() => navigate(`/medicines/${medicine.id}`)}
                onTogglePause={() =>
                  changeStatus(
                    medicine.id,
                    medicine.status === "paused" ? "active" : "paused",
                  ).catch((err: unknown) =>
                    setActionError(err instanceof Error ? err.message : "Failed."),
                  )
                }
                onDiscontinue={() => setConfirmAction({ kind: "discontinue", medicine })}
                onDelete={() => setConfirmAction({ kind: "delete", medicine })}
              />
            ))}
          </section>
        ),
      )}

      {medicines.length === 0 ? (
        <Card>
          <CardContent className="pt-5 text-muted-foreground">
            No medicines yet. Add one, or confirm the drafted prescription entries below.
          </CardContent>
        </Card>
      ) : null}

      <Dialog
        open={confirmAction !== null}
        onClose={() => setConfirmAction(null)}
        title={
          confirmAction?.kind === "delete"
            ? "Delete this medicine?"
            : "Discontinue this medicine?"
        }
        description={
          confirmAction?.kind === "delete"
            ? "This permanently removes the medicine AND all of its recorded intake history. To keep its history, use Discontinue instead."
            : "It stops generating doses and reminders; its history is kept."
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmAction(null)}>
              Cancel
            </Button>
            <Button
              variant={confirmAction?.kind === "delete" ? "destructive" : "default"}
              onClick={async () => {
                if (!confirmAction) return;
                setActionError(null);
                try {
                  if (confirmAction.kind === "delete") {
                    await remove(confirmAction.medicine.id);
                  } else {
                    await changeStatus(confirmAction.medicine.id, "discontinued");
                  }
                  setConfirmAction(null);
                } catch (err) {
                  setActionError(err instanceof Error ? err.message : "Failed.");
                  setConfirmAction(null);
                }
              }}
            >
              {confirmAction?.kind === "delete" ? "Delete" : "Discontinue"}
            </Button>
          </>
        }
      >
        {confirmAction ? (
          <p className="font-medium">{confirmAction.medicine.name}</p>
        ) : null}
        {actionError ? <p className="mt-2 text-sm text-destructive">{actionError}</p> : null}
      </Dialog>
    </div>
  );
}

function MedicineRow({
  medicine,
  schedules,
  onEdit,
  onDetails,
  onTogglePause,
  onDiscontinue,
  onDelete,
}: {
  medicine: Medicine;
  schedules: MedicineSchedule[];
  onEdit: () => void;
  onDetails: () => void;
  onTogglePause: () => void;
  onDiscontinue: () => void;
  onDelete: () => void;
}) {
  const isActive = medicine.status === "active";
  const isDraft = medicine.status === "draft";
  return (
    <Card className={isDraft ? "border-status-due/50" : undefined}>
      <CardContent className="flex flex-col gap-3 pt-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-lg font-semibold">
              {medicine.name}
              {medicine.strength ? (
                <span className="font-normal text-muted-foreground"> {medicine.strength}</span>
              ) : null}
            </p>
            <p className="text-sm text-muted-foreground">
              {FORM_LABELS[medicine.form]} - {FREQUENCY_LABELS[medicine.frequency]}
              {medicine.durationLabel ? ` - ${medicine.durationLabel}` : ""}
            </p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {medicine.status === "draft" ? (
                <span className="rounded-full border border-status-due/50 bg-status-due/10 px-2 py-0.5 text-xs font-medium text-status-due">
                  Draft - confirm details
                </span>
              ) : null}
              {medicine.status === "paused" ? (
                <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  Paused
                </span>
              ) : null}
              {medicine.verified ? null : (
                <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  Unverified
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {schedules.length > 0 ? (
              schedules.map((schedule) => (
                <span
                  key={schedule.id}
                  className="rounded-full bg-secondary px-2.5 py-1 text-sm tabular-nums"
                >
                  {formatTime12(schedule.time)}
                </span>
              ))
            ) : (
              <span className="rounded-full border border-dashed border-muted-foreground/50 px-2.5 py-1 text-sm text-muted-foreground">
                No times set
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={onDetails}>
            Details
          </Button>
          <Button variant="outline" size="sm" onClick={onEdit}>
            <Pencil className="h-4 w-4" /> Edit
          </Button>
          {isActive || medicine.status === "paused" ? (
            <Button variant="ghost" size="sm" onClick={onTogglePause}>
              {isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {isActive ? "Pause" : "Resume"}
            </Button>
          ) : null}
          {isActive ? (
            <Button variant="ghost" size="sm" onClick={onDiscontinue}>
              <Archive className="h-4 w-4" /> Discontinue
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive"
            onClick={onDelete}
          >
            <Trash2 className="h-4 w-4" /> Delete
          </Button>
        </div>
        <Link
          to={`/medicines/${medicine.id}`}
          className="text-sm text-primary underline underline-offset-2"
        >
          View intake history
        </Link>
      </CardContent>
    </Card>
  );
}
