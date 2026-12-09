import { NextRequest, NextResponse } from "next/server";

export interface SitePingResult {
  status: "online" | "degraded" | "down";
  latencyMs: number | null;
  statusCode: number | null;
  message: string;
}

function isSafeExternalUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const host = u.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^(127\.|10\.|192\.168\.|169\.254\.|0\.|::1|\[::1\]|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
    ) {
      return null;
    }
    return u;
  } catch {
    return null;
  }
}

async function probeOnce(url: string, method: "HEAD" | "GET"): Promise<Response> {
  return fetch(url, {
    method,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(5500),
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
    },
  });
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("url") ?? "";
  const parsed = isSafeExternalUrl(raw);
  if (!parsed) {
    return NextResponse.json(
      { status: "down", latencyMs: null, statusCode: null, message: "Invalid URL" } satisfies SitePingResult,
      { status: 400 }
    );
  }

  const startedAt = Date.now();
  try {
    let res = await probeOnce(parsed.toString(), "HEAD");
    if (res.status === 405 || res.status === 400 || res.status === 403) {
      res = await probeOnce(parsed.toString(), "GET");
    }
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const code = res.status;
    const isCloudflareGate =
      Boolean(res.headers.get("cf-ray")) && (code === 403 || code === 503 || code === 429);

    let status: SitePingResult["status"] = "online";
    let message = `${latencyMs}ms · HTTP ${code}`;

    if (code >= 500 && !isCloudflareGate) {
      status = code >= 520 ? "down" : "degraded";
      message = `${latencyMs}ms · HTTP ${code}`;
    } else if (code === 404 || code === 410) {
      status = "down";
      message = `HTTP ${code}`;
    } else if (latencyMs > 3000) {
      status = "degraded";
      message = `Slow (${latencyMs}ms)`;
    } else {
      status = "online";
      message = `${latencyMs}ms response`;
    }

    return NextResponse.json(
      { status, latencyMs, statusCode: code, message } satisfies SitePingResult,
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } }
    );
  } catch {
    return NextResponse.json(
      {
        status: "down",
        latencyMs: null,
        statusCode: null,
        message: "Unreachable / timed out",
      } satisfies SitePingResult,
      { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } }
    );
  }
}
