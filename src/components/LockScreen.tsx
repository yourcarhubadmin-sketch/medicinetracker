import { useState } from "react";
import type { FormEvent } from "react";
import { LockKeyhole } from "lucide-react";
import { sha256Hex } from "@/utils/hash";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

/**
 * Optional PIN lock screen (§12). The PIN itself is never stored - only its
 * SHA-256 hash. Unlock lasts for the current session.
 */
export function LockScreen({
  pinHash,
  onUnlock,
}: {
  pinHash: string;
  onUnlock: () => void;
}) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    setChecking(true);
    setError(null);
    try {
      const hash = await sha256Hex(pin);
      if (hash === pinHash) {
        onUnlock();
        return;
      }
      setError("Incorrect PIN. Please try again.");
      setPin("");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <form
        onSubmit={submit}
        className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl border border-border bg-card p-8"
      >
        <LockKeyhole className="h-10 w-10 text-primary" />
        <h1 className="text-xl font-bold">Medicine Tracker is locked</h1>
        <p className="text-center text-sm text-muted-foreground">
          Enter the 5-digit family PIN to continue. All data stays on this device.
        </p>
        <div className="flex w-full flex-col gap-1.5">
          <Label htmlFor="pin" className="sr-only">
            PIN
          </Label>
          <Input
            id="pin"
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            maxLength={5}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="text-center text-2xl tracking-[0.5em]"
            autoFocus
          />
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={checking || pin.length < 5}>
          {checking ? "Checking…" : "Unlock"}
        </Button>
      </form>
    </div>
  );
}
