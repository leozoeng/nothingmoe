"use client";

import { useEffect, useState } from "react";
import { canGoFullscreen, enterFullscreen } from "@/lib/fullscreen";

/** Tray button to get back into full screen; only on phones that allow it. */
export function FullscreenButton() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const update = () => setShow(canGoFullscreen() && !document.fullscreenElement);
    update();
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  if (!show) return null;

  return (
    <button
      type="button"
      onClick={enterFullscreen}
      aria-label="Full screen"
      className="flex h-6 w-7 items-center justify-center rounded-[2px] border-0 bg-transparent text-white/85 hover:bg-white/15"
    >
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
        <path
          d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}
