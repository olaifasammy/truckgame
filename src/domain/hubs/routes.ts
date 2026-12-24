import { LOCATIONS, RegionName } from '../../data/world';
import { REGIONAL_HUBS, RegionalHub, getHubCountry, isRegionUnlocked } from '../logistics/network';
import { getHubCharacteristics, HubTier } from './characteristics';
import { ensureHubFacilities, isCityUnlockedHub } from './hub-facility';
import { isRoadReachable, getShortSeaCrossing } from '../logistics/landmass';
import { distKm } from '../../systems/calc';
import { recordTransaction } from '../../core/ledger';
import { pushNote } from '../../systems/notify';

export const SIMULATION_DAY_MS = 43_200_000;

export type RouteLevel = 1 | 2 | 3 | 4 | 5;

export interface HubRouteRecord {
  id: string;
  hubId: string;
  originCity: string;
  destCity: string;
  level: RouteLevel;
  openedAt: number;
  openedDay: number;
  isStarter?: boolean;
}

export interface RouteDailyUsage {
  day: number;
  jobsUsed: number;
  tonnageUsed: number;
}

export interface RouteLevelSpec {
  level: RouteLevel;
  label: string;
  dailyLoads: number;
  dailyTonnage: number;
  rateMultiplier: number;
}

export const ROUTE_LEVEL_SPECS: Record<RouteLevel, RouteLevelSpec> = {
  1: { level: 1, label: 'Level 1 (Opened)', dailyLoads: 6, dailyTonnage: 250, rateMultiplier: 1.0 },
  2: { level: 2, label: 'Level 2 (Regional)', dailyLoads: 12, dailyTonnage: 500, rateMultiplier: 1.05 },
  3: { level: 3, label: 'Level 3 (Dedicated)', dailyLoads: 20, dailyTonnage: 850, rateMultiplier: 1.1 },
  4: { level: 4, label: 'Level 4 (Commercial)', dailyLoads: 30, dailyTonnage: 1300, rateMultiplier: 1.16 },
  5: { level: 5, label: 'Level 5 (Prime Corridor)', dailyLoads: 45, dailyTonnage: 2000, rateMultiplier: 1.22 }
};

export interface HubReachProfile {
  hubId: string;
  city: string;
  region: RegionName;
  tier: HubTier;
  tierLabel: string;
  facilityLevel: number;
  maxRangeKm: number;
  maxOpenRoutes: number;
  allowedDestTiers: HubTier[];
  tier1SameRegionOnly: boolean;
  isIsolatedIsland?: boolean;
}

export interface HubTierPromotionInfo {
  hubId: string;
  currentTier: HubTier;
  nextTier: 1 | 2 | null;
  canPromote: boolean;
  meetsFacilityLevel: boolean;
  requiredFacilityLevel: number;
  currentFacilityLevel: number;
  cost: number;
  reason: string | null;
}

export interface RouteCandidateEval {
  hubId: string;
  originCity: string;
  destCity: string;
  destName: string;
  destCountry: string;
  destRegion: RegionName;
  destTier: HubTier;
  distanceKm: number;
  isCrossBorder: boolean;
  isInterHub: boolean;
  ferryCrossingName: string | null;
  concessionCost: number;
  reachable: boolean;
  tierAllowed: boolean;
  rangeAllowed: boolean;
  regionUnlocked: boolean;
  alreadyOpened: boolean;
  slotsAvailable: boolean;
  canOpen: boolean;
  lockReason: string | null;
}

export interface RouteAvailability {
  required: boolean;
  exempt: boolean;
  allowed: boolean;
  opened: boolean;
  paused: boolean;
  hubId?: string;
  routeId?: string;
  level?: RouteLevel;
  jobsUsed: number;
  dailyLoads: number;
  remainingLoads: number;
  tonnageUsed: number;
  dailyTonnage: number;
  remainingTonnage: number;
  resetDay: number;
  resetInLabel: string;
  canUpgrade: boolean;
  upgradeCost: number;
  reason: string | null;
}

const MAJOR_NON_HUB_TIER2_CITIES = new Set<string>([
  'ABUJA', 'KANO', 'ABIDJAN', 'ACCRA', 'DAKAR', 'NAIROBI', 'JOHANNESBURG',
  'CAPE_TOWN', 'CASABLANCA', 'CAIRO', 'LONDON', 'PARIS', 'BERLIN', 'MADRID',
  'MILAN', 'HAMBURG', 'ANTWERP', 'ZURICH', 'WARSAW', 'VIENNA', 'ROME',
  'DENVER', 'SALT_LAKE_CITY', 'HOUSTON', 'NEW_YORK', 'TORONTO', 'MIAMI',
  'BEIJING', 'GUANGZHOU', 'SHENZHEN', 'WUHAN', 'CHENGDU', 'NAGOYA', 'SINGAPORE'
]);

