"use client";

import type { TokyoWeatherData, WeatherConditionKind } from "@/app/api/tokyo-weather/route";

function fmtTemp(c: number, unit: "C" | "F"): string {
  const v = unit === "F" ? Math.round((c * 9) / 5 + 32) : Math.round(c);
  return `${v}°`;
}

export function WeatherMiniGlyph({
  kind,
  isDay = true,
  className = "h-3.5 w-3.5",
}: {
  kind: WeatherConditionKind;
  isDay?: boolean;
  className?: string;
}) {
  if (kind === "clear" && !isDay) {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="w7-m-mini" cx="35%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#f4f4f5" />
            <stop offset="100%" stopColor="#94a3b8" />
          </radialGradient>
        </defs>
        <path
          d="M15.5 4.2A7.8 7.8 0 1 0 19.8 16a6.4 6.4 0 0 1-4.3-11.8Z"
          fill="url(#w7-m-mini)"
        />
      </svg>
    );
  }
  if (kind === "clear") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="w7-s-mini" cx="40%" cy="35%" r="60%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="60%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#f97316" />
          </radialGradient>
        </defs>
        <circle cx="12" cy="12" r="6.5" fill="url(#w7-s-mini)" />
      </svg>
    );
  }
  if (kind === "partly-cloudy") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <circle cx="9" cy="10" r="4.5" fill="#facc15" />
        <path
          d="M8.5 18.5h8.2a3.3 3.3 0 0 0 .4-6.58A4.8 4.8 0 0 0 7.9 10.6a3.5 3.5 0 0 0 .6 7.9Z"
          fill="#f8fafc"
        />
      </svg>
    );
  }
  if (kind === "rain" || kind === "storm") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M6.8 14.2h10.5a3.2 3.2 0 0 0 .4-6.38A4.7 4.7 0 0 0 8.5 6.8a3.4 3.4 0 0 0-1.7 7.4Z"
          fill="#cbd5e1"
        />
        <path
          d="M8.5 16.5l-1 3M12.5 16.5l-1 3M16.5 16.5l-1 3"
          stroke="#60a5fa"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === "snow") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M6.8 14.2h10.5a3.2 3.2 0 0 0 .4-6.38A4.7 4.7 0 0 0 8.5 6.8a3.4 3.4 0 0 0-1.7 7.4Z"
          fill="#e2e8f0"
        />
        <circle cx="9" cy="18" r="1.2" fill="#e0f2fe" />
        <circle cx="13" cy="19" r="1.2" fill="#e0f2fe" />
        <circle cx="16.5" cy="17.8" r="1.2" fill="#e0f2fe" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M6.5 17.5h11a3.5 3.5 0 0 0 .4-6.98A5 5 0 0 0 8.3 9.2a3.7 3.7 0 0 0-1.8 8.3Z"
        fill="#e2e8f0"
      />
    </svg>
  );
}

