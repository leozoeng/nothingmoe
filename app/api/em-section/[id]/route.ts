import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { EM_SECTION_MAP } from "@/lib/em-sections";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase();
  if (!safeId || !EM_SECTION_MAP[safeId]) {
    return NextResponse.json({ sites: [] }, { status: 404 });
  }

  try {
    const filePath = path.join(
      process.cwd(),
      "data",
      "everythingmoe",
      "sections",
      `${safeId}.json`
    );
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ id: safeId, sites: [] });
    }
    const raw = fs.readFileSync(filePath, "utf8");
    const sites = JSON.parse(raw);
    return NextResponse.json({
      id: safeId,
      sites: Array.isArray(sites) ? sites : [],
    });
  } catch {
    return NextResponse.json({ id: safeId, sites: [] }, { status: 500 });
  }
}
