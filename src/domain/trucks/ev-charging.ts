import { LOCATIONS } from '../../data/world';
import { REGIONAL_HUBS } from '../logistics/network';
import { TRUCK_MODELS } from './trucks.data';
import { TruckModel } from './trucks.types';

export interface EvChargerTier {
  level: number;
  name: string;
  shortName: string;
  powerKw: number;
  bays: number;
  upgradeCostUsd: number;
  description: string;
}

export const EV_CHARGER_TIERS: readonly EvChargerTier[] = [
  {
    level: 0,
    name: 'No EV Charging',
    shortName: 'NONE',
    powerKw: 0,
    bays: 0,
    upgradeCostUsd: 0,
    description: 'No depot EV chargers installed. Electric trucks must rely on public MCS plazas.'
  },
  {
    level: 1,
    name: '150 kW DC Fast Depot',
    shortName: '150 kW DC',
    powerKw: 150,
    bays: 2,
    upgradeCostUsd: 45_000,
    description: '2-bay commercial DC fast charger for overnight & turnaround depot charging.'
  },
  {
    level: 2,
    name: '350 kW High-Power DC',
    shortName: '350 kW HPC',
    powerKw: 350,
    bays: 3,
    upgradeCostUsd: 110_000,
    description: '3-bay high-power liquid-cooled DC depot (~1.5h full charge for heavy BEVs).'
  },
  {
    level: 3,
    name: '1,000 kW MCS Megawatt',
    shortName: '1 MW MCS',
    powerKw: 1000,
    bays: 4,
    upgradeCostUsd: 240_000,
    description: '4-bay Megawatt Charging System (10%→80% in ~35 min). Unlocks MCS corridor status.'
  }
];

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

export interface CityChargingAccess {
  canCharge: boolean;
  source: 'hub' | 'public_mcs' | 'none';
  chargerKw: number;
  ratePerKwh: number;
  hubId?: string;
  level: number;
}

export interface EvPhysicsContext {
  cargoWeightKg: number;
  gradientPct: number;
  weatherCoeff?: number;
  roadRollingResistance?: number;
  trailerType?: string | null;
  trailerTareKg?: number;
  cdaMod?: number;
  tireHealthPct?: number;
  ecoTuningLevel?: number;
  axleRatio?: string;
  tireCompound?: string;
}

const REGION_ELECTRICITY_RATES: Record<string, { depot: number; publicMcs: number }> = {
  Europe: { depot: 0.22, publicMcs: 0.38 },
  America: { depot: 0.14, publicMcs: 0.28 },
  Africa: { depot: 0.16, publicMcs: 0.30 },
  Asia: { depot: 0.13, publicMcs: 0.26 }
};

export const PUBLIC_MCS_DEFAULT_KW = 850;
const BASE_BEV_KWH_PER_100KM_EMPTY = 78;
const MASS_KWH_PER_TONNE_100KM = 1.15;
const REEFER_AUX_KWH_PER_100KM = 8.0;

/**
 * Major logistics & port cities equipped with public Megawatt Charging Stations (MCS).
 * Owned company hubs also provide private depot charging if upgraded (evChargingLevel >= 1).
 */
