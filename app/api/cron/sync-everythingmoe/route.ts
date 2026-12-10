import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import {
  extractDomain,
  mergeCommentsAppendOnly,
  parseAltLinks,
  parseHashList,
  readLocalEmComments,
  readLocalEmSites,
  readLocalRankHistory,
  writeLocalEmComments,
  type ArchivedComment,
  type EmAnimeSite,
  type RankChangeEvent,
} from "@/lib/everythingmoe";

const BASE = "https://everythingmoe.com";
const OUT_DIR = path.join(process.cwd(), "data", "everythingmoe");

function stripTags(html: string) {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function decodeEntities(str: string) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseAnimeHtml(
  html: string,
  mainJson: Record<string, Record<string, string>>,
  threadCounts: Record<string, number>,
  nowIso: string
): EmAnimeSite[] {
  const sites: EmAnimeSite[] = [];
  const chunks = html.split(/(?=<div[^>]*data-rank="\d+")/i);

  for (const chunk of chunks) {
    const rankMatch = chunk.match(/data-rank="(\d+)"/i);
    if (!rankMatch) continue;
    const rank = Number(rankMatch[1]);

    const slugMatch =
      chunk.match(/href="\/s\/([^"#?]+)"/i) ||
      chunk.match(/expandinfo\([^,]+,\s*['"]([^'"]+)['"]\)/i);
    if (!slugMatch) continue;
    const slug = slugMatch[1].trim();

    const linkMatch = chunk.match(/data-link="([^"]+)"/i);
    const url = linkMatch ? decodeEntities(linkMatch[1]) : `${BASE}/s/${slug}`;

    const iconMatch = chunk.match(/<img[^>]*class="[^"]*entry-icon[^"]*"[^>]*src="([^"]+)"/i);
    const icon_url = iconMatch ? iconMatch[1] : `${BASE}/favicon.ico`;

    const nameMatch = chunk.match(/<a[^>]*href="\/s\/[^"]+"[^>]*>([\s\S]*?)<\/a>/i);
    const rawName = nameMatch ? decodeEntities(stripTags(nameMatch[1])) : slug;
    const is_new = /\bNEW\b/i.test(chunk);
    const name = rawName.replace(/\bNEW\b/g, "").trim() || slug;

    const meta = mainJson[slug] || {};
    const alt_links = parseAltLinks(meta.altlink);
    try {
      const customPath = path.join(OUT_DIR, "custom-additions.json");
      if (fs.existsSync(customPath)) {
        const custom = JSON.parse(fs.readFileSync(customPath, "utf8"));
        const extras = custom?.groupLinks?.[slug] || custom?.groupLinks?.[slug.toLowerCase()];
        if (Array.isArray(extras)) {
          for (const item of extras) {
            if (!item?.url || !item?.label) continue;
            const existingIdx = alt_links.findIndex(
              (l) => l.url.toLowerCase() === item.url.toLowerCase()
            );
            const patched = {
              label: item.label,
              url: item.url,
              ...(item.badge ? { badge: item.badge } : {}),
              ...(item.cons ? { cons: item.cons } : {}),
              ...(item.pros ? { pros: item.pros } : {}),
              ...(item.note ? { note: item.note } : {}),
            };
            if (existingIdx >= 0) {
              alt_links[existingIdx] = { ...alt_links[existingIdx], ...patched };
            } else {
              alt_links.push(patched);
            }
          }
        }
      }
    } catch {
      // ignore malformed custom-additions.json
    }
    sites.push({
      slug,
      rank,
      name,
      url,
      domain: extractDomain(url),
      icon_url,
      is_new,
      pros: parseHashList(meta.positive),
      cons: parseHashList(meta.negative),
      note: typeof meta.info === "string" && meta.info.trim() ? meta.info.trim() : null,
      alt_links,
      comment_count: Number(threadCounts[`/s/${slug}`] || 0),
      synced_at: nowIso,
    });
  }

  const dedup = new Map<string, EmAnimeSite>();
  for (const s of sites) {
    if (!dedup.has(s.slug)) dedup.set(s.slug, s);
  }
  return Array.from(dedup.values()).sort((a, b) => a.rank - b.rank);
}

