import { NextResponse } from "next/server";

const ALLOWED_HOSTS = new Set(["static.everythingmoe.com", "everythingmoe.com"]);

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rawUrl = searchParams.get("url");
  if (!rawUrl) {
    return new NextResponse("Missing url", { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return new NextResponse("Invalid url", { status: 400 });
  }

  if (parsed.protocol !== "https:" || !ALLOWED_HOSTS.has(parsed.hostname)) {
    return new NextResponse("Host not allowed", { status: 403 });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: { "User-Agent": "NothingMoe-IconProxy/1.0" },
      next: { revalidate: 86400 },
    });
    if (!upstream.ok) {
      return new NextResponse("Upstream error", { status: upstream.status });
    }
    const contentType = upstream.headers.get("content-type") || "image/png";
    const buf = await upstream.arrayBuffer();
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
      },
    });
  } catch {
    return new NextResponse("Proxy fetch failed", { status: 502 });
  }
}
