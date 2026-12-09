"use client";

import { useRef, useState } from "react";
import { AsciiIcon } from "./ascii-icon";

const LINES = ["still nothing.", "you held it. nothing changed.", "ok that was something.", "n."];

const ASCII_BANNER = [
  "███╗   ██╗ ██████╗ ████████╗██╗  ██╗██╗███╗   ██╗ ██████╗ ███╗   ███╗ ██████╗ ███████╗",
  "████╗  ██║██╔═══██╗╚══██╔══╝██║  ██║██║████╗  ██║██╔════╝ ████╗ ████║██╔═══██╗██╔════╝",
  "██╔██╗ ██║██║   ██║   ██║   ███████║██║██╔██╗ ██║██║  ███╗██╔████╔██║██║   ██║█████╗  ",
  "██║╚██╗██║██║   ██║   ██║   ██╔══██║██║██║╚██╗██║██║   ██║██║╚██╔╝██║██║   ██║██╔══╝  ",
  "██║ ╚████║╚██████╔╝   ██║   ██║  ██║██║██║ ╚████║╚██████╔╝██║ ╚═╝ ██║╚██████╔╝███████╗",
  "╚═╝  ╚═══╝ ╚═════╝    ╚═╝   ╚═╝  ╚═╝╚═╝╚═╝  ╚═══╝ ╚═════╝ ╚═╝     ╚═╝ ╚═════╝ ╚══════╝",
].join("\n");

export function Hero() {
  const hold = useRef<number | null>(null);
  const [holding, setHolding] = useState(false);
  const [egg, setEgg] = useState(false);
  const [line, setLine] = useState(LINES[0]);

  const triggerEgg = () => {
    setLine(LINES[Math.floor(Math.random() * LINES.length)]);
    setEgg(true);
    setHolding(false);
    window.setTimeout(() => setEgg(false), 2600);
  };

  const startHold = () => {
    if (egg) return;
    if (hold.current) window.clearTimeout(hold.current);
    setHolding(true);
    hold.current = window.setTimeout(() => {
      hold.current = null;
      triggerEgg();
    }, 520);
  };

  const endHold = () => {
    setHolding(false);
    if (hold.current) {
      window.clearTimeout(hold.current);
      hold.current = null;
    }
  };

  return (
    <section className="relative z-10 px-4 pb-10 pt-24 text-center sm:px-8 sm:pb-12 sm:pt-28">
      <button
        type="button"
        aria-label="NothingMoe mark"
        onPointerDown={startHold}
        onPointerUp={endHold}
        onPointerLeave={endHold}
        onPointerCancel={endHold}
        className={`rise relative mx-auto inline-flex cursor-pointer border-0 bg-transparent p-0 ${
          holding ? "mark-holding" : ""
        } ${egg ? "mark-egg" : ""}`}
      >
        <AsciiIcon src="/mark.png" label="NM" size="md" />
        {egg ? (
          <span className="egg-sparkle pointer-events-none absolute -right-2 -top-2 font-mono text-[11px] text-[#e8c547]">
            [*]
          </span>
        ) : null}
      </button>

      {egg ? (
        <p className="egg-line mt-3 font-mono text-[11px] tracking-[0.18em] text-[#e8c547] uppercase">
          &gt; {line}
        </p>
      ) : null}

      <div className="rise mx-auto mt-6 flex justify-center overflow-x-auto" style={{ animationDelay: "0.1s" }}>
        <h1 className="sr-only">NothingMoe</h1>
        <pre
          aria-hidden="true"
          className="hero-ascii m-0 font-mono text-[clamp(4.4px,1.12vw,11px)] leading-[1.08] tracking-normal text-chrome select-none"
        >
          {ASCII_BANNER}
        </pre>
      </div>

      <p
        className="rise mt-5 font-mono text-[10px] tracking-[0.26em] text-muted uppercase sm:text-[11px]"
        style={{ animationDelay: "0.22s" }}
      >
        ── // NOTHING HERE IS DOG SHIT // ──
      </p>
      <p
        className="rise mx-auto mt-3 max-w-lg font-mono text-[12px] leading-relaxed text-muted/85"
        style={{ animationDelay: "0.34s" }}
      >
        &gt; that shady corner of the internet where the UI actually feels good.
      </p>
    </section>
  );
}
