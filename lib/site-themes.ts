export type SiteWindowTheme = {
  accent: string;
  accentLight: string;
  titleBarStart: string;
  titleBarEnd: string;
  titleText: string;
  border: string;
  softBg: string;
  label: string;
  onAccent?: string;
};

const CURATED_THEMES: Record<string, SiteWindowTheme> = {
  crunchyroll: {
    accent: "#f47521",
    accentLight: "#ff9b52",
    titleBarStart: "#f47521",
    titleBarEnd: "#b84b08",
    titleText: "#ffffff",
    border: "#f47521",
    softBg: "rgba(244, 117, 33, 0.12)",
    label: "CRUNCHYROLL ORANGE",
  },
  reanime: {
    accent: "#10b981",
    accentLight: "#6ee7b7",
    titleBarStart: "#059669",
    titleBarEnd: "#065f46",
    titleText: "#ffffff",
    border: "#10b981",
    softBg: "rgba(16, 185, 129, 0.12)",
    label: "RE:ANIME EMERALD",
  },
  anikoto: {
    accent: "#ef4444",
    accentLight: "#fca5a5",
    titleBarStart: "#dc2626",
    titleBarEnd: "#7f1d1d",
    titleText: "#ffffff",
    border: "#ef4444",
    softBg: "rgba(239, 68, 68, 0.12)",
    label: "KOTOPLAY CRIMSON",
  },
  miruro: {
    accent: "#a855f7",
    accentLight: "#d8b4fe",
    titleBarStart: "#7e22ce",
    titleBarEnd: "#4c1d95",
    titleText: "#ffffff",
    border: "#a855f7",
    softBg: "rgba(168, 85, 247, 0.12)",
    label: "MIRURO VIOLET",
  },
  anipm: {
    accent: "#e8c547",
    accentLight: "#fde68a",
    titleBarStart: "#b88914",
    titleBarEnd: "#6e4e06",
    titleText: "#ffffff",
    border: "#e8c547",
    softBg: "rgba(232, 197, 71, 0.12)",
    label: "ANI.PM GOLD",
  },
  animepahe: {
    accent: "#e11d48",
    accentLight: "#fda4af",
    titleBarStart: "#be123c",
    titleBarEnd: "#881337",
    titleText: "#ffffff",
    border: "#e11d48",
    softBg: "rgba(225, 29, 72, 0.12)",
    label: "ANIMEPAHE ROSE",
  },
  bilibili: {
    accent: "#00a1d6",
    accentLight: "#7dd3fc",
    titleBarStart: "#0284c7",
    titleBarEnd: "#075985",
    titleText: "#ffffff",
    border: "#00a1d6",
    softBg: "rgba(0, 161, 214, 0.12)",
    label: "BILIBILI CYAN",
  },
  anikura: {
    accent: "#f472b6",
    accentLight: "#fbcfe8",
    titleBarStart: "#db2777",
    titleBarEnd: "#831843",
    titleText: "#ffffff",
    border: "#f472b6",
    softBg: "rgba(244, 114, 182, 0.12)",
    label: "ANIKURA SAKURA",
  },
  hianime: {
    accent: "#f9a8d4",
    accentLight: "#fce7f3",
    titleBarStart: "#be185d",
    titleBarEnd: "#701a45",
    titleText: "#ffffff",
    border: "#ec4899",
    softBg: "rgba(236, 72, 153, 0.12)",
    label: "HIANIME PINK",
  },
  netflix: {
    accent: "#e50914",
    accentLight: "#fca5a5",
    titleBarStart: "#b91c1c",
    titleBarEnd: "#7f1d1d",
    titleText: "#ffffff",
    border: "#e50914",
    softBg: "rgba(229, 9, 20, 0.12)",
    label: "NETFLIX RED",
  },
  hidive: {
    accent: "#00aeef",
    accentLight: "#7dd3fc",
    titleBarStart: "#0284c7",
    titleBarEnd: "#0c4a6e",
    titleText: "#ffffff",
    border: "#00aeef",
    softBg: "rgba(0, 174, 239, 0.12)",
    label: "HIDIVE BLUE",
  },
  kickassanime: {
    accent: "#f59e0b",
    accentLight: "#fcd34d",
    titleBarStart: "#d97706",
    titleBarEnd: "#78350f",
    titleText: "#ffffff",
    border: "#f59e0b",
    softBg: "rgba(245, 158, 11, 0.12)",
    label: "KAA AMBER",
  },
};

const FALLBACK_PALETTES: SiteWindowTheme[] = [
  {
    accent: "#3b82f6",
    accentLight: "#93c5fd",
    titleBarStart: "#2563eb",
    titleBarEnd: "#1e3a8a",
    titleText: "#ffffff",
    border: "#3b82f6",
    softBg: "rgba(59, 130, 246, 0.12)",
    label: "XP COBALT",
  },
  {
    accent: "#14b8a6",
    accentLight: "#5eead4",
    titleBarStart: "#0d9488",
    titleBarEnd: "#115e59",
    titleText: "#ffffff",
    border: "#14b8a6",
    softBg: "rgba(20, 184, 166, 0.12)",
    label: "CRT TEAL",
  },
  {
    accent: "#8b5cf6",
    accentLight: "#c4b5fd",
    titleBarStart: "#6d28d9",
    titleBarEnd: "#3b0764",
    titleText: "#ffffff",
    border: "#8b5cf6",
    softBg: "rgba(139, 92, 246, 0.12)",
    label: "ARCADE PURPLE",
  },
  {
    accent: "#f97316",
    accentLight: "#fdba74",
    titleBarStart: "#ea580c",
    titleBarEnd: "#7c2d12",
    titleText: "#ffffff",
    border: "#f97316",
    softBg: "rgba(249, 115, 22, 0.12)",
    label: "SUNSET ORANGE",
  },
  {
    accent: "#22c55e",
    accentLight: "#86efac",
    titleBarStart: "#16a34a",
    titleBarEnd: "#14532d",
    titleText: "#ffffff",
    border: "#22c55e",
    softBg: "rgba(34, 197, 94, 0.12)",
    label: "PHOSPHOR GREEN",
  },
  {
    accent: "#ec4899",
    accentLight: "#f9a8d4",
    titleBarStart: "#db2777",
    titleBarEnd: "#831843",
    titleText: "#ffffff",
    border: "#ec4899",
    softBg: "rgba(236, 72, 153, 0.12)",
    label: "NEON MAGENTA",
  },
];

export function getSiteWindowTheme(slug: string, name?: string): SiteWindowTheme {
  const key = slug.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (CURATED_THEMES[key]) return CURATED_THEMES[key];

  const nameKey = (name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const [k, theme] of Object.entries(CURATED_THEMES)) {
    if (key.includes(k) || nameKey.includes(k)) return theme;
  }

  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length];
}
