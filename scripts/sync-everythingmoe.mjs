#!/usr/bin/env node
/**
 * Syncs all EverythingMoe sections (excluding drama, forums, western) + Graveyard,
 * plus pros/cons, notes, mirror links, rank history, and append-only comments.
 *
 * Usage:
 *   npm run sync:em
 *   npm run sync:em -- --all-comments
 *   npm run sync:em -- --graveyard-comments
 */

import fs from "node:fs";
import path from "node:path";

const BASE = "https://everythingmoe.com";
const OUT_DIR = path.join(process.cwd(), "data", "everythingmoe");
const SECTIONS_DIR = path.join(OUT_DIR, "sections");
const COMMENTS_DIR = path.join(OUT_DIR, "comments");
const ALL_COMMENTS = process.argv.includes("--all-comments");

const EXCLUDED_SECTIONS = new Set(["drama", "forums", "western"]);

const SECTION_IDS = [
  "anime",
  "donghua",
  "manga",
  "manhwa",
  "novel",
  "download",
  "music",
  "database",
  "schedule",
  "hentai",
  "hentairead",
  "apps",
  "game",
  "tools",
  "utils",
  "wiki",
  "artboard",
  "vtuber",
  "gacha",
  "cosplay",
  "amv",
  "quiz",
  "trend",
].filter((id) => !EXCLUDED_SECTIONS.has(id));

function extractDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.replace(/^https?:\/\//, "").split("/")[0] || url;
  }
}

function parseHashList(raw) {
  if (!raw || typeof raw !== "string") return [];
  return raw
    .split("#")
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseAltLinks(raw) {
  if (!raw || typeof raw !== "string") return [];
  return raw
    .split("#")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [label, url] = entry.split("<<").map((p) => p.trim());
      if (!url) return null;
      const resolved = url.startsWith("/") ? `${BASE}${url}` : url;
      return { label: label || extractDomain(resolved), url: resolved };
    })
    .filter(Boolean);
}

