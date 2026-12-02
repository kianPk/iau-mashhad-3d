export type GfxQuality = "high" | "low";

let cached: GfxQuality | null = null;

/**
 * Low only on clearly weak / data-saver devices.
 * Phones with decent GPUs stay on high so graphics look better.
 */
export function detectGfxQuality(): GfxQuality {
  if (cached) return cached;
  if (typeof window === "undefined") return "high";
  const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
  const cores = navigator.hardwareConcurrency ?? 8;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  // prefer high graphics; low only on clearly constrained devices
  cached = saveData || cores <= 2 || mem <= 1 ? "low" : "high";
  return cached;
}
