import type { RequestPriority, RequestStatus } from "@/lib/data/admin-mock";
import { cn } from "@/lib/utils/cn";

const STATUS_STYLES: Record<RequestStatus, string> = {
  New: "bg-[#FBEAE8] text-[#9A3D37]",
  "Pending Review": "bg-[#FBEAE8] text-[#A2433B]",
  Confirmed: "bg-[#EFE7F2] text-[#5B3E4F]",
  "In Progress": "bg-[#EFE7F2] text-[#5B3E4F]",
  "Waiting for Parts": "bg-[#EFE7F2] text-[#5B3E4F]",
  Completed: "bg-[#E2F2E8] text-[#2F6B48]",
  Cancelled: "bg-[#FBEAE8] text-[#9A3D37]",
  Rejected: "bg-[#FBEAE8] text-[#9A3D37]",
};

const PRIORITY_STYLES: Record<RequestPriority, string> = {
  High: "bg-[#FBEAE8] text-[#9A3D37]",
  Normal: "bg-[#EEF2F6] text-[#475569]",
  Low: "bg-[#F1F5F9] text-[#64748B]",
};

export function RequestStatusPill({
  status,
  className,
}: {
  status: RequestStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        STATUS_STYLES[status],
        className,
      )}
    >
      {status}
    </span>
  );
}

export function PriorityPill({
  priority,
  className,
}: {
  priority: RequestPriority;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        PRIORITY_STYLES[priority],
        className,
      )}
    >
      {priority}
    </span>
  );
}

export function ActiveStatePill({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold",
        active ? "bg-[#E2F2E8] text-[#2F6B48]" : "bg-[#FBEAE8] text-[#9A3D37]",
      )}
    >
      {active ? "Active" : "Inactive"}
    </span>
  );
}

export function StatusProgressBar({
  status,
  count,
  total,
}: {
  status: RequestStatus;
  count: number;
  total: number;
}) {
  const pct = total > 0 ? Math.min(100, Math.round((count / total) * 100)) : 0;
  const barColor =
    status === "Completed"
      ? "bg-[#5B8C6E]"
      : status === "In Progress" || status === "Cancelled" || status === "Rejected"
        ? "bg-[#7A9199]"
        : "bg-[#E8BF5B]";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#4B3A45]">{status}</span>
        <span className="font-semibold text-[#3B2633] tabular-nums">{count}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFEAE6]">
        <div
          className={cn("h-full rounded-full transition-all duration-300", barColor)}
          style={{ width: `${Math.max(pct, count > 0 ? 8 : 0)}%` }}
        />
      </div>
    </div>
  );
}