function stripTags(html) {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function decodeEntities(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseSectionHtml(html, metaJson, threadCounts, nowIso) {
  const sites = [];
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

    const meta = metaJson[slug] || metaJson[slug.toLowerCase()] || {};
    const pros = parseHashList(meta.positive);
    const cons = parseHashList(meta.negative);
    const note = typeof meta.info === "string" && meta.info.trim() ? meta.info.trim() : null;
    const alt_links = parseAltLinks(meta.altlink);
    const comment_count = Number(threadCounts[`/s/${slug}`] || 0);

    sites.push({
      slug,
      rank,
      name,
      url,
      domain: extractDomain(url),
      icon_url,
      is_new,
      pros,
      cons,
      note,
      alt_links,
      comment_count,
      synced_at: nowIso,
    });
  }

  const dedup = new Map();
  for (const s of sites) {
    if (!dedup.has(s.slug)) dedup.set(s.slug, s);
  }
  return Array.from(dedup.values()).sort((a, b) => a.rank - b.rank);
}

function mergeCommentsAppendOnly(existing, incoming, nowIso) {
  const byId = new Map();
  for (const c of existing) byId.set(c.external_id, c);

  const incomingIds = new Set();
  for (const item of incoming) {
    incomingIds.add(item.external_id);
    const prev = byId.get(item.external_id);
    if (prev) {
      byId.set(item.external_id, {
        ...prev,
        votes: item.votes,
        last_seen_at: nowIso,
        deleted_upstream: false,
      });
    } else {
      byId.set(item.external_id, {
        ...item,
        first_seen_at: nowIso,
        last_seen_at: nowIso,
        deleted_upstream: false,
      });
    }
  }

  for (const [id, prev] of byId.entries()) {
    if (!incomingIds.has(id) && !prev.deleted_upstream) {
      byId.set(id, { ...prev, deleted_upstream: true });
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "NothingMoe-ArchiveSync/1.0" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function syncComments(targetSites, nowIso) {
  let totalArchived = 0;

  for (const site of targetSites) {
    try {
      let res = await fetch(`${BASE}/comments/cache/s-${site.slug}.json`, {
        headers: { "User-Agent": "NothingMoe-ArchiveSync/1.0" },
      });
      if (!res.ok && site.slug !== site.slug.toLowerCase()) {
        res = await fetch(`${BASE}/comments/cache/s-${site.slug.toLowerCase()}.json`, {
          headers: { "User-Agent": "NothingMoe-ArchiveSync/1.0" },
        });
      }
      if (!res.ok) continue;
      const payload = await res.json();
      const posts = Array.isArray(payload?.post) ? payload.post : [];
      const incoming = posts.map((p) => ({
        external_id: String(p.id),
        site_slug: site.slug,
        parent_id: p.parent ? String(p.parent) : null,
        username: p.username || "Anonymous",
        avatar_url: p.pic || null,
        message: typeof p.message === "string" ? p.message : "",
        votes: Number(p.vote || 0),
        created_at: p.created
          ? new Date(typeof p.created === "number" ? p.created * 1000 : p.created).toISOString()
          : nowIso,
      }));

      const commentPath = path.join(COMMENTS_DIR, `${site.slug}.json`);
      const existing = fs.existsSync(commentPath)
        ? JSON.parse(fs.readFileSync(commentPath, "utf8"))
        : [];
      const merged = mergeCommentsAppendOnly(existing, incoming, nowIso);
      fs.writeFileSync(commentPath, JSON.stringify(merged, null, 2));
      totalArchived += merged.length;
    } catch {
      // skip individual thread failure
    }
  }
  return totalArchived;
}

function readCustomAdditions() {
  try {
    const file = path.join(OUT_DIR, "custom-additions.json");
    if (!fs.existsSync(file)) return { groupLinks: {}, extraSites: {} };
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    return {
      groupLinks: parsed?.groupLinks && typeof parsed.groupLinks === "object" ? parsed.groupLinks : {},
      extraSites: parsed?.extraSites && typeof parsed.extraSites === "object" ? parsed.extraSites : {},
    };
  } catch {
    return { groupLinks: {}, extraSites: {} };
  }
}

function applyCustomAdditions(sectionId, sites, custom, nowIso) {
  const groupLinks = custom.groupLinks || {};
  const merged = sites.map((site) => {
    const extras = groupLinks[site.slug] || groupLinks[site.slug.toLowerCase()];
    if (!Array.isArray(extras) || extras.length === 0) return site;
    const alt_links = [...(site.alt_links || [])];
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
    return { ...site, alt_links };
  });

  const extraList = custom.extraSites?.[sectionId];
  if (Array.isArray(extraList) && extraList.length > 0) {
    const seen = new Set(merged.map((s) => s.slug.toLowerCase()));
    let nextRank = merged.length + 1;
    for (const raw of extraList) {
      if (!raw?.slug || seen.has(String(raw.slug).toLowerCase())) continue;
      seen.add(String(raw.slug).toLowerCase());
      merged.push({
        ...raw,
        rank: raw.rank ?? nextRank++,
        synced_at: raw.synced_at ?? nowIso,
      });
    }
  }
  return merged;
}

async function main() {
  const nowIso = new Date().toISOString();
  fs.mkdirSync(SECTIONS_DIR, { recursive: true });
  fs.mkdirSync(COMMENTS_DIR, { recursive: true });
  const customAdditions = readCustomAdditions();

  if (process.argv.includes("--graveyard-comments")) {
    const dead = JSON.parse(fs.readFileSync(path.join(OUT_DIR, "graveyard.json"), "utf8"));
    const withThreads = dead.filter((s) => s.comment_count > 0);
    const total = await syncComments(withThreads, nowIso);
    console.log(`[sync:em] ${withThreads.length} graveyard threads, ${total} comments archived.`);
    return;
  }

  console.log("[sync:em] Fetching main.json, dead.json, and threadcount.json...");
  const [mainJson, deadJson, threadCounts] = await Promise.all([
    fetchJson(`${BASE}/data/cache/main.json`),
    fetchJson(`${BASE}/data/cache/dead.json`),
    fetchJson(`${BASE}/comments/threadcount.json`),
  ]);

  const sectionCounts = {};
  let animeSites = [];

  for (const sectionId of SECTION_IDS) {
    try {
      const res = await fetch(`${BASE}/section/${sectionId}`, {
        headers: { "User-Agent": "NothingMoe-ArchiveSync/1.0" },
      });
      if (!res.ok) {
        console.warn(`[sync:em] Skipped section/${sectionId}: HTTP ${res.status}`);
        continue;
      }
      const html = await res.text();
      const parsed = applyCustomAdditions(
        sectionId,
        parseSectionHtml(html, mainJson, threadCounts, nowIso),
        customAdditions,
        nowIso
      );
      sectionCounts[sectionId] = parsed.length;

      if (sectionId === "anime") {
        // Track rank history for anime
        const sitesPath = path.join(OUT_DIR, "anime-sites.json");
        const historyPath = path.join(OUT_DIR, "rank-history.json");
        const prevSites = fs.existsSync(sitesPath)
          ? JSON.parse(fs.readFileSync(sitesPath, "utf8"))
          : [];
        const prevHistory = fs.existsSync(historyPath)
          ? JSON.parse(fs.readFileSync(historyPath, "utf8"))
          : [];
        const prevBySlug = new Map(prevSites.map((s) => [s.slug, s]));
        const newEvents = [];

        animeSites = parsed.map((site) => {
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

        fs.writeFileSync(sitesPath, JSON.stringify(animeSites, null, 2));
        fs.writeFileSync(
          historyPath,
          JSON.stringify([...newEvents, ...prevHistory].slice(0, 500), null, 2)
        );
        fs.writeFileSync(path.join(SECTIONS_DIR, "anime.json"), JSON.stringify(animeSites, null, 2));
      } else {
        fs.writeFileSync(
          path.join(SECTIONS_DIR, `${sectionId}.json`),
          JSON.stringify(parsed, null, 2)
        );
      }

      console.log(`[sync:em] section/${sectionId}: ${parsed.length} sites`);
    } catch (err) {
      console.warn(`[sync:em] Error fetching section/${sectionId}:`, err.message);
    }
  }

  // Sync Graveyard (including NSFW dead hentai & hentai read via ?nsfw=true)
  let graveyardSites = [];
  try {
    const gRes = await fetch(`${BASE}/graveyard?nsfw=true`, {
      headers: { "User-Agent": "NothingMoe-ArchiveSync/1.0" },
    });
    if (gRes.ok) {
      const gHtml = await gRes.text();
      const targetCats = ["anime", "manga", "hentai", "hentairead"];
      const secChunks = gHtml.split(/(?=<div[^>]*id="sec-[^"]+")/i);
      const seen = new Set();

      for (const secChunk of secChunks) {
        const idMatch = secChunk.match(/id="sec-([^"]+)"/i);
        if (!idMatch) continue;
        const cat = idMatch[1].toLowerCase();
        if (!targetCats.includes(cat)) continue;

        const parsed = parseSectionHtml(secChunk, deadJson, threadCounts, nowIso);
        for (const site of parsed) {
          if (seen.has(site.slug)) continue;
          seen.add(site.slug);
          graveyardSites.push({ ...site, graveyard_category: cat });
        }
      }

      fs.writeFileSync(path.join(OUT_DIR, "graveyard.json"), JSON.stringify(graveyardSites, null, 2));
      console.log(
        `[sync:em] graveyard (anime/manga/hentai/hentairead): ${graveyardSites.length} dead sites`
      );
    }
  } catch (err) {
    console.warn("[sync:em] Error fetching graveyard:", err.message);
  }

  // Sync comments append-only: top anime sites, and every graveyard thread
  const totalArchived = await syncComments(
    [...(ALL_COMMENTS ? animeSites : animeSites.slice(0, 25)), ...graveyardSites],
    nowIso
  );

  const totalSitesAcrossSections = Object.values(sectionCounts).reduce((a, b) => a + b, 0);
  console.log(
    `[sync:em] Done! ${Object.keys(sectionCounts).length} sections (${totalSitesAcrossSections} sites) + ${graveyardSites.length} graveyard sites + ${totalArchived} comments synced.`
  );
}

main().catch((err) => {
  console.error("[sync:em] Failed:", err.message || err);
  process.exit(1);
});
