"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import { createSnowParticles, readSnowPreference, SNOW_MODE_STORAGE_KEY } from "@/lib/snow-mode";

const particles = createSnowParticles(56);
const SNOW_CHANGE_EVENT = "vault-snow-preference-change";
let temporaryPreference: boolean | undefined;

function getSnowSnapshot(): boolean {
  if (temporaryPreference !== undefined) return temporaryPreference;
  try {
    const stored = window.localStorage.getItem(SNOW_MODE_STORAGE_KEY);
    return readSnowPreference(stored);
  } catch {
    return readSnowPreference(null);
  }
}

function subscribeToSnow(onChange: () => void): () => void {
  window.addEventListener(SNOW_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SNOW_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getServerSnowSnapshot(): boolean {
  return false;
}

export function SnowModeToggle() {
  const enabled = useSyncExternalStore(subscribeToSnow, getSnowSnapshot, getServerSnowSnapshot);

  const toggle = () => {
    const next = !enabled;
    try {
      window.localStorage.setItem(SNOW_MODE_STORAGE_KEY, next ? "on" : "off");
      temporaryPreference = undefined;
    } catch {
      temporaryPreference = next;
      // Storage-disabled browsers still support the visual switch for this tab.
    }
    window.dispatchEvent(new Event(SNOW_CHANGE_EVENT));
  };

  return (
    <button
      type="button"
      data-testid="vault-snow-toggle"
      aria-label="Snow Mode"
      title="Snow Mode"
      aria-pressed={enabled}
      onClick={toggle}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors hover:border-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 motion-reduce:transition-none ${enabled ? "border-sky-300/70 bg-sky-500/20 text-sky-100" : "border-neutral-800 text-neutral-200"}`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2v20M4 6l16 12M20 6 4 18" />
        <path d="m9 5 3 3 3-3m-6 14 3-3 3 3M5 10l4 1-1-4m11 7-4-1 1 4M16 7l-1 4 4-1M8 17l1-4-4 1" />
      </svg>
    </button>
  );
}

/**
 * Start animation after hydration so a saved Off preference never flashes snow.
 * useSyncExternalStore safely restores local preference during hydration.
 * Fixed particles render outside the sticky navbar and don't block taps.
 */
export default function SnowMode() {
  const enabled = useSyncExternalStore(subscribeToSnow, getSnowSnapshot, getServerSnowSnapshot);

  useEffect(() => {
    document.documentElement.dataset.vaultSnow = enabled ? "on" : "off";
    return () => { delete document.documentElement.dataset.vaultSnow; };
  }, [enabled]);

  useEffect(() => {
    const updateVisibility = () => {
      document.documentElement.dataset.vaultSnowTabHidden = document.hidden ? "true" : "false";
    };
    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      document.removeEventListener("visibilitychange", updateVisibility);
      delete document.documentElement.dataset.vaultSnowTabHidden;
    };
  }, []);

  return enabled ? (
    <>
      <div className="vault-snow-ambience" aria-hidden="true" />
      <div data-testid="vault-snowfall" className="vault-snowfall" aria-hidden="true">
        {particles.map((flake, index) => {
          const style = {
            "--snow-x": flake.x + "%",
            "--snow-size": flake.size + "px",
            "--snow-drift": flake.drift + "px",
            "--snow-duration": flake.duration + "s",
            "--snow-delay": flake.delay + "s",
            "--snow-opacity": flake.opacity,
          } as CSSProperties;
          return (
            <span
              key={index}
              className={flake.crystal ? "vault-snow-particle vault-snow-crystal" : "vault-snow-particle"}
              style={style}
            >
              {flake.crystal ? "❄" : null}
            </span>
          );
        })}
      </div>
    </>
  ) : null;
}
