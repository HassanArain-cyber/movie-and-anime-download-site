"use client";

import { useEffect, useMemo, useState } from "react";
import PosterImage from "./PosterImage";
import styles from "./EpisodeGrid.module.css";
import type { CSSProperties } from "react";
import DownloadOptions from "./DownloadOptions";
import { saveContinueEpisode, setEpisodeWatched, useWatchedEpisodeIds } from "./ContinueWatching";
import type { DownloadLink, EpisodeWithLinks, VideoQuality } from "@/lib/types";
import {
  getLinkHref,
  getLinkProvider,
  getQuality,
  QUALITY_ORDER,
  qualityDisplay,
  createBulkDownloadQueue,
  type BulkQualityChoice,
} from "@/lib/media-links";
import DownloadButton from "./DownloadButton";
import CommentSection from "./CommentSection";

interface BulkDownloadItem {
  episodeId: number;
  episodeNumber: number;
  title: string;
  status: "pending" | "completed" | "skipped" | "failed";
  message: string;
  link: DownloadLink | null;
}

interface BulkDownloadResult {
  requested: number;
  quality: string;
  items: BulkDownloadItem[];
}

function choiceLabel(choice: BulkQualityChoice): string {
  if (choice === "best") return "Best available per episode";
  if (choice === "unspecified") return qualityDisplay(null);
  return qualityDisplay(choice);
}

