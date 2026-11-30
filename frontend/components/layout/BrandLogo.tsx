import Image from "next/image";
import { cn } from "@/lib/utils/cn";

export interface BrandLogoProps {
  theme?: "dark" | "light";
  showWordmark?: boolean;
  subtitle?: string;
  wordmarkClassName?: string;
  size?: "sm" | "md";
  variant?: "default" | "iconOnly";
  className?: string;
}

export function BrandLogo({
  theme = "light",
  showWordmark = true,
  subtitle,
  wordmarkClassName,
  size = "md",
  variant = "default",
  className,
}: BrandLogoProps) {
  const isIconOnly = variant === "iconOnly";
  const imageWidth = isIconOnly ? (size === "sm" ? 48 : 54) : size === "sm" ? 32 : 36;
  const imageHeight = isIconOnly ? (size === "sm" ? 32 : 36) : size === "sm" ? 32 : 36;

  return (
    <span
      className={cn(
        "inline-flex items-center min-w-0",
        isIconOnly ? "gap-2.5" : "gap-3",
        className
      )}
    >
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center shadow-sm",
          isIconOnly
            ? cn(
                "rounded-xl bg-[#FDFDFD] px-1 py-0.5",
                size === "sm" ? "h-9 w-12" : "h-10 w-[54px]",
                theme === "light"
                  ? "border border-gray-200/90"
                  : "ring-1 ring-white/25 shadow-[0_2px_10px_rgba(43,27,36,0.28)]"
              )
            : cn(
                "rounded-lg bg-white p-0.5",
                size === "sm" ? "h-8 w-8" : "h-9 w-9",
                theme === "light" ? "border border-gray-200" : "ring-1 ring-white/15"
              )
        )}
      >
        <Image
          src={isIconOnly ? "/brand/servis-roda-logo-only.png" : "/images/servisroda-logo.png"}
          alt="Logo ServisRoda"
          width={imageWidth}
          height={imageHeight}
          priority
          unoptimized
          className={cn(
            "h-full w-full object-contain",
            isIconOnly ? "rounded-lg" : "rounded-md"
          )}
        />
      </span>

      {showWordmark ? (
        <span className={cn("flex min-w-0 flex-col leading-tight", wordmarkClassName)}>
          <span
            className={cn(
              "text-base font-bold tracking-tight whitespace-nowrap",
              theme === "dark" ? "text-white" : "text-gray-900"
            )}
            translate="no"
          >
            Servis<span className="text-[#F59E0B]">Roda</span>
          </span>
          {subtitle ? (
            <span
              className={cn(
                "text-[11px] font-medium truncate whitespace-nowrap",
                theme === "dark" ? "text-gray-400" : "text-gray-500"
              )}
            >
              {subtitle}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
