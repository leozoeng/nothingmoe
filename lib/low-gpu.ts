"use client";

let cached: boolean | undefined;

/**
 * True when the browser draws without the GPU (hardware acceleration off).
 * `?lowgpu=1` or `?lowgpu=0` forces it either way for testing.
 */
export function isSoftwareRendering(): boolean {
  if (typeof window === "undefined") return false;
  if (cached !== undefined) return cached;

  const forced = new URLSearchParams(window.location.search).get("lowgpu");
  if (forced === "1" || forced === "0") {
    cached = forced === "1";
    return cached;
  }

  // browsers refuse this context when WebGL would run in software
  const gl = document
    .createElement("canvas")
    .getContext("webgl", { failIfMajorPerformanceCaveat: true });
  cached = !gl;
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return cached;
}
