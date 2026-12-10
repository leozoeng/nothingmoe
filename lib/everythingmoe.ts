import fs from "node:fs";
import path from "node:path";
import type { Site } from "./sites";

export type AltLink = {
  label: string;
  url: string;
  badge?: string;
  cons?: string[];
  pros?: string[];
  note?: string;
};

export type ArchivedComment = {
  external_id: string;
  site_slug: string;
  parent_id: string | null;
  username: string;
  avatar_url?: string | null;
  message: string;
  votes: number;
  created_at: string;
  first_seen_at: string;
  last_seen_at: string;
  deleted_upstream: boolean;
};

export type RankChangeEvent = {
  site_slug: string;
  site_name: string;
  old_rank: number | null;
  new_rank: number;
  delta: number;
  event_type: "moved" | "added" | "removed";
  recorded_at: string;
};

export type EmAnimeSite = {
  slug: string;
  rank: number;
  prev_rank?: number | null;
  rank_delta?: number;
  graveyard_category?: "anime" | "manga" | "hentai" | "hentairead";
  name: string;
  url: string;
  domain: string;
  icon_url: string;
  is_new: boolean;
  pros: string[];
  cons: string[];
  note: string | null;
  alt_links: AltLink[];
  comment_count: number;
  synced_at: string;
};

export type UnifiedArenaSite = Site & {
  emRank?: number;
  prevRank?: number | null;
  rankDelta?: number;
  isNew?: boolean;
  pros?: string[];
  cons?: string[];
  note?: string | null;
  altLinks?: AltLink[];
  commentCount?: number;
  parentSlug?: string;
  parentName?: string;
  badge?: string;
};

const LOCAL_DATA_DIR = path.join(process.cwd(), "data", "everythingmoe");
const LOCAL_SITES_PATH = path.join(LOCAL_DATA_DIR, "sections", "anime.json");
const LOCAL_GRAVEYARD_PATH = path.join(LOCAL_DATA_DIR, "graveyard.json");
const LOCAL_HISTORY_PATH = path.join(LOCAL_DATA_DIR, "rank-history.json");
const LOCAL_COMMENTS_DIR = path.join(LOCAL_DATA_DIR, "comments");

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.replace(/^https?:\/\//, "").split("/")[0] || url;
  }
}

export function parseHashList(raw?: string | null): string[] {
  if (!raw || typeof raw !== "string") return [];
  return raw
    .split("#")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseAltLinks(raw?: string | null): AltLink[] {
  if (!raw || typeof raw !== "string") return [];
  return raw
    .split("#")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [label, url] = entry.split("<<").map((p) => p.trim());
      if (!url) return null;
      const resolved = url.startsWith("/") ? `https://everythingmoe.com${url}` : url;
      return { label: label || extractDomain(resolved), url: resolved };
    })
    .filter((item): item is AltLink => item !== null);
}

/**
 * Append-only merge: NEVER deletes previously archived comments.
 * Any comment that was archived earlier but is missing from the latest upstream
 * payload is preserved with `deleted_upstream = true`.
 */
