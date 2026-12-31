import { useState, type FormEvent, type ReactNode } from "react";
import { LockKeyhole } from "lucide-react";
import { isCloudConfigured } from "@/database/cloud/config";
import { useSettingsStore } from "@/stores/settings";
import { LockScreen } from "@/components/LockScreen";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { sha256Hex, isValidPin } from "@/utils/hash";

const UNLOCK_KEY = "pin_unlocked";

/**
 * Gate order: cloud sign-in (SupabaseGate) -> this gate -> app.
 *
 * On the cloud web build a 5-digit PIN is REQUIRED: the first sign-in asks
 * the family member to choose one, and every later session asks for it
 * (§12). On the offline apps the PIN stays optional. The PIN itself is
 * never stored - only its SHA-256 hash.
 */
export function LockGate({ children }: { children: ReactNode }) {
  const [startupPinHash, setStartupPinHash] = useState(
    () => useSettingsStore.getState().app.pinHash,
  );
  const [unlocked, setUnlocked] = useState(
    () => sessionStorage.getItem(UNLOCK_KEY) === "1",
  );

  const cloud = isCloudConfigured();

  if (cloud && !startupPinHash) {
    return (
      <PinSetupScreen
        onSet={async (pinHash) => {
          await useSettingsStore.getState().saveApp({ pinHash });
          setStartupPinHash(pinHash);
          setUnlocked(true); // they just created it - no need to re-ask now
        }}
      />
    );
  }

  if (startupPinHash && !unlocked) {
    return (
      <LockScreen
        pinHash={startupPinHash}
        onUnlock={() => {
          sessionStorage.setItem(UNLOCK_KEY, "1");
          setUnlocked(true);
        }}
      />
    );
  }

  return <>{children}</>;
}

/** First-run PIN setup for the cloud web build (5 digits, hashed). */
function PinSetupScreen({ onSet }: { onSet: (pinHash: string) => Promise<void> }) {
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    setError(null);
    if (!isValidPin(pin)) {
      setError("The PIN must be exactly 5 digits.");
      return;
    }
    if (pin !== confirm) {
      setError("The two PINs do not match.");
      return;
    }
    setBusy(true);
    try {
      await onSet(await sha256Hex(pin));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the PIN.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <form
        onSubmit={submit}
        className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl border border-border bg-card p-8"
      >
        <LockKeyhole className="h-10 w-10 text-primary" />
        <h1 className="text-xl font-bold">Set a 5-digit PIN</h1>
        <p className="text-center text-sm text-muted-foreground">
          The family PIN protects the medicine records. It can be changed or
          removed later in Settings.
        </p>
        <div className="flex w-full flex-col gap-1.5">
          <Label htmlFor="setupPin">New PIN (5 digits)</Label>
          <Input
            id="setupPin"
            type="password"
            inputMode="numeric"
            maxLength={5}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="text-center text-2xl tracking-[0.5em]"
            autoFocus
          />
          <Label htmlFor="setupConfirm" className="mt-2">
            Confirm PIN
          </Label>
          <Input
            id="setupConfirm"
            type="password"
            inputMode="numeric"
            maxLength={5}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="text-center text-2xl tracking-[0.5em]"
          />
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={busy || pin.length < 5 || confirm.length < 5}
        >
          {busy ? "Saving…" : "Save PIN"}
        </Button>
      </form>
    </div>
  );
}
