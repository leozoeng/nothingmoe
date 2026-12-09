"use client";

import { useEffect, useRef } from "react";
import { isSoftwareRendering } from "@/lib/low-gpu";

/**
 * Windows 7 style boot animation drawn in ASCII: four coloured lights swirl in
 * and settle into the NothingMoe mark, which then breathes with a soft glow.
 */
const SIZE = 240;
const CELLS = 40;
const RAMP = ".:-=+*#%@";
const COLORS = [
  [255, 92, 72],
  [130, 220, 90],
  [66, 160, 255],
  [255, 200, 60],
];

type Particle = { x: number; y: number; ch: string; lum: number; orb: number; delay: number };

export function AsciiBoot() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    ctx.scale(dpr, dpr);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 8px ui-monospace, Menlo, monospace";

    const still =
      isSoftwareRendering() || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cell = SIZE / 1.5 / CELLS;
    const offset = (SIZE - cell * CELLS) / 2;
    let particles: Particle[] = [];
    let frame = 0;
    let started = 0;

    const draw = (now: number) => {
      if (!started) started = now;
      const t = still ? 10 : (now - started) / 1000;
      const pulse = 0.85 + Math.sin(t * 3.2) * 0.15;

      ctx.clearRect(0, 0, SIZE, SIZE);

      const glow = ctx.createRadialGradient(SIZE / 2, SIZE / 2, 0, SIZE / 2, SIZE / 2, SIZE / 2);
      glow.addColorStop(0, `rgba(120,180,255,${Math.min(1, t / 2) * 0.22 * pulse})`);
      glow.addColorStop(1, "rgba(120,180,255,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, SIZE, SIZE);

      for (const p of particles) {
        const k = Math.min(1, Math.max(0, (t - p.delay) / 1.5));
        if (k === 0) continue;
        const ease = 1 - (1 - k) ** 3;

        // spiral from the orb's corner into the particle's place in the mark
        const angle = p.orb * (Math.PI / 2) + (1 - ease) * 4;
        const reach = (1 - ease) * SIZE * 0.48;
        const x = p.x * ease + (SIZE / 2) * (1 - ease) + Math.cos(angle) * reach;
        const y = p.y * ease + (SIZE / 2) * (1 - ease) + Math.sin(angle) * reach;

        // orb colour fades to silver once the mark has formed
        const settle = Math.min(1, Math.max(0, (t - 1.7) / 0.8));
        const silver = 255 * p.lum * pulse;
        const [r, g, b] = COLORS[p.orb].map((c) => Math.round(c + (silver - c) * settle));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillText(p.ch, x, y);
      }

      if (!still) frame = requestAnimationFrame(draw);
    };

    const img = new Image();
    img.onload = () => {
      const off = document.createElement("canvas");
      off.width = off.height = CELLS;
      const octx = off.getContext("2d");
      if (!octx) return;
      octx.drawImage(img, 0, 0, CELLS, CELLS);
      const data = octx.getImageData(0, 0, CELLS, CELLS).data;

      particles = [];
      for (let cy = 0; cy < CELLS; cy++) {
        for (let cx = 0; cx < CELLS; cx++) {
          const i = (cy * CELLS + cx) * 4;
          const lum =
            ((data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255) * (data[i + 3] / 255);
          if (lum < 0.18) continue;
          particles.push({
            x: offset + cx * cell + cell / 2,
            y: offset + cy * cell + cell / 2,
            ch: RAMP[Math.min(RAMP.length - 1, Math.floor(lum * RAMP.length))],
            lum: Math.max(0.45, lum),
            orb: (cx < CELLS / 2 ? 0 : 1) + (cy < CELLS / 2 ? 0 : 2),
            delay: ((cx * 7 + cy * 13) % 23) / 50,
          });
        }
      }
      frame = requestAnimationFrame(draw);
    };
    img.src = "/mark-256.png";

    return () => {
      img.onload = null;
      cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas ref={canvasRef} style={{ width: SIZE, height: SIZE }} aria-hidden="true" />;
}
