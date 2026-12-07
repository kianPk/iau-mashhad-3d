export type GfxQuality = "high" | "low";

let cached: GfxQuality | null = null;

function isMobileLike(): boolean {
  if (typeof window === "undefined") return false;
  const touch = navigator.maxTouchPoints > 0 || "ontouchstart" in window;
  const narrow = Math.min(window.innerWidth, window.innerHeight) < 820;
  const coarse = window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
  return (touch && narrow) || coarse;
}

/**
 * Prefer low on phones / weak devices — Engineering interior is heavy.
 * Desktop with decent GPU stays on high.
 */
export function detectGfxQuality(): GfxQuality {
  if (cached) return cached;
  if (typeof window === "undefined") return "high";
  const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
  const cores = navigator.hardwareConcurrency ?? 8;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const mobile = isMobileLike();
  cached = saveData || mobile || cores <= 4 || mem <= 4 ? "low" : "high";
  return cached;
}

/** Force re-detect (tests / orientation). */
export function resetGfxQualityCache() {
  cached = null;
}
