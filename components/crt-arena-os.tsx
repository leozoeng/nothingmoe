"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { RankChangeEvent, UnifiedArenaSite } from "@/lib/everythingmoe";
import type { SiteHealth } from "@/lib/site-health";
import { getSiteWindowTheme } from "@/lib/site-themes";
import { AsciiSkyCanvas } from "./ascii-sky-canvas";
import { AsciiWaveform } from "./ascii-visualizer";
import { XpSiteWindow } from "./xp-site-window";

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

export function CrtArenaOs({
  sites,
  healthMap,
  rankHistory = [],
  musicOn,
  onToggleMusic,
  onZoomOut,
}: {
  sites: UnifiedArenaSite[];
  healthMap: Record<string, SiteHealth>;
  rankHistory?: RankChangeEvent[];
  musicOn: boolean;
  onToggleMusic: () => void;
  onZoomOut: () => void;
}) {
  const [query, setQuery] = useState("");
  const [openSiteSlug, setOpenSiteSlug] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [clock, setClock] = useState<string>("--:--:--");

  const filteredSites = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sites;
    return sites.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.domain.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q)
    );
  }, [sites, query]);

  const openSite = useMemo(
    () => (openSiteSlug ? sites.find((s) => s.slug === openSiteSlug) ?? null : null),
    [sites, openSiteSlug]
  );

  const openSiteRank = useMemo(() => {
    if (!openSite) return 1;
    const idx = sites.findIndex((s) => s.slug === openSite.slug);
    return openSite.emRank ?? (idx >= 0 ? idx + 1 : 1);
  }, [sites, openSite]);

  useEffect(() => {
    const updateClock = () => {
      setClock(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
    };
    updateClock();
    const id = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(id);
  }, []);

  const triggerManualSync = useCallback(async () => {
    if (syncing) return;
    setSyncing(true);
    setSyncStatus("SYNCING EVERYTHINGMOE...");
    try {
      const res = await fetch("/api/cron/sync-everythingmoe", { method: "POST" });
      const data = await res.json();
      if (data?.ok) {
        setSyncStatus(
          `SYNCED ${data.syncedSites} SITES · ${data.rankChanges} RANK CHANGES · ${data.totalComments} COMMENTS`
        );
        window.setTimeout(() => window.location.reload(), 900);
      } else {
        setSyncStatus(data?.error || "SYNC FAILED");
      }
    } catch {
      setSyncStatus("SYNC FAILED (OFFLINE)");
    } finally {
      setSyncing(false);
    }
  }, [syncing]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (e.key === "m" || e.key === "M") {
        onToggleMusic();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onToggleMusic]);

  return (
    <div className="crt-cursor relative flex h-full w-full flex-col overflow-hidden bg-[#050814] font-mono text-white">
      {/* Interactive ASCII Sky Canvas Background */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <AsciiSkyCanvas />
      </div>

      {/* Quiet Top Bar */}
      <div className="relative z-10 flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#050914]/75 px-4 py-2 text-[10px] tracking-[0.14em] uppercase backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <span className="bg-white px-1.5 py-0.5 font-bold text-black">NM-OS</span>
          <span className="hidden text-white/55 sm:inline">ANIME STREAMING</span>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <AsciiWaveform active={musicOn} />
          <span className="text-white/40 tabular-nums">{clock}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowLog((v) => !v)}
            className={`border px-2 py-0.5 text-[9.5px] tracking-[0.12em] uppercase transition-colors ${
              showLog
                ? "border-white bg-white font-bold text-black"
                : "border-white/15 bg-black/30 text-white/65 hover:border-white/45 hover:text-white"
            }`}
          >
            [RANK LOG{rankHistory.length > 0 ? `:${rankHistory.length}` : ""}]
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            aria-pressed={musicOn}
            className={`border px-2 py-0.5 text-[9.5px] tracking-[0.12em] uppercase transition-colors ${
              musicOn
                ? "border-[#e8c547]/60 bg-[#e8c547]/10 text-[#e8c547]"
                : "border-white/15 bg-black/30 text-white/55 hover:border-white/40 hover:text-white"
            }`}
          >
            {musicOn ? "[♪ BGM:ON]" : "[× BGM]"}
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            className="border border-white/25 bg-black/30 px-2 py-0.5 text-[9.5px] tracking-[0.12em] text-white uppercase transition-colors hover:border-white hover:bg-white hover:text-black"
          >
            [ESC: OUT]
          </button>
        </div>
      </div>

      {/* Main Scrollable Content Floating Over the Interactive ASCII Sky */}
      <div className="crt-pane-scroll relative z-10 min-h-0 flex-1 overflow-y-auto px-6 py-8 sm:px-10 sm:py-10">
        {showLog ? (
          <div className="mx-auto flex max-w-2xl flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
              <div>
                <h2 className="text-lg font-bold tracking-[0.04em] text-white">
                  Rank Change Log
                </h2>
                <p className="mt-1 text-[11px] text-white/55">
                  Auto-syncs every 6 hours · tracks rank changes &amp; preserves all comments
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={triggerManualSync}
                  disabled={syncing}
                  className="ascii-btn ascii-btn-primary disabled:opacity-50"
                >
                  {syncing ? "[SYNCING...]" : "[SYNC NOW]"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowLog(false)}
                  className="ascii-btn"
                >
                  [CLOSE]
                </button>
              </div>
            </div>

            {syncStatus ? (
              <div className="border border-[#e8c547]/50 bg-black/70 px-3.5 py-2 text-[10.5px] tracking-[0.12em] text-[#e8c547] uppercase">
                &gt; {syncStatus}
              </div>
            ) : null}

            {rankHistory.length > 0 ? (
              <div className="divide-y divide-white/10 border border-white/15 bg-[#050814]/80 backdrop-blur-sm">
                {rankHistory.slice(0, 60).map((ev, i) => (
                  <div
                    key={`${ev.site_slug}-${ev.recorded_at}-${i}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[11px]"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-12 font-bold tabular-nums ${
                          ev.event_type === "added"
                            ? "text-[#e8c547]"
                            : ev.event_type === "removed"
                              ? "text-[#f87171]"
                              : ev.delta > 0
                                ? "text-[#34d399]"
                                : "text-[#f87171]"
                        }`}
                      >
                        {ev.event_type === "added"
                          ? "NEW"
                          : ev.event_type === "removed"
                            ? "DROP"
                            : ev.delta > 0
                              ? `▲ +${ev.delta}`
                              : `▼ ${ev.delta}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowLog(false);
                          setOpenSiteSlug(ev.site_slug);
                        }}
                        className="border-0 bg-transparent p-0 font-mono text-[11.5px] font-semibold text-white hover:underline"
                      >
                        {ev.site_name}
                      </button>
                      <span className="text-white/45 tabular-nums">
                        {ev.old_rank ? `#${ev.old_rank}` : "—"} →{" "}
                        {ev.new_rank ? `#${ev.new_rank}` : "removed"}
                      </span>
                    </div>
                    <span className="text-[10px] text-white/40">
                      {formatShortDate(ev.recorded_at)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="border border-white/15 bg-[#050814]/75 p-5 text-[11.5px] leading-relaxed text-white/65 backdrop-blur-sm">
                &gt; Baseline snapshot saved for all {sites.length} sites. Future rank movements,
                new entries, and removals on everythingmoe.com will appear here automatically.
              </div>
            )}
          </div>
        ) : (
          <div className="mx-auto flex max-w-2xl flex-col gap-8">
            {/* ascii-sky Style Editorial Header */}
            <header className="pt-2">
              <h1 className="text-2xl font-bold tracking-[-0.03em] text-white sm:text-3xl">
                NothingMoe.com
              </h1>
              <p className="mt-3 max-w-xl text-[13px] leading-[1.7] text-white/75">
                The uncensored anime streaming index drawn over a live ASCII sky. Move the pointer
                to stir the air, click to send a gust. Select any site below to open its themed
                window with notes, mirrors, and permanent community comments — nothing here is ever
                deleted.
              </p>
            </header>

            {/* Filter + Clean Ranked Site List */}
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[10px] tracking-[0.2em] text-white/50 uppercase">
                  ANIME STREAMING · {String(filteredSites.length).padStart(2, "0")} SITES
                </span>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="> filter sites..."
                  aria-label="Filter anime streaming sites"
                  className="w-full border border-white/15 bg-[#050914]/75 px-3 py-1.5 font-mono text-[11px] text-white placeholder:text-white/35 backdrop-blur-sm focus:border-white/45 focus:outline-none sm:w-56"
                />
              </div>

              <div className="divide-y divide-white/[0.08] border border-white/15 bg-[#050914]/65 backdrop-blur-[2px]">
                {filteredSites.map((site, idx) => {
                  const r = site.emRank ?? idx + 1;
                  const siteTheme = getSiteWindowTheme(site.slug, site.name);
                  const h = healthMap[site.slug];

                  return (
                    <button
                      key={site.slug}
                      type="button"
                      onClick={() => setOpenSiteSlug(site.slug)}
                      className="group flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.07]"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span
                          className={`w-7 shrink-0 text-[11px] font-bold tabular-nums ${
                            r === 1
                              ? "text-[#e8c547]"
                              : r === 2
                                ? "text-[#e4e4e7]"
                                : r === 3
                                  ? "text-[#d99b66]"
                                  : "text-white/40"
                          }`}
                        >
                          #{String(r).padStart(2, "0")}
                        </span>
                        <span
                          className="h-2.5 w-2.5 shrink-0 border border-white/25"
                          style={{ background: siteTheme.accent }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-[13px] font-semibold text-white group-hover:underline underline-offset-4">
                          {site.name}
                        </span>
                        {site.isNew ? (
                          <span className="shrink-0 border border-[#e8c547]/50 bg-[#e8c547]/10 px-1.5 py-0.5 text-[8px] font-semibold text-[#e8c547]">
                            NEW
                          </span>
                        ) : null}
                        <span className="hidden truncate text-[10.5px] text-white/35 sm:inline">
                          {site.domain}
                        </span>
                      </span>

                      <span className="flex shrink-0 items-center gap-3 text-[10px] tabular-nums">
                        {site.rankDelta && site.rankDelta !== 0 ? (
                          <span
                            className={
                              site.rankDelta > 0 ? "text-[#34d399]" : "text-[#f87171]"
                            }
                          >
                            {site.rankDelta > 0
                              ? `▲${site.rankDelta}`
                              : `▼${Math.abs(site.rankDelta)}`}
                          </span>
                        ) : null}
                        {site.commentCount ? (
                          <span className="hidden text-white/40 sm:inline">
                            [{site.commentCount}]
                          </span>
                        ) : null}
                        <span
                          className={`h-1.5 w-1.5 ${
                            h?.status === "degraded" ? "bg-[#f87171]" : "bg-[#34d399]"
                          }`}
                          title={h?.latencyMs ? `${h.latencyMs}ms` : "listed"}
                        />
                        <span className="text-[9.5px] text-white/40 group-hover:text-white">
                          [OPEN]
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Fullscreen CRT Desktop + Site-Themed Retro XP Window */}
      {openSite ? (
        <XpSiteWindow
          site={openSite}
          rank={openSiteRank}
          health={healthMap[openSite.slug]}
          musicOn={musicOn}
          onToggleMusic={onToggleMusic}
          onClose={() => setOpenSiteSlug(null)}
        />
      ) : null}
    </div>
  );
}
