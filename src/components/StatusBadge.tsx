import { STATUS_LABELS, type DoseDisplayStatus } from "@/types";
import { cn } from "@/utils/cn";

const STATUS_CLASSES: Record<DoseDisplayStatus, string> = {
  taken: "border-status-taken/40 bg-status-taken/10 text-status-taken",
  pending: "border-status-pending/40 bg-status-pending/10 text-status-pending",
  due: "border-status-due/50 bg-status-due/10 text-status-due",
  missed: "border-status-missed/40 bg-status-missed/10 text-status-missed",
  skipped: "border-status-skipped/40 bg-status-skipped/10 text-status-skipped",
  unconfirmed:
    "border-dashed border-muted-foreground/50 bg-muted text-muted-foreground",
};

export function StatusBadge({
  status,
  className,
}: {
  status: DoseDisplayStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-sm font-medium",
        STATUS_CLASSES[status],
        className,
      )}
    >
      <span
        className={cn(
          "h-2 w-2 rounded-full",
          status === "taken" && "bg-status-taken",
          status === "pending" && "bg-status-pending",
          status === "due" && "bg-status-due",
          status === "missed" && "bg-status-missed",
          status === "skipped" && "bg-status-skipped",
          status === "unconfirmed" && "bg-muted-foreground",
        )}
      />
      {STATUS_LABELS[status]}
    </span>
  );
}
