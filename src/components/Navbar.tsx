"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import searchStyles from "./PublicSearch.module.css";
import NotificationBell from "./NotificationBell";
import { SnowModeToggle } from "./SnowMode";
import RequestContact from "@/components/RequestContact";


type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type SearchSuggestion = {
  id: number;
  type: "movie" | "anime" | "series";
  title: string;
  slug: string;
  year: number | null;
  resultKind: "title" | "episode";
  episodeId?: number;
  episodeInfo?: { seasonNumber: number; episodeNumber: number; title: string | null };
};

const NAV_LINKS = [
  { href: "/", label: "Home", description: "Explore the collection", icon: "home" },
  { href: "/movie", label: "Movies", description: "Browse every movie", icon: "film" },
  { href: "/anime", label: "Anime & Movies", description: "Anime and anime films", icon: "sparkles" },
  { href: "/discover", label: "Discover", description: "Explore anime from AniList", icon: "compass" },
  { href: "/series", label: "Series", description: "All TV series", icon: "tv" },
  { href: "/calendar", label: "Calendar", description: "Latest published episodes", icon: "calendar" },
  { href: "/following", label: "Following", description: "Your saved titles", icon: "bookmark" },
] as const;

function NavGlyph({ name }: { name: (typeof NAV_LINKS)[number]["icon"] }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {name === "home" && <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" /><path d="M9 21v-7h6v7" /></>}
    {name === "film" && <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 4v16M17 4v16M3 9h4m-4 6h4m10-6h4m-4 6h4" /></>}
    {name === "sparkles" && <><path d="m12 2 1.9 5.8L20 10l-6.1 2.2L12 18l-1.9-5.8L4 10l6.1-2.2zM20 17l.8 2.2L23 20l-2.2.8L20 23l-.8-2.2L17 20l2.2-.8z" /></>}
    {name === "compass" && <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2.3 4.7-4.7 2.3 2.3-4.7z" /></>}
    {name === "tv" && <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m8 22 1-3m7 3-1-3M8 2l4 3 4-3" /></>}
    {name === "calendar" && <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18M8 14h3m-3 3h6" /></>}
    {name === "bookmark" && <path d="M6 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18l-6-4-6 4z" />}
  </svg>;
}

const TYPE_LABELS: Record<SearchSuggestion["type"], string> = {
  movie: "Movie",
  anime: "Anime",
  series: "Series",
};

function AdminMenuLink({ onNavigate }: { onNavigate: () => void }) {
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/session", { cache: "no-store", signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((session: { authed?: boolean } | null) => {
        if (!controller.signal.aborted) setAuthed(session?.authed === true);
      })
      .catch(() => {
        // The link stays hidden when the session cannot be verified.
      });
    return () => controller.abort();
  }, []);

  if (!authed) return null;

  return (
    <div className="mt-3 border-t border-white/10 pt-3">
      <Link href="/admin" onClick={onNavigate} className="vault-signin flex min-h-11 items-center rounded-xl px-3 py-2 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400">
        Admin
      </Link>
    </div>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const installEvent = useRef<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [installBusy, setInstallBusy] = useState(false);
  const [installHelp, setInstallHelp] = useState("");
  useEffect(() => {
    const mode = window.matchMedia("(display-mode: standalone), (display-mode: minimal-ui)");
    const markInstalled = () => { installEvent.current = null; setInstalled(true); };
    const checkMode = () => {
      if (mode.matches || (navigator as Navigator & { standalone?: boolean }).standalone) markInstalled();
    };
    const capture = (event: Event) => {
      event.preventDefault();
      installEvent.current = event as InstallEvent;
      setInstallHelp("");
    };
    checkMode();
    mode.addEventListener("change", checkMode);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", markInstalled);
    return () => {
      mode.removeEventListener("change", checkMode);
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", markInstalled);
    };
  }, []);

  async function installVault() {
    const event = installEvent.current;
    if (event) {
      installEvent.current = null;
      setInstallBusy(true);
      try {
        await event.prompt();
        if ((await event.userChoice).outcome === "accepted") setInstalled(true);
        return;
      } catch {
        // Some browsers invalidate the prompt before the user opens the drawer.
      } finally {
        setInstallBusy(false);
      }
    }
    const appleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setInstallHelp(appleMobile
      ? "In Safari, tap Share, then Add to Home Screen."
      : "Open your browser menu and look for Install app or Add to Home screen. If neither appears, try opening Vault in Chrome.");
  }
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [searchExpanded, setSearchExpanded] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const searchToggle = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (searchExpanded) searchInput.current?.focus({ preventScroll: true });
  }, [searchExpanded]);
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = () => { setSearchExpanded(false); setSearchOpen(false); searchToggle.current?.focus({ preventScroll: true }); };
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const [nearTop, setNearTop] = useState(true);
  const searchRef = useRef<HTMLFormElement>(null);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const menuPanel = useRef<HTMLElement>(null);

  // One compact right-side menu on desktop and mobile, dismissed accessibly.
  useEffect(() => {
    if (!menuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !menuPanel.current?.contains(target) && !menuToggle.current?.contains(target)) setMenuOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setMenuOpen(false); menuToggle.current?.focus(); }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => { document.removeEventListener("pointerdown", closeOutside); document.removeEventListener("keydown", closeEscape); };
  }, [menuOpen]);

  useEffect(() => {
    let frame = 0;
    const updateScrollState = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const scrollY = window.scrollY || document.documentElement.scrollTop;
        setScrolled(scrollY > 8);
        setNearTop(scrollY <= 80);
        frame = 0;
      });
    };

    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);
    return () => {
      window.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const scrollPage = (toBottom: boolean) => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: toBottom ? document.documentElement.scrollHeight : 0,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!(event.target instanceof Node)) return;
      if (!searchRef.current?.contains(event.target)) setSearchOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;

    const controller = new AbortController();
    const params = new URLSearchParams({ suggestions: "1", q });
    // Navbar search is global; detail-page type and listing filters must never
    // hide results from the rest of the catalog.
    const timer = window.setTimeout(() => {
      fetch(`/api/media?${params.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then(async (response) => {
          const data: unknown = await response.json();
          if (!response.ok) {
            const message = typeof data === "object" && data !== null && "error" in data
              ? String(data.error)
              : "Search suggestions could not be loaded.";
            throw new Error(message);
          }
          if (!Array.isArray(data)) throw new Error("Search suggestions could not be loaded.");
          return data as SearchSuggestion[];
        })
        .then((results) => {
          if (!controller.signal.aborted) setSuggestions(results);
        })
        .catch((reason: unknown) => {
          if (!controller.signal.aborted) {
            setSearchError(reason instanceof Error ? reason.message : "Search suggestions could not be loaded.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearchLoading(false);
        });
    }, 120);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const q = query.trim();
    setSearchOpen(false);
    if (q) {
      const params = new URLSearchParams({ q });
      router.push(`/?${params.toString()}`);
    } else router.push("/");
  };

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setSuggestions([]);
    setSearchError("");
    const hasQuery = Boolean(value.trim());
    setSearchOpen(hasQuery);
    setSearchLoading(value.trim().length >= 2);
  };

  return (
    <>
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-md ${
        scrolled
          ? "border-neutral-800 bg-black/80"
          : "border-transparent bg-black/40"
      }`}
    >
      <div className="vault-nav mx-auto flex min-h-14 max-w-7xl flex-nowrap items-center gap-2 px-4 py-2 sm:px-6">
        <form ref={searchRef} onSubmit={handleSearch} role="search" className={`relative min-w-0 ${searchExpanded ? "flex-1" : "w-[38px] shrink-0"} ${searchExpanded ? "lg:max-w-none" : "lg:ml-auto lg:max-w-xs"}`}>
          <div className="relative">
            <div className={searchStyles.shell} data-open={searchExpanded} data-testid="public-search-shell">
              <button ref={searchToggle} type="button" aria-label="Open anime search" title="Search movies, anime, and series" aria-expanded={searchExpanded} aria-controls="public-search-field" onClick={() => searchExpanded ? closeSearch() : setSearchExpanded(true)} className={searchStyles.toggle}>
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg>
              </button>
              <div id="public-search-field" className={searchStyles.field} inert={!searchExpanded} aria-hidden={!searchExpanded}>
            <input
              ref={searchInput}
              type="search"
              placeholder="Search…"
              value={query}
              onChange={(event) => handleQueryChange(event.target.value)}
              onFocus={() => { if (query.trim()) setSearchOpen(true); }}
              onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); closeSearch(); } }}
              autoComplete="off"
              aria-label="Search movies, anime, and series"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={searchOpen && Boolean(query.trim())}
              aria-controls="search-suggestions"
              className={searchStyles.input}
            />
                <button type="button" aria-label="Close anime search" title="Close search" onClick={closeSearch} className={searchStyles.close}><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
              </div>
            </div>
            {searchOpen && query.trim() && (
              <div
                id="search-suggestions"
                className="absolute left-0 top-full z-50 mt-2 w-[min(42rem,calc(100vw-2rem))] lg:left-1/2 lg:-translate-x-1/2 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950 shadow-2xl shadow-black/50"
              >
                {searchLoading ? (
                  <p role="status" className="px-3 py-3 text-sm text-neutral-400">Searching titles…</p>
                ) : searchError ? (
                  <p role="status" className="px-3 py-3 text-sm text-amber-300">{searchError}</p>
                ) : query.trim().length < 2 ? (
                  <p role="status" className="px-3 py-3 text-sm text-neutral-400">Type at least 2 characters to search.</p>
                ) : suggestions.length ? (
                  <ul aria-label="Matching titles" className="max-h-[min(70vh,34rem)] space-y-2 overflow-y-auto p-2 sm:p-3">
                    {suggestions.map((suggestion) => {
                      const episode = suggestion.resultKind === "episode" ? suggestion.episodeInfo : undefined;
                      const episodeTitle = episode?.title || `Episode ${episode?.episodeNumber ?? ""}`;
                      const href = `/${suggestion.type}/${suggestion.slug}${episode && suggestion.episodeId !== undefined ? `#episode-${suggestion.episodeId}` : ""}`;
                      return (
                        <li key={episode ? `episode-${suggestion.episodeId}` : `title-${suggestion.id}`}>
                          <Link
                            href={href}
                            aria-label={episode
                              ? `${episodeTitle}, from ${suggestion.title}, Season ${episode.seasonNumber} Episode ${episode.episodeNumber}, ${TYPE_LABELS[suggestion.type]}`
                              : `${suggestion.title}, ${TYPE_LABELS[suggestion.type]} title`}
                            onClick={() => setSearchOpen(false)}
                            className="grid min-h-[4.5rem] grid-cols-1 gap-2 rounded-lg border border-neutral-800/80 bg-neutral-900/60 p-3 text-neutral-100 transition hover:border-neutral-700 hover:bg-neutral-900 focus:border-neutral-600 focus:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-violet-500/40 sm:grid-cols-[minmax(0,1fr)_minmax(9rem,auto)] sm:items-center sm:gap-4 sm:p-4"
                          >
                            <span className="min-w-0 space-y-1">
                              <span className="block whitespace-normal break-words text-sm font-semibold leading-snug sm:text-base">
                                {episode ? episodeTitle : suggestion.title}
                              </span>
                              {episode && (
                                <span className="block whitespace-normal break-words text-xs leading-relaxed text-neutral-400 sm:text-sm">
                                  From <span className="font-medium text-neutral-300">{suggestion.title}</span>
                                </span>
                              )}
                            </span>
                            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border-t border-neutral-800 pt-2 text-xs sm:justify-end sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0 sm:text-right">
                              <span className={episode ? "rounded-md bg-purple-500/10 px-2 py-1 font-medium text-purple-300" : "rounded-md bg-neutral-800 px-2 py-1 font-medium text-neutral-300"}>
                                {episode ? "Episode" : "Title"}
                              </span>
                              <span className="text-neutral-300">{TYPE_LABELS[suggestion.type]}</span>
                              {suggestion.year && <span className="text-neutral-500">{suggestion.year}</span>}
                              {episode && <span className="basis-full text-neutral-400 sm:basis-auto">Season {episode.seasonNumber} · Episode {episode.episodeNumber}</span>}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p role="status" className="px-3 py-3 text-sm text-neutral-400">
                    No matching results found for “{query.trim()}”.
                  </p>
                )}
              </div>
            )}
          </div>
        </form>

        <div className={`${searchExpanded ? "hidden" : "ml-auto flex"} shrink-0 items-center gap-2`}>
          <RequestContact />
          <NotificationBell />

          <SnowModeToggle />
        <button ref={menuToggle} type="button" aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={menuOpen} aria-controls="vault-nav-menu" onClick={() => setMenuOpen((open) => !open)} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-400/30 bg-neutral-900 text-purple-100 transition hover:border-purple-400 hover:bg-violet-600/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400">
          {menuOpen ? <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 5l14 14M19 5L5 19" /></svg> : <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg>}
        </button>
        </div>
      </div>

      {menuOpen && (
        <>
          <nav ref={menuPanel} id="vault-nav-menu" aria-label="Site navigation"
            className="vault-side-menu absolute right-3 top-[calc(100%+0.5rem)] z-50 w-[min(21rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain rounded-[22px] border border-purple-400/20 bg-[#12101c] p-3 shadow-[0_26px_80px_#000000ee] sm:right-5"
          >
            <div className="relative mb-3 overflow-hidden rounded-2xl border border-violet-300/15 bg-gradient-to-br from-[#33204e] via-[#20172f] to-[#161321] px-4 py-4">
              <div className="pointer-events-none absolute -right-5 -top-9 h-28 w-28 rounded-full bg-fuchsia-500/20 blur-2xl" />
              <div className="relative flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-purple-200/20 bg-violet-500/25 text-purple-100">
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M8 4v16m8-16v16M3 9h5m-5 6h5m8-6h5m-5 6h5" /></svg>
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-[.2em] text-purple-300">Gojo&apos;s</span>
                    <span className="block text-lg font-extrabold tracking-tight text-white">Vault</span>
                  </span>
                </div>
                <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close navigation menu"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-black/20 text-neutral-200 transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300">
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 5l14 14m0-14L5 19"/></svg>
                </button>
              </div>
              <p className="relative mt-3 text-xs leading-relaxed text-purple-100/65">Discover movies, anime and series.</p>
            </div>
            {[
              { title: "BROWSE", links: NAV_LINKS.slice(0, 4) },
              { title: "MY LIBRARY", links: NAV_LINKS.slice(4) },
            ].map((group, index) => (
              <div key={group.title} className={index ? "mt-3 border-t border-white/10 pt-3" : ""}>
                <p className="px-3 pb-1.5 text-[10px] font-extrabold tracking-[.18em] text-neutral-500">{group.title}</p>
                <div className="space-y-1">
                  {group.links.map((link) => {
                    const active = link.href === "/" ? pathname === "/" : pathname?.startsWith(link.href);
                    return <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined}
                      onClick={() => setMenuOpen(false)}
                      className={`group flex min-h-[54px] items-center gap-3 rounded-xl border px-3 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${active ? "border-violet-400/25 bg-violet-500/20 text-white" : "border-transparent text-neutral-200 hover:border-white/10 hover:bg-white/[0.06]"}`}
                    >
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${active ? "bg-violet-400/25 text-purple-200" : "bg-white/[0.05] text-neutral-400 group-hover:text-purple-200"}`}>
                        <NavGlyph name={link.icon} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold leading-tight">{link.label}</span>
                        <span className={`mt-1 block truncate text-[11px] ${active ? "text-purple-200/70" : "text-neutral-500"}`}>{link.description}</span>
                      </span>
                      <svg aria-hidden="true" viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 ${active ? "text-purple-300" : "text-neutral-600 group-hover:text-neutral-300"}`} fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 5 7 7-7 7" /></svg>
                    </Link>;
                  })}
                </div>
              </div>
            ))}
            {!installed && <div className="mt-3 border-t border-white/10 pt-2">
              <button type="button" onClick={installVault} disabled={installBusy}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-purple-200 hover:bg-violet-500/10 focus-visible:outline-2 focus-visible:outline-purple-400">
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" /></svg>
                Install Vault
              </button>
              {installHelp && <p role="status" className="px-3 pb-2 text-xs leading-relaxed text-neutral-300">{installHelp}</p>}
            </div>}
            <AdminMenuLink onNavigate={() => setMenuOpen(false)} />
          </nav>
        </>
      )}
    </header>
    {menuOpen && <button type="button" tabIndex={-1} aria-label="Dismiss navigation menu" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-30 cursor-default bg-black/55 backdrop-blur-[2px]" />}
    <button
      type="button"
      aria-label={nearTop ? "Scroll to bottom" : "Scroll to top"}
      data-testid="page-scroll-toggle"
      title={nearTop ? "Scroll to bottom" : "Scroll to top"}
      onClick={() => scrollPage(nearTop)}
      className="fixed z-40 flex h-11 w-11 items-center justify-center rounded-full border border-neutral-700 bg-neutral-900/95 text-neutral-100 shadow-xl backdrop-blur transition hover:border-purple-500 hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950"
      style={{
        right: "calc(1rem + env(safe-area-inset-right, 0px))",
        bottom: "calc(1rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        {nearTop ? (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m0 0 7-7m-7 7-7-7" />
        ) : (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 20V4m0 0-7 7m7-7 7 7" />
        )}
      </svg>
    </button>
    </>
  );
}
