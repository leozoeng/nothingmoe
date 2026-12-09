"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function SiteHeader() {
  const pathname = usePathname();
  if (pathname === "/") return null;

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/?view=arena" className="site-header-brand group">
          <span className="inline-flex h-6 items-center border border-white/20 bg-[#080808] px-1.5 font-mono text-[11px] font-bold tracking-[0.06em] text-chrome transition-colors group-hover:border-white/45 group-hover:bg-white group-hover:text-black">
            N
          </span>
          <span className="font-mono text-[12px] font-semibold tracking-[0.08em] text-chrome uppercase">
            nothingmoe.com
          </span>
        </Link>
        <Link
          href="/"
          className="border border-white/15 bg-[#080808] px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] text-muted uppercase transition-colors hover:border-white/40 hover:text-chrome"
        >
          [&lt;- DESK VIEW]
        </Link>
      </div>
    </header>
  );
}
