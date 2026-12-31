import { useEffect, useRef, useState } from "react";
import {
  BellRing,
  FileDown,
  FileUp,
  HardDriveDownload,
  Lock,
  ShieldCheck,
  Table,
} from "lucide-react";
import { useSettingsStore } from "@/stores/settings";
import { notificationAdapter } from "@/adapters/web/notifications";
import { backupService, validateBackup, BACKUP_VERSION } from "@/services/backup.service";
import { getRepositories } from "@/database/database";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { BackupFile } from "@/services/backup.service";
import { useMedicineStore } from "@/stores/medicines";
import { useIntakeStore } from "@/stores/intakes";
import { sha256Hex, isValidPin } from "@/utils/hash";

/** Settings (§4 navigation, §6.2 notification configuration, §11 backup). */
export function SettingsPage() {
  const { app, notifications, loaded, saveApp, saveNotifications } = useSettingsStore();
  const [patientName, setPatientName] = useState(app.patientName);
  const [graceMinutes, setGraceMinutes] = useState(String(app.graceMinutes));
  const [reviewTime, setReviewTime] = useState(app.reviewTime);
  const [savedFlash, setSavedFlash] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<BackupFile | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinToRemove, setPinToRemove] = useState("");
  const [pinMessage, setPinMessage] = useState<string | null>(null);

  useEffect(() => {
    setPatientName(app.patientName);
    setGraceMinutes(String(app.graceMinutes));
    setReviewTime(app.reviewTime);
  }, [app]);

  useEffect(() => {
    notificationAdapter.requestPermissions().then(setPermissionGranted).catch(() => setPermissionGranted(false));
  }, []);

  if (!loaded) return <p className="p-6 text-muted-foreground">Loading settings…</p>;

  function flashSaved() {
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1500);
  }

  function download(filename: string, content: string, type: string) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function timestamp(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  }

  async function onExportJson() {
    setBackupError(null);
    try {
      const repos = await getRepositories();
      const backup = await backupService.exportJson(repos);
      download(
        `medicine-tracker-backup-${timestamp()}.json`,
        JSON.stringify(backup, null, 2),
        "application/json",
      );
      setBackupStatus(`Backup exported (${backup.medicines.length} medicines, ${backup.intake_records.length} intake records).`);
    } catch (error) {
      setBackupError(error instanceof Error ? error.message : "Export failed.");
    }
  }

  async function onExportCsv() {
    setBackupError(null);
    try {
      const repos = await getRepositories();
      const csv = await backupService.exportCsv(repos);
      download(`medicine-history-${timestamp()}.csv`, csv, "text/csv");
      setBackupStatus("History exported as CSV.");
    } catch (error) {
      setBackupError(error instanceof Error ? error.message : "Export failed.");
    }
  }

  async function onImportFile(file: File) {
    setBackupError(null);
    setBackupStatus(null);
    try {
      const text = await file.text();
      const raw = JSON.parse(text);
      const validation = validateBackup(raw);
      if (!validation.ok) {
        setBackupError(validation.error);
        return;
      }
      // Keep the RAW parsed object for import - zod's parsed result strips
      // any field not declared in the validation schema (§11).
      setPendingImport(raw as BackupFile);
    } catch {
      setBackupError("Could not read the selected file.");
    }
  }

  async function confirmImport() {
    if (!pendingImport) return;
    try {
      const repos = await getRepositories();
      await backupService.importJson(repos, pendingImport);
      setPendingImport(null);
      setBackupStatus("Backup restored. Reloading…");
      // Reload every store from the restored database.
      await useMedicineStore.getState().load();
      await useSettingsStore.getState().load();
      await useIntakeStore.getState().loadRange("0000-01-01", "9999-12-31");
      window.location.reload();
    } catch (error) {
      setPendingImport(null);
      setBackupError(error instanceof Error ? error.message : "Import failed.");
    }
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Settings</h1>
        {savedFlash ? <span className="text-status-taken">Saved ✓</span> : null}
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Patient</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="patientName">Patient name</Label>
            <Input
              id="patientName"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
            />
          </div>
          <Button
            onClick={async () => {
              await saveApp({ patientName: patientName.trim() || "Ammi Jee" });
              flashSaved();
            }}
          >
            Save name
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Reminders</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">{notificationAdapter.describe()}</p>
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={
                permissionGranted
                  ? "rounded-full border border-status-taken/40 bg-status-taken/10 px-3 py-1 text-sm text-status-taken"
                  : "rounded-full border border-status-due/50 bg-status-due/10 px-3 py-1 text-sm text-status-due"
              }
            >
              {permissionGranted === null
                ? "Checking notification permission…"
                : permissionGranted
                  ? "Notifications enabled"
                  : "Notifications not enabled yet"}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => setPermissionGranted(await notificationAdapter.requestPermissions())}
            >
              <BellRing className="h-4 w-4" /> Enable notifications
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => notificationAdapter.notify({ title: "Medicine Reminder", body: "This is a test reminder. It works!" })}
            >
              Send test notification
            </Button>
          </div>
          <ToggleRow
            label="Enable reminders"
            checked={notifications.enabled}
            onChange={async (checked) => {
              await saveNotifications({ enabled: checked });
              flashSaved();
            }}
          />
          <ToggleRow
            label="Sound"
            checked={notifications.sound}
            onChange={async (checked) => {
              await saveNotifications({ sound: checked });
              flashSaved();
            }}
          />
          <ToggleRow
            label="Vibration"
            checked={notifications.vibration}
            onChange={async (checked) => {
              await saveNotifications({ vibration: checked });
              flashSaved();
            }}
          />
          <ToggleRow
            label="Follow-up reminder if a dose is not recorded"
            checked={notifications.followupEnabled}
            onChange={async (checked) => {
              await saveNotifications({ followupEnabled: checked });
              flashSaved();
            }}
          />
          {notifications.followupEnabled ? (
            <div className="flex items-center gap-3">
              <Label htmlFor="followup" className="shrink-0">
                Follow-up after (minutes)
              </Label>
              <Input
                id="followup"
                type="number"
                min={5}
                max={120}
                className="max-w-24"
                value={notifications.followupMinutes}
                onChange={async (e) => {
                  const minutes = Math.max(5, Math.min(120, Number(e.target.value) || 30));
                  await saveNotifications({ followupMinutes: minutes });
                  flashSaved();
                }}
              />
            </div>
          ) : null}
          <ToggleRow
            label="Quiet hours (no reminders during these times)"
            checked={notifications.quietHoursEnabled}
            onChange={async (checked) => {
              await saveNotifications({
                quietHoursEnabled: checked,
                quietStart: notifications.quietStart ?? "22:00",
                quietEnd: notifications.quietEnd ?? "06:00",
              });
              flashSaved();
            }}
          />
          {notifications.quietHoursEnabled ? (
            <div className="flex flex-wrap items-center gap-3">
              <Label className="shrink-0">From</Label>
              <Input
                type="time"
                className="max-w-32"
                value={notifications.quietStart ?? "22:00"}
                onChange={async (e) => {
                  await saveNotifications({ quietStart: e.target.value });
                  flashSaved();
                }}
              />
              <Label className="shrink-0">to</Label>
              <Input
                type="time"
                className="max-w-32"
                value={notifications.quietEnd ?? "06:00"}
                onChange={async (e) => {
                  await saveNotifications({ quietEnd: e.target.value });
                  flashSaved();
                }}
              />
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dose rules</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Label htmlFor="grace" className="flex-1">
              Grace period before a dose can be confirmed missed (minutes)
            </Label>
            <Input
              id="grace"
              type="number"
              min={15}
              max={720}
              className="max-w-24"
              value={graceMinutes}
              onChange={(e) => setGraceMinutes(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Label htmlFor="reviewTime" className="flex-1">
              End-of-day review prompt time
            </Label>
            <Input
              id="reviewTime"
              type="time"
              className="max-w-32"
              value={reviewTime}
              onChange={(e) => setReviewTime(e.target.value)}
            />
          </div>
          <Button
            onClick={async () => {
              await saveApp({
                graceMinutes: Math.max(15, Math.min(720, Number(graceMinutes) || 120)),
                reviewTime: reviewTime || "21:00",
              });
              flashSaved();
            }}
          >
            Save dose rules
          </Button>
          <p className="text-sm text-muted-foreground">
            Unrecorded doses are never assumed missed automatically - the
            end-of-day prompt lets a family member confirm them (§7.3).
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Security (PIN lock)</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {app.pinHash ? (
            <>
              <p className="flex items-center gap-2 text-sm text-status-taken">
                <Lock className="h-4 w-4" /> PIN lock is on - the app asks for
                the PIN when it starts.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Input
                  id="removePin"
                  type="password"
                  inputMode="numeric"
                  maxLength={5}
                  placeholder="Current PIN"
                  className="max-w-40"
                  value={pinToRemove}
                  onChange={(e) => setPinToRemove(e.target.value)}
                />
                <Button
                  variant="destructiveOutline"
                  onClick={async () => {
                    const hash = await sha256Hex(pinToRemove);
                    if (hash === app.pinHash) {
                      await saveApp({ pinHash: undefined });
                      sessionStorage.removeItem("pin_unlocked");
                      setPinToRemove("");
                      setPinMessage("PIN lock removed.");
                    } else {
                      setPinMessage("Incorrect PIN - lock not removed.");
                    }
                  }}
                >
                  Remove PIN lock
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Optionally protect the app with a 4-8 digit PIN. Only a secure
                SHA-256 hash is stored - never the PIN itself (§12).
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Input
                  id="newPin"
                  type="password"
                  inputMode="numeric"
                  maxLength={5}
                  placeholder="New PIN (5 digits)"
                  className="max-w-52"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                />
                <Input
                  id="confirmPin"
                  type="password"
                  inputMode="numeric"
                  maxLength={5}
                  placeholder="Confirm PIN"
                  className="max-w-40"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                />
                <Button
                  onClick={async () => {
                    setPinMessage(null);
                    if (!isValidPin(newPin)) {
                      setPinMessage("The PIN must be exactly 5 digits.");
                      return;
                    }
                    if (newPin !== confirmPin) {
                      setPinMessage("PINs do not match.");
                      return;
                    }
                    await saveApp({ pinHash: await sha256Hex(newPin) });
                    setNewPin("");
                    setConfirmPin("");
                    setPinMessage("PIN lock enabled - it applies the next time the app starts.");
                  }}
                >
                  Set PIN lock
                </Button>
              </div>
            </>
          )}
          {pinMessage ? (
            <p className="text-sm text-muted-foreground">{pinMessage}</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Data &amp; privacy (backup)</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-status-taken" />
            No analytics, no ads, no internet connection. All records stay on
            this device (§12).
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={onExportJson}>
              <FileDown className="h-4 w-4" /> Export backup (JSON)
            </Button>
            <Button variant="outline" onClick={onExportCsv}>
              <Table className="h-4 w-4" /> Export history (CSV)
            </Button>
            <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
              <FileUp className="h-4 w-4" /> Restore backup…
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void onImportFile(file);
                e.target.value = "";
              }}
            />
          </div>
          {backupStatus ? <p className="text-sm text-status-taken">{backupStatus}</p> : null}
          {backupError ? <p className="text-sm text-destructive">{backupError}</p> : null}
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <HardDriveDownload className="mt-0.5 h-4 w-4 shrink-0" />
            Export a backup regularly - it protects your records if the device
            is lost or the browser data is cleared (§11).
          </p>
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" />
            Optional PIN lock (hashed, never plaintext) arrives in a later phase.
          </p>
        </CardContent>
      </Card>

      {/* Import confirmation - prevents accidental data loss (§11) */}
      <Dialog
        open={pendingImport !== null}
        onClose={() => setPendingImport(null)}
        title="Restore this backup?"
        description={`Restoring replaces ALL current data with the backup from ${pendingImport ? new Date(pendingImport.exportedAt).toLocaleString() : ""}. This cannot be undone.`}
        footer={
          <>
            <Button variant="outline" onClick={() => setPendingImport(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmImport}>
              Replace everything
            </Button>
          </>
        }
      >
        {pendingImport ? (
          <ul className="flex flex-col gap-1 text-sm">
            <li>{pendingImport.medicines.length} medicines</li>
            <li>{pendingImport.medicine_schedules.length} scheduled times</li>
            <li>{pendingImport.intake_records.length} intake records</li>
            <li>{pendingImport.audit_log.length} audit entries</li>
            <li>Backup format version: v{BACKUP_VERSION}</li>
          </ul>
        ) : null}
      </Dialog>
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void | Promise<void>;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="font-medium">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} label={label} />
    </div>
  );
}
