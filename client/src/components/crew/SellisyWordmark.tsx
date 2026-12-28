import { cn } from "@/lib/utils";

interface SellisyWordmarkProps {
  size?: "sm" | "md" | "lg";
  inverted?: boolean;
  className?: string;
}

const SIZE_CLASSES = {
  sm: "text-lg",
  md: "text-2xl",
  lg: "text-3xl",
};

/**
 * Evolved Sellisy DNA v2.0 wordmark: bold Bricolage Grotesque with the iconic
 * Signal Yellow pill highlighting the center "I" — crisp on both Paper and Dark.
 */
export function SellisyWordmark({ size = "md", inverted = false, className }: SellisyWordmarkProps) {
  return (
    <span
      className={cn(
        "s-font-display inline-flex items-center font-extrabold tracking-tight select-none leading-none",
        SIZE_CLASSES[size],
        inverted ? "text-[#F7F5EE]" : "text-foreground",
        className,
      )}
    >
      <span>SELL</span>
      <span
        className="mx-[1px] inline-flex items-center justify-center rounded-full bg-[#F5E642] px-[0.22em] py-[0.04em] text-[#141416] leading-none"
        style={{ boxShadow: "inset 0 0 0 1px rgba(20,20,22,0.14)" }}
      >
        I
      </span>
      <span>SY</span>
    </span>
  );
}