export const MCS_CITIES = new Set<string>([
  // Europe
  'ROTTERDAM', 'ANTWERP', 'HAMBURG', 'BREMEN', 'DUISBURG', 'FRANKFURT', 'MUNICH', 'BERLIN',
  'PARIS', 'LYON', 'MARSEILLE', 'LE HAVRE', 'CALAIS', 'LONDON', 'FELIXSTOWE', 'DOVER',
  'MADRID', 'BARCELONA', 'VALENCIA', 'MILAN', 'GENOA', 'ZURICH', 'VIENNA', 'PRAGUE',
  'WARSAW', 'GDANSK', 'GOTHENBURG', 'STOCKHOLM', 'OSLO', 'COPENHAGEN', 'HELSINKI',
  // America
  'NEW YORK', 'NEWARK', 'LOS ANGELES', 'LONG BEACH', 'CHICAGO', 'DALLAS', 'HOUSTON',
  'ATLANTA', 'SAVANNAH', 'MIAMI', 'SEATTLE', 'TACOMA', 'OAKLAND', 'PHOENIX', 'DENVER',
  'DETROIT', 'MEMPHIS', 'COLUMBUS', 'PHILADELPHIA', 'BALTIMORE', 'TORONTO', 'MONTREAL', 'VANCOUVER',
  // Asia
  'SHANGHAI', 'NINGBO', 'SHENZHEN', 'GUANGZHOU', 'BEIJING', 'TIANJIN', 'QINGDAO',
  'SINGAPORE', 'TOKYO', 'YOKOHAMA', 'OSAKA', 'BUSAN', 'SEOUL', 'HONG KONG', 'KAOHSIUNG',
  'DUBAI', 'JEBEL ALI', 'RIYADH', 'JEDDAH', 'MUMBAI', 'CHENNAI', 'DELHI', 'BANGKOK',
  // Africa
  'LAGOS', 'TANGIER', 'CASABLANCA', 'ALEXANDRIA', 'CAIRO', 'DURBAN', 'CAPE TOWN',
  'JOHANNESBURG', 'MOMBASA', 'NAIROBI', 'ABIDJAN', 'TEMA', 'DAKAR'
]);

export function isElectricTruckModel(model?: TruckModel | { id?: string; name?: string; engine?: { fuelType?: string } } | null): boolean {
  if (!model) return false;
  if (model.engine?.fuelType === 'Electric') return true;
  const text = `${model.id || ''} ${model.name || ''}`.toLowerCase();
  return /electric|eactros|etgx|\bbev\b|ecascadia|579ev|t680e|tesla_semi/.test(text);
}

export function getEvBatteryCapacityKwh(model?: { id?: string; tankSize?: number } | null): number {
  if (!model) return 500;
  if (model.id === 'tesla_semi') return 850;
  return model.tankSize && model.tankSize > 0 ? model.tankSize : 500;
}

export function getRegionElectricityRate(region: string | undefined, mode: 'depot' | 'publicMcs'): number {
  const entry = (region && REGION_ELECTRICITY_RATES[region]) || REGION_ELECTRICITY_RATES.Europe;
  return mode === 'depot' ? entry.depot : entry.publicMcs;
}

interface HubFacilityLike {
  id: string;
  evChargingLevel?: number;
}

interface StateLike {
  depots?: string[];
  hubFacilities?: Record<string, HubFacilityLike>;
}

/**
 * Checks whether a city has EV charging access via an owned Hub EV Charging Station
 * or a public Megawatt Charging Station (MCS).
 */
export function getCityChargingAccess(cityKey: string, state?: StateLike | null): CityChargingAccess {
  const norm = (cityKey || '').toUpperCase();
  const loc = LOCATIONS[norm];
  const region = loc?.region || 'Europe';

  if (state?.depots && Array.isArray(state.depots)) {
    const ownedHub = REGIONAL_HUBS.find(
      h => state.depots!.includes(h.id) && h.city.toUpperCase() === norm
    );
    if (ownedHub) {
      const fac = state.hubFacilities?.[ownedHub.id];
      const level = Math.max(0, Math.min(3, fac?.evChargingLevel || 0));
      if (level >= 1) {
        const tier = EV_CHARGER_TIERS[level];
        return {
          canCharge: true,
          source: 'hub',
          chargerKw: tier.powerKw,
          ratePerKwh: getRegionElectricityRate(region, 'depot'),
          hubId: ownedHub.id,
          level
        };
      }
    }
  }

  if (MCS_CITIES.has(norm)) {
    return {
      canCharge: true,
      source: 'public_mcs',
      chargerKw: PUBLIC_MCS_DEFAULT_KW,
      ratePerKwh: getRegionElectricityRate(region, 'publicMcs'),
      level: 3
    };
  }

  return {
    canCharge: false,
    source: 'none',
    chargerKw: 0,
    ratePerKwh: 0,
    level: 0
  };
}

export function isMcsEquippedCity(cityKey: string, state?: StateLike | null): boolean {
  const access = getCityChargingAccess(cityKey, state);
  return access.canCharge;
}

