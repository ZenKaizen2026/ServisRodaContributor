import * as React from "react";
import { cn } from "@/lib/utils/cn";
import {
  getStatusBadgeClasses,
  getStatusIcon,
  getStatusLabel,
} from "@/lib/utils/formatters";
import type { TicketStatus } from "@/types/database";

export type BadgeVariant = "default" | "success" | "warning" | "error" | "info" | "neutral";

const BADGE_VARIANT_CLASSES: Readonly<Record<BadgeVariant, string>> = {
  default: "bg-primary text-white border-transparent",
  success: "bg-success text-white border-transparent",
  warning: "bg-[#FBBF24] text-gray-950 border-[#D97706]",
  error: "bg-error text-white border-transparent",
  info: "bg-info text-white border-transparent",
  neutral: "bg-gray-200 text-gray-900 border-gray-300",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = "default", ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
          BADGE_VARIANT_CLASSES[variant],
          className
        )}
        {...props}
      />
    );
  }
);
Badge.displayName = "Badge";

export interface StatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  status: TicketStatus;
  size?: "sm" | "lg";
}

function StatusBadge({ status, size = "sm", className, ...props }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-semibold",
        size === "lg" ? "px-4 py-1.5 text-sm" : "px-2.5 py-0.5 text-xs",
        getStatusBadgeClasses(status),
        className
      )}
      {...props}
    >
      <span aria-hidden="true">{getStatusIcon(status)}</span>
      <span>{getStatusLabel(status)}</span>
    </span>
  );
}

export { Badge, StatusBadge };
