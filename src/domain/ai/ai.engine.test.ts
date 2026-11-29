import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { runAiAutoDispatch, runAiExecutiveStrategy } from './ai.engine';
import { BiddingEngine } from '../freight/bids/engine';
import { COMPETITORS } from '../freight/bids/competitors';
import { createTruck } from '../trucks/trucks.physics';

describe('AI Dispatcher Compliance & Regional Competitor Simulation', () => {
  it('blocks AI auto-dispatch when FMCSA Safety Hold is active', () => {
    const truck = createTruck(1, 'scania_s730', 'Scania 1', 'LAGOS');
    truck.regNo = 'LA-101-AA';
    const state: any = {
      money: 50000,
      depots: ['hub_lagos'],
      trailers: ['curtain'],
      fleet: [truck],
      drivers: [{ id: 1, name: 'Ayo', region: 'Africa', fatigue: 0, hosHours: 0 }],
      violations: [
        { id: 1, type: 'speeding', fine: 500, reason: '1', paid: false, at: 1 },
        { id: 2, type: 'speeding', fine: 500, reason: '2', paid: false, at: 2 },
        { id: 3, type: 'speeding', fine: 500, reason: '3', paid: false, at: 3 }
      ],
      aiState: {
        subscriptionActive: true,
        expiresTimestamp: Date.now() + 999999,
        filters: { enabled: true }
      },
      jobs: []
    };

    const res = runAiAutoDispatch(state);
    assert.equal(res.dispatchedCount, 0);
    assert.ok(res.message.includes('FMCSA Safety Hold'), `Expected safety hold message, got: ${res.message}`);
  });

  it('enforces real 10h HOS rest (no 15s bypass) and respects regional driver permits', () => {
    const truck = createTruck(2, 'scania_s730', 'Scania 2', 'LAGOS');
    const euDriver: any = { id: 10, name: 'Hans', region: 'Europe', workPermits: ['Europe'], fatigue: 0, hosHours: 0 };
    const afFatiguedDriver: any = { id: 11, name: 'Musa', region: 'Africa', workPermits: ['Africa'], fatigue: 90, hosHours: 11 };

    const state: any = {
      money: 50000,
      depots: ['hub_lagos'],
      trailers: ['curtain'],
      fleet: [truck],
      drivers: [euDriver, afFatiguedDriver],
      violations: [],
      aiState: {
        subscriptionActive: true,
        expiresTimestamp: Date.now() + 999999,
        filters: { enabled: true }
      },
      jobs: []
    };

    const tBefore = Date.now();
    runAiAutoDispatch(state);

    // EU driver without Africa permit must NOT be paired to LAGOS truck
    assert.equal(truck.driverId, null);
    // Fatigued driver must receive full 10h HOS rest (~2,770,000ms), NOT 15s wipe
    assert.ok(afFatiguedDriver.hosRestUntil >= tBefore + 2_700_000, 'Expected real 10h HOS rest duration');
    assert.equal(afFatiguedDriver.fatigue, 90);
  });

  it('matches regional competitors to corridor auctions and tracks competitor stats', () => {
    const state: any = {
      competitorStats: { playerWins: 0, rivals: {} },
      notes: []
    };

    const auc: any = {
      id: 5001,
      companyId: 'dangote',
      cargoId: 'cement',
      weight: 20,
      from: 'LAGOS',
      to: 'ABUJA',
      km: 750,
      startingBid: 4000,
      currentBid: 4000,
      currentWinner: 'player',
      currentWinnerName: 'Player',
      expiresAt: Date.now() + 60000,
      bidHistory: [],
      requirements: {}
    };

    const placed = BiddingEngine.simulateCompetitorBid(state, auc);
    assert.equal(placed, true);
    const rival = COMPETITORS.find(c => c.id === auc.currentWinner);
    assert.ok(rival, 'Winning bidder should be a known competitor');
    assert.equal(rival.region, 'AF', `Expected African competitor for LAGOS->ABUJA, got ${rival.region}`);
    assert.ok(state.competitorStats.rivals[rival.id].bids >= 1);

    BiddingEngine.finalizeAuction(state, auc);
    assert.equal(state.competitorStats.rivals[rival.id].wins, 1);
  });

  it('replenishes and dispatches jobs from S.hubJobs[hubId] without polluting S.jobs', () => {
    const truck = createTruck(3, 'scania_s730', 'Lagos Unit 3', 'LAGOS');
    truck.trailer = 'curtain';
    truck.driverId = 12;
    const driver: any = {
      id: 12,
      name: 'Chidi',
      region: 'Africa',
      workPermits: ['Africa'],
      fatigue: 0,
      hosHours: 0,
      skill: 3
    };

    const state: any = {
      money: 100000,
      nextId: 500,
      unlockedRegions: ['Africa'],
      depots: ['hub_lagos'],
      trailers: ['curtain'],
      licenses: [],
      fleet: [truck],
      drivers: [driver],
      violations: [],
      jobs: [],
      hubJobs: {},
      active: [],
      aiState: {
        subscriptionActive: true,
        expiresTimestamp: Date.now() + 999999,
        filters: { enabled: true, profile: 'balanced_efficiency', autoRefuel: true }
      }
    };

    const res = runAiAutoDispatch(state);
    assert.equal(res.dispatchedCount, 1, `Expected 1 hub job dispatched, got: ${res.message}`);
    assert.equal(truck.status, 'busy');
    // Normal fallback/hub jobs should stay in S.hubJobs, never added as non-VIP into S.jobs
    const nonVipGlobal = (state.jobs || []).filter((j: any) => !j.vip && !j.isAuctionWon && !j.tenderId);
    assert.equal(nonVipGlobal.length, 0);
  });

  it('does not infinitely loop DOT registration or road tax payments on fleet maintenance ticks', () => {
    const truck = createTruck(3, 'volvo_fh16', 'Volvo 3', 'ROTTERDAM');
    const state: any = {
      money: 100000,
      fleet: [truck],
      drivers: [],
      violations: [],
      aiState: { subscriptionActive: true, expiresTimestamp: Date.now() + 999999, logs: [] }
    };

    runAiAutoDispatch(state);
    const moneyAfterFirstTick = state.money;
    
    // Truck is now registered; running maintenance tick again must NOT charge registration fee again!
    runAiAutoDispatch(state);
    assert.equal(state.money, moneyAfterFirstTick, 'AI Fleet Maintenance must NOT loop registration or road tax payments on active trucks');
  });

  it('AI Executive couples/buys compatible trailers for bobtail trucks and acquires missing licenses/permits when funded', () => {
    const truck = createTruck(4, 'volvo_fh16', 'Volvo Bobtail', 'LAGOS', null);
    truck.regNo = 'LA-404-AA';
    const state: any = {
      money: 1200000,
      nextId: 600,
      tier: 3,
      depots: ['hub_lagos'],
      unlockedRegions: ['Africa'],
      licenses: ['standard'],
      trailers: [],
      fleet: [truck],
      drivers: [],
      violations: [],
      ezPass: true,
      hubFacilities: {
        hub_lagos: {
          id: 'hub_lagos',
          level: 2,
          extraBerths: 2,
          fuelCapacity: 25000,
          fuelLiters: 10000,
          fuelAvgCost: 1.1,
          trailerYardCapacity: 8,
          trailers: [],
          partsRackCapacity: 40,
          partsInventory: {}
        }
      },
      aiState: {
        executiveAutopilotActive: true,
        executiveExpiresTimestamp: Date.now() + 999999,
        filters: { intensity: 'balanced' },
        logs: []
      }
    };

    const res = runAiExecutiveStrategy(state);
    assert.ok(truck.trailer !== null, 'AI Executive must equip idle bobtail truck with a compatible trailer');
    assert.ok(state.licenses.length > 1, 'AI Executive must acquire a missing freight license when well-funded');
    assert.ok(state.unlockedRegions.length > 1, 'AI Executive must unlock a new regional permit when well-funded');
    assert.ok(res.actions.length >= 3, 'Expected multiple executive progression actions');
  });

  it('AI Executive holds discretionary spending when below user cashReserveGoalUsd ($3M saving mode)', () => {
    const truck = createTruck(5, 'volvo_fh16', 'Volvo Saving', 'LAGOS', null);
    truck.regNo = 'LA-505-AA';
    const state: any = {
      money: 1200000,
      nextId: 700,
      tier: 3,
      depots: ['hub_lagos'],
      unlockedRegions: ['Africa'],
      licenses: ['standard'],
      trailers: [],
      fleet: [truck],
      drivers: [],
      violations: [],
      ezPass: true,
      hubFacilities: {
        hub_lagos: {
          id: 'hub_lagos',
          level: 2,
          extraBerths: 2,
          fuelCapacity: 25000,
          fuelLiters: 10000,
          fuelAvgCost: 1.1,
          trailerYardCapacity: 8,
          trailers: [],
          partsRackCapacity: 40,
          partsInventory: {}
        }
      },
      aiState: {
        executiveAutopilotActive: true,
        executiveExpiresTimestamp: Date.now() + 999999,
        filters: { intensity: 'balanced', cashReserveGoalUsd: 3000000 },
        logs: []
      }
    };

    runAiExecutiveStrategy(state);
    assert.equal(state.money, 1200000, 'AI Executive must not spend cash when below $3M savings goal');
    assert.equal(state.fleet.length, 1, 'AI Executive must not buy new trucks while saving for goal');
    assert.equal(state.licenses.length, 1, 'AI Executive must not buy licenses while saving for goal');
    assert.equal(state.unlockedRegions.length, 1, 'AI Executive must not buy regional permits while saving for goal');
  });
});
