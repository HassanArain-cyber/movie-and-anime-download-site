"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { createSnowParticles, readSnowPreference, SNOW_MODE_STORAGE_KEY } from "@/lib/snow-mode";

const particles = createSnowParticles(56);

/**
 * Opt-in cosmetic layer. Fixed particles render outside the sticky navbar so
 * backdrop filtering cannot trap them. No libraries, timers, API or DB writes.
 */
export default function SnowMode() {
  const [enabled, setEnabled] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [pageHidden, setPageHidden] = useState(false);

  useEffect(() => {
    try {
      setEnabled(readSnowPreference(window.localStorage.getItem(SNOW_MODE_STORAGE_KEY)));
    } catch {
      // Private browsing and storage restrictions must not break the page.
    }
    setHydrated(true);
    const updateVisibility = () => setPageHidden(document.hidden);
    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      document.removeEventListener("visibilitychange", updateVisibility);
      delete document.documentElement.dataset.vaultSnow;
    };
  }, []);

  useEffect(() => {
    if (hydrated) document.documentElement.dataset.vaultSnow = enabled ? "on" : "off";
  }, [enabled, hydrated]);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    try {
      window.localStorage.setItem(SNOW_MODE_STORAGE_KEY, next ? "on" : "off");
    } catch {
      // Still toggle this tab when persistent storage is unavailable.
    }
  };

  return (
    <>
      <button
        type="button"
        data-testid="vault-snow-toggle"
        aria-label={enabled ? "Disable Snow Mode" : "Enable Snow Mode"}
        title={enabled ? "Snow Mode: On — tap to turn off" : "Snow Mode: Off — tap for winter effects"}
        aria-pressed={enabled}
        onClick={toggle}
        className="vault-snow-toggle"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2v20M4 6l16 12M20 6 4 18" />
          <path d="m9 5 3 3 3-3m-6 14 3-3 3 3M5 10l4 1-1-4m11 7-4-1 1 4M16 7l-1 4 4-1M8 17l1-4-4 1" />
        </svg>
        <span className="vault-snow-toggle-status" aria-hidden="true" />
      </button>
      {hydrated && enabled && (
        <>
          <div className="vault-snow-ambience" aria-hidden="true" />
          <div data-testid="vault-snowfall" className="vault-snowfall" data-paused={pageHidden} aria-hidden="true">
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
      )}
    </>
  );
}
