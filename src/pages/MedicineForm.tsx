import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";
import {
  FREQUENCY_LABELS,
  FORM_LABELS,
  type Frequency,
  type Medicine,
  type MedicineForm as MedForm,
} from "@/types";
import {
  medicineFormSchema,
  defaultTimesForFrequency,
  type MedicineFormValues,
} from "@/services/medication.service";
import { useMedicineStore } from "@/stores/medicines";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { formatTime12 } from "@/utils/dates";

const FORMS: MedForm[] = ["tablet", "capsule", "syrup", "sachet", "injection", "drops", "other"];
const FREQUENCIES: Frequency[] = [
  "once_daily",
  "twice_daily",
  "three_times_daily",
  "four_times_daily",
  "custom",
  "sos",
];

function emptyTimes(frequency: Frequency): string[] {
  // Auto-assign sensible times per frequency (morning / noon / evening /
  // bedtime); every time stays editable by the user.
  return defaultTimesForFrequency(frequency);
}

export function MedicineFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const loadOne = useMedicineStore((s) => s.loadOne);
  const save = useMedicineStore((s) => s.save);

  const editing = Boolean(id);
  const [existing, setExisting] = useState<Medicine | null>(null);
  const [loaded, setLoaded] = useState(!id);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [genericName, setGenericName] = useState("");
  const [category, setCategory] = useState("");
  const [strength, setStrength] = useState("");
  const [form, setForm] = useState<MedForm>("tablet");
  const [doseQuantity, setDoseQuantity] = useState("");
  const [frequency, setFrequency] = useState<Frequency>("once_daily");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [durationLabel, setDurationLabel] = useState("");
  const [instructions, setInstructions] = useState("");
  const [times, setTimes] = useState<string[]>(() => emptyTimes("once_daily"));
  const [activate, setActivate] = useState(false);

  useEffect(() => {
    if (!id) return;
    loadOne(id).then((result) => {
      if (!result) {
        setSubmitError("Medicine not found.");
        setLoaded(true);
        return;
      }
      const { medicine, schedules } = result;
      setExisting(medicine);
      setName(medicine.name);
      setGenericName(medicine.genericName ?? "");
      setCategory(medicine.category ?? "");
      setStrength(medicine.strength ?? "");
      setForm(medicine.form);
      setDoseQuantity(medicine.doseQuantity ?? "");
      setFrequency(medicine.frequency);
      setStartDate(medicine.startDate ?? "");
      setEndDate(medicine.endDate ?? "");
      setDurationLabel(medicine.durationLabel ?? "");
      setInstructions(medicine.instructions ?? "");
      setTimes(
        schedules.length > 0
          ? schedules.map((s) => s.time)
          : emptyTimes(medicine.frequency),
      );
      setActivate(medicine.status === "active");
      setLoaded(true);
    });
  }, [id, loadOne]);

  const values = useMemo(
    () =>
      ({
        name,
        genericName: genericName || undefined,
        category: category || undefined,
        strength: strength || undefined,
        form,
        doseQuantity: doseQuantity || undefined,
        frequency,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        durationLabel: durationLabel || undefined,
        instructions: instructions || undefined,
        times: times.filter((t) => t !== ""),
        status: activate ? "active" : editing ? existing?.status ?? "draft" : "draft",
        verified: activate || (existing?.verified ?? false),
      }) as MedicineFormValues,
    [
      name, genericName, category, strength, form, doseQuantity, frequency,
      startDate, endDate, durationLabel, instructions, times, activate,
      editing, existing,
    ],
  );

  function onFrequencyChange(next: Frequency) {
    setFrequency(next);
    setTimes(emptyTimes(next));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError(null);
    const parsed = medicineFormSchema.safeParse(values);
    if (!parsed.success) {
      const map: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0]?.toString() ?? "_";
        map[key] ??= issue.message;
      }
      setErrors(map);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const medicine = await save(parsed.data, existing);
      navigate(`/medicines/${medicine.id}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) return <p className="p-6 text-muted-foreground">Loading…</p>;

  const isSos = frequency === "sos";

  return (
    <form onSubmit={onSubmit} className="flex max-w-3xl flex-col gap-6">
      <header>
        <h1 className="text-2xl font-bold">
          {editing ? "Edit medicine" : "Add medicine"}
        </h1>
        <p className="text-muted-foreground">
          Times stay private to this device; reminders are only generated for
          active medicines.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Medicine</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">Medicine name *</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Valtec" />
            <FieldError message={errors.name} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="generic">Generic name</Label>
            <Input id="generic" value={genericName} onChange={(e) => setGenericName(e.target.value)} placeholder="e.g. Valsartan" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="strength">Strength</Label>
            <Input id="strength" value={strength} onChange={(e) => setStrength(e.target.value)} placeholder="e.g. 160 mg" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="form">Form</Label>
            <Select id="form" value={form} onChange={(e) => setForm(e.target.value as MedForm)}>
              {FORMS.map((f) => (
                <option key={f} value={f}>{FORM_LABELS[f]}</option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="dose">Dose quantity</Label>
            <Input id="dose" value={doseQuantity} onChange={(e) => setDoseQuantity(e.target.value)} placeholder="e.g. 1 tablet" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="category">Category (optional)</Label>
            <Input id="category" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Regular" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Schedule</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="frequency">Frequency</Label>
            <Select id="frequency" value={frequency} onChange={(e) => onFrequencyChange(e.target.value as Frequency)}>
              {FREQUENCIES.map((f) => (
                <option key={f} value={f}>{FREQUENCY_LABELS[f]}</option>
              ))}
            </Select>
            <p className="text-xs text-muted-foreground">
              Times are pre-filled automatically: 1+1 = morning + bedtime,
              three times = morning, noon, evening. Change any time below.
            </p>
          </div>

          {isSos && times.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              SOS medicines get soft morning / mid day / afternoon slots for
              recording doses, but generate no automatic reminders (§5.2).
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              <Label>Daily times (HH:mm)</Label>
              {times.map((time, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    type="time"
                    value={time}
                    aria-label={`Time ${index + 1}`}
                    onChange={(e) => {
                      const next = [...times];
                      next[index] = e.target.value;
                      setTimes(next);
                    }}
                    className="max-w-40 tabular-nums"
                  />
                  <span className="text-sm text-muted-foreground">
                    {time ? formatTime12(time) : ""}
                  </span>
                  {frequency === "custom" && times.length > 1 ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Remove time"
                      onClick={() => setTimes(times.filter((_, i) => i !== index))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  ) : null}
                </div>
              ))}
              {frequency === "custom" ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="self-start"
                  onClick={() => setTimes([...times, ""])}
                >
                  <Plus className="h-4 w-4" /> Add time
                </Button>
              ) : null}
              <FieldError message={errors.times} />
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="start">Start date {activate ? "*" : ""}</Label>
              <Input id="start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              <FieldError message={errors.startDate} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="end">End date</Label>
              <Input id="end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              <FieldError message={errors.endDate} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="duration">Duration (as written)</Label>
              <Input id="duration" value={durationLabel} onChange={(e) => setDurationLabel(e.target.value)} placeholder="e.g. 10 days" />
              <p className="text-xs text-muted-foreground">
                Informational only - an active medicine keeps appearing daily
                until you pause, discontinue or delete it.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notes</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="instructions">Instructions</Label>
            <Textarea
              id="instructions"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g. Take after food. Confirm timing with doctor."
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Status</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              className="h-5 w-5"
              checked={activate}
              onChange={(e) => setActivate(e.target.checked)}
            />
            <span>
              <span className="font-medium">Active</span>
              <span className="block text-sm text-muted-foreground">
                Generates daily doses and reminders. Requires at least one time
                (unless SOS) and a start date.
              </span>
            </span>
          </label>
          <p className="text-sm text-muted-foreground">
            Leaving this unchecked saves the entry as a draft - nothing is
            scheduled until a family member confirms the details (§9).
          </p>
        </CardContent>
      </Card>

      {submitError ? <p className="text-destructive">{submitError}</p> : null}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={saving}>
          {saving ? "Saving…" : "Save medicine"}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={() => navigate(-1)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