/**
 * Realistic CC-CV battery charging duration in hours.
 * Bulk phase (0-80% SoC) sustains ~80% of rated charger kW;
 * Taper phase (80-100% SoC) tapers down to protect lithium cells.
 */
export function calculateChargeDurationHours(
  currentKwh: number,
  targetKwh: number,
  batteryKwh: number,
  chargerKw: number
): number {
  const cap = Math.max(100, batteryKwh);
  const start = Math.max(0, Math.min(cap, currentKwh));
  const end = Math.max(start, Math.min(cap, targetKwh));
  const delta = end - start;
  if (delta <= 0.1 || chargerKw <= 0) return 0;

  const kneeKwh = cap * 0.80;
  const bulkPowerKw = Math.max(30, chargerKw * 0.80);
  const taperPowerKw = Math.max(25, Math.min(chargerKw * 0.25, 150));

  let hours = 0;
  if (start < kneeKwh) {
    const bulkEnd = Math.min(end, kneeKwh);
    hours += (bulkEnd - start) / bulkPowerKw;
  }
  if (end > kneeKwh) {
    const taperStart = Math.max(start, kneeKwh);
    hours += (end - taperStart) / taperPowerKw;
  }
  return hours;
}

/**
 * Heavy-duty Class 8 BEV energy consumption in kWh / 100 km.
 * Models mass, aerodynamic drag, uphill grade, downhill regenerative braking,
 * weather/thermal HVAC overhead, reefer e-PTO load, and rolling resistance.
 */
export function evKwhPer100km(
  modelWeightKg: number,
  ctx: EvPhysicsContext,
  speedKmh: number
): number {
  const totalMassKg = Math.max(8000, modelWeightKg + (ctx.trailerTareKg || 0) + ctx.cargoWeightKg);
  const massTonnes = totalMassKg / 1000;

  const baseRolling = BASE_BEV_KWH_PER_100KM_EMPTY + massTonnes * MASS_KWH_PER_TONNE_100KM;
  const cdaMod = ctx.cdaMod ?? (ctx.trailerType ? 1.0 : 0.72);
  const speedRatio = Math.max(0.4, speedKmh / 85);
  // Rolling resistance (~55% of load) + aerodynamic drag (~45% scaling with v^2)
  const speedAeroMod = 0.55 + 0.45 * (speedRatio * speedRatio) * cdaMod;

  const massRatio = totalMassKg / 40_000;
  let gradeKwh = 0;
  if (ctx.gradientPct > 0) {
    gradeKwh = ctx.gradientPct * 16.0 * massRatio;
  } else if (ctx.gradientPct < 0) {
    // Regenerative braking recovers ~62% of potential energy on descents
    gradeKwh = ctx.gradientPct * 10.0 * massRatio;
  }

  const weatherCoeff = Math.max(0.4, Math.min(1.0, ctx.weatherCoeff ?? 1.0));
  const weatherThermalMod = 1 + (1 - weatherCoeff) * 0.35; // cold/wet battery thermal + HVAC

  const tireHealth = Math.max(0.1, Math.min(1.0, (ctx.tireHealthPct ?? 100) / 100));
  const tireRollPenalty = 1 + (1 - tireHealth) * 0.22;
  const roadPenalty = ctx.roadRollingResistance ?? 1.0;

  const reeferAux = ctx.trailerType === 'reefer' ? REEFER_AUX_KWH_PER_100KM : 0;

  const ecoLevel = Math.max(0, Math.min(3, ctx.ecoTuningLevel || 0));
  const ecoMod = 1 - ecoLevel * 0.04;
  const axleMod = ctx.axleRatio === 'highway_eco' ? 0.94 : ctx.axleRatio === 'heavy_diff_lock' ? 1.04 : 1.0;
  const tireMod = ctx.tireCompound === 'highway_eco' ? 0.95 : ctx.tireCompound === 'all_terrain_winter' ? 1.04 : 1.0;

  const raw =
    (baseRolling * speedAeroMod + gradeKwh + reeferAux) *
    weatherThermalMod *
    tireRollPenalty *
    roadPenalty *
    ecoMod *
    axleMod *
    tireMod;

  return Math.max(-25, raw);
}

