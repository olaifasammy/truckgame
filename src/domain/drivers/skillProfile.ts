/**
 * Authoritative 1★–5★ CDL Driver Skill Performance Profile.
 * Single source of truth consumed by live journey physics, ETA calculation,
 * road-event mitigation, and driver card UI summaries.
 */

export const DEFAULT_DRIVER_SKILL = 3;

export interface DriverSkillProfile {
  skill: number;
  /** Multiplier on baseline highway cruising speed (kept realistic to avoid triggering speeding). */
  speedMult: number;
  /** Fraction of adverse-weather speed penalty offset by driver composure (0 to 0.40). */
  weatherRelief: number;
  /** Multiplier on live diesel/energy consumption per 100 km. */
  fuelMult: number;
  /** Multiplier on continuous drivetrain, brake, and tire wear. */
  wearMult: number;
  /** Multiplier on fatigue accumulation rate per simulated hour. */
  fatigueMult: number;
  /** Multiplier on cargo loading and unloading dock turnaround duration. */
  dockMult: number;
  /** Multiplier on preventable accident, cargo-shift, and avoidable collision risk. */
  riskMitigation: number;
}

const SKILL_PROFILES: Record<number, DriverSkillProfile> = {
  1: {
    skill: 1,
    speedMult: 0.97,
    weatherRelief: 0.0,
    fuelMult: 1.0,
    wearMult: 1.08,
    fatigueMult: 1.04,
    dockMult: 1.1,
    riskMitigation: 1.03
  },
  2: {
    skill: 2,
    speedMult: 0.985,
    weatherRelief: 0.1,
    fuelMult: 0.975,
    wearMult: 1.04,
    fatigueMult: 1.0,
    dockMult: 1.04,
    riskMitigation: 0.91
  },
  3: {
    skill: 3,
    speedMult: 1.0,
    weatherRelief: 0.2,
    fuelMult: 0.95,
    wearMult: 1.0,
    fatigueMult: 0.97,
    dockMult: 1.0,
    riskMitigation: 0.79
  },
  4: {
    skill: 4,
    speedMult: 1.015,
    weatherRelief: 0.3,
    fuelMult: 0.925,
    wearMult: 0.96,
    fatigueMult: 0.94,
    dockMult: 0.93,
    riskMitigation: 0.67
  },
  5: {
    skill: 5,
    speedMult: 1.03,
    weatherRelief: 0.4,
    fuelMult: 0.9,
    wearMult: 0.92,
    fatigueMult: 0.9,
    dockMult: 0.86,
    riskMitigation: 0.55
  }
};

export function normalizeDriverSkill(skill?: number): number {
  const raw = typeof skill === 'number' && Number.isFinite(skill) ? Math.round(skill) : DEFAULT_DRIVER_SKILL;
  return Math.max(1, Math.min(5, raw));
}

export function getDriverSkillProfile(skill?: number): DriverSkillProfile {
  return SKILL_PROFILES[normalizeDriverSkill(skill)];
}

/**
 * Offsets part of the weather speed penalty according to driver skill composure.
 * Example: snow baseline coeff 0.60 (40% penalty). A 5★ driver (0.40 relief) recovers
 * 40% of that penalty → effective coeff 0.76.
 */
export function effectiveWeatherCoeff(baseCoeff: number, skill?: number): number {
  const clamped = Math.max(0.4, Math.min(1.0, baseCoeff));
  if (clamped >= 1.0) return 1.0;
  const { weatherRelief } = getDriverSkillProfile(skill);
  const penalty = 1.0 - clamped;
  return Math.min(1.0, clamped + penalty * weatherRelief);
}

function formatSignedPct(mult: number): string {
  const pct = Math.round((mult - 1) * 1000) / 10;
  const sign = pct > 0 ? '+' : '';
  return `${sign}${Number.isInteger(pct) ? pct : pct.toFixed(1)}%`;
}

/** Concise one-line UI readout matching live simulation multipliers verbatim. */
export function formatSkillSummary(skill?: number): string {
  const p = getDriverSkillProfile(skill);
  const riskPct = Math.round((p.riskMitigation - 1) * 100);
  const riskLabel = riskPct === 0 ? '±0%' : `${riskPct > 0 ? '+' : ''}${riskPct}%`;
  const parts = [
    `Fuel ${formatSignedPct(p.fuelMult)}`,
    `Wear ${formatSignedPct(p.wearMult)}`,
    `Pace ${formatSignedPct(p.speedMult)}`,
    `Dock ${formatSignedPct(p.dockMult)}`,
    `Risk ${riskLabel}`
  ];
  return parts.join(' · ');
}
