"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import type { CSSProperties, ReactNode } from "react";

type WinterState = {
  enabled: boolean;
  ready: boolean;
  toggle: () => void;
};

const WinterContext = createContext<WinterState | null>(null);
const PREFERENCE_KEY = "vault-winter-effects-v1";
const WINTER_CHANGE = "vault-winter-change";
let temporaryPreference: boolean | undefined;

/** Readable without cookies or a server-side setting. */
function readPreference(): boolean {
  if (temporaryPreference !== undefined) return temporaryPreference;
  try {
    return localStorage.getItem(PREFERENCE_KEY) !== "off";
  } catch {
    return true;
  }
}
function subscribePreference(notify: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === PREFERENCE_KEY) {
      temporaryPreference = undefined;
      notify();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(WINTER_CHANGE, notify);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(WINTER_CHANGE, notify);
  };
}
const noSubscription = () => () => {};
const clientReady = () => true;
const serverNotReady = () => false;
const serverDefault = () => true;
const subscribeVisibility = (notify: () => void) => {
  document.addEventListener("visibilitychange", notify);
  return () => document.removeEventListener("visibilitychange", notify);
};
const isPageVisible = () => document.visibilityState !== "hidden";

/** React's external-store hook keeps SSR safe without setState-in-effect. */
export function WinterThemeProvider({ children }: { children: ReactNode }) {
  const enabled = useSyncExternalStore(subscribePreference, readPreference, serverDefault);
  const ready = useSyncExternalStore(noSubscription, clientReady, serverNotReady);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.vaultWinter = enabled ? "on" : "off";
    return () => { delete document.documentElement.dataset.vaultWinter; };
  }, [enabled, ready]);

  const toggle = () => {
    const next = !readPreference();
    temporaryPreference = next;
    try {
      localStorage.setItem(PREFERENCE_KEY, next ? "on" : "off");
    } catch {
      // When storage is blocked, the in-memory preference still works.
    }
    window.dispatchEvent(new Event(WINTER_CHANGE));
  };

  return (
    <WinterContext.Provider value={{ enabled, ready, toggle }}>
      {children}
    </WinterContext.Provider>
  );
}

function useWinterTheme() {
  const value = useContext(WinterContext);
  if (!value) throw new Error("Winter UI must be wrapped in WinterThemeProvider.");
  return value;
}

/** Compact, accessible toggle beside the notification control. */
export function WinterToggle() {
  const { enabled, toggle } = useWinterTheme();
  return (
    <button
      type="button"
      aria-label={enabled ? "Turn off snowfall and frost" : "Turn on snowfall and frost"}
      title={enabled ? "Winter effects on — tap to disable" : "Winter effects off — tap to enable"}
      aria-pressed={enabled}
      data-testid="vault-winter-toggle"
      onClick={toggle}
      className="vault-winter-toggle inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/30 bg-slate-900/85 text-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7" />
        <path d="m9 5 3 3 3-3M9 19l3-3 3 3M4.6 10.7l4.1-1.1-.9-4.2M19.4 13.3l-4.1 1.1.9 4.2M7.8 18.6l.9-4.2-4.1-1.1M16.2 5.4l-.9 4.2 4.1 1.1" />
      </svg>
    </button>
  );
}

const flakes: CSSProperties[] = Array.from({ length: 36 }, (_, index) => {
  const n = index + 1;
  return {
    "--snow-left": ((n * 73 + 11) % 100) + "%",
    "--snow-size": (2 + (n * 7) % 5) + "px",
    "--snow-duration": (12 + (n * 5) % 14) + "s",
    "--snow-delay": -((n * 13) % 24) + "s",
    "--snow-drift": (((n * 47) % 160) - 80) + "px",
    "--snow-opacity": String(0.26 + ((n * 11) % 6) / 14),
  } as CSSProperties;
});

/** GPU-friendly CSS motion; no intervals, external images or canvas. */
export function WinterSnowfield() {
  const { ready, enabled } = useWinterTheme();
  const visible = useSyncExternalStore(subscribeVisibility, isPageVisible, serverDefault);

  if (!ready || !enabled || !visible) return null;
  return (
    <div aria-hidden="true" data-testid="winter-snow-field" className="vault-snow-field">
      <div className="vault-winter-glow" />
      {flakes.map((style, index) => (
        <span key={index} className="vault-snowflake" style={style} />
      ))}
    </div>
  );
}
