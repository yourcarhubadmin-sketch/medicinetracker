import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { CalendarDays, Home, Menu, Pill, Settings, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/cn";

const ITEMS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/medicines", label: "Medicines", icon: Pill, end: false },
  { to: "/history", label: "History", icon: CalendarDays, end: false },
  { to: "/settings", label: "Settings", icon: Settings, end: false },
];

/**
 * Standard Android navigation pattern: a top app bar with a hamburger
 * button that opens the navigation drawer as an overlay (§3.2). The drawer
 * closes on backdrop tap, link tap or Escape.
 *
 * The header and drawer respect the Android status bar height
 * (safe-area inset) so the hamburger never sits under the notification bar.
 */
export function Navigation() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "flex items-center gap-3 rounded-lg px-4 py-3 text-base font-medium",
      isActive
        ? "bg-primary/10 text-primary"
        : "text-foreground hover:bg-accent",
    );

  return (
    <>
      {/* Top app bar - padding clears the Android notification bar */}
      <header
        className="fixed inset-x-0 top-0 z-30 flex items-center gap-3 border-b border-border bg-card px-4 pb-2 pt-[calc(env(safe-area-inset-top)+0.5rem)]"
      >
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open menu"
          onClick={() => setOpen(true)}
        >
          <Menu className="h-6 w-6" />
        </Button>
        <Pill className="h-6 w-6 text-primary" aria-hidden />
        <span className="text-base font-semibold">Medicine Tracker</span>
      </header>

      {/* Backdrop */}
      {open ? (
        <div
          className="fixed inset-0 z-40 bg-black/50"
          onClick={() => setOpen(false)}
          aria-hidden
        />
      ) : null}

      {/* Navigation drawer */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-xl transition-transform duration-200",
          open ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Main"
        aria-hidden={!open}
      >
        <div className="flex items-center justify-between p-4 pb-2 pt-[calc(env(safe-area-inset-top)+1rem)]">
          <div className="flex items-center gap-2">
            <Pill className="h-6 w-6 text-primary" />
            <p className="font-semibold leading-tight">Medicine Tracker</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
        <nav className="flex flex-col gap-1 p-2" aria-label="Main">
          {ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={linkClass}
              onClick={() => setOpen(false)}
            >
              <Icon className="h-5 w-5" />
              {label}
            </NavLink>
          ))}
        </nav>
        <p className="mt-auto p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] text-xs text-muted-foreground">
          Offline - no account needed. All data stays on this device.
        </p>
      </aside>
    </>
  );
}