export function makeHubRouteId(hubId: string, destCity: string): string {
  return `${hubId}->${String(destCity || '').toUpperCase()}`;
}

export function getHubByIdOrCity(hubIdOrCity: string): RegionalHub | undefined {
  const clean = String(hubIdOrCity || '').trim();
  if (!clean) return undefined;
  return REGIONAL_HUBS.find(
    h => h.id.toLowerCase() === clean.toLowerCase() || h.city.toUpperCase() === clean.toUpperCase()
  );
}

/**
 * Classifies any world city into Tier 1 (Mega-Hub Gateway), Tier 2 (Regional Terminal), or Tier 3 (Feeder).
 */
export function getCityDestinationTier(cityKey: string): HubTier {
  const upper = String(cityKey || '').toUpperCase();
  const matchingHub = REGIONAL_HUBS.find(h => h.city.toUpperCase() === upper);
  if (matchingHub) {
    return getHubCharacteristics(matchingHub.id).tier;
  }
  if (MAJOR_NON_HUB_TIER2_CITIES.has(upper)) {
    return 2;
  }
  return 3;
}

export function getHubTierLabel(tier: HubTier): string {
  if (tier === 1) return 'Tier 1: Global Mega-Hub';
  if (tier === 2) return 'Tier 2: Regional Terminal';
  return 'Tier 3: Feeder & Border Depot';
}

export function getEffectiveHubTier(S: any, hubIdOrCity: string): HubTier {
  const char = getHubCharacteristics(hubIdOrCity);
  const fac = S?.hubFacilities?.[char.hubId];
  const level = Math.max(1, Number(fac?.level || 1));
  // Option B: Unified progression — facility level automatically promotes hub tier
  // Level 1-2: base tier (at least Tier 3) · Level 3-4: Tier 2 · Level 5-6: Tier 1
  let autoTier: HubTier = char.tier;
  if (level >= 5) {
    autoTier = 1;
  } else if (level >= 3) {
    autoTier = Math.min(autoTier, 2) as HubTier;
  }
  const promoted = fac?.promotedTier;
  if (promoted === 1 || promoted === 2) {
    return Math.min(autoTier, promoted) as HubTier;
  }
  return autoTier;
}

export function isIsolatedIslandOrigin(originCity: string): boolean {
  const originUpper = String(originCity || '').toUpperCase();
  if (!originUpper || !LOCATIONS[originUpper]) return false;
  const reachableCount = Object.keys(LOCATIONS).filter(
    c => c !== originUpper && isRoadReachable(originUpper, c)
  ).length;
  return reachableCount < 3;
}

