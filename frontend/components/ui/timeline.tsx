import * as React from "react";
import { cn } from "@/lib/utils/cn";
import { formatDateTimeWib, getStatusIcon } from "@/lib/utils/formatters";
import type { TicketStatus } from "@/types/database";

export interface TimelineItem {
  status: TicketStatus;
  label: string;
  completed: boolean;
  isCurrent?: boolean;
  time?: string | null;
  description?: string | null;
}

export interface TimelineProps {
  items: TimelineItem[];
  className?: string;
}

export function Timeline({ items, className }: TimelineProps) {
  return (
    <ol className={cn("relative space-y-5 pl-7", className)} aria-label="Tahapan pengerjaan servis">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <li key={item.status} className="relative">
            {!isLast ? (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute -left-[19px] top-6 h-[calc(100%+12px)] w-0.5",
                  item.completed ? "bg-success" : "bg-gray-200"
                )}
              />
            ) : null}

            <span
              aria-hidden="true"
              className={cn(
                "absolute -left-7 top-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 text-[11px]",
                item.completed
                  ? "border-success bg-success text-white"
                  : item.isCurrent
                    ? "border-primary bg-primary text-white"
                    : "border-gray-300 bg-surface text-gray-400"
              )}
            >
              {item.completed ? "✓" : item.isCurrent ? "•" : ""}
            </span>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "text-sm font-semibold",
                    item.completed || item.isCurrent ? "text-gray-900" : "text-gray-500"
                  )}
                >
                  <span aria-hidden="true" className="mr-1">
                    {getStatusIcon(item.status)}
                  </span>
                  {item.label}
                </span>
                {item.isCurrent ? (
                  <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-medium text-primary">
                    Tahap saat ini
                  </span>
                ) : null}
              </div>

              {item.time ? (
                <p className="mt-0.5 text-xs text-gray-600 tabular-nums">
                  {formatDateTimeWib(item.time)}
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-gray-500">
                  {item.completed ? "Selesai" : "Menunggu giliran"}
                </p>
              )}

              {item.description ? (
                <p className="mt-1 text-xs text-gray-600 break-words">{item.description}</p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
