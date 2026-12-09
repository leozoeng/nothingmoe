"use client";

import { useEffect, useState } from "react";
import { getDomainAge } from "@/lib/sites";
import type { ArchivedComment, UnifiedArenaSite } from "@/lib/everythingmoe";
import type { SiteHealth } from "@/lib/site-health";
import { getSiteWindowTheme } from "@/lib/site-themes";
import { AsciiIcon } from "./ascii-icon";
import { AsciiSkyCanvas } from "./ascii-sky-canvas";
import { SITE_GALLERY } from "./site-gallery";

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

export function XpSiteWindow({
  site,
  rank,
  health,
  musicOn,
  onToggleMusic,
  onClose,
}: {
  site: UnifiedArenaSite;
  rank: number;
  health?: SiteHealth;
  musicOn: boolean;
  onToggleMusic: () => void;
  onClose: () => void;
}) {
  const theme = getSiteWindowTheme(site.slug, site.name);
  const [maximized, setMaximized] = useState(false);
  const [comments, setComments] = useState<ArchivedComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [preservedDeleted, setPreservedDeleted] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [clock, setClock] = useState("--:--");

  const screenshots = SITE_GALLERY[site.slug] ?? [];
  const domainAge = getDomainAge(site.registeredDate);

  useEffect(() => {
    const tick = () => {
      setClock(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        })
      );
    };
    tick();
    const id = window.setInterval(tick, 10000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setCommentsLoading(true);
    setComments([]);
    setPreservedDeleted(0);

    fetch(`/api/em-comments/${encodeURIComponent(site.slug)}`)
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
  }, [site.slug]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (lightboxIdx !== null) {
          setLightboxIdx(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [lightboxIdx, onClose]);

  const subtitlesAudioValue = [site.subtitles?.value, site.audio?.value]
    .filter(Boolean)
    .join(" · ");
  const subtitlesAudioSub = [site.subtitles?.sub, site.audio?.sub]
    .filter(Boolean)
    .join(" / ");

  const hasRichSpecs = Boolean(
    domainAge ||
      health ||
      site.catalogSize ||
      site.hostingType ||
      site.adExperience ||
      subtitlesAudioValue
  );

  const infoItems = [
    {
      label: "DOMAIN AGE",
      value: domainAge
        ? domainAge.age
        : site.started && site.started !== "—"
          ? `Est. ${site.started}`
          : "—",
      sub: domainAge ? domainAge.date : site.domain,
    },
    {
      label: "STATUS",
      value:
        health?.status === "degraded"
          ? "▲ Degraded"
          : health
            ? "● Operational"
            : "● Listed",
      sub:
        health?.status === "degraded"
          ? health.message || "Origin unreachable"
          : health?.latencyMs
            ? `${health.latencyMs}ms response`
            : "Synced from EverythingMoe",
      accent: health?.status === "degraded" ? "#f87171" : "#34d399",
    },
    {
      label: "TITLES",
      value: site.catalogSize?.value ?? "—",
      sub: site.catalogSize?.sub ?? "Catalog size",
    },
    {
      label: "HOSTING",
      value:
        site.hostingType === "self-hosted"
          ? "Self-Hosted"
          : site.hostingType === "scraper"
            ? "Scraper / Embeds"
            : "—",
      sub:
        site.hostingType === "self-hosted"
          ? "Direct servers & CDN"
          : site.hostingType === "scraper"
            ? "3rd-party video hosts"
            : "See notes below",
    },
    {
      label: "ADS & FREQUENCY",
      value: site.adExperience?.value ?? "—",
      sub: site.adExperience?.sub ?? "Ad behavior",
    },
    {
      label: "SUBTITLES & AUDIO",
      value: subtitlesAudioValue || "—",
      sub: subtitlesAudioSub || "Playback formats",
    },
  ];

  return (
    <div className="crt-cursor fixed inset-0 z-[80] flex flex-col overflow-hidden bg-[#050814] font-mono text-white">
      {/* Live interactive ASCII Sky behind the XP window */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <AsciiSkyCanvas theme="dark" />
      </div>
      <div className="crt-os-scanlines" aria-hidden="true" />

      {/* Desktop Workspace Area */}
      <div
        className={`relative z-10 flex min-h-0 flex-1 items-center justify-center ${
          maximized ? "p-1.5 sm:p-2" : "p-3 sm:p-6 md:p-8"
        }`}
        onClick={onClose}
      >
        {/* Retro XP / CRT Window */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`xp-window flex flex-col overflow-hidden bg-[#08090d]/95 backdrop-blur-md transition-all duration-200 ${
            maximized
              ? "h-full w-full"
              : "max-h-[86dvh] w-full max-w-4xl"
          }`}
          style={{
            border: `2px solid ${theme.border}`,
            boxShadow: `0 24px 80px rgba(0,0,0,0.85), 0 0 0 1px rgba(255,255,255,0.12) inset, 0 0 42px ${theme.softBg}`,
          }}
        >
          {/* Classic XP Gradient Title Bar */}
          <div
            className="flex shrink-0 items-center justify-between gap-2 px-3 py-2 select-none"
            style={{
              background: `linear-gradient(180deg, ${theme.titleBarStart} 0%, ${theme.titleBarEnd} 100%)`,
              color: theme.titleText,
              borderBottom: "1px solid rgba(255,255,255,0.22)",
            }}
          >
            <div className="flex min-w-0 items-center gap-2 text-[11px] font-bold tracking-[0.06em]">
              <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center border border-white/40 bg-black/30 text-[9px]">
                #
              </span>
              <span className="truncate">
                {site.name} — #{String(rank).padStart(2, "0")} · {site.domain}
              </span>
              <span className="hidden border border-white/30 bg-black/20 px-1.5 py-0.5 text-[8.5px] font-medium tracking-[0.12em] uppercase sm:inline">
                {theme.label}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={onClose}
                title="Minimize back to list"
                aria-label="Minimize window"
                className="xp-win-btn"
              >
                _
              </button>
              <button
                type="button"
                onClick={() => setMaximized((m) => !m)}
                title={maximized ? "Restore window" : "Maximize window"}
                aria-label={maximized ? "Restore window" : "Maximize window"}
                className="xp-win-btn"
              >
                □
              </button>
              <button
                type="button"
                onClick={onClose}
                title="Close window (Esc)"
                aria-label="Close window"
                className="xp-win-btn xp-win-btn-close"
              >
                ✕
              </button>
            </div>
          </div>

          {/* XP Address & Quick Links Bar */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/12 bg-[#0c0e14] px-3.5 py-2 text-[10.5px]">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span className="shrink-0 text-white/40 uppercase">Address:</span>
              <span className="truncate border border-white/12 bg-[#050609] px-2.5 py-1 text-white/80">
                {site.href}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href={site.href}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center px-3 py-1 text-[10px] font-bold tracking-[0.12em] text-white uppercase transition-opacity hover:opacity-90"
                style={{
                  background: theme.accent,
                  border: `1px solid ${theme.accentLight}`,
                }}
              >
                [OPEN SITE ↗]
              </a>
              {site.discord ? (
                <a
                  href={site.discord}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="ascii-btn ascii-btn-discord !py-1"
                >
                  [DISCORD ↗]
                </a>
              ) : null}
              {site.telegram ? (
                <a
                  href={site.telegram}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="ascii-btn ascii-btn-telegram !py-1"
                >
                  [TELEGRAM ↗]
                </a>
              ) : null}
            </div>
          </div>

          {/* Scrollable Window Body */}
          <div className="crt-pane-scroll min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
            <div className="mx-auto flex max-w-3xl flex-col gap-6">
              {/* Hero Header inside XP Window */}
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <AsciiIcon
                  src={site.icon}
                  label={site.name}
                  size="lg"
                  className="!border-2"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className="px-2 py-0.5 text-[10px] font-bold tracking-[0.14em] text-black uppercase"
                      style={{ background: theme.accentLight }}
                    >
                      RANK #{String(rank).padStart(2, "0")}
                    </span>
                    <h2 className="text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
                      {site.name}
                    </h2>
                    {site.isNew ? (
                      <span
                        className="border px-1.5 py-0.5 text-[9px] font-semibold tracking-[0.14em] uppercase"
                        style={{
                          borderColor: theme.accent,
                          color: theme.accentLight,
                          background: theme.softBg,
                        }}
                      >
                        NEW
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-2 text-[12px] leading-relaxed text-white/75">
                    {site.line}
                  </p>

                  {site.altLinks && site.altLinks.length > 0 ? (
                    <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-[9.5px] tracking-[0.16em] text-white/40 uppercase">
                        MIRRORS:
                      </span>
                      {site.altLinks.map((alt) => (
                        <a
                          key={alt.url}
                          href={alt.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="border border-white/15 bg-[#0b0d13] px-2 py-0.5 text-[10px] text-white/80 transition-colors hover:border-white hover:text-white"
                        >
                          [{alt.label} ↗]
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Pros / Cons / Note */}
              {(site.pros?.length || site.cons?.length || site.note) ? (
                <div
                  className="border p-4 text-[11.5px]"
                  style={{
                    borderColor: `${theme.border}55`,
                    background: "rgba(10, 12, 18, 0.85)",
                  }}
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {site.pros && site.pros.length > 0 ? (
                      <ul className="m-0 list-none space-y-1 p-0">
                        {site.pros.map((pro) => (
                          <li key={pro} className="text-[#4ade80]">
                            <span className="mr-2 font-bold">+</span>
                            {pro}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {site.cons && site.cons.length > 0 ? (
                      <ul className="m-0 list-none space-y-1 p-0">
                        {site.cons.map((con) => (
                          <li key={con} className="text-[#f87171]">
                            <span className="mr-2 font-bold">-</span>
                            {con}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                  {site.note ? (
                    <p className="mt-3 border-t border-white/10 pt-3 text-[11px] leading-relaxed text-white/70">
                      {site.note}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {/* Clean 6-Item Info Grid */}
              {hasRichSpecs ? (
                <div className="grid grid-cols-1 border-l border-t border-white/12 sm:grid-cols-2 lg:grid-cols-3">
                  {infoItems.map((item) => (
                    <div
                      key={item.label}
                      className="border-b border-r border-white/12 bg-[#0b0d14] px-4 py-3.5"
                    >
                      <div
                        className="text-[9px] tracking-[0.2em] uppercase"
                        style={{ color: theme.accentLight }}
                      >
                        {item.label}
                      </div>
                      <div
                        className="mt-1.5 text-[13.5px] font-semibold"
                        style={{ color: item.accent ?? "#ffffff" }}
                      >
                        {item.value}
                      </div>
                      <div className="mt-1 text-[10.5px] leading-snug text-white/45">
                        {item.sub}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Normal Crisp Screenshots */}
              {screenshots.length > 0 ? (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between text-[9.5px] tracking-[0.2em] text-white/45 uppercase">
                    <span>SCREENSHOTS</span>
                    <span>{String(screenshots.length).padStart(2, "0")} CAPTURES</span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {screenshots.map((shot, idx) => (
                      <button
                        key={shot.src}
                        type="button"
                        onClick={() => setLightboxIdx(idx)}
                        className="group cursor-pointer border border-white/15 bg-[#0b0d14] p-0 text-left transition-colors hover:border-white/50"
                      >
                        <div className="aspect-[16/10] w-full overflow-hidden border-b border-white/10 bg-black">
                          <img
                            src={shot.src}
                            alt={`${site.name} - ${shot.title}`}
                            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 px-3 py-2 text-[10px]">
                          <span className="truncate text-white/80">{shot.title}</span>
                          <span className="shrink-0 text-[9px] text-white/45 group-hover:text-white">
                            [VIEW]
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Permanent Comments Archive */}
              <div className="flex flex-col gap-3 border-t border-white/12 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[9.5px] tracking-[0.18em] uppercase">
                  <span className="text-white/75">
                    COMMENTS ({comments.length || site.commentCount || 0})
                  </span>
                  <span style={{ color: theme.accentLight }}>
                    IMMUTABLE ARCHIVE · NEVER DELETED
                    {preservedDeleted > 0 ? ` · ${preservedDeleted} PRESERVED` : ""}
                  </span>
                </div>

                {commentsLoading ? (
                  <p className="text-[11px] text-white/45">&gt; Loading comments archive...</p>
                ) : comments.length > 0 ? (
                  <div className="flex flex-col divide-y divide-white/[0.08] border border-white/12 bg-[#0b0d14]">
                    {comments.slice(0, 50).map((c) => (
                      <div key={c.external_id} className="px-4 py-3 text-[11.5px]">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                          <span className="font-semibold" style={{ color: theme.accentLight }}>
                            {c.username}
                          </span>
                          <div className="flex items-center gap-2">
                            {c.deleted_upstream ? (
                              <span className="border border-[#e8c547]/50 bg-[#e8c547]/15 px-1.5 py-0.5 text-[8.5px] tracking-[0.12em] text-[#e8c547] uppercase">
                                DELETED UPSTREAM · PRESERVED
                              </span>
                            ) : null}
                            <span className="text-white/40">{formatShortDate(c.created_at)}</span>
                          </div>
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-white/75">
                          {c.message}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="border border-white/12 bg-[#0b0d14] px-4 py-3 text-[11px] text-white/45">
                    &gt; No comments archived for {site.name} yet.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Retro XP Taskbar */}
      <div className="relative z-20 flex shrink-0 items-center justify-between gap-2 border-t border-white/20 bg-[#0b0e18]/95 px-2.5 py-1.5 text-[10px]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer border border-white/30 bg-[#14532d] px-2.5 py-0.5 font-bold tracking-[0.1em] text-white uppercase transition-colors hover:bg-[#166534]"
          >
            [N] START
          </button>
          <span
            className="inline-flex items-center gap-1.5 border px-2.5 py-0.5 font-semibold text-white"
            style={{
              borderColor: theme.accent,
              background: theme.softBg,
            }}
          >
            <span
              className="inline-block h-2 w-2"
              style={{ background: theme.accent }}
              aria-hidden="true"
            />
            <span>{site.name}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMusic}
            className="cursor-pointer border border-white/20 bg-black/40 px-2 py-0.5 text-[9.5px] text-white/75 uppercase hover:border-white hover:text-white"
          >
            {musicOn ? "[♪ BGM:ON]" : "[× BGM]"}
          </button>
          <span className="border border-white/15 bg-black/50 px-2 py-0.5 text-white/70 tabular-nums">
            {clock}
          </span>
        </div>
      </div>

      {/* Screenshot Lightbox */}
      {lightboxIdx !== null && screenshots[lightboxIdx] ? (
        <div
          className="site-gallery-modal"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxIdx(null)}
        >
          <div className="site-gallery-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="site-gallery-modal-bar">
              <div className="flex items-center gap-2 font-mono">
                <span className="site-gallery-modal-title">
                  0{lightboxIdx + 1} // {screenshots[lightboxIdx].title}
                </span>
                <span className="site-gallery-modal-site">· {site.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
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
