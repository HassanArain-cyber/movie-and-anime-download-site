/** Decorative particles use a reproducible seed and never change layout. */
export const SNOW_MODE_STORAGE_KEY = "vault:snow-mode:v1";

export type SnowParticle = Readonly<{
  x: number;
  size: number;
  drift: number;
  duration: number;
  delay: number;
  opacity: number;
  crystal: boolean;
}>;

export function readSnowPreference(value: string | null): boolean {
  return value === null || value === "on";
}

/** Constant-cost particles, with fewer rendered at narrow viewports via CSS. */
export function createSnowParticles(count = 56): SnowParticle[] {
  const fallTimeMultiplier = 1.2;
  const total = Math.max(0, Math.min(80, Math.floor(Number.isFinite(count) ? count : 0)));
  let seed = 0x5c0ff11;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: total }, (_, index) => {
    const crystal = index % 9 === 0;
    const x = random() * 100;
    const size = crystal ? 12 + random() * 5 : 2 + random() * 4;
    const drift = -65 + random() * 130;
    const duration = (13 + random() * 15) * fallTimeMultiplier;
    const delay = -random() * 28 * fallTimeMultiplier;
    const opacity = (crystal ? 0.35 : 0.48) + random() * (crystal ? 0.28 : 0.43);
    return { x, size, drift, duration, delay, opacity, crystal };
  });
}
