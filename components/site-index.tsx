"use client";

import { useState } from "react";
import Link from "next/link";
import type { Site } from "@/lib/sites";
import type { SiteHealth } from "@/lib/site-health";
import { AsciiIcon } from "./ascii-icon";
import { Reveal } from "./reveal";

function SiteRow({
  site,
  index,
  open,
  onToggle,
  health,
}: {
  site: Site;
  index: number;
  open: boolean;
  onToggle: () => void;
  health?: SiteHealth;
}) {
  const rank = index + 1;
  const first = rank === 1;
  const second = rank === 2;
  const third = rank === 3;

  const rowTierClass = first
    ? "rank-row-first"
    : second
      ? "rank-row-second"
      : third
        ? "rank-row-third"
        : "";

  const numTierClass = first
    ? "rank-num-gold"
    : second
      ? "rank-num-silver"
      : third
        ? "rank-num-bronze"
        : "text-muted";

  return (
    <div
      className={`rank-row border-t border-white/[0.08] first:border-t-0 ${rowTierClass} ${
        open ? "is-open" : ""
      }`}
    >
      <div
        onClick={onToggle}
        className="relative flex w-full cursor-pointer items-stretch text-left select-none"
      >
        <span className="pointer-events-none absolute inset-0 rank-spotlight" aria-hidden="true" />

        <span
          className={`rank-num flex w-12 shrink-0 items-center justify-center border-r border-white/[0.08] font-mono text-[11px] font-bold tracking-[0.06em] tabular-nums sm:w-14 ${numTierClass}`}
        >
          #{String(rank).padStart(2, "0")}
        </span>

        <div className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 sm:px-3.5">
          <Link
            href={`/site/${site.slug}`}
            onClick={(event) => event.stopPropagation()}
            className="group/site flex min-w-0 flex-1 items-center gap-3"
          >
            <AsciiIcon
              src={site.icon}
              label={site.name}
              size="sm"
              gold={first}
              className="transition-colors group-hover/site:border-white/40"
            />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="truncate font-mono text-[13px] font-semibold tracking-[-0.01em] text-chrome transition-colors group-hover/site:underline underline-offset-4">
                  {site.name}
                </span>
                {first ? (
                  <span className="font-mono text-[9px] font-semibold tracking-[0.12em] text-[#e8c547] uppercase">
                    [★ TOP]
                  </span>
                ) : null}
                {health ? (
                  <span
                    className={`site-row-health-badge site-row-health-${health.status}`}
                    title={health.message || (health.latencyMs ? `${health.latencyMs}ms latency` : "")}
                  >
                    <span className="site-row-health-dot" aria-hidden="true" />
                    <span className="site-row-health-label">
                      {health.status === "operational"
                        ? health.latencyMs
                          ? `${health.latencyMs}ms`
                          : "ONLINE"
                        : "DEGRADED"}
                    </span>
                  </span>
                ) : null}
              </span>
              <span className="mt-0.5 block truncate font-mono text-[10px] tracking-[0.04em] text-muted">
                &gt; {site.domain}
              </span>
            </span>
          </Link>

          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? `Collapse ${site.name} description` : `Expand ${site.name} description`}
            onClick={(event) => {
              event.stopPropagation();
              onToggle();
            }}
            className="flex h-7 w-8 shrink-0 items-center justify-center border border-white/10 bg-[#050505] font-mono text-[11px] text-muted transition-colors hover:border-white/30 hover:text-chrome"
          >
            {open ? "[-]" : "[+]"}
          </button>
        </div>
      </div>

      <div className={`fold ${open ? "open" : ""}`}>
        <div className="fold-inner" inert={open ? undefined : true}>
          <div className="flex flex-col gap-2.5 border-t border-white/[0.06] bg-[#040404] px-3.5 py-3 pl-14 sm:flex-row sm:items-center sm:justify-between sm:pl-[68px]">
            <p className="font-mono text-[11px] leading-relaxed text-muted">
              <span className="mr-1.5 text-white/25">└─</span>
              {site.line}
            </p>
            <Link
              href={`/site/${site.slug}`}
              className="shrink-0 self-start border border-white/15 bg-[#080808] px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-chrome uppercase transition-colors hover:border-white/45 hover:bg-white hover:text-black sm:self-auto"
            >
              [DOSSIER -&gt;]
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SiteIndex({
  initialSites,
  healthMap = {},
}: {
  initialSites: Site[];
  healthMap?: Record<string, SiteHealth>;
}) {
  const items = initialSites;
  const [openId, setOpenId] = useState<string | null>(null);

  const toggleOpen = (domain: string) => {
    setOpenId((current) => (current === domain ? null : domain));
  };

  return (
    <section id="sites" className="relative z-10 px-4 pb-12 sm:px-8">
      <div className="mx-auto max-w-2xl">
        <Reveal>
          <div className="arena-board overflow-hidden">
            <div className="arena-header flex items-center justify-between gap-2 px-3 py-2.5 sm:px-3.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-[#e8c547]" aria-hidden="true">
                  [★]
                </span>
                <h2 className="font-mono text-[11px] font-semibold tracking-[0.22em] text-chrome uppercase">
                  ANIME STREAMING
                </h2>
              </div>
              <span className="font-mono text-[9px] font-medium tracking-[0.18em] text-muted uppercase tabular-nums">
                ARENA // {String(items.length).padStart(2, "0")} CONTENDERS
              </span>
            </div>

            <div className="flex items-center border-b border-white/[0.08] bg-[#070707] font-mono text-[9px] tracking-[0.18em] text-white/35 uppercase">
              <span className="w-12 shrink-0 border-r border-white/[0.06] py-1.5 text-center sm:w-14">
                RNK
              </span>
              <span className="flex-1 px-3 py-1.5 sm:px-3.5">CONTENDER // STATUS</span>
              <span className="px-3 py-1.5 sm:px-3.5">INFO</span>
            </div>

            {items.map((site, index) => (
              <SiteRow
                key={site.domain}
                site={site}
                index={index}
                open={openId === site.domain}
                onToggle={() => toggleOpen(site.domain)}
                health={healthMap[site.slug]}
              />
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
