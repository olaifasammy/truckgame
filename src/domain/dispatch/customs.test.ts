import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CustomsEngine } from './customs';
import { DispatchExecution } from './execution';
import { getDispatchEligibilityError } from './validation';
import { advanceJourney, SIM_HOUR_MS } from '../trucks/trucks.journey';
import { calculateTripToll } from '../economy/tolls';
import { REGIONAL_HUBS, getHubCountry } from '../logistics/network';
import { LOCATIONS } from '../../data/world';

function createDispatchState(overrides: Record<string, any> = {}): any {
  return {
    isAuthenticated: true,
    hqCity: 'LAGOS',
    depots: ['hub_lagos'],
    unlockedRegions: ['Africa', 'Europe', 'America', 'Asia'],
    licenses: ['adr_hazmat', 'cold_chain', 'heavy_haul', 'high_value'],
    trailers: ['curtain', 'hazmat'],
    operatingAuthorities: {},
    customsBond: false,
    violations: [],
    hubFacilities: {
      hub_lagos: {
        id: 'hub_lagos',
        level: 1,
        extraBerths: 0,
        fuelLiters: 20000,
        fuelCapacity: 35000,
        trailers: ['curtain'],
        partsInventory: {}
      }
    },
    fleet: [
      {
        id: 1,
        name: 'Scania S730 #1',
        modelId: 'scania_s730',
        status: 'idle',
        loc: 'LAGOS',
        driverId: 1,
        trailer: 'curtain',
        regNo: 'LA-101-NG',
        km: 0,
        oil: 95,
        fluids: { fuel: 800, coolant: 95, adBlue: 95 },
        components: {
          engine: { health: 95 },
          brakes: { health: 95 },
          tires: { health: 95 },
          transmission: { health: 95 }
        }
      }
    ],
    drivers: [
      {
        id: 1,
        name: 'Sam Okafor',
        region: 'Africa',
        assignedTruckId: 1,
        fatigue: 5,
        hosHours: 1,
        certifications: ['ADR Hazmat', 'Cold Chain', 'High-Value Fragile']
      }
    ],
    jobs: [],
    active: [],
    money: 50000,
    loads: 0,
    nextId: 200,
    simulationDay: 1,
    stats: { earned: 0, spent: 0, km: 0, jobs: 0 },
    dailyStats: { revenue: 0, salaries: 0, fuel: 0, maintenance: 0, insurance: 0, loans: 0 },
    notes: [],
    ledger: [],
    ...overrides
  };
}

