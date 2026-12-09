import { NextResponse } from "next/server";
import { like } from "drizzle-orm";
import { db } from "@/db";
import { media, siteSettings } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { errorResponse, readJson, text } from "@/lib/validation";
import { standardGenres } from "@/lib/admin-taxonomy";

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth !== true) return auth;
  try {
    const [titles, custom] = await Promise.all([
      db.selectDistinct({ genres: media.genres }).from(media),
      db.select({ name: siteSettings.value }).from(siteSettings).where(like(siteSettings.key, "genre:%")),
    ]);
    const names = [...standardGenres, ...custom.map(g => g.name), ...titles.flatMap(t => (t.genres || "").split(","))];
    const genres = new Map<string, string>();
    for (const raw of names) {
      const name = raw.trim();
      if (name && !genres.has(name.toLowerCase())) genres.set(name.toLowerCase(), name);
    }
    return NextResponse.json([...genres.values()].sort((a,b) => a.localeCompare(b)));
  } catch (error) { return errorResponse(error); }
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth !== true) return auth;
  try {
    const body = await readJson(req);
    const name = text(body.name, "Genre", 80, true)!;
    if (name.includes(",")) return NextResponse.json({ error: "Enter one genre at a time." }, {status: 400});
    await db.insert(siteSettings).values({key: "genre:" + name.toLowerCase(), value: name}).onConflictDoNothing();
    return NextResponse.json({ name });
  } catch (error) { return errorResponse(error); }
}