export function getRouteResetCountdown(S: any, now = Date.now()): { remainingMs: number; label: string } {
  const lastTs = Number(S?.lastAccountingDayTimestamp);
  if (!Number.isFinite(lastTs) || lastTs <= 0) {
    return { remainingMs: SIMULATION_DAY_MS, label: '12h 0m' };
  }
  const remainingMs = Math.max(0, lastTs + SIMULATION_DAY_MS - now);
  if (remainingMs === 0) {
    return { remainingMs: 0, label: 'Due next tick' };
  }
  const totalMinutes = Math.max(1, Math.ceil(remainingMs / 60_000));
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return { remainingMs, label: hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m` };
}

export function getHubTierPromotionInfo(S: any, hubId: string): HubTierPromotionInfo {
  const char = getHubCharacteristics(hubId);
  const currentTier = getEffectiveHubTier(S, char.hubId);
  const currentFacilityLevel = Math.max(1, Number(S?.hubFacilities?.[char.hubId]?.level || 1));

  if (currentTier === 1) {
    return {
      hubId: char.hubId,
      currentTier: 1,
      nextTier: null,
      canPromote: false,
      meetsFacilityLevel: true,
      requiredFacilityLevel: 0,
      currentFacilityLevel,
      cost: 0,
      reason: 'Already operating as a Tier 1 Global Mega-Hub'
    };
  }

  const nextTier: 1 | 2 = currentTier === 3 ? 2 : 1;
  const requiredFacilityLevel = currentTier === 3 ? 3 : 5;
  const cost = currentTier === 3 ? 85_000 : 160_000;
  const meetsFacilityLevel = currentFacilityLevel >= requiredFacilityLevel;

  return {
    hubId: char.hubId,
    currentTier,
    nextTier,
    canPromote: meetsFacilityLevel,
    meetsFacilityLevel,
    requiredFacilityLevel,
    currentFacilityLevel,
    cost,
    reason: meetsFacilityLevel
      ? null
      : `Requires Hub Facility Level ${requiredFacilityLevel} (currently Level ${currentFacilityLevel})`
  };
}

export function promoteHubTier(
  S: any,
  hubId: string
): { success: boolean; message: string; newTier?: HubTier } {
  if (!S) return { success: false, message: 'No game state available' };
  if (!(S.depots || []).includes(hubId)) {
    return { success: false, message: 'Hub is not owned' };
  }
  ensureHubFacilities(S);
  const hub = getHubByIdOrCity(hubId);
  const hubName = hub?.name || hubId;
  const info = getHubTierPromotionInfo(S, hubId);

  if (!info.nextTier) {
    return { success: false, message: `${hubName} is already a Tier 1 Global Mega-Hub` };
  }
  if (!info.meetsFacilityLevel) {
    return {
      success: false,
      message: `${hubName} requires Facility Level ${info.requiredFacilityLevel} before Tier ${info.nextTier} promotion`
    };
  }
  if ((S.money || 0) < info.cost) {
    return {
      success: false,
      message: `Insufficient funds ($${info.cost.toLocaleString()} required to promote ${hubName} to Tier ${info.nextTier})`
    };
  }

  const fac = S.hubFacilities[hubId];
  fac.promotedTier = info.nextTier;

  recordTransaction(
    S,
    'expense_unlock',
    -info.cost,
    `Hub Tier Promotion: ${hubName} promoted to ${getHubTierLabel(info.nextTier)}`
  );
  pushNote(
    S,
    `${hubName} promoted to ${getHubTierLabel(info.nextTier)}! Max route range, route slots, and terminal access expanded.`,
    { title: 'HUB TIER PROMOTED', type: 'ops', priority: 1 }
  );

  return {
    success: true,
    message: `Promoted ${hubName} to ${getHubTierLabel(info.nextTier)} for $${info.cost.toLocaleString()}`,
    newTier: info.nextTier
  };
}

/**
 * Computes hub reach caps (max range, max open route slots, destination tier permissions)
 * from the hub's effective tier (base or promoted) and current facility level.
 */
export function getHubReachProfile(S: any, hubIdOrCity: string): HubReachProfile {
  const char = getHubCharacteristics(hubIdOrCity);
  const city = char.city.replace(/^HUB_/i, '').toUpperCase();
  const region = (LOCATIONS[city]?.region || char.region) as RegionName;
  const facilityLevel = Math.max(1, Number(S?.hubFacilities?.[char.hubId]?.level || 1));
  const tier = getEffectiveHubTier(S, char.hubId);
  const tierLabel = getHubTierLabel(tier);
  const isIsolatedIsland = isIsolatedIslandOrigin(city);

  if (tier === 1) {
    return {
      hubId: char.hubId,
      city,
      region,
      tier: 1,
      tierLabel,
      facilityLevel,
      maxRangeKm: isIsolatedIsland ? 4500 : 2800,
      maxOpenRoutes: 12 + (facilityLevel - 1) * 3,
      allowedDestTiers: [1, 2, 3],
      tier1SameRegionOnly: false,
      isIsolatedIsland
    };
  }

  if (tier === 2) {
    const baseMax = Math.min(2400, 1500 + (facilityLevel - 1) * 200);
    return {
      hubId: char.hubId,
      city,
      region,
      tier: 2,
      tierLabel,
      facilityLevel,
      maxRangeKm: isIsolatedIsland ? Math.max(baseMax, 4500) : baseMax,
      maxOpenRoutes: 7 + (facilityLevel - 1) * 2,
      allowedDestTiers: [1, 2, 3],
      tier1SameRegionOnly: true,
      isIsolatedIsland
    };
  }

  const tier3Base = Math.min(1500, 700 + (facilityLevel - 1) * 150);
  return {
    hubId: char.hubId,
    city,
    region,
    tier: 3,
    tierLabel,
    facilityLevel,
    maxRangeKm: isIsolatedIsland ? Math.max(tier3Base, 3000) : tier3Base,
    maxOpenRoutes: 4 + (facilityLevel - 1) * 2,
    allowedDestTiers: [2, 3],
    tier1SameRegionOnly: false,
    isIsolatedIsland
  };
}

export function getOpenedRoutesForHub(S: any, hubId: string): HubRouteRecord[] {
  const list = S?.hubRoutes?.[hubId];
  return Array.isArray(list) ? list : [];
}

export function getOpenedRouteForLane(S: any, originCity: string, destCity: string): HubRouteRecord | null {
  const originHub = REGIONAL_HUBS.find(
    h => h.city.toUpperCase() === String(originCity || '').toUpperCase() && (S?.depots || []).includes(h.id)
  );
  if (!originHub) return null;
  const routes = getOpenedRoutesForHub(S, originHub.id);
  const destUpper = String(destCity || '').toUpperCase();
  return routes.find(r => r.destCity.toUpperCase() === destUpper) || null;
}

export function getRouteEffectiveSpecs(S: any, route: HubRouteRecord): RouteLevelSpec & { isInterHub: boolean } {
  const clamped = Math.min(5, Math.max(1, Number(route.level) || 1)) as RouteLevel;
  const base = ROUTE_LEVEL_SPECS[clamped];
  const isInterHub = isCityUnlockedHub(S, route.destCity);
  return {
    ...base,
    dailyLoads: base.dailyLoads + (isInterHub ? 2 : 0),
    dailyTonnage: base.dailyTonnage + (isInterHub ? 100 : 0),
    isInterHub
  };
}

export function getRouteUpgradeCost(S: any, route: HubRouteRecord): number {
  const lvl = Math.min(5, Math.max(1, Number(route.level) || 1));
  if (lvl >= 5) return 0;
  const destTier = getCityDestinationTier(route.destCity);
  const km = Math.max(50, distKm(route.originCity, route.destCity));
  const tierBase = destTier === 1 ? 26000 : destTier === 2 ? 17000 : 11000;
  const levelFactors: Record<number, number> = { 1: 1.0, 2: 1.9, 3: 3.1, 4: 4.8 };
  const distScale = 1 + Math.min(0.6, km / 3000);
  const raw = tierBase * (levelFactors[lvl] || 1) * distScale;
  return Math.round(raw / 500) * 500;
}

export function getRouteDailyUsage(S: any, routeId: string): RouteDailyUsage {
  const currentDay = S?.simulationDay || 1;
  if (!S) return { day: currentDay, jobsUsed: 0, tonnageUsed: 0 };
  if (!S.routeDailyUsage || typeof S.routeDailyUsage !== 'object') {
    S.routeDailyUsage = {};
  }
  const existing = S.routeDailyUsage[routeId];
  if (!existing || existing.day !== currentDay) {
    const fresh: RouteDailyUsage = { day: currentDay, jobsUsed: 0, tonnageUsed: 0 };
    S.routeDailyUsage[routeId] = fresh;
    return fresh;
  }
  return existing;
}

export function calculateRouteConcessionCost(
  originCity: string,
  destCity: string,
  destTier: HubTier,
  isCrossBorder: boolean
): number {
  const km = Math.max(50, distKm(originCity, destCity));
  const tierMult = destTier === 1 ? 1.7 : destTier === 2 ? 1.25 : 1.0;
  const borderMult = isCrossBorder ? 1.35 : 1.0;
  const raw = (5500 + km * 18) * tierMult * borderMult;
  const rounded = Math.round(raw / 500) * 500;
  return Math.min(120000, Math.max(8000, rounded));
}

export function evaluateRouteCandidate(S: any, hubId: string, destCity: string): RouteCandidateEval {
  const hub = getHubByIdOrCity(hubId);
  const reach = getHubReachProfile(S, hub ? hub.id : hubId);
  const originCity = hub ? hub.city : reach.city;
  const destUpper = String(destCity || '').toUpperCase();
  const locFrom = LOCATIONS[originCity];
  const locTo = LOCATIONS[destUpper];
  const destName = locTo?.name || destUpper;
  const destRegion = (locTo?.region || reach.region) as RegionName;
  const destCountry = locTo?.country || 'International';
  const destTier = getCityDestinationTier(destUpper);
  const distanceKm = locFrom && locTo ? Math.max(50, distKm(originCity, destUpper)) : 0;
  const isCrossBorder = Boolean(locFrom?.country && locTo?.country && locFrom.country !== locTo.country);
  const isInterHub = isCityUnlockedHub(S, destUpper);
  const crossing = getShortSeaCrossing(originCity, destUpper);
  const roadOk = Boolean(locFrom && locTo && destUpper !== originCity && isRoadReachable(originCity, destUpper));
  const islandSeaBridge = Boolean(
    !roadOk && reach.isIsolatedIsland && locFrom && locTo && destUpper !== originCity && destRegion === reach.region
  );
  const openedRoutes = getOpenedRoutesForHub(S, reach.hubId);
  const alreadyOpened = openedRoutes.some(r => r.destCity.toUpperCase() === destUpper);
  const slotsAvailable = openedRoutes.length < reach.maxOpenRoutes;
  const regionUnlocked = isRegionUnlocked(S, destRegion);
  const reachable = Boolean(
    locFrom && locTo && destUpper !== originCity && (roadOk || islandSeaBridge)
  );
  const tierAllowed =
    reach.allowedDestTiers.includes(destTier) &&
    !(reach.tier === 2 && destTier === 1 && destRegion !== reach.region);
  const rangeAllowed = distanceKm > 0 && distanceKm <= reach.maxRangeKm;
  const concessionCost = calculateRouteConcessionCost(originCity, destUpper, destTier, isCrossBorder);

  let lockReason: string | null = null;
  if (!locTo || destUpper === originCity) {
    lockReason = 'Invalid destination terminal';
  } else if (!regionUnlocked) {
    lockReason = `${destRegion} Operating Authority required`;
  } else if (!reachable) {
    lockReason = 'No connected highway or Ro-Ro ferry corridor';
  } else if (!tierAllowed) {
    lockReason =
      reach.tier === 3
        ? `Requires Tier 2 or Tier 1 Hub (Tier 1 ${destName} locked for Tier 3 Feeder)`
        : `Requires Tier 1 Mega-Hub for cross-region Tier 1 gateway`;
  } else if (!rangeAllowed) {
    lockReason = `Exceeds Tier ${reach.tier} reach (${distanceKm.toLocaleString()} km > ${reach.maxRangeKm.toLocaleString()} km)`;
  } else if (!alreadyOpened && !slotsAvailable) {
    lockReason = `All ${reach.maxOpenRoutes} route slots used (Upgrade hub facility for more slots)`;
  }

  return {
    hubId: reach.hubId,
    originCity,
    destCity: destUpper,
    destName,
    destCountry,
    destRegion,
    destTier,
    distanceKm,
    isCrossBorder,
    isInterHub,
    ferryCrossingName: crossing?.name || (islandSeaBridge ? 'Island Ro-Ro Feeder Vessel' : null),
    concessionCost,
    reachable,
    tierAllowed,
    rangeAllowed,
    regionUnlocked,
    alreadyOpened,
    slotsAvailable,
    canOpen: !alreadyOpened && !lockReason,
    lockReason
  };
}

export function listRouteCandidatesForHub(S: any, hubId: string): RouteCandidateEval[] {
  const hub = getHubByIdOrCity(hubId);
  if (!hub) return [];
  const originUpper = hub.city.toUpperCase();
  const candidates: RouteCandidateEval[] = [];

  for (const cityKey of Object.keys(LOCATIONS)) {
    if (cityKey.toUpperCase() === originUpper) continue;
    const ev = evaluateRouteCandidate(S, hub.id, cityKey);
    if (!ev.reachable) continue;
    candidates.push(ev);
  }

  candidates.sort((a, b) => {
    if (a.canOpen !== b.canOpen) return a.canOpen ? -1 : 1;
    if (a.alreadyOpened !== b.alreadyOpened) return a.alreadyOpened ? 1 : -1;
    return a.distanceKm - b.distanceKm;
  });
  return candidates;
}

/**
 * Selects up to `limit` best starter routes inside the hub's tier reach and seeds them idempotently.
 */
export function seedStarterRoutesForHub(S: any, hubId: string, limit = 2): HubRouteRecord[] {
  if (!S) return [];
  if (!S.hubRoutes || typeof S.hubRoutes !== 'object') S.hubRoutes = {};
  const hub = getHubByIdOrCity(hubId);
  if (!hub) return [];

  if (!S.hubRouteSeeded || typeof S.hubRouteSeeded !== 'object') S.hubRouteSeeded = {};

  if (!Array.isArray(S.hubRoutes[hub.id])) {
    S.hubRoutes[hub.id] = [];
  }
  const existing: HubRouteRecord[] = S.hubRoutes[hub.id];
  if (existing.length > 0 || S.hubRouteSeeded[hub.id]) {
    S.hubRouteSeeded[hub.id] = true;
    return existing;
  }
  S.hubRouteSeeded[hub.id] = true;

  const currentDay = S.simulationDay || 1;
  const now = Date.now();
  const originCountry = LOCATIONS[hub.city]?.country;

  // Preserve any active non-exempt flights departing this hub on migrated saves
  const activeDestSet = new Set<string>();
  for (const active of S.active || []) {
    if (
      active &&
      !isJobExemptFromRouteLock(active) &&
      String(active.from || '').toUpperCase() === hub.city.toUpperCase() &&
      active.to &&
      String(active.to).toUpperCase() !== hub.city.toUpperCase()
    ) {
      activeDestSet.add(String(active.to).toUpperCase());
    }
  }

  for (const destCity of activeDestSet) {
    const destUpper = destCity.toUpperCase();
    if (!existing.some(r => r.destCity.toUpperCase() === destUpper)) {
      existing.push({
        id: makeHubRouteId(hub.id, destUpper),
        hubId: hub.id,
        originCity: hub.city,
        destCity: destUpper,
        level: 1,
        openedAt: now,
        openedDay: currentDay,
        isStarter: true
      });
    }
  }

  if (existing.length >= limit) return existing;

  const candidates = listRouteCandidatesForHub(S, hub.id).filter(c => c.canOpen);
  candidates.sort((a, b) => {
    const aDomestic = a.destCountry === originCountry ? 0 : 1;
    const bDomestic = b.destCountry === originCountry ? 0 : 1;
    if (aDomestic !== bDomestic) return aDomestic - bDomestic;

    const aSweet = a.distanceKm >= 80 && a.distanceKm <= 650 ? 0 : 1;
    const bSweet = b.distanceKm >= 80 && b.distanceKm <= 650 ? 0 : 1;
    if (aSweet !== bSweet) return aSweet - bSweet;

    if (a.destTier !== b.destTier) return a.destTier - b.destTier;
    return a.distanceKm - b.distanceKm;
  });

  for (const cand of candidates) {
    if (existing.length >= limit) break;
    if (existing.some(r => r.destCity.toUpperCase() === cand.destCity)) continue;
    existing.push({
      id: makeHubRouteId(hub.id, cand.destCity),
      hubId: hub.id,
      originCity: hub.city,
      destCity: cand.destCity,
      level: 1,
      openedAt: now,
      openedDay: currentDay,
      isStarter: true
    });
  }

  return existing;
}

/**
 * Ensures all owned depots have initialized route concessions (2 starter routes each).
 * Idempotent across saves and new hub acquisitions.
 */
export function ensureHubRoutes(S: any): Record<string, HubRouteRecord[]> {
  if (!S) return {};
  if (!S.hubRoutes || typeof S.hubRoutes !== 'object') S.hubRoutes = {};
  if (!S.routeDailyUsage || typeof S.routeDailyUsage !== 'object') S.routeDailyUsage = {};

  const depots: string[] = Array.isArray(S.depots) ? S.depots : [];
  for (const depotId of depots) {
    seedStarterRoutesForHub(S, depotId, 2);
  }
  return S.hubRoutes;
}

export function openHubRoute(
  S: any,
  hubId: string,
  destCity: string
): { success: boolean; message: string; route?: HubRouteRecord } {
  if (!S) return { success: false, message: 'No game state available' };
  ensureHubRoutes(S);

  if (!(S.depots || []).includes(hubId)) {
    return { success: false, message: 'Origin terminal hub is not owned' };
  }

  const evalRes = evaluateRouteCandidate(S, hubId, destCity);
  if (evalRes.alreadyOpened) {
    return { success: false, message: `Route ${evalRes.originCity} → ${evalRes.destName} is already opened` };
  }
  if (!evalRes.canOpen) {
    return { success: false, message: evalRes.lockReason || 'Route cannot be opened from this hub' };
  }
  if ((S.money || 0) < evalRes.concessionCost) {
    return {
      success: false,
      message: `Insufficient funds ($${evalRes.concessionCost.toLocaleString()} required to open ${evalRes.originCity} → ${evalRes.destName})`
    };
  }

  const route: HubRouteRecord = {
    id: makeHubRouteId(evalRes.hubId, evalRes.destCity),
    hubId: evalRes.hubId,
    originCity: evalRes.originCity,
    destCity: evalRes.destCity,
    level: 1,
    openedAt: Date.now(),
    openedDay: S.simulationDay || 1,
    isStarter: false
  };

  if (!Array.isArray(S.hubRoutes[evalRes.hubId])) S.hubRoutes[evalRes.hubId] = [];
  S.hubRoutes[evalRes.hubId].push(route);

  recordTransaction(
    S,
    'expense_unlock',
    -evalRes.concessionCost,
    `Opened Route Concession: ${LOCATIONS[evalRes.originCity]?.name || evalRes.originCity} → ${evalRes.destName} (${evalRes.distanceKm} km)`
  );
  pushNote(
    S,
    `Opened corridor ${LOCATIONS[evalRes.originCity]?.name || evalRes.originCity} → ${evalRes.destName} (${evalRes.distanceKm} km). Daily demand active.`,
    { title: 'ROUTE CONCESSION OPENED', type: 'ops' }
  );

  return {
    success: true,
    message: `Opened route ${LOCATIONS[evalRes.originCity]?.name || evalRes.originCity} → ${evalRes.destName} for $${evalRes.concessionCost.toLocaleString()}`,
    route
  };
}

export function upgradeHubRoute(
  S: any,
  hubId: string,
  destCity: string
): { success: boolean; message: string; route?: HubRouteRecord } {
  if (!S) return { success: false, message: 'No game state available' };
  ensureHubRoutes(S);

  const routes = getOpenedRoutesForHub(S, hubId);
  const destUpper = String(destCity || '').toUpperCase();
  const route = routes.find(r => r.destCity.toUpperCase() === destUpper);
  if (!route) {
    return { success: false, message: `Route to ${destUpper} is not opened on this hub` };
  }
  if (route.level >= 5) {
    return { success: false, message: `Route ${route.originCity} → ${route.destCity} is already at max Level 5` };
  }

  const cost = getRouteUpgradeCost(S, route);
  if ((S.money || 0) < cost) {
    return {
      success: false,
      message: `Insufficient funds ($${cost.toLocaleString()} required to upgrade ${route.originCity} → ${route.destCity})`
    };
  }

  route.level = (route.level + 1) as RouteLevel;
  const spec = getRouteEffectiveSpecs(S, route);
  const destName = LOCATIONS[route.destCity]?.name || route.destCity;

  recordTransaction(
    S,
    'expense_unlock',
    -cost,
    `Upgraded Route ${LOCATIONS[route.originCity]?.name || route.originCity} → ${destName} to Level ${route.level} (${spec.dailyTonnage} t/day)`
  );
  pushNote(
    S,
    `Route ${LOCATIONS[route.originCity]?.name || route.originCity} → ${destName} upgraded to Level ${route.level} (${spec.dailyTonnage} t/day capacity).`,
    { title: 'ROUTE DEMAND EXPANDED', type: 'ops' }
  );

  return {
    success: true,
    message: `Upgraded ${LOCATIONS[route.originCity]?.name || route.originCity} → ${destName} to Level ${route.level} (${spec.dailyTonnage} t/day)`,
    route
  };
}

export function closeHubRoute(
  S: any,
  hubId: string,
  destCity: string
): { success: boolean; message: string } {
  if (!S) return { success: false, message: 'No game state available' };
  ensureHubRoutes(S);

  if (!(S.depots || []).includes(hubId)) {
    return { success: false, message: 'Origin terminal hub is not owned' };
  }

  const routes = getOpenedRoutesForHub(S, hubId);
  const destUpper = String(destCity || '').toUpperCase();
  const idx = routes.findIndex(r => r.destCity.toUpperCase() === destUpper);
  if (idx < 0) {
    return { success: false, message: `Route to ${destUpper} is not currently opened` };
  }

  const route = routes[idx];
  const originName = LOCATIONS[route.originCity]?.name || route.originCity;
  const destName = LOCATIONS[route.destCity]?.name || route.destCity;

  const hasInTransitJob = (S.active || []).some(
    (j: any) =>
      j &&
      !isJobExemptFromRouteLock(j) &&
      String(j.from || '').toUpperCase() === route.originCity.toUpperCase() &&
      String(j.to || '').toUpperCase() === destUpper
  );
  if (hasInTransitJob) {
    return {
      success: false,
      message: `Cannot retire ${originName} → ${destName} while a truck is actively en route on this lane`
    };
  }

  routes.splice(idx, 1);
  if (!S.hubRouteSeeded) S.hubRouteSeeded = {};
  S.hubRouteSeeded[hubId] = true;

  pushNote(
    S,
    `Retired trade route ${originName} → ${destName}. Terminal route slot freed.`,
    { title: 'ROUTE RETIRED', type: 'ops' }
  );

  return {
    success: true,
    message: `Retired route ${originName} → ${destName} (1 route slot freed)`
  };
}

/**
 * Corporate tenders, won/active auctions, repositioning moves, and auto-return legs are exempt
 * from opened-route concessions and per-route daily demand pauses.
 */
export function isJobExemptFromRouteLock(job: any): boolean {
  if (!job) return false;
  if (job.tenderId) return true;
  if (job.isAuctionWon || job.isAuction) return true;
  if (job.kind === 'move' || job.kind === 'Move' || job.isAutoReturn) return true;
  return false;
}

export function getRouteAvailability(
  S: any,
  originCity: string,
  destCity: string,
  weightTonnes = 20,
  job?: any
): RouteAvailability {
  const resetDay = (S?.simulationDay || 1) + 1;
  const resetInLabel = getRouteResetCountdown(S).label;

  if (job && isJobExemptFromRouteLock(job)) {
    return {
      required: false,
      exempt: true,
      allowed: true,
      opened: true,
      paused: false,
      jobsUsed: 0,
      dailyLoads: 0,
      remainingLoads: 99,
      tonnageUsed: 0,
      dailyTonnage: 0,
      remainingTonnage: 9999,
      resetDay,
      resetInLabel,
      canUpgrade: false,
      upgradeCost: 0,
      reason: null
    };
  }

  const originUpper = String(originCity || '').toUpperCase();
  const destUpper = String(destCity || '').toUpperCase();
  const originHub = REGIONAL_HUBS.find(
    h => h.city.toUpperCase() === originUpper && (S?.depots || []).includes(h.id)
  );

  if (!originHub) {
    return {
      required: false,
      exempt: true,
      allowed: true,
      opened: false,
      paused: false,
      jobsUsed: 0,
      dailyLoads: 0,
      remainingLoads: 99,
      tonnageUsed: 0,
      dailyTonnage: 0,
      remainingTonnage: 9999,
      resetDay,
      resetInLabel,
      canUpgrade: false,
      upgradeCost: 0,
      reason: null
    };
  }

  const route = getOpenedRouteForLane(S, originUpper, destUpper);
  const originName = LOCATIONS[originUpper]?.name || originUpper;
  const destName = LOCATIONS[destUpper]?.name || destUpper;

  if (!route) {
    return {
      required: true,
      exempt: false,
      allowed: false,
      opened: false,
      paused: false,
      hubId: originHub.id,
      jobsUsed: 0,
      dailyLoads: 0,
      remainingLoads: 0,
      tonnageUsed: 0,
      dailyTonnage: 0,
      remainingTonnage: 0,
      resetDay,
      resetInLabel,
      canUpgrade: false,
      upgradeCost: 0,
      reason: `Route not opened: Open ${originName} → ${destName} in Network & Hubs`
    };
  }

  const spec = getRouteEffectiveSpecs(S, route);
  const usage = getRouteDailyUsage(S, route.id);
  const payload = Math.max(1, Number(weightTonnes) || 20);
  const tonnageExhausted = usage.tonnageUsed + payload > spec.dailyTonnage;
  const paused = tonnageExhausted;
  const canUpgrade = route.level < 5;
  const upgradeCost = getRouteUpgradeCost(S, route);

  return {
    required: true,
    exempt: false,
    allowed: !paused,
    opened: true,
    paused,
    hubId: originHub.id,
    routeId: route.id,
    level: route.level,
    jobsUsed: usage.jobsUsed,
    dailyLoads: spec.dailyLoads,
    remainingLoads: Math.max(0, spec.dailyLoads - usage.jobsUsed),
    tonnageUsed: usage.tonnageUsed,
    dailyTonnage: spec.dailyTonnage,
    remainingTonnage: Math.max(0, spec.dailyTonnage - usage.tonnageUsed),
    resetDay,
    resetInLabel,
    canUpgrade,
    upgradeCost,
    reason: paused
      ? `Route daily tonnage exhausted (${usage.tonnageUsed}/${spec.dailyTonnage}t used, needs ${payload}t) — Resets Day ${resetDay} (${resetInLabel})${canUpgrade ? ` or upgrade route ($${upgradeCost.toLocaleString()})` : ''}`
      : null
  };
}

export function recordRouteJobDispatched(
  S: any,
  originCity: string,
  destCity: string,
  weightTonnes = 20,
  job?: any
): void {
  if (!S || S.hubRoutes === undefined) return;
  if (job && isJobExemptFromRouteLock(job)) return;
  const route = getOpenedRouteForLane(S, originCity, destCity);
  if (!route) return;
  const usage = getRouteDailyUsage(S, route.id);
  usage.jobsUsed += 1;
  usage.tonnageUsed += Math.max(1, Math.round(Number(weightTonnes) || 20));
}

export function getOpenedRoutesWithCapacity(S: any, originCity: string): Array<HubRouteRecord & { spec: RouteLevelSpec; remainingLoads: number; remainingTonnage: number }> {
  const originHub = REGIONAL_HUBS.find(
    h => h.city.toUpperCase() === String(originCity || '').toUpperCase() && (S?.depots || []).includes(h.id)
  );
  if (!originHub) return [];
  const routes = getOpenedRoutesForHub(S, originHub.id);
  return routes
    .map(r => {
      const spec = getRouteEffectiveSpecs(S, r);
      const usage = getRouteDailyUsage(S, r.id);
      const remainingTonnage = Math.max(0, spec.dailyTonnage - usage.tonnageUsed);
      const remainingLoads = Math.max(0, spec.dailyLoads - usage.jobsUsed);
      return { ...r, spec, remainingLoads, remainingTonnage };
    })
    .filter(r => r.remainingTonnage > 0);
}
