/** Real-time day/night for Mashhad (Asia/Tehran). */

export type DayNightState = {
  /** Local hour 0–24 in Asia/Tehran. */
  hour: number;
  /** 1 = bright noon, 0 = deep night. */
  daylight: number;
  /** Smooth night weight 0–1. */
  night: number;
  isNight: boolean;
  /** Sun direction roughly matching time. */
  sunPosition: [number, number, number];
  skyTurbidity: number;
  skyRayleigh: number;
  ambient: number;
  hemi: number;
  sunIntensity: number;
  fillIntensity: number;
  exposure: number;
  fogNear: number;
  fogFar: number;
  fogColor: string;
  clearColor: string;
  envIntensity: number;
  lampIntensity: number;
  windowGlow: number;
};

function tehranHour(date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tehran",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 12);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h + m / 60;
}

/** Smoothstep */
function smooth(a: number, b: number, t: number) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

export function getDayNightState(date = new Date()): DayNightState {
  const hour = tehranHour(date);

  // daylight curve: night before 5.5 / after 19.5, peak ~12.5
  const dawn = smooth(5.0, 7.2, hour);
  const dusk = 1 - smooth(17.8, 20.2, hour);
  const daylight = Math.min(dawn, dusk);
  // midday boost
  const noonBoost = Math.exp(-Math.pow((hour - 12.5) / 4.2, 2));
  const day = Math.min(1, daylight * (0.55 + 0.45 * noonBoost));
  const night = 1 - day;
  const isNight = night > 0.55;

  // sun path: east morning → south noon → west evening; below horizon at night
  const solar = ((hour - 6) / 12) * Math.PI; // 0 at 6:00, π at 18:00
  const elev = Math.sin(solar); // negative at night
  const az = Math.cos(solar);
  const sunY = Math.max(-0.35, elev) * 120 + (elev > 0 ? 40 : 5);
  const sunX = az * 160;
  const sunZ = 70 + Math.sin(solar * 0.5) * 40;
  const sunPosition: [number, number, number] = [sunX, sunY, sunZ];

  // haze toward campus green so phone letterbox / horizon never reads as empty blue bars
  const fogColor = isNight ? "#0d1520" : day > 0.7 ? "#7a9a88" : "#5a7468";
  const clearColor = isNight ? "#070c14" : day > 0.7 ? "#6f9180" : "#556f62";

  return {
    hour,
    daylight: day,
    night,
    isNight,
    sunPosition,
    skyTurbidity: isNight ? 8 : 2.2 + (1 - day) * 3,
    skyRayleigh: isNight ? 0.15 : 0.55 + day * 0.35,
    ambient: 0.08 + day * 0.22,
    hemi: 0.25 + day * 0.7,
    sunIntensity: Math.max(0.05, elev) * 2.6 * day + (isNight ? 0.04 : 0.15),
    fillIntensity: 0.12 + day * 0.4,
    exposure: isNight ? 0.85 : 1.15 + day * 0.25,
    fogNear: isNight ? 90 : 220,
    fogFar: isNight ? 420 : 760,
    fogColor,
    clearColor,
    envIntensity: isNight ? 0.22 : 0.7 + day * 0.4,
    lampIntensity: 0.15 + night * 2.4,
    windowGlow: night * 1.35,
  };
}
