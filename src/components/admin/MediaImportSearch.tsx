"use client";

import { useEffect, useRef, useState } from "react";
import PosterImage from "@/components/PosterImage";
import type { MediaType } from "@/lib/types";

export type ImportChoice = {
  mediaType: MediaType;
  title: string;
  description: string;
  posterUrl: string | null;
  year: number | null;
  genres: string;
  episodeCount: number | null;
  externalSource: "anilist" | "tvmaze" | "tmdb" | "itunes";
  externalId: string;
};
type Props = { locked?: boolean; type: MediaType; initialQuery: string; onSelect: (item: ImportChoice) => void; disabled?: boolean };
const labels = { anime: "Anime", series: "Series", movie: "Movie" };

export default function MediaImportSearch({ type, locked, initialQuery, onSelect, disabled }: Props) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<ImportChoice[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const recent = useRef(new Map<string, { expires: number; items: ImportChoice[] }>());
  const request = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    request.current?.abort();
  };
  useEffect(() => cancel, []);

  const selectResult = async (item: ImportChoice) => {
    cancel();
    const controller = new AbortController();
    request.current = controller;
    setOpen(false);
    setError("");
    setQuery(item.title);
    if (item.mediaType === "series" && !item.episodeCount) {
      setLoading(true);
      try {
        const response = await fetch("/api/admin/media-import?" + new URLSearchParams({ type: "series", details: item.externalId }), {
          cache: "no-store", signal: controller.signal,
        });
        if (response.ok) {
          const metadata = await response.json();
          if (typeof metadata.episodeCount === "number") item = { ...item, episodeCount: metadata.episodeCount };
        }
      } catch { /* Episode count is optional. */ }
    }
    if (controller.signal.aborted) return;
    setLoading(false);
    onSelect(item);
  };

  const search = async (value: string) => {
    cancel();
    const term = value.trim();
    if (term.length < 2) { setError("Enter at least two letters."); return; }
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setError(""); setOpen(true); setLoading(true); setResults([]);
    const sources: MediaType[] = locked ? [type] : ["anime", "movie", "series"];
    const matches: ImportChoice[][] = sources.map(() => []);
    let failures = 0;
    await Promise.all(sources.map(async (mediaType, index) => {
      try {
        const key = new URLSearchParams({ type: mediaType, q: term }).toString();
        const cache = recent.current;
        const hit = cache.get(key);
        if (hit && hit.expires > Date.now()) {
          matches[index] = hit.items;
        } else {
          const response = await fetch("/api/admin/media-import?" + key, { signal, cache: "no-store" });
          if (!response.ok) throw new Error();
          const body = await response.json() as { results: ImportChoice[]; configured?: boolean };
          if (signal.aborted) return;
          if (body.configured === false) { failures++; return; }
          matches[index] = body.results.map(item => ({ ...item, mediaType }));
          if (matches[index].length) {
            cache.delete(key);
            cache.set(key, { expires: Date.now() + 60_000, items: matches[index] });
            if (cache.size > 12) cache.delete(cache.keys().next().value!);
          }
        }
        // Interleave providers so the first match from each is visible on mobile.
        const rows = Array.from({ length: Math.max(...matches.map(list => list.length)) },
          (_, i) => matches.flatMap(list => list.slice(i, i + 1))).flat();
        setResults(rows);
      } catch { failures++; }
    }));
    if (signal.aborted) return;
    if (failures && !matches.some(list => list.length)) setError("Some sources are unavailable. Try again or enter details manually.");
    setLoading(false);
  };

  const changeQuery = (value: string) => {
    cancel();
    setQuery(value); setOpen(false); setError(""); setResults([]); setLoading(false);
    if (value.trim().length >= 2) timer.current = setTimeout(() => void search(value), 350);
  };
  return (
    <section aria-label="Search and auto-fill media" className="min-w-0 rounded-2xl border border-violet-500/25 bg-gradient-to-br from-[#251935] via-[#181421] to-[#15131c] p-3 sm:p-4">
      <div className="mb-3 flex items-center gap-3">
        <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/20 text-violet-200">✦</span>
        <div>
          <h3 className="text-sm font-bold text-white">Find &amp; auto-fill</h3>
          <p className="text-[11px] text-neutral-400">{locked ? labels[type] : "Anime, movies & series"} · Type to search, then select a title.</p>
        </div>
      </div>
      <div role="search" className="flex min-w-0 gap-2">
        <input aria-label="Search title to auto-fill" value={query} onChange={(event) => changeQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void search(query); } }}
          disabled={disabled} maxLength={100} placeholder="Enter anime, movie or series title"
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white outline-none placeholder:text-neutral-500 focus:border-violet-400" />
        <button type="button" onClick={() => void search(query)} disabled={disabled || loading}
          className="min-h-11 shrink-0 rounded-xl bg-violet-600 px-4 text-xs font-bold text-white transition hover:bg-violet-500 disabled:opacity-60">{loading ? "Finding…" : "Search"}</button>
      </div>
      {error && <p role="status" className="mt-2 text-xs text-amber-200">{error}</p>}
      {open && !loading && !error && !results.length && <p role="status" className="mt-2 text-xs text-neutral-400">No matches. You can still enter the details manually.</p>}
      {open && results.length > 0 && (
        <div aria-label="Metadata search results" className="mt-3 max-h-80 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-[#0f1019] p-1.5">
          {results.map((item) => (
            <button type="button" key={item.externalSource + ":" + item.externalId} disabled={disabled}
              onClick={() => { void selectResult(item); }}
              aria-label={"Use " + item.title + " details (" + labels[item.mediaType] + ")"}
              className="flex w-full min-w-0 items-center gap-3 rounded-lg p-2 text-left transition hover:bg-violet-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">
              <span className="relative h-14 w-10 shrink-0 overflow-hidden rounded-md bg-neutral-800">
                <PosterImage src={item.posterUrl} title={item.title} sizes="40px" className="object-cover" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-white">{item.title}</span>
                <span className="mt-0.5 block truncate text-[11px] text-neutral-400">
                  <span className="font-semibold text-violet-300">{labels[item.mediaType]}</span> · {item.year || "Year unknown"}{item.episodeCount ? " · " + item.episodeCount + " episodes" : ""}
                </span>
                {!!item.genres && <span className="block truncate text-[10px] text-violet-200/80">{item.genres}</span>}
              </span>
              <span className="rounded-lg bg-violet-500/20 px-2 py-1 text-[11px] font-semibold text-purple-200">Use</span>
            </button>
          ))}
        </div>
      )}
      <p className="mt-3 text-[11px] text-neutral-500">Optional. You can edit every imported field or add a title manually.</p>
    </section>
  );
}
