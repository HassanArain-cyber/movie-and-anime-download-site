"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

type WinterState = {
  enabled: boolean;
  ready: boolean;
  toggle: () => void;
};

const WinterContext = createContext<WinterState | null>(null);
const PREFERENCE_KEY = "vault-winter-effects-v1";

/** Preferences are per-device and do not require cookies, login, or a server write. */
export function WinterThemeProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(PREFERENCE_KEY) === "off") setEnabled(false);
    } catch {
      // Storage can be unavailable in private browsing; the toggle still works.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.vaultWinter = enabled ? "on" : "off";
    try {
      localStorage.setItem(PREFERENCE_KEY, enabled ? "on" : "off");
    } catch {
      // Avoid interrupting the UI when local storage is disabled.
    }
    return () => { delete document.documentElement.dataset.vaultWinter; };
  }, [enabled, ready]);

  return (
    <WinterContext.Provider value={{ enabled, ready, toggle: () => setEnabled((active) => !active) }}>
      {children}
    </WinterContext.Provider>
  );
}

function useWinterTheme() {
  const value = useContext(WinterContext);
  if (!value) throw new Error("Winter UI must be wrapped in WinterThemeProvider.");
  return value;
}

/** Compact, reachable toggle beside the existing notification control. */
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

/** Pure CSS compositor animation. No canvas, network assets, interval, or timer. */
export function WinterSnowfield() {
  const { ready, enabled } = useWinterTheme();
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const sync = () => setVisible(document.visibilityState !== "hidden");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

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
