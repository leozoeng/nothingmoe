import { NextResponse } from "next/server";

/** Registration date of a domain, from the registries' public RDAP service. */
export async function GET(req: Request) {
  const domain = new URL(req.url).searchParams.get("domain")?.toLowerCase() ?? "";
  if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(domain)) {
    return NextResponse.json({ registered: null }, { status: 400 });
  }

  // registries only know the registrable name, not subdomains
  const labels = domain.split(".");
  const secondLevelSuffix =
    labels.length > 2 && labels.at(-1)!.length === 2 && /^(co|com|net|org)$/.test(labels.at(-2)!);
  const name = labels.slice(secondLevelSuffix ? -3 : -2).join(".");

  let registered: string | null = null;
  let known = false;
  try {
    const res = await fetch(`https://rdap.org/domain/${name}`, {
      // rdap.org rejects requests with the default Node user agent
      headers: { Accept: "application/rdap+json", "User-Agent": "domain-age-check/1.0" },
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 60 * 60 * 24 * 30 },
    });
    // 404 means this registry has no record to give, which is worth caching
    known = res.ok || res.status === 404;
    if (res.ok) {
      const data = (await res.json()) as {
        events?: { eventAction?: string; eventDate?: string }[];
      };
      registered = data.events?.find((e) => e.eventAction === "registration")?.eventDate ?? null;
    }
  } catch {
    // timeout or network error: try again on the next request
  }

  return NextResponse.json(
    { registered },
    { headers: { "Cache-Control": known ? "public, s-maxage=2592000" : "no-store" } }
  );
}
