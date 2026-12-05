"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import { createSnowParticles, readSnowPreference, SNOW_MODE_STORAGE_KEY } from "@/lib/snow-mode";

const particles = createSnowParticles(56);
const SNOW_CHANGE_EVENT = "vault-snow-preference-change";
let temporaryPreference = false;

function getSnowSnapshot(): boolean {
  try {
    const stored = window.localStorage.getItem(SNOW_MODE_STORAGE_KEY);
    return stored === null ? temporaryPreference : readSnowPreference(stored);
  } catch {
    return temporaryPreference;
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
    temporaryPreference = next;
    try {
      window.localStorage.setItem(SNOW_MODE_STORAGE_KEY, next ? "on" : "off");
    } catch {
      // Storage-disabled browsers still support the visual switch for this tab.
    }
    window.dispatchEvent(new Event(SNOW_CHANGE_EVENT));
  };

  return (
    <button
      type="button"
      data-testid="vault-snow-toggle"
      aria-pressed={enabled}
      onClick={toggle}
      className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2 text-left text-neutral-200 transition-colors hover:border-white/10 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0 text-purple-200" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2v20M4 6l16 12M20 6 4 18" />
        <path d="m9 5 3 3 3-3m-6 14 3-3 3 3M5 10l4 1-1-4m11 7-4-1 1 4M16 7l-1 4 4-1M8 17l1-4-4 1" />
      </svg>
      <span className="flex-1 text-[13px] font-semibold">Snow Mode</span>
      <span aria-hidden="true" className={enabled ? "text-xs text-sky-200" : "text-xs text-neutral-400"}>
        {enabled ? "On" : "Off"}
      </span>
    </button>
  );
}

/**
 * Opt-in cosmetic layer. SSR always begins off to prevent hydration mismatch.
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
