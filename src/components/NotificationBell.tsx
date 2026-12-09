"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useUpdates, type EpisodeNotification } from "./UpdatesProvider";
import BrowserNotificationOptIn from "./BrowserNotificationOptIn";
export function NotificationItem({ item, onOpen }: { item: EpisodeNotification; onOpen?: () => void }) {
  const { markRead } = useUpdates();
  const date = new Date(item.createdAt);
  const episodeName = item.episodeTitle?.trim();
  const showName = episodeName && episodeName.toLowerCase() !== `episode ${item.episodeNumber}`;
  return <Link href={item.url} onClick={() => { onOpen?.(); void markRead(item.id).catch(() => undefined); }} className="grid min-h-11 grid-cols-[.45rem_minmax(0,1fr)_auto] items-baseline gap-x-2 rounded-md px-2 py-1.5 hover:bg-white/5 focus-visible:outline-violet-400">
    <span className={`h-1.5 w-1.5 self-center rounded-full ${item.readAt ? "" : "bg-violet-400"}`}>{!item.readAt && <span className="sr-only">Unread</span>}</span>
    <span title={item.title} className={`truncate text-sm ${item.readAt ? "text-neutral-400" : "font-semibold text-neutral-100"}`}>{item.title}</span>
    <time dateTime={item.createdAt} title={date.toLocaleString()} className="text-[11px] text-neutral-400">{date.toDateString() === new Date().toDateString() ? date.toLocaleTimeString(undefined, {hour:"numeric", minute:"2-digit"}) : date.toLocaleDateString(undefined, {month:"short", day:"numeric"})}</time>
    <span className="col-span-2 col-start-2 truncate text-xs text-neutral-400">Season {item.seasonNumber} · Episode {item.episodeNumber}{showName && ` — ${episodeName}`}</span>
  </Link>;
}
export default function NotificationBell() {
  const { data, error, markRead, refresh } = useUpdates();
  const [message, setMessage] = useState("");
  const [settings, setSettings] = useState(false);
  const gear = useRef<HTMLButtonElement>(null);
  const closeSettings = () => { setSettings(false); if (gear.current?.closest("details[open]")) gear.current.focus(); };
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const outside = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) ref.current.open = false; };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  return <details ref={ref} onToggle={e => { if (!e.currentTarget.open) setSettings(false); }} className="shrink-0" onKeyDown={(e) => { if (e.key === "Escape" && ref.current) { ref.current.open = false; ref.current.querySelector("summary")?.focus(); } }}>
    <summary aria-label={`Notifications${data?.unread ? `, ${data.unread} unread` : ""}`} className="relative flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-lg border border-neutral-800 text-neutral-200 hover:border-purple-400">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
      {!!data?.unread && <span className="absolute -right-1 -top-1 rounded-full bg-purple-600 px-1.5 text-[10px] font-bold text-white" aria-hidden="true">{data.unread > 99 ? "99+" : data.unread}</span>}
    </summary>
    <section aria-label="Recent notifications" className="fixed right-4 top-20 z-50 max-h-[75dvh] w-[calc(100vw-2rem)] max-w-sm overflow-y-auto rounded-xl border border-neutral-700 bg-neutral-950 p-3 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 p-2"><h2 className="mr-auto font-semibold text-white">Notifications</h2>{!!data?.unread && <button className="min-h-9 text-xs text-purple-300" onClick={() => { void markRead().catch((e: Error) => setMessage(e.message)); }}>Mark all read</button>}
        <button type="button" ref={gear} aria-label="Notification settings" aria-controls="vault-notification-settings" aria-expanded={settings} onClick={() => setSettings(!settings)} className="grid h-10 w-10 place-items-center rounded-lg text-neutral-300 hover:bg-white/5 aria-expanded:bg-violet-900">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="m10 3-.6 2.2-2 .9-2-.7-2 3.4 1.7 1.6v2.4l-1.7 1.6 2 3.5 2-.7 2 .9.6 2.2h4l.6-2.2 2-.9 2 .7 2-3.5-1.7-1.6v-2.4l1.7-1.6-2-3.4-2 .7-2-.9L14 3Z"/><circle cx="12" cy="12" r="3"/></svg>
        </button></div>
      <div id="vault-notification-settings" hidden={!settings}><BrowserNotificationOptIn onEnabled={closeSettings} /></div>
      {(error || message) && <p role="alert" className="p-2 text-xs text-red-300">{error || message} <button className="underline" onClick={() => void refresh()}>Retry</button></p>}
      {!data && !error && <p className="p-3 text-sm text-neutral-400">Loading…</p>}
      {data && !data.notifications.length && <p className="p-3 text-sm text-neutral-400">No episode alerts yet. Follow an anime or series to get started.</p>}
      <div className="space-y-1">{data?.notifications.slice(0, 6).map((item) => <NotificationItem key={item.id} item={item} onOpen={() => { if (ref.current) ref.current.open = false; }} />)}</div>
      <div className="mt-2 flex flex-wrap gap-4 border-t border-neutral-800 p-2 text-xs text-purple-300"><Link href="/notifications" onClick={() => { if (ref.current) ref.current.open = false; }}>All notifications</Link><Link href="/following" onClick={() => { if (ref.current) ref.current.open = false; }}>Following</Link></div>
    </section>
  </details>;
}