export function mergeCommentsAppendOnly(
  existing: ArchivedComment[],
  incoming: Omit<ArchivedComment, "first_seen_at" | "last_seen_at" | "deleted_upstream">[],
  nowIso: string
): ArchivedComment[] {
  const byId = new Map<string, ArchivedComment>();
  for (const c of existing) {
    byId.set(c.external_id, c);
  }

  const incomingIds = new Set<string>();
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

  // Preserve comments removed upstream and flag them
  for (const [id, prev] of byId.entries()) {
    if (!incomingIds.has(id) && !prev.deleted_upstream) {
      byId.set(id, {
        ...prev,
        deleted_upstream: true,
      });
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export function readLocalEmSection(sectionId: string): EmAnimeSite[] {
  try {
    const file = path.join(LOCAL_DATA_DIR, "sections", `${sectionId}.json`);
    if (!fs.existsSync(file)) return [];
    const raw = fs.readFileSync(file, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function readLocalEmSites(): EmAnimeSite[] {
  try {
    if (!fs.existsSync(LOCAL_SITES_PATH)) return [];
    const raw = fs.readFileSync(LOCAL_SITES_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function readLocalGraveyardSites(): EmAnimeSite[] {
  try {
    if (!fs.existsSync(LOCAL_GRAVEYARD_PATH)) return [];
    const raw = fs.readFileSync(LOCAL_GRAVEYARD_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function readLocalRankHistory(): RankChangeEvent[] {
  try {
    if (!fs.existsSync(LOCAL_HISTORY_PATH)) return [];
    const raw = fs.readFileSync(LOCAL_HISTORY_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function readLocalEmComments(slug: string): ArchivedComment[] {
  try {
    const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, "");
    const filePath = path.join(LOCAL_COMMENTS_DIR, `${safeSlug}.json`);
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalEmComments(slug: string, comments: ArchivedComment[]) {
  const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, "");
  fs.mkdirSync(LOCAL_COMMENTS_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(LOCAL_COMMENTS_DIR, `${safeSlug}.json`),
    JSON.stringify(comments, null, 2)
  );
}

/**
 * Merges synced EverythingMoe anime streaming sites with local NothingMoe metadata
 * (screenshots, hosting specs, ad specs, etc.) whenever slugs or domains match.
 */
export function mergeSitesWithEverythingMoe(
  localSites: Site[],
  emSites: EmAnimeSite[]
): UnifiedArenaSite[] {
  if (emSites.length === 0) {
    return localSites;
  }

  const localBySlug = new Map(localSites.map((s) => [s.slug.toLowerCase(), s]));
  const localByDomain = new Map(localSites.map((s) => [s.domain.toLowerCase(), s]));

  return emSites.map((em) => {
    const match =
      localBySlug.get(em.slug.toLowerCase()) ||
      localByDomain.get(em.domain.toLowerCase());

    if (match) {
      return {
        ...match,
        emRank: em.rank,
        prevRank: em.prev_rank ?? null,
        rankDelta: em.rank_delta ?? 0,
        isNew: em.is_new,
        pros: em.pros,
        cons: em.cons,
        note: em.note,
        altLinks: em.alt_links,
        commentCount: em.comment_count,
      };
    }

    return {
      slug: em.slug,
      name: em.name,
      domain: em.domain,
      href: em.url,
      icon: em.icon_url,
      category: "japanese",
      reason: em.pros[0] || "anime streaming",
      line: em.note || em.pros.join(" · ") || `${em.name} (${em.domain})`,
      started: "—",
      featureList: em.pros.slice(0, 6),
      seed: { ui: 0, ux: 0, catalog: 0, features: 0 },
      emRank: em.rank,
      prevRank: em.prev_rank ?? null,
      rankDelta: em.rank_delta ?? 0,
      isNew: em.is_new,
      pros: em.pros,
      cons: em.cons,
      note: em.note,
      altLinks: em.alt_links,
      commentCount: em.comment_count,
    };
  });
}

function slugifyLabel(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function emToSite(em: EmAnimeSite): Site {
  return {
    slug: em.slug,
    name: em.name,
    domain: em.domain,
    href: em.url,
    icon: em.icon_url,
    category: "japanese",
    reason: em.pros?.[0] || "anime & manga index",
    line: em.note || em.pros?.join(" · ") || `${em.name} (${em.domain})`,
    started: "—",
    featureList: em.pros?.slice(0, 6) ?? [],
    seed: { ui: 0, ux: 0, catalog: 0, features: 0 },
  };
}

/**
 * Resolves any EverythingMoe entry or individual sub-site inside a group
 * (e.g. "anikoto-anichi", "yomito-senpaiflix") for /site/[slug] pages.
 */
export function findEmSiteOrGroupMemberBySlug(slug: string): Site | null {
  const target = slug.toLowerCase();
  const pools: EmAnimeSite[] = [
    ...readLocalEmSection("anime"),
    ...readLocalEmSection("manga"),
    ...readLocalEmSection("hentai"),
    ...readLocalEmSection("hentairead"),
    ...readLocalGraveyardSites(),
  ];

  for (const em of pools) {
    if (em.slug.toLowerCase() === target) {
      return emToSite(em);
    }
    for (const alt of em.alt_links ?? []) {
      if (!alt.url || alt.label.toLowerCase() === "other" || alt.url.includes("everythingmoe.com/post/")) {
        continue;
      }
      const subSlug = `${em.slug}-${slugifyLabel(alt.label)}`.toLowerCase();
      if (subSlug === target || slugifyLabel(alt.label) === target) {
        let domain = em.domain;
        try {
          domain = new URL(alt.url).hostname.replace(/^www\./, "");
        } catch {
          // keep parent domain fallback
        }
        return {
          slug: subSlug,
          name: alt.label,
          domain,
          href: alt.url,
          icon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
          category: "japanese",
          reason: `Part of ${em.name} group`,
          line: `Part of ${em.name} group.${em.note ? ` ${em.note}` : ""}`,
          started: "—",
          featureList: em.pros?.slice(0, 6) ?? [],
          seed: { ui: 0, ux: 0, catalog: 0, features: 0 },
        };
      }
    }
  }
  return null;
}
