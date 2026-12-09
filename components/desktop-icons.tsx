"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { playSound } from "@/lib/win7-sound";

export type DesktopIcon = { id: string; label: string; icon: ReactNode; onOpen: () => void };

type Cell = { col: number; row: number };

const CELL_W = 90;
const CELL_H = 88;
const ICON_W = 84;
const ICON_H = 78;
const PAD = 12;
const STORAGE_KEY = "nm-desktop-icons";

/** Saved cells win; anything unsaved takes the next free slot down the left side. */
function layout(ids: string[], saved: Record<string, Cell>, rows: number) {
  const taken = new Set<string>();
  const out: Record<string, Cell> = {};
  for (const id of ids) {
    const cell = saved[id];
    if (cell && cell.row < rows && !taken.has(`${cell.col},${cell.row}`)) {
      out[id] = cell;
      taken.add(`${cell.col},${cell.row}`);
    }
  }
  let slot = 0;
  const at = (n: number) => ({ col: Math.floor(n / rows), row: n % rows });
  for (const id of ids) {
    if (out[id]) continue;
    while (taken.has(`${at(slot).col},${at(slot).row}`)) slot++;
    out[id] = at(slot);
    taken.add(`${out[id].col},${out[id].row}`);
  }
  return out;
}

export function DesktopIcons({ items, lightSky }: { items: DesktopIcon[]; lightSky: boolean }) {
  const areaRef = useRef<HTMLDivElement | null>(null);
  const [saved, setSaved] = useState<Record<string, Cell>>({});
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number; scale: number } | null>(null);
  const pressRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [rows, setRows] = useState(99);

  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const measure = () => {
      if (!area.offsetHeight) return;
      setRows(Math.max(1, Math.floor((area.offsetHeight - PAD - ICON_H) / CELL_H) + 1));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(area);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
      if (stored && typeof stored === "object") setSaved(stored);
    } catch {
      // unreadable storage: keep the default layout
    }
  }, []);

  const cells = layout(
    items.map((i) => i.id),
    saved,
    rows
  );

  const drop = (id: string, dx: number, dy: number) => {
    const area = areaRef.current;
    if (!area) return;
    const maxCol = Math.max(0, Math.floor((area.offsetWidth - PAD - ICON_W) / CELL_W));
    const maxRow = Math.max(0, Math.floor((area.offsetHeight - PAD - ICON_H) / CELL_H));
    const from = cells[id];
    const scale = area.getBoundingClientRect().width / area.offsetWidth || 1;
    const to = {
      col: Math.min(maxCol, Math.max(0, from.col + Math.round(dx / scale / CELL_W))),
      row: Math.min(maxRow, Math.max(0, from.row + Math.round(dy / scale / CELL_H))),
    };
    const next = { ...cells };
    // dropping onto another icon swaps the two
    const other = Object.keys(next).find(
      (k) => k !== id && next[k].col === to.col && next[k].row === to.row
    );
    if (other) next[other] = from;
    next[id] = to;
    setSaved(next);
    playSound("click");
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // storage blocked: the order lasts until reload
    }
  };

  const release = () => {
    pressRef.current = null;
    setDrag(null);
  };

  return (
    <div ref={areaRef} className="pointer-events-none absolute inset-0 z-[2]">
      {items.map((item) => {
        const cell = cells[item.id];
        const dragging = drag?.id === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              suppressClick.current = false;
              pressRef.current = { x: e.clientX, y: e.clientY, moved: false };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const press = pressRef.current;
              if (!press) return;
              const dx = e.clientX - press.x;
              const dy = e.clientY - press.y;
              if (!press.moved && Math.hypot(dx, dy) < 6) return;
              press.moved = true;
              const area = areaRef.current;
              const scale = area ? area.getBoundingClientRect().width / area.offsetWidth || 1 : 1;
              setDrag({ id: item.id, dx, dy, scale });
            }}
            onPointerUp={(e) => {
              const press = pressRef.current;
              if (press?.moved) {
                suppressClick.current = true;
                drop(item.id, e.clientX - press.x, e.clientY - press.y);
              }
              release();
            }}
            onPointerCancel={release}
            onClick={() => {
              if (suppressClick.current) {
                suppressClick.current = false;
                return;
              }
              item.onOpen();
            }}
            className={`pointer-events-auto absolute flex touch-none flex-col items-center gap-1 rounded-[4px] border border-transparent p-1 text-center transition-colors hover:border-white/40 hover:bg-white/15 ${
              lightSky ? "text-slate-900" : "text-white"
            } ${dragging ? "z-[3] opacity-75" : ""}`}
            style={{
              width: ICON_W,
              left: `min(${PAD + cell.col * CELL_W}px, calc(100% - ${ICON_W}px))`,
              top: PAD + cell.row * CELL_H,
              transform: dragging ? `translate(${drag.dx / drag.scale}px, ${drag.dy / drag.scale}px)` : undefined,
            }}
          >
            {item.icon}
            <span
              className={`rounded-[2px] px-1 py-0.5 text-[9.5px] font-semibold leading-tight ${
                lightSky
                  ? "bg-white/80 text-slate-900"
                  : "text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
              }`}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
