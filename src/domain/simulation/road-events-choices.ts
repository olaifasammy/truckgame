/**
 * En-Route Interactive Road Event Choices (Pure Domain Logic)
 * Converts triggered RoadIncident records into crisp 2-choice player decisions.
 */

import type { RoadIncident } from './road-events';

export interface RoadEventChoice {
  id: 'fast' | 'safe';
  label: string;
  effectHint: string;
  costUsd: number;
  speedCapKmH?: number;
  speedCapDistKm?: number;
  fatigueDelta?: number;
  healthBoost?: { part: string; pct: number };
  bonusUsd?: number;
  resultNote: string;
}

export interface PendingRoadEvent {
  id: string;
  jobId: number;
  truckId: number;
  truckName: string;
  driverName: string;
  type: string;
  category: RoadIncident['category'];
  severity: RoadIncident['severity'];
  title: string;
  description: string;
  km: number;
  createdAt: number;
  choices: [RoadEventChoice, RoadEventChoice];
}

export function buildPendingRoadEvent(
  inc: RoadIncident,
  jobId: number,
  truckId: number,
  truckName: string,
  driverName: string,
  now: number
): PendingRoadEvent {
  let choices: [RoadEventChoice, RoadEventChoice];

  switch (inc.type) {
    case 'tire_blowout':
    case 'tire_puncture':
      choices = [
        {
          id: 'fast',
          label: 'Mobile Tire Van',
          effectHint: '-$420 · Restore +12% tires, keep speed',
          costUsd: 420,
          healthBoost: { part: 'tires', pct: 12 },
          resultNote: 'Mobile roadside unit swapped the casing quickly; schedule intact.',
        },
        {
          id: 'safe',
          label: 'Run Spare to Depot',
          effectHint: '$0 · Capped at 60 km/h for 120 km',
          costUsd: 0,
          speedCapKmH: 60,
          speedCapDistKm: 120,
          resultNote: 'Driver limped safely on the spare casing at reduced speed.',
        },
      ];
      break;

    case 'engine_overheat':
    case 'minor_system_fault':
    case 'brake_failure': {
      const part = inc.part || (inc.type === 'brake_failure' ? 'brakes' : 'engine');
      choices = [
        {
          id: 'fast',
          label: 'Emergency Service',
          effectHint: '-$580 · +15% health, zero delay',
          costUsd: 580,
          healthBoost: { part, pct: 15 },
          resultNote: 'On-route mechanic cleared the fault immediately.',
        },
        {
          id: 'safe',
          label: 'Cool Down & Crawl',
          effectHint: '$0 · Capped at 55 km/h for 150 km',
          costUsd: 0,
          speedCapKmH: 55,
          speedCapDistKm: 150,
          resultNote: 'Driver cooled the rig and continued gently in limp mode.',
        },
      ];
      break;
    }

    case 'weighbridge_inspection':
    case 'hos_audit':
      choices = [
        {
          id: 'fast',
          label: 'Fast-Track Permit',
          effectHint: '-$280 · Priority bypass clearance',
          costUsd: 280,
          resultNote: 'Priority electronic clearance approved; rig cleared immediately.',
        },
        {
          id: 'safe',
          label: 'Full Standard Check',
          effectHint: '$0 · +10 fatigue, 65 km/h exit',
          costUsd: 0,
          fatigueDelta: 10,
          speedCapKmH: 65,
          speedCapDistKm: 40,
          resultNote: 'Passed standard weighbridge inspection after brief queue.',
        },
      ];
      break;

    case 'cargo_shift':
      choices = [
        {
          id: 'fast',
          label: 'Re-Strap at Bay',
          effectHint: '-$240 · Protect freight, full speed',
          costUsd: 240,
          resultNote: 'Cross-dock crew re-tensioned straps and secured the load.',
        },
        {
          id: 'safe',
          label: 'Driver Careful Haul',
          effectHint: '$0 · Capped at 65 km/h for 160 km',
          costUsd: 0,
          speedCapKmH: 65,
          speedCapDistKm: 160,
          resultNote: 'Driver reduced cornering speed to keep cargo stable.',
        },
      ];
      break;

    case 'weather_hazard':
    case 'construction_zone':
      choices = [
        {
          id: 'fast',
          label: 'Toll Bypass Route',
          effectHint: '-$190 · Clear road, full speed',
          costUsd: 190,
          bonusUsd: 0,
          resultNote: 'Switched to express toll corridor and bypassed the slowdown.',
        },
        {
          id: 'safe',
          label: 'Hold Convoy Pace',
          effectHint: '$0 · Capped at 60 km/h for 100 km',
          costUsd: 0,
          speedCapKmH: 60,
          speedCapDistKm: 100,
          resultNote: 'Driver matched safe convoy speed until corridor cleared.',
        },
      ];
      break;

    default:
      choices = [
        {
          id: 'fast',
          label: 'Priority Dispatch Fix',
          effectHint: '-$350 · Clear incident, maintain ETA',
          costUsd: 350,
          resultNote: 'Support desk resolved the incident with minimal interruption.',
        },
        {
          id: 'safe',
          label: 'Proceed Cautiously',
          effectHint: '$0 · Capped at 65 km/h for 100 km',
          costUsd: 0,
          speedCapKmH: 65,
          speedCapDistKm: 100,
          resultNote: 'Driver proceeded cautiously until reaching the next checkpoint.',
        },
      ];
      break;
  }

  return {
    id: `ev_${jobId}_${truckId}_${now}`,
    jobId,
    truckId,
    truckName,
    driverName,
    type: inc.type,
    category: inc.category,
    severity: inc.severity,
    title: inc.title,
    description: inc.description,
    km: Math.round(inc.km || 0),
    createdAt: now,
    choices,
  };
}

