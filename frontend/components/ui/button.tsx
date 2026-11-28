import * as React from "react";
import { cn } from "@/lib/utils/cn";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "success"
  | "warning"
  | "danger"
  | "ghost";

export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Readonly<Record<ButtonVariant, string>> = {
  primary: "bg-primary text-white hover:bg-primary-dark border-transparent",
  secondary: "bg-gray-100 text-gray-900 hover:bg-gray-200 border-gray-200",
  outline: "bg-surface text-gray-900 hover:bg-gray-100 border-gray-300",
  success: "bg-success text-white hover:bg-green-800 border-transparent",
  warning: "bg-[#F59E0B] text-gray-950 hover:bg-[#D97706] border-transparent",
  danger: "bg-error text-white hover:bg-red-800 border-transparent",
  ghost: "bg-transparent text-gray-800 hover:bg-gray-100 border-transparent",
};

const SIZE_CLASSES: Readonly<Record<ButtonSize, string>> = {
  sm: "min-h-[44px] min-w-[44px] px-3 py-2 text-sm",
  md: "min-h-[44px] min-w-[44px] px-4 py-2.5 text-sm",
  lg: "min-h-[48px] min-w-[48px] px-5 py-3 text-base",
};

export function buttonVariants(options?: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}): string {
  const variant = options?.variant ?? "primary";
  const size = options?.size ?? "md";

  return cn(
    "inline-flex items-center justify-center gap-2 rounded-btn border font-semibold transition-colors duration-150 touch-manipulation select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    options?.className
  );
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={buttonVariants({ variant, size, className })}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";

export { Button };
