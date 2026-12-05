"use client";

import Link from "next/link";
import { useState } from "react";
import PosterImage from "./PosterImage";
import type { Media } from "@/lib/types";

type FeaturedItem = Pick<Media, "id" | "type" | "title" | "slug" | "description" | "year" | "posterUrl" | "thumbnailUrl" | "categoryName">;

export default function FeaturedShowcase({ items }: { items: FeaturedItem[] }) {
  const [index, setIndex] = useState(0);
  if (!items.length) return null;
  const item = items[index % items.length];
  const href = "/" + item.type + "/" + item.slug;
  const hasMultiple = items.length > 1;

  return (
    <section className="vault-featured relative isolate overflow-hidden rounded-2xl border border-white/10 bg-[#17111f]" aria-label="Featured titles" data-testid="featured-showcase">
      <div key={item.id} className="vault-featured-art absolute inset-0" aria-hidden="true">
        <PosterImage src={item.thumbnailUrl || item.posterUrl} title={item.title} priority sizes="(max-width: 768px) 100vw, 1200px" className="object-cover object-center opacity-55" />
        <div className="vault-featured-shade absolute inset-0" />
      </div>
      <div className="relative z-10 flex min-h-[260px] flex-col justify-end gap-3 px-5 py-5 sm:min-h-[340px] sm:px-9 sm:py-8">
        <span className="w-fit rounded-full border border-purple-300/30 bg-purple-950/70 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-purple-100">Spotlight · Gojo&apos;s Vault</span>
        <div className="max-w-xl">
          <p className="mb-1 text-xs font-semibold text-purple-200">{item.categoryName || (item.type === "anime" ? "Anime" : item.type === "movie" ? "Movie" : "Series")}{item.year ? " · " + item.year : ""}</p>
          <h2 className="line-clamp-2 text-2xl font-extrabold leading-tight text-white drop-shadow-lg sm:text-4xl">{item.title}</h2>
          {item.description && <p className="mt-2 line-clamp-2 max-w-lg text-xs leading-relaxed text-neutral-200 sm:text-sm">{item.description}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link className="vault-primary min-h-11" href={href}>View title <span aria-hidden="true">→</span></Link>
          <Link href="#library" className="vault-secondary min-h-11">Browse all</Link>
        </div>
        {hasMultiple && <div className="absolute right-4 top-4 flex items-center gap-1.5 sm:bottom-6 sm:right-8 sm:top-auto">
          <button type="button" aria-label="Previous featured title" onClick={() => setIndex((value) => (value + items.length - 1) % items.length)} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/60 text-xl text-white backdrop-blur hover:bg-purple-900/70">‹</button>
          <span className="min-w-10 text-center text-xs font-semibold tabular-nums text-white">{index + 1}/{items.length}</span>
          <button type="button" aria-label="Next featured title" onClick={() => setIndex((value) => (value + 1) % items.length)} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/60 text-xl text-white backdrop-blur hover:bg-purple-900/70">›</button>
        </div>}
      </div>
    </section>
  );
}
