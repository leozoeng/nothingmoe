import type { SiteWindowTheme } from "./site-themes";

export type EmSectionMeta = {
  id: string;
  label: string;
  shortLabel: string;
  headline: string;
  description: string;
  nsfw?: boolean;
  desktop?: boolean;
  theme: SiteWindowTheme;
};

export const EM_SECTIONS: EmSectionMeta[] = [
  {
    id: "anime",
    label: "Anime",
    shortLabel: "Anime",
    headline: "Don't want to pay for streaming services?",
    description:
      "Here are free anime sites to stream right now — ranked with notes and community comments. Use an adblocker before you click.",
    desktop: true,
    theme: {
      accent: "#f4f4f5",
      accentLight: "#ffffff",
      titleBarStart: "#3a3a40",
      titleBarEnd: "#0a0a0c",
      titleText: "#ffffff",
      border: "#e4e4e7",
      softBg: "rgba(255, 255, 255, 0.10)",
      label: "ANIME",
      onAccent: "#09090b",
    },
  },
  {
    id: "manga",
    label: "Manga",
    shortLabel: "Manga",
    headline: "Skip the coin-locked reading apps.",
    description:
      "Free manga readers and scanlation indexes — fast page loading, full chapters, and no pay-per-chapter nonsense.",
    desktop: true,
    theme: {
      accent: "#facc15",
      accentLight: "#fde047",
      titleBarStart: "#3a2f06",
      titleBarEnd: "#0b0904",
      titleText: "#fff7cc",
      border: "#facc15",
      softBg: "rgba(250, 204, 21, 0.14)",
      label: "MANGA",
      onAccent: "#0a0a0a",
    },
  },
  {
    id: "hentai",
    label: "Hentai Streaming",
    shortLabel: "Hentai",
    headline: "Uncensored adult anime streaming.",
    description:
      "18+ only. Ranked streaming mirrors for adult OVA and hentai releases — use an adblocker.",
    nsfw: true,
    desktop: true,
    theme: {
      accent: "#ec4899",
      accentLight: "#f9a8d4",
      titleBarStart: "#4a0e2e",
      titleBarEnd: "#10030a",
      titleText: "#ffe4f1",
      border: "#ec4899",
      softBg: "rgba(236, 72, 153, 0.16)",
      label: "HENTAI",
      onAccent: "#ffffff",
    },
  },
  {
    id: "hentairead",
    label: "Hentai Reading",
    shortLabel: "Hentai Read",
    headline: "Doujinshi & adult manga galleries.",
    description:
      "18+ only. Free doujinshi archives, tagged galleries, and translated adult manga readers.",
    nsfw: true,
    desktop: true,
    theme: {
      accent: "#f4f4f5",
      accentLight: "#f9a8d4",
      titleBarStart: "#2e2e33",
      titleBarEnd: "#060607",
      titleText: "#ffffff",
      border: "#d4d4d8",
      softBg: "rgba(249, 168, 212, 0.10)",
      label: "HENTAI READ",
      onAccent: "#09090b",
    },
  },
];

export const EM_SECTION_MAP: Record<string, EmSectionMeta> = Object.fromEntries(
  EM_SECTIONS.map((s) => [s.id, s])
);
