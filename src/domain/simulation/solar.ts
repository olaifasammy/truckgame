/**
 * NexHaul Logistics — Astronomical Solar & Game-Simulation Daylight Model
 *
 * Dual-clock authority:
 * - Real-time UTC solar ephemeris (`computeRealTimeSolarCoords`) drives the 3D Globe
 *   terminator, axial tilt season, golden-hour scattering, and pinpoint night city lights.
 * - Game simulation time (`computeGameSimClock` / `computeDaylightState`) drives the
 *   2D HQ compound and 3D City lighting, cast shadows, headlights, and floodlights.
 *
 * Matches `SIM_DAY_REAL_MS = 43_200_000` (12 real hours = 1 simulated 24-hour day)
 * in `src/domain/simulation/engine.ts`.
 */

/** Real-world milliseconds per 1 simulated 24-hour day (must match engine.ts). */
export const SIM_DAY_REAL_MS = 43_200_000;

/** Simulated clock hour when a fresh accounting day begins (06:00 morning shift start). */
export const SIM_DAY_START_HOUR = 6.0;

/** Mean axial tilt of Earth in degrees. */
const EARTH_OBLIQUITY_DEG = 23.4393;

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export type DaylightPhase = 'night' | 'dawn' | 'day' | 'golden' | 'dusk';

export interface SolarSubpoint {
  /** Subsolar latitude (solar declination) in degrees [-23.44, +23.44]. */
  lat: number;
  /** Subsolar longitude in degrees [-180, +180]. */
  lon: number;
  /** Solar declination in degrees. */
  declinationDeg: number;
  /** Equation of time offset in minutes. */
  equationOfTimeMin: number;
}

export interface GameSimClock {
  /** Current simulation day counter (1-based). */
  simDay: number;
  /** Fractional hour of the simulated day in [0, 24). */
  simHour: number;
  /** Normalized progress within the simulated 24h cycle starting at SIM_DAY_START_HOUR. */
  dayProgress: number;
  /** Zero-padded 24-hour clock string (e.g. "14:35"). */
  formattedTime: string;
  /** High-level lighting phase. */
  phase: DaylightPhase;
}

export interface DaylightState {
  simHour: number;
  phase: DaylightPhase;
  /** Solar elevation angle in degrees [-90, +90]. */
  elevationDeg: number;
  /** Horizontal solar direction angle in radians (0 = east, PI/2 = south, PI = west). */
  azimuthRad: number;
  /** Normalized brightness of direct sunlight [0, 1]. */
  daylightFactor: number;
  /** Normalized darkness driving artificial lights, lamps, and headlights [0, 1]. */
  nightFactor: number;
  /** Warm low-angle sunrise/sunset intensity [0, 1]. */
  goldenFactor: number;
  /** Civil-to-nautical blue-hour twilight intensity [0, 1]. */
  blueHourFactor: number;
  /** Normalized 2D shadow offset X (screen-space, away from sun). */
  shadowDirX: number;
  /** Normalized 2D shadow offset Y (screen-space, away from sun). */
  shadowDirY: number;
  /** Shadow length multiplier in world px scale [0.35, 2.2]. */
  shadowLengthScale: number;
  /** Shadow opacity [0, 0.42]. */
  shadowAlpha: number;
  /** RGB tint for atmospheric multiply layer on 2D map (255,255,255 = neutral midday). */
  ambientRgb: [number, number, number];
  /** Warm directional sun wash RGB & alpha for 2D sunrise/sunset. */
  sunWashRgb: [number, number, number];
  sunWashAlpha: number;
  /** 3D City lighting rig hex colors and intensities. */
  sunColorHex: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  skyBgHex: number;
  fogHex: number;
  /** 3D City sun world direction vector (unit length, Y >= 0.08 at night for soft moonlight). */
  sunVec: [number, number, number];
  /** Lamp/window emissive boost multiplier for 3D city at night [0, 1]. */
  lampGlow: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number
): [number, number, number] {
  const k = clamp(t, 0, 1);
  return [
    Math.round(lerp(a[0], b[0], k)),
    Math.round(lerp(a[1], b[1], k)),
    Math.round(lerp(a[2], b[2], k)),
  ];
}

