import { GameState } from '../../types/state';
import { TrailerType } from '../trucks/trucks.types';
import { TRAILERS, TRAILER_PRICES } from '../trucks/trucks.data';
import { getHubFacility, canStoreTrailerInHub } from '../hubs/hub-facility';
import { getHubById, getOwnedHubs } from '../logistics/network';
import { isRoadReachable } from '../logistics/landmass';
import { distKm } from '../jobs/jobs.math';
import { getMaritimeShippingQuote } from './shipping';
import { recordTransaction } from '../../core/ledger';
import { pushNote } from '../../systems/notify';
import { toast } from '../../core/ui';

export const TRAILER_RESALE_RATE = 0.70;

export interface TrailerTransferQuote {
  fromHubId: string;
  toHubId: string;
  fromCity: string;
  toCity: string;
  mode: 'highway_haul' | 'maritime_roro';
  cost: number;
  transitDurationMs: number;
  distanceLabel: string;
}

export function getTrailerResaleValue(trailerType: TrailerType): number {
  const basePrice = TRAILER_PRICES[trailerType] || 15000;
  return Math.round(basePrice * TRAILER_RESALE_RATE);
}

export function sellHubTrailer(
  S: GameState,
  hubId: string,
  trailerType: TrailerType
): { success: boolean; reason?: string; payout?: number } {
  const fac = getHubFacility(S, hubId);
  const idx = fac.trailers.indexOf(trailerType);
  if (idx === -1) {
    return { success: false, reason: 'Trailer is no longer staged in this hub yard.' };
  }

  fac.trailers.splice(idx, 1);
  if (Array.isArray(S.trailers) && S.trailers !== fac.trailers) {
    const legacyIdx = S.trailers.indexOf(trailerType);
    if (legacyIdx !== -1) S.trailers.splice(legacyIdx, 1);
  }

  const payout = getTrailerResaleValue(trailerType);
  const label = TRAILERS[trailerType] || trailerType;
  const hub = getHubById(hubId);
  const hubName = hub ? hub.city : hubId.replace('hub_', '').toUpperCase();

  recordTransaction(S, 'revenue_asset', payout, `Sold ${label} trailer from ${hubName} yard`);
  pushNote(S, `Trailer Sold: ${label} from ${hubName} yard liquidated for +$${payout.toLocaleString()}.`, {
    title: 'TRAILER SOLD',
    type: 'finance'
  });
  toast(`Sold ${label} for +$${payout.toLocaleString()}!`, 'success');

  return { success: true, payout };
}

export function getTrailerTransferQuote(
  fromHubId: string,
  toHubId: string,
  trailerType: TrailerType
): TrailerTransferQuote | null {
  if (!fromHubId || !toHubId || fromHubId === toHubId) return null;

  const fromHub = getHubById(fromHubId);
  const toHub = getHubById(toHubId);
  const fromCity = fromHub?.city || fromHubId.replace('hub_', '').toUpperCase();
  const toCity = toHub?.city || toHubId.replace('hub_', '').toUpperCase();

  const sameRegion = fromHub && toHub && fromHub.region === toHub.region;
  const roadOk = isRoadReachable(fromCity, toCity);

  if (sameRegion && roadOk) {
    const km = distKm(fromCity, toCity);
    const cost = Math.max(450, Math.round(km * 0.85));
    const transitDurationMs = Math.max(30000, Math.min(180000, Math.round(km * 60)));
    return {
      fromHubId,
      toHubId,
      fromCity,
      toCity,
      mode: 'highway_haul',
      cost,
      transitDurationMs,
      distanceLabel: `${km}km`
    };
  }

  const marine = getMaritimeShippingQuote(fromCity, toCity);
  if (!marine) return null;

  // Trailer chassis/container Ro-Ro freight is ~65% of full tractor Ro-Ro cost
  const cost = Math.max(1200, Math.round(marine.totalCost * 0.65));
  return {
    fromHubId,
    toHubId,
    fromCity,
    toCity,
    mode: 'maritime_roro',
    cost,
    transitDurationMs: marine.transitDurationMs,
    distanceLabel: `${marine.seaMiles}nm`
  };
}

export function transferHubTrailer(
  S: GameState,
  fromHubId: string,
  toHubId: string,
  trailerType: TrailerType
): { success: boolean; reason?: string } {
  if (fromHubId === toHubId) {
    return { success: false, reason: 'Origin and destination hubs must be different.' };
  }

  const ownedHubs = getOwnedHubs(S);
  const destOwned = ownedHubs.some(h => h.id === toHubId) || (S.depots || []).includes(toHubId);
  if (!destOwned) {
    return { success: false, reason: 'Destination hub is not owned by your company.' };
  }

  const fromFac = getHubFacility(S, fromHubId);
  const idx = fromFac.trailers.indexOf(trailerType);
  if (idx === -1) {
    return { success: false, reason: 'Trailer is no longer staged in the origin hub yard.' };
  }

  const capCheck = canStoreTrailerInHub(S, toHubId, 1, true);
  if (!capCheck.ok) {
    return { success: false, reason: `Destination hub yard is at capacity (${capCheck.capacity} trailers).` };
  }

  const quote = getTrailerTransferQuote(fromHubId, toHubId, trailerType);
  if (!quote) {
    return { success: false, reason: 'No transfer route available between these hubs.' };
  }

  if ((S.money || 0) < quote.cost) {
    return { success: false, reason: `Insufficient funds. Transfer requires $${quote.cost.toLocaleString()}.` };
  }

  fromFac.trailers.splice(idx, 1);
  if (Array.isArray(S.trailers) && S.trailers !== fromFac.trailers) {
    const legacyIdx = S.trailers.indexOf(trailerType);
    if (legacyIdx !== -1) S.trailers.splice(legacyIdx, 1);
  }

  const label = TRAILERS[trailerType] || trailerType;
  const modeLabel = quote.mode === 'maritime_roro' ? 'Maritime Ro-Ro' : 'Highway Relay';
  recordTransaction(S, 'expense_toll', -quote.cost, `${modeLabel} trailer transfer (${label}): ${quote.fromCity} → ${quote.toCity}`);

  if (!Array.isArray(S.pendingTrailers)) S.pendingTrailers = [];
  S.pendingTrailers.push({
    type: trailerType,
    availableAt: Date.now() + quote.transitDurationMs,
    hubId: toHubId,
    shippingMode: quote.mode,
    originHubId: fromHubId
  });

  pushNote(S, `${quote.mode === 'maritime_roro' ? '🚢' : '🚛'} Trailer Transfer Booked: ${label} dispatched from ${quote.fromCity} to ${quote.toCity} (${modeLabel}). Cost: -$${quote.cost.toLocaleString()}.`, {
    title: 'TRAILER TRANSFER DISPATCHED',
    type: 'ops'
  });
  toast(`Dispatched ${label} to ${quote.toCity} (${modeLabel})!`, 'success');

  return { success: true };
}
