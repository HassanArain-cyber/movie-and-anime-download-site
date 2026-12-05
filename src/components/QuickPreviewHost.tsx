"use client";

import type { MouseEvent, ReactNode } from "react";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import PosterImage from "./PosterImage";

type Preview = {
  title: string; description: string; posterUrl: string | null;
  type: string; year: string; category: string; href: string;
  episodes: string;
};

/**
 * One dialog per collection, instead of one hydrated dialog per media card.
 * The native dialog traps focus, accepts Escape and prevents background taps.
 */
export default function QuickPreviewHost({ children }: { children: ReactNode }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useLayoutEffect(() => {
    if (!preview) return;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, [preview]);

  const closePreview = () => {
    if (dialogRef.current?.open) dialogRef.current.close();
    setPreview(null);
    triggerRef.current?.focus({ preventScroll: true });
  };

  const openPreview = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const trigger = target.closest<HTMLButtonElement>("button[data-vault-preview]");
    if (!trigger || !event.currentTarget.contains(trigger)) return;
    const data = trigger.dataset;
    const href = data.href || "";
    if (!/^\/(?:anime|movie|series)\/[a-zA-Z0-9_-]+$/.test(href)) return;
    triggerRef.current = trigger;
    setPreview({
      title: data.title || "Untitled",
      description: data.description || "",
      posterUrl: data.poster || null,
      year: data.year || "",
      episodes: data.episodes || "",
      category: data.category || "",
      type: data.type || "",
      href,
    });
  };

  return (
    <div onClick={openPreview}>
      {children}
      {preview && typeof document !== "undefined" && createPortal(
        <dialog
          ref={dialogRef}
          aria-labelledby="vault-preview-title"
          aria-describedby="vault-preview-description"
          className="vault-preview-dialog fixed inset-0 m-auto w-[min(92vw,530px)] max-h-[min(86dvh,720px)] overflow-y-auto rounded-2xl border border-purple-400/30 bg-[#17121f] p-0 text-neutral-100 shadow-2xl backdrop:bg-black/80"
          onClose={() => { setPreview(null); triggerRef.current?.focus({ preventScroll: true }); }}
          onClick={(event) => { if (event.target === event.currentTarget) closePreview(); }}
        >
          <div className="flex gap-4 p-4 sm:gap-5 sm:p-6">
            <div className="relative aspect-[2/3] w-[34%] max-w-[180px] shrink-0 overflow-hidden rounded-xl bg-neutral-900">
              <PosterImage src={preview.posterUrl} title={preview.title} sizes="(max-width: 640px) 35vw, 180px" className="object-contain" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex justify-end">
                <button type="button" aria-label="Close quick preview" onClick={closePreview} className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-xl hover:bg-white/10">×</button>
              </div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-purple-300">{preview.category || preview.type}{preview.year ? " · " + preview.year : ""}</p>
              <h2 id="vault-preview-title" className="mt-2 break-words text-lg font-bold leading-tight text-white sm:text-2xl">{preview.title}</h2>
              {preview.episodes && <p className="mt-2 text-xs text-neutral-400">{preview.episodes} episodes listed</p>}
              <p id="vault-preview-description" className="mt-3 max-h-44 overflow-y-auto whitespace-pre-line text-xs leading-relaxed text-neutral-300 sm:text-sm">{preview.description || "Open the title to see details and available downloads."}</p>
              <Link href={preview.href} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-purple-600 px-4 text-sm font-semibold text-white hover:bg-purple-500" onClick={closePreview}>View details →</Link>
            </div>
          </div>
        </dialog>,
        document.body,
      )}
    </div>
  );
}
