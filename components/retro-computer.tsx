"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { EmAnimeSite, RankChangeEvent, UnifiedArenaSite } from "@/lib/everythingmoe";
import type { SiteHealth } from "@/lib/site-health";
import {
  getSharedAudioContext,
  playClick,
  playPowerOff,
  playPowerOn,
  playStartupChime,
  playUsbChime,
} from "@/lib/crt-sound";
import { AsciiBouncer } from "./ascii-visualizer";
import { AsciiSkyCanvas } from "./ascii-sky-canvas";
import { CrtDesktopOs } from "./crt-desktop-os";

const BGM_SRC = "/audio/bgm.mp3";
const BGM_VOLUME = 0.34;
const CRT_RAMP = " .:-=+*#%@";

function useCrtAsciiMark(src: string, cols = 42, rows = 20) {
  const [art, setArt] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = cols;
        canvas.height = rows;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;

        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, cols, rows);
        ctx.drawImage(img, 0, 0, cols, rows);

        const { data } = ctx.getImageData(0, 0, cols, rows);
        const lums = new Float32Array(cols * rows);
        let minL = 255;
        let maxL = 0;

        for (let i = 0; i < cols * rows; i++) {
          const o = i * 4;
          const alpha = data[o + 3] / 255;
          const lum = (0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2]) * alpha;
          lums[i] = lum;
          if (lum < minL) minL = lum;
          if (lum > maxL) maxL = lum;
        }

        const range = maxL - minL;
        const lines: string[] = [];
        for (let y = 0; y < rows; y++) {
          let line = "";
          for (let x = 0; x < cols; x++) {
            const lum = lums[y * cols + x];
            const norm = range > 12 ? (lum - minL) / range : lum / 255;
            const boosted = Math.pow(Math.max(0, Math.min(1, norm)), 0.85);
            const idx = Math.min(CRT_RAMP.length - 1, Math.round(boosted * (CRT_RAMP.length - 1)));
            line += CRT_RAMP[idx];
          }
          lines.push(line);
        }
        setArt(lines.join("\n"));
      } catch {
        // ignore canvas errors
      }
    };
    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [src, cols, rows]);

  return art;
}

