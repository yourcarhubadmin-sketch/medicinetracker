import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { LockKeyhole } from "lucide-react";
import { isCloudConfigured } from "@/database/cloud/config";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";

/**
 * Cloud auth gate (§12): on the Vercel web build (VITE_DATA_BACKEND=cloud)
 * the whole app is locked behind the shared family username + password
 * (cookie session, no email login). Without the cloud backend this renders
 * the app directly (offline mode).
 */
export function CloudGate({ children }: { children: ReactNode }) {
  const configured = isCloudConfigured();
  const [state, setState] = useState<"checking" | "login" | "ready">(
    configured ? "checking" : "ready",
  );
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!configured) return;
    fetch("/api/session", { credentials: "same-origin" })
      .then((res) => res.json())
      .then(({ authenticated }: { authenticated: boolean }) => {
        setState(authenticated ? "ready" : "login");
      })
      .catch(() => setState("login"));
  }, [configured]);

  if (!configured) return <>{children}</>;

  if (state === "checking") {
    return (
      <div className="flex h-screen items-center justify-center">
        <p className="text-lg text-muted-foreground">Checking sign-in…</p>
      </div>
    );
  }

  if (state === "login") {
    async function submit(event?: FormEvent) {
      event?.preventDefault();
      setError(null);
      setBusy(true);
      try {
        const res = await fetch("/api/login", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: username.trim(), password }),
        });
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setError(json.error ?? "Sign-in failed.");
          return;
        }
        setState("ready");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Sign-in failed.");
      } finally {
        setBusy(false);
      }
    }

    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <form
          onSubmit={submit}
          className="flex w-full max-w-sm flex-col gap-4 rounded-xl border border-border bg-card p-8"
        >
          <div className="flex items-center gap-2">
            <LockKeyhole className="h-7 w-7 text-primary" />
            <h1 className="text-xl font-bold">Medicine Tracker</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Sign in with the family username and password.
          </p>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoFocus
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <FieldError message={error ?? undefined} />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? "Please wait…" : "Sign in"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Medical data is private to the family account (§12).
          </p>
        </form>
      </div>
    );
  }

  return <>{children}</>;
}
