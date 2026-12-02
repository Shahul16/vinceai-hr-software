import Link from "next/link";
import Image from "next/image";

export function BrandMark({
  href = "/",
  dark = false,
  compact = false,
  variant = "full",
  className
}: {
  href?: string;
  dark?: boolean;
  compact?: boolean;
  variant?: "full" | "mark" | "icon";
  className?: string;
}) {
  const src =
    variant === "icon"
      ? "/brand-assets/svg/workforce-app-icon.svg"
      : variant === "mark"
        ? dark
          ? "/brand-assets/svg/workforce-mark-reversed.svg"
          : "/brand-assets/svg/workforce-mark.svg"
        : dark
          ? "/brand-assets/svg/vince-ai-workforce-reversed.svg"
          : "/brand-assets/svg/vince-ai-workforce-primary.svg";

  const dims =
    variant === "full"
      ? { width: compact ? 96 : 124, height: compact ? 38 : 49, cls: compact ? "h-8 w-auto" : "h-11 w-auto" }
      : { width: compact ? 28 : 36, height: compact ? 28 : 36, cls: compact ? "h-7 w-7" : "h-9 w-9" };

  return (
    <Link
      href={href}
      className={`inline-flex items-center shrink-0 focus-visible:rounded-sm ${className ?? ""}`}
      aria-label="Vince AI Workforce home"
    >
      <Image
        src={src}
        alt="Vince AI Workforce"
        width={dims.width}
        height={dims.height}
        className={dims.cls}
        priority
      />
    </Link>
  );
}
