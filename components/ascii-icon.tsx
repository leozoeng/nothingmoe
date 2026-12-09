"use client";

import { useState } from "react";

type AsciiIconSize = "sm" | "md" | "lg";

const SIZE_PRESETS: Record<AsciiIconSize, { px: number; boxClass: string; padClass: string }> = {
  sm: {
    px: 44,
    boxClass: "h-11 w-11 rounded-[4px]",
    padClass: "p-1",
  },
  md: {
    px: 112,
    boxClass: "h-[7rem] w-[7rem] rounded-[6px]",
    padClass: "p-2",
  },
  lg: {
    px: 144,
    boxClass: "h-[9rem] w-[9rem] rounded-[6px]",
    padClass: "p-2.5",
  },
};

/**
 * Crisp site logo renderer with subtle CRT scanline + dot-matrix sheen
 * (matching the desktop icons style so logos retain full detail).
 */
export function AsciiIcon({
  src,
  label,
  size = "md",
  gold = false,
  className = "",
}: {
  src: string;
  label: string;
  size?: AsciiIconSize;
  gold?: boolean;
  className?: string;
}) {
  const preset = SIZE_PRESETS[size];
  const resolvedSrc = src || "/mark-64.png";
  const [failed, setFailed] = useState(false);

  const monogram = label.replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase() || "##";
  const isTinyOverride = className.includes("!h-4") || className.includes("!w-4");

  return (
    <span
      className={`ascii-icon-frame relative inline-flex shrink-0 items-center justify-center overflow-hidden border bg-[#06070b] select-none ${
        gold ? "border-[#e8c547]/60" : "border-white/15"
      } ${preset.boxClass} ${isTinyOverride ? "p-0" : preset.padClass} ${className}`}
      aria-hidden="true"
    >
      {!failed ? (
        <>
          <img
            src={resolvedSrc}
            alt=""
            width={preset.px}
            height={preset.px}
            loading="lazy"
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setFailed(true)}
            className="h-full w-full object-contain"
            style={{
              filter: isTinyOverride ? undefined : "contrast(1.06) saturate(1.06)",
            }}
          />
          {!isTinyOverride ? (
            <span
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(180deg, rgba(0,0,0,0.16) 0px, rgba(0,0,0,0.16) 1px, transparent 1px, transparent 3px), radial-gradient(rgba(0,0,0,0.14) 0.5px, transparent 0.5px)",
                backgroundSize: "100% 3px, 3px 3px",
              }}
            />
          ) : null}
        </>
      ) : (
        <span className="font-mono text-[10px] font-semibold tracking-[0.08em] text-white/45">
          [{monogram}]
        </span>
      )}
    </span>
  );
}
