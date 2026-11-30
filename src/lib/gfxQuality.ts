export type GfxQuality = "high" | "low";

let cached: GfxQuality | null = null;

/** Detect phones / weak GPUs once per page load. */
export function detectGfxQuality(): GfxQuality {
  if (cached) return cached;
  if (typeof window === "undefined") return "high";
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const narrow = window.matchMedia("(max-width: 900px)").matches;
  const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
  const cores = navigator.hardwareConcurrency ?? 8;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  cached = coarse || narrow || saveData || cores <= 4 || mem <= 4 ? "low" : "high";
  return cached;
}
