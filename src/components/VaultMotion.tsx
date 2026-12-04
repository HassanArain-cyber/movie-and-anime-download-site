"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { shouldRunVaultMotion, vaultMotionDelay } from "@/lib/vault-motion";

/**
 * Progressive enhancement for the public Vault. The HTML stays visible
 * without JavaScript, and IntersectionObserver never animates offscreen
 * posters until they enter view. No timers, animation libraries or tracking.
 */
export default function VaultMotion() {
  const pathname = usePathname();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!shouldRunVaultMotion(pathname, reduce, "IntersectionObserver" in window)) return;

    const root = document.getElementById("main-content");
    if (!root) return;

    const selector = ".vault-poster-grid .vault-card, .vault-hero, .vault-detail, .vault-season";
    const seen = new WeakSet<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("vault-motion-play");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.06, rootMargin: "0px 0px -5% 0px" });

    let frame = 0;
    const observeNewContent = () => {
      frame = 0;
      let index = 0;
      root.querySelectorAll<HTMLElement>(selector).forEach((element) => {
        if (seen.has(element)) return;
        seen.add(element);
        if (element.matches(".vault-card")) {
          element.style.setProperty("--vault-enter-delay", vaultMotionDelay(index++) + "ms");
        }
        observer.observe(element);
      });
    };
    observeNewContent();

    // Follow client navigation and filter results without polling or
    // changing how Next.js renders/indexes the underlying page.
    const mutation = new MutationObserver(() => {
      if (frame === 0) frame = window.requestAnimationFrame(observeNewContent);
    });
    mutation.observe(root, { childList: true, subtree: true });

    return () => {
      mutation.disconnect();
      observer.disconnect();
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, [pathname]);

  return null;
}