export function RetroComputer({
  sites,
  graveyardSites = [],
  healthMap,
  rankHistory = [],
  initialOpen = false,
}: {
  sites: UnifiedArenaSite[];
  graveyardSites?: EmAnimeSite[];
  healthMap: Record<string, SiteHealth>;
  rankHistory?: RankChangeEvent[];
  initialOpen?: boolean;
}) {
  const [zoomed, setZoomed] = useState(initialOpen);
  const [zoomLayerVisible, setZoomLayerVisible] = useState(initialOpen);
  const [booting, setBooting] = useState(false);
  const [hasBootedOnce, setHasBootedOnce] = useState(initialOpen);
  const [jstSkyTheme, setJstSkyTheme] = useState<"light" | "sunset" | "dark">("light");
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const zoomTimerRef = useRef<number | null>(null);
  const bootTimerRef = useRef<number | null>(null);
  const [powered, setPowered] = useState(true);
  const [powerFlash, setPowerFlash] = useState(false);
  const [screenMode, setScreenMode] = useState<0 | 1 | 2>(0);
  const [headphonesIn, setHeadphonesIn] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const [musicVolume, setMusicVolume] = useState(BGM_VOLUME);
  const [osd, setOsd] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const filterRef = useRef<BiquadFilterNode | null>(null);
  const sourceWiredRef = useRef(false);
  const osdTimerRef = useRef<number | null>(null);

  const crtArt = useCrtAsciiMark("/mark.png", 44, 20);

  const showOsd = useCallback((message: string) => {
    setOsd(message);
    if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
    osdTimerRef.current = window.setTimeout(() => setOsd(null), 1900);
  }, []);

  useEffect(() => {
    const el = new Audio(BGM_SRC);
    el.loop = true;
    el.volume = BGM_VOLUME;
    el.preload = "auto";
    audioRef.current = el;

    return () => {
      el.pause();
      audioRef.current = null;
      if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
      if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);
      if (bootTimerRef.current) window.clearTimeout(bootTimerRef.current);
    };
  }, []);

  const ensureAudioGraph = useCallback(() => {
    const el = audioRef.current;
    if (!el || sourceWiredRef.current) return;
    const ctx = getSharedAudioContext();
    if (!ctx) return;
    try {
      const src = ctx.createMediaElementSource(el);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1450;
      filter.Q.value = 0.7;
      src.connect(filter);
      filter.connect(ctx.destination);
      filterRef.current = filter;
      sourceWiredRef.current = true;
    } catch {
      // fallback to direct audio output
    }
  }, []);

  useEffect(() => {
    const filter = filterRef.current;
    if (!filter) return;
    if (headphonesIn) {
      filter.type = "allpass";
    } else {
      filter.type = "bandpass";
      filter.frequency.value = 1450;
      filter.Q.value = 0.7;
    }
  }, [headphonesIn]);

  const toggleMusic = useCallback(async () => {
    playClick();
    const el = audioRef.current;
    if (!el) return;

    if (musicOn) {
      el.pause();
      setMusicOn(false);
      showOsd("BGM: OFF");
      return;
    }
    ensureAudioGraph();
    try {
      await el.play();
      setMusicOn(true);
      showOsd(headphonesIn ? "BGM: ON // PHONES" : "BGM: ON // SPEAKER");
    } catch {
      setMusicOn(false);
    }
  }, [musicOn, headphonesIn, ensureAudioGraph, showOsd]);

  const handleVolumeChange = useCallback(
    (vol: number) => {
      const clamped = Math.max(0, Math.min(1, vol));
      setMusicVolume(clamped);
      if (audioRef.current) {
        audioRef.current.volume = clamped;
      }
      if (clamped === 0 && musicOn) {
        audioRef.current?.pause();
        setMusicOn(false);
      } else if (clamped > 0 && !musicOn && audioRef.current) {
        ensureAudioGraph();
        audioRef.current.play().then(() => setMusicOn(true)).catch(() => {});
      }
    },
    [musicOn, ensureAudioGraph]
  );

  const triggerPowerToggle = useCallback(() => {
    if (powered) {
      playPowerOff();
      setPowerFlash(true);
      setPowered(false);
      if (zoomed) setZoomed(false);
      window.setTimeout(() => setPowerFlash(false), 380);
    } else {
      playPowerOn();
      setPowered(true);
      showOsd("POWER: ON");
    }
  }, [powered, zoomed, showOsd]);

  const toggleHeadphones = useCallback(() => {
    playClick();
    setHeadphonesIn((prev) => {
      const next = !prev;
      showOsd(next ? "AUDIO: HEADPHONES" : "AUDIO: CRT SPEAKER");
      return next;
    });
  }, [showOsd]);

  const mountUsbDrive = useCallback(() => {
    if (!powered) {
      playPowerOn();
      setPowered(true);
    }
    playUsbChime();
    setScreenMode(2);
    showOsd("MOUNTED /DEV/USB0");
  }, [powered, showOsd]);

  const finishBoot = useCallback(() => {
    if (bootTimerRef.current) window.clearTimeout(bootTimerRef.current);
    setBooting(false);
    setHasBootedOnce(true);
    playStartupChime();
  }, []);

  const zoomIn = useCallback(() => {
    playClick();
    if (!powered) {
      playPowerOn();
      setPowered(true);
    }
    if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);
    if (bootTimerRef.current) window.clearTimeout(bootTimerRef.current);

    setZoomed(true);
    if (!hasBootedOnce) {
      setBooting(true);
    }

    // Overlap crossfade cleanly over the solid zooming rig (zero white flash)
    zoomTimerRef.current = window.setTimeout(() => {
      setZoomLayerVisible(true);
    }, 140);

    if (!hasBootedOnce) {
      bootTimerRef.current = window.setTimeout(() => {
        finishBoot();
      }, 1550);
    }

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("view", "arena");
      window.history.replaceState({}, "", url.toString());
    }
  }, [powered, hasBootedOnce, finishBoot]);

  const zoomOut = useCallback(() => {
    playClick();
    if (zoomTimerRef.current) window.clearTimeout(zoomTimerRef.current);
    if (bootTimerRef.current) window.clearTimeout(bootTimerRef.current);
    setBooting(false);
    setZoomLayerVisible(false);
    zoomTimerRef.current = window.setTimeout(() => {
      setZoomed(false);
    }, 340);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("view");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!zoomed && e.key === "Enter") {
        zoomIn();
      } else if (zoomed && e.key === "Escape") {
        zoomOut();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [zoomed, zoomIn, zoomOut]);

  const cycleMode = () => {
    playClick();
    if (!powered) {
      playPowerOn();
      setPowered(true);
      return;
    }
    if (zoomed) {
      zoomOut();
      return;
    }
    setScreenMode((prev) => {
      const next = ((prev + 1) % 3) as 0 | 1 | 2;
      const labels = ["MODE: ASCII MARK", "MODE: TOP-3 TICKER", "MODE: [NM] BOUNCER"];
      showOsd(labels[next]);
      return next;
    });
  };

  useEffect(() => {
    const updateSky = () => {
      const hourStr = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Tokyo",
        hour: "2-digit",
        hour12: false,
      }).format(new Date());
      const h = Number(hourStr) % 24;
      if (h >= 6 && h < 17) setJstSkyTheme("light");
      else if (h >= 17 && h < 20) setJstSkyTheme("sunset");
      else setJstSkyTheme("dark");
    };
    updateSky();
    const id = window.setInterval(updateSky, 60000);
    return () => window.clearInterval(id);
  }, []);

  const handleStageMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (zoomed) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      setTilt({ rx: -ny * 4.5, ry: nx * 5.5 });
    },
    [zoomed]
  );

  const resetTilt = useCallback(() => {
    setTilt({ rx: 0, ry: 0 });
  }, []);

  return (
    <div
      className="crt-stage crt-finish-ceramic"
      onPointerMove={handleStageMove}
      onPointerLeave={resetTilt}
    >
      <div className="crt-desk-horizon" aria-hidden="true" />


      {/* Rigid Desktop Computer: pushes straight toward the camera on zoom-in */}
      <div className={`crt-rig ${zoomed ? "is-camera-zoomed" : ""}`}>
        <div
          className="crt-tilt-inner"
          style={
            !zoomed
              ? { transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)` }
              : undefined
          }
        >
        <div className="crt-chassis">
          {/* Brushed Silver Bezel + Pitch-Black CRT Screen */}
          <div className="crt-bezel-outer">
            <div className="crt-bezel-inner">
              <div className="crt-screen">
                <div className="crt-scanlines" aria-hidden="true" />
                <div className="crt-glass-glare" aria-hidden="true" />
                <div className="crt-screen-glow" aria-hidden="true" />
                <div
                  className={`crt-off-flash ${powerFlash ? "is-firing" : ""}`}
                  aria-hidden="true"
                />

                {osd && powered ? <div className="crt-osd-toast">{osd}</div> : null}

                <div className={`crt-tube-content ${powered ? "" : "is-off"}`}>
                  <button
                    type="button"
                    onClick={zoomIn}
                    aria-label="Click screen to zoom in to NothingMoe"
                    className="crt-screen-idle-btn group"
                  >
                    {/* Live mini ascii-sky background inside idle CRT */}
                    {screenMode === 0 ? (
                      <div className="pointer-events-none absolute inset-0 z-[1] opacity-85">
                        <AsciiSkyCanvas theme={jstSkyTheme} />
                      </div>
                    ) : null}

                    <div
                      className={`relative z-[2] flex w-full items-center justify-between px-1 font-mono text-[8px] tracking-[0.16em] uppercase ${
                        screenMode === 0 && jstSkyTheme !== "dark"
                          ? "text-black/60"
                          : "text-white/45"
                      }`}
                    >
                      <span aria-hidden="true" />
                      <span className="text-[#22c55e]">● LIVE</span>
                    </div>

                    <div className="relative z-[2] flex w-full flex-1 items-center justify-center">
                      {screenMode === 0 ? (
                        <div className="flex flex-col items-center gap-2 transition-transform duration-300 group-hover:scale-[1.04]">
                          <img
                            src="/mark-64.png"
                            alt=""
                            width={34}
                            height={34}
                            draggable={false}
                            className="h-8 w-8 rounded-[6px] object-contain drop-shadow-[0_0_6px_rgba(255,255,255,0.6)]"
                          />
                          <span
                            className={`font-mono text-[11px] font-bold tracking-[0.18em] uppercase ${
                              jstSkyTheme === "dark"
                                ? "text-white drop-shadow-[0_0_5px_rgba(0,0,0,0.75)]"
                                : "text-black drop-shadow-[0_0_5px_rgba(255,255,255,0.75)]"
                            }`}
                          >
                            NothingMoe.com
                          </span>
                        </div>
                      ) : null}

                      {screenMode === 1 ? (
                        <div className="flex w-full flex-col justify-center gap-1.5 px-2 font-mono text-[9px]">
                          <div className="border-b border-white/10 pb-1 text-left text-[8px] tracking-[0.16em] text-white/40 uppercase">
                            TOP RANKED // LIVE
                          </div>
                          {sites.slice(0, 3).map((s, i) => (
                            <div key={s.slug} className="flex items-center justify-between">
                              <span className="flex items-center gap-1.5">
                                <span className={i === 0 ? "text-[#e8c547]" : "text-white/50"}>
                                  #0{i + 1}
                                </span>
                                <span className="text-white/90">{s.name}</span>
                              </span>
                              <span className="text-[8px] text-[#34d399]">
                                {healthMap[s.slug]?.latencyMs
                                  ? `${healthMap[s.slug].latencyMs}ms`
                                  : "OK"}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      {screenMode === 2 ? <AsciiBouncer cols={30} rows={9} /> : null}
                    </div>

                    <div
                      className={`relative z-[2] w-full text-center font-mono text-[8.5px] font-semibold tracking-[0.2em] uppercase transition-colors ${
                        screenMode === 0 && jstSkyTheme !== "dark"
                          ? "text-black/75 group-hover:text-black"
                          : "text-white/70 group-hover:text-white"
                      }`}
                    >
                      [ CLICK SCREEN TO ENTER ]
                    </div>
                  </button>
                </div>

                {!powered ? (
                  <button
                    type="button"
                    onClick={triggerPowerToggle}
                    aria-label="Power on CRT monitor"
                    className="absolute inset-0 z-10 flex cursor-pointer items-end justify-center border-0 bg-transparent pb-3 font-mono text-[8px] tracking-[0.2em] text-white/25 uppercase transition-colors hover:text-white/55"
                  >
                    [ STANDBY · CLICK TO POWER ON ]
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          {/* Mid Control Row: [N] Badge + Tactile Hardware Buttons */}
          <div className="crt-controls-row">
            <div className="crt-badge-well" aria-hidden="true">
              <span>N</span>
              <span
                className={`crt-power-led ${powered ? "" : "is-standby"}`}
                aria-hidden="true"
              />
            </div>

            <div className="crt-hw-buttons">
              <button
                type="button"
                onClick={zoomIn}
                className="crt-hw-btn"
                aria-label="Zoom into screen"
              >
                ⤢
              </button>
              <button
                type="button"
                onClick={cycleMode}
                className="crt-hw-btn"
                aria-label="Cycle CRT display mode"
              >
                ◉
              </button>
              <button
                type="button"
                onClick={toggleMusic}
                className={`crt-hw-btn ${musicOn ? "is-active" : ""}`}
                aria-label={musicOn ? "Mute BGM" : "Play BGM"}
                aria-pressed={musicOn}
              >
                ♫
              </button>
            </div>
          </div>

          {/* Lower Chin: Power Pill + Interactive USB-C Ports + 3.5mm Headphone Jack + Speaker Grille */}
          <div className="crt-lower-chin">
            <div className="crt-seam" aria-hidden="true" />

            <div className="crt-io-row">
              <div className="crt-port-bay">
                <button
                  type="button"
                  onClick={triggerPowerToggle}
                  className="crt-eject-pill flex items-center justify-center font-mono text-[8px] text-black/40"
                  aria-label={powered ? "Power off CRT" : "Power on CRT"}
                >
                  ⏻
                </button>
                <button
                  type="button"
                  onClick={mountUsbDrive}
                  className="crt-usbc-btn"
                  aria-label="Mount USB drive 0"
                />
                <span className="crt-usbc-btn pointer-events-none" aria-hidden="true" />
              </div>

              <div className="crt-jack-wrap">
                <span className="font-mono text-[9px] text-black/35" aria-hidden="true">
                  ☊
                </span>
                <button
                  type="button"
                  onClick={toggleHeadphones}
                  aria-pressed={headphonesIn}
                  aria-label="Toggle headphones audio filter"
                  className={`crt-jack-bay crt-jack-btn ${headphonesIn ? "is-plugged" : ""}`}
                >
                  <span className="crt-jack-hole" />
                </button>
              </div>
            </div>

            <div
              className={`crt-grille ${musicOn && !headphonesIn && powered ? "is-playing" : ""}`}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Rubber Feet + Soft Desk Contact Shadow */}
        <div className="crt-feet" aria-hidden="true">
          <div className="crt-foot" />
          <div className="crt-foot" />
        </div>
        <div className="crt-desk-shadow" aria-hidden="true" />
        </div>
      </div>

      {!zoomed ? (
        <p className="relative z-10 mt-7 text-center font-mono text-[9.5px] tracking-[0.2em] text-black/45 uppercase">
          CLICK SCREEN OR PRESS ENTER
        </p>
      ) : null}

      {/* Crisp 1:1 Zoomed-In Monitor View (fades in cleanly once camera lands on the screen) */}
      {zoomed ? (
        <div
          className={`crt-zoomed-layer ${zoomLayerVisible ? "is-visible" : ""}`}
          onClick={zoomOut}
        >
          <div
            className="crt-chassis crt-zoomed-shell"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="crt-bezel-outer">
              <div className="crt-bezel-inner">
                <div className="crt-screen">
                  <div className="crt-scanlines" aria-hidden="true" />
                  <div className="crt-glass-glare" aria-hidden="true" />
                  {osd ? <div className="crt-osd-toast">{osd}</div> : null}
                  <div className="relative z-[2] h-full w-full">
                    {booting ? (
                      <button
                        type="button"
                        onClick={finishBoot}
                        className="crt-cursor flex h-full w-full flex-col items-center justify-center gap-6 border-0 bg-[#000000] p-6 font-mono text-white"
                      >
                        <div className="flex flex-col items-center gap-2 text-center">
                          <div className="flex items-center gap-2.5">
                            <span className="inline-flex h-8 w-8 items-center justify-center border border-white/30 bg-[#0a0d16] text-sm font-bold text-white">
                              N
                            </span>
                            <span className="text-2xl font-bold tracking-[-0.03em] text-white sm:text-3xl">
                              NothingMoe
                              <span className="ml-1 text-base font-normal text-[#3b82f6]">7</span>
                            </span>
                          </div>
                          <p className="text-[10px] tracking-[0.22em] text-white/45 uppercase">
                            STARTING NOTHINGMOE OS...
                          </p>
                        </div>

                        <div className="xp-boot-track" aria-label="Loading NothingMoe OS">
                          <div className="xp-boot-blocks">
                            <span className="xp-boot-block" />
                            <span className="xp-boot-block" />
                            <span className="xp-boot-block" />
                          </div>
                        </div>

                        <span className="text-[8.5px] tracking-[0.16em] text-white/25 uppercase">
                          [ CLICK TO SKIP ]
                        </span>
                      </button>
                    ) : (
                      <CrtDesktopOs
                        sites={sites}
                        graveyardSites={graveyardSites}
                        healthMap={healthMap}
                        rankHistory={rankHistory}
                        musicOn={musicOn}
                        musicVolume={musicVolume}
                        onToggleMusic={toggleMusic}
                        onChangeMusicVolume={handleVolumeChange}
                        onZoomOut={zoomOut}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="crt-controls-row">
              <div className="crt-badge-well" aria-hidden="true">
                <span>N</span>
                <span className="crt-power-led" aria-hidden="true" />
              </div>

              <div className="crt-hw-buttons">
                <button
                  type="button"
                  onClick={zoomOut}
                  className="crt-hw-btn is-active"
                  aria-label="Zoom out to desktop"
                >
                  ⤡
                </button>
                <button
                  type="button"
                  onClick={toggleMusic}
                  className={`crt-hw-btn ${musicOn ? "is-active" : ""}`}
                  aria-label={musicOn ? "Mute BGM" : "Play BGM"}
                  aria-pressed={musicOn}
                >
                  ♫
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
