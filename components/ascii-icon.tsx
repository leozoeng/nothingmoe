"use client";

import { useCallback, useState } from "react";

type AsciiIconSize = "sm" | "md" | "lg";

const SIZE_PRESETS: Record<
  AsciiIconSize,
  { px: number; inner: number; boxClass: string; padClass: string }
> = {
  sm: {
    px: 44,
    inner: 34,
    boxClass: "h-11 w-11 rounded-[4px]",
    padClass: "p-1",
  },
  md: {
    px: 112,
    inner: 94,
    boxClass: "h-[7rem] w-[7rem] rounded-[6px]",
    padClass: "p-2",
  },
  lg: {
    px: 144,
    inner: 122,
    boxClass: "h-[9rem] w-[9rem] rounded-[6px]",
    padClass: "p-2.5",
  },
};

/**
 * Site logo renderer. Most indexed logos are 16px favicons, so small sources are
 * drawn as hard-edged pixel blocks at a whole-number scale (never smoothed).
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
  const [natural, setNatural] = useState(0);
  // also covers images that finished loading before React attached onLoad
  const measure = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth) setNatural(img.naturalWidth);
  }, []);

  const monogram = label.replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase() || "##";
  const isTinyOverride = className.includes("!h-4") || className.includes("!w-4");
  const lowRes = !isTinyOverride && natural > 0 && natural <= 48;
  const scale = lowRes ? Math.max(1, Math.floor(preset.inner / natural)) : 0;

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
            ref={measure}
            src={resolvedSrc}
            alt=""
            width={preset.px}
            height={preset.px}
            loading="lazy"
            referrerPolicy="no-referrer"
            draggable={false}
            onLoad={(e) => setNatural(e.currentTarget.naturalWidth)}
            onError={() => setFailed(true)}
            className={lowRes ? "object-contain" : "h-full w-full object-contain"}
            style={
              lowRes
                ? { width: natural * scale, height: natural * scale, imageRendering: "pixelated" }
                : undefined
            }
          />
          {scale >= 4 ? (
            // faint gaps between the blocks, so it reads as character cells
            <span
              className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{
                width: natural * scale,
                height: natural * scale,
                backgroundImage:
                  "linear-gradient(90deg, rgba(6,7,11,0.55) 1px, transparent 1px), linear-gradient(rgba(6,7,11,0.55) 1px, transparent 1px)",
                backgroundSize: `${scale}px ${scale}px`,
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
