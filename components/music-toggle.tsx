"use client";

import { useEffect, useRef, useState } from "react";

const SRC = "/audio/bgm.mp3";
const VOLUME = 0.32;

export function MusicToggle() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = new Audio(SRC);
    el.loop = true;
    el.volume = VOLUME;
    el.preload = "auto";
    audio.current = el;

    return () => {
      el.pause();
      audio.current = null;
    };
  }, []);

  const toggle = async () => {
    const el = audio.current;
    if (!el) return;

    if (on) {
      el.pause();
      setOn(false);
      return;
    }

    try {
      await el.play();
      setOn(true);
    } catch {
      setOn(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? "Mute music" : "Play music"}
      className={`fixed bottom-4 right-4 z-40 inline-flex cursor-pointer items-center gap-1.5 border bg-[#060606] px-2.5 py-1.5 font-mono text-[10px] tracking-[0.14em] uppercase transition-colors sm:bottom-5 sm:right-5 ${
        on
          ? "border-[#e8c547]/50 text-[#e8c547]"
          : "border-white/15 text-muted hover:border-white/35 hover:text-chrome"
      }`}
    >
      <span aria-hidden="true">{on ? "[♪]" : "[×]"}</span>
      <span>BGM:{on ? "ON" : "OFF"}</span>
    </button>
  );
}
