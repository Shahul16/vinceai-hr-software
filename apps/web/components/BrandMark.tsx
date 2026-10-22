import Link from "next/link";
import Image from "next/image";

export function BrandMark({
  href = "/",
  dark = false,
  compact = false,
  className
}: {
  href?: string;
  dark?: boolean;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link href={href} className={`inline-flex items-center ${className ?? ""}`} aria-label="Vince AI Workforce home">
      <Image
        src={dark ? "/brand-assets/svg/vince-ai-workforce-reversed.svg" : "/brand-assets/svg/vince-ai-workforce-primary.svg"}
        alt="Vince AI Workforce"
        width={compact ? 81 : 110}
        height={compact ? 32 : 44}
        className={compact ? "h-8 w-auto" : "h-11 w-auto"}
      />
    </Link>
  );
}