describe('Border Pass Law Enforcement & Hub Country Coverage', () => {
  it('detects domestic vs same-region cross-country borders accurately', () => {
    const S: any = { operatingAuthorities: {} };

    // Domestic within Nigeria -> cleared without border pass
    const domestic = CustomsEngine.inspectRoute(S, 'LAGOS', 'ABUJA');
    assert.equal(domestic.isCrossBorder, false);
    assert.equal(domestic.cleared, true);

    // Same continent (Africa), different countries (Nigeria -> Benin) -> requires ECOWAS transit pass
    const ecowasBlocked = CustomsEngine.inspectRoute(S, 'LAGOS', 'COTONOU');
    assert.equal(ecowasBlocked.isCrossBorder, true);
    assert.equal(ecowasBlocked.fromCountry, 'Nigeria');
    assert.equal(ecowasBlocked.toCountry, 'Benin');
    assert.equal(ecowasBlocked.requiredAuthorityId, 'af_ecowas_transit');
    assert.equal(ecowasBlocked.cleared, false);
    assert.equal(ecowasBlocked.borderDelayHours, 4);

    // Holding ECOWAS pass clears Nigeria -> Benin
    S.operatingAuthorities.af_ecowas_transit = true;
    const ecowasCleared = CustomsEngine.inspectRoute(S, 'LAGOS', 'COTONOU');
    assert.equal(ecowasCleared.cleared, true);

    // Europe same-continent cross-border (Netherlands -> Germany) requires EU Cabotage
    const euBlocked = CustomsEngine.inspectRoute({ operatingAuthorities: {} }, 'ROTTERDAM', 'MUNICH');
    assert.equal(euBlocked.isCrossBorder, true);
    assert.equal(euBlocked.requiredAuthorityId, 'eu_cabotage');
    assert.equal(euBlocked.cleared, false);

    // Asia cross-border (China -> Kazakhstan) maps cleanly to UN TIR Carnet
    const asiaBlocked = CustomsEngine.inspectRoute({ operatingAuthorities: {} }, 'SHANGHAI', 'ALMATY');
    assert.equal(asiaBlocked.isCrossBorder, true);
    assert.equal(asiaBlocked.requiredAuthorityId, 'tir_carnet_global');
    assert.equal(asiaBlocked.cleared, false);
  });

  it('enforces a real 4h customs_hold, $650 fine, and DOT violation when dispatching cross-border without a border pass', () => {
    const S = createDispatchState({
      jobs: [
        {
          id: 901,
          cargoId: 'electronics',
          cargo: 'Electronics',
          from: 'LAGOS',
          to: 'COTONOU',
          km: 120,
          weight: 16,
          pay: 2200,
          trailer: 'curtain'
        }
      ]
    });

    const res = DispatchExecution.takeJob(S, 901, 1, true);
    assert.equal(res.success, true);
    assert.equal(S.money, 50000 - 650, 'Must deduct $650 customs fine on unauthorized cross-border dispatch');
    assert.equal(S.violations.length, 1, 'Must log a DOT customs violation');
    assert.equal(S.violations[0].type, 'customs');

    const active = S.active[0];
    assert.equal(active.borderHoldHours, 4);

    // Advance journey across loading -> driving -> customs border checkpoint -> hold completion
    let tNow = active.start;
    let sawCustomsHold = false;
    for (let i = 0; i < 60; i++) {
      tNow += 0.25 * SIM_HOUR_MS;
      advanceJourney(active, S.fleet[0], S.drivers[0], tNow);
      if (active.stage === 'customs_hold') {
        sawCustomsHold = true;
        assert.equal(S.fleet[0].status, 'busy');
        assert.equal(active.speedKmh, 0, 'Truck must stop during customs border hold');
      }
      if (active.stage === 'done') break;
    }

    assert.equal(sawCustomsHold, true, 'Truck must physically stop in customs_hold stage at the border');
    assert.equal(active.borderHoldCompleted, true);
  });

  it('grants express clearance with zero fine or border hold when holding the regional border pass', () => {
    const S = createDispatchState({
      operatingAuthorities: { af_ecowas_transit: true },
      jobs: [
        {
          id: 902,
          cargoId: 'electronics',
          cargo: 'Electronics',
          from: 'LAGOS',
          to: 'COTONOU',
          km: 120,
          weight: 16,
          pay: 2200,
          trailer: 'curtain'
        }
      ]
    });

    const res = DispatchExecution.takeJob(S, 902, 1, true);
    assert.equal(res.success, true);
    assert.equal(S.money, 50000);
    assert.equal(S.violations.length, 0);
    assert.equal(S.active[0].borderHoldHours, undefined);
  });

  it('requires Customs Bond (or UN TIR) for bonded international hazmat freight and waives border clearance fee', () => {
    const S = createDispatchState();
    const hazmatBorderJob: any = {
      id: 903,
      cargoId: 'gasoline',
      from: 'LAGOS',
      to: 'COTONOU',
      km: 120,
      weight: 22,
      trailer: 'hazmat',
      isShipperTanker: true
    };

    const blocked = getDispatchEligibilityError(S, S.fleet[0], hazmatBorderJob, S.drivers[0]);
    assert.ok(blocked && blocked.includes('Cross-Border Customs Bond'), `Expected bond requirement, got: ${blocked}`);

    S.customsBond = true;
    const allowed = getDispatchEligibilityError(S, S.fleet[0], hazmatBorderJob, S.drivers[0]);
    assert.equal(allowed, null);

    const unbondedToll = calculateTripToll(300, 18, 'LAGOS', 'COTONOU', false, false);
    const bondedToll = calculateTripToll(300, 18, 'LAGOS', 'COTONOU', false, true);
    assert.equal(unbondedToll.crossBorderTariff, 180);
    assert.equal(bondedToll.crossBorderTariff, 0);
  });

  it('resolves a valid country name for every hub in REGIONAL_HUBS', () => {
    assert.ok(REGIONAL_HUBS.length >= 100);
    for (const hub of REGIONAL_HUBS) {
      const country = getHubCountry(hub, LOCATIONS);
      assert.ok(country && country !== 'International' && country !== 'Unknown', `Missing country for hub ${hub.id} (${hub.city})`);
    }
  });
});