function HeroWeatherArt({ kind, isDay }: { kind: WeatherConditionKind; isDay: boolean }) {
  if (kind === "rain" || kind === "storm") {
    return (
      <svg
        viewBox="0 0 180 110"
        className="pointer-events-none absolute left-0 top-0 h-[112px] w-[178px] opacity-90"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="w7-rain-drop" x1="0" y1="0" x2="0.3" y2="1">
            <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0" />
            <stop offset="65%" stopColor="#bae6fd" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        {[
          [16, 0, 42, 74],
          [34, 4, 58, 86],
          [54, 0, 74, 62],
          [72, 2, 96, 82],
          [94, 0, 114, 68],
          [116, 4, 134, 60],
          [24, 18, 44, 92],
          [64, 14, 86, 95],
          [104, 10, 122, 80],
        ].map(([x1, y1, x2, y2], i) => (
          <g key={i}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="url(#w7-rain-drop)"
              strokeWidth={i % 2 === 0 ? "2.1" : "1.4"}
              strokeLinecap="round"
            />
            <circle cx={x2} cy={y2} r={i % 2 === 0 ? "2" : "1.4"} fill="#e0f2fe" opacity="0.85" />
          </g>
        ))}
      </svg>
    );
  }

  if (kind === "clear" && isDay) {
    return (
      <svg
        viewBox="0 0 140 110"
        className="pointer-events-none absolute -left-3 -top-3 h-[116px] w-[144px]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="w7-sun-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity="0.95" />
            <stop offset="48%" stopColor="#facc15" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="w7-sun-core" cx="38%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#fef9c3" />
            <stop offset="55%" stopColor="#fde047" />
            <stop offset="100%" stopColor="#f59e0b" />
          </radialGradient>
        </defs>
        <circle cx="48" cy="48" r="56" fill="url(#w7-sun-glow)" />
        <circle cx="48" cy="48" r="34" fill="url(#w7-sun-core)" />
      </svg>
    );
  }

  if (kind === "clear" && !isDay) {
    return (
      <svg
        viewBox="0 0 150 110"
        className="pointer-events-none absolute -left-2 -top-2 h-[112px] w-[150px]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="w7-moon-body" cx="36%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="55%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0f172a" />
          </radialGradient>
        </defs>
        <circle
          cx="44"
          cy="44"
          r="38"
          fill="url(#w7-moon-body)"
          stroke="rgba(15,23,42,0.75)"
          strokeWidth="2"
        />
        <circle cx="32" cy="34" r="9" fill="#1e293b" opacity="0.45" />
        <circle cx="56" cy="52" r="12" fill="#1e293b" opacity="0.35" />
        <circle cx="46" cy="24" r="5" fill="#94a3b8" opacity="0.18" />
        {/* Twinkling Windows 7 stars */}
        {[
          [56, 20, 4.5],
          [38, 66, 4],
          [82, 72, 5],
        ].map(([cx, cy, r], i) => (
          <g key={i} transform={`translate(${cx} ${cy})`}>
            <path
              d={`M0 ${-r} L${r * 0.25} ${-r * 0.25} L${r} 0 L${r * 0.25} ${r * 0.25} L0 ${r} L${-r * 0.25} ${r * 0.25} L${-r} 0 L${-r * 0.25} ${-r * 0.25} Z`}
              fill="#ffffff"
              opacity="0.95"
            />
          </g>
        ))}
      </svg>
    );
  }

  // Clouds / Partly Cloudy / Fog / Snow
  return (
    <svg
      viewBox="0 0 170 110"
      className="pointer-events-none absolute -left-2 -top-1 h-[108px] w-[170px]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="w7-cloud-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f8fafc" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.78" />
        </linearGradient>
      </defs>
      {kind === "partly-cloudy" && isDay ? (
        <circle cx="44" cy="34" r="22" fill="#facc15" opacity="0.9" />
      ) : null}
      <ellipse cx="64" cy="52" rx="46" ry="20" fill="url(#w7-cloud-grad)" />
      <ellipse cx="92" cy="40" rx="34" ry="18" fill="url(#w7-cloud-grad)" />
      <ellipse cx="44" cy="46" rx="26" ry="16" fill="url(#w7-cloud-grad)" />
      <ellipse cx="112" cy="64" rx="30" ry="11" fill="url(#w7-cloud-grad)" opacity="0.55" />
    </svg>
  );
}

function getCardBackdrop(kind: WeatherConditionKind, isDay: boolean): string {
  if (kind === "clear" && isDay) {
    return "linear-gradient(180deg, #5daee9 0%, #86c5f2 46%, #4589c8 100%)";
  }
  if (kind === "partly-cloudy" && isDay) {
    return "linear-gradient(180deg, #6b9bc3 0%, #89a9c2 48%, #476887 100%)";
  }
  if (kind === "clouds" || kind === "fog") {
    return isDay
      ? "linear-gradient(180deg, #64748b 0%, #808d9e 45%, #3c4a59 100%)"
      : "linear-gradient(180deg, #333c44 0%, #242c33 48%, #10171f 100%)";
  }
  if (kind === "rain" || kind === "storm") {
    return "linear-gradient(180deg, #1d2c3b 0%, #152230 50%, #09131c 100%)";
  }
  if (kind === "snow") {
    return "linear-gradient(180deg, #4b6584 0%, #3a506b 50%, #1c2541 100%)";
  }
  // Clear night (matches the top-left Tokyo night reference card)
  return "linear-gradient(180deg, #27313b 0%, #17202a 48%, #0a141d 100%)";
}