function rgbToHex(rgb: readonly [number, number, number]): number {
  return (clamp(rgb[0], 0, 255) << 16) | (clamp(rgb[1], 0, 255) << 8) | clamp(rgb[2], 0, 255);
}

function normalizeLonDeg(lon: number): number {
  let d = ((lon + 180) % 360 + 360) % 360 - 180;
  if (d === -180 && lon > 0) d = 180;
  return d;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function dayOfYearUtc(date: Date): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const diff = date.getTime() - start;
  return Math.floor(diff / 86_400_000);
}

/**
 * Computes the real-world subsolar geographic coordinate (lat, lon) at `epochMs`
 * using the NOAA fractional-year solar declination and equation of time formulas.
 */
export function computeRealTimeSolarCoords(epochMs: number): SolarSubpoint {
  const safeMs = Number.isFinite(epochMs) ? epochMs : Date.now();
  const date = new Date(safeMs);
  const daysInYear = isLeapYear(date.getUTCFullYear()) ? 366 : 365;
  const doy = dayOfYearUtc(date);
  const utcHours =
    date.getUTCHours() +
    date.getUTCMinutes() / 60 +
    date.getUTCSeconds() / 3600 +
    date.getUTCMilliseconds() / 3_600_000;

  // Fractional year in radians
  const gamma = ((2 * Math.PI) / daysInYear) * (doy - 1 + (utcHours - 12) / 24);

  // Equation of time (minutes)
  const equationOfTimeMin =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  // Solar declination (radians -> degrees)
  const declRad =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);
  const declinationDeg = clamp(declRad * RAD_TO_DEG, -EARTH_OBLIQUITY_DEG, EARTH_OBLIQUITY_DEG);

  // Subsolar longitude: solar noon (12:00 apparent solar time) lies at 0° longitude,
  // sweeping westward at 15°/hour.
  const trueSolarMinutes = utcHours * 60 + equationOfTimeMin;
  const lon = normalizeLonDeg(180 - trueSolarMinutes * 0.25);

  return {
    lat: declinationDeg,
    lon,
    declinationDeg,
    equationOfTimeMin,
  };
}

/**
 * Resolves the phase name from simulated solar elevation and clock hour.
 */
export function classifyDaylightPhase(simHour: number, elevationDeg: number): DaylightPhase {
  if (elevationDeg >= 13) return 'day';
  if (elevationDeg >= -1.5) return simHour < 12 ? 'dawn' : 'golden';
  if (elevationDeg >= -10) return simHour < 12 ? 'dawn' : 'dusk';
  return 'night';
}

