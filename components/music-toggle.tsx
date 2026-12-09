"use client";

import { useEffect, useRef, useState } from "react";
import { SpeakerIcon } from "./speaker-icon";

const SRC = "/audio/bgm.mp3";
const VOLUME = 0.32;

export function MusicToggle() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = new Audio(SRC);
    el.loop = true;
    el.volume = VOLUME;
    el.preload = "none";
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
      title={on ? "Music on" : "Music off"}
      className="fixed right-4 bottom-4 z-40 flex cursor-pointer items-center gap-2 rounded-[6px] border border-white/25 bg-[#090c14]/95 px-3 py-2 font-mono text-[10px] font-bold text-white shadow-2xl hover:bg-[#151a28] sm:right-5 sm:bottom-5"
    >
      <SpeakerIcon on={on} />
      <span>Music {on ? "on" : "off"}</span>
    </button>
  );
}
