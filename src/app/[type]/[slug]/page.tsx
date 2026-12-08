import { activeContent } from "@/lib/content-state";
import type { Metadata } from "next";
import { mediaSeoMetadata, mediaStructuredData, safeJsonLd } from "@/lib/seo";
import { notFound } from "next/navigation";
import PosterImage from "@/components/PosterImage";
import Link from "next/link";
import { and, count, eq, ne, desc, sql } from "drizzle-orm";
import { db } from "@/db";
import { animeFollows, media } from "@/db/schema";
import DownloadOptions from "@/components/DownloadOptions";
import FollowButton from "@/components/FollowButton";
import EpisodeList from "@/components/EpisodeList";
import CommentSection from "@/components/CommentSection";
import MediaCard from "@/components/MediaCard";
import type { Media } from "@/lib/types";
import { getMediaDetails } from "@/lib/library";

export const dynamic = "force-dynamic";

interface PageProps { params: Promise<{ type: string; slug: string }>; }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { type, slug } = await params;
  const [item] = await db.select({
    type: media.type, title: media.title, slug: media.slug,
    description: media.description, posterUrl: media.posterUrl,
    year: media.year, genres: media.genres,
  }).from(media).where(and(eq(media.slug, slug), eq(media.type, type), await activeContent("media", media.id))).limit(1);
  if (!item || !["anime", "movie", "series"].includes(item.type)) notFound();
  return mediaSeoMetadata(item as Parameters<typeof mediaSeoMetadata>[0]);
}

export default async function DetailPage({ params }: PageProps) {
  const { type, slug } = await params;
  const [found] = await db.select({ id: media.id }).from(media).where(and(eq(media.slug, slug), eq(media.type, type), await activeContent("media", media.id))).limit(1);
  if (!found) notFound();
  const item = await getMediaDetails(found.id);
  let followerCount: number | undefined;
  try { followerCount = (await db.select({ value: count() }).from(animeFollows).where(eq(animeFollows.mediaId, item.id)))[0].value; }
  catch (error) {
    // A Preview can precede the explicitly authorized migration. An optional
    // follower count must not break the existing detail/download workflows.
    const pgError = error as { code?: string; cause?: { code?: string } };
    if ((pgError.code || pgError.cause?.code) !== "42P01") throw error;
  }
  const recommendations = await db.select().from(media).where(and(eq(media.type, item.type), ne(media.id, item.id), await activeContent("media", media.id))).orderBy(item.categoryId ? desc(sql`CASE WHEN ${media.categoryId} = ${item.categoryId} THEN 1 ELSE 0 END`) : desc(media.createdAt), desc(media.createdAt)).limit(10);
  const typeLabel = item.type === "movie" ? "Movie" : item.type === "anime" ? "Anime" : "Series";

  return (
    <div className="vault-detail-page space-y-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(mediaStructuredData(item)) }} />
      <Link href={item.type === "movie" ? "/movie" : item.type === "anime" ? "/anime" : "/series"} className="inline-block text-sm text-neutral-400 hover:text-white">← Back to {typeLabel.toLowerCase()}</Link>
      <div className="vault-detail">
        <div className="vault-detail-poster">
          <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-neutral-900 ring-1 ring-neutral-800">
            <PosterImage src={item.posterUrl} title={item.title} sizes="(max-width: 768px) 35vw, 240px" />
          </div>
        </div>
        <div className="vault-detail-info min-w-0 space-y-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-md bg-purple-500/10 px-2 py-0.5 font-medium text-purple-300 ring-1 ring-purple-500/30">{typeLabel}</span>
              {item.categoryName && <span className="rounded-md bg-neutral-800 px-2 py-0.5 text-neutral-300">{item.categoryName}</span>}
              {item.year && <span className="text-neutral-500">{item.year}</span>}
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">{item.title}</h1>
          </div>
          <FollowButton mediaId={item.id} mediaType={item.type} followerCount={followerCount} shareTitle={item.title} />
        </div>
        {/* Separate from the header so mobile synopsis text can flow below the poster. */}
        {item.description && (
          <p className="vault-detail-description min-w-0 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-neutral-300">
            {item.description}
          </p>
        )}
      </div>

      {(item.downloadLinks?.length || 0) > 0 && (
        <section id="downloads" aria-label="Available downloads" className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">{item.type === "movie" ? "Available downloads" : "Additional downloads"}</h2>
            <p className="text-xs text-neutral-400">Choose a quality and source</p>
          </div>
          <DownloadOptions reportContext={item.title} links={item.downloadLinks!} copyWebsite={item.copyWebsite} />
        </section>
      )}
      {item.type === "movie" && !item.downloadLinks?.length && <p className="rounded-xl border border-white/10 bg-neutral-900/50 px-4 py-3 text-sm text-neutral-400">No download links available yet.</p>}

      {item.type !== "movie" && <div className="space-y-4">
        <div><p className="vault-eyebrow">KEEP EXPLORING</p><h2 className="mt-1 text-xl font-bold text-white">Seasons &amp; episodes</h2></div>
        {!item.seasons?.length && <div className="rounded-lg border border-dashed border-neutral-800 p-8 text-center text-neutral-500">No seasons or episodes added yet.</div>}
        {item.seasons?.map((season) => <details key={season.id} open className="vault-season group">
          <summary className="flex cursor-pointer list-none items-center gap-3 p-4 sm:p-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-purple-500/10 text-sm font-bold text-purple-300">{String(season.seasonNumber).padStart(2, "0")}</span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-white sm:text-base">Season {season.seasonNumber}{season.name ? ` — ${season.name}` : ""}</span><span className="mt-1 block text-xs text-neutral-400">{season.episodes.length} episodes</span></span>
            <span aria-hidden="true" className="text-purple-300 transition-transform group-open:rotate-180">⌄</span>
          </summary>
          <div className="space-y-4 border-t border-white/5 p-3 sm:p-5">
          {season.downloadLinks.length > 0 && <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Complete season downloads</h3>
            <DownloadOptions reportContext={`${item.title} · Season ${season.seasonNumber}`} links={season.downloadLinks} copyWebsite={item.copyWebsite} />
          </div>}
          <EpisodeList seasonNumber={season.seasonNumber} mediaId={item.id} episodes={season.episodes} copyWebsite={item.copyWebsite} mediaTitle={item.title} mediaSlug={item.slug} mediaType={item.type === "anime" ? "anime" : "series"} posterUrl={item.posterUrl} totalEpisodes={item.seasons?.reduce((count, row) => count + row.episodes.length, 0) ?? 0} />
          </div>
        </details>)}
      </div>}

      <CommentSection mediaId={item.id} enabled={item.commentsEnabled !== false} />
      {recommendations.length > 0 && (
        <section aria-label="Recommended titles" className="space-y-4 py-4">
          <h2 className="border-l-4 border-violet-500 pl-3 text-xl font-bold text-white">You May Also Like · {item.type === "movie" ? "Movies" : item.type === "anime" ? "Anime" : "Series"}</h2>
          <div className="-mx-2 flex snap-x snap-mandatory gap-3 overflow-x-auto px-2 pb-3 [scrollbar-width:none] sm:gap-4">
            {recommendations.map((recommended) => (
              <div key={recommended.id} className="w-[44%] max-w-[210px] shrink-0 snap-start sm:w-[25%]">
                <MediaCard item={{ ...recommended, type: recommended.type as Media["type"] }} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
