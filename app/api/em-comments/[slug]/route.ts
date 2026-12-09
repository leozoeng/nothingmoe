import { NextResponse } from "next/server";
import {
  mergeCommentsAppendOnly,
  readLocalEmComments,
  writeLocalEmComments,
  type ArchivedComment,
} from "@/lib/everythingmoe";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeSlug) {
    return NextResponse.json({ comments: [] }, { status: 400 });
  }

  const existing = readLocalEmComments(safeSlug);

  // Attempt live append-only refresh from everythingmoe.com (never deletes archived comments)
  try {
    const candidates = Array.from(new Set([safeSlug, safeSlug.toLowerCase()]));
    let res: Response | null = null;
    for (const candidate of candidates) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const attempt = await fetch(
        `https://everythingmoe.com/comments/cache/s-${candidate}.json`,
        {
          headers: { "User-Agent": "NothingMoe-ArchiveSync/1.0" },
          signal: controller.signal,
          cache: "no-store",
        }
      );
      clearTimeout(timeout);
      if (attempt.ok) {
        res = attempt;
        break;
      }
    }

    if (res && res.ok) {
      const payload = await res.json();
      const posts = Array.isArray(payload?.post) ? payload.post : [];
      const nowIso = new Date().toISOString();

      const incoming: Omit<
        ArchivedComment,
        "first_seen_at" | "last_seen_at" | "deleted_upstream"
      >[] = posts.map((p: Record<string, unknown>) => ({
        external_id: String(p.id ?? ""),
        site_slug: safeSlug,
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

      const merged = mergeCommentsAppendOnly(existing, incoming, nowIso);
      try {
        writeLocalEmComments(safeSlug, merged);
      } catch {
        // Read-only filesystem (e.g. serverless prod) — return merged archive directly
      }

      return NextResponse.json({
        slug: safeSlug,
        total: merged.length,
        preservedDeleted: merged.filter((c) => c.deleted_upstream).length,
        comments: merged,
      });
    }
  } catch {
    // Offline or upstream timeout — serve local archive seamlessly
  }

  return NextResponse.json({
    slug: safeSlug,
    total: existing.length,
    preservedDeleted: existing.filter((c) => c.deleted_upstream).length,
    comments: existing,
  });
}
