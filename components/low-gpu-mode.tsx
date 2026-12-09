"use client";

import { useEffect } from "react";
import { isSoftwareRendering } from "@/lib/low-gpu";

/** Flags the page so CSS can drop blur and motion when there is no GPU. */
export function LowGpuMode() {
  useEffect(() => {
    document.documentElement.toggleAttribute("data-low-gpu", isSoftwareRendering());
  }, []);
  return null;
}