/**
 * Evaluates whether an Electric Truck can feasibly complete a route given its
 * battery pack, payload energy draw, hub charging stations, and public MCS corridors.
 */
export function evaluateEvRoutePlan(
  state: StateLike | null | undefined,
  truck: { modelId?: string; trailer?: string | null; fluids?: { fuel?: number } } | null | undefined,
  fromCity: string,
  toCity: string,
  routeKm: number,
  cargoWeightTonnes = 0
): EvRoutePlan {
  const model = truck?.modelId ? TRUCK_MODELS[truck.modelId] : undefined;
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

  const batteryKwh = getEvBatteryCapacityKwh(model);
  const currentChargeKwh = typeof truck?.fluids?.fuel === 'number'
    ? Math.min(batteryKwh, Math.max(0, truck.fluids.fuel))
    : batteryKwh;

  // Use physics-consistent kWh/100km at highway cruise (82 km/h)
  const kwhPerKm = evKwhPer100km(
    (model?.baseWeight || 10) * 1000,
    {
      cargoWeightKg: Math.max(0, cargoWeightTonnes) * 1000,
      gradientPct: 0.5,
      trailerType: truck?.trailer || null,
      trailerTareKg: truck?.trailer ? 7000 : 0
    },
    82
  ) / 100;

  // Reserve 12% safety buffer
  const usableFullKwh = batteryKwh * 0.88;
  const usableCurrentKwh = Math.max(0, currentChargeKwh - batteryKwh * 0.12);

  const maxSingleChargeKm = Math.round(usableFullKwh / kwhPerKm);
  const currentChargeKm = Math.round(usableCurrentKwh / kwhPerKm);

  const originAccess = getCityChargingAccess(fromCity, state);
  const destAccess = getCityChargingAccess(toCity, state);
  const hasMcsCorridor = originAccess.canCharge || destAccess.canCharge;

  if (routeKm <= currentChargeKm) {
    const kwhNeeded = routeKm * kwhPerKm;
    const rate = destAccess.canCharge
      ? destAccess.ratePerKwh
      : getRegionElectricityRate(LOCATIONS[toCity.toUpperCase()]?.region, 'publicMcs');
    return {
      isElectric: true,
      batteryKwh,
      currentChargeKwh,
      maxSingleChargeKm,
      currentChargeKm,
      chargingStops: 0,
      chargingDelayHours: 0,
      chargingCostUsd: Math.round(kwhNeeded * rate),
      hasMcsCorridor,
      canComplete: true
    };
  }

  // Needs charging before or during the trip
  if (!hasMcsCorridor) {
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
      reason: `EV Range Exceeded (${Math.round(routeKm)} km > ${currentChargeKm} km range) with no Hub EV Charger or public MCS on corridor ${fromCity} → ${toCity}.`
    };
  }

  // Max corridor stretch between MCS stations: ~2.6x single charge (~1,100-1,800 km)
  const maxCorridorKm = maxSingleChargeKm * 2.6;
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
      reason: `Route exceeds EV Megawatt Corridor limit (${Math.round(routeKm)} km > ${Math.round(maxCorridorKm)} km max BEV haul).`
    };
  }

  const remainingAfterCurrent = Math.max(0, routeKm - currentChargeKm);
  const chargingStops = Math.max(1, Math.ceil(remainingAfterCurrent / Math.max(1, maxSingleChargeKm)));
  const chargerKw = originAccess.canCharge ? originAccess.chargerKw : PUBLIC_MCS_DEFAULT_KW;
  const perStopHours = calculateChargeDurationHours(batteryKwh * 0.12, batteryKwh * 0.85, batteryKwh, chargerKw);
  const chargingDelayHours = Number((chargingStops * perStopHours).toFixed(2));
  const rate = originAccess.canCharge ? originAccess.ratePerKwh : destAccess.ratePerKwh;
  const totalKwhNeeded = routeKm * kwhPerKm;

  return {
    isElectric: true,
    batteryKwh,
    currentChargeKwh,
    maxSingleChargeKm,
    currentChargeKm,
    chargingStops,
    chargingDelayHours,
    chargingCostUsd: Math.round(totalKwhNeeded * rate),
    hasMcsCorridor,
    canComplete: true
  };
}
