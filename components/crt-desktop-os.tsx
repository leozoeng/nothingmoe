"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ThemeChoice } from "@/lib/ascii-sky";
import { areSystemSoundsOn, playSound, setSystemSoundsOn } from "@/lib/win7-sound";
import type {
  ArchivedComment,
  EmAnimeSite,
  RankChangeEvent,
  UnifiedArenaSite,
} from "@/lib/everythingmoe";
import type { SiteHealth } from "@/lib/site-health";
import { getDomainAge } from "@/lib/sites";
import { EM_SECTIONS, EM_SECTION_MAP } from "@/lib/em-sections";
import { getSiteWindowTheme, type SiteWindowTheme } from "@/lib/site-themes";
import { extractLogoTheme } from "@/lib/logo-theme";
import type { SitePingResult } from "@/app/api/site-ping/route";
import type { TokyoWeatherData } from "@/app/api/tokyo-weather/route";
import { AsciiIcon } from "./ascii-icon";
import { AsciiSkyCanvas } from "./ascii-sky-canvas";
import { DesktopDotIcon } from "./desktop-dot-icons";
import { DesktopIcons } from "./desktop-icons";
import { FullscreenButton } from "./fullscreen-button";
import { SITE_GALLERY } from "./site-gallery";
import { SpeakerIcon } from "./speaker-icon";
import { WeatherMiniGlyph, Win7WeatherGadget } from "./win7-weather-gadget";

type WindowKind = "section" | "graveyard" | "site";

type AnimeFilter = "all" | "top10" | "new" | "clean";

type DesktopWindow = {
  id: string;
  kind: WindowKind;
  sectionId?: string;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  minimized: boolean;
  maximized: boolean;
  theme: SiteWindowTheme;
  site?: UnifiedArenaSite;
  siteRank?: number;
  isDead?: boolean;
};

const SYSTEM_THEMES: Record<"rankings" | "graveyard", SiteWindowTheme> = {
  rankings: {
    accent: "#f4f4f5",
    accentLight: "#ffffff",
    titleBarStart: "#3a3a40",
    titleBarEnd: "#0a0a0c",
    titleText: "#ffffff",
    border: "#e4e4e7",
    softBg: "rgba(255, 255, 255, 0.10)",
    label: "ANIME.EXE",
    onAccent: "#09090b",
  },
  graveyard: {
    accent: "#71717a",
    accentLight: "#d4d4d8",
    titleBarStart: "#27272a",
    titleBarEnd: "#09090b",
    titleText: "#ffffff",
    border: "#52525b",
    softBg: "rgba(113, 113, 122, 0.14)",
    label: "GRAVEYARDS",
    onAccent: "#09090b",
  },
};

function getJstTimeParts(date: Date) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tokyo",
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  const hour = Number(parts.hour ?? 0) % 24;
  const minute = Number(parts.minute ?? 0);
  const second = Number(parts.second ?? 0);
  const monthIdx = Math.max(
    0,
    ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].indexOf(
      parts.month ?? "Dec"
    )
  );
  return {
    weekday: parts.weekday ?? "Wednesday",
    day: parts.day ?? "09",
    dayNum: Number(parts.day ?? 9),
    month: parts.month ?? "Dec",
    monthIdx,
    year: parts.year ?? "2026",
    yearNum: Number(parts.year ?? 2026),
    hour,
    minute,
    second,
    hhmm: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    dateStr: `${parts.day}.${String(monthIdx + 1).padStart(2, "0")}.${parts.year}`,
  };
}

function resolveSkyFromHour(hour: number): "light" | "sunset" | "dark" {
  if (hour >= 6 && hour < 17) return "light";
  if (hour >= 17 && hour < 20) return "sunset";
  return "dark";
}

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

const BADGE_SECTION: Record<string, string> = {
  ANIME: "anime",
  MANGA: "manga",
  HENTAI: "hentai",
  "H-READ": "hentairead",
  GRAVEYARD: "anime",
};

const sitePingCache: Record<string, SitePingResult> = {};
const domainAgeCache: Record<string, string | null> = {};

function EmCredit({ label }: { label: string }) {
  return (
    <p className="mt-1 text-[10px] text-white/45">
      {label}{" "}
      <a
        href="https://everythingmoe.com"
        target="_blank"
        rel="noreferrer noopener"
        onClick={() => playSound("navigate")}
        className="text-white/75 underline hover:text-white"
      >
        everythingmoe.com ↗
      </a>
    </p>
  );
}

function buildGroupSubSite(
  parent: UnifiedArenaSite,
  alt: {
    label: string;
    url: string;
    badge?: string;
    cons?: string[];
    pros?: string[];
    note?: string;
  }
): UnifiedArenaSite | null {
  if (!alt.url || alt.label.toLowerCase() === "other" || alt.url.includes("everythingmoe.com/post/")) {
    return null;
  }
  let domain = parent.domain;
  try {
    domain = new URL(alt.url).hostname.replace(/^www\./, "");
  } catch {
    // fallback to parent domain
  }
  const cleanLabel = alt.label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const mergedCons = alt.cons?.length
    ? [...alt.cons, ...(parent.cons ?? []).filter((c) => !alt.cons?.includes(c))]
    : parent.cons;
  return {
    slug: `${parent.slug}-${cleanLabel}`,
    name: alt.label,
    domain,
    href: alt.url,
    icon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
    category: parent.category,
    reason: alt.badge || `Part of ${parent.name} group`,
    line: alt.note || `Part of ${parent.name} group.${parent.note ? ` ${parent.note}` : ""}`,
    started: "—",
    featureList: parent.featureList ?? [],
    seed: parent.seed,
    emRank: parent.emRank,
    pros: alt.pros ?? parent.pros,
    cons: mergedCons,
    note: alt.note ?? parent.note,
    commentCount: parent.commentCount,
    parentSlug: parent.slug,
    parentName: parent.name,
    badge: alt.badge,
  };
}

