import { GameState } from '../../types/state';
import { Truck } from '../trucks/trucks.types';

export interface HubRegisteredDriverEntry {
  driver: any;
  truck: Truck;
}

export interface HubDriverRosterSummary {
  count: number;
  activeOnRoadCount: number;
  fatiguedCount: number;
  avgFatigue: number;
  dailyPayroll: number;
}

/**
 * Returns all trucks in the fleet that are officially DMV-registered to the given hub city.
 */
export function getHubRegisteredTrucks(state: GameState, hubCity: string): Truck[] {
  const targetCity = hubCity.trim().toUpperCase();
  if (!targetCity) return [];

  return (state.fleet || []).filter((t: Truck) =>
    Boolean(t.regNo) &&
    Boolean(t.registeredCity) &&
    String(t.registeredCity).trim().toUpperCase() === targetCity
  );
}

/**
 * Returns drivers assigned to trucks that are DMV-registered to the specified hub city.
 * Unregistered trucks, trucks registered to other hubs, and unassigned drivers are excluded.
 */
export function getHubRegisteredDrivers(state: GameState, hubCity: string): HubRegisteredDriverEntry[] {
  const registeredTrucks = getHubRegisteredTrucks(state, hubCity);
  const drivers = state.drivers || [];
  const entries: HubRegisteredDriverEntry[] = [];
  const seenDriverIds = new Set<number>();

  for (const truck of registeredTrucks) {
    if (truck.driverId == null) continue;
    const driver = drivers.find((d: any) => d.id === truck.driverId);
    if (!driver || seenDriverIds.has(driver.id)) continue;
    seenDriverIds.add(driver.id);
    entries.push({ driver, truck });
  }

  return entries;
}

/**
 * Computes summary metrics for drivers operating DMV-registered trucks at a hub.
 */
export function getHubDriverRosterSummary(state: GameState, hubCity: string): HubDriverRosterSummary {
  const entries = getHubRegisteredDrivers(state, hubCity);
  const count = entries.length;
  if (count === 0) {
    return {
      count: 0,
      activeOnRoadCount: 0,
      fatiguedCount: 0,
      avgFatigue: 0,
      dailyPayroll: 0
    };
  }

  let activeOnRoadCount = 0;
  let fatiguedCount = 0;
  let fatigueSum = 0;
  let dailyPayroll = 0;

  for (const { driver, truck } of entries) {
    if (truck.status === 'busy') activeOnRoadCount++;
    const fatigue = Number(driver.fatigue ?? 0);
    fatigueSum += fatigue;
    if (fatigue >= 70) fatiguedCount++;
    dailyPayroll += Number(driver.salary ?? 200);
  }

  return {
    count,
    activeOnRoadCount,
    fatiguedCount,
    avgFatigue: Math.round(fatigueSum / count),
    dailyPayroll
  };
}
