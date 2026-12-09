import type { SiteWindowTheme } from "./site-themes";

const themeCache = new Map<string, SiteWindowTheme | null>();

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}

function hsl(h: number, s: number, l: number, a?: number): string {
  const hh = Math.round(((h % 360) + 360) % 360);
  const ss = Math.round(Math.max(0, Math.min(1, s)) * 100);
  const ll = Math.round(Math.max(0, Math.min(1, l)) * 100);
  return a === undefined ? `hsl(${hh} ${ss}% ${ll}%)` : `hsl(${hh} ${ss}% ${ll}% / ${a})`;
}

function buildTheme(h: number, s: number, label: string): SiteWindowTheme {
  const sat = Math.max(0.5, Math.min(0.92, s));
  const accentL = 0.56;
  return {
    accent: hsl(h, sat, accentL),
    accentLight: hsl(h, Math.min(1, sat + 0.05), 0.76),
    titleBarStart: hsl(h, sat * 0.62, 0.24),
    titleBarEnd: hsl(h, sat * 0.5, 0.06),
    titleText: hsl(h, 0.9, 0.93),
    border: hsl(h, sat, 0.52),
    softBg: hsl(h, sat, 0.55, 0.16),
    label,
    onAccent: h > 38 && h < 190 ? "#0a0a0a" : "#ffffff",
  };
}

function neutralTheme(avgLum: number, label: string): SiteWindowTheme {
  const light = avgLum > 0.5;
  return {
    accent: light ? "#f4f4f5" : "#a1a1aa",
    accentLight: "#ffffff",
    titleBarStart: "#3a3a40",
    titleBarEnd: "#0a0a0c",
    titleText: "#ffffff",
    border: light ? "#e4e4e7" : "#71717a",
    softBg: "rgba(255,255,255,0.10)",
    label,
    onAccent: "#09090b",
  };
}

/**
 * Derives a window theme from the dominant saturated color in a site's logo.
 * Falls back to a neutral black/white theme for monochrome logos.
 */
export function extractLogoTheme(src: string, label: string): Promise<SiteWindowTheme | null> {
  if (!src) return Promise.resolve(null);
  const resolved = src.startsWith("https://")
    ? `/api/icon-proxy?url=${encodeURIComponent(src)}`
    : src;
  if (themeCache.has(resolved)) return Promise.resolve(themeCache.get(resolved) ?? null);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const size = 40;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("no ctx");
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        const BINS = 24;
        const weight = new Float32Array(BINS);
        const sumS = new Float32Array(BINS);
        let lumTotal = 0;
        let lumCount = 0;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3] / 255;
          if (a < 0.4) continue;
          const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
          lumTotal += l;
          lumCount++;
          if (s < 0.28 || l < 0.12 || l > 0.92) continue;
          const bin = Math.floor((h / 360) * BINS) % BINS;
          const w = s * (1 - Math.abs(l - 0.5)) * a;
          weight[bin] += w;
          sumS[bin] += s * w;
        }

        let best = -1;
        let bestW = 0;
        for (let b = 0; b < BINS; b++) {
          const w = weight[b] + (weight[(b + 1) % BINS] + weight[(b + BINS - 1) % BINS]) * 0.4;
          if (w > bestW) {
            bestW = w;
            best = b;
          }
        }

        let theme: SiteWindowTheme;
        if (best < 0 || bestW < 1.2) {
          theme = neutralTheme(lumCount ? lumTotal / lumCount : 0.5, label);
        } else {
          const hue = ((best + 0.5) / BINS) * 360;
          const sat = weight[best] ? sumS[best] / weight[best] : 0.7;
          theme = buildTheme(hue, sat, label);
        }
        themeCache.set(resolved, theme);
        resolve(theme);
      } catch {
        themeCache.set(resolved, null);
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = resolved;
  });
}