export function Win7WeatherGadget({
  weather,
  unit,
  onToggleUnit,
}: {
  weather: TokyoWeatherData;
  unit: "C" | "F";
  onToggleUnit: () => void;
}) {
  const isBrightDay = weather.isDay && weather.kind === "clear";
  const textPrimary = isBrightDay ? "text-[#0b1726]" : "text-white";
  const textMuted = isBrightDay ? "text-[#0b1726]/70" : "text-white/65";

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="relative w-[274px] overflow-hidden rounded-[8px] border border-white/40 font-sans shadow-[0_18px_42px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.45)]"
      style={{ background: getCardBackdrop(weather.kind, weather.isDay) }}
    >
      {/* Classic Windows 7 Diagonal Aero Glass Reflection */}
      <div
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{
          background:
            "linear-gradient(112deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.08) 26%, transparent 26.5%, transparent 100%)",
        }}
        aria-hidden="true"
      />

      {/* Illustrated Weather Art */}
      <HeroWeatherArt kind={weather.kind} isDay={weather.isDay} />

      {/* Current Conditions Header */}
      <div className={`relative z-[2] flex flex-col items-end px-3.5 pb-2.5 pt-2.5 text-right ${textPrimary}`}>
        <button
          type="button"
          onClick={onToggleUnit}
          aria-label="Toggle Celsius and Fahrenheit"
          className="cursor-pointer border-0 bg-transparent p-0 text-[34px] font-light leading-none tracking-[-0.03em] tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.35)] hover:opacity-85"
        >
          {fmtTemp(weather.tempC, unit)}
        </button>
        <div className="mt-1 text-[11.5px] font-medium leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]">
          {weather.label}
        </div>
        <div className={`text-[10.5px] tabular-nums ${textMuted}`}>
          {fmtTemp(weather.highC, unit)} - {fmtTemp(weather.lowC, unit)}
        </div>
        <div className="mt-1.5 text-[12px] font-medium tracking-[0.01em] drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">
          Tokyo, Japan
        </div>
      </div>

      {/* 3-Day Forecast Strip */}
      <div
        className={`relative z-[2] grid grid-cols-3 border-t ${
          isBrightDay
            ? "border-black/10 bg-[#1a4d7c]/30 text-white"
            : "border-white/12 bg-black/30 text-white"
        }`}
      >
        {weather.forecast.slice(0, 3).map((day, idx) => (
          <div
            key={day.weekday}
            className={`px-2 py-2 ${idx > 0 ? "border-l border-white/15" : ""}`}
          >
            <div className="truncate text-[10px] font-normal text-white/80 lowercase">
              {day.weekday}
            </div>
            <div className="mt-1 flex items-center justify-between gap-1">
              <div className="flex flex-col leading-[1.2] tabular-nums">
                <span className="text-[11px] font-semibold text-white">
                  {fmtTemp(day.highC, unit)}
                </span>
                <span className="text-[10px] text-white/60">
                  {fmtTemp(day.lowC, unit)}
                </span>
              </div>
              <WeatherMiniGlyph kind={day.kind} isDay className="h-5 w-5 shrink-0" />
            </div>
          </div>
        ))}
      </div>

      {/* Classic Win7 Gadget Footer */}
      <div
        className={`relative z-[2] flex items-center justify-between border-t px-3 py-1.5 text-[9.5px] ${
          isBrightDay
            ? "border-white/20 bg-[#15406a]/45 text-white/85"
            : "border-white/12 bg-black/45 text-white/65"
        }`}
      >
        <span>OpenMeteo</span>
        <button
          type="button"
          onClick={onToggleUnit}
          className="cursor-pointer border-0 bg-transparent p-0 font-mono text-[9px] text-white/75 hover:text-white"
        >
          °{unit} · JST
        </button>
      </div>
    </div>
  );
}