function SiteWindowBody({
  site,
  rank,
  health,
  theme,
  isDead = false,
  onOpenSite,
}: {
  site: UnifiedArenaSite;
  rank: number;
  health?: SiteHealth;
  theme: SiteWindowTheme;
  isDead?: boolean;
  onOpenSite?: (sub: UnifiedArenaSite, rank: number, isDead?: boolean) => void;
}) {
  const [comments, setComments] = useState<ArchivedComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [preservedDeleted, setPreservedDeleted] = useState(0);
  const [shownComments, setShownComments] = useState(40);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [livePing, setLivePing] = useState<SitePingResult | null>(() => {
    if (sitePingCache[site.href]) return sitePingCache[site.href];
    if (health) {
      return {
        status: health.status === "degraded" ? "degraded" : "online",
        latencyMs: health.latencyMs ?? null,
        statusCode: null,
        message:
          health.status === "degraded"
            ? health.message || "Origin unreachable"
            : health.latencyMs
              ? `${health.latencyMs}ms response`
              : "Online",
      };
    }
    return null;
  });
  const [pingLoading, setPingLoading] = useState<boolean>(!livePing);

  const screenshots = SITE_GALLERY[site.slug] ?? [];
  const shotCount = screenshots.length;

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIdx(null);
      else if (e.key === "ArrowRight") setLightboxIdx((lightboxIdx + 1) % shotCount);
      else if (e.key === "ArrowLeft") setLightboxIdx((lightboxIdx + shotCount - 1) % shotCount);
      else return;
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [lightboxIdx, shotCount]);
  // undefined while looking up, null when the registry doesn't publish it
  const [looked, setLooked] = useState<string | null | undefined>(
    () => domainAgeCache[site.domain]
  );
  useEffect(() => {
    if (site.registeredDate || domainAgeCache[site.domain] !== undefined) return;
    let cancelled = false;
    fetch(`/api/domain-age?domain=${encodeURIComponent(site.domain)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const found: string | null = data?.registered ?? null;
        domainAgeCache[site.domain] = found;
        if (!cancelled) setLooked(found);
      })
      .catch(() => {
        if (!cancelled) setLooked(null);
      });
    return () => {
      cancelled = true;
    };
  }, [site.domain, site.registeredDate]);
  const domainAge = getDomainAge(site.registeredDate ?? looked ?? undefined);

  useEffect(() => {
    if (sitePingCache[site.href]) {
      setLivePing(sitePingCache[site.href]);
      setPingLoading(false);
      return;
    }
    if (health?.latencyMs) {
      setPingLoading(false);
      return;
    }
    let cancelled = false;
    setPingLoading(true);
    fetch(`/api/site-ping?url=${encodeURIComponent(site.href)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: SitePingResult | null) => {
        if (cancelled || !data) return;
        sitePingCache[site.href] = data;
        setLivePing(data);
      })
      .catch(() => {
        if (!cancelled) {
          setLivePing({
            status: "down",
            latencyMs: null,
            statusCode: null,
            message: "Unreachable",
          });
        }
      })
      .finally(() => {
        if (!cancelled) setPingLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [site.href, health?.latencyMs]);

  useEffect(() => {
    let cancelled = false;
    setCommentsLoading(true);
    setComments([]);
    setShownComments(40);
    setPreservedDeleted(0);

    const commentSlug = site.parentSlug || site.slug;
    fetch(`/api/em-comments/${encodeURIComponent(commentSlug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setComments(Array.isArray(data.comments) ? data.comments : []);
        setPreservedDeleted(Number(data.preservedDeleted || 0));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCommentsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [site.slug, site.parentSlug]);

  const statusValue = pingLoading
    ? "◌ Checking..."
    : livePing?.status === "down"
      ? "● Down"
      : livePing?.status === "degraded"
        ? "▲ Degraded"
        : "● Online";

  const statusSub = pingLoading
    ? `Pinging ${site.domain}`
    : livePing?.message || (isDead ? "Unreachable" : "Online");

  const statusAccent = pingLoading
    ? "#a1a1aa"
    : livePing?.status === "down"
      ? "#f87171"
      : livePing?.status === "degraded"
        ? "#fbbf24"
        : "#34d399";

  const infoItems = [
    {
      label: "DOMAIN AGE",
      value: domainAge
        ? domainAge.age
        : site.started && site.started !== "—"
          ? `Est. ${site.started}`
          : looked === undefined
            ? "◌ Checking..."
            : "Unknown",
      sub: domainAge
        ? isDead
          ? `Registered ${domainAge.date}, possibly by a new owner`
          : `Registered ${domainAge.date}`
        : looked === null
          ? "Registry doesn't publish it"
          : site.domain,
    },
    {
      label: "STATUS",
      value: statusValue,
      sub: statusSub,
      accent: statusAccent,
    },
  ];

  return (
    <div className="flex h-full flex-col">
      {/* XP Address & Action Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/12 bg-[#0c0e14] px-3 py-1.5 text-[10px]">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="shrink-0 text-white/40 uppercase">URL:</span>
          <button
            type="button"
            onClick={() => {
              playSound("click");
              navigator.clipboard?.writeText(site.href).catch(() => {});
              setCopiedUrl(true);
              window.setTimeout(() => setCopiedUrl(false), 1500);
            }}
            aria-label={`Copy ${site.href}`}
            className="flex min-w-0 max-w-full cursor-pointer items-center gap-1.5 border border-white/12 bg-[#050609] px-2 py-0.5 text-left text-white/80 hover:border-white/35 hover:text-white"
          >
            <span className="truncate">{site.href}</span>
            <span className="shrink-0 text-[8.5px] text-white/45 uppercase">
              {copiedUrl ? "✓ COPIED" : "COPY"}
            </span>
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <a
            href={site.href}
            target="_blank"
            onClick={() => playSound("navigate")}
            rel="noreferrer noopener"
            className="inline-flex items-center px-2.5 py-0.5 text-[9.5px] font-bold tracking-[0.12em] uppercase transition-opacity hover:opacity-90"
            style={{
              color: theme.onAccent ?? "#ffffff",
              background: theme.accent,
              border: `1px solid ${theme.accentLight}`,
            }}
          >
            [OPEN SITE ↗]
          </a>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="crt-pane-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
        <div className="flex flex-col gap-5">
          {/* Header with Full-Color ASCII Logo */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <AsciiIcon src={site.icon} label={site.name} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="px-1.5 py-0.5 text-[9.5px] font-bold tracking-[0.12em] text-black uppercase"
                  style={{ background: theme.accentLight }}
                >
                  {isDead ? `GRAVEYARD #${rank}` : `RANK #${String(rank).padStart(2, "0")}`}
                </span>
                <h2 className="text-xl font-bold tracking-[-0.02em] text-white sm:text-2xl">
                  {site.name}
                </h2>
                {site.parentName ? (
                  <span className="border border-white/20 bg-white/[0.06] px-1.5 py-0.5 text-[9px] tracking-[0.1em] text-white/70 uppercase">
                    GROUP: {site.parentName}
                  </span>
                ) : null}
                {site.badge ? (
                  <span className="border border-rose-500/60 bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold tracking-[0.1em] text-rose-300 uppercase">
                    ⚠ {site.badge}
                  </span>
                ) : null}
              </div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-white/75">{site.line}</p>

              {site.altLinks && site.altLinks.length > 0 ? (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[9px] tracking-[0.14em] text-white/40 uppercase">
                    SITES IN GROUP:
                  </span>
                  {site.altLinks.map((alt) => {
                    const subSite = onOpenSite ? buildGroupSubSite(site, alt) : null;
                    if (subSite && onOpenSite) {
                      return (
                        <button
                          key={alt.url}
                          type="button"
                          onClick={() => onOpenSite(subSite, rank, isDead)}
                          className={`cursor-pointer border px-1.5 py-0.5 text-[9.5px] transition-colors ${
                            alt.badge
                              ? "border-rose-500/50 bg-rose-500/10 text-rose-200 hover:border-rose-400 hover:bg-rose-500/20"
                              : "border-white/20 bg-[#0b0d13] text-white/85 hover:border-white hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          [{alt.label} ◳{alt.badge ? ` · ⚠ ${alt.badge}` : ""}]
                        </button>
                      );
                    }
                    return (
                      <a
                        key={alt.url}
                        href={alt.url}
                        target="_blank"
                        onClick={() => playSound("navigate")}
                        rel="noreferrer noopener"
                        className="border border-white/15 bg-[#0b0d13] px-1.5 py-0.5 text-[9.5px] text-white/80 hover:border-white hover:text-white"
                      >
                        [{alt.label} ↗]
                      </a>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </div>

          {/* Pros / Cons / Note */}
          {(site.pros?.length || site.cons?.length || site.note) ? (
            <div
              className="border p-3.5 text-[11px]"
              style={{
                borderColor: `${theme.border}55`,
                background: "rgba(10, 12, 18, 0.85)",
              }}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {site.pros && site.pros.length > 0 ? (
                  <ul className="m-0 list-none space-y-1 p-0">
                    {site.pros.map((pro) => (
                      <li key={pro} className="text-[#4ade80]">
                        <span className="mr-1.5 font-bold">+</span>
                        {pro}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {site.cons && site.cons.length > 0 ? (
                  <ul className="m-0 list-none space-y-1 p-0">
                    {site.cons.map((con) => (
                      <li key={con} className="text-[#f87171]">
                        <span className="mr-1.5 font-bold">-</span>
                        {con}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              {site.note ? (
                <p className="mt-2.5 border-t border-white/10 pt-2.5 text-[10.5px] leading-relaxed text-white/70">
                  {site.note}
                </p>
              ) : null}
            </div>
          ) : null}

          {/* Domain Age & Status */}
          <div className="grid grid-cols-1 border-l border-t border-white/12 sm:grid-cols-2">
            {infoItems.map((item) => (
              <div
                key={item.label}
                className="border-b border-r border-white/12 bg-[#0b0d14] px-3.5 py-2.5"
              >
                <div
                  className="text-[8.5px] tracking-[0.18em] uppercase"
                  style={{ color: theme.accentLight }}
                >
                  {item.label}
                </div>
                <div
                  className="mt-1 text-[12.5px] font-semibold"
                  style={{ color: item.accent ?? "#ffffff" }}
                >
                  {item.value}
                </div>
                <div className="mt-0.5 text-[10px] leading-snug text-white/45">{item.sub}</div>
              </div>
            ))}
          </div>

          {/* Normal Crisp Screenshots */}
          {screenshots.length > 0 ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {screenshots.map((shot, idx) => (
                <button
                  key={shot.src}
                  type="button"
                  onClick={() => {
                    playSound("menu");
                    setLightboxIdx(idx);
                  }}
                  className="group border border-white/15 bg-[#0b0d14] p-0 text-left hover:border-white/50"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden border-b border-white/10 bg-black">
                    <img
                      src={shot.src}
                      alt={`${site.name} - ${shot.title}`}
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                  <div className="flex items-center justify-between px-2.5 py-1.5 text-[9.5px]">
                    <span className="truncate text-white/80">{shot.title}</span>
                    <span className="text-[8.5px] text-white/40 group-hover:text-white">[VIEW]</span>
                  </div>
                </button>
              ))}
            </div>
          ) : null}

          {/* Comments */}
          <div className="flex flex-col gap-2.5 border-t border-white/12 pt-4">
            <div className="flex items-center justify-between gap-2 text-[9px] tracking-[0.16em] uppercase">
              <span className="text-white/75">
                COMMENTS ({comments.length || site.commentCount || 0})
              </span>
            </div>

            <EmCredit label="Comments were posted by users of" />

            {commentsLoading ? (
              <p className="text-[10.5px] text-white/45">&gt; Loading comments...</p>
            ) : comments.length > 0 ? (
              <div className="flex flex-col divide-y divide-white/[0.08] border border-white/12 bg-[#0b0d14]">
                {comments.slice(0, shownComments).map((c) => (
                  <div key={c.external_id} className="px-3.5 py-2.5 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[9.5px]">
                      <span className="font-semibold" style={{ color: theme.accentLight }}>
                        {c.username}
                      </span>
                      <span className="text-white/40">{formatShortDate(c.created_at)}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap leading-relaxed text-white/75">
                      {c.message}
                    </p>
                  </div>
                ))}
                {comments.length > shownComments ? (
                  <button
                    type="button"
                    onClick={() => {
                      playSound("click");
                      setShownComments((n) => n + 100);
                    }}
                    className="w-full border-0 bg-transparent px-3.5 py-2.5 text-[10.5px] text-white/70 hover:bg-white/10 hover:text-white"
                  >
                    Show more ({comments.length - shownComments} left)
                  </button>
                ) : null}
              </div>
            ) : (
              <p className="border border-white/12 bg-[#0b0d14] px-3.5 py-2.5 text-[10.5px] text-white/45">
                &gt; No comments for {site.name} yet.
              </p>
            )}
          </div>
        </div>
      </div>

      {lightboxIdx !== null && screenshots[lightboxIdx] ? (
        <div
          className="site-gallery-modal"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            playSound("close");
            setLightboxIdx(null);
          }}
        >
          <div className="site-gallery-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="site-gallery-modal-bar">
              <span className="site-gallery-modal-title">
                0{lightboxIdx + 1} // {screenshots[lightboxIdx].title} · {site.name}
              </span>
              <button
                type="button"
                onClick={() => {
            playSound("close");
            setLightboxIdx(null);
          }}
                className="site-gallery-modal-close"
              >
                [ESC]
              </button>
            </div>
            <div className="site-gallery-modal-viewport">
              <img
                src={screenshots[lightboxIdx].src}
                alt={`${site.name} - ${screenshots[lightboxIdx].title}`}
                className="site-gallery-modal-img"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const sectionSitesCache: Record<string, UnifiedArenaSite[]> = {};

function mapEmSiteToUnified(em: EmAnimeSite, fallbackLabel: string): UnifiedArenaSite {
  return {
    slug: em.slug,
    name: em.name,
    domain: em.domain,
    href: em.url,
    icon: em.icon_url,
    category: "japanese",
    reason: em.pros?.[0] || fallbackLabel.toLowerCase(),
    line: em.note || em.pros?.join(" · ") || `${em.name} (${em.domain})`,
    started: "—",
    featureList: em.pros?.slice(0, 6) ?? [],
    seed: { ui: 0, ux: 0, catalog: 0, features: 0 },
    emRank: em.rank,
    isNew: em.is_new,
    pros: em.pros,
    cons: em.cons,
    note: em.note,
    altLinks: em.alt_links,
    commentCount: em.comment_count,
  };
}

function SectionDirectoryBody({
  sectionId,
  initialSites,
  healthMap,
  onOpenSite,
}: {
  sectionId: string;
  initialSites?: UnifiedArenaSite[];
  healthMap: Record<string, SiteHealth>;
  onOpenSite: (site: UnifiedArenaSite, rank: number) => void;
}) {
  const meta = EM_SECTION_MAP[sectionId] ?? EM_SECTIONS[0];
  const [items, setItems] = useState<UnifiedArenaSite[]>(
    initialSites ?? sectionSitesCache[sectionId] ?? []
  );
  const [loading, setLoading] = useState<boolean>(
    !initialSites && !sectionSitesCache[sectionId]
  );
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<AnimeFilter>("all");

  useEffect(() => {
    if (initialSites) {
      setItems(initialSites);
      setLoading(false);
      return;
    }
    if (sectionSitesCache[sectionId]) {
      setItems(sectionSitesCache[sectionId]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(`/api/em-section/${encodeURIComponent(sectionId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.sites)) return;
        const mapped = data.sites.map((em: EmAnimeSite) =>
          mapEmSiteToUnified(em, meta.label)
        );
        sectionSitesCache[sectionId] = mapped;
        setItems(mapped);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sectionId, initialSites, meta.label]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((s, idx) => {
      const r = s.emRank ?? idx + 1;
      if (filter === "top10" && r > 10) return false;
      if (filter === "new" && !s.isNew) return false;
      if (filter === "clean" && s.cons?.some((c) => /bad ads|pop/i.test(c))) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.domain.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q)
      );
    });
  }, [items, query, filter]);

  return (
    <div className="flex h-full flex-col bg-[#050608]">
      {/* Category-Themed Header + Filters */}
      <div
        className="shrink-0 border-b border-white/10 px-4 py-3.5"
        style={{
          background: `linear-gradient(180deg, ${meta.theme.titleBarStart}55 0%, #080a0e 100%)`,
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[15px] font-bold tracking-[-0.01em] text-white sm:text-[16px]">
            {meta.headline}
          </h2>
          {meta.nsfw ? (
            <span className="border border-rose-500/60 bg-rose-500/15 px-1.5 py-0.5 text-[8.5px] font-bold tracking-[0.12em] text-rose-300 uppercase">
              18+ NSFW
            </span>
          ) : null}
        </div>
        <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-white/60">
          {meta.description}
        </p>
        <EmCredit label="Index, notes and rankings from" />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", `ALL (${items.length})`],
                ["top10", "★ TOP 10"],
                ["new", "NEW"],
                ["clean", "LOW ADS"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  playSound("click");
                  setFilter(id);
                }}
                className={`border px-2 py-0.5 text-[9.5px] font-semibold tracking-[0.08em] uppercase transition-colors ${
                  filter === id
                    ? "text-white"
                    : "border-white/12 bg-black/50 text-white/50 hover:border-white/35 hover:text-white"
                }`}
                style={
                  filter === id
                    ? { borderColor: meta.theme.accent, background: meta.theme.softBg }
                    : undefined
                }
              >
                {label}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`> search ${meta.shortLabel.toLowerCase()}...`}
            aria-label={`Filter ${meta.label} sites`}
            className="w-full border border-white/15 bg-[#030406] px-2.5 py-1 font-mono text-[16px] text-white placeholder:text-white/30 focus:border-white/45 focus:outline-none sm:w-48 sm:text-[10.5px]"
          />
        </div>
      </div>

      {/* Directory Content */}
      <div className="crt-pane-scroll min-h-0 flex-1 overflow-y-auto p-3.5">
        {loading ? (
          <p className="p-4 text-[11px] text-white/45">&gt; Loading {meta.label} index...</p>
        ) : (
          <>
            {/* Top 3 Featured Podium Cards */}
            {filter === "all" && !query.trim() && items.length >= 3 ? (
              <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {items.slice(0, 3).map((site, i) => {
                  const r = site.emRank ?? i + 1;
                  const st = meta.theme;
                  const medal =
                    r === 1
                      ? { label: "★ #01", color: "#e8c547" }
                      : r === 2
                        ? { label: "#02", color: "#e4e4e7" }
                        : { label: "#03", color: "#d99b66" };

                  return (
                    <button
                      key={site.slug}
                      type="button"
                      onClick={() => onOpenSite(site, r)}
                      className="group relative flex flex-col gap-2.5 overflow-hidden border border-white/12 bg-[#090b10] p-3 text-left transition-all hover:-translate-y-0.5 hover:border-white/35"
                      style={{ borderTop: `2px solid ${st.accent}` }}
                    >
                      <div className="flex items-center gap-2.5">
                        <AsciiIcon src={site.icon} label={site.name} size="sm" gold={r === 1} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className="text-[9.5px] font-bold tracking-[0.1em]"
                              style={{ color: medal.color }}
                            >
                              {medal.label}
                            </span>
                            {site.commentCount ? (
                              <span className="text-[9px] text-white/40">
                                [{site.commentCount}]
                              </span>
                            ) : null}
                          </div>
                          <div className="truncate text-[13px] font-bold text-white group-hover:underline">
                            {site.name}
                          </div>
                        </div>
                      </div>
                      {site.pros?.[0] ? (
                        <p className="m-0 truncate text-[10px] text-[#4ade80]">+ {site.pros[0]}</p>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {/* 2-Column Rich Site Cards */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {filtered.map((site, idx) => {
                const r = site.emRank ?? idx + 1;
                const st = meta.theme;
                const h = healthMap[site.slug];

                return (
                  <button
                    key={site.slug}
                    type="button"
                    onClick={() => onOpenSite(site, r)}
                    className="group flex items-start gap-3 border border-white/10 bg-[#090b10]/95 p-3 text-left transition-colors hover:border-white/35 hover:bg-[#10131c]"
                    style={{ borderLeft: `2px solid ${st.accent}` }}
                  >
                    <AsciiIcon
                      src={site.icon}
                      label={site.name}
                      size="sm"
                      gold={r === 1}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span
                            className={`text-[10px] font-bold tabular-nums ${
                              r === 1
                                ? "text-[#e8c547]"
                                : r === 2
                                  ? "text-zinc-200"
                                  : r === 3
                                    ? "text-[#d99b66]"
                                    : "text-white/40"
                            }`}
                          >
                            #{String(r).padStart(2, "0")}
                          </span>
                          <span className="truncate text-[12.5px] font-bold text-white group-hover:underline">
                            {site.name}
                          </span>
                          {site.isNew ? (
                            <span className="shrink-0 border border-[#4ade80]/50 bg-[#4ade80]/10 px-1 text-[8px] text-[#86efac]">
                              NEW
                            </span>
                          ) : null}
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5 text-[9.5px] tabular-nums">
                          {site.commentCount ? (
                            <span className="text-white/40">[{site.commentCount}]</span>
                          ) : null}
                          <span
                            className={`h-1.5 w-1.5 ${
                              h?.status === "degraded" ? "bg-[#f87171]" : "bg-[#34d399]"
                            }`}
                          />
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[10px] text-white/40">
                        {site.domain}
                      </div>
                      {(site.pros?.length || site.cons?.length) ? (
                        <div className="mt-1.5 flex flex-wrap gap-1 text-[9px]">
                          {site.pros?.slice(0, 2).map((p) => (
                            <span
                              key={p}
                              className="truncate border border-[#34d399]/25 bg-[#34d399]/10 px-1.5 py-0.5 text-[#6ee7b7]"
                            >
                              + {p}
                            </span>
                          ))}
                          {site.cons?.[0] ? (
                            <span className="truncate border border-[#f87171]/25 bg-[#f87171]/10 px-1.5 py-0.5 text-[#fca5a5]">
                              - {site.cons[0]}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function CrtDesktopOs({
  sites,
  graveyardSites,
  healthMap,
  rankHistory = [],
  musicOn,
  musicVolume = 0.28,
  onToggleMusic,
  onChangeMusicVolume,
  onZoomOut,
}: {
  sites: UnifiedArenaSite[];
  graveyardSites: EmAnimeSite[];
  healthMap: Record<string, SiteHealth>;
  rankHistory?: RankChangeEvent[];
  musicOn: boolean;
  musicVolume?: number;
  onToggleMusic: () => void;
  onChangeMusicVolume?: (vol: number) => void;
  onZoomOut: () => void;
}) {
  const [nowDate, setNowDate] = useState<Date | null>(null);
  const [startOpen, setStartOpen] = useState(false);
  const [startQuery, setStartQuery] = useState("");
  const [startPick, setStartPick] = useState(0);
  const [extraSections, setExtraSections] = useState<Record<string, UnifiedArenaSite[]>>({});
  const [activeTray, setActiveTray] = useState<
    "tray" | "network" | "volume" | "weather" | "clock" | null
  >(null);
  const [tokyoWeather, setTokyoWeather] = useState<TokyoWeatherData | null>(null);
  const [weatherUnit, setWeatherUnit] = useState<"C" | "F">("C");
  const [calMonthOffset, setCalMonthOffset] = useState(0);
  const [graveyardQuery, setGraveyardQuery] = useState("");
  const [graveyardCat, setGraveyardCat] = useState<
    "all" | "anime" | "manga" | "hentai" | "hentairead"
  >("all");
  const [systemSounds, setSystemSounds] = useState(true);
  useEffect(() => setSystemSounds(areSystemSoundsOn()), []);
  const topZRef = useRef(20);
  const startInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 640) {
      setWindows((prev) =>
        prev.map((w) => (w.id === "sec-anime" ? { ...w, maximized: true } : w))
      );
    }
  }, []);

  const timeInfo = useMemo(
    () =>
      nowDate
        ? getJstTimeParts(nowDate)
        : {
            weekday: "Wednesday",
            day: "--",
            dayNum: 9,
            month: "---",
            monthIdx: 11,
            year: "----",
            yearNum: 2026,
            hour: 0,
            minute: 0,
            second: 0,
            hhmm: "--:--",
            dateStr: "--.--.----",
          },
    [nowDate]
  );
  const skyTheme: ThemeChoice = resolveSkyFromHour(timeInfo.hour);

  // Start with Anime open cleanly on the desktop
  const [windows, setWindows] = useState<DesktopWindow[]>([
    {
      id: "sec-anime",
      kind: "section",
      sectionId: "anime",
      title: `Anime — Free Streaming (${sites.length})`,
      x: 122,
      y: 20,
      w: 740,
      h: 495,
      z: 10,
      minimized: false,
      maximized: false,
      theme: EM_SECTION_MAP.anime.theme,
    },
  ]);

  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    scale: number;
  } | null>(null);

  const resizeRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origW: number;
    origH: number;
    scale: number;
  } | null>(null);

  useEffect(() => {
    setNowDate(new Date());
    const id = window.setInterval(() => setNowDate(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Fetch live Tokyo weather (Open-Meteo via server-cached route)
  useEffect(() => {
    let cancelled = false;
    const loadWeather = () => {
      fetch("/api/tokyo-weather")
        .then((r) => (r.ok ? r.json() : null))
        .then((data: TokyoWeatherData | null) => {
          if (!cancelled && data && typeof data.tempC === "number") {
            setTokyoWeather(data);
          }
        })
        .catch(() => {});
    };
    loadWeather();
    const id = window.setInterval(loadWeather, 15 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  // Lazily prefetch other sections when Start menu opens so global search covers all 4 categories
  useEffect(() => {
    if (!startOpen) return;
    window.setTimeout(() => startInputRef.current?.focus(), 30);
    const otherIds = EM_SECTIONS.map((s) => s.id).filter((id) => id !== "anime");
    let cancelled = false;
    otherIds.forEach((secId) => {
      if (sectionSitesCache[secId]) {
        setExtraSections((prev) =>
          prev[secId] ? prev : { ...prev, [secId]: sectionSitesCache[secId] }
        );
        return;
      }
      fetch(`/api/em-section/${encodeURIComponent(secId)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (cancelled || !data || !Array.isArray(data.sites)) return;
          const label = EM_SECTION_MAP[secId]?.label ?? secId;
          const mapped = data.sites.map((em: EmAnimeSite) =>
            mapEmSiteToUnified(em, label)
          );
          sectionSitesCache[secId] = mapped;
          setExtraSections((prev) => ({ ...prev, [secId]: mapped }));
        })
        .catch(() => {});
    });
    return () => {
      cancelled = true;
    };
  }, [startOpen]);

  // Global window drag & resize listeners
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (drag) {
        const dx = (e.clientX - drag.startX) / drag.scale;
        const dy = (e.clientY - drag.startY) / drag.scale;
        setWindows((prev) =>
          prev.map((w) =>
            w.id === drag.id
              ? {
                  ...w,
                  x: Math.max(-180, drag.origX + dx),
                  y: Math.max(4, drag.origY + dy),
                }
              : w
          )
        );
      }
      const res = resizeRef.current;
      if (res) {
        const dx = (e.clientX - res.startX) / res.scale;
        const dy = (e.clientY - res.startY) / res.scale;
        setWindows((prev) =>
          prev.map((w) =>
            w.id === res.id
              ? {
                  ...w,
                  w: Math.max(340, Math.round(res.origW + dx)),
                  h: Math.max(260, Math.round(res.origH + dy)),
                }
              : w
          )
        );
      }
    };

    const onUp = () => {
      dragRef.current = null;
      resizeRef.current = null;
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  const focusWindow = useCallback((id: string) => {
    topZRef.current += 1;
    const nextZ = topZRef.current;
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, z: nextZ, minimized: false } : w))
    );
  }, []);

  const openSectionWindow = useCallback((sectionId: string) => {
    playSound("navigate");
    setStartOpen(false);
    const meta = EM_SECTION_MAP[sectionId];
    if (!meta) return;
    const id = `sec-${sectionId}`;
    topZRef.current += 1;
    const nextZ = topZRef.current;

    setWindows((prev) => {
      const exists = prev.find((w) => w.id === id);
      if (exists) {
        return prev.map((w) => (w.id === id ? { ...w, minimized: false, z: nextZ } : w));
      }
      const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
      const offset = (prev.length % 5) * 24;
      return [
        ...prev,
        {
          id,
          kind: "section",
          sectionId,
          title: `${meta.label} — Index`,
          x: 124 + offset,
          y: 22 + offset,
          w: 720,
          h: 495,
          z: nextZ,
          minimized: false,
          maximized: isMobile,
          theme: meta.theme,
        },
      ];
    });
  }, []);

  const openGraveyardWindow = useCallback(() => {
    playSound("navigate");
    setStartOpen(false);
    const id = "app-graveyard";
    topZRef.current += 1;
    const nextZ = topZRef.current;

    setWindows((prev) => {
      const exists = prev.find((w) => w.id === id);
      if (exists) {
        return prev.map((w) => (w.id === id ? { ...w, minimized: false, z: nextZ } : w));
      }
      const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
      const offset = (prev.length % 5) * 24;
      return [
        ...prev,
        {
          id,
          kind: "graveyard",
          title: `Graveyards (${graveyardSites.length})`,
          x: 124 + offset,
          y: 26 + offset,
          w: 680,
          h: 495,
          z: nextZ,
          minimized: false,
          maximized: isMobile,
          theme: SYSTEM_THEMES.graveyard,
        },
      ];
    });
  }, [graveyardSites.length]);

  const openSiteWindow = useCallback(
    (
      site: UnifiedArenaSite,
      rank: number,
      isDead = false,
      sectionId: string = "anime"
    ) => {
      playSound(isDead ? "exclamation" : "navigate");
      setStartOpen(false);
      const id = `site-${site.slug}`;
      topZRef.current += 1;
      const nextZ = topZRef.current;
      void sectionId;
      const theme = getSiteWindowTheme(site.slug, site.name);

      // Re-theme the popup from the site's own logo colors once the logo loads
      extractLogoTheme(site.icon, site.name.toUpperCase()).then((logoTheme) => {
        if (!logoTheme) return;
        setWindows((prev) =>
          prev.map((w) => (w.id === id ? { ...w, theme: logoTheme } : w))
        );
      });

      setWindows((prev) => {
        const exists = prev.find((w) => w.id === id);
        if (exists) {
          return prev.map((w) => (w.id === id ? { ...w, minimized: false, z: nextZ } : w));
        }
        const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
        const offset = (prev.length % 6) * 24;
        return [
          ...prev,
          {
            id,
            kind: "site",
            title: `${site.name} — ${isDead ? "GRAVEYARD" : `#${String(rank).padStart(2, "0")}`} · ${site.domain}`,
            x: 150 + offset,
            y: 22 + offset,
            w: 720,
            h: 500,
            z: nextZ,
            minimized: false,
            maximized: isMobile,
            theme,
            site,
            siteRank: rank,
            isDead,
          },
        ];
      });
    },
    []
  );

  const minimizeWindow = useCallback((id: string) => {
    playSound("minimize");
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, minimized: true } : w)));
  }, []);

  const toggleMaximize = useCallback((id: string, wasMaximized: boolean) => {
    playSound(wasMaximized ? "restore" : "maximize");
    topZRef.current += 1;
    const nextZ = topZRef.current;
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, maximized: !w.maximized, z: nextZ } : w))
    );
  }, []);

  const closeWindow = useCallback((id: string) => {
    playSound("close");
    setWindows((prev) => prev.filter((w) => w.id !== id));
  }, []);

  const showDesktop = useCallback(() => {
    playSound(windows.some((w) => !w.minimized) ? "minimize" : "restore");
    setActiveTray(null);
    setWindows((prev) => {
      const anyVisible = prev.some((w) => !w.minimized);
      return prev.map((w) => ({ ...w, minimized: anyVisible }));
    });
  }, [windows]);

  const cascadeWindows = useCallback(() => {
    playSound("restore");
    setActiveTray(null);
    setWindows((prev) =>
      prev.map((w, idx) => {
        topZRef.current += 1;
        return {
          ...w,
          minimized: false,
          maximized: false,
          x: 120 + (idx % 6) * 28,
          y: 18 + (idx % 6) * 26,
          z: topZRef.current,
        };
      })
    );
  }, []);

  const closeAllWindows = useCallback(() => {
    playSound(windows.length ? "close" : "ding");
    setActiveTray(null);
    setWindows([]);
  }, [windows.length]);

  const activeWindowId = useMemo(() => {
    let best: DesktopWindow | null = null;
    for (const w of windows) {
      if (w.minimized) continue;
      if (!best || w.z > best.z) best = w;
    }
    return best?.id ?? null;
  }, [windows]);

  // Escape closes one layer at a time (screenshot, menu, top window) and only
  // then reaches the monitor's own handler, which zooms out.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (document.querySelector(".site-gallery-modal")) return; // handles itself
      if (startOpen || activeTray) {
        setStartOpen(false);
        setActiveTray(null);
      } else if (activeWindowId) {
        minimizeWindow(activeWindowId);
      } else {
        return;
      }
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [startOpen, activeTray, activeWindowId, minimizeWindow]);

  const healthStats = useMemo(() => {
    const entries = Object.values(healthMap);
    const degraded = entries.filter((h) => h.status === "degraded").length;
    const online = entries.length - degraded;
    return { total: entries.length, online, degraded };
  }, [healthMap]);

  const startSearchResults = useMemo(() => {
    const q = startQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{
      site: UnifiedArenaSite;
      rank: number;
      badge: string;
      isDead: boolean;
    }> = [];
    const seen = new Set<string>();

    const pushList = (list: UnifiedArenaSite[], badge: string, isDead = false) => {
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        const key = `${isDead ? "dead" : badge}-${s.slug}`;
        if (!seen.has(key) && (
          s.name.toLowerCase().includes(q) ||
          s.domain.toLowerCase().includes(q) ||
          s.slug.toLowerCase().includes(q)
        )) {
          seen.add(key);
          results.push({ site: s, rank: s.emRank ?? i + 1, badge, isDead });
        }
        // Also search individual sites grouped inside altLinks
        if (s.altLinks?.length) {
          for (const alt of s.altLinks) {
            const sub = buildGroupSubSite(s, alt);
            if (!sub) continue;
            const subKey = `${isDead ? "dead" : badge}-${sub.slug}`;
            if (seen.has(subKey)) continue;
            if (
              sub.name.toLowerCase().includes(q) ||
              sub.domain.toLowerCase().includes(q)
            ) {
              seen.add(subKey);
              results.push({ site: sub, rank: s.emRank ?? i + 1, badge, isDead });
            }
          }
        }
      }
    };

    pushList(sites, "ANIME");
    if (extraSections.manga) pushList(extraSections.manga, "MANGA");
    if (extraSections.hentai) pushList(extraSections.hentai, "HENTAI");
    if (extraSections.hentairead) pushList(extraSections.hentairead, "H-READ");

    const deadUnified = graveyardSites.map((d) => mapEmSiteToUnified(d, "Graveyard"));
    pushList(deadUnified, "GRAVEYARD", true);

    return results.slice(0, 8);
  }, [startQuery, sites, extraSections, graveyardSites]);

  const calendarData = useMemo(() => {
    const viewDate = new Date(timeInfo.yearNum, timeInfo.monthIdx + calMonthOffset, 1);
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const monthLabel = viewDate.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
    const firstWeekday = (viewDate.getDay() + 6) % 7; // Mon = 0 .. Sun = 6
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    const isCurrentMonth = year === timeInfo.yearNum && month === timeInfo.monthIdx;
    return { monthLabel, cells, today: isCurrentMonth ? timeInfo.dayNum : -1 };
  }, [timeInfo.yearNum, timeInfo.monthIdx, timeInfo.dayNum, calMonthOffset]);

  const desktopSections = useMemo(() => EM_SECTIONS.filter((s) => s.desktop), []);

  const filteredGraveyard = useMemo(() => {
    const q = graveyardQuery.trim().toLowerCase();
    return graveyardSites.filter((s) => {
      if (graveyardCat !== "all" && s.graveyard_category !== graveyardCat) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.domain.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q)
      );
    });
  }, [graveyardSites, graveyardQuery, graveyardCat]);

  const isLightSky = skyTheme === "light" || skyTheme === "sunset";


  return (
    <div
      className="crt-desktop-root crt-cursor relative flex h-full w-full flex-col overflow-hidden font-mono text-white select-none"
      onClick={() => {
        if (startOpen) setStartOpen(false);
        if (activeTray) setActiveTray(null);
      }}
    >
      {/* Exact unvalley/ascii-sky Live Wallpaper */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <AsciiSkyCanvas theme={skyTheme} />
      </div>

      {/* Desktop Surface (Icons + Draggable Multi-Windows) */}
      <div className="relative z-10 min-h-0 flex-1 overflow-hidden">
        {/* Windows 7 Desktop Icons (drag to rearrange) */}
        <DesktopIcons
          lightSky={isLightSky}
          items={[
            ...desktopSections.map((sec) => ({
              id: sec.id,
              label: sec.shortLabel,
              icon: <DesktopDotIcon kind={sec.id} />,
              onOpen: () => openSectionWindow(sec.id),
            })),
            {
              id: "graveyard",
              label: "Graveyards",
              icon: <DesktopDotIcon kind="graveyard" />,
              onOpen: openGraveyardWindow,
            },
            ...sites
              .map((site, i) => ({ site, rank: site.emRank ?? i + 1 }))
              .filter(({ site }) => site.slug === "anikura")
              .map(({ site, rank }) => ({
                id: site.slug,
                label: site.name,
                icon: <DesktopDotIcon kind="anikura" />,
                onOpen: () => openSiteWindow(site, rank),
              })),
          ]}
        />

        {/* Draggable Retro Windows */}
        {windows.map((win) => {
          if (win.minimized) return null;
          const isFocused = win.id === activeWindowId;

          const style: React.CSSProperties = win.maximized
            ? {
                left: 0,
                top: 0,
                width: "100%",
                height: "100%",
                zIndex: win.z,
                border: `2px solid ${win.theme.border}`,
              }
            : {
                left: `min(${win.x}px, max(0px, calc(100% - 260px)))`,
                top: `min(${win.y}px, max(0px, calc(100% - 140px)))`,
                width: `min(${win.w}px, calc(100% - 16px))`,
                height: `min(${win.h}px, calc(100% - 16px))`,
                zIndex: win.z,
                border: `2px solid ${win.theme.border}`,
                boxShadow: isFocused
                  ? `0 20px 55px rgba(0,0,0,0.72), 0 0 28px ${win.theme.softBg}`
                  : "0 10px 28px rgba(0,0,0,0.55)",
              };

          return (
            <div
              key={win.id}
              onPointerDown={() => focusWindow(win.id)}
              className="win7-window absolute flex flex-col overflow-hidden bg-[#0a0d16]/90"
              style={style}
            >
              {/* Draggable Windows 7 Aero Glass Titlebar */}
              <div
                onPointerDown={(e) => {
                  if (win.maximized) return;
                  if ((e.target as HTMLElement).closest("button")) return;
                  focusWindow(win.id);
                  dragRef.current = {
                    id: win.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: win.x,
                    origY: win.y,
                    scale:
                      e.currentTarget.getBoundingClientRect().width / e.currentTarget.offsetWidth ||
                      1,
                  };
                }}
                onDoubleClick={(e) => {
                  if ((e.target as HTMLElement).closest("button")) return;
                  toggleMaximize(win.id, win.maximized);
                }}
                className="win7-titlebar flex shrink-0 touch-none items-center justify-between gap-2 px-3 py-1.5 text-[10.5px] font-bold tracking-[0.03em] transition-opacity"
                style={{
                  background: `linear-gradient(180deg, ${win.theme.titleBarStart}e6 0%, ${win.theme.titleBarEnd}f0 100%)`,
                  color: win.theme.titleText,
                  borderBottom: "1px solid rgba(255,255,255,0.28)",
                  opacity: isFocused ? 1 : 0.78,
                }}
              >
                <span className="relative z-[1] truncate drop-shadow">{win.title}</span>
                <div className="win7-ctrl-group relative z-[1] shrink-0">
                  <button
                    type="button"
                    onClick={() => minimizeWindow(win.id)}
                    aria-label={`Minimize ${win.title}`}
                    className="win7-ctrl-btn"
                  >
                    _
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMaximize(win.id, win.maximized)}
                    aria-label={`Maximize ${win.title}`}
                    className="win7-ctrl-btn"
                  >
                    □
                  </button>
                  <button
                    type="button"
                    onClick={() => closeWindow(win.id)}
                    aria-label={`Close ${win.title}`}
                    className="win7-ctrl-btn win7-ctrl-close"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Window Content */}
              <div className="min-h-0 flex-1 overflow-hidden">
                {win.kind === "section" && win.sectionId ? (
                  <SectionDirectoryBody
                    sectionId={win.sectionId}
                    initialSites={win.sectionId === "anime" ? sites : undefined}
                    healthMap={healthMap}
                    onOpenSite={(site, rank) =>
                      openSiteWindow(site, rank, false, win.sectionId ?? "anime")
                    }
                  />
                ) : null}

                {win.kind === "graveyard" ? (
                  <div className="flex h-full flex-col bg-[#050608]">
                    <div className="shrink-0 border-b border-white/10 bg-[#080a0e] px-4 py-3.5">
                      <div>
                        <h2 className="text-[15px] font-bold tracking-[-0.01em] text-white sm:text-[16px]">
                          Sites that didn&apos;t make it.
                        </h2>
                        <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-white/55">
                          Shut down, seized, or abandoned — kept here with their old notes, mirrors,
                          and comments.
                        </p>
                        <EmCredit label="Graveyard list, notes and comments from" />
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(
                            [
                              ["all", `ALL (${graveyardSites.length})`],
                              ["anime", "ANIME"],
                              ["manga", "MANGA"],
                              ["hentai", "HENTAI"],
                              ["hentairead", "HENTAI READ"],
                            ] as const
                          ).map(([id, label]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => {
                                playSound("click");
                                setGraveyardCat(id);
                              }}
                              className={`border px-2 py-0.5 text-[9.5px] font-semibold tracking-[0.08em] uppercase transition-colors ${
                                graveyardCat === id
                                  ? "border-white/65 bg-white/15 text-white"
                                  : "border-white/12 bg-black/50 text-white/50 hover:border-white/35 hover:text-white"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={graveyardQuery}
                          onChange={(e) => setGraveyardQuery(e.target.value)}
                          placeholder="> search graveyards..."
                          aria-label="Search dead sites in graveyards"
                          className="w-full border border-white/15 bg-[#030406] px-2.5 py-1 font-mono text-[16px] text-white placeholder:text-white/30 focus:border-white/45 focus:outline-none sm:w-48 sm:text-[10.5px]"
                        />
                      </div>
                    </div>

                    <div className="crt-pane-scroll min-h-0 flex-1 overflow-y-auto p-3.5">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {filteredGraveyard.map((dead) => {
                          const unifiedDead: UnifiedArenaSite = {
                            slug: dead.slug,
                            name: dead.name,
                            domain: dead.domain,
                            href: dead.url,
                            icon: dead.icon_url,
                            category: "japanese",
                            reason: "graveyard",
                            line: dead.note || `Fallen site (${dead.domain})`,
                            started: "—",
                            featureList: [],
                            seed: { ui: 0, ux: 0, catalog: 0, features: 0 },
                            emRank: dead.rank,
                            pros: dead.pros,
                            cons: dead.cons,
                            note: dead.note,
                            altLinks: dead.alt_links,
                            commentCount: dead.comment_count,
                          };

                          return (
                            <button
                              key={dead.slug}
                              type="button"
                              onClick={() => openSiteWindow(unifiedDead, dead.rank, true)}
                              className="group flex items-start gap-3 border border-white/10 bg-[#090b10]/95 p-3 text-left transition-colors hover:border-white/30 hover:bg-[#10131c]"
                              style={{ borderLeft: "2px solid #52525b" }}
                            >
                              <AsciiIcon
                                src={dead.icon_url}
                                label={dead.name}
                                size="sm"
                                className="mt-0.5 opacity-80 grayscale-[35%]"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="flex min-w-0 items-center gap-1.5">
                                    <span className="text-[10px] text-zinc-500">✝</span>
                                    <span className="truncate text-[12.5px] font-bold text-zinc-200 group-hover:text-white group-hover:underline">
                                      {dead.name}
                                    </span>
                                    {dead.graveyard_category ? (
                                      <span className="shrink-0 border border-white/12 bg-white/[0.04] px-1 text-[7.5px] text-zinc-400 uppercase">
                                        {dead.graveyard_category === "hentairead"
                                          ? "H-READ"
                                          : dead.graveyard_category}
                                      </span>
                                    ) : null}
                                  </span>
                                  <span className="shrink-0 text-[9px] text-zinc-500 tabular-nums">
                                    {dead.comment_count ? `[${dead.comment_count}]` : "R.I.P."}
                                  </span>
                                </div>
                                <div className="mt-0.5 truncate text-[10px] text-zinc-500">
                                  {dead.domain}
                                </div>
                                {(dead.pros?.length || dead.cons?.length) ? (
                                  <div className="mt-1.5 flex flex-wrap gap-1 text-[9px]">
                                    {dead.pros?.slice(0, 1).map((p) => (
                                      <span
                                        key={p}
                                        className="truncate border border-[#34d399]/20 bg-[#34d399]/10 px-1.5 py-0.5 text-[#6ee7b7]/85"
                                      >
                                        + {p}
                                      </span>
                                    ))}
                                    {dead.cons?.[0] ? (
                                      <span className="truncate border border-[#f87171]/20 bg-[#f87171]/10 px-1.5 py-0.5 text-[#fca5a5]/85">
                                        - {dead.cons[0]}
                                      </span>
                                    ) : null}
                                  </div>
                                ) : null}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : null}

                {win.kind === "site" && win.site ? (
                  <SiteWindowBody
                    site={win.site}
                    rank={win.siteRank ?? 1}
                    health={healthMap[win.site.slug]}
                    theme={win.theme}
                    isDead={win.isDead}
                    onOpenSite={(subSite, r, dead) => openSiteWindow(subSite, r, Boolean(dead))}
                  />
                ) : null}
              </div>

              {!win.maximized ? (
                <div
                  role="presentation"
                  aria-hidden="true"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    focusWindow(win.id);
                    const winEl = e.currentTarget.parentElement;
                    const scale = winEl
                      ? winEl.getBoundingClientRect().width / winEl.offsetWidth || 1
                      : 1;
                    resizeRef.current = {
                      id: win.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origW: winEl?.offsetWidth ?? win.w,
                      origH: winEl?.offsetHeight ?? win.h,
                      scale,
                    };
                  }}
                  className="hidden sm:block absolute bottom-0 right-0 z-20 h-3.5 w-3.5 cursor-nwse-resize"
                  style={{
                    background:
                      "linear-gradient(135deg, transparent 45%, rgba(255,255,255,0.35) 50%, transparent 55%, transparent 72%, rgba(255,255,255,0.35) 77%, transparent 82%)",
                  }}
                />
              ) : null}
            </div>
          );
        })}

        {/* Windows 7 Start Menu Popup */}
        {startOpen ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-2 left-2 z-[90] w-[275px] max-w-[calc(100%-16px)] rounded-[6px] border border-white/30 bg-[#090c14]/95 shadow-2xl backdrop-blur-lg"
          >
            <div className="flex items-center justify-between border-b border-white/15 bg-gradient-to-r from-[#18181b] to-[#09090b] px-3.5 py-2.5 text-[11px] font-bold tracking-[0.06em] text-white">
              <span>NothingMoe 7</span>
              <a
                href="https://x.com/anikuratv"
                target="_blank"
                rel="noreferrer noopener"
                className="text-[9px] font-normal tracking-[0.08em] text-white/45 transition-colors hover:text-white/85"
              >
                by @anikuratv ↗
              </a>
            </div>

            {startQuery.trim() ? (
              <div className="max-h-[240px] overflow-y-auto p-2 text-[10.5px]">
                {startSearchResults.length === 0 ? (
                  <div className="px-2.5 py-4 text-center text-[10px] text-white/40">
                    No sites matching &ldquo;{startQuery.trim()}&rdquo;
                  </div>
                ) : (
                  <div className="flex flex-col gap-0.5">
                    {startSearchResults.map((res, i) => (
                      <button
                        key={`${res.badge}-${res.site.slug}`}
                        type="button"
                        onClick={() => {
                          setStartQuery("");
                          openSiteWindow(res.site, res.rank, res.isDead, BADGE_SECTION[res.badge]);
                        }}
                        className={`flex items-center justify-between gap-2 rounded-[3px] px-2 py-1.5 text-left text-white/85 hover:bg-white/10 hover:text-white ${
                          i === startPick ? "bg-white/10 text-white" : ""
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <AsciiIcon
                            src={res.site.icon}
                            label={res.site.name}
                            size="sm"
                            className="!h-4 !w-4 shrink-0"
                          />
                          <span className="truncate font-medium">{res.site.name}</span>
                        </span>
                        <span
                          className={`shrink-0 rounded-[2px] border px-1 py-0.5 text-[8px] font-semibold uppercase ${
                            res.isDead
                              ? "border-zinc-500/40 bg-zinc-500/15 text-zinc-400"
                              : "border-white/15 bg-white/5 text-white/55"
                          }`}
                        >
                          {res.badge}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-0.5 p-2 text-[10.5px]">
                {EM_SECTIONS.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => openSectionWindow(sec.id)}
                    className="flex items-center gap-2.5 rounded-[3px] px-2.5 py-1.5 text-left text-white/85 hover:bg-white/10 hover:text-white"
                  >
                    <DesktopDotIcon kind={sec.id} size="taskbar" />
                    <span className="truncate">{sec.label}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Classic Win7 Start Menu Search Bar */}
            <div className="border-t border-white/10 bg-black/50 px-2.5 py-2">
              <div className="flex items-center gap-1.5 rounded-[3px] border border-white/20 bg-black/75 px-2 py-1 focus-within:border-white/50">
                <input
                  ref={startInputRef}
                  type="search"
                  value={startQuery}
                  onChange={(e) => {
                    setStartQuery(e.target.value);
                    setStartPick(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && startQuery.trim() && !startSearchResults[0]) {
                      playSound("ding");
                    }
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault();
                      const step = e.key === "ArrowDown" ? 1 : -1;
                      const count = startSearchResults.length || 1;
                      setStartPick((i) => (i + step + count) % count);
                    }
                    if (e.key === "Enter" && startSearchResults[startPick]) {
                      const top = startSearchResults[startPick];
                      setStartQuery("");
                      openSiteWindow(top.site, top.rank, top.isDead, BADGE_SECTION[top.badge]);
                    }
                  }}
                  placeholder="Search all sites..."
                  className="w-full bg-transparent text-[16px] text-white placeholder:text-white/35 focus:outline-none sm:text-[10px]"
                />
                <span className="text-[10px] text-white/40" aria-hidden="true">
                  ⌕
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/12 bg-black/40 px-2.5 py-2 text-[10px]">
              <button
                type="button"
                onClick={openGraveyardWindow}
                className="flex items-center gap-1.5 rounded-[3px] px-2 py-1 text-white/80 hover:bg-white/10 hover:text-white"
              >
                <DesktopDotIcon kind="graveyard" size="taskbar" />
                <span>Graveyards ({graveyardSites.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound("logoff");
                  onZoomOut();
                }}
                className="rounded-[3px] border border-white/15 bg-white/5 px-2.5 py-1 text-[#fca5a5] hover:bg-white/15"
              >
                Zoom Out
              </button>
            </div>
          </div>
        ) : null}

        {/* Live System Tray Flyouts */}
        {activeTray === "tray" ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-2 right-24 z-[90] w-[178px] rounded-[6px] border border-white/25 bg-[#090c14]/95 p-1.5 text-[10px] shadow-2xl backdrop-blur-lg"
          >
            <div className="border-b border-white/10 px-2 py-1 text-[8.5px] tracking-[0.12em] text-white/45 uppercase">
              Window Actions
            </div>
            <button
              type="button"
              onClick={cascadeWindows}
              className="mt-1 flex w-full items-center justify-between rounded-[3px] px-2 py-1.5 text-left text-white/85 hover:bg-white/10 hover:text-white"
            >
              <span>Cascade Windows</span>
              <span className="text-white/40">⧉</span>
            </button>
            <button
              type="button"
              onClick={showDesktop}
              className="flex w-full items-center justify-between rounded-[3px] px-2 py-1.5 text-left text-white/85 hover:bg-white/10 hover:text-white"
            >
              <span>Show Desktop</span>
              <span className="text-white/40">◫</span>
            </button>
            <button
              type="button"
              onClick={closeAllWindows}
              className="flex w-full items-center justify-between rounded-[3px] px-2 py-1.5 text-left text-[#fca5a5] hover:bg-white/10"
            >
              <span>Close All Windows</span>
              <span className="text-white/40">✕</span>
            </button>
          </div>
        ) : null}

        {activeTray === "network" ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-2 right-16 z-[90] w-[220px] rounded-[6px] border border-white/25 bg-[#090c14]/95 p-3 text-[10px] shadow-2xl backdrop-blur-lg"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-bold text-white">Index Status</span>
              <span className="flex items-center gap-1 text-[9px] text-[#34d399]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#34d399]" />
                ONLINE
              </span>
            </div>
            <div className="mt-2.5 space-y-1.5 text-white/75">
              <div className="flex items-center justify-between">
                <span className="text-white/45">Live Checked</span>
                <span className="tabular-nums text-[#6ee7b7]">{healthStats.online} up</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-white/45">Degraded</span>
                <span className="tabular-nums text-[#fca5a5]">{healthStats.degraded}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-white/45">Open Windows</span>
                <span className="tabular-nums text-white">{windows.length}</span>
              </div>
            </div>
          </div>
        ) : null}

        {activeTray === "volume" ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-2 right-12 z-[90] w-[210px] rounded-[6px] border border-white/25 bg-[#090c14]/95 p-3 text-[10px] shadow-2xl backdrop-blur-lg"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-white">System Audio</span>
              <span className="tabular-nums text-white/60">
                {musicOn ? `${Math.round(musicVolume * 100)}%` : "MUTED"}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onToggleMusic}
                aria-label={musicOn ? "Mute sound" : "Unmute sound"}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[3px] border border-white/15 bg-white/5 text-white/85 hover:bg-white/15"
              >
                <SpeakerIcon on={musicOn} />
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={musicOn ? Math.round(musicVolume * 100) : 0}
                onChange={(e) => onChangeMusicVolume?.(Number(e.target.value) / 100)}
                onPointerUp={() => playSound("ding")}
                onKeyUp={(e) => {
                  if (e.key.startsWith("Arrow")) playSound("ding");
                }}
                aria-label="Background music volume"
                className="win7-vol-slider w-full cursor-pointer"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !systemSounds;
                setSystemSoundsOn(next);
                setSystemSounds(next);
                playSound("ding");
              }}
              aria-pressed={systemSounds}
              className="mt-3 flex w-full items-center justify-between border-0 border-t border-white/10 bg-transparent px-0 pt-2 text-white/75 hover:text-white"
            >
              <span>System sounds</span>
              <span className="text-white/50">{systemSounds ? "ON" : "OFF"}</span>
            </button>
          </div>
        ) : null}

        {activeTray === "weather" && tokyoWeather ? (
          <div className="absolute bottom-2 right-2 z-[90]">
            <Win7WeatherGadget
              weather={tokyoWeather}
              unit={weatherUnit}
              onToggleUnit={() => {
                playSound("click");
                setWeatherUnit((u) => (u === "C" ? "F" : "C"));
              }}
            />
          </div>
        ) : null}

        {activeTray === "clock" ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-2 right-2 z-[90] w-[238px] rounded-[6px] border border-white/25 bg-[#090c14]/95 p-3 text-[10px] shadow-2xl backdrop-blur-lg"
          >
            <div className="border-b border-white/10 pb-2">
              <div className="flex items-baseline justify-between gap-2">
                <div className="text-[17px] font-bold tracking-[0.04em] text-white tabular-nums">
                  {timeInfo.hhmm}
                  <span className="ml-0.5 text-[11px] font-normal text-white/45">
                    :{String(timeInfo.second).padStart(2, "0")}
                  </span>
                </div>
                <span className="text-[8.5px] tracking-[0.14em] text-white/45 uppercase">
                  JST · TOKYO
                </span>
              </div>
              <div className="text-[9.5px] text-white/55">
                {timeInfo.weekday}, {timeInfo.day} {timeInfo.month} {timeInfo.year}
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[10px] font-semibold text-white/85">
              <button
                type="button"
                onClick={() => {
                  playSound("click");
                  setCalMonthOffset((m) => m - 1);
                }}
                aria-label="Previous month"
                className="rounded-[3px] px-1.5 py-0.5 text-white/60 hover:bg-white/10 hover:text-white"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound("click");
                  setCalMonthOffset(0);
                }}
                className="rounded-[3px] px-1.5 py-0.5 hover:bg-white/10"
              >
                {calendarData.monthLabel}
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound("click");
                  setCalMonthOffset((m) => m + 1);
                }}
                aria-label="Next month"
                className="rounded-[3px] px-1.5 py-0.5 text-white/60 hover:bg-white/10 hover:text-white"
              >
                ›
              </button>
            </div>

            <div className="mt-2 grid grid-cols-7 gap-0.5 text-center text-[8.5px] text-white/40">
              {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
                <span key={d} className="py-0.5">
                  {d}
                </span>
              ))}
            </div>
            <div className="mt-0.5 grid grid-cols-7 gap-0.5 text-center text-[9.5px] tabular-nums">
              {calendarData.cells.map((day, i) => (
                <span
                  key={i}
                  className={`rounded-[3px] py-1 ${
                    day === null
                      ? ""
                      : day === calendarData.today
                        ? "border border-[#60a5fa]/70 bg-[#2563eb]/45 font-bold text-white"
                        : "text-white/75"
                  }`}
                >
                  {day ?? ""}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Authentic Windows 7 Aero Glass Taskbar with Black NothingMoe Start Orb */}
      <div className="win7-taskbar relative z-30 flex shrink-0 items-center justify-between gap-2 pl-1.5 pr-0 text-[10px]">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playSound("menu");
              setActiveTray(null);
              setStartOpen((v) => !v);
            }}
            aria-label="Open Start Menu"
            className="win7-orb shrink-0"
          >
            <img
              src="/mark-64.png"
              alt="NothingMoe"
              width={22}
              height={22}
              draggable={false}
              className="relative z-[1] h-[22px] w-[22px] object-contain"
            />
          </button>

          {windows.map((win) => {
            const isActive = !win.minimized && win.id === activeWindowId;
            return (
              <button
                key={win.id}
                type="button"
                onClick={() => {
                  if (win.minimized || win.id !== activeWindowId) {
                    playSound(win.minimized ? "restore" : "click");
                    focusWindow(win.id);
                  } else {
                    minimizeWindow(win.id);
                  }
                }}
                onAuxClick={(e) => {
                  if (e.button === 1) {
                    e.preventDefault();
                    closeWindow(win.id);
                  }
                }}
                className={`win7-task-pill flex max-w-[175px] shrink-0 items-center gap-2 truncate px-2 text-[10px] font-medium text-white ${
                  win.minimized ? "is-minimized" : isActive ? "is-active" : ""
                }`}
                style={
                  isActive && win.kind === "site"
                    ? { borderColor: `${win.theme.accent}cc` }
                    : undefined
                }
              >
                {win.kind === "section" && win.sectionId ? (
                  <DesktopDotIcon kind={win.sectionId} size="taskbar" />
                ) : win.kind === "graveyard" ? (
                  <DesktopDotIcon kind="graveyard" size="taskbar" />
                ) : win.site ? (
                  <AsciiIcon
                    src={win.site.icon}
                    label={win.site.name}
                    size="sm"
                    className="!h-4 !w-4 shrink-0"
                  />
                ) : null}
                <span className="truncate">{win.title.split(" — ")[0]}</span>
              </button>
            );
          })}
        </div>

        {/* Authentic Windows 7 System Tray + Show Desktop Sliver */}
        <div className="flex h-full shrink-0 items-center gap-1 pl-2">
          <FullscreenButton />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playSound("menu");
              setStartOpen(false);
              setActiveTray((t) => (t === "tray" ? null : "tray"));
            }}
            aria-label="Window actions"
            className={`hidden h-6 w-5 items-center justify-center rounded-[2px] border-0 text-[9px] text-white/70 hover:bg-white/15 hover:text-white sm:flex ${
              activeTray === "tray" ? "bg-white/20 text-white" : "bg-transparent"
            }`}
          >
            ▲
          </button>

          {/* Network Signal Icon */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playSound("menu");
              setStartOpen(false);
              setActiveTray((t) => (t === "network" ? null : "network"));
            }}
            aria-label="Index status"
            className={`hidden h-6 w-6 items-center justify-center rounded-[2px] border-0 text-white/85 hover:bg-white/15 sm:flex ${
              activeTray === "network" ? "bg-white/20" : "bg-transparent"
            }`}
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
              <rect x="2" y="10" width="2" height="4" />
              <rect x="5.5" y="7.5" width="2" height="6.5" />
              <rect x="9" y="5" width="2" height="9" />
              <rect x="12.5" y="2.5" width="2" height="11.5" />
            </svg>
          </button>

          {/* Windows 7 Speaker Volume Icon */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playSound("menu");
              setStartOpen(false);
              setActiveTray((t) => (t === "volume" ? null : "volume"));
            }}
            aria-label="Audio volume"
            className={`flex h-6 w-6 items-center justify-center rounded-[2px] border-0 text-white/85 hover:bg-white/15 ${
              activeTray === "volume" ? "bg-white/20" : "bg-transparent"
            }`}
          >
            <SpeakerIcon on={musicOn} />
          </button>

          {/* Tokyo Weather Tray Button (Windows 7 Gadget) */}
          {tokyoWeather ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playSound("menu");
                setStartOpen(false);
                setActiveTray((t) => (t === "weather" ? null : "weather"));
              }}
              aria-label="Open Tokyo weather gadget"
              className={`flex h-6 items-center gap-1 rounded-[2px] border-0 px-1.5 text-[10px] font-medium text-white/90 hover:bg-white/15 ${
                activeTray === "weather" ? "bg-white/20 text-white" : "bg-transparent"
              }`}
            >
              <WeatherMiniGlyph
                kind={tokyoWeather.kind}
                isDay={tokyoWeather.isDay}
                className="h-3.5 w-3.5 shrink-0"
              />
              <span className="tabular-nums">
                {weatherUnit === "F"
                  ? `${Math.round((tokyoWeather.tempC * 9) / 5 + 32)}°`
                  : `${tokyoWeather.tempC}°`}
              </span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playSound("menu");
              setStartOpen(false);
              setCalMonthOffset(0);
              setActiveTray((t) => (t === "clock" ? null : "clock"));
            }}
            aria-label="Open calendar and clock"
            className={`hidden h-full flex-col items-end justify-center rounded-[2px] border-0 px-1.5 text-right leading-[1.18] text-white hover:bg-white/15 sm:flex ${
              activeTray === "clock" ? "bg-white/20" : "bg-transparent"
            }`}
          >
            <span className="text-[10px] font-medium tabular-nums">{timeInfo.hhmm}</span>
            <span className="text-[9px] text-white/80 tabular-nums">{timeInfo.dateStr}</span>
          </button>

          <button
            type="button"
            onClick={showDesktop}
            aria-label="Show desktop"
            className="win7-show-desktop shrink-0"
          />
        </div>
      </div>
    </div>
  );
}
