"use client";

import { useEffect, useState } from "react";
import { needsHomeScreenForFullscreen } from "@/lib/fullscreen";
import { AsciiPhone } from "./ascii-phone";

/** Covers the desktop on a phone held upright (see `.crt-rotate` in CSS). */
export function RotatePrompt() {
  const [iphone, setIphone] = useState(false);
  useEffect(() => setIphone(needsHomeScreenForFullscreen()), []);

  return (
    <div
      className="crt-rotate flex-col items-center justify-center gap-5 bg-white p-6 text-center font-mono text-black"
      onClick={(e) => e.stopPropagation()}
    >
      <AsciiPhone />
      <h2 className="m-0 max-w-[260px] text-[11px] font-normal leading-relaxed text-black/55">
        Turn your phone sideways
      </h2>
      <p className="-mt-5 mb-0 max-w-[260px] text-[11px] leading-relaxed text-black/55">
        The NothingMoe desktop needs a wide screen.
      </p>
      {iphone ? (
        <p className="m-0 max-w-[260px] text-[10px] leading-relaxed text-black/40">
          For full screen: tap Share, then Add to Home Screen.
        </p>
      ) : null}
    </div>
  );
}
