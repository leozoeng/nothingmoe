"use client";

import Link from "next/link";
import { type Site, getDomainAge } from "@/lib/sites";
import type { SiteHealth } from "@/lib/site-health";
import { AsciiIcon } from "./ascii-icon";
import { SiteGallery } from "./site-gallery";

function ActionChip({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="ascii-btn ascii-btn-primary"
    >
      <span>[{label} ↗]</span>
    </a>
  );
}

export function SiteDetail({
  site,
  health,
  rank,
  totalSites,
}: {
  site: Site;
  health?: SiteHealth;
  rank?: number;
  totalSites?: number;
}) {
  const domainAge = getDomainAge(site.registeredDate);
  const isFirst = rank === 1;
  const isSecond = rank === 2;
  const isThird = rank === 3;

  const tierClass = isFirst
    ? "dossier-tier-first"
    : isSecond
      ? "dossier-tier-second"
      : isThird
        ? "dossier-tier-third"
        : "";

  const rankTextClass = isFirst
    ? "rank-num-gold"
    : isSecond
      ? "rank-num-silver"
      : isThird
        ? "rank-num-bronze"
        : "text-chrome";

  const infoItems = [
    {
      label: "DOMAIN AGE",
      value: domainAge ? domainAge.age : `Est. ${site.started}`,
      sub: domainAge ? domainAge.date : site.domain,
    },
    {
      label: "STATUS",
      value: health?.status === "degraded" ? "▲ Degraded" : "● Operational",
      sub:
        health?.status === "degraded"
          ? health.message || "Origin unreachable"
          : health?.latencyMs
            ? `${health.latencyMs}ms response`
            : "Responding normally",
      valueClass:
        health?.status === "degraded"
          ? "site-spec-health-degraded"
          : "site-spec-health-operational",
    },
  ];

  return (
    <div className="site-page">
      <div className="site-page-shell">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3 font-mono text-[10px] tracking-[0.16em] uppercase">
          <Link
            href="/?view=arena"
            className="text-muted transition-colors hover:text-chrome"
          >
            [&lt;- BACK TO ARENA]
          </Link>
          {rank ? (
            <div className="flex items-center gap-2">
              <span className="text-white/35">ARENA RANK</span>
              <span className={`font-bold tabular-nums ${rankTextClass}`}>
                #{String(rank).padStart(2, "0")}
                {totalSites ? ` / ${String(totalSites).padStart(2, "0")}` : ""}
              </span>
            </div>
          ) : null}
        </div>

        <section className={`dossier-hero ${tierClass}`}>
          <div className="grid gap-6 p-6 sm:p-8 md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center">
            <AsciiIcon
              src={site.icon}
              label={site.name}
              size="lg"
              gold={isFirst}
            />

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-mono text-2xl font-bold tracking-[-0.03em] text-chrome sm:text-4xl">
                  {site.name}
                </h1>
                {isFirst ? (
                  <span className="border border-[#e8c547]/45 bg-[#e8c547]/10 px-2 py-0.5 font-mono text-[9px] font-semibold tracking-[0.14em] text-[#e8c547] uppercase">
                    ★ TOP RANKED
                  </span>
                ) : null}
              </div>

              <p className="mt-1.5 font-mono text-[12px] text-white/50">{site.domain}</p>

              <p className="mt-4 max-w-2xl font-mono text-[12.5px] leading-relaxed text-white/75">
                {site.line}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:flex-col md:items-stretch">
              <ActionChip href={site.href} label="OPEN SITE" />
              {site.discord ? (
                <a
                  href={site.discord}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="ascii-btn ascii-btn-discord"
                  title={`Join ${site.name} Discord`}
                >
                  <span>[DISCORD ↗]</span>
                </a>
              ) : null}
              {site.telegram ? (
                <a
                  href={site.telegram}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="ascii-btn ascii-btn-telegram"
                  title={`Join ${site.name} Telegram`}
                >
                  <span>[TELEGRAM ↗]</span>
                </a>
              ) : null}
            </div>
          </div>
        </section>

        <section className="mt-7" aria-label="Site details">
          <div className="grid grid-cols-1 border-l border-t border-white/12 sm:grid-cols-2">
            {infoItems.map((item) => (
              <div key={item.label} className="dossier-spec-cell">
                <span className="font-mono text-[9px] tracking-[0.2em] text-white/40 uppercase">
                  {item.label}
                </span>
                <p
                  className={`mt-2 font-mono text-[15px] font-semibold tracking-[-0.02em] text-chrome ${
                    item.valueClass ?? ""
                  }`}
                >
                  {item.value}
                </p>
                <p className="mt-1 font-mono text-[11px] leading-snug text-muted">
                  {item.sub}
                </p>
              </div>
            ))}
          </div>
        </section>

        <div className="mt-8">
          <SiteGallery slug={site.slug} name={site.name} />
        </div>
      </div>
    </div>
  );
}

export { ActionChip };
