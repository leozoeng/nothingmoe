"use client";

import { useEffect, useState } from "react";

const LUM_CHARS = ".,-~:;=!*#$@";

/**
 * Lightweight real-time 3D rotating ASCII torus rendered at ~15fps
 * for that unmistakable CRT demoscene / terminal workstation feel.
 */
export function AsciiTorus({
  width = 28,
  height = 13,
  gold = false,
}: {
  width?: number;
  height?: number;
  gold?: boolean;
}) {
  const [frame, setFrame] = useState<string>("");

  useEffect(() => {
    let A = 0.4;
    let B = 0.2;
    let rafId = 0;
    let lastTime = 0;

    const renderFrame = (now: number) => {
      rafId = window.requestAnimationFrame(renderFrame);
      if (now - lastTime < 66) return; // ~15 fps, super light on CPU
      lastTime = now;

      const size = width * height;
      const b = new Array<string>(size).fill(" ");
      const z = new Float32Array(size);

      const cosA = Math.cos(A);
      const sinA = Math.sin(A);
      const cosB = Math.cos(B);
      const sinB = Math.sin(B);

      const scaleX = width * 0.48;
      const scaleY = height * 0.46;
      const halfW = width / 2;
      const halfH = height / 2;

      for (let j = 0; j < 6.28; j += 0.14) {
        const ct = Math.cos(j);
        const st = Math.sin(j);
        for (let i = 0; i < 6.28; i += 0.06) {
          const sp = Math.sin(i);
          const cp = Math.cos(i);
          const h = ct + 2;
          const D = 1 / (sp * h * sinA + st * cosA + 5);
          const t = sp * h * cosA - st * sinA;

          const x = Math.floor(halfW + scaleX * D * (cp * h * cosB - t * sinB));
          const y = Math.floor(halfH + scaleY * D * (cp * h * sinB + t * cosB));
          const o = x + width * y;
          const N = Math.floor(
            8 * ((st * sinA - sp * ct * cosA) * cosB - sp * ct * sinA - st * cosA - cp * ct * sinB)
          );

          if (y >= 0 && y < height && x >= 0 && x < width && D > z[o]) {
            z[o] = D;
            b[o] = LUM_CHARS[N > 0 ? Math.min(LUM_CHARS.length - 1, N) : 0];
          }
        }
      }

      let out = "";
      for (let y = 0; y < height; y++) {
        out += b.slice(y * width, (y + 1) * width).join("");
        if (y < height - 1) out += "\n";
      }
      setFrame(out);

      A += 0.065;
      B += 0.038;
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [width, height]);

  return (
    <pre
      aria-hidden="true"
      className={`m-0 font-mono text-[7.5px] leading-[1.02] tracking-normal select-none ${
        gold ? "text-[#e8c547]/85" : "text-white/65"
      }`}
    >
      {frame || " ".repeat(width)}
    </pre>
  );
}

const BARS = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"];

/**
 * Compact animated ASCII signal / audio waveform for the CRT top status bar.
 */
export function AsciiWaveform({ active = false }: { active?: boolean }) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 64);
    }, active ? 110 : 260);
    return () => window.clearInterval(id);
  }, [active]);

  const bars = Array.from({ length: 9 }, (_, i) => {
    const wave = active
      ? Math.abs(Math.sin(tick * 0.45 + i * 0.85) * Math.cos(tick * 0.2 + i * 0.4))
      : Math.abs(Math.sin(tick * 0.2 + i * 0.65)) * 0.35 + 0.08;
    const idx = Math.min(BARS.length - 1, Math.floor(wave * BARS.length));
    return BARS[idx];
  }).join("");

  return (
    <span
      aria-hidden="true"
      className={`font-mono text-[10px] tracking-[0.06em] ${
        active ? "text-[#e8c547]" : "text-white/35"
      }`}
    >
      {bars}
    </span>
  );
}

/**
 * Classic DVD-logo-style bouncing [NM] ASCII screensaver.
 * Flashes gold whenever it hits an exact corner!
 */
export function AsciiBouncer({ cols = 30, rows = 10 }: { cols?: number; rows?: number }) {
  const tag = "[NM]";
  const [state, setState] = useState({ x: 3, y: 2, dx: 1, dy: 1, corners: 0, flash: false });

  useEffect(() => {
    const id = window.setInterval(() => {
      setState((prev) => {
        let nx = prev.x + prev.dx;
        let ny = prev.y + prev.dy;
        let ndx = prev.dx;
        let ndy = prev.dy;
        let hitX = false;
        let hitY = false;

        if (nx <= 0 || nx + tag.length >= cols) {
          ndx = -ndx;
          nx = Math.max(0, Math.min(cols - tag.length, nx));
          hitX = true;
        }
        if (ny <= 0 || ny >= rows - 1) {
          ndy = -ndy;
          ny = Math.max(0, Math.min(rows - 1, ny));
          hitY = true;
        }

        const hitCorner = hitX && hitY;
        return {
          x: nx,
          y: ny,
          dx: ndx,
          dy: ndy,
          corners: prev.corners + (hitCorner ? 1 : 0),
          flash: hitCorner,
        };
      });
    }, 135);
    return () => window.clearInterval(id);
  }, [cols, rows]);

  const lines = Array.from({ length: rows }, (_, y) => {
    if (y !== state.y) return " ".repeat(cols);
    return " ".repeat(state.x) + tag + " ".repeat(Math.max(0, cols - state.x - tag.length));
  });

  return (
    <div className="flex flex-col items-center gap-1.5 font-mono">
      <div className="border border-white/15 bg-[#030303] px-1.5 py-1">
        <pre
          className={`m-0 text-[8px] leading-[1.15] tracking-normal transition-colors ${
            state.flash ? "text-[#e8c547]" : "text-white/85"
          }`}
        >
          {lines.join("\n")}
        </pre>
      </div>
      <span className="text-[7.5px] tracking-[0.16em] text-white/40 uppercase">
        /DEV/USB0 // CORNER HITS: <span className="text-[#e8c547]">{state.corners}</span>
      </span>
    </div>
  );
}
