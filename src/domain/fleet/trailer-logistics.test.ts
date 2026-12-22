import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getTrailerResaleValue,
  sellHubTrailer,
  getTrailerTransferQuote,
  transferHubTrailer
} from './trailer-logistics';
import { getMaritimeShippingQuote, bookMaritimeShipping } from './shipping';
import { ensureHubFacilities, getHubFacility } from '../hubs/hub-facility';
import { processPendingTrailerDeliveries } from '../simulation/engine';
import { createTruck } from '../trucks/trucks.physics';

function makeState(): any {
  const S: any = {
    money: 100000,
    homeCity: 'LAGOS',
    depots: ['hub_lagos', 'hub_abuja', 'hub_rotterdam', 'hub_london', 'hub_paris'],
    unlockedRegions: ['Africa', 'Europe'],
    fleet: [createTruck(1, 'scania_s730', 'Alpha', 'ABUJA')],
    trailers: ['flatbed', 'reefer'],
    pendingTrailers: [],
    ledger: [],
    notes: [],
    hubFacilities: {}
  };
  ensureHubFacilities(S);
  return S;
}

describe('Trailer Logistics & Cross-Sea Hub Transfers', () => {
  it('sells a staged trailer from a hub yard for 70% resale value', () => {
    const S = makeState();
    const expectedPayout = getTrailerResaleValue('flatbed');
    const beforeMoney = S.money;

    const res = sellHubTrailer(S, 'hub_lagos', 'flatbed');
    assert.equal(res.success, true);
    assert.equal(res.payout, expectedPayout);
    assert.equal(S.money, beforeMoney + expectedPayout);
    assert.ok(!getHubFacility(S, 'hub_lagos').trailers.includes('flatbed'));

    // Selling a non-existent trailer fails cleanly
    const failRes = sellHubTrailer(S, 'hub_lagos', 'flatbed');
    assert.equal(failRes.success, false);
  });

  it('transfers trailers intra-regionally by highway and across the sea by maritime Ro-Ro', () => {
    const S = makeState();

    const roadQuote = getTrailerTransferQuote('hub_lagos', 'hub_abuja', 'reefer');
    assert.ok(roadQuote);
    assert.equal(roadQuote.mode, 'highway_haul');

    const seaQuote = getTrailerTransferQuote('hub_lagos', 'hub_rotterdam', 'reefer');
    assert.ok(seaQuote);
    assert.equal(seaQuote.mode, 'maritime_roro');

    const transferRes = transferHubTrailer(S, 'hub_lagos', 'hub_rotterdam', 'reefer');
    assert.equal(transferRes.success, true);
    assert.equal(getHubFacility(S, 'hub_lagos').trailers.includes('reefer'), false);
    assert.equal(S.pendingTrailers.length, 1);
    assert.equal(S.pendingTrailers[0].hubId, 'hub_rotterdam');

    // Simulate arrival at destination hub
    S.pendingTrailers[0].availableAt = Date.now() - 1000;
    processPendingTrailerDeliveries(S, Date.now());
    assert.equal(S.pendingTrailers.length, 0);
    assert.ok(getHubFacility(S, 'hub_rotterdam').trailers.includes('reefer'));
  });

  it('supports cross-sea Ro-Ro truck shipping from any owned hub to any overseas/island hub', () => {
    const S = makeState();

    // Inland hub ABUJA -> overseas hub ROTTERDAM
    const quote = getMaritimeShippingQuote('ABUJA', 'ROTTERDAM');
    assert.ok(quote, 'Should quote intercontinental shipping from inland hub to overseas hub');
    assert.ok(quote.totalCost > 0);

    const bookRes = bookMaritimeShipping(S, 1, 'ROTTERDAM');
    assert.equal(bookRes.success, true, bookRes.reason ?? 'Shipping booking failed');
    assert.equal(S.fleet[0].status, 'delivering');
    assert.equal(S.fleet[0].shippingMode, 'maritime_roro');
    assert.equal(S.fleet[0].loc, 'ROTTERDAM');

    // Same-mainland road-reachable hubs should not use maritime Ro-Ro
    const sameMainland = getMaritimeShippingQuote('LAGOS', 'ABUJA');
    assert.equal(sameMainland, null);
  });

  it('enforces hub yard capacity for batch trailer orders and delivers all units to destination hub', async () => {
    const { canStoreTrailerInHub } = await import('../hubs/hub-facility');
    const S = makeState();

    // hub_rotterdam starts empty with level 1 yard capacity 4
    const fit3 = canStoreTrailerInHub(S, 'hub_rotterdam', 3, true);
    assert.equal(fit3.ok, true);

    const arrivalAt = Date.now() - 500;
    for (let i = 0; i < 3; i++) {
      S.pendingTrailers.push({ type: 'reefer', availableAt: arrivalAt, hubId: 'hub_rotterdam' });
    }

    // Only 1 free slot left now; ordering 2 more should fail capacity check
    const fit2More = canStoreTrailerInHub(S, 'hub_rotterdam', 2, true);
    assert.equal(fit2More.ok, false);
    assert.equal(fit2More.pending, 3);

    processPendingTrailerDeliveries(S, Date.now());
    assert.equal(S.pendingTrailers.length, 0);
    assert.equal(getHubFacility(S, 'hub_rotterdam').trailers.filter((t: string) => t === 'reefer').length, 3);
  });
});