export default function EpisodeList({ artwork, seasonNumber, episodes, mediaId, copyWebsite, mediaTitle, mediaSlug, mediaType, posterUrl, totalEpisodes }: { artwork: Record<number, string | undefined>; seasonNumber: number; episodes: EpisodeWithLinks[]; mediaId: number; copyWebsite?: string | null; mediaTitle?: string; mediaSlug?: string; mediaType?: "anime" | "series"; posterUrl?: string | null; totalEpisodes?: number }) {
  const [openId, setOpenId] = useState<number | null>(null);
  const [jumpValue, setJumpValue] = useState("");
  const [jumpError, setJumpError] = useState("");
  const watched = useWatchedEpisodeIds(mediaId);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());
  const [bulkQuality, setBulkQuality] = useState<BulkQualityChoice>("best");
  const [bulkResult, setBulkResult] = useState<BulkDownloadResult | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  useEffect(() => {
    const syncHash = () => {
      const match = window.location.hash.match(/^#episode-(\d+)$/);
      const id = match ? Number(match[1]) : null;
      if (id && episodes.some((ep) => ep.id === id)) {
        setOpenId(id);
        const target = document.getElementById(`episode-${id}`);
        requestAnimationFrame(() => target?.querySelector("button[aria-expanded]")?.scrollIntoView({ block: "start" }));
      }
    };
    const timer = setTimeout(syncHash, 0);
    window.addEventListener("hashchange", syncHash);
    return () => { clearTimeout(timer); window.removeEventListener("hashchange", syncHash); };
  }, [episodes]);

  const ordered = useMemo(
    () => [...(episodes ?? [])].sort((a, b) => a.episodeNumber - b.episodeNumber),
    [episodes],
  );

  if (!episodes?.length) return <p className="rounded-md bg-neutral-900 p-4 text-sm text-neutral-500 ring-1 ring-neutral-800">No episodes added to this season.</p>;

  const lastEpisode = ordered[ordered.length - 1];
  const stepStyle = "min-h-10 w-9 text-base hover:bg-neutral-800 focus-visible:outline-offset-[-3px]";
  function stepEpisode(direction: 1 | -1) {
    const current = jumpValue ? Number(jumpValue) : episodes.find((ep) => ep.id === openId)?.episodeNumber;
    let target = ordered[0];
    if (current != null) {
      if (direction === 1) {
        target = ordered.find(ep => ep.episodeNumber > current) ?? lastEpisode;
      } else {
        for (const ep of ordered) {
          if (ep.episodeNumber >= current) break;
          target = ep;
        }
      }
    }
    setJumpValue(String(target.episodeNumber));
    setJumpError("");
  }

  const watchedCount = episodes.filter((episode) => watched.has(episode.id)).length;
  const next = episodes.find((episode) => !watched.has(episode.id));
  const openEpisode = (episode: EpisodeWithLinks) => {
    setOpenId(episode.id);
    if (mediaSlug && mediaTitle && mediaType) saveContinueEpisode({ mediaId, title: mediaTitle, href: `/${mediaType}/${mediaSlug}#episode-${episode.id}`, episodeNumber: episode.episodeNumber, posterUrl, totalEpisodes });
    requestAnimationFrame(() => {
      const row = document.getElementById(`episode-${episode.id}`);
      row?.querySelector<HTMLButtonElement>("button[aria-expanded]")?.focus({ preventScroll: true });
      row?.querySelector("button[aria-expanded]")?.scrollIntoView({ block: "start" });
    });
  };

  const selectedEpisodes = episodes.filter((episode) => selectedIds.has(episode.id));
  const availableQualities = new Set<VideoQuality>();
  let hasUnspecified = false;
  for (const episode of episodes) {
    for (const link of episode.downloadLinks || []) {
      if (!getLinkHref(link)) continue;
      const quality = getQuality(link);
      if (quality) availableQualities.add(quality);
      else hasUnspecified = true;
    }
  }
  const selectedAvailableCount = selectedEpisodes.filter((episode) => createBulkDownloadQueue([episode], bulkQuality)[0]?.status === "pending").length;

  const toggleEpisode = (id: number, checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
    setBulkResult(null);
  };

  const selectAll = () => {
    setSelectedIds(new Set(episodes.map((episode) => episode.id)));
    setBulkResult(null);
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
    setBulkResult(null);
  };

  const launchNext = (queue: BulkDownloadItem[], result: BulkDownloadResult) => {
    const nextQueue = [...queue];
    const index = nextQueue.findIndex((item) => item.status === "pending");
    if (index < 0) {
      setBulkBusy(false);
      setBulkResult({ ...result, items: nextQueue });
      return;
    }

    const item = nextQueue[index];
    const href = item.link ? getLinkHref(item.link) : null;
    if (!href || !item.link) {
      nextQueue[index] = { ...item, status: "failed", message: "This link is not safe to open." };
    } else {
      try {
        const anchor = document.createElement("a");
        anchor.href = href;
        anchor.referrerPolicy = "no-referrer";
        const provider = getLinkProvider(item.link);
        if (provider === "r2" || provider === "local") anchor.download = "";
        else {
          anchor.target = "_blank";
          anchor.rel = "noopener noreferrer";
        }
        anchor.style.display = "none";
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        const selectedQuality = getQuality(item.link);
        nextQueue[index] = { ...item, status: "completed", message: `Handed to browser${selectedQuality ? ` · ${qualityDisplay(selectedQuality)}` : ""}.` };
      } catch {
        nextQueue[index] = { ...item, status: "failed", message: "The browser could not start this download." };
      }
    }

    setBulkResult({ ...result, items: nextQueue });
    setBulkBusy(nextQueue.some((entry) => entry.status === "pending"));
  };

  const downloadSelected = () => {
    if (selectedEpisodes.length === 0) return;
    if (bulkBusy && bulkResult) {
      launchNext(bulkResult.items, bulkResult);
      return;
    }
    const items = createBulkDownloadQueue(selectedEpisodes, bulkQuality) as BulkDownloadItem[];
    const result = { requested: selectedEpisodes.length, quality: choiceLabel(bulkQuality), items };
    setBulkResult(result);
    setBulkBusy(items.some((item) => item.status === "pending"));
    // One file per explicit click keeps each handoff inside a fresh user gesture.
    // Browsers can block synthetic multiple-download bursts without user approval.
    launchNext(items, result);
  };

  const order: (VideoQuality | "unspecified")[] = [...QUALITY_ORDER, "unspecified"];

  return (
    <div className="space-y-3">
      <section aria-label="Season progress" className="space-y-2 rounded-xl border border-violet-400/25 bg-neutral-950/90 p-3">
        <p className="text-sm font-semibold">{watchedCount} of {episodes.length} watched</p>
        <progress className="block h-2 w-full accent-violet-500" aria-label="Watched episodes" value={watchedCount} max={episodes.length} />
        {next ? <button type="button" onClick={() => openEpisode(next)} className="min-h-11 w-full rounded-lg bg-violet-700 px-4 font-semibold text-white">{watchedCount ? "Continue" : "Start"} · Episode {next.episodeNumber}</button> : <p className="text-sm text-purple-200">Season complete ✓</p>}
      </section>
      {episodes.length > 1 && (
        <form className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-neutral-950/90 p-2 text-xs font-semibold text-white"
          onSubmit={(event) => {
            event.preventDefault();
            const episode = episodes.find((entry) => entry.episodeNumber === Number(jumpValue));
            if (!episode) {
              setJumpError("That episode is not listed in this season.");
              return;
            }
            setJumpError("");
            openEpisode(episode);
          }}>
          <span aria-hidden="true" className="hidden text-[11px] font-bold uppercase tracking-wide text-neutral-400 min-[390px]:inline">Jump:</span>
          <div className="flex items-stretch overflow-hidden rounded-lg border border-white/15 bg-neutral-900">
            <button type="button" aria-label="Previous episode number" className={stepStyle}
              onClick={() => stepEpisode(-1)}>−</button>
            <input aria-label="Jump to episode" name="episode" type="number" inputMode="numeric" min="1" required
              placeholder="Ep #" value={jumpValue}
              onChange={(event) => { setJumpValue(event.target.value); setJumpError(""); }}
              className="w-14 min-w-0 appearance-none border-x border-white/10 bg-neutral-950 text-center text-sm tabular-nums placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-violet-400 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
            <button type="button" aria-label="Next episode number" className={stepStyle}
              onClick={() => stepEpisode(1)}>+</button>
            <button type="submit" className="min-h-10 bg-red-600 px-3 font-bold hover:bg-red-500 focus-visible:outline-offset-[-3px]">Go</button>
          </div>
          <button type="button" className="min-h-10 whitespace-nowrap rounded-lg border border-white/15 bg-neutral-900 px-2 hover:bg-neutral-800"
            onClick={() => {
              setJumpValue(String(lastEpisode.episodeNumber));
              setJumpError("");
              openEpisode(lastEpisode);
            }}>
            <span aria-hidden="true">↓ </span>Last Ep ({lastEpisode.episodeNumber})
          </button>
          {jumpError && <span role="alert" className="w-full text-xs text-amber-200">{jumpError}</span>}
        </form>
      )}
      <div className={styles.grid}>
        {episodes.map((ep, index) => {
          const open = openId === ep.id;
          return (
            <div key={ep.id} id={`episode-${ep.id}`} className={styles.entry} style={{ "--card-order": index * 2, "--panel-mobile": Math.floor(index / 3) * 6 + 5, "--panel-wide": Math.floor(index / 6) * 12 + 11 } as CSSProperties}>
              <div className={styles.card} data-open={open}>
                <label className={styles.check} title={`Select Episode ${ep.episodeNumber}`}>
                  <input
                    type="checkbox"
                    checked={selectedIds.has(ep.id)}
                    disabled={bulkBusy}
                    onChange={(event) => toggleEpisode(ep.id, event.target.checked)}
                    aria-label={`Select episode ${ep.episodeNumber} for bulk download`}
                    className="h-4 w-4 accent-violet-500"
                  />
                </label>
                <button type="button" onClick={() => { setOpenId(open ? null : ep.id); if (!open && mediaSlug && mediaTitle && mediaType) saveContinueEpisode({ mediaId, title: mediaTitle, href: `/${mediaType}/${mediaSlug}#episode-${ep.id}`, episodeNumber: ep.episodeNumber, posterUrl, totalEpisodes }); }} aria-label={`Episode ${ep.episodeNumber}${ep.title ? " · " + ep.title : ""}${watched.has(ep.id) ? " · Watched" : ""}`} aria-expanded={open} aria-controls={`episode-info-${ep.id}`} className={styles.trigger}>
                  <span className={styles.art}>
                    {(artwork[ep.id] || posterUrl) && <PosterImage src={artwork[ep.id] || posterUrl || null} title={mediaTitle || "Episode"} sizes="(min-width: 768px) 14vw, 31vw" className="object-cover" />}
                    <span className={styles.number}>{ep.episodeNumber}</span>
                    {watched.has(ep.id) && <span aria-label="Watched" className={styles.watched}>✓</span>}
                  </span>
                  <span className={styles.title}>{ep.title || `Episode ${ep.episodeNumber}`}</span>
                  {ep.duration && <span className="block text-xs text-neutral-400">{ep.duration}</span>}
                </button>
              </div>
              {open && <div id={`episode-info-${ep.id}`} className={`${styles.panel} space-y-3 rounded-xl border border-violet-400/25 bg-neutral-950 px-3 py-3 sm:px-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-400/15 bg-violet-500/[.06] px-3 py-2">
                  <span className="text-xs text-neutral-400">Your progress · saved on this device</span>
                  <button type="button" aria-label={watched.has(ep.id) ? `Mark episode ${ep.episodeNumber} unwatched` : `Mark episode ${ep.episodeNumber} watched`}
                    onClick={() => {
                      setEpisodeWatched(mediaId, ep.id, !watched.has(ep.id));
                      if (mediaSlug && mediaTitle && mediaType) saveContinueEpisode({ mediaId, title: mediaTitle, href: `/${mediaType}/${mediaSlug}#episode-${ep.id}`, episodeNumber: ep.episodeNumber, posterUrl, totalEpisodes });
                    }}
                    className={`min-h-10 rounded-lg border px-3 py-2 text-xs font-bold transition ${watched.has(ep.id) ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200" : "border-violet-400/30 bg-violet-600/20 text-purple-200 hover:bg-violet-600/35"}`}>
                    {watched.has(ep.id) ? "✓ Watched" : "Mark watched"}
                  </button>
                </div>
                {!ep.downloadLinks?.length && <p className="text-sm text-neutral-500">Coming soon · No download links for this episode.</p>}
                {!!ep.downloadLinks?.length && <DownloadOptions reportContext={`${mediaTitle || "Title #" + mediaId} · Season ${seasonNumber} · Episode ${ep.episodeNumber}`} links={ep.downloadLinks} copyWebsite={copyWebsite} />}

                <CommentSection mediaId={mediaId} episodeId={ep.id} enabled={ep.commentsEnabled !== false} />
              </div>}
            </div>
          );
        })}
      </div>
      <div className="space-y-3 rounded-lg border border-neutral-800 bg-neutral-900/60 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Select episodes</h3>
            <p className="text-xs text-neutral-500">Choose any episodes in this season for individual downloads.</p>
          </div>
          <span className="rounded bg-neutral-800 px-2 py-1 text-xs text-neutral-300" aria-live="polite">{selectedEpisodes.length} selected</span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="min-w-0 flex-1 space-y-1 text-xs text-neutral-400">
            Bulk download quality
            <select
              value={bulkQuality}
              onChange={(event) => { setBulkQuality(event.target.value as BulkQualityChoice); setBulkResult(null); }}
              disabled={bulkBusy}
              className="mt-1 w-full rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-white outline-none focus:border-neutral-700 disabled:opacity-50 sm:max-w-sm"
            >
              <option value="best">Best available per episode</option>
              {order.filter((quality) => quality === "unspecified" ? hasUnspecified : availableQualities.has(quality)).map((quality) => (
                <option key={quality} value={quality}>{quality === "unspecified" ? qualityDisplay(null) : qualityDisplay(quality)}</option>
              ))}
            </select>
          </label>
          <p className="text-xs text-neutral-500 sm:max-w-xs sm:pb-2">
            {selectedEpisodes.length === 0
              ? "Select episodes to see availability."
              : `${selectedAvailableCount} of ${selectedEpisodes.length} selected episodes match this choice; the rest will be skipped.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={selectAll} disabled={bulkBusy} className="rounded-md border border-neutral-700 px-3 py-2 text-sm text-neutral-200 hover:bg-neutral-800 disabled:opacity-50">Select All</button>
          <button type="button" onClick={clearSelection} disabled={selectedEpisodes.length === 0 || bulkBusy} className="rounded-md border border-neutral-800 px-3 py-2 text-sm text-neutral-300 hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50">Clear Selection</button>
          <button type="button" onClick={downloadSelected} disabled={selectedEpisodes.length === 0} className="rounded-md bg-violet-600 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50">
            {bulkBusy ? `Download next (${bulkResult?.items.filter((item) => item.status === "pending").length || 0} remaining)` : `Download Selected (${selectedEpisodes.length})`}
          </button>
        </div>
        <details className="text-xs text-neutral-400"><summary className="min-h-8 cursor-pointer py-2 text-purple-300">How episode downloads work</summary><p className="pb-1 leading-relaxed">To avoid browser multiple-download blocking, each click starts one queued episode; click Download next until the queue is complete. The browser manages transfer progress. Existing complete-season archives remain available above.</p></details>
      </div>

      {bulkResult && <div className="space-y-3 rounded-lg border border-neutral-800 bg-neutral-950 p-3" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Bulk download progress</h3>
            <p role="status" className="text-xs text-neutral-400">
              Download queue: {bulkResult.items.filter((item) => item.status === "completed").length} completed (handed to browser), {bulkResult.items.filter((item) => item.status === "pending").length} waiting, {bulkResult.items.filter((item) => item.status === "skipped").length} skipped, {bulkResult.items.filter((item) => item.status === "failed").length} failed · {bulkResult.quality}
            </p>
          </div>
          <span className="text-xs text-neutral-500">{bulkResult.items.filter((item) => item.status !== "pending").length} / {bulkResult.requested} processed</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-neutral-800" role="progressbar" aria-label="Bulk download queue progress" aria-valuemin={0} aria-valuemax={bulkResult.requested} aria-valuenow={bulkResult.items.filter((item) => item.status !== "pending").length}>
          <div className="h-full bg-violet-500 transition-all" style={{ width: `${bulkResult.requested ? Math.round((bulkResult.items.filter((item) => item.status !== "pending").length / bulkResult.requested) * 100) : 0}%` }} />
        </div>
        <p className="text-xs text-neutral-500">Progress tracks queue handoffs, not bytes transferred. The site cannot detect network failures after the browser accepts a file; check its download manager. Skipped or failed episodes can be opened individually below.</p>
        <ul className="space-y-2">
          {bulkResult.items.map((item) => {
            const episode = episodes.find((candidate) => candidate.id === item.episodeId);
            return (
              <li key={item.episodeId} className="flex flex-wrap items-center gap-2 rounded-md bg-neutral-900 px-3 py-2 text-xs">
                <span className="font-medium text-neutral-200">Episode {item.episodeNumber}</span>
                <span className="min-w-0 flex-1 truncate text-neutral-400">{item.title}</span>
                <span className={item.status === "completed" ? "text-green-400" : item.status === "failed" ? "text-red-400" : "text-amber-400"}>{item.status}</span>
                <span className="w-full text-neutral-500">{item.message}</span>
                {item.status === "failed" && item.link && <DownloadButton link={item.link} copyWebsite={copyWebsite} />}
                {item.status === "skipped" && episode?.downloadLinks?.length ? (
                  <button type="button" onClick={() => setOpenId(episode.id)} className="rounded border border-neutral-700 px-2 py-1 text-neutral-300 hover:text-white">View episode links</button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>}

    </div>
  );
}
