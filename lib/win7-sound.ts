"use client";

/**
 * Original, synthesized system sounds in the glassy Windows 7 style.
 * No Microsoft audio files are used.
 */
import { getSharedAudioContext } from "@/lib/crt-sound";

export type SystemSound =
  | "startup"
  | "logoff"
  | "click"
  | "navigate"
  | "menu"
  | "minimize"
  | "restore"
  | "maximize"
  | "close"
  | "ding"
  | "exclamation"
  | "deviceConnect"
  | "deviceDisconnect";

type Note = {
  f: number;
  /** seconds after the sound starts */
  at?: number;
  dur: number;
  vol: number;
  /** glide to this frequency over the note */
  to?: number;
  attack?: number;
  /** add soft upper partials for a glass bell tone */
  bell?: boolean;
  type?: OscillatorType;
};

const SOUNDS: Record<SystemSound, Note[]> = {
  startup: [
    { f: 155.56, dur: 2.4, vol: 0.035, attack: 0.5 },
    { f: 233.08, dur: 2.4, vol: 0.025, attack: 0.6 },
    { f: 622.25, at: 0.05, dur: 1.1, vol: 0.045, bell: true },
    { f: 466.16, at: 0.27, dur: 1.1, vol: 0.04, bell: true },
    { f: 783.99, at: 0.5, dur: 1.3, vol: 0.045, bell: true },
    { f: 932.33, at: 0.82, dur: 1.7, vol: 0.05, bell: true },
  ],
  logoff: [
    { f: 783.99, dur: 0.7, vol: 0.045, bell: true },
    { f: 622.25, at: 0.16, dur: 0.7, vol: 0.04, bell: true },
    { f: 392.0, at: 0.34, dur: 1.1, vol: 0.045, bell: true },
  ],
  click: [{ f: 1900, to: 1200, dur: 0.025, vol: 0.05, attack: 0.002 }],
  navigate: [{ f: 520, to: 190, dur: 0.06, vol: 0.09, attack: 0.002, type: "triangle" }],
  menu: [{ f: 880, to: 1320, dur: 0.09, vol: 0.03 }],
  minimize: [{ f: 900, to: 300, dur: 0.14, vol: 0.05 }],
  restore: [{ f: 320, to: 880, dur: 0.13, vol: 0.05 }],
  maximize: [
    { f: 440, to: 990, dur: 0.14, vol: 0.045 },
    { f: 1318.5, at: 0.09, dur: 0.2, vol: 0.02, bell: true },
  ],
  close: [{ f: 620, to: 240, dur: 0.11, vol: 0.06, type: "triangle" }],
  ding: [{ f: 1046.5, dur: 0.55, vol: 0.07, bell: true }],
  exclamation: [
    { f: 587.33, dur: 0.5, vol: 0.06, bell: true },
    { f: 415.3, at: 0.02, dur: 0.6, vol: 0.05, bell: true },
  ],
  deviceConnect: [
    { f: 523.25, dur: 0.25, vol: 0.06, bell: true },
    { f: 783.99, at: 0.12, dur: 0.4, vol: 0.06, bell: true },
  ],
  deviceDisconnect: [
    { f: 783.99, dur: 0.25, vol: 0.06, bell: true },
    { f: 523.25, at: 0.12, dur: 0.4, vol: 0.06, bell: true },
  ],
};

const STORAGE_KEY = "nm-system-sounds";

export function areSystemSoundsOn(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSystemSoundsOn(on: boolean) {
  try {
    window.localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  } catch {
    // storage blocked: setting just won't persist
  }
}

export function playSound(name: SystemSound) {
  if (typeof window === "undefined" || !areSystemSoundsOn()) return;
  const ctx = getSharedAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  for (const note of SOUNDS[name]) {
    const start = now + (note.at ?? 0);
    const partials = note.bell
      ? [
          [1, 1],
          [2, 0.28],
          [3.01, 0.1],
        ]
      : [[1, 1]];

    for (const [ratio, level] of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const end = start + note.dur / ratio;

      osc.type = note.type ?? "sine";
      osc.frequency.setValueAtTime(note.f * ratio, start);
      if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to * ratio, end);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(note.vol * level, start + (note.attack ?? 0.008));
      gain.gain.exponentialRampToValueAtTime(0.0001, end);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(end + 0.02);
    }
  }
}
