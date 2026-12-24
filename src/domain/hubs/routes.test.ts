import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  closeHubRoute,
  ensureHubRoutes,
  evaluateRouteCandidate,
  getHubReachProfile,
  getHubTierPromotionInfo,
  getRouteAvailability,
  getRouteResetCountdown,
  openHubRoute,
  promoteHubTier,
  SIMULATION_DAY_MS,
  upgradeHubRoute,
  isJobExemptFromRouteLock
} from './routes';
import { isRoadReachable } from '../logistics/landmass';
import { getDispatchEligibilityError } from '../dispatch/validation';
import { DispatchExecution } from '../dispatch/execution';
import { FreightEngine } from '../freight/engine/generator';
import { createTruck } from '../trucks/trucks.physics';

function buildReadyTruckAndDriver(id: number, city: string, region: string) {
  const truck = createTruck(id, 'scania_s730', `Unit #${id}`, city, 'curtain');
  truck.regNo = `NX-${id}-AA`;
  truck.driverId = id;
  const driver: any = {
    id,
    name: `Driver ${id}`,
    region,
    workPermits: [region],
    fatigue: 0,
    hosHours: 0,
    morale: 95,
    certifications: []
  };
  return { truck, driver };
}

describe('Tiered Hub Reach, Openable Route Concessions & Daily Route Demand', () => {
  it('enforces hub tier distance limits and locks Tier 1 gateways for Tier 3 Feeder Depots', () => {
    const state: any = {
      unlockedRegions: ['Europe'],
      depots: ['hub_innsbruck', 'hub_munich', 'hub_rotterdam'],
      hubFacilities: {
        hub_innsbruck: { level: 1 },
        hub_munich: { level: 1 },
        hub_rotterdam: { level: 1 }
      },
      hubRoutes: {}
    };

    const tier3Reach = getHubReachProfile(state, 'hub_innsbruck');
    assert.equal(tier3Reach.tier, 3);
    assert.equal(tier3Reach.maxRangeKm, 700);
    assert.equal(tier3Reach.maxOpenRoutes, 4);

    // Tier 3 Innsbruck -> Tier 1 Rotterdam is blocked both by Tier 1 gateway access & distance
    const t3ToRotterdam = evaluateRouteCandidate(state, 'hub_innsbruck', 'ROTTERDAM');
    assert.equal(t3ToRotterdam.canOpen, false);
    assert.equal(t3ToRotterdam.tierAllowed, false);

    // Tier 3 Innsbruck -> Tier 2 Munich (~100 km) is allowed
    const t3ToMunich = evaluateRouteCandidate(state, 'hub_innsbruck', 'MUNICH');
    assert.equal(t3ToMunich.canOpen, true);

    // Facility Level 2 extends Tier 3 reach by +150 km and +2 route slots
    state.hubFacilities.hub_innsbruck.level = 2;
    const upgradedTier3 = getHubReachProfile(state, 'hub_innsbruck');
    assert.equal(upgradedTier3.maxRangeKm, 850);
    assert.equal(upgradedTier3.maxOpenRoutes, 6);

    // Tier 1 Rotterdam has 2,800 km reach & unrestricted Tier 1-3 access
    const tier1Reach = getHubReachProfile(state, 'hub_rotterdam');
    assert.equal(tier1Reach.tier, 1);
    assert.equal(tier1Reach.maxRangeKm, 2800);
    assert.equal(tier1Reach.maxOpenRoutes, 12);
    const t1ToMunich = evaluateRouteCandidate(state, 'hub_rotterdam', 'MUNICH');
    assert.equal(t1ToMunich.canOpen, true);
  });

  it('auto-seeds 2 starter routes per owned hub and preserves active non-exempt destinations on save migration', () => {
    const state: any = {
      simulationDay: 3,
      unlockedRegions: ['Africa'],
      depots: ['hub_lagos'],
      hubFacilities: { hub_lagos: { level: 1 } },
      active: [
        { id: 91, from: 'LAGOS', to: 'ABUJA', kind: 'Spot' },
        { id: 92, from: 'LAGOS', to: 'ACCRA', tenderId: 'tnd_1', kind: 'Contract' }
      ]
    };

    ensureHubRoutes(state);
    const routes = state.hubRoutes['hub_lagos'];
    assert.equal(routes.length, 2, 'Expected exactly 2 starter routes');
    assert.ok(routes.some((r: any) => r.destCity === 'ABUJA'), 'Active non-exempt destination should be preserved');
    assert.ok(!routes.some((r: any) => r.destCity === 'ACCRA'), 'Exempt tender should not consume starter slot');

    // Idempotent on second call
    ensureHubRoutes(state);
    assert.equal(state.hubRoutes['hub_lagos'].length, 2);
  });

  it('requires an opened route for standard jobs, enforces daily route demand, resets next day, and unpauses on upgrade', () => {
    const { truck, driver } = buildReadyTruckAndDriver(1, 'LAGOS', 'Africa');
    const state: any = {
      money: 500000,
      simulationDay: 1,
      nextId: 10,
      unlockedRegions: ['Africa'],
      depots: ['hub_lagos'],
      hubFacilities: { hub_lagos: { level: 1 } },
      hubRoutes: {
        hub_lagos: [
          {
            id: 'hub_lagos->IBADAN',
            hubId: 'hub_lagos',
            originCity: 'LAGOS',
            destCity: 'IBADAN',
            level: 1,
            openedAt: Date.now(),
            openedDay: 1,
            isStarter: true
          }
        ]
      },
      routeDailyUsage: {},
      trailers: ['curtain'],
      licenses: ['standard'],
      fleet: [truck],
      drivers: [driver],
      active: [],
      jobs: [],
      hubJobs: {},
      violations: [],
      ledger: [],
      notes: []
    };

    // Unopened route to ABUJA is blocked for standard job
    const unopenedJob: any = {
      id: 101,
      from: 'LAGOS',
      to: 'ABUJA',
      km: 535,
      pay: 2600,
      weight: 18,
      cargoId: 'general_freight',
      trailer: 'curtain',
      kind: 'Spot'
    };
    const unopenedErr = getDispatchEligibilityError(state, truck, unopenedJob, driver);
    assert.ok(unopenedErr?.includes('Route not opened'), `Expected Route not opened error, got: ${unopenedErr}`);

    // Open route Lagos -> Abuja
    const openRes = openHubRoute(state, 'hub_lagos', 'ABUJA');
    assert.equal(openRes.success, true, openRes.message);
    assert.ok(state.money < 500000, 'Concession fee should be deducted');
    assert.equal(getDispatchEligibilityError(state, truck, unopenedJob, driver), null);

    // Ensure level 1 tonnage limit matches our tonnage-based test scenario
    // Dispatch 2 standard loads on Level 1 Lagos -> Ibadan (16t each)
    const makeIbadanJob = (id: number, weight = 16): any => ({
      id,
      companyId: 'dangote',
      from: 'LAGOS',
      to: 'IBADAN',
      km: 130,
      pay: 1200,
      weight,
      cargoId: 'general_freight',
      trailer: 'curtain',
      kind: 'Spot',
      deadline: Date.now() + 3600000,
      requirements: { requiredSkills: [], requiredLicenses: [] }
    });

    // Level 1 non-inter-hub route has 250 t/day capacity -> seed 220t used, dispatch one 20t load (240t total, 10t left)
    const route = state.hubRoutes.hub_lagos.find((r: any) => r.destCity === 'IBADAN');
    state.routeDailyUsage = {
      [route.id]: { day: state.simulationDay || 1, jobsUsed: 6, tonnageUsed: 220 }
    };
    state.jobs.push(makeIbadanJob(201, 20), makeIbadanJob(203, 16));
    const d1 = DispatchExecution.takeJob(state, 201, truck.id, true);
    assert.equal(d1.success, true, d1.reason || 'Dispatch 1 failed');
    truck.status = 'idle';

    // Next dispatch (16t > 10t remaining) pauses until tomorrow unless upgraded
    const pausedErr = getDispatchEligibilityError(state, truck, makeIbadanJob(203, 16), driver);
    assert.ok(pausedErr?.includes('tonnage'), `Expected daily tonnage pause message, got: ${pausedErr}`);
    const availBeforeUpgrade = getRouteAvailability(state, 'LAGOS', 'IBADAN', 16);
    assert.equal(availBeforeUpgrade.paused, true);
    assert.equal(availBeforeUpgrade.remainingTonnage, 10);

    // Upgrading route to Level 2 raises dailyTonnage to 500t and unpauses immediately!
    const upgRes = upgradeHubRoute(state, 'hub_lagos', 'IBADAN');
    assert.equal(upgRes.success, true, upgRes.message);
    assert.equal(getDispatchEligibilityError(state, truck, makeIbadanJob(203, 16), driver), null);

    // Next simulation day resets daily usage cleanly
    state.simulationDay = 2;
    const availDay2 = getRouteAvailability(state, 'LAGOS', 'IBADAN', 16);
    assert.equal(availDay2.tonnageUsed, 0);
    assert.equal(availDay2.remainingTonnage, 500);
  });

  it('exempts corporate tenders, won auctions, and truck relocations from opened-route and quota locks', () => {
    const { truck, driver } = buildReadyTruckAndDriver(2, 'LAGOS', 'Africa');
    const state: any = {
      simulationDay: 1,
      unlockedRegions: ['Africa'],
      depots: ['hub_lagos'],
      hubFacilities: { hub_lagos: { level: 1 } },
      hubRoutes: { hub_lagos: [] }, // zero opened routes
      routeDailyUsage: {},
      trailers: ['curtain'],
      licenses: ['standard'],
      fleet: [truck],
      drivers: [driver],
      violations: []
    };

    const tenderJob: any = {
      id: 301,
      from: 'LAGOS',
      to: 'ABUJA',
      km: 535,
      pay: 4200,
      weight: 18,
      cargoId: 'general_freight',
      trailer: 'curtain',
      kind: 'Contract',
      tenderId: 'tnd_corp_1'
    };
    const auctionJob: any = { ...tenderJob, id: 302, tenderId: null, isAuctionWon: true };
    const moveJob: any = { ...tenderJob, id: 303, tenderId: null, kind: 'move' };

    assert.equal(isJobExemptFromRouteLock(tenderJob), true);
    assert.equal(getDispatchEligibilityError(state, truck, tenderJob, driver), null);
    assert.equal(getDispatchEligibilityError(state, truck, auctionJob, driver), null);
    assert.equal(getDispatchEligibilityError(state, truck, moveJob, driver), null);
  });

  it('weights FreightEngine generation toward opened hub routes with remaining daily capacity', () => {
    const state: any = {
      nextId: 500,
      simulationDay: 1,
      unlockedRegions: ['Africa'],
      depots: ['hub_lagos'],
      hubFacilities: { hub_lagos: { level: 1 } },
      hubRoutes: {
        hub_lagos: [
          {
            id: 'hub_lagos->IBADAN',
            hubId: 'hub_lagos',
            originCity: 'LAGOS',
            destCity: 'IBADAN',
            level: 3,
            openedAt: Date.now(),
            openedDay: 1
          }
        ]
      },
      routeDailyUsage: {}
    };

    let matchedOpened = 0;
    const samples = 40;
    for (let i = 0; i < samples; i++) {
      const job = FreightEngine.generate(state, { forceFrom: 'LAGOS', forceRegion: 'Africa' });
      if (job.to === 'IBADAN') matchedOpened++;
    }
    assert.ok(matchedOpened >= 20, `Expected majority of standard jobs on opened IBADAN route, got ${matchedOpened}/${samples}`);
  });

  it('supports retiring idle routes without respawning starters, while blocking active in-transit route retirement', () => {
    const state: any = {
      simulationDay: 1,
      unlockedRegions: ['Africa'],
      depots: ['hub_lagos'],
      hubFacilities: { hub_lagos: { level: 1 } },
      hubRoutes: {},
      active: [
        { id: 701, from: 'LAGOS', to: 'IBADAN', kind: 'Spot' }
      ],
      notes: []
    };

    ensureHubRoutes(state);
    assert.equal(state.hubRoutes['hub_lagos'].length, 2);

    // Active non-exempt truck en route on LAGOS -> IBADAN prevents retiring IBADAN
    const blockedClose = closeHubRoute(state, 'hub_lagos', 'IBADAN');
    assert.equal(blockedClose.success, false);
    assert.ok(blockedClose.message.includes('en route'));

    // Clearing active trip allows retiring both routes down to 0, and ensureHubRoutes respects intentional retirement
    state.active = [];
    const idleDest = state.hubRoutes['hub_lagos'][0].destCity;
    const secondDest = state.hubRoutes['hub_lagos'][1].destCity;
    assert.equal(closeHubRoute(state, 'hub_lagos', idleDest).success, true);
    assert.equal(closeHubRoute(state, 'hub_lagos', secondDest).success, true);
    assert.equal(state.hubRoutes['hub_lagos'].length, 0);

    ensureHubRoutes(state);
    assert.equal(state.hubRoutes['hub_lagos'].length, 0, 'Retired routes must not auto-respawn starter routes');
  });

  it('supports Hub Tier Promotion (Tier 3 -> Tier 2 -> Tier 1) unlocking Tier 1 gateways and higher facility caps', () => {
    const state: any = {
      money: 500_000,
      unlockedRegions: ['Europe'],
      depots: ['hub_innsbruck', 'hub_rotterdam'],
      hubFacilities: {
        hub_innsbruck: { level: 2 }
      },
      hubRoutes: {},
      ledger: [],
      notes: []
    };

    const promoLv2 = getHubTierPromotionInfo(state, 'hub_innsbruck');
    assert.equal(promoLv2.currentTier, 3);
    assert.equal(promoLv2.nextTier, 2);
    assert.equal(promoLv2.canPromote, false);
    assert.equal(promoteHubTier(state, 'hub_innsbruck').success, false);

    // Option B: Upgrading facility to Lv.3 automatically promotes Tier 3 -> Tier 2
    state.hubFacilities.hub_innsbruck.level = 3;
    const reachT2 = getHubReachProfile(state, 'hub_innsbruck');
    assert.equal(reachT2.tier, 2);
    assert.ok(reachT2.maxRangeKm >= 1500);

    // Same-region Tier 1 Rotterdam is now openable from auto-promoted Tier 2 Innsbruck
    const rotterdamCand = evaluateRouteCandidate(state, 'hub_innsbruck', 'ROTTERDAM');
    assert.equal(rotterdamCand.tierAllowed, true);
    assert.equal(rotterdamCand.canOpen, true);

    // Upgrading facility to Lv.5 automatically promotes Tier 2 -> Tier 1
    state.hubFacilities.hub_innsbruck.level = 5;
    assert.equal(getHubReachProfile(state, 'hub_innsbruck').tier, 1);
    assert.equal(getHubTierPromotionInfo(state, 'hub_innsbruck').nextTier, null);
  });

  it('enables Island Ro-Ro Feeder Vessel routes for isolated islands without altering landmass reachability', () => {
    assert.equal(isRoadReachable('LAGOS', 'ANTANANARIVO'), false);
    assert.equal(isRoadReachable('ROTTERDAM', 'REYKJAVIK'), false);

    const state: any = {
      money: 500_000,
      simulationDay: 1,
      lastAccountingDayTimestamp: Date.now() - (SIMULATION_DAY_MS - 90 * 60_000),
      unlockedRegions: ['Africa', 'Europe'],
      depots: ['hub_antananarivo', 'hub_reykjavik'],
      hubFacilities: {},
      hubRoutes: {},
      notes: []
    };

    ensureHubRoutes(state);
    assert.equal(state.hubRoutes['hub_antananarivo'].length, 2, 'Antananarivo island hub should seed 2 routes');
    assert.equal(state.hubRoutes['hub_reykjavik'].length, 2, 'Reykjavik island hub should seed 2 routes');

    const crossSeaDest = state.hubRoutes['hub_reykjavik'].find(
      (r: any) => !isRoadReachable('REYKJAVIK', r.destCity)
    )?.destCity || 'LONDON';
    const evalIsland = evaluateRouteCandidate(state, 'hub_reykjavik', crossSeaDest);
    assert.equal(evalIsland.reachable, true);
    assert.equal(evalIsland.ferryCrossingName, 'Island Ro-Ro Feeder Vessel');

    const countdown = getRouteResetCountdown(state);
    assert.ok(countdown.remainingMs > 0 && countdown.label.includes('1h'), `Expected ~1h 30m countdown, got ${countdown.label}`);
  });
});
