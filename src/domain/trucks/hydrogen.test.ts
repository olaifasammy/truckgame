import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TRUCK_MODELS } from './trucks.data';
import {
  computeHydrogenConsumptionKgPer100km,
  evaluateHydrogenRefuelAccess,
  getHubHydrogenStorageCapacityKg,
  getHubWholesaleHydrogenPrice,
  getHydrogenTankCapacityKg,
  isHydrogenTruckModel
} from './hydrogen';
import {
  getHubFacility,
  orderHubWholesaleHydrogen,
  processPendingFuelDeliveries,
  bulkRefuelHubFleet
} from '../hubs/hub-facility';
import { runAiFleetMaintenance } from '../ai/ai.engine';

describe('Hydrogen (FCEV) Trucks & Hub H₂ Cryo Tank System', () => {
  it('identifies hydrogen models and returns tank capacity in kg H₂', () => {
    const nikola = TRUCK_MODELS['nikola_tre_fcev'];
    const hyundai = TRUCK_MODELS['hyundai_xcient_fuelcell'];
    const tesla = TRUCK_MODELS['tesla_semi'];

    assert.equal(isHydrogenTruckModel(nikola), true);
    assert.equal(isHydrogenTruckModel(hyundai), true);
    assert.equal(isHydrogenTruckModel(tesla), false);
    assert.equal(getHydrogenTankCapacityKg(nikola), 70);
    assert.equal(getHydrogenTankCapacityKg(hyundai), 68);
  });

  it('models realistic H₂ consumption scaling with cargo weight and grade', () => {
    const nikola = TRUCK_MODELS['nikola_tre_fcev'];
    const emptyFlat = computeHydrogenConsumptionKgPer100km(nikola, 0, 0);
    const loadedFlat = computeHydrogenConsumptionKgPer100km(nikola, 30000, 0);
    const loadedClimb = computeHydrogenConsumptionKgPer100km(nikola, 30000, 5);
    const loadedDescent = computeHydrogenConsumptionKgPer100km(nikola, 30000, -5);

    assert.ok(loadedFlat > emptyFlat, 'loaded H₂ consumption must exceed empty');
    assert.ok(loadedClimb > loadedFlat, 'uphill climb must increase H₂ consumption');
    assert.ok(loadedDescent < loadedFlat, 'downhill regen must reduce H₂ consumption');
  });

  it('orders wholesale H₂ tube trailer, delivers into cryo tank, and bulk-refuels FCEV without touching diesel', () => {
    const S: any = {
      money: 20000,
      depots: ['hub_lagos'],
      hubFacilities: {},
      pendingFuelOrders: [],
      fleet: [
        {
          id: 7,
          name: 'Nikola Tre #7',
          modelId: 'nikola_tre_fcev',
          loc: 'LAGOS',
          status: 'idle',
          fluids: { fuel: 20, oil: 0, coolant: 100, adBlue: 0 }
        }
      ],
      logs: []
    };

    const fac = getHubFacility(S, 'hub_lagos');
    const dieselBefore = fac.fuelLiters;
    assert.equal(getHubHydrogenStorageCapacityKg(fac), 1000);
    assert.equal(fac.h2StoredKg, 0);

    const rate = getHubWholesaleHydrogenPrice('hub_lagos', S);
    assert.ok(rate > 0);
    const ok = orderHubWholesaleHydrogen(S, 'hub_lagos', 200);
    assert.equal(ok, true);
    assert.equal(S.pendingFuelOrders.length, 1);
    assert.equal(S.pendingFuelOrders[0].fuelKind, 'hydrogen');

    // Simulate arrival
    S.pendingFuelOrders[0].deliverAt = Date.now() - 1000;
    processPendingFuelDeliveries(S, Date.now());
    assert.equal(S.pendingFuelOrders.length, 0);
    assert.equal(fac.h2StoredKg, 200);

    // Refuel truck from hub H₂ tank (needs 50 kg: 70 - 20)
    const cashBefore = S.money;
    bulkRefuelHubFleet(S, 'hub_lagos');
    assert.equal(S.fleet[0].fluids.fuel, 70);
    assert.equal(fac.h2StoredKg, 150);
    assert.equal(fac.fuelLiters, dieselBefore, 'H₂ refuel must NOT draw from diesel tank');
    assert.equal(S.money, cashBefore, 'H₂ refuel from stocked hub tank should cost $0 cash');
  });

  it('evaluates H₂ refuel access and skips AdBlue/oil consumables service in AI maintenance', () => {
    const S: any = {
      money: 5000,
      depots: ['hub_lagos'],
      hubFacilities: {},
      fleet: [
        {
          id: 8,
          name: 'Hyundai XCIENT #8',
          modelId: 'hyundai_xcient_fuelcell',
          loc: 'LAGOS',
          status: 'idle',
          fluids: { fuel: 50, oil: 0, coolant: 100, adBlue: 0 }
        }
      ],
      aiState: { maintenanceAddonActive: true, maintenanceExpiresTimestamp: Date.now() + 86400000, logs: [] }
    };

    const access = evaluateHydrogenRefuelAccess(S, 'LAGOS');
    assert.equal(access.canRefuel, true);
    assert.equal(access.hasOwnedHubTank, true);

    runAiFleetMaintenance(S);
    assert.equal(S.money, 5000, 'Hydrogen FCEV with adBlue=0 and coolant=100 must NOT be charged for diesel consumables');
  });
});