export function resolvePendingRoadEventChoice(
  S: any,
  choiceId: 'fast' | 'safe'
): { ok: boolean; message: string; paidUsd: number } {
  const ev: PendingRoadEvent | null = S?.pendingRoadEvent || null;
  if (!ev) return { ok: false, message: 'No active incident.', paidUsd: 0 };

  const choice = ev.choices.find((c) => c.id === choiceId) || ev.choices[1];
  let paidUsd = 0;

  if (choice.costUsd > 0) {
    if ((Number(S.money) || 0) < choice.costUsd) {
      // Graceful fallback to safe option so player is never stuck
      const safeChoice = ev.choices.find((c) => c.id === 'safe');
      if (safeChoice) {
        return resolvePendingRoadEventChoice(S, 'safe');
      }
      S.pendingRoadEvent = null;
      return { ok: false, message: 'Insufficient cash — driver continued cautiously.', paidUsd: 0 };
    }
    S.money = Math.round(((Number(S.money) || 0) - choice.costUsd) * 100) / 100;
    paidUsd = choice.costUsd;
  }

  const activeJob = Array.isArray(S.active)
    ? S.active.find((a: any) => Number(a?.id) === ev.jobId || Number(a?.truck ?? a?.truckId) === ev.truckId)
    : null;
  const truck = Array.isArray(S.fleet)
    ? S.fleet.find((t: any) => Number(t?.id) === ev.truckId)
    : null;
  const driver = activeJob && Array.isArray(S.drivers)
    ? S.drivers.find((d: any) => Number(d?.id) === Number(activeJob.driver ?? activeJob.driverId))
    : null;

  if (choice.healthBoost && truck?.components?.[choice.healthBoost.part]) {
    const cur = Number(truck.components[choice.healthBoost.part].health) || 0;
    truck.components[choice.healthBoost.part].health = Math.min(100, Math.round((cur + choice.healthBoost.pct) * 10) / 10);
  }

  if (activeJob && choice.speedCapKmH && choice.speedCapDistKm) {
    const doneKm = Number(activeJob.kmTravelled) || 0;
    activeJob.speedCapKmH = choice.speedCapKmH;
    activeJob.speedCapUntilKm = doneKm + choice.speedCapDistKm;
  }

  if (driver && choice.fatigueDelta) {
    driver.fatigue = Math.min(100, (Number(driver.fatigue) || 0) + choice.fatigueDelta);
  }

  S.pendingRoadEvent = null;
  return {
    ok: true,
    message: choice.resultNote,
    paidUsd,
  };
}
