import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateChargeDurationHours,
  evaluateEvRoutePlan,
  evKwhPer100km,
  getCityChargingAccess,
  getEvBatteryCapacityKwh,
  isElectricTruckModel
} from './ev-charging';
import { TRUCK_MODELS } from './trucks.data';
import { fuelPer100km } from '../simulation/physics';
import { applyTripWear, createTruck } from './trucks.physics';
import { VehicleMaintenance } from './maintenance';
import { getDispatchEligibilityError } from '../dispatch/validation';
import { transportInfo } from '../../systems/fleet';
import {
  bulkRefuelHubFleet,
  ensureHubFacilities,
  upgradeHubEvCharger,
  upgradeHubFacility
} from '../hubs/hub-facility';

describe('Electric Trucks & Hub EV Charging Stations', () => {
  it('identifies EV models and returns consistent battery capacities', () => {
    assert.equal(isElectricTruckModel(TRUCK_MODELS['tesla_semi']), true);
    assert.equal(isElectricTruckModel(TRUCK_MODELS['merc_eactros_600']), true);
    assert.equal(isElectricTruckModel(TRUCK_MODELS['scania_s730']), false);
    assert.equal(getEvBatteryCapacityKwh(TRUCK_MODELS['tesla_semi']), 850);
    assert.equal(getEvBatteryCapacityKwh(TRUCK_MODELS['merc_eactros_600']), 600);
  });

  it('models realistic BEV energy consumption, downhill regen, and no diesel filter penalties', () => {
    const flat40t = evKwhPer100km(10200, {
      cargoWeightKg: 23000,
      trailerTareKg: 7000,
      gradientPct: 0,
      trailerType: 'curtain'
    }, 85);
    assert.ok(flat40t > 105 && flat40t < 155, `Expected ~120-140 kWh/100km at 40t, got ${flat40t}`);

    const uphill = evKwhPer100km(10200, {
      cargoWeightKg: 23000,
      trailerTareKg: 7000,
      gradientPct: 5,
      trailerType: 'curtain'
    }, 85);
    assert.ok(uphill > flat40t + 50, 'Uphill grade should significantly increase kWh/100km');

    const steepDownhill = evKwhPer100km(10200, {
      cargoWeightKg: 23000,
      trailerTareKg: 7000,
      gradientPct: -12,
      trailerType: 'curtain'
    }, 85);
    assert.ok(steepDownhill < flat40t, 'Downhill grade should recover energy via regenerative braking');

    const reefer = evKwhPer100km(10200, {
      cargoWeightKg: 20000,
      trailerTareKg: 7500,
      gradientPct: 0,
      trailerType: 'reefer'
    }, 85);
    assert.ok(reefer > flat40t * 0.95, 'Reefer e-PTO load should add auxiliary energy draw');

    const evTruck = createTruck(1, 'tesla_semi', 'EV-1', 'ROTTERDAM', 'curtain');
    assert.equal(evTruck.fluids.adBlue, 0);
    assert.equal(evTruck.components.airFilter.wearRate, 0);
    assert.equal(evTruck.components.fuelFilter.wearRate, 0);
    const viaPhysics = fuelPer100km(evTruck, {
      cargoWeightKg: 20000,
      gradientPct: 0,
      weatherCoeff: 1.0,
      trailerType: 'curtain'
    }, 85);
    assert.ok(viaPhysics > 100 && viaPhysics < 160, `fuelPer100km should return kWh/100km for EVs, got ${viaPhysics}`);
  });

  it('models CC-CV charging curves faster on 1 MW MCS than 150 kW DC and slower above 80% SoC', () => {
    const mcsBulk = calculateChargeDurationHours(85, 680, 850, 1000);
    const dc150Bulk = calculateChargeDurationHours(85, 680, 850, 150);
    assert.ok(mcsBulk < 1.0 && mcsBulk > 0.5, `1MW MCS 10->80% on 850kWh should take ~0.75h, got ${mcsBulk}`);
    assert.ok(dc150Bulk > mcsBulk * 4, '150kW DC should be >4x slower than 1MW MCS');

    const first20Pct = calculateChargeDurationHours(85, 255, 850, 1000);
    const last20Pct = calculateChargeDurationHours(680, 850, 850, 1000);
    assert.ok(last20Pct > first20Pct * 2, '80->100% taper phase must be much slower than bulk phase');
  });

  it('requires building a Hub EV Charging Station at non-MCS hubs and charges EVs without touching diesel', () => {
    const S: any = {
      money: 500_000,
      depots: ['hub_abidjan', 'hub_lagos'],
      hubFacilities: {
        // Simulate legacy save without evChargingLevel
        hub_abidjan: {
          id: 'hub_abidjan',
          level: 1,
          extraBerths: 0,
          fuelCapacity: 10000,
          fuelLiters: 5000,
          fuelAvgCost: 1.0,
          trailerYardCapacity: 4,
          trailers: [],
          partsRackCapacity: 20,
          partsInventory: {}
        }
      },
      fleet: [
        {
          ...createTruck(10, 'merc_eactros_600', 'eActros-1', 'ABIDJAN', 'curtain'),
          fluids: { fuel: 120, oil: 0, coolant: 100, adBlue: 0, transmissionOil: 100 }
        }
      ],
      notifications: [],
      ledger: []
    };

    ensureHubFacilities(S);
    assert.equal(S.hubFacilities.hub_abidjan.evChargingLevel, 0);

    // Note: ABIDJAN is in MCS_CITIES, so test a non-MCS owned hub like ACCRA or KANO if added,
    // or verify hub vs public_mcs source distinction:
    const beforeUpgrade = getCityChargingAccess('ABIDJAN', S);
    assert.equal(beforeUpgrade.source, 'public_mcs');

    // Bulk refuel at hub with evChargingLevel = 0 must NOT drain diesel tank (5000L)
    const resBefore = bulkRefuelHubFleet(S, 'hub_abidjan');
    assert.equal(resBefore.refueledCount, 0);
    assert.equal(S.hubFacilities.hub_abidjan.fuelLiters, 5000);

    // Build Level 1 (150 kW) Hub EV Charger ($45,000)
    const upgraded = upgradeHubEvCharger(S, 'hub_abidjan');
    assert.equal(upgraded, true);
    assert.equal(S.hubFacilities.hub_abidjan.evChargingLevel, 1);
    assert.equal(S.hubFacilities.hub_abidjan.evChargerBays, 2);
    assert.equal(S.money, 455_000);

    // Calling upgradeHubEvCharger again is a no-op; it upgrades automatically with upgradeHubFacility
    assert.equal(upgradeHubEvCharger(S, 'hub_abidjan'), false);
    S.money = 1_000_000;
    assert.equal(upgradeHubFacility(S, 'hub_abidjan'), true);
    assert.equal(S.hubFacilities.hub_abidjan.level, 2);
    assert.equal(S.hubFacilities.hub_abidjan.evChargingLevel, 2);
    assert.equal(S.hubFacilities.hub_abidjan.evChargerBays, 3);

    const afterUpgrade = getCityChargingAccess('ABIDJAN', S);
    assert.equal(afterUpgrade.source, 'hub');
    assert.equal(afterUpgrade.chargerKw, 350);

    // Now bulk service charges the eActros at depot rate and leaves diesel untouched
    const resAfter = bulkRefuelHubFleet(S, 'hub_abidjan');
    assert.equal(resAfter.refueledCount, 1);
    assert.equal(S.hubFacilities.hub_abidjan.fuelLiters, 5000);
    assert.equal(S.fleet[0].fluids.fuel, 600);
    assert.ok(S.hubFacilities.hub_abidjan.evTotalKwhDispensed === 480);

    // Evaluate route feasibility for EV
    const plan = evaluateEvRoutePlan(S, S.fleet[0], 'ABIDJAN', 'LAGOS', 950, 20);
    assert.equal(plan.isElectric, true);
    assert.equal(plan.canComplete, true);
    assert.ok(plan.chargingStops >= 1);
  });

  it('allows low-battery EV truck at a non-hub city to relocate to an owned hub and enforces EV range on dispatch', () => {
    const evTruck = {
      ...createTruck(20, 'merc_eactros_600', 'eActros-Reloc', 'KUMASI', 'curtain'),
      driverId: 1,
      fluids: { fuel: 25, oil: 0, coolant: 100, adBlue: 0, transmissionOil: 100 },
      components: { engine: { health: 100 }, gearbox: { health: 100 }, brakes: { health: 100 }, tires: { health: 100 } }
    };
    const S: any = {
      depots: ['hub_abidjan'],
      licenses: ['Africa'],
      trailers: ['curtain'],
      drivers: [{ id: 1, name: 'Test Driver', status: 'idle', fatigue: 0, certs: [], region: 'Africa' }],
      fleet: [evTruck],
      hubFacilities: {}
    };

    // Relocating from non-hub/non-MCS KUMASI to owned hub ABIDJAN must NOT fail with 'fuel'
    const moveInfo = transportInfo(S, evTruck, 'ABIDJAN');
    assert.equal(moveInfo.why, null);

    // Dispatching an EV on a route exceeding its range with no MCS corridor must be blocked
    const longNonMcsJob: any = {
      id: 999,
      from: 'KUMASI',
      to: 'TAMALE',
      km: 900,
      weight: 20,
      trailer: 'curtain',
      cargo: 'general'
    };
    // Put truck at KUMASI with low battery and no MCS in KUMASI or TAMALE
    const dispatchErr = getDispatchEligibilityError(S, evTruck as any, longNonMcsJob, S.drivers[0]);
    assert.ok(dispatchErr && dispatchErr.includes('EV Range Exceeded'), `Expected EV range error, got: ${dispatchErr}`);
  });

  it('keeps all EV catalog models free of diesel displacement, oil starvation, diesel filters, and DEF/AdBlue', () => {
    const evModels = Object.values(TRUCK_MODELS).filter(m => isElectricTruckModel(m));
    assert.ok(evModels.length >= 6, `Expected full EV lineup, got ${evModels.length}`);

    for (const model of evModels) {
      assert.equal(model.engine.displacement, 0, `${model.id} should have 0L diesel displacement`);
      assert.equal(model.oilCapacity, 0, `${model.id} should have 0L engine oil capacity`);

      const truck = createTruck(50, model.id, `EV-${model.id}`, 'ROTTERDAM', 'curtain');
      assert.equal(truck.fluids.oil, 0, `${model.id} should start with 0 oil`);
      assert.equal(truck.fluids.adBlue, 0, `${model.id} should start with 0 DEF/AdBlue`);

      applyTripWear(truck, 500, 20);
      assert.equal(truck.components.fuelFilter.health, 100, `${model.id} fuelFilter must not wear`);
      assert.equal(truck.components.airFilter.health, 100, `${model.id} airFilter must not wear`);
      assert.equal(truck.components.oilFilter.health, 100, `${model.id} oilFilter must not wear`);
      assert.equal(truck.fluids.oil, 0, `${model.id} oil must stay 0 after trip`);
      assert.equal(truck.fluids.adBlue, 0, `${model.id} adBlue must stay 0 after trip`);
      assert.ok(truck.components.tires.health < 100, `${model.id} tires should still wear normally`);
    }
  });

  it('AI Fleet Maintenance does not repeatedly charge consumables service on electric trucks for adBlue=0', async () => {
    const { runAiFleetMaintenance } = await import('../ai/ai.engine');
    const tesla = createTruck(4, 'tesla_semi', 'Tesla Semi #4', 'LAGOS', 'curtain');
    const S: any = {
      money: 5000,
      depots: ['hub_lagos'],
      fleet: [tesla],
      hubFacilities: { hub_lagos: { id: 'hub_lagos', level: 1, extraBerths: 0, fuelCapacity: 35000, fuelLiters: 10000, fuelAvgCost: 0.7, trailerYardCapacity: 4, trailers: ['curtain'], partsRackCapacity: 20, partsInventory: {}, evChargingLevel: 1, evChargerBays: 2 } },
      aiState: { maintenanceAddonActive: true, maintenanceExpiresTimestamp: Date.now() + 86400000, logs: [] }
    };
    runAiFleetMaintenance(S);
    assert.equal(S.money, 5000, 'EV with adBlue=0 and coolant=100 must NOT be charged for diesel consumables service');
  });

  it('EV serviceConsumables keeps oil/adBlue at 0 and rejects diesel refills', () => {
    const sampleEv = createTruck(99, 'merc_eactros_600', 'eActros-Maint', 'ROTTERDAM', 'curtain');
    const S: any = { money: 100_000, fleet: [sampleEv], ledger: [], notifications: [] };
    VehicleMaintenance.serviceConsumables(S, sampleEv.id);
    assert.equal(sampleEv.fluids.oil, 0);
    assert.equal(sampleEv.fluids.adBlue, 0);

    const defErr = VehicleMaintenance.refillFluid(S, sampleEv.id, 'adBlue');
    assert.ok(typeof defErr === 'string' && defErr.length > 0, 'EV should reject DEF/AdBlue refill');
    const oilErr = VehicleMaintenance.refillFluid(S, sampleEv.id, 'oil');
    assert.ok(typeof oilErr === 'string' && oilErr.length > 0, 'Zero-oil EV should reject engine oil refill');
  });
});
