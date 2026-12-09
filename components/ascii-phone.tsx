"use client";

import { useEffect, useRef } from "react";

/**
 * A phone drawn in ASCII that turns from upright to sideways on a loop.
 * Every character cell is rotated back into the phone's own coordinates, so
 * the body, buttons and the little desktop on its screen all turn together.
 */
const COLS = 54;
const ROWS = 32;
const CELL_W = 4.2; // px at the 7px font below
const CELL_H = 7;
const W = 104; // phone size, upright
const H = 204;
const RADIUS = 18;
const LOOP = 3.8; // seconds

/** Signed distance to the phone's rounded outline (negative means inside). */
function outline(u: number, v: number) {
  const qx = Math.abs(u) - (W / 2 - RADIUS);
  const qy = Math.abs(v) - (H / 2 - RADIUS);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - RADIUS;
}

/** What is on the screen, in coordinates that are upright once sideways. */
function screen(x: number, y: number) {
  if (y > 27) {
    // taskbar with start orb and clock
    if (x < -68) return "@";
    if (x > 56) return "8";
    return y < 31 ? "_" : "=";
  }
  if (x < -62 && y > -36) {
    // column of desktop icons
    return ((y + 36) % 17) < 9 && x > -76 ? "%" : " ";
  }
  if (x > -48 && x < 62 && y > -32 && y < 18) {
    // an open window
    if (y < -23) return x > 48 ? "X" : "=";
    if (x < -44 || x > 58 || y > 13) return "|";
    return (y + 23) % 12 < 5 && x < 40 - ((y + 23) % 24) ? "-" : " ";
  }
  const cloud = Math.sin(x * 0.07) + Math.sin(y * 0.16 + x * 0.025);
  return cloud > 1 ? "o" : cloud > 0.55 ? ":" : ".";
}

function frame(angle: number, hint: boolean) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const lines: string[] = [];

  for (let row = 0; row < ROWS; row++) {
    let line = "";
    for (let col = 0; col < COLS; col++) {
      const x = (col + 0.5 - COLS / 2) * CELL_W;
      const y = (row + 0.5 - ROWS / 2) * CELL_H;
      const u = x * cos + y * sin;
      const v = -x * sin + y * cos;
      const d = outline(u, v);
      let ch = " ";

      if (d <= 0) {
        if (d > -4) ch = "@";
        else if (d > -8) ch = "#";
        else if (Math.abs(u) < 17 && v < -H / 2 + 19) ch = "@"; // camera island
        else if (Math.abs(u) < 20 && v > H / 2 - 15) ch = "="; // home bar
        else ch = screen(-v, u);
      } else if (
        d < 6 &&
        ((u > W / 2 && v > -48 && v < -12) || (u < -W / 2 && v > -62 && v < -4))
      ) {
        ch = "H"; // side buttons
      } else if (hint) {
        // curved arrow showing which way to turn
        const r = Math.hypot(x, y);
        const a = Math.atan2(y, x);
        if (Math.abs(r - 103) < 3.2 && a > -1.15 && a < -0.2) ch = "*";
        if (Math.hypot(x - 101, y + 14) < 6) ch = "V";
      }
      line += ch;
    }
    lines.push(line);
  }
  return lines.join("\n");
}

/** Hold upright, swing over, hold sideways, swing back. */
function angleAt(t: number) {
  const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
  const quarter = Math.PI / 2;
  if (t < 0.8) return 0;
  if (t < 1.9) return ease((t - 0.8) / 1.1) * quarter;
  if (t < 3.2) return quarter;
  return (1 - ease((t - 3.2) / (LOOP - 3.2))) * quarter;
}

export function AsciiPhone() {
  const ref = useRef<HTMLPreElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = frame(Math.PI / 2, false);
      return;
    }
    el.textContent = frame(0, true);
    const started = performance.now();
    const timer = window.setInterval(() => {
      if (el.offsetParent === null && el.getClientRects().length === 0) return; // hidden
      const t = ((performance.now() - started) / 1000) % LOOP;
      const next = frame(angleAt(t), t < 1.9);
      if (el.textContent !== next) el.textContent = next;
    }, 50);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <pre
      ref={ref}
      aria-hidden="true"
      className="m-0 shrink-0 text-left font-mono text-[7px] font-bold leading-[7px] tracking-normal"
    />
  );
}
