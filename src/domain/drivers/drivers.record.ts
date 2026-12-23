import { Driver, DriverIncidentEntry, DriverTripSummary } from './drivers.types';

const MAX_INCIDENT_LOG = 40;
const MAX_TRIP_HISTORY = 25;

/**
 * Only genuine driver-behavior / fault events belong on a driver's resume:
 * accidents, overspeeding, HOS/weight violations, and cargo-securing errors.
 * Road conditions (construction, weather) and mechanical wear (blowouts, overheat) are excluded.
 */
export const DRIVER_RESUME_EVENT_TYPES = new Set([
  'major_accident',
  'minor_collision',
  'accident',
  'collision',
  'speeding_ticket',
  'hos_violation',
  'weighbridge_inspection',
  'cargo_shift'
]);

export function isFaultIncidentType(type: string): boolean {
  const normalized = (type || '').toLowerCase().trim();
  return DRIVER_RESUME_EVENT_TYPES.has(normalized);
}

export function ensureDriverRecord(drv: any): void {
  if (!drv) return;
  if (!drv.stats) {
    drv.stats = {
      tripsCompleted: 0,
      kmDriven: 0,
      earned: 0
    };
  }
  if (typeof drv.stats.earlyTrips !== 'number') drv.stats.earlyTrips = 0;
  if (typeof drv.stats.onTimeTrips !== 'number') drv.stats.onTimeTrips = 0;
  if (typeof drv.stats.lateTrips !== 'number') drv.stats.lateTrips = 0;
  if (typeof drv.stats.cleanTripsStreak !== 'number') drv.stats.cleanTripsStreak = 0;
  if (typeof drv.stats.bestCleanStreak !== 'number') drv.stats.bestCleanStreak = 0;
  if (typeof drv.stats.accidentsCount !== 'number') drv.stats.accidentsCount = 0;
  if (typeof drv.stats.incidentsCount !== 'number') drv.stats.incidentsCount = 0;
  if (typeof drv.stats.totalFuelLiters !== 'number') drv.stats.totalFuelLiters = 0;
  if (typeof drv.stats.truckCareSamples !== 'number') drv.stats.truckCareSamples = 0;
  if (typeof drv.stats.truckCareSum !== 'number') drv.stats.truckCareSum = 0;
  if (!Array.isArray(drv.incidentLog)) drv.incidentLog = [];
  if (!Array.isArray(drv.tripHistory)) drv.tripHistory = [];
}

export function recordDriverIncident(drv: any, entry: DriverIncidentEntry): void {
  if (!drv) return;
  if (entry.isPreventable === false) return;
  if (!isFaultIncidentType(entry.type)) return;
  ensureDriverRecord(drv);

  drv.stats.incidentsCount += 1;
  if (entry.severity === 'critical' || entry.type.includes('accident') || entry.type.includes('collision')) {
    drv.stats.accidentsCount += 1;
  }
  drv.stats.cleanTripsStreak = 0;

  drv.incidentLog.unshift(entry);
  if (drv.incidentLog.length > MAX_INCIDENT_LOG) {
    drv.incidentLog.length = MAX_INCIDENT_LOG;
  }
}

export function recordDriverTripCompletion(drv: any, summary: DriverTripSummary): void {
  if (!drv) return;
  ensureDriverRecord(drv);

  if (summary.onTime) {
    drv.stats.onTimeTrips += 1;
    if (summary.early) drv.stats.earlyTrips += 1;
  } else {
    drv.stats.lateTrips += 1;
  }

  if (!summary.hadIncident && summary.onTime) {
    drv.stats.cleanTripsStreak += 1;
    if (drv.stats.cleanTripsStreak > drv.stats.bestCleanStreak) {
      drv.stats.bestCleanStreak = drv.stats.cleanTripsStreak;
    }
  } else if (summary.hadIncident) {
    drv.stats.cleanTripsStreak = 0;
  }

  if (summary.fuelLiters > 0) {
    drv.stats.totalFuelLiters += summary.fuelLiters;
  }

  if (typeof summary.truckHealthAfter === 'number' && !Number.isNaN(summary.truckHealthAfter)) {
    drv.stats.truckCareSamples += 1;
    drv.stats.truckCareSum += Math.max(0, Math.min(100, summary.truckHealthAfter));
  }

  drv.tripHistory.unshift(summary);
  if (drv.tripHistory.length > MAX_TRIP_HISTORY) {
    drv.tripHistory.length = MAX_TRIP_HISTORY;
  }
}

export interface DriverRecordSummary {
  score: number;
  tier: 'ELITE' | 'RELIABLE' | 'WATCH' | 'HIGH RISK';
  earlyTrips: number;
  onTimeTrips: number;
  lateTrips: number;
  onTimeRatePct: number;
  avgFuelLPer100km: number;
  avgTruckCarePct: number;
  incidentsCount: number;
  accidentsCount: number;
  cleanStreak: number;
  bestStreak: number;
}

export function getDriverRecordSummary(drv: any): DriverRecordSummary {
  ensureDriverRecord(drv);
  const s = drv.stats;

  const totalTimed = (s.onTimeTrips || 0) + (s.lateTrips || 0);
  const onTimeRatePct = totalTimed > 0 ? Math.round(((s.onTimeTrips || 0) / totalTimed) * 100) : 100;

  const avgFuelLPer100km =
    (s.kmDriven || 0) > 0 && (s.totalFuelLiters || 0) > 0
      ? Number((((s.totalFuelLiters || 0) / (s.kmDriven || 1)) * 100).toFixed(1))
      : 0;

  const avgTruckCarePct =
    (s.truckCareSamples || 0) > 0
      ? Math.round((s.truckCareSum || 0) / (s.truckCareSamples || 1))
      : 100;

  // Deterministic 0-100 Safety & Performance Score
  let score = 85;
  if (totalTimed > 0) {
    score += Math.round((onTimeRatePct - 80) * 0.35);
  }
  score += Math.min(8, (s.cleanTripsStreak || 0));
  score -= (s.incidentsCount || 0) * 4;
  score -= (s.accidentsCount || 0) * 10;
  if ((s.truckCareSamples || 0) > 0) {
    if (avgTruckCarePct >= 85) score += 4;
    else if (avgTruckCarePct < 60) score -= 8;
  }
  if (avgFuelLPer100km > 0 && avgFuelLPer100km <= 32) {
    score += 3;
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  const tier: DriverRecordSummary['tier'] =
    score >= 90 ? 'ELITE' : score >= 75 ? 'RELIABLE' : score >= 55 ? 'WATCH' : 'HIGH RISK';

  return {
    score,
    tier,
    earlyTrips: s.earlyTrips || 0,
    onTimeTrips: s.onTimeTrips || 0,
    lateTrips: s.lateTrips || 0,
    onTimeRatePct,
    avgFuelLPer100km,
    avgTruckCarePct,
    incidentsCount: s.incidentsCount || 0,
    accidentsCount: s.accidentsCount || 0,
    cleanStreak: s.cleanTripsStreak || 0,
    bestStreak: s.bestCleanStreak || 0
  };
}