/** Formats a fractional hour [0, 24) as "HH:MM". */
export function formatClockHour(hour: number): string {
  const norm = ((hour % 24) + 24) % 24;
  const totalMin = Math.floor(norm * 60 + 1e-6);
  const h = Math.floor(totalMin / 60) % 24;
  const m = totalMin % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Computes the authoritative game simulation clock derived from `S.simulationDay`,
 * `S.simClockMs` (when ticked by the simulation engine with `simTickSpeed`),
 * and `S.lastAccountingDayTimestamp` fallback (12 real hours = 1 simulated 24h day).
 */
export function computeGameSimClock(
  state: { simulationDay?: number; simClockMs?: number; lastAccountingDayTimestamp?: number } | null | undefined,
  nowMs: number = Date.now()
): GameSimClock {
  const simDay = Math.max(1, Math.floor(Number(state?.simulationDay) || 1));
  const simClockMs = Number(state?.simClockMs);
  const anchor = Number(state?.lastAccountingDayTimestamp);
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();

  let dayProgress = 0.25; // Fallback ~12:00 noon when timestamp missing
  if (Number.isFinite(simClockMs) && simClockMs >= 0) {
    const raw = simClockMs / SIM_DAY_REAL_MS;
    dayProgress = ((raw % 1) + 1) % 1;
  } else if (Number.isFinite(anchor) && anchor > 0) {
    const raw = (safeNow - anchor) / SIM_DAY_REAL_MS;
    dayProgress = ((raw % 1) + 1) % 1;
  }

  const simHour = (SIM_DAY_START_HOUR + dayProgress * 24) % 24;
  const daylight = computeDaylightState(simHour);

  return {
    simDay,
    simHour,
    dayProgress,
    formattedTime: formatClockHour(simHour),
    phase: daylight.phase,
  };
}

/**
 * Computes physically grounded lighting, shadow geometry, and atmospheric color grading
 * for the given simulated hour (default temperate latitude ~38°N equinox arc:
 * sunrise ~06:00, solar noon ~12:00 at ~52° elevation, sunset ~18:00).
 */
export function computeDaylightState(simHour: number, latitudeDeg = 38): DaylightState {
  const h = ((simHour % 24) + 24) % 24;
  // Hour angle: -180° at 00:00, -90° at 06:00, 0° at 12:00, +90° at 18:00
  const hourAngleRad = (h - 12) * 15 * DEG_TO_RAD;
  const latRad = clamp(latitudeDeg, -65, 65) * DEG_TO_RAD;
  // Slight mild seasonal warmth bias (equinox-spring)
  const declRad = 4.0 * DEG_TO_RAD;

  const sinElev = clamp(
    Math.sin(latRad) * Math.sin(declRad) + Math.cos(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad),
    -1,
    1
  );
  const elevationDeg = Math.asin(sinElev) * RAD_TO_DEG;

  // Daylight rises smoothly from civil twilight (-6°) through low sun (+18°)
  const daylightFactor = smoothstep(-7.5, 16, elevationDeg);
  // Artificial lighting engages progressively from +4° down into deep dusk (-9°)
  const nightFactor = 1 - smoothstep(-10.5, 5.5, elevationDeg);
  // Golden hour peaks right along the horizon (-3°..+14°)
  const goldenFactor =
    smoothstep(-6.5, 1.5, elevationDeg) * (1 - smoothstep(4.0, 20.0, elevationDeg));
  // Blue hour peaks during civil/nautical twilight (-12°..-1°)
  const blueHourFactor =
    smoothstep(-16.0, -6.5, elevationDeg) * (1 - smoothstep(-4.5, 3.0, elevationDeg));

  // Sun sweeps smoothly from East (left-ish upper?) -> South -> West across the compound
  const azimuthRad = (h - 6) * (Math.PI / 12); // 0 at 06:00 (East), PI/2 at 12:00 (South), PI at 18:00 (West)
  const sunX = Math.cos(azimuthRad); // +1 East (right), -1 West (left)
  const sunY = Math.sin(azimuthRad) * 0.65; // Slightly south-leaning northern hemisphere arc

  // Cast shadows point opposite the sun
  const rawLen = Math.hypot(sunX, sunY) || 1;
  const shadowDirX = -sunX / rawLen;
  const shadowDirY = elevationDeg >= 0 ? Math.max(0.28, -sunY / rawLen + 0.55) : 0.45;
  const sNorm = Math.hypot(shadowDirX, shadowDirY) || 1;
  const normShadowX = shadowDirX / sNorm;
  const normShadowY = shadowDirY / sNorm;

  // Long dramatic shadows near dawn/sunset, compact at high noon
  const shadowLengthScale = clamp(1.0 / Math.max(0.32, Math.sin(Math.max(0, elevationDeg) * DEG_TO_RAD) * 1.15), 0.42, 2.25);
  const shadowAlpha = clamp(daylightFactor * 0.34 + goldenFactor * 0.08, 0, 0.38);

  // Ambient multiply tint for 2D HQ compound: neutral bright white midday,
  // crisp warm peach-gold sunrise/sunset, atmospheric indigo-navy night (still playable/legible).
  const nightRgb: [number, number, number] = [66, 82, 128];
  const blueRgb: [number, number, number] = [108, 126, 178];
  const goldenRgb: [number, number, number] = [255, 214, 168];
  const dayRgb: [number, number, number] = [255, 253, 248];

  let ambientRgb = lerpRgb(nightRgb, dayRgb, daylightFactor);
  ambientRgb = lerpRgb(ambientRgb, blueRgb, blueHourFactor * 0.72);
  ambientRgb = lerpRgb(ambientRgb, goldenRgb, goldenFactor * 0.68);

  // Additive directional golden / morning / blue wash
  const isMorning = h < 12;
  const sunWashRgb: [number, number, number] = goldenFactor > blueHourFactor
    ? isMorning
      ? [255, 198, 140]
      : [255, 152, 92]
    : [72, 108, 184];
  const sunWashAlpha = clamp(goldenFactor * 0.24 + blueHourFactor * 0.14, 0, 0.26);

  // 3D City lighting rig parameters
  const sunDayRgb: [number, number, number] = [255, 251, 235];
  const sunGoldenRgb: [number, number, number] = [255, 176, 102];
  const moonRgb: [number, number, number] = [148, 184, 240];
  const sunRgb = lerpRgb(
    lerpRgb(moonRgb, sunDayRgb, daylightFactor),
    sunGoldenRgb,
    goldenFactor * 0.85
  );

  const hemiSkyDay: [number, number, number] = [226, 238, 252];
  const hemiSkyDusk: [number, number, number] = [102, 118, 168];
  const hemiSkyNight: [number, number, number] = [44, 62, 112];
  const hemiSkyRgb = lerpRgb(
    lerpRgb(hemiSkyNight, hemiSkyDay, daylightFactor),
    hemiSkyDusk,
    blueHourFactor * 0.75 + goldenFactor * 0.25
  );

  const hemiGndDay: [number, number, number] = [62, 74, 92];
  const hemiGndNight: [number, number, number] = [18, 24, 42];
  const hemiGndRgb = lerpRgb(hemiGndNight, hemiGndDay, daylightFactor);

  const skyDayBg: [number, number, number] = [56, 112, 152];
  const skyGoldenBg: [number, number, number] = [122, 82, 98];
  const skyDuskBg: [number, number, number] = [28, 42, 78];
  const skyNightBg: [number, number, number] = [10, 16, 34];
  let skyBgRgb = lerpRgb(skyNightBg, skyDayBg, daylightFactor);
  skyBgRgb = lerpRgb(skyBgRgb, skyDuskBg, blueHourFactor * 0.75);
  skyBgRgb = lerpRgb(skyBgRgb, skyGoldenBg, goldenFactor * 0.55);

  // 3D sun direction vector
  const elevClampedRad = Math.max(10, elevationDeg) * DEG_TO_RAD;
  const sunVecX = elevationDeg >= -4 ? Math.cos(azimuthRad) * Math.cos(elevClampedRad) : -0.45;
  const sunVecY = Math.sin(elevClampedRad);
  const sunVecZ = elevationDeg >= -4 ? Math.sin(azimuthRad) * Math.cos(elevClampedRad) * 0.7 + 0.25 : 0.45;
  const svLen = Math.hypot(sunVecX, sunVecY, sunVecZ) || 1;

  return {
    simHour: h,
    phase: classifyDaylightPhase(h, elevationDeg),
    elevationDeg,
    azimuthRad,
    daylightFactor,
    nightFactor,
    goldenFactor,
    blueHourFactor,
    shadowDirX: normShadowX,
    shadowDirY: normShadowY,
    shadowLengthScale,
    shadowAlpha,
    ambientRgb,
    sunWashRgb,
    sunWashAlpha,
    sunColorHex: rgbToHex(sunRgb),
    sunIntensity: lerp(0.38, 1.55, daylightFactor) + goldenFactor * 0.22,
    hemiSkyHex: rgbToHex(hemiSkyRgb),
    hemiGroundHex: rgbToHex(hemiGndRgb),
    hemiIntensity: lerp(0.46, 1.05, daylightFactor),
    skyBgHex: rgbToHex(skyBgRgb),
    fogHex: rgbToHex(skyBgRgb),
    sunVec: [sunVecX / svLen, sunVecY / svLen, sunVecZ / svLen],
    lampGlow: clamp(nightFactor * 1.1, 0, 1),
  };
}
