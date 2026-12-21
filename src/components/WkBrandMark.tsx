import React from "react";

interface WkBrandMarkProps {
  /** "dark" renders an obsidian mark for light surfaces; "light" renders a white mark for the obsidian rail */
  variant?: "dark" | "light";
  size?: number;
  className?: string;
}

/**
 * WOONGKEY ENGLISH geometric honeycomb / triad emblem inspired by the
 * obsidian-black monochrome Bento reference system.
 */
export function WkBrandMark({
  variant = "dark",
  size = 30,
  className = "",
}: WkBrandMarkProps) {
  const fill = variant === "dark" ? "#111113" : "#FFFFFF";
  const cut = variant === "dark" ? "#FFFFFF" : "#111113";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Top-left hex cell */}
      <path
        d="M11 5.5L16.2 8.5V14.5L11 17.5L5.8 14.5V8.5L11 5.5Z"
        fill={fill}
      />
      {/* Top-right hex cell */}
      <path
        d="M24.2 5.5L29.4 8.5V14.5L24.2 17.5L19 14.5V8.5L24.2 5.5Z"
        fill={fill}
      />
      {/* Bottom center hex cell */}
      <path
        d="M17.6 17L22.8 20V26L17.6 29L12.4 26V20L17.6 17Z"
        fill={fill}
      />
      {/* Crisp geometric monogram cuts inside cells */}
      <circle cx="11" cy="11.5" r="1.9" fill={cut} />
      <rect x="22.6" y="9.9" width="3.2" height="3.2" rx="0.8" fill={cut} />
      <path
        d="M15.4 22.8L17.6 20.6L19.8 22.8L17.6 25L15.4 22.8Z"
        fill={cut}
      />
    </svg>
  );
}

export function WkWordmark({
  compact = false,
  variant = "dark",
}: {
  compact?: boolean;
  variant?: "dark" | "light";
}) {
  const textMain = variant === "dark" ? "text-[#111113]" : "text-white";
  const textSub = variant === "dark" ? "text-[#71717A]" : "text-white/60";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <WkBrandMark variant={variant} size={compact ? 26 : 30} />
      <span className="flex flex-col leading-none">
        <span
          className={`font-black tracking-[-0.04em] ${
            compact ? "text-[13px]" : "text-[14px]"
          } ${textMain}`}
        >
          WOONGKEY
        </span>
        <span
          className={`font-bold tracking-[0.14em] uppercase ${
            compact ? "text-[9px]" : "text-[9.5px]"
          } ${textSub} mt-[1px]`}
        >
          ENGLISH
        </span>
      </span>
    </span>
  );
}
