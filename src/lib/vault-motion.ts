/** Animation stays optional: public content remains visible without JavaScript. */
export function shouldRunVaultMotion(
  pathname: string | null,
  reducedMotion: boolean,
  hasIntersectionObserver: boolean,
): boolean {
  return pathname !== null &&
    !/^\/admin(?:\/|$)/.test(pathname) &&
    !reducedMotion &&
    hasIntersectionObserver;
}

/** Limit poster staggering to one visual row, even for large libraries. */
export function vaultMotionDelay(index: number): number {
  return Number.isSafeInteger(index) && index >= 0 ? (index % 6) * 55 : 0;
}
