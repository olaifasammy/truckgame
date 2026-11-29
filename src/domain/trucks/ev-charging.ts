import { LOCATIONS } from '../../data/world';
import { REGIONAL_HUBS } from '../logistics/network';
import { TRUCK_MODELS } from './trucks.data';

export interface EvRoutePlan {
  isElectric: boolean;
  batteryKwh: number;
  currentChargeKwh: number;
  maxSingleChargeKm: number;
  currentChargeKm: number;
  chargingStops: number;
  chargingDelayHours: number;
  chargingCostUsd: number;
  hasMcsCorridor: boolean;
  canComplete: boolean;
  reason?: string;
}

const ELECTRIC_RATE_USD_PER_KWH = 0.24;
const MCS_CHARGE_STOP_HOURS = 0.58; // ~35 min megawatt fast charge (10% -> 80%)

/**
 * Major logistics & port cities equipped with Megawatt Charging Stations (MCS).
 * Owned company hubs also automatically provide private MCS depot chargers.
 */
const MCS_CITIES = new Set([
  'LAGOS', 'ACCRA', 'ABIDJAN', 'DAKAR', 'NAIROBI', 'MOMBASA', 'JOHANNESBURG', 'CAPE TOWN', 'CAIRO', 'CASABLANCA',
  'ROTTERDAM', 'HAMBURG', 'BERLIN', 'MUNICH', 'PARIS', 'LYON', 'LONDON', 'MADRID', 'BARCELONA', 'MILAN', 'ROME', 'WARSAW', 'PRAGUE', 'VIENNA', 'STOCKHOLM',
  'NEW YORK', 'CHICAGO', 'LOS ANGELES', 'DALLAS', 'HOUSTON', 'ATLANTA', 'MIAMI', 'SEATTLE', 'DENVER', 'PHOENIX', 'DETROIT',
  'SHANGHAI', 'BEIJING', 'GUANGZHOU', 'SHENZHEN', 'WUHAN', 'CHENGDU', 'TOKYO', 'NAGOYA'
]);

export function isElectricTruckModel(model: any): boolean {
  if (!model) return false;
  if (model.engine?.fuelType === 'Electric') return true;
  const text = `${model.id || ''} ${model.name || ''}`.toLowerCase();
  return /electric|eactros|etgx|\bbev\b|ecascadia|579ev|t680e|tesla_semi/.test(text);
}

export function isMcsEquippedCity(cityKey: string, S?: any): boolean {
  const upper = (cityKey || '').toUpperCase().replace(/\s+/g, '_');
  if (MCS_CITIES.has(upper) || MCS_CITIES.has(upper.replace(/_/g, ' '))) return true;
  const ownedHubIds: string[] = S?.depots || [];
  return REGIONAL_HUBS.some(h => (h.city === upper || h.city === (cityKey || '').toUpperCase()) && ownedHubIds.includes(h.id));
}

/**
 * Evaluates real-world EV range, battery reserve, and Megawatt Charging Station (MCS)
 * corridor feasibility for an Electric Class-8 tractor on a given route.
 */
export function evaluateEvRoutePlan(
  truck: any,
  fromCity: string,
  toCity: string,
  routeKm: number,
  cargoWeightTonnes: number = 15,
  S?: any
): EvRoutePlan {
  const model = TRUCK_MODELS[truck?.modelId];
  if (!isElectricTruckModel(model)) {
    return {
      isElectric: false,
      batteryKwh: 0,
      currentChargeKwh: 0,
      maxSingleChargeKm: Infinity,
      currentChargeKm: Infinity,
      chargingStops: 0,
      chargingDelayHours: 0,
      chargingCostUsd: 0,
      hasMcsCorridor: true,
      canComplete: true
    };
  }

  // Tesla Semi carries ~850 kWh usable pack; other heavy EVs use model.tankSize (400-600 kWh)
  const batteryKwh = model.id === 'tesla_semi' ? 850 : (model.tankSize || 500);
  const currentChargeKwh = typeof truck?.fuel === 'number'
    ? Math.min(batteryKwh, Math.max(0, (truck.fuel / (model.tankSize || batteryKwh)) * batteryKwh))
    : batteryKwh;

  // Heavy-duty EV consumption: ~1.12 kWh/km base + 0.015 kWh/km per tonne of payload
  const kwhPerKm = 1.12 + Math.max(0, cargoWeightTonnes) * 0.015;
  const maxSingleChargeKm = Math.round((batteryKwh * 0.90) / kwhPerKm); // 10% safety reserve
  const currentChargeKm = Math.round((currentChargeKwh * 0.90) / kwhPerKm);

  const originHasMcs = isMcsEquippedCity(fromCity, S);
  const destHasMcs = isMcsEquippedCity(toCity, S);
  const locA = LOCATIONS[fromCity] || LOCATIONS[fromCity.replace(/\s+/g, '_')];
  const locB = LOCATIONS[toCity] || LOCATIONS[toCity.replace(/\s+/g, '_')];
  const sameRegion = !!(locA && locB && locA.region === locB.region);

  // Corridor has MCS fast-charging if both endpoints are MCS-equipped or within a connected EV corridor
  const hasMcsCorridor = sameRegion && (originHasMcs || destHasMcs);

  // Max practical multi-stop EV corridor distance (if MCS exists, still limited by rural grid gaps > 2.5x single-charge)
  const maxCorridorKm = hasMcsCorridor ? maxSingleChargeKm * 3 : maxSingleChargeKm;

  if (routeKm > maxCorridorKm) {
    return {
      isElectric: true,
      batteryKwh,
      currentChargeKwh,
      maxSingleChargeKm,
      currentChargeKm,
      chargingStops: 0,
      chargingDelayHours: 0,
      chargingCostUsd: 0,
      hasMcsCorridor,
      canComplete: false,
      reason: `⚡ EV Range Limit: ${truck.name} max ${hasMcsCorridor ? 'corridor' : 'single-charge'} range is ${maxCorridorKm} km (Job is ${routeKm} km).`
    };
  }

  if (routeKm > maxSingleChargeKm && !hasMcsCorridor) {
    return {
      isElectric: true,
      batteryKwh,
      currentChargeKwh,
      maxSingleChargeKm,
      currentChargeKm,
      chargingStops: 0,
      chargingDelayHours: 0,
      chargingCostUsd: 0,
      hasMcsCorridor: false,
      canComplete: false,
      reason: `⚡ No Megawatt Charging Station on ${fromCity} → ${toCity}. Max EV range without MCS is ${maxSingleChargeKm} km.`
    };
  }

  const totalKwhNeeded = routeKm * kwhPerKm;
  const chargingStops = routeKm <= currentChargeKm
    ? 0
    : Math.max(1, Math.ceil((routeKm - currentChargeKm) / (maxSingleChargeKm * 0.80)));

  return {
    isElectric: true,
    batteryKwh,
    currentChargeKwh,
    maxSingleChargeKm,
    currentChargeKm,
    chargingStops,
    chargingDelayHours: Number((chargingStops * MCS_CHARGE_STOP_HOURS).toFixed(2)),
    chargingCostUsd: Math.round(totalKwhNeeded * ELECTRIC_RATE_USD_PER_KWH),
    hasMcsCorridor,
    canComplete: true
  };
}
