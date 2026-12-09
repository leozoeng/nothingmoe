"use client";

import { useEffect, useRef } from "react";
import { mountSky, type MountedSky, type ThemeChoice } from "@/lib/ascii-sky";
import { isSoftwareRendering } from "@/lib/low-gpu";

const SKY_BACKDROP: Record<ThemeChoice, string> = {
  light: "#ffffff",
  sunset: "#fffaf2",
  dark: "#0b0e14",
  auto: "#0b0e14",
};

const HORIZON_FADE: Record<ThemeChoice, string> = {
  light:
    "linear-gradient(180deg, transparent 42%, rgba(255,255,255,0.72) 66%, rgba(247,250,252,0.96) 84%, #eef4ee 100%)",
  sunset:
    "linear-gradient(180deg, transparent 42%, rgba(255,248,238,0.72) 66%, rgba(253,241,226,0.96) 84%, #f5e6d3 100%)",
  dark:
    "linear-gradient(180deg, transparent 46%, rgba(11,14,20,0.72) 68%, rgba(10,13,19,0.96) 86%, #090c12 100%)",
  auto:
    "linear-gradient(180deg, transparent 46%, rgba(11,14,20,0.72) 68%, rgba(10,13,19,0.96) 86%, #090c12 100%)",
};

const GROUND_PALETTE: Record<ThemeChoice, { hill: string; grass: string }> = {
  light: { hill: "rgba(74, 158, 92, 0.36)", grass: "rgba(48, 128, 68, 0.45)" },
  sunset: { hill: "rgba(180, 108, 72, 0.34)", grass: "rgba(138, 76, 56, 0.42)" },
  dark: { hill: "rgba(38, 62, 92, 0.38)", grass: "rgba(28, 48, 72, 0.48)" },
  auto: { hill: "rgba(38, 62, 92, 0.38)", grass: "rgba(28, 48, 72, 0.48)" },
};

// Rolling ASCII Bliss-inspired horizon hills for the lower ground
function buildAsciiGround(cols = 140, rows = 9): string {
  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c++) {
      const x = c / cols;
      // Smooth rolling hills curve (two overlapping sine swells like Windows XP Bliss)
      const hillH =
        Math.sin(x * Math.PI * 1.45 + 0.3) * 2.4 +
        Math.cos(x * Math.PI * 2.8 - 0.8) * 1.1 +
        3.2;
      const distFromRidge = r - (rows - hillH);
      if (distFromRidge < -0.5) {
        line += " ";
      } else if (distFromRidge < 0.4) {
        line += (c + r) % 3 === 0 ? "_" : ".";
      } else if (distFromRidge < 1.6) {
        line += (c + r) % 4 === 0 ? "," : ":";
      } else if (distFromRidge < 3.2) {
        line += (c + r) % 3 === 0 ? ";" : "+";
      } else {
        line += (c + r) % 5 === 0 ? "#" : "=";
      }
    }
    lines.push(line);
  }
  return lines.join("\n");
}

const ASCII_GROUND = buildAsciiGround(160, 10);

/**
 * Exact unvalley/ascii-sky canvas mount (`mountSky(canvas, { theme })`)
 * paired with the authentic light/sunset/dark horizon backdrop and subtle ASCII ground hills.
 */
export function AsciiSkyCanvas({
  theme = "dark",
  className = "",
}: {
  theme?: ThemeChoice;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const skyRef = useRef<MountedSky | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const sky = mountSky(canvas, { theme, faintFrom: 0.56, still: isSoftwareRendering() });
    skyRef.current = sky;

    return () => {
      sky.stop();
      skyRef.current = null;
    };
    // Mount once; theme updates dynamically via setTheme below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    skyRef.current?.setTheme(theme);
  }, [theme]);

  const ground = GROUND_PALETTE[theme];

  return (
    <div
      className={`pointer-events-none relative h-full w-full overflow-hidden transition-colors duration-500 ${className}`}
      style={{ background: SKY_BACKDROP[theme] }}
    >
      {/* Upper Painted ASCII Sky */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="block h-full w-full"
      />

      {/* Authentic Horizon Mist Fade (matches unvalley/ascii-sky Day, Sunset, Night) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-all duration-500"
        style={{ background: HORIZON_FADE[theme] }}
      />

      {/* Subtle ASCII Rolling Ground Hills along the bottom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden select-none"
      >
        <pre
          className="m-0 w-full overflow-hidden text-center font-mono text-[10px] leading-[1.08] tracking-normal"
          style={{ color: ground.hill }}
        >
          {ASCII_GROUND}
        </pre>
      </div>
    </div>
  );
}
