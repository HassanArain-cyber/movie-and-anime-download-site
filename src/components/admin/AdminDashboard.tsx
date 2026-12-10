"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import CompactSelect from "../CompactSelect";
import styles from "./AdminCompact.module.css";
import RecycleBin from "./RecycleBin";
import BulkEpisodeLinks from "./BulkEpisodeLinks";
import BulkAddEpisodes from "./BulkAddEpisodes";
import MediaManager from "./MediaManager";
import CategoryManager from "./CategoryManager";
import AppearanceSettings from "./AppearanceSettings";
import CopyLinkSettings from "./CopyLinkSettings";
import ContactRequestsManager from "./ContactRequestsManager";
import CommentModerationManager from "./CommentModerationManager";
import ReleaseCalendarManager from "./ReleaseCalendarManager";
import LinkHealthManager from "./LinkHealthManager";

const sectionGroups = [
  { label: "Library", sections: [["media", "Media library"], ["links", "Episodes"], ["bulk", "File batches"], ["calendar", "Release calendar"], ["categories", "Categories"]] },
  { label: "Community", sections: [["requests", "Requests"], ["moderation", "Comment moderation"]] },
  { label: "Site tools", sections: [["health", "Link checker"], ["appearance", "Appearance"], ["recycle", "Recycle bin"]] },
] as const;

const sectionOptions = sectionGroups.flatMap(({ label, sections }) =>
  sections.map(([value, name]) => ({ value, label: name, group: label }))
);

type Tab = (typeof sectionGroups)[number]["sections"][number][0];

export default function AdminDashboard({ onLogout }: { onLogout: () => void }) {
  const [linksOpened, setLinksOpened] = useState(false);
  const [bulkOpened, setBulkOpened] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("media");

  const navigation = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const previousTab = useRef(tab);
  useLayoutEffect(() => {
    const header = document.querySelector("header"), element = navigation.current;
    if (!element) return;
    const measure = () => element.style.setProperty("--admin-nav-top", `${header?.getBoundingClientRect().height ?? 0}px`);
    measure();
    const observer = new ResizeObserver(measure);
    if (header) observer.observe(header);
    window.addEventListener("resize", measure);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, []);
  useEffect(() => {
    if (previousTab.current === tab) return;
    previousTab.current = tab;
    const content = panel.current?.getBoundingClientRect(), nav = navigation.current?.getBoundingClientRect();
    // When switching from a deeply scrolled section, reveal the new section
    // below the sticky tabs instead of leaving its first controls off-screen.
    if (content && nav && content.top < nav.bottom) window.scrollBy({ top: content.top - nav.bottom - 8, behavior: "instant" });
  }, [tab]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    onLogout();
  };

  // A switch is easier to maintain than a long chain of nested JSX ternaries.
  // Upload tabs stay mounted (but hidden) so unfinished file batches are preserved.
  const renderSection = () => {
    switch (tab) {
      case "media": return <MediaManager onBusyChange={setBulkBusy} />;
      case "health": return <LinkHealthManager onOpenMedia={() => setTab("media")} />;
      case "categories": return <CategoryManager />;
      case "calendar": return <ReleaseCalendarManager />;
      case "recycle": return <RecycleBin onBusyChange={setBulkBusy} />;
      case "appearance": return <div className="space-y-6"><AppearanceSettings /><CopyLinkSettings /></div>;
      case "requests": return <ContactRequestsManager onBusyChange={setBulkBusy} />;
      case "moderation": return <CommentModerationManager onBusyChange={setBulkBusy} />;
      default: return null;
    }
  };

  return (
    <div className={tab === "appearance" ? "space-y-6" : `${styles.compact} space-y-3`}>
      <div className="flex items-center justify-between">
        <div>
          <h1 aria-label="Gojo’s Vault Mobile admin — Admin Dashboard" className="text-2xl font-bold text-white"><span className="sm:hidden">Gojo’s Vault <span className="ml-1 rounded-md bg-violet-500/20 px-2 py-1 align-middle text-xs font-semibold text-violet-200">Mobile admin</span></span><span className="hidden sm:inline">Admin Dashboard</span></h1>
        </div>
        <button
          disabled={bulkBusy}
          onClick={handleLogout}
          className="rounded-md border border-neutral-800 px-3 py-1.5 text-sm text-neutral-400 hover:border-neutral-700 hover:text-white"
        >
          Log out
        </button>
      </div>

      <div ref={navigation} role="navigation" aria-label="Admin sections" className={`${styles.navigation} flex items-center gap-3 rounded-lg border border-neutral-800 px-3 py-2`}>
        <span className="text-sm font-medium text-neutral-300">Section</span>
        <div className="min-w-0 flex-1 sm:max-w-xs [&>button]:w-full">
          <CompactSelect label="Section" value={tab} options={sectionOptions} active disabled={bulkBusy} onChange={(value) => {
            const next = value as Tab;
            if (next === "bulk") setBulkOpened(true);
            if (next === "links") setLinksOpened(true);
            setTab(next);
          }} />
        </div>
      </div>

      <div ref={panel} className="min-w-0">
      {linksOpened && <div hidden={tab !== "links"}><BulkEpisodeLinks onBusyChange={setBulkBusy} /></div>}
      {bulkOpened && <div hidden={tab !== "bulk"}><BulkAddEpisodes onBusyChange={setBulkBusy} /></div>}
      {renderSection()}
      </div>
    </div>
  );
}
