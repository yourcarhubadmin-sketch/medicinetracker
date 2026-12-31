import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BellOff, BellRing, Pencil, PlusCircle } from "lucide-react";
import {
  FREQUENCY_LABELS,
  FORM_LABELS,
  MEDICINE_STATUS_LABELS,
  type IntakeRecord,
  type Medicine,
  type MedicineSchedule,
} from "@/types";
import { useMedicineStore } from "@/stores/medicines";
import { useIntakeStore } from "@/stores/intakes";
import { useSettingsStore } from "@/stores/settings";
import { getRepositories } from "@/database/database";import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { StatusBadge } from "@/components/StatusBadge";
import { formatFullDate, formatTime12 } from "@/utils/dates";

/** Medicine details + intake history (§5.1 "View medicine history"). */
export function MedicineDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const loadOne = useMedicineStore((s) => s.loadOne);
  const records = useIntakeStore((s) => s.records);
  const notifications = useSettingsStore((s) => s.notifications);
  const saveNotifications = useSettingsStore((s) => s.saveNotifications);

  const [data, setData] = useState<{
    medicine: Medicine;
    schedules: MedicineSchedule[];
  } | null>(null);
  const [history, setHistory] = useState<IntakeRecord[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    loadOne(id).then((result) => {
      if (result) setData(result);
      else setError("Medicine not found.");
    });
  }, [id, loadOne]);

  useEffect(() => {
    if (!id) return;
    // Load a generous window for this medicine's history.
    const repos = getRepositories().then(async (r) => {
      const all = await r.intakes.getByMedicine(id);
      all.sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate));
      setHistory(all);
    });
    void repos;
  }, [id, records]);

  if (error) return <p className="p-6 text-destructive">{error}</p>;
  if (!data) return <p className="p-6 text-muted-foreground">Loading…</p>;

  const { medicine, schedules } = data;
  const remindersDisabled = notifications.perMedicineDisabled[medicine.id] === true;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{medicine.name}</h1>
          <p className="text-muted-foreground">
            {medicine.genericName ?? FORM_LABELS[medicine.form]} -{" "}
            {MEDICINE_STATUS_LABELS[medicine.status]}
          </p>
        </div>
        <Button onClick={() => navigate(`/medicines/${medicine.id}/edit`)}>
          <Pencil className="h-4 w-4" /> Edit
        </Button>
      </header>

      {medicine.status === "draft" ? (
        <div className="rounded-lg border border-status-due/50 bg-status-due/10 p-4 text-status-due">
          Draft: confirm dose quantities and administration times with the
          doctor or pharmacist, then edit and activate.
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Info label="Strength" value={medicine.strength ?? "-"} />
          <Info label="Form" value={FORM_LABELS[medicine.form]} />
          <Info label="Frequency" value={FREQUENCY_LABELS[medicine.frequency]} />
          <Info label="Dose quantity" value={medicine.doseQuantity ?? "-"} />
          <Info label="Start date" value={medicine.startDate ? formatFullDate(medicine.startDate) : "-"} />
          <Info label="End date" value={medicine.endDate ? formatFullDate(medicine.endDate) : "-"} />
          <div className="sm:col-span-2">
            <p className="text-sm text-muted-foreground">
              The written duration is informational - an active medicine keeps
              appearing on the dashboard every day until it is paused,
              discontinued or deleted.
            </p>
          </div>
          <Info label="Duration (as written)" value={medicine.durationLabel ?? "-"} />
          <div className="sm:col-span-2">
            <Info label="Instructions" value={medicine.instructions ?? "-"} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daily times</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {schedules.length === 0 ? (
            <p className="text-muted-foreground">
              No times set yet - SOS medicines are recorded manually.
            </p>
          ) : (
            schedules.map((schedule) => (
              <span key={schedule.id} className="rounded-full bg-secondary px-3 py-1.5 tabular-nums">
                {formatTime12(schedule.time)}
                {schedule.doseQuantity ? ` - ${schedule.doseQuantity}` : ""}
              </span>
            ))
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4">
        <div className="flex items-center gap-2">
          {remindersDisabled ? <BellOff className="h-5 w-5" /> : <BellRing className="h-5 w-5" />}
          <div>
            <p className="font-medium">Reminders for this medicine</p>
            <p className="text-sm text-muted-foreground">
              Individual notification control (§6.2); applies once native
              reminders are enabled.
            </p>
          </div>
        </div>
        <Switch
          checked={!remindersDisabled}
          label="Reminders enabled"
          onCheckedChange={(checked) =>
            saveNotifications({
              perMedicineDisabled: {
                ...notifications.perMedicineDisabled,
                [medicine.id]: !checked,
              },
            })
          }
        />
      </div>

      {medicine.frequency === "sos" ? (
        <Button
          variant="outline"
          className="self-start"
          onClick={async () => {
            const { recordSos } = useIntakeStore.getState();
            await recordSos(medicine);
            const r = await getRepositories();
            const all = await r.intakes.getByMedicine(medicine.id);
            all.sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate));
            setHistory(all);
          }}
        >
          <PlusCircle className="h-4 w-4" /> Record an as-required dose
        </Button>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Intake history</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {history.length === 0 ? (
            <p className="text-muted-foreground">No recorded doses yet.</p>
          ) : (
            history.slice(0, 60).map((record) => (
              <div
                key={record.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
              >
                <div>
                  <p className="font-medium">{formatFullDate(record.scheduledDate)}</p>
                  <p className="text-sm text-muted-foreground">
                    {record.scheduledTime ? `Scheduled ${formatTime12(record.scheduledTime)}` : "As required"}
                    {record.actualDatetime
                      ? ` - recorded ${formatTime12(record.actualDatetime.slice(11, 16))}`
                      : ""}
                    {record.source === "sos" ? " - SOS" : ""}
                  </p>
                </div>
                <StatusBadge status={record.status} />
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Link to="/medicines" className="text-sm text-primary underline">
        Back to all medicines
      </Link>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5">{value}</p>
    </div>
  );
}
