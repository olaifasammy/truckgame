import { REGIONAL_HUBS } from '../logistics/network';
import { TruckModel } from './trucks.types';

export const H2_BASE_WHOLESALE_PRICE_USD_PER_KG = 6.50;
export const H2_BASE_RETAIL_PRICE_USD_PER_KG = 9.20;
export const HUB_BASE_H2_CAPACITY_KG = 1000;
export const HUB_H2_STARTER_STOCK_KG = 250;

const H2_CORRIDOR_CITIES = new Set([
  // Europe
  'ROTTERDAM', 'HAMBURG', 'ANTWERP', 'BREMERHAVEN', 'ZURICH', 'MUNICH', 'FRANKFURT',
  'STUTTGART', 'PARIS', 'LYON', 'LONDON', 'MILAN', 'MADRID', 'BARCELONA', 'WARSAW',
  'OSLO', 'STOCKHOLM', 'COPENHAGEN', 'VIENNA', 'AMSTERDAM',
  // North America
  'LOS ANGELES', 'SAN FRANCISCO', 'SAN DIEGO', 'LONG BEACH', 'HOUSTON', 'DALLAS',
  'CHICAGO', 'NEW YORK', 'NEWARK', 'ATLANTA', 'SEATTLE', 'DENVER', 'TORONTO', 'VANCOUVER',
  // Asia & Middle East
  'TOKYO', 'YOKOHAMA', 'OSAKA', 'SEOUL', 'BUSAN', 'SINGAPORE', 'SHANGHAI', 'BEIJING',
  'SHENZHEN', 'GUANGZHOU', 'HONG KONG', 'DUBAI', 'ABU DHABI', 'RIYADH', 'DOHA',
  // Africa & Oceania & South America
  'LAGOS', 'ABUJA', 'CAPE TOWN', 'JOHANNESBURG', 'DURBAN', 'CAIRO', 'NAIROBI', 'CASABLANCA',
  'SYDNEY', 'MELBOURNE', 'SAO PAULO', 'SANTIAGO'
]);

const REGION_H2_MULTIPLIER: Record<string, number> = {
  Europe: 0.96,
  America: 0.92,
  Asia: 0.90,
  Oceania: 1.04,
  'Middle East': 0.85,
  Africa: 1.10,
  'South America': 1.06
};

export function isHydrogenTruckModel(model?: Partial<TruckModel> | null): boolean {
  return model?.engine?.fuelType === 'Hydrogen';
}

export function getHydrogenTankCapacityKg(model?: Partial<TruckModel> | null): number {
  const cap = Number(model?.tankSize);
  return Number.isFinite(cap) && cap > 0 ? cap : 70;
}

export function getHubHydrogenStorageCapacityKg(facility?: { level?: number; h2CapacityKg?: number } | null): number {
  if (facility?.h2CapacityKg && facility.h2CapacityKg > 0) {
    return Math.round(facility.h2CapacityKg);
  }
  const lvl = Math.max(1, Number(facility?.level) || 1);
  return HUB_BASE_H2_CAPACITY_KG * lvl;
}

export function getHubWholesaleHydrogenPrice(hubId: string, S?: any): number {
  const hub = REGIONAL_HUBS.find(h => h.id === hubId);
  const mult = hub ? (REGION_H2_MULTIPLIER[hub.region] ?? 1.0) : 1.0;
  const marketDrift = typeof S?.economy?.fuelIndex === 'number'
    ? Math.max(0.85, Math.min(1.25, 0.9 + S.economy.fuelIndex * 0.1))
    : 1.0;
  return Math.round(H2_BASE_WHOLESALE_PRICE_USD_PER_KG * mult * marketDrift * 100) / 100;
}

export function getHubRetailHydrogenPrice(hubIdOrCity: string, S?: any): number {
  const upper = String(hubIdOrCity || '').toUpperCase();
  const hub = REGIONAL_HUBS.find(h => h.id === hubIdOrCity || h.city.toUpperCase() === upper);
  const mult = hub ? (REGION_H2_MULTIPLIER[hub.region] ?? 1.0) : 1.0;
  const marketDrift = typeof S?.economy?.fuelIndex === 'number'
    ? Math.max(0.85, Math.min(1.25, 0.9 + S.economy.fuelIndex * 0.1))
    : 1.0;
  return Math.round(H2_BASE_RETAIL_PRICE_USD_PER_KG * mult * marketDrift * 100) / 100;
}

export function isPublicHydrogenStationCity(city: string): boolean {
  const upper = String(city || '').toUpperCase();
  if (H2_CORRIDOR_CITIES.has(upper)) return true;
  return REGIONAL_HUBS.some(h => h.city.toUpperCase() === upper && h.tier <= 2);
}

export interface HydrogenRefuelAccess {
  canRefuel: boolean;
  hasOwnedHubTank: boolean;
  hubId: string | null;
  hubStoredKg: number;
  hasPublicStation: boolean;
  retailPricePerKg: number;
  wholesalePricePerKg: number;
}

export function evaluateHydrogenRefuelAccess(S: any, city: string): HydrogenRefuelAccess {
  const upper = String(city || '').toUpperCase();
  const hub = REGIONAL_HUBS.find(h => h.city.toUpperCase() === upper && (S?.depots || []).includes(h.id));
  const facility = hub ? S?.hubFacilities?.[hub.id] : null;
  const hubStoredKg = Math.max(0, Number(facility?.h2StoredKg) || 0);
  const hasOwnedHubTank = Boolean(hub);
  const hasPublicStation = isPublicHydrogenStationCity(upper);
  const retailPricePerKg = getHubRetailHydrogenPrice(hub?.id || upper, S);
  const wholesalePricePerKg = hub ? getHubWholesaleHydrogenPrice(hub.id, S) : Math.round(retailPricePerKg * 0.72 * 100) / 100;

  return {
    canRefuel: hubStoredKg > 0 || hasPublicStation || hasOwnedHubTank,
    hasOwnedHubTank,
    hubId: hub?.id || null,
    hubStoredKg,
    hasPublicStation,
    retailPricePerKg,
    wholesalePricePerKg
  };
}

/**
 * Estimates heavy-duty FCEV hydrogen consumption in kg H₂ per 100 km.
 * Typical real-world Class 8 fuel cell tractors burn ~7.0 - 9.8 kg/100km depending on gross load and gradient.
 */
export function computeHydrogenConsumptionKgPer100km(
  model: Partial<TruckModel> | null | undefined,
  cargoWeightKg: number,
  gradePct: number = 0,
  ecoMult: number = 1.0
): number {
  const baseEmptyKgPer100 = 5.6;
  const cargoTonnes = Math.max(0, cargoWeightKg / 1000);
  const weightFactor = 1 + (cargoTonnes / 40) * 0.55; // up to +55% at 40t payload
  const clampedGrade = Math.max(-8, Math.min(10, gradePct));
  const gradeFactor = clampedGrade >= 0
    ? 1 + clampedGrade * 0.14
    : Math.max(0.55, 1 + clampedGrade * 0.06); // fuel-cell battery buffer captures modest regen
  const rawAero = typeof model?.aerodynamics === 'number' ? model.aerodynamics : 0.75;
  const aeroFactor = 1.12 - Math.min(0.25, rawAero * 0.25);

  return Math.max(3.5, Math.round(baseEmptyKgPer100 * weightFactor * gradeFactor * aeroFactor * ecoMult * 100) / 100);
}