async function runSync() {
  const nowIso = new Date().toISOString();
  const headers = { "User-Agent": "NothingMoe-ArchiveSync/1.0" };

  const [sectionRes, graveyardRes, mainRes, deadRes, countsRes] = await Promise.all([
    fetch(`${BASE}/section/anime`, { headers, cache: "no-store" }),
    fetch(`${BASE}/graveyard`, { headers, cache: "no-store" }),
    fetch(`${BASE}/data/cache/main.json`, { headers, cache: "no-store" }),
    fetch(`${BASE}/data/cache/dead.json`, { headers, cache: "no-store" }),
    fetch(`${BASE}/comments/threadcount.json`, { headers, cache: "no-store" }),
  ]);

  if (!sectionRes.ok || !mainRes.ok || !countsRes.ok) {
    throw new Error("Failed to fetch upstream EverythingMoe endpoints");
  }

  const [sectionHtml, graveyardHtml, mainJson, deadJson, threadCounts] = await Promise.all([
    sectionRes.text(),
    graveyardRes.ok ? graveyardRes.text() : Promise.resolve(""),
    mainRes.json(),
    deadRes.ok ? deadRes.json() : Promise.resolve({}),
    countsRes.json(),
  ]);

  const rawSites = parseAnimeHtml(sectionHtml, mainJson, threadCounts, nowIso);
  const graveyardSites = graveyardHtml
    ? parseAnimeHtml(graveyardHtml, deadJson, threadCounts, nowIso)
    : [];
  const prevSites = readLocalEmSites();
  const prevHistory = readLocalRankHistory();
  const prevBySlug = new Map(prevSites.map((s) => [s.slug, s]));
  const newEvents: RankChangeEvent[] = [];

  const sites: EmAnimeSite[] = rawSites.map((site) => {
    const prev = prevBySlug.get(site.slug);
    if (!prev) {
      if (prevSites.length > 0) {
        newEvents.push({
          site_slug: site.slug,
          site_name: site.name,
          old_rank: null,
          new_rank: site.rank,
          delta: 0,
          event_type: "added",
          recorded_at: nowIso,
        });
      }
      return { ...site, prev_rank: null, rank_delta: 0 };
    }

    const delta = prev.rank - site.rank;
    if (delta !== 0) {
      newEvents.push({
        site_slug: site.slug,
        site_name: site.name,
        old_rank: prev.rank,
        new_rank: site.rank,
        delta,
        event_type: "moved",
        recorded_at: nowIso,
      });
      return { ...site, prev_rank: prev.rank, rank_delta: delta };
    }

    return {
      ...site,
      prev_rank: prev.prev_rank ?? null,
      rank_delta: prev.rank_delta ?? 0,
    };
  });

  if (prevSites.length > 0) {
    const currentSlugs = new Set(sites.map((s) => s.slug));
    for (const prev of prevSites) {
      if (!currentSlugs.has(prev.slug)) {
        newEvents.push({
          site_slug: prev.slug,
          site_name: prev.name,
          old_rank: prev.rank,
          new_rank: 0,
          delta: 0,
          event_type: "removed",
          recorded_at: nowIso,
        });
      }
    }
  }

  // Sync active + graveyard comment threads append-only
  let totalComments = 0;
  let preservedDeleted = 0;

  for (const site of [...sites.slice(0, 25), ...graveyardSites.slice(0, 25)]) {
    try {
      let res = await fetch(`${BASE}/comments/cache/s-${site.slug}.json`, {
        headers,
        cache: "no-store",
      });
      if (!res.ok && site.slug !== site.slug.toLowerCase()) {
        res = await fetch(`${BASE}/comments/cache/s-${site.slug.toLowerCase()}.json`, {
          headers,
          cache: "no-store",
        });
      }
      if (!res.ok) continue;
      const payload = await res.json();
      const posts = Array.isArray(payload?.post) ? payload.post : [];
      const incoming: Omit<
        ArchivedComment,
        "first_seen_at" | "last_seen_at" | "deleted_upstream"
      >[] = posts.map((p: Record<string, unknown>) => ({
        external_id: String(p.id ?? ""),
        site_slug: site.slug,
        parent_id: p.parent ? String(p.parent) : null,
        username: typeof p.username === "string" && p.username ? p.username : "Anonymous",
        avatar_url: typeof p.pic === "string" ? p.pic : null,
        message: typeof p.message === "string" ? p.message : "",
        votes: Number(p.vote || 0),
        created_at: p.created
          ? new Date(
              typeof p.created === "number" ? p.created * 1000 : String(p.created)
            ).toISOString()
          : nowIso,
      }));

      const existing = readLocalEmComments(site.slug);
      const merged = mergeCommentsAppendOnly(existing, incoming, nowIso);
      totalComments += merged.length;
      preservedDeleted += merged.filter((c) => c.deleted_upstream).length;

      try {
        writeLocalEmComments(site.slug, merged);
      } catch {
        // read-only serverless FS
      }
    } catch {
      // skip individual thread failure
    }
  }

  try {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(path.join(OUT_DIR, "anime-sites.json"), JSON.stringify(sites, null, 2));
    if (graveyardSites.length > 0) {
      fs.writeFileSync(
        path.join(OUT_DIR, "graveyard.json"),
        JSON.stringify(graveyardSites, null, 2)
      );
    }
    fs.writeFileSync(
      path.join(OUT_DIR, "rank-history.json"),
      JSON.stringify([...newEvents, ...prevHistory].slice(0, 500), null, 2)
    );
  } catch {
    // read-only serverless FS
  }

  return {
    ok: true,
    syncedAt: nowIso,
    syncedSites: sites.length,
    rankChanges: newEvents.length,
    totalComments,
    preservedDeleted,
  };
}

function isAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true; // allow local dev without secret
  const auth = req.headers.get("authorization");
  return auth === `Bearer ${secret}`;
}

export async function GET(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await runSync();
    return NextResponse.json(result);
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Sync failed" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  return GET(req);
}
