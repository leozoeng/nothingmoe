"use client";

const CATEGORY_ICON_IMAGES: Record<string, { src: string; label: string; border: string; bg: string }> = {
  anime: {
    src: "/icons/anime-desktop.png",
    label: "Anime",
    border: "border-white/40",
    bg: "bg-white",
  },
  rankings: {
    src: "/icons/anime-desktop.png",
    label: "Anime",
    border: "border-white/40",
    bg: "bg-white",
  },
  manga: {
    src: "/icons/manga-desktop.png",
    label: "Manga",
    border: "border-amber-400/60",
    bg: "bg-[#1e1e1e]",
  },
  hentai: {
    src: "/icons/hentai-desktop.jpg",
    label: "Hentai",
    border: "border-rose-500/65",
    bg: "bg-[#1a050c]",
  },
  hentairead: {
    src: "/icons/hentairead-desktop.jpg",
    label: "Hentai Read",
    border: "border-pink-500/65",
    bg: "bg-white",
  },
  anikura: {
    src: "/sites/anikura.png",
    label: "Anikura",
    border: "border-pink-300/60",
    bg: "bg-black",
  },
  graveyard: {
    src: "/icons/bin-desktop.png",
    label: "Graveyards",
    border: "border-zinc-400/55",
    bg: "bg-[#18181b]",
  },
};

/**
 * Windows 7 desktop & taskbar icons:
 * Preserves full crisp artwork detail with a subtle CRT scanline/halftone sheen
 * so every character face and detail stays sharp at 48x48 and 16x16.
 */
export function DesktopDotIcon({
  kind,
  size = "desktop",
}: {
  kind: string;
  size?: "desktop" | "taskbar";
}) {
  const isMini = size === "taskbar";
  const entry = CATEGORY_ICON_IMAGES[kind] ?? CATEGORY_ICON_IMAGES.anime;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden border select-none ${entry.border} ${entry.bg} ${
        isMini
          ? "h-4 w-4 rounded-[2px]"
          : "h-12 w-12 rounded-[5px] shadow-[0_6px_14px_rgba(0,0,0,0.6)]"
      }`}
      aria-hidden="true"
    >
      <img
        src={entry.src}
        alt=""
        width={isMini ? 16 : 48}
        height={isMini ? 16 : 48}
        draggable={false}
        className="h-full w-full object-cover object-top"
        style={{
          filter: isMini ? undefined : "contrast(1.06) saturate(1.05)",
        }}
      />
      {/* Subtle CRT scanline + dot-matrix sheen that keeps full artwork detail */}
      {!isMini ? (
        <span
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "repeating-linear-gradient(180deg, rgba(0,0,0,0.16) 0px, rgba(0,0,0,0.16) 1px, transparent 1px, transparent 3px), radial-gradient(rgba(0,0,0,0.14) 0.5px, transparent 0.5px)",
            backgroundSize: "100% 3px, 3px 3px",
          }}
        />
      ) : null}
    </span>
  );
}
