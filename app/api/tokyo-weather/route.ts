import { NextResponse } from "next/server";

export type WeatherConditionKind = "clear" | "partly-cloudy" | "clouds" | "fog" | "rain" | "snow" | "storm";

export interface TokyoForecastDay {
  weekday: string;
  highC: number;
  lowC: number;
  code: number;
  kind: WeatherConditionKind;
}

export interface TokyoWeatherData {
  tempC: number;
  highC: number;
  lowC: number;
  code: number;
  label: string;
  kind: WeatherConditionKind;
  isDay: boolean;
  forecast: TokyoForecastDay[];
  updatedAt: string;
}

function classifyWmo(code: number): { label: string; kind: WeatherConditionKind } {
  if (code === 0) return { label: "Clear", kind: "clear" };
  if (code === 1 || code === 2) return { label: "Partly Cloudy", kind: "partly-cloudy" };
  if (code === 3) return { label: "Clouds", kind: "clouds" };
  if (code === 45 || code === 48) return { label: "Fog", kind: "fog" };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: code >= 80 ? "Rain Showers" : "Rain", kind: "rain" };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: "Snow", kind: "snow" };
  }
  if (code >= 95) return { label: "Thunderstorm", kind: "storm" };
  return { label: "Clear", kind: "clear" };
}

function getWeekdayName(isoDate: string): string {
  try {
    const [y, m, d] = isoDate.split("-").map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
    return dt.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  } catch {
    return "Day";
  }
}

function buildFallbackWeather(): TokyoWeatherData {
  const hourStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    hour12: false,
  }).format(new Date());
  const h = Number(hourStr) % 24;
  const isDay = h >= 6 && h < 18;
  return {
    tempC: isDay ? 14 : 9,
    highC: 15,
    lowC: 7,
    code: 0,
    label: "Clear",
    kind: "clear",
    isDay,
    forecast: [
      { weekday: "Thursday", highC: 15, lowC: 7, code: 1, kind: "partly-cloudy" },
      { weekday: "Friday", highC: 13, lowC: 6, code: 3, kind: "clouds" },
      { weekday: "Saturday", highC: 16, lowC: 8, code: 0, kind: "clear" },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export async function GET() {
  const url =
    "https://api.open-meteo.com/v1/forecast?latitude=35.6762&longitude=139.6503" +
    "&current=temperature_2m,weather_code,is_day" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min" +
    "&timezone=Asia%2FTokyo&forecast_days=4";

  try {
    const res = await fetch(url, { next: { revalidate: 900 } });
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const raw = await res.json();

    const curCode = Number(raw?.current?.weather_code ?? 0);
    const curInfo = classifyWmo(curCode);
    const dailyTimes: string[] = Array.isArray(raw?.daily?.time) ? raw.daily.time : [];
    const dailyMax: number[] = Array.isArray(raw?.daily?.temperature_2m_max)
      ? raw.daily.temperature_2m_max
      : [];
    const dailyMin: number[] = Array.isArray(raw?.daily?.temperature_2m_min)
      ? raw.daily.temperature_2m_min
      : [];
    const dailyCodes: number[] = Array.isArray(raw?.daily?.weather_code)
      ? raw.daily.weather_code
      : [];

    const forecast: TokyoForecastDay[] = [1, 2, 3]
      .filter((idx) => dailyTimes[idx])
      .map((idx) => {
        const c = Number(dailyCodes[idx] ?? 0);
        return {
          weekday: getWeekdayName(dailyTimes[idx]),
          highC: Math.round(Number(dailyMax[idx] ?? 14)),
          lowC: Math.round(Number(dailyMin[idx] ?? 7)),
          code: c,
          kind: classifyWmo(c).kind,
        };
      });

    const data: TokyoWeatherData = {
      tempC: Math.round(Number(raw?.current?.temperature_2m ?? 14)),
      highC: Math.round(Number(dailyMax[0] ?? 15)),
      lowC: Math.round(Number(dailyMin[0] ?? 7)),
      code: curCode,
      label: curInfo.label,
      kind: curInfo.kind,
      isDay: Number(raw?.current?.is_day ?? 1) === 1,
      forecast: forecast.length === 3 ? forecast : buildFallbackWeather().forecast,
      updatedAt: new Date().toISOString(),
    };

    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800" },
    });
  } catch {
    return NextResponse.json(buildFallbackWeather(), {
      headers: { "Cache-Control": "public, max-age=300" },
    });
  }
}
